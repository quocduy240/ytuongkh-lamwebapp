import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, ExternalLink, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import type { DemoIndustryPack, DemoThemeId } from '../types/demoEngine';
import { DemoRenderer } from './DemoRenderer';
import { personalizePack } from './personalize';
import { resolveBlueprint } from './resolveBlueprint';
import { DEMO_THEMES } from './themes';
import { formatCompactVndPrice } from '../data/demoFeatureCatalog';

interface SnapshotApiData {
  shortId: string;
  slug: string;
  themeId: DemoThemeId;
  overrides: {
    brandName?: string;
    tagline?: string;
    accent?: string;
  };
  selectedFeatures: string[];
  estimatedMinVnd: number;
  estimatedMaxVnd: number;
  estimatedDays: number;
  parentDealToken: string;
  views: number;
  uniqueDevices: number;
}

interface SnapRouteProps {
  shortId: string;
  lang: 'vi' | 'en';
  onBackHome: () => void;
  onOpenCustomize?: (slug: string, themeId: DemoThemeId) => void;
  onOpenDealRoom?: (dealToken: string) => void;
}

export default function SnapRoute({
  shortId,
  lang,
  onBackHome,
  onOpenCustomize,
  onOpenDealRoom,
}: SnapRouteProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<SnapshotApiData | null>(null);
  const [pack, setPack] = useState<DemoIndustryPack | null>(null);

  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
    }
    meta.content = 'noindex, nofollow, noarchive';
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void fetch(`/api/demo-snapshot/${encodeURIComponent(shortId)}?countView=1`)
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
          snapshot?: SnapshotApiData;
          pack?: DemoIndustryPack | null;
        } | null;
        if (cancelled) return;
        if (!res.ok || !data?.ok || !data.snapshot || !data.pack) {
          setError(data?.error || 'Không tìm thấy link chia sẻ Demo này.');
          setLoading(false);
          return;
        }
        setSnapshot(data.snapshot);
        setPack(data.pack);
        const brandLabel = data.snapshot.overrides?.brandName || data.pack.brandName;
        document.title = `Bản xem trước Website ${brandLabel} — DemoWeb0đ`;
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Không thể tải bản xem trước lúc này.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [shortId]);

  const resolvedDemo = useMemo(() => {
    if (!pack || !snapshot) return null;
    const personalized = personalizePack(pack, snapshot.overrides);
    return resolveBlueprint(personalized.pack, snapshot.themeId);
  }, [pack, snapshot]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0F172A] px-4 text-white">
        <Loader2 className="h-7 w-7 animate-spin text-amber-400" />
        <p className="text-sm font-medium text-slate-300">
          {lang === 'en' ? 'Loading shared website preview...' : 'Đang mở bản xem trước Website...'}
        </p>
      </div>
    );
  }

  if (error || !snapshot || !resolvedDemo) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFBFD] px-4 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-base font-bold text-[#0B192C]">
            {error || 'Link xem trước không tồn tại hoặc đã hết hạn.'}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Bạn có thể quay về thư viện 30 mẫu ngành để tự tạo bản xem trước mới hoàn toàn miễn phí.
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0B192C] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Về trang chủ DemoWeb0đ
          </button>
        </div>
      </div>
    );
  }

  const theme = DEMO_THEMES[snapshot.themeId] || DEMO_THEMES.minimal_modern;
  const priceLabel =
    snapshot.estimatedMinVnd > 0
      ? `${formatCompactVndPrice(snapshot.estimatedMinVnd)} – ${formatCompactVndPrice(
          Math.max(snapshot.estimatedMaxVnd, snapshot.estimatedMinVnd),
        )}`
      : '4.9tr – 9.5tr';

  return (
    <div className="min-h-screen bg-[#0F172A] pb-20" data-testid="snap-route-page">
      <div className="sticky top-0 z-40 border-b border-white/10 bg-[#0B192C]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-white hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">DemoWeb0đ</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <p className="truncate text-xs font-bold text-white sm:text-sm">
                  {resolvedDemo.brandName}
                </p>
                <span className="hidden rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 sm:inline">
                  {theme.name.vi}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Ước tính: <strong className="text-amber-300">{priceLabel}</strong> · ~{snapshot.estimatedDays} ngày bàn giao
                {snapshot.selectedFeatures.length > 0 ? ` · ${snapshot.selectedFeatures.length} tính năng chọn sẵn` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {snapshot.parentDealToken && (
              <button
                type="button"
                data-testid="snap-open-deal-btn"
                onClick={() => {
                  if (onOpenDealRoom) {
                    onOpenDealRoom(snapshot.parentDealToken);
                  } else {
                    window.location.href = `/deal/${encodeURIComponent(snapshot.parentDealToken)}`;
                  }
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 text-xs font-bold text-white shadow-sm hover:bg-[#A60D26]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mở phòng chốt cọc
              </button>
            )}
            <button
              type="button"
              data-testid="snap-customize-btn"
              onClick={() => {
                if (onOpenCustomize) {
                  onOpenCustomize(snapshot.slug, snapshot.themeId);
                } else {
                  window.location.href = `/mau/${encodeURIComponent(snapshot.slug)}?theme=${encodeURIComponent(snapshot.themeId)}`;
                }
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-[#0B192C] hover:bg-slate-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Tùy biến mẫu này
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1440px]">
        <DemoRenderer
          resolved={resolvedDemo}
          viewport="desktop"
          interactive
          lang={lang}
          selectedFeatureIds={snapshot.selectedFeatures}
        />
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0B192C]/95 px-4 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 text-xs text-slate-200">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Bản chia sẻ nhanh (không chứa số điện thoại cá nhân) · Xem bản chạy thử 0đ trước khi cọc.
            </span>
          </div>
          <span className="hidden shrink-0 font-mono text-[11px] text-slate-400 sm:inline">
            #{snapshot.shortId}
          </span>
        </div>
      </div>
    </div>
  );
}
