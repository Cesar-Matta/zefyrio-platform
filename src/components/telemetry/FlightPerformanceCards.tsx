"use client";
// FlightPerformanceCards — Apple-style cards for Dew Point / Condensation Risk,
// Density Altitude / QNH Pressure, and Real Battery Endurance Estimate.

import { Droplet, Mountain, BatteryCharging } from 'lucide-react';
import { condensationRisk, estimatedFlightMinutes } from '@/lib/weather/derive';
import { useActiveDrone, usePilotSettings } from '@/components/profile/usePilotData';
import { fromC, tempUnitLabel } from '@/lib/units';
import { fromFt } from '@/lib/flightForm';
import { droneLabel } from '@/lib/api/pilot';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { localizeText } from '@/lib/i18n/localizeDynamic';

interface FlightPerformanceCardsProps {
  temperature: number;
  dewPoint: number | null;
  elevationM?: number | null;
  pressureHpa?: number | null;
  densityAltitudeFt?: number | null;
  windKmh: number;
}

export default function FlightPerformanceCards({
  temperature,
  dewPoint,
  elevationM = null,
  pressureHpa = null,
  densityAltitudeFt = null,
  windKmh,
}: FlightPerformanceCardsProps) {
  const { tr, locale } = useTranslation();
  const settings = usePilotSettings();
  const activeDrone = useActiveDrone();
  const tUnit = settings.tempUnit ?? 'c';
  const altUnit = settings.altitudeUnit ?? 'ft';

  const cond = condensationRisk(temperature, dewPoint);
  const condColor = !cond
    ? 'var(--z-muted)'
    : cond.level === 'high'
      ? 'var(--color-system-red)'
      : cond.level === 'moderate'
        ? 'var(--color-system-orange)'
        : 'var(--color-system-green)';

  const daColor = densityAltitudeFt == null
    ? 'var(--z-muted)'
    : densityAltitudeFt >= 7000
      ? 'var(--color-system-red)'
      : densityAltitudeFt >= 4500
        ? 'var(--color-system-orange)'
        : 'var(--color-system-green)';

  const daLabel = densityAltitudeFt == null
    ? tr('Sin dato de elevación', 'No elevation data', 'Sem dado de altitude')
    : densityAltitudeFt >= 7000
      ? tr('Aire muy delgado · menos empuje', 'Very thin air · reduced lift', 'Ar muito rarefeito · menos sustentação')
      : densityAltitudeFt >= 4500
        ? tr('Altura moderada · menor autonomía', 'Moderate altitude · less flight time', 'Altitude moderada · menor autonomia')
        : tr('Buena densidad del aire', 'Good air density', 'Boa densidade do ar');

  const nominalMin = activeDrone?.flight_time_min ?? 30;
  const endurance = estimatedFlightMinutes(nominalMin, densityAltitudeFt, windKmh);

  return (
    <div className="flex flex-col gap-3 w-full">
      <div className="grid grid-cols-2 gap-3">
        {/* Dew Point & Condensation Risk */}
        <div
          className="rounded-[22px] p-4 flex flex-col justify-between gap-2.5"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
        >
          <div className="flex items-center gap-1.5">
            <Droplet className="w-3.5 h-3.5" style={{ color: condColor }} />
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
              {tr('Punto de rocío', 'Dew Point', 'Ponto de orvalho')}
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-[30px] font-bold leading-none tabular-nums" style={{ color: 'var(--z-text)' }}>
                {dewPoint !== null ? `${fromC(dewPoint, tUnit)}°` : '—'}
              </span>
              {dewPoint !== null && (
                <span className="text-[11px] font-semibold" style={{ color: 'var(--z-muted)' }}>
                  {tempUnitLabel(tUnit).replace('°', '')}
                </span>
              )}
            </div>
            <p className="text-[11px] font-semibold mt-1" style={{ color: condColor }}>
              {cond ? localizeText(cond.label, locale) : tr('Sin lectura', 'No reading', 'Sem leitura')}
            </p>
          </div>
          <p className="text-[11px] leading-snug" style={{ color: 'var(--z-muted)' }}>
            {cond ? `${tr('Margen', 'Spread', 'Margem')} ${cond.spreadC.toFixed(1)} °C · ${localizeText(cond.tip, locale)}` : tr('No disponible para este punto.', 'Unavailable for this point.', 'Indisponível para este ponto.')}
          </p>
        </div>

        {/* Density Altitude & QNH */}
        <div
          className="rounded-[22px] p-4 flex flex-col justify-between gap-2.5"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
        >
          <div className="flex items-center gap-1.5">
            <Mountain className="w-3.5 h-3.5" style={{ color: daColor }} />
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
              {tr('Altitud densidad', 'Density Altitude', 'Altitude densidade')}
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-[28px] font-bold leading-none tabular-nums" style={{ color: daColor }}>
                {densityAltitudeFt !== null ? fromFt(densityAltitudeFt, altUnit).toLocaleString('es') : '—'}
              </span>
              {densityAltitudeFt !== null && (
                <span className="text-[11px] font-semibold" style={{ color: 'var(--z-muted)' }}>{altUnit}</span>
              )}
            </div>
            <p className="text-[11px] font-semibold mt-1" style={{ color: daColor }}>{daLabel}</p>
          </div>
          <p className="text-[11px] leading-snug font-data" style={{ color: 'var(--z-muted)' }}>
            {elevationM != null ? `Elev. ${Math.round(elevationM)} m` : 'Elev. —'}
            {pressureHpa != null ? ` · QNH ${Math.round(pressureHpa)} hPa` : ''}
          </p>
        </div>
      </div>

      {/* Real Battery Endurance Estimate */}
      <section
        className="rounded-[22px] p-4 flex flex-col gap-2"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BatteryCharging className="w-4 h-4" style={{ color: 'var(--color-system-green)' }} />
            <div>
              <p className="text-[13px] font-bold leading-tight" style={{ color: 'var(--z-text)' }}>
                {tr('Autonomía real estimada por batería', 'Estimated real battery flight time', 'Autonomia real estimada por bateria')}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
                {activeDrone?.flight_time_min
                  ? `${droneLabel(activeDrone)} (${nominalMin} min ${tr('nominal', 'rated', 'nominal')})`
                  : tr(`Referencia ${nominalMin} min (configura tu dron en Mis drones)`, `Reference ${nominalMin} min (set your drone in My Drones)`, `Referência ${nominalMin} min (configure seu drone em Meus drones)`)}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[26px] font-bold tabular-nums leading-none" style={{ color: 'var(--color-system-green)' }}>
              ~{endurance.usableMin}
            </span>
            <span className="text-[12px] font-semibold ml-0.5" style={{ color: 'var(--z-muted)' }}>min</span>
          </div>
        </div>
        <p className="text-[11px] leading-snug" style={{ color: 'var(--z-muted)' }}>
          {localizeText(endurance.reason, locale)}
        </p>
      </section>
    </div>
  );
}
