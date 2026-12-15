"use client";
// InspectionWallet — Apple Wallet style 1-tap field credential pass for authorities.
// Works offline using cached pilot profile, documents, and drones.

import { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck, ShieldAlert, ShieldX, FileBadge, ExternalLink,
  User, CheckCircle2, AlertTriangle, WifiOff, Pencil,
} from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import { usePilotData } from './usePilotData';
import {
  daysUntil, DOC_KIND_LABEL, droneLabel, signedUrls,
  type DocKind, type PilotDocument,
} from '@/lib/api/pilot';
import { computeTotals, formatHours } from '@/lib/flightTotals';
import { loadCachedSessions } from '@/lib/api/sessions';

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
  const { profile, documents, drones, state } = usePilotData();
  const warnDays = profile?.settings?.warnDays ?? 30;
  const activeDrones = useMemo(() => drones.filter((d) => !d.retired), [drones]);
  const defaultDroneId = profile?.settings?.defaultDroneId ?? activeDrones[0]?.id ?? '';
  const [selectedDroneId, setSelectedDroneId] = useState<string>(defaultDroneId);
  const [urls, setUrls] = useState<Record<string, string>>({});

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

  const avatarUrl = profile?.photo_path ? urls[profile.photo_path] : null;
  const dronePhotoUrl = selectedDrone?.photo_paths?.[0] ? urls[selectedDrone.photo_paths[0]] : null;
  const licenseDoc = sortedDocs.find((d) => d.kind === 'license');

  return (
    <div className="flex flex-col gap-4 pb-6">
      {state === 'offline' && (
        <div
          className="rounded-2xl px-3.5 py-2.5 flex items-center gap-2 text-[12px]"
          style={{ background: 'rgba(255,149,0,0.12)', border: '1px solid rgba(255,149,0,0.35)', color: 'var(--color-system-orange)' }}
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Modo sin conexión: mostrando tu carnet guardado en este equipo.</span>
        </div>
      )}

      {/* Quick guide bar so the pilot knows exactly how to fill/edit the Carnet */}
      {(onEditProfile || onEditDocs || onEditDrones) && (
        <div
          className="rounded-[20px] p-3 flex flex-col gap-2"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <p className="text-[11px] font-medium" style={{ color: 'var(--z-muted)' }}>
            Este carnet se llena automáticamente con tus datos. Toca para completar o actualizar:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {onEditProfile && (
              <button
                type="button"
                onClick={onEditProfile}
                className="flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold text-white"
                style={{ background: 'var(--z-cyan)' }}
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
      )}

      {/* Apple Wallet Hero Pilot Pass */}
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

        <div className="flex items-center gap-3.5">
          <div
            className="w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center shrink-0"
            style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)' }}
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt={profile?.full_name || 'Piloto'} className="w-full h-full object-cover" />
            ) : (
              <User className="w-8 h-8 text-white/70" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-[20px] font-bold leading-tight truncate">
              {profile?.full_name || 'Piloto sin nombre'}
            </h3>
            <p className="text-[12px] text-slate-300 truncate mt-0.5">
              {[profile?.doc_type, profile?.doc_number].filter(Boolean).join(' · ') || 'Agrega tu documento en Mi perfil'}
            </p>
            <p className="text-[11px] text-sky-200/90 truncate mt-0.5">
              {[profile?.city, profile?.country].filter(Boolean).join(', ') || 'Ubicación no registrada'}
              {' · '}
              {formatHours(totals.seconds + totals.priorHours * 3600)} voladas
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mt-4 pt-3.5 border-t border-white/15 text-[11px]">
          <div>
            <p className="text-slate-400 uppercase tracking-wider text-[9px] font-semibold">Licencia RPAS</p>
            <p className="font-bold font-data text-[13px] truncate mt-0.5">
              {licenseDoc?.number || 'No registrada'}
            </p>
            {licenseDoc?.authority && (
              <p className="text-slate-300 text-[10px] truncate">{licenseDoc.authority}</p>
            )}
          </div>
          <div>
            <p className="text-slate-400 uppercase tracking-wider text-[9px] font-semibold">Operador</p>
            <p className="font-bold text-[13px] truncate mt-0.5">
              {profile?.operator_name || 'Independiente'}
            </p>
            {profile?.operator_number && (
              <p className="text-slate-300 font-data text-[10px] truncate">Reg. {profile.operator_number}</p>
            )}
          </div>
        </div>
      </section>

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

      <div className="grid grid-cols-2 gap-2 text-[12px] rounded-xl p-2.5" style={{ background: 'var(--z-surface)' }}>
        <div>
          <span className="text-[10px] block uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>Número</span>
          <span className="font-bold font-data" style={{ color: 'var(--z-text)' }}>{doc.number || '—'}</span>
        </div>
        <div>
          <span className="text-[10px] block uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>Vence</span>
          <span className="font-semibold" style={{ color: 'var(--z-text)' }}>{fmtDate(doc.expires_on)}</span>
        </div>
      </div>

      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((f, idx) => (
            f.url ? (
              <a
                key={f.path}
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 h-8 rounded-full text-[12px] font-semibold"
                style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)', border: '1px solid var(--z-border)' }}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {f.path.toLowerCase().endsWith('.pdf') ? `Ver PDF ${files.length > 1 ? idx + 1 : ''}` : `Ver escaneo ${files.length > 1 ? idx + 1 : ''}`}
              </a>
            ) : (
              <span key={f.path} className="text-[11px] px-2.5 py-1 rounded-full" style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}>
                Archivo adjunto (requiere conexión para abrir)
              </span>
            )
          ))}
        </div>
      )}
    </div>
  );
}
