import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  Link2,
  Monitor,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  trackDemoLinkCopy,
  trackDemoModalOpen,
  trackDemoOpenStandalone,
  trackDemoStyleApply,
  trackDemoStyleView,
  trackDemoViewportSwitch,
} from '../../services/analyticsService';
import { DemoStyleId } from '../../types/ideaForm';
import { StyleDemoCanvas } from './StyleDemoCanvas';

const DEMO_STYLE_IDS: DemoStyleId[] = [
  'minimal_modern',
  'luxury_premium',
  'nail_spa_beauty',
  'tech_dark',
  'friendly_creative',
  'corporate_pro',
];

interface DemoShowcaseModalProps {
  isOpen: boolean;
  initialStyleId: DemoStyleId;
  onClose: () => void;
  onApplyStyle: (styleId: DemoStyleId, suggestedColors?: string[]) => void;
  onOpenStandalone: (styleId: DemoStyleId) => void;
}

export function DemoShowcaseModal({
  isOpen,
  initialStyleId,
  onClose,
  onApplyStyle,
  onOpenStandalone,
}: DemoShowcaseModalProps) {
  const { lang, setLang, t, catalog, buildShareableDemoUrl } = useAppContext();
  const [activeStyle, setActiveStyle] = useState<DemoStyleId>(initialStyleId);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [copied, setCopied] = useState(false);
  const wasOpenRef = useRef(false);
  const lastTrackedStyleRef = useRef<DemoStyleId | null>(null);

  useEffect(() => {
    setActiveStyle(initialStyleId);
  }, [initialStyleId, isOpen]);

  // Track modal open + initial style view cleanly once per open cycle
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      lastTrackedStyleRef.current = initialStyleId;
      trackDemoModalOpen(initialStyleId, lang);
      trackDemoStyleView(initialStyleId, lang, 'modal', viewport);
    } else if (!isOpen) {
      wasOpenRef.current = false;
      lastTrackedStyleRef.current = null;
    }
  }, [isOpen, initialStyleId, lang, viewport]);

  const handleSelectStyle = (sid: DemoStyleId) => {
    setActiveStyle(sid);
    if (lastTrackedStyleRef.current !== sid) {
      lastTrackedStyleRef.current = sid;
      trackDemoStyleView(sid, lang, 'modal', viewport);
    }
  };

  const handleChangeViewport = (nextViewport: 'desktop' | 'tablet' | 'mobile') => {
    setViewport(nextViewport);
    if (nextViewport !== viewport) {
      trackDemoViewportSwitch(activeStyle, nextViewport, lang, 'modal');
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeCatalogStyle = catalog.visualStyles.find((s) => s.id === activeStyle);
  const customUrl = activeCatalogStyle?.customDemoUrl?.trim();
  const shareUrl = customUrl || buildShareableDemoUrl(activeStyle, lang);

  const handleCopyLink = async () => {
    trackDemoLinkCopy(activeStyle, lang, 'modal');
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/70 p-3 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t.demo.modalLabel}
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#F8FAFC] px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-500">{t.demo.modalLabel}</p>
            <p className="font-display text-sm font-bold text-[#0B192C] truncate">
              {activeCatalogStyle?.label[lang] || activeStyle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Desktop / Tablet / Mobile Switcher */}
            <div className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => handleChangeViewport('desktop')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium whitespace-nowrap ${
                  viewport === 'desktop' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>{t.demo.desktopView}</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewport('tablet')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium whitespace-nowrap ${
                  viewport === 'tablet' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                <Tablet className="h-3.5 w-3.5" />
                <span>Tablet</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewport('mobile')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium whitespace-nowrap ${
                  viewport === 'mobile' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>{t.demo.mobileView}</span>
              </button>
            </div>

            {/* VI / EN Quick Toggle inside Demo */}
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLang('vi')}
                className={`rounded-md px-2 py-1 font-semibold ${
                  lang === 'vi' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-md px-2 py-1 font-semibold ${
                  lang === 'en' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{t.demo.copiedLink}</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  <span>{t.demo.copyZaloLinkBtn}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                trackDemoOpenStandalone(activeStyle, lang);
                onOpenStandalone(activeStyle);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B192C] bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162a47] whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{lang === 'en' ? 'Open Live Sandbox' : 'Mở Sandbox Chỉnh sửa'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 hover:text-[#0B192C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 6-Style Switcher Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
          {DEMO_STYLE_IDS.map((sid) => {
            const meta = catalog.visualStyles.find((s) => s.id === sid);
            const active = activeStyle === sid;
            return (
              <button
                key={sid}
                type="button"
                onClick={() => handleSelectStyle(sid)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0B192C] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-[#0B192C]'
                }`}
              >
                {meta?.label[lang] || sid}
              </button>
            );
          })}
        </div>

        {/* Interactive Demo Viewport */}
        <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
          <div
            className={`mx-auto overflow-hidden rounded-xl border border-slate-300/80 shadow-md transition-all ${
              viewport === 'mobile'
                ? 'max-w-[390px]'
                : viewport === 'tablet'
                  ? 'max-w-[768px]'
                  : 'w-full'
            }`}
          >
            <StyleDemoCanvas styleId={activeStyle} lang={lang} compact={viewport === 'mobile'} />
          </div>
        </div>

        {/* Bottom Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <p className="font-mono text-[11px] text-slate-500 truncate max-w-md">{shareUrl}</p>

          <div className="flex items-center gap-2.5 shrink-0">
            {customUrl && (
              <a
                href={customUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{lang === 'en' ? 'External Reference' : 'Mở link mẫu ngoài'}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                trackDemoStyleApply(activeStyle, lang, 'modal');
                const swatches = activeCatalogStyle?.swatches?.slice(-2);
                onApplyStyle(activeStyle, swatches);
                onClose();
              }}
              className="rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] transition-colors whitespace-nowrap shrink-0"
            >
              {t.demo.applyStyleBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
