"use client";

import { useEffect, useState } from 'react';
import { Megaphone, Plus, Trash2, Power } from 'lucide-react';
import type { AdminAnnouncementItem, AnnouncementTone } from '@/lib/admin/types';
import { fmtDateTime } from './formatters';

interface Props {
  refreshKey: number;
  onNotify: (tone: 'ok' | 'error', text: string) => void;
  onRefreshAll: () => void;
}

export default function AnnouncementsTab({ refreshKey, onNotify, onRefreshAll }: Props) {
  const [loading, setLoading] = useState(true);
  const [tableReady, setTableReady] = useState(true);
  const [items, setItems] = useState<AdminAnnouncementItem[]>([]);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tone, setTone] = useState<AnnouncementTone>('info');
  const [endsAt, setEndsAt] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('/api/admin/announcements', { cache: 'no-store' })
      .then(async (r) => ({ ok: r.ok, data: await r.json() }))
      .then(({ ok, data }) => {
        if (!alive) return;
        if (!ok) {
          onNotify('error', data.error || 'No se pudieron cargar los comunicados.');
          setLoading(false);
          return;
        }
        setTableReady(data.tableReady !== false);
        setItems(data.announcements ?? []);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setLoading(false);
      });
    return () => { alive = false; };
  }, [refreshKey, onNotify]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          tone,
          active,
          endsAt: endsAt ? new Date(`${endsAt}T23:59:59Z`).toISOString() : null,
        }),
      });
      const data = await res.json() as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        onNotify('error', data.error || 'No se pudo crear el comunicado.');
      } else {
        onNotify('ok', data.message || 'Comunicado publicado.');
        setTitle('');
        setBody('');
        setEndsAt('');
        onRefreshAll();
      }
    } catch {
      onNotify('error', 'Error de red.');
    } finally {
      setSaving(false);
    }
  };

  const toggleItem = async (id: string, nextActive: boolean) => {
    const res = await fetch('/api/admin/announcements', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, active: nextActive }),
    });
    if (res.ok) {
      onNotify('ok', nextActive ? 'Comunicado activado.' : 'Comunicado pausado.');
      onRefreshAll();
    }
  };

  const deleteItem = async (id: string) => {
    if (!window.confirm('¿Eliminar este comunicado?')) return;
    const res = await fetch(`/api/admin/announcements?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      onNotify('ok', 'Comunicado eliminado.');
      onRefreshAll();
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="rounded-[22px] p-4 flex flex-col gap-3"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
      >
        <div className="flex items-center gap-2 text-[13px] font-bold">
          <Megaphone className="w-4 h-4" style={{ color: 'var(--z-cyan)' }} />
          Nuevo comunicado global (visible para pilotos en la app)
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título corto (ej. Nueva versión de mapas)"
            className="sm:col-span-2 h-9 rounded-xl px-3 text-[12px] outline-none"
            style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          />
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value as AnnouncementTone)}
            className="h-9 rounded-xl px-2.5 text-[12px] outline-none"
            style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
          >
            <option value="info">Tipo: Informativo</option>
            <option value="success">Tipo: Novedad / Promo</option>
            <option value="warning">Tipo: Mantenimiento / Alerta</option>
          </select>
        </div>

        <textarea
          rows={2}
          required
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Mensaje claro para todos los pilotos…"
          className="w-full rounded-xl p-2.5 text-[12px] outline-none resize-none"
          style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 flex-wrap text-[12px]">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
              <span>Activar inmediatamente</span>
            </label>
            <label className="flex items-center gap-1.5">
              <span style={{ color: 'var(--z-muted)' }}>Hasta:</span>
              <input
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="h-8 rounded-lg px-2 text-[11px] outline-none"
                style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)', color: 'var(--z-text)' }}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-4 h-9 rounded-xl text-[12px] font-semibold text-white inline-flex items-center gap-1.5"
            style={{ background: 'var(--z-cyan)' }}
          >
            <Plus className="w-4 h-4" /> {saving ? 'Guardando…' : 'Publicar'}
          </button>
        </div>
      </form>

      {!tableReady ? (
        <div className="rounded-[22px] p-6 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          Aplica la migración <code className="font-data">0009_superadmin_platform.sql</code> para activar comunicados globales.
        </div>
      ) : loading ? (
        <div className="rounded-[22px] p-6 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          Cargando comunicados…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[22px] p-6 text-center text-[13px]" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', color: 'var(--z-muted)' }}>
          No hay comunicados creados aún.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((a) => (
            <div
              key={a.id}
              className="rounded-[20px] p-3.5 flex items-start justify-between gap-3"
              style={{
                background: 'var(--z-card)',
                border: `1px solid ${a.active ? 'var(--color-system-green)' : 'var(--z-border)'}`,
              }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ background: a.active ? 'var(--color-system-green)' : 'var(--z-muted)' }}
                  />
                  <p className="text-[13px] font-bold">{a.title}</p>
                </div>
                <p className="text-[12px] mt-1" style={{ color: 'var(--z-text)' }}>{a.body}</p>
                <p className="text-[10px] font-data mt-1" style={{ color: 'var(--z-muted)' }}>
                  Creado: {fmtDateTime(a.createdAt)} {a.endsAt ? `· Vence: ${fmtDateTime(a.endsAt)}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void toggleItem(a.id, !a.active)}
                  className="px-2.5 h-8 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1"
                  style={{ background: 'var(--z-surface)', border: '1px solid var(--z-border)' }}
                >
                  <Power className="w-3.5 h-3.5" /> {a.active ? 'Pausar' : 'Activar'}
                </button>
                <button
                  type="button"
                  onClick={() => void deleteItem(a.id)}
                  className="w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{ background: 'rgba(255,59,48,0.14)', color: 'var(--color-system-red)' }}
                  aria-label="Eliminar comunicado"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
