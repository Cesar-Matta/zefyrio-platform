// Pilot Passport ("Pasaporte de Piloto") — progressive ranks (gamified RPG/Apple Fitness tiers),
// XP calculation, places flown, and 18 unlockable milestones across 4 categories.
// Fully localized in ES / EN / PT.

import type { FlightSessionRow } from '@/lib/api/sessions';
import { formatHours } from '@/lib/flightTotals';
import type { Locale } from '@/lib/i18n/useTranslation';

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

interface RankDef {
  level: number;
  title: Record<Locale, string>;
  minXp: number;
  accent: string;
  badgeText: Record<Locale, string>;
}

const RANK_DEFS: RankDef[] = [
  { level: 1,  title: { es: 'Cadete RPAS',        en: 'RPAS Cadet',         pt: 'Cadete RPAS' },         minXp: 0,     accent: '#64D2FF', badgeText: { es: 'NV. 1',   en: 'LV. 1',   pt: 'NV. 1' } },
  { level: 2,  title: { es: 'Piloto Rookie',      en: 'Rookie Pilot',       pt: 'Piloto Novato' },       minXp: 100,   accent: '#30D158', badgeText: { es: 'NV. 2',   en: 'LV. 2',   pt: 'NV. 2' } },
  { level: 3,  title: { es: 'Piloto Activo',      en: 'Active Pilot',       pt: 'Piloto Ativo' },        minXp: 300,   accent: '#0A84FF', badgeText: { es: 'NV. 3',   en: 'LV. 3',   pt: 'NV. 3' } },
  { level: 4,  title: { es: 'Operador Avanzado',  en: 'Advanced Operator',  pt: 'Operador Avançado' },   minXp: 700,   accent: '#5E5CE6', badgeText: { es: 'NV. 4',   en: 'LV. 4',   pt: 'NV. 4' } },
  { level: 5,  title: { es: 'Especialista Aéreo', en: 'Aerial Specialist',  pt: 'Especialista Aéreo' },  minXp: 1500,  accent: '#BF5AF2', badgeText: { es: 'NV. 5',   en: 'LV. 5',   pt: 'NV. 5' } },
  { level: 6,  title: { es: 'Capitán RPAS',       en: 'RPAS Captain',       pt: 'Capitão RPAS' },        minXp: 3000,  accent: '#FF9F0A', badgeText: { es: 'NV. 6',   en: 'LV. 6',   pt: 'NV. 6' } },
  { level: 7,  title: { es: 'Veterano Nivel I',   en: 'Veteran Tier I',     pt: 'Veterano Nível I' },    minXp: 6000,  accent: '#FF6B00', badgeText: { es: 'VET I',   en: 'VET I',   pt: 'VET I' } },
  { level: 8,  title: { es: 'Veterano Nivel II',  en: 'Veteran Tier II',    pt: 'Veterano Nível II' },   minXp: 12000, accent: '#FF375F', badgeText: { es: 'VET II',  en: 'VET II',  pt: 'VET II' } },
  { level: 9,  title: { es: 'Veterano Nivel III', en: 'Veteran Tier III',   pt: 'Veterano Nível III' },  minXp: 25000, accent: '#FFD60A', badgeText: { es: 'VET III', en: 'VET III', pt: 'VET III' } },
  { level: 10, title: { es: 'Leyenda del Cielo',  en: 'Sky Legend',         pt: 'Lenda dos Céus' },      minXp: 50000, accent: '#32ADE6', badgeText: { es: 'MAX',     en: 'MAX',     pt: 'MAX' } },
];

export function getPilotRanks(locale: Locale = 'es'): PilotRank[] {
  return RANK_DEFS.map((r) => ({
    level: r.level,
    title: r.title[locale],
    minXp: r.minXp,
    accent: r.accent,
    badgeText: r.badgeText[locale],
  }));
}

export const PILOT_RANKS: PilotRank[] = getPilotRanks('es');

