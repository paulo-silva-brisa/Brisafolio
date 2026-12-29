import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DOMAIN_LABELS,
  Language,
  LANGUAGE_OPTIONS,
  TRANSLATIONS,
  TranslationKey,
} from '../i18n/translations';

export type FontScale = 90 | 100 | 112 | 125;
export type VoiceRate = 0.8 | 1 | 1.25 | 1.5;
export type ThemeMode = 'light' | 'dark';

export interface AccessibilitySettings {
  fontScale: FontScale;
  highContrast: boolean;
  readableFont: boolean;
  reduceMotion: boolean;
  strongFocus: boolean;
  readingGuide: boolean;
  grayscale: boolean;
  blindMode: boolean;
  voiceRate: VoiceRate;
}

export const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  fontScale: 100,
  highContrast: false,
  readableFont: false,
  reduceMotion: false,
  strongFocus: false,
  readingGuide: false,
  grayscale: false,
  blindMode: false,
  voiceRate: 1,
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
    const validRate: VoiceRate =
      acc.voiceRate === 0.8 || acc.voiceRate === 1 || acc.voiceRate === 1.25 || acc.voiceRate === 1.5
        ? acc.voiceRate
        : 1;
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
        blindMode: Boolean(acc.blindMode),
        voiceRate: validRate,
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

function getSpeechLocale(lang: Language): string {
  if (lang === 'en') return 'en-US';
  if (lang === 'es') return 'es-ES';
  return 'pt-BR';
}

function describeFocusedElement(el: HTMLElement, lang: Language): string {
  const roleAttr = el.getAttribute('role') || '';
  const tag = el.tagName.toLowerCase();

  let label =
    el.getAttribute('aria-label') ||
    el.getAttribute('title') ||
    '';

  if (!label && (tag === 'input' || tag === 'select' || tag === 'textarea')) {
    const id = el.getAttribute('id');
    if (id) {
      const assoc = document.querySelector(`label[for="${CSS.escape(id)}"]`);
      if (assoc?.textContent) label = assoc.textContent.trim();
    }
    if (!label) {
      label = el.getAttribute('placeholder') || '';
    }
  }

  if (!label) {
    label = (el.textContent || '').replace(/\s+/g, ' ').trim();
  }

  if (!label) return '';
  if (label.length > 160) label = `${label.slice(0, 157)}...`;

  const dict =
    lang === 'en'
      ? {
          btn: 'button',
          link: 'link',
          tab: 'tab',
          sw: 'switch',
          selected: 'selected',
          on: 'on',
          off: 'off',
          input: 'text field',
          select: 'selector',
          current: 'current page',
          disabled: 'disabled',
        }
      : lang === 'es'
        ? {
            btn: 'botón',
            link: 'enlace',
            tab: 'pestaña',
            sw: 'interruptor',
            selected: 'seleccionada',
            on: 'activado',
            off: 'desactivado',
            input: 'campo de texto',
            select: 'selector',
            current: 'página actual',
            disabled: 'deshabilitado',
          }
        : {
            btn: 'botão',
            link: 'link',
            tab: 'aba',
            sw: 'interruptor',
            selected: 'selecionada',
            on: 'ativado',
            off: 'desativado',
            input: 'campo de texto',
            select: 'seletor',
            current: 'página atual',
            disabled: 'desabilitado',
          };

  const parts: string[] = [label];
  if (roleAttr === 'switch') {
    parts.push(dict.sw, el.getAttribute('aria-checked') === 'true' ? dict.on : dict.off);
  } else if (roleAttr === 'tab') {
    parts.push(dict.tab);
    if (el.getAttribute('aria-selected') === 'true') parts.push(dict.selected);
  } else if (tag === 'select') {
    const sel = el as HTMLSelectElement;
    const currentOpt = sel.options[sel.selectedIndex]?.text ?? '';
    parts.push(dict.select, currentOpt);
  } else if (tag === 'input' || tag === 'textarea') {
    const val = (el as HTMLInputElement).value;
    parts.push(dict.input);
    if (val && (el as HTMLInputElement).type !== 'password') parts.push(val);
  } else if (tag === 'a') {
    parts.push(dict.link);
  } else if (tag === 'button') {
    if (el.getAttribute('aria-current') === 'page') parts.push(dict.current);
    else parts.push(dict.btn);
    if (el.getAttribute('aria-pressed') === 'true') parts.push(dict.on);
  }
  if ((el as HTMLButtonElement).disabled) parts.push(dict.disabled);

  return parts.filter(Boolean).join(', ');
}

