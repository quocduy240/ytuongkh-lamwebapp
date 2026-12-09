import { useEffect } from 'react';
import { BookOpen, ExternalLink, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { DemoStyleId, PlaybookPageGuide } from '../types/ideaForm';

interface PlaybookDrawerProps {
  isOpen: boolean;
  mode: 'frontend' | 'backend';
  guide: PlaybookPageGuide;
  onClose: () => void;
  onOpenDemo?: (styleId: DemoStyleId) => void;
}

export function PlaybookDrawer({
  isOpen,
  mode,
  guide,
  onClose,
  onOpenDemo,
}: PlaybookDrawerProps) {
  const { lang, t } = useAppContext();

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end bg-[#0B192C]/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={guide.pageTitle[lang]}
      onClick={onClose}
    >
      <aside
        className={`flex h-[88dvh] sm:h-full w-full ${mode === 'backend' ? 'sm:max-w-lg' : 'sm:max-w-md'} flex-col overflow-hidden rounded-t-3xl sm:rounded-none border-t sm:border-t-0 sm:border-l border-slate-200 bg-white shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="border-b border-slate-200 bg-[#0B192C] px-4 sm:px-5 pt-3 pb-4 sm:py-5 text-white">
          <div className="mb-2.5 flex justify-center sm:hidden" aria-hidden="true">
            <span className="h-1.5 w-10 rounded-full bg-white/30" />
          </div>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <BookOpen className="h-3.5 w-3.5 text-[#C8102E] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {mode === 'frontend' ? t.playbook.frontendBadge : t.playbook.backendBadge}
                </span>
              </p>
              <h2 className="mt-1.5 font-display text-base sm:text-lg font-bold leading-snug text-white">
                {guide.pageTitle[lang]}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.playbook.close}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">{guide.intro[lang]}</p>
        </div>

        {/* Playbook Entries */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4 sm:space-y-5">
          {guide.entries.map((entry, idx) => (
            <div
              key={entry.id}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
            >
              <h3 className="font-display text-sm font-bold text-[#0B192C]">
                <span className="mr-1.5 font-mono text-xs text-[#C8102E] tabular-nums">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                {entry.title[lang]}
              </h3>

              <p className="text-xs leading-relaxed text-slate-700">{entry.quickSummary[lang]}</p>

              <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700">
                <span className="font-semibold text-[#0B192C]">{t.playbook.realExample}: </span>
                {entry.example[lang]}
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                <span className="font-semibold text-[#C8102E]">{t.playbook.quickTip}: </span>
                {entry.tip[lang]}
              </p>

              {entry.demoStyleId && onOpenDemo && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDemo(entry.demoStyleId!);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{t.playbook.openDemo}</span>
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="pb-safe border-t border-slate-200 bg-white px-4 sm:px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full rounded-xl bg-[#0B192C] py-2.5 text-sm font-semibold text-white hover:bg-[#132845] transition-colors"
          >
            {t.playbook.close}
          </button>
        </div>
      </aside>
    </div>
  );
}
