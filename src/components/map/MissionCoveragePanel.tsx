'use client';

import { useState } from 'react';
import { estimateCameraCoverage } from '@/lib/cameraCoverage';
import type { MissionCameraPlan } from '@/lib/operationFile';
import { useTranslation } from '@/lib/i18n/useTranslation';

type Field = keyof Pick<MissionCameraPlan, 'sensorWidthMm' | 'sensorHeightMm' | 'focalLengthMm' | 'imageWidthPx' | 'imageHeightPx' | 'frontalOverlapPct' | 'sideOverlapPct' | 'intervalSec' | 'lineSpacingM' | 'parallelLines'>;
const fields: { key: Field; min: number; max: number; step: number; optional?: boolean }[] = [
  { key: 'sensorWidthMm', min: 1, max: 100, step: 0.1 }, { key: 'sensorHeightMm', min: 1, max: 100, step: 0.1 },
  { key: 'focalLengthMm', min: 1, max: 500, step: 0.1 }, { key: 'imageWidthPx', min: 100, max: 100_000, step: 1 },
  { key: 'imageHeightPx', min: 100, max: 100_000, step: 1 }, { key: 'frontalOverlapPct', min: 0, max: 90, step: 1 },
  { key: 'sideOverlapPct', min: 0, max: 90, step: 1 }, { key: 'intervalSec', min: 0.2, max: 120, step: 0.1 },
  { key: 'lineSpacingM', min: 0.1, max: 10_000, step: 0.1, optional: true }, { key: 'parallelLines', min: 1, max: 500, step: 1, optional: true },
];

