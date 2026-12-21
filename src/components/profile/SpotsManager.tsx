"use client";
// SpotsManager — Apple Maps-style "Mis Spots" favorites + Morning Briefing scheduler.

import { useState } from 'react';
import { MapPin, Plus, CloudSun, Map as MapIcon, BellRing, Bookmark } from 'lucide-react';
import { usePilotData, usePilotSettings, savePilotSettings } from './usePilotData';
import ConfirmDelete from '@/components/ui/ConfirmDelete';
import { toast } from '@/lib/toast';
import {
  DEFAULT_MORNING_BRIEF, MORNING_HOURS, formatSpotCoords,
  mirrorSpotInsert, mirrorSpotDelete,
  type FavoriteSpot, type MorningBriefPref,
} from '@/lib/spots';
import { Group, TextRow, TextArea, SelectRow, Button } from '@/components/ui/Form';
import PushNotificationManager from '@/components/ui/PushNotificationManager';
import { useTranslation } from '@/lib/i18n/useTranslation';

export interface SpotLocation {
  name: string;
  lat: number;
  lon: number;
}

export default function SpotsManager({
  currentLocation,
  onSelectSpot,
}: {
  currentLocation?: SpotLocation | null;
  onSelectSpot?: (spot: SpotLocation, targetTab: 'vuelo' | 'mapa') => void;
}) {
  const { tr } = useTranslation();
  const { userId } = usePilotData();
  const settings = usePilotSettings();
  const spots: FavoriteSpot[] = settings.favoriteSpots ?? [];
  const brief: MorningBriefPref = settings.morningBrief ?? DEFAULT_MORNING_BRIEF;

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [latText, setLatText] = useState('');
  const [lonText, setLonText] = useState('');

  const persist = async (nextSpots: FavoriteSpot[], nextBrief: MorningBriefPref) => {
    const ok = await savePilotSettings({ favoriteSpots: nextSpots, morningBrief: nextBrief });
    if (!ok) toast(tr('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.', 'Could not save. Check your connection and try again.', 'Não foi possível salvar. Verifique sua conexão e tente novamente.'), 'error');
    return ok;
  };

  const openAddCurrent = () => {
    setName(currentLocation?.name || '');
    setLatText(currentLocation ? currentLocation.lat.toFixed(5) : '');
    setLonText(currentLocation ? currentLocation.lon.toFixed(5) : '');
    setNotes('');
    setAdding(true);
  };

  const [saving, setSaving] = useState(false);
  const saveSpot = async () => {
    if (saving) return;
    const lat = Number(latText);
    const lon = Number(lonText);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
    const spot: FavoriteSpot = {
      id: crypto.randomUUID(),
      name: name.trim() || `Spot ${spots.length + 1}`,
      lat,
      lon,
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    setSaving(true);
    const ok = await persist([spot, ...spots], brief);
    setSaving(false);
    if (!ok) return;
    void mirrorSpotInsert(userId, spot);
    setAdding(false);
    setName('');
    setNotes('');
  };

  const deleteSpot = async (id: string) => {
    const nextBrief = brief.spotId === id ? { ...brief, spotId: null } : brief;
    const ok = await savePilotSettings({ favoriteSpots: spots.filter((s) => s.id !== id), morningBrief: nextBrief });
    if (ok) void mirrorSpotDelete(userId, id);
    return ok;
  };

  const updateBrief = async (patch: Partial<MorningBriefPref>) => {
    await persist(spots, { ...brief, ...patch });
  };

  const canSaveForm =
    latText.trim() !== '' &&
    lonText.trim() !== '' &&
    Number.isFinite(Number(latText)) &&
    Number.isFinite(Number(lonText));

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Header action card */}
      <div
        className="rounded-[22px] p-4 flex items-center justify-between gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)' }}>
            <Bookmark className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
              {spots.length} {spots.length === 1 ? tr('spot guardado', 'saved spot', 'spot salvo') : tr('spots guardados', 'saved spots', 'spots salvos')}
            </p>
            <p className="text-[11px] truncate" style={{ color: 'var(--z-muted)' }}>
              {currentLocation ? `${tr('Actual:', 'Current:', 'Atual:')} ${currentLocation.name}` : tr('Guarda tus sitios habituales de vuelo', 'Save your favorite flying spots', 'Salve seus locais frequentes de voo')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openAddCurrent}
          className="flex items-center gap-1 px-3 h-9 rounded-full text-[12px] font-semibold text-white shrink-0"
          style={{ background: 'var(--z-cyan)' }}
        >
          <Plus className="w-4 h-4" /> {tr('Guardar', 'Save', 'Salvar')}
        </button>
      </div>

      {/* Add spot form */}
      {adding && (
        <Group title={tr('Nuevo spot de vuelo', 'New flying spot', 'Novo spot de voo')}>
          <TextRow label={tr('Nombre', 'Name', 'Nome')} value={name} onChange={setName} placeholder={tr('Ej. Parque Simón Bolívar', 'e.g. Central Park', 'Ex: Parque Ibirapuera')} />
          <TextRow label={tr('Latitud', 'Latitude', 'Latitude')} value={latText} onChange={setLatText} inputMode="decimal" placeholder="4.6580" />
          <TextRow label={tr('Longitud', 'Longitude', 'Longitude')} value={lonText} onChange={setLonText} inputMode="decimal" placeholder="-74.0938" />
          <TextArea value={notes} onChange={setNotes} placeholder={tr('Notas del sitio: cables al norte, portería, mejor luz…', 'Site notes: power lines north, access, best light…', 'Notas do local: fios ao norte, acesso, melhor luz…')} />
          <div className="flex gap-2 p-3">
            <Button tone="plain" onClick={() => setAdding(false)}>{tr('Cancelar', 'Cancel', 'Cancelar')}</Button>
            <div className="flex-1">
              <Button full disabled={!canSaveForm || saving} onClick={saveSpot}>{saving ? tr('Guardando…', 'Saving…', 'Salvando…') : tr('Guardar spot', 'Save spot', 'Salvar spot')}</Button>
            </div>
          </div>
        </Group>
      )}

      {/* Saved spots list */}
      {spots.length === 0 && !adding ? (
        <div
          className="rounded-[22px] p-6 text-center flex flex-col items-center gap-2"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <MapPin className="w-8 h-8" style={{ color: 'var(--z-muted)' }} />
          <p className="text-[13px]" style={{ color: 'var(--z-muted)' }}>
            {tr(
              'Guarda tus lugares frecuentes de vuelo con notas de obstáculos o permisos para consultar su clima y mapa en un toque.',
              'Save your frequent flying spots with obstacle or permit notes to check weather and map in one tap.',
              'Salve seus locais frequentes de voo com notas de obstáculos ou permissões para consultar clima e mapa em um toque.'
            )}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {spots.map((s) => (
            <div
              key={s.id}
              className="rounded-[22px] p-4 flex flex-col gap-2.5"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[15px] font-bold truncate" style={{ color: 'var(--z-text)' }}>{s.name}</p>
                  <p className="text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>{formatSpotCoords(s.lat, s.lon)}</p>
                </div>
                <ConfirmDelete
                  label={`${tr('Eliminar', 'Delete', 'Excluir')} ${s.name}`}
                  question={tr(`¿Eliminar «${s.name}» de tus favoritos?`, `Delete “${s.name}” from your favorites?`, `Excluir «${s.name}» dos seus favoritos?`)}
                  onDelete={() => deleteSpot(s.id)}
                  done={tr('Spot eliminado.', 'Spot deleted.', 'Spot excluído.')}
                />
              </div>

              {s.notes && (
                <p className="text-[12px] leading-snug rounded-xl px-3 py-2" style={{ background: 'var(--z-surface)', color: 'var(--z-text)' }}>
                  {s.notes}
                </p>
              )}

              {onSelectSpot && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectSpot({ name: s.name, lat: s.lat, lon: s.lon }, 'vuelo')}
                    className="flex-1 h-9 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1.5 text-white"
                    style={{ background: 'var(--z-cyan)' }}
                  >
                    <CloudSun className="w-3.5 h-3.5" /> {tr('Ver clima', 'Check weather', 'Ver clima')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectSpot({ name: s.name, lat: s.lat, lon: s.lon }, 'mapa')}
                    className="flex-1 h-9 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1.5"
                    style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                  >
                    <MapIcon className="w-3.5 h-3.5" /> Abrir mapa
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Morning Briefing Automático */}
      <section
        className="rounded-[22px] p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,159,10,0.16)', color: 'var(--color-system-orange)' }}>
              <BellRing className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-[14px] font-bold" style={{ color: 'var(--z-text)' }}>{tr('Resumen matutino automático', 'Automatic morning briefing', 'Resumo matinal automático')}</h4>
              <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>{tr('Recibe cada mañana si hay ventana segura para volar', 'Get a morning alert if there is a safe flying window', 'Receba toda manhã se há janela segura para voar')}</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={brief.enabled}
            onClick={() => updateBrief({ enabled: !brief.enabled })}
            className="w-12 h-7 rounded-full p-0.5 transition shrink-0"
            style={{ background: brief.enabled ? 'var(--color-system-green)' : 'var(--z-surface)', border: '1px solid var(--z-border)' }}
          >
            <span
              className="block w-5 h-5 rounded-full bg-white shadow transition-transform"
              style={{ transform: brief.enabled ? 'translateX(20px)' : 'translateX(0)' }}
            />
          </button>
        </div>

        {brief.enabled && (
          <div className="flex flex-col gap-2 pt-1">
            <Group>
              <SelectRow
                label={tr('Hora del aviso', 'Alert time', 'Horário do aviso')}
                value={brief.hourLocal}
                onChange={(v) => updateBrief({ hourLocal: v || '06:30' })}
                options={MORNING_HOURS.map((h) => ({ value: h, label: h }))}
              />
              <SelectRow
                label={tr('Ubicación del aviso', 'Alert location', 'Localização do aviso')}
                value={brief.spotId ?? ''}
                onChange={(v) => updateBrief({ spotId: v || null })}
                options={[
                  { value: '', label: tr('Mi ubicación GPS actual', 'My current GPS location', 'Minha localização GPS atual') },
                  ...spots.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
            </Group>
            <PushNotificationManager />
          </div>
        )}
      </section>
    </div>
  );
}
