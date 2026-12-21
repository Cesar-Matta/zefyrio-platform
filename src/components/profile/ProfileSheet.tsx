"use client";
// "Mi perfil" and "Configuración": what a drone pilot keeps about themselves.
// Personal data, licenses and certificates with their expiry dates and scans,
// the drones (the same list the log uses) and the app settings.
// Everything is private to the pilot: rows and files are only theirs.

import { useEffect, useState, type ReactNode } from 'react';
import { ChevronRight, User, FileBadge, Settings, AlertTriangle, Plus, Loader2, ShieldCheck, BatteryCharging, Bookmark, Award, Calculator, GraduationCap } from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import Sheet from '@/components/ui/Sheet';
import { Group, TextRow, SelectRow, TextArea, Button, Note, Row } from '@/components/ui/Form';
import {
  saveProfile, saveDocument, deleteDocument, removeFiles, emptyProfile, expiringItems, daysUntil,
  DOC_KIND_LABEL, droneLabel, type PilotProfile, type PilotDocument, type PilotSettings, type DocKind, type GnssConstellation,
} from '@/lib/api/pilot';
import { usePilotData, usePilotSettings, patchPilotData, stateMessage } from './usePilotData';
import { DRONE_LIMITS } from '@/lib/limits';
import { fromKmh, toKmh, WIND_UNIT_LABEL, type WindUnit } from '@/lib/units';
import DroneManager from './DroneManager';
import BatteryManager from './BatteryManager';
import InspectionWallet from './InspectionWallet';
import SpotsManager, { type SpotLocation } from './SpotsManager';
import PilotPassport from './PilotPassport';
import QuoteCalculator from './QuoteCalculator';
import CoursesManager from './CoursesManager';
import PhotoStrip from './PhotoStrip';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { useStore } from '@/store/useStore';
import { OPERATION_TYPES, AUTHORITIES, optionsOf } from '@/lib/flightForm';
import { computeTotals, formatHours } from '@/lib/flightTotals';
import { loadCachedSessions } from '@/lib/api/sessions';
import DeleteAccountSection from '@/components/profile/DeleteAccountSection';

export type ProfileView = 'home' | 'wallet' | 'datos' | 'docs' | 'courses' | 'drones' | 'batteries' | 'spots' | 'passport' | 'quotes' | 'config';

const COUNTRIES = [
  ['CO', 'Colombia'], ['HN', 'Honduras'], ['US', 'Estados Unidos'], ['MX', 'México'], ['GT', 'Guatemala'],
  ['SV', 'El Salvador'], ['NI', 'Nicaragua'], ['CR', 'Costa Rica'], ['PA', 'Panamá'], ['DO', 'República Dominicana'],
  ['EC', 'Ecuador'], ['PE', 'Perú'], ['VE', 'Venezuela'], ['CL', 'Chile'], ['AR', 'Argentina'], ['ES', 'España'],
  ['OT', 'Otro país'],
] as const;

const DOC_TYPES = ['Cédula de ciudadanía', 'Cédula de extranjería', 'DNI', 'Pasaporte', 'Otro'];

const DOC_KINDS: DocKind[] = ['license', 'medical', 'insurance', 'operator', 'id', 'other'];

const DOC_HINTS: Partial<Record<DocKind, string>> = {
  license: 'Por ejemplo: certificado de piloto RPAS de la Aerocivil, permiso de la AHAC o Part 107 de la FAA.',
  medical: 'Si tu autoridad lo pide, anota la clase y la fecha de vencimiento.',
  insurance: 'Muchas autoridades piden seguro de responsabilidad civil para operar.',
  operator: 'Registro como operador o empresa ante la autoridad.',
};

/** Mount it only while open (with a key per start view) so it starts fresh each time. */
export default function ProfileSheet({
  open,
  onClose,
  startView = 'home',
  currentLocation,
  onSelectSpot,
}: {
  open: boolean;
  onClose: () => void;
  startView?: ProfileView;
  currentLocation?: SpotLocation | null;
  onSelectSpot?: (spot: SpotLocation, targetTab: 'vuelo' | 'mapa') => void;
}) {
  const { tr } = useTranslation();
  const [view, setView] = useState<ProfileView>(startView);
  const [editingDoc, setEditingDoc] = useState<Omit<PilotDocument, 'user_id'> | null>(null);


  const titles: Record<ProfileView, string> = {
    home: tr('Mi perfil', 'My Profile', 'Meu perfil'),
    wallet: tr('Carnet de inspección', 'Inspection ID Pass', 'Carteirinha de inspeção'),
    datos: tr('Datos personales', 'Personal Details', 'Dados pessoais'),
    docs: tr('Licencias y certificados', 'Licenses & Certificates', 'Licenças e certificados'),
    courses: tr('Cursos y Hoja de Vida', 'Courses & Resume', 'Cursos e Currículo'),
    drones: tr('Mis drones', 'My Drones', 'Meus drones'),
    batteries: tr('Baterías y mantenimiento', 'Batteries & Maintenance', 'Baterias e manutenção'),
    spots: tr('Mis Spots y resumen', 'My Spots & Briefing', 'Meus Spots e resumo'),
    passport: tr('Pasaporte de piloto', 'Pilot Passport', 'Passaporte de piloto'),
    quotes: tr('Cotizador e ingresos', 'Quotes & Income', 'Orçamentos e receita'),
    config: tr('Configuración', 'Settings', 'Configurações'),
  };
  const backTarget: ProfileView = startView === 'wallet' && view !== 'home' ? 'home' : 'home';
  const backLabel = editingDoc ? tr('Licencias y certificados', 'Licenses & Certificates', 'Licenças e certificados') : tr('Mi perfil', 'My Profile', 'Meu perfil');
  const back = view !== startView || editingDoc ? () => (editingDoc ? setEditingDoc(null) : setView(backTarget)) : null;

  const subtitleMap: Partial<Record<ProfileView, string>> = {
    home: tr('Identidad, equipo, operación y ajustes', 'Identity, gear, operations & settings', 'Identidade, equipamento, operação e ajustes'),
    wallet: tr('Anverso y reverso listos para inspección o impresión', 'Front & back ready for field inspection or print', 'Frente e verso prontos para inspeção ou impressão'),
    courses: tr('Especializaciones en drones y Hoja de Vida en PDF', 'Drone specializations & PDF Pilot Resume', 'Especializações em drones e Currículo em PDF'),
    batteries: tr('Ciclos LiPo (-1 / +1) y mantenimiento administrable', 'LiPo cycles (-1 / +1) & manageable maintenance', 'Ciclos LiPo (-1 / +1) e manutenção gerenciável'),
    spots: tr('Tus sitios favoritos de vuelo y aviso matutino', 'Favorite flying spots & morning briefing', 'Seus locais favoritos de voo e aviso matinal'),
    passport: tr('Rangos, logros y tarjeta compartible', 'Ranks, achievements & shareable card', 'Patentes, conquistas e cartão compartilhável'),
    quotes: tr('Cotizaciones en PDF y control de ingresos mensuales', 'PDF quotes & monthly income tracking', 'Orçamentos em PDF e controle de receita mensal'),
    config: tr('Unidades, límites de vuelo y satélites GNSS', 'Units, flight limits & GNSS satellites', 'Unidades, limites de voo e satélites GNSS'),
  };

  return (
    <Sheet open={open} onClose={onClose} fullScreen title={editingDoc ? DOC_KIND_LABEL[editingDoc.kind] : titles[view]}
      subtitle={editingDoc ? undefined : subtitleMap[view]}>
      {back && (
        <button type="button" onClick={back} className="self-start text-[15px] -mt-1" style={{ color: 'var(--z-cyan)' }}>
          ‹ {backLabel}
        </button>
      )}
      {view === 'home' && <Home go={setView} />}
      {view === 'wallet' && <InspectionWallet onEdit={() => setView('home')} />}
      {view === 'datos' && <PersonalForm onDone={() => setView(startView === 'datos' ? 'datos' : 'home')} />}
      {view === 'docs' && !editingDoc && <DocsList onEdit={setEditingDoc} />}
      {view === 'docs' && editingDoc && <DocEditor initial={editingDoc} onDone={() => setEditingDoc(null)} />}
      {view === 'courses' && <CoursesManager />}
      {view === 'drones' && <DroneManager />}
      {view === 'batteries' && <BatteryManager />}
      {view === 'spots' && (
        <SpotsManager
          currentLocation={currentLocation}
          onSelectSpot={onSelectSpot ? (spot, tab) => { onSelectSpot(spot, tab); onClose(); } : undefined}
        />
      )}
      {view === 'passport' && <PilotPassport />}
      {view === 'quotes' && <QuoteCalculator />}
      {view === 'config' && <><ConfigForm /><DeleteAccountSection /></>}
    </Sheet>
  );
}

