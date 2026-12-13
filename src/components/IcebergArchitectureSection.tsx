import { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  Layers,
  Lock,
  PiggyBank,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Workflow,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { DEFAULT_FRONTEND_CMS_CONFIG } from '../data/frontendCmsDefaults';
import type { FrontendIcebergLayerConfig } from '../types/ideaForm';

interface IcebergLayer extends FrontendIcebergLayerConfig {
  icon: LucideIcon;
}

const ICEBERG_ICON_MAP: Record<FrontendIcebergLayerConfig['iconKey'], LucideIcon> = {
  layers: Layers,
  workflow: Workflow,
  cpu: Cpu,
  shield: ShieldAlert,
  database: Database,
  sparkles: Sparkles,
  piggybank: PiggyBank,
};
interface IcebergArchitectureSectionProps {
  onStartForm?: () => void;
}

export function IcebergArchitectureSection({ onStartForm }: IcebergArchitectureSectionProps) {
  const { lang, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const cms = siteSettings.frontendCms || DEFAULT_FRONTEND_CMS_CONFIG;
  const header = cms.icebergHeader || DEFAULT_FRONTEND_CMS_CONFIG.icebergHeader;
  const rawLayers =
    cms.icebergLayers && cms.icebergLayers.length > 0
      ? cms.icebergLayers
      : DEFAULT_FRONTEND_CMS_CONFIG.icebergLayers;
  const layers: IcebergLayer[] = rawLayers.map((l) => ({
    ...l,
    icon: ICEBERG_ICON_MAP[l.iconKey] || Layers,
  }));

  const [activeId, setActiveId] = useState<string>('security_anti_ai');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const activeLayer = layers.find((l) => l.id === activeId) || layers[0];
  const ActiveIcon = activeLayer.icon;

  const plainBenefits = [
    {
      id: 'speed',
      icon: Smartphone,
      titleVi: 'Trang mở nhanh trên điện thoại',
      titleEn: 'Opens fast on every smartphone',
      descVi: 'Tải mượt trên cả mạng 4G, khách bấm vào xem ngay không phải chờ lâu.',
      descEn: 'Loads smoothly even on mobile 4G so visitors stay instead of bouncing.',
    },
    {
      id: 'security',
      icon: ShieldCheck,
      titleVi: 'Dữ liệu khách hàng được mã hóa, không lộ ra ngoài',
      titleEn: 'Customer data is encrypted and kept private',
      descVi: 'Số điện thoại, đơn hàng và danh sách khách của riêng bạn, được bảo vệ nhiều lớp.',
      descEn: 'Your leads, phone numbers, and orders stay strictly protected and private.',
    },
    {
      id: 'automation',
      icon: BellRing,
      titleVi: 'Tự động nhận đơn, nhắc lịch, báo về Zalo',
      titleEn: 'Automatically captures orders, reminds bookings, and notifies Zalo',
      descVi: 'Có khách đặt hẹn hay gửi yêu cầu là báo ngay về điện thoại, không bỏ sót đơn.',
      descEn: 'Instant notifications whenever a client books or inquiries — zero missed leads.',
    },
  ];

  return (
    <section
      id="tang-bang-3-7"
      aria-labelledby="iceberg-heading"
      className="relative overflow-hidden border-t border-slate-200 bg-[#F8FAFC] py-12 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-3.5 sm:px-6 lg:px-8">
        {/* Section Header + Plain-Language 3 Benefits Summary */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#C8102E]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Built to run reliably every day'
                  : 'Vận hành bền bỉ phía sau giao diện'}
              </span>
            </div>
            <h2
              id="iceberg-heading"
              className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl text-balance"
            >
              {isEn ? header.headingEn : header.headingVi}
            </h2>
            {isExpanded && (
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                {isEn ? header.subtitleEn : header.subtitleVi}
              </p>
            )}
          </div>

          <button
            type="button"
            aria-expanded={isExpanded}
            aria-controls="iceberg-technical-workbench"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0B192C] transition-colors hover:border-[#0B192C] hover:bg-[#0B192C] hover:text-white md:self-auto whitespace-nowrap"
          >
            <span>
              {isExpanded
                ? isEn
                  ? 'Hide technical details'
                  : 'Thu gọn chi tiết kỹ thuật'
                : isEn
                  ? 'View technical details'
                  : 'Xem chi tiết kỹ thuật'}
            </span>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Always-Visible 3 Plain-Language Benefits */}
        <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3 sm:gap-4">
          {plainBenefits.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <div
                key={benefit.id}
                className="flex items-start gap-3.5 rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B192C]/[0.05] text-[#0B192C]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold leading-snug text-[#0B192C]">
                    {isEn ? benefit.titleEn : benefit.titleVi}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {isEn ? benefit.descEn : benefit.descVi}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Expandable Main 2-Column Interactive Iceberg Workbench (All Original Content Preserved) */}
        {isExpanded && (
        <div
          id="iceberg-technical-workbench"
          className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
        >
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

            {/* Compact Layer Switcher Buttons (Easy Tap on Mobile, Zero Text Clipping) */}
            <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {layers.map((layer) => {
                const Icon = layer.icon;
                const isSelected = layer.id === activeLayer.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setActiveId(layer.id)}
                    className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold leading-snug transition-all ${
                      isSelected
                        ? layer.zone === 'above'
                          ? 'border-[#0B192C] bg-[#0B192C] text-white'
                          : 'border-[#C8102E] bg-[#C8102E] text-white'
                        : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="whitespace-normal leading-snug">
                      {isEn ? layer.shortEn : layer.shortVi}
                    </span>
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
                {isEn ? header.trustTitleEn : header.trustTitleVi}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                {isEn ? header.trustBodyEn : header.trustBodyVi}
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
        )}
      </div>
    </section>
  );
}
