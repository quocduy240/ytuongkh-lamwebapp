import { Suspense, lazy, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { CalendarCheck, Layers, PhoneCall, ShoppingBag } from 'lucide-react';
import {
  pickLocalizedText,
  type DemoBlock,
  type DemoBlockType,
  type DemoViewportMode,
  type ResolvedDemo,
} from '../types/demoEngine';
import type { Language } from '../types/ideaForm';
import { themeToCssVars } from './themes';
import { HeroBlock, type HeroCoEditConfig } from './blocks/HeroBlock';
import { StatsBlock } from './blocks/StatsBlock';
import { ServicesBlock } from './blocks/ServicesBlock';
import { PricingBlock } from './blocks/PricingBlock';
import { GalleryBlock } from './blocks/GalleryBlock';
import { TestimonialsBlock } from './blocks/TestimonialsBlock';
import { FaqBlock } from './blocks/FaqBlock';
import { ContactBlock } from './blocks/ContactBlock';

// All interactive blocks + FeatureChecklistBlock are code-split via React.lazy
const BookingBlock = lazy(() =>
  import('./blocks/BookingBlock').then((m) => ({ default: m.BookingBlock }))
);
const ProductGridBlock = lazy(() =>
  import('./blocks/ProductGridBlock').then((m) => ({ default: m.ProductGridBlock }))
);
const QrMenuBlock = lazy(() =>
  import('./blocks/QrMenuBlock').then((m) => ({ default: m.QrMenuBlock }))
);
const EstimatorBlock = lazy(() =>
  import('./blocks/EstimatorBlock').then((m) => ({ default: m.EstimatorBlock }))
);
const MultiStepQuoteBlock = lazy(() =>
  import('./blocks/MultiStepQuoteBlock').then((m) => ({ default: m.MultiStepQuoteBlock }))
);
const AvailabilityBlock = lazy(() =>
  import('./blocks/AvailabilityBlock').then((m) => ({ default: m.AvailabilityBlock }))
);
const LoyaltyBlock = lazy(() =>
  import('./blocks/LoyaltyBlock').then((m) => ({ default: m.LoyaltyBlock }))
);
const FeatureChecklistBlock = lazy(() =>
  import('./blocks/FeatureChecklistBlock').then((m) => ({ default: m.FeatureChecklistBlock }))
);

export interface DemoRendererProps {
  resolved: ResolvedDemo;
  viewport: DemoViewportMode;
  interactive: boolean;
  lang?: Language;
  onAction?: (actionLabel: string) => void;
  onTrackInteraction?: (blockType: DemoBlockType, action: string) => void;
  coEdit?: HeroCoEditConfig;
  showFeatureChecklist?: boolean;
  selectedFeatureIds?: string[];
  onToggleFeature?: (featureId: string) => void;
  onApplyFeatures?: () => void;
  /** When true, parent already renders a smartphone/tablet bezel around DemoRenderer */
  framedPreview?: boolean;
}

interface SectionNavItem {
  id: string;
  label: string;
  blockType: DemoBlockType | 'features';
}

function getSectionPillLabel(type: DemoBlockType, isEn: boolean): string | null {
  switch (type) {
    case 'services':
      return isEn ? 'Services' : 'Dịch vụ';
    case 'pricing':
      return isEn ? 'Pricing' : 'Bảng giá';
    case 'booking':
      return isEn ? 'Booking' : 'Đặt lịch';
    case 'productGrid':
      return isEn ? 'Products' : 'Sản phẩm';
    case 'qrMenu':
      return isEn ? 'QR Menu' : 'Thực đơn QR';
    case 'estimator':
      return isEn ? 'Estimator' : 'Dự toán';
    case 'multiStepQuote':
      return isEn ? 'Quick Quote' : 'Báo giá';
    case 'availability':
      return isEn ? 'Dates' : 'Ngày trống';
    case 'loyalty':
      return isEn ? 'Loyalty' : 'Tích điểm';
    case 'gallery':
      return isEn ? 'Gallery' : 'Hình ảnh';
    case 'testimonials':
      return isEn ? 'Reviews' : 'Đánh giá';
    case 'faq':
      return isEn ? 'FAQ' : 'Hỏi đáp';
    case 'contact':
      return isEn ? 'Contact' : 'Liên hệ';
    default:
      return null;
  }
}

function InteractiveBlockFallback() {
  return (
    <div
      aria-hidden="true"
      className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)] px-5 py-10"
    >
      <div className="mx-auto max-w-6xl space-y-3">
        <div className="h-5 w-44 animate-pulse rounded bg-[var(--demo-border)]" />
        <div className="h-28 w-full animate-pulse rounded-[var(--demo-radius)] bg-[var(--demo-bg)]" />
      </div>
    </div>
  );
}

