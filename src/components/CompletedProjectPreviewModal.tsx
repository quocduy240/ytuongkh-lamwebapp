import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Globe,
  Layers,
  Loader2,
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
type MobilePane = 'preview' | 'features';

export function CompletedProjectPreviewModal({
  project,
  onClose,
  onAdoptForBrief,
}: CompletedProjectPreviewModalProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';

  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [mobilePane, setMobilePane] = useState<MobilePane>('preview');
  const [reloadKey, setReloadKey] = useState(0);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [forceTryEmbed, setForceTryEmbed] = useState(false);
  const [activeFeatureId, setActiveFeatureId] = useState<string>('');

  useEffect(() => {
    if (!project) return;
    setViewport('desktop');
    setMobilePane('preview');
    setReloadKey((k) => k + 1);
    setIframeLoaded(false);
    setForceTryEmbed(false);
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

  if (!project) return null;

  const canRenderIframe = project.embedAllowed || forceTryEmbed;
  const frameWidthClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full rounded-[28px] border-[8px] border-[#0B192C] shadow-2xl'
      : viewport === 'tablet'
        ? 'w-[768px] max-w-full rounded-[20px] border-[6px] border-[#0B192C] shadow-2xl'
        : 'w-full rounded-xl border border-slate-300/90 shadow-lg';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/70 backdrop-blur-xs p-2 sm:p-4 lg:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={project.title[lang]}
      onClick={onClose}
    >
      <div
        className="flex h-[94vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Professional Browser Chrome Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-[#FAFBFD] px-3.5 py-2.5 sm:px-5 sm:py-3">
          {/* Left: Brand + Domain URL Pill */}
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
                {project.url}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 shrink-0 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            </div>
          </div>

          {/* Center: Responsive Viewport Switcher (Desktop/Tablet/Mobile) */}
          <div
            role="group"
            aria-label={isEn ? 'Preview viewport' : 'Chọn khung thiết bị'}
            className="hidden md:inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5"
          >
            {(
              [
                { id: 'desktop', icon: Monitor, label: 'Desktop' },
                { id: 'tablet', icon: Tablet, label: 'Tablet' },
                { id: 'mobile', icon: Smartphone, label: 'Mobile' },
              ] as const
            ).map((vp) => {
              const Icon = vp.icon;
              const active = viewport === vp.id;
              return (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => setViewport(vp.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#0B192C] text-white'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{vp.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right: Reload + Open Live + Close */}
          <div className="flex items-center gap-1.5 shrink-0">
            {canRenderIframe && (
              <button
                type="button"
                onClick={() => {
                  setIframeLoaded(false);
                  setReloadKey((k) => k + 1);
                }}
                aria-label={isEn ? 'Reload preview' : 'Tải lại khung xem'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            )}

            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
              <span className="hidden sm:inline">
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
            {isEn ? 'Live Product Frame' : 'Xem web trực tiếp'}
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
          {/* LEFT STAGE: Live Embedded Website Frame */}
          <div
            className={`${
              mobilePane === 'preview' ? 'flex' : 'hidden lg:flex'
            } lg:col-span-8 flex-col bg-slate-100/90 min-h-0 overflow-hidden`}
          >
            <div className="flex-1 min-h-0 flex items-center justify-center p-2.5 sm:p-4 overflow-auto">
              {canRenderIframe ? (
                <div
                  className={`relative h-full bg-white overflow-hidden transition-all duration-300 ${frameWidthClass}`}
                >
                  {!iframeLoaded && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-white/95 p-6 text-center">
                      <Loader2 className="h-6 w-6 animate-spin text-[#C8102E]" />
                      <div>
                        <p className="text-sm font-bold text-[#0B192C]">
                          {isEn
                            ? `Loading live product ${project.domain}...`
                            : `Đang tải sản phẩm thực tế ${project.domain}...`}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {isEn
                            ? 'You can interact directly inside this frame or open it in a full tab.'
                            : 'Bạn có thể cuộn, bấm trải nghiệm ngay trong khung hoặc mở tab mới bất cứ lúc nào.'}
                        </p>
                      </div>
                    </div>
                  )}
                  <iframe
                    key={`${project.id}-${reloadKey}`}
                    src={project.url}
                    title={project.title[lang]}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    referrerPolicy="no-referrer"
                    onLoad={() => setIframeLoaded(true)}
                    className="h-full w-full border-0 bg-white"
                  />
                </div>
              ) : (
                /* Graceful Fallback when remote site enforces X-Frame-Options / frame-ancestors */
                <div className="max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center shadow-sm space-y-4">
                  <div
                    className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: project.themeColor }}
                  >
                    <Globe className="h-6 w-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-[#0B192C]">
                      {project.title[lang]}
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {isEn
                        ? `${project.domain} enforces strict frame-protection security headers (X-Frame-Options/CSP) to protect logged-in users. Open the live site directly or inspect all features on the right.`
                        : `Trang ${project.domain} đang bật lớp bảo mật chống nhúng khung (X-Frame-Options / CSP) để bảo vệ phiên người dùng. Bạn có thể mở trực tiếp trang đang chạy thật hoặc xem phân tích chi tiết các tính năng bên cạnh.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                    <a
                      href={project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#0B192C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#162944] transition-colors"
                    >
                      <span>{isEn ? 'Open Live Product' : 'Mở Website chạy thật'}</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setForceTryEmbed(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
                    >
                      <span>{isEn ? 'Try Inline Preview' : 'Thử nhúng trực tiếp'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Subtle Helper Strip below frame */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-white px-4 py-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>
                  {isEn
                    ? 'Production website live on HTTPS · Interactive preview frame'
                    : 'Website đang vận hành thực tế trên HTTPS · Khung xem trực quan đa thiết bị'}
                </span>
              </span>
              <a
                href={project.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#C8102E] hover:underline whitespace-nowrap"
              >
                {isEn ? 'Open full window →' : 'Nếu khung bị chặn, mở tab mới →'}
              </a>
            </div>
          </div>

          {/* RIGHT INSPECTOR: Structured Feature Breakdown & 1-Click Brief Adoption */}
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
                              0{index + 1}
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
        </div>
      </div>
    </div>
  );
}
