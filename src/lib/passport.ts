// Pilot Passport ("Pasaporte de Piloto") — places flown, achievements & shareable summary.
// Pure calculation module over real recorded flight sessions (never invents stats).

import type { FlightSessionRow } from '@/lib/api/sessions';
import { formatHours } from '@/lib/flightTotals';

export interface PassportBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressLabel: string;
  accent: string;
}

export interface PilotPassportStats {
  totalFlights: number;
  totalHours: number;
  totalSeconds: number;
  places: string[];
  dronesUsed: number;
  batteriesUsed: number;
  maxAltitudeFt: number | null;
  nightFlights: number;
  checklistRatePct: number;
  badges: PassportBadge[];
  unlockedCount: number;
}

function normalizePlace(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (!clean || /^sin ubicación$/i.test(clean)) return null;
  return clean;
}

export function computePassport(
  sessions: FlightSessionRow[],
  priorHours = 0,
): PilotPassportStats {
  let totalSeconds = 0;
  let batteriesUsed = 0;
  let maxAltitudeFt: number | null = null;
  let nightFlights = 0;
  let checkedFlights = 0;
  const placesSet = new Map<string, string>();
  const dronesSet = new Set<string>();

  for (const s of sessions) {
    const dur = typeof s.duration_seconds === 'number' && s.duration_seconds > 0 ? s.duration_seconds : 0;
    totalSeconds += dur;

    if (typeof s.batteries_used === 'number' && s.batteries_used > 0) {
      batteriesUsed += s.batteries_used;
    }
    if (typeof s.max_altitude_ft === 'number' && s.max_altitude_ft > 0) {
      maxAltitudeFt = maxAltitudeFt === null ? s.max_altitude_ft : Math.max(maxAltitudeFt, s.max_altitude_ft);
    }

    const place = normalizePlace(s.place_name);
    if (place) {
      const key = place.toLowerCase();
      if (!placesSet.has(key)) placesSet.set(key, place);
    }

    const droneKey = s.drone_id || s.drone_label?.trim();
    if (droneKey) dronesSet.add(droneKey);

    // Night flight check: local start hour < 6 or >= 19
    if (s.started_at) {
      const d = new Date(s.started_at);
      if (!Number.isNaN(d.getTime())) {
        const h = d.getHours();
        if (h < 6 || h >= 19) nightFlights++;
      }
    }

    if (s.preflight_done && s.airspace_checked) checkedFlights++;
  }

  const totalFlights = sessions.length;
  const totalHours = Math.round(((totalSeconds / 3600) + Math.max(0, priorHours)) * 10) / 10;
  const places = Array.from(placesSet.values());
  const dronesUsed = dronesSet.size;
  const checklistRatePct = totalFlights > 0 ? Math.round((checkedFlights / totalFlights) * 100) : 0;

  const badges: PassportBadge[] = [
    {
      id: 'first-flight',
      title: 'Primer Despegue',
      description: 'Registra tu primer vuelo en Zefyrio',
      unlocked: totalFlights >= 1,
      progressLabel: totalFlights >= 1 ? 'Desbloqueado' : '0 / 1 vuelo',
      accent: '#0A84FF',
    },
    {
      id: 'explorer-3',
      title: 'Explorador',
      description: 'Vuela en 3 lugares distintos',
      unlocked: places.length >= 3,
      progressLabel: `${Math.min(places.length, 3)} / 3 lugares`,
      accent: '#30D158',
    },
    {
      id: 'traveler-10',
      title: 'Viajero Aéreo',
      description: 'Vuela en 10 ubicaciones diferentes',
      unlocked: places.length >= 10,
      progressLabel: `${Math.min(places.length, 10)} / 10 lugares`,
      accent: '#5E5CE6',
    },
    {
      id: 'hours-10',
      title: '10 Horas de Vuelo',
      description: 'Acumula 10 horas totales de operación',
      unlocked: totalHours >= 10,
      progressLabel: `${Math.min(totalHours, 10).toFixed(1)} / 10 h`,
      accent: '#FF9F0A',
    },
    {
      id: 'hours-50',
      title: 'Piloto Veterano',
      description: 'Acumula 50 horas totales de operación',
      unlocked: totalHours >= 50,
      progressLabel: `${Math.min(totalHours, 50).toFixed(1)} / 50 h`,
      accent: '#FF375F',
    },
    {
      id: 'night-owl',
      title: 'Vuelo Nocturno',
      description: 'Completa una operación antes de 06:00 o tras 19:00',
      unlocked: nightFlights >= 1,
      progressLabel: nightFlights >= 1 ? `${nightFlights} nocturno${nightFlights > 1 ? 's' : ''}` : '0 / 1 vuelo',
      accent: '#BF5AF2',
    },
    {
      id: 'safety-pro',
      title: 'Disciplina Pre-Vuelo',
      description: '5+ vuelos con checklist de seguridad completo',
      unlocked: checkedFlights >= 5,
      progressLabel: `${Math.min(checkedFlights, 5)} / 5 vuelos`,
      accent: '#34C759',
    },
    {
      id: 'multi-fleet',
      title: 'Multiflotilla',
      description: 'Opera al menos 2 drones distintos',
      unlocked: dronesUsed >= 2,
      progressLabel: `${Math.min(dronesUsed, 2)} / 2 drones`,
      accent: '#64D2FF',
    },
  ];

  return {
    totalFlights,
    totalHours,
    totalSeconds: totalSeconds + Math.round(Math.max(0, priorHours) * 3600),
    places,
    dronesUsed,
    batteriesUsed,
    maxAltitudeFt,
    nightFlights,
    checklistRatePct,
    badges,
    unlockedCount: badges.filter((b) => b.unlocked).length,
  };
}

export function buildPassportShareText(pilotName: string, stats: PilotPassportStats): string {
  const lines = [
    `🛸 Pasaporte de Piloto RPAS · ${pilotName}`,
    `⏱️ ${formatHours(stats.totalSeconds)} acumuladas · ${stats.totalFlights} vuelos`,
    `📍 ${stats.places.length} ${stats.places.length === 1 ? 'lugar volado' : 'lugares volados'}`,
    `🏅 ${stats.unlockedCount}/${stats.badges.length} logros desbloqueados`,
    `Registrado en Zefyrio`,
  ];
  return lines.join('\n');
}
