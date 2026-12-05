import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  Layers,
  Lock,
  PiggyBank,
  ShieldAlert,
  Sparkles,
  Workflow,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

interface IcebergLayer {
  id: string;
  zone: 'above' | 'below';
  weight: string;
  icon: LucideIcon;
  titleVi: string;
  titleEn: string;
  shortVi: string;
  shortEn: string;
  summaryVi: string;
  summaryEn: string;
  impactVi: string;
  impactEn: string;
  bulletsVi: string[];
  bulletsEn: string[];
}

const ICEBERG_LAYERS: IcebergLayer[] = [
  {
    id: 'ui_surface',
    zone: 'above',
    weight: '3/10',
    icon: Layers,
    titleVi: 'Giao diện Hiển thị & Trải nghiệm Thị giác (3/10 Phần nổi)',
    titleEn: 'Visual Interface & Responsive UI (3/10 Above Water)',
    shortVi: '3/10 · Giao diện & Thương hiệu',
    shortEn: '3/10 · Visual UI & Branding',
    summaryVi:
      'Ấn tượng ban đầu giúp khách hàng ở lại 5 giây đầu tiên: bố cục sáng rõ, màu sắc nhận diện, hình ảnh sắc nét và thao tác mượt trên mọi màn hình smartphone.',
    summaryEn:
      'The first impression that earns trust in the opening 5 seconds: crisp layout, brand palette, sharp typography, and smooth thumb-friendly smartphone ergonomics.',
    impactVi: 'Tạo thiện cảm tức thì — nhưng chỉ là điểm khởi đầu, chưa đủ để vận hành bền vững.',
    impactEn: 'Creates immediate credibility — yet only marks the surface of a durable web product.',
    bulletsVi: [
      'Chuẩn responsive đa thiết bị (iPhone, Android, Tablet, Desktop)',
      'Tối ưu trải nghiệm đọc, nút bấm chuyển đổi rõ ràng không rối mắt',
      'Thẩm mỹ sáng sủa, hiện đại, thể hiện đúng định vị thương hiệu',
    ],
    bulletsEn: [
      'Responsive across iPhone, Android, Tablet, and Desktop viewports',
      'Clear conversion hierarchy and distraction-free reading flow',
      'Cohesive visual craft tailored to your brand positioning',
    ],
  },
  {
    id: 'business_logic',
    zone: 'below',
    weight: '1.5/10',
    icon: Workflow,
    titleVi: 'Logic Vận hành Chuyên biệt của Doanh nghiệp',
    titleEn: 'Bespoke Business Operations Logic',
    shortVi: 'Logic nghiệp vụ đặc thù',
    shortEn: 'Custom Business Logic',
    summaryVi:
      'Mỗi doanh nghiệp có cách chốt đơn, tính báo giá, đặt lịch và phân quyền riêng. Chúng tôi lập trình đúng quy trình thật của bạn thay vì ép bạn chạy theo mẫu có sẵn.',
    summaryEn:
      'Every business sells, quotes, books, and delivers differently. We engineer your exact operational rules instead of forcing your team into rigid templates.',
    impactVi: 'Giảm 70% thao tác thủ công và sai sót của nhân sự khi xử lý đơn hàng.',
    impactEn: 'Cuts manual coordination and operational errors by up to 70%.',
    bulletsVi: [
      'Quy trình báo giá, đặt lịch, phân chia gói dịch vụ sát thực tế ngành nghề',
      'Phân quyền rạch ròi giữa Khách hàng — Nhân viên — Quản trị viên',
      'Xử lý chuẩn xác bằng mã nguồn thuần, không lỗi vặt khi mở rộng quy mô',
    ],
    bulletsEn: [
      'Pricing calculators, booking rules, and order flows tailored to your domain',
      'Strict role separation across Customers, Staff, and Administrators',
      'Deterministic pure-code business rules that stay reliable at scale',
    ],
  },
  {
    id: 'infra_edge',
    zone: 'below',
    weight: '1.2/10',
    icon: Cpu,
    titleVi: 'Tối ưu Hạ tầng Cloudflare Edge & Tốc độ Tải',
    titleEn: 'Cloudflare Edge Infrastructure & Speed Optimization',
    shortVi: 'Hạ tầng Edge & Tốc độ < 1s',
    shortEn: 'Cloudflare Edge & Sub-1s Speed',
    summaryVi:
      'Triển khai trên mạng lưới biên Cloudflare (Workers, D1, KV, R2) giúp trang mở dưới 1 giây ngay cả trên 4G, tự động nén ảnh WebP/JPEG và chịu tải cao không sập.',
    summaryEn:
      'Deployed across Cloudflare Edge (Workers, D1, KV, R2) for sub-second 4G loads, automatic asset optimization, and resilient zero-downtime concurrency.',
    impactVi: 'Tăng tỷ lệ giữ chân khách trên di động và tối ưu điểm Core Web Vitals cho SEO.',
    impactEn: 'Maximizes mobile retention and Core Web Vitals search ranking.',
    bulletsVi: [
      'Tách biệt lưu trữ ảnh R2, bộ nhớ đệm KV và cơ sở dữ liệu D1 tốc độ cao',
      'Không cần thuê VPS cồng kềnh hay lo bảo trì máy chủ mỗi tháng',
      'Tối ưu SEO kỹ thuật từ tầng máy chủ (SSR metadata, Sitemap, Robots động)',
    ],
    bulletsEn: [
      'Separated R2 object storage, KV edge cache, and D1 relational database',
      'No bulky VPS maintenance or monthly server babysitting',
      'Server-level technical SEO injection, dynamic Sitemap, and Robots control',
    ],
  },
  {
    id: 'security_anti_ai',
    zone: 'below',
    weight: '1.3/10',
    icon: ShieldAlert,
    titleVi: 'Bảo mật Đa tầng, Mã hóa Dữ liệu & Chống AI Cào Dữ liệu',
    titleEn: 'Multi-Layer Security, PII Encryption & Anti-AI-Scraper Shield',
    shortVi: 'Bảo mật & Chống AI cào dữ liệu',
    shortEn: 'Security & Anti-AI-Scraper Shield',
    summaryVi:
      'Bảo vệ tài sản quý nhất của doanh nghiệp là danh sách khách hàng và nội dung độc quyền bằng mã hóa AES-256-GCM, chặn bot/AI cào dữ liệu trái phép và kiểm soát tốc độ truy cập.',
    summaryEn:
      'Protects your most valuable asset — customer records and proprietary content — via AES-256-GCM PII encryption, anti-AI-scraper filtering, and sliding-window rate limits.',
    impactVi: 'An tâm tuyệt đối: không rò rỉ SĐT/Email khách hàng, không bị đối thủ dùng bot sao chép.',
    impactEn: 'Complete peace of mind: zero leaked customer contacts or automated content theft.',
    bulletsVi: [
      'Mã hóa AES-256-GCM số điện thoại, email khách hàng ngay tại máy chủ biên',
      'Lớp tường lửa chặn bot tự động và các trình thu thập dữ liệu AI trái phép',
      'Xác thực chữ ký HMAC-SHA256 cho thanh toán & giới hạn chống spam biểu mẫu',
    ],
    bulletsEn: [
      'AES-256-GCM encryption for sensitive customer phone and email records at the Edge',
      'Edge bot guard blocking unauthorized AI scrapers and automated harvesters',
      'HMAC-SHA256 signature verification for payment webhooks and form rate limiting',
    ],
  },
  {
    id: 'backend_dataflow',
    zone: 'below',
    weight: '1.1/10',
    icon: Database,
    titleVi: 'Luồng Dữ liệu Sạch & Quản trị Backend Chủ động',
    titleEn: 'Clean Dataflow & Self-Service Backend Admin',
    shortVi: 'Quản trị Backend & Luồng dữ liệu',
    shortEn: 'Backend Admin & Clean Dataflow',
    summaryVi:
      'Mọi yêu cầu khách gửi, hình ảnh, bài viết, bảng giá và lịch sử chăm sóc đều đổ về một hệ thống quản trị trực quan — giúp chủ doanh nghiệp tự cập nhật trong 30 giây mà không cần biết code.',
    summaryEn:
      'Every lead, media asset, article, price list, and client milestone flows into one intuitive admin cockpit — letting owners update content in 30 seconds without touching code.',
    impactVi: 'Chủ động hoàn toàn dữ liệu khách hàng, dễ tra cứu, dễ xuất báo cáo, không phụ thuộc kỹ thuật.',
    impactEn: 'Full ownership of customer data with effortless updates and zero vendor lock-in.',
    bulletsVi: [
      'Quản lý bài viết, sản phẩm, dự án, SEO và hồ sơ khách hàng tập trung 1 nơi',
      'Lưu vết đầy đủ lịch sử yêu cầu, nâng cấp và tiến độ từng khách hàng 360°',
      'Cập nhật thông tin tức thì lên website thật không cần chờ đơn vị ngoài sửa tay',
    ],
    bulletsEn: [
      'Unified management for articles, products, SEO rules, and 360° client profiles',
      'Full chronological history of revisions, upgrades, and client care touchpoints',
      'Instant publishing to live site without waiting on external developers',
    ],
  },
  {
    id: 'automation_ops',
    zone: 'below',
    weight: '1.0/10',
    icon: Sparkles,
    titleVi: 'Tích hợp Tự động hóa Vận hành 24/7',
    titleEn: '24/7 Automated Operational Workflows',
    shortVi: 'Tự động hóa & Tích hợp',
    shortEn: 'Workflow Automation',
    summaryVi:
      'Kết nối liền mạch biểu mẫu khách hàng với Zalo, Email, Google Sheets, CRM và đối soát chuyển khoản VietQR tự động — hệ thống làm việc cần mẫn ngay cả khi bạn đang nghỉ ngơi.',
    summaryEn:
      'Connects client intake seamlessly with Zalo, Email, Google Sheets, CRM, and automated VietQR reconciliation — keeping operations running smoothly around the clock.',
    impactVi: 'Phản hồi khách hàng trong vài giây, không bỏ sót cơ hội bán hàng nào.',
    impactEn: 'Responds to leads within seconds so zero sales opportunities slip through.',
    bulletsVi: [
      'Gửi thông báo & phân loại hồ sơ khách hàng tự động ngay khi khách bấm gửi',
      'Đối soát mã chuyển khoản VietQR & cập nhật tiến độ đơn hàng tự động',
      'Lịch nhắc chăm sóc khách hàng định kỳ giúp tăng tỷ lệ khách quay lại',
    ],
    bulletsEn: [
      'Instant lead triage and structured handoff alerts on every submission',
      'Automated VietQR deposit matching and live client progress updates',
      'Scheduled follow-up reminders to nurture repeat business effortlessly',
    ],
  },
  {
    id: 'cost_ownership',
    zone: 'below',
    weight: '0.9/10',
    icon: PiggyBank,
    titleVi: 'Tiết kiệm Chi phí Dài hạn & Sở hữu Độc lập 100%',
    titleEn: 'Long-Term Cost Savings & 100% Ownership',
    shortVi: 'Tiết kiệm chi phí & Mở rộng',
    shortEn: 'Cost Efficiency & Ownership',
    summaryVi:
      'Thay vì trả phí thuê bao đắt đỏ mỗi tháng hoặc phải đập đi xây lại sau 1 năm vì web quá yếu, kiến trúc chuẩn ngay từ đầu giúp chi phí vận hành cực thấp và mở rộng tính năng mượt mà.',
    summaryEn:
      'Instead of paying escalating monthly SaaS rents or rebuilding from scratch next year, clean Edge architecture keeps running costs minimal while scaling cleanly.',
    impactVi: 'Tiết kiệm hàng chục triệu đồng phí hạ tầng, bảo trì và nhân công mỗi năm.',
    impactEn: 'Saves significant annual hosting, maintenance, and manual labor expenses.',
    bulletsVi: [
      'Tận dụng hạn mức hào phóng của hạ tầng Cloudflare Edge, chi phí duy trì tối ưu',
      'Bàn giao mã nguồn và dữ liệu minh bạch, doanh nghiệp toàn quyền làm chủ',
      'Dễ dàng cắm thêm module mới (CRM, POS, đặt lịch, cổng thành viên) khi lớn mạnh',
    ],
    bulletsEn: [
      'Edge-native architecture minimizes recurring hosting overhead',
      'Transparent source and data ownership with zero platform captivity',
      'Modular design lets you plug in CRM, POS, or booking modules as you grow',
    ],
  },
];

