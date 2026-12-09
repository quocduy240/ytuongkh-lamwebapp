import { useAppContext } from '../context/AppContext';
import { APP_DOMAIN } from '../types/ideaForm';
import { sanitizeSafeHref } from './FrontendCustomBlocks';

interface FooterProps {
  isAdminView: boolean;
  onToggleAdminView: () => void;
  onOpenKnowledgeHub?: () => void;
}

export function Footer({ isAdminView, onToggleAdminView, onOpenKnowledgeHub }: FooterProps) {
  const { lang, t, isAdmin, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const footerCms = siteSettings.frontendCms?.footer;
  const tagline = isEn
    ? footerCms?.taglineEn || t.footer.tagline
    : footerCms?.taglineVi || t.footer.tagline;
  const copyrightNote = isEn
    ? footerCms?.copyrightNoteEn || t.footer.copyrightNote
    : footerCms?.copyrightNoteVi || t.footer.copyrightNote;
  const links =
    footerCms?.links && footerCms.links.length > 0
      ? footerCms.links
      : [
          { id: 'fl-form', labelVi: t.nav.submitIdea, labelEn: t.nav.submitIdea, href: '#bieu-mau' },
          { id: 'fl-proj', labelVi: 'Dự án đã làm', labelEn: 'Live Projects', href: '#du-an-da-lam' },
          { id: 'fl-exp', labelVi: '3 Giải pháp', labelEn: '3 Solutions', href: '#giai-phap' },
          { id: 'fl-blog', labelVi: 'Kiến thức (60 bài)', labelEn: 'Knowledge Hub', href: '/bai-viet' },
          { id: 'fl-demo', labelVi: t.nav.liveDemos, labelEn: t.nav.liveDemos, href: '#mau-demo' },
          { id: 'fl-proc', labelVi: t.nav.process, labelEn: t.nav.process, href: '#quy-trinh' },
          { id: 'fl-faq', labelVi: t.nav.faq, labelEn: t.nav.faq, href: '#ho-tro' },
        ];

  return (
    <footer id="site-footer" className="border-t border-slate-200 bg-white pb-24 sm:pb-20">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-base font-extrabold tracking-tight text-[#0B192C]">
              {APP_DOMAIN}
            </p>
            <p className="mt-1 text-xs text-slate-500">{tagline}</p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
            {links.map((link) => {
              const safeHref = sanitizeSafeHref(link.href);
              const isExternal = /^https?:\/\//i.test(safeHref);
              const isKnowledge = safeHref === '/bai-viet';
              return (
                <a
                  key={link.id}
                  href={safeHref}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  onClick={(e) => {
                    if (isKnowledge && onOpenKnowledgeHub) {
                      e.preventDefault();
                      onOpenKnowledgeHub();
                    }
                  }}
                  className="inline-flex min-h-[40px] items-center hover:text-[#0B192C] transition-colors"
                >
                  {isEn ? link.labelEn || link.labelVi : link.labelVi || link.labelEn}
                </a>
              );
            })}
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p
            onDoubleClick={onToggleAdminView}
            className="tabular-nums select-none"
          >
            © {new Date().getFullYear()} {APP_DOMAIN} · {copyrightNote}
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
