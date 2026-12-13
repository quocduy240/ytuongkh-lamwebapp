import { lazy, Suspense, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ExternalLink,
  Eye,
  Globe,
  Layers,
  MonitorSmartphone,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { DEFAULT_COMPLETED_PROJECTS } from '../edge/portfolioScraperEngine';
import type { CompletedWebProject } from '../types/ideaForm';

const CompletedProjectPreviewModal = lazy(() =>
  import('./CompletedProjectPreviewModal').then((m) => ({
    default: m.CompletedProjectPreviewModal,
  }))
);

interface CompletedProjectsSectionProps {
  onAdoptProjectForBrief: (project: CompletedWebProject) => void;
}

export function CompletedProjectsSection({
  onAdoptProjectForBrief,
}: CompletedProjectsSectionProps) {
  const { lang, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const [inspectingProject, setInspectingProject] = useState<CompletedWebProject | null>(null);

  const publishedProjects = useMemo(() => {
    const source =
      Array.isArray(siteSettings.completedProjects) && siteSettings.completedProjects.length > 0
        ? siteSettings.completedProjects
        : DEFAULT_COMPLETED_PROJECTS;
    return source
      .filter((p) => p.status === 'published')
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }, [siteSettings.completedProjects]);

  if (publishedProjects.length === 0) return null;

  return (
    <section
      id="du-an-da-lam"
      aria-label={isEn ? 'Completed Live Web Projects' : 'Các dự án web đã làm'}
      className="mx-auto max-w-6xl px-3.5 py-12 sm:px-6 sm:py-16 lg:px-8 scroll-mt-16 sm:scroll-mt-20"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#C8102E]">
            <MonitorSmartphone className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isEn ? 'Live Production Portfolio' : 'Sản phẩm đang vận hành thực tế'}
            </span>
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B192C]">
            {isEn ? 'Completed Web & Webapp Projects' : 'Các Dự Án Web Đã Làm'}
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            {isEn
              ? 'Click any live website below to explore it directly inside our interactive Desktop / Mobile inspection frame with a clear breakdown of its real production features.'
              : 'Bấm vào từng dự án đang chạy thật dưới đây để mở xem trực tiếp trong khung đa thiết bị (Máy tính · Máy tính bảng · Điện thoại) kèm phần giải thích chi tiết từng tính năng thực tế.'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 shrink-0">
          <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
          <span className="tabular-nums">
            {publishedProjects.length}{' '}
            {isEn ? 'live production sites' : 'sản phẩm thực tế đang chạy'}
          </span>
        </div>
      </div>

      {/* Responsive Showcase Grid */}
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {publishedProjects.map((project, idx) => (
          <article
            key={project.id}
            className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:border-[#0B192C]/40 hover:shadow-lg"
          >
            {/* Interactive Miniature Browser Stage (Click opens Professional Frame) */}
            <button
              type="button"
              onClick={() => setInspectingProject(project)}
              className="relative block w-full text-left focus:outline-none"
            >
              {/* Browser Window Top Bar */}
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 bg-[#FAFBFD] px-3.5 py-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="h-2 w-2 rounded-full bg-slate-300 group-hover:bg-rose-400 transition-colors" />
                  <span className="h-2 w-2 rounded-full bg-slate-300 group-hover:bg-amber-400 transition-colors" />
                  <span className="h-2 w-2 rounded-full bg-slate-300 group-hover:bg-emerald-400 transition-colors" />
                  <span className="ml-1.5 truncate font-mono text-[11px] font-medium text-slate-600">
                    {project.domain}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-emerald-700 shrink-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  LIVE
                </span>
              </div>

              {/* Curated Visual Product Preview Header */}
              <div
                className="relative aspect-[16/10] w-full overflow-hidden p-5 flex flex-col justify-between text-white"
                style={{
                  background: `linear-gradient(135deg, ${project.themeColor} 0%, #0B192C 100%)`,
                }}
              >
                {/* Subtle Architectural Grid Overlay */}
                <div
                  className="pointer-events-none absolute inset-0 opacity-15"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                  }}
                />

                {/* Top row inside stage */}
                <div className="relative z-10 flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-white/15 backdrop-blur-xs px-2.5 py-1 text-[11px] font-semibold leading-snug text-white">
                    {project.faviconUrl ? (
                      <img
                        src={project.faviconUrl}
                        alt=""
                        width={14}
                        height={14}
                        loading="lazy"
                        decoding="async"
                        className="h-3.5 w-3.5 shrink-0 rounded-xs bg-white/90 p-0.5 object-contain"
                      />
                    ) : (
                      <Globe className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="whitespace-normal">{project.category[lang]}</span>
                  </span>

                  <span className="shrink-0 font-mono text-[11px] font-semibold text-white/70 tabular-nums">
                    0{idx + 1}
                  </span>
                </div>

                {/* Center Product Identity */}
                <div className="relative z-10 space-y-1.5">
                  <h3 className="font-display text-lg sm:text-xl font-extrabold leading-tight tracking-tight text-white">
                    {project.title[lang]}
                  </h3>
                  <p className="text-xs leading-relaxed text-white/85 line-clamp-2">
                    {project.tagline[lang]}
                  </p>
                </div>

                {/* Hover / Tap Cue */}
                <div className="relative z-10 flex items-center justify-between pt-2 border-t border-white/15 text-[11px] font-semibold text-white/95">
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'Open interactive product frame'
                        : 'Bấm mở khung xem & phân tích tính năng'}
                    </span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </button>

            {/* Card Body: Feature Highlights & Architecture */}
            <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
              <div className="space-y-3.5">
                <p className="text-xs leading-relaxed text-slate-600 line-clamp-3">
                  {project.summary[lang]}
                </p>

                {/* Top 3 Real Product Features */}
                {project.features.length > 0 && (
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <Layers className="h-3 w-3 text-[#C8102E]" aria-hidden="true" />
                      <span>
                        {isEn ? 'Highlighted Features' : 'Tính năng thực tế nổi bật'}
                      </span>
                    </p>
                    <ul className="space-y-1.5">
                      {project.features.slice(0, 3).map((feat) => (
                        <li
                          key={feat.id}
                          className="flex items-start gap-2 text-xs text-[#0B192C]"
                        >
                          <Check
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 stroke-[2.5]"
                            aria-hidden="true"
                          />
                          <span className="leading-snug">{feat.title[lang]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Card Footer Actions */}
              <div className="flex items-center gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setInspectingProject(project)}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0B192C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#162944] transition-colors"
                >
                  <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{isEn ? 'Inspect Live' : 'Xem & Phân tích'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onAdoptProjectForBrief(project)}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#C8102E] hover:text-[#C8102E] transition-colors whitespace-nowrap"
                >
                  {isEn ? 'Build Similar' : 'Làm tương tự'}
                </button>

                <a
                  href={project.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={
                    isEn ? `Open ${project.domain} in new tab` : `Mở ${project.domain} ở tab mới`
                  }
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Professional Interactive Preview Frame Modal (lazy-loaded on click) */}
      {inspectingProject && (
        <Suspense fallback={null}>
          <CompletedProjectPreviewModal
            project={inspectingProject}
            onClose={() => setInspectingProject(null)}
            onAdoptForBrief={(proj) => {
              setInspectingProject(null);
              onAdoptProjectForBrief(proj);
            }}
          />
        </Suspense>
      )}
    </section>
  );
}