// ─── Home ────────────────────────────────────────────────────────────────────
function Home({ go }: { go: (v: ProfileView) => void }) {
  const { tr } = useTranslation();
  const { profile, documents, drones, state, userId, reload } = usePilotData();
  useEffect(() => {
    void reload();
  }, [reload]);
  const blocked = stateMessage(state);
  const warn = expiringItems(documents, drones, profile?.settings?.warnDays ?? 30);
  const country = COUNTRIES.find(([c]) => c === profile?.country)?.[1];
  const totals = computeTotals(loadCachedSessions(), { priorHours: profile?.prior_hours ?? 0 });
  const canSave = state === 'live';

  const setPhoto = async (paths: string[]) => {
    if (!userId) return;
    const base = profile ?? emptyProfile(userId);
    const old = base.photo_path;
    const res = await saveProfile({ ...base, photo_path: paths[0] ?? null });
    if (res.data) {
      patchPilotData({ profile: res.data });
      if (old && old !== res.data.photo_path) removeFiles([old]);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {blocked && <Note tone="warn">{blocked}</Note>}
      <div className="flex items-center gap-3">
        <div className="w-24 shrink-0 -mx-3.5 -my-3">
          <PhotoStrip folder="profile" max={1} label={tr('Tu foto', 'Your photo', 'Sua foto')} paths={profile?.photo_path ? [profile.photo_path] : []} onChange={setPhoto} disabled={!canSave} />
        </div>
        <div className="min-w-0">
          <p className="text-[20px] font-semibold truncate" style={{ color: 'var(--z-text)' }}>{profile?.full_name || tr('Piloto', 'Pilot', 'Piloto')}</p>
          <p className="text-[13px] truncate" style={{ color: 'var(--z-muted)' }}>
            {[profile?.city, country].filter(Boolean).join(', ') || tr('Completa tus datos', 'Complete your profile', 'Complete seus dados')}
          </p>
          <p className="text-[13px]" style={{ color: 'var(--z-muted)' }}>{formatHours(totals.seconds + totals.priorHours * 3600)} {tr('de vuelo', 'logged', 'de voo')}</p>
        </div>
      </div>

      {warn.length > 0 && (
        <Group title={tr('Vencimientos', 'Expiring soon', 'Vencimentos')}>
          {warn.map((w) => (
            <div key={w.label + w.date} className="flex items-center gap-2.5 px-3.5 py-3 border-b last:border-b-0" style={{ borderColor: 'var(--z-border)' }}>
              <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: w.daysLeft < 0 ? 'var(--color-system-red)' : 'var(--color-system-orange)' }} />
              <span className="flex-1 text-[14px]" style={{ color: 'var(--z-text)' }}>{w.label}</span>
              <span className="text-[13px]" style={{ color: w.daysLeft < 0 ? 'var(--color-system-red)' : 'var(--color-system-orange)' }}>
                {w.daysLeft < 0
                  ? tr(`venció hace ${-w.daysLeft} d`, `expired ${-w.daysLeft} d ago`, `venceu há ${-w.daysLeft} d`)
                  : w.daysLeft === 0
                    ? tr('vence hoy', 'expires today', 'vence hoje')
                    : tr(`vence en ${w.daysLeft} d`, `expires in ${w.daysLeft} d`, `vence em ${w.daysLeft} d`)}
              </span>
            </div>
          ))}
        </Group>
      )}

      <Group title={tr('Credenciales del piloto', 'Pilot Credentials', 'Credenciais do piloto')}>
        <NavRow icon={<User className="w-4 h-4" />} label={tr('Datos personales', 'Personal details', 'Dados pessoais')} detail={profile?.full_name ? undefined : tr('Pendiente', 'Pending', 'Pendente')} onClick={() => go('datos')} />
        <NavRow icon={<FileBadge className="w-4 h-4" />} label={tr('Licencias y certificados', 'Licenses & certificates', 'Licenças e certificados')} detail={String(documents.length)} onClick={() => go('docs')} />
        <NavRow icon={<GraduationCap className="w-4 h-4" />} label={tr('Cursos y Hoja de Vida PDF', 'Courses & Resume PDF', 'Cursos e Currículo PDF')} detail={String(profile?.settings?.courses?.length ?? 0)} onClick={() => go('courses')} />
        <NavRow icon={<ShieldCheck className="w-4 h-4" />} label={tr('Carnet de inspección', 'Inspection ID Pass', 'Carteirinha de inspeção')} detail={tr('Anverso / Reverso', 'Front / Back', 'Frente / Verso')} onClick={() => go('wallet')} />
        <NavRow icon={<Award className="w-4 h-4" />} label={tr('Pasaporte de piloto', 'Pilot Passport', 'Passaporte de piloto')} detail={tr('Rangos', 'Ranks', 'Patentes')} onClick={() => go('passport')} />
      </Group>

      <Group title={tr('Mi equipo', 'My Gear', 'Meu equipamento')}>
        <NavRow icon={<DroneIcon className="w-4 h-4" />} label={tr('Mis drones', 'My drones', 'Meus drones')} detail={String(drones.filter((d) => !d.retired).length)} onClick={() => go('drones')} />
        <NavRow icon={<BatteryCharging className="w-4 h-4" />} label={tr('Baterías y mantenimiento', 'Batteries & maintenance', 'Baterias e manutenção')} detail={String(profile?.settings?.batteries?.length ?? 0)} onClick={() => go('batteries')} />
      </Group>

      <Group title={tr('Operación y negocio', 'Operations & Business', 'Operação e negócio')}>
        <NavRow icon={<Bookmark className="w-4 h-4" />} label={tr('Mis Spots y resumen', 'My Spots & briefing', 'Meus Spots e resumo')} detail={String(profile?.settings?.favoriteSpots?.length ?? 0)} onClick={() => go('spots')} />
        <NavRow icon={<Calculator className="w-4 h-4" />} label={tr('Cotizador e ingresos', 'Quotes & income', 'Orçamentos e receita')} detail={String(profile?.settings?.quotes?.length ?? 0)} onClick={() => go('quotes')} />
      </Group>

      <Group title={tr('Preferencias', 'Preferences', 'Preferências')}>
        <NavRow icon={<Settings className="w-4 h-4" />} label={tr('Configuración y límites', 'Settings & limits', 'Configurações e limites')} onClick={() => go('config')} />
      </Group>
    </div>
  );
}