export default function MissionCoveragePanel({ value, onChange, heightM, speedKmh, routeDistanceKm, enduranceMin, batteryPct }: { value?: MissionCameraPlan; onChange: (value?: MissionCameraPlan) => void; heightM: number; speedKmh: number; routeDistanceKm: number; enduranceMin: number; batteryPct: number }) {
  const { tr } = useTranslation();
  const [form, setForm] = useState<Record<Field, string>>(() => Object.fromEntries(fields.map(f => [f.key, value?.[f.key] == null ? '' : String(value[f.key])])) as Record<Field, string>);
  const [capture, setCapture] = useState<MissionCameraPlan['capture']>(value?.capture ?? 'photo');
  const labels: Record<Field, [string, string]> = {
    sensorWidthMm: [tr('Sensor · ancho (mm)', 'Sensor · width (mm)', 'Sensor · largura (mm)'), 'mm'],
    sensorHeightMm: [tr('Sensor · alto (mm)', 'Sensor · height (mm)', 'Sensor · altura (mm)'), 'mm'],
    focalLengthMm: [tr('Distancia focal (mm)', 'Focal length (mm)', 'Distância focal (mm)'), 'mm'],
    imageWidthPx: [tr('Imagen · ancho (px)', 'Image · width (px)', 'Imagem · largura (px)'), 'px'],
    imageHeightPx: [tr('Imagen · alto (px)', 'Image · height (px)', 'Imagem · altura (px)'), 'px'],
    frontalOverlapPct: [tr('Solape longitudinal objetivo (%)', 'Target frontal overlap (%)', 'Sobreposição frontal desejada (%)'), '%'],
    sideOverlapPct: [tr('Solape lateral (%)', 'Side overlap (%)', 'Sobreposição lateral (%)'), '%'],
    intervalSec: [tr('Intervalo de captura (s)', 'Capture interval (s)', 'Intervalo de captura (s)'), 's'],
    lineSpacingM: [tr('Separación real entre franjas (opcional)', 'Actual spacing between lines (optional)', 'Espaçamento real entre faixas (opcional)'), 'm'],
    parallelLines: [tr('Cantidad de franjas paralelas (opcional)', 'Number of parallel lines (optional)', 'Quantidade de faixas paralelas (opcional)'), ''],
  };
  const makePlan = (numbers: Record<Field, number>, current: Record<Field, string>, nextCapture: MissionCameraPlan['capture']): MissionCameraPlan => ({
    sensorWidthMm: numbers.sensorWidthMm, sensorHeightMm: numbers.sensorHeightMm, focalLengthMm: numbers.focalLengthMm,
    imageWidthPx: numbers.imageWidthPx, imageHeightPx: numbers.imageHeightPx,
    frontalOverlapPct: numbers.frontalOverlapPct, sideOverlapPct: numbers.sideOverlapPct, intervalSec: numbers.intervalSec,
    ...(current.lineSpacingM === '' ? {} : { lineSpacingM: numbers.lineSpacingM }),
    ...(current.parallelLines === '' ? {} : { parallelLines: numbers.parallelLines }), capture: nextCapture,
  });
  const update = (key: Field, raw: string) => {
    const next = { ...form, [key]: raw };
    setForm(next);
    const numbers = Object.fromEntries(fields.map(f => [f.key, next[f.key] === '' ? NaN : Number(next[f.key])])) as Record<Field, number>;
    const valid = fields.every(f => f.optional && next[f.key] === '' || Number.isFinite(numbers[f.key]) && numbers[f.key] >= f.min && numbers[f.key] <= f.max);
    if (valid) onChange(makePlan(numbers, next, capture)); else onChange(undefined);
  };
  const changeCapture = (next: MissionCameraPlan['capture']) => {
    setCapture(next);
    const numbers = Object.fromEntries(fields.map(f => [f.key, form[f.key] === '' ? NaN : Number(form[f.key])])) as Record<Field, number>;
    if (fields.every(f => f.optional && form[f.key] === '' || Number.isFinite(numbers[f.key]) && numbers[f.key] >= f.min && numbers[f.key] <= f.max)) onChange(makePlan(numbers, form, next));
  };
  const estimate = value ? estimateCameraCoverage(value, heightM, speedKmh, routeDistanceKm, enduranceMin, batteryPct) : null;
  const output = (n: number, digits = 1) => Number.isFinite(n) ? n.toFixed(digits) : '—';

  return <details className="rounded-3xl border bg-[var(--z-card)] p-4" style={{ borderColor: 'var(--z-border)' }}>
    <summary className="min-h-11 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)]" aria-controls="mission-coverage-fields">
      <span id="mission-coverage-title" className="font-bold">{tr('Cobertura y cámara', 'Coverage and camera', 'Cobertura e câmera')}</span>
      <span className="mt-1 block text-xs leading-relaxed text-[var(--z-muted)]">{value && estimate ? `${output(estimate.lineAreaKm2, 3)} km² · ${estimate.estimatedCaptures.toLocaleString()} ${tr('capturas aprox.', 'approx. captures', 'capturas aprox.')}` : tr('Opcional · abre para configurar la cámara', 'Optional · open to configure the camera', 'Opcional · abra para configurar a câmera')}</span>
    </summary>
    <div id="mission-coverage-fields" className="mt-4 space-y-4">
    <p className="text-xs leading-relaxed text-[var(--z-muted)]">{tr('Usa los datos de la cámara real. Si no los conoces, deja el cálculo sin configurar; no usamos especificaciones de catálogo.', 'Enter the real camera data. If unknown, leave this unconfigured; catalog specifications are not assumed.', 'Informe os dados reais da câmera. Se não souber, deixe sem configurar; não presumimos especificações de catálogo.')}</p>
    <label className="block text-sm font-medium">{tr('Captura', 'Capture', 'Captura')}<select className="mt-1 min-h-11 w-full rounded-xl border border-[var(--z-border)] bg-[var(--z-surface)] px-3 text-base" value={capture} onChange={e => changeCapture(e.target.value as MissionCameraPlan['capture'])}><option value="photo">{tr('Foto', 'Photo', 'Foto')}</option><option value="video">{tr('Video · intervalo entre fotogramas', 'Video · frame interval', 'Vídeo · intervalo entre quadros')}</option></select></label>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {fields.map(field => <label key={field.key} className="block text-xs font-medium text-[var(--z-muted)]">{labels[field.key][0]}<input type="number" min={field.min} max={field.max} step={field.step} inputMode="decimal" value={form[field.key]} onChange={e => update(field.key, e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--z-border)] bg-[var(--z-surface)] px-3 text-base text-[var(--z-text)] focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)]" /></label>)}
    </div>
    {value && estimate ? <>
      <div className="grid grid-cols-2 gap-3 border-t pt-3 text-sm" style={{ borderColor: 'var(--z-border)' }}>
        <p>{tr('Huella en el suelo', 'Ground footprint', 'Pegada no solo')}<strong className="mt-1 block tabular-nums">{output(estimate.footprintWidthM)} × {output(estimate.footprintLengthM)} m</strong></p>
        <p>{tr('GSD nominal', 'Nominal GSD', 'GSD nominal')}<strong className="mt-1 block tabular-nums">{output(estimate.gsdCmPerPixel, 2)} cm/px</strong></p>
        <p>{tr('Área de franja estimada', 'Estimated line area', 'Área de faixa estimada')}<strong className="mt-1 block tabular-nums">{output(estimate.lineAreaKm2, 3)} km²</strong></p>
        <p>{tr('Capturas aproximadas', 'Approximate captures', 'Capturas aproximadas')}<strong className="mt-1 block tabular-nums">{estimate.estimatedCaptures.toLocaleString()}</strong></p>
        <p>{tr('Duración estimada de ida', 'Estimated outbound duration', 'Duração estimada de ida')}<strong className="mt-1 block tabular-nums">{output(estimate.captureDurationMin)} min</strong></p>
        <p>{tr('Batería aproximada del tramo', 'Approximate route battery use', 'Bateria aproximada do trecho')}<strong className="mt-1 block tabular-nums">{estimate.batteryUsePct === null ? tr('Pendiente: autonomía', 'Pending: endurance', 'Pendente: autonomia') : `${output(estimate.batteryUsePct)} %`}</strong></p>
        <p>{tr('Batería restante estimada', 'Estimated battery remaining', 'Bateria restante estimada')}<strong className="mt-1 block tabular-nums">{estimate.batteryRemainingPct === null ? tr('Pendiente: autonomía', 'Pending: endurance', 'Pendente: autonomia') : estimate.batteryRemainingPct < 0 ? tr('Supera autonomía', 'Exceeds endurance', 'Supera autonomia') : `${output(estimate.batteryRemainingPct)} %`}</strong></p>
        <p>{tr('Solape lateral calculado', 'Calculated side overlap', 'Sobreposição lateral calculada')}<strong className="mt-1 block tabular-nums">{estimate.achievedSideOverlapPct === null ? tr('Pendiente: separación', 'Pending: line spacing', 'Pendente: espaçamento') : `${output(estimate.achievedSideOverlapPct)} %`}</strong></p>
        <p>{tr('Área aproximada del patrón', 'Approximate pattern area', 'Área aproximada do padrão')}<strong className="mt-1 block tabular-nums">{estimate.patternAreaKm2 === null ? tr('Pendiente: separación', 'Pending: line spacing', 'Pendente: espaçamento') : `${output(estimate.patternAreaKm2, 3)} km²`}</strong></p>
      </div>
      <p className="text-xs leading-relaxed text-[var(--z-muted)]">{tr(`Usa ${routeDistanceKm.toFixed(2)} km de ida, sin regreso · altura ${heightM} m · velocidad ${output(speedKmh)} km/h · intervalo ${output(value.intervalSec, 1)} s · solape frontal objetivo ${output(value.frontalOverlapPct, 0)} % · lateral objetivo ${output(value.sideOverlapPct, 0)} %. Paso longitudinal ${output(estimate.plannedSpacingM)} m (objetivo ${output(estimate.targetSpacingM)} m); solape frontal calculado ${output(estimate.achievedFrontalOverlapPct)} %. Separación lateral objetivo ${output(estimate.targetSideSpacingM)} m; duración y batería usan distancia/velocidad y no incluyen viento, giros, trabajo en sitio ni reserva de regreso.`, `Uses ${routeDistanceKm.toFixed(2)} km outbound, excluding return · height ${heightM} m · speed ${output(speedKmh)} km/h · interval ${output(value.intervalSec, 1)} s · target frontal overlap ${output(value.frontalOverlapPct, 0)} % · target side overlap ${output(value.sideOverlapPct, 0)} %. Forward spacing ${output(estimate.plannedSpacingM)} m (target ${output(estimate.targetSpacingM)} m); calculated frontal overlap ${output(estimate.achievedFrontalOverlapPct)} %. Target side spacing ${output(estimate.targetSideSpacingM)} m; duration and battery use distance/speed and exclude wind, turns, on-site work and return reserve.`, `Usa ${routeDistanceKm.toFixed(2)} km de ida, sem retorno · altura ${heightM} m · velocidade ${output(speedKmh)} km/h · intervalo ${output(value.intervalSec, 1)} s · sobreposição frontal desejada ${output(value.frontalOverlapPct, 0)} % · lateral desejada ${output(value.sideOverlapPct, 0)} %. Passo longitudinal ${output(estimate.plannedSpacingM)} m (desejado ${output(estimate.targetSpacingM)} m); sobreposição frontal calculada ${output(estimate.achievedFrontalOverlapPct)} %. Espaçamento lateral desejado ${output(estimate.targetSideSpacingM)} m; duração e bateria usam distância/velocidade e não incluem vento, curvas, trabalho no local nem reserva de retorno.`)}</p>
      {estimate.achievedFrontalOverlapPct < value.frontalOverlapPct && <p role="status" className="text-sm font-semibold text-[var(--color-system-orange)]">{tr('El intervalo y la velocidad no alcanzan el solape longitudinal objetivo.', 'The interval and speed do not reach the target frontal overlap.', 'O intervalo e a velocidade não atingem a sobreposição frontal desejada.')}</p>}
    </> : <p role="status" className="text-sm text-[var(--z-muted)]">{tr('Completa los parámetros de la cámara para calcular una estimación.', 'Complete the camera parameters to calculate an estimate.', 'Preencha os parâmetros da câmera para calcular uma estimativa.')}</p>}
    <p className="text-[11px] leading-relaxed text-[var(--z-muted)]">{tr('Estimación geométrica de una franja recta con suelo plano. No verifica nitidez, obturador, relieve, giros, obstáculos ni cobertura real de una cuadrícula.', 'Geometric estimate for a straight line over flat ground. It does not verify sharpness, shutter, terrain, turns, obstacles or actual grid coverage.', 'Estimativa geométrica de uma faixa reta sobre solo plano. Não verifica nitidez, obturador, relevo, curvas, obstáculos nem cobertura real de uma grade.')}</p>
    </div>
  </details>;
}
