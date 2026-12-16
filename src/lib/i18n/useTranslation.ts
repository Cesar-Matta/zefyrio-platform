// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO i18n — Translation hook (ES / EN / PT-BR)
// Uses Zustand for locale state with localStorage persistence.
// ═══════════════════════════════════════════════════════════════════

import { useEffect, useLayoutEffect } from 'react';
import { useStore, type Locale } from '@/store/useStore';
import en, { type TranslationKey } from './locales/en';
import es from './locales/es';
import pt from './locales/pt';

export type { Locale };

const locales: Record<Locale, Record<string, string>> = { en, es, pt };
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

let hydrated = false;

/**
 * Translation hook — returns `t(key)`, inline trilingual `tr(es, en, pt?)`,
 * `locale`, `isEn`, `isPt`, and `setLocale`.
 */
export function useTranslation() {
  const locale = useStore((s) => s.locale);
  const setLocale = useStore((s) => s.setLocale);

  useIsoLayoutEffect(() => {
    if (hydrated || typeof window === 'undefined') return;
    hydrated = true;
    try {
      const saved = window.localStorage.getItem('zefyrio_locale_v1');
      if (saved === 'en' || saved === 'es' || saved === 'pt') {
        if (saved !== locale) setLocale(saved);
        document.documentElement.lang = saved === 'pt' ? 'pt-BR' : saved;
      } else {
        const nav = (window.navigator.language || '').toLowerCase();
        const detected: Locale = nav.startsWith('en') ? 'en' : nav.startsWith('pt') ? 'pt' : 'es';
        if (detected !== locale) setLocale(detected);
        document.documentElement.lang = detected === 'pt' ? 'pt-BR' : detected;
      }
    } catch {}
  }, [locale, setLocale]);

  const isEn = locale === 'en';
  const isPt = locale === 'pt';

  const t = (key: TranslationKey): string => {
    return locales[locale]?.[key] ?? locales.es[key] ?? locales.en[key] ?? key;
  };

  const tr = (esText: string, enText: string, ptText?: string): string => {
    if (locale === 'en') return enText;
    if (locale === 'pt') return ptText ?? esText;
    return esText;
  };

  return { t, tr, locale, isEn, isPt, setLocale };
}

/**
 * Non-hook translation for use outside React components (e.g. in API logic)
 */
export function translate(key: TranslationKey, locale: Locale = 'es'): string {
  return locales[locale]?.[key] ?? locales.es[key] ?? locales.en[key] ?? key;
}
