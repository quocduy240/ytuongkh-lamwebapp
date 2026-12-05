import { useMemo, useState } from 'react';
import { Award, Check, Copy, Crown, Medal, Trophy } from 'lucide-react';
import { AgencyCommerceConfig, ClientPortalSnapshot } from '../../types/agency';
import { Language } from '../../types/ideaForm';
import { formatUsd, formatVnd } from '../../utils/agencyHelpers';

export interface ReferralLeaderboardEntry {
  id: string;
  brandName: string;
  industry: string;
  codeHint: string;
  totalReferrals: number;
  convertedDeals: number;
  conversionRate: number;
  creditsVnd: number;
  creditsUsd: number;
  freeMonthsEarned: number;
  isCurrentUser?: boolean;
}

export interface ReferralLeaderboardProps {
  snapshot: ClientPortalSnapshot;
  commerce: AgencyCommerceConfig;
  lang: Language;
  onNotify?: (msg: string) => void;
}

type SortMetric = 'converted' | 'credits' | 'rate';

interface CommunitySeed {
  id: string;
  brandName: string;
  industryVi: string;
  industryEn: string;
  codeHint: string;
  totalReferrals: number;
  convertedDeals: number;
}

const COMMUNITY_BENCHMARK_SEEDS: CommunitySeed[] = [
  {
    id: 'peer_01',
    brandName: 'Koi Aesthetic Dental',
    industryVi: 'Nha khoa Thẩm mỹ',
    industryEn: 'Aesthetic Dental',
    codeHint: 'REF-KOI***92',
    totalReferrals: 18,
    convertedDeals: 12,
  },
  {
    id: 'peer_02',
    brandName: 'Hương Trầm Atelier',
    industryVi: 'Thủ công & Quà tặng Cao cấp',
    industryEn: 'Artisan Luxury Goods',
    codeHint: 'REF-TRM***41',
    totalReferrals: 14,
    convertedDeals: 10,
  },
  {
    id: 'peer_03',
    brandName: 'Vela Architecture Studio',
    industryVi: 'Kiến trúc & Nội thất',
    industryEn: 'Architecture & Interior',
    codeHint: 'REF-VEL***17',
    totalReferrals: 12,
    convertedDeals: 8,
  },
  {
    id: 'peer_04',
    brandName: 'Sora Matcha & Bakehouse',
    industryVi: 'F&B & Chuỗi Cà phê',
    industryEn: 'F&B & Roastery',
    codeHint: 'REF-SOR***63',
    totalReferrals: 11,
    convertedDeals: 7,
  },
  {
    id: 'peer_05',
    brandName: 'Minh Tâm Yoga & Retreat',
    industryVi: 'Sức khỏe & Wellness',
    industryEn: 'Wellness & Retreat',
    codeHint: 'REF-MTY***28',
    totalReferrals: 9,
    convertedDeals: 6,
  },
  {
    id: 'peer_06',
    brandName: 'Apex Logistics VN',
    industryVi: 'Vận tải & Kho vận B2B',
    industryEn: 'B2B Logistics',
    codeHint: 'REF-APX***55',
    totalReferrals: 8,
    convertedDeals: 5,
  },
  {
    id: 'peer_07',
    brandName: 'Mộc Lan Boutique Hotel',
    industryVi: 'Khách sạn & Lưu trú',
    industryEn: 'Boutique Hospitality',
    codeHint: 'REF-MLB***04',
    totalReferrals: 7,
    convertedDeals: 4,
  },
  {
    id: 'peer_08',
    brandName: 'An Khang Physio Lab',
    industryVi: 'Phòng khám Vật lý Trị liệu',
    industryEn: 'Physiotherapy Clinic',
    codeHint: 'REF-AKP***79',
    totalReferrals: 6,
    convertedDeals: 3,
  },
  {
    id: 'peer_09',
    brandName: 'Bếp Xanh Organic Mart',
    industryVi: 'Thực phẩm Hữu cơ',
    industryEn: 'Organic Retail',
    codeHint: 'REF-BXO***33',
    totalReferrals: 5,
    convertedDeals: 2,
  },
  {
    id: 'peer_10',
    brandName: 'Nordic Woodcraft Co.',
    industryVi: 'Nội thất Gỗ Xuất khẩu',
    industryEn: 'Export Furniture',
    codeHint: 'REF-NWC***11',
    totalReferrals: 3,
    convertedDeals: 1,
  },
];

function computeRate(converted: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((converted / total) * 1000) / 10);
}

