import { useState, type FormEvent } from 'react';
import { Activity, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import type { Language } from '../types/ideaForm';
import type { SeedDemoPackSlug } from '../data/demoPacks';
import {
  buildInstantSandboxUrl,
  sanitizeInstantPersonalization,
} from '../demoEngine/personalizePack';
import {
  trackInstantSandboxCreated,
  trackXrayAuditCompleted,
} from '../services/analyticsService';

interface IndustryOption {
  slug: SeedDemoPackSlug;
  vi: string;
  en: string;
}

const INDUSTRY_OPTIONS: readonly IndustryOption[] = [
  { slug: 'nha-khoa', vi: 'Phòng khám nha khoa', en: 'Dental Clinic' },
  { slug: 'nail-spa', vi: 'Tiệm Nail & Spa làm đẹp', en: 'Nail Salon & Spa' },
  { slug: 'cafe-fnb', vi: 'Quán cà phê / F&B (Menu QR)', en: 'Cafe / F&B (QR Menu)' },
  { slug: 'medical-clinic', vi: 'Phòng khám đa khoa / Y tế', en: 'Medical Clinic' },
  { slug: 'edtech-academy', vi: 'Trung tâm đào tạo / Học viện', en: 'Academy & Education' },
  { slug: 'gym-yoga', vi: 'Phòng tập Gym / Yoga', en: 'Gym & Yoga Studio' },
  { slug: 'garage-oto', vi: 'Garage / Bảo dưỡng ô tô', en: 'Auto Garage & Care' },
  { slug: 'noi-that-xay-dung', vi: 'Thiết kế Nội thất & Xây dựng', en: 'Interior & Construction' },
  { slug: 'ke-toan-luat', vi: 'Dịch vụ Kế toán & Pháp lý', en: 'Accounting & Legal' },
  { slug: 'tiec-cuoi-su-kien', vi: 'Tiệc cưới & Tổ chức sự kiện', en: 'Wedding & Events' },
  { slug: 'nong-san-thuc-duong', vi: 'Nông sản & Thực dưỡng (VietQR)', en: 'Organic & Macrobiotic Store' },
  { slug: 'organic-store', vi: 'Cửa hàng thực phẩm sạch', en: 'Fresh Organic Market' },
];

const ACCENT_PRESETS = [
  { hex: '#0B192C', label: 'Navy' },
  { hex: '#C8102E', label: 'Crimson' },
  { hex: '#0F766E', label: 'Teal' },
  { hex: '#B45309', label: 'Amber' },
  { hex: '#6D28D9', label: 'Violet' },
] as const;

export interface InstantSandboxBarProps {
  lang: Language;
  onLaunchSandbox: (sandboxUrl: string) => void;
  onOpenAuditReport: (auditId: string, initialReport?: unknown) => void;
}

export function InstantSandboxBar({
  lang,
  onLaunchSandbox,
  onOpenAuditReport,
}: InstantSandboxBarProps) {
  const isEn = lang === 'en';
  const [activeTab, setActiveTab] = useState<'sandbox' | 'xray'>('sandbox');

  // Tab 1: Instant Live Sandbox (15s)
  const [brandName, setBrandName] = useState('');
  const [industrySlug, setIndustrySlug] = useState<SeedDemoPackSlug>('nha-khoa');
  const [phone, setPhone] = useState('');
  const [accentHex, setAccentHex] = useState<string>('#0B192C');

  // Tab 2: Website X-Ray (/audit/:id)
  const [siteUrl, setSiteUrl] = useState('');
  const [xrayLoading, setXrayLoading] = useState(false);
  const [xrayError, setXrayError] = useState<string | null>(null);

  const handleCreateSandbox = (e: FormEvent) => {
    e.preventDefault();
    const clean = sanitizeInstantPersonalization({
      brandName: brandName.trim() || (isEn ? 'Your Brand' : 'Thương hiệu của bạn'),
      phone,
      accentHex,
    });
    const url = buildInstantSandboxUrl(industrySlug, clean);
    trackInstantSandboxCreated(industrySlug, Boolean(clean.phone), lang);
    onLaunchSandbox(url);
  };

  const handleRunXray = async (e: FormEvent) => {
    e.preventDefault();
    const raw = siteUrl.trim();
    if (!raw) {
      setXrayError(
        isEn
          ? 'Please enter your current website URL (e.g. yoursite.vn).'
          : 'Vui lòng nhập đường dẫn website hiện tại (VD: webcuaban.vn).'
      );
      return;
    }

    setXrayError(null);
    setXrayLoading(true);
    try {
      const res = await fetch('/api/xray/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ url: raw }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        id?: string;
        error?: string;
        report?: { overallScore?: number; suggestedPack?: string };
      } | null;

      if (!res.ok || !data?.ok || !data.id) {
        setXrayError(
          data?.error ||
            (isEn
              ? 'Could not inspect that URL right now. Please double-check the address.'
              : 'Không thể kiểm tra đường dẫn này lúc này. Vui lòng kiểm tra lại tên miền.')
        );
        return;
      }

      trackXrayAuditCompleted(
        data.report?.overallScore ?? 0,
        data.report?.suggestedPack ?? 'nail-spa',
        lang
      );
      onOpenAuditReport(data.id, data.report);
    } catch {
      setXrayError(
        isEn
          ? 'Network error while checking your website. Please try again.'
          : 'Lỗi kết nối khi phân tích website. Vui lòng thử lại sau giây lát.'
      );
    } finally {
      setXrayLoading(false);
    }
  };

  return (
    <section
      id="thu-ngay-15s"
      aria-label={isEn ? 'Instant Live Demo & Website X-Ray' : 'Tạo Demo Sống 15s & X-Quang Website Cũ'}
      className="relative z-10 mx-auto max-w-6xl px-3.5 pt-4 pb-2 sm:px-6 lg:px-8"
    >
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        {/* Segmented Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5 sm:px-5">
          <div role="tablist" className="inline-flex rounded-xl bg-slate-200/70 p-1">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sandbox'}
              data-testid="instant-bar-tab-sandbox"
              onClick={() => setActiveTab('sandbox')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                activeTab === 'sandbox'
                  ? 'bg-[#0B192C] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Try Live Demo in 15s' : 'Thử ngay Demo 15s'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'xray'}
              data-testid="instant-bar-tab-xray"
              onClick={() => setActiveTab('xray')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                activeTab === 'xray'
                  ? 'bg-[#0B192C] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Website X-Ray Audit' : 'X-Quang Website Cũ'}</span>
            </button>
          </div>
          <p className="text-[11px] font-medium text-slate-500">
            {activeTab === 'sandbox'
              ? isEn
                ? '100% free · Instant interactive website with your brand name'
                : 'Miễn phí 0đ · Mở ngay website bấm thử được mang tên thương hiệu bạn'
              : isEn
                ? 'Live speed, mobile, image, SEO & security check (shareable link)'
                : 'Đo tốc độ TTFB, mobile, ảnh, SEO & bảo mật thật — có link báo cáo chia sẻ'}
          </p>
        </div>

        {/* Tab 1: Instant Live Sandbox (15s) */}
        {activeTab === 'sandbox' ? (
          <form
            onSubmit={handleCreateSandbox}
            className="grid grid-cols-1 gap-3 p-4 sm:p-5 lg:grid-cols-12 lg:items-end"
          >
            <div className="lg:col-span-3">
              <label
                htmlFor="instant-brand-input"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                {isEn ? 'Brand / Business Name' : 'Tên thương hiệu / Cửa hàng'}
              </label>
              <input
                id="instant-brand-input"
                data-testid="instant-brand-input"
                type="text"
                maxLength={60}
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder={isEn ? 'e.g. An Tam Dental, Moc Bakery...' : 'VD: Nha khoa An Tâm, Tiệm bánh Mộc...'}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
              />
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="instant-industry-select"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                {isEn ? 'Choose Industry (12 live packs)' : 'Chọn ngành mẫu (12 ngành)'}
              </label>
              <select
                id="instant-industry-select"
                data-testid="instant-industry-select"
                value={industrySlug}
                onChange={(e) => setIndustrySlug(e.target.value as SeedDemoPackSlug)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              >
                {INDUSTRY_OPTIONS.map((opt) => (
                  <option key={opt.slug} value={opt.slug}>
                    {isEn ? opt.en : opt.vi}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="instant-phone-input"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                {isEn ? 'Phone / Zalo (optional)' : 'SĐT / Zalo (tùy chọn)'}
              </label>
              <input
                id="instant-phone-input"
                data-testid="instant-phone-input"
                type="tel"
                maxLength={20}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="090x xxx xxx"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                {isEn ? 'Primary Color' : 'Màu chủ đạo'}
              </span>
              <div className="flex items-center gap-2 py-1.5">
                {ACCENT_PRESETS.map((preset) => {
                  const selected = accentHex === preset.hex;
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      aria-label={preset.label}
                      aria-pressed={selected}
                      onClick={() => setAccentHex(preset.hex)}
                      className={`h-6 w-6 rounded-full border transition-transform ${
                        selected
                          ? 'scale-110 border-[#0B192C] ring-2 ring-[#0B192C]/30'
                          : 'border-slate-300 opacity-85 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-2">
              <button
                type="submit"
                data-testid="instant-launch-btn"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#C8102E] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#a60d26] transition-colors"
              >
                <span>{isEn ? 'Launch Demo (15s)' : 'Tạo Demo Sống (15s)'}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </form>
        ) : (
          /* Tab 2: Website X-Ray Audit */
          <form onSubmit={handleRunXray} className="p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label
                  htmlFor="xray-url-input"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  {isEn
                    ? 'Paste your current website URL to run a live 100-point checkup'
                    : 'Dán đường dẫn website hiện tại để quét 5 trụ cột (100 điểm)'}
                </label>
                <input
                  id="xray-url-input"
                  data-testid="xray-url-input"
                  type="text"
                  value={siteUrl}
                  onChange={(e) => {
                    setSiteUrl(e.target.value);
                    if (xrayError) setXrayError(null);
                  }}
                  placeholder="https://webcuaban.vn"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                data-testid="xray-submit-btn"
                disabled={xrayLoading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B192C] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-slate-800 transition-colors disabled:opacity-60 sm:w-auto"
              >
                {xrayLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{isEn ? 'Scanning...' : 'Đang quét X-Quang...'}</span>
                  </>
                ) : (
                  <>
                    <Activity className="h-4 w-4" aria-hidden="true" />
                    <span>{isEn ? 'Run Free X-Ray' : 'Quét X-Quang Miễn Phí'}</span>
                  </>
                )}
              </button>
            </div>

            {xrayError && (
              <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
                {xrayError}
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