function NavRow({ icon, label, detail, onClick }: { icon: ReactNode; label: string; detail?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="w-full flex items-center gap-3 px-3.5 min-h-[48px] border-b last:border-b-0 text-left" style={{ borderColor: 'var(--z-border)' }}>
      <span className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)' }}>{icon}</span>
      <span className="flex-1 text-[15px]" style={{ color: 'var(--z-text)' }}>{label}</span>
      {detail && <span className="text-[14px]" style={{ color: 'var(--z-muted)' }}>{detail}</span>}
      <ChevronRight className="w-4 h-4" style={{ color: 'var(--z-muted)' }} />
    </button>
  );
}

// ─── Personal data ───────────────────────────────────────────────────────────
/** An editable copy of the profile; until the pilot types, it follows the saved one. */
function useDraftProfile() {
  const { profile, userId } = usePilotData();
  const [draft, setDraft] = useState<PilotProfile | null>(null);
  const p = draft ?? profile ?? (userId ? emptyProfile(userId) : null);
  return [p, setDraft] as const;
}

function PersonalForm({ onDone }: { onDone: () => void }) {
  const { locale } = useTranslation();
  const tr = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const { state } = usePilotData();
  const [p, setP] = useDraftProfile();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  if (!p) return <Note tone="warn">{stateMessage(state) ?? tr('Cargando…', 'Loading…', 'Carregando…')}</Note>;
  const up = (patch: Partial<PilotProfile>) => setP({ ...p, ...patch });
  const txt = (v: string) => (v.trim() ? v : null);

  const save = async () => {
    setSaving(true);
    const res = await saveProfile(p);
    setSaving(false);
    if (res.data) { patchPilotData({ profile: res.data }); setMsg({ tone: 'ok', text: tr('Guardado.', 'Saved.', 'Salvo.') }); onDone(); }
    else setMsg({ tone: 'error', text: stateMessage(res.state) ?? tr('No se pudo guardar.', 'Could not save.', 'Não foi possível salvar.') });
  };

  return (
    <div className="flex flex-col gap-4">
      <Group title={tr('Piloto', 'Pilot', 'Piloto')}>
        <TextRow label={tr('Nombre completo', 'Full name', 'Nome completo')} value={p.full_name ?? ''} onChange={(v) => up({ full_name: txt(v) })} />
        <TextRow label={tr('Fecha de nacimiento', 'Date of birth', 'Data de nascimento')} type="date" value={p.birth_date ?? ''} onChange={(v) => up({ birth_date: v || null })} />
        <TextRow label={tr('Teléfono', 'Phone', 'Telefone')} type="tel" inputMode="tel" value={p.phone ?? ''} onChange={(v) => up({ phone: txt(v) })} />
      </Group>
      <Group title={tr('Dónde operas', 'Where you operate', 'Onde você opera')}>
        <SelectRow label={tr('País', 'Country', 'País')} value={p.country ?? ''} onChange={(v) => up({ country: v || null })}
          options={[{ value: '', label: tr('Elegir', 'Select', 'Selecionar') }, ...COUNTRIES.map(([c, n]) => ({ value: c, label: n }))]} />
        <TextRow label={tr('Ciudad', 'City', 'Cidade')} value={p.city ?? ''} onChange={(v) => up({ city: txt(v) })} />
      </Group>
      <Group title={tr('Documento de identidad', 'ID document', 'Documento de identidade')} footer={tr('Puedes subir la foto del documento en Licencias y certificados.', 'You can upload your ID photo in Licenses & certificates.', 'Você pode enviar a foto do documento em Licenças e certificados.')}>
        <SelectRow label={tr('Tipo', 'Type', 'Tipo')} value={p.doc_type ?? ''} onChange={(v) => up({ doc_type: v || null })}
          options={[{ value: '', label: tr('Elegir', 'Select', 'Selecionar') }, ...DOC_TYPES.map((d) => ({ value: d, label: d }))]} />
        <TextRow label={tr('Número', 'Number', 'Número')} value={p.doc_number ?? ''} onChange={(v) => up({ doc_number: txt(v) })} />
      </Group>
      <Group title={tr('Operador o empresa', 'Operator or company', 'Operador ou empresa')} footer={tr('Si vuelas para una empresa o escuela.', 'If you fly for a company or school.', 'Se você voa para uma empresa ou escola.')}>
        <TextRow label={tr('Nombre', 'Name', 'Nome')} value={p.operator_name ?? ''} onChange={(v) => up({ operator_name: txt(v) })} />
        <TextRow label={tr('Registro', 'Registration', 'Registro')} value={p.operator_number ?? ''} onChange={(v) => up({ operator_number: txt(v) })} />
      </Group>
      <Group title={tr('Experiencia', 'Experience', 'Experiência')} footer={tr('Horas que ya tenías antes de usar Zefyrio. Se suman a tus totales.', 'Flight hours logged before Zefyrio. Added to your totals.', 'Horas anteriores ao Zefyrio. Somadas aos seus totais.')}>
        <TextRow label={tr('Horas anteriores', 'Prior hours', 'Horas anteriores')} type="number" inputMode="decimal" value={p.prior_hours ? String(p.prior_hours) : ''}
          onChange={(v) => up({ prior_hours: Math.max(0, Number(v) || 0) })} />
      </Group>
      {msg && <Note tone={msg.tone}>{msg.text}</Note>}
      <Button full onClick={save} disabled={saving || state !== 'live'}>{saving ? tr('Guardando…', 'Saving…', 'Salvando…') : tr('Guardar', 'Save', 'Salvar')}</Button>
    </div>
  );
}

