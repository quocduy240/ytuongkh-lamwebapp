import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowRight,
  Loader2,
  Mic,
  MicOff,
  Search,
  Sparkles,
} from 'lucide-react';
import type { Language } from '../types/ideaForm';
import type { DemoPackCategoryGroup } from '../types/demoEngine';
import type { SeedDemoPackSlug } from '../data/demoPacks';
import {
  buildInstantSandboxUrl,
  sanitizeInstantPersonalization,
} from '../demoEngine/personalizePack';
import {
  trackInstantSandboxCreated,
  trackXrayAuditCompleted,
} from '../services/analyticsService';
import type { ParsedNaturalBrief } from '../utils/naturalBriefParser';

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<{
    isFinal?: boolean;
    0?: { transcript?: string };
  }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

type CategoryFilterId = 'all' | DemoPackCategoryGroup;

interface IndustryOption {
  slug: SeedDemoPackSlug;
  group: DemoPackCategoryGroup;
  vi: string;
  en: string;
}

const CATEGORY_TABS: ReadonlyArray<{ id: CategoryFilterId; vi: string; en: string }> = [
  { id: 'all', vi: 'Tất cả (30)', en: 'All (30)' },
  { id: 'beauty_health', vi: 'Làm đẹp & Y tế', en: 'Beauty & Health' },
  { id: 'fnb_gifts', vi: 'Ẩm thực & Quà tặng', en: 'F&B & Gifts' },
  { id: 'retail_fashion', vi: 'Bán lẻ & Thời trang', en: 'Retail & Fashion' },
  { id: 'realestate_travel', vi: 'BĐS & Du lịch', en: 'Real Estate & Travel' },
  { id: 'services_tech', vi: 'Dịch vụ & Kỹ thuật', en: 'Services & Tech' },
  { id: 'edu_b2b', vi: 'Giáo dục & Doanh nghiệp', en: 'Edu & B2B' },
];

const INDUSTRY_OPTIONS: readonly IndustryOption[] = [
  // 1. Làm đẹp & Y tế (6)
  { slug: 'nha-khoa', group: 'beauty_health', vi: 'Phòng khám nha khoa', en: 'Dental Clinic' },
  { slug: 'nail-spa', group: 'beauty_health', vi: 'Tiệm Nail & Spa làm đẹp', en: 'Nail Salon & Spa' },
  { slug: 'medical-clinic', group: 'beauty_health', vi: 'Phòng khám đa khoa / Y tế', en: 'Medical Clinic' },
  { slug: 'salon-toc-barber', group: 'beauty_health', vi: 'Salon Tóc & Barber Shop', en: 'Hair Salon & Barber' },
  { slug: 'nha-thuoc-tpcn', group: 'beauty_health', vi: 'Nhà thuốc GPP & TPCN', en: 'Pharmacy & Supplements' },
  { slug: 'thu-y-petshop', group: 'beauty_health', vi: 'Thú y, Spa & Petshop', en: 'Vet Clinic & Petshop' },
  // 2. Ẩm thực & Quà tặng (6)
  { slug: 'cafe-fnb', group: 'fnb_gifts', vi: 'Quán cà phê / F&B (Menu QR)', en: 'Cafe / F&B (QR Menu)' },
  { slug: 'nha-hang-lau-nuong', group: 'fnb_gifts', vi: 'Nhà hàng Lẩu nướng & BBQ', en: 'Hotpot & BBQ Restaurant' },
  { slug: 'tiem-banh-kem', group: 'fnb_gifts', vi: 'Tiệm Bánh kem & Pastry', en: 'Artisan Cake Bakery' },
  { slug: 'hoa-tuoi-qua-tang', group: 'fnb_gifts', vi: 'Hoa tươi & Quà tặng (VietQR)', en: 'Florist & Gifts (VietQR)' },
  { slug: 'nong-san-thuc-duong', group: 'fnb_gifts', vi: 'Nông sản & Thực dưỡng', en: 'Organic & Macrobiotic' },
  { slug: 'organic-store', group: 'fnb_gifts', vi: 'Cửa hàng thực phẩm sạch', en: 'Fresh Organic Market' },
  // 3. Bán lẻ & Thời trang (3)
  { slug: 'thoi-trang-localbrand', group: 'retail_fashion', vi: 'Thời trang & Local Brand', en: 'Fashion & Local Brand' },
  { slug: 'my-pham-skincare', group: 'retail_fashion', vi: 'Mỹ phẩm & Skincare', en: 'Cosmetics & Skincare' },
  { slug: 'vat-lieu-xay-dung', group: 'retail_fashion', vi: 'Vật liệu xây dựng & Vệ sinh', en: 'Building Materials' },
  // 4. BĐS & Du lịch (4)
  { slug: 'bat-dong-san', group: 'realestate_travel', vi: 'Bất động sản & Dự án', en: 'Real Estate & Projects' },
  { slug: 'khach-san-homestay', group: 'realestate_travel', vi: 'Khách sạn & Homestay', en: 'Hotel & Homestay' },
  { slug: 'du-lich-tour', group: 'realestate_travel', vi: 'Du lịch & Tour trọn gói', en: 'Travel & Guided Tours' },
  { slug: 'tiec-cuoi-su-kien', group: 'realestate_travel', vi: 'Tiệc cưới & Tổ chức sự kiện', en: 'Wedding & Events' },
  // 5. Dịch vụ & Kỹ thuật (6)
  { slug: 'noi-that-xay-dung', group: 'services_tech', vi: 'Thiết kế Nội thất & Xây dựng', en: 'Interior & Construction' },
  { slug: 'garage-oto', group: 'services_tech', vi: 'Garage / Bảo dưỡng ô tô', en: 'Auto Garage & Care' },
  { slug: 'dien-lanh-sua-chua', group: 'services_tech', vi: 'Điện lạnh & Sửa chữa tại nhà', en: 'HVAC & Home Repair' },
  { slug: 'van-tai-logistics', group: 'services_tech', vi: 'Vận tải & Logistics', en: 'Freight & Logistics' },
  { slug: 'in-an-bao-bi', group: 'services_tech', vi: 'In ấn & Bao bì hộp giấy', en: 'Printing & Packaging' },
  { slug: 'studio-chup-anh', group: 'services_tech', vi: 'Studio Chụp ảnh & Quay phim', en: 'Photography & Film Studio' },
  // 6. Giáo dục & Doanh nghiệp (5)
  { slug: 'edtech-academy', group: 'edu_b2b', vi: 'Học viện / Khóa học EdTech', en: 'Academy & EdTech' },
  { slug: 'trung-tam-ngoai-ngu', group: 'edu_b2b', vi: 'Trung tâm Ngoại ngữ & IELTS', en: 'Language Center & IELTS' },
  { slug: 'gym-yoga', group: 'edu_b2b', vi: 'Phòng tập Gym / Yoga', en: 'Gym & Yoga Studio' },
  { slug: 'ke-toan-luat', group: 'edu_b2b', vi: 'Dịch vụ Kế toán & Pháp lý', en: 'Accounting & Legal' },
  { slug: 'cong-ty-phan-mem-saas', group: 'edu_b2b', vi: 'Công ty Phần mềm & SaaS', en: 'Software House & SaaS' },
];

