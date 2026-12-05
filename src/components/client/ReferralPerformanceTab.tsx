import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  Gift,
  RotateCcw,
  Search,
  Send,
  TrendingUp,
} from 'lucide-react';
import {
  AgencyCommerceConfig,
  ClientPortalReferralEntry,
  ClientPortalSnapshot,
  ReferralRewardChoice,
  ReferralStatus,
} from '../../types/agency';
import { Language } from '../../types/ideaForm';
import { formatUsd, formatVnd } from '../../utils/agencyHelpers';

export interface ReferralPerformanceTabProps {
  snapshot: ClientPortalSnapshot;
  commerce: AgencyCommerceConfig;
  lang: Language;
  onNotify?: (msg: string) => void;
  onOpenShareTab?: () => void;
}

type StageFilter = 'all' | 'settled' | 'pending_payout' | 'pipeline' | ReferralStatus;
type RewardFilter = 'all' | ReferralRewardChoice;

function formatDateShort(raw?: string): string {
  if (!raw) return '—';
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed.slice(0, 10);
  return parsed.toISOString().slice(0, 10);
}

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function getStageMeta(status: ReferralStatus, isEn: boolean): {
  stageLabel: string;
  rewardStatusLabel: string;
  rewardStatusSub: string;
  colorClass: string;
  icon: typeof CheckCircle2;
} {
  switch (status) {
    case 'reward_settled':
      return {
        stageLabel: isEn ? 'Reward Settled' : 'Đã tất toán thưởng',
        rewardStatusLabel: isEn ? 'Settled & Credited' : 'Đã cộng vào tài khoản',
        rewardStatusSub: isEn ? 'Available to apply immediately' : 'Đã kích hoạt quyền lợi',
        colorClass: 'text-emerald-700',
        icon: CheckCircle2,
      };
    case 'converted_paid':
      return {
        stageLabel: isEn ? 'Converted & Paid' : 'Đã chốt & thanh toán',
        rewardStatusLabel: isEn ? 'Approved · Pending Payout' : 'Đã duyệt · Chờ chi trả',
        rewardStatusSub: isEn ? 'Queued for studio settlement' : 'Đang chờ Studio đối soát cộng thưởng',
        colorClass: 'text-amber-700',
        icon: Clock,
      };
    case 'demo_viewed':
      return {
        stageLabel: isEn ? 'Live Demo Viewed' : 'Đã xem bản Demo',
        rewardStatusLabel: isEn ? 'Unlocks on Payment' : 'Mở khóa khi khách chốt',
        rewardStatusSub: isEn ? 'Prospect reviewing interactive demo' : 'Khách đang đánh giá bản Demo',
        colorClass: 'text-[#0B192C]',
        icon: Eye,
      };
    case 'lead_submitted':
    default:
      return {
        stageLabel: isEn ? 'Lead Submitted' : 'Đã gửi yêu cầu',
        rewardStatusLabel: isEn ? 'Awaiting Demo Review' : 'Đang tạo bản Demo',
        rewardStatusSub: isEn ? 'Referral code tracked at intake' : 'Đã ghi nhận mã giới thiệu',
        colorClass: 'text-slate-500',
        icon: Send,
      };
  }
}

function getRewardChoiceLabel(choice: ReferralRewardChoice, isEn: boolean): string {
  switch (choice) {
    case 'cash_commission':
      return isEn ? 'Cash / Service Credit' : 'Tín dụng / Hoa hồng';
    case 'upgrade_credit':
      return isEn ? 'Upgrade Quota Bonus' : 'Lượt Nâng cấp Miễn phí';
    case 'free_maintenance':
    default:
      return isEn ? 'Free Care Months' : 'Tháng Bảo trì Miễn phí';
  }
}

