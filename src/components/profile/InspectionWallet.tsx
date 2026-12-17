"use client";
// InspectionWallet — Minimal, automatic two-sided RPAS Pilot ID Card (Anverso + Reverso
// both visible on screen) with only "Editar" (goes to Mi perfil) and "Imprimir PDF".

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck, ShieldAlert, ShieldX, User, WifiOff, Pencil, Printer, Camera, Loader2,
} from 'lucide-react';
import { usePilotData, patchPilotData } from './usePilotData';
import { createClient } from '@/lib/supabase/client';
import { daysUntil, droneLabel, emptyProfile, removeFiles, saveProfile, signedUrls, uploadFile, type DocKind } from '@/lib/api/pilot';
import { computeTotals, formatHours } from '@/lib/flightTotals';
import { loadCachedSessions } from '@/lib/api/sessions';
import { printCarnetPdf } from '@/lib/carnetPrint';
import { useTranslation } from '@/lib/i18n/useTranslation';

const DOC_ORDER: DocKind[] = ['license', 'medical', 'insurance', 'operator', 'id', 'other'];

function expiryLevel(date: string | null | undefined, warnDays: number): 'ok' | 'warn' | 'expired' | 'none' {
  if (!date) return 'none';
  const d = daysUntil(date);
  if (d === null) return 'none';
  if (d <= 0) return 'expired';
  if (d <= warnDays) return 'warn';
  return 'ok';
}

