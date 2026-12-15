"use client";
// Airspace mini map for Vuelo › Espacio aéreo. Loaded only in the browser
// (Leaflet needs window). Shows the pilot's spot, the zones around it drawn
// from their real outlines (/api/airspaces: official AIP, OpenAIP, Aerocivil),
// and a dashed line to the nearest edge of the closest zones with the distance.
// No shape is made up: a zone without an outline is not drawn here.

import { useTranslation } from '@/lib/i18n/useTranslation';
import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON, CircleMarker, Polyline, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { AirspaceFeature } from '@/lib/types/api';
import { countryCodeAt } from '@/lib/countryCode';
import { nearestEdge } from '@/lib/zoneGeometry';
import { zoneStyle, distanceText, type ZoneStyle } from '@/lib/airspaceStyle';

const BASE_URL = 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}';
/** Zones farther than this from the pilot are left out of the map and the list. */
const MAP_RADIUS_NM = 5;
/** Dashed distance lines: only for the nearest few, so the map stays readable. */
const LINES = 3;

interface Zone {
  key: string;
  name: string;
  style: ZoneStyle;
  feature: AirspaceFeature;
  distanceNm: number;
  inside: boolean;
  edge: [number, number];
}

type Load = { key: string; zones: Zone[] | null; failed: boolean };

