import { useEffect, useState } from 'react';
import { ChevronRight, Menu, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { APP_DOMAIN } from '../types/ideaForm';

interface HeaderProps {
  onStartForm: () => void;
  onOpenKnowledgeHub?: () => void;
  onNavigateHome?: () => void;
}

export function Header({ onStartForm, onOpenKnowledgeHub, onNavigateHome }: HeaderProps) {
  const { lang, t } = useAppContext();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 768) {
        setMobileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const navLinks = [
    { href: '#bieu-mau', label: t.nav.submitIdea },
    { href: '#du-an-da-lam', label: lang === 'en' ? 'Live Projects' : 'Dự án đã làm' },
    { href: '#giai-phap', label: lang === 'en' ? '3 Solutions' : '3 Giải pháp' },
    { href: '/bai-viet', label: lang === 'en' ? 'Knowledge (60)' : 'Kiến thức (60 bài)' },
    { href: '#mau-demo', label: t.nav.liveDemos },
    { href: '#quy-trinh', label: t.nav.process },
    { href: '#ho-tro', label: t.nav.faq },
  ];

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    setMobileMenuOpen(false);
    if (href === '/bai-viet' && onOpenKnowledgeHub) {
      e.preventDefault();
      onOpenKnowledgeHub();
      return;
    }
    if (href.startsWith('#') && onNavigateHome) {
      e.preventDefault();
      onNavigateHome();
      window.setTimeout(() => {
        const target = document.querySelector(href);
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  };

  return (
    <header className="pt-safe season-header-surface sticky top-0 z-30 border-b backdrop-blur-md">
      <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between gap-2.5 sm:gap-5 px-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            setMobileMenuOpen(false);
            if (onNavigateHome) {
              e.preventDefault();
              onNavigateHome();
            }
          }}
          className="font-display text-[15px] sm:text-lg font-extrabold tracking-tight text-[#0B192C] whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity truncate max-w-[165px] sm:max-w-none"
        >
          {APP_DOMAIN}
        </a>

        {/* Zone 2: Clean single-line text links (Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-4 xl:gap-5 text-[13px] font-medium text-slate-600"
        >
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleNavClick(e, item.href)}
              className={`whitespace-nowrap shrink-0 hover:text-[#0B192C] hover:underline underline-offset-4 transition-colors ${
                item.href === '/bai-viet' ? 'font-semibold text-[#C8102E]' : ''
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single primary CTA (+ 44px mobile menu toggle on tablet/smartphone) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-testid="header-cta"
            onClick={() => {
              setMobileMenuOpen(false);
              onStartForm();
            }}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#C8102E] px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#A50D26] active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            {t.nav.startNow}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
            aria-label={
              mobileMenuOpen
                ? lang === 'en'
                  ? 'Close menu'
                  : 'Đóng menu'
                : lang === 'en'
                  ? 'Open menu'
                  : 'Mở menu điều hướng'
            }
            className="inline-flex lg:hidden h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B192C] active:bg-slate-100 hover:border-slate-300 transition-colors shrink-0"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Smartphone & Tablet Responsive Navigation Drawer with Backdrop */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-x-0 bottom-0 top-14 z-20 bg-[#0B192C]/35 backdrop-blur-[1px] lg:hidden"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <nav
            id="mobile-primary-nav"
            aria-label="Mobile navigation"
            className="relative z-30 lg:hidden border-t border-slate-200 bg-white px-4 py-2.5 shadow-xl"
          >
            <div className="flex flex-col divide-y divide-slate-100">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
                  className="flex min-h-[48px] items-center justify-between py-2.5 text-sm font-semibold text-[#0B192C] active:text-[#C8102E] hover:text-[#C8102E] transition-colors"
                >
                  <span>{item.label}</span>
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
