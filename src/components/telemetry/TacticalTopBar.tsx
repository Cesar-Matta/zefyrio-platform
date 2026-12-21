import React from 'react';
import { ShieldAlert, ShieldCheck, Shield, Navigation, Satellite, Wind } from 'lucide-react';
import { SurfaceWind } from '@/store/useStore';
import { formatKpBlock } from '@/lib/kpFormat';
import { usePlaceClock } from '@/lib/usePlaceClock';
import { kt } from '@/lib/units';
import { DRONE_LIMITS, type DroneLimits } from '@/lib/limits';
import { useTranslation } from '@/lib/i18n/useTranslation';

interface TacticalTopBarProps {
  // GPS accuracy in meters; null when the location is not from a GPS fix.
  gpsAccuracyM: number | null;
  kpIndex: number | null;
  kpTime?: string | null;
  surfaceWind: SurfaceWind;
  maxGusts: string | null;   // km/h
  // False when the last weather update failed: the values shown are not current.
  online?: boolean;
  /** Limits the reading was judged with, so the colours match the decision. */
  limits?: DroneLimits;
}

export default function TacticalTopBar({ gpsAccuracyM, kpIndex, kpTime, surfaceWind, maxGusts, online = true, limits: L = DRONE_LIMITS }: TacticalTopBarProps) {
  const { tr, locale } = useTranslation();
  const clock = usePlaceClock();
  // Determine Kp status
  let kpStatus = 'OK';
  let kpColor = 'text-green-500';
  let KpIcon = ShieldCheck;
  if (kpIndex === null) {
    kpStatus = tr('REVISAR', 'CHECK', 'VERIFICAR');
    kpColor = 'text-[var(--color-system-orange)]';
    KpIcon = Shield;
  } else if (kpIndex > L.kpStorm) {
    kpStatus = tr('PELIGRO', 'STORM', 'PERIGO');
    kpColor = 'text-red-500';
    KpIcon = ShieldAlert;
  } else if (kpIndex > L.kpWarn) {
    kpStatus = tr('ALERTA', 'ALERT', 'ALERTA');
    kpColor = 'text-yellow-500';
    KpIcon = Shield;
  }

  // Wind and gusts arrive in km/h and are shown in knots. Colors follow the same limits as the
  // GO/NO-GO engine: the drone's gust limit is red, its caution level amber.
  const windSpeed = parseFloat(surfaceWind.speedStr || '0');
  let windColor = 'text-green-500';
  if (windSpeed > L.gustsKmh) windColor = 'text-red-500';
  else if (windSpeed > L.gustsCautionKmh) windColor = 'text-yellow-500';

  const gustSpeed = maxGusts === null ? null : parseFloat(maxGusts);
  let gustColor = 'text-green-500';
  if (gustSpeed === null || !Number.isFinite(gustSpeed)) gustColor = 'text-[var(--color-system-orange)]';
  else if (gustSpeed > L.gustsKmh) gustColor = 'text-red-500';
  else if (gustSpeed > L.gustsCautionKmh) gustColor = 'text-yellow-500';

  // Horizontal accuracy reported by the device: lower is better.
  let gpsColor = 'text-[var(--z-muted)]';
  if (gpsAccuracyM !== null) {
    if (gpsAccuracyM > 50) gpsColor = 'text-red-500';
    else if (gpsAccuracyM > 15) gpsColor = 'text-yellow-500';
    else gpsColor = 'text-green-500';
  }

  return (
    <div className="z-card w-full border border-[var(--z-border)] rounded-xl px-3 py-2.5 flex flex-col gap-2 shadow-sm theme-transition">
      <div className="flex items-center justify-between border-b border-[var(--z-border)] pb-1.5">
        <h2 className="text-[9px] font-bold text-[var(--z-muted)] tracking-widest uppercase">{tr('HUD Táctico', 'Tactical HUD', 'HUD Tático')}</h2>
        <div className="flex gap-1.5 items-center">
          {online ? (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
              <span className="text-[9px] text-green-500 font-bold tracking-widest">{tr('EN LÍNEA', 'ONLINE', 'ONLINE')}</span>
            </>
          ) : (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-system-orange)]"></span>
              <span className="text-[9px] text-[var(--color-system-orange)] font-bold tracking-widest">{tr('SIN CONEXIÓN', 'OFFLINE', 'OFFLINE')}</span>
            </>
          )}
        </div>
      </div>
      
      <div className="grid grid-cols-4 gap-2">
        
        {/* WIND */}
        <div className="flex flex-col">
          <div className="flex items-center gap-1 text-[var(--z-muted)]">
            <Wind size={10} />
            <span className="text-[8px] font-bold uppercase tracking-wider">{tr('Viento', 'Wind', 'Vento')}</span>
          </div>
          <div className="flex items-baseline gap-0.5">
            <span className={`text-xl font-light tracking-tight ${windColor}`}>{Number.isFinite(windSpeed) ? kt(windSpeed) : '—'}</span>
            <span className="text-[9px] text-[var(--z-muted)] font-medium">kt</span>
          </div>
          <div className="flex items-center gap-1 text-[8px] text-[var(--z-muted)] uppercase tracking-wider">
            <Navigation size={8} style={{ transform: `rotate(${surfaceWind.angle}deg)` }} className="opacity-70" />
            <span className="font-medium">{surfaceWind.direction}</span>
          </div>
        </div>

        {/* GUSTS */}
        <div className="flex flex-col border-l border-[var(--z-border)] pl-2">
          <div className="flex items-center gap-1 text-[var(--z-muted)]">
            <Wind size={10} className="opacity-50" />
            <span className="text-[8px] font-bold uppercase tracking-wider">{tr('Ráfagas', 'Gusts', 'Rajadas')}</span>
          </div>
          <div className="flex items-baseline gap-0.5">
            <span className={`text-xl font-light tracking-tight ${gustColor}`}>{gustSpeed === null || !Number.isFinite(gustSpeed) ? '—' : kt(gustSpeed)}</span>
            <span className="text-[9px] text-[var(--z-muted)] font-medium">kt</span>
          </div>
        </div>

        {/* GPS ACCURACY (browsers don't report a satellite count) */}
        <div className="flex flex-col border-l border-[var(--z-border)] pl-2">
          <div className="flex items-center gap-1 text-[var(--z-muted)]">
            <Satellite size={10} />
            <span className="text-[8px] font-bold uppercase tracking-wider">GPS</span>
          </div>
          <div className="flex items-baseline gap-0.5">
            {gpsAccuracyM === null ? (
              <span className={`text-sm font-light tracking-tight ${gpsColor}`}>{tr('Sin GPS', 'No GPS', 'Sem GPS')}</span>
            ) : (
              <>
                <span className={`text-xl font-light tracking-tight ${gpsColor}`}>±{gpsAccuracyM}</span>
                <span className="text-[9px] text-[var(--z-muted)] font-medium">m</span>
              </>
            )}
          </div>
        </div>

        {/* KP INDEX */}
        <div className="flex flex-col border-l border-[var(--z-border)] pl-2">
          <div className="flex items-center gap-1 text-[var(--z-muted)]">
            <KpIcon size={10} className={kpColor} />
            <span className="text-[8px] font-bold uppercase tracking-wider">Kp</span>
          </div>
          <div className="flex items-baseline gap-0.5">
            <span className={`text-xl font-light tracking-tight ${kpColor}`}>{kpIndex === null ? '—' : kpIndex.toFixed(1)}</span>
            <span className={`text-[8px] font-bold uppercase ${kpColor}`}>{kpStatus}</span>
          </div>
          {kpIndex !== null && kpTime && (
            <span className="text-[7px] text-[var(--z-muted)] uppercase tracking-wider leading-tight" >
              {formatKpBlock(kpTime, clock, locale)}
            </span>
          )}
        </div>

      </div>
    </div>
  );
}