function fmtDate(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—';
  const t = Date.parse(iso + 'T12:00:00');
  if (!Number.isFinite(t)) return iso;
  const intlLocale = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es';
  return new Date(t).toLocaleDateString(intlLocale, { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function InspectionWallet({ onEdit }: { onEdit?: () => void }) {
  const { tr, locale } = useTranslation();
  const { profile, documents, drones, state, userId } = usePilotData();
  const warnDays = profile?.settings?.warnDays ?? 30;
  const activeDrones = useMemo(() => drones.filter((d) => !d.retired), [drones]);
  const defaultDroneId = profile?.settings?.defaultDroneId ?? activeDrones[0]?.id ?? '';
  const selectedDrone = activeDrones.find((d) => d.id === defaultDroneId) ?? activeDrones[0] ?? null;

  const sortedDocs = useMemo(
    () => [...documents].sort((a, b) => DOC_ORDER.indexOf(a.kind) - DOC_ORDER.indexOf(b.kind)),
    [documents],
  );

  const [urls, setUrls] = useState<Record<string, string>>({});
  const [authAvatarUrl, setAuthAvatarUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoPath = profile?.photo_path ?? null;
  const canChangePhoto = state === 'live' && Boolean(userId);

  const handlePhotoChange = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !userId) return;
    setUploadingPhoto(true);
    setPhotoError(null);
    const up = await uploadFile('profile', file);
    if (!up.path) {
      setPhotoError(up.error ?? tr('No se pudo subir la foto.', 'Could not upload photo.', 'Não foi possível enviar a foto.'));
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
      return;
    }
    const base = profile ?? emptyProfile(userId);
    const oldPath = base.photo_path;
    const saved = await saveProfile({ ...base, photo_path: up.path });
    if (saved.data) {
      patchPilotData({ profile: saved.data });
      if (oldPath && oldPath !== up.path) removeFiles([oldPath]);
      signedUrls([up.path]).then((u) => setUrls((prev) => ({ ...prev, ...u }))).catch(() => {});
    } else {
      setPhotoError(tr('No se pudo guardar la foto en tu perfil.', 'Could not save photo to your profile.', 'Não foi possível salvar a foto no seu perfil.'));
    }
    setUploadingPhoto(false);
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  useEffect(() => {
    let alive = true;
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        if (!alive) return;
        const meta = data.user?.user_metadata as { avatar_url?: string; picture?: string } | undefined;
        setAuthAvatarUrl(meta?.avatar_url || meta?.picture || null);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!photoPath) return;
    let alive = true;
    signedUrls([photoPath])
      .then((u) => { if (alive) setUrls(u); })
      .catch(() => {});
    return () => { alive = false; };
  }, [photoPath, state]);

  const totals = useMemo(
    () => computeTotals(loadCachedSessions(), { priorHours: profile?.prior_hours ?? 0 }),
    [profile?.prior_hours],
  );
  const hoursValue = formatHours(totals.seconds + totals.priorHours * 3600);
  const missionsCount = totals.flights + totals.quickRecords;
  const loggedDroneCount = totals.byDrone.filter((r) => r.key && r.key !== 'none' && r.key !== 'unknown' && r.key !== '—').length;
  const dronesExpCount = Math.max(activeDrones.length, loggedDroneCount);

  const licenseDoc = sortedDocs.find((d) => d.kind === 'license') ?? null;
  const medicalDoc = sortedDocs.find((d) => d.kind === 'medical') ?? null;
  const insuranceDoc = sortedDocs.find((d) => d.kind === 'insurance') ?? null;

  const compliance = useMemo(() => {
    const missing: string[] = [];
    if (!profile?.full_name?.trim()) missing.push(tr('Nombre', 'Name', 'Nome'));
    if (!licenseDoc?.number?.trim()) missing.push(tr('Licencia RPAS', 'RPAS License', 'Licença RPAS'));
    if (!medicalDoc?.number?.trim()) missing.push(tr('Certificado médico', 'Medical cert.', 'Cert. médico'));
    if (!insuranceDoc?.number?.trim()) missing.push(tr('Seguro RC', 'Insurance', 'Seguro RETA'));

    const levels = [
      ...sortedDocs.map((d) => expiryLevel(d.expires_on, warnDays)),
      ...(selectedDrone?.registration_expires ? [expiryLevel(selectedDrone.registration_expires, warnDays)] : []),
    ];
    if (levels.includes('expired')) {
      return { label: tr('Documento vencido', 'Expired document', 'Documento vencido'), color: 'var(--color-system-red)', Icon: ShieldX, missing };
    }
    if (sortedDocs.length === 0 || missing.length > 0) {
      return { label: tr('Documentación incompleta', 'Incomplete documents', 'Documentação incompleta'), color: 'var(--color-system-orange)', Icon: ShieldAlert, missing };
    }
    if (levels.includes('warn')) {
      return { label: tr('Próximo a vencer', 'Expiring soon', 'Próximo do vencimento'), color: 'var(--color-system-orange)', Icon: ShieldAlert, missing };
    }
    return { label: tr('Documentación al día', 'Documents up to date', 'Documentação em dia'), color: 'var(--color-system-green)', Icon: ShieldCheck, missing: [] };
  }, [sortedDocs, selectedDrone, warnDays, profile?.full_name, licenseDoc, medicalDoc, insuranceDoc, tr]);

  const avatarUrl = (photoPath ? (urls[photoPath] ?? null) : null) || authAvatarUrl;
  const hoursLabel = `${hoursValue} ${tr('voladas', 'flown', 'voadas')}`;

  const handlePrint = () => {
    printCarnetPdf({
      profile,
      avatarUrl,
      hoursLabel,
      hoursValue,
      missionsCount,
      dronesCount: dronesExpCount,
      complianceLabel: compliance.label,
      licenseDoc,
      medicalDoc,
      insuranceDoc,
      selectedDrone,
      locale,
    });
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      {state === 'offline' && (
        <div
          className="rounded-2xl px-3.5 py-2.5 flex items-center gap-2 text-[12px]"
          style={{ background: 'rgba(255,149,0,0.12)', border: '1px solid rgba(255,149,0,0.35)', color: 'var(--color-system-orange)' }}
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>{tr('Modo sin conexión: mostrando tu carnet guardado en este equipo.', 'Offline mode: showing your cached ID pass on this device.', 'Modo offline: exibindo sua carteirinha salva neste aparelho.')}</span>
        </div>
      )}

      {/* Clean action bar: Cambiar foto + Editar datos + Imprimir PDF */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handlePhotoChange(e.target.files)}
      />
      <div className="flex gap-2">
        {canChangePhoto && (
          <button
            type="button"
            disabled={uploadingPhoto}
            onClick={() => photoInputRef.current?.click()}
            className="h-10 px-3 rounded-2xl text-[12px] font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.98] shrink-0"
            style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
          >
            {uploadingPhoto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            <span>{tr('Cambiar foto', 'Change photo', 'Trocar foto')}</span>
          </button>
        )}
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="flex-1 h-10 rounded-2xl text-[12px] sm:text-[13px] font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
            style={{ background: 'var(--z-card)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
          >
            <Pencil className="w-4 h-4" /> {tr('Editar datos', 'Edit info', 'Editar dados')}
          </button>
        )}
        <button
          type="button"
          onClick={handlePrint}
          className="flex-1 h-10 rounded-2xl text-[12px] sm:text-[13px] font-bold text-white flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
          style={{ background: 'var(--z-cyan)' }}
        >
          <Printer className="w-4 h-4" /> {tr('Imprimir PDF', 'Print PDF', 'Imprimir PDF')}
        </button>
      </div>

      {photoError && (
        <div
          className="rounded-2xl px-3.5 py-2 text-[12px]"
          style={{ background: 'rgba(255,59,48,0.12)', border: '1px solid rgba(255,59,48,0.32)', color: 'var(--color-system-red)' }}
        >
          {photoError}
        </div>
      )}

      {compliance.missing.length > 0 && (
        <div
          className="rounded-2xl px-3.5 py-2.5 flex items-start gap-2 text-[12px]"
          style={{ background: 'rgba(255,149,0,0.1)', border: '1px solid rgba(255,149,0,0.32)', color: 'var(--color-system-orange)' }}
        >
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {tr('Falta completar:', 'Missing info:', 'Falta completar:')} {compliance.missing.join(', ')}.
          </span>
        </div>
      )}

      {/* ANVERSO (Frente) */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider px-1" style={{ color: 'var(--z-muted)' }}>
          {tr('Anverso (Frente)', 'Front', 'Frente')}
        </span>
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
                {tr('Carnet de Piloto RPAS', 'RPAS Pilot ID Pass', 'Carteirinha de Piloto RPAS')}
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
            <button
              type="button"
              disabled={!canChangePhoto || uploadingPhoto}
              onClick={() => canChangePhoto && photoInputRef.current?.click()}
              title={canChangePhoto ? tr('Cambiar foto del carnet', 'Change ID card photo', 'Trocar foto da carteirinha') : undefined}
              className={`relative w-[74px] h-[94px] rounded-2xl overflow-hidden flex items-center justify-center shrink-0 group ${canChangePhoto ? 'cursor-pointer' : 'cursor-default'}`}
              style={{ background: 'rgba(255,255,255,0.1)', border: '1.5px solid rgba(255,255,255,0.28)' }}
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={profile?.full_name || 'Piloto'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <User className="w-8 h-8 text-white/70" />
              )}
              {canChangePhoto && (
                <span
                  className="absolute bottom-1 right-1 w-6 h-6 rounded-full flex items-center justify-center shadow-md transition group-hover:scale-105"
                  style={{ background: 'rgba(15,23,42,0.82)', border: '1px solid rgba(255,255,255,0.35)' }}
                >
                  {uploadingPhoto ? <Loader2 className="w-3.5 h-3.5 text-white animate-spin" /> : <Camera className="w-3.5 h-3.5 text-white" />}
                </span>
              )}
            </button>

            <div className="min-w-0 flex-1">
              <h3 className="text-[20px] font-bold leading-tight truncate">
                {profile?.full_name || tr('Piloto sin nombre', 'Unnamed pilot', 'Piloto sem nome')}
              </h3>
              <p className="text-[12px] text-slate-300 truncate mt-0.5">
                {[profile?.doc_type, profile?.doc_number].filter(Boolean).join(' · ') || tr('Sin documento registrado', 'No ID registered', 'Sem documento registrado')}
              </p>
              <p className="text-[11px] text-sky-200/90 truncate mt-0.5">
                {[profile?.city, profile?.country].filter(Boolean).join(', ') || tr('Ubicación no registrada', 'Location not set', 'Localização não informada')}
              </p>
              <div className="grid grid-cols-3 gap-1.5 mt-2.5">
                <div className="rounded-lg px-2 py-1" style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.12)' }}>
                  <p className="text-[8.5px] uppercase tracking-wider text-sky-200/80 font-semibold truncate">{tr('Horas', 'Hours', 'Horas')}</p>
                  <p className="text-[12px] font-bold font-data text-white truncate">{hoursValue}</p>
                </div>
                <div className="rounded-lg px-2 py-1" style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.12)' }}>
                  <p className="text-[8.5px] uppercase tracking-wider text-sky-200/80 font-semibold truncate">{tr('Misiones', 'Missions', 'Missões')}</p>
                  <p className="text-[12px] font-bold font-data text-white truncate">{missionsCount}</p>
                </div>
                <div className="rounded-lg px-2 py-1" style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.12)' }}>
                  <p className="text-[8.5px] uppercase tracking-wider text-sky-200/80 font-semibold truncate">{tr('Drones', 'Drones', 'Drones')}</p>
                  <p className="text-[12px] font-bold font-data text-white truncate">{dronesExpCount}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-4 pt-3.5 border-t border-white/15 text-[11px]">
            <div>
              <p className="text-slate-400 uppercase tracking-wider text-[9px] font-semibold">{tr('Licencia RPAS', 'RPAS License', 'Licença RPAS')}</p>
              <p className="font-bold font-data text-[13px] truncate mt-0.5">{licenseDoc?.number || tr('No registrada', 'Not registered', 'Não registrada')}</p>
              <p className="text-slate-300 text-[10px] truncate">
                {[licenseDoc?.authority, licenseDoc?.category].filter(Boolean).join(' · ') || '—'}
              </p>
            </div>
            <div>
              <p className="text-slate-400 uppercase tracking-wider text-[9px] font-semibold">{tr('Vence / Operador', 'Expires / Operator', 'Validade / Operador')}</p>
              <p className="font-bold font-data text-[13px] truncate mt-0.5">{fmtDate(licenseDoc?.expires_on, locale)}</p>
              <p className="text-slate-300 text-[10px] truncate">{profile?.operator_name || tr('Independiente', 'Independent', 'Autônomo')}</p>
            </div>
          </div>
        </section>
      </div>

      {/* REVERSO (Dorso) — Always visible right below Anverso */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider px-1" style={{ color: 'var(--z-muted)' }}>
          {tr('Reverso (Dorso)', 'Back', 'Verso')}
        </span>
        <section
          className="rounded-[26px] p-5 relative overflow-hidden shadow-xl flex flex-col gap-3"
          style={{
            background: 'var(--z-card)',
            border: '1.5px solid var(--z-border)',
            color: 'var(--z-text)',
          }}
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--z-border)' }}>
            <span className="text-[11px] font-extrabold uppercase tracking-[0.12em]" style={{ color: 'var(--z-cyan)' }}>
              {tr('Datos operativos y credenciales', 'Operational data & credentials', 'Dados operacionais e credenciais')}
            </span>
            <span className="text-[11px] font-bold" style={{ color: 'var(--z-muted)' }}>Zefyrio RPAS</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-[12px]">
            <div className="col-span-2 rounded-2xl p-3" style={{ background: 'var(--z-surface)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Aeronave principal', 'Primary aircraft', 'Aeronave principal')}</p>
              <p className="text-[14px] font-bold mt-0.5">{selectedDrone ? droneLabel(selectedDrone) : tr('Sin dron registrado', 'No drone registered', 'Sem drone registrado')}</p>
              <p className="text-[11px] font-data mt-0.5" style={{ color: 'var(--z-muted)' }}>
                {tr('Matrícula:', 'Reg.:', 'Matrícula:')} {selectedDrone?.registration || '—'} · {tr('Serie:', 'Serial:', 'Série:')} {selectedDrone?.serial_number || '—'}
                {selectedDrone?.mtow_g != null ? ` · ${selectedDrone.mtow_g} g` : ''}
              </p>
            </div>

            <div className="rounded-2xl p-3" style={{ background: 'var(--z-surface)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Certificado médico', 'Medical certificate', 'Certificado médico')}</p>
              <p className="text-[13px] font-bold font-data mt-0.5 truncate">{medicalDoc?.number || tr('No registrado', 'Not registered', 'Não registrado')}</p>
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--z-muted)' }}>{tr('Vence:', 'Expires:', 'Validade:')} {fmtDate(medicalDoc?.expires_on, locale)}</p>
            </div>

            <div className="rounded-2xl p-3" style={{ background: 'var(--z-surface)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Seguro RC', 'Liability insurance', 'Seguro RETA')}</p>
              <p className="text-[13px] font-bold font-data mt-0.5 truncate">{insuranceDoc?.number || tr('No registrado', 'Not registered', 'Não registrado')}</p>
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--z-muted)' }}>{tr('Vence:', 'Expires:', 'Validade:')} {fmtDate(insuranceDoc?.expires_on, locale)}</p>
            </div>

            <div className="rounded-2xl p-3" style={{ background: 'var(--z-surface)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Teléfono / Emergencia', 'Phone / Emergency', 'Telefone / Emergência')}</p>
              <p className="text-[13px] font-bold font-data mt-0.5 truncate">{profile?.phone || tr('No registrado', 'Not registered', 'Não registrado')}</p>
            </div>

            <div className="rounded-2xl p-3" style={{ background: 'var(--z-surface)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Reg. Operador', 'Operator Reg.', 'Reg. Operador')}</p>
              <p className="text-[13px] font-bold font-data mt-0.5 truncate">{profile?.operator_number || '—'}</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
