import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DOMAIN_LABELS,
  Language,
  LANGUAGE_OPTIONS,
  TRANSLATIONS,
  TranslationKey,
} from '../i18n/translations';

export type FontScale = 90 | 100 | 112 | 125;
export type ThemeMode = 'light' | 'dark';

export interface AccessibilitySettings {
  fontScale: FontScale;
  highContrast: boolean;
  readableFont: boolean;
  reduceMotion: boolean;
  strongFocus: boolean;
  readingGuide: boolean;
  grayscale: boolean;
}

export const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  fontScale: 100,
  highContrast: false,
  readableFont: false,
  reduceMotion: false,
  strongFocus: false,
  readingGuide: false,
  grayscale: false,
};

interface StoredPreferences {
  language: Language;
  theme: ThemeMode;
  managerMode: boolean;
  accessibility: AccessibilitySettings;
}

const PREFS_STORAGE_KEY = 'brisafolio_prefs_v1';

function loadPreferences(): StoredPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return {
        language: 'pt-BR',
        theme: 'light',
        managerMode: true,
        accessibility: DEFAULT_ACCESSIBILITY,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
    const validLang: Language =
      parsed.language === 'en' || parsed.language === 'es' || parsed.language === 'pt-BR'
        ? parsed.language
        : 'pt-BR';
    const validTheme: ThemeMode = parsed.theme === 'dark' ? 'dark' : 'light';
    const validManagerMode = parsed.managerMode !== false;
    const acc = parsed.accessibility ?? ({} as Partial<AccessibilitySettings>);
    const validScale: FontScale =
      acc.fontScale === 90 || acc.fontScale === 100 || acc.fontScale === 112 || acc.fontScale === 125
        ? acc.fontScale
        : 100;
    return {
      language: validLang,
      theme: validTheme,
      managerMode: validManagerMode,
      accessibility: {
        fontScale: validScale,
        highContrast: Boolean(acc.highContrast),
        readableFont: Boolean(acc.readableFont),
        reduceMotion: Boolean(acc.reduceMotion),
        strongFocus: Boolean(acc.strongFocus),
        readingGuide: Boolean(acc.readingGuide),
        grayscale: Boolean(acc.grayscale),
      },
    };
  } catch {
    return {
      language: 'pt-BR',
      theme: 'light',
      managerMode: true,
      accessibility: DEFAULT_ACCESSIBILITY,
    };
  }
}

