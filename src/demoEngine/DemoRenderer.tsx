import { useEffect, type CSSProperties } from 'react';
import {
  pickLocalizedText,
  type DemoBlock,
  type DemoViewportMode,
  type ResolvedDemo,
} from '../types/demoEngine';
import type { Language } from '../types/ideaForm';
import { themeToCssVars } from './themes';
import { HeroBlock } from './blocks/HeroBlock';
import { StatsBlock } from './blocks/StatsBlock';
import { ServicesBlock } from './blocks/ServicesBlock';
import { PricingBlock } from './blocks/PricingBlock';
import { GalleryBlock } from './blocks/GalleryBlock';
import { TestimonialsBlock } from './blocks/TestimonialsBlock';
import { FaqBlock } from './blocks/FaqBlock';
import { BookingBlock } from './blocks/BookingBlock';
import { ProductGridBlock } from './blocks/ProductGridBlock';
import { ContactBlock } from './blocks/ContactBlock';

export interface DemoRendererProps {
  resolved: ResolvedDemo;
  viewport: DemoViewportMode;
  interactive: boolean;
  lang?: Language;
  onAction?: (actionLabel: string) => void;
}

function renderDemoBlock(
  block: DemoBlock,
  viewport: DemoViewportMode,
  interactive: boolean,
  lang: Language,
  brandName: string,
  onAction?: (actionLabel: string) => void
) {
  switch (block.type) {
    case 'hero':
      return (
        <HeroBlock
          key={block.id}
          data={block.data}
          variant={block.variant}
          viewport={viewport}
          interactive={interactive}
          lang={lang}
          brandName={brandName}
          onAction={onAction}
        />
      );
    case 'stats':
      return (
        <StatsBlock
          key={block.id}
          data={block.data}
          variant={block.variant}
          viewport={viewport}
          interactive={interactive}
          lang={lang}
          brandName={brandName}
          onAction={onAction}
        />
      );
    case 'services':
      return (
        <ServicesBlock
          key={block.id}
          data={block.data}
          variant={block.variant}
          viewport={viewport}
          interactive={interactive}
          lang={lang}
          brandName={brandName}
          onAction={onAction}
        />
      );
    case 'pricing':
      return (
        <PricingBlock
          key={block.id}
          data={block.data}
          variant={block.variant}
          viewport={viewport}
          interactive={interactive}
          lang={lang}
          brandName={brandName}
          onAction={onAction}
        />
      );
    case 'gallery':
      return (
        <GalleryBlock
          key={block.id}
          data={block.data}
          variant={block.variant}
          viewport={viewport}
          interactive={interactive}
          lang={lang}
          brandName={brandName}
          onAction={onAction}
        />
      );
    case 'testimonials':
      return (
        <TestimonialsBlock
          key={block.id}
          data={block.data}
          variant={block.variant}
          viewport={viewport}
          interactive={interactive}
          lang={lang}
          brandName={brandName}
          onAction={onAction}
        />
      );
    case 'faq':
      return (
        <FaqBlock
          key={block.id}
          data={block.data}
          variant={block.variant}
          viewport={viewport}
          interactive={interactive}
          lang={lang}
          brandName={brandName}
          onAction={onAction}
        />
      );
    case 'booking':
      return (
        <BookingBlock
          key={block.id}
          data={block.data}
          variant={block.variant}
          viewport={viewport}
          interactive={interactive}
          lang={lang}
          brandName={brandName}
          onAction={onAction}
        />
      );
    case 'productGrid':
      return (
        <ProductGridBlock
          key={block.id}
          data={block.data}
          variant={block.variant}
          viewport={viewport}
          interactive={interactive}
          lang={lang}
          brandName={brandName}
          onAction={onAction}
        />
      );
    case 'contact':
      return (
        <ContactBlock
          key={block.id}
          data={block.data}
          variant={block.variant}
          viewport={viewport}
          interactive={interactive}
          lang={lang}
          brandName={brandName}
          onAction={onAction}
        />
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
          <span className="text-sm font-extrabold tracking-tight text-[var(--demo-text)] [font-family:var(--demo-font-display)] truncate">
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
          renderDemoBlock(block, viewport, interactive, lang, resolved.brandName, onAction)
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
