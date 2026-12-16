// factors.ts — Compute a structured breakdown of every safety factor that
// goes into the GO/CAUTION/NO-GO decision. Mirrors UAV Forecast's table.

import type { Locale, TelemetryData } from '@/store/useStore';
import { kt } from '@/lib/units';
import { DRONE_LIMITS, type DroneLimits } from '@/lib/limits';

export type FactorTier = 'good' | 'warn' | 'bad' | 'info';

export interface Factor {
  label: string;        // "Ráfagas"
  value: string;        // "10 kt"
  threshold: string;    // "≤ 30" or "—" for informational
  tier: FactorTier;     // good = green, warn = amber, bad = red, info = neutral
}

// Drone thresholds: the same limits the decision engine judged this reading
// with (the usual drone's, see src/lib/limits.ts).
function thresholds(L: DroneLimits) {
  return {
    gustsBad:  L.gustsKmh,
    gustsWarn: L.gustsCautionKmh,
    wind400Bad:  L.wind120mKmh,
    wind400Warn: L.wind120mCautionKmh,
    visKmGood: L.visCautionM / 1000,
    cloudBaseFtGood: 400,
    gpsAccuracyGoodM: 15,
    kpBad: L.kpStorm,
    kpWarn: L.kpWarn,
  };
}

// Shown only when no source, saved reading or calculation gives the value;
// the panel's message then says what to check on site.
const SIN = '—';

// "METAR MHTG a 12 km, hace 20 min" -> "METAR MHTG"; "estimado con ..." -> "estimado".
function short(label: string): string {
  if (label.startsWith('METAR ')) return label.split(' a ')[0];
  if (label.startsWith('estimado')) return 'estimado';
  const m = label.match(/hace .+$/);
  return m ? m[0] : label;
}

export function computeFactors(data: TelemetryData, locale: Locale = 'es'): Factor[] {
  const tr = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const T = thresholds(data.limits ?? DRONE_LIMITS);
  const num = (v: string | null | undefined): number | null => {
    if (v === null || v === undefined) return null;
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : null;
  };
  const sfcWind = num(data.surfaceWind?.speedStr);
  const gusts   = num(data.maxGusts);
  const wind400 = data.verticalProfile?.find(l => l.alt === '400ft')?.speed ?? null;
  const visKm   = num(data.visibility);
  const rain    = data.precipMm;

  // A value no source gave is never "good": it shows in amber. Values from
  // another source, an older reading or a calculation carry a short note.
  const notes = data.fieldNotes ?? {};
  const withNote = (v: string, k: keyof typeof notes) => (notes[k] ? `${v} · ${short(notes[k]!)}` : v);
  return [
    {
      label: tr('Ráfagas', 'Gusts', 'Rajadas'),
      value: gusts === null ? SIN : withNote(`${kt(gusts)} kt`, 'gust'),
      threshold: `≤ ${kt(T.gustsBad)} kt`,
      tier: gusts === null ? 'warn' : gusts > T.gustsBad ? 'bad' : gusts > T.gustsWarn ? 'warn' : 'good',
    },
    {
      label: tr('Viento sup.', 'Surface wind', 'Vento sup.'),
      value: sfcWind === null ? SIN : `${kt(sfcWind)} kt`,
      threshold: '—',
      tier: 'info',
    },
    {
      label: tr('Viento 400 ft', 'Wind 400 ft', 'Vento 400 ft'),
      value: wind400 === null ? SIN : withNote(`${kt(wind400)} kt`, 'wind120'),
      threshold: `≤ ${kt(T.wind400Bad)} kt`,
      tier: wind400 === null ? 'warn' : wind400 > T.wind400Bad ? 'bad' : wind400 > T.wind400Warn ? 'warn' : 'good',
    },
    {
      label: tr('Lluvia', 'Rain', 'Chuva'),
      value: rain === null ? (data.fieldNotes?.precip ? tr('Lluvia reportada', 'Rain reported', 'Chuva reportada') : SIN) : withNote(`${rain.toFixed(1)} mm/h`, 'precip'),
      threshold: '0 mm',
      tier: rain === null ? 'warn' : rain > 0 ? 'bad' : 'good',
    },
    {
      label: tr('Visibilidad', 'Visibility', 'Visibilidade'),
      value: visKm === null ? SIN : withNote(`${visKm} km`, 'vis'),
      threshold: `≥ ${T.visKmGood} km`,
      tier: visKm === null ? 'warn' : visKm >= T.visKmGood ? 'good' : 'warn',
    },
    {
      label: tr('Techo (estimado)', 'Ceiling (est.)', 'Teto (est.)'),
      value: data.cloudBase === null ? SIN : data.cloudBase >= 10000 ? '> 10k ft' : `~${data.cloudBase.toLocaleString(locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es')} ft`,
      threshold: `≥ ${T.cloudBaseFtGood} ft`,
      tier: data.cloudBase === null ? 'warn' : data.cloudBase >= T.cloudBaseFtGood ? 'good' : 'warn',
    },
    {
      label: tr('Nubosidad', 'Cloud cover', 'Nebulosidade'),
      value: data.clouds === null ? SIN : `${Math.round(data.clouds)}%`,
      threshold: '—',
      tier: 'info',
    },
    {
      label: tr('Temperatura', 'Temperature', 'Temperatura'),
      value: `${data.temperature.toFixed(0)}°C`,
      threshold: '—',
      tier: 'info',
    },
    {
      label: tr('Punto rocío', 'Dew point', 'Ponto de orvalho'),
      value: data.dewPoint === null ? SIN : `${data.dewPoint.toFixed(0)}°C`,
      threshold: '—',
      tier: 'info',
    },
    {
      label: tr('Precisión GPS', 'GPS accuracy', 'Precisão GPS'),
      value: data.gpsAccuracyM === null ? tr('Sin GPS', 'No GPS', 'Sem GPS') : `±${data.gpsAccuracyM} m`,
      threshold: `≤ ${T.gpsAccuracyGoodM} m`,
      tier: data.gpsAccuracyM === null ? 'info' : data.gpsAccuracyM <= T.gpsAccuracyGoodM ? 'good' : 'warn',
    },
    {
      label: tr('Índice Kp', 'Kp Index', 'Índice Kp'),
      value: data.kpIndex === null ? SIN : data.kpIndex.toFixed(1),
      threshold: `≤ ${T.kpBad}`,
      tier: data.kpIndex === null ? 'warn' : data.kpIndex > T.kpBad ? 'bad' : data.kpIndex > T.kpWarn ? 'warn' : 'good',
    },
  ];
}
