// Satellites above the horizon, hour by hour, from public orbits (CelesTrak
// TLE, propagated with SGP4). This counts satellites in view only; how many
// a drone actually locks also depends on trees, buildings and its receiver.
import { twoline2satrec, propagate, gstime, eciToEcf, ecfToLookAngles, type SatRec } from 'satellite.js';

import { CONSTELLATIONS, type Constellation, type GnssHour } from '@/lib/gnssTypes';

// CelesTrak names: "GPS BIIR-5 (PRN 22)", "COSMOS 2433 (743)", "GSAT0101 (GALILEO-PFM)",
// "BEIDOU-3 M1". GSAT-8/10/15 are Indian SBAS relays, not Galileo.
export function constellationOf(name: string): Constellation | null {
  if (/^GPS /.test(name)) return 'GPS';
  if (/^COSMOS /.test(name)) return 'GLONASS';
  if (/^GSAT0\d{3}/.test(name)) return 'Galileo';
  if (/^BEIDOU/.test(name)) return 'BeiDou';
  return null;
}

export interface Sat { c: Constellation; rec: SatRec }

export function parseTle(text: string): Sat[] {
  const lines = text.split(/\r?\n/).map(l => l.trimEnd()).filter(Boolean);
  const out: Sat[] = [];
  for (let i = 0; i + 2 < lines.length; ) {
    const [name, l1, l2] = [lines[i].trim(), lines[i + 1], lines[i + 2]];
    // Re-sync on a broken triple instead of shifting every later satellite.
    if (!l1.startsWith('1 ') || !l2.startsWith('2 ')) { i++; continue; }
    i += 3;
    const c = constellationOf(name);
    if (!c) continue;
    try {
      out.push({ c, rec: twoline2satrec(l1, l2) });
    } catch {
      // a malformed line: skip that satellite
    }
  }
  return out;
}

const RAD = Math.PI / 180;

export function visibleByHour(sats: Sat[], lat: number, lon: number, maskDeg: number, start: Date, hours: number): GnssHour[] {
  const observer = { latitude: lat * RAD, longitude: lon * RAD, height: 0 };
  const mask = maskDeg * RAD;
  const out: GnssHour[] = [];
  for (let h = 0; h < hours; h++) {
    const t = new Date(start.getTime() + h * 3_600_000);
    const gmst = gstime(t);
    const counts: Record<Constellation, number> = { GPS: 0, GLONASS: 0, Galileo: 0, BeiDou: 0 };
    for (const s of sats) {
      const pv = propagate(s.rec, t);
      if (!pv) continue;
      const look = ecfToLookAngles(observer, eciToEcf(pv.position, gmst));
      if (look.elevation >= mask) counts[s.c]++;
    }
    out.push({ time: t.toISOString(), counts, total: CONSTELLATIONS.reduce((a, c) => a + counts[c], 0) });
  }
  return out;
}
