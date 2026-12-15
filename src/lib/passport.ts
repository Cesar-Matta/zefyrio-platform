// Pilot Passport ("Pasaporte de Piloto") — progressive ranks (gamified RPG/Apple Fitness tiers),
// XP calculation, places flown, and 18 unlockable milestones across 4 categories.

import type { FlightSessionRow } from '@/lib/api/sessions';
import { formatHours } from '@/lib/flightTotals';

export type BadgeCategory = 'vuelos' | 'horas' | 'exploracion' | 'maestria';

export interface PassportBadge {
  id: string;
  category: BadgeCategory;
  title: string;
  description: string;
  unlocked: boolean;
  progressLabel: string;
  accent: string;
}

export interface PilotRank {
  level: number;
  title: string;
  minXp: number;
  accent: string;
  badgeText: string;
}

export const PILOT_RANKS: PilotRank[] = [
  { level: 1,  title: 'Cadete RPAS',         minXp: 0,     accent: '#64D2FF', badgeText: 'NV. 1' },
  { level: 2,  title: 'Piloto Rookie',       minXp: 100,   accent: '#30D158', badgeText: 'NV. 2' },
  { level: 3,  title: 'Piloto Activo',       minXp: 300,   accent: '#0A84FF', badgeText: 'NV. 3' },
  { level: 4,  title: 'Operador Avanzado',   minXp: 700,   accent: '#5E5CE6', badgeText: 'NV. 4' },
  { level: 5,  title: 'Especialista Aéreo',  minXp: 1500,  accent: '#BF5AF2', badgeText: 'NV. 5' },
  { level: 6,  title: 'Capitán RPAS',        minXp: 3000,  accent: '#FF9F0A', badgeText: 'NV. 6' },
  { level: 7,  title: 'Veterano Nivel I',    minXp: 6000,  accent: '#FF6B00', badgeText: 'VET I' },
  { level: 8,  title: 'Veterano Nivel II',   minXp: 12000, accent: '#FF375F', badgeText: 'VET II' },
  { level: 9,  title: 'Veterano Nivel III',  minXp: 25000, accent: '#FFD60A', badgeText: 'VET III' },
  { level: 10, title: 'Leyenda del Cielo',   minXp: 50000, accent: '#32ADE6', badgeText: 'MAX' },
];

export const BADGE_CATEGORY_LABEL: Record<BadgeCategory, string> = {
  vuelos: 'Constancia y vuelos',
  horas: 'Horas acumuladas',
  exploracion: 'Exploración y territorio',
  maestria: 'Maestría y seguridad',
};

export interface PilotPassportStats {
  totalFlights: number;
  totalHours: number;
  totalSeconds: number;
  places: string[];
  dronesUsed: number;
  batteriesUsed: number;
  maxAltitudeFt: number | null;
  nightFlights: number;
  checkedFlights: number;
  checklistRatePct: number;
  activeDays: number;
  xp: number;
  rank: PilotRank;
  nextRank: PilotRank | null;
  rankProgressPct: number;
  xpToNext: number;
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
  const daysSet = new Set<string>();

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

    if (s.started_at) {
      const d = new Date(s.started_at);
      if (!Number.isNaN(d.getTime())) {
        daysSet.add(d.toISOString().slice(0, 10));
        const h = d.getHours();
        if (h < 6 || h >= 19) nightFlights++;
      }
    }

