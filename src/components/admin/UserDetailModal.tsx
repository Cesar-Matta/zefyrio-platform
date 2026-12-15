"use client";

import { useEffect, useState } from 'react';
import {
  X, CheckCircle2, Ban, KeyRound, Send, LogOut, Trash2,
  CreditCard, StickyNote, Tag, ShieldCheck, Mail, Clock,
  Eye, Copy, Check, FileText, MapPin, Radio, ExternalLink,
} from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import {
  PLAN_LABELS,
  type AdminUserDetail,
  type PlanId,
} from '@/lib/admin/types';
import { fmtDate, fmtDateTime, fmtMoneyCents, planBadgeStyle } from './formatters';

const QUICK_TAGS = ['Beta Tester', 'VIP', 'Instructor', 'Empresa interesada', 'Soporte pendiente'];

type DetailTab = 'overview' | 'flights' | 'drones' | 'docs' | 'activity';

interface Props {
  userId: string;
  onClose: () => void;
  onActionDone: (message: string, deleted?: boolean) => void;
  onError: (message: string) => void;
}

function fmtDuration(sec: number): string {
  if (!sec || sec <= 0) return '0m';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export default function UserDetailModal({ userId, onClose, onActionDone, onError }: Props) {
  const [subTab, setSubTab] = useState<DetailTab>('overview');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [plan, setPlan] = useState<PlanId>('free');
  const [expiresDate, setExpiresDate] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [impersonateLink, setImpersonateLink] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch(`/api/admin/users/${encodeURIComponent(userId)}`, { cache: 'no-store' })
      .then(async (r) => ({ ok: r.ok, data: await r.json() }))
      .then(({ ok, data }) => {
        if (!alive) return;
        if (!ok || !data.user) {
          onError(data.error || 'No se pudo cargar la ficha.');
          setLoading(false);
          return;
        }
        const u = data.user as AdminUserDetail;
        setDetail(u);
        setPlan(u.plan);
        setExpiresDate(u.planExpiresAt ? u.planExpiresAt.slice(0, 10) : '');
        setTags(u.tags ?? []);
        setNote(u.supportNote ?? '');
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        onError('Error de red al cargar la ficha.');
        setLoading(false);
      });
    return () => { alive = false; };
  }, [userId, tick, onError]);

  const execAction = async (
    key: string,
    payload: Record<string, unknown>,
    opts?: { isDelete?: boolean; onData?: (data: Record<string, unknown>) => void },
  ) => {
    setBusy(key);
    try {
      const res = await fetch('/api/admin/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json() as { ok?: boolean; message?: string; error?: string; [k: string]: unknown };
      if (!res.ok || !data.ok) {
        onError(data.error || 'No se pudo completar la acción.');
      } else {
        opts?.onData?.(data);
        if (data.message) onActionDone(data.message, opts?.isDelete);
        if (opts?.isDelete) {
          onClose();
        } else {
          setTick((t) => t + 1);
        }
      }
    } catch {
      onError('Error de red al ejecutar acción.');
    } finally {
      setBusy(null);
    }
  };

  const applyPreset = (presetPlan: PlanId, addDays: number | null) => {
    setPlan(presetPlan);
    if (addDays === null) {
      setExpiresDate('');
    } else {
      const d = new Date(Date.now() + addDays * 86400_000);
      setExpiresDate(d.toISOString().slice(0, 10));
    }
  };

  const toggleTag = (t: string) => {
    setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  };

  const handleImpersonate = () => {
    if (!detail) return;
    const reason = window.prompt(`Motivo de soporte para entrar como ${detail.email} (queda en auditoría):`, 'Revisión de soporte');
    if (!reason || reason.trim().length < 3) return;
    void execAction(
      'impersonate',
      {
        action: 'impersonate_user',
        targetUserId: detail.id,
        targetEmail: detail.email,
        reason: reason.trim(),
      },
      {
        onData: (data) => {
          if (typeof data.link === 'string') setImpersonateLink(data.link);
        },
      },
    );
  };

  const handleOpenFile = (path: string) => {
    if (!detail) return;
    void execAction(
      `file:${path}`,
      { action: 'sign_file', targetUserId: detail.id, targetEmail: detail.email, path },
      {
        onData: (data) => {
          if (typeof data.url === 'string') window.open(data.url, '_blank', 'noopener,noreferrer');
        },
      },
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[92dvh] overflow-y-auto rounded-t-[26px] sm:rounded-[26px] p-4 sm:p-5 flex flex-col gap-3.5"
        style={{ background: 'var(--z-bg)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold truncate">
              {detail ? (detail.fullName || detail.email) : 'Cargando ficha 360°…'}
            </h2>
            {detail && (
              <p className="text-[12px] font-data truncate" style={{ color: 'var(--z-muted)' }}>
                {detail.email} · {detail.provider.toUpperCase()}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
            style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
            aria-label="Cerrar ficha"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 5-Tab 360° Bar */}
        {detail && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {([
              ['overview', 'Resumen y Acciones'],
              ['flights', `Vuelos (${detail.flights.length})`],
              ['drones', `Drones y Spots (${detail.drones.length})`],
              ['docs', `Licencias y Docs (${detail.documents.length})`],
              ['activity', `Actividad (${detail.recentActivity.length})`],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className="px-3 h-8 rounded-full text-[11px] font-semibold shrink-0 transition"
                style={{
                  background: subTab === id ? 'var(--z-cyan)' : 'var(--z-card)',
                  color: subTab === id ? '#fff' : 'var(--z-text)',
                  border: `1px solid ${subTab === id ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {loading || !detail ? (
          <div className="py-10 text-center text-[13px]" style={{ color: 'var(--z-muted)' }}>
            Cargando información completa del usuario…
          </div>
        ) : subTab === 'flights' ? (
          <div className="flex flex-col gap-2">
            {detail.flights.length === 0 ? (
              <EmptyBox text="Este piloto aún no ha registrado vuelos en su bitácora." />
            ) : (
              detail.flights.map((f) => (
                <div key={f.id} className="rounded-2xl p-3.5 flex flex-col gap-1" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold truncate">
                      {f.placeName || (f.latitude ? `${f.latitude.toFixed(4)}, ${f.longitude?.toFixed(4)}` : 'Vuelo sin ubicación')}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {f.status && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            background: f.status === 'GO' ? 'rgba(52,199,89,0.16)' : f.status === 'CAUTION' ? 'rgba(255,149,0,0.16)' : 'rgba(255,59,48,0.16)',
                            color: f.status === 'GO' ? 'var(--color-system-green)' : f.status === 'CAUTION' ? 'var(--color-system-orange)' : 'var(--color-system-red)',
                          }}
                        >
                          {f.status}
                        </span>
                      )}
                      <span className="text-[11px] font-data font-bold">{fmtDuration(f.durationSeconds)}</span>
                    </div>
                  </div>
                  <p className="text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
                    {fmtDateTime(f.startedAt)} {f.droneLabel ? `· Dron: ${f.droneLabel}` : ''}
                  </p>
                  {f.notes && <p className="text-[12px] mt-0.5">{f.notes}</p>}
                </div>
              ))
            )}
          </div>
        ) : subTab === 'drones' ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <p className="text-[12px] font-bold flex items-center gap-1.5">
                <DroneIcon className="w-4 h-4" /> Drones registrados ({detail.drones.length}) · Baterías: {detail.batteriesCount}
              </p>
              {detail.drones.length === 0 ? (
                <EmptyBox text="Este piloto aún no ha agregado drones." />
              ) : (
                detail.drones.map((d) => (
                  <div key={d.id} className="rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
                    <div>
                      <p className="text-[13px] font-bold">
                        {[d.manufacturer, d.model].filter(Boolean).join(' ')} {d.nickname ? `(${d.nickname})` : ''}
                      </p>
                      <p className="text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
                        Serie: {d.serialNumber || '—'} · Matrícula: {d.registration || '—'} {d.registrationExpires ? `· Vence: ${fmtDate(d.registrationExpires)}` : ''}
                      </p>
                    </div>
                    {d.retired && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}>
                        Retirado
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-[12px] font-bold flex items-center gap-1.5">
                <MapPin className="w-4 h-4" /> Spots favoritos ({detail.spots.length})
              </p>
              {detail.spots.length === 0 ? (
                <EmptyBox text="No tiene lugares favoritos guardados." />
              ) : (
                detail.spots.map((s) => (
                  <div key={s.id} className="rounded-xl px-3 py-2 flex justify-between text-[12px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
                    <span className="font-semibold">{s.name}</span>
                    <span className="font-data text-[11px]" style={{ color: 'var(--z-muted)' }}>{s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : subTab === 'docs' ? (
          <div className="flex flex-col gap-2">
            {detail.documents.length === 0 ? (
              <EmptyBox text="Este piloto aún no ha cargado licencias ni documentos." />
            ) : (
              detail.documents.map((doc) => (
                <div key={doc.id} className="rounded-2xl p-3.5 flex flex-col gap-1.5" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <FileText className="w-4 h-4 shrink-0" style={{ color: 'var(--z-cyan)' }} />
                      <span className="text-[13px] font-bold truncate">{doc.title || doc.kind.toUpperCase()}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase" style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}>
                      {doc.kind}
                    </span>
                  </div>
                  <p className="text-[11px] font-data" style={{ color: 'var(--z-muted)' }}>
                    Autoridad: {doc.authority || '—'} · N°: {doc.number || '—'} · Vence: {doc.expiresOn ? fmtDate(doc.expiresOn) : 'Sin vencimiento'}
                  </p>
                  {doc.notes && <p className="text-[12px]">{doc.notes}</p>}
                  {doc.filePaths.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {doc.filePaths.map((fp, idx) => (
                        <button
                          key={fp}
                          type="button"
                          disabled={busy === `file:${fp}`}
                          onClick={() => handleOpenFile(fp)}
                          className="px-2.5 h-7 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1"
                          style={{ background: 'rgba(10,132,255,0.14)', color: 'var(--z-cyan)' }}
                        >
                          <ExternalLink className="w-3 h-3" />
                          {busy === `file:${fp}` ? 'Abriendo…' : `Ver archivo ${idx + 1}`}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        ) : subTab === 'activity' ? (
          <div className="flex flex-col gap-1.5">
            {detail.recentActivity.length === 0 ? (
              <EmptyBox text="Aún no hay actividad registrada para este usuario en el Logbook." />
            ) : (
              detail.recentActivity.map((ev) => (
                <div key={ev.id} className="rounded-xl px-3 py-2 flex flex-col gap-0.5" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
                  <div className="flex justify-between gap-2 text-[12px]">
                    <span className="font-semibold flex items-center gap-1.5 truncate">
                      <Radio className="w-3 h-3 shrink-0" style={{ color: 'var(--z-cyan)' }} />
                      {ev.action}
                    </span>
                    <span className="text-[10px] font-data shrink-0" style={{ color: 'var(--z-muted)' }}>{fmtDateTime(ev.createdAt)}</span>
                  </div>
                  <p className="text-[10px] font-data" style={{ color: 'var(--z-muted)' }}>
                    {ev.route} {ev.country ? `· ${[ev.city, ev.country].filter(Boolean).join(', ')}` : ''} {ev.ip ? `· IP ${ev.ip}` : ''} · {ev.userAgent || ev.device}
                  </p>
                </div>
              ))
            )}
          </div>
        ) : (
          <>
            {/* Status & Activity Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <InfoPill label="Plan actual" value={PLAN_LABELS[detail.plan]} badge={planBadgeStyle(detail.plan)} />
              <InfoPill
                label="Estado"
                value={detail.banned ? 'Suspendido' : detail.emailConfirmed ? 'Activo' : 'Sin confirmar'}
                badge={
                  detail.banned
                    ? { bg: 'rgba(255,59,48,0.16)', color: 'var(--color-system-red)' }
                    : detail.emailConfirmed
                      ? { bg: 'rgba(52,199,89,0.16)', color: 'var(--color-system-green)' }
                      : { bg: 'rgba(255,149,0,0.16)', color: 'var(--color-system-orange)' }
                }
              />
              <InfoPill label="Entradas totales" value={`${detail.totalVisits} visitas`} />
              <InfoPill label="Última entrada" value={fmtDateTime(detail.lastSeenAt || detail.lastSignInAt)} />
            </div>

            {/* Extended Pilot Profile Data */}
            <div
              className="rounded-2xl p-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
            >
              <div><span style={{ color: 'var(--z-muted)' }}>Registro:</span> <b className="font-data">{fmtDate(detail.createdAt)}</b></div>
              <div><span style={{ color: 'var(--z-muted)' }}>Ubicación:</span> <b>{[detail.city, detail.country].filter(Boolean).join(', ') || '—'}</b></div>
              <div><span style={{ color: 'var(--z-muted)' }}>Teléfono:</span> <b className="font-data">{detail.phone || '—'}</b></div>
              <div><span style={{ color: 'var(--z-muted)' }}>Documento:</span> <b className="font-data">{[detail.docType, detail.docNumber].filter(Boolean).join(' ') || '—'}</b></div>
              <div><span style={{ color: 'var(--z-muted)' }}>Operador:</span> <b>{detail.operatorName || '—'}</b></div>
              <div><span style={{ color: 'var(--z-muted)' }}>Horas previas / Push:</span> <b className="font-data">{detail.priorHours}h · {detail.hasPush ? 'Push Sí' : 'Push No'}</b></div>
            </div>

            {/* Support Impersonation Box */}
            <section className="rounded-2xl p-3.5 flex flex-col gap-2" style={{ background: 'rgba(10,132,255,0.08)', border: '1px solid rgba(10,132,255,0.3)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[12px] font-bold flex items-center gap-1.5">
                    <Eye className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
                    Entrar como este usuario (Modo Soporte)
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
                    Genera un enlace temporal de 1 uso para abrir en ventana incógnito sin cerrar tu sesión Superadmin.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy === 'impersonate'}
                  onClick={handleImpersonate}
                  className="px-3 h-8 rounded-xl text-[11px] font-semibold text-white shrink-0"
                  style={{ background: 'var(--z-cyan)' }}
                >
                  {busy === 'impersonate' ? 'Generando…' : 'Generar enlace'}
                </button>
              </div>
              {impersonateLink && (
                <div className="flex items-center gap-2 rounded-xl px-2.5 py-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
                  <input
                    type="text"
                    readOnly
                    value={impersonateLink}
                    className="flex-1 bg-transparent text-[11px] font-data outline-none truncate"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(impersonateLink).then(() => {
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2000);
                      }).catch(() => {});
                    }}
                    className="px-2.5 h-7 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                    style={{ background: 'var(--z-surface)', color: copiedLink ? 'var(--color-system-green)' : 'var(--z-text)' }}
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedLink ? 'Copiado' : 'Copiar para incógnito'}
                  </button>
                </div>
              )}
            </section>

            {/* Plan & Tags Manager */}
            <section className="rounded-2xl p-3.5 flex flex-col gap-2.5" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
              <div className="flex items-center gap-1.5 text-[12px] font-bold">
                <CreditCard className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
                Plan, vigencia y etiquetas
              </div>
              <div className="flex flex-wrap gap-1.5">
                <PresetBtn label="Gratis" onClick={() => applyPreset('free', null)} />
                <PresetBtn label="+15d Trial" onClick={() => applyPreset('trial', 15)} />
                <PresetBtn label="+30d Pro" onClick={() => applyPreset('pro_monthly', 30)} />
                <PresetBtn label="+1 año Pro" onClick={() => applyPreset('pro_yearly', 365)} />
                <PresetBtn label="Cortesía VIP" onClick={() => applyPreset('vip', null)} />
                <PresetBtn label="Empresa" onClick={() => applyPreset('enterprise', 30)} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[11px]">
                  <span style={{ color: 'var(--z-muted)' }}>Plan asignado</span>
                  <select
                    value={plan}
                    onChange={(e) => setPlan(e.target.value as PlanId)}
                    className="h-9 rounded-xl px-2.5 text-[12px] outline-none"
                    style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
                  >
                    {(Object.keys(PLAN_LABELS) as PlanId[]).map((pid) => (
                      <option key={pid} value={pid}>{PLAN_LABELS[pid]}</option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[11px]">
                  <span style={{ color: 'var(--z-muted)' }}>Vence el (vacío = sin vencimiento)</span>
                  <input
                    type="date"
                    value={expiresDate}
                    onChange={(e) => setExpiresDate(e.target.value)}
                    className="h-9 rounded-xl px-2.5 text-[12px] outline-none"
                    style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" style={{ color: 'var(--z-muted)' }} />
                {QUICK_TAGS.map((t) => {
                  const active = tags.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleTag(t)}
                      className="px-2.5 h-7 rounded-full text-[11px] font-semibold transition"
                      style={{
                        background: active ? 'var(--z-cyan)' : 'var(--z-surface)',
                        color: active ? '#fff' : 'var(--z-muted)',
                        border: `1px solid ${active ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                      }}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy === 'plan'}
                  onClick={() => void execAction('plan', {
                    action: 'update_plan_tags',
                    targetUserId: detail.id,
                    targetEmail: detail.email,
                    plan,
                    planExpiresAt: expiresDate ? new Date(`${expiresDate}T23:59:59Z`).toISOString() : null,
                    tags,
                  })}
                  className="px-3.5 h-8 rounded-xl text-[12px] font-semibold text-white"
                  style={{ background: 'var(--z-cyan)' }}
                >
                  {busy === 'plan' ? 'Guardando…' : 'Guardar plan y etiquetas'}
                </button>
              </div>
            </section>

            {/* Support Note */}
            <section className="rounded-2xl p-3.5 flex flex-col gap-2" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
              <div className="flex items-center gap-1.5 text-[12px] font-bold">
                <StickyNote className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
                Nota interna de soporte
              </div>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contexto de soporte, acuerdos comerciales o seguimiento…"
                className="w-full rounded-xl p-2.5 text-[12px] outline-none resize-none"
                style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy === 'note'}
                  onClick={() => void execAction('note', {
                    action: 'save_note',
                    targetUserId: detail.id,
                    targetEmail: detail.email,
                    note,
                  })}
                  className="px-3 h-8 rounded-xl text-[12px] font-semibold"
                  style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}
                >
                  {busy === 'note' ? 'Guardando…' : 'Guardar nota'}
                </button>
              </div>
            </section>

            {/* Account Actions */}
            <section className="rounded-2xl p-3.5 flex flex-col gap-2.5" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
              <div className="flex items-center gap-1.5 text-[12px] font-bold">
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
                Acciones de cuenta
              </div>
              <div className="flex flex-wrap gap-1.5">
                {!detail.emailConfirmed && (
                  <>
                    <ActionBtn
                      icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                      label="Confirmar correo manualmente"
                      busy={busy === 'confirm'}
                      tone="ok"
                      onClick={() => {
                        if (!window.confirm(`¿Marcar el correo ${detail.email} como confirmado manualmente?`)) return;
                        void execAction('confirm', { action: 'confirm_email', targetUserId: detail.id, targetEmail: detail.email });
                      }}
                    />
                    <ActionBtn
                      icon={<Send className="w-3.5 h-3.5" />}
                      label="Reenviar confirmación"
                      busy={busy === 'resend'}
                      onClick={() => void execAction('resend', { action: 'resend_confirmation', targetUserId: detail.id, targetEmail: detail.email })}
                    />
                  </>
                )}
                <ActionBtn
                  icon={<KeyRound className="w-3.5 h-3.5" />}
                  label="Recuperación de clave"
                  busy={busy === 'recovery'}
                  onClick={() => {
                    if (!window.confirm(`¿Enviar correo de recuperación a ${detail.email}?`)) return;
                    void execAction('recovery', { action: 'send_recovery', targetUserId: detail.id, targetEmail: detail.email });
                  }}
                />
                <ActionBtn
                  icon={<LogOut className="w-3.5 h-3.5" />}
                  label="Forzar cierre de sesión"
                  busy={busy === 'signout'}
                  onClick={() => {
                    if (!window.confirm(`¿Cerrar las sesiones activas de ${detail.email}?`)) return;
                    void execAction('signout', { action: 'sign_out_user', targetUserId: detail.id, targetEmail: detail.email });
                  }}
                />
                {detail.banned ? (
                  <ActionBtn
                    icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    label="Reactivar cuenta"
                    busy={busy === 'reactivate'}
                    tone="ok"
                    onClick={() => void execAction('reactivate', { action: 'reactivate_user', targetUserId: detail.id, targetEmail: detail.email })}
                  />
                ) : (
                  <ActionBtn
                    icon={<Ban className="w-3.5 h-3.5" />}
                    label="Suspender cuenta"
                    busy={busy === 'suspend'}
                    tone="warn"
                    onClick={() => {
                      const reason = window.prompt(`Motivo para suspender a ${detail.email} (opcional):`) ?? '';
                      if (!window.confirm(`¿Confirmas suspender la cuenta de ${detail.email}?`)) return;
                      void execAction('suspend', { action: 'suspend_user', targetUserId: detail.id, targetEmail: detail.email, reason });
                    }}
                  />
                )}
                <a
                  href={`mailto:${encodeURIComponent(detail.email)}?subject=Soporte%20Zefyrio`}
                  className="px-3 h-8 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 text-white"
                  style={{ background: 'var(--z-cyan)' }}
                >
                  <Mail className="w-3.5 h-3.5" /> Escribir correo
                </a>
              </div>

              {/* Danger Zone */}
              <div className="pt-2 mt-1 border-t" style={{ borderColor: 'var(--z-border)' }}>
                {!deleteOpen ? (
                  <button
                    type="button"
                    onClick={() => setDeleteOpen(true)}
                    className="text-[11px] font-semibold inline-flex items-center gap-1"
                    style={{ color: 'var(--color-system-red)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Eliminar cuenta permanentemente…
                  </button>
                ) : (
                  <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: 'rgba(255,59,48,0.1)', border: '1px solid var(--color-system-red)' }}>
                    <p className="text-[11px] font-semibold" style={{ color: 'var(--color-system-red)' }}>
                      Acción irreversible. Escribe exactamente <b>{detail.email}</b> para confirmar:
                    </p>
                    <input
                      type="text"
                      value={confirmEmail}
                      onChange={(e) => setConfirmEmail(e.target.value)}
                      placeholder={detail.email}
                      className="h-9 rounded-lg px-2.5 text-[12px] outline-none"
                      style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
                    />
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => { setDeleteOpen(false); setConfirmEmail(''); }} className="px-3 h-8 rounded-lg text-[11px] font-semibold" style={{ color: 'var(--z-muted)' }}>
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={busy === 'delete' || confirmEmail.trim().toLowerCase() !== detail.email.toLowerCase()}
                        onClick={() => void execAction('delete', {
                          action: 'delete_user',
                          targetUserId: detail.id,
                          targetEmail: detail.email,
                          confirmEmail: confirmEmail.trim(),
                        }, { isDelete: true })}
                        className="px-3 h-8 rounded-lg text-[11px] font-semibold text-white disabled:opacity-40"
                        style={{ background: 'var(--color-system-red)' }}
                      >
                        {busy === 'delete' ? 'Eliminando…' : 'Confirmar eliminación'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {(detail.payments.length > 0 || detail.auditLogs.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl p-3 flex flex-col gap-1.5" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
                  <p className="text-[11px] font-bold">Pagos ({detail.payments.length})</p>
                  {detail.payments.slice(0, 5).map((p) => (
                    <div key={p.id} className="flex justify-between text-[11px]">
                      <span className="font-data">{fmtMoneyCents(p.amountCents, p.currency)} ({p.provider})</span>
                      <span style={{ color: 'var(--z-muted)' }}>{fmtDate(p.paidAt)}</span>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl p-3 flex flex-col gap-1.5" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
                  <p className="text-[11px] font-bold flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Historial admin ({detail.auditLogs.length})
                  </p>
                  {detail.auditLogs.slice(0, 5).map((a) => (
                    <div key={a.id} className="flex justify-between text-[11px]">
                      <span className="font-data truncate">{a.action}</span>
                      <span style={{ color: 'var(--z-muted)' }}>{fmtDate(a.createdAt)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function EmptyBox({ text }: { text: string }) {
  return (
    <div className="rounded-2xl p-6 text-center text-[12px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
      {text}
    </div>
  );
}

function InfoPill({ label, value, badge }: { label: string; value: string; badge?: { bg: string; color: string } }) {
  return (
    <div className="rounded-xl p-2.5 flex flex-col gap-0.5" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
      <span className="text-[10px]" style={{ color: 'var(--z-muted)' }}>{label}</span>
      {badge ? (
        <span className="self-start px-2 py-0.5 rounded-full text-[11px] font-bold" style={{ background: badge.bg, color: badge.color }}>
          {value}
        </span>
      ) : (
        <span className="text-[12px] font-bold font-data truncate">{value}</span>
      )}
    </div>
  );
}

function PresetBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-2.5 h-7 rounded-lg text-[11px] font-semibold"
      style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
    >
      {label}
    </button>
  );
}

function ActionBtn({
  icon, label, busy, tone, onClick,
}: {
  icon: React.ReactNode;
  label: string;
  busy?: boolean;
  tone?: 'ok' | 'warn';
  onClick: () => void;
}) {
  const style =
    tone === 'ok'
      ? { background: 'rgba(52,199,89,0.16)', color: 'var(--color-system-green)', border: '1px solid rgba(52,199,89,0.35)' }
      : tone === 'warn'
        ? { background: 'rgba(255,149,0,0.16)', color: 'var(--color-system-orange)', border: '1px solid rgba(255,149,0,0.35)' }
        : { background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' };
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="px-2.5 h-8 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
      style={style}
    >
      {icon} {busy ? 'Procesando…' : label}
    </button>
  );
}
