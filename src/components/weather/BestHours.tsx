"use client";
import { useMemo, useState } from 'react';
import { useStore } from '@/store/useStore';
import { DRONE_LIMITS } from '@/lib/limits';
import { judgeHours, bestWindow, type HourStatus } from '@/lib/bestHours';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { localizeText } from '@/lib/i18n/localizeDynamic';

const TONE: Record<HourStatus, string> = {
  GO: 'var(--color-system-green)',
  CAUTION: 'var(--color-system-orange)',
  'NO-GO': 'var(--color-system-red)',
};

// Device's local time, like the wind table.
const hourLabel = (iso: string) => {
  const h = new Date(iso).getHours();
  return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
};

export default function BestHours({ lat, lon, droneName }: { lat: number; lon: number; droneName: string | null }) {
  const data = useStore(s => s.telemetryData);
  const { tr, locale } = useTranslation();
  const [sel, setSel] = useState<number | null>(null);

  const WORD_LOC: Record<HourStatus, string> = {
    GO: tr('Apto', 'Go', 'Apto'),
    CAUTION: tr('Precaución', 'Caution', 'Atenção'),
    'NO-GO': tr('No volar', 'No-Fly', 'Não voar'),
  };

  const verdicts = useMemo(
    () => data?.windForecast && !data.isSample
      ? judgeHours(data.windForecast, data.kpForecast ?? [], data.limits ?? DRONE_LIMITS, lat, lon)
      : [],
    [data, lat, lon],
  );
  if (verdicts.length === 0) return null;

  const win = bestWindow(verdicts);
  // e.g. MET Norway gives no hourly visibility: say so instead of "no hours".
  const gap = verdicts.find(v => v.dataGap && !v.night);
  const pick = sel !== null && sel < verdicts.length ? verdicts[sel] : null;
  const custom = data?.limits && (data.limits.gustsKmh !== DRONE_LIMITS.gustsKmh || data.limits.wind120mKmh !== DRONE_LIMITS.wind120mKmh);

  return (
    <section className="z-card rounded-xl p-4 flex flex-col gap-3" style={{ border: '1px solid var(--z-border)' }} aria-label={tr('Mejores horas para volar', 'Best hours to fly', 'Melhores horários para voar')}>
      <div>
        <h3 className="text-sm font-medium" style={{ color: 'var(--z-text)' }}>{tr('Mejores horas para volar', 'Best hours to fly', 'Melhores horários para voar')}</h3>
        <p className="text-xs mt-0.5" style={{ color: 'var(--z-muted)' }}>
          {win
            ? `${tr('Mejor tramo con luz:', 'Best daylight window:', 'Melhor janela com luz:')} ${new Date(verdicts[win.start].time).getDate() !== new Date().getDate() ? tr('mañana, ', 'tomorrow, ', 'amanhã, ') : tr('hoy, ', 'today, ', 'hoje, ')}${hourLabel(verdicts[win.start].time)} ${tr('a', 'to', 'às')} ${hourLabel(new Date(Date.parse(verdicts[win.end].time) + 3_600_000).toISOString())}`
            : gap
              ? tr(`No podemos marcar horas aptas: el pronóstico por horas no trae ${gap.reason.replace('Sin dato de ', '')}.`, 'Cannot highlight safe hours: hourly forecast is missing data.', 'Não é possível marcar horários aptos: faltam dados na previsão por hora.')
              : tr('En las próximas 24 horas no hay horas aptas con luz de día.', 'No safe daylight hours in the next 24 hours.', 'Nas próximas 24 horas não há horários aptos com luz do dia.')}
        </p>
      </div>

      <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex gap-0.5 min-w-max">
          {verdicts.map((v, i) => (
            <button
              key={v.time}
              type="button"
              onClick={() => setSel(sel === i ? null : i)}
              aria-pressed={sel === i}
              aria-label={`${hourLabel(v.time)}: ${WORD_LOC[v.status]}${v.night ? tr(', de noche', ', night', ', noite') : ''}. ${v.reason}`}
              className="w-9 min-h-11 shrink-0 flex flex-col items-center justify-end gap-1 rounded-md pb-1 pt-1"
              style={{ outline: sel === i ? '2px solid var(--z-text)' : 'none', outlineOffset: -2 }}
            >
              <span className="w-full h-5 rounded-sm" style={{ background: TONE[v.status], opacity: v.night ? 0.45 : 1 }} />
              <span className="text-[10px] font-semibold leading-none" style={{ color: 'var(--z-text)' }}>{hourLabel(v.time)}</span>
              <span className="text-[9px] leading-none" style={{ color: 'var(--z-muted)' }}>{v.night ? tr('noche', 'night', 'noite') : ' '}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs" style={{ color: 'var(--z-text)' }} aria-live="polite">
        {pick
          ? <><strong style={{ color: TONE[pick.status] }}>{hourLabel(pick.time)} · {WORD_LOC[pick.status]}</strong>{pick.night ? tr(' · de noche', ' · night', ' · noite') : ''} — {localizeText(pick.reason, locale)}</>
          : tr('Toca una hora para ver por qué.', 'Tap any hour to see details.', 'Toque em um horário para ver o motivo.')}
      </p>
      <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
        {custom && droneName
          ? tr(`Con los límites de viento de tu ${droneName}.`, `Using wind limits for your ${droneName}.`, `Usando os limites de vento do seu ${droneName}.`)
          : tr('Con los límites de viento de la app.', 'Using default app wind limits.', 'Usando os limites de vento do app.')}{' '}
        {tr('Solo mira el clima: las zonas restringidas siguen aplicando.', 'Weather only: restricted airspace still applies.', 'Apenas clima: áreas restritas continuam valendo.')}
      </p>
    </section>
  );
}
