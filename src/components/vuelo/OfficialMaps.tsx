"use client";
// Embedded DJI Fly Safe viewer inside a full-screen Sheet (so the pilot never
// leaves Zefyrio) + Colombia official viewer link when in Colombia.
import { useState } from 'react';
import { ExternalLink, Map as MapIcon, Copy, Check } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { AEROCIVIL_VIEWER } from '@/lib/aerocivil';
import Sheet from '@/components/ui/Sheet';

const DJI_FLYSAFE = 'https://fly-safe.dji.com/nfz/nfz-query';

export default function OfficialMaps({
  lat,
  lon,
  country,
  locationName,
}: {
  lat: number;
  lon: number;
  country: string | null;
  locationName?: string | null;
}) {
  const { tr } = useTranslation();
  const [djiOpen, setDjiOpen] = useState(false);
  const [copiedKind, setCopiedKind] = useState<'place' | 'coords' | null>(null);
  const coords = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  const cleanPlace = (locationName ?? '').trim();

  const copyText = (text: string, kind: 'place' | 'coords') => {
    if (!navigator.clipboard || !text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKind(kind);
      setTimeout(() => setCopiedKind((prev) => (prev === kind ? null : prev)), 2200);
    }, () => {});
  };

  const openDjiEmbedded = () => {
    // DJI FlySafe's search input resolves city/place names rather than raw lat,lon numbers
    if (cleanPlace) copyText(cleanPlace, 'place');
    else copyText(coords, 'coords');
    setDjiOpen(true);
  };

  const btn = 'flex items-center justify-between gap-2 w-full min-h-11 px-4 py-3 rounded-2xl text-[13px] font-medium transition active:scale-[0.98]';
  const style = { background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' };

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={openDjiEmbedded} className={btn} style={style}>
        <span className="text-left">
          {tr('Ver zonas DJI (FlySafe)', 'View DJI zones (FlySafe)', 'Ver zonas DJI (FlySafe)')}
          <span className="block text-[11px] font-normal mt-0.5" style={{ color: 'var(--z-muted)' }}>
            {cleanPlace
              ? tr(`Se abre dentro de Zefyrio y copia «${cleanPlace}» para buscarlo en el mapa de DJI.`, `Opens inside Zefyrio and copies "${cleanPlace}" to search on the DJI map.`, `Abre dentro do Zefyrio e copia «${cleanPlace}» para buscar no mapa da DJI.`)
              : tr('Se abre dentro de Zefyrio para consultar zonas GEO de DJI.', 'Opens inside Zefyrio to check DJI GEO zones.', 'Abre dentro do Zefyrio para consultar zonas GEO da DJI.')}
          </span>
        </span>
        <MapIcon className="w-4 h-4 shrink-0" style={{ color: 'var(--z-cyan)' }} />
      </button>

      {country === 'CO' && (
        <a href={AEROCIVIL_VIEWER} target="_blank" rel="noopener noreferrer" className={btn} style={style}>
          <span>
            {tr('Mapa oficial de Colombia', 'Colombia official map', 'Mapa oficial da Colômbia')}
            <span className="block text-[11px] font-normal mt-0.5" style={{ color: 'var(--z-muted)' }}>
              {tr('Visor oficial de zonas para drones en Colombia.', 'Official drone zone viewer for Colombia.', 'Visualizador oficial de zonas para drones na Colômbia.')}
            </span>
          </span>
          <ExternalLink className="w-4 h-4 shrink-0" />
        </a>
      )}

      <Sheet
        open={djiOpen}
        onClose={() => setDjiOpen(false)}
        fullScreen
        title={tr('Zonas DJI (FlySafe)', 'DJI zones (FlySafe)', 'Zonas DJI (FlySafe)')}
        subtitle={cleanPlace ? `${cleanPlace} · ${coords}` : coords}
      >
        <div className="flex flex-col gap-3 h-full min-h-[75dvh]">
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-2xl shrink-0"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
          >
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold" style={{ color: 'var(--z-text)' }}>
                {copiedKind === 'place'
                  ? tr(`Ciudad copiada («${cleanPlace}») — pégala en el buscador de DJI`, `City copied ("${cleanPlace}") — paste it in DJI search`, `Cidade copiada («${cleanPlace}») — cole na busca da DJI`)
                  : copiedKind === 'coords'
                    ? tr('Coordenadas GPS copiadas', 'GPS coordinates copied', 'Coordenadas GPS copiadas')
                    : tr('El buscador de DJI funciona por ciudad o dirección (no por coordenadas numéricas)', 'DJI search works by city or address (not raw numeric coordinates)', 'A busca da DJI funciona por cidade ou endereço (não por coordenadas numéricas)')}
              </p>
              <p className="text-[11px] font-data truncate" style={{ color: 'var(--z-muted)' }}>
                {cleanPlace ? `${cleanPlace} · ${coords}` : coords}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {cleanPlace && (
                <button
                  type="button"
                  onClick={() => copyText(cleanPlace, 'place')}
                  className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-semibold"
                  style={{ background: 'var(--z-surface)', color: copiedKind === 'place' ? 'var(--color-system-green)' : 'var(--z-cyan)', border: '1px solid var(--z-border)' }}
                >
                  {copiedKind === 'place' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKind === 'place' ? tr('Copiado', 'Copied', 'Copiado') : tr('Copiar ciudad', 'Copy city', 'Copiar cidade')}
                </button>
              )}
              <button
                type="button"
                onClick={() => copyText(coords, 'coords')}
                className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-semibold"
                style={{ background: 'var(--z-surface)', color: copiedKind === 'coords' ? 'var(--color-system-green)' : 'var(--z-muted)', border: '1px solid var(--z-border)' }}
              >
                {copiedKind === 'coords' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKind === 'coords' ? tr('Copiado', 'Copied', 'Copiado') : 'GPS'}
              </button>
              <a
                href={DJI_FLYSAFE}
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ background: 'var(--z-surface)', color: 'var(--z-muted)', border: '1px solid var(--z-border)' }}
                title={tr('Abrir en navegador externo', 'Open in external browser', 'Abrir no navegador externo')}
                aria-label={tr('Abrir en navegador externo', 'Open in external browser', 'Abrir no navegador externo')}
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div
            className="flex-1 rounded-[20px] overflow-hidden relative min-h-[65dvh]"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
          >
            <iframe
              src={DJI_FLYSAFE}
              title="Zonas DJI FlySafe"
              className="w-full h-full min-h-[65dvh] border-0"
              allow="geolocation"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </Sheet>
    </div>
  );
}
