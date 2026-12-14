"use client";
// "Mi perfil" and "Configuración": what a drone pilot keeps about themselves.
// Personal data, licenses and certificates with their expiry dates and scans,
// the drones (the same list the log uses) and the app settings.
// Everything is private to the pilot: rows and files are only theirs.

import { useState, type ReactNode } from 'react';
import { ChevronRight, User, FileBadge, Settings, AlertTriangle, Plus, Loader2 } from 'lucide-react';
import DroneIcon from '@/components/ui/DroneIcon';
import Sheet from '@/components/ui/Sheet';
import { Group, TextRow, SelectRow, TextArea, Button, Note, Row } from '@/components/ui/Form';
import {
  saveProfile, saveDocument, deleteDocument, removeFiles, emptyProfile, expiringItems, daysUntil,
  DOC_KIND_LABEL, droneLabel, type PilotProfile, type PilotDocument, type DocKind,
} from '@/lib/api/pilot';
import { usePilotData, patchPilotData, stateMessage } from './usePilotData';
import DroneManager from './DroneManager';
import PhotoStrip from './PhotoStrip';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useStore } from '@/store/useStore';
import { OPERATION_TYPES, AUTHORITIES } from '@/lib/flightForm';
import { computeTotals, formatHours } from '@/lib/flightTotals';
import { loadCachedSessions } from '@/lib/api/sessions';

export type ProfileView = 'home' | 'datos' | 'docs' | 'drones' | 'config';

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
export default function ProfileSheet({ open, onClose, startView = 'home' }: { open: boolean; onClose: () => void; startView?: ProfileView }) {
  const [view, setView] = useState<ProfileView>(startView);
  const [editingDoc, setEditingDoc] = useState<Omit<PilotDocument, 'user_id'> | null>(null);


  const titles: Record<ProfileView, string> = {
    home: 'Mi perfil', datos: 'Datos personales', docs: 'Licencias y certificados', drones: 'Mis drones', config: 'Configuración',
  };
  const back = view !== startView || editingDoc ? () => (editingDoc ? setEditingDoc(null) : setView('home')) : null;

  return (
    <Sheet open={open} onClose={onClose} title={editingDoc ? DOC_KIND_LABEL[editingDoc.kind] : titles[view]}
      subtitle={view === 'home' ? 'Solo tú puedes ver estos datos' : undefined}>
      {back && (
        <button type="button" onClick={back} className="self-start text-[15px] -mt-1" style={{ color: 'var(--z-cyan)' }}>
          ‹ {editingDoc ? 'Licencias y certificados' : 'Mi perfil'}
        </button>
      )}
      {view === 'home' && <Home go={setView} />}
      {view === 'datos' && <PersonalForm onDone={() => setView(startView === 'datos' ? 'datos' : 'home')} />}
      {view === 'docs' && !editingDoc && <DocsList onEdit={setEditingDoc} />}
      {view === 'docs' && editingDoc && <DocEditor initial={editingDoc} onDone={() => setEditingDoc(null)} />}
      {view === 'drones' && <DroneManager />}
      {view === 'config' && <ConfigForm />}
    </Sheet>
  );
}

