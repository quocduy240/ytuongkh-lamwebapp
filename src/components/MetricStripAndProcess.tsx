import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import type { DemoTemplateDefinition, DemoTemplateId } from '../types/demoSandbox';
import { InteractiveShowcaseGallery } from './demos/InteractiveShowcaseGallery';

const PROCESS_IMAGE_PATH = '/src/assets/images/process_workshop_desk_1795335952586.jpg';

interface MetricStripAndProcessProps {
  onOpenTemplate: (templateId: DemoTemplateId) => void;
  onSelectTemplateForBrief: (template: DemoTemplateDefinition) => void;
  onCopyTemplateLink: (templateId: DemoTemplateId) => void;
}

export function MetricStripAndProcess({
  onOpenTemplate,
  onSelectTemplateForBrief,
  onCopyTemplateLink,
}: MetricStripAndProcessProps) {
  const { t, siteSettings } = useAppContext();
  const [imgError, setImgError] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="no-print">
      {/* 4-Column Metric Strip */}
      <section
        id="thong-ke"
        aria-label={t.nav.process}
        className="mx-auto mt-14 max-w-6xl px-4 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {t.metricsAndProcess.metrics.map((item) => (
            <div key={item.label} className="p-6">
              <p className="font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl tabular-nums">
                {item.value}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-[#0B192C]">{item.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Live Interactive 15-Template Showcase Gallery (5 Slides + Expandable Downward) */}
      {siteSettings.enableDemoShowcase && (
        <InteractiveShowcaseGallery
          onOpenTemplate={onOpenTemplate}
          onSelectTemplateForBrief={onSelectTemplateForBrief}
          onCopyTemplateLink={onCopyTemplateLink}
        />
      )}

      {/* Editorial 2-Column Process Section */}
      <section
        id="quy-trinh"
        aria-label={t.metricsAndProcess.processKicker}
        className="mx-auto mt-20 max-w-6xl px-4 sm:px-6 lg:px-8 scroll-mt-20"
      >
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <div className="h-64 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 sm:h-80 lg:h-full">
              {!imgError ? (
                <img
                  src={PROCESS_IMAGE_PATH}
                  alt="Editorial brand palette swatches and web planning notebook"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0B192C] to-[#1E3A5F] p-8 text-center text-white">
                  <p className="font-display text-lg font-bold">ytuongkh.duyvo.win</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-xs font-semibold tracking-wide text-[#C8102E]">
              {t.metricsAndProcess.processKicker}
            </p>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl text-balance">
              {t.metricsAndProcess.processHeading}
            </h2>

            <div className="mt-7 divide-y divide-slate-200 border-t border-b border-slate-200">
              {t.metricsAndProcess.processSteps.map((step) => (
                <div key={step.num} className="py-5">
                  <h3 className="font-display text-base font-bold text-[#0B192C]">
                    <span className="mr-2 font-mono text-sm font-semibold text-[#C8102E] tabular-nums">
                      {step.num}
                    </span>
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Support / FAQ Section */}
      <section
        id="ho-tro"
        aria-label={t.metricsAndProcess.faqKicker}
        className="mx-auto mt-20 max-w-6xl px-4 pb-20 sm:px-6 lg:px-8 scroll-mt-20"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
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
            {t.metricsAndProcess.faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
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
                    <div className="px-6 pb-5 text-sm leading-relaxed text-slate-600">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