function renderDemoBlock(
  block: DemoBlock,
  viewport: DemoViewportMode,
  interactive: boolean,
  lang: Language,
  brandName: string,
  slug: string,
  onAction?: (actionLabel: string) => void,
  onTrackInteraction?: (blockType: DemoBlockType, action: string) => void,
  coEdit?: HeroCoEditConfig
) {
  const shared = {
    variant: block.variant,
    viewport,
    interactive,
    lang,
    brandName,
    slug,
    onAction,
    onTrackInteraction,
  };

  switch (block.type) {
    case 'hero':
      return <HeroBlock key={block.id} data={block.data} {...shared} coEdit={coEdit} />;
    case 'stats':
      return <StatsBlock key={block.id} data={block.data} {...shared} />;
    case 'services':
      return <ServicesBlock key={block.id} data={block.data} {...shared} />;
    case 'pricing':
      return <PricingBlock key={block.id} data={block.data} {...shared} />;
    case 'gallery':
      return <GalleryBlock key={block.id} data={block.data} {...shared} />;
    case 'testimonials':
      return <TestimonialsBlock key={block.id} data={block.data} {...shared} />;
    case 'faq':
      return <FaqBlock key={block.id} data={block.data} {...shared} />;
    case 'contact':
      return <ContactBlock key={block.id} data={block.data} {...shared} />;
    case 'booking':
      return (
        <Suspense key={block.id} fallback={<InteractiveBlockFallback />}>
          <BookingBlock data={block.data} {...shared} />
        </Suspense>
      );
    case 'productGrid':
      return (
        <Suspense key={block.id} fallback={<InteractiveBlockFallback />}>
          <ProductGridBlock data={block.data} {...shared} />
        </Suspense>
      );
    case 'qrMenu':
      return (
        <Suspense key={block.id} fallback={<InteractiveBlockFallback />}>
          <QrMenuBlock data={block.data} {...shared} />
        </Suspense>
      );
    case 'estimator':
      return (
        <Suspense key={block.id} fallback={<InteractiveBlockFallback />}>
          <EstimatorBlock data={block.data} {...shared} />
        </Suspense>
      );
    case 'multiStepQuote':
      return (
        <Suspense key={block.id} fallback={<InteractiveBlockFallback />}>
          <MultiStepQuoteBlock data={block.data} {...shared} />
        </Suspense>
      );
    case 'availability':
      return (
        <Suspense key={block.id} fallback={<InteractiveBlockFallback />}>
          <AvailabilityBlock data={block.data} {...shared} />
        </Suspense>
      );
    case 'loyalty':
      return (
        <Suspense key={block.id} fallback={<InteractiveBlockFallback />}>
          <LoyaltyBlock data={block.data} {...shared} />
        </Suspense>
      );
    default: {
      if (import.meta.env?.DEV) {
        console.warn('[DemoRenderer] Skipping unsupported block type:', (block as { type?: string }).type);
      }
      return null;
    }
  }
}