interface IcebergArchitectureSectionProps {
  onStartForm?: () => void;
}

export function IcebergArchitectureSection({ onStartForm }: IcebergArchitectureSectionProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';
  const [activeId, setActiveId] = useState<string>('security_anti_ai');

  const activeLayer =
    ICEBERG_LAYERS.find((l) => l.id === activeId) || ICEBERG_LAYERS[0];
  const ActiveIcon = activeLayer.icon;

  return (
    <section
      id="tang-bang-3-7"
      aria-labelledby="iceberg-heading"
      className="relative overflow-hidden border-t border-slate-200 bg-[#F8FAFC] py-14 sm:py-18"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#C8102E]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isEn
                ? 'ENGINEERING TRUTH · THE 3/10 – 7/10 WEB ICEBERG'
                : 'TƯ DUY KIẾN TRÚC BỀN VỮNG · TẢNG BĂNG 3 PHẦN NỔI — 7 PHẦN CHÌM'}
            </span>
          </div>
          <h2
            id="iceberg-heading"
            className="mt-2.5 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl lg:text-[34px] lg:leading-[1.18]"
          >
            {isEn
              ? 'Visual UI is only 3/10. The hidden 7/10 is what runs, protects, and scales your business.'
              : 'Giao diện đẹp chỉ chiếm 3/10. 7/10 phần chìm mới là sức mạnh vận hành thực sự của doanh nghiệp.'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-[15px]">
            {isEn
              ? 'Many designers stop at surface visuals. We counsel you honestly on the full 7/10 operational foundation — custom logic, Edge speed, customer data security, anti-AI-scraper protection, backend control, and automation — so your web app saves costs and compounds trust for years.'
              : 'Không phải đơn vị làm web nào cũng đủ tâm và tầm để tư vấn cặn kẽ 7 phần chìm ngay từ ngày đầu. Trước khi bạn điền phiếu ý tưởng bên dưới, hãy bấm vào từng tầng của tảng băng để thấy rõ những yếu tố kỹ thuật quyết định hiệu quả đầu tư của bạn.'}
          </p>
        </div>

        {/* Main 2-Column Interactive Iceberg Workbench */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* LEFT: Custom Architectural Iceberg SVG + Interactive Layer Selector */}
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-500" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                  {isEn ? 'Interactive 3/7 Iceberg Diagram' : 'Mô hình Tảng băng 3/7 Tương tác'}
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold text-slate-500">
                {isEn ? 'Tap any layer' : 'Bấm từng tầng để xem'}
              </span>
            </div>

            {/* Crisp Architectural SVG Iceberg */}
            <div className="relative mt-3 overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-b from-[#F0F7FF] via-[#E6F2FE] to-[#0B192C]">
              <svg
                viewBox="0 0 560 400"
                className="block w-full h-auto select-none"
                role="img"
                aria-label={
                  isEn
                    ? 'Iceberg illustration showing 3/10 visual interface above water and 7/10 operational engineering below water'
                    : 'Minh họa tảng băng 3 phần nổi là giao diện web và 7 phần chìm là logic vận hành, hạ tầng, bảo mật và tự động hóa'
                }
              >
                <defs>
                  <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F8FBFF" />
                    <stop offset="100%" stopColor="#E4F1FE" />
                  </linearGradient>
                  <linearGradient id="seaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#123254" />
                    <stop offset="55%" stopColor="#0B223C" />
                    <stop offset="100%" stopColor="#071426" />
                  </linearGradient>
                  <linearGradient id="iceTop" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="100%" stopColor="#D7EAFC" />
                  </linearGradient>
                  <linearGradient id="iceDeep" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82C4" stopOpacity="0.88" />
                    <stop offset="50%" stopColor="#1D4E89" stopOpacity="0.92" />
                    <stop offset="100%" stopColor="#0F2C52" stopOpacity="0.96" />
                  </linearGradient>
                </defs>

                {/* Sky & Deep Sea Backdrop */}
                <rect x="0" y="0" width="560" height="128" fill="url(#skyGrad)" />
                <rect x="0" y="128" width="560" height="272" fill="url(#seaGrad)" />

                {/* Depth Grid Lines */}
                <line x1="0" y1="196" x2="560" y2="196" stroke="#38BDF8" strokeOpacity="0.12" strokeDasharray="4 4" />
                <line x1="0" y1="264" x2="560" y2="264" stroke="#38BDF8" strokeOpacity="0.12" strokeDasharray="4 4" />
                <line x1="0" y1="332" x2="560" y2="332" stroke="#38BDF8" strokeOpacity="0.12" strokeDasharray="4 4" />

                {/* 3/10 Above-Water Tip (Clickable) */}
                <g
                  className="cursor-pointer transition-opacity"
                  onClick={() => setActiveId('ui_surface')}
                >
                  <polygon
                    points="280,22 216,74 186,128 374,128 340,68"
                    fill="url(#iceTop)"
                    stroke={activeId === 'ui_surface' ? '#C8102E' : '#93C5FD'}
                    strokeWidth={activeId === 'ui_surface' ? '3' : '1.5'}
                  />
                  {/* Facet shading */}
                  <polygon points="280,22 288,128 374,128 340,68" fill="#BFDBFE" fillOpacity="0.42" />
                </g>

                {/* 7/10 Submerged Massive Hull */}
                <polygon
                  points="186,128 118,194 98,274 164,344 268,386 382,352 454,274 434,192 374,128"
                  fill="url(#iceDeep)"
                  stroke="#60A5FA"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                />
                {/* Inner Ice Facets */}
                <polygon
                  points="288,128 374,128 434,192 454,274 382,352 268,386 306,256"
                  fill="#0B192C"
                  fillOpacity="0.28"
                />
                <polygon
                  points="186,128 288,128 242,248 164,344 98,274 118,194"
                  fill="#93C5FD"
                  fillOpacity="0.12"
                />

                {/* Waterline Wave */}
                <path
                  d="M0,128 Q70,122 140,128 T280,128 T420,128 T560,128"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                />

                {/* Left Ratio Callouts */}
                <g>
                  <rect x="14" y="18" width="122" height="44" rx="8" fill="#FFFFFF" stroke="#CBD5E1" />
                  <text x="26" y="38" fill="#C8102E" fontSize="15" fontWeight="800" fontFamily="monospace">
                    3/10 {isEn ? 'VISIBLE' : 'PHẦN NỔI'}
                  </text>
                  <text x="26" y="54" fill="#475569" fontSize="10.5" fontWeight="600">
                    {isEn ? 'UI & Visual Surface' : 'Giao diện hiển thị'}
                  </text>
                </g>

                <g>
                  <rect x="14" y="146" width="136" height="48" rx="8" fill="#0B192C" fillOpacity="0.88" stroke="#38BDF8" strokeOpacity="0.55" />
                  <text x="26" y="167" fill="#38BDF8" fontSize="15" fontWeight="800" fontFamily="monospace">
                    7/10 {isEn ? 'CORE' : 'PHẦN CHÌM'}
                  </text>
                  <text x="26" y="184" fill="#E2E8F0" fontSize="10.5" fontWeight="600">
                    {isEn ? 'Ops, Security & Data' : 'Vận hành & Bảo mật'}
                  </text>
                </g>

                {/* Interactive Underwater Layer Nodes */}
                {[
                  { id: 'business_logic', x: 245, y: 170, label: isEn ? 'Business Logic' : 'Logic nghiệp vụ' },
                  { id: 'infra_edge', x: 382, y: 184, label: isEn ? 'Cloudflare Edge' : 'Hạ tầng Edge' },
                  { id: 'security_anti_ai', x: 205, y: 240, label: isEn ? 'Security & Anti-AI' : 'Bảo mật & Chống AI' },
                  { id: 'backend_dataflow', x: 360, y: 256, label: isEn ? 'Backend & Dataflow' : 'Backend & Dữ liệu' },
                  { id: 'automation_ops', x: 224, y: 312, label: isEn ? 'Automation 24/7' : 'Tự động hóa' },
                  { id: 'cost_ownership', x: 344, y: 332, label: isEn ? 'Cost Efficiency' : 'Tiết kiệm chi phí' },
                ].map((node) => {
                  const isSelected = activeId === node.id;
                  return (
                    <g
                      key={node.id}
                      className="cursor-pointer"
                      onClick={() => setActiveId(node.id)}
                    >
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={isSelected ? 9 : 6.5}
                        fill={isSelected ? '#C8102E' : '#38BDF8'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <rect
                        x={node.x - 62}
                        y={node.y + 12}
                        width="124"
                        height="22"
                        rx="6"
                        fill={isSelected ? '#C8102E' : '#0B192C'}
                        fillOpacity={isSelected ? '0.96' : '0.84'}
                        stroke={isSelected ? '#FCA5A5' : '#38BDF8'}
                        strokeOpacity={isSelected ? '0.9' : '0.4'}
                      />
                      <text
                        x={node.x}
                        y={node.y + 26.5}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="10.5"
                        fontWeight="700"
                      >
                        {node.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Compact Layer Switcher Buttons (Easy Tap on Mobile) */}
            <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ICEBERG_LAYERS.map((layer) => {
                const Icon = layer.icon;
                const isSelected = layer.id === activeLayer.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setActiveId(layer.id)}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-all ${
                      isSelected
                        ? layer.zone === 'above'
                          ? 'border-[#0B192C] bg-[#0B192C] text-white'
                          : 'border-[#C8102E] bg-[#C8102E] text-white'
                        : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{isEn ? layer.shortEn : layer.shortVi}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Deep-Dive Architecture Inspector + Trust Commitment */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="inline-flex items-center gap-2">
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                      activeLayer.zone === 'above'
                        ? 'bg-sky-50 text-sky-700 border border-sky-200'
                        : 'bg-[#0B192C] text-white'
                    }`}
                  >
                    <ActiveIcon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {activeLayer.zone === 'above'
                      ? isEn
                        ? 'ABOVE WATER · 3/10'
                        : 'PHẦN NỔI · 3/10 GIÁ TRỊ'
                      : isEn
                        ? 'SUBMERGED CORE · PART OF 7/10'
                        : 'PHẦN CHÌM · TRỌNG TÂM 7/10'}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[#C8102E]">
                  {activeLayer.weight}
                </span>
              </div>

              <h3 className="mt-4 font-display text-lg font-extrabold text-[#0B192C] sm:text-xl">
                {isEn ? activeLayer.titleEn : activeLayer.titleVi}
              </h3>

              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                {isEn ? activeLayer.summaryEn : activeLayer.summaryVi}
              </p>

              {/* Measurable Impact Strip */}
              <div className="mt-4 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {isEn ? 'Business Impact' : 'Giá trị thực tế cho doanh nghiệp'}
                </p>
                <p className="mt-1 text-sm font-bold text-[#0B192C]">
                  {isEn ? activeLayer.impactEn : activeLayer.impactVi}
                </p>
              </div>

              {/* Technical Commitments List */}
              <ul className="mt-4 space-y-2.5">
                {(isEn ? activeLayer.bulletsEn : activeLayer.bulletsVi).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Consultant's Heart & Vision Commitment Card bridging into the Form */}
            <div className="rounded-2xl border border-[#0B192C]/15 bg-[#0B192C] p-5 sm:p-6 text-white">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky-300">
                {isEn
                  ? 'WHY CLIENTS TRUST OUR PROCESS'
                  : 'TÂM & TẦM CỦA NGƯỜI TƯ VẤN KỸ THUẬT TẬN TÂM'}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                {isEn
                  ? 'Every project brief you submit below is reviewed directly by a Fullstack Architect — not just for colors, but for your exact dataflow, security boundaries, automation hooks, and long-term cost efficiency. You receive a live working Demo in 24–48h ($0) to verify both the 3/10 look and the 7/10 engineering.'
                  : 'Mỗi phiếu ý tưởng bạn chia sẻ ngay bên dưới đều được Kiến trúc sư Fullstack đọc kỹ để tư vấn cả 3 phần nổi lẫn 7 phần chìm: từ luồng dữ liệu, bảo mật thông tin khách hàng, chống AI cào dữ liệu đến tự động hóa giúp tiết kiệm nhân công và chi phí vận hành. Bạn được trải nghiệm bản Demo chạy thật sau 24–48h hoàn toàn 0đ.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-300">
                  <span>✓ {isEn ? '0đ Interactive Demo' : 'Nhận Demo chạy thật 0đ'}</span>
                  <span>✓ {isEn ? 'AES-256 PII Guard' : 'Bảo vệ dữ liệu AES-256'}</span>
                  <span>✓ {isEn ? '100% Ownership' : 'Sở hữu độc lập 100%'}</span>
                </div>
                {onStartForm && (
                  <button
                    type="button"
                    onClick={onStartForm}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#C8102E] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#A60D26]"
                  >
                    <span>
                      {isEn
                        ? 'Share Your Idea & Architecture Needs'
                        : 'Chia sẻ ý tưởng nhận tư vấn 3/7 ngay'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
