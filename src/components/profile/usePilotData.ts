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

/**
 * Saves new settings the same way Configuración does. With an account they are
 * kept there; while the account is loading or offline nothing is saved, so an
 * old copy on the device can't later overwrite newer ones. Without an account,
 * or when it can't store settings, they stay on this device.
 */
export async function savePilotSettings(next: PilotSettings): Promise<'account' | 'device' | 'not_saved'> {
  const p = snap.profile;
  if (p) {
    if (snap.profileState === 'loading' || snap.profileState === 'offline') return 'not_saved';
    if (snap.profileState === 'live') {
      const res = await saveProfile({ ...p, settings: next });
      if (!res.data) return 'not_saved';
      patchPilotData({ profile: res.data });
      return 'account';
    }
  }
  patchPilotData({ localSettings: next });
  return 'device';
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
  switch (state) {
    case 'needs-setup': return 'Falta activar esta parte en la base de datos. Hasta entonces no se guarda nada aquí.';
    case 'signed-out': return 'Inicia sesión para guardar tu perfil y tus drones.';
    case 'offline': return 'Sin conexión. Ves lo último guardado en este equipo; para guardar cambios hace falta conexión.';
    case 'error': return 'La base de datos respondió con un error. Ves lo último guardado en este equipo.';
    default: return null;
  }
}
