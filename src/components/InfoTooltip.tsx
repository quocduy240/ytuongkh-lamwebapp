import { useEffect, useId, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

interface InfoTooltipProps {
  guideKey: string;
  align?: 'left' | 'right' | 'center';
  compact?: boolean;
}

export function InfoTooltip({ guideKey, align = 'left', compact = false }: InfoTooltipProps) {
  const { lang, t, publicPlaybook } = useAppContext();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverId = useId();

  const guide = publicPlaybook.tooltips[guideKey];

  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!guide) return null;

  const desktopAlignClass =
    align === 'right'
      ? 'sm:right-0 sm:left-auto'
      : align === 'center'
        ? 'sm:left-1/2 sm:-translate-x-1/2'
        : 'sm:left-0';

  return (
    <div ref={containerRef} className="relative inline-flex items-center align-middle">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={popoverId}
        aria-label={guide.title[lang]}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        className={`inline-flex items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B192C] ${
          compact ? 'h-7 w-7' : 'h-8 w-8'
        } ${
          isOpen
            ? 'bg-[#0B192C] text-white'
            : 'text-slate-500 hover:bg-slate-100 hover:text-[#0B192C]'
        }`}
      >
        <HelpCircle className="h-4 w-4" aria-hidden="true" />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-[#0B192C]/35 sm:hidden"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
            }}
            aria-hidden="true"
          />

          <div
            id={popoverId}
            role="dialog"
            aria-label={guide.title[lang]}
            onClick={(e) => e.stopPropagation()}
            className={`fixed inset-x-4 bottom-6 z-50 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:top-full sm:mt-2 sm:w-80 ${desktopAlignClass}`}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-display text-sm font-bold text-[#0B192C] leading-snug">
                {guide.title[lang]}
              </p>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={t.playbook.close}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {guide.explanation[lang]}
            </p>
            <div className="mt-3 rounded-lg bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#0B192C] border border-slate-200/80">
              <span className="font-semibold text-[#C8102E]">{t.playbook.realExample}: </span>
              {guide.example[lang]}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
