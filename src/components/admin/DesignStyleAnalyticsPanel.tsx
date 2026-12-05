import { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Eye,
  Link2,
  Monitor,
  Smartphone,
  Tablet,
  TrendingUp,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { computeDesignStylePopularity } from '../../services/analyticsService';
import { DemoStyleId } from '../../types/ideaForm';

interface DesignStyleAnalyticsPanelProps {
  onPreviewDemo: (styleId: DemoStyleId) => void;
}

export function DesignStyleAnalyticsPanel({ onPreviewDemo }: DesignStyleAnalyticsPanelProps) {
  const { lang, catalog, analyticsEvents, liveAnalyticsCount, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const [rangeDays, setRangeDays] = useState<7 | 30 | 0>(30);

  const report = useMemo(
    () => computeDesignStylePopularity(analyticsEvents, catalog, rangeDays),
    [analyticsEvents, catalog, rangeDays]
  );

  const maxStyleViews = Math.max(1, ...report.styles.map((s) => s.views));
  const analyticsCfg = siteSettings.analytics;
  const providerLabel =
    analyticsCfg?.provider === 'ga4'
      ? 'First-Party + GA4'
      : analyticsCfg?.provider === 'plausible'
        ? 'First-Party + Plausible'
        : analyticsCfg?.provider === 'hybrid'
          ? 'First-Party + GA4 + Plausible'
          : isEn
            ? 'Privacy-First (Cookie-Free)'
            : 'Ẩn danh không Cookie (Privacy-First)';

  return (
    <section
      aria-label={isEn ? 'Design Style Popularity Analytics' : 'Thống kê Độ phổ biến Phong cách Thiết kế'}
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
    >
      {/* Header & Timeframe Filter */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#C8102E] shrink-0" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#0B192C]">
              {isEn
                ? 'DemoShowcaseModal — Design Style Popularity & Page Views'
                : 'Thống kê Độ phổ biến Phong cách Demo & Lượt xem trang'}
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {isEn
              ? `Mode: ${providerLabel} · Live Firestore events: ${liveAnalyticsCount} · Zero PII & zero tracking cookies.`
              : `Chế độ: ${providerLabel} · Sự kiện thật từ Firestore: ${liveAnalyticsCount} · Không lưu dữ liệu cá nhân (PII) và không dùng cookie.`}
          </p>
        </div>

        <div
          className="inline-flex items-center rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5 text-xs shrink-0"
          role="group"
          aria-label={isEn ? 'Analytics timeframe' : 'Khoảng thời gian thống kê'}
        >
          {(
            [
              { value: 7 as const, vi: '7 ngày', en: '7 Days' },
              { value: 30 as const, vi: '30 ngày', en: '30 Days' },
              { value: 0 as const, vi: 'Tất cả', en: 'All Time' },
            ]
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setRangeDays(opt.value)}
              className={`rounded-md px-2.5 py-1 font-semibold transition-colors whitespace-nowrap ${
                rangeDays === opt.value
                  ? 'bg-[#0B192C] text-white'
                  : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              {isEn ? opt.en : opt.vi}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'Page Views' : 'Lượt xem trang'}
          </p>
          <p className="mt-1 font-display text-xl font-extrabold text-[#0B192C] tabular-nums">
            {report.totalPageViews}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {report.uniqueSessions} {isEn ? 'anonymous sessions' : 'phiên ẩn danh'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'Demo Style Views' : 'Lượt xem mẫu phong cách'}
          </p>
          <p className="mt-1 font-display text-xl font-extrabold text-[#0B192C] tabular-nums">
            {report.totalStyleViews}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {report.totalModalOpens} {isEn ? 'modal opens' : 'lần mở hộp mẫu'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'Style Applies (Chosen)' : 'Lượt bấm Áp dụng mẫu'}
          </p>
          <p className="mt-1 font-display text-xl font-extrabold text-[#C8102E] tabular-nums">
            {report.totalStyleApplies}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {report.overallApplyRatePct}% {isEn ? 'view-to-apply rate' : 'tỷ lệ chốt chọn mẫu'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-[#0B192C] p-3.5 text-white">
          <p className="text-[11px] font-medium text-slate-300">
            {isEn ? 'Most Popular Style' : 'Phong cách được chuộng nhất'}
          </p>
          <p className="mt-1 font-display text-sm font-bold truncate">
            {report.topStyle
              ? isEn
                ? report.topStyle.labelEn
                : report.topStyle.labelVi
              : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-300 tabular-nums">
            {report.topStyle
              ? `${report.topStyle.views} ${isEn ? 'views' : 'lượt xem'} · ${report.topStyle.applies} ${isEn ? 'applies' : 'chọn'}`
              : isEn
                ? 'No demo views yet'
                : 'Chưa có lượt xem mẫu'}
          </p>
        </div>
      </div>

      {/* Ranked Design Style Leaderboard */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-[#0B192C]" aria-hidden="true" />
            <span>
              {isEn
                ? 'Popularity Ranking across 6 Design Styles'
                : 'Bảng xếp hạng mức độ quan tâm 6 phong cách thiết kế'}
            </span>
          </span>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {isEn ? 'Sorted by views & applies' : 'Xếp theo lượt xem & áp dụng'}
          </span>
        </div>

        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {report.styles.map((stat, idx) => {
            const barWidthPct = Math.round((stat.views / maxStyleViews) * 100);
            const primarySwatch = stat.swatches[stat.swatches.length - 1] || '#0B192C';
            return (
              <div
                key={stat.styleId}
                className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 font-mono text-xs font-bold text-slate-400 tabular-nums">
                      #{idx + 1}
                    </span>
                    <span
                      className="h-3 w-3 shrink-0 rounded-sm border border-slate-300"
                      style={{ backgroundColor: primarySwatch }}
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-sm text-[#0B192C] truncate">
                      {isEn ? stat.labelEn : stat.labelVi}
                    </span>
                    <span className="hidden md:inline font-mono text-[11px] text-slate-400">
                      {stat.styleId}
                    </span>
                  </div>

                  {/* Relative Popularity Bar */}
                  <div className="flex items-center gap-3 pl-7">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          idx === 0 ? 'bg-[#C8102E]' : 'bg-[#0B192C]'
                        }`}
                        style={{ width: `${Math.max(stat.views > 0 ? 6 : 0, barWidthPct)}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                      {stat.shareOfViewsPct}%
                    </span>
                  </div>
                </div>

                {/* Metrics & Quick Preview */}
                <div className="flex flex-wrap items-center gap-3 pl-7 sm:pl-0 shrink-0 text-xs tabular-nums">
                  <span
                    className="inline-flex items-center gap-1 font-semibold text-[#0B192C]"
                    title={isEn ? 'Style Views' : 'Lượt xem phong cách'}
                  >
                    <Eye className="h-3.5 w-3.5 text-slate-400" />
                    <span>{stat.views}</span>
                  </span>

                  <span
                    className="inline-flex items-center gap-1 font-semibold text-emerald-700"
                    title={isEn ? 'Applied to Brief' : 'Khách bấm áp dụng'}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {stat.applies} ({stat.conversionRatePct}%)
                    </span>
                  </span>

                  <span
                    className="inline-flex items-center gap-1 text-slate-500"
                    title={isEn ? 'Share Link Copies' : 'Lượt chép link chia sẻ'}
                  >
                    <Link2 className="h-3.5 w-3.5 text-slate-400" />
                    <span>{stat.linkCopies}</span>
                  </span>

                  <span
                    className="hidden lg:inline-flex items-center gap-2 border-l border-slate-200 pl-3 text-[11px] text-slate-500"
                    title={isEn ? 'Viewport previews (Desktop / Tablet / Mobile)' : 'Thiết bị xem thử'}
                  >
                    <span className="inline-flex items-center gap-0.5">
                      <Monitor className="h-3 w-3" />
                      {stat.viewports.desktop}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <Tablet className="h-3 w-3" />
                      {stat.viewports.tablet}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <Smartphone className="h-3 w-3" />
                      {stat.viewports.mobile}
                    </span>
                  </span>

                  <button
                    type="button"
                    onClick={() => onPreviewDemo(stat.styleId)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                  >
                    {isEn ? 'Preview' : 'Xem mẫu'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Page Views Strip */}
      {report.topPages.length > 0 && (
        <div className="border-t border-slate-200 pt-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-2.5">
            <Activity className="h-3.5 w-3.5 text-[#0B192C]" aria-hidden="true" />
            <span>{isEn ? 'Top Page Views' : 'Các trang được truy cập nhiều nhất'}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {report.topPages.map((pg) => (
              <div
                key={pg.path}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <span className="font-mono text-[11px] text-slate-600 truncate" title={pg.path}>
                  {pg.path}
                </span>
                <span className="font-mono font-bold text-[#0B192C] tabular-nums shrink-0">
                  {pg.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
