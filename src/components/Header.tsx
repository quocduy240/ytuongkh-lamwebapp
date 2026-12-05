import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { APP_DOMAIN } from '../types/ideaForm';

interface HeaderProps {
  onStartForm: () => void;
}

export function Header({ onStartForm }: HeaderProps) {
  const { lang, t } = useAppContext();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 768) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const navLinks = [
    { href: '#bieu-mau', label: t.nav.submitIdea },
    { href: '#mau-demo', label: t.nav.liveDemos },
    { href: '#quy-trinh', label: t.nav.process },
    { href: '#chuyen-mon', label: t.nav.expertise },
    { href: '#ho-tro', label: t.nav.faq },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#top"
          className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0B192C] whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
        >
          {APP_DOMAIN}
        </a>

        {/* Zone 2: Clean single-line text links (Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap shrink-0 hover:text-[#0B192C] hover:underline underline-offset-4 transition-colors"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single primary CTA (+ compact mobile menu toggle on smartphone) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onStartForm();
            }}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#C8102E] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#A50D26] active:scale-[0.98] whitespace-nowrap shrink-0"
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
            className="inline-flex md:hidden h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B192C] hover:border-slate-300 transition-colors shrink-0"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Smartphone Responsive Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-primary-nav"
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-200 bg-white px-4 py-3 shadow-md"
        >
          <div className="flex flex-col divide-y divide-slate-100">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center justify-between py-2.5 text-sm font-semibold text-[#0B192C] hover:text-[#C8102E] transition-colors"
              >
                <span>{item.label}</span>
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
