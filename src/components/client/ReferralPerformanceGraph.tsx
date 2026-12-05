import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import {
  AgencyCommerceConfig,
  ClientPortalReferralEntry,
  ClientPortalSnapshot,
} from '../../types/agency';
import { Language } from '../../types/ideaForm';
import { formatUsd, formatVnd } from '../../utils/agencyHelpers';

export interface ReferralPerformanceGraphProps {
  snapshot: ClientPortalSnapshot;
  commerce: AgencyCommerceConfig;
  lang: Language;
}

type TimeRange = '14d' | '30d' | 'all';
type ChartMode = 'cumulative' | 'period';

interface TimeSeriesPoint {
  key: string;
  label: string;
  fullRangeLabel: string;
  periodReferrals: number;
  periodConversions: number;
  periodConversionRate: number;
  cumulativeReferrals: number;
  cumulativeConversions: number;
  cumulativeConversionRate: number;
  cumulativeCreditsVnd: number;
  cumulativeCreditsUsd: number;
}

interface CustomTooltipPayloadItem {
  payload?: TimeSeriesPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  chartMode: ChartMode;
  isEn: boolean;
  isUsd: boolean;
}

function startOfUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function parseSafeTimestamp(iso?: string): number | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return startOfUtcDay(parsed);
}

function formatDayLabel(tsMs: number, isEn: boolean): string {
  const d = new Date(tsMs);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  return isEn ? `${month}/${day}` : `${day}/${month}`;
}

function isConvertedStatus(status: ClientPortalReferralEntry['status']): boolean {
  return status === 'converted_paid' || status === 'reward_settled';
}

