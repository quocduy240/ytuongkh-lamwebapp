import { Suspense, lazy, useEffect, type CSSProperties } from 'react';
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

// All 7 interactive blocks are code-split via React.lazy so unused blocks are never downloaded.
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

export interface DemoRendererProps {
  resolved: ResolvedDemo;
  viewport: DemoViewportMode;
  interactive: boolean;
  lang?: Language;
  onAction?: (actionLabel: string) => void;
  onTrackInteraction?: (blockType: DemoBlockType, action: string) => void;
  coEdit?: HeroCoEditConfig;
}

function InteractiveBlockFallback() {
  return (
    <div
      aria-hidden="true"
      className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)] px-6 py-12"
    >
      <div className="mx-auto max-w-6xl space-y-3">
        <div className="h-5 w-48 animate-pulse rounded bg-[var(--demo-border)]" />
        <div className="h-32 w-full animate-pulse rounded-[var(--demo-radius)] bg-[var(--demo-bg)]" />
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
}: DemoRendererProps) {
  useEffect(() => {
    if (import.meta.env?.DEV && resolved.ignoredBlockTypes.length > 0) {
      console.warn(
        `[DemoRenderer] Skipped unknown block types in "${resolved.slug}":`,
        resolved.ignoredBlockTypes
      );
    }
  }, [resolved.slug, resolved.ignoredBlockTypes]);

  const cssVars = themeToCssVars(resolved.theme) as CSSProperties;
  const isMobile = viewport === 'mobile';
  const viewportFrameClass =
    viewport === 'mobile'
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
      className={`relative min-h-[60vh] bg-[var(--demo-bg)] text-[var(--demo-text)] [font-family:var(--demo-font-body)] transition-colors duration-200 ${viewportFrameClass}`}
    >
      {/* Top Demo Brand Header */}
      <header className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)]">
        <div
          className={`mx-auto flex max-w-6xl items-center justify-between gap-3 ${
            isMobile ? 'px-4 py-3' : 'px-6 py-4 sm:px-8'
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

      {/* Rendered Blocks */}
      <div>
        {resolved.blocks.map((block) =>
          renderDemoBlock(
            block,
            viewport,
            interactive,
            lang,
            resolved.brandName,
            resolved.slug,
            onAction,
            onTrackInteraction,
            coEdit
          )
        )}
      </div>

      {/* Quiet Demo Footer */}
      <footer className="border-t border-[var(--demo-border)] bg-[var(--demo-bg)]">
        <div
          className={`mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs text-[var(--demo-muted)] ${
            isMobile ? 'px-4 py-4' : 'px-6 py-5 sm:px-8'
          }`}
        >
          <span>
            {resolved.brandName} — {pickLocalizedText(resolved.tagline, lang)}
          </span>
          <span>{fictionalNotice}</span>
        </div>
      </footer>
    </div>
  );
}
