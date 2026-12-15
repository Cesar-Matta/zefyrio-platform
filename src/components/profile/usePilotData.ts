"use client";
// Loads the pilot's profile, documents and drones once and shares the same
// lists with the profile screen and the flight log, so a drone added in one
// place shows up in the other without being entered twice.

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  saveProfile,
  loadDrones, loadProfile, loadDocuments,
  cachedDrones, cachedProfile, cachedDocuments,
  readLocalSettings, writeLocalSettings,
  type Drone, type PilotDocument, type PilotProfile, type PilotSettings, type DataState,
} from '@/lib/api/pilot';
import { createClient } from '@/lib/supabase/client';

interface PilotSnapshot {
  drones: Drone[];
  profile: PilotProfile | null;
  documents: PilotDocument[];
  localSettings: PilotSettings;
  state: DataState | 'loading';
  userId: string | null;
}

let snap: PilotSnapshot = { drones: [], profile: null, documents: [], localSettings: {}, state: 'loading', userId: null };
let primed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function set(next: Partial<PilotSnapshot>) {
  snap = { ...snap, ...next };
  emit();
}

let inflight: Promise<void> | null = null;
export function reloadPilotData(): Promise<void> {
  if (inflight) return inflight;
  inflight = (async () => {
    const [d, p, docs] = await Promise.all([loadDrones(), loadProfile(), loadDocuments()]);
    // The worst state wins, so a missing table isn't hidden by one that works.
    const order: DataState[] = ['needs-setup', 'signed-out', 'error', 'offline', 'live'];
    const state = order.find((s) => [d.state, p.state, docs.state].includes(s)) ?? 'live';
    set({ drones: d.data, profile: p.data, documents: docs.data, state, userId: d.userId ?? p.userId });
  })().finally(() => { inflight = null; });
  return inflight;
}

/** Update one list right away after a save, without waiting for a reload. */
export function patchPilotData(next: Partial<Pick<PilotSnapshot, 'drones' | 'profile' | 'documents' | 'localSettings'>>) {
  if (next.profile?.settings) {
    writeLocalSettings(next.profile.settings);
    next = { ...next, localSettings: next.profile.settings };
  } else if (next.localSettings) {
    writeLocalSettings(next.localSettings);
  }
  set(next);
}

/**
 * Applies new settings on this device at once and, when the pilot's account is
 * reachable, saves them to the profile too. Resolves to true when the cloud copy
 * was saved, false when they stay on this device only.
 */
export async function savePilotSettings(next: PilotSettings): Promise<boolean> {
  patchPilotData({ localSettings: next });
  const p = snap.profile;
  if (!p || snap.state !== 'live') return false;
  const res = await saveProfile({ ...p, settings: next });
  if (res.data) { patchPilotData({ profile: res.data }); return true; }
  return false;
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
    createClient().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') reloadPilotData();
    });
  }
  return () => { listeners.delete(cb); };
}

const getSnapshot = () => snap;
const serverSnapshot: PilotSnapshot = { drones: [], profile: null, documents: [], localSettings: {}, state: 'loading', userId: null };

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
    case 'offline': return 'Sin conexión. Ves lo último guardado en este equipo; los cambios se guardan cuando vuelva la conexión.';
    case 'error': return 'La base de datos respondió con un error. Ves lo último guardado en este equipo.';
    default: return null;
  }
}
