import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Minus,
  Plus,
  ShoppingBag,
  SlidersHorizontal,
} from 'lucide-react';
import { DemoStyleId, Language } from '../../types/ideaForm';
import { PUBLIC_IMAGE_ASSETS } from '../../utils/responsiveImages';

const NAIL_SPA_HERO = PUBLIC_IMAGE_ASSETS.nailSpaHero;
const NAIL_SPA_GEL = PUBLIC_IMAGE_ASSETS.nailSpaGelArt;
const NAIL_SPA_RITUAL = PUBLIC_IMAGE_ASSETS.nailSpaPedicureRitual;

interface StyleDemoCanvasProps {
  styleId: DemoStyleId;
  lang: Language;
  compact?: boolean;
}

export function StyleDemoCanvas({ styleId, lang, compact = false }: StyleDemoCanvasProps) {
  switch (styleId) {
    case 'minimal_modern':
      return <MinimalModernDemo lang={lang} compact={compact} />;
    case 'luxury_premium':
      return <LuxuryPremiumDemo lang={lang} compact={compact} />;
    case 'nail_spa_beauty':
      return <NailSpaBeautyDemo lang={lang} compact={compact} />;
    case 'tech_dark':
      return <TechDarkDemo lang={lang} compact={compact} />;
    case 'friendly_creative':
      return <FriendlyCreativeDemo lang={lang} compact={compact} />;
    case 'corporate_pro':
      return <CorporateProDemo lang={lang} compact={compact} />;
  }
}