    if (s.preflight_done && s.airspace_checked) checkedFlights++;
  }

  const totalFlights = sessions.length;
  const safePrior = Math.max(0, priorHours);
  const totalHours = Math.round(((totalSeconds / 3600) + safePrior) * 10) / 10;
  const places = Array.from(placesSet.values());
  const dronesUsed = dronesSet.size;
  const activeDays = daysSet.size;
  const checklistRatePct = totalFlights > 0 ? Math.round((checkedFlights / totalFlights) * 100) : 0;

  // Transparent XP formula: rewards daily flyers, hours, new places, and pre-flight discipline
  const xp = Math.round(
    totalFlights * 40 +
    totalHours * 120 +
    places.length * 60 +
    checkedFlights * 25 +
    nightFlights * 50 +
    dronesUsed * 80,
  );

  let rankIdx = 0;
  for (let i = 0; i < PILOT_RANKS.length; i++) {
    if (xp >= PILOT_RANKS[i].minXp) rankIdx = i;
  }
  const rank = PILOT_RANKS[rankIdx];
  const nextRank = PILOT_RANKS[rankIdx + 1] ?? null;
  const rankProgressPct = nextRank
    ? Math.min(100, Math.max(0, Math.round(((xp - rank.minXp) / (nextRank.minXp - rank.minXp)) * 100)))
    : 100;
  const xpToNext = nextRank ? Math.max(0, nextRank.minXp - xp) : 0;

  const badges: PassportBadge[] = [
    // Constancia y vuelos
    {
      id: 'first-flight',
      category: 'vuelos',
      title: 'Primer Despegue',
      description: 'Registra tu primer vuelo en Zefyrio',
      unlocked: totalFlights >= 1,
      progressLabel: totalFlights >= 1 ? 'Completado' : '0 / 1',
      accent: '#0A84FF',
    },
    {
      id: 'flights-10',
      category: 'vuelos',
      title: 'Piloto Constante',
      description: 'Completa 10 vuelos registrados',
      unlocked: totalFlights >= 10,
      progressLabel: `${Math.min(totalFlights, 10)} / 10`,
      accent: '#30D158',
    },
    {
      id: 'flights-50',
      category: 'vuelos',
      title: 'Operador Diario',
      description: 'Alcanza 50 vuelos en tu bitácora',
      unlocked: totalFlights >= 50,
      progressLabel: `${Math.min(totalFlights, 50)} / 50`,
      accent: '#FF9F0A',
    },
    {
      id: 'flights-100',
      category: 'vuelos',
      title: 'Centurión del Aire',
      description: 'Alcanza 100 vuelos completados',
      unlocked: totalFlights >= 100,
      progressLabel: `${Math.min(totalFlights, 100)} / 100`,
      accent: '#FF375F',
    },
    {
      id: 'flights-250',
      category: 'vuelos',
      title: 'As de Operaciones',
      description: 'Supera los 250 vuelos registrados',
      unlocked: totalFlights >= 250,
      progressLabel: `${Math.min(totalFlights, 250)} / 250`,
      accent: '#FFD60A',
    },

    // Horas acumuladas
    {
      id: 'hours-10',
      category: 'horas',
      title: '10 Horas de Vuelo',
      description: 'Acumula 10 horas totales de operación',
      unlocked: totalHours >= 10,
      progressLabel: `${Math.min(totalHours, 10).toFixed(1)} / 10 h`,
      accent: '#64D2FF',
    },
    {
      id: 'hours-50',
      category: 'horas',
      title: '50 Horas · Experto',
      description: 'Acumula 50 horas de vuelo',
      unlocked: totalHours >= 50,
      progressLabel: `${Math.min(totalHours, 50).toFixed(1)} / 50 h`,
      accent: '#5E5CE6',
    },
    {
      id: 'hours-100',
      category: 'horas',
      title: '100 Horas · Veterano I',
      description: 'Alcanza el club de las 100 horas',
      unlocked: totalHours >= 100,
      progressLabel: `${Math.min(totalHours, 100).toFixed(0)} / 100 h`,
      accent: '#BF5AF2',
    },
    {
      id: 'hours-250',
      category: 'horas',
      title: '250 Horas · Veterano II',
      description: '250 horas acumuladas en el aire',
      unlocked: totalHours >= 250,
      progressLabel: `${Math.min(totalHours, 250).toFixed(0)} / 250 h`,
      accent: '#FF6B00',
    },
    {
      id: 'hours-500',
      category: 'horas',
      title: '500 Horas · Veterano III',
      description: 'Maestría profesional de 500 horas',
      unlocked: totalHours >= 500,
      progressLabel: `${Math.min(totalHours, 500).toFixed(0)} / 500 h`,
      accent: '#FFD60A',
    },

    // Exploración y territorio
    {
      id: 'explorer-3',
      category: 'exploracion',
      title: 'Explorador',
      description: 'Vuela en 3 lugares distintos',
      unlocked: places.length >= 3,
      progressLabel: `${Math.min(places.length, 3)} / 3`,
      accent: '#30D158',
    },
    {
      id: 'traveler-10',
      category: 'exploracion',
      title: 'Viajero Aéreo',
      description: 'Vuela en 10 ubicaciones diferentes',
      unlocked: places.length >= 10,
      progressLabel: `${Math.min(places.length, 10)} / 10`,
      accent: '#0A84FF',
    },
    {
      id: 'cartographer-25',
      category: 'exploracion',
      title: 'Cartógrafo',
      description: 'Conquista 25 ubicaciones distintas',
      unlocked: places.length >= 25,
      progressLabel: `${Math.min(places.length, 25)} / 25`,
      accent: '#5E5CE6',
    },

    // Maestría y seguridad
    {
      id: 'night-owl',
      category: 'maestria',
      title: 'Vuelo Nocturno',
      description: 'Completa una operación antes de 06:00 o tras 19:00',
      unlocked: nightFlights >= 1,
      progressLabel: nightFlights >= 1 ? `${nightFlights} noct.` : '0 / 1',
      accent: '#BF5AF2',
    },
    {
      id: 'safety-5',
      category: 'maestria',
      title: 'Disciplina Pre-Vuelo',
      description: '5 vuelos con checklist de seguridad completo',
      unlocked: checkedFlights >= 5,
      progressLabel: `${Math.min(checkedFlights, 5)} / 5`,
      accent: '#34C759',
    },
    {
      id: 'safety-25',
      category: 'maestria',
      title: 'Seguridad Impecable',
      description: '25 vuelos con checklist y espacio aéreo verificado',
      unlocked: checkedFlights >= 25,
      progressLabel: `${Math.min(checkedFlights, 25)} / 25`,
      accent: '#30D158',
    },
    {
      id: 'multi-fleet',
      category: 'maestria',
      title: 'Multiflotilla',
      description: 'Opera al menos 2 drones distintos',
      unlocked: dronesUsed >= 2,
      progressLabel: `${Math.min(dronesUsed, 2)} / 2`,
      accent: '#64D2FF',
    },
    {
      id: 'battery-marathon',
      category: 'maestria',
      title: 'Maratón de Baterías',
      description: 'Acumula 50 baterías voladas en misiones',
      unlocked: batteriesUsed >= 50,
      progressLabel: `${Math.min(batteriesUsed, 50)} / 50`,
      accent: '#FF9F0A',
    },
  ];

  return {
    totalFlights,
    totalHours,
    totalSeconds: totalSeconds + Math.round(safePrior * 3600),
    places,
    dronesUsed,
    batteriesUsed,
    maxAltitudeFt,
    nightFlights,
    checkedFlights,
    checklistRatePct,
    activeDays,
    xp,
    rank,
    nextRank,
    rankProgressPct,
    xpToNext,
    badges,
    unlockedCount: badges.filter((b) => b.unlocked).length,
  };
}

export function buildPassportShareText(pilotName: string, stats: PilotPassportStats): string {
  const lines = [
    `🛸 Pasaporte de Piloto RPAS · ${pilotName}`,
    `🎖️ Rango: ${stats.rank.title} (Nivel ${stats.rank.level} · ${stats.xp.toLocaleString('es')} XP)`,
    `⏱️ ${formatHours(stats.totalSeconds)} acumuladas · ${stats.totalFlights} vuelos`,
    `📍 ${stats.places.length} ${stats.places.length === 1 ? 'lugar volado' : 'lugares volados'}`,
    `🏅 ${stats.unlockedCount}/${stats.badges.length} hitos desbloqueados`,
    `Registrado en Zefyrio`,
  ];
  return lines.join('\n');
}
