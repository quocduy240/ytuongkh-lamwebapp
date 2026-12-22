import { Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  FileArchive,
  Loader2,
  Monitor,
  Pencil,
  RotateCcw,
  Share2,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from 'lucide-react';
import {
  isDemoThemeId,
  pickLocalizedText,
  validateIndustryPack,
  type DemoIndustryPack,
  type DemoThemeId,
  type DemoViewportMode,
} from '../types/demoEngine';
import type { Language } from '../types/ideaForm';
import { DEMO_THEME_LIST } from './themes';
import { resolveBlueprint } from './resolveBlueprint';
import { DemoRenderer } from './DemoRenderer';
import { loadSeedDemoPack } from '../data/demoPacks';
import {
  parseInstantParamsFromSearch,
  personalizeDemoPack,
  sanitizeInstantPersonalization,
  type InstantPersonalizationInput,
} from './personalizePack';
import {
  trackDemoInteraction,
  trackInstantSandboxConvertClick,
} from '../services/analyticsService';
import {
  estimateSelectedFeaturesPriceAndEta,
  findCatalogFeatureById,
  formatCompactVndPrice,
} from '../data/demoFeatureCatalog';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import type { StarterKitPublicConfig } from '../types/starterKit';
import { buildZaloShareToBossMessage } from '../utils/zaloDeepLink';

const StarterKitModal = lazyWithRetry(
  () => import('../components/StarterKitModal'),
  'StarterKitModal'
);

const QUICK_ACCENT_SWATCHES = ['#0B192C', '#C8102E', '#0F766E', '#B45309', '#6D28D9'] as const;

const COEDIT_STORAGE_PREFIX = 'demoweb0d_coedit:';
const FEATURES_STORAGE_PREFIX = 'demoweb0d_features:';

function readSelectedFeaturesDraft(slug: string): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(`${FEATURES_STORAGE_PREFIX}${slug}:v1`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [];
  } catch {
    return [];
  }
}

