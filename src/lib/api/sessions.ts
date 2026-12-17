// Sessions client — talks to /api/sessions with localStorage as offline cache + fallback.
// Always returns DB-shaped rows so the UI never branches on storage origin.

import type { SavedAirspace } from '@/lib/airspaceDecision';
import type { MissionData } from '@/lib/mission';

export type FlightStatus = 'GO' | 'CAUTION' | 'NO-GO';

export interface FlightSessionRow {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number;
  profile: string;
  /** null for a flight entered after the fact: it had no reading of its own. */
  status: FlightStatus | null;
  latitude: number | null;
  longitude: number | null;
  conditions: {
    temp?: number;
    wind?: string;
    gusts?: string;
    rain?: number;       // older rows only: was a 0/100 "chance", not real data
    precipMm?: number;   // rain in the hour, mm
    clouds?: number;
    kp?: number;
    visibility?: string;
    weatherSource?: string;
    metarStation?: string;   // ICAO of the nearest METAR at save time
    metarRaw?: string;
    metarKm?: number;
    /** Airspace at the flight's spot, checked when the flight was saved. */
    airspace?: SavedAirspace;
    /** Commercial mission details: flight order, timings, pre/post checklists, media & photos. */
    mission?: MissionData;
  };
  notes: string | null;
  created_at: string;
  // Drone pilot log fields (migration 0003). Older rows don't have them.
  drone_id?: string | null;
  drone_label?: string | null;
  place_name?: string | null;
  pilot_name?: string | null;
  crew_role?: string | null;
  operation_type?: string | null;
  max_altitude_ft?: number | null;
  batteries_used?: number | null;
  permit_number?: string | null;
  permit_authority?: string | null;
  incidents?: string | null;
  // Fuller log (migration 0006).
  observer_name?: string | null;
  client_job?: string | null;
  battery_end_pct?: number | null;
  preflight_done?: boolean | null;
  airspace_checked?: boolean | null;
  /** false when the weather was not saved because the flight was entered later. */
  weather_attached?: boolean;
  _local?: boolean;       // marker: this row only exists in localStorage
  _pending?: boolean;     // marker: tried to sync but failed
  _editPending?: boolean; // marker: an edit that didn't reach the cloud yet
}

// The device copy is kept per signed-in pilot, so two people who share a phone
// (or the guest demo and a real account) never see each other's flights.
const LEGACY_KEY = 'zefyrio_flight_sessions_v2';
const LS_PREFIX = 'zefyrio_flight_sessions_v3_';
const LAST_UID_KEY = 'zefyrio_flight_sessions_last_uid';

let currentUid: string | null | undefined;

function storage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try { return window.localStorage; } catch { return null; }
}

// Before the session is read, use the pilot who was signed in last time.
function uidForCache(): string | null {
  if (currentUid !== undefined) return currentUid;
  return storage()?.getItem(LAST_UID_KEY) ?? null;
}

// Reads the signed-in pilot from the local Supabase session (no network call).
async function ensureUid(): Promise<string | null> {
  const ls = storage();
  if (!ls) return null;
  try {
    const { createClient } = await import('@/lib/supabase/client');
    const { data } = await createClient().auth.getSession();
    currentUid = data.session?.user.id ?? null;
  } catch {
    currentUid = null;
  }
  try {
    if (currentUid) {
      ls.setItem(LAST_UID_KEY, currentUid);
      // One-time move of the old shared copy: keep only this pilot's rows
      // and rows that never reached the server.
      const legacy = ls.getItem(LEGACY_KEY);
      if (legacy) {
        const key = LS_PREFIX + currentUid;
        if (!ls.getItem(key)) {
          const rows = (JSON.parse(legacy) as FlightSessionRow[])
            .filter(r => r.user_id === currentUid || r._pending);
          ls.setItem(key, JSON.stringify(rows));
        }
        ls.removeItem(LEGACY_KEY);
      }
    } else {
      ls.removeItem(LAST_UID_KEY);
    }
  } catch {}
  return currentUid;
}

