import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import type { CompletedWebProject } from '../types/ideaForm';

interface CompletedProjectPreviewModalProps {
  project: CompletedWebProject | null;
  onClose: () => void;
  onAdoptForBrief: (project: CompletedWebProject) => void;
}

type PreviewViewport = 'desktop' | 'tablet' | 'mobile';
type PreviewRenderMode = 'direct' | 'proxy';
type MobilePane = 'preview' | 'features';

function normalizePreviewUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function CompletedProjectPreviewModal({
  project,
  onClose,
  onAdoptForBrief,
}: CompletedProjectPreviewModalProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';

  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [renderMode, setRenderMode] = useState<PreviewRenderMode>('direct');
  const [expandStage, setExpandStage] = useState(false);
  const [mobilePane, setMobilePane] = useState<MobilePane>('preview');
  const [reloadKey, setReloadKey] = useState(0);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const [activeFeatureId, setActiveFeatureId] = useState<string>('');
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 920,
    height: 640,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!project) return;
    setViewport('desktop');
    setRenderMode(project.embedAllowed === false ? 'proxy' : 'direct');
    setExpandStage(false);
    setMobilePane('preview');
    setReloadKey((k) => k + 1);
    setIframeLoaded(false);
    setLoadTimedOut(false);
    setActiveFeatureId(project.features[0]?.id || '');

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [project, onClose]);

  // Measure live stage dimensions so Desktop (1280px), Tablet (768px) & Mobile (390px) scale accurately
  useEffect(() => {
    if (!project) return;
    const node = stageRef.current;
    if (!node) return;

    const updateSize = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(node);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [project, expandStage, mobilePane]);

  // Watchdog: never leave the blocking spinner overlay stuck forever if remote iframe is slow/blocked
  useEffect(() => {
    if (!project || iframeLoaded) return;
    setLoadTimedOut(false);
    const timer = window.setTimeout(() => {
      setLoadTimedOut(true);
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [project, iframeLoaded, reloadKey, renderMode]);

  const normalizedUrl = useMemo(
    () => (project ? normalizePreviewUrl(project.url) : ''),
    [project]
  );

  const iframeSrc = useMemo(() => {
    if (!normalizedUrl) return '';
    if (renderMode === 'proxy') {
      return `/api/edge/portfolio-live-preview?url=${encodeURIComponent(normalizedUrl)}`;
    }
    return normalizedUrl;
  }, [normalizedUrl, renderMode]);

  // Compute authentic target viewport + scale factor
  const frameGeometry = useMemo(() => {
    const availW = Math.max(280, stageSize.width - 24);
    const availH = Math.max(320, stageSize.height - 24);

    if (viewport === 'desktop') {
      const targetW = 1280;
      const scale = Math.min(1, Math.max(0.32, availW / targetW));
      const targetH = Math.max(720, Math.floor((availH - 28) / scale));
      return {
        targetW,
        targetH,
        scale,
        scaledW: Math.round(targetW * scale),
        scaledH: Math.round(targetH * scale),
        scalePercent: Math.round(scale * 100),
      };
    }

    if (viewport === 'tablet') {
      const targetW = 768;
      const targetH = 1024;
      const chromePadW = 16;
      const chromePadH = 38;
      const scale = Math.min(
        1,
        Math.max(0.32, (availW - chromePadW) / targetW, 0),
        Math.max(0.32, (availH - chromePadH) / targetH)
      );
      return {
        targetW,
        targetH,
        scale,
        scaledW: Math.round(targetW * scale),
        scaledH: Math.round(targetH * scale),
        scalePercent: Math.round(scale * 100),
      };
    }

    // Mobile iPhone viewport (390 x 844)
    const targetW = 390;
    const targetH = 844;
    const chromePadW = 20;
    const chromePadH = 52;
    const scale = Math.min(
      1,
      Math.max(0.35, (availW - chromePadW) / targetW),
      Math.max(0.35, (availH - chromePadH) / targetH)
    );
    return {
      targetW,
      targetH,
      scale,
      scaledW: Math.round(targetW * scale),
      scaledH: Math.round(targetH * scale),
      scalePercent: Math.round(scale * 100),
    };
  }, [viewport, stageSize.width, stageSize.height]);

  if (!project) return null;

  const handleSwitchMode = (nextMode: PreviewRenderMode) => {
    if (nextMode === renderMode) return;
    setRenderMode(nextMode);
    setIframeLoaded(false);
    setLoadTimedOut(false);
    setReloadKey((k) => k + 1);
  };

  const handleReload = () => {
    setIframeLoaded(false);
    setLoadTimedOut(false);
    setReloadKey((k) => k + 1);
  };

  const iframeSandbox =
    renderMode === 'proxy'
      ? 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation'
      : 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation allow-modals';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/75 backdrop-blur-xs p-2 sm:p-4 lg:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={project.title[lang]}
      onClick={onClose}
    >
      <div
        className="flex h-[94vh] w-full max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Professional Browser Chrome Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#FAFBFD] px-3 py-2.5 sm:px-5 sm:py-3">
          {/* Left: Brand + Domain URL Bar */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 min-w-0 flex-1 max-w-md">
              {project.faviconUrl ? (
                <img
                  src={project.faviconUrl}
                  alt=""
                  className="h-4 w-4 shrink-0 rounded-xs object-contain"
                />
              ) : (
                <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              )}
              <span className="truncate font-mono text-xs font-medium text-[#0B192C]">
                {normalizedUrl || project.url}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 shrink-0 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            </div>
          </div>

          {/* Center: Always-Accessible Responsive Device Switcher (Desktop 1280 / Tablet 768 / Mobile 390) */}
          <div
            role="group"
            aria-label={isEn ? 'Preview device viewport' : 'Chọn thiết bị mô phỏng Live'}
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shrink-0"
          >
            {(
              [
                { id: 'desktop', icon: Monitor, label: 'Desktop', px: '1280' },
                { id: 'tablet', icon: Tablet, label: 'Tablet', px: '768' },
                { id: 'mobile', icon: Smartphone, label: 'Mobile', px: '390' },
              ] as const
            ).map((vp) => {
              const Icon = vp.icon;
              const active = viewport === vp.id;
              return (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => {
                    setViewport(vp.id);
                    setMobilePane('preview');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0B192C] text-white'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{vp.label}</span>
                  <span
                    className={`hidden xl:inline font-mono text-[10px] ${
                      active ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {vp.px}px
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right: Render Mode (Direct / Proxy) + Expand + Reload + Open Live + Close */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              role="group"
              aria-label={isEn ? 'Preview engine mode' : 'Chế độ tải khung xem'}
              className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold"
            >
              <button
                type="button"
                onClick={() => handleSwitchMode('direct')}
                className={`rounded-md px-2 py-1 transition-colors whitespace-nowrap ${
                  renderMode === 'direct'
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {isEn ? 'Direct' : 'Trực tiếp'}
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('proxy')}
                className={`rounded-md px-2 py-1 transition-colors whitespace-nowrap ${
                  renderMode === 'proxy'
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                Proxy
              </button>
            </div>

            <button
              type="button"
              onClick={() => setExpandStage((prev) => !prev)}
              title={
                expandStage
                  ? isEn
                    ? 'Show Feature Inspector'
                    : 'Hiện cột phân tích tính năng'
                  : isEn
                    ? 'Expand Full Preview Stage'
                    : 'Mở rộng toàn khung mô phỏng'
              }
              className="hidden lg:inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors whitespace-nowrap"
            >
              {expandStage ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
              <span className="hidden xl:inline">
                {expandStage ? (isEn ? 'Split View' : 'Hiện chi tiết') : isEn ? 'Full Frame' : 'Toàn khung'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleReload}
              aria-label={isEn ? 'Reload preview' : 'Tải lại khung xem'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            <a
              href={normalizedUrl || project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
              <span className="hidden md:inline">
                {isEn ? 'Open Live Site' : 'Mở trang thật'}
              </span>
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close modal' : 'Đóng khung xem'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-[#C8102E] hover:text-[#C8102E] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Smartphone Sub-Tab Switcher (Live Preview vs. Feature Breakdown) */}
        <div className="flex lg:hidden border-b border-slate-200 bg-white px-3 py-2 gap-2">
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
              mobilePane === 'preview'
                ? 'bg-[#0B192C] text-white'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {isEn ? 'Live Device Simulator' : 'Xem Live đa thiết bị'}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('features')}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
              mobilePane === 'features'
                ? 'bg-[#0B192C] text-white'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {isEn
              ? `Features (${project.features.length})`
              : `Phân tích tính năng (${project.features.length})`}
          </button>
        </div>

        {/* Main Split Inspection Workspace */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* LEFT STAGE: Authentic Scaled Multi-Device Live Website Simulator */}
          <div
            className={`${
              mobilePane === 'preview' ? 'flex' : 'hidden lg:flex'
            } ${
              expandStage ? 'lg:col-span-12' : 'lg:col-span-8'
            } flex-col bg-slate-100 min-h-0 overflow-hidden`}
          >
            <div
              ref={stageRef}
              className="relative flex-1 min-h-0 flex items-center justify-center p-3 overflow-hidden"
            >
              {iframeSrc ? (
                <div
                  className={
                    viewport === 'mobile'
                      ? 'flex flex-col items-center rounded-[34px] border-[8px] border-[#0B192C] bg-[#0B192C] shadow-2xl overflow-hidden transition-all duration-200'
                      : viewport === 'tablet'
                        ? 'flex flex-col items-center rounded-[22px] border-[7px] border-[#0B192C] bg-[#0B192C] shadow-2xl overflow-hidden transition-all duration-200'
                        : 'flex flex-col rounded-xl border border-slate-300 bg-white shadow-lg overflow-hidden transition-all duration-200'
                  }
                >
                  {/* Realistic Device Top Bezel */}
                  {viewport === 'mobile' && (
                    <div
                      className="flex h-6 w-full items-center justify-center bg-[#0B192C]"
                      aria-hidden="true"
                    >
                      <span className="h-1.5 w-16 rounded-full bg-slate-700" />
                    </div>
                  )}
                  {viewport === 'tablet' && (
                    <div
                      className="flex h-4 w-full items-center justify-center bg-[#0B192C]"
                      aria-hidden="true"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-600" />
                    </div>
                  )}
                  {viewport === 'desktop' && (
                    <div className="flex h-7 w-full items-center justify-between border-b border-slate-200 bg-[#F8FAFC] px-3 text-[10.5px] font-mono text-slate-500">
                      <span className="truncate">{project.domain}</span>
                      <span className="shrink-0 tabular-nums">
                        {frameGeometry.targetW}px · {frameGeometry.scalePercent}%
                      </span>
                    </div>
                  )}

                  {/* Scaled Viewport Box containing True-Resolution Live Iframe */}
                  <div
                    className="relative bg-white overflow-hidden"
                    style={{
                      width: `${frameGeometry.scaledW}px`,
                      height: `${frameGeometry.scaledH}px`,
                    }}
                  >
                    {!iframeLoaded && !loadTimedOut && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-white/95 p-6 text-center">
                        <Loader2 className="h-6 w-6 animate-spin text-[#C8102E]" />
                        <div>
                          <p className="text-sm font-bold text-[#0B192C]">
                            {isEn
                              ? `Loading live product ${project.domain}...`
                              : `Đang tải trang thực tế ${project.domain}...`}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {renderMode === 'proxy'
                              ? isEn
                                ? 'Rendering via isolated Edge Preview Proxy...'
                                : 'Đang mô phỏng qua Edge Preview Proxy an toàn...'
                              : isEn
                                ? `Simulating ${viewport} viewport (${frameGeometry.targetW}px)`
                                : `Đang mô phỏng khung ${viewport} chuẩn ${frameGeometry.targetW}px`}
                          </p>
                        </div>
                      </div>
                    )}

                    <iframe
                      key={`${project.id}-${renderMode}-${reloadKey}`}
                      src={iframeSrc}
                      title={`${project.title[lang]} — ${viewport}`}
                      sandbox={iframeSandbox}
                      referrerPolicy="strict-origin-when-cross-origin"
                      onLoad={() => {
                        setIframeLoaded(true);
                        setLoadTimedOut(false);
                      }}
                      style={{
                        width: `${frameGeometry.targetW}px`,
                        height: `${frameGeometry.targetH}px`,
                        transform: `scale(${frameGeometry.scale})`,
                        transformOrigin: 'top left',
                      }}
                      className="block border-0 bg-white"
                    />
                  </div>

                  {/* Mobile Home Indicator Bar */}
                  {viewport === 'mobile' && (
                    <div
                      className="flex h-4 w-full items-center justify-center bg-[#0B192C]"
                      aria-hidden="true"
                    >
                      <span className="h-1 w-20 rounded-full bg-slate-600" />
                    </div>
                  )}
                </div>
              ) : (
                <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center space-y-2">
                  <Globe className="mx-auto h-7 w-7 text-slate-400" />
                  <p className="text-sm font-bold text-[#0B192C]">
                    {isEn ? 'Missing website URL' : 'Dự án chưa có đường dẫn URL hợp lệ'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {isEn
                      ? 'Please enter an HTTPS URL in the project editor to preview live.'
                      : 'Vui lòng nhập đường dẫn HTTPS của website trong mục chỉnh sửa dự án để xem Live.'}
                  </p>
                </div>
              )}
            </div>

            {/* Helper & Quick Recovery Strip below live device stage */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-white px-4 py-2 text-[11px] text-slate-600">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span className="font-mono font-semibold text-[#0B192C] tabular-nums">
                    {viewport.toUpperCase()} {frameGeometry.targetW}×{frameGeometry.targetH}px ({frameGeometry.scalePercent}%)
                  </span>
                </span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-slate-500">
                  {renderMode === 'proxy'
                    ? isEn
                      ? 'Mode: Sandboxed Edge Proxy'
                      : 'Chế độ: Edge Proxy mô phỏng an toàn'
                    : isEn
                      ? 'Mode: Direct Live HTTPS'
                      : 'Chế độ: Nhúng Live HTTPS trực tiếp'}
                </span>
                {loadTimedOut && !iframeLoaded && (
                  <span className="font-semibold text-amber-700">
                    {isEn
                      ? '· Slow response? Try switching Direct ↔ Proxy'
                      : '· Tải chậm hoặc trang chặn iframe? Thử đổi chế độ Proxy'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSwitchMode(renderMode === 'direct' ? 'proxy' : 'direct')}
                  className="font-semibold text-[#0B192C] hover:text-[#C8102E] underline underline-offset-2 whitespace-nowrap"
                >
                  {renderMode === 'direct'
                    ? isEn
                      ? 'Switch to Proxy Mode'
                      : 'Khung trắng? Bật Chế độ Proxy'
                    : isEn
                      ? 'Switch to Direct Live'
                      : 'Chuyển lại Trực tiếp'}
                </button>
                <a
                  href={normalizedUrl || project.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#C8102E] hover:underline whitespace-nowrap"
                >
                  {isEn ? 'Open full tab →' : 'Mở tab mới →'}
                </a>
              </div>
            </div>
          </div>

          {/* RIGHT INSPECTOR: Structured Feature Breakdown & 1-Click Brief Adoption */}
          {!expandStage && (
            <aside
              className={`${
                mobilePane === 'features' ? 'flex' : 'hidden lg:flex'
              } lg:col-span-4 flex-col border-t lg:border-t-0 lg:border-l border-slate-200 bg-white min-h-0`}
            >
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
                {/* Project Identity Summary */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#C8102E]">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: project.themeColor }}
                    />
                    <span>{project.category[lang]}</span>
                  </div>
                  <h2 className="font-display text-lg font-extrabold tracking-tight text-[#0B192C]">
                    {project.title[lang]}
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {project.summary[lang]}
                  </p>
                </div>

                {/* Technical Architecture Strip */}
                {project.techBadges.length > 0 && (
                  <div className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      <Layers className="h-3.5 w-3.5 text-[#0B192C]" />
                      <span>
                        {isEn ? 'Verified Architecture & Standards' : 'Tiêu chuẩn Kỹ thuật triển khai'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {project.techBadges.map((badge) => (
                        <span
                          key={badge}
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-[#0B192C]"
                        >
                          {badge}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Feature-by-Feature Product Breakdown */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {isEn
                      ? 'Key Features Built on This Product'
                      : 'Giải thích Tính năng Thực tế trên Sản phẩm'}
                  </p>

                  <div className="space-y-2.5">
                    {project.features.map((feat, index) => {
                      const isActive = activeFeatureId === feat.id;
                      return (
                        <button
                          key={feat.id}
                          type="button"
                          onClick={() => setActiveFeatureId(feat.id)}
                          className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                            isActive
                              ? 'border-[#0B192C] bg-[#FAFBFD] shadow-xs'
                              : 'border-slate-200/80 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                              <span className="font-mono font-bold text-[#C8102E]">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <span>{feat.areaTag}</span>
                            </span>
                            {feat.highlightMetric && (
                              <span className="font-mono text-[10.5px] font-semibold text-[#0B192C] bg-slate-100 px-1.5 py-0.5 rounded">
                                {feat.highlightMetric}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-xs sm:text-[13px] font-bold text-[#0B192C] leading-snug">
                            {feat.title[lang]}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            {feat.description[lang]}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Sticky Bottom Conversion Action */}
              <div className="border-t border-slate-200 bg-[#FAFBFD] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-[11px] font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {isEn
                      ? '0đ upfront — receive your tailored Demo in 24–48h'
                      : '0đ đến khi có Demo chạy thật sau 24–48 giờ'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onAdoptForBrief(project)}
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#A50D26] transition-colors"
                >
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Build a Similar Website / Webapp'
                      : 'Làm Website / Webapp tương tự mẫu này'}
                  </span>
                </button>
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