interface PreferencesContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  managerMode: boolean;
  setManagerMode: (enabled: boolean) => void;
  accessibility: AccessibilitySettings;
  updateAccessibility: (patch: Partial<AccessibilitySettings>) => void;
  resetAccessibility: () => void;
  panelOpen: boolean;
  setPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  t: (key: TranslationKey) => string;
  tShift: (shift: string) => string;
  tProjectStatus: (status: string) => string;
  tVacationStatus: (status: string) => string;
  tSystemStatus: (status: string) => string;
  tPriority: (priority: string) => string;
  locale: string;
  announce: (message: string) => void;
  announcement: string;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadPreferences(), []);
  const [language, setLanguageState] = useState<Language>(initial.language);
  const [theme, setThemeState] = useState<ThemeMode>(initial.theme);
  const [managerMode, setManagerModeState] = useState<boolean>(initial.managerMode);
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(initial.accessibility);
  const [panelOpen, setPanelOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  // Persist preferences
  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({
          language,
          theme,
          managerMode,
          accessibility,
        } satisfies StoredPreferences)
      );
    } catch {
      // ignore storage errors
    }
  }, [language, theme, managerMode, accessibility]);

  // Apply language, theme, and accessibility attributes to <html>
  useEffect(() => {
    const html = document.documentElement;
    html.lang = language;
    document.title = TRANSLATIONS[language]['app.title'];

    html.dataset.theme = theme;
    html.classList.toggle('dark', theme === 'dark');

    html.style.fontSize = `${accessibility.fontScale}%`;
    html.dataset.a11yContrast = accessibility.highContrast ? 'high' : 'normal';
    html.dataset.a11yReadable = accessibility.readableFont ? 'true' : 'false';
    html.dataset.a11yMotion = accessibility.reduceMotion ? 'reduce' : 'normal';
    html.dataset.a11yFocus = accessibility.strongFocus ? 'strong' : 'normal';
    html.dataset.a11yGrayscale = accessibility.grayscale ? 'true' : 'false';
  }, [language, theme, accessibility]);

  // Global Alt+A keyboard shortcut for Accessibility panel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        setPanelOpen((prev) => !prev);
      } else if (e.key === 'Escape' && panelOpen) {
        setPanelOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panelOpen]);

  const announce = useCallback((message: string) => {
    setAnnouncement('');
    window.requestAnimationFrame(() => setAnnouncement(message));
  }, []);

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      const opt = LANGUAGE_OPTIONS.find((l) => l.code === lang);
      announce(`${TRANSLATIONS[lang]['a11y.languageChanged']} ${opt?.nativeName ?? lang}`);
    },
    [announce]
  );

  const setTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setThemeState(nextTheme);
      announce(
        TRANSLATIONS[language][
          nextTheme === 'dark' ? 'theme.changedToDark' : 'theme.changedToLight'
        ]
      );
    },
    [announce, language]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [setTheme, theme]);

  const setManagerMode = useCallback(
    (enabled: boolean) => {
      setManagerModeState(enabled);
      announce(enabled ? 'Modo Gestor ativo.' : 'Modo somente consulta ativo.');
    },
    [announce]
  );

  const updateAccessibility = useCallback((patch: Partial<AccessibilitySettings>) => {
    setAccessibility((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetAccessibility = useCallback(() => {
    setAccessibility(DEFAULT_ACCESSIBILITY);
    announce(TRANSLATIONS[language]['a11y.resetDone']);
  }, [announce, language]);

  const t = useCallback(
    (key: TranslationKey): string => TRANSLATIONS[language][key] ?? TRANSLATIONS['pt-BR'][key] ?? key,
    [language]
  );

  const tShift = useCallback(
    (shift: string) => DOMAIN_LABELS[language].shifts[shift] ?? shift,
    [language]
  );
  const tProjectStatus = useCallback(
    (status: string) => DOMAIN_LABELS[language].projectStatuses[status] ?? status,
    [language]
  );
  const tVacationStatus = useCallback(
    (status: string) => DOMAIN_LABELS[language].vacationStatuses[status] ?? status,
    [language]
  );
  const tSystemStatus = useCallback(
    (status: string) => DOMAIN_LABELS[language].systemStatuses[status] ?? status,
    [language]
  );
  const tPriority = useCallback(
    (priority: string) => DOMAIN_LABELS[language].priorities[priority] ?? priority,
    [language]
  );

  const locale = LANGUAGE_OPTIONS.find((l) => l.code === language)?.locale ?? 'pt-BR';

  const value = useMemo<PreferencesContextValue>(
    () => ({
      language,
      setLanguage,
      theme,
      setTheme,
      toggleTheme,
      managerMode,
      setManagerMode,
      accessibility,
      updateAccessibility,
      resetAccessibility,
      panelOpen,
      setPanelOpen,
      t,
      tShift,
      tProjectStatus,
      tVacationStatus,
      tSystemStatus,
      tPriority,
      locale,
      announce,
      announcement,
    }),
    [
      language,
      setLanguage,
      theme,
      setTheme,
      toggleTheme,
      managerMode,
      setManagerMode,
      accessibility,
      updateAccessibility,
      resetAccessibility,
      panelOpen,
      t,
      tShift,
      tProjectStatus,
      tVacationStatus,
      tSystemStatus,
      tPriority,
      locale,
      announce,
      announcement,
    ]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
};

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
}
