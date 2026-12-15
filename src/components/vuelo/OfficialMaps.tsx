"use client";
// Embedded DJI Fly Safe viewer inside a full-screen Sheet (so the pilot never
// leaves Zefyrio) + Colombia official viewer link when in Colombia.
import { useState } from 'react';
import { ExternalLink, Map as MapIcon, Copy, Check } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { AEROCIVIL_VIEWER } from '@/lib/aerocivil';
import Sheet from '@/components/ui/Sheet';

const DJI_FLYSAFE = 'https://fly-safe.dji.com/nfz/nfz-query';

export default function OfficialMaps({ lat, lon, country }: { lat: number; lon: number; country: string | null }) {
  const { tr } = useTranslation();
  const [djiOpen, setDjiOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const coords = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

  const copyCoords = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(coords).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }, () => {});
  };

  const openDjiEmbedded = () => {
    copyCoords();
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
            {tr(`Se abre dentro de Zefyrio y copia tus coordenadas (${coords}) para buscarlas al instante.`, `Opens inside Zefyrio and copies your coordinates (${coords}) to search instantly.`, `Abre dentro do Zefyrio e copia suas coordenadas (${coords}) para buscar na hora.`)}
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
        subtitle={`${tr('Tus coordenadas', 'Your coordinates', 'Suas coordenadas')}: ${coords}`}
      >
        <div className="flex flex-col gap-3 h-full min-h-[75dvh]">
          <div
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl shrink-0"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold" style={{ color: 'var(--z-text)' }}>
                {copied
                  ? tr('Coordenadas copiadas — pégalas en el buscador', 'Coordinates copied — paste them in the search box', 'Coordenadas copiadas — cole na busca')
                  : tr('Pega estas coordenadas en el mapa', 'Paste these coordinates in the map', 'Cole estas coordenadas no mapa')}
              </p>
              <p className="text-[11px] font-data truncate" style={{ color: 'var(--z-muted)' }}>{coords}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={copyCoords}
                className="flex items-center gap-1 px-2.5 h-8 rounded-full text-[11px] font-semibold"
                style={{ background: 'var(--z-surface)', color: copied ? 'var(--color-system-green)' : 'var(--z-cyan)', border: '1px solid var(--z-border)' }}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? tr('Copiado', 'Copied', 'Copiado') : tr('Copiar', 'Copy', 'Copiar')}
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
