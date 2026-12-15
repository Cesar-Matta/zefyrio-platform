// Favorite flying spots ("Mis Spots") & Morning Briefing preferences.
// Persisted inside PilotSettings (instant offline + cloud sync) and mirrored
// best-effort to Supabase's `favorite_locations` table when signed in.

import { createClient } from '@/lib/supabase/client';

export interface FavoriteSpot {
  id: string;
  name: string;
  lat: number;
  lon: number;
  notes?: string;
  createdAt: string;
}

export interface MorningBriefPref {
  enabled: boolean;
  /** Local 24h time like '06:00', '07:00', '08:00' */
  hourLocal: string;
  /** Spot id or null for current GPS location */
  spotId?: string | null;
}

export const DEFAULT_MORNING_BRIEF: MorningBriefPref = {
  enabled: false,
  hourLocal: '06:30',
  spotId: null,
};

export const MORNING_HOURS = ['05:30', '06:00', '06:30', '07:00', '07:30', '08:00', '09:00'] as const;

export function formatSpotCoords(lat: number, lon: number): string {
  const latHem = lat >= 0 ? 'N' : 'S';
  const lonHem = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}°${latHem}, ${Math.abs(lon).toFixed(4)}°${lonHem}`;
}

/** Best-effort mirror to Supabase `favorite_locations` table (never blocks UI). */
export async function mirrorSpotInsert(userId: string | null, spot: FavoriteSpot): Promise<void> {
  if (!userId) return;
  try {
    const sb = createClient();
    await sb.from('favorite_locations').insert({
      id: spot.id,
      user_id: userId,
      name: spot.name,
      latitude: spot.lat,
      longitude: spot.lon,
    });
  } catch {
    // Table may not be initialized in dev/demo; PilotSettings keeps the source of truth.
  }
}

export async function mirrorSpotDelete(userId: string | null, spotId: string): Promise<void> {
  if (!userId) return;
  try {
    const sb = createClient();
    await sb.from('favorite_locations').delete().eq('id', spotId).eq('user_id', userId);
  } catch {
    // Best-effort only.
  }
}
