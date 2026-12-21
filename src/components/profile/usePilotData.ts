"use client";
// Loads the pilot's profile, documents and drones once and shares the same
// lists with the profile screen and the flight log, so a drone added in one
// place shows up in the other without being entered twice.

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  loadDrones, loadProfile, loadDocuments,
  cachedDrones, cachedProfile, cachedDocuments,
  readLocalSettings, writeLocalSettings, localSettingsAreAnonymous, saveProfile,
  type Drone, type PilotDocument, type PilotProfile, type PilotSettings, type DataState,
} from '@/lib/api/pilot';
import { createClient } from '@/lib/supabase/client';
import { useStore } from '@/store/useStore';

interface PilotSnapshot {
  drones: Drone[];
  profile: PilotProfile | null;
  documents: PilotDocument[];
  localSettings: PilotSettings;
  state: DataState | 'loading';
  /** State of the profile load alone (settings are saved there). */
  profileState: DataState | 'loading';
  userId: string | null;
}

let snap: PilotSnapshot = { drones: [], profile: null, documents: [], localSettings: {}, state: 'loading', profileState: 'loading', userId: null };
let primed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function set(next: Partial<PilotSnapshot>) {
  snap = { ...snap, ...next };
  emit();
}

let inflight: Promise<void> | null = null;
// Bumped on sign-in / sign-out: a reload started before must not write the
// previous pilot's data back.
let authGen = 0;
// Bumped on every local save: a reload that read the account before the save
// must not put the old profile or settings back.
let dataGen = 0;
let rerun = false;
export function reloadPilotData(): Promise<void> {
  if (inflight) return inflight;
  const gen = authGen;
  const startData = dataGen;
  const run = (async () => {
    const [d, p, docs] = await Promise.all([loadDrones(), loadProfile(), loadDocuments()]);
    if (gen !== authGen) return;
    // The worst state wins, so a missing table isn't hidden by one that works.
    const order: DataState[] = ['needs-setup', 'signed-out', 'error', 'offline', 'live'];
    const state = order.find((s) => [d.state, p.state, docs.state].includes(s)) ?? 'live';
    const userId = d.userId ?? p.userId;
    // A save happened meanwhile: this answer may be older, so fetch again.
    if (dataGen !== startData) { rerun = true; return; }
    let profile = p.data;
    let localSettings = snap.localSettings;
    if (p.state === 'live') {
      const hasCloud = profile?.settings && Object.keys(profile.settings).length > 0;
      if (profile && !hasCloud && Object.keys(localSettings).length > 0 && localSettingsAreAnonymous()) {
        // First sign-in with settings made on this device: move them to the account.
        const saved = await saveProfile({ ...profile, settings: localSettings });
        if (gen !== authGen || dataGen !== startData) { rerun = true; return; }
        if (saved.data) { profile = saved.data; writeLocalSettings(localSettings); }
      } else if (profile) {
        // Signed in, the account's settings are the ones that count, so another
        // pilot's limits on a shared device never judge GO / NO-GO.
        localSettings = profile.settings ?? {};
        writeLocalSettings(localSettings);
      }
    }
    set({ drones: d.data, profile, documents: docs.data, localSettings, state, profileState: p.state, userId });
  })().finally(() => {
    if (inflight === run) inflight = null;
    if (rerun) { rerun = false; void reloadPilotData(); }
  });
  inflight = run;
  return run;
}

/** Update one list right away after a save, without waiting for a reload. */
export function patchPilotData(next: Partial<Pick<PilotSnapshot, 'drones' | 'profile' | 'documents' | 'localSettings'>>) {
  dataGen++;
  if (next.profile?.settings) {
    writeLocalSettings(next.profile.settings);
    next = { ...next, localSettings: next.profile.settings };
  } else if (next.localSettings) {
    writeLocalSettings(next.localSettings, !snap.userId);
  }
  set(next);
}

// One save at a time, in order, so a slow one never undoes the next.
const waiting: Partial<PilotSettings>[] = [];
let lastSave: Promise<unknown> = Promise.resolve();

/**
 * Save part of the settings. Shown at once, and put back if the account does
 * not take it, so the screen never shows as saved (or deleted) what is not.
 */
