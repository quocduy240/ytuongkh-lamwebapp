import { useCallback, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MoveHorizontal,
  ShieldCheck,
  Smartphone,
  Zap,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export interface BeforeAfterComparisonData {
  beforeLabel?: string;
  afterLabel?: string;
  beforeSpeed?: string;
  afterSpeed?: string;
  beforeMobileScore?: string;
  afterMobileScore?: string;
  beforeNotes?: string[];
  afterNotes?: string[];
}

interface BeforeAfterSliderProps {
  compact?: boolean;
  data?: BeforeAfterComparisonData;
  onActionClick?: () => void;
}

export function BeforeAfterSlider({
  compact = false,
  data,
  onActionClick,
}: BeforeAfterSliderProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';
  const [positionPct, setPositionPct] = useState(52);
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPositionPct(Math.max(8, Math.min(92, Math.round(pct))));
  }, []);

  const beforeLabel =
    data?.beforeLabel || (isEn ? 'BEFORE · Outdated Website' : 'TRƯỚC · Website cũ / Mẫu đại trà');
  const afterLabel =
    data?.afterLabel ||
    (isEn ? 'AFTER · Cloudflare Edge Fullstack' : 'SAU · Kiến trúc Fullstack Cloudflare Edge');

  const beforeBullets =
    data?.beforeNotes ||
    (isEn
      ? [
          'Slow 5.4s load on 4G — 53% mobile visitors bounce',
          'Broken smartphone spacing, tiny buttons & cluttered popups',
          'Manual Excel tracking, no PII encryption or anti-bot guard',
        ]
      : [
          'Tải chậm 5.4 giây trên 4G — khách thoát ngay trước khi thấy sản phẩm',
          'Vỡ khung trên điện thoại, chữ nhỏ khó bấm, giao diện cũ kỹ thiếu tin cậy',
          'Quản trị phức tạp, không lưu CRM, không mã hóa dữ liệu hay chống spam/bot',
        ]);

  const afterBullets =
    data?.afterNotes ||
    (isEn
      ? [
          'Sub-0.8s load via Cloudflare Edge CDN + R2 WebP/JPEG',
          'Crisp mobile-first thumb navigation & 1-tap Zalo/VietQR CTA',
          'Unified Backend Admin, AES-256 PII shield & automated CRM sync',
        ]
      : [
          'Mở trang 0.7 giây trên 4G nhờ hạ tầng Cloudflare Edge + nén ảnh R2',
          'Chuẩn smartphone 1 chạm: bố cục sáng rõ, đặt lịch & nhận báo giá ngay',
          'Backend chủ động cập nhật, mã hóa PII AES-256 & tự động hóa CRM/Zalo',
        ]);

  return (
    <section
      aria-label={isEn ? 'Before and After Upgrade Comparison' : 'So sánh Trước và Sau nâng cấp'}
      className={compact ? '' : 'border-t border-slate-200 bg-white py-12 sm:py-16'}
    >
      <div className={compact ? '' : 'mx-auto max-w-6xl px-4 sm:px-6 lg:px-8'}>
        {!compact && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C8102E]">
                {isEn ? 'LIVE UPGRADE PROOF' : 'KIỂM CHỨNG HIỆU QUẢ NÂNG CẤP WEBSITE CŨ'}
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl">
                {isEn
                  ? 'Drag the slider to compare Legacy Web vs Modern Edge Architecture'
                  : 'Kéo thanh trượt để so sánh Website cũ và Bản nâng cấp Fullstack'}
              </h2>
            </div>
            {onActionClick && (
              <button
                type="button"
                onClick={onActionClick}
                className="inline-flex shrink-0 items-center gap-2 self-start sm:self-auto rounded-lg border border-[#0B192C] bg-[#0B192C] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#162D4A]"
              >
                <span>{isEn ? 'Upgrade My Website' : 'Yêu cầu nâng cấp Web cũ ngay'}</span>
              </button>
            )}
          </div>
        )}

        {/* Interactive Split Comparison Viewport */}
        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label={
            isEn
              ? 'Drag to compare before and after website upgrade'
              : 'Kéo để so sánh giao diện và hiệu năng trước và sau nâng cấp'
          }
          aria-valuemin={8}
          aria-valuemax={92}
          aria-valuenow={positionPct}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setPositionPct((p) => Math.max(8, p - 5));
            if (e.key === 'ArrowRight') setPositionPct((p) => Math.min(92, p + 5));
          }}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) updateFromClientX(e.clientX);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          className="relative h-[320px] sm:h-[340px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 select-none touch-none cursor-ew-resize"
        >
          {/* UNDERLAY: AFTER (Modern Cloudflare Edge Build) */}
          <div className="absolute inset-0 bg-white p-4 sm:p-7 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-600 text-white shrink-0">
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="truncate text-xs font-bold text-[#0B192C]">{afterLabel}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] font-bold">
                <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 border border-emerald-200">
                  {data?.afterSpeed || '0.7s LCP'}
                </span>
                <span className="hidden sm:inline rounded bg-sky-50 px-2 py-0.5 text-sky-700 border border-sky-200">
                  {data?.afterMobileScore || '98/100 Mobile'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 my-auto py-3">
              <div className="sm:col-span-7 space-y-2.5">
                <p className="font-display text-base sm:text-xl font-extrabold text-[#0B192C] leading-snug">
                  {isEn
                    ? 'Crisp Conversion UI + Automated Backend Operations'
                    : 'Giao diện Sáng rõ + Vận hành Tự động & Bảo mật Đa tầng'}
                </p>
                <ul className="space-y-1.5">
                  {afterBullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="hidden sm:flex sm:col-span-5 flex-col justify-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Smartphone className="h-3.5 w-3.5 text-[#0B192C]" /> Mobile UX
                  </span>
                  <span className="font-mono font-bold text-emerald-700">98/100</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full w-[98%] rounded-full bg-emerald-600" />
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#0B192C]" /> Edge Security
                  </span>
                  <span className="font-mono font-bold text-sky-700">AES-256 + WAF</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full w-full rounded-full bg-sky-600" />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
              <span>Cloudflare Workers · D1 · R2 · Zero-Downtime SSL</span>
              <span className="font-semibold text-emerald-700">
                {isEn ? 'Ready to Scale' : 'Sẵn sàng mở rộng'}
              </span>
            </div>
          </div>

          {/* OVERLAY: BEFORE (Legacy Website — clipped by positionPct) */}
          <div
            className="absolute inset-0 bg-[#F1F5F9] p-4 sm:p-7 flex flex-col justify-between"
            style={{ clipPath: `inset(0 ${100 - positionPct}% 0 0)` }}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-300/80 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-rose-600 text-white shrink-0">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="truncate text-xs font-bold text-slate-700">{beforeLabel}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] font-bold">
                <span className="rounded bg-rose-100 px-2 py-0.5 text-rose-700 border border-rose-200">
                  {data?.beforeSpeed || '5.4s LCP'}
                </span>
                <span className="hidden sm:inline rounded bg-amber-100 px-2 py-0.5 text-amber-800 border border-amber-200">
                  {data?.beforeMobileScore || '41/100 Mobile'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 my-auto py-3">
              <div className="sm:col-span-7 space-y-2.5">
                <p className="font-display text-base sm:text-xl font-bold text-slate-600 leading-snug line-through decoration-rose-400/70">
                  {isEn
                    ? 'Heavy Legacy Theme · Manual Admin · Security Gaps'
                    : 'Giao diện Cũ nặng nề · Quản trị Thủ công · Rủi ro Bảo mật'}
                </p>
                <ul className="space-y-1.5">
                  {beforeBullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-600">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="hidden sm:flex sm:col-span-5 flex-col justify-center gap-2 rounded-xl border border-slate-300 bg-slate-200/70 p-3.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Mobile UX</span>
                  <span className="font-mono font-bold text-rose-700">41/100</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-300 overflow-hidden">
                  <div className="h-full w-[41%] rounded-full bg-rose-500" />
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Security / Anti-Bot</span>
                  <span className="font-mono font-bold text-amber-700">Cơ bản / Thiếu</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-300 overflow-hidden">
                  <div className="h-full w-[28%] rounded-full bg-amber-500" />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-300/80 pt-2.5 text-[11px] text-slate-500">
              <span>Shared Hosting · Plugin xung đột · Không đồng bộ CRM</span>
              <span className="font-semibold text-rose-700">
                {isEn ? 'High Bounce Risk' : 'Mất khách trên di động'}
              </span>
            </div>
          </div>

          {/* Vertical Drag Divider & Handle */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#0B192C]"
            style={{ left: `${positionPct}%` }}
          >
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-[#0B192C] text-white shadow-lg">
              <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Quick Preset Toggle Buttons for Touch Convenience */}
        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
          <button
            type="button"
            onClick={() => setPositionPct(85)}
            className="font-semibold hover:text-[#0B192C] transition-colors"
          >
            ← {isEn ? 'Inspect Before' : 'Xem rõ Trước nâng cấp'}
          </button>
          <span className="font-mono">{positionPct}%</span>
          <button
            type="button"
            onClick={() => setPositionPct(15)}
            className="font-semibold hover:text-[#0B192C] transition-colors"
          >
            {isEn ? 'Inspect After' : 'Xem rõ Sau nâng cấp'} →
          </button>
        </div>
      </div>
    </section>
  );
}
