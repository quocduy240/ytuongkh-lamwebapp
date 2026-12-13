import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Monitor,
  MousePointerClick,
  RefreshCw,
  Smartphone,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppContext } from '../../context/AppContext';
import { loadLocalAnalyticsEvents } from '../../services/analyticsService';
import type { AnalyticsEventRecord } from '../../types/ideaForm';

type RangeDaysFilter = 7 | 30;
type DeviceFilter = 'all' | 'mobile' | 'desktop';

interface FunnelStageDatum {
  key: string;
  label: string;
  shortLabel: string;
  sessions: number;
  events: number;
  stepRatePct: number | null;
  fill: string;
}

const FIELD_LABELS: Record<string, { vi: string; en: string }> = {
  websiteType: { vi: 'Loại hình website', en: 'Website type' },
  existingDomain: { vi: 'Tên miền hiện có', en: 'Existing domain' },
  referenceLinks: { vi: 'Link tham khảo', en: 'Reference links' },
  fullName: { vi: 'Họ và tên', en: 'Full name' },
  phoneZalo: { vi: 'SĐT / Zalo / Liên hệ', en: 'Phone / Zalo / Contact' },
  email: { vi: 'Email', en: 'Email' },
  businessSummary: { vi: 'Mô tả kinh doanh', en: 'Business summary' },
  brandName: { vi: 'Tên thương hiệu', en: 'Brand name' },
};

const HERO_CTA_LABELS: Record<string, { vi: string; en: string }> = {
  slide_01: { vi: 'CTA Slide 01', en: 'Slide 01 CTA' },
  slide_02: { vi: 'CTA Slide 02', en: 'Slide 02 CTA' },
  slide_03: { vi: 'CTA Slide 03', en: 'Slide 03 CTA' },
  slide_04: { vi: 'CTA Slide 04', en: 'Slide 04 CTA' },
  slide_05: { vi: 'CTA Slide 05', en: 'Slide 05 CTA' },
  live_projects: { vi: 'Xem dự án thật', en: 'See Live Projects' },
};

const ZALO_SOURCE_LABELS: Record<string, { vi: string; en: string }> = {
  floating: { vi: 'Nút Zalo nổi', en: 'Floating Zalo button' },
  thank_you: { vi: 'Trang Cảm ơn (Fast-Track)', en: 'Thank-You Fast-Track' },
};

const SUBMIT_ERROR_LABELS: Record<string, { vi: string; en: string }> = {
  cooldown: { vi: 'Chống spam (Cooldown)', en: 'Cooldown rate limit' },
  turnstile: { vi: 'Xác thực Turnstile', en: 'Turnstile verification' },
  time_trap: { vi: 'Thao tác quá nhanh', en: 'Time trap' },
  honeypot: { vi: 'Honeypot (Bot)', en: 'Honeypot trap' },
  network: { vi: 'Lỗi mạng / Webhook', en: 'Network / Webhook' },
};

const FUNNEL_COLORS = [
  '#0B192C',
  '#1E3A5F',
  '#2D5A88',
  '#0E7490',
  '#059669',
  '#C8102E',
];

function formatFieldName(field: string, isEn: boolean): string {
  const entry = FIELD_LABELS[field];
  if (entry) return isEn ? entry.en : entry.vi;
  return field;
}