// ─── Home ────────────────────────────────────────────────────────────────────
function Home({ go }: { go: (v: ProfileView) => void }) {
  const { profile, documents, drones, state, userId } = usePilotData();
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
          <PhotoStrip folder="profile" max={1} label="Tu foto" paths={profile?.photo_path ? [profile.photo_path] : []} onChange={setPhoto} disabled={!canSave} />
        </div>
        <div className="min-w-0">
          <p className="text-[20px] font-semibold truncate" style={{ color: 'var(--z-text)' }}>{profile?.full_name || 'Piloto'}</p>
          <p className="text-[13px] truncate" style={{ color: 'var(--z-muted)' }}>
            {[profile?.city, country].filter(Boolean).join(', ') || 'Completa tus datos'}
          </p>
          <p className="text-[13px]" style={{ color: 'var(--z-muted)' }}>{formatHours(totals.seconds + totals.priorHours * 3600)} de vuelo</p>
        </div>
      </div>

      {warn.length > 0 && (
        <Group title="Vencimientos">
          {warn.map((w) => (
            <div key={w.label + w.date} className="flex items-center gap-2.5 px-3.5 py-3 border-b last:border-b-0" style={{ borderColor: 'var(--z-border)' }}>
              <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: w.daysLeft < 0 ? 'var(--color-system-red)' : 'var(--color-system-orange)' }} />
              <span className="flex-1 text-[14px]" style={{ color: 'var(--z-text)' }}>{w.label}</span>
              <span className="text-[13px]" style={{ color: w.daysLeft < 0 ? 'var(--color-system-red)' : 'var(--color-system-orange)' }}>
                {w.daysLeft < 0 ? `venció hace ${-w.daysLeft} d` : w.daysLeft === 0 ? 'vence hoy' : `vence en ${w.daysLeft} d`}
              </span>
            </div>
          ))}
        </Group>
      )}

      <Group>
        <NavRow icon={<User className="w-4 h-4" />} label="Datos personales" detail={profile?.full_name ? undefined : 'Pendiente'} onClick={() => go('datos')} />
        <NavRow icon={<FileBadge className="w-4 h-4" />} label="Licencias y certificados" detail={String(documents.length)} onClick={() => go('docs')} />
        <NavRow icon={<DroneIcon className="w-4 h-4" />} label="Mis drones" detail={String(drones.filter((d) => !d.retired).length)} onClick={() => go('drones')} />
        <NavRow icon={<Settings className="w-4 h-4" />} label="Configuración" onClick={() => go('config')} />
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
  const { state } = usePilotData();
  const [p, setP] = useDraftProfile();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  if (!p) return <Note tone="warn">{stateMessage(state) ?? 'Cargando…'}</Note>;
  const up = (patch: Partial<PilotProfile>) => setP({ ...p, ...patch });
  const txt = (v: string) => (v.trim() ? v : null);

  const save = async () => {
    setSaving(true);
    const res = await saveProfile(p);
    setSaving(false);
    if (res.data) { patchPilotData({ profile: res.data }); setMsg({ tone: 'ok', text: 'Guardado.' }); onDone(); }
    else setMsg({ tone: 'error', text: stateMessage(res.state) ?? 'No se pudo guardar.' });
  };

  return (
    <div className="flex flex-col gap-4">
      <Group title="Piloto">
        <TextRow label="Nombre completo" value={p.full_name ?? ''} onChange={(v) => up({ full_name: txt(v) })} />
        <TextRow label="Fecha de nacimiento" type="date" value={p.birth_date ?? ''} onChange={(v) => up({ birth_date: v || null })} />
        <TextRow label="Teléfono" type="tel" inputMode="tel" value={p.phone ?? ''} onChange={(v) => up({ phone: txt(v) })} />
      </Group>
      <Group title="Dónde operas">
        <SelectRow label="País" value={p.country ?? ''} onChange={(v) => up({ country: v || null })}
          options={[{ value: '', label: 'Elegir' }, ...COUNTRIES.map(([c, n]) => ({ value: c, label: n }))]} />
        <TextRow label="Ciudad" value={p.city ?? ''} onChange={(v) => up({ city: txt(v) })} />
      </Group>
      <Group title="Documento de identidad" footer="Puedes subir la foto del documento en Licencias y certificados.">
        <SelectRow label="Tipo" value={p.doc_type ?? ''} onChange={(v) => up({ doc_type: v || null })}
          options={[{ value: '', label: 'Elegir' }, ...DOC_TYPES.map((d) => ({ value: d, label: d }))]} />
        <TextRow label="Número" value={p.doc_number ?? ''} onChange={(v) => up({ doc_number: txt(v) })} />
      </Group>
      <Group title="Operador o empresa" footer="Si vuelas para una empresa o escuela.">
        <TextRow label="Nombre" value={p.operator_name ?? ''} onChange={(v) => up({ operator_name: txt(v) })} />
        <TextRow label="Registro" value={p.operator_number ?? ''} onChange={(v) => up({ operator_number: txt(v) })} />
      </Group>
      <Group title="Experiencia" footer="Horas que ya tenías antes de usar Zefyrio. Se suman a tus totales.">
        <TextRow label="Horas anteriores" type="number" inputMode="decimal" value={p.prior_hours ? String(p.prior_hours) : ''}
          onChange={(v) => up({ prior_hours: Math.max(0, Number(v) || 0) })} />
      </Group>
      {msg && <Note tone={msg.tone}>{msg.text}</Note>}
      <Button full onClick={save} disabled={saving || state !== 'live'}>{saving ? 'Guardando…' : 'Guardar'}</Button>
    </div>
  );
}

// ─── Documents ───────────────────────────────────────────────────────────────
function blankDoc(kind: DocKind): Omit<PilotDocument, 'user_id'> {
  return { id: crypto.randomUUID(), kind, title: null, authority: null, category: null, number: null, issued_on: null, expires_on: null, file_paths: [], notes: null };
}

