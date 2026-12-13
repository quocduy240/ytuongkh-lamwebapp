import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Loader2, Monitor, Smartphone, Sparkles, Tablet } from 'lucide-react';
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
import { trackDemoInteraction } from '../services/analyticsService';

export interface DemoRouteUsePackPayload {
  pack: DemoIndustryPack;
  themeId: DemoThemeId;
  themeName: string;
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

  const resolved = useMemo(() => {
    if (!pack) return null;
    return resolveBlueprint(pack, activeThemeId);
  }, [pack, activeThemeId]);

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

  const handleSelectTheme = (nextThemeId: DemoThemeId) => {
    setActiveThemeId(nextThemeId);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('theme', nextThemeId);
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    } catch {
      // Ignore history errors in restricted frames
    }
  };

  const handlePreviewAction = (label: string) => {
    setActionToast(
      isEn
        ? `Sample interaction: "${label}"`
        : `Tương tác minh họa: "${label}"`
    );
    window.setTimeout(() => {
      setActionToast((prev) => (prev && prev.includes(label) ? null : prev));
    }, 2400);
  };

  const handleUseThisPack = () => {
    if (!pack || !resolved) return;
    trackDemoInteraction(pack.slug, 'toolbar', 'use_pack', resolved.theme.id, lang, viewport);
    onUsePack({
      pack,
      themeId: resolved.theme.id,
      themeName: pickLocalizedText(resolved.theme.name, lang),
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0F172A] text-white">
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
              data-testid="demo-use-template-btn"
              disabled={!resolved}
              onClick={handleUseThisPack}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-[#a60d26] transition-colors disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Use this template' : 'Dùng mẫu này'}</span>
            </button>
          </div>
        </div>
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
        ) : (
          <DemoRenderer
            resolved={resolved}
            viewport={viewport}
            interactive={true}
            lang={lang}
            onAction={handlePreviewAction}
            onTrackInteraction={(blockType, action) =>
              trackDemoInteraction(resolved.slug, blockType, action, resolved.theme.id, lang, viewport)
            }
          />
        )}
      </main>

      {actionToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 rounded-lg border border-slate-700 bg-[#0B192C] px-4 py-2.5 text-xs font-medium text-white shadow-xl"
        >
          {actionToast}
        </div>
      )}
    </div>
  );
}
