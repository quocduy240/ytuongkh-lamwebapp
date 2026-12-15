import { lazy, Suspense } from 'react';
import { useAppContext } from '../context/AppContext';
import type { DemoTemplateDefinition, DemoTemplateId } from '../types/demoSandbox';
import type { SolutionNeedId } from './HeroSection';
import { ViewportDeferredSection } from './ViewportDeferredSection';

const AgencyExpertiseShowcase = lazy(() =>
  import('./AgencyExpertiseShowcase').then((mod) => ({ default: mod.AgencyExpertiseShowcase }))
);
const InteractiveShowcaseGallery = lazy(() =>
  import('./demos/InteractiveShowcaseGallery').then((mod) => ({
    default: mod.InteractiveShowcaseGallery,
  }))
);

interface MetricStripAndProcessProps {
  onOpenTemplate: (templateId: DemoTemplateId) => void;
  onOpenDemoPack?: (slug: string) => void;
  onSelectTemplateForBrief: (template: DemoTemplateDefinition) => void;
  onCopyTemplateLink: (templateId: DemoTemplateId) => void;
  onStartForm?: () => void;
  onSelectSolutionNeed?: (needId: SolutionNeedId) => void;
}

export function MetricStripAndProcess({
  onOpenTemplate,
  onOpenDemoPack,
  onSelectTemplateForBrief,
  onCopyTemplateLink,
  onStartForm,
  onSelectSolutionNeed,
}: MetricStripAndProcessProps) {
  const { lang, t, siteSettings } = useAppContext();
  const isEn = lang === 'en';

  const cms = siteSettings.frontendCms;
  const vis = cms?.sectionVisibility;
  const liveMetrics =
    cms?.metrics && cms.metrics.length > 0
      ? cms.metrics.map((m) => ({
          id: m.id,
          value: m.value,
          label: isEn ? m.labelEn || m.labelVi : m.labelVi || m.labelEn,
          detail: isEn ? m.detailEn || m.detailVi : m.detailVi || m.detailEn,
        }))
      : t.metricsAndProcess.metrics.map((m, i) => ({ ...m, id: `m-${i}` }));

  return (
    <div className="no-print">
      {/* 4-Column Quantitative Commitment Strip (Crisp 2x2 on Smartphone, 4x1 on Desktop) */}
      {vis?.showMetricsStrip !== false && liveMetrics.length > 0 && (
        <section
          id="thong-ke"
          aria-label={t.nav.process}
          className="mx-auto mt-10 sm:mt-14 max-w-6xl px-3.5 sm:px-6 lg:px-8"
        >
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
            {liveMetrics.map((item, idx) => (
              <div key={item.id} className="bg-white p-4 sm:p-6">
                <p
                  className={`font-display text-xl font-extrabold tracking-tight sm:text-3xl tabular-nums ${
                    idx === 0 ? 'text-[#C8102E]' : 'text-[#0B192C]'
                  }`}
                >
                  {item.value}
                </p>
                <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm font-semibold text-[#0B192C] leading-snug">
                  {item.label}
                </p>
                <p className="mt-1 text-[11px] sm:text-xs leading-relaxed text-slate-500">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Live Interactive 15-Template Showcase Gallery (Lazy + Deferred near viewport) */}
      {siteSettings.enableDemoShowcase && vis?.showDemoGallery !== false && (
        <ViewportDeferredSection minHeight={680} anchorIds={['kho-mau', 'mau-demo']}>
          <Suspense fallback={<div style={{ minHeight: '680px' }} aria-hidden="true" />}>
            <InteractiveShowcaseGallery
              onOpenTemplate={onOpenTemplate}
              onOpenDemoPack={onOpenDemoPack}
              onSelectTemplateForBrief={onSelectTemplateForBrief}
              onCopyTemplateLink={onCopyTemplateLink}
            />
          </Suspense>
        </ViewportDeferredSection>
      )}

      {/* 3 Core Solutions + 6-Stage Fullstack/DevOps Architecture + 4 Expert Slides + 4 Articles */}
      {vis?.showExpertiseShowcase !== false && (
        <ViewportDeferredSection minHeight={820} anchorIds={['quy-trinh', 'chuyen-mon', 'kien-thuc']}>
          <Suspense fallback={<div style={{ minHeight: '820px' }} aria-hidden="true" />}>
            <AgencyExpertiseShowcase
              onStartForm={onStartForm}
              onSelectSolutionNeed={onSelectSolutionNeed}
            />
          </Suspense>
        </ViewportDeferredSection>
      )}
    </div>
  );
}
