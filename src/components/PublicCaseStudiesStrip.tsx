import { useEffect, useState } from 'react';
import { ExternalLink, ShieldCheck, Star } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { fetchPublicCaseStudies } from '../services/dealRoomService';
import type { PublicCaseStudyItem } from '../types/dealRoom';

export function PublicCaseStudiesStrip() {
  const { lang } = useAppContext();
  const isEn = lang === 'en';
  const [items, setItems] = useState<PublicCaseStudyItem[]>([]);

  useEffect(() => {
    let active = true;
    void fetchPublicCaseStudies().then((list) => {
      if (active) setItems(list);
    });
    return () => {
      active = false;
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <section
      aria-label={isEn ? 'Verified Client Case Studies' : 'Dự án khách hàng đã nghiệm thu'}
      className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8"
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2 border-b border-slate-200/80 pb-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#C8102E]">
            {isEn ? 'Featured Client Launches' : 'Dự án tiêu biểu'}
          </p>
          <h2 className="mt-1 font-display text-lg font-extrabold text-[#0B192C]">
            {isEn
              ? 'Recent Websites Approved by Clients'
              : 'Dự Án Khách Hàng Đã Duyệt & Vận Hành Thực Tế'}
          </h2>
        </div>
        <span className="text-xs text-slate-400 tabular-nums">
          {items.length} {isEn ? 'featured projects' : 'dự án tiêu biểu'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((cs) => (
          <article
            key={cs.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-5 space-y-3"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-xs font-medium text-slate-500">
                  {cs.industry || (isEn ? 'Bespoke Website' : 'Website thiết kế riêng')}
                </span>
                <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-amber-400" />
                  <span className="text-[#0B192C]">{cs.clientRating}.0</span>
                </span>
              </div>

              <h3 className="font-display text-sm font-extrabold text-[#0B192C]">
                {cs.brandName}
              </h3>

              {cs.clientTestimonial && (
                <p className="text-xs leading-relaxed text-slate-600 line-clamp-3">
                  “{cs.clientTestimonial}”
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px]">
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 tabular-nums">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  {isEn ? 'Verified launch' : 'Đã nghiệm thu'}
                  {cs.speedGainPct && cs.speedGainPct > 0
                    ? isEn
                      ? ` · +${cs.speedGainPct}% faster`
                      : ` · Nhanh hơn ${cs.speedGainPct}%`
                    : ''}
                </span>
              </span>

              {cs.demoUrl && (
                <a
                  href={cs.demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#0B192C] hover:text-[#C8102E]"
                >
                  <span>{isEn ? 'Inspect' : 'Xem mẫu'}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
