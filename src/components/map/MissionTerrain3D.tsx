'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LngLatBounds, Map as MapLibreMapClass, NavigationControl, type Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { MissionPoint } from '@/lib/missionPlanner';
import type { TerrainSample } from './MissionTerrainProfile';

const TERRAIN_ATTRIBUTION = '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener noreferrer">Mapzen Terrain Tiles · sources and attribution</a>';

export default function MissionTerrain3D({ points, samples }: { points: MissionPoint[]; samples: TerrainSample[] }) {
  const { tr, locale } = useTranslation();
  const [open, setOpen] = useState(false);
  const [tileError, setTileError] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const gaps = useMemo(() => samples.filter(sample => sample.elevationM === null), [samples]);
  const elevations = samples.map(sample => sample.elevationM).filter((value): value is number => value !== null && Number.isFinite(value));
  const resolutions = samples.map(sample => sample.resolutionM).filter((value): value is number => value !== null && Number.isFinite(value));

  useEffect(() => {
    if (!open || !host.current || points.length < 2) return;
    const route: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { kind: 'outbound' }, geometry: { type: 'LineString', coordinates: points.map(point => [point.lon, point.lat]) } },
        { type: 'Feature', properties: { kind: 'return' }, geometry: { type: 'LineString', coordinates: [[points[points.length - 1].lon, points[points.length - 1].lat], [points[0].lon, points[0].lat]] } },
      ],
    };
    const markers: GeoJSON.FeatureCollection<GeoJSON.Point> = {
      type: 'FeatureCollection',
      features: points.map((point, index) => ({
        type: 'Feature', properties: { kind: index === 0 ? 'home' : 'waypoint', label: index === 0 ? (locale === 'en' ? 'Start' : locale === 'pt' ? 'Início' : 'Inicio') : `${index}` },
        geometry: { type: 'Point', coordinates: [point.lon, point.lat] },
      })),
    };
    const missing: GeoJSON.FeatureCollection<GeoJSON.Point> = {
      type: 'FeatureCollection',
      features: gaps.map(sample => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [sample.point.lon, sample.point.lat] } })),
    };
    const map: MapLibreMap = new MapLibreMapClass({
      container: host.current,
      style: {
        version: 8,
        sources: {
          'mission-dem': {
            type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 15,
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            attribution: TERRAIN_ATTRIBUTION,
          },
          'mission-dem-hill': {
            type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 15,
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
          },
        },
        layers: [{ id: 'terrain-background', type: 'background', paint: { 'background-color': '#334155' } }],
      },
      center: [points[0].lon, points[0].lat], zoom: 11, pitch: 62, bearing: -18,
      maxPitch: 80, attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');
    map.on('error', event => { if (event.error) setTileError(true); });
    map.once('load', () => {
      if (map.getSource('mission-dem')) {
        map.setTerrain({ source: 'mission-dem', exaggeration: 1.2 });
        map.addLayer({ id: 'terrain-shading', type: 'hillshade', source: 'mission-dem-hill', paint: { 'hillshade-shadow-color': '#172033', 'hillshade-highlight-color': '#dce7f5', 'hillshade-accent-color': '#38bdf8' } });
      }
      map.addSource('mission-route', { type: 'geojson', data: route });
      map.addLayer({ id: 'mission-outbound', type: 'line', source: 'mission-route', filter: ['==', ['get', 'kind'], 'outbound'], paint: { 'line-color': '#22d3ee', 'line-width': 4, 'line-opacity': 0.95 } });
      map.addLayer({ id: 'mission-return', type: 'line', source: 'mission-route', filter: ['==', ['get', 'kind'], 'return'], paint: { 'line-color': '#fb923c', 'line-width': 3, 'line-dasharray': [2, 2] } });
      map.addSource('mission-points', { type: 'geojson', data: markers });
      map.addLayer({ id: 'mission-point-circles', type: 'circle', source: 'mission-points', paint: { 'circle-radius': 6, 'circle-color': ['match', ['get', 'kind'], 'home', '#22c55e', '#22d3ee'], 'circle-stroke-color': '#0f172a', 'circle-stroke-width': 2 } });
      map.addLayer({ id: 'mission-point-labels', type: 'symbol', source: 'mission-points', layout: { 'text-field': ['get', 'label'], 'text-size': 12, 'text-offset': [0, 1.25], 'text-allow-overlap': true }, paint: { 'text-color': '#f8fafc', 'text-halo-color': '#0f172a', 'text-halo-width': 1.5 } });
      if (missing.features.length) {
        map.addSource('mission-gaps', { type: 'geojson', data: missing });
        map.addLayer({ id: 'mission-gap-points', type: 'circle', source: 'mission-gaps', paint: { 'circle-radius': 7, 'circle-color': '#f97316', 'circle-stroke-color': '#fff7ed', 'circle-stroke-width': 2 } });
      }
      const bounds = new LngLatBounds();
      points.forEach(point => bounds.extend([point.lon, point.lat]));
      map.fitBounds(bounds, { padding: 56, maxZoom: 14, duration: 0 });
    });
    return () => map.remove();
  }, [open, points, gaps, locale]);

  return <section className="space-y-3 rounded-3xl border bg-[var(--z-card)] p-4" style={{ borderColor: 'var(--z-border)' }} aria-labelledby="mission-terrain-3d-title">
    <div>
      <h3 id="mission-terrain-3d-title" className="font-bold">{tr('Vista de relieve 3D', '3D terrain view', 'Vista de relevo 3D')}</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--z-muted)]">{tr('Visualización aproximada del relieve con datos Terrarium de Mapzen. No representa obstáculos, edificios ni despeje vertical.', 'Approximate terrain visualization using Mapzen Terrarium data. It does not show obstacles, buildings or vertical clearance.', 'Visualização aproximada do relevo com dados Terrarium do Mapzen. Não mostra obstáculos, edifícios nem distância vertical livre.')}</p>
    </div>
    {!open ? <button type="button" className="min-h-11 w-full rounded-xl border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[var(--z-cyan)]" style={{ borderColor: 'var(--z-border)' }} onClick={() => setOpen(true)}>{tr('Cargar vista 3D', 'Load 3D view', 'Carregar vista 3D')}</button> : <>
      <div ref={host} className="h-64 w-full overflow-hidden rounded-2xl border sm:h-80" style={{ borderColor: 'var(--z-border)' }} role="img" aria-label={tr('Relieve 3D aproximado con ruta de ida en cian y regreso en naranja', 'Approximate 3D terrain with outbound route in cyan and return in orange', 'Relevo 3D aproximado com percurso de ida em ciano e retorno em laranja')} />
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--z-muted)]"><span>{tr('Ida', 'Outbound', 'Ida')} · {tr('cian', 'cyan', 'ciano')}</span><span>{tr('Regreso', 'Return', 'Retorno')} · {tr('naranja', 'orange', 'laranja')}</span>{gaps.length > 0 && <span className="font-semibold text-[var(--color-system-orange)]">{tr(`${gaps.length} muestras sin elevación (puntos naranjas)`, `${gaps.length} samples without elevation (orange dots)`, `${gaps.length} amostras sem elevação (pontos laranja)`)}</span>}</div>
      {elevations.length > 0 && <p className="text-xs tabular-nums text-[var(--z-muted)]">{tr(`Elevación del suelo informada por el perfil: ${Math.round(Math.min(...elevations))}–${Math.round(Math.max(...elevations))} m MSL${resolutions.length ? ` · resolución ${Math.round(Math.min(...resolutions))}–${Math.round(Math.max(...resolutions))} m` : ''}.`, `Ground elevation reported by the profile: ${Math.round(Math.min(...elevations))}–${Math.round(Math.max(...elevations))} m MSL${resolutions.length ? ` · resolution ${Math.round(Math.min(...resolutions))}–${Math.round(Math.max(...resolutions))} m` : ''}.`, `Elevação do solo informada pelo perfil: ${Math.round(Math.min(...elevations))}–${Math.round(Math.max(...elevations))} m MSL${resolutions.length ? ` · resolução ${Math.round(Math.min(...resolutions))}–${Math.round(Math.max(...resolutions))} m` : ''}.`)}</p>}
      {tileError && <p role="status" className="text-xs text-[var(--color-system-orange)]">{tr('Algunas teselas de relieve no respondieron; puede haber zonas planas o vacíos.', 'Some terrain tiles did not respond; flat areas or gaps may appear.', 'Alguns blocos de relevo não responderam; podem aparecer áreas planas ou lacunas.')}</p>}
      <p className="text-[11px] leading-relaxed text-[var(--z-muted)]">{tr('Terreno: Mapzen Terrain Tiles en AWS; la atribución y fuentes de datos se consultan desde el control del mapa. Resolución y cobertura varían por zona.', 'Terrain: Mapzen Terrain Tiles on AWS; data sources and attribution are available in the map control. Resolution and coverage vary by area.', 'Terreno: Mapzen Terrain Tiles na AWS; fontes de dados e atribuição estão no controle do mapa. Resolução e cobertura variam por região.')}</p>
    </>}
  </section>;
}
