import { useState } from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { trackContactZaloClick } from '../services/analyticsService';
import { isValidZaloNumber, normalizeZaloDirectUrl } from '../utils/packageEstimator';

export function FaqSection() {
  const { lang, t, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const rawFaqs = siteSettings.frontendCms?.faqs || [];
  const answeredFaqs = rawFaqs
    .map((f) => ({
      id: f.id,
      q: (isEn ? f.qEn || f.qVi : f.qVi || f.qEn).trim(),
      a: (isEn ? f.aEn : f.aVi).trim(),
    }))
    .filter((item) => item.q.length > 0 && item.a.length > 0);

  // Only display section when at least one FAQ has a real admin-entered answer
  if (answeredFaqs.length === 0) return null;

  const activeOpenId = openFaqId === null ? answeredFaqs[0]?.id ?? null : openFaqId;
  const zaloUrl = isValidZaloNumber(siteSettings.contactZalo)
    ? normalizeZaloDirectUrl(siteSettings.contactZalo)
    : '';

  return (
    <section
      id="ho-tro"
      aria-labelledby="faq-section-heading"
      className="no-print mx-auto max-w-6xl px-3.5 py-12 sm:px-6 sm:py-16 lg:px-8 scroll-mt-16 sm:scroll-mt-20"
    >
      <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#C8102E]">
            {t.metricsAndProcess.faqKicker}
          </p>
          <h2
            id="faq-section-heading"
            className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] text-balance"
          >
            {isEn ? 'Common questions before you start' : 'Câu hỏi thường gặp trước khi bắt đầu'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {isEn
              ? 'Straightforward answers on Demo terms, pricing, ownership, and timeline.'
              : 'Giải đáp rõ ràng về Demo 0đ, chi phí, quyền sở hữu và thời gian bàn giao.'}
          </p>

          {zaloUrl && (
            <div className="mt-5">
              <a
                href={zaloUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackContactZaloClick('faq', lang)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0068FF] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0055D4] whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isEn ? 'Still have questions? Chat on Zalo' : 'Còn thắc mắc? Nhắn Zalo'}
                </span>
              </a>
            </div>
          )}
        </div>

        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white lg:col-span-8">
          {answeredFaqs.map((item) => {
            const isOpen = activeOpenId === item.id;
            const panelId = `faq-panel-${item.id}`;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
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
                  <div
                    id={panelId}
                    className="px-4 pb-5 sm:px-6 text-sm leading-relaxed text-slate-600 whitespace-pre-line"
                  >
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
