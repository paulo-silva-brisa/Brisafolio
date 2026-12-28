import { X, RotateCcw } from 'lucide-react';
import { usePreferences } from '../context/PreferencesContext';

export function AccessibilityModal() {
  const { a11y, updateA11y, resetA11y, a11yOpen, setA11yOpen, theme, toggleTheme, t } = usePreferences();
  if (!a11yOpen) return null;

  const toggles: Array<{ key: 'highContrast' | 'readableFont' | 'reducedMotion' | 'strongFocus' | 'grayscale'; label: string; desc: string }> = [
    {
      key: 'readableFont',
      label: t('Fonte de leitura confortável', 'Readable font', 'Fuente de lectura cómoda'),
      desc: t('Ativa Atkinson Hyperlegible com maior espaçamento.', 'Enables Atkinson Hyperlegible with wider spacing.', 'Activa Atkinson Hyperlegible con mayor espaciado.'),
    },
    {
      key: 'highContrast',
      label: t('Alto contraste', 'High contrast', 'Alto contraste'),
      desc: t('Reforça contraste de textos e bordas.', 'Boosts contrast for text and borders.', 'Refuerza contraste de textos y bordes.'),
    },
    {
      key: 'strongFocus',
      label: t('Foco de teclado reforçado', 'Strong keyboard focus', 'Foco de teclado reforzado'),
      desc: t('Sublinha links e amplia contornos de foco.', 'Underlines links and widens focus outlines.', 'Subraya enlaces y amplía el contorno de foco.'),
    },
    {
      key: 'reducedMotion',
      label: t('Reduzir animações', 'Reduce motion', 'Reducir animaciones'),
      desc: t('Minimiza transições e efeitos de movimento.', 'Minimizes transitions and motion effects.', 'Minimiza transiciones y efectos de movimiento.'),
    },
    {
      key: 'grayscale',
      label: t('Escala de cinza', 'Grayscale mode', 'Escala de grises'),
      desc: t('Remove cores para leitura monocromática.', 'Removes color for monochrome reading.', 'Quita el color para lectura monocromática.'),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-modal-title"
      onClick={() => setA11yOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 id="a11y-modal-title" className="text-lg font-bold text-[#0B1E3F] dark:text-white">
              {t('Acessibilidade & Tema', 'Accessibility & Theme', 'Accesibilidad y Tema')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('Atalho rápido: Alt + A', 'Shortcut: Alt + A', 'Atajo rápido: Alt + A')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setA11yOpen(false)}
            aria-label="Fechar painel de acessibilidade"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#193156]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between py-2 border-b border-[#EEF2F8] dark:border-[#1F3454]">
            <div>
              <p className="text-sm font-semibold text-[#0B1E3F] dark:text-white">
                {t('Tema da interface', 'Interface theme', 'Tema de la interfaz')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {theme === 'dark' ? t('Modo escuro ativo', 'Dark mode active', 'Modo oscuro activo') : t('Modo claro ativo', 'Light mode active', 'Modo claro activo')}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3.5 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-xs font-semibold text-[#0B1E3F] dark:text-white hover:bg-[#F4F7FC] dark:hover:bg-[#193156]"
            >
              {theme === 'dark' ? t('Usar claro', 'Switch to light', 'Usar claro') : t('Usar escuro', 'Switch to dark', 'Usar oscuro')}
            </button>
          </div>

          <div className="py-2 border-b border-[#EEF2F8] dark:border-[#1F3454]">
            <p className="text-sm font-semibold text-[#0B1E3F] dark:text-white mb-2">
              {t('Tamanho do texto', 'Text size', 'Tamaño del texto')}
            </p>
            <div className="flex gap-2">
              {[100, 112, 125].map((scale) => (
                <button
                  key={scale}
                  type="button"
                  onClick={() => updateA11y({ fontScale: scale })}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-colors tabular-nums ${
                    a11y.fontScale === scale
                      ? 'bg-[#FF5A00] text-white border-[#FF5A00]'
                      : 'bg-white dark:bg-[#10203A] text-[#0B1E3F] dark:text-slate-200 border-[#DCE5F2] dark:border-[#274066] hover:bg-[#F4F7FC] dark:hover:bg-[#193156]'
                  }`}
                >
                  {scale}%
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#EEF2F8] dark:divide-[#1F3454]">
            {toggles.map((item) => {
              const active = a11y[item.key];
              return (
                <div key={item.key} className="flex items-center justify-between py-2.5 gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#0B1E3F] dark:text-white">{item.label}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => updateA11y({ [item.key]: !active })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#0B1E3F] dark:bg-[#FF5A00] text-white'
                        : 'bg-slate-100 dark:bg-[#132544] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {active ? t('Ativo', 'On', 'Activo') : t('Desligado', 'Off', 'Apagado')}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-[#EEF2F8] dark:border-[#1F3454] flex items-center justify-between">
          <button
            type="button"
            onClick={resetA11y}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0B1E3F] dark:hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('Restaurar padrão', 'Reset defaults', 'Restaurar valores')}
          </button>
          <button
            type="button"
            onClick={() => setA11yOpen(false)}
            className="px-4 py-2 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] text-white text-sm font-semibold"
          >
            {t('Concluir', 'Done', 'Listo')}
          </button>
        </div>
      </div>
    </div>
  );
}
