// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO i18n — Translation hook (ES / EN)
// Uses Zustand for locale state with localStorage persistence.
// ═══════════════════════════════════════════════════════════════════

import { useEffect } from 'react';
import { useStore } from '@/store/useStore';
import en, { type TranslationKey } from './locales/en';
import es from './locales/es';

export type Locale = 'en' | 'es';

const locales: Record<Locale, Record<string, string>> = { en, es };

let hydrated = false;

/**
 * Translation hook — returns `t(key)`, inline bilingual `tr(es, en)`,
 * `locale`, `isEn`, and `setLocale`.
 */
export function useTranslation() {
  const locale = useStore((s) => s.locale);
  const setLocale = useStore((s) => s.setLocale);

  useEffect(() => {
    if (hydrated || typeof window === 'undefined') return;
    hydrated = true;
    try {
      const saved = window.localStorage.getItem('zefyrio_locale_v1');
      if (saved === 'en' || saved === 'es') {
        if (saved !== locale) setLocale(saved);
        document.documentElement.lang = saved;
      }
    } catch {}
  }, [locale, setLocale]);

  const isEn = locale === 'en';

  const t = (key: TranslationKey): string => {
    return locales[locale]?.[key] ?? locales.en[key] ?? key;
  };

  const tr = (esText: string, enText: string): string => (isEn ? enText : esText);

  return { t, tr, locale, isEn, setLocale };
}

/**
 * Non-hook translation for use outside React components (e.g. in API logic)
 */
export function translate(key: TranslationKey, locale: Locale = 'es'): string {
  return locales[locale]?.[key] ?? locales.en[key] ?? key;
}
