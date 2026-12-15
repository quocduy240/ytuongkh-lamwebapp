import { useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  Loader2,
  Palette,
  Share2,
  Sparkles,
} from 'lucide-react';
import {
  pickLocalizedText,
  type DemoIndustryPack,
  type DemoSketchOverrides,
  type DemoThemeId,
} from '../types/demoEngine';
import type { Language } from '../types/ideaForm';
import { DEMO_THEME_LIST } from './themes';
import { personalizePack } from './personalize';
import { resolveBlueprint } from './resolveBlueprint';
import { DemoRenderer } from './DemoRenderer';
import {
  trackSketchShare,
  trackSketchThemeChange,
} from '../services/analyticsService';

export type ThankYouSketchState =
  | { status: 'idle' }
  | { status: 'loading'; brandName?: string }
  | { status: 'error' }
  | {
      status: 'ready';
      token: string;
      url: string;
      slug: string;
      themeId: DemoThemeId;
      pack: DemoIndustryPack;
      overrides: DemoSketchOverrides;
    };

export interface ThankYouSketchCardProps {
  sketchState: ThankYouSketchState;
  lang: Language;
  onThemeChanged?: (themeId: DemoThemeId) => void;
  onOpenFullScreen?: (token: string) => void;
}

export default function ThankYouSketchCard({
  sketchState,
  lang,
  onThemeChanged,
  onOpenFullScreen,
}: ThankYouSketchCardProps) {
  const isEn = lang === 'en';
  const [selectedThemeOverride, setSelectedThemeOverride] = useState<DemoThemeId | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [previewToast, setPreviewToast] = useState<string | null>(null);

  const activeThemeId: DemoThemeId =
    selectedThemeOverride ||
    (sketchState.status === 'ready' ? sketchState.themeId : 'minimal_modern');

  const resolved = useMemo(() => {
    if (sketchState.status !== 'ready') return null;
    const personalized = personalizePack(
      sketchState.pack,
      {
        brandName: sketchState.overrides.brandName,
        tagline: sketchState.overrides.tagline,
        brandColors: sketchState.overrides.accent ? [sketchState.overrides.accent] : undefined,
      },
      lang
    );
    return resolveBlueprint(personalized.pack, activeThemeId, {
      accentColor: sketchState.overrides.accent,
      accentText: personalized.contrast?.accentText,
    });
  }, [sketchState, activeThemeId, lang]);

  // Silently hide the sketch block on idle or error (never impacts the rest of ThankYouView)
  if (sketchState.status === 'idle' || sketchState.status === 'error') {
    return null;
  }

  if (sketchState.status === 'loading') {
    return (
      <div
        data-testid="thankyou-sketch-loading"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-[#C8102E] shrink-0" aria-hidden="true" />
          <span>
            {isEn
              ? `Generating an instant draft preview${sketchState.brandName ? ` for ${sketchState.brandName}` : ''}...`
              : `Đang dựng nhanh bản phác thảo${sketchState.brandName ? ` cho ${sketchState.brandName}` : ''}...`}
          </span>
        </div>
      </div>
    );
  }

  if (!resolved) {
    return null;
  }

  const displayBrandName = resolved.brandName;

  const handleSwitchTheme = async (nextThemeId: DemoThemeId) => {
    setSelectedThemeOverride(nextThemeId);
    onThemeChanged?.(nextThemeId);
    trackSketchThemeChange(sketchState.slug, nextThemeId, lang, 'app');

    try {
      await fetch(`/api/demo-sketch/${encodeURIComponent(sketchState.token)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ themeId: nextThemeId }),
      });
    } catch {
      // Keep local preview theme even if PATCH fails
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${sketchState.url}`;
    const shareTitle = isEn
      ? `Draft preview for ${displayBrandName}`
      : `Bản phác thảo cho ${displayBrandName}`;

    trackSketchShare(sketchState.slug, activeThemeId, lang, 'app');

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: shareTitle,
          text: isEn
            ? 'Check out this instant website draft and pick your favorite style.'
            : 'Xem nhanh bản phác thảo giao diện và góp ý phong cách nhé.',
          url: shareUrl,
        });
        return;
      }
    } catch {
      // Fallback to clipboard copy
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareFeedback(isEn ? 'Link copied!' : 'Đã chép link!');
      window.setTimeout(() => setShareFeedback(null), 2400);
    } catch {
      setShareFeedback(shareUrl);
    }
  };

  return (
    <section
      data-testid="thankyou-sketch-card"
      data-sketch-slug={sketchState.slug}
      data-sketch-token={sketchState.token}
      className="overflow-hidden rounded-xl border border-[#0B192C]/15 bg-white shadow-sm"
    >
      {/* Header & Controls */}
      <div className="border-b border-slate-200 bg-gradient-to-br from-[#F8FAFC] via-white to-[#FEF2F2]/40 p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C8102E]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isEn ? 'Instant Draft Preview' : 'Bản phác thảo tức thì'}
              </span>
            </div>
            <h3
              data-testid="thankyou-sketch-heading"
              className="mt-1.5 font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B192C]"
            >
              {isEn
                ? `Draft preview for ${displayBrandName}`
                : `Bản phác thảo cho ${displayBrandName}`}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 max-w-2xl">
              {isEn
                ? 'Generated automatically in seconds. Your complete bespoke Demo tailored to your brief will be sent via Zalo in 24–48h.'
                : 'Dựng tự động trong vài giây. Bản Demo hoàn chỉnh theo đúng ý bạn sẽ gửi qua Zalo trong 24–48h.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={sketchState.url}
              data-testid="thankyou-sketch-fullscreen-link"
              onClick={(e) => {
                if (onOpenFullScreen && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
                  e.preventDefault();
                  onOpenFullScreen(sketchState.token);
                }
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#162a47]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Open full screen' : 'Mở toàn màn hình'}</span>
            </a>

            <button
              type="button"
              data-testid="thankyou-sketch-share-btn"
              onClick={() => void handleShare()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] transition-colors hover:border-[#0B192C] hover:bg-slate-50"
            >
              {shareFeedback ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span className="text-emerald-700">{shareFeedback}</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Share with decision-makers'
                      : 'Gửi link cho người cùng quyết định'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 6-Theme Switcher Bar */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-200/80">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Palette className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>{isEn ? 'Switch style:' : 'Đổi phong cách:'}</span>
          </span>
          <div
            role="group"
            aria-label={isEn ? 'Switch draft visual style' : 'Đổi phong cách bản phác thảo'}
            className="flex flex-wrap items-center gap-1.5"
          >
            {DEMO_THEME_LIST.map((theme) => {
              const active = activeThemeId === theme.id;
              const name = pickLocalizedText(theme.name, lang);
              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`thankyou-sketch-theme-${theme.id}`}
                  aria-pressed={active}
                  onClick={() => void handleSwitchTheme(theme.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                    active
                      ? 'border-[#0B192C] bg-[#0B192C] text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: theme.dotColor }}
                    aria-hidden="true"
                  />
                  <span>{name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile Phone Frame Preview */}
      <div className="bg-slate-900/95 px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[28px] border-[6px] border-slate-800 bg-white shadow-2xl">
          {/* Phone Top Bar */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-4 py-2 text-[10px] font-mono text-slate-500">
            <span className="truncate font-semibold text-slate-700">
              {displayBrandName}
            </span>
            <span className="shrink-0">
              {pickLocalizedText(resolved.theme.name, lang)}
            </span>
          </div>

          {/* Scrollable Interactive Mobile Canvas */}
          <div className="max-h-[460px] overflow-y-auto overscroll-contain">
            <DemoRenderer
              resolved={resolved}
              viewport="mobile"
              interactive={true}
              lang={lang}
              onAction={(label) => {
                setPreviewToast(
                  isEn ? `Sample action: "${label}"` : `Thử tương tác: "${label}"`
                );
                window.setTimeout(() => {
                  setPreviewToast((prev) => (prev && prev.includes(label) ? null : prev));
                }, 2200);
              }}
            />
          </div>
        </div>

        {previewToast && (
          <p
            role="status"
            aria-live="polite"
            className="mt-3 text-center text-xs font-medium text-slate-200"
          >
            {previewToast}
          </p>
        )}
      </div>
    </section>
  );
}