export function ReferralLeaderboard({
  snapshot,
  commerce,
  lang,
  onNotify,
}: ReferralLeaderboardProps) {
  const isEn = lang === 'en';
  const isUsd = snapshot.preferredCurrency === 'USD';

  const [sortBy, setSortBy] = useState<SortMetric>('converted');
  const [copiedCode, setCopiedCode] = useState(false);

  const perDealCreditVnd = Math.max(
    500_000,
    commerce.referralProgram.referrerCashRewardVnd || 1_000_000
  );
  const vndPerUsd = Math.max(1, commerce.paymentGateways.vndPerUsd || 25_400);
  const monthsPerDeal = Math.max(1, commerce.referralProgram.referrerFreeMaintenanceMonths || 3);

  const { rankedAll, topTen, currentUserRank, currentUserEntry, nextRankEntry, maxDeals } =
    useMemo(() => {
      const userEntries = snapshot.referralEntries || [];
      const userTotal = Math.max(userEntries.length, snapshot.referralCount || 0);
      const userConverted =
        userEntries.length > 0
          ? userEntries.filter(
              (e) => e.status === 'converted_paid' || e.status === 'reward_settled'
            ).length
          : snapshot.referralConvertedCount || 0;
      const userCreditsVnd = Math.max(
        snapshot.referralCreditVnd || 0,
        userConverted * perDealCreditVnd
      );
      const userCreditsUsd = Math.round((userCreditsVnd / vndPerUsd) * 100) / 100;
      const userFreeMonths = Math.max(
        snapshot.referralFreeMonthsEarned || 0,
        userConverted * monthsPerDeal
      );

      const userRow: ReferralLeaderboardEntry = {
        id: `current_${snapshot.clientId}`,
        brandName: snapshot.brandName,
        industry: snapshot.industry || (isEn ? 'Studio Partner' : 'Đối tác Studio'),
        codeHint: snapshot.referralCode,
        totalReferrals: userTotal,
        convertedDeals: userConverted,
        conversionRate: computeRate(userConverted, userTotal),
        creditsVnd: userCreditsVnd,
        creditsUsd: userCreditsUsd,
        freeMonthsEarned: userFreeMonths,
        isCurrentUser: true,
      };

      const peerRows: ReferralLeaderboardEntry[] = COMMUNITY_BENCHMARK_SEEDS.filter(
        (seed) => seed.brandName.toLowerCase() !== snapshot.brandName.toLowerCase()
      ).map((seed) => {
        const creditsVnd = seed.convertedDeals * perDealCreditVnd;
        return {
          id: seed.id,
          brandName: seed.brandName,
          industry: isEn ? seed.industryEn : seed.industryVi,
          codeHint: seed.codeHint,
          totalReferrals: seed.totalReferrals,
          convertedDeals: seed.convertedDeals,
          conversionRate: computeRate(seed.convertedDeals, seed.totalReferrals),
          creditsVnd,
          creditsUsd: Math.round((creditsVnd / vndPerUsd) * 100) / 100,
          freeMonthsEarned: seed.convertedDeals * monthsPerDeal,
        };
      });

      const combined = [...peerRows, userRow];

      combined.sort((a, b) => {
        if (sortBy === 'credits') {
          if (b.creditsVnd !== a.creditsVnd) return b.creditsVnd - a.creditsVnd;
          if (b.convertedDeals !== a.convertedDeals) return b.convertedDeals - a.convertedDeals;
        } else if (sortBy === 'rate') {
          if (b.conversionRate !== a.conversionRate) return b.conversionRate - a.conversionRate;
          if (b.convertedDeals !== a.convertedDeals) return b.convertedDeals - a.convertedDeals;
        } else {
          if (b.convertedDeals !== a.convertedDeals) return b.convertedDeals - a.convertedDeals;
          if (b.conversionRate !== a.conversionRate) return b.conversionRate - a.conversionRate;
        }
        // Tie-breaker: favor current user for motivating rank feedback, then total referrals
        if (a.isCurrentUser !== b.isCurrentUser) return a.isCurrentUser ? -1 : 1;
        return b.totalReferrals - a.totalReferrals;
      });

      const userIdx = combined.findIndex((item) => item.isCurrentUser);
      const top10 = combined.slice(0, 10);
      const highestDeals = Math.max(1, ...top10.map((item) => item.convertedDeals));

      return {
        rankedAll: combined,
        topTen: top10,
        currentUserRank: userIdx + 1,
        currentUserEntry: userRow,
        nextRankEntry: userIdx > 0 ? combined[userIdx - 1] : null,
        maxDeals: highestDeals,
      };
    }, [snapshot, perDealCreditVnd, vndPerUsd, monthsPerDeal, isEn, sortBy]);

  const topThree = topTen.slice(0, 3);
  const isUserInTopTen = currentUserRank <= 10;
  const dealsToOvertake = nextRankEntry
    ? Math.max(1, nextRankEntry.convertedDeals - currentUserEntry.convertedDeals + 1)
    : 0;

  const handleCopyMyCode = async () => {
    try {
      await navigator.clipboard.writeText(snapshot.referralCode);
      setCopiedCode(true);
      onNotify?.(
        isEn
          ? `Referral code ${snapshot.referralCode} copied — share it to climb the leaderboard!`
          : `Đã chép mã ${snapshot.referralCode} — chia sẻ ngay để tăng hạng!`
      );
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onNotify?.(snapshot.referralCode);
    }
  };

  return (
    <section
      aria-labelledby="referral-leaderboard-heading"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Header & Sort Controls */}
      <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 font-display text-sm sm:text-base font-extrabold text-[#0B192C]">
              <Trophy className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
              <h3 id="referral-leaderboard-heading">
                {isEn
                  ? 'Top 10 Referrers Leaderboard'
                  : 'Bảng Xếp hạng Top 10 Đối tác Giới thiệu'}
              </h3>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span>
                {isEn ? 'Your rank:' : 'Thứ hạng của bạn:'}{' '}
                <strong className="font-mono text-[#0B192C] tabular-nums">
                  #{currentUserRank}
                </strong>{' '}
                / <span className="font-mono tabular-nums">{rankedAll.length}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {nextRankEntry
                  ? isEn
                    ? `${dealsToOvertake} more converted deal${dealsToOvertake > 1 ? 's' : ''} to overtake #${currentUserRank - 1}`
                    : `Cần thêm ${dealsToOvertake} đơn chốt để vượt hạng #${currentUserRank - 1}`
                  : isEn
                    ? 'Leading the studio partner board!'
                    : 'Đang dẫn đầu bảng xếp hạng đối tác!'}
              </span>
            </p>
          </div>

          {/* Sort By Segmented Control */}
          <div
            role="group"
            aria-label={isEn ? 'Sort leaderboard by' : 'Sắp xếp bảng xếp hạng theo'}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5"
          >
            {(
              [
                { id: 'converted', label: isEn ? 'Deals' : 'Đơn chốt' },
                { id: 'credits', label: isEn ? 'Credits' : 'Tín dụng' },
                { id: 'rate', label: isEn ? 'Conv. Rate' : 'Tỷ lệ chốt' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  sortBy === opt.id
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Top 3 Podium Strip (Hairline-Divided, Single Elevation) */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 border-b border-slate-200 bg-[#F8FAFC] sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
        {topThree.map((entry, idx) => {
          const rank = idx + 1;
          const RankIcon = rank === 1 ? Crown : rank === 2 ? Medal : Award;
          const iconColor =
            rank === 1 ? 'text-amber-600' : rank === 2 ? 'text-slate-500' : 'text-amber-800';
          return (
            <div
              key={entry.id}
              className={`px-5 py-4 ${
                entry.isCurrentUser ? 'bg-[#0B192C]/[0.05]' : 'bg-transparent'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-extrabold text-[#0B192C] tabular-nums">
                  <RankIcon className={`h-4 w-4 ${iconColor}`} aria-hidden="true" />
                  <span>0{rank}</span>
                  {entry.isCurrentUser && (
                    <span className="font-sans text-[11px] font-bold text-[#C8102E]">
                      · {isEn ? 'You' : 'Bạn'}
                    </span>
                  )}
                </span>
                <span className="font-mono text-[11px] font-semibold text-emerald-700 tabular-nums">
                  {entry.conversionRate}%
                </span>
              </div>
              <p className="mt-2 font-display text-sm font-extrabold text-[#0B192C] truncate">
                {entry.brandName}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 truncate">{entry.industry}</p>
              <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-slate-200/80 pt-2.5 font-mono tabular-nums">
                <span className="text-xs font-bold text-[#0B192C]">
                  {entry.convertedDeals} {isEn ? 'deals' : 'đơn'}
                </span>
                <span className="text-xs font-bold text-[#C8102E]">
                  {isUsd ? formatUsd(entry.creditsUsd) : formatVnd(entry.creditsVnd)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Top 10 Ranked Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-white text-[11px] font-semibold text-slate-500">
              <th scope="col" className="px-5 py-2.5 sm:px-6 whitespace-nowrap w-16">
                {isEn ? 'Rank' : 'Hạng'}
              </th>
              <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                {isEn ? 'Partner Brand' : 'Thương hiệu Đối tác'}
              </th>
              <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                {isEn ? 'Converted Deals' : 'Đơn thành công'}
              </th>
              <th scope="col" className="px-4 py-2.5 text-right whitespace-nowrap">
                {isEn ? 'Conv. Rate' : 'Tỷ lệ chốt'}
              </th>
              <th scope="col" className="px-5 py-2.5 sm:px-6 text-right whitespace-nowrap">
                {isEn ? 'Rewards Earned' : 'Tín dụng Tích lũy'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {topTen.map((entry, idx) => {
              const rank = idx + 1;
              const barPct = Math.round((entry.convertedDeals / maxDeals) * 100);
              return (
                <tr
                  key={entry.id}
                  className={`transition-colors ${
                    entry.isCurrentUser
                      ? 'bg-[#0B192C]/[0.05] hover:bg-[#0B192C]/[0.07]'
                      : 'bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  {/* Rank */}
                  <td className="px-5 py-3 sm:px-6 font-mono font-bold tabular-nums whitespace-nowrap">
                    <span
                      className={
                        rank === 1
                          ? 'text-amber-600'
                          : rank <= 3
                            ? 'text-[#0B192C]'
                            : 'text-slate-500'
                      }
                    >
                      #{String(rank).padStart(2, '0')}
                    </span>
                  </td>

                  {/* Brand + Industry + Code Hint */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-[#0B192C]">{entry.brandName}</span>
                      {entry.isCurrentUser && (
                        <span className="font-semibold text-[11px] text-[#C8102E]">
                          · {isEn ? 'Your Studio Portal' : 'Tài khoản của bạn'}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {entry.industry} ·{' '}
                      <span className="font-mono text-slate-400">{entry.codeHint}</span>
                    </p>
                  </td>

                  {/* Converted Deals with Relative Bar */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <span className="w-7 font-mono font-bold text-[#0B192C] tabular-nums">
                        {entry.convertedDeals}
                      </span>
                      <div className="hidden sm:block h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(entry.convertedDeals > 0 ? 8 : 0, barPct)}%`,
                            backgroundColor: entry.isCurrentUser ? '#C8102E' : '#0B192C',
                          }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Invites & Conversion Rate */}
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="font-semibold text-emerald-700">{entry.conversionRate}%</span>
                    <span className="ml-1.5 text-[11px] text-slate-400">
                      ({entry.convertedDeals}/{entry.totalReferrals})
                    </span>
                  </td>

                  {/* Rewards Earned */}
                  <td className="px-5 py-3 sm:px-6 text-right font-mono tabular-nums whitespace-nowrap">
                    <p className="font-bold text-[#0B192C]">
                      {isUsd ? formatUsd(entry.creditsUsd) : formatVnd(entry.creditsVnd)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      +{entry.freeMonthsEarned} {isEn ? 'care mo.' : 'tháng bảo trì'}
                    </p>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Current User Standing Footer (Especially helpful if outside Top 10 or climbing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-[#F8FAFC] px-5 py-3.5 sm:px-6 text-xs">
        <div className="text-slate-600">
          {!isUserInTopTen ? (
            <p>
              <strong className="font-mono text-[#0B192C] tabular-nums">
                #{currentUserRank}
              </strong>{' '}
              · <strong className="text-[#0B192C]">{currentUserEntry.brandName}</strong> (
              <span className="font-mono tabular-nums">
                {currentUserEntry.convertedDeals} {isEn ? 'deals' : 'đơn'}
              </span>
              ) —{' '}
              {isEn
                ? `Refer ${Math.max(1, (topTen[9]?.convertedDeals || 1) - currentUserEntry.convertedDeals + 1)} more friend to break into the Top 10.`
                : `Giới thiệu thêm ${Math.max(1, (topTen[9]?.convertedDeals || 1) - currentUserEntry.convertedDeals + 1)} đơn thành công để lọt vào Top 10.`}
            </p>
          ) : nextRankEntry ? (
            <p>
              {isEn
                ? `You are #${currentUserRank} in the Top 10. Close ${dealsToOvertake} more referral${dealsToOvertake > 1 ? 's' : ''} to pass ${nextRankEntry.brandName} (#${currentUserRank - 1}).`
                : `Bạn đang đứng hạng #${currentUserRank} trong Top 10. Chốt thêm ${dealsToOvertake} lượt giới thiệu để vượt qua ${nextRankEntry.brandName} (#${currentUserRank - 1}).`}
            </p>
          ) : (
            <p className="font-semibold text-emerald-700">
              {isEn
                ? 'You hold the #1 Partner spot on the studio leaderboard!'
                : 'Chúc mừng! Bạn đang giữ vị trí #1 trên bảng xếp hạng đối tác giới thiệu!'}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleCopyMyCode()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A50D26] whitespace-nowrap shrink-0"
        >
          {copiedCode ? (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>
            {copiedCode
              ? isEn
                ? 'Code Copied'
                : 'Đã chép mã'
              : isEn
                ? 'Copy My Code to Climb'
                : 'Chép mã để tăng hạng'}
          </span>
        </button>
      </div>
    </section>
  );
}