/* 1. MINIMAL & MODERN — Architecture & Digital Studio */
function MinimalModernDemo({ lang, compact }: { lang: Language; compact: boolean }) {
  const isEn = lang === 'en';
  const [filter, setFilter] = useState<'all' | 'web' | 'brand'>('all');
  const [selectedTier, setSelectedTier] = useState<'starter' | 'growth'>('growth');

  const works = [
    {
      id: 'w1',
      cat: 'web',
      title: isEn ? 'Nordic Lighting Portal' : 'Cổng sản phẩm Đèn Nordic',
      meta: isEn ? 'Webapp · 4 weeks' : 'Webapp · 4 tuần',
      stat: '+68% inquiries',
    },
    {
      id: 'w2',
      cat: 'brand',
      title: isEn ? 'Kanso Architecture' : 'Kiến trúc Kanso Studio',
      meta: isEn ? 'Brand Site · 3 weeks' : 'Website Thương hiệu · 3 tuần',
      stat: '0.7s load',
    },
    {
      id: 'w3',
      cat: 'web',
      title: isEn ? 'Mina Workspace Booking' : 'Hệ thống đặt phòng Mina',
      meta: isEn ? 'Booking · 5 weeks' : 'Đặt lịch · 5 tuần',
      stat: '2.4x mobile conv.',
    },
  ];

  const visibleWorks = filter === 'all' ? works : works.filter((w) => w.cat === filter);

  return (
    <div className="bg-white text-slate-900">
      <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-4">
        <span className="font-display text-sm font-bold tracking-tight">Kanso Digital</span>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span>{isEn ? 'Work' : 'Dự án'}</span>
          <span>{isEn ? 'Services' : 'Dịch vụ'}</span>
          <span className="rounded-md bg-blue-600 px-3 py-1.5 font-semibold text-white">
            {isEn ? 'Start Project' : 'Liên hệ'}
          </span>
        </div>
      </div>

      <div className={compact ? 'p-5 space-y-6' : 'mx-auto max-w-5xl px-6 py-12 space-y-12'}>
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-blue-600">
            {isEn ? 'Minimal & Modern · Clean Grid System' : 'Tối giản & Hiện đại · Bố cục thoáng sạch'}
          </p>
          <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl text-balance">
            {isEn
              ? 'Clarity-first websites built to convert visitors without visual noise.'
              : 'Website tối giản tập trung hoàn toàn vào sản phẩm và tỷ lệ chuyển đổi.'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {isEn
              ? 'Ample whitespace, sharp typography, and crisp blue actions make every message effortless to scan on mobile.'
              : 'Khoảng trắng rộng rãi, phông chữ gọn gàng và nút hành động nổi bật giúp khách đọc hiểu dịch vụ chỉ trong 5 giây.'}
          </p>
        </div>

        {/* Interactive Filter */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <h3 className="font-display text-sm font-bold text-slate-900">
              {isEn ? 'Selected Case Studies (Interactive Filter)' : 'Dự án tiêu biểu (Thử bấm bộ lọc)'}
            </h3>
            <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs">
              {(['all', 'web', 'brand'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-md px-3 py-1 font-medium transition-colors ${
                    filter === tab ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {tab === 'all'
                    ? isEn
                      ? 'All'
                      : 'Tất cả'
                    : tab === 'web'
                      ? 'Webapp'
                      : isEn
                        ? 'Brand'
                        : 'Thương hiệu'}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {visibleWorks.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between"
              >
                <div>
                  <p className="text-xs text-slate-500">{item.meta}</p>
                  <p className="mt-1.5 font-display text-sm font-bold text-slate-900">{item.title}</p>
                </div>
                <p className="mt-4 font-mono text-xs font-semibold text-blue-600 tabular-nums">
                  {item.stat}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Package Toggle */}
        <div className="rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="font-display text-sm font-bold text-slate-900">
              {isEn ? 'Interactive Package Switcher' : 'Thử chuyển đổi gói dịch vụ'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {selectedTier === 'starter'
                ? isEn
                  ? 'Starter Launch: 5 core pages, responsive mobile, contact form — 2 weeks.'
                  : 'Gói Khởi đầu: 5 trang cơ bản, chuẩn mobile, form liên hệ — hoàn thiện 2 tuần.'
                : isEn
                  ? 'Growth Webapp: Custom CMS, SEO setup, Zalo chat & analytics — 4 weeks.'
                  : 'Gói Tăng trưởng: Quản trị CMS, chuẩn SEO, nút chat Zalo & báo cáo — 4 tuần.'}
            </p>
          </div>
          <div className="inline-flex shrink-0 rounded-lg border border-slate-200 p-1 text-xs">
            <button
              type="button"
              onClick={() => setSelectedTier('starter')}
              className={`rounded-md px-3 py-1.5 font-semibold ${
                selectedTier === 'starter' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              {isEn ? 'Starter' : 'Khởi đầu'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedTier('growth')}
              className={`rounded-md px-3 py-1.5 font-semibold ${
                selectedTier === 'growth' ? 'bg-blue-600 text-white' : 'text-slate-600'
              }`}
            >
              {isEn ? 'Growth' : 'Tăng trưởng'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* 2. LUXURY & PREMIUM — Boutique Retreat & Hospitality */
function LuxuryPremiumDemo({ lang, compact }: { lang: Language; compact: boolean }) {
  const isEn = lang === 'en';
  const [selectedVilla, setSelectedVilla] = useState<'ocean' | 'pine'>('ocean');
  const [nights, setNights] = useState(3);
  const [booked, setBooked] = useState(false);

  const nightlyRate = selectedVilla === 'ocean' ? 6800000 : 5200000;
  const totalVnd = (nightlyRate * nights).toLocaleString('vi-VN');

  return (
    <div className="bg-[#FAF8F5] text-[#1C1917]">
      <div className="border-b border-[#E7E2DA] px-5 py-4 flex items-center justify-between gap-4">
        <span className="font-display text-sm font-bold tracking-wide text-[#1C1917]">
          AURELIA RETREAT
        </span>
        <div className="flex items-center gap-4 text-xs text-stone-600">
          <span>{isEn ? 'Villas' : 'Biệt thự'}</span>
          <span>{isEn ? 'Dining' : 'Ẩm thực'}</span>
          <span className="rounded bg-[#1C1917] px-3 py-1.5 font-semibold text-[#FAF8F5]">
            {isEn ? 'Reserve' : 'Đặt phòng'}
          </span>
        </div>
      </div>

      <div className={compact ? 'p-5 space-y-6' : 'mx-auto max-w-5xl px-6 py-12 space-y-10'}>
        <div className="rounded-xl bg-[#1C1917] p-6 sm:p-8 text-[#FAF8F5]">
          <p className="text-xs tracking-wide text-amber-300">
            {isEn ? 'Luxury & Editorial · Phu Quoc & Da Lat' : 'Sang trọng & Cao cấp · Phú Quốc & Đà Lạt'}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold leading-snug sm:text-4xl text-balance">
            {isEn
              ? 'Private sanctuaries shaped by stone, timber, and quiet coastal light.'
              : 'Không gian nghỉ dưỡng riêng tư với sắc trầm tinh tế và trải nghiệm đặt lịch mượt mà.'}
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-300">
            {isEn
              ? 'Warm limestone backgrounds paired with deep espresso and amber-gold accents convey timeless exclusivity.'
              : 'Nền kem đá tự nhiên phối màu nâu trầm và điểm nhấn vàng đồng mang lại cảm giác đẳng cấp, tin cậy.'}
          </p>
        </div>

        {/* Interactive Villa & Night Calculator */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
          <div className="sm:col-span-7 space-y-3">
            <p className="text-xs font-semibold text-stone-500">
              {isEn ? 'Select a Suite (Interactive)' : 'Chọn hạng phòng (Thử bấm chọn)'}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedVilla('ocean');
                  setBooked(false);
                }}
                className={`rounded-xl border p-4 text-left transition-all ${
                  selectedVilla === 'ocean'
                    ? 'border-[#B45309] bg-white ring-1 ring-[#B45309]'
                    : 'border-[#E7E2DA] bg-white/70 hover:border-stone-400'
                }`}
              >
                <p className="font-display text-sm font-bold text-[#1C1917]">
                  {isEn ? 'Ocean Horizon Villa' : 'Biệt thự Hướng Biển'}
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  {isEn ? '2 Bedrooms · Private Pool' : '2 Phòng ngủ · Hồ bơi riêng'}
                </p>
                <p className="mt-3 font-mono text-xs font-semibold text-[#B45309] tabular-nums">
                  6.800.000₫ / {isEn ? 'night' : 'đêm'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedVilla('pine');
                  setBooked(false);
                }}
                className={`rounded-xl border p-4 text-left transition-all ${
                  selectedVilla === 'pine'
                    ? 'border-[#B45309] bg-white ring-1 ring-[#B45309]'
                    : 'border-[#E7E2DA] bg-white/70 hover:border-stone-400'
                }`}
              >
                <p className="font-display text-sm font-bold text-[#1C1917]">
                  {isEn ? 'Pine Valley Pavilion' : 'Biệt thự Đồi Thông'}
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  {isEn ? 'Fireplace · Forest Deck' : 'Lò sưởi · Ban công rừng thông'}
                </p>
                <p className="mt-3 font-mono text-xs font-semibold text-[#B45309] tabular-nums">
                  5.200.000₫ / {isEn ? 'night' : 'đêm'}
                </p>
              </button>
            </div>
          </div>

          <div className="sm:col-span-5 rounded-xl border border-[#E7E2DA] bg-white p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#B45309]" />
                  {isEn ? 'Length of stay' : 'Số đêm lưu trú'}
                </span>
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNights((n) => Math.max(1, n - 1))}
                    aria-label="Decrease nights"
                    className="flex h-7 w-7 items-center justify-center rounded border border-stone-200 hover:border-stone-400"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-6 text-center font-mono text-sm font-bold text-[#1C1917] tabular-nums">
                    {nights}
                  </span>
                  <button
                    type="button"
                    onClick={() => setNights((n) => Math.min(10, n + 1))}
                    aria-label="Increase nights"
                    className="flex h-7 w-7 items-center justify-center rounded border border-stone-200 hover:border-stone-400"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="mt-4 border-t border-stone-100 pt-3 flex items-baseline justify-between">
                <span className="text-xs text-stone-500">{isEn ? 'Estimated total' : 'Tạm tính'}</span>
                <span className="font-mono text-base font-bold text-[#1C1917] tabular-nums">
                  {totalVnd}₫
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setBooked(true)}
              className="mt-4 w-full rounded-lg bg-[#B45309] py-2.5 text-xs font-semibold text-white hover:bg-[#92400E] transition-colors"
            >
              {booked
                ? isEn
                  ? 'Reservation Preview Confirmed!'
                  : 'Đã mô phỏng giữ chỗ thành công!'
                : isEn
                  ? 'Simulate Instant Reservation'
                  : 'Thử bấm Giữ chỗ ngay'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* 3. TECH & SAAS DARK MODE — Webapp Operations Console */
function TechDarkDemo({ lang, compact }: { lang: Language; compact: boolean }) {
  const isEn = lang === 'en';
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');

  const statsMap = {
    '7d': { orders: '148', revenue: '284M₫', sla: '99.4%' },
    '30d': { orders: '612', revenue: '1.18B₫', sla: '99.8%' },
    '90d': { orders: '1,890', revenue: '3.62B₫', sla: '99.7%' },
  };
  const current = statsMap[range];

  return (
    <div className="bg-[#090D16] text-slate-100">
      <div className="border-b border-slate-800 px-5 py-4 flex items-center justify-between gap-4">
        <span className="font-display text-sm font-bold tracking-tight text-white">
          OrbitFlow Workspace
        </span>
        <div className="inline-flex rounded-lg bg-slate-900 p-1 text-xs border border-slate-800">
          {(['7d', '30d', '90d'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded px-2.5 py-1 font-mono transition-colors tabular-nums ${
                range === r ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
              }`}
            >
              {r.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className={compact ? 'p-5 space-y-5' : 'mx-auto max-w-5xl px-6 py-10 space-y-8'}>
        <div>
          <p className="text-xs font-medium text-sky-400">
            {isEn ? 'Tech & SaaS (Dark Mode) · High-Contrast Console' : 'Công nghệ (Dark Mode) · Giao diện Webapp chuyên sâu'}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl text-balance">
            {isEn
              ? 'Built for real-time dashboards, client portals, and internal webapps.'
              : 'Lý tưởng cho phần mềm quản lý, cổng khách hàng và nền tảng công nghệ.'}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
            <p className="text-xs text-slate-400">{isEn ? 'Active Orders' : 'Đơn hàng xử lý'}</p>
            <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">{current.orders}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
            <p className="text-xs text-slate-400">{isEn ? 'Gross Volume' : 'Doanh số ghi nhận'}</p>
            <p className="mt-2 font-mono text-2xl font-bold text-sky-400 tabular-nums">{current.revenue}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
            <p className="text-xs text-slate-400">{isEn ? 'On-time Fulfillment' : 'Tỷ lệ đúng hẹn'}</p>
            <p className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">{current.sla}</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#111827]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">{isEn ? 'Workflow' : 'Quy trình'}</th>
                <th className="px-4 py-3 font-medium">{isEn ? 'Owner' : 'Phụ trách'}</th>
                <th className="px-4 py-3 font-medium text-right">{isEn ? 'State' : 'Trạng thái'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              <tr>
                <td className="px-4 py-3 font-medium text-white">
                  {isEn ? 'Automated Invoice Sync' : 'Đồng bộ hóa đơn tự động'}
                </td>
                <td className="px-4 py-3 text-slate-400">Finance Ops</td>
                <td className="px-4 py-3 text-right font-mono text-emerald-400">
                  {isEn ? 'Running' : 'Đang chạy'}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-white">
                  {isEn ? 'Zalo Customer Alert Hook' : 'Cảnh báo đơn mới về Zalo'}
                </td>
                <td className="px-4 py-3 text-slate-400">CSKH Team</td>
                <td className="px-4 py-3 text-right font-mono text-sky-400">
                  {isEn ? 'Active' : 'Sẵn sàng'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* 4. FRIENDLY & CREATIVE — Specialty Retail & Mini Cart */
function FriendlyCreativeDemo({ lang, compact }: { lang: Language; compact: boolean }) {
  const isEn = lang === 'en';
  const [cart, setCart] = useState<Record<string, number>>({ p1: 1 });

  const products = [
    {
      id: 'p1',
      name: isEn ? 'Da Lat Honey Arabica (250g)' : 'Cà phê Arabica Đà Lạt (250g)',
      price: 185000,
      note: isEn ? 'Roasted fresh weekly' : 'Rang mới mỗi tuần',
    },
    {
      id: 'p2',
      name: isEn ? 'Cold Brew Concentrates Pack' : 'Hộp Cold Brew Pha Sẵn (6 chai)',
      price: 240000,
      note: isEn ? 'Ready to pour with ice' : 'Uống liền tiện lợi',
    },
    {
      id: 'p3',
      name: isEn ? 'Ceramic Pour-Over Dripper' : 'Phễu lọc gốm thủ công',
      price: 320000,
      note: isEn ? 'Handcrafted stoneware' : 'Gốm Bát Tràng men lì',
    },
  ];

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] || 0) + delta);
      return { ...prev, [id]: next };
    });
  };

  const totalItems = Object.values(cart).reduce((a, b) => a + b, 0);
  const totalAmount = products.reduce((sum, p) => sum + (cart[p.id] || 0) * p.price, 0);

  return (
    <div className="bg-[#FFFBF5] text-slate-900">
      <div className="border-b border-orange-200/70 bg-white px-5 py-4 flex items-center justify-between gap-4">
        <span className="font-display text-sm font-extrabold text-teal-800">Mộc Roastery</span>
        <div className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white tabular-nums">
          <ShoppingBag className="h-3.5 w-3.5" />
          <span>
            {totalItems} · {totalAmount.toLocaleString('vi-VN')}₫
          </span>
        </div>
      </div>

      <div className={compact ? 'p-5 space-y-5' : 'mx-auto max-w-5xl px-6 py-10 space-y-8'}>
        <div>
          <p className="text-xs font-semibold text-orange-600">
            {isEn ? 'Friendly & Vibrant · Retail & F&B Storefront' : 'Thân thiện & Sáng tạo · Cửa hàng & Đặt món nhanh'}
          </p>
          <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl text-balance">
            {isEn
              ? 'Warm colors and effortless one-tap shopping built for everyday buyers.'
              : 'Màu sắc giàu năng lượng, thẻ sản phẩm rõ giá giúp khách bấm mua ngay trên điện thoại.'}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {products.map((p) => {
            const qty = cart[p.id] || 0;
            return (
              <div
                key={p.id}
                className="rounded-xl border border-orange-200/80 bg-white p-4 flex flex-col justify-between"
              >
                <div>
                  <p className="text-xs text-teal-700 font-medium">{p.note}</p>
                  <p className="mt-1 font-display text-sm font-bold text-slate-900">{p.name}</p>
                  <p className="mt-2 font-mono text-sm font-bold text-orange-600 tabular-nums">
                    {p.price.toLocaleString('vi-VN')}₫
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  {qty > 0 ? (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 p-1">
                      <button
                        type="button"
                        onClick={() => updateQty(p.id, -1)}
                        className="flex h-6 w-6 items-center justify-center rounded hover:bg-slate-100"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-mono text-xs font-bold tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(p.id, 1)}
                        className="flex h-6 w-6 items-center justify-center rounded hover:bg-slate-100"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateQty(p.id, 1)}
                      className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 transition-colors"
                    >
                      {isEn ? '+ Add to Cart' : '+ Thêm vào giỏ'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* 5. EXECUTIVE CORPORATE — Authoritative Navy & Crimson Editorial */
function CorporateProDemo({ lang, compact }: { lang: Language; compact: boolean }) {
  const isEn = lang === 'en';
  const [activePillar, setActivePillar] = useState(0);

  const pillars = [
    {
      title: isEn ? '01. Supply Chain Advisory' : '01. Tư vấn Chuỗi cung ứng',
      body: isEn
        ? 'End-to-end freight visibility and regional warehousing across Vietnam & ASEAN.'
        : 'Tối ưu vận hành kho bãi và theo dõi lộ trình giao nhận theo thời gian thực trên toàn quốc.',
      metric: '+34% SLA',
    },
    {
      title: isEn ? '02. Enterprise Portal' : '02. Cổng đối tác Doanh nghiệp',
      body: isEn
        ? 'Role-based B2B client portal with automated quotations and contract archives.'
        : 'Cổng tra cứu hợp đồng, báo giá tự động và theo dõi công nợ minh bạch dành riêng cho khách hàng B2B.',
      metric: '120+ B2B Clients',
    },
  ];

  return (
    <div className="bg-[#F8FAFC] text-[#0B192C]">
      <div className="border-b border-slate-200 bg-white px-5 py-4 flex items-center justify-between gap-4">
        <span className="font-display text-sm font-extrabold tracking-tight text-[#0B192C]">
          Việt Hải Logistics Group
        </span>
        <span className="rounded-md bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white">
          {isEn ? 'Request Proposal' : 'Nhận hồ sơ năng lực'}
        </span>
      </div>

      <div className="bg-[#0B192C] px-5 py-7 text-white sm:px-8">
        <p className="text-xs text-slate-300">
          {isEn ? 'Executive Corporate · Navy & Crimson Trust System' : 'Chuyên nghiệp Doanh nghiệp · Chuẩn mực B2B'}
        </p>
        <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight sm:text-3xl text-balance">
          {isEn
            ? 'Structured authority engineered for B2B partners and enterprise buyers.'
            : 'Phong thái doanh nghiệp vững chắc, rõ số liệu, tạo niềm tin ngay lần xem đầu tiên.'}
        </h2>
      </div>

      <div className={compact ? 'p-5 space-y-5' : 'mx-auto max-w-5xl px-6 py-10 space-y-8'}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {pillars.map((p, i) => {
            const active = activePillar === i;
            return (
              <button
                key={p.title}
                type="button"
                onClick={() => setActivePillar(i)}
                className={`rounded-xl border p-5 text-left transition-all ${
                  active
                    ? 'border-[#0B192C] bg-white ring-1 ring-[#0B192C]'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#0B192C]">{p.title}</span>
                  <span className="font-mono text-xs font-semibold text-[#C8102E] tabular-nums">
                    {p.metric}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{p.body}</p>
                <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#0B192C]">
                  {active ? <Check className="h-3.5 w-3.5 text-[#C8102E]" /> : <SlidersHorizontal className="h-3.5 w-3.5" />}
                  <span>
                    {active
                      ? isEn
                        ? 'Currently focused'
                        : 'Đang xem chi tiết'
                      : isEn
                        ? 'Inspect capability'
                        : 'Xem hạng mục này'}
                  </span>
                  <ArrowRight className="h-3 w-3" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* 6. NAIL SALON & BOTANICAL SPA — Lụa Nail & Spa Interactive Booking & Treatment Menu */
function NailSpaBeautyDemo({ lang, compact }: { lang: Language; compact: boolean }) {
  const isEn = lang === 'en';
  const [activeCat, setActiveCat] = useState<'all' | 'gel' | 'care' | 'spa'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>(['ns1', 'ns4']);
  const [specialist, setSpecialist] = useState<'any' | 'minh_anh' | 'thao_vy'>('minh_anh');
  const [timeSlot, setTimeSlot] = useState<string>('14:00');
  const [bookedCode, setBookedCode] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  const services = [
    {
      id: 'ns1',
      cat: 'gel' as const,
      name: isEn ? 'Japanese Sheer Gel Manicure' : 'Sơn Gel Nhật & Nhặt da chuẩn y khoa',
      desc: isEn
        ? 'Cuticle detailing, organic base coat, and glossy sheer milky-rose gel finish.'
        : 'Cắt da sạch sâu, dưỡng nền móng organic và sơn gel Nhật bền bóng 3–4 tuần.',
      durationMin: 60,
      price: 320000,
    },
    {
      id: 'ns2',
      cat: 'gel' as const,
      name: isEn ? 'Editorial Nail Art & Micro-Pearl' : 'Thiết kế Nail Art / Đính ngọc trai mảnh',
      desc: isEn
        ? 'Custom hand-painted ombre, cat-eye shimmer, or delicate pearl accents per set.'
        : 'Vẽ cọ nét, tráng gương nhẹ, mắt mèo hoặc đính charm tối giản theo mẫu khách chọn.',
      durationMin: 75,
      price: 480000,
    },
    {
      id: 'ns3',
      cat: 'care' as const,
      name: isEn ? 'Botanical Sea-Salt Hand & Foot Care' : 'Chăm sóc Tay & Chân muối biển thảo mộc',
      desc: isEn
        ? 'Warm eucalyptus soak, mineral exfoliation, hydrating mask, and cuticle oil.'
        : 'Ngâm thảo mộc khuynh diệp, tẩy tế bào chết muối biển và ủ dưỡng mềm da.',
      durationMin: 50,
      price: 290000,
    },
    {
      id: 'ns4',
      cat: 'spa' as const,
      name: isEn ? 'Herbal Head Spa & Shoulder Release' : 'Gội đầu Dưỡng sinh & Massage Cổ Vai Gáy',
      desc: isEn
        ? 'Warm botanical decoction rinse with acupressure scalp, neck, and shoulder therapy.'
        : 'Nước gội thảo dược nấu mới mỗi ngày kết hợp bấm huyệt thư giãn cổ vai gáy.',
      durationMin: 60,
      price: 350000,
    },
  ];

  const visibleServices =
    activeCat === 'all' ? services : services.filter((s) => s.cat === activeCat);

  const toggleService = (id: string) => {
    setBookedCode(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const chosenServices = services.filter((s) => selectedIds.includes(s.id));
  const totalMinutes = chosenServices.reduce((sum, s) => sum + s.durationMin, 0);
  const totalVnd = chosenServices.reduce((sum, s) => sum + s.price, 0);

  const specialists = [
    {
      id: 'any' as const,
      label: isEn ? 'First Available' : 'KTV trống gần nhất',
    },
    {
      id: 'minh_anh' as const,
      label: isEn ? 'Minh Anh · Nail Art' : 'Minh Anh · Nail Art',
    },
    {
      id: 'thao_vy' as const,
      label: isEn ? 'Thao Vy · Herbal Spa' : 'Thảo Vy · Gội & Spa',
    },
  ];

  const timeSlots = ['10:00', '11:30', '14:00', '16:30', '18:30'];

  const scrollToBooking = () => {
    const el = document.getElementById('nail-spa-booking-anchor');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="bg-[#FDFBF9] text-[#2C2220]">
      {/* Clean 3-Zone Top Bar */}
      <div className="border-b border-[#EAE0D8] bg-white/95 px-5 py-4 flex items-center justify-between gap-6">
        <span className="font-display text-sm font-bold tracking-wide text-[#2C2220] whitespace-nowrap shrink-0">
          LỤA NAIL &amp; SPA
        </span>
        {!compact && (
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#6B5A55]">
            <span className="whitespace-nowrap">{isEn ? 'Treatments' : 'Dịch vụ'}</span>
            <span className="whitespace-nowrap">{isEn ? 'Lookbook' : 'Bộ sưu tập'}</span>
            <span className="whitespace-nowrap">{isEn ? 'Hygiene' : 'Chuẩn y khoa'}</span>
            <span className="whitespace-nowrap">{isEn ? 'Booking' : 'Đặt lịch'}</span>
          </nav>
        )}
        <button
          type="button"
          onClick={scrollToBooking}
          className="rounded-lg bg-[#8C5E58] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#734A45] transition-colors whitespace-nowrap shrink-0"
        >
          {isEn ? 'Book Now' : 'Đặt lịch ngay'}
        </button>
      </div>

      <div className={compact ? 'p-5 space-y-6' : 'mx-auto max-w-5xl px-6 py-10 space-y-10'}>
        {/* Editorial Split Hero */}
        <div className={`grid grid-cols-1 items-stretch gap-6 ${compact ? '' : 'lg:grid-cols-12'}`}>
          <div className={`${compact ? '' : 'lg:col-span-6'} flex flex-col justify-center`}>
            <p className="text-xs font-semibold tracking-wide text-[#8C5E58]">
              {isEn
                ? 'Boutique Nail Salon & Botanical Spa · District 1'
                : 'Tiệm Nail & Spa Thảo mộc · Đặt lịch trực tuyến'}
            </p>
            <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight tracking-tight text-[#2C2220] sm:text-3xl text-balance">
              {isEn
                ? 'Calm Japanese gel craft and restorative herbal rituals, booked in 30 seconds.'
                : 'Chăm sóc móng chuẩn Nhật & thư giãn thảo mộc, đặt lịch giữ ghế trong 30 giây.'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6B5A55]">
              {isEn
                ? 'Medical-grade sterilized tools, non-toxic Japanese & Korean gels, transparent menus, and instant Zalo appointment reminders.'
                : 'Dụng cụ tiệt trùng chuẩn y khoa 100%, sơn gel Nhật/Hàn an toàn cho móng yếu, bảng giá niêm yết rõ ràng và nhắc lịch tự động qua Zalo.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-[#6B5A55] border-t border-[#EAE0D8] pt-4">
              <span className="font-semibold text-[#2C2220]">
                {isEn ? '7-day chip warranty' : 'Bảo hành bong tróc 7 ngày'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? '100% autoclave tools' : 'Tiệt trùng hấp sấy 100%'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">09:00 – 21:00</span>
            </div>
          </div>

          <div className={compact ? '' : 'lg:col-span-6'}>
            <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#EAE0D8] bg-[#F4ECE6] lg:h-full lg:aspect-auto">
              {!imgFailed.hero ? (
                <img
                  src={NAIL_SPA_HERO.src}
                  srcSet={NAIL_SPA_HERO.srcSet}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  width={NAIL_SPA_HERO.width}
                  height={NAIL_SPA_HERO.height}
                  loading="lazy"
                  decoding="async"
                  alt={
                    isEn
                      ? 'Sunlit minimalist nail salon and botanical spa interior'
                      : 'Không gian tiệm Nail & Spa thảo mộc tối giản ngập ánh sáng tự nhiên'
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed((prev) => ({ ...prev, hero: true }))}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[180px] w-full items-center justify-center bg-gradient-to-br from-[#F4ECE6] to-[#E5D5CA] p-6 text-center">
                  <p className="font-display text-base font-bold text-[#2C2220]">LỤA NAIL &amp; SPA</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Lookbook Visual Pair (4:3 Uniform Aspect Ratio) */}
        <div className={`grid grid-cols-1 gap-4 ${compact ? '' : 'sm:grid-cols-2'}`}>
          <div className="overflow-hidden rounded-xl border border-[#EAE0D8] bg-white">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#F4ECE6]">
              {!imgFailed.gel ? (
                <img
                  src={NAIL_SPA_GEL.src}
                  srcSet={NAIL_SPA_GEL.srcSet}
                  sizes="(max-width: 640px) 100vw, 50vw"
                  width={NAIL_SPA_GEL.width}
                  height={NAIL_SPA_GEL.height}
                  loading="lazy"
                  decoding="async"
                  alt={isEn ? 'Sheer milky-rose Japanese gel manicure close-up' : 'Mẫu sơn gel Nhật tông hồng sữa đính ngọc trai mảnh'}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed((prev) => ({ ...prev, gel: true }))}
                  className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#F4ECE6] text-xs font-medium text-[#6B5A55]">
                  Japanese Gel Art
                </div>
              )}
            </div>
            <div className="p-4 flex items-baseline justify-between gap-3">
              <div>
                <p className="font-display text-sm font-bold text-[#2C2220]">
                  {isEn ? 'Sheer Milky-Rose Gel Collection' : 'Bộ sưu tập Sơn Gel Nhật tự nhiên'}
                </p>
                <p className="mt-0.5 text-xs text-[#6B5A55]">
                  {isEn ? 'Breathable organic base · 60 min' : 'Nền móng thoáng nhẹ · 60 phút'}
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#8C5E58] tabular-nums whitespace-nowrap">
                320.000₫
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#EAE0D8] bg-white">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#F4ECE6]">
              {!imgFailed.ritual ? (
                <img
                  src={NAIL_SPA_RITUAL.src}
                  srcSet={NAIL_SPA_RITUAL.srcSet}
                  sizes="(max-width: 640px) 100vw, 50vw"
                  width={NAIL_SPA_RITUAL.width}
                  height={NAIL_SPA_RITUAL.height}
                  loading="lazy"
                  decoding="async"
                  alt={isEn ? 'Herbal eucalyptus soak and organic spa ritual' : 'Liệu trình ngâm thảo mộc khuynh diệp và chăm sóc tay chân'}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed((prev) => ({ ...prev, ritual: true }))}
                  className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#F4ECE6] text-xs font-medium text-[#6B5A55]">
                  Botanical Spa Ritual
                </div>
              )}
            </div>
            <div className="p-4 flex items-baseline justify-between gap-3">
              <div>
                <p className="font-display text-sm font-bold text-[#2C2220]">
                  {isEn ? 'Eucalyptus & Sea-Salt Spa Ritual' : 'Liệu trình Thảo mộc & Gội dưỡng sinh'}
                </p>
                <p className="mt-0.5 text-xs text-[#6B5A55]">
                  {isEn ? 'Warm botanical soak · 60 min' : 'Ngâm thảo dược ấm · 60 phút'}
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#8C5E58] tabular-nums whitespace-nowrap">
                350.000₫
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Service Menu + Live Booking Builder */}
        <div
          id="nail-spa-booking-anchor"
          className={`grid grid-cols-1 gap-6 ${compact ? '' : 'lg:grid-cols-12'}`}
        >
          {/* Left: Filterable Service Checklist */}
          <div className={`${compact ? '' : 'lg:col-span-7'} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE0D8] pb-3">
              <h3 className="font-display text-base font-bold text-[#2C2220]">
                {isEn ? 'Service Menu (Tap to Add)' : 'Bảng giá Dịch vụ (Bấm chọn thử)'}
              </h3>
              <div className="inline-flex rounded-lg bg-[#F4ECE6] p-1 text-xs">
                {(
                  [
                    { id: 'all', vi: 'Tất cả', en: 'All' },
                    { id: 'gel', vi: 'Nail Gel', en: 'Gel Nails' },
                    { id: 'care', vi: 'Tay/Chân', en: 'Care' },
                    { id: 'spa', vi: 'Gội & Spa', en: 'Spa' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCat(tab.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      activeCat === tab.id
                        ? 'bg-white text-[#2C2220] shadow-xs'
                        : 'text-[#6B5A55] hover:text-[#2C2220]'
                    }`}
                  >
                    {isEn ? tab.en : tab.vi}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {visibleServices.map((srv) => {
                const selected = selectedIds.includes(srv.id);
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => toggleService(srv.id)}
                    aria-pressed={selected}
                    className={`w-full rounded-xl border p-4 text-left transition-all flex items-start justify-between gap-4 ${
                      selected
                        ? 'border-[#8C5E58] bg-white ring-1 ring-[#8C5E58]'
                        : 'border-[#EAE0D8] bg-white/80 hover:border-[#8C5E58]/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#2C2220]">{srv.name}</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#6B5A55]">{srv.desc}</p>
                      <p className="mt-2 inline-flex items-center gap-2 text-xs text-[#6B5A55] font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-[#8C5E58]" aria-hidden="true" />
                          {srv.durationMin} {isEn ? 'min' : 'phút'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#8C5E58]">
                          {srv.price.toLocaleString('vi-VN')}₫
                        </span>
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        selected
                          ? 'border-[#8C5E58] bg-[#8C5E58] text-white'
                          : 'border-[#D6C7BC] bg-white text-[#6B5A55]'
                      }`}
                    >
                      {selected ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : <Plus className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Live Appointment Summary & Time Picker */}
          <div className={compact ? '' : 'lg:col-span-5'}>
            <div className="rounded-xl border border-[#EAE0D8] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EAE0D8] pb-3">
                <p className="font-display text-sm font-bold text-[#2C2220]">
                  {isEn ? 'Instant Appointment Builder' : 'Mô phỏng Đặt lịch giữ ghế'}
                </p>
                <span className="font-mono text-xs text-[#8C5E58] tabular-nums">
                  {chosenServices.length} {isEn ? 'selected' : 'dịch vụ'}
                </span>
              </div>

              {/* Specialist Selector */}
              <div>
                <p className="text-xs font-medium text-[#6B5A55]">
                  {isEn ? 'Preferred Technician' : 'Chọn kỹ thuật viên'}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {specialists.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        setSpecialist(sp.id);
                        setBookedCode(null);
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        specialist === sp.id
                          ? 'border-[#2C2220] bg-[#2C2220] text-white'
                          : 'border-[#EAE0D8] bg-[#FDFBF9] text-[#6B5A55] hover:border-[#8C5E58]'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Time Slot Picker */}
              <div>
                <p className="text-xs font-medium text-[#6B5A55]">
                  {isEn ? 'Available Slots Today' : 'Khung giờ còn trống hôm nay'}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {timeSlots.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        setTimeSlot(slot);
                        setBookedCode(null);
                      }}
                      className={`rounded-md border px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                        timeSlot === slot
                          ? 'border-[#8C5E58] bg-[#8C5E58] text-white'
                          : 'border-[#EAE0D8] bg-[#FDFBF9] text-[#2C2220] hover:border-[#8C5E58]'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              {/* Summary Totals */}
              <div className="border-t border-[#EAE0D8] pt-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[#6B5A55]">
                  <span>{isEn ? 'Estimated duration' : 'Thời gian dự kiến'}</span>
                  <span className="font-mono font-semibold text-[#2C2220] tabular-nums">
                    {totalMinutes} {isEn ? 'min' : 'phút'}
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[#6B5A55]">{isEn ? 'Estimated total' : 'Tổng tạm tính'}</span>
                  <span className="font-mono text-base font-bold text-[#2C2220] tabular-nums">
                    {totalVnd.toLocaleString('vi-VN')}₫
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={chosenServices.length === 0}
                onClick={() => setBookedCode('LUA-2048')}
                className="w-full rounded-lg bg-[#8C5E58] py-2.5 text-xs font-semibold text-white hover:bg-[#734A45] disabled:opacity-50 transition-colors"
              >
                {bookedCode
                  ? isEn
                    ? `Confirmed #${bookedCode} · ${timeSlot}`
                    : `Đã giữ lịch #${bookedCode} · ${timeSlot}`
                  : isEn
                    ? 'Confirm Demo Appointment'
                    : 'Xác nhận giữ lịch hẹn (Demo)'}
              </button>

              {bookedCode && (
                <p className="text-[11px] leading-relaxed text-[#5F7467] font-medium">
                  {isEn
                    ? `Sample confirmation #${bookedCode}: In the live site, your client automatically receives a Zalo/Email reminder 2 hours before ${timeSlot}.`
                    : `Mô phỏng thành công #${bookedCode}: Khi triển khai thật, khách sẽ nhận tin nhắc lịch Zalo/Email tự động trước giờ hẹn ${timeSlot} 2 tiếng.`}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
