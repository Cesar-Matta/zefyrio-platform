// Pilot data — profile, documents and drones ("Mis drones").
// Reads and writes go straight to Supabase from the browser; Row Level Security
// keeps every row and file private to its owner. A copy is kept on this device
// so the screens open fast and still show something without a connection.
//
// Until migration 0003 is applied the tables don't exist yet. Then every call
// reports 'needs-setup' and nothing is saved, so the screens can say so plainly
// instead of pretending.

import { createClient } from '@/lib/supabase/client';
import type { DroneBattery, MaintenanceRecord, MaintenanceTask, MaintenanceLogEntry } from '@/lib/batteries';
import type { FavoriteSpot, MorningBriefPref } from '@/lib/spots';
import type { MissionQuote } from '@/lib/quotes';
import type { PilotCourse } from '@/lib/courses';
import { DOC_KIND_LABEL, droneLabel, daysUntil, expiringItems, type ExpiryItem } from '@/lib/pilotExpiry';

export { DOC_KIND_LABEL, droneLabel, daysUntil, expiringItems, type ExpiryItem };

export type DataState = 'live' | 'signed-out' | 'needs-setup' | 'offline' | 'error';

export type GnssConstellation = 'GPS' | 'GLONASS' | 'Galileo' | 'BeiDou';

export interface PilotSettings {
  // Display units
  windUnit?: 'kt' | 'kmh' | 'ms' | 'mph' | 'bft';
  tempUnit?: 'c' | 'f';
  altitudeUnit?: 'ft' | 'm';
  distanceUnit?: 'km' | 'mi';

  // Flight safety thresholds (internal metric: km/h, °C, km, mm/h)
  windAltitudeM?: 10 | 80 | 120;
  maxWindKmh?: number;
  maxGustKmh?: number;
  maxWindAloftKmh?: number;
  maxKp?: number;
  minVisibilityKm?: number;
  minTempC?: number;
  maxTempC?: number;
  maxCloudCoverPct?: number;
  maxPrecipMm?: number;
  /** Extra safety margin (km) around restricted/prohibited zones. */
  airspaceBufferKm?: number;

  // GNSS / Satellites preferences
  minSatellites?: number;
  gnssMaskDeg?: 5 | 15 | 25;
  gnssConstellations?: GnssConstellation[];
  /** Constellations each drone uses, by drone id (kept here so no table change is needed). */
  droneGnss?: Record<string, GnssConstellation[]>;

  // Log & document reminders
  /** Days before an expiry date when the app starts warning. */
  warnDays?: number;
  defaultOperation?: string;
  defaultDroneId?: string | null;

  // Battery health & drone maintenance records
  batteries?: DroneBattery[];
  maintenance?: MaintenanceRecord[];
  maintenanceTasks?: MaintenanceTask[];
  maintenanceLog?: MaintenanceLogEntry[];

  // Drone courses & specializations for RPAS CV
  courses?: PilotCourse[];

  // Favorite spots & morning briefing (Fase 4)
  favoriteSpots?: FavoriteSpot[];
  morningBrief?: MorningBriefPref;

  // Mission quotes & monthly income tracking (Fase 6)
  quotes?: MissionQuote[];
}

const LOCAL_SETTINGS_KEY = 'zefyrio_pilot_settings_v1';

export function readLocalSettings(): PilotSettings {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_SETTINGS_KEY);
    return raw ? (JSON.parse(raw) as PilotSettings) : {};
  } catch {
    return {};
  }
}

// Set when the device copy was saved without an account. Only such settings may
// move to an account on first sign-in; a mirror of another pilot's account never.
const LOCAL_SETTINGS_ANON_KEY = 'zefyrio_pilot_settings_anon_v1';

export function writeLocalSettings(settings: PilotSettings, anonymous = false): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
    if (anonymous) window.localStorage.setItem(LOCAL_SETTINGS_ANON_KEY, '1');
    else window.localStorage.removeItem(LOCAL_SETTINGS_ANON_KEY);
  } catch {}
}

export function localSettingsAreAnonymous(): boolean {
  if (typeof window === 'undefined') return false;
  try { return window.localStorage.getItem(LOCAL_SETTINGS_ANON_KEY) === '1'; } catch { return false; }
}

export interface PilotProfile {
  user_id: string;
  full_name: string | null;
  country: string | null;
  city: string | null;
  phone: string | null;
  doc_type: string | null;
  doc_number: string | null;
  birth_date: string | null;
  operator_name: string | null;
  operator_number: string | null;
  prior_hours: number;
  photo_path: string | null;
  settings: PilotSettings;
  updated_at?: string;
}

export type DocKind = 'license' | 'medical' | 'insurance' | 'id' | 'operator' | 'other';