function buildPageSummary(lang: Language): string {
  const main = document.querySelector('main');
  if (!main) return TRANSLATIONS[lang]['a11y.noMainContent'];

  const pieces: string[] = [];
  const headings = Array.from(main.querySelectorAll('h1, h2, h3')).slice(0, 8);
  headings.forEach((h) => {
    const txt = (h.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt && !pieces.includes(txt)) pieces.push(txt);
  });

  const paragraphs = Array.from(main.querySelectorAll('p')).slice(0, 10);
  paragraphs.forEach((p) => {
    const txt = (p.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt && txt.length >= 12 && txt.length <= 240 && !pieces.includes(txt)) {
      pieces.push(txt);
    }
  });

  const combined = pieces.join('. ').slice(0, 1400);
  return combined
    ? `${TRANSLATIONS[lang]['a11y.readingScreen']} ${combined}`
    : TRANSLATIONS[lang]['a11y.noMainContent'];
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
  toggleBlindMode: () => void;
  isSpeaking: boolean;
  speechSupported: boolean;
  speak: (text: string, force?: boolean) => void;
  stopSpeaking: () => void;
  readCurrentScreen: () => void;
  readShortcuts: () => void;
  panelOpen: boolean;
  setPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
  t: (key: TranslationKey) => string;
  tProjectStatus: (status: string) => string;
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
  const [isSpeaking, setIsSpeaking] = useState(false);

  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const blindModeRef = useRef(accessibility.blindMode);
  const voiceRateRef = useRef(accessibility.voiceRate);
  const languageRef = useRef(language);
  const lastSpokenRef = useRef<{ text: string; time: number }>({ text: '', time: 0 });
  const focusTimerRef = useRef<number | null>(null);

  blindModeRef.current = accessibility.blindMode;
  voiceRateRef.current = accessibility.voiceRate;
  languageRef.current = language;

  const stopSpeaking = useCallback(() => {
    if (!speechSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore synthesis errors
    }
    setIsSpeaking(false);
  }, [speechSupported]);

  const speak = useCallback(
    (text: string, force = false) => {
      const clean = text.replace(/\s+/g, ' ').trim();
      if (!clean || !speechSupported) return;
      if (!force && !blindModeRef.current) return;

      const now = Date.now();
      if (lastSpokenRef.current.text === clean && now - lastSpokenRef.current.time < 450) {
        return;
      }
      lastSpokenRef.current = { text: clean, time: now };

      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = getSpeechLocale(languageRef.current);
        utter.rate = voiceRateRef.current;
        utter.pitch = 1;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    },
    [speechSupported]
  );

  // Stop speech when unmounting
  useEffect(() => {
    return () => {
      if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
      if (speechSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [speechSupported]);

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
    html.dataset.a11yBlind = accessibility.blindMode ? 'true' : 'false';
  }, [language, theme, accessibility]);

  const announce = useCallback(
    (message: string) => {
      setAnnouncement('');
      window.requestAnimationFrame(() => setAnnouncement(message));
      if (blindModeRef.current) {
        speak(message, false);
      }
    },
    [speak]
  );

  const readCurrentScreen = useCallback(() => {
    const summary = buildPageSummary(languageRef.current);
    setAnnouncement('');
    window.requestAnimationFrame(() => setAnnouncement(summary));
    speak(summary, true);
  }, [speak]);

  const readShortcuts = useCallback(() => {
    const help = TRANSLATIONS[languageRef.current]['a11y.shortcutsSpeech'];
    setAnnouncement('');
    window.requestAnimationFrame(() => setAnnouncement(help));
    speak(help, true);
  }, [speak]);

  const toggleBlindMode = useCallback(() => {
    setAccessibility((prev) => {
      const next = !prev.blindMode;
      const msg = TRANSLATIONS[languageRef.current][
        next ? 'a11y.blindModeActivated' : 'a11y.blindModeDeactivated'
      ];
      setAnnouncement('');
      window.requestAnimationFrame(() => setAnnouncement(msg));
      if (next) {
        speak(msg, true);
        return {
          ...prev,
          blindMode: true,
          strongFocus: true,
          reduceMotion: true,
        };
      }
      stopSpeaking();
      return {
        ...prev,
        blindMode: false,
      };
    });
  }, [speak, stopSpeaking]);

  // Speak focused controls while blindMode is enabled
  useEffect(() => {
    if (!accessibility.blindMode) return;
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
      focusTimerRef.current = window.setTimeout(() => {
        const desc = describeFocusedElement(target, languageRef.current);
        if (desc) speak(desc, false);
      }, 90);
    };
    document.addEventListener('focusin', onFocusIn, true);
    return () => {
      document.removeEventListener('focusin', onFocusIn, true);
      if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
    };
  }, [accessibility.blindMode, speak]);

  // Global Alt+A / Alt+L / Alt+R / Alt+S / Alt+H keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        setPanelOpen((prev) => !prev);
      } else if (e.altKey && (e.key === 'l' || e.key === 'L')) {
        e.preventDefault();
        toggleBlindMode();
      } else if (e.altKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        readCurrentScreen();
      } else if (e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        stopSpeaking();
      } else if (e.altKey && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        readShortcuts();
      } else if (e.key === 'Escape') {
        if (isSpeaking) stopSpeaking();
        if (panelOpen) setPanelOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panelOpen, isSpeaking, toggleBlindMode, readCurrentScreen, stopSpeaking, readShortcuts]);

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      languageRef.current = lang;
      const opt = LANGUAGE_OPTIONS.find((l) => l.code === lang);
      const msg = `${TRANSLATIONS[lang]['a11y.languageChanged']} ${opt?.nativeName ?? lang}`;
      setAnnouncement('');
      window.requestAnimationFrame(() => setAnnouncement(msg));
      if (blindModeRef.current) speak(msg, false);
    },
    [speak]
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
    stopSpeaking();
    setAccessibility(DEFAULT_ACCESSIBILITY);
    const msg = TRANSLATIONS[language]['a11y.resetDone'];
    setAnnouncement('');
    window.requestAnimationFrame(() => setAnnouncement(msg));
  }, [language, stopSpeaking]);

  const t = useCallback(
    (key: TranslationKey): string => TRANSLATIONS[language][key] ?? TRANSLATIONS['pt-BR'][key] ?? key,
    [language]
  );

  const tProjectStatus = useCallback(
    (status: string) => DOMAIN_LABELS[language].projectStatuses[status] ?? status,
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
      toggleBlindMode,
      isSpeaking,
      speechSupported,
      speak,
      stopSpeaking,
      readCurrentScreen,
      readShortcuts,
      panelOpen,
      setPanelOpen,
      t,
      tProjectStatus,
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
      toggleBlindMode,
      isSpeaking,
      speechSupported,
      speak,
      stopSpeaking,
      readCurrentScreen,
      readShortcuts,
      panelOpen,
      t,
      tProjectStatus,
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