function buildReferralTimeSeries(
  entries: ClientPortalReferralEntry[],
  snapshot: ClientPortalSnapshot,
  commerce: AgencyCommerceConfig,
  timeRange: TimeRange,
  isEn: boolean
): TimeSeriesPoint[] {
  const dayMs = 86_400_000;
  const todayUtc = startOfUtcDay(new Date());
  const defaultRewardVnd = commerce.referralProgram.referrerCashRewardVnd || 1_000_000;
  const vndPerUsd = Math.max(1, commerce.paymentGateways.vndPerUsd || 25_400);
  const defaultRewardUsd =
    commerce.referralProgram.referrerCashRewardUsd ||
    Math.round((defaultRewardVnd / vndPerUsd) * 100) / 100;

  // Fallback when legacy snapshot has aggregate counts but no individual referralEntries
  if (entries.length === 0) {
    if ((snapshot.referralCount || 0) <= 0) return [];
    const total = snapshot.referralCount;
    const converted = Math.min(total, snapshot.referralConvertedCount || 0);
    const rate = total > 0 ? Math.round((converted / total) * 1000) / 10 : 0;
    const creditsVnd = Math.max(snapshot.referralCreditVnd || 0, converted * defaultRewardVnd);
    const creditsUsd = Math.round((creditsVnd / vndPerUsd) * 100) / 100;
    const startTs = todayUtc - 14 * dayMs;
    return [
      {
        key: 'baseline',
        label: formatDayLabel(startTs, isEn),
        fullRangeLabel: formatDayLabel(startTs, isEn),
        periodReferrals: 0,
        periodConversions: 0,
        periodConversionRate: 0,
        cumulativeReferrals: 0,
        cumulativeConversions: 0,
        cumulativeConversionRate: 0,
        cumulativeCreditsVnd: 0,
        cumulativeCreditsUsd: 0,
      },
      {
        key: 'current',
        label: isEn ? 'Today' : 'Hôm nay',
        fullRangeLabel: formatDayLabel(todayUtc, isEn),
        periodReferrals: total,
        periodConversions: converted,
        periodConversionRate: rate,
        cumulativeReferrals: total,
        cumulativeConversions: converted,
        cumulativeConversionRate: rate,
        cumulativeCreditsVnd: creditsVnd,
        cumulativeCreditsUsd: creditsUsd,
      },
    ];
  }

  const normalized = entries
    .map((entry) => ({
      entry,
      ts: parseSafeTimestamp(entry.createdAt) ?? parseSafeTimestamp(entry.updatedAt) ?? todayUtc,
      convTs: isConvertedStatus(entry.status)
        ? parseSafeTimestamp(entry.updatedAt) ?? parseSafeTimestamp(entry.createdAt) ?? todayUtc
        : null,
    }))
    .sort((a, b) => a.ts - b.ts);

  const earliestEntryTs = normalized[0]?.ts ?? todayUtc - 14 * dayMs;

  let startTs: number;
  let bucketDays: number;
  if (timeRange === '14d') {
    startTs = todayUtc - 13 * dayMs;
    bucketDays = 2;
  } else if (timeRange === '30d') {
    startTs = todayUtc - 29 * dayMs;
    bucketDays = 5;
  } else {
    const spanDays = Math.max(12, Math.ceil((todayUtc - earliestEntryTs) / dayMs) + 1);
    startTs = Math.min(earliestEntryTs, todayUtc - 12 * dayMs);
    bucketDays = Math.max(2, Math.ceil(spanDays / 7));
  }

  // Carry over cumulative baseline prior to the selected window
  let runningReferrals = normalized.filter((item) => item.ts < startTs).length;
  let runningConversions = normalized.filter(
    (item) => item.convTs !== null && item.convTs < startTs
  ).length;
  let runningCreditsVnd = normalized
    .filter((item) => item.convTs !== null && item.convTs < startTs)
    .reduce((acc, item) => acc + (item.entry.rewardAmountVnd || defaultRewardVnd), 0);
  let runningCreditsUsd = normalized
    .filter((item) => item.convTs !== null && item.convTs < startTs)
    .reduce((acc, item) => acc + (item.entry.rewardAmountUsd || defaultRewardUsd), 0);

  const points: TimeSeriesPoint[] = [];
  for (let cursor = startTs; cursor <= todayUtc; cursor += bucketDays * dayMs) {
    const bucketEnd = Math.min(todayUtc, cursor + (bucketDays - 1) * dayMs);

    const periodRefs = normalized.filter(
      (item) => item.ts >= cursor && item.ts <= bucketEnd
    ).length;
    const convertedInBucket = normalized.filter(
      (item) => item.convTs !== null && item.convTs >= cursor && item.convTs <= bucketEnd
    );
    const periodConvs = convertedInBucket.length;

    runningReferrals += periodRefs;
    runningConversions += periodConvs;
    runningCreditsVnd += convertedInBucket.reduce(
      (acc, item) => acc + (item.entry.rewardAmountVnd || defaultRewardVnd),
      0
    );
    runningCreditsUsd += convertedInBucket.reduce(
      (acc, item) => acc + (item.entry.rewardAmountUsd || defaultRewardUsd),
      0
    );

    const periodRate =
      periodRefs > 0
        ? Math.min(100, Math.round((periodConvs / periodRefs) * 1000) / 10)
        : periodConvs > 0
          ? 100
          : 0;
    const cumulativeRate =
      runningReferrals > 0
        ? Math.min(100, Math.round((runningConversions / runningReferrals) * 1000) / 10)
        : 0;

    const startLabel = formatDayLabel(cursor, isEn);
    const endLabel = formatDayLabel(bucketEnd, isEn);
    const label = bucketEnd === todayUtc ? (isEn ? 'Today' : 'Hôm nay') : endLabel;
    const fullRangeLabel = startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;

    points.push({
      key: `${cursor}_${bucketEnd}`,
      label,
      fullRangeLabel,
      periodReferrals: periodRefs,
      periodConversions: periodConvs,
      periodConversionRate: periodRate,
      cumulativeReferrals: runningReferrals,
      cumulativeConversions: runningConversions,
      cumulativeConversionRate: cumulativeRate,
      cumulativeCreditsVnd: runningCreditsVnd,
      cumulativeCreditsUsd: Math.round(runningCreditsUsd * 100) / 100,
    });
  }

  return points;
}

