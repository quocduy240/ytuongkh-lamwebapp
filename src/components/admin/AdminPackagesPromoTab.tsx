import { useEffect, useState } from 'react';
import {
  CreditCard,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  DEFAULT_AGENCY_COMMERCE_CONFIG,
  VN_BANKS_CATALOG,
} from '../../data/agencyDefaults';
import { AgencyCommerceConfig, VoucherCodeItem } from '../../types/agency';
import { formatUsd, formatVnd } from '../../utils/agencyHelpers';

interface AdminPackagesPromoTabProps {
  onNotify: (msg: string) => void;
}

export function AdminPackagesPromoTab({ onNotify }: AdminPackagesPromoTabProps) {
  const { lang, agencyCommerce, saveAgencyCommerce } = useAppContext();
  const isEn = lang === 'en';

  const [draft, setDraft] = useState<AgencyCommerceConfig>(agencyCommerce);
  const [saving, setSaving] = useState(false);
  const [subTab, setSubTab] = useState<'packages' | 'care' | 'promos' | 'payments'>('packages');

  // New Voucher Inputs
  const [vCode, setVCode] = useState('');
  const [vLabelVi, setVLabelVi] = useState('');
  const [vType, setVType] = useState<'percent' | 'fixed_vnd'>('percent');
  const [vVal, setVVal] = useState(10);

  useEffect(() => {
    setDraft(agencyCommerce);
  }, [agencyCommerce]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveAgencyCommerce(draft);
      onNotify(
        isEn
          ? 'Saved packages, add-ons, promotions & payment rails to Cloudflare D1 + KV.'
          : 'Đã lưu bảng giá gói dịch vụ, add-on, khuyến mãi & cổng thanh toán lên Cloudflare D1 + KV.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDraft(DEFAULT_AGENCY_COMMERCE_CONFIG);
    onNotify(
      isEn
        ? 'Restored default templates (click Save to apply).'
        : 'Đã khôi phục cấu hình mẫu (bấm Lưu để áp dụng).'
    );
  };

  const handleAddVoucher = () => {
    const clean = vCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!clean) return;
    const item: VoucherCodeItem = {
      id: `v_${Date.now()}`,
      code: clean,
      label: { vi: vLabelVi.trim() || `Ưu đãi ${clean}`, en: vLabelVi.trim() || `Promo ${clean}` },
      discountType: vType,
      discountValue: Math.max(1, Number(vVal) || 10),
      maxUses: 50,
      usedCount: 0,
      validUntil: '2026-12-31',
      active: true,
    };
    setDraft((prev) => ({ ...prev, vouchers: [item, ...prev.vouchers] }));
    setVCode('');
    setVLabelVi('');
  };

  return (
    <div className="space-y-6">
      {/* Big Tech Wholesale -> Retail Margin Overview */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-base font-extrabold text-[#0B192C]">
              {isEn
                ? 'Wholesale Cloud → Retail Studio Economics (Google Cloud + Cloudflare)'
                : 'Mô hình Kinh tế "Mua sỉ Hạ tầng Google/Cloudflare — Bán lẻ Trọn gói"'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {isEn
                ? 'Cloudflare Workers/Pages (0 egress) + Firebase Spark/Blaze + Gemini Flash keep marginal hosting around $0.5–$2/client/month, giving 85–92% gross margin on Annual Care & Upgrade Retainers while safely funding Lifetime Core Warranty.'
                : 'Cloudflare Workers/Pages (0đ băng thông) + Firebase + Gemini API giữ chi phí gốc chỉ ~15.000–50.000đ/khách/tháng, tạo biên lợi nhuận gộp 85–92% cho gói Bảo trì/Nâng cấp năm và bảo trợ an toàn cho Bảo hành Lõi Trọn đời.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isEn ? 'Defaults' : 'Mặc định'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? (isEn ? 'Saving...' : 'Đang lưu...') : isEn ? 'Save Changes' : 'Lưu cấu hình'}</span>
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="mt-5 flex flex-wrap gap-1 border-t border-slate-200 pt-4 text-xs">
          {[
            { id: 'packages', icon: Layers, label: isEn ? '3 Core Tiers & Add-ons' : '3 Gói Chính & Add-ons' },
            { id: 'care', icon: Sparkles, label: isEn ? '4 Post-Sale & Lifetime Warranty' : '4 Gói Sau Bán & Bảo Hành' },
            { id: 'promos', icon: Tag, label: isEn ? '48h Offer · Flash Sale · Vouchers' : 'Ưu đãi 48h · Flash Sale · Voucher' },
            { id: 'payments', icon: CreditCard, label: isEn ? 'VN & Global Payments (Apple/Google Pay)' : 'Thanh toán VN & Quốc tế' },
          ].map((tItem) => {
            const Icon = tItem.icon;
            return (
              <button
                key={tItem.id}
                type="button"
                onClick={() => setSubTab(tItem.id as typeof subTab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold whitespace-nowrap transition-colors ${
                  subTab === tItem.id
                    ? 'bg-[#0B192C] text-white'
                    : 'bg-[#F8FAFC] text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tItem.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SUBTAB 1: Core Tiers & Modular Add-ons (Full CRUD) */}
      {subTab === 'packages' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn
                ? `Service Packages (${draft.packages.length})`
                : `Danh sách Gói Dịch vụ (${draft.packages.length})`}
            </h3>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  packages: [
                    ...prev.packages,
                    {
                      id: `pkg_${Date.now().toString(36)}`,
                      code: 'personal_pro',
                      name: { vi: 'Gói Dịch vụ mới', en: 'New Service Tier' },
                      tagline: {
                        vi: 'Giải pháp Fullstack tối ưu tốc độ & chuyển đổi',
                        en: 'High-conversion Fullstack Edge package',
                      },
                      audience: {
                        vi: 'Doanh nghiệp & cửa hàng muốn tăng trưởng bền vững',
                        en: 'Growing businesses & online brands',
                      },
                      priceVnd: 9900000,
                      priceUsd: 390,
                      deliveryDays: '5–7 ngày',
                      recommended: false,
                      includesSourceHandover: true,
                      includesLifetimeCoreWarranty: true,
                      wholesaleInfraCostNote: {
                        vi: 'Hạ tầng Cloudflare Workers/D1/KV/R2 chi phí gốc siêu tối ưu.',
                        en: 'Edge-native Cloudflare Workers/D1/KV/R2 ultra-lean infra cost.',
                      },
                      features: [
                        { vi: 'Giao diện thiết kế riêng chuẩn Mobile-First', en: 'Bespoke Mobile-First UI' },
                        { vi: 'Quản trị nội dung & dữ liệu thật trên Cloudflare D1', en: 'Live Cloudflare D1 Admin CMS' },
                      ],
                      enabled: true,
                    },
                  ],
                }))
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162C46]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isEn ? 'Add Package' : 'Thêm gói mới'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {draft.packages.map((pkg, idx) => (
              <div
                key={pkg.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-slate-500">
                    {pkg.code.toUpperCase()}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 font-semibold text-[#0B192C]">
                      <input
                        type="checkbox"
                        checked={pkg.enabled}
                        onChange={(e) => {
                          const next = [...draft.packages];
                          next[idx] = { ...pkg, enabled: e.target.checked };
                          setDraft({ ...draft, packages: next });
                        }}
                      />
                      <span>{isEn ? 'Active' : 'Đang bán'}</span>
                    </label>
                    <button
                      type="button"
                      disabled={draft.packages.length <= 1}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          packages: draft.packages.filter((p) => p.id !== pkg.id),
                        })
                      }
                      className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50 disabled:opacity-40"
                      aria-label="Delete package"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Package Name (VI)' : 'Tên gói (Tiếng Việt)'}
                  </label>
                  <input
                    type="text"
                    value={pkg.name.vi}
                    onChange={(e) => {
                      const next = [...draft.packages];
                      next[idx] = { ...pkg, name: { ...pkg.name, vi: e.target.value } };
                      setDraft({ ...draft, packages: next });
                    }}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold text-[#0B192C]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Package Name (EN)</label>
                  <input
                    type="text"
                    value={pkg.name.en}
                    onChange={(e) => {
                      const next = [...draft.packages];
                      next[idx] = { ...pkg, name: { ...pkg.name, en: e.target.value } };
                      setDraft({ ...draft, packages: next });
                    }}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-[#0B192C]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Giá VND</label>
                    <input
                      type="number"
                      step={100000}
                      value={pkg.priceVnd}
                      onChange={(e) => {
                        const vnd = Math.max(0, Number(e.target.value) || 0);
                        const next = [...draft.packages];
                        next[idx] = { ...pkg, priceVnd: vnd };
                        setDraft({ ...draft, packages: next });
                      }}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Price USD</label>
                    <input
                      type="number"
                      step={10}
                      value={pkg.priceUsd}
                      onChange={(e) => {
                        const usd = Math.max(0, Number(e.target.value) || 0);
                        const next = [...draft.packages];
                        next[idx] = { ...pkg, priceUsd: usd };
                        setDraft({ ...draft, packages: next });
                      }}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Delivery Timeline' : 'Thời gian bàn giao'}
                  </label>
                  <input
                    type="text"
                    value={pkg.deliveryDays}
                    onChange={(e) => {
                      const next = [...draft.packages];
                      next[idx] = { ...pkg, deliveryDays: e.target.value };
                      setDraft({ ...draft, packages: next });
                    }}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>

                <p className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-2.5 text-[11px] text-slate-600">
                  {pkg.wholesaleInfraCostNote[lang]}
                </p>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500">
                      {isEn ? 'Included Features' : 'Hạng mục trong gói'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...draft.packages];
                        next[idx] = {
                          ...pkg,
                          features: [...pkg.features, { vi: 'Tính năng mới', en: 'New feature' }],
                        };
                        setDraft({ ...draft, packages: next });
                      }}
                      className="text-[11px] font-semibold text-[#C8102E] hover:underline"
                    >
                      + {isEn ? 'Add line' : 'Thêm dòng'}
                    </button>
                  </div>
                  {pkg.features.map((f, fIdx) => (
                    <div key={fIdx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={f[lang]}
                        onChange={(e) => {
                          const next = [...draft.packages];
                          const nextFeats = [...pkg.features];
                          nextFeats[fIdx] = { ...f, [lang]: e.target.value };
                          next[idx] = { ...pkg, features: nextFeats };
                          setDraft({ ...draft, packages: next });
                        }}
                        className="flex-1 rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-700"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...draft.packages];
                          next[idx] = {
                            ...pkg,
                            features: pkg.features.filter((_, i) => i !== fIdx),
                          };
                          setDraft({ ...draft, packages: next });
                        }}
                        className="text-slate-400 hover:text-red-600"
                        aria-label="Remove feature line"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Modular Add-ons */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#0B192C]">
                {isEn ? 'Modular Add-ons (Adjustable Pricing)' : 'Tính năng Mở rộng (Add-ons linh hoạt)'}
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    addons: [
                      ...prev.addons,
                      {
                        id: `addon_${Date.now().toString(36)}`,
                        name: { vi: 'Tính năng mở rộng mới', en: 'New Modular Add-on' },
                        description: {
                          vi: 'Mô-đun mở rộng lắp ghép theo nhu cầu thực tế của dự án.',
                          en: 'Modular feature add-on tailored to your project roadmap.',
                        },
                        priceVnd: 1500000,
                        priceUsd: 60,
                        enabled: true,
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 font-semibold text-white hover:bg-[#162C46]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? 'Add Add-on' : 'Thêm Add-on'}</span>
              </button>
            </div>
            <div className="divide-y divide-slate-200">
              {draft.addons.map((addon, idx) => (
                <div
                  key={addon.id}
                  className="grid grid-cols-1 gap-3 py-3 sm:grid-cols-12 items-center"
                >
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      value={addon.name[lang]}
                      onChange={(e) => {
                        const next = [...draft.addons];
                        next[idx] = {
                          ...addon,
                          name: { ...addon.name, [lang]: e.target.value },
                        };
                        setDraft({ ...draft, addons: next });
                      }}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold text-[#0B192C]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      step={100000}
                      value={addon.priceVnd}
                      onChange={(e) => {
                        const next = [...draft.addons];
                        next[idx] = { ...addon, priceVnd: Math.max(0, Number(e.target.value) || 0) };
                        setDraft({ ...draft, addons: next });
                      }}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      step={5}
                      value={addon.priceUsd}
                      onChange={(e) => {
                        const next = [...draft.addons];
                        next[idx] = { ...addon, priceUsd: Math.max(0, Number(e.target.value) || 0) };
                        setDraft({ ...draft, addons: next });
                      }}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-center justify-end gap-3">
                    <label className="inline-flex items-center gap-1.5 font-semibold">
                      <input
                        type="checkbox"
                        checked={addon.enabled}
                        onChange={(e) => {
                          const next = [...draft.addons];
                          next[idx] = { ...addon, enabled: e.target.checked };
                          setDraft({ ...draft, addons: next });
                        }}
                      />
                      <span>{isEn ? 'Active' : 'Bật'}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          addons: draft.addons.filter((a) => a.id !== addon.id),
                        })
                      }
                      className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                      aria-label="Delete add-on"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: Recurring Care Plans & Lifetime Core Warranty (Full CRUD) */}
      {subTab === 'care' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn
                ? `Post-Sale Care & Warranty Plans (${draft.carePlans.length})`
                : `Gói Sau Bán, Bảo trì & Bảo hành (${draft.carePlans.length})`}
            </h3>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  carePlans: [
                    ...prev.carePlans,
                    {
                      id: `care_${Date.now().toString(36)}`,
                      code: 'annual_maintenance',
                      name: { vi: 'Gói Chăm sóc & Bảo trì mới', en: 'New Care Plan' },
                      billingCycle: 'yearly',
                      priceVnd: 2400000,
                      priceUsd: 95,
                      summary: {
                        vi: 'Giám sát hạ tầng Cloudflare, sao lưu định kỳ và hỗ trợ kỹ thuật ưu tiên.',
                        en: 'Cloudflare uptime monitoring, scheduled backups, and priority engineering care.',
                      },
                      highlights: [
                        { vi: 'Hỗ trợ kỹ thuật trực tiếp 1:1', en: 'Direct 1:1 engineering support' },
                      ],
                      enabled: true,
                    },
                  ],
                }))
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 font-semibold text-white hover:bg-[#162C46]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isEn ? 'Add Care Plan' : 'Thêm gói sau bán'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {draft.carePlans.map((plan, idx) => (
            <div key={plan.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-[11px] text-slate-500">
                    {plan.code.toUpperCase()} · {plan.billingCycle}
                  </p>
                  <input
                    type="text"
                    value={plan.name[lang]}
                    onChange={(e) => {
                      const next = [...draft.carePlans];
                      next[idx] = { ...plan, name: { ...plan.name, [lang]: e.target.value } };
                      setDraft({ ...draft, carePlans: next });
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-display text-sm font-bold text-[#0B192C]"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={plan.enabled}
                      onChange={(e) => {
                        const next = [...draft.carePlans];
                        next[idx] = { ...plan, enabled: e.target.checked };
                        setDraft({ ...draft, carePlans: next });
                      }}
                    />
                    <span>{isEn ? 'Active' : 'Bật'}</span>
                  </label>
                  <button
                    type="button"
                    disabled={draft.carePlans.length <= 1}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        carePlans: draft.carePlans.filter((p) => p.id !== plan.id),
                      })
                    }
                    className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50 disabled:opacity-40"
                    aria-label="Delete care plan"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <textarea
                rows={2}
                value={plan.summary[lang]}
                onChange={(e) => {
                  const next = [...draft.carePlans];
                  next[idx] = { ...plan, summary: { ...plan.summary, [lang]: e.target.value } };
                  setDraft({ ...draft, carePlans: next });
                }}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-slate-600 leading-relaxed"
              />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Giá VND</label>
                  <input
                    type="number"
                    step={100000}
                    value={plan.priceVnd}
                    onChange={(e) => {
                      const next = [...draft.carePlans];
                      next[idx] = { ...plan, priceVnd: Math.max(0, Number(e.target.value) || 0) };
                      setDraft({ ...draft, carePlans: next });
                    }}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Price USD</label>
                  <input
                    type="number"
                    step={5}
                    value={plan.priceUsd}
                    onChange={(e) => {
                      const next = [...draft.carePlans];
                      next[idx] = { ...plan, priceUsd: Math.max(0, Number(e.target.value) || 0) };
                      setDraft({ ...draft, carePlans: next });
                    }}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono tabular-nums"
                  />
                </div>
              </div>

              {plan.code === 'annual_upgrade' && (
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {isEn ? 'Default Max Requests/Yr' : 'Hạn mức Yêu cầu/Năm'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={plan.defaultMaxRequestsPerYear || 6}
                      onChange={(e) => {
                        const next = [...draft.carePlans];
                        next[idx] = {
                          ...plan,
                          defaultMaxRequestsPerYear: Math.max(1, Number(e.target.value) || 6),
                        };
                        setDraft({ ...draft, carePlans: next });
                      }}
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {isEn ? 'Default Max Features/Yr' : 'Hạn mức Tính năng mới/Năm'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={plan.defaultMaxFeaturesPerYear || 2}
                      onChange={(e) => {
                        const next = [...draft.carePlans];
                        next[idx] = {
                          ...plan,
                          defaultMaxFeaturesPerYear: Math.max(1, Number(e.target.value) || 2),
                        };
                        setDraft({ ...draft, carePlans: next });
                      }}
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 font-mono"
                    />
                  </div>
                </div>
              )}

              <ul className="space-y-1 text-[11px] text-slate-600 pt-1">
                {plan.highlights.map((h, hIdx) => (
                  <li key={hIdx}>• {h[lang]}</li>
                ))}
              </ul>
            </div>
          ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: 48h Offer, Flash Sale Capacity Cap & Vouchers */}
      {subTab === 'promos' && (
        <div className="space-y-6 text-xs">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* 48h Fast Action Offer */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn ? '48-Hour Post-Demo Fast-Action Offer' : 'Ưu đãi Chốt nhanh 48h sau khi xem Demo'}
                </h3>
                <input
                  type="checkbox"
                  checked={draft.fastAction48h.enabled}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      fastAction48h: { ...draft.fastAction48h, enabled: e.target.checked },
                    })
                  }
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Window (hrs)' : 'Khung giờ'}
                  </label>
                  <input
                    type="number"
                    value={draft.fastAction48h.windowHours}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        fastAction48h: {
                          ...draft.fastAction48h,
                          windowHours: Math.max(12, Number(e.target.value) || 48),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Discount (%)' : 'Giảm giá (%)'}
                  </label>
                  <input
                    type="number"
                    value={draft.fastAction48h.discountPercent}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        fastAction48h: {
                          ...draft.fastAction48h,
                          discountPercent: Math.max(0, Number(e.target.value) || 0),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Bonus Maint (mo)' : 'Tặng bảo trì (tháng)'}
                  </label>
                  <input
                    type="number"
                    value={draft.fastAction48h.bonusMaintenanceMonths}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        fastAction48h: {
                          ...draft.fastAction48h,
                          bonusMaintenanceMonths: Math.max(0, Number(e.target.value) || 0),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Monthly Capacity-Capped Flash Sale */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn ? 'Monthly Capacity-Capped Flash Sale' : 'Flash Sale Giới hạn Suất Triển khai / Tháng'}
                </h3>
                <input
                  type="checkbox"
                  checked={draft.flashSale.enabled}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      flashSale: { ...draft.flashSale, enabled: e.target.checked },
                    })
                  }
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Monthly Cap' : 'Tổng suất/tháng'}
                  </label>
                  <input
                    type="number"
                    value={draft.flashSale.monthlySlotCap}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        flashSale: {
                          ...draft.flashSale,
                          monthlySlotCap: Math.max(1, Number(e.target.value) || 3),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Claimed Slots' : 'Suất đã nhận'}
                  </label>
                  <input
                    type="number"
                    value={draft.flashSale.claimedSlots}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        flashSale: {
                          ...draft.flashSale,
                          claimedSlots: Math.max(0, Number(e.target.value) || 0),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Discount (%)' : 'Giảm giá (%)'}
                  </label>
                  <input
                    type="number"
                    value={draft.flashSale.discountPercent}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        flashSale: {
                          ...draft.flashSale,
                          discountPercent: Math.max(0, Number(e.target.value) || 0),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Vouchers CRUD */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn ? 'Voucher & Campaign Codes' : 'Danh sách Mã Voucher Khuyến mãi'}
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={vCode}
                onChange={(e) => setVCode(e.target.value.toUpperCase())}
                placeholder="NEWCODE15"
                className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono uppercase"
              />
              <input
                type="text"
                value={vLabelVi}
                onChange={(e) => setVLabelVi(e.target.value)}
                placeholder={isEn ? 'Campaign description' : 'Mô tả ưu đãi'}
                className="sm:col-span-4 rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
              <select
                value={vType}
                onChange={(e) => setVType(e.target.value as typeof vType)}
                className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5"
              >
                <option value="percent">% Off</option>
                <option value="fixed_vnd">Fixed VND</option>
              </select>
              <input
                type="number"
                value={vVal}
                onChange={(e) => setVVal(Number(e.target.value) || 0)}
                className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
              />
              <button
                type="button"
                onClick={handleAddVoucher}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-[#0B192C] px-3 py-1.5 font-semibold text-white hover:bg-[#132845]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? 'Add' : 'Thêm mã'}</span>
              </button>
            </div>

            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {draft.vouchers.map((v) => (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-mono font-bold text-[#0B192C]">
                      {v.code}{' '}
                      <span className="font-sans font-normal text-slate-600">· {v.label[lang]}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {v.discountType === 'percent'
                        ? `-${v.discountValue}%`
                        : `-${formatVnd(v.discountValue)}`}{' '}
                      · {isEn ? 'Used' : 'Đã dùng'} {v.usedCount}/{v.maxUses}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        vouchers: draft.vouchers.filter((x) => x.id !== v.id),
                      })
                    }
                    className="text-slate-400 hover:text-[#C8102E]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: Vietnam & International Payment Rails (VietQR, MoMo, Apple Pay, Google Pay via Stripe, PayPal, Wise) */}
      {subTab === 'payments' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 text-xs">
          {/* Seller Info + Vietnam Rails */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn
                ? 'Studio Legal Info & Vietnam Payment Rails (VietQR / MoMo)'
                : 'Thông tin Xuất Hóa đơn & Kênh Thanh toán Việt Nam (VietQR / MoMo)'}
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Seller Legal Name' : 'Tên đơn vị xuất hóa đơn'}
                </label>
                <input
                  type="text"
                  value={draft.paymentGateways.sellerLegalName}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      paymentGateways: { ...draft.paymentGateways, sellerLegalName: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'VND per 1 USD FX Rate' : 'Tỷ giá 1 USD (VND)'}
                </label>
                <input
                  type="number"
                  value={draft.paymentGateways.vndPerUsd}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      paymentGateways: {
                        ...draft.paymentGateways,
                        vndPerUsd: Math.max(1000, Number(e.target.value) || 25400),
                      },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'VietQR Bank (Napas 247)' : 'Ngân hàng VietQR (Napas 247)'}
                </label>
                <select
                  value={draft.paymentGateways.vietQrBankBin}
                  onChange={(e) => {
                    const bank = VN_BANKS_CATALOG.find((b) => b.bin === e.target.value);
                    setDraft({
                      ...draft,
                      paymentGateways: {
                        ...draft.paymentGateways,
                        vietQrBankBin: e.target.value,
                        vietQrBankName: bank?.shortName || draft.paymentGateways.vietQrBankName,
                      },
                    });
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                >
                  {VN_BANKS_CATALOG.map((b) => (
                    <option key={b.bin} value={b.bin}>
                      {b.shortName} ({b.bin})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Bank Account Number' : 'Số tài khoản nhận tiền'}
                </label>
                <input
                  type="text"
                  value={draft.paymentGateways.vietQrAccountNumber}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      paymentGateways: {
                        ...draft.paymentGateways,
                        vietQrAccountNumber: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Account Holder Name (No accents)' : 'Tên chủ tài khoản (Không dấu)'}
                </label>
                <input
                  type="text"
                  value={draft.paymentGateways.vietQrAccountName}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      paymentGateways: {
                        ...draft.paymentGateways,
                        vietQrAccountName: e.target.value.toUpperCase(),
                      },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 uppercase"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">MoMo / ZaloPay Link</label>
                <input
                  type="text"
                  value={draft.paymentGateways.momoPhoneOrLink}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      paymentGateways: {
                        ...draft.paymentGateways,
                        momoPhoneOrLink: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
            </div>
          </div>

          {/* International Payment Rails: Stripe (Apple Pay + Google Pay + Cards), PayPal, Wise */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn
                ? 'International Rails (Apple Pay · Google Pay · Stripe · PayPal · Wise)'
                : 'Kênh Thanh toán Quốc tế (Apple Pay · Google Pay · Stripe · PayPal · Wise)'}
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#0B192C] mb-1">
                  Stripe Payment Link URL (Hosts Apple Pay + Google Pay + Visa/Mastercard)
                </label>
                <input
                  type="url"
                  value={draft.paymentGateways.stripePaymentLinkUrl}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      paymentGateways: {
                        ...draft.paymentGateways,
                        stripePaymentLinkUrl: e.target.value,
                      },
                    })
                  }
                  placeholder="https://buy.stripe.com/..."
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
                <div className="mt-2 flex flex-wrap gap-4">
                  <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={draft.paymentGateways.stripeApplePayEnabled}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          paymentGateways: {
                            ...draft.paymentGateways,
                            stripeApplePayEnabled: e.target.checked,
                          },
                        })
                      }
                    />
                    <span>Apple Pay Enabled</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={draft.paymentGateways.stripeGooglePayEnabled}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          paymentGateways: {
                            ...draft.paymentGateways,
                            stripeGooglePayEnabled: e.target.checked,
                          },
                        })
                      }
                    />
                    <span>Google Pay Enabled</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">PayPal.Me URL</label>
                  <input
                    type="url"
                    value={draft.paymentGateways.paypalMeUrl}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        paymentGateways: { ...draft.paymentGateways, paypalMeUrl: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">PayPal Account Email</label>
                  <input
                    type="email"
                    value={draft.paymentGateways.paypalEmail}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        paymentGateways: { ...draft.paymentGateways, paypalEmail: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Wise Pay Link</label>
                  <input
                    type="url"
                    value={draft.paymentGateways.wisePaymentLinkUrl}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        paymentGateways: {
                          ...draft.paymentGateways,
                          wisePaymentLinkUrl: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">SWIFT / BIC</label>
                  <input
                    type="text"
                    value={draft.paymentGateways.wiseSwiftBic}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        paymentGateways: { ...draft.paymentGateways, wiseSwiftBic: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Wise Routing / IBAN</label>
                  <input
                    type="text"
                    value={draft.paymentGateways.wiseRoutingOrIban}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        paymentGateways: {
                          ...draft.paymentGateways,
                          wiseRoutingOrIban: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Wise Account Number</label>
                  <input
                    type="text"
                    value={draft.paymentGateways.wiseAccountNumber}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        paymentGateways: {
                          ...draft.paymentGateways,
                          wiseAccountNumber: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