function boxAround(lat: number, lon: number, nm: number) {
  const dLat = nm / 60;
  const dLon = nm / (60 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return { south: lat - dLat, west: lon - dLon, north: lat + dLat, east: lon + dLon };
}

/** Fits the view to the pilot and the nearest zones, or to the zone picked in the list. */
function Fit({ lat, lon, zones, picked }: { lat: number; lon: number; zones: Zone[]; picked: Zone | null }) {
  const map = useMap();
  useEffect(() => {
    const pts: [number, number][] = [[lat, lon]];
    if (picked) pts.push(picked.edge);
    else zones.slice(0, LINES).forEach((z) => pts.push(z.edge));
    // At least ~0.6 NM around the pilot, so a lone dot is not shown at street level.
    const pad = 0.6 / 60;
    pts.push([lat + pad, lon + pad], [lat - pad, lon - pad]);
    map.fitBounds(pts, { padding: [28, 28], maxZoom: 16 });
  }, [lat, lon, zones, picked, map]);
  return null;
}

export default function AirspaceMap({ lat, lon }: { lat: number; lon: number }) {
  const { tr, locale } = useTranslation();
  const la = Math.round(lat * 1000) / 1000;
  const lo = Math.round(lon * 1000) / 1000;
  const key = `${la},${lo}`;
  const [load, setLoad] = useState<Load | null>(null);
  const [pickedKey, setPickedKey] = useState<string | null>(null);

  useEffect(() => {
    let off = false;
    const b = boxAround(la, lo, MAP_RADIUS_NM);
    countryCodeAt(la, lo)
      .then((cc) => fetch(`/api/airspaces?south=${b.south.toFixed(4)}&west=${b.west.toFixed(4)}&north=${b.north.toFixed(4)}&east=${b.east.toFixed(4)}${cc ? `&country=${cc}` : ''}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { features?: AirspaceFeature[] } | null) => {
        if (off) return;
        if (!d?.features) { setLoad({ key, zones: null, failed: true }); return; }
        const zones: Zone[] = [];
        d.features.forEach((f, i) => {
          const style = zoneStyle(f.properties as { type?: unknown; activity?: unknown });
          if (!style || !f.geometry) return;
          const hit = nearestEdge(f.geometry, la, lo);
          if (!hit || hit.distanceNm > MAP_RADIUS_NM) return;
          zones.push({
            key: `${f.properties._id ?? f.properties.name ?? 'z'}-${i}`,
            name: f.properties.name || style.label.es,
            style, feature: f, distanceNm: hit.distanceNm, inside: hit.inside, edge: hit.edge,
          });
        });
        zones.sort((a, b) => a.distanceNm - b.distanceNm || a.style.rank - b.style.rank);
        setLoad({ key, zones, failed: false });
      })
      .catch(() => { if (!off) setLoad({ key, zones: null, failed: true }); });
    return () => { off = true; };
  }, [la, lo, key]);

  const loading = !load || load.key !== key;
  const zones = useMemo(() => (!loading && load?.zones) || [], [loading, load]);
  const picked = zones.find((z) => z.key === pickedKey) ?? null;
  const insideZones = zones.filter((z) => z.inside);
  const outside = zones.filter((z) => !z.inside);

  return (
    <section className="z-card rounded-[22px] p-3 flex flex-col gap-3" style={{ border: '1px solid var(--z-border)' }} aria-label={tr('Mapa de zonas cercanas', 'Map of nearby zones', 'Mapa de zonas próximas')}>
      <div className="px-1">
        <h3 className="text-[15px] font-bold" style={{ color: 'var(--z-text)' }}>{tr('Mapa de zonas', 'Zone map', 'Mapa de zonas')}</h3>
        <p className="text-[11px] mt-0.5" style={{ color: 'var(--z-muted)' }}>
          {tr(
            `Tu punto y las zonas a ${MAP_RADIUS_NM} NM, con la distancia hasta el borde de cada una.`,
            `Your position and zones within ${MAP_RADIUS_NM} NM, with the distance to each edge.`,
            `Sua posição e as zonas a ${MAP_RADIUS_NM} NM, com a distância até a borda de cada uma.`,
          )}
        </p>
      </div>

      {insideZones.length > 0 && (
        <div className="rounded-xl px-3 py-2 text-[13px] font-semibold" style={{ background: 'color-mix(in srgb, var(--color-system-red) 14%, transparent)', color: 'var(--color-system-red)' }}>
          {tr('Estás dentro de', "You're inside", 'Você está dentro de')} {insideZones.map((z) => z.name).join(', ')}.
        </div>
      )}

      <div className="relative rounded-2xl overflow-hidden" style={{ height: 300, border: '1px solid var(--z-border)' }}>
        <MapContainer center={[la, lo]} zoom={13} zoomControl={false} attributionControl={false} style={{ height: '100%', width: '100%' }}>
          <TileLayer url={BASE_URL} subdomains={['0', '1', '2', '3']} maxZoom={19} maxNativeZoom={18} />
          {zones.map((z) => {
            const on = picked?.key === z.key;
            return (
              <GeoJSON
                key={`${z.key}-${on ? 1 : 0}`}
                data={z.feature as unknown as GeoJSON.Feature}
                style={{ color: z.style.color, weight: on ? 3 : 1.5, fillColor: z.style.color, fillOpacity: on ? 0.35 : 0.18 }}
                eventHandlers={{ click: () => setPickedKey(on ? null : z.key) }}
              >
                <Tooltip sticky>{`${z.name} · ${z.style.label[locale]}`}</Tooltip>
              </GeoJSON>
            );
          })}
          {(picked && !picked.inside ? [picked] : outside.slice(0, LINES)).map((z) => (
            <Polyline key={`line-${z.key}`} positions={[[la, lo], z.edge]} pathOptions={{ color: z.style.color, weight: 2, dashArray: '6 6' }}>
              <Tooltip permanent direction="center" className="custom-tooltip">
                {z.distanceNm < 0.1 ? '<0.1 NM' : `${z.distanceNm.toFixed(1)} NM`}
              </Tooltip>
            </Polyline>
          ))}
          <CircleMarker center={[la, lo]} radius={8} pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#0A84FF', fillOpacity: 1 }}>
            <Tooltip direction="top" offset={[0, -8]}>{tr('Tu punto', 'You', 'Você')}</Tooltip>
          </CircleMarker>
          {!loading && <Fit lat={la} lon={lo} zones={outside} picked={picked} />}
        </MapContainer>
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-[12px]" style={{ background: 'color-mix(in srgb, var(--z-card) 60%, transparent)', color: 'var(--z-muted)', zIndex: 500 }}>
            {tr('Cargando zonas…', 'Loading zones…', 'Carregando zonas…')}
          </div>
        )}
      </div>

      {loading ? null : load?.failed ? (
        <p className="text-[12px] px-1" style={{ color: 'var(--color-system-orange)' }}>
          {tr(
            'No pudimos cargar las formas de las zonas ahora. La lista de abajo sigue siendo válida.',
            "We couldn't load the zone shapes right now. The list below is still valid.",
            'Não foi possível carregar as formas das zonas agora. A lista abaixo continua válida.',
          )}
        </p>
      ) : zones.length === 0 ? (
        <p className="text-[12px] px-1" style={{ color: 'var(--z-muted)' }}>
          {tr(
            `No hay zonas con forma publicada a ${MAP_RADIUS_NM} NM de tu punto.`,
            `No zones with a published shape within ${MAP_RADIUS_NM} NM of you.`,
            `Não há zonas com forma publicada a ${MAP_RADIUS_NM} NM de você.`,
          )}
        </p>
      ) : (
        <ul className="flex flex-col">
          {zones.slice(0, 10).map((z) => {
            const on = picked?.key === z.key;
            return (
              <li key={`row-${z.key}`}>
                <button
                  type="button"
                  onClick={() => setPickedKey(on ? null : z.key)}
                  aria-pressed={on}
                  className="w-full flex items-center gap-3 px-2 py-2.5 rounded-xl text-left"
                  style={{ background: on ? 'var(--z-surface)' : 'transparent' }}
                >
                  <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: z.style.color }} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-semibold truncate" style={{ color: 'var(--z-text)' }}>{z.name}</span>
                    <span className="block text-[11px] truncate" style={{ color: 'var(--z-muted)' }}>{z.style.label[locale]}</span>
                  </span>
                  <span className="text-[12px] font-semibold shrink-0 tabular-nums" style={{ color: z.inside ? 'var(--color-system-red)' : 'var(--z-text)' }}>
                    {distanceText(z.distanceNm, z.inside, locale)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-[11px] px-1" style={{ color: 'var(--z-muted)' }}>
        {tr(
          'Formas tomadas de las fuentes oficiales de cada país (AIP, Aerocivil, ANAC) u OpenAIP. La distancia es en línea recta desde tu punto hasta el borde más cercano.',
          "Shapes from each country's official sources (AIP, Aerocivil, ANAC) or OpenAIP. Distance is a straight line from you to the nearest edge.",
          'Formas das fontes oficiais de cada país (AIP, Aerocivil, ANAC) ou OpenAIP. A distância é em linha reta da sua posição até a borda mais próxima.',
        )}
      </p>
    </section>
  );
}