export function AdminConversionFunnelPanel() {
  const { lang, analyticsEvents } = useAppContext();
  const isEn = lang === 'en';

  const [expanded, setExpanded] = useState(true);
  const [rangeDays, setRangeDays] = useState<RangeDaysFilter>(7);
  const [deviceFilter, setDeviceFilter] = useState<DeviceFilter>('all');
  const [localRefreshTick, setLocalRefreshTick] = useState(0);

  const mergedEvents = useMemo<AnalyticsEventRecord[]>(() => {
    void localRefreshTick;
    const map = new Map<string, AnalyticsEventRecord>();
    for (const evt of analyticsEvents) {
      map.set(evt.id, evt);
    }
    for (const localEvt of loadLocalAnalyticsEvents()) {
      if (!map.has(localEvt.id)) {
        map.set(localEvt.id, localEvt);
      }
    }
    return Array.from(map.values());
  }, [analyticsEvents, localRefreshTick]);

  const filteredEvents = useMemo(() => {
    const cutoffMs = Date.now() - rangeDays * 24 * 3600 * 1000;
    return mergedEvents.filter((evt) => {
      const ts = Date.parse(evt.createdAt);
      if (!Number.isNaN(ts) && ts < cutoffMs) return false;
      if (deviceFilter === 'mobile') {
        return evt.viewport === 'mobile';
      }
      if (deviceFilter === 'desktop') {
        return evt.viewport === 'desktop' || evt.viewport === 'tablet';
      }
      return true;
    });
  }, [mergedEvents, rangeDays, deviceFilter]);

  const metrics = useMemo(() => {
    const stageSessions: Record<string, Set<string>> = {
      page_view: new Set(),
      form_view: new Set(),
      form_start: new Set(),
      step_1_complete: new Set(),
      step_2_complete: new Set(),
      form_submit_success: new Set(),
    };
    const stageCounts: Record<string, number> = {
      page_view: 0,
      form_view: 0,
      form_start: 0,
      step_1_complete: 0,
      step_2_complete: 0,
      form_submit_success: 0,
    };

    const validationFieldMap = new Map<string, number>();
    const zaloSourceMap = new Map<string, number>();
    const heroCtaMap = new Map<string, number>();
    const submitErrorMap = new Map<string, number>();
    const demoSlugStats = new Map<
      string,
      {
        slug: string;
        interactions: number;
        sessions: Set<string>;
        usePackClicks: number;
        usePackSessions: Set<string>;
      }
    >();
    const allDemoSessions = new Set<string>();
    const allUsePackSessions = new Set<string>();
    let totalDemoInteractions = 0;

    const getDemoStat = (slug: string) => {
      let existing = demoSlugStats.get(slug);
      if (!existing) {
        existing = {
          slug,
          interactions: 0,
          sessions: new Set(),
          usePackClicks: 0,
          usePackSessions: new Set(),
        };
        demoSlugStats.set(slug, existing);
      }
      return existing;
    };

    let totalValidationErrors = 0;
    let totalZaloClicks = 0;
    let totalHeroClicks = 0;
    let totalSubmitAttempts = 0;
    let totalSubmitErrors = 0;

    for (const evt of filteredEvents) {
      const sessionKey = evt.sessionHash || evt.id;

      if (evt.eventType === 'page_view') {
        stageSessions.page_view.add(sessionKey);
        stageCounts.page_view += 1;
        if (evt.pagePath.startsWith('/mau/')) {
          const slug = evt.pagePath.replace(/^\/mau\//, '').split('/')[0] || '';
          if (slug) {
            allDemoSessions.add(sessionKey);
            getDemoStat(slug).sessions.add(sessionKey);
          }
        }
      } else if (evt.eventType === 'demo_interaction') {
        totalDemoInteractions += 1;
        const reasonParts = String(evt.meta?.reason || '').split(':');
        const slugFromReason = reasonParts[0]?.trim();
        const actionFromReason = reasonParts[2]?.trim();
        const slugFromPath = evt.pagePath.startsWith('/mau/')
          ? evt.pagePath.replace(/^\/mau\//, '').split('/')[0]
          : '';
        const slug = slugFromReason || slugFromPath || 'demo';
        const stat = getDemoStat(slug);
        stat.interactions += 1;
        stat.sessions.add(sessionKey);
        allDemoSessions.add(sessionKey);
        if (actionFromReason === 'use_pack') {
          stat.usePackClicks += 1;
          stat.usePackSessions.add(sessionKey);
          allUsePackSessions.add(sessionKey);
        }
      } else if (evt.eventType === 'demo_style_apply') {
        allUsePackSessions.add(sessionKey);
      } else if (evt.eventType === 'form_view') {
        stageSessions.form_view.add(sessionKey);
        stageCounts.form_view += 1;
      } else if (evt.eventType === 'form_start') {
        stageSessions.form_start.add(sessionKey);
        stageCounts.form_start += 1;
      } else if (evt.eventType === 'form_step_complete') {
        if (evt.meta?.step === 1) {
          stageSessions.step_1_complete.add(sessionKey);
          stageCounts.step_1_complete += 1;
        } else if (evt.meta?.step === 2) {
          stageSessions.step_2_complete.add(sessionKey);
          stageCounts.step_2_complete += 1;
        }
      } else if (evt.eventType === 'form_submit_success') {
        stageSessions.form_submit_success.add(sessionKey);
        stageCounts.form_submit_success += 1;
      } else if (evt.eventType === 'form_submit_attempt') {
        totalSubmitAttempts += 1;
      } else if (evt.eventType === 'form_validation_error') {
        totalValidationErrors += 1;
        const fieldKey = evt.meta?.field || 'other';
        validationFieldMap.set(fieldKey, (validationFieldMap.get(fieldKey) || 0) + 1);
      } else if (evt.eventType === 'contact_zalo_click') {
        totalZaloClicks += 1;
        const src = evt.meta?.reason || 'floating';
        zaloSourceMap.set(src, (zaloSourceMap.get(src) || 0) + 1);
      } else if (evt.eventType === 'hero_cta_click') {
        totalHeroClicks += 1;
        const cta = evt.meta?.reason || 'hero_cta';
        heroCtaMap.set(cta, (heroCtaMap.get(cta) || 0) + 1);
      } else if (evt.eventType === 'form_submit_error') {
        totalSubmitErrors += 1;
        const reason = evt.meta?.reason || 'unknown';
        submitErrorMap.set(reason, (submitErrorMap.get(reason) || 0) + 1);
      }
    }

    const rawStages: Array<{
      key: string;
      label: string;
      shortLabel: string;
      sessions: number;
      events: number;
      fill: string;
    }> = [
      {
        key: 'page_view',
        label: isEn ? 'Page View' : 'Xem trang',
        shortLabel: isEn ? 'Page' : 'Xem trang',
        sessions: stageSessions.page_view.size,
        events: stageCounts.page_view,
        fill: FUNNEL_COLORS[0],
      },
      {
        key: 'form_view',
        label: isEn ? 'Form Viewed' : 'Thấy phiếu',
        shortLabel: isEn ? 'Form View' : 'Thấy phiếu',
        sessions: stageSessions.form_view.size,
        events: stageCounts.form_view,
        fill: FUNNEL_COLORS[1],
      },
      {
        key: 'form_start',
        label: isEn ? 'Form Started' : 'Bắt đầu điền',
        shortLabel: isEn ? 'Start' : 'Bắt đầu',
        sessions: stageSessions.form_start.size,
        events: stageCounts.form_start,
        fill: FUNNEL_COLORS[2],
      },
      {
        key: 'step_1_complete',
        label: isEn ? 'Step 1 Complete' : 'Xong Bước 1',
        shortLabel: isEn ? 'Step 1' : 'Bước 1',
        sessions: stageSessions.step_1_complete.size,
        events: stageCounts.step_1_complete,
        fill: FUNNEL_COLORS[3],
      },
      {
        key: 'step_2_complete',
        label: isEn ? 'Step 2 Complete' : 'Xong Bước 2',
        shortLabel: isEn ? 'Step 2' : 'Bước 2',
        sessions: stageSessions.step_2_complete.size,
        events: stageCounts.step_2_complete,
        fill: FUNNEL_COLORS[4],
      },
      {
        key: 'form_submit_success',
        label: isEn ? 'Submit Success' : 'Gửi thành công',
        shortLabel: isEn ? 'Submitted' : 'Thành công',
        sessions: stageSessions.form_submit_success.size,
        events: stageCounts.form_submit_success,
        fill: FUNNEL_COLORS[5],
      },
    ];

    const stages: FunnelStageDatum[] = rawStages.map((stage, idx) => {
      if (idx === 0) {
        return { ...stage, stepRatePct: null };
      }
      const prevSessions = rawStages[idx - 1].sessions;
      const stepRatePct =
        prevSessions > 0 ? Math.min(999, Math.round((stage.sessions / prevSessions) * 100)) : null;
      return { ...stage, stepRatePct };
    });

    const pageViewSessions = stages[0].sessions;
    const formStartSessions = stages[2].sessions;
    const submitSuccessSessions = stages[5].sessions;

    const overallConversionPct =
      pageViewSessions > 0 ? Math.round((submitSuccessSessions / pageViewSessions) * 100) : 0;
    const formCompletionPct =
      formStartSessions > 0 ? Math.round((submitSuccessSessions / formStartSessions) * 100) : 0;

    const topValidationFields = Array.from(validationFieldMap.entries())
      .map(([field, count]) => ({
        field,
        label: formatFieldName(field, isEn),
        count,
        sharePct: totalValidationErrors > 0 ? Math.round((count / totalValidationErrors) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const zaloBreakdown = Array.from(zaloSourceMap.entries())
      .map(([source, count]) => ({
        source,
        label: ZALO_SOURCE_LABELS[source]
          ? isEn
            ? ZALO_SOURCE_LABELS[source].en
            : ZALO_SOURCE_LABELS[source].vi
          : source,
        count,
      }))
      .sort((a, b) => b.count - a.count);

    const heroCtaBreakdown = Array.from(heroCtaMap.entries())
      .map(([ctaId, count]) => ({
        ctaId,
        label: HERO_CTA_LABELS[ctaId]
          ? isEn
            ? HERO_CTA_LABELS[ctaId].en
            : HERO_CTA_LABELS[ctaId].vi
          : ctaId,
        count,
      }))
      .sort((a, b) => b.count - a.count);

    const submitErrorBreakdown = Array.from(submitErrorMap.entries())
      .map(([reason, count]) => ({
        reason,
        label: SUBMIT_ERROR_LABELS[reason]
          ? isEn
            ? SUBMIT_ERROR_LABELS[reason].en
            : SUBMIT_ERROR_LABELS[reason].vi
          : reason,
        count,
      }))
      .sort((a, b) => b.count - a.count);

    const topInteractiveDemos = Array.from(demoSlugStats.values())
      .map((entry) => ({
        slug: entry.slug,
        interactions: entry.interactions,
        sessions: entry.sessions.size,
        usePackClicks: entry.usePackClicks,
        usePackRatePct:
          entry.sessions.size > 0
            ? Math.min(100, Math.round((entry.usePackSessions.size / entry.sessions.size) * 100))
            : 0,
      }))
      .sort((a, b) => {
        if (b.interactions !== a.interactions) return b.interactions - a.interactions;
        return b.sessions - a.sessions;
      })
      .slice(0, 10);

    const demoToUsePackRatePct =
      allDemoSessions.size > 0
        ? Math.min(100, Math.round((allUsePackSessions.size / allDemoSessions.size) * 100))
        : 0;

    return {
      stages,
      overallConversionPct,
      formCompletionPct,
      totalValidationErrors,
      topValidationFields,
      totalZaloClicks,
      zaloBreakdown,
      totalHeroClicks,
      heroCtaBreakdown,
      totalSubmitAttempts,
      totalSubmitErrors,
      submitErrorBreakdown,
      totalDemoInteractions,
      demoSessionsCount: allDemoSessions.size,
      demoUsePackSessionsCount: allUsePackSessions.size,
      demoToUsePackRatePct,
      topInteractiveDemos,
    };
  }, [filteredEvents, isEn]);

  const hasAnyFunnelData = metrics.stages.some((s) => s.sessions > 0) ||
    metrics.totalZaloClicks > 0 ||
    metrics.totalHeroClicks > 0 ||
    metrics.totalDemoInteractions > 0;

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-[#FAFBFD] px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <BarChart3 className="h-4 w-4 text-[#0B192C] shrink-0" aria-hidden="true" />
          <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#0B192C]">
            {isEn
              ? 'Idea Form Conversion Funnel & Drop-Off Diagnostics'
              : 'Phễu Chuyển Đổi Phiếu Ý Tưởng & Điểm Rơi Khách Hàng'}
          </h3>
          <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
            · {metrics.stages[0].sessions} {isEn ? 'visits' : 'phiên xem'} ·{' '}
            {metrics.stages[5].sessions} {isEn ? 'submitted' : 'gửi thành công'} ·{' '}
            {metrics.totalZaloClicks} Zalo
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* Date Range Filter */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
            {([7, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRangeDays(days)}
                className={`rounded-md px-2 py-1 transition-colors tabular-nums ${
                  rangeDays === days
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {days}d
              </button>
            ))}
          </div>

          {/* Device Filter */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
            {(
              [
                { id: 'all', label: isEn ? 'All' : 'Tất cả' },
                { id: 'mobile', label: 'Mobile' },
                { id: 'desktop', label: 'Desktop' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDeviceFilter(opt.id)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors ${
                  deviceFilter === opt.id
                    ? 'bg-[#C8102E] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {opt.id === 'mobile' && <Smartphone className="h-3 w-3" aria-hidden="true" />}
                {opt.id === 'desktop' && <Monitor className="h-3 w-3" aria-hidden="true" />}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setLocalRefreshTick((n) => n + 1)}
            aria-label={isEn ? 'Refresh funnel stats' : 'Làm mới số liệu phễu'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-slate-400 hover:text-[#0B192C] transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? (isEn ? 'Collapse panel' : 'Thu gọn') : isEn ? 'Expand panel' : 'Mở rộng'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-slate-400 hover:text-[#0B192C] transition-colors"
          >
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 sm:p-5 space-y-5">
          {/* Top KPI Row */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                <span>{isEn ? 'Visit → Submit' : 'Xem trang → Gửi phiếu'}</span>
                <TrendingUp className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-1 font-display text-xl font-extrabold text-[#0B192C] tabular-nums">
                {metrics.overallConversionPct}%
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {metrics.stages[5].sessions} / {metrics.stages[0].sessions}{' '}
                {isEn ? 'sessions' : 'phiên'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                <span>{isEn ? 'Start → Submit' : 'Bắt đầu → Hoàn tất'}</span>
                <BarChart3 className="h-3.5 w-3.5 text-[#0B192C] shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-1 font-display text-xl font-extrabold text-[#0B192C] tabular-nums">
                {metrics.formCompletionPct}%
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {metrics.stages[5].sessions} / {metrics.stages[2].sessions}{' '}
                {isEn ? 'started' : 'đã bắt đầu'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                <span>{isEn ? 'Zalo Contact Clicks' : 'Lượt bấm nhắn Zalo'}</span>
                <MessageCircle className="h-3.5 w-3.5 text-[#0068FF] shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-1 font-display text-xl font-extrabold text-[#0068FF] tabular-nums">
                {metrics.totalZaloClicks}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                {metrics.zaloBreakdown.length > 0
                  ? metrics.zaloBreakdown.map((z) => `${z.label}: ${z.count}`).join(' · ')
                  : isEn
                    ? 'Floating & Thank-You'
                    : 'Nút nổi & Trang Cảm ơn'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                <span>{isEn ? 'Hero CTA Clicks' : 'Lượt bấm CTA Hero'}</span>
                <MousePointerClick className="h-3.5 w-3.5 text-[#C8102E] shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-1 font-display text-xl font-extrabold text-[#C8102E] tabular-nums">
                {metrics.totalHeroClicks}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                {metrics.heroCtaBreakdown.length > 0
                  ? `${metrics.heroCtaBreakdown[0].label}: ${metrics.heroCtaBreakdown[0].count}`
                  : isEn
                    ? 'Slides & Live Projects'
                    : 'Slides & Dự án thật'}
              </p>
            </div>
          </div>

          {!hasAnyFunnelData ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500">
              {isEn
                ? `No funnel events recorded for the selected ${rangeDays}-day window (${deviceFilter}). Events will appear automatically as visitors browse and interact with the idea form.`
                : `Chưa có sự kiện phễu nào trong ${rangeDays} ngày qua (bộ lọc: ${deviceFilter === 'all' ? 'Tất cả' : deviceFilter}). Số liệu sẽ tự động cập nhật khi khách xem trang và thao tác phiếu ý tưởng.`}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              {/* Left: Funnel Chart & Step-to-Step Conversion Strip */}
              <div className="xl:col-span-7 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {isEn
                      ? '6-Stage Funnel (Unique Sessions)'
                      : 'Biểu đồ Phễu 6 chặng (Phiên duy nhất)'}
                  </h4>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {filteredEvents.length} {isEn ? 'events' : 'sự kiện'}
                  </span>
                </div>

                <div className="h-[220px] w-full rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={metrics.stages}
                      margin={{ top: 18, right: 12, left: -14, bottom: 4 }}
                    >
                      <XAxis
                        dataKey="shortLabel"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        axisLine={{ stroke: '#E2E8F0' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                        contentStyle={{
                          borderRadius: '0.5rem',
                          borderColor: '#E2E8F0',
                          fontSize: '12px',
                        }}
                        formatter={(value, _name, item) => {
                          const payload = item?.payload as FunnelStageDatum | undefined;
                          const suffix =
                            payload && payload.stepRatePct !== null
                              ? ` (${payload.stepRatePct}% ${isEn ? 'from prev' : 'từ bước trước'})`
                              : '';
                          return [
                            `${String(value)} ${isEn ? 'sessions' : 'phiên'}${suffix}`,
                            payload?.label || '',
                          ];
                        }}
                      />
                      <Bar dataKey="sessions" radius={[6, 6, 0, 0]} maxBarSize={44}>
                        {metrics.stages.map((entry) => (
                          <Cell key={entry.key} fill={entry.fill} />
                        ))}
                        <LabelList
                          dataKey="sessions"
                          position="top"
                          style={{ fontSize: 11, fontWeight: 700, fill: '#0B192C' }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Step-to-Step Conversion Strip */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {metrics.stages.map((stage) => (
                    <div
                      key={stage.key}
                      className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-2"
                    >
                      <p className="truncate text-[11px] font-semibold text-slate-500">
                        {stage.shortLabel}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-extrabold text-[#0B192C] tabular-nums">
                        {stage.sessions}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] font-semibold text-slate-500 tabular-nums">
                        {stage.stepRatePct === null
                          ? isEn
                            ? 'Entry'
                            : 'Đầu phễu'
                          : `→ ${stage.stepRatePct}%`}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Top 5 Validation Error Fields + CTA / Zalo Breakdown */}
              <div className="xl:col-span-5 space-y-4">
                {/* Top 5 Validation Errors */}
                <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle
                        className="h-3.5 w-3.5 text-amber-600 shrink-0"
                        aria-hidden="true"
                      />
                      <h4 className="text-xs font-bold text-[#0B192C]">
                        {isEn
                          ? 'Top 5 Validation Error Fields'
                          : 'Top 5 trường hay gặp lỗi nhất'}
                      </h4>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                      {metrics.totalValidationErrors} {isEn ? 'hits' : 'lượt'}
                    </span>
                  </div>

                  {metrics.topValidationFields.length === 0 ? (
                    <p className="mt-2.5 text-xs text-slate-500">
                      {isEn
                        ? 'No validation errors recorded in this window.'
                        : 'Chưa ghi nhận lỗi nhập liệu nào trong khoảng thời gian này.'}
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {metrics.topValidationFields.map((item) => (
                        <li key={item.field} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#0B192C] truncate">
                              {item.label}{' '}
                              <span className="font-mono text-[10px] font-normal text-slate-400">
                                ({item.field})
                              </span>
                            </span>
                            <span className="font-mono text-[11px] font-bold text-rose-600 tabular-nums shrink-0">
                              {item.count} ({item.sharePct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-rose-600 transition-all"
                              style={{ width: `${Math.max(4, item.sharePct)}%` }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Zalo + Hero CTA + Submit Errors */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {isEn ? 'Zalo Clicks by Source' : 'Click Zalo theo vị trí'}
                    </h4>
                    {metrics.zaloBreakdown.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-400">0</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5 text-xs">
                        {metrics.zaloBreakdown.map((item) => (
                          <li
                            key={item.source}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate text-slate-700">{item.label}</span>
                            <span className="font-mono font-bold text-[#0068FF] tabular-nums">
                              {item.count}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {isEn ? 'Hero CTA Breakdown' : 'Chi tiết CTA Hero'}
                    </h4>
                    {metrics.heroCtaBreakdown.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-400">0</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5 text-xs">
                        {metrics.heroCtaBreakdown.slice(0, 4).map((item) => (
                          <li
                            key={item.ctaId}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate text-slate-700">{item.label}</span>
                            <span className="font-mono font-bold text-[#C8102E] tabular-nums">
                              {item.count}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {metrics.totalSubmitErrors > 0 && (
                  <div className="rounded-lg border border-rose-200/80 bg-rose-50/50 px-3 py-2.5 text-xs">
                    <p className="font-semibold text-rose-800">
                      {isEn ? 'Blocked / Failed Submits:' : 'Lượt gửi bị chặn / lỗi:'}{' '}
                      <span className="font-mono tabular-nums">{metrics.totalSubmitErrors}</span>
                    </p>
                    <p className="mt-1 text-[11px] text-rose-700">
                      {metrics.submitErrorBreakdown
                        .map((item) => `${item.label}: ${item.count}`)
                        .join(' · ')}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Interactive Demo Engagement: Top 10 Demos + Demo -> Use Template Conversion */}
          <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#C8102E] shrink-0" aria-hidden="true" />
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0B192C]">
                  {isEn
                    ? 'Top 10 Most Interacted Demos'
                    : 'Top 10 demo được tương tác nhiều nhất'}
                </h4>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 tabular-nums">
                  {isEn ? 'Demo → Use template:' : 'Tỷ lệ demo → bấm Dùng mẫu này:'}{' '}
                  <strong className="font-mono text-[#C8102E]">
                    {metrics.demoToUsePackRatePct}%
                  </strong>{' '}
                  <span className="font-mono text-[11px] text-slate-400">
                    ({metrics.demoUsePackSessionsCount}/{metrics.demoSessionsCount})
                  </span>
                </span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {metrics.totalDemoInteractions} {isEn ? 'interactions' : 'tương tác'}
                </span>
              </div>
            </div>

            {metrics.topInteractiveDemos.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                {isEn
                  ? 'No interactive demo clicks recorded yet in this window. Visit any /mau/:slug template and test booking, cart, or estimator.'
                  : 'Chưa ghi nhận tương tác demo nào trong khoảng thời gian này. Số liệu sẽ tự cập nhật khi khách bấm thử đặt lịch, giỏ hàng hoặc dự toán tại /mau/:slug.'}
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">{isEn ? 'Demo Slug' : 'Mã mẫu demo'}</th>
                      <th className="py-2 pr-3 text-right">
                        {isEn ? 'Interactions' : 'Lượt tương tác'}
                      </th>
                      <th className="py-2 pr-3 text-right">{isEn ? 'Sessions' : 'Phiên'}</th>
                      <th className="py-2 pr-3 text-right">
                        {isEn ? 'Use template' : 'Dùng mẫu này'}
                      </th>
                      <th className="py-2 text-right">{isEn ? 'Rate' : 'Tỷ lệ'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70">
                    {metrics.topInteractiveDemos.map((row, idx) => (
                      <tr key={row.slug} className="hover:bg-white/80">
                        <td className="py-2 pr-3 font-mono text-slate-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2 pr-3 font-mono font-bold text-[#0B192C]">
                          /mau/{row.slug}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono font-bold text-[#0B192C] tabular-nums">
                          {row.interactions}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-slate-600 tabular-nums">
                          {row.sessions}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                          {row.usePackClicks}
                        </td>
                        <td className="py-2 text-right font-mono font-bold text-[#C8102E] tabular-nums">
                          {row.usePackRatePct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
