import { useState } from 'react';
import { ExternalLink, MessageSquareQuote, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import type { FrontendTestimonialItemConfig } from '../types/ideaForm';

function isSafeExternalUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export function TestimonialsSection() {
  const { lang, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption: string } | null>(null);

  const rawItems: FrontendTestimonialItemConfig[] = siteSettings.frontendCms?.testimonials || [];
  const activeItems = rawItems.filter((item) => {
    if (item.enabled === false) return false;
    const quote = (isEn ? item.quoteEn || item.quoteVi : item.quoteVi).trim();
    return item.clientName.trim().length > 0 && quote.length > 0;
  });

  // Hide entirely when no admin-entered testimonials exist
  if (activeItems.length === 0) return null;

  return (
    <section
      id="khach-hang-noi-gi"
      aria-labelledby="testimonials-heading"
      className="no-print border-t border-slate-200/80 bg-[#FAFBFD] py-12 sm:py-16 scroll-mt-16 sm:scroll-mt-20"
    >
      <div className="mx-auto max-w-6xl px-3.5 sm:px-6 lg:px-8">
        <div className="max-w-2xl border-b border-slate-200/80 pb-5">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#C8102E]">
            <MessageSquareQuote className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Client Feedback' : 'Khách hàng nói gì'}</span>
          </p>
          <h2
            id="testimonials-heading"
            className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl text-balance"
          >
            {isEn
              ? 'Real feedback from business owners we built for'
              : 'Chia sẻ thực tế từ khách hàng đã triển khai'}
          </h2>
        </div>

        <div
          className={`mt-7 grid gap-5 ${
            activeItems.length === 1
              ? 'grid-cols-1 max-w-xl'
              : activeItems.length === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {activeItems.map((item) => {
            const quote = (isEn ? item.quoteEn || item.quoteVi : item.quoteVi).trim();
            const roleOrCompany = (
              isEn
                ? item.roleOrCompanyEn || item.roleOrCompanyVi
                : item.roleOrCompanyVi || item.roleOrCompanyEn
            ).trim();
            const hasValidAvatar = Boolean(item.avatarUrl?.trim()) && !failedAvatars[item.id];
            const hasProjectLink = isSafeExternalUrl(item.projectUrl);
            const hasZaloProof = Boolean(item.zaloScreenshotUrl?.trim());

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6"
              >
                <div>
                  <blockquote className="text-sm leading-relaxed text-[#0B192C]">
                    “{quote}”
                  </blockquote>

                  {hasZaloProof && (
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({
                          url: item.zaloScreenshotUrl!.trim(),
                          caption: `${item.clientName}${roleOrCompany ? ` · ${roleOrCompany}` : ''}`,
                        })
                      }
                      className="mt-4 block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left transition-colors hover:border-[#0B192C]"
                    >
                      <img
                        src={item.zaloScreenshotUrl!.trim()}
                        alt={
                          isEn
                            ? `Zalo message feedback from ${item.clientName}`
                            : `Ảnh tin nhắn Zalo phản hồi từ ${item.clientName}`
                        }
                        width={480}
                        height={240}
                        loading="lazy"
                        decoding="async"
                        className="h-36 w-full object-cover object-top"
                      />
                      <span className="block border-t border-slate-200/80 px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                        {isEn ? 'View Zalo screenshot' : 'Xem ảnh phản hồi Zalo'}
                      </span>
                    </button>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {hasValidAvatar ? (
                      <img
                        src={item.avatarUrl!.trim()}
                        alt={item.clientName}
                        width={40}
                        height={40}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setFailedAvatars((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B192C] font-display text-xs font-bold text-white"
                      >
                        {getInitials(item.clientName)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-[#0B192C]">
                        {item.clientName}
                      </p>
                      {roleOrCompany && (
                        <p className="truncate text-xs text-slate-500">{roleOrCompany}</p>
                      )}
                    </div>
                  </div>

                  {hasProjectLink && (
                    <a
                      href={item.projectUrl!.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 text-xs font-semibold text-[#0B192C] underline decoration-slate-300 underline-offset-4 hover:text-[#C8102E] hover:decoration-[#C8102E] whitespace-nowrap"
                    >
                      <span>{item.projectLabel?.trim() || (isEn ? 'Live site' : 'Xem web')}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Lightbox for Redacted Zalo Feedback Screenshot */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.caption}
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/80 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <p className="truncate text-xs font-semibold text-[#0B192C]">
                {lightboxImage.caption}
              </p>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label={isEn ? 'Close image preview' : 'Đóng ảnh xem lớn'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[78vh] overflow-auto bg-slate-50 p-3">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.caption}
                className="mx-auto max-h-[72vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
