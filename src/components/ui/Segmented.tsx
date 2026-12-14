"use client";
// Segmented — iOS-style segmented control to switch views inside one tab.

interface SegmentedProps<T extends string> {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}

export default function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <div className="flex p-1 rounded-[12px] shrink-0" style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            onClick={() => onChange(o.id)}
            className="flex-1 py-1.5 rounded-[9px] text-[13px] font-medium transition"
            style={{
              background: active ? 'var(--z-surface)' : 'transparent',
              color: active ? 'var(--z-text)' : 'var(--z-muted)',
              boxShadow: active ? '0 1px 4px rgba(0,0,0,0.15)' : 'none',
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
