// Sessions client — talks to /api/sessions with localStorage as offline cache + fallback.
// Always returns DB-shaped rows so the UI never branches on storage origin.

export type FlightStatus = 'GO' | 'CAUTION' | 'NO-GO';

export interface FlightSessionRow {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number;
  profile: string;
  status: FlightStatus;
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
  };
  notes: string | null;
  created_at: string;
  _local?: boolean;       // marker: this row only exists in localStorage
  _pending?: boolean;     // marker: tried to sync but failed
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

function writeLocal(rows: FlightSessionRow[]) {
  const uid = uidForCache();
  const ls = storage();
  if (!uid || !ls) return;
  try { ls.setItem(LS_PREFIX + uid, JSON.stringify(rows.slice(0, 200))); } catch {}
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
    status: r.status,
    profile: r.profile,
    duration_seconds: r.duration_seconds,
    latitude: r.latitude,
    longitude: r.longitude,
    conditions: r.conditions,
    started_at: r.started_at,
    ended_at: r.ended_at ?? undefined,
    notes: r.notes ?? undefined,
  };
}

// Try once to upload rows that were saved while offline. Returns the rows
// that are still pending (failed again).
async function retryPending(pending: FlightSessionRow[]): Promise<{ synced: FlightSessionRow[]; still: FlightSessionRow[] }> {
  const synced: FlightSessionRow[] = [];
  const still: FlightSessionRow[] = [];
  for (const row of pending) {
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toInput(row)),
      });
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
  const pending = readLocal().filter(r => r._pending);
  const { synced, still } = pending.length ? await retryPending(pending) : { synced: [], still: [] };
  const merged = [...still, ...synced, ...serverRows];
  writeLocal(merged);
  return { rows: merged, state: 'live' };
}

export interface NewSessionInput {
  status: FlightStatus;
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
  const optimistic: FlightSessionRow = {
    id: crypto.randomUUID(),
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
      body: JSON.stringify(input),
    });

    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    const server = data.session as FlightSessionRow;
    const final = { ...server, _local: data.source !== 'live' };
    writeLocal([final, ...readLocal().filter(r => r.id !== final.id)]);
    return final;
  } catch {
    writeLocal([optimistic, ...readLocal()]);
    return optimistic;
  }
}

export async function deleteSession(id: string): Promise<boolean> {
  await ensureUid();
  // Optimistic local delete
  writeLocal(readLocal().filter(r => r.id !== id));
  try {
    const res = await fetch(`/api/sessions?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    return res.ok;
  } catch {
    return false;
  }
}