function ReferralGraphTooltip({
  active,
  payload,
  chartMode,
  isEn,
  isUsd,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const referrals =
    chartMode === 'cumulative' ? point.cumulativeReferrals : point.periodReferrals;
  const conversions =
    chartMode === 'cumulative' ? point.cumulativeConversions : point.periodConversions;
  const rate =
    chartMode === 'cumulative' ? point.cumulativeConversionRate : point.periodConversionRate;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-md text-xs min-w-[190px]">
      <p className="font-mono text-[11px] font-bold text-[#0B192C] border-b border-slate-100 pb-1.5">
        {point.fullRangeLabel}
      </p>
      <div className="mt-2 space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2 w-2 rounded-xs bg-[#0B192C]" aria-hidden="true" />
            <span>
              {chartMode === 'cumulative'
                ? isEn
                  ? 'Total Referrals'
                  : 'Tổng lượt giới thiệu'
                : isEn
                  ? 'New Referrals'
                  : 'Giới thiệu mới'}
            </span>
          </span>
          <span className="font-mono font-bold text-[#0B192C] tabular-nums">{referrals}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2 w-2 rounded-xs bg-[#15803D]" aria-hidden="true" />
            <span>
              {chartMode === 'cumulative'
                ? isEn
                  ? 'Converted Deals'
                  : 'Đơn đã chốt'
                : isEn
                  ? 'Period Conversions'
                  : 'Chốt trong kỳ'}
            </span>
          </span>
          <span className="font-mono font-bold text-emerald-700 tabular-nums">{conversions}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2 w-2 rounded-full bg-[#C8102E]" aria-hidden="true" />
            <span>{isEn ? 'Conversion Rate' : 'Tỷ lệ chuyển đổi'}</span>
          </span>
          <span className="font-mono font-bold text-[#C8102E] tabular-nums">{rate}%</span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-1.5 text-[11px]">
          <span className="text-slate-500">
            {isEn ? 'Cumulative Credit' : 'Tín dụng tích lũy'}
          </span>
          <span className="font-mono font-semibold text-[#0B192C] tabular-nums">
            {isUsd ? formatUsd(point.cumulativeCreditsUsd) : formatVnd(point.cumulativeCreditsVnd)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function ReferralPerformanceGraph({
  snapshot,
  commerce,
  lang,
}: ReferralPerformanceGraphProps) {
  const isEn = lang === 'en';
  const isUsd = snapshot.preferredCurrency === 'USD';

  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  const [chartMode, setChartMode] = useState<ChartMode>('cumulative');

  const entries = useMemo(() => snapshot.referralEntries || [], [snapshot.referralEntries]);

  const series = useMemo(
    () => buildReferralTimeSeries(entries, snapshot, commerce, timeRange, isEn),
    [entries, snapshot, commerce, timeRange, isEn]
  );

  const latestPoint = series[series.length - 1] || null;
  const maxCount = useMemo(() => {
    let highest = 2;
    for (const pt of series) {
      const value =
        chartMode === 'cumulative'
          ? Math.max(pt.cumulativeReferrals, pt.cumulativeConversions)
          : Math.max(pt.periodReferrals, pt.periodConversions);
      if (value > highest) highest = value;
    }
    return highest + 1;
  }, [series, chartMode]);

  return (
    <div
      aria-labelledby="referral-performance-graph-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
    >
      {/* Header + Interactive Range & Mode Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#0B192C]">
            <TrendingUp className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
            <h3 id="referral-performance-graph-heading">
              {isEn ? 'Referral Conversion Over Time' : 'Biểu đồ Chuyển đổi Giới thiệu theo Thời gian'}
            </h3>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span>
              {isEn ? 'Current rate:' : 'Tỷ lệ hiện tại:'}{' '}
              <strong className="font-mono text-[#C8102E] tabular-nums">
                {latestPoint ? `${latestPoint.cumulativeConversionRate}%` : '0%'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isEn ? 'Converted:' : 'Đã chốt:'}{' '}
              <strong className="font-mono text-emerald-700 tabular-nums">
                {latestPoint ? latestPoint.cumulativeConversions : 0}
              </strong>{' '}
              / <span className="font-mono tabular-nums">{latestPoint ? latestPoint.cumulativeReferrals : 0}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isEn ? 'Code:' : 'Mã:'}{' '}
              <strong className="font-mono text-[#0B192C]">{snapshot.referralCode}</strong>
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Chart Mode Segmented Switch */}
          <div
            role="group"
            aria-label={isEn ? 'Chart display mode' : 'Chế độ hiển thị biểu đồ'}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5"
          >
            {(
              [
                { id: 'cumulative', label: isEn ? 'Cumulative' : 'Tích lũy' },
                { id: 'period', label: isEn ? 'Per Period' : 'Theo kỳ' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChartMode(opt.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === opt.id
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Timeframe Selector */}
          <div
            role="group"
            aria-label={isEn ? 'Chart timeframe' : 'Khoảng thời gian biểu đồ'}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5"
          >
            {(
              [
                { id: '14d', label: '14D' },
                { id: '30d', label: '30D' },
                { id: 'all', label: isEn ? 'All' : 'Tất cả' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTimeRange(opt.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  timeRange === opt.id
                    ? 'bg-white text-[#0B192C] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chart Area or Empty State */}
      {series.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-[#F8FAFC] px-5 py-10 text-center">
          <p className="text-xs font-semibold text-[#0B192C]">
            {isEn
              ? 'No referral conversion timeline yet'
              : 'Chưa có dữ liệu chuyển đổi theo thời gian'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-[11px] text-slate-500">
            {isEn
              ? `Once your friends submit a project inquiry or complete a build with ${snapshot.referralCode}, your conversion trend will chart here automatically.`
              : `Ngay khi bạn bè gửi yêu cầu dự án hoặc chốt hợp đồng bằng mã ${snapshot.referralCode}, biểu đồ xu hướng chuyển đổi sẽ tự động hiển thị tại đây.`}
          </p>
        </div>
      ) : (
        <>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={series}
                margin={{ top: 10, right: 12, left: -16, bottom: 2 }}
              >
                <defs>
                  <linearGradient id="referralTotalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0B192C" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0B192C" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="count"
                  allowDecimals={false}
                  domain={[0, maxCount]}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="rate"
                  orientation="right"
                  domain={[0, 100]}
                  tickFormatter={(val: number) => `${val}%`}
                  tick={{ fill: '#C8102E', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(11, 25, 44, 0.04)' }}
                  content={
                    <ReferralGraphTooltip
                      chartMode={chartMode}
                      isEn={isEn}
                      isUsd={isUsd}
                    />
                  }
                />

                {chartMode === 'cumulative' ? (
                  <>
                    <Area
                      yAxisId="count"
                      type="monotone"
                      dataKey="cumulativeReferrals"
                      stroke="#0B192C"
                      strokeWidth={2}
                      fill="url(#referralTotalGrad)"
                      activeDot={{ r: 4, fill: '#0B192C', stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                    <Bar
                      yAxisId="count"
                      dataKey="cumulativeConversions"
                      fill="#15803D"
                      radius={[4, 4, 0, 0]}
                      barSize={20}
                    />
                    <Line
                      yAxisId="rate"
                      type="monotone"
                      dataKey="cumulativeConversionRate"
                      stroke="#C8102E"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#C8102E', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                      activeDot={{ r: 5, fill: '#C8102E', stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  </>
                ) : (
                  <>
                    <Bar
                      yAxisId="count"
                      dataKey="periodReferrals"
                      fill="#0B192C"
                      radius={[4, 4, 0, 0]}
                      barSize={18}
                    />
                    <Bar
                      yAxisId="count"
                      dataKey="periodConversions"
                      fill="#15803D"
                      radius={[4, 4, 0, 0]}
                      barSize={18}
                    />
                    <Line
                      yAxisId="rate"
                      type="monotone"
                      dataKey="periodConversionRate"
                      stroke="#C8102E"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#C8102E', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                      activeDot={{ r: 5, fill: '#C8102E', stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  </>
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Clean Unboxed Legend Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0B192C]" aria-hidden="true" />
                <span>
                  {chartMode === 'cumulative'
                    ? isEn
                      ? 'Cumulative Referrals'
                      : 'Tổng lượt giới thiệu'
                    : isEn
                      ? 'Referrals per Period'
                      : 'Giới thiệu theo kỳ'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#15803D]" aria-hidden="true" />
                <span>
                  {chartMode === 'cumulative'
                    ? isEn
                      ? 'Converted Deals'
                      : 'Đơn thành công'
                    : isEn
                      ? 'Conversions per Period'
                      : 'Chốt đơn theo kỳ'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 bg-[#C8102E]" aria-hidden="true" />
                <span>{isEn ? 'Conversion Rate (%)' : 'Tỷ lệ chuyển đổi (%)'}</span>
              </span>
            </div>
            <span className="font-mono text-slate-400 tabular-nums">
              {isEn ? 'Left axis: Count · Right axis: %' : 'Trục trái: Số lượt · Trục phải: %'}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
