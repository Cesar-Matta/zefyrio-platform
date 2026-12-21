"use client";
// CoursesManager — Manage RPAS courses & specializations + 1-tap Pilot CV PDF export.

import { useEffect, useMemo, useState } from 'react';
import { GraduationCap, Plus, Printer } from 'lucide-react';
import { usePilotData, usePilotSettings, savePilotSettings } from './usePilotData';
import ConfirmDelete from '@/components/ui/ConfirmDelete';
import { toast } from '@/lib/toast';
import { createClient } from '@/lib/supabase/client';
import { signedUrls } from '@/lib/api/pilot';
import { COURSE_CATEGORIES, localizeCourseCategory, printPilotCvPdf, type PilotCourse } from '@/lib/courses';
import { loadCachedSessions } from '@/lib/api/sessions';
import { computePassport } from '@/lib/passport';
import { Group, SelectRow, TextRow, TextArea, Button } from '@/components/ui/Form';
import { useTranslation } from '@/lib/i18n/useTranslation';

export default function CoursesManager() {
  const { tr, locale } = useTranslation();
  const { profile, documents, drones, state } = usePilotData();
  const settings = usePilotSettings();
  const courses: PilotCourse[] = settings.courses ?? [];

  const [adding, setAdding] = useState(false);
  const [category, setCategory] = useState<string>(COURSE_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [institution, setInstitution] = useState('');
  const [hours, setHours] = useState('');
  const [completedOn, setCompletedOn] = useState('');
  const [certNum, setCertNum] = useState('');
  const [notes, setNotes] = useState('');
  const [ownAvatarUrl, setOwnAvatarUrl] = useState<string | null>(null);
  const [authAvatarUrl, setAuthAvatarUrl] = useState<string | null>(null);

  const photoPath = profile?.photo_path ?? null;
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
      .then((u) => { if (alive && u[photoPath]) setOwnAvatarUrl(u[photoPath]); })
      .catch(() => {});
    return () => { alive = false; };
  }, [photoPath, state]);

  const avatarUrl = (photoPath ? ownAvatarUrl : null) || authAvatarUrl;

  const passport = useMemo(
    () => computePassport(loadCachedSessions(), profile?.prior_hours ?? 0),
    [profile?.prior_hours],
  );

  const [saving, setSaving] = useState(false);
  const addCourse = async () => {
    if (saving) return;
    const item: PilotCourse = {
      id: crypto.randomUUID(),
      category,
      title: title.trim() || category,
      institution: institution.trim() || 'Formación RPAS',
      hours: hours.trim() ? Math.max(1, Math.round(Number(hours) || 0)) : null,
      completedOn: completedOn.trim() || null,
      certificateNumber: certNum.trim() || null,
      notes: notes.trim() || null,
    };
    setSaving(true);
    const ok = await savePilotSettings({ courses: [item, ...courses] });
    setSaving(false);
    if (!ok) {
      toast(tr('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.', 'Could not save. Check your connection and try again.', 'Não foi possível salvar. Verifique sua conexão e tente novamente.'), 'error');
      return;
    }
    toast(tr('Curso guardado.', 'Course saved.', 'Curso salvo.'));
    setTitle('');
    setInstitution('');
    setHours('');
    setCompletedOn('');
    setCertNum('');
    setNotes('');
    setAdding(false);
  };

  const handleExportCv = () => {
    printPilotCvPdf({
      profile,
      avatarUrl,
      totalSeconds: passport.totalSeconds,
      totalFlights: passport.totalFlights,
      places: passport.places,
      drones,
      documents,
      courses,
      locale,
    });
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Pilot CV Hero Export Card */}
      <div
        className="rounded-[22px] p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'var(--z-surface)', color: 'var(--z-cyan)' }}>
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-bold truncate" style={{ color: 'var(--z-text)' }}>
                {courses.length} {courses.length === 1 ? tr('curso registrado', 'course registered', 'curso registrado') : tr('cursos registrados', 'courses registered', 'cursos registrados')}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
                {tr('Se combinan con tus horas, drones y licencias en tu Hoja de Vida PDF', 'Combined with your hours, drones & licenses in your PDF Resume', 'Combinados com suas horas, drones e licenças no seu Currículo PDF')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="flex items-center gap-1 px-3 h-9 rounded-full text-[12px] font-semibold text-white shrink-0"
            style={{ background: 'var(--z-cyan)' }}
          >
            <Plus className="w-4 h-4" /> {tr('Curso', 'Course', 'Curso')}
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCv}
          className="w-full h-10 rounded-xl text-[13px] font-bold text-white flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
          style={{ background: 'linear-gradient(135deg, #0A84FF 0%, #0369a1 100%)' }}
        >
          <Printer className="w-4 h-4" /> {tr('Exportar Hoja de Vida RPAS (PDF)', 'Export RPAS Pilot Resume (PDF)', 'Exportar Currículo RPAS (PDF)')}
        </button>
      </div>

      {/* Add course form */}
      {adding && (
        <Group title={tr('Agregar curso o especialización', 'Add course or specialization', 'Adicionar curso ou especialização')}>
          <SelectRow
            label={tr('Especialidad', 'Specialty', 'Especialidade')}
            value={category}
            onChange={(v) => setCategory(v || COURSE_CATEGORIES[0])}
            options={COURSE_CATEGORIES.map((c) => ({ value: c, label: localizeCourseCategory(c, locale) }))}
          />
          <TextRow label={tr('Nombre del curso', 'Course name', 'Nome do curso')} value={title} onChange={setTitle} placeholder={tr('Ej. Fotogrametría con Pix4D', 'e.g. Photogrammetry with Pix4D', 'Ex: Fotogrametria com Pix4D')} />
          <TextRow label={tr('Institución', 'Institution', 'Instituição')} value={institution} onChange={setInstitution} placeholder={tr('Ej. Academia Aérea / DJI Academy', 'e.g. DJI Academy', 'Ex: Academia Aérea / DJI Academy')} />
          <TextRow label={tr('Intensidad (h)', 'Duration (h)', 'Carga horária (h)')} type="number" inputMode="numeric" value={hours} onChange={setHours} placeholder="40" />
          <TextRow label={tr('Fecha', 'Date', 'Data')} type="date" value={completedOn} onChange={setCompletedOn} />
          <TextRow label={tr('N.º certificado', 'Certificate #', 'N.º certificado')} value={certNum} onChange={setCertNum} placeholder={tr('Opcional', 'Optional', 'Opcional')} />
          <TextArea value={notes} onChange={setNotes} placeholder={tr('Notas o habilidades adquiridas (opcional)', 'Notes or skills acquired (optional)', 'Notas ou habilidades adquiridas (opcional)')} rows={2} />
          <div className="flex gap-2 p-3">
            <Button tone="plain" onClick={() => setAdding(false)}>{tr('Cancelar', 'Cancel', 'Cancelar')}</Button>
            <div className="flex-1">
              <Button full disabled={saving} onClick={addCourse}>{saving ? tr('Guardando…', 'Saving…', 'Salvando…') : tr('Guardar curso', 'Save course', 'Salvar curso')}</Button>
            </div>
          </div>
        </Group>
      )}

      {/* Courses List */}
      {courses.length === 0 && !adding ? (
        <div
          className="rounded-[22px] p-6 text-center flex flex-col items-center gap-2"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <GraduationCap className="w-8 h-8" style={{ color: 'var(--z-muted)' }} />
          <p className="text-[13px]" style={{ color: 'var(--z-muted)' }}>
            {tr(
              'Agrega tus cursos de fotogrametría, termografía, LiDAR, HSE, vuelo nocturno o agricultura para generar tu Hoja de Vida RPAS automática.',
              'Add your photogrammetry, thermal, LiDAR, HSE, night flight or agriculture courses to generate your automatic RPAS Pilot Resume.',
              'Adicione seus cursos de fotogrametria, termografia, LiDAR, HSE, voo noturno ou agricultura para gerar seu Currículo RPAS automático.'
            )}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {courses.map((c) => (
            <div
              key={c.id}
              className="rounded-[22px] p-4 flex items-start justify-between gap-2"
              style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
            >
              <div className="min-w-0">
                <p className="text-[15px] font-bold leading-snug" style={{ color: 'var(--z-text)' }}>{c.title}</p>
                <p className="text-[12px] mt-0.5" style={{ color: 'var(--z-cyan)' }}>{c.institution}</p>
                <p className="text-[11px] font-data mt-0.5" style={{ color: 'var(--z-muted)' }}>
                  {[c.category !== c.title ? c.category : null, c.hours ? `${c.hours} h` : null, c.completedOn || null, c.certificateNumber ? `Cert. ${c.certificateNumber}` : null].filter(Boolean).join(' · ')}
                </p>
                {c.notes && <p className="text-[12px] mt-1" style={{ color: 'var(--z-text)' }}>{c.notes}</p>}
              </div>
              <ConfirmDelete
                label={`${tr('Eliminar curso', 'Delete course', 'Excluir curso')} ${c.title}`}
                question={tr(`¿Eliminar el curso «${c.title}» de tu hoja de vida?`, `Delete the course “${c.title}” from your resume?`, `Excluir o curso «${c.title}» do seu currículo?`)}
                onDelete={() => savePilotSettings({ courses: courses.filter((x) => x.id !== c.id) })}
                done={tr('Curso eliminado.', 'Course deleted.', 'Curso excluído.')}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