export function DemoRenderer({
  resolved,
  viewport,
  interactive,
  lang = 'vi',
  onAction,
  onTrackInteraction,
  coEdit,
  showFeatureChecklist = true,
  selectedFeatureIds = [],
  onToggleFeature,
  onApplyFeatures,
  framedPreview = false,
}: DemoRendererProps) {
  const isEn = lang === 'en';
  const [activeNavId, setActiveNavId] = useState<string>('');
  const [localFeatureIds, setLocalFeatureIds] = useState<string[]>([]);

  useEffect(() => {
    if (import.meta.env?.DEV && resolved.ignoredBlockTypes.length > 0) {
      console.warn(
        `[DemoRenderer] Skipped unknown block types in "${resolved.slug}":`,
        resolved.ignoredBlockTypes
      );
    }
  }, [resolved.slug, resolved.ignoredBlockTypes]);

  const effectiveSelectedIds = onToggleFeature ? selectedFeatureIds : localFeatureIds;
  const handleToggleFeature = (featureId: string) => {
    if (onToggleFeature) {
      onToggleFeature(featureId);
      return;
    }
    setLocalFeatureIds((prev) =>
      prev.includes(featureId) ? prev.filter((id) => id !== featureId) : [...prev, featureId]
    );
  };

  const sectionNavItems = useMemo<SectionNavItem[]>(() => {
    const items: SectionNavItem[] = [];
    const seenLabels = new Set<string>();
    for (const block of resolved.blocks) {
      const label = getSectionPillLabel(block.type, isEn);
      if (!label || seenLabels.has(label)) continue;
      seenLabels.add(label);
      items.push({ id: `demo-sec-${block.id}`, label, blockType: block.type });
    }
    if (showFeatureChecklist) {
      items.push({
        id: 'demo-sec-feature-checklist',
        label: isEn ? 'Features' : 'Tính năng',
        blockType: 'features',
      });
    }
    return items;
  }, [resolved.blocks, isEn, showFeatureChecklist]);

  const primaryActionTarget = useMemo(() => {
    const priorityTypes: DemoBlockType[] = [
      'booking',
      'productGrid',
      'qrMenu',
      'estimator',
      'multiStepQuote',
      'availability',
      'pricing',
      'services',
    ];
    for (const t of priorityTypes) {
      const found = resolved.blocks.find((b) => b.type === t);
      if (found) {
        const isCart = t === 'productGrid' || t === 'qrMenu';
        const label =
          t === 'booking'
            ? isEn
              ? 'Book now'
              : 'Đặt lịch'
            : isCart
              ? isEn
                ? 'Order'
                : 'Giỏ hàng'
              : t === 'estimator' || t === 'multiStepQuote'
                ? isEn
                  ? 'Estimate'
                  : 'Dự toán'
                : isEn
                  ? 'Pricing'
                  : 'Bảng giá';
        return { id: `demo-sec-${found.id}`, label, isCart };
      }
    }
    return {
      id: 'demo-sec-feature-checklist',
      label: isEn ? 'Get Quote' : 'Báo giá',
      isCart: false,
    };
  }, [resolved.blocks, isEn]);

  const contactTargetId = useMemo(() => {
    const contact = resolved.blocks.find((b) => b.type === 'contact');
    return contact ? `demo-sec-${contact.id}` : null;
  }, [resolved.blocks]);

  const scrollToSection = (sectionId: string) => {
    setActiveNavId(sectionId);
    if (typeof document === 'undefined') return;
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const cssVars = themeToCssVars(resolved.theme) as CSSProperties;
  const isMobile = viewport === 'mobile';
  const viewportFrameClass = framedPreview
    ? 'w-full'
    : viewport === 'mobile'
      ? 'mx-auto w-full max-w-[390px] border-x border-[var(--demo-border)] shadow-xl'
      : viewport === 'tablet'
        ? 'mx-auto w-full max-w-[768px] border-x border-[var(--demo-border)] shadow-lg'
        : 'w-full';

  const fictionalNotice =
    lang === 'en' ? 'Sample preview · fictional brand' : 'Mẫu minh họa · thương hiệu hư cấu';

  return (
    <div
      data-testid="demo-renderer-root"
      data-theme-id={resolved.theme.id}
      data-viewport={viewport}
      style={cssVars}
      className={`relative min-h-[60vh] overflow-x-clip bg-[var(--demo-bg)] text-[var(--demo-text)] [font-family:var(--demo-font-body)] transition-colors duration-200 ${viewportFrameClass}`}
    >
      {/* Top Demo Brand Header */}
      <header className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)]">
        <div
          className={`mx-auto flex max-w-6xl items-center justify-between gap-3 ${
            isMobile ? 'px-4 py-3' : 'px-5 py-3.5 sm:px-8'
          }`}
        >
          <span className="truncate text-sm font-extrabold tracking-tight text-[var(--demo-text)] [font-family:var(--demo-font-display)]">
            {resolved.brandName}
          </span>
          <span
            data-testid="demo-fictional-notice"
            className="shrink-0 text-[11px] font-medium text-[var(--demo-muted)]"
          >
            {fictionalNotice}
          </span>
        </div>
      </header>

      {/* Sticky Section Pill Bar (smooth horizontal swipe on mobile) */}
      {sectionNavItems.length > 0 && (
        <nav
          data-testid="demo-sticky-section-bar"
          aria-label={isEn ? 'Demo section navigation' : 'Điều hướng nhanh các mục trên Demo'}
          className="sticky top-0 z-20 border-b border-[var(--demo-border)] backdrop-blur-md"
          style={{ backgroundColor: 'var(--demo-glass, var(--demo-surface))' }}
        >
          <div
            className={`mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto no-scrollbar snap-x ${
              isMobile ? 'px-3 py-2' : 'px-4 py-2 sm:px-8'
            }`}
          >
            {sectionNavItems.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="snap-start inline-flex min-h-[34px] shrink-0 items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap"
                  style={
                    isActive
                      ? {
                          backgroundColor: 'var(--demo-accent)',
                          borderColor: 'var(--demo-accent)',
                          color: 'var(--demo-accent-text)',
                        }
                      : {
                          backgroundColor: 'var(--demo-bg)',
                          borderColor: 'var(--demo-border)',
                          color: 'var(--demo-text)',
                        }
                  }
                >
                  <span>{item.label}</span>
                  {item.blockType === 'features' && effectiveSelectedIds.length > 0 && (
                    <span className="ml-1.5 font-mono text-[11px] tabular-nums opacity-90">
                      ({effectiveSelectedIds.length})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Rendered Blocks */}
      <div>
        {resolved.blocks.map((block) => (
          <div key={block.id} id={`demo-sec-${block.id}`} className="scroll-mt-24">
            {renderDemoBlock(
              block,
              viewport,
              interactive,
              lang,
              resolved.brandName,
              resolved.slug,
              onAction,
              onTrackInteraction,
              coEdit
            )}
          </div>
        ))}

        {/* Interactive Core & Advanced Feature Checklist (Lazy-loaded) */}
        {showFeatureChecklist && (
          <Suspense fallback={<InteractiveBlockFallback />}>
            <FeatureChecklistBlock
              slug={resolved.slug}
              suggestedWebsiteType={resolved.suggestedWebsiteType}
              viewport={viewport}
              lang={lang}
              selectedFeatureIds={effectiveSelectedIds}
              onToggleFeature={handleToggleFeature}
              onApplySelection={onApplyFeatures}
            />
          </Suspense>
        )}
      </div>

      {/* Quiet Demo Footer */}
      <footer className="border-t border-[var(--demo-border)] bg-[var(--demo-bg)]">
        <div
          className={`mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs text-[var(--demo-muted)] ${
            isMobile ? 'px-4 py-4' : 'px-5 py-5 sm:px-8'
          }`}
        >
          <span className="break-words">
            {resolved.brandName} — {pickLocalizedText(resolved.tagline, lang)}
          </span>
          <span>{fictionalNotice}</span>
        </div>
      </footer>

      {/* Mobile Thumb-Zone Bottom Action Dock (visible in mobile preview or screens < 768px) */}
      <div
        data-testid="demo-mobile-bottom-dock"
        className={`sticky bottom-0 z-20 border-t border-[var(--demo-border)] backdrop-blur-md ${
          isMobile ? 'block' : 'md:hidden'
        }`}
        style={{
          backgroundColor: 'var(--demo-glass, var(--demo-surface))',
          paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1.5 px-2.5 pt-2">
          <button
            type="button"
            onClick={() => {
              if (contactTargetId) {
                scrollToSection(contactTargetId);
              } else {
                onAction?.(isEn ? 'Call / Zalo' : 'Gọi / Zalo');
              }
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] px-2 text-xs font-semibold text-[var(--demo-text)] transition-opacity hover:opacity-90 whitespace-nowrap"
          >
            <PhoneCall className="h-3.5 w-3.5 shrink-0 text-[var(--demo-accent)]" aria-hidden="true" />
            <span className="truncate">{isEn ? 'Call / Zalo' : 'Gọi / Zalo'}</span>
          </button>

          <button
            type="button"
            onClick={() => scrollToSection(primaryActionTarget.id)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--demo-radius)] px-2 text-xs font-bold shadow-sm transition-opacity hover:opacity-95 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--demo-accent)',
              color: 'var(--demo-accent-text)',
            }}
          >
            {primaryActionTarget.isCart ? (
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <CalendarCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{primaryActionTarget.label}</span>
          </button>

          <button
            type="button"
            onClick={() => scrollToSection('demo-sec-feature-checklist')}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] px-2 text-xs font-semibold text-[var(--demo-text)] transition-opacity hover:opacity-90 whitespace-nowrap"
          >
            <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--demo-accent)]" aria-hidden="true" />
            <span className="truncate tabular-nums">
              {isEn ? 'Features' : 'Tính năng'}
              {effectiveSelectedIds.length > 0 ? ` (${effectiveSelectedIds.length})` : ''}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
