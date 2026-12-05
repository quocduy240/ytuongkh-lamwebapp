import { useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  MessageSquareText,
  Sparkles,
  Users,
} from 'lucide-react';
import { AgencyCommerceConfig, ClientPortalSnapshot } from '../../types/agency';
import { Language } from '../../types/ideaForm';
import {
  buildReferralShareLinks,
  formatUsd,
  formatVnd,
} from '../../utils/agencyHelpers';
import { ReferralLeaderboard } from './ReferralLeaderboard';
import { ReferralPerformanceGraph } from './ReferralPerformanceGraph';

export interface ReferralDashboardProps {
  snapshot: ClientPortalSnapshot;
  commerce: AgencyCommerceConfig;
  lang: Language;
  onNotify?: (msg: string) => void;
}

interface CreditMilestone {
  referralsNeeded: number;
  creditTargetVnd: number;
  labelVi: string;
  labelEn: string;
  perkVi: string;
  perkEn: string;
}

export function ReferralDashboard({
  snapshot,
  commerce,
  lang,
  onNotify,
}: ReferralDashboardProps) {
  const isEn = lang === 'en';
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | 'message' | null>(null);

  const shareBundle = buildReferralShareLinks(
    snapshot.referralCode,
    snapshot.brandName,
    commerce,
    lang
  );

  const perReferralCreditVnd = Math.max(
    500_000,
    commerce.referralProgram.referrerCashRewardVnd || 2_000_000
  );
  const vndPerUsd = Math.max(1, commerce.paymentGateways.vndPerUsd || 25_400);
  const earnedCreditsVnd = Math.max(
    snapshot.referralCreditVnd || 0,
    snapshot.referralConvertedCount * perReferralCreditVnd
  );
  const earnedCreditsUsd = Math.round((earnedCreditsVnd / vndPerUsd) * 100) / 100;

  // Dynamic milestone scale (1, 3, 5 successful referrals; expands cleanly if client exceeds 5)
  const baseGoalCount = Math.max(5, Math.ceil((snapshot.referralConvertedCount + 1) / 5) * 5);
  const maxGoalCreditVnd = baseGoalCount * perReferralCreditVnd;
  const creditProgressPct = Math.min(
    100,
    Math.round((earnedCreditsVnd / Math.max(1, maxGoalCreditVnd)) * 100)
  );

  const milestones: CreditMilestone[] = [
    {
      referralsNeeded: 1,
      creditTargetVnd: perReferralCreditVnd,
      labelVi: 'Mốc 1 Đơn',
      labelEn: '1st Referral',
      perkVi: `+${commerce.referralProgram.referrerFreeMaintenanceMonths} tháng bảo trì`,
      perkEn: `+${commerce.referralProgram.referrerFreeMaintenanceMonths} free care mo.`,
    },
    {
      referralsNeeded: 3,
      creditTargetVnd: perReferralCreditVnd * 3,
      labelVi: 'Mốc 3 Đơn',
      labelEn: '3 Referrals',
      perkVi: 'Miễn phí nâng cấp tính năng',
      perkEn: 'Free feature module credit',
    },
    {
      referralsNeeded: baseGoalCount,
      creditTargetVnd: maxGoalCreditVnd,
      labelVi: `Mốc ${baseGoalCount} Đơn`,
      labelEn: `${baseGoalCount} Referrals`,
      perkVi: 'Miễn phí gói Chăm sóc Năm',
      perkEn: 'Full Annual Care Plan credit',
    },
  ];

  const nextMilestone =
    milestones.find((m) => earnedCreditsVnd < m.creditTargetVnd) || milestones[milestones.length - 1];
  const remainingCreditVnd = Math.max(0, nextMilestone.creditTargetVnd - earnedCreditsVnd);
  const remainingDeals = Math.max(0, nextMilestone.referralsNeeded - snapshot.referralConvertedCount);

  const handleCopy = async (
    key: 'code' | 'link' | 'message',
    value: string,
    successMessage: string
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onNotify?.(successMessage);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      onNotify?.(value);
    }
  };

  return (
    <section
      aria-label={isEn ? 'Referral Rewards Dashboard' : 'Bảng điều khiển Giới thiệu & Tín dụng'}
      className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 text-xs"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 font-mono text-xs font-bold text-[#C8102E]">
            <Gift className="h-4 w-4" aria-hidden="true" />
            <span>{isEn ? '2-SIDED REFERRAL REWARDS' : 'QUÀ TẶNG GIỚI THIỆU 2 CHIỀU'}</span>
          </div>
          <h2 className="mt-1.5 font-display text-xl sm:text-2xl font-extrabold text-[#0B192C]">
            {commerce.referralProgram.headline[lang]}
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {isEn
              ? `Give friends ${commerce.referralProgram.refereeDiscountPercent}% off their website launch and earn ${formatVnd(perReferralCreditVnd)} in service credits plus +${commerce.referralProgram.referrerFreeMaintenanceMonths} free maintenance months for every successful referral.`
              : `Tặng bạn bè ưu đãi giảm ${commerce.referralProgram.refereeDiscountPercent}% khi triển khai website và nhận ngay ${formatVnd(perReferralCreditVnd)} tín dụng dịch vụ cùng +${commerce.referralProgram.referrerFreeMaintenanceMonths} tháng bảo trì miễn phí cho mỗi lượt giới thiệu thành công.`}
          </p>
        </div>
      </div>

      {/* Unique Referral Code + Personal Link & Quick-Share Panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Unique Referral Code Highlight Card */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-[#0B192C]/15 bg-[#0B192C] p-5 text-white">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              {isEn ? 'Your Unique Referral Code' : 'Mã Giới thiệu Độc quyền của bạn'}
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-white/15 bg-white/10 px-4 py-3">
              <span className="font-mono text-lg sm:text-xl font-extrabold tracking-wider text-white select-all">
                {snapshot.referralCode}
              </span>
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    'code',
                    snapshot.referralCode,
                    isEn
                      ? `Referral code ${snapshot.referralCode} copied!`
                      : `Đã sao chép mã giới thiệu ${snapshot.referralCode}!`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A50D26] transition-colors whitespace-nowrap shrink-0"
              >
                {copiedKey === 'code' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {copiedKey === 'code'
                    ? isEn
                      ? 'Copied'
                      : 'Đã chép'
                    : isEn
                      ? 'Copy Code'
                      : 'Chép Mã'}
                </span>
              </button>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-slate-300 leading-relaxed">
            {isEn
              ? `Friends can enter this code during project onboarding or open your personal link to auto-apply their ${commerce.referralProgram.refereeDiscountPercent}% discount.`
              : `Bạn bè chỉ cần nhập mã này khi gửi yêu cầu hoặc bấm trực tiếp đường dẫn bên cạnh để tự động áp dụng ưu đãi giảm ${commerce.referralProgram.refereeDiscountPercent}%.`}
          </p>
        </div>

        {/* Shareable Link + Quick-Share Buttons (Zalo & Facebook) */}
        <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {isEn ? 'Personal Referral Link' : 'Đường dẫn Giới thiệu Cá nhân'}
              </p>
              <p className="mt-1 font-mono text-xs sm:text-sm font-bold text-[#0B192C] break-all">
                {shareBundle.referralUrl}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleCopy(
                  'link',
                  shareBundle.referralUrl,
                  isEn
                    ? 'Personal referral link copied!'
                    : 'Đã sao chép đường dẫn giới thiệu cá nhân!'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 font-semibold text-white hover:bg-[#132845] transition-colors whitespace-nowrap shrink-0"
            >
              {copiedKey === 'link' ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedKey === 'link'
                  ? isEn
                    ? 'Copied'
                    : 'Đã chép'
                  : isEn
                    ? 'Copy Link'
                    : 'Chép Link'}
              </span>
            </button>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {isEn ? 'Quick Share' : 'Chia sẻ nhanh 1 chạm'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Quick-Share Button: Zalo */}
              <a
                href={shareBundle.zaloShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0068FF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0057D9] transition-colors whitespace-nowrap"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-4 w-4 items-center justify-center rounded bg-white/20 font-display text-[10px] font-black leading-none"
                >
                  Z
                </span>
                <span>{isEn ? 'Share on Zalo' : 'Chia sẻ qua Zalo'}</span>
                <ExternalLink className="h-3 w-3 opacity-80" aria-hidden="true" />
              </a>

              {/* Quick-Share Button: Facebook */}
              <a
                href={shareBundle.facebookShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-[#1877F2] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1465D1] transition-colors whitespace-nowrap"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5 fill-current shrink-0"
                  aria-hidden="true"
                >
                  <path d="M22.675 0h-21.35C.597 0 0 .597 0 1.326v21.348C0 23.403.597 24 1.326 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.597 1.323-1.326V1.326C24 .597 23.403 0 22.675 0z" />
                </svg>
                <span>{isEn ? 'Share on Facebook' : 'Chia sẻ Facebook'}</span>
                <ExternalLink className="h-3 w-3 opacity-80" aria-hidden="true" />
              </a>

              {/* Copy Warm Intro Message */}
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    'message',
                    shareBundle.warmMessage,
                    isEn
                      ? 'Warm referral message copied — ready to paste in Zalo or Facebook!'
                      : 'Đã chép tin nhắn giới thiệu mẫu — dán thẳng vào Zalo hoặc Facebook!'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap"
              >
                {copiedKey === 'message' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <MessageSquareText className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                )}
                <span>{isEn ? 'Copy Intro Message' : 'Chép tin nhắn mẫu'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Service Credits Earned Progress Bar */}
      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <Award className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Service Credits Progress'
                  : 'Tiến độ Tích lũy Tín dụng Dịch vụ'}
              </span>
            </div>
            <p className="mt-1 font-display text-base sm:text-lg font-extrabold text-[#0B192C] tabular-nums">
              {formatVnd(earnedCreditsVnd)}{' '}
              <span className="font-sans text-xs font-medium text-slate-500">
                / {formatVnd(maxGoalCreditVnd)} (~{formatUsd(earnedCreditsUsd)})
              </span>
            </p>
          </div>
          <div className="text-right">
            <span className="font-mono text-lg font-extrabold text-[#C8102E] tabular-nums">
              {creditProgressPct}%
            </span>
            <p className="text-[11px] text-slate-500">
              {remainingDeals > 0
                ? isEn
                  ? `${remainingDeals} more successful referral${remainingDeals > 1 ? 's' : ''} (${formatVnd(remainingCreditVnd)}) to unlock ${nextMilestone.labelEn}`
                  : `Còn ${remainingDeals} lượt thành công (${formatVnd(remainingCreditVnd)}) để đạt ${nextMilestone.labelVi}`
                : isEn
                  ? 'Top service credit tier unlocked!'
                  : 'Đã mở khóa mốc tín dụng cao nhất!'}
            </p>
          </div>
        </div>

        {/* Accessible Progress Bar Track */}
        <div
          role="progressbar"
          aria-label={isEn ? 'Service credits earned progress' : 'Tiến độ tín dụng dịch vụ đã tích lũy'}
          aria-valuenow={creditProgressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-3 w-full overflow-hidden rounded-full bg-slate-200"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0B192C] to-[#C8102E] transition-all duration-500"
            style={{ width: `${Math.max(creditProgressPct, earnedCreditsVnd > 0 ? 6 : 0)}%` }}
          />
        </div>

        {/* Credit Milestone Markers */}
        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
          {milestones.map((m) => {
            const unlocked = earnedCreditsVnd >= m.creditTargetVnd;
            return (
              <div
                key={m.referralsNeeded}
                className={`rounded-lg border p-3 transition-colors ${
                  unlocked
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0B192C]">
                    {isEn ? m.labelEn : m.labelVi}
                  </span>
                  {unlocked ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-1 font-mono text-xs font-bold text-[#C8102E] tabular-nums">
                  {formatVnd(m.creditTargetVnd)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {isEn ? m.perkEn : m.perkVi}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Referral Conversion Trend Over Time (Recharts) */}
      <ReferralPerformanceGraph snapshot={snapshot} commerce={commerce} lang={lang} />

      {/* Reward Balance Ledger */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-1.5 text-slate-500">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Friends Referred' : 'Bạn đã giới thiệu'}</span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#0B192C] tabular-nums">
            {snapshot.referralCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-slate-500">{isEn ? 'Successful Deals' : 'Đơn thành công'}</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-700 tabular-nums">
            {snapshot.referralConvertedCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-slate-500">{isEn ? 'Free Care Months' : 'Tháng bảo trì tích lũy'}</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#0B192C] tabular-nums">
            +{snapshot.referralFreeMonthsEarned}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-slate-500">{isEn ? 'Service Credits Earned' : 'Tín dụng dịch vụ'}</p>
          <p className="mt-1.5 font-mono text-lg font-extrabold text-[#C8102E] tabular-nums">
            {formatVnd(earnedCreditsVnd)}
          </p>
        </div>
      </div>

      {/* Top 10 Competitive Referral Leaderboard */}
      <ReferralLeaderboard
        snapshot={snapshot}
        commerce={commerce}
        lang={lang}
        onNotify={onNotify}
      />
    </section>
  );
}
