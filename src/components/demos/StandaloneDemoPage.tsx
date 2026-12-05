import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Link2,
  Monitor,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { ALL_DEMO_TEMPLATE_IDS, DEMO_TEMPLATE_REGISTRY } from '../../data/demoTemplates';
import {
  trackDemoLinkCopy,
  trackDemoStyleApply,
  trackDemoStyleView,
  trackDemoViewportSwitch,
} from '../../services/analyticsService';
import type { DemoTemplateId } from '../../types/demoSandbox';
import { APP_DOMAIN, DemoStyleId } from '../../types/ideaForm';
import { DemoFeedbackPinOverlay } from './DemoFeedbackPinOverlay';
import { InteractiveDemoFramework } from './InteractiveDemoFramework';

interface StandaloneDemoPageProps {
  styleId: DemoTemplateId;
  onSelectStyle: (styleId: DemoTemplateId) => void;
  onUseStyleInForm: (
    styleId: DemoStyleId,
    customBrandName?: string,
    accentColor?: string
  ) => void;
  onExitDemo: () => void;
  onOpenAdminView?: () => void;
}

export function StandaloneDemoPage({
  styleId,
  onSelectStyle,
  onUseStyleInForm,
  onExitDemo,
  onOpenAdminView,
}: StandaloneDemoPageProps) {
  const { lang, setLang, t, isAdmin, buildShareableDemoUrl } = useAppContext();
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [copied, setCopied] = useState(false);

  const activeTemplate = DEMO_TEMPLATE_REGISTRY[styleId] || DEMO_TEMPLATE_REGISTRY.minimal_modern;
  const linkedStyleId: DemoStyleId = activeTemplate.baseStyleId;

  const shareUrl = (() => {
    if (styleId === linkedStyleId) {
      return buildShareableDemoUrl(linkedStyleId, lang);
    }
    try {
      const base = new URL(window.location.href);
      base.searchParams.set('demo', styleId);
      base.searchParams.set('lang', lang);
      return base.toString();
    } catch {
      return buildShareableDemoUrl(linkedStyleId, lang);
    }
  })();

  useEffect(() => {
    trackDemoStyleView(linkedStyleId, lang, 'standalone', viewport);
  }, [linkedStyleId, styleId, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleChangeViewport = (nextViewport: 'desktop' | 'tablet' | 'mobile') => {
    setViewport(nextViewport);
    if (nextViewport !== viewport) {
      trackDemoViewportSwitch(linkedStyleId, nextViewport, lang, 'standalone');
    }
  };

  const handleCopy = async () => {
    trackDemoLinkCopy(linkedStyleId, lang, 'standalone');
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard fallback
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F8FAFC] overflow-x-clip">
      {/* Thin Same-Domain Demo Preview Bar */}
      <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex flex-wrap items-center justify-between gap-3 max-w-7xl px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExitDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t.demo.standaloneBack}</span>
            </button>
            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <span className="font-display text-xs font-bold text-[#0B192C] truncate">
                {APP_DOMAIN}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-xs font-semibold text-[#C8102E] truncate">
                {activeTemplate.category[lang]}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">

            {/* Multi-Device Responsive Preview Switcher (Desktop / Tablet / Mobile) */}
            <div
              className="hidden lg:inline-flex items-center rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5 text-xs"
              role="group"
              aria-label={lang === 'en' ? 'Device viewport preview' : 'Xem thử đa thiết bị'}
            >
              <button
                type="button"
                onClick={() => handleChangeViewport('desktop')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold whitespace-nowrap ${
                  viewport === 'desktop'
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>{t.demo.desktopView}</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewport('tablet')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold whitespace-nowrap ${
                  viewport === 'tablet'
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                <Tablet className="h-3.5 w-3.5" />
                <span>Tablet</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewport('mobile')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold whitespace-nowrap ${
                  viewport === 'mobile'
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>{t.demo.mobileView}</span>
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLang('vi')}
                className={`rounded px-2 py-1 font-semibold ${
                  lang === 'vi' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded px-2 py-1 font-semibold ${
                  lang === 'en' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopy}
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
                trackDemoStyleApply(linkedStyleId, lang, 'standalone');
                onUseStyleInForm(linkedStyleId);
              }}
              className="rounded-lg bg-[#C8102E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap shrink-0"
            >
              {t.demo.standaloneUseStyle}
            </button>
          </div>
        </div>

        {/* Extensible Multi-Industry Demo Registry Tabs (8 Templates) */}
        <div className="border-t border-slate-100 bg-[#F8FAFC]">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
            {ALL_DEMO_TEMPLATE_IDS.map((tid) => {
              const tpl = DEMO_TEMPLATE_REGISTRY[tid];
              const active = tid === styleId;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => onSelectStyle(tid)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0B192C] text-white'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-[#0B192C]'
                  }`}
                >
                  {tpl.name[lang]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <main
        className={`flex-1 transition-all ${
          viewport !== 'desktop' ? 'bg-slate-200/90 px-4 py-6' : ''
        }`}
      >
        <DemoFeedbackPinOverlay
          projectKey={`sandbox-${styleId}`}
          projectTitle={`${activeTemplate.name[lang]} · ${activeTemplate.category[lang]}`}
          viewport={viewport}
          lang={lang}
        >
          <div
            className={`mx-auto transition-all ${
              viewport === 'mobile'
                ? 'max-w-[390px] overflow-hidden rounded-[26px] border-[5px] border-[#0B192C] shadow-2xl'
                : viewport === 'tablet'
                  ? 'max-w-[768px] overflow-hidden rounded-[20px] border-4 border-[#0B192C]/85 shadow-xl'
                  : 'w-full'
            }`}
          >
            <InteractiveDemoFramework
              templateId={styleId}
              lang={lang}
              compact={viewport === 'mobile'}
              isStudioAdmin={isAdmin}
              onSelectTemplate={onSelectStyle}
              onApplyToIntakeForm={(targetStyle, customBrandName, accentColor) => {
                trackDemoStyleApply(targetStyle, lang, 'standalone');
                onUseStyleInForm(targetStyle, customBrandName, accentColor);
              }}
              onOpenStudioAdmin={onOpenAdminView}
            />
          </div>
        </DemoFeedbackPinOverlay>
      </main>
    </div>
  );
}
