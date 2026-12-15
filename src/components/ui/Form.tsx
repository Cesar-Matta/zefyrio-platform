"use client";
// Form pieces in the style of iOS Settings: grouped rows with the label on the
// left and the value on the right. Used by the flight form and the pilot profile.

import type { ReactNode } from 'react';

export function Group({ title, footer, children }: { title?: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      {title && (
        <h3 className="px-3 text-[12px] font-medium uppercase tracking-wide" style={{ color: 'var(--z-muted)' }}>{title}</h3>
      )}
      <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
        {children}
      </div>
      {footer && <p className="px-3 text-[11px] leading-snug" style={{ color: 'var(--z-muted)' }}>{footer}</p>}
    </section>
  );
}

const rowCls = 'flex items-center gap-3 px-3.5 min-h-[44px] border-b last:border-b-0';
const inputCls = 'flex-1 min-w-0 bg-transparent text-right text-[15px] outline-none py-2.5 placeholder:opacity-50';

export function Row({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className={rowCls} style={{ borderColor: 'var(--z-border)' }}>
      <span className="shrink-0 text-[15px]" style={{ color: 'var(--z-text)' }}>
        {label}
        {hint && <span className="block text-[11px]" style={{ color: 'var(--z-muted)' }}>{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export function CheckRow({ label, checked, onChange, hint }: {
  label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string;
}) {
  return (
    <Row label={label} hint={hint}>
      <input type="checkbox" className="ml-auto w-5 h-5 accent-[var(--z-cyan)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </Row>
  );
}

export function TextRow({ label, value, onChange, placeholder, type = 'text', inputMode, hint, maxLength = 200 }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string;
  type?: 'text' | 'tel' | 'date' | 'datetime-local' | 'number'; inputMode?: 'decimal' | 'numeric' | 'text' | 'tel';
  hint?: string; maxLength?: number;
}) {
  return (
    <Row label={label} hint={hint}>
      <input
        className={inputCls}
        style={{ color: 'var(--z-text)' }}
        type={type}
        step={type === 'datetime-local' ? 1 : undefined}
        inputMode={inputMode}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
      />
    </Row>
  );
}

export function SelectRow<T extends string>({ label, value, onChange, options, hint }: {
  label: string; value: T | ''; onChange: (v: T | '') => void; options: { value: T | ''; label: string }[]; hint?: string;
}) {
  return (
    <Row label={label} hint={hint}>
      <select
        className={`${inputCls} appearance-none cursor-pointer`}
        style={{ color: 'var(--z-text)', direction: 'rtl' }}
        value={value}
        onChange={(e) => onChange(e.target.value as T | '')}
      >
        {options.map((o) => <option key={o.value} value={o.value} style={{ direction: 'ltr' }}>{o.label}</option>)}
      </select>
    </Row>
  );
}

export function TextArea({ value, onChange, placeholder, rows = 3 }: {
  value: string; onChange: (v: string) => void; placeholder?: string; rows?: number;
}) {
  return (
    <textarea
      className="w-full bg-transparent text-[15px] outline-none px-3.5 py-3 resize-none placeholder:opacity-50"
      style={{ color: 'var(--z-text)' }}
      rows={rows}
      maxLength={4000}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function Button({ children, onClick, tone = 'primary', disabled, full, type = 'button' }: {
  children: ReactNode; onClick?: () => void; tone?: 'primary' | 'plain' | 'danger'; disabled?: boolean; full?: boolean; type?: 'button' | 'submit';
}) {
  const bg = tone === 'primary' ? 'var(--color-system-blue, #0A84FF)' : tone === 'danger' ? 'rgba(255,59,48,0.12)' : 'var(--z-card)';
  const color = tone === 'primary' ? '#fff' : tone === 'danger' ? 'var(--color-system-red)' : 'var(--z-text)';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${full ? 'w-full' : ''} flex items-center justify-center gap-1.5 px-4 h-11 rounded-xl text-[15px] font-semibold transition active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer`}
      style={{ background: bg, color, border: tone === 'plain' ? '1px solid var(--z-border)' : 'none' }}
    >
      {children}
    </button>
  );
}

/** A plain note under a form, for saving state or a missing setup. */
export function Note({ tone = 'muted', children }: { tone?: 'muted' | 'warn' | 'ok' | 'error'; children: ReactNode }) {
  const color = tone === 'warn' ? 'var(--color-system-orange)' : tone === 'ok' ? 'var(--color-system-green)' : tone === 'error' ? 'var(--color-system-red)' : 'var(--z-muted)';
  return <p className="text-[12px] leading-snug px-1" style={{ color }}>{children}</p>;
}
