import { lazy, Suspense, useState } from 'react';
import { ChevronDown } from 'lucide-react';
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
  onSelectTemplateForBrief: (template: DemoTemplateDefinition) => void;
  onCopyTemplateLink: (templateId: DemoTemplateId) => void;
  onStartForm?: () => void;
  onSelectSolutionNeed?: (needId: SolutionNeedId) => void;
}

export function MetricStripAndProcess({
  onOpenTemplate,
  onSelectTemplateForBrief,
  onCopyTemplateLink,
  onStartForm,
  onSelectSolutionNeed,
}: MetricStripAndProcessProps) {
  const { lang, t, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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

  const liveFaqs =
    cms?.faqs && cms.faqs.length > 0
      ? cms.faqs.map((f) => ({
          id: f.id,
          q: isEn ? f.qEn || f.qVi : f.qVi || f.qEn,
          a: isEn ? f.aEn || f.aVi : f.aVi || f.aEn,
        }))
      : t.metricsAndProcess.faqs.map((f, i) => ({ ...f, id: `f-${i}` }));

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

      {/* Support / Transparent FAQ Section */}
      {vis?.showFaq !== false && liveFaqs.length > 0 && (
        <section
          id="ho-tro"
          aria-label={t.metricsAndProcess.faqKicker}
          className="mx-auto mt-14 sm:mt-20 max-w-6xl px-3.5 pb-14 sm:px-6 sm:pb-20 lg:px-8 scroll-mt-16 sm:scroll-mt-20"
        >
          <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-xs font-semibold tracking-wide text-[#C8102E]">
                {t.metricsAndProcess.faqKicker}
              </p>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] text-balance">
                {t.metricsAndProcess.faqHeading}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {t.metricsAndProcess.faqSub}
              </p>
            </div>

            <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white lg:col-span-8">
              {liveFaqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex min-h-[56px] w-full items-center justify-between gap-4 px-4 py-4 sm:px-6 sm:py-5 text-left"
                    >
                      <span className="font-display text-sm font-bold text-[#0B192C] sm:text-base">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                          isOpen ? 'rotate-180 text-[#C8102E]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-5 sm:px-6 text-sm leading-relaxed text-slate-600">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