function saveSelectedFeaturesDraft(slug: string, ids: string[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(`${FEATURES_STORAGE_PREFIX}${slug}:v1`, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

function readCoEditDraft(slug: string): InstantPersonalizationInput | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(`${COEDIT_STORAGE_PREFIX}${slug}:v1`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as InstantPersonalizationInput;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveCoEditDraft(slug: string, draft: InstantPersonalizationInput): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(`${COEDIT_STORAGE_PREFIX}${slug}:v1`, JSON.stringify(draft));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function clearCoEditDraft(slug: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(`${COEDIT_STORAGE_PREFIX}${slug}:v1`);
  } catch {
    // Ignore
  }
}

export interface DemoRouteUsePackPayload {
  pack: DemoIndustryPack;
  themeId: DemoThemeId;
  themeName: string;
  brandName?: string;
  phone?: string;
  accentHex?: string;
  city?: string;
  heroHeadline?: string;
  heroSubheadline?: string;
  industrySlug?: string;
  fromInstantSandbox?: boolean;
  fromCoEdit?: boolean;
  selectedFeatureIds?: string[];
  selectedFeatureTitles?: string[];
  estimatedMinVnd?: number;
  estimatedMaxVnd?: number;
  estimatedDays?: number;
}

export interface DemoRouteProps {
  slug: string;
  initialThemeId?: DemoThemeId | null;
  lang: Language;
  onUsePack: (payload: DemoRouteUsePackPayload) => void;
  onBackHome: () => void;
}

export default function DemoRoute({
  slug,
  initialThemeId,
  lang,
  onUsePack,
  onBackHome,
}: DemoRouteProps) {
  const isEn = lang === 'en';
  const [pack, setPack] = useState<DemoIndustryPack | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeThemeId, setActiveThemeId] = useState<DemoThemeId>(
    initialThemeId && isDemoThemeId(initialThemeId) ? initialThemeId : 'minimal_modern'
  );
  const [viewport, setViewport] = useState<DemoViewportMode>('desktop');
  const [actionToast, setActionToast] = useState<string | null>(null);

  // Instant Live Sandbox & Co-Edit state initialized from URL query params + saved draft
  const [instantInput, setInstantInput] = useState<InstantPersonalizationInput>(() => {
    if (typeof window === 'undefined') return {};
    const urlInput = parseInstantParamsFromSearch(window.location.search).input;
    const saved = readCoEditDraft(slug);
    return {
      ...(saved || {}),
      ...(urlInput.brandName ? { brandName: urlInput.brandName } : {}),
      ...(urlInput.phone ? { phone: urlInput.phone } : {}),
      ...(urlInput.accentHex ? { accentHex: urlInput.accentHex } : {}),
      ...(urlInput.city ? { city: urlInput.city } : {}),
    };
  });
  const [isInstantMode, setIsInstantMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return parseInstantParamsFromSearch(window.location.search).isInstantMode;
  });
  const [isCoEditMode, setIsCoEditMode] = useState(false);
  const [selectedFeatureIds, setSelectedFeatureIds] = useState<string[]>(() =>
    readSelectedFeaturesDraft(slug)
  );
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editBrand, setEditBrand] = useState(instantInput.brandName || '');
  const [editPhone, setEditPhone] = useState(instantInput.phone || '');
  const [editCity, setEditCity] = useState(instantInput.city || '');
  const [editAccent, setEditAccent] = useState(instantInput.accentHex || '');
  const [starterKitConfig, setStarterKitConfig] = useState<StarterKitPublicConfig | null>(null);
  const [starterKitModalOpen, setStarterKitModalOpen] = useState(false);

  // Load commercial Starter Kit public config (controls Master Switch & price display)
  useEffect(() => {
    let cancelled = false;
    fetch('/api/starter-kit/public-config', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; config?: StarterKitPublicConfig } | null) => {
        if (!cancelled && data?.ok && data.config) {
          setStarterKitConfig(data.config);
        }
      })
      .catch(() => {
        // Non-blocking: hide buy button gracefully if offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Re-sync Instant query params & saved Co-Edit draft if slug changes via SPA navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const parsed = parseInstantParamsFromSearch(window.location.search);
    const saved = readCoEditDraft(slug);
    const merged: InstantPersonalizationInput = {
      ...(saved || {}),
      ...(parsed.input.brandName ? { brandName: parsed.input.brandName } : {}),
      ...(parsed.input.phone ? { phone: parsed.input.phone } : {}),
      ...(parsed.input.accentHex ? { accentHex: parsed.input.accentHex } : {}),
      ...(parsed.input.city ? { city: parsed.input.city } : {}),
    };
    setInstantInput(merged);
    setSelectedFeatureIds(readSelectedFeaturesDraft(slug));
    setIsInstantMode(parsed.isInstantMode || Boolean(saved && sanitizeInstantPersonalization(saved).hasAnyOverride));
    setEditBrand(merged.brandName || '');
    setEditPhone(merged.phone || '');
    setEditCity(merged.city || '');
    setEditAccent(merged.accentHex || '');
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    const loadPack = async () => {
      try {
        const res = await fetch(`/api/demo-packs/${encodeURIComponent(slug)}`, {
          headers: { Accept: 'application/json' },
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const payload = (await res.json()) as { pack?: unknown };
          const checked = validateIndustryPack(payload?.pack ?? payload);
          if (checked.ok) {
            if (!cancelled) {
              setPack(checked.pack);
              if (!initialThemeId) {
                setActiveThemeId(checked.pack.recommendedThemes[0] || 'minimal_modern');
              }
              setLoading(false);
            }
            return;
          }
        }
      } catch {
        // Fallback to local seed packs below (e.g. offline preview / static build)
      }

      const fallbackSeed = await loadSeedDemoPack(slug);
      if (cancelled) return;
      if (fallbackSeed) {
        setPack(fallbackSeed);
        if (!initialThemeId) {
          setActiveThemeId(fallbackSeed.recommendedThemes[0] || 'minimal_modern');
        }
        setLoading(false);
        return;
      }

      setPack(null);
      setErrorMsg(
        isEn
          ? `Demo template "${slug}" was not found.`
          : `Không tìm thấy mẫu minh họa "${slug}".`
      );
      setLoading(false);
    };

    void loadPack();
    return () => {
      cancelled = true;
    };
  }, [slug, initialThemeId, isEn]);

  const sanitizedInstant = useMemo(
    () => sanitizeInstantPersonalization(instantInput),
    [instantInput]
  );

  const effectivePack = useMemo(() => {
    if (!pack) return null;
    if (!isInstantMode && !sanitizedInstant.hasAnyOverride) {
      return pack;
    }
    return personalizeDemoPack(pack, sanitizedInstant);
  }, [pack, isInstantMode, sanitizedInstant]);

  const resolved = useMemo(() => {
    if (!effectivePack) return null;
    return resolveBlueprint(effectivePack, activeThemeId);
  }, [effectivePack, activeThemeId]);

  // Sync document title when resolved
  useEffect(() => {
    if (!resolved) return;
    const prevTitle = document.title;
    const seoTitle = pickLocalizedText(resolved.seo.title, lang);
    if (seoTitle) {
      document.title = seoTitle;
    }
    return () => {
      document.title = prevTitle;
    };
  }, [resolved, lang]);

  const showToastMessage = (msg: string) => {
    setActionToast(msg);
    window.setTimeout(() => {
      setActionToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const syncInstantUrl = (next: InstantPersonalizationInput, themeIdOverride?: DemoThemeId) => {
    try {
      const clean = sanitizeInstantPersonalization(next);
      const url = new URL(window.location.href);
      if (clean.brandName) url.searchParams.set('brand', clean.brandName);
      else url.searchParams.delete('brand');
      if (clean.phone) url.searchParams.set('phone', clean.phone);
      else url.searchParams.delete('phone');
      if (clean.accentHex) url.searchParams.set('accent', clean.accentHex);
      else url.searchParams.delete('accent');
      if (clean.city) url.searchParams.set('city', clean.city);
      else url.searchParams.delete('city');
      if (themeIdOverride) {
        url.searchParams.set('theme', themeIdOverride);
      }
      if (isInstantMode || clean.hasAnyOverride) {
        url.searchParams.set('instant', '1');
      }
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    } catch {
      // Ignore history errors in restricted frames
    }
  };

  const handleSelectTheme = (nextThemeId: DemoThemeId) => {
    setActiveThemeId(nextThemeId);
    syncInstantUrl(instantInput, nextThemeId);
  };

  const handleCoEditPatch = (patch: Partial<InstantPersonalizationInput>) => {
    setInstantInput((prev) => {
      const merged: InstantPersonalizationInput = { ...prev, ...patch };
      saveCoEditDraft(slug, merged);
      syncInstantUrl(merged, activeThemeId);
      return merged;
    });
    if (patch.brandName !== undefined) setEditBrand(patch.brandName);
    if (patch.phone !== undefined) setEditPhone(patch.phone);
    if (patch.city !== undefined) setEditCity(patch.city);
    if (patch.accentHex !== undefined) setEditAccent(patch.accentHex);
    setIsInstantMode(true);
  };

  const handleToggleFeature = (featureId: string) => {
    setSelectedFeatureIds((prev) => {
      const next = prev.includes(featureId)
        ? prev.filter((id) => id !== featureId)
        : [...prev, featureId];
      saveSelectedFeaturesDraft(slug, next);
      return next;
    });
  };

  const handleResetCoEdit = () => {
    clearCoEditDraft(slug);
    saveSelectedFeaturesDraft(slug, []);
    setInstantInput({});
    setSelectedFeatureIds([]);
    setEditBrand('');
    setEditPhone('');
    setEditCity('');
    setEditAccent('');
    setIsInstantMode(false);
    syncInstantUrl({}, activeThemeId);
    showToastMessage(isEn ? 'Restored default template text & colors.' : 'Đã khôi phục chữ & màu mặc định của mẫu.');
  };

  const handleApplyQuickEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = sanitizeInstantPersonalization({
      ...instantInput,
      brandName: editBrand,
      phone: editPhone,
      city: editCity,
      accentHex: editAccent,
    });
    setInstantInput(next);
    saveCoEditDraft(slug, next);
    setEditBrand(next.brandName);
    setEditPhone(next.phone);
    setEditCity(next.city);
    setEditAccent(next.accentHex);
    setIsInstantMode(true);
    syncInstantUrl(next, activeThemeId);
    setIsEditOpen(false);
    showToastMessage(
      isEn ? 'Updated live draft preview.' : 'Đã cập nhật bản nháp tức thì.'
    );
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToastMessage(
        isEn ? 'Draft link copied to clipboard.' : 'Đã sao chép link bản nháp'
      );
    } catch {
      showToastMessage(
        isEn ? 'Copy the URL from your browser bar.' : 'Hãy sao chép đường dẫn trên thanh địa chỉ.'
      );
    }
  };

  const handlePreviewAction = (label: string) => {
    showToastMessage(
      isEn ? `Sample interaction: "${label}"` : `Tương tác minh họa: "${label}"`
    );
  };

  const liveEstimate = useMemo(
    () => estimateSelectedFeaturesPriceAndEta(selectedFeatureIds),
    [selectedFeatureIds]
  );
  const [isCreatingSnap, setIsCreatingSnap] = useState(false);

  const handleShareToBoss = async () => {
    if (!resolved || isCreatingSnap) return;
    setIsCreatingSnap(true);
    try {
      const res = await fetch('/api/demo-snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: resolved.slug,
          themeId: resolved.theme.id,
          brandName: sanitizedInstant.brandName || resolved.brandName,
          tagline: pickLocalizedText(resolved.tagline, lang),
          selectedFeatureIds,
          estimatedMinVnd: liveEstimate.estimatedMinVnd,
          estimatedMaxVnd: liveEstimate.estimatedMaxVnd,
          estimatedDays: liveEstimate.estimatedDays,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        shortId?: string;
        shareUrl?: string;
      };
      const shareUrl =
        json.shareUrl ||
        (json.shortId ? `${window.location.origin}/snap/${json.shortId}` : window.location.href);
      const priceText = `${formatCompactVndPrice(liveEstimate.estimatedMinVnd)}–${formatCompactVndPrice(liveEstimate.estimatedMaxVnd)} VNĐ`;
      const msg = buildZaloShareToBossMessage({
        brandName: sanitizedInstant.brandName || resolved.brandName,
        industryLabel: pickLocalizedText(resolved.industry, lang),
        snapshotUrl: shareUrl,
        estimatedRangeText: priceText,
        estimatedDays: liveEstimate.estimatedDays,
      });
      try {
        await navigator.clipboard.writeText(msg);
      } catch {
        // Ignore clipboard errors in restricted frames
      }
      showToastMessage(
        isEn
          ? `Share link copied (${shareUrl}) — paste into Zalo for your partner/boss.`
          : `Đã tạo link gửi Sếp/Đối tác & sao chép tin nhắn Zalo (${json.shortId ? `/snap/${json.shortId}` : 'đã copy'})!`
      );
    } catch {
      await handleCopyShareLink();
    } finally {
      setIsCreatingSnap(false);
    }
  };

  const handleUseThisPack = () => {
    if (!effectivePack || !resolved) return;
    trackDemoInteraction(
      effectivePack.slug,
      'toolbar',
      'use_pack',
      resolved.theme.id,
      lang,
      viewport
    );
    if (isInstantMode || sanitizedInstant.hasAnyOverride) {
      trackInstantSandboxConvertClick(effectivePack.slug, resolved.theme.id, lang);
    }
    const selectedFeatureTitles = selectedFeatureIds
      .map((id) => {
        const spec = findCatalogFeatureById(id);
        return spec ? (isEn ? spec.titleEn : spec.title) : '';
      })
      .filter(Boolean);

    onUsePack({
      pack: effectivePack,
      themeId: resolved.theme.id,
      themeName: pickLocalizedText(resolved.theme.name, lang),
      brandName: sanitizedInstant.brandName || undefined,
      phone: sanitizedInstant.phone || undefined,
      accentHex: sanitizedInstant.accentHex || undefined,
      city: sanitizedInstant.city || undefined,
      heroHeadline: sanitizedInstant.heroHeadline || undefined,
      heroSubheadline: sanitizedInstant.heroSubheadline || undefined,
      industrySlug: effectivePack.slug,
      fromInstantSandbox: isInstantMode || sanitizedInstant.hasAnyOverride,
      fromCoEdit:
        isCoEditMode ||
        Boolean(sanitizedInstant.heroHeadline || sanitizedInstant.heroSubheadline || sanitizedInstant.hasAnyOverride),
      selectedFeatureIds: selectedFeatureIds.length > 0 ? selectedFeatureIds : undefined,
      selectedFeatureTitles: selectedFeatureTitles.length > 0 ? selectedFeatureTitles : undefined,
      estimatedMinVnd: liveEstimate.estimatedMinVnd,
      estimatedMaxVnd: liveEstimate.estimatedMaxVnd,
      estimatedDays: liveEstimate.estimatedDays,
    });
  };

  const heroBlock = useMemo(() => {
    if (!resolved) return null;
    const found = resolved.blocks.find((b) => b.type === 'hero');
    return found && found.type === 'hero' ? found.data : null;
  }, [resolved]);

  const showInstantBar = Boolean(resolved && (isInstantMode || sanitizedInstant.hasAnyOverride));

  return (
    <div className={`min-h-screen flex flex-col bg-[#0F172A] text-white ${showInstantBar ? 'pb-24 sm:pb-20' : ''}`}>
      {/* Top Interactive Demo Toolbar */}
      <div
        data-testid="demo-route-toolbar"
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
              <p className="truncate text-xs font-bold text-white">
                {resolved ? resolved.brandName : slug}
              </p>
              {resolved && (
                <p className="truncate text-[11px] text-slate-400">
                  {pickLocalizedText(resolved.industry, lang)} ·{' '}
                  {pickLocalizedText(resolved.theme.name, lang)}
                </p>
              )}
            </div>
          </div>

          {/* 6 Theme Color Dots */}
          <div
            role="group"
            aria-label={isEn ? 'Choose visual theme' : 'Chọn phong cách giao diện'}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5"
          >
            {DEMO_THEME_LIST.map((theme) => {
              const isActive = activeThemeId === theme.id;
              const label = pickLocalizedText(theme.name, lang);
              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`demo-theme-${theme.id}`}
                  aria-label={label}
                  aria-pressed={isActive}
                  title={label}
                  onClick={() => handleSelectTheme(theme.id)}
                  className={`relative flex h-6 w-6 items-center justify-center rounded-full border transition-transform ${
                    isActive
                      ? 'scale-110 border-white ring-2 ring-white/40'
                      : 'border-slate-600 opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: theme.dotColor }}
                >
                  {isActive && <Check className="h-3 w-3 text-white drop-shadow" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          {/* Viewport Switcher + Use Template CTA */}
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={isEn ? 'Viewport frame' : 'Khung thiết bị'}
              className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-900/80 p-0.5"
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
                    data-testid={`demo-viewport-${vp.id}`}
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

            <button
              type="button"
              data-testid="demo-coedit-toggle-btn"
              aria-pressed={isCoEditMode}
              disabled={!resolved}
              onClick={() => setIsCoEditMode((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50 ${
                isCoEditMode
                  ? 'border-amber-400 bg-amber-400 text-[#0B192C]'
                  : 'border-slate-700 bg-slate-900/80 text-slate-100 hover:border-slate-500 hover:bg-slate-800'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isCoEditMode
                  ? isEn
                    ? 'Done editing'
                    : 'Đang chỉnh trực tiếp'
                  : isEn
                    ? 'Edit text & color'
                    : 'Chỉnh chữ & màu trực tiếp'}
              </span>
            </button>

            {starterKitConfig?.enabled && starterKitConfig.showOnDemoRoute && resolved && (
              <button
                type="button"
                data-testid="demo-buy-starter-kit-btn"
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

            {resolved && (
              <div
                data-testid="demo-live-price-eta-pill"
                className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 tabular-nums whitespace-nowrap"
                title={isEn ? 'Estimated delivery & turnkey range' : 'Khung dự toán trọn gói & thời gian bàn giao dự kiến'}
              >
                <span>
                  {formatCompactVndPrice(liveEstimate.estimatedMinVnd)}–
                  {formatCompactVndPrice(liveEstimate.estimatedMaxVnd)}
                </span>
                <span className="text-emerald-400/80">·</span>
                <span>~{liveEstimate.estimatedDays} {isEn ? 'days' : 'ngày'}</span>
              </div>
            )}

            {resolved && (
              <button
                type="button"
                data-testid="demo-share-boss-btn"
                disabled={isCreatingSnap}
                onClick={() => void handleShareToBoss()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-2 text-xs font-semibold text-slate-100 hover:border-slate-500 hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">
                  {isEn ? 'Share with Boss' : 'Gửi Sếp xem'}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="demo-use-template-btn"
              disabled={!resolved}
              onClick={handleUseThisPack}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-[#a60d26] transition-colors disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isCoEditMode || sanitizedInstant.hasAnyOverride || selectedFeatureIds.length > 0
                  ? isEn
                    ? `Lock setup${selectedFeatureIds.length > 0 ? ` (+${selectedFeatureIds.length})` : ''} -> $0 Quote`
                    : `Chốt cấu hình${selectedFeatureIds.length > 0 ? ` (+${selectedFeatureIds.length} tính năng)` : ''} -> Báo giá 0đ`
                  : isEn
                    ? 'Use this template'
                    : 'Dùng mẫu này'}
              </span>
            </button>
          </div>
        </div>

        {/* Co-Edit Inline Accent Color & Conversion Ribbon */}
        {isCoEditMode && resolved && (
          <div
            data-testid="demo-coedit-ribbon"
            className="border-t border-slate-800 bg-slate-900/95 px-4 py-2 sm:px-6"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-200">
                <span className="font-semibold text-amber-300">
                  {isEn ? 'Brand accent:' : 'Màu thương hiệu:'}
                </span>
                <div className="flex items-center gap-1.5">
                  {QUICK_ACCENT_SWATCHES.map((hex) => {
                    const active = sanitizedInstant.accentHex === hex;
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => handleCoEditPatch({ accentHex: active ? '' : hex })}
                        aria-label={hex}
                        aria-pressed={active}
                        className={`h-6 w-6 rounded-full border transition-transform ${
                          active
                            ? 'scale-110 border-white ring-2 ring-white/50'
                            : 'border-slate-600 hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-slate-500">
                    <span>{isEn ? 'Custom' : 'Tự chọn'}</span>
                    <input
                      type="color"
                      aria-label={isEn ? 'Pick custom brand color' : 'Chọn mã màu thương hiệu'}
                      value={sanitizedInstant.accentHex || resolved.theme.colors.accent}
                      onChange={(e) => handleCoEditPatch({ accentHex: e.target.value })}
                      className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </label>
                </div>
                <span className="hidden md:inline text-[11px] text-slate-400">
                  · {isEn ? 'Edit headline, subheadline & hotline right on the Hero below' : 'Sửa tên, tiêu đề Hero, phụ đề & hotline ngay khung bên dưới'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {sanitizedInstant.hasAnyOverride && (
                  <button
                    type="button"
                    data-testid="demo-coedit-reset-btn"
                    onClick={handleResetCoEdit}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>{isEn ? 'Reset' : 'Mặc định'}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="demo-coedit-submit-btn"
                  onClick={handleUseThisPack}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#a60d26]"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Lock this setup -> Get $0 quote'
                      : 'Chốt cấu hình này -> Nhận báo giá 0đ'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Demo Canvas */}
      <main className={`flex-1 ${viewport === 'desktop' ? '' : 'bg-slate-950 px-3 py-6 sm:px-6'}`}>
        {loading ? (
          <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-slate-300">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>{isEn ? 'Loading sample...' : 'Đang tải mẫu minh họa...'}</span>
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
        ) : viewport === 'mobile' ? (
          <div className="mx-auto flex flex-col items-center">
            {/* Smartphone Bezel Simulator (desktop/tablet screens) */}
            <div
              data-testid="demo-smartphone-bezel"
              className="w-full max-w-[412px] overflow-hidden bg-slate-900 shadow-2xl sm:rounded-[44px] sm:border-[10px] sm:border-slate-800 sm:ring-1 sm:ring-slate-700/80"
            >
              {/* Status Bar + Dynamic Island */}
              <div
                aria-hidden="true"
                className="hidden sm:flex items-center justify-between bg-[#090D16] px-6 py-2.5 text-[11px] font-semibold text-slate-200 select-none"
              >
                <span className="tabular-nums">9:41</span>
                <div className="h-5 w-24 rounded-full bg-black ring-1 ring-slate-800" />
                <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
                  <span>5G</span>
                  <span className="inline-block h-2.5 w-4 rounded-sm border border-slate-400 p-[1px]">
                    <span className="block h-full w-3/4 rounded-[1px] bg-emerald-400" />
                  </span>
                </div>
              </div>

              {/* Scrollable Smartphone Screen */}
              <div className="w-full overflow-x-clip bg-[var(--demo-bg)] sm:max-h-[78vh] sm:overflow-y-auto">
                <DemoRenderer
                  resolved={resolved}
                  viewport={viewport}
                  interactive={true}
                  lang={lang}
                  framedPreview={true}
                  selectedFeatureIds={selectedFeatureIds}
                  onToggleFeature={handleToggleFeature}
                  onApplyFeatures={handleUseThisPack}
                  onAction={handlePreviewAction}
                  onTrackInteraction={(blockType, action) =>
                    trackDemoInteraction(resolved.slug, blockType, action, resolved.theme.id, lang, viewport)
                  }
                  coEdit={
                    isCoEditMode && heroBlock
                      ? {
                          enabled: true,
                          brandName: instantInput.brandName ?? resolved.brandName,
                          headline:
                            instantInput.heroHeadline ?? pickLocalizedText(heroBlock.headline, lang),
                          subheadline:
                            instantInput.heroSubheadline ??
                            pickLocalizedText(heroBlock.subheadline, lang),
                          phone: instantInput.phone ?? '',
                          onChange: handleCoEditPatch,
                        }
                      : undefined
                  }
                />
              </div>

              {/* Home Indicator */}
              <div
                aria-hidden="true"
                className="hidden sm:flex items-center justify-center bg-[#090D16] py-2"
              >
                <div className="h-1 w-28 rounded-full bg-slate-600" />
              </div>
            </div>
          </div>
        ) : viewport === 'tablet' ? (
          <div className="mx-auto flex flex-col items-center">
            {/* Tablet Frame Simulator */}
            <div
              data-testid="demo-tablet-frame"
              className="w-full max-w-[792px] overflow-hidden bg-slate-900 shadow-2xl sm:rounded-[30px] sm:border-[12px] sm:border-slate-800 sm:ring-1 sm:ring-slate-700/80"
            >
              <div
                aria-hidden="true"
                className="hidden sm:flex items-center justify-center bg-[#090D16] py-2"
              >
                <div className="h-2 w-2 rounded-full bg-slate-700" />
              </div>
              <div className="w-full overflow-x-clip bg-[var(--demo-bg)] sm:max-h-[80vh] sm:overflow-y-auto">
                <DemoRenderer
                  resolved={resolved}
                  viewport={viewport}
                  interactive={true}
                  lang={lang}
                  framedPreview={true}
                  selectedFeatureIds={selectedFeatureIds}
                  onToggleFeature={handleToggleFeature}
                  onApplyFeatures={handleUseThisPack}
                  onAction={handlePreviewAction}
                  onTrackInteraction={(blockType, action) =>
                    trackDemoInteraction(resolved.slug, blockType, action, resolved.theme.id, lang, viewport)
                  }
                  coEdit={
                    isCoEditMode && heroBlock
                      ? {
                          enabled: true,
                          brandName: instantInput.brandName ?? resolved.brandName,
                          headline:
                            instantInput.heroHeadline ?? pickLocalizedText(heroBlock.headline, lang),
                          subheadline:
                            instantInput.heroSubheadline ??
                            pickLocalizedText(heroBlock.subheadline, lang),
                          phone: instantInput.phone ?? '',
                          onChange: handleCoEditPatch,
                        }
                      : undefined
                  }
                />
              </div>
            </div>
          </div>
        ) : (
          <DemoRenderer
            resolved={resolved}
            viewport={viewport}
            interactive={true}
            lang={lang}
            selectedFeatureIds={selectedFeatureIds}
            onToggleFeature={handleToggleFeature}
            onApplyFeatures={handleUseThisPack}
            onAction={handlePreviewAction}
            onTrackInteraction={(blockType, action) =>
              trackDemoInteraction(resolved.slug, blockType, action, resolved.theme.id, lang, viewport)
            }
            coEdit={
              isCoEditMode && heroBlock
                ? {
                    enabled: true,
                    brandName: instantInput.brandName ?? resolved.brandName,
                    headline:
                      instantInput.heroHeadline ?? pickLocalizedText(heroBlock.headline, lang),
                    subheadline:
                      instantInput.heroSubheadline ??
                      pickLocalizedText(heroBlock.subheadline, lang),
                    phone: instantInput.phone ?? '',
                    onChange: handleCoEditPatch,
                  }
                : undefined
            }
          />
        )}
      </main>

      {/* Instant Live Sandbox Sticky Conversion Bar */}
      {showInstantBar && resolved && (
        <div
          data-testid="instant-sandbox-sticky-bar"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-700/80 bg-[#0B192C]/95 px-3 py-2.5 backdrop-blur-md shadow-2xl sm:px-6"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-snug text-slate-200 sm:text-sm">
              {isEn ? (
                <>
                  Instant draft for <strong className="font-bold text-white">{resolved.brandName}</strong> — Every booking/quote button is live to test
                </>
              ) : (
                <>
                  Bản nháp tức thì cho <strong className="font-bold text-white">{resolved.brandName}</strong> — Mọi nút đặt lịch/báo giá đều bấm thử được
                </>
              )}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="instant-edit-toggle-btn"
                onClick={() => setIsEditOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Quick edit' : 'Chỉnh nhanh'}</span>
              </button>

              <button
                type="button"
                data-testid="instant-copy-link-btn"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Copy share link' : 'Copy link gửi đồng đội'}</span>
              </button>

              <button
                type="button"
                data-testid="instant-upgrade-cta-btn"
                onClick={handleUseThisPack}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-1.5 text-xs font-bold text-white shadow hover:bg-[#a60d26] transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isEn ? 'Upgrade to 100% Custom ($0)' : 'Nâng cấp thành bản Custom 100% (0đ)'}
                </span>
              </button>
            </div>
          </div>

          {/* Inline Quick Edit Popover */}
          {isEditOpen && (
            <div
              role="dialog"
              aria-label={isEn ? 'Quick customize draft' : 'Chỉnh nhanh bản nháp'}
              className="mx-auto mt-3 max-w-4xl rounded-xl border border-slate-700 bg-slate-900 p-4 text-left shadow-xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-bold text-white">
                  {isEn
                    ? 'Customize live preview (updates URL instantly)'
                    : 'Chỉnh tên thương hiệu, SĐT và màu chủ đạo ngay lập tức'}
                </p>
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  aria-label={isEn ? 'Close' : 'Đóng'}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <form
                onSubmit={handleApplyQuickEdit}
                className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end"
              >
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {isEn ? 'Brand Name' : 'Tên thương hiệu'}
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={editBrand}
                    onChange={(e) => setEditBrand(e.target.value)}
                    placeholder={isEn ? 'e.g. An Tam Dental' : 'VD: Nha khoa An Tâm'}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {isEn ? 'Phone / Zalo' : 'SĐT / Zalo'}
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="090x xxx xxx"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {isEn ? 'City / Area' : 'Khu vực (tùy chọn)'}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    placeholder={isEn ? 'Ho Chi Minh City' : 'TP.HCM / Hà Nội'}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-1.5">
                    {QUICK_ACCENT_SWATCHES.map((hex) => {
                      const active = editAccent.toUpperCase() === hex;
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setEditAccent(active ? '' : hex)}
                          aria-label={hex}
                          className={`h-6 w-6 rounded-full border ${
                            active ? 'border-white ring-2 ring-white/50 scale-110' : 'border-slate-600'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#0B192C] hover:bg-slate-100 transition-colors"
                  >
                    {isEn ? 'Apply changes' : 'Áp dụng ngay'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {actionToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 z-50 rounded-lg border border-slate-700 bg-[#0B192C] px-4 py-2.5 text-xs font-medium text-white shadow-xl ${
            showInstantBar ? 'bottom-20 sm:bottom-16' : 'bottom-4'
          }`}
        >
          {actionToast}
        </div>
      )}

      {starterKitModalOpen && starterKitConfig && resolved && (
        <Suspense fallback={null}>
          <StarterKitModal
            isOpen={starterKitModalOpen}
            onClose={() => setStarterKitModalOpen(false)}
            lang={lang}
            publicConfig={starterKitConfig}
            snapshot={{
              brandName: sanitizedInstant.brandName || resolved.brandName,
              industrySlug: resolved.slug,
              industryLabel: pickLocalizedText(resolved.industry, lang),
              themeId: resolved.theme.id,
              accentHex: sanitizedInstant.accentHex || resolved.theme.colors.accent,
              tagline: pickLocalizedText(resolved.tagline, lang),
              heroHeadline:
                sanitizedInstant.heroHeadline ||
                (heroBlock ? pickLocalizedText(heroBlock.headline, lang) : resolved.brandName),
              heroSubheadline:
                sanitizedInstant.heroSubheadline ||
                (heroBlock ? pickLocalizedText(heroBlock.subheadline, lang) : undefined),
              city: sanitizedInstant.city,
              phone: sanitizedInstant.phone,
              lang,
              sourceRoute: 'demo',
              selectedFeatureIds,
              selectedFeatureTitles: selectedFeatureIds
                .map((id) => findCatalogFeatureById(id)?.title || id)
                .filter(Boolean),
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
