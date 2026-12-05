import { useAppContext } from '../context/AppContext';
import { APP_DOMAIN } from '../types/ideaForm';

interface HeaderProps {
  onStartForm: () => void;
}

export function Header({ onStartForm }: HeaderProps) {
  const { t } = useAppContext();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#top"
          className="font-display text-lg font-extrabold tracking-tight text-[#0B192C] whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
        >
          {APP_DOMAIN}
        </a>

        {/* Zone 2: Clean single-line text links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <a
            href="#bieu-mau"
            className="whitespace-nowrap shrink-0 hover:text-[#0B192C] hover:underline underline-offset-4 transition-colors"
          >
            {t.nav.submitIdea}
          </a>
          <a
            href="#mau-demo"
            className="whitespace-nowrap shrink-0 hover:text-[#0B192C] hover:underline underline-offset-4 transition-colors"
          >
            {t.nav.liveDemos}
          </a>
          <a
            href="#quy-trinh"
            className="whitespace-nowrap shrink-0 hover:text-[#0B192C] hover:underline underline-offset-4 transition-colors"
          >
            {t.nav.process}
          </a>
          <a
            href="#ho-tro"
            className="whitespace-nowrap shrink-0 hover:text-[#0B192C] hover:underline underline-offset-4 transition-colors"
          >
            {t.nav.faq}
          </a>
        </nav>

        {/* Zone 3: Single primary CTA button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onStartForm}
            className="rounded-lg bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#A50D26] whitespace-nowrap shrink-0"
          >
            {t.nav.startNow}
          </button>
        </div>
      </div>
    </header>
  );
}
