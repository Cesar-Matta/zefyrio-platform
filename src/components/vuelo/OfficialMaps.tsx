"use client";
// Links to maps we cannot read from the app: DJI's GEO zones (they lock DJI
// drones, but DJI has no public data service and its site is behind a
// captcha) and, in Colombia, the Aerocivil's own viewer.
import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { AEROCIVIL_VIEWER } from '@/lib/aerocivil';

const DJI_FLYSAFE = 'https://fly-safe.dji.com/nfz/nfz-query';

export default function OfficialMaps({ lat, lon, country }: { lat: number; lon: number; country: string | null }) {
  // null until tapped; false when the browser refused to copy.
  const [copied, setCopied] = useState<boolean | null>(null);
  const coords = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

  const openDji = () => {
    // DJI's map cannot be opened at a point by link: copy the point so the
    // pilot pastes it in its search box.
    if (navigator.clipboard) navigator.clipboard.writeText(coords).then(() => setCopied(true), () => setCopied(false));
    else setCopied(false);
    window.open(DJI_FLYSAFE, '_blank', 'noopener,noreferrer');
  };

  const btn = 'flex items-center justify-between gap-2 w-full min-h-11 px-4 py-2 rounded-2xl text-[13px] font-medium';
  const style = { background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' };

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={openDji} className={btn} style={style}>
        <span className="text-left">
          Ver zonas DJI (FlySafe)
          <span className="block text-[11px] font-normal" style={{ color: 'var(--z-muted)' }}>
            {copied === true ? `Coordenadas copiadas (${coords}): pégalas en el buscador de DJI.`
              : copied === false ? `No se pudieron copiar. Escribe en el buscador de DJI: ${coords}`
              : 'Si vuelas un DJI: su dron se bloquea en esas zonas. Al tocar, copiaremos tus coordenadas para buscarlas allí.'}
          </span>
        </span>
        <ExternalLink className="w-4 h-4 shrink-0" />
      </button>
      {country === 'CO' && (
        <a href={AEROCIVIL_VIEWER} target="_blank" rel="noopener noreferrer" className={btn} style={style}>
          <span>
            Mapa oficial de Colombia
            <span className="block text-[11px] font-normal" style={{ color: 'var(--z-muted)' }}>Mapa oficial de zonas para drones en Colombia.</span>
          </span>
          <ExternalLink className="w-4 h-4 shrink-0" />
        </a>
      )}
    </div>
  );
}
