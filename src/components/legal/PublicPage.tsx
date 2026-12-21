'use client';
// Frame of the public text pages (terms, privacy, security, demo notice).
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslation } from '@/lib/i18n/useTranslation';

export interface PublicPageTable {
  headers: string[];
  rows: string[][];
}

export interface PublicPageSection {
  id?: string;
  title: string;
  text: string[];
  bullets?: string[];
  callout?: string;
  table?: PublicPageTable;
}

export default function PublicPage({ title, subtitle, updated, sections, children }: {
  title: string;
  subtitle?: string;
  updated?: string;
  sections: PublicPageSection[];
  children?: ReactNode;
}) {
  const { tr, locale, setLocale } = useTranslation();

  const sectionId = (s: PublicPageSection, idx: number) => s.id ?? `section-${idx + 1}`;

  return (
    <main className="flex-1 min-h-0 overflow-y-auto select-text px-5 py-10 flex justify-center items-start" style={{ background: 'var(--z-bg)', color: 'var(--z-text)' }}>
      <article className="w-full max-w-3xl flex flex-col gap-7 pb-12 text-[15px] leading-relaxed">
        <header className="flex flex-col gap-2 pb-4 border-b" style={{ borderColor: 'var(--z-border)' }}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] font-semibold" style={{ color: 'var(--z-cyan)' }}>Zefyrio · NODYT LLC</p>
            <div className="flex gap-1">
              {(['es', 'en', 'pt'] as const).map((l) => (
                <button key={l} type="button" onClick={() => setLocale(l)} aria-pressed={locale === l}
                  className="min-w-[44px] h-11 rounded-xl text-[13px] font-semibold uppercase"
                  style={{ background: locale === l ? 'var(--z-card)' : 'transparent', color: locale === l ? 'var(--z-text)' : 'var(--z-muted)' }}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <h1 className="text-[28px] font-bold leading-tight">{title}</h1>
          {subtitle && <p className="text-[15px]" style={{ color: 'var(--z-muted)' }}>{subtitle}</p>}
          {updated && (
            <p className="text-[13px]" style={{ color: 'var(--z-muted)' }}>
              {tr('Última actualización', 'Last updated', 'Última atualização')}: {updated}
            </p>
          )}
        </header>

        {sections.length >= 4 && (
          <nav
            aria-label={tr('Índice de contenido', 'Table of contents', 'Índice de conteúdo')}
            className="rounded-2xl p-4 border flex flex-col gap-2"
            style={{ background: 'var(--z-card)', borderColor: 'var(--z-border)' }}
          >
            <p className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--z-cyan)' }}>
              {tr('Contenido', 'Contents', 'Conteúdo')}
            </p>
            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[13px] list-none pl-0">
              {sections.map((s, idx) => (
                <li key={sectionId(s, idx)}>
                  <a href={`#${sectionId(s, idx)}`} className="hover:underline" style={{ color: 'var(--z-text)' }}>
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        {sections.map((s, idx) => (
          <section key={sectionId(s, idx)} id={sectionId(s, idx)} className="flex flex-col gap-3 scroll-mt-6">
            <h2 className="text-[18px] font-semibold" style={{ color: 'var(--z-text)' }}>{s.title}</h2>
            {s.callout && (
              <div
                className="rounded-xl p-3.5 border text-[14px]"
                style={{ background: 'var(--z-card)', borderColor: 'var(--z-cyan)', color: 'var(--z-text)' }}
              >
                {s.callout}
              </div>
            )}
            {s.text.map((p, pIdx) => (
              <p key={pIdx}>{p}</p>
            ))}
            {s.bullets && s.bullets.length > 0 && (
              <ul className="list-disc pl-5 flex flex-col gap-1.5">
                {s.bullets.map((b, bIdx) => (
                  <li key={bIdx}>{b}</li>
                ))}
              </ul>
            )}
            {s.table && (
              <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--z-border)' }}>
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr style={{ background: 'var(--z-card)', borderBottom: '1px solid var(--z-border)' }}>
                      {s.table.headers.map((h, hIdx) => (
                        <th key={hIdx} className="px-3.5 py-2.5 font-semibold" style={{ color: 'var(--z-text)' }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {s.table.rows.map((row, rIdx) => (
                      <tr key={rIdx} style={{ borderTop: rIdx > 0 ? '1px solid var(--z-border)' : undefined }}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3.5 py-2.5 align-top" style={{ color: cIdx === 0 ? 'var(--z-text)' : 'var(--z-muted)' }}>
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}

        {children}

        <footer className="flex flex-col gap-2 text-[13px] pt-4 border-t" style={{ color: 'var(--z-muted)', borderColor: 'var(--z-border)' }}>
          <nav className="flex flex-wrap gap-x-4 gap-y-2 underline">
            <Link href="/terminos">{tr('Términos', 'Terms', 'Termos')}</Link>
            <Link href="/privacidad">{tr('Privacidad', 'Privacy', 'Privacidade')}</Link>
            <Link href="/seguridad">{tr('Seguridad', 'Security', 'Segurança')}</Link>
            <Link href="/cuenta/eliminar">{tr('Eliminar mi cuenta', 'Delete my account', 'Excluir minha conta')}</Link>
            <Link href="/login">{tr('Iniciar sesión', 'Sign in', 'Entrar')}</Link>
          </nav>
          <p>NODYT LLC · Florida Limited Liability Company · L26000441736 · 7901 4th St N, Ste 300, St. Petersburg, FL 33702, USA · contact@nodyt.com</p>
        </footer>
      </article>
    </main>
  );
}
