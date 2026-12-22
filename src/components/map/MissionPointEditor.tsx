'use client';

import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, MapPin, Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { formatCoordinate, parseCoordinate, type CoordinateFormat } from '@/lib/coordinates';
import { validPoint, type MissionPoint } from '@/lib/missionPlanner';

export default function MissionPointEditor({ points, format, defaultHeightM, onChange, onMap }: {
  points: MissionPoint[];
  format: CoordinateFormat;
  defaultHeightM: number;
  onChange: (points: MissionPoint[]) => boolean;
  onMap: (index: number) => void;
}) {
  const { tr } = useTranslation();
  const [editing, setEditing] = useState<number | null>(null);
  const [invalid, setInvalid] = useState(false);
  const label = (i: number) => i === 0 ? tr('Punto inicial', 'Starting point', 'Ponto inicial') : i === points.length - 1 ? tr('Punto final', 'Destination', 'Ponto final') : `${tr('Intermedio', 'Intermediate', 'Intermediário')} ${i}`;
  const smallButton = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)] disabled:opacity-30';
  function move(index: number, offset: number) {
    const next = [...points];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    if (onChange(next)) { setEditing(index + offset); setInvalid(false); }
  }
  return <ol className="space-y-3" aria-label={tr('Puntos del recorrido', 'Route points', 'Pontos do percurso')}>
    {points.map((point, i) => <li key={i} className="relative rounded-2xl border bg-[var(--z-card)] shadow-sm" style={{ borderColor: editing === i ? 'var(--z-cyan)' : 'var(--z-border)' }}>
      {i < points.length - 1 && <span aria-hidden="true" className="absolute left-[27px] top-14 -bottom-4 z-0 w-px bg-[var(--z-border)]" />}
      <div className="relative flex items-center gap-3 p-3">
        <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 text-xs font-bold" style={{ background: i === 0 ? 'var(--z-cyan)' : 'var(--z-card)', color: i === 0 ? '#fff' : i === points.length - 1 ? 'var(--color-system-orange)' : 'var(--z-cyan)', borderColor: i === points.length - 1 ? 'var(--color-system-orange)' : 'var(--z-cyan)' }}>{i === 0 ? <MapPin size={15} /> : i === points.length - 1 ? <Check size={15} /> : i}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[var(--z-text)]">{label(i)}</p>
          <p className="mt-0.5 break-words text-xs tabular-nums text-[var(--z-muted)]">{formatCoordinate(point.lat, 'lat', format)}<br />{formatCoordinate(point.lon, 'lon', format)}</p>
          <p className="mt-1 text-xs text-[var(--z-muted)]">{tr('Altura objetivo', 'Target height', 'Altura-alvo')}: {point.heightM ?? defaultHeightM} m AGL{point.heightM === undefined ? ` · ${tr('general', 'plan default', 'padrão do plano')}` : ''}</p>
        </div>
        <button type="button" className={smallButton} style={{ background: editing === i ? 'var(--z-cyan)' : 'var(--z-surface)', color: editing === i ? '#fff' : 'var(--z-text)' }} aria-label={`${tr('Editar', 'Edit', 'Editar')} ${label(i)}`} aria-expanded={editing === i} onClick={() => { setEditing(editing === i ? null : i); setInvalid(false); }}>{editing === i ? <Check size={17} /> : <Pencil size={16} />}</button>
      </div>
      {editing === i && <div className="relative space-y-3 border-t p-4" style={{ borderColor: 'var(--z-border)' }}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{(['lat', 'lon'] as const).map(axis => <label key={axis} className="text-xs font-medium text-[var(--z-muted)]">
          {axis === 'lat' ? tr('Latitud', 'Latitude', 'Latitude') : tr('Longitud', 'Longitude', 'Longitude')}
          <input key={`${axis}-${point[axis]}-${format}`} type="text" inputMode={format === 'decimal' ? 'decimal' : 'text'} defaultValue={formatCoordinate(point[axis], axis, format)}
            className="mt-1 min-h-12 w-full rounded-xl border border-[var(--z-border)] bg-[var(--z-surface)] px-3 text-base text-[var(--z-text)] focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)]"
            onBlur={e => {
              const value = parseCoordinate(e.target.value, axis, format);
              if (value === point[axis]) { setInvalid(false); return; }
              const nextPoint = { ...point, [axis]: value ?? NaN };
              if (value === null || !validPoint(nextPoint) || !onChange(points.map((p, index) => index === i ? nextPoint : p))) {
                setInvalid(true); e.target.value = formatCoordinate(point[axis], axis, format);
              } else setInvalid(false);
            }} />
        </label>)}</div>
        <label className="block text-xs font-medium text-[var(--z-muted)]">{tr('Altura sobre el terreno en este punto (AGL, m)', 'Height above ground at this point (AGL, m)', 'Altura acima do solo neste ponto (AGL, m)')}
          <input key={`height-${i}-${point.heightM ?? 'default'}`} type="number" min="10" max="500" step="1" inputMode="numeric" defaultValue={point.heightM ?? ''} placeholder={`${tr('Usa altura general del plan', 'Uses the plan altitude', 'Usa a altura geral do plano')}: ${defaultHeightM} m`}
            className="mt-1 min-h-12 w-full rounded-xl border border-[var(--z-border)] bg-[var(--z-surface)] px-3 text-base text-[var(--z-text)] focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)]"
            aria-label={`${tr('Altura AGL', 'AGL height', 'Altura AGL')} · ${label(i)}`}
            onBlur={e => {
              const raw = e.target.value;
              const heightM = raw === '' ? undefined : Number(raw);
              const nextPoint: MissionPoint = { ...point, ...(heightM === undefined ? {} : { heightM }) };
              if (heightM === undefined) delete nextPoint.heightM;
              if (heightM !== undefined && (!Number.isFinite(heightM) || heightM < 10 || heightM > 500)) { setInvalid(true); e.currentTarget.value = String(point.heightM ?? ''); return; }
              if (onChange(points.map((p, index) => index === i ? nextPoint : p))) setInvalid(false);
            }} />
        </label>
        {invalid && <p role="alert" className="text-sm text-[var(--color-system-orange)]">{tr('Revisa las coordenadas o la altura (10–500 m). Se conserva el valor anterior.', 'Check the coordinates or height (10–500 m). The previous value is kept.', 'Confira as coordenadas ou a altura (10–500 m). O valor anterior será mantido.')}</p>}
        <div className="flex items-center justify-between gap-2">
          <button type="button" className="flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-[var(--z-cyan)]" onClick={() => onMap(i)}><MapPin size={16} />{tr('Ver en mapa', 'Show on map', 'Ver no mapa')}</button>
          <div className="flex gap-2">
            <button type="button" className={smallButton} disabled={i === 0} aria-label={`${tr('Subir', 'Move up', 'Subir')} ${label(i)}`} onClick={() => move(i, -1)}><ChevronUp size={18} /></button>
            <button type="button" className={smallButton} disabled={i === points.length - 1} aria-label={`${tr('Bajar', 'Move down', 'Descer')} ${label(i)}`} onClick={() => move(i, 1)}><ChevronDown size={18} /></button>
            <button type="button" className={smallButton} style={{ color: 'var(--color-system-red)' }} aria-label={`${tr('Eliminar', 'Delete', 'Excluir')} ${label(i)}`} onClick={() => { if (onChange(points.filter((_, index) => index !== i))) { setEditing(null); setInvalid(false); } }}><Trash2 size={17} /></button>
          </div>
        </div>
      </div>}
    </li>)}
  </ol>;
}
