'use client';

import { useTranslation } from '@/lib/i18n/useTranslation';

export interface TerrainSample { point: { lat: number; lon: number }; elevationM: number | null; resolutionM: number | null; dataSource?: string | null; acquisitionDate?: string | null }

export default function MissionTerrainProfile({ coverage, samples, spacingKm, checkedAt, heightM }: { coverage: 'available' | 'partial' | 'unavailable' | 'loading'; samples: TerrainSample[]; spacingKm: number; checkedAt: number | null; heightM: number }) {
  const { tr, locale } = useTranslation();
  const values = samples.map(s => s.elevationM).filter((v): v is number => v !== null && Number.isFinite(v));
  const min = values.length ? Math.min(...values) : null, max = values.length ? Math.max(...values) : null;
  const date = checkedAt ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(checkedAt) : '';
  const resolutionValues = samples.map(s => s.resolutionM).filter((v): v is number => v !== null && Number.isFinite(v));
  const dataSources = [...new Set(samples.map(s => s.dataSource).filter((v): v is string => !!v))];
  const acquisitionDates = [...new Set(samples.map(s => s.acquisitionDate).filter((v): v is string => !!v))];
  const profile = samples.map((sample, i) => {
    if (sample.elevationM === null || min === null || max === null) return null;
    const span = Math.max(1, max - min);
    return { x: 12 + i * 376 / Math.max(1, samples.length - 1), y: 90 - (sample.elevationM - min) / span * 68 };
  });
  const segments: string[] = [];
  let segment: string[] = [];
  profile.forEach(p => {
    if (p) segment.push(`${p.x},${p.y}`);
    else if (segment.length) { if (segment.length > 1) segments.push(segment.join(' ')); segment = []; }
  });
  if (segment.length > 1) segments.push(segment.join(' '));

  return <section className="space-y-3 rounded-3xl border bg-[var(--z-card)] p-4" style={{ borderColor: 'var(--z-border)' }} aria-labelledby="mission-terrain-title">
    <div><h3 id="mission-terrain-title" className="font-bold">{tr('Perfil del terreno', 'Terrain profile', 'Perfil do terreno')}</h3><p className="mt-1 text-xs leading-relaxed text-[var(--z-muted)]">{tr(`La altura general es ${heightM} m AGL; cada punto puede tener un objetivo propio. Este gráfico muestra solo elevación del suelo; el datum puede variar y no se comprueba despeje de obstáculos.`, `The general target is ${heightM} m AGL; each waypoint can override it. This chart shows ground elevation only; the vertical datum may vary and obstacle clearance is not checked.`, `A altura geral é ${heightM} m AGL; cada ponto pode ter um objetivo próprio. Este gráfico mostra apenas a elevação do solo; o datum pode variar e não verifica obstáculos.`)}</p></div>
    {coverage === 'loading' && <p role="status" className="text-sm">{tr('Consultando el modelo de elevación…', 'Checking elevation data…', 'Consultando o modelo de elevação…')}</p>}
    {coverage === 'unavailable' && <p role="status" className="text-sm">{tr('No hay datos de terreno disponibles para cubrir esta ruta con la fuente actual.', 'Terrain data for this route are unavailable from the current source.', 'Não há dados de terreno disponíveis para cobrir esta rota com a fonte atual.')}</p>}
    {values.length > 1 && <>
      <svg viewBox="0 0 400 110" className="h-28 w-full overflow-visible" role="img" aria-label={tr(`Perfil de elevación: ${values.length} muestras entre ${Math.round(min!)} y ${Math.round(max!)} metros`, `Elevation profile: ${values.length} samples from ${Math.round(min!)} to ${Math.round(max!)} metres`, `Perfil de elevação: ${values.length} amostras entre ${Math.round(min!)} e ${Math.round(max!)} metros`)}>
        <path d="M12 96H388" stroke="var(--z-border)" strokeWidth="1" />
        {segments.map((segmentPoints, i) => <polyline key={i} points={segmentPoints} fill="none" stroke="var(--z-cyan)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />)}
        {profile.map((p, i) => p && <circle key={i} cx={p.x} cy={p.y} r="3" fill="var(--z-card)" stroke="var(--z-cyan)" strokeWidth="2" />)}
        <text x="12" y="108" fontSize="10" fill="var(--z-muted)">{tr('Inicio', 'Start', 'Início')}</text><text x="388" y="108" textAnchor="end" fontSize="10" fill="var(--z-muted)">{tr('Regreso', 'Return', 'Retorno')}</text>
      </svg>
      <p className="text-xs tabular-nums">{tr(`Elevación informada: ${Math.round(min!)}–${Math.round(max!)} m`, `Reported elevation: ${Math.round(min!)}–${Math.round(max!)} m`, `Elevação informada: ${Math.round(min!)}–${Math.round(max!)} m`)}</p>
    </>}
    {coverage === 'partial' && <p role="status" className="text-xs text-[var(--color-system-orange)]">{tr('Hay vacíos de elevación; los segmentos sin datos se dejan en blanco.', 'Elevation gaps remain; segments without data are left blank.', 'Há lacunas de elevação; os trechos sem dados ficam em branco.')}</p>}
    {coverage !== 'loading' && coverage !== 'unavailable' && <p className="text-[11px] leading-relaxed text-[var(--z-muted)]">{tr(`Fuente ${dataSources.join(', ') || 'USGS 3DEP EPQS'} · espaciado de muestreo ${spacingKm.toFixed(2)} km${resolutionValues.length ? ` · resolución informada ${Math.round(Math.min(...resolutionValues))}–${Math.round(Math.max(...resolutionValues))} m` : ''}${acquisitionDates.length ? ` · datos: ${acquisitionDates.join(', ')}` : ''} · consulta ${date}. La resolución depende de los datos de cada zona.`, `Source: ${dataSources.join(', ') || 'USGS 3DEP EPQS'} · sample spacing ${spacingKm.toFixed(2)} km${resolutionValues.length ? ` · reported resolution ${Math.round(Math.min(...resolutionValues))}–${Math.round(Math.max(...resolutionValues))} m` : ''}${acquisitionDates.length ? ` · data: ${acquisitionDates.join(', ')}` : ''} · checked ${date}. Resolution varies by location.`, `Fonte ${dataSources.join(', ') || 'USGS 3DEP EPQS'} · espaçamento de amostragem ${spacingKm.toFixed(2)} km${resolutionValues.length ? ` · resolução informada ${Math.round(Math.min(...resolutionValues))}–${Math.round(Math.max(...resolutionValues))} m` : ''}${acquisitionDates.length ? ` · dados: ${acquisitionDates.join(', ')}` : ''} · consulta ${date}. A resolução varia conforme o local.`)}</p>}
  </section>;
}