function readLocal(): FlightSessionRow[] {
  const uid = uidForCache();
  const ls = storage();
  if (!uid || !ls) return [];
  try {
    const raw = ls.getItem(LS_PREFIX + uid);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function writeLocal(rows: FlightSessionRow[]): boolean {
  const uid = uidForCache();
  const ls = storage();
  if (!uid || !ls) return false;
  // Never evict unsynced work to enforce the display cache limit.
  const pending = rows.filter(r => r._pending || r._editPending);
  const confirmed = rows.filter(r => !r._pending && !r._editPending).slice(0, 200);
  try {
    ls.setItem(LS_PREFIX + uid, JSON.stringify([...pending, ...confirmed]));
    return true;
  } catch { return false; }
}

export function loadCachedSessions(): FlightSessionRow[] {
  return readLocal();
}

// Where the list came from, so the UI can say why it isn't synced.
//   live        → read from the cloud (Supabase) for the signed-in user
//   signed-out  → the server says there is no session (401)
//   offline     → the request never reached the server
//   error       → the server answered with an error
export type SyncState = 'live' | 'signed-out' | 'offline' | 'error';

// Fields a pending row needs to be sent again.
function toInput(r: FlightSessionRow): NewSessionInput {
  return {
    id: r.id,
    status: r.status,
    profile: r.profile,
    duration_seconds: r.duration_seconds,
    latitude: r.latitude,
    longitude: r.longitude,
    conditions: r.conditions,
    started_at: r.started_at,
    ended_at: r.ended_at ?? undefined,
    notes: r.notes ?? undefined,
    ...pickDetails(r),
  };
}

export const DETAIL_KEYS = [
  'drone_id', 'drone_label', 'place_name', 'pilot_name', 'crew_role', 'operation_type',
  'max_altitude_ft', 'batteries_used', 'permit_number', 'permit_authority', 'incidents',
  'weather_attached', 'observer_name', 'client_job', 'battery_end_pct', 'preflight_done', 'airspace_checked',
] as const;
export type FlightDetails = Partial<Pick<FlightSessionRow, typeof DETAIL_KEYS[number]>>;

function pickDetails(r: FlightDetails): FlightDetails {
  const out: Record<string, unknown> = {};
  for (const k of DETAIL_KEYS) if (r[k] !== undefined) out[k] = r[k];
  return out as FlightDetails;
}

// Try once to upload rows that were saved while offline. Returns the rows
// that are still pending (failed again).
async function retryPending(pending: FlightSessionRow[]): Promise<{ synced: FlightSessionRow[]; still: FlightSessionRow[]; limited?: boolean }> {
  const synced: FlightSessionRow[] = [];
  const still: FlightSessionRow[] = [];
  for (const row of pending) {
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toInput(row)),
      });
      // Over the server's limit: keep the rest for the next sync instead of hammering it.
      if (res.status === 429) {
        still.push(...pending.slice(pending.indexOf(row)));
        return { synced, still, limited: true };
      }
      const data = res.ok ? await res.json() : null;
      if (data?.source === 'live' && data.session) synced.push(data.session as FlightSessionRow);
      else still.push(row);
    } catch {
      still.push(row);
    }
  }
  return { synced, still };
}

