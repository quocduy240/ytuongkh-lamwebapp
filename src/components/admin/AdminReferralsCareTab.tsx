import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Gift,
  HeartHandshake,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  AgencyReferralRecord,
  ReferralRewardChoice,
  ReferralStatus,
} from '../../types/agency';
import {
  buildCareMessageTemplate,
  formatUsd,
  formatVnd,
  getReferralShareUrl,
} from '../../utils/agencyHelpers';

interface AdminReferralsCareTabProps {
  onNotify: (msg: string) => void;
}

export function AdminReferralsCareTab({ onNotify }: AdminReferralsCareTabProps) {
  const {
    lang,
    agencyCommerce,
    agencyClients,
    agencyReferrals,
    saveAgencyReferral,
    deleteAgencyReferral,
    saveAgencyClient,
    saveAgencyCommerce,
    isAdmin,
  } = useAppContext();
  const isEn = lang === 'en';

  const [referrerId, setReferrerId] = useState(() => agencyClients[0]?.id || '');
  const [refereeName, setRefereeName] = useState('');
  const [refereeBrand, setRefereeBrand] = useState('');
  const [refereeContact, setRefereeContact] = useState('');
  const [rewardChoice, setRewardChoice] = useState<ReferralRewardChoice>('free_maintenance');

  const pendingCareItems = useMemo(() => {
    return agencyClients
      .flatMap((cli) =>
        cli.careTouchpoints
          .filter((tp) => tp.status === 'pending')
          .map((tp) => ({ client: cli, touchpoint: tp }))
      )
      .sort((a, b) => a.touchpoint.dueDate.localeCompare(b.touchpoint.dueDate));
  }, [agencyClients]);

  const handleCopy = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(msg);
    } catch {
      onNotify(text);
    }
  };

  const handleCreateReferral = async () => {
    const referrer = agencyClients.find((c) => c.id === referrerId);
    if (!referrer || !refereeName.trim()) {
      onNotify(
        isEn
          ? 'Select a referring client and enter the referred friend name.'
          : 'Vui lòng chọn khách giới thiệu và nhập tên người bạn được giới thiệu.'
      );
      return;
    }
    const nowIso = new Date().toISOString();
    const rec: AgencyReferralRecord = {
      id: `ref_${Date.now()}`,
      referralCode: referrer.referralCode,
      referrerClientId: referrer.id,
      referrerName: referrer.fullName,
      referrerBrand: referrer.brandName,
      refereeName: refereeName.trim(),
      refereeBrand: refereeBrand.trim() || refereeName.trim(),
      refereeContact: refereeContact.trim(),
      status: 'lead_submitted',
      refereeDiscountApplied: `${agencyCommerce.referralProgram.refereeDiscountPercent}% off`,
      rewardChoice,
      rewardAmountVnd: agencyCommerce.referralProgram.referrerCashRewardVnd,
      rewardAmountUsd: agencyCommerce.referralProgram.referrerCashRewardUsd,
      rewardMonths: agencyCommerce.referralProgram.referrerFreeMaintenanceMonths,
      rewardUpgradeRequests: agencyCommerce.referralProgram.referrerBonusUpgradeRequests,
      notes: '',
      createdAt: nowIso,
      updatedAt: nowIso,
      source: isAdmin && referrer.source === 'firestore' ? 'firestore' : 'mock',
    };
    await saveAgencyReferral(rec);
    setRefereeName('');
    setRefereeBrand('');
    setRefereeContact('');
    onNotify(isEn ? 'Referral recorded.' : 'Đã ghi nhận lượt giới thiệu khách mới.');
  };

  const handleAdvanceStatus = async (rec: AgencyReferralRecord, nextStatus: ReferralStatus) => {
    await saveAgencyReferral({ ...rec, status: nextStatus });
    if (nextStatus === 'reward_settled' && rec.status !== 'reward_settled') {
      const referrer = agencyClients.find((c) => c.id === rec.referrerClientId);
      if (referrer) {
        await saveAgencyClient({
          ...referrer,
          referralCreditVnd:
            rec.rewardChoice === 'cash_commission'
              ? referrer.referralCreditVnd + rec.rewardAmountVnd
              : referrer.referralCreditVnd,
          referralFreeMonthsEarned:
            rec.rewardChoice === 'free_maintenance'
              ? referrer.referralFreeMonthsEarned + rec.rewardMonths
              : referrer.referralFreeMonthsEarned,
          referralBonusRequestsEarned:
            rec.rewardChoice === 'upgrade_credit'
              ? referrer.referralBonusRequestsEarned + rec.rewardUpgradeRequests
              : referrer.referralBonusRequestsEarned,
        });
      }
    }
    onNotify(
      isEn
        ? `Referral updated to ${nextStatus}.`
        : `Đã cập nhật trạng thái giới thiệu → ${nextStatus}.`
    );
  };

  const rp = agencyCommerce.referralProgram;

  return (
    <div className="space-y-6 text-xs">
      {/* 2-Sided Referral Policy Banner + Quick Config */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-display text-base font-extrabold text-[#0B192C]">
              <Gift className="h-4 w-4 text-[#C8102E]" />
              <span>
                {isEn
                  ? '2-Sided Close-Network & Social Referral Engine'
                  : 'Cơ chế Giới thiệu 2 Chiều qua Mối quan hệ Thân thiết & Mạng xã hội'}
              </span>
            </div>
            <p className="mt-1 text-slate-600">{rp.headline[lang]}</p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-right font-mono tabular-nums">
            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2">
              <p className="font-sans text-[11px] text-slate-500">
                {isEn ? 'Friend Gets' : 'Bạn mới giảm'}
              </p>
              <p className="text-sm font-extrabold text-[#C8102E]">{rp.refereeDiscountPercent}%</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2">
              <p className="font-sans text-[11px] text-slate-500">
                {isEn ? 'Free Maint.' : 'Tặng Bảo trì'}
              </p>
              <p className="text-sm font-extrabold text-[#0B192C]">
                +{rp.referrerFreeMaintenanceMonths} {isEn ? 'mo' : 'th'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2">
              <p className="font-sans text-[11px] text-slate-500">
                {isEn ? 'Cash Credit' : 'Hoa hồng'}
              </p>
              <p className="text-sm font-extrabold text-emerald-700">
                {formatVnd(rp.referrerCashRewardVnd)}
              </p>
            </div>
          </div>
        </div>

        {/* Inline Policy Editor */}
        <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-5">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              {isEn ? 'Friend Discount (%)' : 'Giảm bạn mới (%)'}
            </label>
            <input
              type="number"
              value={rp.refereeDiscountPercent}
              onChange={(e) =>
                void saveAgencyCommerce({
                  ...agencyCommerce,
                  referralProgram: {
                    ...rp,
                    refereeDiscountPercent: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              {isEn ? 'Reward Cash (VND)' : 'Thưởng tiền (VND)'}
            </label>
            <input
              type="number"
              step={100000}
              value={rp.referrerCashRewardVnd}
              onChange={(e) =>
                void saveAgencyCommerce({
                  ...agencyCommerce,
                  referralProgram: {
                    ...rp,
                    referrerCashRewardVnd: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              {isEn ? 'Reward Cash (USD)' : 'Thưởng tiền (USD)'}
            </label>
            <input
              type="number"
              step={5}
              value={rp.referrerCashRewardUsd}
              onChange={(e) =>
                void saveAgencyCommerce({
                  ...agencyCommerce,
                  referralProgram: {
                    ...rp,
                    referrerCashRewardUsd: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              {isEn ? 'Free Maint. Months' : 'Tháng bảo trì tặng'}
            </label>
            <input
              type="number"
              value={rp.referrerFreeMaintenanceMonths}
              onChange={(e) =>
                void saveAgencyCommerce({
                  ...agencyCommerce,
                  referralProgram: {
                    ...rp,
                    referrerFreeMaintenanceMonths: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              {isEn ? 'Bonus Upgrade Slots' : 'Lượt nâng cấp tặng'}
            </label>
            <input
              type="number"
              value={rp.referrerBonusUpgradeRequests}
              onChange={(e) =>
                void saveAgencyCommerce({
                  ...agencyCommerce,
                  referralProgram: {
                    ...rp,
                    referrerBonusUpgradeRequests: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Referral Ledger + Client Personal Share Links */}
        <div className="lg:col-span-7 space-y-6">
          {/* Log New Referral */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn ? 'Log New Referred Prospect' : 'Ghi nhận Lượt Giới thiệu Mới'}
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <select
                value={referrerId}
                onChange={(e) => setReferrerId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
              >
                {agencyClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.brandName} ({c.referralCode})
                  </option>
                ))}
              </select>
              <select
                value={rewardChoice}
                onChange={(e) => setRewardChoice(e.target.value as ReferralRewardChoice)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
              >
                <option value="free_maintenance">
                  {isEn ? 'Reward: Free Maintenance Months' : 'Quy đổi: Tặng tháng Bảo trì'}
                </option>
                <option value="upgrade_credit">
                  {isEn ? 'Reward: +1 Upgrade Request Slot' : 'Quy đổi: +1 lượt Nâng cấp năm'}
                </option>
                <option value="cash_commission">
                  {isEn ? 'Reward: Cash Commission' : 'Quy đổi: Hoa hồng tiền mặt'}
                </option>
              </select>
              <input
                type="text"
                value={refereeName}
                onChange={(e) => setRefereeName(e.target.value)}
                placeholder={isEn ? 'Referred Friend Name *' : 'Tên bạn được giới thiệu *'}
                className="rounded-lg border border-slate-300 px-2.5 py-2"
              />
              <input
                type="text"
                value={refereeBrand}
                onChange={(e) => setRefereeBrand(e.target.value)}
                placeholder={isEn ? 'Friend Brand / Contact' : 'Thương hiệu / SĐT bạn mới'}
                className="rounded-lg border border-slate-300 px-2.5 py-2"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleCreateReferral()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 font-semibold text-white hover:bg-[#A50D26]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? 'Record Referral' : 'Lưu lượt giới thiệu'}</span>
              </button>
            </div>
          </div>

          {/* Referral Conversion Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 font-display text-sm font-bold text-[#0B192C]">
              {isEn ? 'Referral Conversion & Reward Ledger' : 'Sổ Theo dõi Chuyển đổi & Trả thưởng Giới thiệu'}
            </div>
            <div className="divide-y divide-slate-200">
              {agencyReferrals.length === 0 ? (
                <p className="p-6 text-center text-slate-500">
                  {isEn ? 'No referrals logged yet.' : 'Chưa có lượt giới thiệu nào.'}
                </p>
              ) : (
                agencyReferrals.map((rec) => (
                  <div key={rec.id} className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#0B192C]">
                          {rec.referrerBrand}{' '}
                          <span className="font-mono text-[11px] text-slate-500">
                            ({rec.referralCode})
                          </span>{' '}
                          → {rec.refereeBrand}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {rec.refereeName} · {rec.refereeDiscountApplied} ·{' '}
                          {rec.rewardChoice === 'cash_commission'
                            ? `${formatVnd(rec.rewardAmountVnd)} / ${formatUsd(rec.rewardAmountUsd)}`
                            : rec.rewardChoice === 'upgrade_credit'
                              ? `+${rec.rewardUpgradeRequests} upgrade req`
                              : `+${rec.rewardMonths}m maintenance`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteAgencyReferral(rec.id)}
                        className="text-slate-400 hover:text-[#C8102E]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'lead_submitted', vi: 'Đã gửi ý tưởng', en: 'Lead' },
                          { id: 'demo_viewed', vi: 'Đã xem Demo', en: 'Demo Viewed' },
                          { id: 'converted_paid', vi: 'Đã chốt đơn', en: 'Converted' },
                          { id: 'reward_settled', vi: 'Đã cộng thưởng', en: 'Reward Settled' },
                        ] as { id: ReferralStatus; vi: string; en: string }[]
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => void handleAdvanceStatus(rec, st.id)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                            rec.status === st.id
                              ? 'bg-[#0B192C] text-white'
                              : 'border border-slate-200 text-slate-600 hover:border-[#0B192C]'
                          }`}
                        >
                          {isEn ? st.en : st.vi}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Client Personal Share Links Directory */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex items-center gap-2 font-display text-sm font-bold text-[#0B192C]">
              <Share2 className="h-4 w-4 text-[#C8102E]" />
              <span>{isEn ? 'Client Personal Referral Links' : 'Link Giới thiệu Cá nhân từng Khách hàng'}</span>
            </div>
            <div className="divide-y divide-slate-200">
              {agencyClients.map((cli) => {
                const url = getReferralShareUrl(cli.referralCode, cli.preferredLanguage);
                return (
                  <div
                    key={cli.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0B192C] truncate">{cli.brandName}</p>
                      <p className="font-mono text-[11px] text-slate-500 truncate">{url}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          url,
                          isEn
                            ? `Copied ${cli.referralCode} link!`
                            : `Đã chép link giới thiệu ${cli.referralCode}!`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Copy Link' : 'Chép link'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Studio-Wide Proactive Care Queue */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-[#0B192C]">
              <HeartHandshake className="h-4 w-4 text-[#C8102E]" />
              <span>{isEn ? 'Upcoming Care Queue' : 'Lịch Chăm sóc Khách hàng Sắp tới'}</span>
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {pendingCareItems.length}
            </span>
          </div>

          <div className="divide-y divide-slate-200">
            {pendingCareItems.length === 0 ? (
              <p className="p-6 text-center text-slate-500">
                {isEn ? 'All care touchpoints are completed!' : 'Tất cả điểm chạm chăm sóc đã hoàn tất!'}
              </p>
            ) : (
              pendingCareItems.map(({ client, touchpoint }) => (
                <div key={touchpoint.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#0B192C]">{client.brandName}</p>
                      <p className="text-slate-600">{touchpoint.title[lang]}</p>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[#C8102E] shrink-0 tabular-nums">
                      {touchpoint.dueDate}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          buildCareMessageTemplate(client, touchpoint, agencyCommerce),
                          isEn ? 'Care outreach message copied!' : 'Đã chép tin nhắn chăm sóc Zalo/Email!'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Copy Message' : 'Chép mẫu nhắn'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextTp = client.careTouchpoints.map((x) =>
                          x.id === touchpoint.id
                            ? { ...x, status: 'done' as const, completedAt: new Date().toISOString() }
                            : x
                        );
                        void saveAgencyClient({ ...client, careTouchpoints: nextTp });
                        onNotify(isEn ? 'Care task marked done.' : 'Đã đánh dấu hoàn tất chăm sóc.');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0B192C] px-2.5 py-1.5 font-semibold text-white hover:bg-[#132845]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Complete' : 'Hoàn tất'}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
