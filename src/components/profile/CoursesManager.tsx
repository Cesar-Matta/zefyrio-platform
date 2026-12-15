"use client";
// CoursesManager — Manage RPAS courses & specializations + 1-tap Pilot CV PDF export.

import { useEffect, useMemo, useState } from 'react';
import { GraduationCap, Plus, Trash2, Printer } from 'lucide-react';
import { usePilotData, usePilotSettings, patchPilotData } from './usePilotData';
import { saveProfile, signedUrls } from '@/lib/api/pilot';
import { COURSE_CATEGORIES, printPilotCvPdf, type PilotCourse } from '@/lib/courses';
import { loadCachedSessions } from '@/lib/api/sessions';
import { computePassport } from '@/lib/passport';
import { Group, SelectRow, TextRow, TextArea, Button } from '@/components/ui/Form';

export default function CoursesManager() {
  const { profile, documents, drones, profileState, state } = usePilotData();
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
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const photoPath = profile?.photo_path ?? null;
  useEffect(() => {
    if (!photoPath || state !== 'live') return;
    let alive = true;
    signedUrls([photoPath])
      .then((u) => { if (alive && u[photoPath]) setAvatarUrl(u[photoPath]); })
      .catch(() => {});
    return () => { alive = false; };
  }, [photoPath, state]);

  const passport = useMemo(
    () => computePassport(loadCachedSessions(), profile?.prior_hours ?? 0),
    [profile?.prior_hours],
  );

  const persist = (nextCourses: PilotCourse[]) => {
    const nextSettings = { ...settings, courses: nextCourses };
    patchPilotData({ localSettings: nextSettings });
    if (profile && profileState === 'live') {
      void saveProfile({ ...profile, settings: nextSettings }).then((res) => {
        if (res.data) patchPilotData({ profile: res.data });
      }).catch(() => {});
    }
  };

  const addCourse = () => {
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
    persist([item, ...courses]);
    setTitle('');
    setInstitution('');
    setHours('');
    setCompletedOn('');
    setCertNum('');
    setNotes('');
    setAdding(false);
  };

  const removeCourse = (id: string) => {
    if (!window.confirm('¿Eliminar este curso de tu hoja de vida?')) return;
    persist(courses.filter((c) => c.id !== id));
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
                {courses.length} {courses.length === 1 ? 'curso registrado' : 'cursos registrados'}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
                Se combinan con tus horas, drones y licencias en tu Hoja de Vida PDF
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="flex items-center gap-1 px-3 h-9 rounded-full text-[12px] font-semibold text-white shrink-0"
            style={{ background: 'var(--z-cyan)' }}
          >
            <Plus className="w-4 h-4" /> Curso
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCv}
          className="w-full h-10 rounded-xl text-[13px] font-bold text-white flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
          style={{ background: 'linear-gradient(135deg, #0A84FF 0%, #0369a1 100%)' }}
        >
          <Printer className="w-4 h-4" /> Exportar Hoja de Vida RPAS (PDF)
        </button>
      </div>

      {/* Add course form */}
      {adding && (
        <Group title="Agregar curso o especialización">
          <SelectRow
            label="Especialidad"
            value={category}
            onChange={(v) => setCategory(v || COURSE_CATEGORIES[0])}
            options={COURSE_CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
          <TextRow label="Nombre del curso" value={title} onChange={setTitle} placeholder="Ej. Fotogrametría con Pix4D" />
          <TextRow label="Institución" value={institution} onChange={setInstitution} placeholder="Ej. Academia Aérea / DJI Academy" />
          <TextRow label="Intensidad (h)" type="number" inputMode="numeric" value={hours} onChange={setHours} placeholder="Ej. 40" />
          <TextRow label="Fecha" type="date" value={completedOn} onChange={setCompletedOn} />
          <TextRow label="N.º certificado" value={certNum} onChange={setCertNum} placeholder="Opcional" />
          <TextArea value={notes} onChange={setNotes} placeholder="Notas o habilidades adquiridas (opcional)" rows={2} />
          <div className="flex gap-2 p-3">
            <Button tone="plain" onClick={() => setAdding(false)}>Cancelar</Button>
            <div className="flex-1">
              <Button full onClick={addCourse}>Guardar curso</Button>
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
            Agrega tus cursos de fotogrametría, termografía, LiDAR, HSE, vuelo nocturno o agricultura para generar tu Hoja de Vida RPAS automática.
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
              <button
                type="button"
                onClick={() => removeCourse(c.id)}
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ background: 'rgba(255,59,48,0.1)', color: 'var(--color-system-red)' }}
                aria-label={`Eliminar curso ${c.title}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