const CATEGORY_LABELS: Record<BadgeCategory, Record<Locale, string>> = {
  vuelos: {
    es: 'Constancia y vuelos',
    en: 'Consistency & flights',
    pt: 'Constância e voos',
  },
  horas: {
    es: 'Horas acumuladas',
    en: 'Accumulated hours',
    pt: 'Horas acumuladas',
  },
  exploracion: {
    es: 'Exploración y territorio',
    en: 'Exploration & territory',
    pt: 'Exploração e território',
  },
  maestria: {
    es: 'Maestría y seguridad',
    en: 'Mastery & safety',
    pt: 'Maestria e segurança',
  },
};

export function getBadgeCategoryLabel(category: BadgeCategory, locale: Locale = 'es'): string {
  return CATEGORY_LABELS[category][locale];
}

export const BADGE_CATEGORY_LABEL: Record<BadgeCategory, string> = {
  vuelos: CATEGORY_LABELS.vuelos.es,
  horas: CATEGORY_LABELS.horas.es,
  exploracion: CATEGORY_LABELS.exploracion.es,
  maestria: CATEGORY_LABELS.maestria.es,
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
  locale: Locale = 'es',
): PilotPassportStats {
  const L = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const ranks = getPilotRanks(locale);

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
  for (let i = 0; i < ranks.length; i++) {
    if (xp >= ranks[i].minXp) rankIdx = i;
  }
  const rank = ranks[rankIdx];
  const nextRank = ranks[rankIdx + 1] ?? null;
  const rankProgressPct = nextRank
    ? Math.min(100, Math.max(0, Math.round(((xp - rank.minXp) / (nextRank.minXp - rank.minXp)) * 100)))
    : 100;
  const xpToNext = nextRank ? Math.max(0, nextRank.minXp - xp) : 0;

  const doneLabel = L('Completado', 'Completed', 'Concluído');

  const badges: PassportBadge[] = [
    // Constancia y vuelos
    {
      id: 'first-flight',
      category: 'vuelos',
      title: L('Primer Despegue', 'First Takeoff', 'Primeira Decolagem'),
      description: L('Registra tu primer vuelo en Zefyrio', 'Log your first flight in Zefyrio', 'Registre seu primeiro voo no Zefyrio'),
      unlocked: totalFlights >= 1,
      progressLabel: totalFlights >= 1 ? doneLabel : '0 / 1',
      accent: '#0A84FF',
    },
    {
      id: 'flights-10',
      category: 'vuelos',
      title: L('Piloto Constante', 'Steady Pilot', 'Piloto Constante'),
      description: L('Completa 10 vuelos registrados', 'Complete 10 logged flights', 'Complete 10 voos registrados'),
      unlocked: totalFlights >= 10,
      progressLabel: `${Math.min(totalFlights, 10)} / 10`,
      accent: '#30D158',
    },
    {
      id: 'flights-50',
      category: 'vuelos',
      title: L('Operador Diario', 'Daily Operator', 'Operador Diário'),
      description: L('Alcanza 50 vuelos en tu bitácora', 'Reach 50 flights in your logbook', 'Alcance 50 voos no seu diário'),
      unlocked: totalFlights >= 50,
      progressLabel: `${Math.min(totalFlights, 50)} / 50`,
      accent: '#FF9F0A',
    },
    {
      id: 'flights-100',
      category: 'vuelos',
      title: L('Centurión del Aire', 'Air Centurion', 'Centurião do Ar'),
      description: L('Alcanza 100 vuelos completados', 'Reach 100 completed flights', 'Alcance 100 voos concluídos'),
      unlocked: totalFlights >= 100,
      progressLabel: `${Math.min(totalFlights, 100)} / 100`,
      accent: '#FF375F',
    },
    {
      id: 'flights-250',
      category: 'vuelos',
      title: L('As de Operaciones', 'Operations Ace', 'Ás de Operações'),
      description: L('Supera los 250 vuelos registrados', 'Surpass 250 logged flights', 'Supere 250 voos registrados'),
      unlocked: totalFlights >= 250,
      progressLabel: `${Math.min(totalFlights, 250)} / 250`,
      accent: '#FFD60A',
    },

    // Horas acumuladas
    {
      id: 'hours-10',
      category: 'horas',
      title: L('10 Horas de Vuelo', '10 Flight Hours', '10 Horas de Voo'),
      description: L('Acumula 10 horas totales de operación', 'Accumulate 10 total flight hours', 'Acumule 10 horas totais de operação'),
      unlocked: totalHours >= 10,
      progressLabel: `${Math.min(totalHours, 10).toFixed(1)} / 10 h`,
      accent: '#64D2FF',
    },
    {
      id: 'hours-50',
      category: 'horas',
      title: L('50 Horas · Experto', '50 Hours · Expert', '50 Horas · Especialista'),
      description: L('Acumula 50 horas de vuelo', 'Accumulate 50 flight hours', 'Acumule 50 horas de voo'),
      unlocked: totalHours >= 50,
      progressLabel: `${Math.min(totalHours, 50).toFixed(1)} / 50 h`,
      accent: '#5E5CE6',
    },
    {
      id: 'hours-100',
      category: 'horas',
      title: L('100 Horas · Veterano I', '100 Hours · Veteran I', '100 Horas · Veterano I'),
      description: L('Alcanza el club de las 100 horas', 'Join the 100-hour club', 'Entre para o clube das 100 horas'),
      unlocked: totalHours >= 100,
      progressLabel: `${Math.min(totalHours, 100).toFixed(0)} / 100 h`,
      accent: '#BF5AF2',
    },
    {
      id: 'hours-250',
      category: 'horas',
      title: L('250 Horas · Veterano II', '250 Hours · Veteran II', '250 Horas · Veterano II'),
      description: L('250 horas acumuladas en el aire', '250 accumulated hours in the air', '250 horas acumuladas no ar'),
      unlocked: totalHours >= 250,
      progressLabel: `${Math.min(totalHours, 250).toFixed(0)} / 250 h`,
      accent: '#FF6B00',
    },
    {
      id: 'hours-500',
      category: 'horas',
      title: L('500 Horas · Veterano III', '500 Hours · Veteran III', '500 Horas · Veterano III'),
      description: L('Maestría profesional de 500 horas', '500-hour professional mastery', 'Maestria profissional de 500 horas'),
      unlocked: totalHours >= 500,
      progressLabel: `${Math.min(totalHours, 500).toFixed(0)} / 500 h`,
      accent: '#FFD60A',
    },

    // Exploración y territorio
    {
      id: 'explorer-3',
      category: 'exploracion',
      title: L('Explorador', 'Explorer', 'Explorador'),
      description: L('Vuela en 3 lugares distintos', 'Fly in 3 different locations', 'Voe em 3 locais diferentes'),
      unlocked: places.length >= 3,
      progressLabel: `${Math.min(places.length, 3)} / 3`,
      accent: '#30D158',
    },
    {
      id: 'traveler-10',
      category: 'exploracion',
      title: L('Viajero Aéreo', 'Air Traveler', 'Viajante Aéreo'),
      description: L('Vuela en 10 ubicaciones diferentes', 'Fly in 10 different locations', 'Voe em 10 localizações diferentes'),
      unlocked: places.length >= 10,
      progressLabel: `${Math.min(places.length, 10)} / 10`,
      accent: '#0A84FF',
    },
    {
      id: 'cartographer-25',
      category: 'exploracion',
      title: L('Cartógrafo', 'Cartographer', 'Cartógrafo'),
      description: L('Conquista 25 ubicaciones distintas', 'Conquer 25 distinct locations', 'Conquiste 25 localizações distintas'),
      unlocked: places.length >= 25,
      progressLabel: `${Math.min(places.length, 25)} / 25`,
      accent: '#5E5CE6',
    },

    // Maestría y seguridad
    {
      id: 'night-owl',
      category: 'maestria',
      title: L('Vuelo Nocturno', 'Night Flight', 'Voo Noturno'),
      description: L('Completa una operación antes de 06:00 o tras 19:00', 'Complete an operation before 06:00 or after 19:00', 'Conclua uma operação antes das 06:00 ou após 19:00'),
      unlocked: nightFlights >= 1,
      progressLabel: nightFlights >= 1 ? `${nightFlights} ${L('noct.', 'night', 'not.')}` : '0 / 1',
      accent: '#BF5AF2',
    },
    {
      id: 'safety-5',
      category: 'maestria',
      title: L('Disciplina Pre-Vuelo', 'Pre-Flight Discipline', 'Disciplina Pré-Voo'),
      description: L('5 vuelos con checklist de seguridad completo', '5 flights with complete safety checklist', '5 voos com checklist de segurança completo'),
      unlocked: checkedFlights >= 5,
      progressLabel: `${Math.min(checkedFlights, 5)} / 5`,
      accent: '#34C759',
    },
    {
      id: 'safety-25',
      category: 'maestria',
      title: L('Seguridad Impecable', 'Flawless Safety', 'Segurança Impecável'),
      description: L('25 vuelos con checklist y espacio aéreo verificado', '25 flights with verified checklist & airspace', '25 voos com checklist e espaço aéreo verificados'),
      unlocked: checkedFlights >= 25,
      progressLabel: `${Math.min(checkedFlights, 25)} / 25`,
      accent: '#30D158',
    },
    {
      id: 'multi-fleet',
      category: 'maestria',
      title: L('Multiflotilla', 'Multi-Fleet', 'Multifrota'),
      description: L('Opera al menos 2 drones distintos', 'Operate at least 2 different drones', 'Opere pelo menos 2 drones diferentes'),
      unlocked: dronesUsed >= 2,
      progressLabel: `${Math.min(dronesUsed, 2)} / 2`,
      accent: '#64D2FF',
    },
    {
      id: 'battery-marathon',
      category: 'maestria',
      title: L('Maratón de Baterías', 'Battery Marathon', 'Maratona de Baterias'),
      description: L('Acumula 50 baterías voladas en misiones', 'Accumulate 50 batteries flown in missions', 'Acumule 50 baterias voadas em missões'),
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

export function buildPassportShareText(
  pilotName: string,
  stats: PilotPassportStats,
  locale: Locale = 'es',
): string {
  const L = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const intlLocale = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es';
  const placeWord = stats.places.length === 1
    ? L('lugar volado', 'place flown', 'local voado')
    : L('lugares volados', 'places flown', 'locais voados');
  const lines = [
    `🛸 ${L('Pasaporte de Piloto RPAS', 'RPAS Pilot Passport', 'Passaporte de Piloto RPAS')} · ${pilotName}`,
    `🎖️ ${L('Rango', 'Rank', 'Patente')}: ${stats.rank.title} (${L('Nivel', 'Level', 'Nível')} ${stats.rank.level} · ${stats.xp.toLocaleString(intlLocale)} XP)`,
    `⏱️ ${formatHours(stats.totalSeconds)} ${L('acumuladas', 'logged', 'acumuladas')} · ${stats.totalFlights} ${L('vuelos', 'flights', 'voos')}`,
    `📍 ${stats.places.length} ${placeWord}`,
    `🏅 ${stats.unlockedCount}/${stats.badges.length} ${L('hitos desbloqueados', 'milestones unlocked', 'marcos desbloqueados')}`,
    L('Registrado en Zefyrio', 'Logged with Zefyrio', 'Registrado no Zefyrio'),
  ];
  return lines.join('\n');
}