export function ReferralPerformanceTab({
  snapshot,
  commerce,
  lang,
  onNotify,
  onOpenShareTab,
}: ReferralPerformanceTabProps) {
  const isEn = lang === 'en';
  const isUsd = snapshot.preferredCurrency === 'USD';

  const [copiedCode, setCopiedCode] = useState(false);
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [rewardFilter, setRewardFilter] = useState<RewardFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const entries: ClientPortalReferralEntry[] = useMemo(
    () => snapshot.referralEntries || [],
    [snapshot.referralEntries]
  );

  const metrics = useMemo(() => {
    const vndPerUsd = Math.max(1, commerce.paymentGateways.vndPerUsd || 25_400);
    const defaultRewardVnd = commerce.referralProgram.referrerCashRewardVnd || 1_000_000;
    const defaultRewardUsd =
      commerce.referralProgram.referrerCashRewardUsd ||
      Math.round((defaultRewardVnd / vndPerUsd) * 100) / 100;

    let leadOnlyCount = 0;
    let demoOnlyCount = 0;
    let convertedPendingCount = 0;
    let settledCount = 0;

    let settledVnd = 0;
    let settledUsd = 0;
    let settledMonths = 0;
    let settledUpgrades = 0;

    let pendingPayoutVnd = 0;
    let pendingPayoutUsd = 0;
    let pendingMonths = 0;
    let pendingUpgrades = 0;

    let pipelinePotentialVnd = 0;
    let pipelinePotentialUsd = 0;

    for (const item of entries) {
      const amountVnd = item.rewardAmountVnd || defaultRewardVnd;
      const amountUsd = item.rewardAmountUsd || defaultRewardUsd;
      const months = item.rewardMonths || commerce.referralProgram.referrerFreeMaintenanceMonths;
      const upgrades =
        item.rewardUpgradeRequests || commerce.referralProgram.referrerBonusUpgradeRequests;

      if (item.status === 'reward_settled') {
        settledCount += 1;
        settledVnd += amountVnd;
        settledUsd += amountUsd;
        settledMonths += months;
        settledUpgrades += upgrades;
      } else if (item.status === 'converted_paid') {
        convertedPendingCount += 1;
        pendingPayoutVnd += amountVnd;
        pendingPayoutUsd += amountUsd;
        pendingMonths += months;
        pendingUpgrades += upgrades;
      } else if (item.status === 'demo_viewed') {
        demoOnlyCount += 1;
        pipelinePotentialVnd += amountVnd;
        pipelinePotentialUsd += amountUsd;
      } else {
        leadOnlyCount += 1;
        pipelinePotentialVnd += amountVnd;
        pipelinePotentialUsd += amountUsd;
      }
    }

    // Fall back to snapshot summary totals if a legacy snapshot has counts without entries
    const totalReferrals = Math.max(entries.length, snapshot.referralCount || 0);
    const totalConverted =
      entries.length > 0
        ? convertedPendingCount + settledCount
        : snapshot.referralConvertedCount || 0;
    const reachedDemoOrFurther =
      entries.length > 0
        ? demoOnlyCount + convertedPendingCount + settledCount
        : totalConverted;
    const effectiveSettledCount = entries.length > 0 ? settledCount : totalConverted;

    const overallConversionRate =
      totalReferrals > 0 ? Math.round((totalConverted / totalReferrals) * 1000) / 10 : 0;
    const demoViewRate =
      totalReferrals > 0 ? Math.round((reachedDemoOrFurther / totalReferrals) * 1000) / 10 : 0;
    const demoToDealRate =
      reachedDemoOrFurther > 0
        ? Math.round((totalConverted / reachedDemoOrFurther) * 1000) / 10
        : 0;
    const settlementRate =
      totalConverted > 0 ? Math.round((effectiveSettledCount / totalConverted) * 1000) / 10 : 0;

    const effectiveSettledVnd = Math.max(settledVnd, snapshot.referralCreditVnd || 0);
    const effectiveSettledUsd =
      settledUsd > 0
        ? Math.round(settledUsd * 100) / 100
        : Math.round((effectiveSettledVnd / vndPerUsd) * 100) / 100;
    const effectiveSettledMonths = Math.max(settledMonths, snapshot.referralFreeMonthsEarned || 0);
    const effectiveSettledUpgrades = Math.max(
      settledUpgrades,
      snapshot.referralBonusRequestsEarned || 0
    );

    return {
      totalReferrals,
      leadOnlyCount,
      demoOnlyCount,
      reachedDemoOrFurther,
      convertedPendingCount,
      settledCount: effectiveSettledCount,
      totalConverted,
      pipelineCount: leadOnlyCount + demoOnlyCount,
      overallConversionRate,
      demoViewRate,
      demoToDealRate,
      settlementRate,
      settledVnd: effectiveSettledVnd,
      settledUsd: effectiveSettledUsd,
      settledMonths: effectiveSettledMonths,
      settledUpgrades: effectiveSettledUpgrades,
      pendingPayoutVnd,
      pendingPayoutUsd: Math.round(pendingPayoutUsd * 100) / 100,
      pendingMonths,
      pendingUpgrades,
      pipelinePotentialVnd,
      pipelinePotentialUsd: Math.round(pipelinePotentialUsd * 100) / 100,
    };
  }, [entries, snapshot, commerce]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      if (stageFilter === 'settled' && item.status !== 'reward_settled') return false;
      if (stageFilter === 'pending_payout' && item.status !== 'converted_paid') return false;
      if (
        stageFilter === 'pipeline' &&
        item.status !== 'lead_submitted' &&
        item.status !== 'demo_viewed'
      ) {
        return false;
      }
      if (
        (stageFilter === 'lead_submitted' ||
          stageFilter === 'demo_viewed' ||
          stageFilter === 'converted_paid' ||
          stageFilter === 'reward_settled') &&
        item.status !== stageFilter
      ) {
        return false;
      }
      if (rewardFilter !== 'all' && item.rewardChoice !== rewardFilter) return false;

      if (q) {
        const haystack = [
          item.refereeBrand,
          item.refereeDisplayName,
          item.refereeDiscountApplied,
          item.status,
          item.rewardChoice,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [entries, stageFilter, rewardFilter, searchQuery]);

  const hasActiveFilters =
    stageFilter !== 'all' || rewardFilter !== 'all' || searchQuery.trim().length > 0;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(snapshot.referralCode);
      setCopiedCode(true);
      onNotify?.(
        isEn
          ? `Referral code ${snapshot.referralCode} copied!`
          : `Đã sao chép mã giới thiệu ${snapshot.referralCode}!`
      );
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onNotify?.(snapshot.referralCode);
    }
  };

  const handleResetFilters = () => {
    setStageFilter('all');
    setRewardFilter('all');
    setSearchQuery('');
  };

  const handleExportCsv = () => {
    if (filteredEntries.length === 0) return;
    const headers = [
      'Referral Code',
      'Referred Brand',
      'Contact Name',
      'Discount Applied',
      'Funnel Stage',
      'Reward Choice',
      'Reward Status',
      'Reward VND',
      'Reward USD',
      'Care Months',
      'Bonus Upgrades',
      'Referred Date',
      'Last Updated',
    ];
    const rows = filteredEntries.map((item) => {
      const meta = getStageMeta(item.status, isEn);
      return [
        snapshot.referralCode,
        item.refereeBrand,
        item.refereeDisplayName,
        item.refereeDiscountApplied,
        meta.stageLabel,
        getRewardChoiceLabel(item.rewardChoice, isEn),
        meta.rewardStatusLabel,
        String(item.rewardAmountVnd),
        String(item.rewardAmountUsd),
        String(item.rewardMonths),
        String(item.rewardUpgradeRequests),
        formatDateShort(item.createdAt),
        formatDateShort(item.updatedAt),
      ].map(escapeCsvCell);
    });
    const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `referral-analytics-${snapshot.referralCode.toLowerCase()}-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Funnel stages for horizontal conversion visualization
  const funnelStages: Array<{
    key: StageFilter;
    label: string;
    count: number;
    rateOfTotal: number;
    stepConversionText: string;
    barColor: string;
  }> = [
    {
      key: 'all',
      label: isEn ? '01. Leads Submitted' : '01. Đã gửi yêu cầu',
      count: metrics.totalReferrals,
      rateOfTotal: metrics.totalReferrals > 0 ? 100 : 0,
      stepConversionText: isEn ? 'Baseline (100%)' : 'Đầu vào (100%)',
      barColor: '#0B192C',
    },
    {
      key: 'demo_viewed',
      label: isEn ? '02. Live Demo Viewed' : '02. Đã xem bản Demo',
      count: metrics.reachedDemoOrFurther,
      rateOfTotal: metrics.demoViewRate,
      stepConversionText: `${metrics.demoViewRate}% ${isEn ? 'of leads' : 'từ yêu cầu'}`,
      barColor: '#1E3A5F',
    },
    {
      key: 'converted_paid',
      label: isEn ? '03. Converted & Paid' : '03. Đã chốt & Thanh toán',
      count: metrics.totalConverted,
      rateOfTotal: metrics.overallConversionRate,
      stepConversionText: `${metrics.demoToDealRate}% ${isEn ? 'from demo' : 'từ bản Demo'}`,
      barColor: '#C8102E',
    },
    {
      key: 'reward_settled',
      label: isEn ? '04. Reward Settled' : '04. Đã tất toán thưởng',
      count: metrics.settledCount,
      rateOfTotal:
        metrics.totalReferrals > 0
          ? Math.round((metrics.settledCount / metrics.totalReferrals) * 1000) / 10
          : 0,
      stepConversionText: `${metrics.settlementRate}% ${isEn ? 'of converted' : 'từ đơn chốt'}`,
      barColor: '#15803D',
    },
  ];

  // SVG Donut chart segments (circumference = 2 * pi * r, r = 46 => ~289.026)
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const donutSegments = useMemo(() => {
    const total = Math.max(1, metrics.totalReferrals);
    const items = [
      {
        id: 'reward_settled',
        label: isEn ? 'Reward Settled' : 'Đã tất toán thưởng',
        count: metrics.settledCount,
        color: '#15803D',
      },
      {
        id: 'converted_paid',
        label: isEn ? 'Pending Payout' : 'Chờ chi trả thưởng',
        count: metrics.convertedPendingCount,
        color: '#D97706',
      },
      {
        id: 'demo_viewed',
        label: isEn ? 'Demo Viewed' : 'Đã xem bản Demo',
        count: metrics.demoOnlyCount,
        color: '#0B192C',
      },
      {
        id: 'lead_submitted',
        label: isEn ? 'Lead Submitted' : 'Mới gửi yêu cầu',
        count: metrics.leadOnlyCount,
        color: '#94A3B8',
      },
    ];

    let cumulative = 0;
    return items.map((seg) => {
      const fraction = metrics.totalReferrals > 0 ? seg.count / total : 0;
      const strokeLength = fraction * circumference;
      const offset = -cumulative * circumference;
      cumulative += fraction;
      return {
        ...seg,
        pct: Math.round(fraction * 100),
        strokeLength,
        offset,
      };
    });
  }, [metrics, circumference, isEn]);

  return (
    <div className="space-y-6 text-xs">
      {/* Section 1: Performance Header & 4-Column Executive KPI Strip */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-5 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0B192C]">
              {isEn ? 'Referral Code Performance Analytics' : 'Phân tích Hiệu suất Mã Giới thiệu'}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>{isEn ? 'Tracking code:' : 'Đang theo dõi mã:'}</span>
              <span className="font-mono font-bold text-[#C8102E]">{snapshot.referralCode}</span>
              <span aria-hidden="true">·</span>
              <span>
                {isEn
                  ? `${commerce.referralProgram.refereeDiscountPercent}% friend discount`
                  : `Ưu đãi bạn bè ${commerce.referralProgram.refereeDiscountPercent}%`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {isEn
                  ? `${formatVnd(commerce.referralProgram.referrerCashRewardVnd)} or +${commerce.referralProgram.referrerFreeMaintenanceMonths} care mo. / deal`
                  : `${formatVnd(commerce.referralProgram.referrerCashRewardVnd)} hoặc +${commerce.referralProgram.referrerFreeMaintenanceMonths} tháng bảo trì / đơn`}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] transition-colors hover:border-[#0B192C] whitespace-nowrap shrink-0"
            >
              {copiedCode ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedCode
                  ? isEn
                    ? 'Code Copied'
                    : 'Đã sao chép'
                  : isEn
                    ? 'Copy Code'
                    : 'Chép mã'}
              </span>
            </button>
            {onOpenShareTab && (
              <button
                type="button"
                onClick={onOpenShareTab}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#132845] whitespace-nowrap shrink-0"
              >
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Share Toolkit' : 'Chia sẻ mã'}</span>
              </button>
            )}
          </div>
        </div>

        {/* 4-Column Hairline-Divided KPI Strip */}
        <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {/* KPI 1: Conversion Rate */}
          <div className="p-5 sm:px-6">
            <p className="text-slate-500 font-medium">
              {isEn ? 'Overall Conversion Rate' : 'Tỷ lệ Chuyển đổi Chung'}
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl sm:text-3xl font-extrabold text-[#0B192C] tabular-nums">
                {metrics.overallConversionRate}%
              </span>
              <span className="font-mono text-[11px] font-semibold text-emerald-700 tabular-nums">
                {metrics.totalConverted}/{metrics.totalReferrals}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
              {isEn ? 'Demo → Paid rate:' : 'Tỷ lệ Demo → Chốt:'}{' '}
              <strong className="font-mono text-[#0B192C]">{metrics.demoToDealRate}%</strong>
            </p>
          </div>

          {/* KPI 2: Referrals Tracked */}
          <div className="p-5 sm:px-6 sm:border-t sm:border-slate-200 lg:border-t-0">
            <p className="text-slate-500 font-medium">
              {isEn ? 'Referrals Tracked' : 'Tổng lượt Giới thiệu'}
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl sm:text-3xl font-extrabold text-[#0B192C] tabular-nums">
                {metrics.totalReferrals}
              </span>
              <span className="text-[11px] text-slate-500">
                {isEn ? 'invites' : 'khách mời'}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
              <strong className="font-mono text-emerald-700">{metrics.totalConverted}</strong>{' '}
              {isEn ? 'converted' : 'đã chốt'} ·{' '}
              <strong className="font-mono text-[#0B192C]">{metrics.pipelineCount}</strong>{' '}
              {isEn ? 'in pipeline' : 'đang theo dõi'}
            </p>
          </div>

          {/* KPI 3: Settled Rewards */}
          <div className="p-5 sm:px-6 sm:border-t sm:border-slate-200 lg:border-t-0">
            <p className="text-slate-500 font-medium">
              {isEn ? 'Settled Rewards' : 'Phần thưởng Đã tất toán'}
            </p>
            <p className="mt-2 font-mono text-2xl sm:text-3xl font-extrabold text-emerald-700 tabular-nums">
              {isUsd ? formatUsd(metrics.settledUsd) : formatVnd(metrics.settledVnd)}
            </p>
            <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
              +{metrics.settledMonths} {isEn ? 'care mo.' : 'tháng bảo trì'} · +
              {metrics.settledUpgrades} {isEn ? 'upgrade req.' : 'lượt nâng cấp'}
            </p>
          </div>

          {/* KPI 4: Pending Payouts & Pipeline */}
          <div className="p-5 sm:px-6 sm:border-t sm:border-slate-200 lg:border-t-0">
            <p className="text-slate-500 font-medium">
              {isEn ? 'Pending Settlement' : 'Thưởng Chờ đối soát'}
            </p>
            <p
              className={`mt-2 font-mono text-2xl sm:text-3xl font-extrabold tabular-nums ${
                metrics.pendingPayoutVnd > 0 ? 'text-[#C8102E]' : 'text-[#0B192C]'
              }`}
            >
              {isUsd ? formatUsd(metrics.pendingPayoutUsd) : formatVnd(metrics.pendingPayoutVnd)}
            </p>
            <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
              {isEn ? 'Pipeline potential:' : 'Tiềm năng đang theo dõi:'}{' '}
              <strong className="font-mono text-[#0B192C]">
                {isUsd
                  ? formatUsd(metrics.pipelinePotentialUsd)
                  : formatVnd(metrics.pipelinePotentialVnd)}
              </strong>
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: 2-Column Visual Analytics (Conversion Funnel + Reward Distribution) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Left: Interactive Conversion Funnel */}
        <section
          aria-labelledby="referral-funnel-heading"
          className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3
                  id="referral-funnel-heading"
                  className="font-display text-sm sm:text-base font-extrabold text-[#0B192C]"
                >
                  {isEn ? 'Conversion Funnel Breakdown' : 'Phễu Chuyển đổi Mã Giới thiệu'}
                </h3>
                <p className="mt-0.5 text-slate-500">
                  {isEn
                    ? 'Click any stage to filter the earned rewards ledger below.'
                    : 'Chọn từng giai đoạn để lọc danh sách phần thưởng chi tiết bên dưới.'}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {metrics.overallConversionRate}% {isEn ? 'conv.' : 'chốt đơn'}
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {funnelStages.map((stage, idx) => {
                const isActive = stageFilter === stage.key;
                const widthPercent =
                  metrics.totalReferrals > 0
                    ? Math.max(stage.count > 0 ? 8 : 0, Math.min(100, stage.rateOfTotal))
                    : 0;
                return (
                  <button
                    key={stage.key}
                    type="button"
                    onClick={() =>
                      setStageFilter((prev) => (prev === stage.key ? 'all' : stage.key))
                    }
                    className={`group block w-full rounded-lg border px-4 py-3 text-left transition-colors ${
                      isActive
                        ? 'border-[#0B192C] bg-[#0B192C]/[0.03]'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#0B192C]">{stage.label}</span>
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <span className="text-slate-500 text-[11px]">
                          {stage.stepConversionText}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-bold text-[#0B192C]">{stage.count}</span>
                        <span className="text-[11px] font-semibold text-slate-600">
                          ({stage.rateOfTotal}%)
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${widthPercent}%`,
                          backgroundColor: stage.barColor,
                        }}
                      />
                    </div>

                    {idx < funnelStages.length - 1 && (
                      <div className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-400">
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {idx === 0
                            ? isEn
                              ? 'Prospects who opened and explored their interactive demo'
                              : 'Tỷ lệ khách mời đã mở và trải nghiệm bản Demo tương tác'
                            : idx === 1
                              ? isEn
                                ? 'Demo viewers who accepted the contract & paid deposit'
                                : 'Tỷ lệ khách xem Demo tiến hành ký hợp đồng & thanh toán'
                              : isEn
                                ? 'Converted deals whose rewards have been credited to your account'
                                : 'Tỷ lệ đơn đã chốt hoàn tất đối soát & cộng thưởng'}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
            <span>
              {isEn
                ? 'Attribution window: Lifetime per referred brand'
                : 'Cơ chế ghi nhận: Trọn đời theo từng thương hiệu được giới thiệu'}
            </span>
            <span className="font-mono font-semibold text-[#0B192C] tabular-nums">
              {isEn ? 'Settlement SLA: 24–48h' : 'Đối soát thưởng: 24–48 giờ'}
            </span>
          </div>
        </section>

        {/* Right: Reward Status Donut Chart & Benefit Entitlement Breakdown */}
        <section
          aria-labelledby="reward-distribution-heading"
          className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div>
            <h3
              id="reward-distribution-heading"
              className="font-display text-sm sm:text-base font-extrabold text-[#0B192C]"
            >
              {isEn ? 'Reward Status Distribution' : 'Phân bổ Trạng thái Phần thưởng'}
            </h3>
            <p className="mt-0.5 text-slate-500">
              {isEn
                ? 'Live status across settled, pending payout, and active referrals.'
                : 'Tỷ trọng các lượt giới thiệu theo tiến độ duyệt và chi trả thưởng.'}
            </p>

            {/* SVG Donut Chart + Legend */}
            <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
              <div className="relative h-32 w-32 shrink-0">
                <svg
                  viewBox="0 0 120 120"
                  className="h-full w-full -rotate-90"
                  role="img"
                  aria-label={
                    isEn
                      ? `Referral status chart showing ${metrics.overallConversionRate}% conversion rate`
                      : `Biểu đồ trạng thái giới thiệu với tỷ lệ chuyển đổi ${metrics.overallConversionRate}%`
                  }
                >
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="14"
                  />
                  {metrics.totalReferrals > 0 &&
                    donutSegments.map(
                      (seg) =>
                        seg.strokeLength > 0 && (
                          <circle
                            key={seg.id}
                            cx="60"
                            cy="60"
                            r={radius}
                            fill="none"
                            stroke={seg.color}
                            strokeWidth="14"
                            strokeDasharray={`${seg.strokeLength} ${circumference}`}
                            strokeDashoffset={seg.offset}
                            strokeLinecap="butt"
                          />
                        )
                    )}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-lg font-extrabold text-[#0B192C] tabular-nums">
                    {metrics.overallConversionRate}%
                  </span>
                  <span className="text-[10px] font-medium text-slate-500">
                    {isEn ? 'Converted' : 'Chuyển đổi'}
                  </span>
                </div>
              </div>

              <div className="w-full flex-1 space-y-2.5">
                {donutSegments.map((seg) => (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() =>
                      setStageFilter((prev) =>
                        prev === seg.id ? 'all' : (seg.id as ReferralStatus)
                      )
                    }
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left transition-colors hover:bg-[#F8FAFC]"
                  >
                    <span className="flex items-center gap-2 text-slate-700 min-w-0">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-xs"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="truncate font-medium">{seg.label}</span>
                    </span>
                    <span className="font-mono font-bold text-[#0B192C] tabular-nums shrink-0">
                      {seg.count}{' '}
                      <span className="font-normal text-slate-400">({seg.pct}%)</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Earned Benefit Breakdown by Type */}
          <div className="mt-6 border-t border-slate-200 pt-5 space-y-3">
            <p className="font-semibold text-[#0B192C]">
              {isEn ? 'Earned Rewards Breakdown' : 'Chi tiết Quyền lợi Tích lũy'}
            </p>
            <div className="divide-y divide-slate-200">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="font-semibold text-[#0B192C]">
                    {isEn ? 'Service Credits / Cash' : 'Tín dụng Dịch vụ / Hoa hồng'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {isEn ? 'Redeemable on invoices or payout' : 'Khấu trừ hóa đơn hoặc chi trả'}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="font-bold text-emerald-700">
                    {isUsd ? formatUsd(metrics.settledUsd) : formatVnd(metrics.settledVnd)}
                  </p>
                  {metrics.pendingPayoutVnd > 0 && (
                    <p className="text-[11px] text-amber-700">
                      +
                      {isUsd
                        ? formatUsd(metrics.pendingPayoutUsd)
                        : formatVnd(metrics.pendingPayoutVnd)}{' '}
                      {isEn ? 'pending' : 'chờ duyệt'}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="font-semibold text-[#0B192C]">
                    {isEn ? 'Free Maintenance Months' : 'Tháng Bảo trì Edge Miễn phí'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {isEn ? 'Extends your annual care expiry' : 'Cộng dồn vào hạn bảo trì năm'}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="font-bold text-[#0B192C]">
                    +{metrics.settledMonths} {isEn ? 'mo.' : 'tháng'}
                  </p>
                  {metrics.pendingMonths > 0 && (
                    <p className="text-[11px] text-amber-700">
                      +{metrics.pendingMonths} {isEn ? 'pending' : 'chờ duyệt'}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="font-semibold text-[#0B192C]">
                    {isEn ? 'Bonus Upgrade Requests' : 'Lượt Nâng cấp Tính năng Tặng thêm'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {isEn ? 'Added to annual upgrade quota' : 'Cộng vào hạn mức nâng cấp năm'}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="font-bold text-[#0B192C]">
                    +{metrics.settledUpgrades} {isEn ? 'req.' : 'lượt'}
                  </p>
                  {metrics.pendingUpgrades > 0 && (
                    <p className="text-[11px] text-amber-700">
                      +{metrics.pendingUpgrades} {isEn ? 'pending' : 'chờ duyệt'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Section 3: Detailed Earned Rewards & Referral Ledger Table */}
      <section
        aria-labelledby="referral-ledger-heading"
        className="rounded-xl border border-slate-200 bg-white overflow-hidden"
      >
        <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3
                id="referral-ledger-heading"
                className="font-display text-sm sm:text-base font-extrabold text-[#0B192C]"
              >
                {isEn
                  ? 'Detailed Earned Rewards & Referral Ledger'
                  : 'Sổ Chi tiết Lượt Giới thiệu & Trạng thái Phần thưởng'}
              </h3>
              <p className="mt-0.5 text-slate-500">
                {isEn
                  ? 'Audit every referred brand, their current onboarding stage, and exact reward payout status.'
                  : 'Theo dõi từng thương hiệu bạn đã giới thiệu, tiến độ chuyển đổi và trạng thái đối soát phần thưởng.'}
              </p>
            </div>
            {entries.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredEntries.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] transition-colors hover:border-[#0B192C] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Export CSV' : 'Xuất CSV'}</span>
              </button>
            )}
          </div>

          {entries.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {/* Status Filter Controls */}
                <div
                  role="group"
                  aria-label={isEn ? 'Filter by reward status' : 'Lọc theo trạng thái thưởng'}
                  className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] p-1"
                >
                  {(
                    [
                      { id: 'all', label: `${isEn ? 'All' : 'Tất cả'} (${entries.length})` },
                      {
                        id: 'settled',
                        label: `${isEn ? 'Settled' : 'Đã tất toán'} (${metrics.settledCount})`,
                      },
                      {
                        id: 'pending_payout',
                        label: `${isEn ? 'Pending Payout' : 'Chờ chi trả'} (${metrics.convertedPendingCount})`,
                      },
                      {
                        id: 'pipeline',
                        label: `${isEn ? 'Pipeline' : 'Đang theo dõi'} (${metrics.pipelineCount})`,
                      },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setStageFilter(btn.id)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        stageFilter === btn.id
                          ? 'bg-[#0B192C] text-white'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                {/* Reward Type Filter */}
                <div
                  role="group"
                  aria-label={isEn ? 'Filter by reward type' : 'Lọc theo loại phần thưởng'}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] p-1"
                >
                  {(
                    [
                      { id: 'all', label: isEn ? 'All Rewards' : 'Mọi quyền lợi' },
                      { id: 'cash_commission', label: isEn ? 'Credit' : 'Tín dụng' },
                      { id: 'free_maintenance', label: isEn ? 'Care Mo.' : 'Bảo trì' },
                      { id: 'upgrade_credit', label: isEn ? 'Upgrades' : 'Nâng cấp' },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setRewardFilter(btn.id)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        rewardFilter === btn.id
                          ? 'bg-white text-[#0B192C] shadow-xs'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Search Input */}
              <div className="relative w-full sm:w-56">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isEn ? 'Search brand or referee...' : 'Tìm thương hiệu, người nhận...'}
                  aria-label={isEn ? 'Search referral ledger' : 'Tìm kiếm lịch sử giới thiệu'}
                  className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Empty State: No Referral Activity Yet */}
        {entries.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <BarChart3 className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-[#0B192C]">
              {metrics.totalReferrals > 0
                ? isEn
                  ? 'Detailed referral ledger is syncing'
                  : 'Sổ chi tiết lượt giới thiệu đang đồng bộ'
                : isEn
                  ? 'No referrals tracked with your code yet'
                  : 'Chưa có lượt giới thiệu nào sử dụng mã của bạn'}
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              {metrics.totalReferrals > 0
                ? isEn
                  ? 'Your summary KPIs above reflect your latest totals. Individual brand milestones will populate here automatically after the next portal sync.'
                  : 'Các chỉ số tổng hợp phía trên đã phản ánh dữ liệu mới nhất. Danh sách từng thương hiệu sẽ tự động hiển thị tại đây sau lần đồng bộ kế tiếp.'
                : isEn
                  ? `Share your personal code ${snapshot.referralCode} via Zalo or Facebook so friends receive ${commerce.referralProgram.refereeDiscountPercent}% off and every conversion is tracked live here.`
                  : `Chia sẻ mã riêng ${snapshot.referralCode} qua Zalo hoặc Facebook để bạn bè được giảm ${commerce.referralProgram.refereeDiscountPercent}% và theo dõi từng lượt chuyển đổi trực tiếp tại đây.`}
            </p>
            {onOpenShareTab && (
              <button
                type="button"
                onClick={onOpenShareTab}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26]"
              >
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Open Share Toolkit' : 'Mở bộ công cụ Chia sẻ'}</span>
              </button>
            )}
          </div>
        ) : filteredEntries.length === 0 ? (
          /* Filtered Empty State */
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[#0B192C]">
              {isEn ? 'No referral records match this filter' : 'Không có lượt giới thiệu phù hợp bộ lọc'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isEn
                ? 'Clear your search query or switch back to all stages and reward types.'
                : 'Hãy xóa từ khóa tìm kiếm hoặc chọn lại toàn bộ trạng thái và quyền lợi.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132845]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Reset Filters' : 'Đặt lại bộ lọc'}</span>
              </button>
            )}
          </div>
        ) : (
          /* High-Density Populated Ledger Table */
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                  <th scope="col" className="px-5 py-3 sm:px-6 whitespace-nowrap">
                    {isEn ? 'Referred Brand & Contact' : 'Thương hiệu & Người nhận'}
                  </th>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    {isEn ? 'Dates' : 'Ngày ghi nhận'}
                  </th>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    {isEn ? 'Conversion Stage' : 'Giai đoạn chuyển đổi'}
                  </th>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    {isEn ? 'Earned Reward Status' : 'Trạng thái Phần thưởng'}
                  </th>
                  <th scope="col" className="px-5 py-3 sm:px-6 text-right whitespace-nowrap">
                    {isEn ? 'Reward Value' : 'Giá trị Quyền lợi'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredEntries.map((item) => {
                  const meta = getStageMeta(item.status, isEn);
                  const StageIcon = meta.icon;
                  const choiceLabel = getRewardChoiceLabel(item.rewardChoice, isEn);
                  const isEarned =
                    item.status === 'converted_paid' || item.status === 'reward_settled';

                  return (
                    <tr key={item.id} className="bg-white transition-colors hover:bg-[#F8FAFC]">
                      {/* Brand & Referee */}
                      <td className="px-5 py-3.5 sm:px-6 align-top">
                        <p className="font-semibold text-[#0B192C]">{item.refereeBrand}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {item.refereeDisplayName}
                          {item.refereeDiscountApplied ? ` · ${item.refereeDiscountApplied}` : ''}
                        </p>
                      </td>

                      {/* Dates */}
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <p className="font-mono text-[#0B192C] tabular-nums">
                          {formatDateShort(item.createdAt)}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                          {isEn ? 'Upd:' : 'CN:'} {formatDateShort(item.updatedAt)}
                        </p>
                      </td>

                      {/* Funnel Stage */}
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <div className={`inline-flex items-center gap-1.5 font-semibold ${meta.colorClass}`}>
                          <StageIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{meta.stageLabel}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">{choiceLabel}</p>
                      </td>

                      {/* Detailed Reward Payout Status */}
                      <td className="px-4 py-3.5 align-top">
                        <p className={`font-semibold ${meta.colorClass}`}>
                          {meta.rewardStatusLabel}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">{meta.rewardStatusSub}</p>
                      </td>

                      {/* Reward Value (Right-Aligned Tabular Numerals) */}
                      <td className="px-5 py-3.5 sm:px-6 align-top text-right whitespace-nowrap">
                        <p
                          className={`font-mono font-bold tabular-nums ${
                            item.status === 'reward_settled'
                              ? 'text-emerald-700'
                              : item.status === 'converted_paid'
                                ? 'text-amber-700'
                                : 'text-slate-400'
                          }`}
                        >
                          {isUsd ? formatUsd(item.rewardAmountUsd) : formatVnd(item.rewardAmountVnd)}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                          {isEarned ? '+' : ''}
                          {item.rewardMonths} {isEn ? 'mo.' : 'tháng'} · {isEarned ? '+' : ''}
                          {item.rewardUpgradeRequests} {isEn ? 'req.' : 'lượt'}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
