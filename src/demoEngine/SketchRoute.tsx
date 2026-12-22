import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  FileArchive,
  Loader2,
  Monitor,
  Share2,
  Smartphone,
  Sparkles,
  Tablet,
} from 'lucide-react';
import {
  isDemoThemeId,
  pickLocalizedText,
  validateIndustryPack,
  type DemoIndustryPack,
  type DemoSketchRecord,
  type DemoThemeId,
  type DemoViewportMode,
} from '../types/demoEngine';
import type { Language } from '../types/ideaForm';
import { DEMO_THEME_LIST } from './themes';
import { personalizePack } from './personalize';
import { resolveBlueprint } from './resolveBlueprint';
import { DemoRenderer } from './DemoRenderer';
import { loadSeedDemoPack } from '../data/demoPacks';
import {
  trackSketchShare,
  trackSketchThemeChange,
  trackSketchView,
} from '../services/analyticsService';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import type { StarterKitPublicConfig } from '../types/starterKit';
import { buildZaloShareToBossMessage } from '../utils/zaloDeepLink';

const StarterKitModal = lazyWithRetry(
  () => import('../components/StarterKitModal'),
  'StarterKitModal'
);

export interface SketchRouteProps {
  token: string;
  embed?: boolean;
  lang: Language;
  onBackHome: () => void;
}

const SESSION_VIEW_PREFIX = 'tks_sketch_viewed_';

function shouldCountViewInSession(token: string): boolean {
  try {
    const key = `${SESSION_VIEW_PREFIX}${token}`;
    if (sessionStorage.getItem(key) === '1') {
      return false;
    }
    sessionStorage.setItem(key, '1');
    return true;
  } catch {
    return true;
  }
}

