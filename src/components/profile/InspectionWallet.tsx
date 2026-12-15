"use client";
// InspectionWallet — Two-sided (Anverso / Reverso) Apple Wallet RPAS Pilot ID Card.
// Supports direct ID photo upload right inside the Carnet, offline viewing, and
// two-sided CR80 PDF/print export.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck, ShieldAlert, ShieldX, FileBadge, ExternalLink,
  User, CheckCircle2, AlertTriangle, WifiOff, Pencil, Camera,
  Printer, RotateCw, Loader2,
} from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import { usePilotData, patchPilotData, reloadPilotData } from './usePilotData';
import { createClient } from '@/lib/supabase/client';
import {
  daysUntil, DOC_KIND_LABEL, droneLabel, signedUrls, uploadFile,
  saveProfile, removeFiles, emptyProfile,
  type DocKind, type PilotDocument,
} from '@/lib/api/pilot';
import { computeTotals, formatHours } from '@/lib/flightTotals';
import { loadCachedSessions } from '@/lib/api/sessions';
import { printCarnetPdf } from '@/lib/carnetPrint';

const DOC_ORDER: DocKind[] = ['license', 'medical', 'insurance', 'operator', 'id', 'other'];

function expiryBadge(date: string | null | undefined, warnDays: number): {
  label: string;
  color: string;
  level: 'ok' | 'warn' | 'expired' | 'none';
} {
  if (!date) return { label: 'Sin vencimiento', color: 'var(--z-muted)', level: 'none' };
  const d = daysUntil(date);
  if (d === null) return { label: 'Sin fecha', color: 'var(--z-muted)', level: 'none' };
  if (d < 0) return { label: `Vencido hace ${Math.abs(d)} d`, color: 'var(--color-system-red)', level: 'expired' };
  if (d === 0) return { label: 'Vence hoy', color: 'var(--color-system-red)', level: 'expired' };
  if (d <= warnDays) return { label: `Vence en ${d} d`, color: 'var(--color-system-orange)', level: 'warn' };
  return { label: `Vigente · ${d} d`, color: 'var(--color-system-green)', level: 'ok' };
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const t = Date.parse(iso + 'T12:00:00');
  if (!Number.isFinite(t)) return iso;
  return new Date(t).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function InspectionWallet({ onEditProfile, onEditDocs, onEditDrones }: {
  onEditProfile?: () => void;
  onEditDocs?: () => void;
  onEditDrones?: () => void;
}) {
  const { profile, documents, drones, state, userId } = usePilotData();
  const warnDays = profile?.settings?.warnDays ?? 30;
  const activeDrones = useMemo(() => drones.filter((d) => !d.retired), [drones]);
  const defaultDroneId = profile?.settings?.defaultDroneId ?? activeDrones[0]?.id ?? '';
  const [selectedDroneId, setSelectedDroneId] = useState<string>(defaultDroneId);
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedDrone = activeDrones.find((d) => d.id === selectedDroneId) ?? activeDrones[0] ?? null;

  const sortedDocs = useMemo(() => {
    return [...documents].sort((a, b) => DOC_ORDER.indexOf(a.kind) - DOC_ORDER.indexOf(b.kind));
  }, [documents]);

  const allPaths = useMemo(() => {
    const p: string[] = [];
    if (profile?.photo_path) p.push(profile.photo_path);
    if (selectedDrone?.photo_paths?.[0]) p.push(selectedDrone.photo_paths[0]);
    for (const d of sortedDocs) for (const f of d.file_paths) p.push(f);
    return p;
  }, [profile, selectedDrone, sortedDocs]);

  const pathKey = allPaths.join('|');
  useEffect(() => {
    if (!allPaths.length || state !== 'live') return;
    let alive = true;
    signedUrls(allPaths)
      .then((u) => { if (alive) setUrls(u); })
      .catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathKey, state]);

  const totals = useMemo(() => computeTotals(loadCachedSessions(), { priorHours: profile?.prior_hours ?? 0 }), [profile?.prior_hours]);

  // Overall inspection readiness
  const compliance = useMemo(() => {
    const badges = [
      ...sortedDocs.map((d) => expiryBadge(d.expires_on, warnDays)),
      ...(selectedDrone?.registration_expires ? [expiryBadge(selectedDrone.registration_expires, warnDays)] : []),
    ];
    if (badges.some((b) => b.level === 'expired')) {
      return { label: 'Documento vencido', color: 'var(--color-system-red)', Icon: ShieldX };
    }
    if (badges.some((b) => b.level === 'warn')) {
      return { label: 'Próximo a vencer', color: 'var(--color-system-orange)', Icon: ShieldAlert };
    }
    if (sortedDocs.length === 0) {
      return { label: 'Sin documentos cargados', color: 'var(--z-muted)', Icon: FileBadge };
    }
    return { label: 'Documentación al día', color: 'var(--color-system-green)', Icon: ShieldCheck };
  }, [sortedDocs, selectedDrone, warnDays]);

  const avatarUrl = localPreview || (profile?.photo_path ? urls[profile.photo_path] : null);
  const dronePhotoUrl = selectedDrone?.photo_paths?.[0] ? urls[selectedDrone.photo_paths[0]] : null;
  const licenseDoc = sortedDocs.find((d) => d.kind === 'license') ?? null;
  const medicalDoc = sortedDocs.find((d) => d.kind === 'medical') ?? null;
  const insuranceDoc = sortedDocs.find((d) => d.kind === 'insurance') ?? null;
  const hoursLabel = `${formatHours(totals.seconds + totals.priorHours * 3600)} voladas`;

  const handlePhotoChange = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setPhotoError(null);

    // Show immediate preview
    const preview = URL.createObjectURL(file);
    setLocalPreview(preview);

    // Resolve real session directly so a stale/loading snapshot never blocks an authenticated user
    let activeUid = userId;
    if (!activeUid) {
      try {
        const sb = createClient();
        const { data: s } = await sb.auth.getSession();
        activeUid = s.session?.user?.id ?? null;
        if (!activeUid) {
          const { data: u } = await sb.auth.getUser();
          activeUid = u.user?.id ?? null;
        }
      } catch {}
    }

    if (!activeUid) {
      setPhotoError('Inicia sesión con tu cuenta para guardar tu foto en la nube.');
      return;
    }

    setUploadingPhoto(true);
    try {
      const up = await uploadFile('profile', file);
      if (!up.path) {
        setPhotoError(up.error || 'No se pudo subir la foto.');
        setUploadingPhoto(false);
        return;
      }
      const base = profile ?? emptyProfile(activeUid);
      const oldPath = base.photo_path;
      const saved = await saveProfile({ ...base, photo_path: up.path });
      if (saved.data) {
        patchPilotData({ profile: saved.data });
        if (oldPath && oldPath !== up.path) void removeFiles([oldPath]);
        void reloadPilotData();
      } else {
        setPhotoError(saved.message ? `No se pudo guardar: ${saved.message}` : 'Se subió la foto pero no se pudo actualizar tu perfil.');
      }
    } catch {
      setPhotoError('Error al subir la foto del carnet.');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePrintCarnet = () => {
    printCarnetPdf({
      profile,
      avatarUrl,
      hoursLabel,
      complianceLabel: compliance.label,
      licenseDoc,
      medicalDoc,
      insuranceDoc,
      selectedDrone,
    });
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handlePhotoChange(e.target.files)}
      />

      {state === 'offline' && (
        <div
          className="rounded-2xl px-3.5 py-2.5 flex items-center gap-2 text-[12px]"
          style={{ background: 'rgba(255,149,0,0.12)', border: '1px solid rgba(255,149,0,0.35)', color: 'var(--color-system-orange)' }}
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Modo sin conexión: mostrando tu carnet guardado en este equipo.</span>
        </div>
      )}

      {photoError && (
        <div
          className="rounded-2xl px-3.5 py-2.5 text-[12px] font-medium"
          style={{ background: 'rgba(255,59,48,0.12)', color: 'var(--color-system-red)', border: '1px solid rgba(255,59,48,0.35)' }}
        >
          {photoError}
        </div>
      )}

      {/* Top Action Bar: Front/Back toggle + Print Both Sides */}
      <div className="flex items-center justify-between gap-2">
        <div
          className="flex p-1 rounded-2xl flex-1"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          {([
            ['front', 'Anverso'],
            ['back', 'Reverso'],
          ] as const).map(([id, label]) => {
            const active = side === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSide(id)}
                className="flex-1 h-8 rounded-xl text-[12px] font-bold transition"
                style={{
                  background: active ? 'var(--z-cyan)' : 'transparent',
                  color: active ? '#ffffff' : 'var(--z-muted)',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handlePrintCarnet}
          className="flex items-center gap-1.5 px-3.5 h-10 rounded-2xl text-[12px] font-bold text-white shrink-0 active:scale-[0.98] transition"
          style={{ background: 'var(--z-cyan)' }}
        >
          <Printer className="w-4 h-4" /> Imprimir PDF
        </button>
      </div>

      {/* Two-Sided CR80-inspired Pilot Credential Card */}
      {side === 'front' ? (
        <section
          className="rounded-[26px] p-5 text-white relative overflow-hidden shadow-xl"
          style={{
            background: 'linear-gradient(145deg, #0f172a 0%, #1e293b 52%, #0c4a6e 100%)',
            border: '1px solid rgba(255,255,255,0.14)',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-dark.png" alt="Zefyrio" className="h-5 w-auto object-contain" />
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky-200">
                Carnet de Piloto RPAS
              </span>
            </div>
            <span
              className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold"
              style={{ background: 'rgba(255,255,255,0.12)', color: compliance.color === 'var(--z-muted)' ? '#e2e8f0' : compliance.color }}
            >
              <compliance.Icon className="w-3.5 h-3.5" />
              {compliance.label}
            </span>
          </div>

          <div className="flex items-start gap-3.5">
            {/* Clickable 3:4 Portrait ID Photo */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              className="relative w-[74px] h-[94px] rounded-2xl overflow-hidden flex flex-col items-center justify-center shrink-0 group transition active:scale-95"
              style={{ background: 'rgba(255,255,255,0.1)', border: '1.5px solid rgba(255,255,255,0.28)' }}
              aria-label="Subir o cambiar foto del carnet"
            >
              {uploadingPhoto ? (
                <Loader2 className="w-6 h-6 animate-spin text-white" />
              ) : avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={profile?.full_name || 'Piloto'} className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center gap-1 px-1 text-center">
                  <User className="w-7 h-7 text-white/75" />
                  <span className="text-[9px] font-bold uppercase tracking-wide text-sky-200 leading-tight">
                    Subir foto
                  </span>
                </div>
              )}
              <span
                className="absolute bottom-1 right-1 w-6 h-6 rounded-full flex items-center justify-center bg-black/60 text-white"
                aria-hidden="true"
              >
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>

            <div className="min-w-0 flex-1">
              <h3 className="text-[20px] font-bold leading-tight truncate">
                {profile?.full_name || 'Piloto sin nombre'}
              </h3>
              <p className="text-[12px] text-slate-300 truncate mt-0.5">
                {[profile?.doc_type, profile?.doc_number].filter(Boolean).join(' · ') || 'Agrega tu documento en Mis datos'}
              </p>
              <p className="text-[11px] text-sky-200/90 truncate mt-0.5">
                {[profile?.city, profile?.country].filter(Boolean).join(', ') || 'Ubicación no registrada'}
              </p>
              <p className="text-[11px] font-data text-slate-300 mt-1">
                {hoursLabel}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-4 pt-3.5 border-t border-white/15 text-[11px]">
            <div>
              <p className="text-slate-400 uppercase tracking-wider text-[9px] font-semibold">Licencia RPAS</p>
              <p className="font-bold font-data text-[13px] truncate mt-0.5">
                {licenseDoc?.number || 'No registrada'}
              </p>
              <p className="text-slate-300 text-[10px] truncate">
                {[licenseDoc?.authority, licenseDoc?.category].filter(Boolean).join(' · ') || 'Sin autoridad'}
              </p>
            </div>
            <div>
              <p className="text-slate-400 uppercase tracking-wider text-[9px] font-semibold">Vence / Operador</p>
              <p className="font-bold font-data text-[13px] truncate mt-0.5">
                {fmtDate(licenseDoc?.expires_on)}
              </p>
              <p className="text-slate-300 text-[10px] truncate">
                {profile?.operator_name || 'Piloto independiente'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSide('back')}
            className="mt-3 w-full h-8 rounded-xl bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-sky-100 flex items-center justify-center gap-1.5 transition"
          >
            <RotateCw className="w-3.5 h-3.5" /> Ver reverso del carnet (dron, médico, seguro y firma)
          </button>
        </section>
      ) : (
        <section
          className="rounded-[26px] p-5 relative overflow-hidden shadow-xl flex flex-col gap-3"
          style={{
            background: 'var(--z-card)',
            border: '1.5px solid var(--z-cyan)',
            color: 'var(--z-text)',
          }}
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--z-border)' }}>
            <span className="text-[11px] font-extrabold uppercase tracking-[0.12em]" style={{ color: 'var(--z-cyan)' }}>
              Reverso · Datos operativos
            </span>
            <span className="text-[11px] font-bold" style={{ color: 'var(--z-muted)' }}>Zefyrio RPAS</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[12px]">
            <div className="col-span-2 rounded-2xl p-3" style={{ background: 'var(--z-surface)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>Aeronave principal</p>
              <p className="text-[14px] font-bold mt-0.5">{selectedDrone ? droneLabel(selectedDrone) : 'Sin dron registrado'}</p>
              <p className="text-[11px] font-data mt-0.5" style={{ color: 'var(--z-muted)' }}>
                Matrícula: {selectedDrone?.registration || '—'} · Serie: {selectedDrone?.serial_number || '—'}
                {selectedDrone?.mtow_g != null ? ` · ${selectedDrone.mtow_g} g` : ''}
              </p>
            </div>

            <div className="rounded-2xl p-3" style={{ background: 'var(--z-surface)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>Certificado médico</p>
              <p className="text-[13px] font-bold font-data mt-0.5 truncate">{medicalDoc?.number || 'No registrado'}</p>
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--z-muted)' }}>Vence: {fmtDate(medicalDoc?.expires_on)}</p>
            </div>

            <div className="rounded-2xl p-3" style={{ background: 'var(--z-surface)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>Seguro RC</p>
              <p className="text-[13px] font-bold font-data mt-0.5 truncate">{insuranceDoc?.number || 'No registrado'}</p>
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--z-muted)' }}>Vence: {fmtDate(insuranceDoc?.expires_on)}</p>
            </div>

            <div className="rounded-2xl p-3" style={{ background: 'var(--z-surface)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>Teléfono / Emergencia</p>
              <p className="text-[13px] font-bold font-data mt-0.5 truncate">{profile?.phone || 'No registrado'}</p>
            </div>

            <div className="rounded-2xl p-3" style={{ background: 'var(--z-surface)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>Reg. Operador</p>
              <p className="text-[13px] font-bold font-data mt-0.5 truncate">{profile?.operator_number || '—'}</p>
            </div>
          </div>

          <div className="pt-2 border-t flex items-center justify-between text-[11px]" style={{ borderColor: 'var(--z-border)', color: 'var(--z-muted)' }}>
            <span>Espacio para firma al imprimir en PDF (tamaño CR80)</span>
            <button
              type="button"
              onClick={() => setSide('front')}
              className="flex items-center gap-1 font-bold shrink-0"
              style={{ color: 'var(--z-cyan)' }}
            >
              <RotateCw className="w-3.5 h-3.5" /> Ver anverso
            </button>
          </div>
        </section>
      )}

      {/* Quick Edit Guide Bar */}
      <div
        className="rounded-[20px] p-3 flex flex-col gap-2"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
      >
        <p className="text-[11px] font-medium" style={{ color: 'var(--z-muted)' }}>
          Completa o actualiza tu carnet aquí (al imprimir PDF salen Anverso y Reverso en tamaño credencial):
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingPhoto}
            className="flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold text-white"
            style={{ background: 'var(--z-cyan)' }}
          >
            <Camera className="w-3 h-3" /> {avatarUrl ? 'Cambiar foto' : 'Subir foto'}
          </button>
          {onEditProfile && (
            <button
              type="button"
              onClick={onEditProfile}
              className="flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold"
              style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
            >
              <Pencil className="w-3 h-3" /> Mis datos
            </button>
          )}
          {onEditDocs && (
            <button
              type="button"
              onClick={onEditDocs}
              className="flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold"
              style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
            >
              <FileBadge className="w-3 h-3" /> Licencias y docs
            </button>
          )}
          {onEditDrones && (
            <button
              type="button"
              onClick={onEditDrones}
              className="flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold"
              style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
            >
              <DroneIcon className="w-3 h-3" /> Mis drones
            </button>
          )}
        </div>
      </div>

      {/* Active Drone Pass Card */}
      <section
        className="rounded-[24px] p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <DroneIcon className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
            <h4 className="text-[13px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
              Aeronave en operación
            </h4>
          </div>
          {onEditDrones && (
            <button type="button" onClick={onEditDrones} className="flex items-center gap-1 text-[12px] font-semibold" style={{ color: 'var(--z-cyan)' }}>
              <Pencil className="w-3 h-3" /> Mis drones
            </button>
          )}
        </div>

        {activeDrones.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {activeDrones.map((d) => {
              const active = d.id === selectedDrone?.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDroneId(d.id)}
                  className="px-3 h-8 rounded-full text-[12px] font-semibold shrink-0 transition"
                  style={{
                    background: active ? 'var(--z-cyan)' : 'var(--z-surface)',
                    color: active ? '#ffffff' : 'var(--z-text)',
                    border: `1px solid ${active ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                  }}
                >
                  {droneLabel(d)}
                </button>
              );
            })}
          </div>
        )}

        {selectedDrone ? (
          <div className="flex items-start gap-3">
            <div
              className="w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center shrink-0"
              style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}
            >
              {dronePhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={dronePhotoUrl} alt={droneLabel(selectedDrone)} className="w-full h-full object-cover" />
              ) : (
                <DroneIcon className="w-7 h-7" style={{ color: 'var(--z-cyan)' }} />
              )}
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <p className="text-[16px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
                {droneLabel(selectedDrone)}
              </p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
                <span style={{ color: 'var(--z-muted)' }}>
                  Matrícula: <b className="font-data" style={{ color: 'var(--z-text)' }}>{selectedDrone.registration || '—'}</b>
                </span>
                <span style={{ color: 'var(--z-muted)' }}>
                  Serie: <b className="font-data" style={{ color: 'var(--z-text)' }}>{selectedDrone.serial_number || '—'}</b>
                </span>
                {selectedDrone.mtow_g != null && (
                  <span style={{ color: 'var(--z-muted)' }}>
                    Peso: <b className="font-data" style={{ color: 'var(--z-text)' }}>{selectedDrone.mtow_g} g</b>
                  </span>
                )}
                {selectedDrone.registration_expires && (() => {
                  const b = expiryBadge(selectedDrone.registration_expires, warnDays);
                  return (
                    <span className="font-semibold" style={{ color: b.color }}>
                      {b.label}
                    </span>
                  );
                })()}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[13px]" style={{ color: 'var(--z-muted)' }}>
            Agrega tu dron en «Mis drones» para mostrar su matrícula y serie aquí.
          </p>
        )}
      </section>

      {/* Credentials & Legal Documents */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-[12px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
            Documentos y pólizas ({sortedDocs.length})
          </h4>
          {onEditDocs && (
            <button type="button" onClick={onEditDocs} className="flex items-center gap-1 text-[12px] font-semibold" style={{ color: 'var(--z-cyan)' }}>
              <Pencil className="w-3 h-3" /> Administrar
            </button>
          )}
        </div>

        {sortedDocs.length === 0 ? (
          <div
            className="rounded-[22px] p-5 text-center flex flex-col items-center gap-2"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
          >
            <FileBadge className="w-7 h-7" style={{ color: 'var(--z-muted)' }} />
            <p className="text-[13px]" style={{ color: 'var(--z-muted)' }}>
              Aún no cargas licencia, certificado médico ni seguro. Súbelos una vez y tenlos siempre listos en campo.
            </p>
          </div>
        ) : (
          sortedDocs.map((doc) => (
            <DocWalletCard key={doc.id} doc={doc} warnDays={warnDays} urls={urls} />
          ))
        )}
      </section>
    </div>
  );
}

function DocWalletCard({
  doc, warnDays, urls,
}: {
  doc: PilotDocument;
  warnDays: number;
  urls: Record<string, string>;
}) {
  const b = expiryBadge(doc.expires_on, warnDays);
  const files = doc.file_paths.map((p) => ({ path: p, url: urls[p] }));

  return (
    <div
      className="rounded-[22px] p-4 flex flex-col gap-2.5"
      style={{
        background: 'var(--z-card)',
        border: `1px solid ${b.level === 'expired' ? 'var(--color-system-red)' : b.level === 'warn' ? 'var(--color-system-orange)' : 'var(--z-border)'}`,
        boxShadow: 'var(--z-shadow)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[15px] font-bold leading-tight truncate" style={{ color: 'var(--z-text)' }}>
            {doc.title || DOC_KIND_LABEL[doc.kind]}
          </p>
          <p className="text-[12px] truncate mt-0.5" style={{ color: 'var(--z-muted)' }}>
            {[doc.authority, doc.category].filter(Boolean).join(' · ') || DOC_KIND_LABEL[doc.kind]}
          </p>
        </div>
        <span
          className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0"
          style={{
            background: b.level === 'none' ? 'var(--z-surface)' : `${b.color}1c`,
            color: b.color,
          }}
        >
          {b.level === 'ok' ? <CheckCircle2 className="w-3 h-3" /> : b.level !== 'none' ? <AlertTriangle className="w-3 h-3" /> : null}
          {b.label}
        </span>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]" style={{ color: 'var(--z-muted)' }}>
        {doc.number && <span>N.º <b className="font-data" style={{ color: 'var(--z-text)' }}>{doc.number}</b></span>}
        {doc.issued_on && <span>Emisión: <b className="font-data" style={{ color: 'var(--z-text)' }}>{fmtDate(doc.issued_on)}</b></span>}
        {doc.expires_on && <span>Vence: <b className="font-data" style={{ color: 'var(--z-text)' }}>{fmtDate(doc.expires_on)}</b></span>}
      </div>

      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {files.map((f, idx) => (
            <a
              key={f.path}
              href={f.url || '#'}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 h-8 rounded-full text-[12px] font-semibold"
              style={{
                background: 'var(--z-surface)',
                color: f.url ? 'var(--z-cyan)' : 'var(--z-muted)',
                border: '1px solid var(--z-border)',
                pointerEvents: f.url ? 'auto' : 'none',
              }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {f.path.toLowerCase().endsWith('.pdf') ? `Ver PDF ${files.length > 1 ? idx + 1 : ''}` : `Ver escaneo ${files.length > 1 ? idx + 1 : ''}`}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
