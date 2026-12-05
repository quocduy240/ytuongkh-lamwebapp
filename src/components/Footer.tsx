import { useAppContext } from '../context/AppContext';
import { APP_DOMAIN } from '../types/ideaForm';

interface FooterProps {
  isAdminView: boolean;
  onToggleAdminView: () => void;
}

export function Footer({ isAdminView, onToggleAdminView }: FooterProps) {
  const { t, isAdmin } = useAppContext();

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-base font-extrabold tracking-tight text-[#0B192C]">
              {APP_DOMAIN}
            </p>
            <p className="mt-1 text-xs text-slate-500">{t.footer.tagline}</p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
            <a href="#bieu-mau" className="inline-flex min-h-[40px] items-center hover:text-[#0B192C] transition-colors">
              {t.nav.submitIdea}
            </a>
            <a href="#giai-phap" className="inline-flex min-h-[40px] items-center hover:text-[#0B192C] transition-colors">
              {t.nav.expertise}
            </a>
            <a href="#mau-demo" className="inline-flex min-h-[40px] items-center hover:text-[#0B192C] transition-colors">
              {t.nav.liveDemos}
            </a>
            <a href="#quy-trinh" className="inline-flex min-h-[40px] items-center hover:text-[#0B192C] transition-colors">
              {t.nav.process}
            </a>
            <a href="#ho-tro" className="inline-flex min-h-[40px] items-center hover:text-[#0B192C] transition-colors">
              {t.nav.faq}
            </a>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p
            onDoubleClick={onToggleAdminView}
            className="tabular-nums select-none"
          >
            © {new Date().getFullYear()} {APP_DOMAIN} · {t.footer.copyrightNote}
          </p>

          {isAdmin && (
            <button
              type="button"
              onClick={onToggleAdminView}
              className="text-xs text-slate-400 hover:text-[#0B192C] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              {isAdminView ? t.footer.exitAdminLink : t.footer.adminLink}
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
