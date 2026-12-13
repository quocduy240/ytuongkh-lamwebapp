import { useEffect, useState } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { trackContactZaloClick } from '../services/analyticsService';
import type { Language } from '../types/ideaForm';
import { isValidZaloNumber, normalizeZaloDirectUrl } from '../utils/packageEstimator';

interface FloatingContactButtonsProps {
  hasMobileBottomBar: boolean;
  isFormInView?: boolean;
  lang: Language;
}

const ZALO_HINT_SESSION_KEY = 'ytuongkh_floating_zalo_hint_seen_v1';
const ZALO_HINT_DURATION_MS = 4000;

function readHintSeenFlag(): boolean {
  try {
    return sessionStorage.getItem(ZALO_HINT_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function writeHintSeenFlag(): void {
  try {
    sessionStorage.setItem(ZALO_HINT_SESSION_KEY, '1');
  } catch {
    // Ignore storage restriction in private/sandboxed browsing
  }
}

export function FloatingContactButtons({
  hasMobileBottomBar,
  isFormInView = false,
  lang,
}: FloatingContactButtonsProps) {
  const { siteSettings } = useAppContext();
  const isEn = lang === 'en';

  const zaloRaw = (siteSettings.contactZalo || '').trim();
  const hasValidZalo = isValidZaloNumber(zaloRaw);

  const optionalPhoneRaw = (
    (siteSettings as { contactPhone?: string }).contactPhone || ''
  ).trim();
  const phoneDigits = optionalPhoneRaw.replace(/[^0-9+]/g, '');
  const hasPhone = phoneDigits.replace(/[^0-9]/g, '').length >= 7;

  const [showHintLabel, setShowHintLabel] = useState(false);

  useEffect(() => {
    if (!hasValidZalo) return;
    if (readHintSeenFlag()) return;

    let hideTimer: number | null = null;
    let triggered = false;

    const triggerHintOnce = () => {
      if (triggered) return;
      triggered = true;
      writeHintSeenFlag();
      setShowHintLabel(true);
      hideTimer = window.setTimeout(() => {
        setShowHintLabel(false);
      }, ZALO_HINT_DURATION_MS);
    };

    const heroEl = document.getElementById('top');
    let observer: IntersectionObserver | null = null;
    let scrollListenerAttached = false;

    const handleScrollCheck = () => {
      if (heroEl) {
        const rect = heroEl.getBoundingClientRect();
        if (rect.bottom <= 80) {
          triggerHintOnce();
          window.removeEventListener('scroll', handleScrollCheck);
        }
      } else if (window.scrollY > 420) {
        triggerHintOnce();
        window.removeEventListener('scroll', handleScrollCheck);
      }
    };

    if (heroEl && typeof IntersectionObserver !== 'undefined') {
      let sawHeroInView = heroEl.getBoundingClientRect().bottom > 0;
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          if (entry.isIntersecting) {
            sawHeroInView = true;
          } else if (sawHeroInView && entry.boundingClientRect.bottom <= 80) {
            triggerHintOnce();
            observer?.disconnect();
          }
        },
        { threshold: 0.05 }
      );
      observer.observe(heroEl);
    }

    // Fallback scroll check in case visitor loaded mid-page via anchor hash
    window.addEventListener('scroll', handleScrollCheck, { passive: true });
    scrollListenerAttached = true;

    return () => {
      observer?.disconnect();
      if (scrollListenerAttached) {
        window.removeEventListener('scroll', handleScrollCheck);
      }
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
      }
    };
  }, [hasValidZalo]);

  if (!hasValidZalo && !hasPhone) {
    return null;
  }

  const zaloUrl = hasValidZalo ? normalizeZaloDirectUrl(zaloRaw) : '';
  const isHintVisible = showHintLabel && !isFormInView;
  const mobileBottomClass = hasMobileBottomBar
    ? 'bottom-[calc(74px+env(safe-area-inset-bottom,0px))]'
    : 'bottom-[calc(16px+env(safe-area-inset-bottom,0px))]';

  return (
    <div
      className={`no-print fixed right-4 z-30 flex flex-col items-end gap-2.5 md:bottom-6 md:right-6 ${mobileBottomClass}`}
    >
      {hasPhone && (
        <a
          href={`tel:${phoneDigits}`}
          aria-label={isEn ? 'Call studio advisor' : 'Gọi điện tư vấn'}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0B192C] shadow-lg transition-transform hover:scale-105 hover:border-[#0B192C] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B192C] focus-visible:ring-offset-2"
        >
          <Phone className="h-5 w-5" aria-hidden="true" />
        </a>
      )}

      {hasValidZalo && (
        <div className="flex items-center gap-2">
          <span
            aria-hidden={!isHintVisible}
            className={`pointer-events-none select-none rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] shadow-md transition-all duration-200 whitespace-nowrap ${
              isHintVisible ? 'translate-x-0 opacity-100' : 'translate-x-2 opacity-0'
            }`}
          >
            {isEn ? 'Chat on Zalo' : 'Tư vấn Zalo'}
          </span>

          <a
            href={zaloUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={isEn ? 'Chat on Zalo' : 'Nhắn Zalo tư vấn'}
            onClick={() => trackContactZaloClick('floating', lang)}
            className="inline-flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#0068FF] text-white shadow-lg shadow-[#0068FF]/30 transition-transform hover:scale-105 hover:bg-[#0057D6] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0068FF] focus-visible:ring-offset-2"
          >
            <MessageCircle className="h-6 w-6" aria-hidden="true" />
          </a>
        </div>
      )}
    </div>
  );
}
