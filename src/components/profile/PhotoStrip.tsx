"use client";
// Thumbnails of private files (photos or PDFs) with add and remove. Files live
// in the pilot's private folder; the links shown here last one hour.

import { useEffect, useRef, useState } from 'react';
import { Camera, FileText, Loader2, X } from 'lucide-react';
import { signedUrls, uploadFile } from '@/lib/api/pilot';
import { useTranslation } from '@/lib/i18n/useTranslation';

export default function PhotoStrip({ paths, onChange, folder, max = 6, label, allowPdf = false, disabled }: {
  paths: string[];
  onChange: (paths: string[]) => void;
  folder: 'profile' | 'drones' | 'documents' | 'missions';
  max?: number;
  label?: string;
  allowPdf?: boolean;
  disabled?: boolean;
}) {
  const { tr } = useTranslation();
  const effectiveLabel = label ?? tr('Agregar foto', 'Add photo', 'Adicionar foto');
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const key = paths.join('|');

  useEffect(() => {
    let alive = true;
    const missing = paths.filter((p) => !urls[p]);
    if (!missing.length) return;
    signedUrls(missing).then((u) => { if (alive) setUrls((prev) => ({ ...prev, ...u })); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const onPick = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    const added: string[] = [];
    const selected = Array.from(files).slice(0, Math.max(0, max - paths.length));
    for (const [index, f] of selected.entries()) {
      setProgress({ current: index + 1, total: selected.length });
      const res = await uploadFile(folder, f);
      if (res.path) added.push(res.path);
      else { setError(res.error ?? tr('No se pudo subir el archivo.', 'Could not upload file.', 'Não foi possível enviar o arquivo.')); break; }
    }
    if (added.length) onChange([...paths, ...added]);
    setBusy(false);
    if (input.current) input.current.value = '';
  };

  return (
    <div className="flex flex-col gap-2 px-3.5 py-3">
      {busy && <p role="status" className="text-xs text-[var(--z-muted)]">{tr(`Subiendo archivo ${progress.current} de ${progress.total}. Los archivos grandes pueden tardar hasta 90 segundos; si falla podrás reintentar.`, `Uploading file ${progress.current} of ${progress.total}. Large files may take up to 90 seconds; you can retry if it fails.`, `Enviando arquivo ${progress.current} de ${progress.total}. Arquivos grandes podem levar até 90 segundos; se falhar, você poderá tentar novamente.`)}</p>}
      <div className="flex gap-2 overflow-x-auto">
        {paths.map((p) => {
          const isPdf = p.toLowerCase().endsWith('.pdf');
          return (
            <div key={p} className="relative shrink-0 w-20 h-20 rounded-xl overflow-hidden" style={{ background: 'var(--z-surface)' }}>
              {isPdf ? (
                <a href={urls[p]} target="_blank" rel="noreferrer" className="w-full h-full flex flex-col items-center justify-center gap-1">
                  <FileText className="w-6 h-6" style={{ color: 'var(--z-muted)' }} />
                  <span className="text-[10px]" style={{ color: 'var(--z-muted)' }}>PDF</span>
                </a>
              ) : urls[p] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={urls[p]} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--z-muted)' }} />
                </div>
              )}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => onChange(paths.filter((x) => x !== p))}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center"
                  style={{ background: 'rgba(0,0,0,0.6)' }}
                  aria-label={tr('Quitar', 'Remove', 'Remover')}
                >
                  <X className="w-3 h-3 text-white" />
                </button>
              )}
            </div>
          );
        })}
        {!disabled && paths.length < max && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className="shrink-0 w-20 h-20 rounded-xl flex flex-col items-center justify-center gap-1 text-[10px] text-center px-1"
            style={{ border: '1px dashed var(--z-border)', color: 'var(--z-muted)' }}
          >
            {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}
            {busy ? tr('Subiendo', 'Uploading', 'Enviando') : effectiveLabel}
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={allowPdf ? 'image/*,application/pdf' : 'image/*'}
        multiple={max > 1}
        className="hidden"
        onChange={(e) => onPick(e.target.files)}
      />
      {error && <p className="text-[12px]" style={{ color: 'var(--color-system-red)' }}>{error}</p>}
    </div>
  );
}