export interface PilotDocument {
  id: string;
  user_id: string;
  kind: DocKind;
  title: string | null;
  authority: string | null;
  category: string | null;
  number: string | null;
  issued_on: string | null;
  expires_on: string | null;
  file_paths: string[];
  notes: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Drone {
  id: string;
  user_id: string;
  nickname: string | null;
  manufacturer: string | null;
  model: string;
  serial_number: string | null;
  registration: string | null;
  registration_expires: string | null;
  mtow_g: number | null;
  /** Range circles on the map (migration 0005). */
  flight_time_min?: number | null;
  cruise_speed_kmh?: number | null;
  radio_range_km?: number | null;
  /** The pilot's own wind limits for this drone; null = the app's. */
  max_gust_kmh?: number | null;
  max_wind120_kmh?: number | null;
  photo_paths: string[];
  notes: string | null;
  retired: boolean;
  created_at?: string;
  updated_at?: string;
}

export const BUCKET = 'pilot-files';

export function emptyProfile(userId: string): PilotProfile {
  return {
    user_id: userId, full_name: null, country: null, city: null, phone: null,
    doc_type: null, doc_number: null, birth_date: null, operator_name: null,
    operator_number: null, prior_hours: 0, photo_path: null, settings: {},
  };
}

// ─── Device copy ─────────────────────────────────────────────────────────────
// Kept per user, so a shared phone never shows one pilot's data to another.
const lsKey = (uid: string, what: string) => `zefyrio_pilot_${what}_${uid}`;
function readLocal<T>(uid: string | null, what: string, fallback: T): T {
  if (!uid || typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(lsKey(uid, what));
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
function writeLocal(uid: string | null, what: string, value: unknown) {
  if (!uid || typeof window === 'undefined') return;
  try { localStorage.setItem(lsKey(uid, what), JSON.stringify(value)); } catch {}
}

const LAST_UID = 'zefyrio_pilot_last_uid';
export function lastUserId(): string | null {
  if (typeof window === 'undefined') return null;
  try { return localStorage.getItem(LAST_UID); } catch { return null; }
}

export function cachedDrones(): Drone[] { return readLocal(lastUserId(), 'drones', [] as Drone[]); }
export function cachedProfile(): PilotProfile | null { return readLocal(lastUserId(), 'profile', null as PilotProfile | null); }
export function cachedDocuments(): PilotDocument[] { return readLocal(lastUserId(), 'docs', [] as PilotDocument[]); }

// ─── Helpers ─────────────────────────────────────────────────────────────────
interface PgError { code?: string; message?: string }

function stateFromError(err: PgError | null): DataState {
  if (!err) return 'live';
  // 42P01: table missing. PGRST205: table not in the API schema cache.
  // PGRST204: column missing. 42703: column missing.
  if (['42P01', 'PGRST205', 'PGRST204', '42703'].includes(err.code ?? '')) return 'needs-setup';
  if (/fetch|network/i.test(err.message ?? '')) return 'offline';
  return 'error';
}

async function currentUserId(): Promise<string | null> {
  try {
    const sb = createClient();
    // Read local hydrated session first (instant, avoids 3 parallel /auth/v1/user races on mobile)
    const { data: sessionData } = await sb.auth.getSession();
    let uid = sessionData.session?.user?.id ?? null;
    if (!uid) {
      const { data } = await sb.auth.getUser();
      uid = data.user?.id ?? null;
    }
    if (uid && typeof window !== 'undefined') {
      try { localStorage.setItem(LAST_UID, uid); } catch {}
    }
    return uid;
  } catch { return null; }
}

export interface Result<T> { data: T; state: DataState; userId: string | null; message?: string }

// ─── Drones ──────────────────────────────────────────────────────────────────
export async function loadDrones(): Promise<Result<Drone[]>> {
  const uid = await currentUserId();
  if (!uid) return { data: [], state: 'signed-out', userId: null };
  const { data, error } = await createClient()
    .from('drones').select('*').order('created_at', { ascending: true });
  const state = stateFromError(error);
  if (state !== 'live') return { data: readLocal(uid, 'drones', []), state, userId: uid, message: error?.message };
  writeLocal(uid, 'drones', data);
  return { data: (data ?? []) as Drone[], state, userId: uid };
}

export async function saveDrone(d: Omit<Drone, 'user_id'> & { user_id?: string }): Promise<Result<Drone | null>> {
  const uid = await currentUserId();
  if (!uid) return { data: null, state: 'signed-out', userId: null };
  const row = { ...d, user_id: uid, updated_at: new Date().toISOString() };
  const { data, error } = await createClient().from('drones').upsert(row).select().single();
  const state = stateFromError(error);
  if (state !== 'live') return { data: null, state, userId: uid, message: error?.message };
  const list = readLocal<Drone[]>(uid, 'drones', []).filter(x => x.id !== d.id);
  writeLocal(uid, 'drones', [...list, data]);
  return { data: data as Drone, state, userId: uid };
}

export async function deleteDrone(id: string): Promise<Result<boolean>> {
  const uid = await currentUserId();
  if (!uid) return { data: false, state: 'signed-out', userId: null };
  const { error } = await createClient().from('drones').delete().eq('id', id);
  const state = stateFromError(error);
  if (state === 'live') writeLocal(uid, 'drones', readLocal<Drone[]>(uid, 'drones', []).filter(x => x.id !== id));
  return { data: state === 'live', state, userId: uid, message: error?.message };
}

// ─── Profile ─────────────────────────────────────────────────────────────────
export async function loadProfile(): Promise<Result<PilotProfile | null>> {
  const uid = await currentUserId();
  if (!uid) return { data: null, state: 'signed-out', userId: null };
  const { data, error } = await createClient()
    .from('pilot_profiles').select('*').eq('user_id', uid).maybeSingle();
  const state = stateFromError(error);
  if (state !== 'live') return { data: readLocal(uid, 'profile', null), state, userId: uid, message: error?.message };
  const profile = (data as PilotProfile | null) ?? emptyProfile(uid);
  writeLocal(uid, 'profile', profile);
  return { data: profile, state, userId: uid };
}

export async function saveProfile(p: PilotProfile): Promise<Result<PilotProfile | null>> {
  const uid = await currentUserId();
  if (!uid) return { data: null, state: 'signed-out', userId: null };
  const row = { ...p, user_id: uid, updated_at: new Date().toISOString() };
  const { data, error } = await createClient().from('pilot_profiles').upsert(row).select().single();
  const state = stateFromError(error);
  if (state !== 'live') return { data: null, state, userId: uid, message: error?.message };
  writeLocal(uid, 'profile', data);
  return { data: data as PilotProfile, state, userId: uid };
}

// ─── Documents ───────────────────────────────────────────────────────────────
export async function loadDocuments(): Promise<Result<PilotDocument[]>> {
  const uid = await currentUserId();
  if (!uid) return { data: [], state: 'signed-out', userId: null };
  const { data, error } = await createClient()
    .from('pilot_documents').select('*').order('created_at', { ascending: true });
  const state = stateFromError(error);
  if (state !== 'live') return { data: readLocal(uid, 'docs', []), state, userId: uid, message: error?.message };
  writeLocal(uid, 'docs', data);
  return { data: (data ?? []) as PilotDocument[], state, userId: uid };
}

export async function saveDocument(d: Omit<PilotDocument, 'user_id'> & { user_id?: string }): Promise<Result<PilotDocument | null>> {
  const uid = await currentUserId();
  if (!uid) return { data: null, state: 'signed-out', userId: null };
  const row = { ...d, user_id: uid, updated_at: new Date().toISOString() };
  const { data, error } = await createClient().from('pilot_documents').upsert(row).select().single();
  const state = stateFromError(error);
  if (state !== 'live') return { data: null, state, userId: uid, message: error?.message };
  const list = readLocal<PilotDocument[]>(uid, 'docs', []).filter(x => x.id !== d.id);
  writeLocal(uid, 'docs', [...list, data]);
  return { data: data as PilotDocument, state, userId: uid };
}

export async function deleteDocument(doc: PilotDocument): Promise<Result<boolean>> {
  const uid = await currentUserId();
  if (!uid) return { data: false, state: 'signed-out', userId: null };
  const { error } = await createClient().from('pilot_documents').delete().eq('id', doc.id);
  const state = stateFromError(error);
  if (state === 'live') {
    writeLocal(uid, 'docs', readLocal<PilotDocument[]>(uid, 'docs', []).filter(x => x.id !== doc.id));
    if (doc.file_paths.length) await removeFiles(doc.file_paths);
  }
  return { data: state === 'live', state, userId: uid, message: error?.message };
}

// ─── Files (private bucket) ──────────────────────────────────────────────────
const MAX_BYTES = 10 * 1024 * 1024;
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];

export async function uploadFile(folder: 'profile' | 'drones' | 'documents' | 'missions', file: File): Promise<{ path: string | null; error?: string }> {
  const uid = await currentUserId();
  if (!uid) return { path: null, error: 'Inicia sesión para subir archivos.' };
  if (file.size > MAX_BYTES) return { path: null, error: 'El archivo pesa más de 10 MB.' };
  if (file.type && !OK_TYPES.includes(file.type)) return { path: null, error: 'Solo fotos (JPG, PNG, WEBP, HEIC) o PDF.' };
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5);
  const path = `${uid}/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await createClient().storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type || undefined });
  if (error) {
    const missing = /bucket not found|not found/i.test(error.message);
    return { path: null, error: missing ? 'Falta activar el almacenamiento de archivos en la base de datos.' : 'No se pudo subir el archivo.' };
  }
  return { path };
}

/** Short-lived links to private files (one hour). */
export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  const clean = paths.filter(Boolean);
  if (!clean.length) return {};
  const { data } = await createClient().storage.from(BUCKET).createSignedUrls(clean, 3600);
  const out: Record<string, string> = {};
  for (const item of data ?? []) if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  return out;
}

export async function removeFiles(paths: string[]) {
  const clean = paths.filter(Boolean);
  if (clean.length) await createClient().storage.from(BUCKET).remove(clean);
}