function stripSearchTones(raw: string): string {
  return raw
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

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
  const [activeTab, setActiveTab] = useState<'sandbox' | 'natural' | 'xray'>('sandbox');

  // Tab 1: Instant Live Sandbox (15s)
  const [brandName, setBrandName] = useState('');
  const [industrySlug, setIndustrySlug] = useState<SeedDemoPackSlug>('nha-khoa');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterId>('all');
  const [industrySearch, setIndustrySearch] = useState('');
  const [phone, setPhone] = useState('');
  const [accentHex, setAccentHex] = useState<string>('#0B192C');

  const filteredIndustries = useMemo(() => {
    const q = stripSearchTones(industrySearch);
    return INDUSTRY_OPTIONS.filter((opt) => {
      if (selectedCategory !== 'all' && opt.group !== selectedCategory) return false;
      if (!q) return true;
      const haystack = stripSearchTones(`${opt.vi} ${opt.en} ${opt.slug.replace(/-/g, ' ')}`);
      return haystack.includes(q);
    });
  }, [selectedCategory, industrySearch]);

  useEffect(() => {
    if (
      filteredIndustries.length > 0 &&
      !filteredIndustries.some((opt) => opt.slug === industrySlug)
    ) {
      setIndustrySlug(filteredIndustries[0].slug);
    }
  }, [filteredIndustries, industrySlug]);

  // Tab 2: 1-Sentence Natural Brief & Voice (vi-VN Web Speech API)
  const [naturalSentence, setNaturalSentence] = useState('');
  const [naturalError, setNaturalError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [parsedBrief, setParsedBrief] = useState<ParsedNaturalBrief | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const parserFnRef = useRef<((input: string) => ParsedNaturalBrief) | null>(null);

  // Tab 3: Website X-Ray (/audit/:id)
  const [siteUrl, setSiteUrl] = useState('');
  const [xrayLoading, setXrayLoading] = useState(false);
  const [xrayError, setXrayError] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab !== 'natural') return;
    let cancelled = false;
    const ensureParserAndParse = async () => {
      if (!parserFnRef.current) {
        const mod = await import('../utils/naturalBriefParser');
        parserFnRef.current = mod.parseNaturalBrief;
      }
      if (cancelled) return;
      if (naturalSentence.trim().length >= 4 && parserFnRef.current) {
        setParsedBrief(parserFnRef.current(naturalSentence));
      } else {
        setParsedBrief(null);
      }
    };
    void ensureParserAndParse();
    return () => {
      cancelled = true;
    };
  }, [activeTab, naturalSentence]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup error
      }
    };
  }, []);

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

  const handleToggleVoice = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
      return;
    }

    setNaturalError(null);
    try {
      const recognition = new Ctor();
      recognition.lang = isEn ? 'en-US' : 'vi-VN';
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsListening(true);
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognition.onerror = () => {
        setIsListening(false);
        setNaturalError(
          isEn
            ? 'Could not capture microphone audio. Please allow mic permission or type your sentence.'
            : 'Chưa thu được giọng nói. Vui lòng cấp quyền micro hoặc gõ trực tiếp 1 câu mô tả.'
        );
      };
      recognition.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const t = event.results[i]?.[0]?.transcript;
          if (t) parts.push(t);
        }
        const combined = parts.join(' ').trim();
        if (combined) {
          setNaturalSentence(combined);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleLaunchFromNaturalBrief = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = naturalSentence.trim();
    if (trimmed.length < 4) {
      setNaturalError(
        isEn
          ? 'Please type or speak 1 short sentence describing your business.'
          : 'Vui lòng gõ hoặc nói 1 câu ngắn mô tả cửa hàng / doanh nghiệp của bạn.'
      );
      return;
    }

    setNaturalError(null);
    if (!parserFnRef.current) {
      const mod = await import('../utils/naturalBriefParser');
      parserFnRef.current = mod.parseNaturalBrief;
    }
    const parsed = parserFnRef.current(trimmed);
    const clean = sanitizeInstantPersonalization({
      brandName: parsed.brandName || (isEn ? 'Your Brand' : 'Thương hiệu của bạn'),
      phone: parsed.phone,
      city: parsed.city,
      accentHex,
    });
    const url = buildInstantSandboxUrl(parsed.industrySlug, clean);
    trackInstantSandboxCreated(parsed.industrySlug, Boolean(clean.phone), lang);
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
          <div role="tablist" className="inline-flex flex-wrap rounded-xl bg-slate-200/70 p-1">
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
              aria-selected={activeTab === 'natural'}
              data-testid="instant-bar-tab-natural"
              onClick={() => setActiveTab('natural')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                activeTab === 'natural'
                  ? 'bg-[#0B192C] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isEn
                  ? voiceSupported
                    ? '1-Sentence / Voice'
                    : '1-Sentence Brief'
                  : voiceSupported
                    ? 'Mô tả 1 câu (hoặc Nói)'
                    : 'Mô tả nhanh 1 câu'}
              </span>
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
              : activeTab === 'natural'
                ? isEn
                  ? 'Type or speak 1 sentence — auto-extracts brand, industry, city & phone'
                  : 'Gõ hoặc nói 1 câu tự nhiên — tự tách tên, ngành, thành phố & SĐT trong < 2ms'
                : isEn
                  ? 'Live speed, mobile, image, SEO & security check (shareable link)'
                  : 'Đo tốc độ TTFB, mobile, ảnh, SEO & bảo mật thật — có link báo cáo chia sẻ'}
          </p>
        </div>

        {/* Tab 1: Instant Live Sandbox (15s) */}
        {activeTab === 'sandbox' ? (
          <div className="p-4 sm:p-5">
            {/* 6 Category Group Tabs + Quick Search for 30 Industry Packs */}
            <div className="mb-3.5 flex flex-col gap-2 border-b border-slate-100 pb-3 lg:flex-row lg:items-center lg:justify-between">
              <div
                role="group"
                aria-label={isEn ? 'Filter industries by category' : 'Lọc 30 ngành theo nhóm'}
                className="flex flex-wrap items-center gap-1.5"
              >
                {CATEGORY_TABS.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      data-testid={`sandbox-cat-${cat.id}`}
                      aria-pressed={active}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'border-[#0B192C] bg-[#0B192C] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-[#0B192C]'
                      }`}
                    >
                      {isEn ? cat.en : cat.vi}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full shrink-0 lg:w-60">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  data-testid="sandbox-industry-search"
                  value={industrySearch}
                  onChange={(e) => setIndustrySearch(e.target.value)}
                  placeholder={
                    isEn ? 'Quick search 30 industries...' : 'Tìm nhanh trong 30 ngành...'
                  }
                  aria-label={isEn ? 'Search 30 industries' : 'Tìm kiếm nhanh 30 ngành hàng'}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-2.5 text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <form
              onSubmit={handleCreateSandbox}
              className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-end"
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
                  placeholder={
                    isEn ? 'e.g. An Tam Dental, Moc Bakery...' : 'VD: Nha khoa An Tâm, Tiệm bánh Mộc...'
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
                />
              </div>

              <div className="lg:col-span-3">
                <label
                  htmlFor="instant-industry-select"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  {isEn
                    ? `Choose Industry (${filteredIndustries.length}/${INDUSTRY_OPTIONS.length} packs)`
                    : `Chọn ngành mẫu (${filteredIndustries.length}/${INDUSTRY_OPTIONS.length} ngành)`}
                </label>
                <select
                  id="instant-industry-select"
                  data-testid="instant-industry-select"
                  value={industrySlug}
                  onChange={(e) => setIndustrySlug(e.target.value as SeedDemoPackSlug)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                >
                  {filteredIndustries.length > 0 ? (
                    filteredIndustries.map((opt) => (
                      <option key={opt.slug} value={opt.slug}>
                        {isEn ? opt.en : opt.vi}
                      </option>
                    ))
                  ) : (
                    <option value={industrySlug}>
                      {isEn ? 'No matching industry' : 'Không tìm thấy ngành phù hợp'}
                    </option>
                  )}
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
          </div>
        ) : activeTab === 'natural' ? (
          /* Tab 2: 1-Sentence Natural Brief & Voice (vi-VN) */
          <form onSubmit={handleLaunchFromNaturalBrief} className="p-4 sm:p-5">
            <label
              htmlFor="natural-brief-input"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              {isEn
                ? 'Describe your business in 1 natural sentence (we auto-detect brand, industry, city & phone)'
                : 'Mô tả cửa hàng / doanh nghiệp trong 1 câu (VD: "Tiệm Nail Hoa Sen ở Đà Nẵng 0905123456 cần đặt lịch")'}
            </label>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <input
                  id="natural-brief-input"
                  data-testid="natural-brief-input"
                  type="text"
                  maxLength={320}
                  value={naturalSentence}
                  onChange={(e) => {
                    setNaturalSentence(e.target.value);
                    if (naturalError) setNaturalError(null);
                  }}
                  placeholder={
                    isEn
                      ? 'e.g. An Tam Dental Clinic in Can Tho, phone 0912345678, need online booking...'
                      : 'VD: Mình mở phòng khám nha khoa An Tâm ở Cần Thơ, số 0912345678, cần đặt lịch...'
                  }
                  className={`w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none ${
                    voiceSupported ? 'pr-12' : 'pr-3.5'
                  }`}
                />
                {voiceSupported && (
                  <button
                    type="button"
                    data-testid="natural-voice-btn"
                    onClick={handleToggleVoice}
                    aria-label={
                      isListening
                        ? isEn
                          ? 'Stop voice recording'
                          : 'Dừng ghi âm giọng nói'
                        : isEn
                          ? 'Speak your 1-sentence brief'
                          : 'Nhập bằng giọng nói tiếng Việt'
                    }
                    title={
                      isListening
                        ? isEn
                          ? 'Listening... tap to stop'
                          : 'Đang nghe... bấm để dừng'
                        : isEn
                          ? 'Speak in Vietnamese/English'
                          : 'Nói 1 câu bằng tiếng Việt'
                    }
                    className={`absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                      isListening
                        ? 'bg-[#C8102E] text-white animate-pulse'
                        : 'bg-slate-100 text-[#0B192C] hover:bg-slate-200'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Mic className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>

              <button
                type="submit"
                data-testid="natural-launch-btn"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#C8102E] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#a60d26] transition-colors"
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Launch Sketch Now' : 'Dựng Sketch ngay'}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>

            {/* Real-time Pure-Code Extracted Chips (< 2ms) */}
            {parsedBrief && (
              <div
                data-testid="natural-brief-preview"
                className="mt-3 flex flex-wrap items-center gap-2 text-[11px]"
              >
                <span className="font-semibold text-slate-500">
                  {isEn ? 'Auto-detected:' : 'Tự động nhận diện:'}
                </span>
                {parsedBrief.brandName && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-bold text-[#0B192C]">
                    <Sparkles className="h-3 w-3 text-[#C8102E]" aria-hidden="true" />
                    {parsedBrief.brandName}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800">
                  {isEn ? parsedBrief.industryLabelEn : parsedBrief.industryLabelVi}
                </span>
                {parsedBrief.city && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-slate-700">
                    {parsedBrief.city}
                  </span>
                )}
                {parsedBrief.phone && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-slate-700">
                    {parsedBrief.phone}
                  </span>
                )}
              </div>
            )}

            {naturalError && (
              <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
                {naturalError}
              </p>
            )}
          </form>
        ) : (
          /* Tab 3: Website X-Ray Audit */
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

