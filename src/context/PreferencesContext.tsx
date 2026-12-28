import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Locale = 'pt' | 'en' | 'es';
export type ThemeMode = 'light' | 'dark';

export interface A11yPrefs {
  fontScale: number; // 100, 112, 125
  highContrast: boolean;
  readableFont: boolean;
  reducedMotion: boolean;
  strongFocus: boolean;
  grayscale: boolean;
}

interface PreferencesContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  locale: Locale;
  setLocale: (loc: Locale) => void;
  a11y: A11yPrefs;
  updateA11y: (patch: Partial<A11yPrefs>) => void;
  resetA11y: () => void;
  a11yOpen: boolean;
  setA11yOpen: (open: boolean) => void;
  t: (pt: string, en: string, es: string) => string;
}

const DEFAULT_A11Y: A11yPrefs = {
  fontScale: 100,
  highContrast: false,
  readableFont: false,
  reducedMotion: false,
  strongFocus: false,
  grayscale: false,
};

const STORAGE_KEY = 'brisafolio_ui_prefs_v1';

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [locale, setLocale] = useState<Locale>('pt');
  const [a11y, setA11y] = useState<A11yPrefs>(DEFAULT_A11Y);
  const [a11yOpen, setA11yOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { theme?: ThemeMode; locale?: Locale; a11y?: Partial<A11yPrefs> };
        if (parsed.theme === 'dark' || parsed.theme === 'light') setTheme(parsed.theme);
        if (parsed.locale === 'pt' || parsed.locale === 'en' || parsed.locale === 'es') setLocale(parsed.locale);
        if (parsed.a11y) setA11y({ ...DEFAULT_A11Y, ...parsed.a11y });
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme, locale, a11y }));
    } catch {
      // ignore storage errors
    }
    const html = document.documentElement;
    html.classList.toggle('dark', theme === 'dark');
    html.lang = locale === 'pt' ? 'pt-BR' : locale;
    html.style.fontSize = `${a11y.fontScale}%`;
    html.setAttribute('data-a11y-contrast', a11y.highContrast ? 'high' : 'normal');
    html.setAttribute('data-a11y-readable', a11y.readableFont ? 'true' : 'false');
    html.setAttribute('data-a11y-motion', a11y.reducedMotion ? 'reduce' : 'normal');
    html.setAttribute('data-a11y-focus', a11y.strongFocus ? 'strong' : 'normal');
    html.setAttribute('data-a11y-grayscale', a11y.grayscale ? 'true' : 'false');
  }, [theme, locale, a11y]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setA11yOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const value: PreferencesContextValue = {
    theme,
    toggleTheme: () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
    locale,
    setLocale,
    a11y,
    updateA11y: (patch) => setA11y((prev) => ({ ...prev, ...patch })),
    resetA11y: () => setA11y(DEFAULT_A11Y),
    a11yOpen,
    setA11yOpen,
    t: (pt, en, es) => (locale === 'en' ? en : locale === 'es' ? es : pt),
  };

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