export default function SketchRoute({
  token,
  embed = false,
  lang,
  onBackHome,
}: SketchRouteProps) {
  const isEn = lang === 'en';
  const [sketch, setSketch] = useState<DemoSketchRecord | null>(null);
  const [pack, setPack] = useState<DemoIndustryPack | null>(null);
  const [activeThemeId, setActiveThemeId] = useState<DemoThemeId>('minimal_modern');
  const [viewport, setViewport] = useState<DemoViewportMode>(embed ? 'mobile' : 'desktop');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingTheme, setSavingTheme] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [starterKitConfig, setStarterKitConfig] = useState<StarterKitPublicConfig | null>(null);
  const [starterKitModalOpen, setStarterKitModalOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<'lite_mvp' | 'growth_full'>('growth_full');
  const [upgradingDeal, setUpgradingDeal] = useState(false);
  const [sharingBoss, setSharingBoss] = useState(false);
  const trackedViewRef = useRef<string | null>(null);

  useEffect(() => {
    if (embed) return;
    let cancelled = false;
    fetch('/api/starter-kit/public-config', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; config?: StarterKitPublicConfig } | null) => {
        if (!cancelled && data?.ok && data.config) {
          setStarterKitConfig(data.config);
        }
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      cancelled = true;
    };
  }, [embed]);

  // Always enforce <meta name="robots" content="noindex, nofollow"> on /phac-thao/:token
  useEffect(() => {
    const head = document.head;
    if (!head) return;
    let meta = head.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    const created = !meta;
    const prevContent = meta?.getAttribute('content') ?? null;

    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      head.appendChild(meta);
    }
    meta.setAttribute('content', 'noindex, nofollow');

    return () => {
      if (!meta) return;
      if (created) {
        meta.remove();
      } else if (prevContent !== null) {
        meta.setAttribute('content', prevContent);
      }
    };
  }, [token]);

  // Fetch sketch + industry pack
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    const loadSketch = async () => {
      try {
        const countView = !embed && shouldCountViewInSession(token);
        const query = countView ? '?countView=1' : '';
        const res = await fetch(`/api/demo-sketch/${encodeURIComponent(token)}${query}`, {
          headers: { Accept: 'application/json' },
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('SKETCH_NOT_FOUND');
        }
        const payload = (await res.json()) as {
          ok?: boolean;
          sketch?: DemoSketchRecord;
          pack?: unknown;
        };
        if (!payload?.ok || !payload.sketch) {
          throw new Error('SKETCH_INVALID');
        }

        let resolvedPack: DemoIndustryPack | null = null;
        if (payload.pack) {
          const checked = validateIndustryPack(payload.pack);
          if (checked.ok) {
            resolvedPack = checked.pack;
          }
        }
        if (!resolvedPack) {
          resolvedPack = await loadSeedDemoPack(payload.sketch.slug);
        }

        if (cancelled) return;
        if (!resolvedPack) {
          setErrorMsg(
            isEn
              ? 'Draft template pack could not be loaded.'
              : 'Không thể tải mẫu ngành cho bản phác thảo này.'
          );
          setLoading(false);
          return;
        }

        const initialTheme: DemoThemeId = isDemoThemeId(payload.sketch.themeId)
          ? payload.sketch.themeId
          : resolvedPack.recommendedThemes[0] || 'minimal_modern';

        setSketch(payload.sketch);
        setPack(resolvedPack);
        setActiveThemeId(initialTheme);
        setLoading(false);

        if (!embed && trackedViewRef.current !== token) {
          trackedViewRef.current = token;
          trackSketchView(payload.sketch.slug, initialTheme, lang, 'standalone');
        }
      } catch {
        if (cancelled) return;
        setSketch(null);
        setPack(null);
        setErrorMsg(
          isEn
            ? 'This draft preview link does not exist or has expired.'
            : 'Liên kết bản phác thảo không tồn tại hoặc đã hết hạn.'
        );
        setLoading(false);
      }
    };

    void loadSketch();
    return () => {
      cancelled = true;
    };
  }, [token, embed, isEn, lang]);

  const resolved = useMemo(() => {
    if (!pack || !sketch) return null;
    const personalized = personalizePack(
      pack,
      {
        brandName: sketch.overrides.brandName,
        tagline: sketch.overrides.tagline,
        brandColors: sketch.overrides.accent ? [sketch.overrides.accent] : undefined,
      },
      lang
    );
    return resolveBlueprint(personalized.pack, activeThemeId, {
      accentColor: sketch.overrides.accent,
      accentText: personalized.contrast?.accentText,
    });
  }, [pack, sketch, activeThemeId, lang]);

  // Sync document title
  useEffect(() => {
    if (!resolved || embed) return;
    const prevTitle = document.title;
    document.title = isEn
      ? `Draft preview for ${resolved.brandName}`
      : `Bản phác thảo cho ${resolved.brandName}`;
    return () => {
      document.title = prevTitle;
    };
  }, [resolved, embed, isEn]);

  const showToast = (msg: string) => {
    setActionToast(msg);
    window.setTimeout(() => {
      setActionToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const handleSelectTheme = async (nextThemeId: DemoThemeId) => {
    if (!sketch || nextThemeId === activeThemeId) return;
    setActiveThemeId(nextThemeId);
    trackSketchThemeChange(sketch.slug, nextThemeId, lang, 'standalone');

    setSavingTheme(true);
    try {
      await fetch(`/api/demo-sketch/${encodeURIComponent(token)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ themeId: nextThemeId }),
      });
    } catch {
      // Keep optimistic theme selection even if offline
    } finally {
      setSavingTheme(false);
    }
  };

  const handleShareLink = async () => {
    if (!sketch || !resolved) return;
    const shareUrl = `${window.location.origin}/phac-thao/${encodeURIComponent(token)}`;
    const shareTitle = isEn
      ? `Draft preview for ${resolved.brandName}`
      : `Bản phác thảo website cho ${resolved.brandName}`;

    trackSketchShare(sketch.slug, activeThemeId, lang, 'standalone');

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: shareTitle,
          text: isEn
            ? 'Take a quick look at our draft website layout and pick your favorite style.'
            : 'Xem nhanh bản phác thảo giao diện website và chọn phong cách bạn ưng ý.',
          url: shareUrl,
        });
        return;
      }
    } catch {
      // Fall back to clipboard if user cancels or share API rejects
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(
        isEn ? 'Draft link copied to clipboard!' : 'Đã chép link bản phác thảo!'
      );
    } catch {
      showToast(shareUrl);
    }
  };

  const handleUpgradeToDeal = async () => {
    if (!sketch || upgradingDeal) return;
    setUpgradingDeal(true);
    try {
      const res = await fetch(
        `/api/demo-sketch/${encodeURIComponent(token)}/upgrade-to-deal`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            packageTier: selectedTier,
            funnelSessionId: sketch.funnelSessionId,
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        dealUrl?: string;
        dealToken?: string;
        error?: string;
      };
      if (res.ok && data.ok && (data.dealUrl || data.dealToken)) {
        window.location.assign(data.dealUrl || `/?deal=${encodeURIComponent(data.dealToken!)}`);
        return;
      }
      showToast(
        data.error ||
          (isEn
            ? 'Could not open Deal Room right now.'
            : 'Không thể khởi tạo Phòng Chốt Deal lúc này.')
      );
    } catch {
      showToast(isEn ? 'Network error. Please retry.' : 'Lỗi kết nối. Vui lòng thử lại.');
    } finally {
      setUpgradingDeal(false);
    }
  };

  const handleShareToBoss = async () => {
    if (!sketch || !resolved || sharingBoss) return;
    setSharingBoss(true);
    try {
      const res = await fetch('/api/demo-snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: sketch.slug,
          themeId: activeThemeId,
          brandName: resolved.brandName,
          tagline: sketch.overrides.tagline || pickLocalizedText(resolved.tagline, lang),
          selectedFeatureIds: sketch.preselectedFeatures || [],
          estimatedMinVnd: selectedTier === 'lite_mvp' ? 4_900_000 : 9_500_000,
          estimatedMaxVnd: selectedTier === 'lite_mvp' ? 5_900_000 : 12_500_000,
          estimatedDays: selectedTier === 'lite_mvp' ? 5 : 10,
          parentSketchToken: sketch.token,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        shortId?: string;
        shareUrl?: string;
      };
      const shareUrl =
        json.shareUrl ||
        (json.shortId
          ? `${window.location.origin}/snap/${json.shortId}`
          : `${window.location.origin}/phac-thao/${encodeURIComponent(token)}`);
      const msg = buildZaloShareToBossMessage({
        brandName: resolved.brandName,
        industryLabel: pickLocalizedText(resolved.industry, lang),
        snapshotUrl: shareUrl,
        estimatedRangeText: selectedTier === 'lite_mvp' ? '4.9tr VNĐ (Lite MVP)' : '9.5tr VNĐ (Growth Full)',
        estimatedDays: selectedTier === 'lite_mvp' ? 5 : 10,
      });
      await navigator.clipboard.writeText(msg).catch(() => {});
      showToast(
        isEn
          ? 'Boss/Partner share link copied for Zalo!'
          : 'Đã tạo link /snap gửi Sếp/Đối tác & sao chép tin nhắn Zalo!'
      );
    } catch {
      await handleShareLink();
    } finally {
      setSharingBoss(false);
    }
  };

  if (embed) {
    if (loading) {
      return (
        <div className="flex min-h-[360px] items-center justify-center bg-slate-50 text-xs text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          <span>{isEn ? 'Loading draft...' : 'Đang dựng bản phác thảo...'}</span>
        </div>
      );
    }
    if (!resolved) {
      return null;
    }
    return (
      <DemoRenderer
        resolved={resolved}
        viewport="mobile"
        interactive={true}
        lang={lang}
        onAction={(label) =>
          showToast(isEn ? `Sample action: "${label}"` : `Thử tương tác: "${label}"`)
        }
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0F172A] text-white pb-28 sm:pb-24">
      {/* Top Sketch Toolbar */}
      <div
        data-testid="sketch-route-toolbar"
        className="sticky top-0 z-40 border-b border-slate-800 bg-[#0B192C]/95 backdrop-blur"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isEn ? 'Home' : 'Trang chủ'}</span>
            </button>
            <div className="min-w-0">
              <p
                data-testid="sketch-route-title"
                className="truncate text-xs font-bold text-white"
              >
                {resolved
                  ? isEn
                    ? `Draft preview for ${resolved.brandName}`
                    : `Bản phác thảo cho ${resolved.brandName}`
                  : isEn
                    ? 'Draft Preview'
                    : 'Bản phác thảo'}
              </p>
              {resolved && (
                <p className="truncate text-[11px] text-slate-400">
                  {pickLocalizedText(resolved.industry, lang)} ·{' '}
                  {pickLocalizedText(resolved.theme.name, lang)}
                  {savingTheme ? (isEn ? ' · Saving…' : ' · Đang lưu…') : ''}
                </p>
              )}
            </div>
          </div>

          {/* 6 Theme Dots */}
          <div
            role="group"
            aria-label={isEn ? 'Switch visual style' : 'Đổi phong cách giao diện'}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5"
          >
            {DEMO_THEME_LIST.map((theme) => {
              const isActive = activeThemeId === theme.id;
              const label = pickLocalizedText(theme.name, lang);
              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`sketch-route-theme-${theme.id}`}
                  aria-label={label}
                  aria-pressed={isActive}
                  title={label}
                  onClick={() => void handleSelectTheme(theme.id)}
                  className={`relative flex h-6 w-6 items-center justify-center rounded-full border transition-transform ${
                    isActive
                      ? 'scale-110 border-white ring-2 ring-white/40'
                      : 'border-slate-600 opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: theme.dotColor }}
                >
                  {isActive && (
                    <Check className="h-3 w-3 text-white drop-shadow" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Viewport Switcher + Share Link */}
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={isEn ? 'Viewport frame' : 'Khung thiết bị'}
              className="hidden sm:inline-flex items-center rounded-lg border border-slate-800 bg-slate-900/80 p-0.5"
            >
              {(
                [
                  { id: 'desktop', icon: Monitor, label: 'Desktop' },
                  { id: 'tablet', icon: Tablet, label: 'Tablet' },
                  { id: 'mobile', icon: Smartphone, label: 'Mobile' },
                ] as const
              ).map((vp) => {
                const Icon = vp.icon;
                const active = viewport === vp.id;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    data-testid={`sketch-viewport-${vp.id}`}
                    aria-label={vp.label}
                    aria-pressed={active}
                    onClick={() => setViewport(vp.id)}
                    className={`rounded-md p-1.5 transition-colors ${
                      active ? 'bg-white text-[#0B192C]' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            {starterKitConfig?.enabled && starterKitConfig.showOnSketchRoute && resolved && (
              <button
                type="button"
                data-testid="sketch-buy-starter-kit-btn"
                onClick={() => setStarterKitModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/70 bg-amber-400/15 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400 hover:text-[#0B192C] transition-colors whitespace-nowrap"
              >
                <FileArchive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isEn
                    ? `Buy Code $${(starterKitConfig.priceUsdCents / 100).toFixed(0)} (.zip)`
                    : `Mua Code $${(starterKitConfig.priceUsdCents / 100).toFixed(0)} (.zip)`}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="sketch-route-share-btn"
              disabled={!resolved}
              onClick={() => void handleShareLink()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-[#a60d26] transition-colors disabled:opacity-50"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Share link' : 'Gửi link chia sẻ'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Subtle Context Strip */}
      {resolved && (
        <div className="border-b border-slate-800 bg-slate-900/90 px-4 py-2 text-center text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span>
              {isEn
                ? 'Auto-generated instant draft. Your bespoke interactive Demo will arrive via Zalo within 24–48h.'
                : 'Bản phác thảo dựng tự động trong vài giây. Bản Demo hoàn chỉnh theo đúng ý bạn sẽ gửi qua Zalo trong 24–48h.'}
            </span>
          </span>
        </div>
      )}

      {/* Main Sketch Canvas */}
      <main
        className={`flex-1 ${viewport === 'desktop' ? '' : 'bg-slate-950 px-3 py-6 sm:px-6'}`}
      >
        {loading ? (
          <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-slate-300">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>{isEn ? 'Loading draft preview...' : 'Đang tải bản phác thảo...'}</span>
          </div>
        ) : errorMsg || !resolved ? (
          <div className="mx-auto my-16 max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6 text-center">
            <p className="text-sm font-semibold text-white">{errorMsg}</p>
            <button
              type="button"
              onClick={onBackHome}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#0B192C]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Back to homepage' : 'Quay về trang chủ'}</span>
            </button>
          </div>
        ) : (
          <DemoRenderer
            resolved={resolved}
            viewport={viewport}
            interactive={true}
            lang={lang}
            onAction={(label) =>
              showToast(
                isEn ? `Sample interaction: "${label}"` : `Tương tác minh họa: "${label}"`
              )
            }
          />
        )}
      </main>

      {/* Self-Serve Sticky Bottom Conversion Bar (Deal Room + $10 Credit-Back Tripwire) */}
      {resolved && sketch && (
        <div
          data-testid="sketch-upgrade-sticky-bar"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-700/80 bg-[#0B192C]/95 px-3 py-2.5 backdrop-blur-md shadow-2xl sm:px-6"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="radiogroup"
                aria-label={isEn ? 'Choose package tier' : 'Chọn gói triển khai'}
                className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-[11px] font-bold"
              >
                <button
                  type="button"
                  data-testid="sketch-tier-lite"
                  onClick={() => setSelectedTier('lite_mvp')}
                  className={`rounded-md px-2.5 py-1.5 transition-colors ${
                    selectedTier === 'lite_mvp'
                      ? 'bg-white text-[#0B192C]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Lite MVP · 4.9tr
                </button>
                <button
                  type="button"
                  data-testid="sketch-tier-growth"
                  onClick={() => setSelectedTier('growth_full')}
                  className={`rounded-md px-2.5 py-1.5 transition-colors ${
                    selectedTier === 'growth_full'
                      ? 'bg-white text-[#0B192C]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Growth Full · 9.5tr
                </button>
              </div>
              <button
                type="button"
                data-testid="sketch-share-boss-btn"
                disabled={sharingBoss}
                onClick={() => void handleShareToBoss()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:bg-slate-800 whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Share with Boss' : 'Gửi Sếp xem'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {starterKitConfig?.enabled && (
                <button
                  type="button"
                  data-testid="sketch-tripwire-starter-kit-btn"
                  onClick={() => setStarterKitModalOpen(true)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-amber-400/70 bg-amber-400/15 px-3 py-2 text-[11px] font-bold text-amber-200 hover:bg-amber-400 hover:text-[#0B192C] transition-colors whitespace-nowrap"
                >
                  <FileArchive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isEn
                      ? `$${(starterKitConfig.priceUsdCents / 100).toFixed(0)} Blueprint & Starter Kit — 100% Credited`
                      : `$${(starterKitConfig.priceUsdCents / 100).toFixed(0)} Blueprint & Code khung — Hoàn 100% khi đặt cọc`}
                  </span>
                </button>
              )}

              <button
                type="button"
                data-testid="sketch-upgrade-to-deal-btn"
                disabled={upgradingDeal}
                onClick={() => void handleUpgradeToDeal()}
                className="inline-flex min-h-[42px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-bold text-white shadow hover:bg-[#a60d26] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {upgradingDeal ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {isEn
                    ? 'Lock 24h Priority Demo Slot -> Deal Room'
                    : 'Giữ suất dựng Demo ưu tiên 24h'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {actionToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 right-4 z-50 rounded-lg border border-slate-700 bg-[#0B192C] px-4 py-2.5 text-xs font-medium text-white shadow-xl"
        >
          {actionToast}
        </div>
      )}

      {starterKitModalOpen && starterKitConfig && resolved && sketch && (
        <Suspense fallback={null}>
          <StarterKitModal
            isOpen={starterKitModalOpen}
            onClose={() => setStarterKitModalOpen(false)}
            lang={lang}
            publicConfig={starterKitConfig}
            snapshot={{
              brandName: resolved.brandName,
              industrySlug: sketch.slug,
              industryLabel: pickLocalizedText(resolved.industry, lang),
              themeId: resolved.theme.id,
              accentHex: sketch.overrides.accent || resolved.theme.colors.accent,
              tagline: sketch.overrides.tagline || pickLocalizedText(resolved.tagline, lang),
              lang,
              sourceRoute: 'sketch',
              sketchToken: token,
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