function DocsList({ onEdit }: { onEdit: (d: Omit<PilotDocument, 'user_id'>) => void }) {
  const { documents, state } = usePilotData();
  const [kind, setKind] = useState<DocKind>('license');
  const blocked = stateMessage(state);
  return (
    <div className="flex flex-col gap-4">
      {blocked && <Note tone="warn">{blocked}</Note>}
      {state === 'loading' && !documents.length && <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--z-muted)' }} /></div>}
      {DOC_KINDS.map((k) => {
        const list = documents.filter((d) => d.kind === k);
        if (!list.length) return null;
        return (
          <Group key={k} title={DOC_KIND_LABEL[k]}>
            {list.map((d) => {
              const left = d.expires_on ? daysUntil(d.expires_on) : null;
              return (
                <button key={d.id} type="button" onClick={() => onEdit(d)} className="w-full flex items-center gap-3 px-3.5 py-3 border-b last:border-b-0 text-left" style={{ borderColor: 'var(--z-border)' }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-[15px] truncate" style={{ color: 'var(--z-text)' }}>{d.title || d.authority || DOC_KIND_LABEL[d.kind]}</p>
                    <p className="text-[12px] truncate" style={{ color: left != null && left <= 30 ? (left < 0 ? 'var(--color-system-red)' : 'var(--color-system-orange)') : 'var(--z-muted)' }}>
                      {[d.number, d.expires_on ? (left != null && left < 0 ? `Venció ${d.expires_on}` : `Vence ${d.expires_on}`) : 'Sin vencimiento', d.file_paths.length ? `${d.file_paths.length} archivo${d.file_paths.length > 1 ? 's' : ''}` : null].filter(Boolean).join(' · ')}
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
          Guarda aquí tu licencia, certificado médico, seguro y documento, con sus fotos. La app te avisa antes de que venzan.
        </p>
      )}
      <Group title="Agregar">
        <SelectRow label="Tipo" value={kind} onChange={(v) => setKind((v || 'license') as DocKind)}
          options={DOC_KINDS.map((k) => ({ value: k, label: DOC_KIND_LABEL[k] }))} />
      </Group>
      <Button full onClick={() => onEdit(blankDoc(kind))} disabled={state !== 'live'}><Plus className="w-4 h-4" /> Agregar documento</Button>
    </div>
  );
}

function DocEditor({ initial, onDone }: { initial: Omit<PilotDocument, 'user_id'>; onDone: () => void }) {
  const { documents, state } = usePilotData();
  const [d, setD] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNew = !documents.some((x) => x.id === initial.id);
  const up = (patch: Partial<PilotDocument>) => setD((prev) => ({ ...prev, ...patch }));
  const txt = (v: string) => (v.trim() ? v : null);
  const canSave = state === 'live';
  const authorityOptions = [{ value: '', label: 'Elegir' }, ...AUTHORITIES.map((a) => ({ value: a, label: a }))];
  if (d.authority && !AUTHORITIES.includes(d.authority as typeof AUTHORITIES[number])) authorityOptions.push({ value: d.authority, label: d.authority });

  const save = async () => {
    if (d.issued_on && d.expires_on && d.expires_on < d.issued_on) { setError('La fecha de vencimiento es anterior a la de expedición.'); return; }
    setSaving(true);
    setError(null);
    const res = await saveDocument(d);
    setSaving(false);
    if (res.data) {
      const dropped = initial.file_paths.filter((p) => !d.file_paths.includes(p));
      if (dropped.length) removeFiles(dropped);
      patchPilotData({ documents: [...documents.filter((x) => x.id !== res.data!.id), res.data] });
      onDone();
    } else setError(stateMessage(res.state) ?? 'No se pudo guardar.');
  };

  const remove = async () => {
    if (!window.confirm('¿Borrar este documento y sus archivos?')) return;
    setSaving(true);
    const res = await deleteDocument({ ...d, file_paths: Array.from(new Set([...initial.file_paths, ...d.file_paths])), user_id: '' });
    setSaving(false);
    if (res.data) { patchPilotData({ documents: documents.filter((x) => x.id !== d.id) }); onDone(); }
    else setError(stateMessage(res.state) ?? 'No se pudo borrar.');
  };

  return (
    <div className="flex flex-col gap-4">
      {DOC_HINTS[d.kind] && <Note>{DOC_HINTS[d.kind]}</Note>}
      <Group title="Fotos o PDF" footer="Solo tú puedes abrir estos archivos.">
        <PhotoStrip folder="documents" allowPdf max={4} label="Agregar archivo" paths={d.file_paths} onChange={(p) => up({ file_paths: p })} disabled={!canSave} />
      </Group>
      <Group title="Datos">
        <TextRow label="Nombre" value={d.title ?? ''} onChange={(v) => up({ title: txt(v) })} placeholder={DOC_KIND_LABEL[d.kind]} />
        {d.kind !== 'id' && <SelectRow label="Autoridad" value={d.authority ?? ''} onChange={(v) => up({ authority: v || null })} options={authorityOptions} />}
        {(d.kind === 'license' || d.kind === 'medical' || d.kind === 'operator') && (
          <TextRow label={d.kind === 'medical' ? 'Clase' : 'Categoría'} value={d.category ?? ''} onChange={(v) => up({ category: txt(v) })} />
        )}
        <TextRow label="Número" value={d.number ?? ''} onChange={(v) => up({ number: txt(v) })} />
        <TextRow label="Expedición" type="date" value={d.issued_on ?? ''} onChange={(v) => up({ issued_on: v || null })} />
        <TextRow label="Vencimiento" type="date" value={d.expires_on ?? ''} onChange={(v) => up({ expires_on: v || null })} />
      </Group>
      <Group title="Notas"><TextArea value={d.notes ?? ''} onChange={(v) => up({ notes: txt(v) })} /></Group>
      {error && <Note tone="error">{error}</Note>}
      <Button full onClick={save} disabled={saving || !canSave}>{saving ? 'Guardando…' : 'Guardar'}</Button>
      {!isNew && <Button full tone="danger" onClick={remove} disabled={saving || !canSave}>Borrar documento</Button>}
    </div>
  );
}

// ─── Settings ────────────────────────────────────────────────────────────────
function ConfigForm() {
  const { state, drones } = usePilotData();
  const [p, setP] = useDraftProfile();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const { isDark, toggleTheme } = useTheme();
  const locale = useStore((s) => s.locale);
  const setLocale = useStore((s) => s.setLocale);

  const s = p?.settings ?? {};
  const upS = (patch: Partial<PilotProfile['settings']>) => p && setP({ ...p, settings: { ...p.settings, ...patch } });

  const save = async () => {
    if (!p) return;
    setSaving(true);
    const res = await saveProfile(p);
    setSaving(false);
    if (res.data) { patchPilotData({ profile: res.data }); setMsg({ tone: 'ok', text: 'Guardado.' }); }
    else setMsg({ tone: 'error', text: stateMessage(res.state) ?? 'No se pudo guardar.' });
  };

  return (
    <div className="flex flex-col gap-4">
      <Group title="Pantalla" footer="El tema y el idioma se aplican al momento en este equipo.">
        <Row label="Modo oscuro">
          <input type="checkbox" className="ml-auto w-5 h-5" checked={isDark} onChange={toggleTheme} />
        </Row>
        <SelectRow label="Idioma" value={locale} onChange={(v) => v && setLocale(v)} options={[{ value: 'es', label: 'Español' }, { value: 'en', label: 'English' }]} />
      </Group>
      {p ? (
        <>
          <Group title="Bitácora" footer="El viento siempre se muestra en nudos.">
            <SelectRow label="Altura en" value={s.altitudeUnit ?? 'ft'} onChange={(v) => upS({ altitudeUnit: (v || 'ft') as 'ft' | 'm' })}
              options={[{ value: 'ft', label: 'Pies (ft)' }, { value: 'm', label: 'Metros (m)' }]} />
            <SelectRow label="Dron habitual" value={s.defaultDroneId ?? ''} onChange={(v) => upS({ defaultDroneId: v || null })}
              options={[{ value: '', label: 'Ninguno' }, ...drones.filter((d) => !d.retired).map((d) => ({ value: d.id, label: droneLabel(d) }))]} />
            <SelectRow label="Operación habitual" value={s.defaultOperation ?? ''} onChange={(v) => upS({ defaultOperation: v || undefined })}
              options={[{ value: '', label: 'Ninguna' }, ...OPERATION_TYPES.map((o) => ({ value: o.value, label: o.label }))]} />
          </Group>
          <Group title="Avisos de vencimiento">
            <SelectRow label="Avisar" value={String(s.warnDays ?? 30)} onChange={(v) => upS({ warnDays: Number(v) || 30 })}
              options={[15, 30, 60, 90].map((n) => ({ value: String(n), label: `${n} días antes` }))} />
          </Group>
          {msg && <Note tone={msg.tone}>{msg.text}</Note>}
          <Button full onClick={save} disabled={saving || state !== 'live'}>{saving ? 'Guardando…' : 'Guardar configuración'}</Button>
          {stateMessage(state) && <Note tone="warn">{stateMessage(state)}</Note>}
        </>
      ) : (
        <Note tone="warn">{stateMessage(state) ?? 'Cargando…'}</Note>
      )}
    </div>
  );
}
