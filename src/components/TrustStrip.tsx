import { useEffect, useState } from 'react';
import { Clock3, Code2, Layers, ShieldCheck } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export function TrustStrip() {
  const { lang, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const cfg = siteSettings.frontendCms?.trustStrip;

  const cmsPublishedCount = Array.isArray(siteSettings.completedProjects)
    ? siteSettings.completedProjects.filter((p) => p.status === 'published').length
    : 0;

  const [fallbackPortfolioCount, setFallbackPortfolioCount] = useState<number>(0);

  const overrideCount =
    typeof cfg?.projectCountOverride === 'number' && cfg.projectCountOverride > 0
      ? Math.floor(cfg.projectCountOverride)
      : null;

  useEffect(() => {
    if (overrideCount !== null || cmsPublishedCount > 0) return;
    let active = true;
    void import('../edge/portfolioScraperEngine')
      .then((mod) => {
        if (!active) return;
        const count = mod.DEFAULT_COMPLETED_PROJECTS.filter((p) => p.status === 'published').length;
        setFallbackPortfolioCount(count);
      })
      .catch(() => {
        // Non-fatal
      });
    return () => {
      active = false;
    };
  }, [overrideCount, cmsPublishedCount]);

  const resolvedProjectCount =
    overrideCount !== null
      ? overrideCount
      : cmsPublishedCount > 0
        ? cmsPublishedCount
        : fallbackPortfolioCount;

  const projectLabel = isEn
    ? cfg?.projectLabelEn?.trim() || 'live projects running'
    : cfg?.projectLabelVi?.trim() || 'dự án đang chạy';

  const items: Array<{ id: string; icon: typeof Clock3; text: string; emphasize?: boolean }> = [];

  if (resolvedProjectCount > 0) {
    items.push({
      id: 'projects',
      icon: Layers,
      text: `${resolvedProjectCount} ${projectLabel}`,
      emphasize: true,
    });
  }

  items.push(
    {
      id: 'demo-eta',
      icon: Clock3,
      text: isEn
        ? cfg?.demoEtaEn?.trim() || 'Demo in 24–48h'
        : cfg?.demoEtaVi?.trim() || 'Demo 24–48h',
    },
    {
      id: 'no-deposit',
      icon: ShieldCheck,
      text: isEn
        ? cfg?.noDepositEn?.trim() || 'No deposit upfront'
        : cfg?.noDepositVi?.trim() || 'Không đặt cọc',
    },
    {
      id: 'ownership',
      icon: Code2,
      text: isEn
        ? cfg?.ownershipEn?.trim() || '100% source code ownership'
        : cfg?.ownershipVi?.trim() || 'Bàn giao 100% mã nguồn',
    }
  );

  const clientNames = (cfg?.clientNames || [])
    .map((name) => name.trim())
    .filter((name) => name.length > 0);

  return (
    <section
      aria-label={isEn ? 'Key Studio Commitments' : 'Cam kết cốt lõi'}
      className="no-print border-b border-slate-200/80 bg-white"
    >
      <div className="mx-auto max-w-6xl px-3.5 py-4 sm:px-6 sm:py-5 lg:px-8">
        <div
          className={`grid gap-x-4 gap-y-2.5 sm:gap-x-6 ${
            items.length >= 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0B192C]"
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    item.emphasize ? 'text-[#C8102E]' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="leading-snug tabular-nums">{item.text}</span>
              </div>
            );
          })}
        </div>

        {clientNames.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span className="font-semibold text-slate-400">
              {isEn ? 'Trusted by:' : 'Khách hàng đang vận hành:'}
            </span>
            {clientNames.map((name, idx) => (
              <span key={`${name}-${idx}`} className="inline-flex items-center gap-3">
                <span className="font-semibold text-[#0B192C]">{name}</span>
                {idx < clientNames.length - 1 && (
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                )}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