export async function savePilotSettings(patch: Partial<PilotSettings>): Promise<boolean> {
  patchPilotData({ localSettings: { ...(snap.profile?.settings ?? {}), ...snap.localSettings, ...patch } });
  // No account, offline, table not set up or still loading: kept on this
  // device, as before. Only a save the account refused is undone.
  if (!snap.profile || snap.profileState !== 'live') return true;
  const owner = snap.userId;
  waiting.push(patch);
  const run = lastSave.then(async () => {
    const profile = snap.userId === owner ? snap.profile : null;
    const res = profile
      ? await saveProfile({ ...profile, settings: { ...(profile.settings ?? {}), ...patch } }).catch(() => null)
      : null;
    waiting.splice(waiting.indexOf(patch), 1);
    if (snap.userId !== owner) return false; // another pilot signed in meanwhile
    if (res?.data) patchPilotData({ profile: res.data });
    // On screen: what the account confirmed plus the changes still on their way.
    if (!res?.data || waiting.length > 0) {
      patchPilotData({ localSettings: Object.assign({}, snap.profile?.settings, ...waiting) });
    }
    return !!res?.data;
  });
  lastSave = run.catch(() => false);
  return run;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!primed && typeof window !== 'undefined') {
    primed = true;
    const p = cachedProfile();
    const localSettings = readLocalSettings();
    snap = {
      ...snap,
      drones: cachedDrones(),
      profile: p,
      documents: cachedDocuments(),
      localSettings: Object.keys(localSettings).length ? localSettings : (p?.settings ?? {}),
    };
    reloadPilotData();
    createClient().auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        authGen++;
        inflight = null;
        writeLocalSettings({});
        set({ localSettings: {}, userId: null, state: 'signed-out', profileState: 'signed-out' });
        reloadPilotData();
        return;
      }
      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') {
        const nextUid = session?.user?.id ?? null;
        if (event === 'SIGNED_IN' || (nextUid && nextUid !== snap.userId)) {
          authGen++;
          inflight = null;
          reloadPilotData();
        }
      }
    });
  }
  return () => { listeners.delete(cb); };
}

const getSnapshot = () => snap;
const serverSnapshot: PilotSnapshot = { drones: [], profile: null, documents: [], localSettings: {}, state: 'loading', profileState: 'loading', userId: null };

export function usePilotData() {
  const data = useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);
  const reload = useCallback(() => reloadPilotData(), []);
  useEffect(() => {
    const onOnline = () => reloadPilotData();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);
  return { ...data, reload };
}

/**
 * The drone the app plans with: the profile's usual drone, or else the first
 * one in use. null when the pilot has no drone (the app's default limits apply).
 */
export function useActiveDrone(): Drone | null {
  const { drones, profile } = usePilotData();
  const wanted = profile?.settings?.defaultDroneId ?? null;
  return useMemo(() => {
    const inUse = drones.filter((d) => !d.retired);
    return inUse.find((d) => d.id === wanted) ?? inUse[0] ?? null;
  }, [drones, wanted]);
}

/** Effective pilot settings (cloud profile settings merged with instant local device copy). */
export function usePilotSettings(): PilotSettings {
  const { profile, localSettings } = usePilotData();
  return useMemo(() => ({ ...(profile?.settings ?? {}), ...localSettings }), [profile?.settings, localSettings]);
}

/** One line telling the pilot why saving won't work, or null when it does. */
export function stateMessage(state: DataState | 'loading'): string | null {
  const locale = useStore.getState().locale;
  const tr = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  switch (state) {
    case 'needs-setup': return tr('Falta activar esta parte en la base de datos. Hasta entonces no se guarda nada aquí.', 'This part is not set up in the database yet. Until then nothing is saved here.', 'Falta ativar esta parte no banco de dados. Até lá nada é salvo aqui.');
    case 'signed-out': return tr('Inicia sesión para guardar tu perfil y tus drones.', 'Sign in to save your profile and drones.', 'Entre para salvar seu perfil e seus drones.');
    case 'offline': return tr('Sin conexión. Ves lo último guardado en este equipo; para guardar cambios hace falta conexión.', 'No connection. You see the last copy on this device; saving changes needs a connection.', 'Sem conexão. Você vê a última cópia deste aparelho; para salvar alterações é preciso conexão.');
    case 'error': return tr('La base de datos respondió con un error. Ves lo último guardado en este equipo.', 'The database returned an error. You see the last copy on this device.', 'O banco de dados respondeu com erro. Você vê a última cópia deste aparelho.');
    default: return null;
  }
}
