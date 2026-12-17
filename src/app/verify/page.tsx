'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ShieldCheck, ShieldX, Loader2, Printer, MapPin, Calendar, Clock,
  User, Award, Wind, ShieldAlert, CheckSquare, FileText,
} from 'lucide-react';
import type { VerifiedMissionPayload } from '@/lib/reportVerify';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { useStore } from '@/store/useStore';
import DroneIcon from '@/components/ui/DroneIcon';

type VerifyState =
  | { status: 'loading' }
  | { status: 'valid'; sigShort: string; payload: VerifiedMissionPayload }
  | { status: 'invalid'; reason: string };

function VerifyContent() {
  const params = useSearchParams();
  const folio = params.get('f') ?? '';
  const token = params.get('t') ?? '';
  const { tr, locale } = useTranslation();
  const setLocale = useStore((s) => s.setLocale);
  const [state, setState] = useState<VerifyState>(() =>
    folio || token ? { status: 'loading' } : { status: 'invalid', reason: 'missing_token' },
  );

  useEffect(() => {
    if (!folio && !token) return;
    let alive = true;
    const query = folio
      ? `f=${encodeURIComponent(folio)}`
      : `t=${encodeURIComponent(token)}`;
    fetch(`/api/verify?${query}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: { valid?: boolean; sigShort?: string; payload?: VerifiedMissionPayload; reason?: string }) => {
        if (!alive) return;
        if (data.valid && data.payload && data.sigShort) {
          setState({ status: 'valid', sigShort: data.sigShort, payload: data.payload });
        } else {
          setState({ status: 'invalid', reason: data.reason || 'invalid_signature' });
        }
      })
      .catch(() => {
        if (alive) setState({ status: 'invalid', reason: 'network_error' });
      });
    return () => { alive = false; };
  }, [folio, token]);

  const dateLoc = locale === 'en' ? 'en-US' : locale === 'pt' ? 'pt-BR' : 'es';
  const fmtDt = (iso?: string) =>
    iso ? new Date(iso).toLocaleString(dateLoc, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

  return (
    <div className="flex-1 h-full overflow-y-auto overscroll-y-contain select-text bg-[#f4f7fb] text-[#0f172a] py-6 px-4 pb-16 print:h-auto print:overflow-visible print:bg-white print:p-0">
      <div className="max-w-[780px] mx-auto flex flex-col gap-5">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-3 print:hidden">
          <a href="/login" className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-light.png" alt="Zefyrio" className="h-7 w-auto object-contain" />
            <span className="text-[18px] font-extrabold tracking-tight text-[#091326]">Zefyrio</span>
          </a>
          <div className="flex items-center gap-1">
            {([
              { id: 'es' as const, flag: '🇨🇴', label: 'ES' },
              { id: 'en' as const, flag: '🇺🇸', label: 'EN' },
              { id: 'pt' as const, flag: '🇧🇷', label: 'PT' },
            ]).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLocale(l.id)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition"
                style={{
                  background: locale === l.id ? '#0A84FF' : '#ffffff',
                  color: locale === l.id ? '#ffffff' : '#475569',
                  border: `1px solid ${locale === l.id ? '#0A84FF' : '#cbd5e1'}`,
                }}
              >
                <span>{l.flag}</span><span>{l.label}</span>
              </button>
            ))}
          </div>
        </header>

        {state.status === 'loading' && (
          <div className="rounded-[24px] bg-white border border-slate-200 p-10 flex flex-col items-center gap-3 shadow-sm">
            <Loader2 className="w-8 h-8 animate-spin text-sky-600" />
            <p className="text-[14px] font-semibold text-slate-600">
              {tr('Verificando firma criptográfica del reporte…', 'Verifying cryptographic report signature…', 'Verificando assinatura criptográfica do relatório…')}
            </p>
          </div>
        )}

        {state.status === 'invalid' && (state.reason === 'service_unavailable' || state.reason === 'network_error' || state.reason === 'rate_limited') && (
          <div className="rounded-[24px] bg-white border-2 border-amber-300 p-8 flex flex-col items-center text-center gap-3 shadow-sm">
            <h1 className="text-[20px] font-extrabold text-amber-700">
              {tr('Verificación no disponible en este momento', 'Verification temporarily unavailable', 'Verificação indisponível no momento')}
            </h1>
            <p className="text-[13px] text-slate-600 max-w-md leading-relaxed">
              {tr(
                'No pudimos consultar el registro oficial. Esto no significa que el reporte sea falso: inténtalo de nuevo en unos minutos.',
                'We could not reach the official record. This does not mean the report is fake: please try again in a few minutes.',
                'Não foi possível consultar o registro oficial. Isso não significa que o relatório seja falso: tente novamente em alguns minutos.'
              )}
            </p>
          </div>
        )}

        {state.status === 'invalid' && state.reason !== 'service_unavailable' && state.reason !== 'network_error' && state.reason !== 'rate_limited' && (
          <div className="rounded-[24px] bg-white border-2 border-red-300 p-8 flex flex-col items-center text-center gap-3 shadow-sm">
            <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center">
              <ShieldX className="w-8 h-8 text-red-600" />
            </div>
            <h1 className="text-[20px] font-extrabold text-red-700">
              {tr('Reporte no verificado / Firma inválida', 'Unverified Report / Invalid Signature', 'Relatório não verificado / Assinatura inválida')}
            </h1>
            <p className="text-[13px] text-slate-600 max-w-md leading-relaxed">
              {tr(
                'El código QR o enlace de verificación fue alterado, está incompleto o no fue emitido por la plataforma oficial Zefyrio.',
                'This QR code or verification link was altered, is incomplete, or was not issued by the official Zefyrio platform.',
                'Este código QR ou link de verificação foi alterado, está incompleto ou não foi emitido pela plataforma oficial Zefyrio.'
              )}
            </p>
          </div>
        )}

        {state.status === 'valid' && (() => {
          const p = state.payload;
          const riskLabel = p.risk === 'ALTO'
            ? tr('ALTO', 'HIGH', 'ALTO')
            : p.risk === 'MEDIO'
              ? tr('MEDIO', 'MEDIUM', 'MÉDIO')
              : p.risk === 'BAJO'
                ? tr('BAJO', 'LOW', 'BAIXO')
                : '—';

          return (
            <article className="rounded-[26px] bg-white border border-slate-200 overflow-hidden shadow-md print:shadow-none print:border-slate-300">
              {/* Verified Official Banner */}
              <div
                className="p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{ background: 'linear-gradient(135deg, #071226 0%, #0d2347 58%, #0369a1 100%)' }}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-7 h-7 text-emerald-400" />
                  </div>
                  <div>
                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-[0.14em] text-emerald-300">
                      ✓ {tr('Documento auténtico verificado', 'Authentic Verified Document', 'Documento autêntico verificado')}
                    </span>
                    <h1 className="text-[22px] font-extrabold tracking-tight leading-tight mt-0.5">
                      {tr('Reporte de Misión RPAS', 'RPAS Mission Report', 'Relatório de Missão RPAS')}
                    </h1>
                    <p className="text-[12px] text-sky-200 font-mono mt-1">
                      {p.folio}  ·  SHA-256: {state.sigShort}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="print:hidden inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-full bg-white text-[#091326] text-[12px] font-bold shadow hover:bg-slate-100 transition shrink-0"
                >
                  <Printer className="w-4 h-4" />
                  {tr('Imprimir / Guardar copia PDF', 'Print / Save PDF copy', 'Imprimir / Salvar cópia PDF')}
                </button>
              </div>

              {/* Comparison notice */}
              <div className="px-6 py-3 bg-emerald-50 border-b border-emerald-200 text-[12px] text-emerald-900 flex items-center gap-2">
                <FileText className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>
                  {tr(
                    'Compara los datos oficiales a continuación con el PDF entregado por el piloto. Cualquier diferencia indica alteración del documento.',
                    'Compare the official record below against the PDF delivered by the pilot. Any mismatch indicates document tampering.',
                    'Compare os dados oficiais abaixo com o PDF entregue pelo piloto. Qualquer divergência indica alteração do documento.'
                  )}
                </span>
              </div>

              {/* Official Verified Fields */}
              <div className="p-6 flex flex-col gap-5">
                {/* Key metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl p-3.5 bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {tr('Duración', 'Duration', 'Duração')}
                    </span>
                    <p className="text-[18px] font-extrabold text-slate-900 mt-1">{p.duration}</p>
                  </div>
                  <div className="rounded-2xl p-3.5 bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {tr('Altura máx.', 'Max altitude', 'Altitude máx.')}
                    </span>
                    <p className="text-[18px] font-extrabold text-slate-900 mt-1">{p.maxAlt}</p>
                  </div>
                  <div className="rounded-2xl p-3.5 bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {tr('Vuelos / Bat.', 'Flights / Bat.', 'Voos / Bat.')}
                    </span>
                    <p className="text-[16px] font-extrabold text-slate-900 mt-1">{p.flightsBat}</p>
                  </div>
                  <div className="rounded-2xl p-3.5 bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {tr('Riesgo pre-vuelo', 'Pre-flight risk', 'Risco pré-voo')}
                    </span>
                    <p className="text-[18px] font-extrabold text-slate-900 mt-1">{riskLabel}</p>
                  </div>
                </div>

                {/* Pilot, Aircraft, Location, Client */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                  <div className="rounded-2xl p-4 border border-slate-200 flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <User className="w-3.5 h-3.5" /> {tr('Piloto al mando y licencia', 'Pilot in command & license', 'Piloto em comando e licença')}
                    </span>
                    <p className="font-bold text-slate-900 text-[15px]">{p.pilot}</p>
                    <p className="text-[12px] text-slate-600 flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-sky-600" /> {p.license}
                    </p>
                  </div>

                  <div className="rounded-2xl p-4 border border-slate-200 flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <DroneIcon className="w-3.5 h-3.5" /> {tr('Aeronave (Dron)', 'Aircraft (Drone)', 'Aeronave (Drone)')}
                    </span>
                    <p className="font-bold text-slate-900 text-[15px]">{p.drone}</p>
                    <p className="text-[12px] text-slate-600">{p.media}</p>
                  </div>

                  <div className="rounded-2xl p-4 border border-slate-200 flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {tr('Lugar y coordenadas GPS', 'Location & GPS coordinates', 'Local e coordenadas GPS')}
                    </span>
                    <p className="font-bold text-slate-900 text-[15px]">{p.place}</p>
                    <p className="text-[12px] font-mono text-slate-600">{p.coords}{p.radiusM ? ` · R=${p.radiusM} m` : ''}</p>
                  </div>

                  <div className="rounded-2xl p-4 border border-slate-200 flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> {tr('Fecha y cliente', 'Date & client', 'Data e cliente')}
                    </span>
                    <p className="font-bold text-slate-900">{fmtDt(p.startedAt)}{p.endedAt ? ` – ${fmtDt(p.endedAt)}` : ''}</p>
                    {(p.client || p.contract) && (
                      <p className="text-[12px] text-slate-600">
                        {[p.client, p.contract ? `${tr('Contrato', 'Contract', 'Contrato')} ${p.contract}` : ''].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </div>

                {/* Weather, Airspace, Checklists */}
                <div className="flex flex-col gap-3">
                  <div className="rounded-2xl p-4 bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1 mb-1">
                      <Wind className="w-3.5 h-3.5 text-sky-600" /> {tr('Condiciones meteorológicas registradas', 'Recorded weather conditions', 'Condições meteorológicas registradas')}
                    </span>
                    <p className="text-[13px] text-slate-800">{p.weather}</p>
                  </div>

                  <div className="rounded-2xl p-4 bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1 mb-1">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-600" /> {tr('Espacio aéreo verificado', 'Verified airspace', 'Espaço aéreo verificado')}
                    </span>
                    <p className="text-[13px] text-slate-800">{p.airspace}</p>
                  </div>

                  <div className="rounded-2xl p-4 bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-slate-700 flex items-center gap-1.5">
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                      {tr('Checklists de seguridad:', 'Safety checklists:', 'Checklists de segurança:')} <strong>{p.checklists}</strong>
                    </span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                      style={{
                        background: p.hasIncident ? '#fef3c7' : '#dcfce7',
                        color: p.hasIncident ? '#b45309' : '#15803d',
                      }}
                    >
                      {p.hasIncident
                        ? tr('Con novedad / incidente reportado', 'Incident / occurrence reported', 'Com ocorrência / incidente registrado')
                        : tr('Operación sin incidentes', 'Incident-free operation', 'Operação sem incidentes')}
                    </span>
                  </div>
                </div>

                {/* Footer */}
                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>Zefyrio · {tr('Verificación oficial de reportes RPAS', 'Official RPAS report verification', 'Verificação oficial de relatórios RPAS')}</span>
                  <span>{tr('Emitido el', 'Issued on', 'Emitido em')} {fmtDt(p.issuedAt)}</span>
                </div>
              </div>
            </article>
          );
        })()}
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f4f7fb] flex items-center justify-center"><Loader2 className="w-7 h-7 animate-spin text-sky-600" /></div>}>
      <VerifyContent />
    </Suspense>
  );
}