// ─── Documents ───────────────────────────────────────────────────────────────
function blankDoc(kind: DocKind): Omit<PilotDocument, 'user_id'> {
  return { id: crypto.randomUUID(), kind, title: null, authority: null, category: null, number: null, issued_on: null, expires_on: null, file_paths: [], notes: null };
}

function DocsList({ onEdit }: { onEdit: (d: Omit<PilotDocument, 'user_id'>) => void }) {
  const { tr } = useTranslation();
  const { documents, state } = usePilotData();
  const [kind, setKind] = useState<DocKind>('license');
  const blocked = stateMessage(state);
  const kindLabel = (k: DocKind): string => {
    const map: Record<string, string> = {
      license: tr('Licencia o certificado de piloto', 'Pilot license or certificate', 'Licença ou certificado de piloto'),
      medical: tr('Certificado médico', 'Medical certificate', 'Certificado médico'),
      insurance: tr('Seguro de responsabilidad civil', 'Liability insurance', 'Seguro de responsabilidade civil'),
      operator: tr('Registro de operador / empresa', 'Operator / company registration', 'Registro de operador / empresa'),
      id: tr('Documento de identidad', 'ID document', 'Documento de identidade'),
      other: tr('Otro documento', 'Other document', 'Outro documento'),
    };
    return map[k] ?? DOC_KIND_LABEL[k] ?? k;
  };
  return (
    <div className="flex flex-col gap-4">
      {blocked && <Note tone="warn">{blocked}</Note>}
      {state === 'loading' && !documents.length && <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--z-muted)' }} /></div>}
      {DOC_KINDS.map((k) => {
        const list = documents.filter((d) => d.kind === k);
        if (!list.length) return null;
        return (
          <Group key={k} title={kindLabel(k)}>
            {list.map((d) => {
              const left = d.expires_on ? daysUntil(d.expires_on) : null;
              return (
                <button key={d.id} type="button" onClick={() => onEdit(d)} className="w-full flex items-center gap-3 px-3.5 py-3 border-b last:border-b-0 text-left" style={{ borderColor: 'var(--z-border)' }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-[15px] truncate" style={{ color: 'var(--z-text)' }}>{d.title || d.authority || kindLabel(d.kind)}</p>
                    <p className="text-[12px] truncate" style={{ color: left != null && left <= 30 ? (left < 0 ? 'var(--color-system-red)' : 'var(--color-system-orange)') : 'var(--z-muted)' }}>
                      {[
                        d.number,
                        d.expires_on
                          ? (left != null && left < 0
                            ? tr(`Venció ${d.expires_on}`, `Expired ${d.expires_on}`, `Venceu ${d.expires_on}`)
                            : tr(`Vence ${d.expires_on}`, `Expires ${d.expires_on}`, `Vence ${d.expires_on}`))
                          : tr('Sin vencimiento', 'No expiry', 'Sem validade'),
                        d.file_paths.length ? `${d.file_paths.length} ${tr(d.file_paths.length > 1 ? 'archivos' : 'archivo', d.file_paths.length > 1 ? 'files' : 'file', d.file_paths.length > 1 ? 'arquivos' : 'arquivo')}` : null,
                      ].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4" style={{ color: 'var(--z-muted)' }} />
                </button>
              );
            })}
          </Group>
        );
      })}
      {state !== 'loading' && !documents.length && (
        <p className="text-[14px] text-center py-2" style={{ color: 'var(--z-muted)' }}>
          {tr(
            'Guarda aquí tu licencia, certificado médico, seguro y documento, con sus fotos. La app te avisa antes de que venzan.',
            'Store your pilot license, medical certificate, insurance and ID here with photos. The app alerts you before they expire.',
            'Guarde aqui sua licença, certificado médico, seguro e documento com fotos. O app avisa antes do vencimento.'
          )}
        </p>
      )}
      <Group title={tr('Agregar', 'Add', 'Adicionar')}>
        <SelectRow label={tr('Tipo', 'Type', 'Tipo')} value={kind} onChange={(v) => setKind((v || 'license') as DocKind)}
          options={DOC_KINDS.map((k) => ({ value: k, label: kindLabel(k) }))} />
      </Group>
      <Button full onClick={() => onEdit(blankDoc(kind))} disabled={state !== 'live'}><Plus className="w-4 h-4" /> {tr('Agregar documento', 'Add document', 'Adicionar documento')}</Button>
    </div>
  );
}

function DocEditor({ initial, onDone }: { initial: Omit<PilotDocument, 'user_id'>; onDone: () => void }) {
  const { locale } = useTranslation();
  const tr = (es: string, en: string, pt: string) => (locale === 'en' ? en : locale === 'pt' ? pt : es);
  const { documents, state } = usePilotData();
  const [d, setD] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isNew = !documents.some((x) => x.id === initial.id);
  const up = (patch: Partial<PilotDocument>) => setD((prev) => ({ ...prev, ...patch }));
  const txt = (v: string) => (v.trim() ? v : null);
  const canSave = state === 'live';
  const authorityOptions = [{ value: '', label: tr('Elegir', 'Select', 'Selecionar') }, ...AUTHORITIES.map((a) => ({ value: a, label: a }))];
  if (d.authority && !AUTHORITIES.includes(d.authority as typeof AUTHORITIES[number])) authorityOptions.push({ value: d.authority, label: d.authority });

  const save = async () => {
    // ZEF-08: Do not allow saving a completely empty document.
    if (!d.number?.trim() && !d.title?.trim() && d.file_paths.length === 0) {
      setError(tr(
        'Ingresa al menos el número, el nombre o un archivo del documento antes de guardar.',
        'Enter at least a document number, name, or file before saving.',
        'Informe ao menos o número, nome ou um arquivo do documento antes de salvar.'
      ));
      return;
    }
    if (d.issued_on && d.expires_on && d.expires_on < d.issued_on) { setError(tr('La fecha de vencimiento es anterior a la de expedición.', 'Expiry date is before issue date.', 'A data de validade é anterior à de emissão.')); return; }
    setSaving(true);
    setError(null);
    const res = await saveDocument(d);
    setSaving(false);
    if (res.data) {
      const dropped = initial.file_paths.filter((p) => !d.file_paths.includes(p));
      if (dropped.length) removeFiles(dropped);
      patchPilotData({ documents: [...documents.filter((x) => x.id !== res.data!.id), res.data] });
      onDone();
    } else setError(stateMessage(res.state) ?? tr('No se pudo guardar.', 'Could not save.', 'Não foi possível salvar.'));
  };

  const remove = async () => {
    setConfirmDelete(false);
    setSaving(true);
    setError(null);
    const res = await deleteDocument({ ...d, file_paths: Array.from(new Set([...initial.file_paths, ...d.file_paths])), user_id: '' });
    setSaving(false);
    if (res.data) { patchPilotData({ documents: documents.filter((x) => x.id !== d.id) }); onDone(); }
    else setError(stateMessage(res.state) ?? tr('No se pudo borrar.', 'Could not delete.', 'Não foi possível excluir.'));
  };

  return (
    <div className="flex flex-col gap-4">
      {DOC_HINTS[d.kind] && <Note>{DOC_HINTS[d.kind]}</Note>}
      <Group title={tr('Fotos o PDF', 'Photos or PDF', 'Fotos ou PDF')} footer={tr('Solo tú puedes abrir estos archivos.', 'Only you can open these files.', 'Somente você pode abrir estes arquivos.')}>
        <PhotoStrip folder="documents" allowPdf max={4} label={tr('Agregar archivo', 'Add file', 'Adicionar arquivo')} paths={d.file_paths} onChange={(p) => up({ file_paths: p })} disabled={!canSave} />
      </Group>
      <Group title={tr('Datos', 'Details', 'Dados')}>
        <TextRow label={tr('Nombre', 'Name', 'Nome')} value={d.title ?? ''} onChange={(v) => up({ title: txt(v) })} placeholder={DOC_KIND_LABEL[d.kind]} />
        {d.kind !== 'id' && <SelectRow label={tr('Autoridad', 'Authority', 'Autoridade')} value={d.authority ?? ''} onChange={(v) => up({ authority: v || null })} options={authorityOptions} />}
        {(d.kind === 'license' || d.kind === 'medical' || d.kind === 'operator') && (
          <TextRow label={d.kind === 'medical' ? tr('Clase', 'Class', 'Classe') : tr('Categoría', 'Category', 'Categoria')} value={d.category ?? ''} onChange={(v) => up({ category: txt(v) })} />
        )}
        <TextRow label={tr('Número', 'Number', 'Número')} value={d.number ?? ''} onChange={(v) => up({ number: txt(v) })} />
        <TextRow label={tr('Expedición', 'Issue date', 'Emissão')} type="date" value={d.issued_on ?? ''} onChange={(v) => up({ issued_on: v || null })} />
        <TextRow label={tr('Vencimiento', 'Expiry date', 'Validade')} type="date" value={d.expires_on ?? ''} onChange={(v) => up({ expires_on: v || null })} />
      </Group>
      <Group title={tr('Notas', 'Notes', 'Notas')}><TextArea value={d.notes ?? ''} onChange={(v) => up({ notes: txt(v) })} /></Group>
      {error && <Note tone="error">{error}</Note>}
      <Button full onClick={save} disabled={saving || !canSave}>{saving ? tr('Guardando…', 'Saving…', 'Salvando…') : tr('Guardar', 'Save', 'Salvar')}</Button>
      {!isNew && (confirmDelete ? (
        <div className="flex gap-2">
          <Button full tone="danger" onClick={remove} disabled={saving || !canSave}>
            {tr('Sí, borrar documento', 'Yes, delete document', 'Sim, excluir documento')}
          </Button>
          <Button tone="plain" onClick={() => setConfirmDelete(false)} disabled={saving}>
            {tr('Cancelar', 'Cancel', 'Cancelar')}
          </Button>
        </div>
      ) : (
        <Button full tone="danger" onClick={() => setConfirmDelete(true)} disabled={saving || !canSave}>
          {tr('Borrar documento', 'Delete document', 'Excluir documento')}
        </Button>
      ))}
    </div>
  );
}

// ─── Settings (UAV Forecast-grade units, thresholds & GNSS) ─────────────────
const ALL_CONSTELLATIONS: GnssConstellation[] = ['GPS', 'GLONASS', 'Galileo', 'BeiDou'];

const THRESHOLD_PRESETS: Array<{ id: string; label: string; sub: string; patch: Partial<PilotSettings> }> = [
  {
    id: 'mini',
    label: 'Mini (<250g)',
    sub: 'Conservador',
    patch: {
      windAltitudeM: 120, maxWindKmh: 18, maxGustKmh: 25, maxWindAloftKmh: 22,
      maxKp: 4.0, minVisibilityKm: 3, minTempC: 0, maxTempC: 35, maxCloudCoverPct: 100,
      maxPrecipMm: 0, minSatellites: 10,
    },
  },
  {
    id: 'std',
    label: 'Estándar',
    sub: 'Air / Mavic',
    patch: {
      windAltitudeM: 120, maxWindKmh: 24, maxGustKmh: 30, maxWindAloftKmh: 25,
      maxKp: 4.5, minVisibilityKm: 3, minTempC: 0, maxTempC: 38, maxCloudCoverPct: 100,
      maxPrecipMm: 0, minSatellites: 10,
    },
  },
  {
    id: 'pro',
    label: 'Industrial',
    sub: 'IP54+',
    patch: {
      windAltitudeM: 120, maxWindKmh: 32, maxGustKmh: 42, maxWindAloftKmh: 38,
      maxKp: 5.0, minVisibilityKm: 3, minTempC: -10, maxTempC: 42, maxCloudCoverPct: 100,
      maxPrecipMm: 0.5, minSatellites: 8,
    },
  },
];

function ConfigForm() {
  const { state, profileState, drones } = usePilotData();
  const effectiveSettings = usePilotSettings();
  const [p, setP] = useDraftProfile();
  const [draft, setDraft] = useState<PilotSettings>(() => ({ ...effectiveSettings }));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const { isDark, toggleTheme } = useTheme();
  const { tr } = useTranslation();
  const locale = useStore((s) => s.locale);
  const setLocale = useStore((s) => s.setLocale);

  const windUnit: WindUnit = draft.windUnit ?? 'kt';
  const wLabel = WIND_UNIT_LABEL[windUnit];
  const distUnit = draft.distanceUnit ?? 'km';
  const activeConsts = draft.gnssConstellations?.length ? draft.gnssConstellations : ALL_CONSTELLATIONS;

  // String inputs so mobile users can backspace/retype numbers freely without stuck digits.
  const [windText, setWindText] = useState(() => String(fromKmh(effectiveSettings.maxWindKmh ?? DRONE_LIMITS.windSfcKmh, effectiveSettings.windUnit ?? 'kt')));
  const [gustText, setGustText] = useState(() => String(fromKmh(effectiveSettings.maxGustKmh ?? DRONE_LIMITS.gustsKmh, effectiveSettings.windUnit ?? 'kt')));
  const [aloftText, setAloftText] = useState(() => String(fromKmh(effectiveSettings.maxWindAloftKmh ?? DRONE_LIMITS.wind120mKmh, effectiveSettings.windUnit ?? 'kt')));
  const [minTempText, setMinTempText] = useState(() => String(effectiveSettings.minTempC ?? DRONE_LIMITS.minTempC));
  const [maxTempText, setMaxTempText] = useState(() => String(effectiveSettings.maxTempC ?? DRONE_LIMITS.maxTempC));

  const syncNumberInputs = (s: PilotSettings) => {
    const u: WindUnit = s.windUnit ?? 'kt';
    setWindText(String(fromKmh(s.maxWindKmh ?? DRONE_LIMITS.windSfcKmh, u)));
    setGustText(String(fromKmh(s.maxGustKmh ?? DRONE_LIMITS.gustsKmh, u)));
    setAloftText(String(fromKmh(s.maxWindAloftKmh ?? DRONE_LIMITS.wind120mKmh, u)));
    setMinTempText(String(s.minTempC ?? DRONE_LIMITS.minTempC));
    setMaxTempText(String(s.maxTempC ?? DRONE_LIMITS.maxTempC));
  };

  const upS = (patch: Partial<PilotSettings>, resyncInputs = false) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      if (p) setP({ ...p, settings: next });
      if (resyncInputs) syncNumberInputs(next);
      return next;
    });
    setMsg(null);
  };

  const toggleConstellation = (c: GnssConstellation) => {
    const has = activeConsts.includes(c);
    if (has && activeConsts.length <= 1) return; // keep at least one constellation active
    const next = has ? activeConsts.filter((x) => x !== c) : [...activeConsts, c];
    upS({ gnssConstellations: next });
  };

  const save = async () => {
    const wN = Number(windText);
    const gN = Number(gustText);
    const aN = Number(aloftText);
    const minT = Number(minTempText);
    const maxT = Number(maxTempText);
    if (!Number.isFinite(wN) || wN <= 0 || !Number.isFinite(gN) || gN <= 0 || !Number.isFinite(aN) || aN <= 0) {
      setMsg({ tone: 'error', text: tr('Revisa los valores de viento y ráfagas (deben ser mayores que 0).', 'Check the wind and gust values (they must be above 0).', 'Verifique os valores de vento e rajadas (devem ser maiores que 0).') });
      return;
    }
    if (!Number.isFinite(minT) || !Number.isFinite(maxT) || minT >= maxT) {
      setMsg({ tone: 'error', text: tr('La temperatura mínima debe ser menor que la máxima.', 'Minimum temperature must be below the maximum.', 'A temperatura mínima deve ser menor que a máxima.') });
      return;
    }
    const finalSettings: PilotSettings = {
      ...draft,
      maxWindKmh: Math.max(5, toKmh(wN, windUnit)),
      maxGustKmh: Math.max(8, toKmh(gN, windUnit)),
      maxWindAloftKmh: Math.max(8, toKmh(aN, windUnit)),
      minTempC: Math.max(-20, Math.min(25, Math.round(minT))),
      maxTempC: Math.max(20, Math.min(55, Math.round(maxT))),
    };
    setDraft(finalSettings);
    setMsg(null);
    // With an account the settings live there only: a copy kept on the device
    // while offline could later be lost or overwrite newer ones.
    if (p) {
      if (profileState === 'loading') {
        setMsg({ tone: 'error', text: tr('Todavía estamos cargando tu cuenta. Inténtalo en un momento.', 'Still loading your account. Try again in a moment.', 'Ainda estamos carregando sua conta. Tente em instantes.') });
        return;
      }
      if (profileState === 'offline') {
        setMsg({ tone: 'error', text: tr('Sin conexión con tu cuenta: no se guardó. Inténtalo cuando vuelva la conexión.', 'No connection to your account: changes were not saved. Try again once online.', 'Sem conexão com sua conta: não foi salvo. Tente novamente quando voltar.') });
        return;
      }
      if (profileState !== 'live') {
        // The account can't store settings right now (not set up or failing):
        // apply them here so the GO / NO-GO uses them meanwhile.
        patchPilotData({ localSettings: finalSettings });
        setMsg({ tone: 'error', text: `${tr('Aplicada solo en este equipo.', 'Applied on this device only.', 'Aplicada somente neste aparelho.')} ${stateMessage(profileState) ?? ''}`.trim() });
        return;
      }
      setSaving(true);
      const res = await saveProfile({ ...p, settings: finalSettings });
      setSaving(false);
      if (res.data) {
        patchPilotData({ profile: res.data });
        setMsg({ tone: 'ok', text: tr('Configuración guardada en tu cuenta.', 'Settings saved to your account.', 'Configuração salva na sua conta.') });
      } else {
        setMsg({ tone: 'error', text: tr('No se pudo guardar en tu cuenta. Inténtalo de nuevo.', 'Could not save to your account. Try again.', 'Não foi possível salvar na sua conta. Tente novamente.') });
      }
      return;
    }
    patchPilotData({ localSettings: finalSettings });
    setMsg({ tone: 'ok', text: tr('Configuración guardada en este equipo.', 'Settings saved on this device.', 'Configuração salva neste aparelho.') });
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Screen & language */}
      <Group title={tr('Pantalla e idioma', 'Display & Language', 'Tela e idioma')} footer={tr('El tema y el idioma se aplican al momento.', 'Theme and language apply immediately.', 'Tema e idioma são aplicados na hora.')}>
        <Row label={tr('Modo oscuro', 'Dark mode', 'Modo escuro')}>
          <input type="checkbox" className="ml-auto w-5 h-5 accent-[var(--z-cyan)]" checked={isDark} onChange={toggleTheme} />
        </Row>
        <SelectRow
          label={tr('Idioma', 'Language', 'Idioma')}
          value={locale}
          onChange={(v) => v && setLocale(v)}
          options={[
            { value: 'es', label: 'Español' },
            { value: 'en', label: 'English' },
            { value: 'pt', label: 'Português (Brasil)' },
          ]}
        />
      </Group>

      {/* Units */}
      <Group title={tr('Unidades de medida', 'Units', 'Unidades de medida')} footer={tr('Se aplican en Vuelo, Clima, Bitácora y Reportes PDF.', 'Applied across Flight, Weather, Logbook and PDF Reports.', 'Aplicadas em Voo, Clima, Diário e Relatórios PDF.')}>
        <SelectRow
          label={tr('Viento', 'Wind', 'Vento')}
          value={windUnit}
          onChange={(v) => upS({ windUnit: (v || 'kt') as WindUnit }, true)}
          options={[
            { value: 'kt', label: tr('Nudos (kt)', 'Knots (kt)', 'Nós (kt)') },
            { value: 'kmh', label: 'km/h' },
            { value: 'ms', label: 'm/s' },
            { value: 'mph', label: 'mph' },
            { value: 'bft', label: tr('Escala Beaufort (Bft)', 'Beaufort Scale (Bft)', 'Escala Beaufort (Bft)') },
          ]}
        />
        <SelectRow
          label={tr('Temperatura', 'Temperature', 'Temperatura')}
          value={draft.tempUnit ?? 'c'}
          onChange={(v) => upS({ tempUnit: (v || 'c') as 'c' | 'f' })}
          options={[{ value: 'c', label: 'Celsius (°C)' }, { value: 'f', label: 'Fahrenheit (°F)' }]}
        />
        <SelectRow
          label={tr('Altura', 'Altitude', 'Altitude')}
          value={draft.altitudeUnit ?? 'ft'}
          onChange={(v) => upS({ altitudeUnit: (v || 'ft') as 'ft' | 'm' })}
          options={[{ value: 'ft', label: tr('Pies (ft)', 'Feet (ft)', 'Pés (ft)') }, { value: 'm', label: tr('Metros (m)', 'Meters (m)', 'Metros (m)') }]}
        />
        <SelectRow
          label={tr('Distancia / visibilidad', 'Distance / visibility', 'Distância / visibilidade')}
          value={distUnit}
          onChange={(v) => upS({ distanceUnit: (v || 'km') as 'km' | 'mi' })}
          options={[{ value: 'km', label: tr('Kilómetros (km)', 'Kilometers (km)', 'Quilômetros (km)') }, { value: 'mi', label: tr('Millas (mi)', 'Miles (mi)', 'Milhas (mi)') }]}
        />
      </Group>

      {/* One-tap drone threshold presets */}
      <div className="flex flex-col gap-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider px-1" style={{ color: 'var(--z-muted)' }}>
          {tr('Perfiles rápidos de límites', 'Quick limit presets', 'Perfis rápidos de limites')}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {THRESHOLD_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => upS(preset.patch, true)}
              className="rounded-2xl p-2.5 text-center transition active:scale-[0.97]"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
            >
              <p className="text-[12px] font-bold leading-tight" style={{ color: 'var(--z-text)' }}>{preset.id === 'std' ? tr('Estándar', 'Standard', 'Padrão') : preset.label}</p>
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--z-muted)' }}>{preset.id === 'mini' ? tr('Conservador', 'Conservative', 'Conservador') : preset.sub}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Wind & rain thresholds */}
      <Group
        title={tr(`Límites de viento (${wLabel}) y lluvia`, `Wind (${wLabel}) & rain limits`, `Limites de vento (${wLabel}) e chuva`)}
        footer={tr(
          'Estos umbrales definen el veredicto Apto / Precaución / No volar. Si un dron en «Mis drones» tiene sus propios límites de viento, esos mandan.',
          'These thresholds set the Go / Caution / No-Fly verdict. If a drone in "My drones" has its own wind limits, those take priority.',
          'Estes limites definem o veredicto Apto / Atenção / Não voar. Se um drone em "Meus drones" tiver limites próprios, eles prevalecem.'
        )}
      >
        <SelectRow
          label={tr('Altura de referencia', 'Reference altitude', 'Altitude de referência')}
          value={String(draft.windAltitudeM ?? DRONE_LIMITS.windAltitudeM)}
          onChange={(v) => upS({ windAltitudeM: Number(v) as 10 | 80 | 120 })}
          options={[
            { value: '10', label: tr('Superficie (10 m)', 'Surface (10 m)', 'Superfície (10 m)') },
            { value: '80', label: '250 ft (80 m)' },
            { value: '120', label: '400 ft (120 m)' },
          ]}
        />
        <TextRow
          label={tr('Viento máx. superficie', 'Max surface wind', 'Vento máx. superfície')}
          hint={wLabel}
          type="number"
          inputMode="decimal"
          value={windText}
          onChange={(v) => { setWindText(v); setMsg(null); }}
        />
        <TextRow
          label={tr('Ráfagas máx. (No volar)', 'Max gusts (No-Fly)', 'Rajadas máx. (Não voar)')}
          hint={wLabel}
          type="number"
          inputMode="decimal"
          value={gustText}
          onChange={(v) => { setGustText(v); setMsg(null); }}
        />
        <TextRow
          label={tr('Viento máx. en altura', 'Max wind aloft', 'Vento máx. em altitude')}
          hint={wLabel}
          type="number"
          inputMode="decimal"
          value={aloftText}
          onChange={(v) => { setAloftText(v); setMsg(null); }}
        />
        <SelectRow
          label={tr('Tolerancia de lluvia', 'Rain tolerance', 'Tolerância de chuva')}
          value={String(draft.maxPrecipMm ?? DRONE_LIMITS.maxPrecipMm)}
          onChange={(v) => upS({ maxPrecipMm: Number(v) })}
          options={[
            { value: '0', label: tr('Estricta · 0 mm/h (recomendado)', 'Strict · 0 mm/h (recommended)', 'Estrita · 0 mm/h (recomendado)') },
            { value: '0.5', label: tr('Llovizna ligera · hasta 0.5 mm/h (IP54+)', 'Light drizzle · up to 0.5 mm/h (IP54+)', 'Garoa leve · até 0.5 mm/h (IP54+)') },
          ]}
        />
      </Group>

      {/* Atmosphere & geomagnetic thresholds */}
      <Group title={tr('Límites de Kp, visibilidad y temperatura', 'Kp, visibility & temperature limits', 'Limites de Kp, visibilidade e temperatura')}>
        <SelectRow
          label={tr('Índice Kp máximo', 'Max Kp index', 'Índice Kp máximo')}
          value={String(draft.maxKp ?? DRONE_LIMITS.kpStorm)}
          onChange={(v) => upS({ maxKp: Number(v) })}
          options={[
            { value: '3.5', label: tr('3.5 (muy estricto)', '3.5 (very strict)', '3.5 (muito estrito)') },
            { value: '4', label: tr('4.0 (conservador)', '4.0 (conservative)', '4.0 (conservador)') },
            { value: '4.5', label: tr('4.5 (recomendado)', '4.5 (recommended)', '4.5 (recomendado)') },
            { value: '5', label: tr('5.0 (tormenta G1)', '5.0 (G1 storm)', '5.0 (tempestade G1)') },
            { value: '6', label: tr('6.0 (permisivo)', '6.0 (permissive)', '6.0 (permissivo)') },
          ]}
        />
        <SelectRow
          label={tr('Visibilidad mínima', 'Minimum visibility', 'Visibilidade mínima')}
          value={String(draft.minVisibilityKm ?? 3)}
          onChange={(v) => upS({ minVisibilityKm: Number(v) })}
          options={[
            { value: '1', label: distUnit === 'mi' ? '0.6 mi (1 km)' : '1 km' },
            { value: '2', label: distUnit === 'mi' ? '1.2 mi (2 km)' : '2 km' },
            { value: '3', label: distUnit === 'mi' ? tr('1.9 mi (3 km · recomendado)', '1.9 mi (3 km · recommended)', '1.9 mi (3 km · recomendado)') : tr('3 km (recomendado)', '3 km (recommended)', '3 km (recomendado)') },
            { value: '5', label: distUnit === 'mi' ? '3.1 mi (5 km · FAA)' : tr('5 km (estricto)', '5 km (strict)', '5 km (estrito)') },
            { value: '8', label: distUnit === 'mi' ? '5.0 mi (8 km)' : '8 km' },
          ]}
        />
        <TextRow
          label={tr('Temp. mínima batería', 'Min battery temp.', 'Temp. mínima bateria')}
          hint="°C"
          type="number"
          inputMode="numeric"
          value={minTempText}
          onChange={(v) => { setMinTempText(v); setMsg(null); }}
        />
        <TextRow
          label={tr('Temp. máxima operativa', 'Max operating temp.', 'Temp. máxima operacional')}
          hint="°C"
          type="number"
          inputMode="numeric"
          value={maxTempText}
          onChange={(v) => { setMaxTempText(v); setMsg(null); }}
        />
        <SelectRow
          label={tr('Cobertura máx. de nubes', 'Max cloud cover', 'Cobertura máx. de nuvens')}
          value={String(draft.maxCloudCoverPct ?? 100)}
          onChange={(v) => upS({ maxCloudCoverPct: Number(v) })}
          options={[
            { value: '100', label: tr('Sin límite (100%)', 'No limit (100%)', 'Sem limite (100%)') },
            { value: '90', label: '90%' },
            { value: '75', label: '75%' },
            { value: '50', label: tr('50% (cielo abierto)', '50% (open sky)', '50% (céu aberto)') },
          ]}
        />
        <SelectRow
          label={tr('Margen extra zonas prohibidas', 'Extra no-fly zone buffer', 'Margem extra zonas proibidas')}
          value={String(draft.airspaceBufferKm ?? 0)}
          onChange={(v) => upS({ airspaceBufferKm: Number(v) || 0 })}
          options={[
            { value: '0', label: tr('Estándar (límite oficial)', 'Standard (official boundary)', 'Padrão (limite oficial)') },
            { value: '0.5', label: '+500 m' },
            { value: '1', label: '+1 km' },
            { value: '2', label: '+2 km' },
          ]}
        />
      </Group>

      {/* Satellites / GNSS */}
      <Group title={tr('Satélites GNSS', 'GNSS Satellites', 'Satélites GNSS')} footer={tr('Se aplica en la vista de Satélites GNSS para marcar horas con baja cobertura.', 'Applied in the GNSS Satellites view to flag hours with low coverage.', 'Aplicado na tela de Satélites GNSS para marcar horas com baixa cobertura.')}>
        <SelectRow
          label={tr('Mínimo de satélites', 'Minimum satellites', 'Mínimo de satélites')}
          value={String(draft.minSatellites ?? 10)}
          onChange={(v) => upS({ minSatellites: Number(v) })}
          options={[6, 8, 10, 12, 14, 16].map((n) => ({ value: String(n), label: `${n} ${tr('satélites', 'satellites', 'satélites')}` }))}
        />
        <SelectRow
          label={tr('Entorno por defecto', 'Default environment', 'Ambiente padrão')}
          value={String(draft.gnssMaskDeg ?? 5)}
          onChange={(v) => upS({ gnssMaskDeg: Number(v) as 5 | 15 | 25 })}
          options={[
            { value: '5', label: tr('Cielo abierto (5°)', 'Open sky (5°)', 'Céu aberto (5°)') },
            { value: '15', label: tr('Con árboles (15°)', 'With trees (15°)', 'Com árvores (15°)') },
            { value: '25', label: tr('Entre edificios (25°)', 'Between buildings (25°)', 'Entre prédios (25°)') },
          ]}
        />
        <div className="px-3.5 py-3 flex flex-col gap-2">
          <span className="text-[13px]" style={{ color: 'var(--z-text)' }}>{tr('Constelaciones de tu dron', 'Your drone constellations', 'Constelações do seu drone')}</span>
          <div className="grid grid-cols-4 gap-1.5">
            {ALL_CONSTELLATIONS.map((c) => {
              const on = activeConsts.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleConstellation(c)}
                  className="h-9 rounded-xl text-[11px] font-bold transition"
                  style={{
                    background: on ? 'var(--z-cyan)' : 'var(--z-surface)',
                    color: on ? '#ffffff' : 'var(--z-muted)',
                    border: `1px solid ${on ? 'var(--z-cyan)' : 'var(--z-border)'}`,
                  }}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>
      </Group>

      {/* Log & Expiry reminders */}
      {p && (
        <Group title={tr('Bitácora y vencimientos', 'Logbook & expiry alerts', 'Diário e vencimentos')}>
          <SelectRow label={tr('Dron habitual', 'Default drone', 'Drone padrão')} value={draft.defaultDroneId ?? ''} onChange={(v) => upS({ defaultDroneId: v || null })}
            options={[{ value: '', label: tr('Ninguno', 'None', 'Nenhum') }, ...drones.filter((d) => !d.retired).map((d) => ({ value: d.id, label: droneLabel(d) }))]} />
          <SelectRow label={tr('Operación habitual', 'Default operation', 'Operação padrão')} value={draft.defaultOperation ?? ''} onChange={(v) => upS({ defaultOperation: v || undefined })}
            options={[{ value: '', label: tr('Ninguna', 'None', 'Nenhuma') }, ...optionsOf(OPERATION_TYPES, locale)]} />
          <SelectRow label={tr('Aviso de documentos', 'Document alert', 'Aviso de documentos')} value={String(draft.warnDays ?? 30)} onChange={(v) => upS({ warnDays: Number(v) || 30 })}
            options={[15, 30, 60, 90].map((n) => ({ value: String(n), label: tr(`${n} días antes`, `${n} days before`, `${n} dias antes`) }))} />
        </Group>
      )}

      {msg && <Note tone={msg.tone}>{msg.text}</Note>}

      <div className="flex gap-2">
        <Button
          tone="plain"
          onClick={() => upS({
            windUnit: 'kt', tempUnit: 'c', altitudeUnit: 'ft', distanceUnit: 'km',
            windAltitudeM: 120, maxWindKmh: DRONE_LIMITS.windSfcKmh, maxGustKmh: DRONE_LIMITS.gustsKmh,
            maxWindAloftKmh: DRONE_LIMITS.wind120mKmh, maxKp: DRONE_LIMITS.kpStorm,
            minVisibilityKm: 3, minTempC: DRONE_LIMITS.minTempC, maxTempC: DRONE_LIMITS.maxTempC,
            maxCloudCoverPct: 100, maxPrecipMm: 0, minSatellites: 10, gnssMaskDeg: 5,
            gnssConstellations: [...ALL_CONSTELLATIONS],
          }, true)}
        >
          {tr('Restablecer', 'Reset', 'Redefinir')}
        </Button>
        <div className="flex-1">
          <Button full onClick={save} disabled={saving}>{saving ? tr('Guardando…', 'Saving…', 'Salvando…') : tr('Guardar configuración', 'Save settings', 'Salvar configurações')}</Button>
        </div>
      </div>

      {!p && (
        <p className="text-[11px] text-center px-2" style={{ color: 'var(--z-muted)' }}>
          {tr('Sin cuenta, tus preferencias de unidades y límites se guardan solo en este equipo.', 'Without an account, your unit and limit preferences are saved only on this device.', 'Sem conta, suas preferências de unidades e limites ficam salvas apenas neste aparelho.')}
        </p>
      )}
    </div>
  );
}
