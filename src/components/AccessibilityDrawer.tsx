import React, { useEffect, useState } from 'react';
import {
  Accessibility,
  AlignLeft,
  Check,
  Contrast,
  Eye,
  Focus,
  Globe,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Type,
  X,
  ZapOff,
} from 'lucide-react';
import { FontScale, usePreferences } from '../context/PreferencesContext';
import { LANGUAGE_OPTIONS, Language } from '../i18n/translations';

const FONT_SCALES: { value: FontScale; label: string }[] = [
  { value: 90, label: '90%' },
  { value: 100, label: '100%' },
  { value: 112, label: '112%' },
  { value: 125, label: '125%' },
];

export const LanguageHeaderSwitcher: React.FC = () => {
  const { language, setLanguage, t } = usePreferences();

  return (
    <div
      role="group"
      aria-label={t('lang.selectorAria')}
      className="inline-flex items-center gap-0.5 p-1 rounded-full bg-white/[0.06] border border-white/10"
    >
      <Globe className="w-3.5 h-3.5 text-slate-300 ml-1.5 mr-0.5 hidden sm:block shrink-0" aria-hidden="true" />
      {LANGUAGE_OPTIONS.map((opt) => {
        const active = language === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLanguage(opt.code as Language)}
            aria-pressed={active}
            title={opt.label}
            className={`px-2 py-1 rounded-full text-[11px] font-bold transition-all whitespace-nowrap ${
              active
                ? 'bg-[#FF5A00] text-white shadow-[0_4px_12px_-4px_rgba(255,90,0,0.6)]'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );
};

export const ThemeHeaderButton: React.FC = () => {
  const { theme, toggleTheme, t } = usePreferences();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? t('theme.switchToLight') : t('theme.switchToDark')}
      title={isDark ? t('theme.switchToLight') : t('theme.switchToDark')}
      className={`inline-flex items-center justify-center p-2 rounded-full border transition-colors ${
        isDark
          ? 'bg-[#FF5A00]/20 border-[#FF5A00]/50 text-[#FFB380] hover:bg-[#FF5A00]/30 hover:text-white'
          : 'bg-white/[0.06] border-white/10 text-slate-200 hover:text-white hover:bg-white/15'
      }`}
    >
      {isDark ? (
        <Sun className="w-4 h-4" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4" aria-hidden="true" />
      )}
    </button>
  );
};

export const AccessibilityHeaderButton: React.FC = () => {
  const { setPanelOpen, accessibility, t } = usePreferences();
  const activeCount = [
    accessibility.fontScale !== 100,
    accessibility.highContrast,
    accessibility.readableFont,
    accessibility.reduceMotion,
    accessibility.strongFocus,
    accessibility.readingGuide,
    accessibility.grayscale,
  ].filter(Boolean).length;

  return (
    <button
      type="button"
      onClick={() => setPanelOpen(true)}
      aria-label={t('a11y.buttonAria')}
      title={`${t('a11y.button')} (Alt + A)`}
      className={`relative inline-flex items-center justify-center p-2 rounded-full border transition-colors ${
        activeCount > 0
          ? 'bg-[#1D549B] border-[#3B76BF] text-white hover:bg-[#2363B5]'
          : 'bg-white/[0.06] border-white/10 text-slate-200 hover:text-white hover:bg-white/15'
      }`}
    >
      <Accessibility className="w-4 h-4" aria-hidden="true" />
      {activeCount > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FF5A00] text-white text-[9px] font-bold flex items-center justify-center shadow">
          {activeCount}
        </span>
      )}
    </button>
  );
};

export const AccessibilityDrawer: React.FC = () => {
  const {
    language,
    setLanguage,
    theme,
    setTheme,
    accessibility,
    updateAccessibility,
    resetAccessibility,
    panelOpen,
    setPanelOpen,
    t,
    announce,
  } = usePreferences();

  if (!panelOpen) return null;

  const toggles: {
    key: Exclude<keyof typeof accessibility, 'fontScale'>;
    title: string;
    desc: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      key: 'highContrast',
      title: t('a11y.highContrast'),
      desc: t('a11y.highContrastDesc'),
      icon: Contrast,
    },
    {
      key: 'readableFont',
      title: t('a11y.readableFont'),
      desc: t('a11y.readableFontDesc'),
      icon: AlignLeft,
    },
    {
      key: 'reduceMotion',
      title: t('a11y.reduceMotion'),
      desc: t('a11y.reduceMotionDesc'),
      icon: ZapOff,
    },
    {
      key: 'strongFocus',
      title: t('a11y.strongFocus'),
      desc: t('a11y.strongFocusDesc'),
      icon: Focus,
    },
    {
      key: 'readingGuide',
      title: t('a11y.readingGuide'),
      desc: t('a11y.readingGuideDesc'),
      icon: Eye,
    },
    {
      key: 'grayscale',
      title: t('a11y.grayscale'),
      desc: t('a11y.grayscaleDesc'),
      icon: Sparkles,
    },
  ];

  const handleToggle = (key: Exclude<keyof typeof accessibility, 'fontScale'>, label: string) => {
    const next = !accessibility[key];
    updateAccessibility({ [key]: next });
    announce(`${label}: ${next ? t('a11y.on') : t('a11y.off')}`);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-panel-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label={t('app.close')}
        onClick={() => setPanelOpen(false)}
        className="absolute inset-0 bg-[#071324]/55 backdrop-blur-[2px] cursor-default"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 w-full max-w-md bg-white text-[#0B1E3F] h-full shadow-2xl flex flex-col border-l border-[#E2E8F2] animate-fade-in">
        {/* Header */}
        <div className="bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white px-6 py-5 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#FF7A2F]">
              <Accessibility className="w-4 h-4" aria-hidden="true" />
              {t('a11y.shortcutHint')}
            </div>
            <h2 id="a11y-panel-title" className="font-display text-xl font-bold leading-tight">
              {t('a11y.panelTitle')}
            </h2>
            <p className="text-xs text-blue-100/90">{t('a11y.panelSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => setPanelOpen(false)}
            aria-label={t('app.close')}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Language Selection */}
          <section aria-labelledby="a11y-lang-heading" className="space-y-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#1D549B]" aria-hidden="true" />
              <h3 id="a11y-lang-heading" className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {t('a11y.languageSection')}
              </h3>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLanguage(opt.code)}
                    aria-pressed={active}
                    className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-2xl border text-center transition-all ${
                      active
                        ? 'bg-[#FFF3EB] border-[#FF5A00] text-[#0B1E3F] shadow-sm'
                        : 'bg-[#FAFBFD] border-[#E2E8F2] text-slate-700 hover:border-[#1D549B]/50 hover:bg-[#EEF4FC]/60'
                    }`}
                  >
                    <span
                      className={`text-xs font-extrabold tracking-wide px-2 py-0.5 rounded-full ${
                        active ? 'bg-[#FF5A00] text-white' : 'bg-[#0B1E3F]/10 text-[#0B1E3F]'
                      }`}
                    >
                      {opt.shortLabel}
                    </span>
                    <span className="text-[11px] font-bold">{opt.nativeName}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Appearance / Theme Selection */}
          <section aria-labelledby="a11y-theme-heading" className="space-y-3">
            <div className="flex items-center gap-2">
              {theme === 'dark' ? (
                <Moon className="w-4 h-4 text-[#FF5A00]" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4 text-[#FF5A00]" aria-hidden="true" />
              )}
              <h3 id="a11y-theme-heading" className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {t('theme.section')}
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-pressed={theme === 'light'}
                className={`flex items-center justify-center gap-2 py-3 px-3 rounded-2xl border text-xs font-bold transition-all ${
                  theme === 'light'
                    ? 'bg-[#FFF3EB] border-[#FF5A00] text-[#0B1E3F] shadow-sm'
                    : 'bg-[#FAFBFD] border-[#E2E8F2] text-slate-700 hover:border-[#1D549B]/50'
                }`}
              >
                <Sun className="w-4 h-4 text-[#FF5A00]" aria-hidden="true" />
                {t('theme.light')}
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={`flex items-center justify-center gap-2 py-3 px-3 rounded-2xl border text-xs font-bold transition-all ${
                  theme === 'dark'
                    ? 'bg-[#1D549B] border-[#3B76BF] text-white shadow-sm'
                    : 'bg-[#FAFBFD] border-[#E2E8F2] text-slate-700 hover:border-[#1D549B]/50'
                }`}
              >
                <Moon className="w-4 h-4" aria-hidden="true" />
                {t('theme.dark')}
              </button>
            </div>
          </section>

          {/* Font Size */}
          <section aria-labelledby="a11y-font-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Type className="w-4 h-4 text-[#FF5A00]" aria-hidden="true" />
                <h3 id="a11y-font-heading" className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  {t('a11y.fontSize')}
                </h3>
              </div>
              <span className="text-xs font-bold font-mono text-[#1D549B] tabular-nums">
                {accessibility.fontScale}%
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {FONT_SCALES.map((scale) => {
                const active = accessibility.fontScale === scale.value;
                return (
                  <button
                    key={scale.value}
                    type="button"
                    onClick={() => {
                      updateAccessibility({ fontScale: scale.value });
                      announce(`${t('a11y.fontSize')}: ${scale.label}`);
                    }}
                    aria-pressed={active}
                    className={`py-2.5 rounded-2xl border text-xs font-bold transition-all ${
                      active
                        ? 'bg-[#0B1E3F] border-[#0B1E3F] text-white shadow-sm'
                        : 'bg-[#FAFBFD] border-[#E2E8F2] text-[#0B1E3F] hover:border-[#FF5A00]/60 hover:bg-[#FFF3EB]/60'
                    }`}
                  >
                    {scale.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Toggle Options */}
          <section className="space-y-2.5">
            {toggles.map(({ key, title, desc, icon: Icon }) => {
              const checked = accessibility[key];
              return (
                <button
                  key={key}
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  onClick={() => handleToggle(key, title)}
                  className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                    checked
                      ? 'bg-[#EEF4FC] border-[#1D549B] shadow-sm'
                      : 'bg-[#FAFBFD] border-[#E2E8F2] hover:border-[#C9DCF3] hover:bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        checked ? 'bg-[#1D549B] text-white' : 'bg-[#FFF3EB] text-[#E64D00]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B1E3F]">{title}</p>
                      <p className="text-[11px] text-slate-600 leading-snug mt-0.5">{desc}</p>
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`w-11 h-6 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                      checked ? 'bg-[#FF5A00] justify-end' : 'bg-slate-300 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow flex items-center justify-center">
                      {checked && <Check className="w-3 h-3 text-[#FF5A00]" />}
                    </span>
                  </span>
                </button>
              );
            })}
          </section>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#E2E8F2] bg-[#FAFBFD] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={resetAccessibility}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-[#FFF3EB] border border-[#E2E8F2] hover:border-[#FF5A00] text-[#0B1E3F] text-xs font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {t('a11y.resetAll')}
          </button>
          <button
            type="button"
            onClick={() => setPanelOpen(false)}
            className="px-5 py-2.5 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] text-white text-xs font-bold shadow-sm transition-colors"
          >
            {t('app.close')}
          </button>
        </div>
      </aside>
    </div>
  );
};

export const ReadingGuideOverlay: React.FC = () => {
  const { accessibility } = usePreferences();
  const [y, setY] = useState<number>(-100);

  useEffect(() => {
    if (!accessibility.readingGuide) return;
    const onMove = (e: MouseEvent) => setY(e.clientY);
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [accessibility.readingGuide]);

  if (!accessibility.readingGuide || y < 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed left-0 right-0 h-11 pointer-events-none z-[55] border-y-2 border-[#FF5A00]/65 bg-[#FF5A00]/[0.06] shadow-[0_0_24px_rgba(255,90,0,0.12)]"
      style={{ top: `${Math.max(0, y - 22)}px` }}
    />
  );
};

export const ScreenReaderAnnouncer: React.FC = () => {
  const { announcement } = usePreferences();
  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {announcement}
    </div>
  );
};