export async function fetchSessions(): Promise<{ rows: FlightSessionRow[]; state: SyncState }> {
  await ensureUid();
  let res: Response;
  try {
    res = await fetch('/api/sessions', { cache: 'no-store' });
  } catch {
    return { rows: readLocal(), state: 'offline' };
  }
  if (res.status === 401) return { rows: readLocal(), state: 'signed-out' };
  if (!res.ok) return { rows: readLocal(), state: 'error' };

  let data: { sessions?: FlightSessionRow[]; source?: string };
  try {
    data = await res.json();
  } catch {
    // Not JSON (for example an HTML page): treat as a server error.
    return { rows: readLocal(), state: 'error' };
  }
  if (data.source !== 'live') return { rows: readLocal(), state: 'offline' };

  // The cloud list is the truth. Only rows that never reached the server are
  // kept from this device, and we try to upload them now.
  const serverRows = data.sessions ?? [];
  const local = readLocal();
  const pending = local.filter(r => r._pending);
  const { synced, still, limited } = pending.length ? await retryPending(pending) : { synced: [], still: [], limited: false };
  // Edits made offline: send them again; if they still fail, show the edited copy.
  const edited = local.filter(r => r._editPending && !r._pending);
  const editedNow = new Map<string, FlightSessionRow>();
  for (const row of limited ? [] : edited) {
    try {
      const res = await fetch(`/api/sessions?id=${encodeURIComponent(row.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toInput(row)),
      });
      if (res.status === 429) {
        for (const r of edited.slice(edited.indexOf(row))) editedNow.set(r.id, r);
        break;
      }
      const d = res.ok ? await res.json() : null;
      editedNow.set(row.id, d?.session ? (d.session as FlightSessionRow) : row);
    } catch {
      editedNow.set(row.id, row);
    }
  }
  if (limited) for (const r of edited) editedNow.set(r.id, r);
  const fromServer = serverRows.map(r => editedNow.get(r.id) ?? r);
  const merged = [...new Map([...fromServer, ...synced, ...still].map(r => [r.id, r])).values()]
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  writeLocal(merged);
  return { rows: merged, state: 'live' };
}

export interface NewSessionInput extends FlightDetails {
  /** Sent so a row saved on the device keeps the same id once it reaches the cloud. */
  id?: string;
  status: FlightStatus | null;
  profile: string;
  duration_seconds: number;
  latitude: number | null;
  longitude: number | null;
  conditions: FlightSessionRow['conditions'];
  started_at?: string;
  ended_at?: string;
  notes?: string;
}

export async function createSession(input: NewSessionInput): Promise<FlightSessionRow> {
  await ensureUid();
  const id = input.id ?? crypto.randomUUID();
  const optimistic: FlightSessionRow = {
    ...pickDetails(input),
    id,
    user_id: 'pending',
    started_at: input.started_at ?? new Date().toISOString(),
    ended_at: input.ended_at ?? null,
    duration_seconds: input.duration_seconds,
    profile: input.profile,
    status: input.status,
    latitude: input.latitude,
    longitude: input.longitude,
    conditions: input.conditions,
    notes: input.notes ?? null,
    created_at: new Date().toISOString(),
    _local: true,
    _pending: true,
  };

  try {
    const res = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, id }),
    });

    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    if (data.source !== 'live' || !data.session?.id) throw new Error('Unconfirmed save');
    const server = data.session as FlightSessionRow;
    const final = { ...server, _local: data.source !== 'live' };
    writeLocal([final, ...readLocal().filter(r => r.id !== final.id)]);
    return final;
  } catch {
    if (!writeLocal([optimistic, ...readLocal().filter(r => r.id !== id)])) {
      throw new Error('Flight was not saved to cloud or device');
    }
    return optimistic;
  }
}

/** Change a saved flight. Offline, the change waits on this device. */
export async function updateSession(row: FlightSessionRow, changes: NewSessionInput): Promise<FlightSessionRow> {
  await ensureUid();
  const merged: FlightSessionRow = { ...row, ...changes, ended_at: changes.ended_at ?? row.ended_at, notes: changes.notes ?? null };
  if (row._pending) {
    // Never reached the cloud: it goes up as a new row on the next sync.
    const local = { ...merged, _pending: true, _local: true };
    if (!writeLocal([local, ...readLocal().filter(r => r.id !== row.id)])) throw new Error('Edit was not saved');
    return local;
  }
  try {
    const res = await fetch(`/api/sessions?id=${encodeURIComponent(row.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changes),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    if (data.source !== 'live' || !data.session?.id) throw new Error('Unconfirmed edit');
    const server = { ...(data.session as FlightSessionRow), _local: data.source !== 'live' };
    writeLocal([server, ...readLocal().filter(r => r.id !== row.id)]);
    return server;
  } catch {
    // Keep the edit on screen and on this device; say it isn't uploaded.
    const local = { ...merged, _editPending: true };
    if (!writeLocal([local, ...readLocal().filter(r => r.id !== row.id)])) throw new Error('Edit was not saved');
    return local;
  }
}

export async function deleteSession(id: string): Promise<boolean> {
  await ensureUid();
  try {
    const res = await fetch(`/api/sessions?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) return false;
    writeLocal(readLocal().filter(r => r.id !== id));
    return true;
  } catch {
    return false;
  }
}
