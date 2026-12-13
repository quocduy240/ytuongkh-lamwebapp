import { useMemo, useState } from 'react';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { pickLocalizedText, type ProductGridBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';
import { DemoSafeImage } from './DemoSafeImage';
import { CartDrawer, type DemoCartItem } from './CartDrawer';
import {
  calculateCartTotals,
  formatVnd,
  parseVndAmount,
  safeSessionGet,
  safeSessionSet,
} from '../interactiveUtils';

export function ProductGridBlock({
  data,
  variant,
  viewport,
  interactive,
  lang,
  brandName,
  slug = 'demo',
  onAction,
  onTrackInteraction,
}: DemoBlockProps<ProductGridBlockData>) {
  const isMobile = viewport === 'mobile';
  const isEn = lang === 'en';
  const storageKey = `demo_cart_${slug}`;

  const [cartQuantities, setCartQuantities] = useState<Record<string, number>>(() =>
    safeSessionGet<Record<string, number>>(storageKey, {})
  );
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);
  const checkoutMode: 'zalo' | 'vietqr' =
    data.checkoutMode || (variant === 'vietqr' ? 'vietqr' : 'zalo');

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of data.products) {
      const cat = pickLocalizedText(p.category, lang).trim();
      if (cat) set.add(cat);
    }
    return Array.from(set);
  }, [data.products, lang]);

  const filteredProducts = useMemo(() => {
    if (activeCategory === 'ALL') return data.products;
    return data.products.filter(
      (p) => pickLocalizedText(p.category, lang).trim() === activeCategory
    );
  }, [data.products, activeCategory, lang]);

  const updateCart = (updater: (prev: Record<string, number>) => Record<string, number>) => {
    setCartQuantities((prev) => {
      const next = updater(prev);
      safeSessionSet(storageKey, next);
      return next;
    });
  };

  const handleAdjustQty = (productId: string, delta: number, label?: string) => {
    if (!interactive) return;
    updateCart((prev) => {
      const nextQty = Math.max(0, (prev[productId] || 0) + delta);
      const copy = { ...prev };
      if (nextQty === 0) {
        delete copy[productId];
      } else {
        copy[productId] = nextQty;
      }
      return copy;
    });
    if (delta > 0) {
      onTrackInteraction?.('productGrid', 'add_to_cart');
      if (label) onAction?.(label);
    }
  };

  const handleRemoveItem = (productId: string) => {
    updateCart((prev) => {
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });
  };

  const handleClearCart = () => {
    updateCart(() => ({}));
  };

  const cartItems: DemoCartItem[] = useMemo(() => {
    const list: DemoCartItem[] = [];
    for (const product of data.products) {
      const qty = cartQuantities[product.id] || 0;
      if (qty <= 0) continue;
      list.push({
        id: product.id,
        name: pickLocalizedText(product.name, lang),
        unitPriceVnd: product.priceVnd ?? parseVndAmount(product.price),
        quantity: qty,
        unitLabel: pickLocalizedText(product.unit, lang) || undefined,
      });
    }
    return list;
  }, [data.products, cartQuantities, lang]);

  const totals = useMemo(
    () =>
      calculateCartTotals(
        cartItems.map((i) => ({ id: i.id, unitPriceVnd: i.unitPriceVnd, quantity: i.quantity })),
        { freeShippingOverVnd: data.shippingFreeOverVnd ?? 300_000 }
      ),
    [cartItems, data.shippingFreeOverVnd]
  );

  return (
    <section
      data-testid="demo-product-grid-block"
      className="border-b border-[var(--demo-border)] bg-[var(--demo-bg)]"
    >
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold tracking-tight text-[var(--demo-text)] text-balance [font-family:var(--demo-font-display)] sm:text-3xl">
              {heading}
            </h2>
            {subheading && (
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--demo-muted)]">{subheading}</p>
            )}
          </div>

          <button
            type="button"
            data-testid="demo-cart-open-btn"
            disabled={!interactive}
            onClick={() => {
              setDrawerOpen(true);
              onTrackInteraction?.('productGrid', 'open_cart');
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-4 py-2.5 text-sm font-bold text-[var(--demo-accent-text)] shadow-[var(--demo-shadow)] transition-opacity hover:opacity-90 disabled:cursor-default"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>
              {isEn ? 'Cart' : 'Giỏ hàng'} ({totals.itemCount})
            </span>
            {totals.subtotalVnd > 0 && (
              <span className="rounded bg-black/15 px-1.5 py-0.5 font-mono text-xs tabular-nums">
                {formatVnd(totals.subtotalVnd)}
              </span>
            )}
          </button>
        </div>

        {/* Category Filter Tabs */}
        {categories.length > 1 && (
          <div
            role="tablist"
            aria-label={isEn ? 'Filter products by category' : 'Lọc sản phẩm theo danh mục'}
            className="mt-5 flex flex-wrap gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'ALL'}
              disabled={!interactive}
              onClick={() => setActiveCategory('ALL')}
              className={`min-h-[44px] rounded-[var(--demo-radius)] border px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeCategory === 'ALL'
                  ? 'border-[var(--demo-accent)] bg-[var(--demo-accent)] text-[var(--demo-accent-text)]'
                  : 'border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-text)]'
              }`}
            >
              {isEn ? 'All' : 'Tất cả'}
            </button>
            {categories.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  disabled={!interactive}
                  onClick={() => setActiveCategory(cat)}
                  className={`min-h-[44px] rounded-[var(--demo-radius)] border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--demo-accent)] bg-[var(--demo-accent)] text-[var(--demo-accent-text)]'
                      : 'border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-text)]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Product Cards */}
        <div
          className={`mt-6 grid gap-5 ${
            isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {filteredProducts.map((product) => {
            const name = pickLocalizedText(product.name, lang);
            const category = pickLocalizedText(product.category, lang);
            const unit = pickLocalizedText(product.unit, lang);
            const summary = pickLocalizedText(product.summary, lang);
            const imageAlt = pickLocalizedText(product.imageAlt, lang) || name;
            const qty = cartQuantities[product.id] || 0;

            return (
              <article
                key={product.id}
                className="flex flex-col overflow-hidden rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] shadow-[var(--demo-shadow)]"
              >
                {product.imageUrl && (
                  <div className="aspect-[4/3] w-full overflow-hidden border-b border-[var(--demo-border)]">
                    <DemoSafeImage
                      src={product.imageUrl}
                      alt={imageAlt}
                      width={600}
                      height={450}
                      fallbackLabel={name}
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    {category && (
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--demo-accent)]">
                        {category}
                      </p>
                    )}
                    <h3 className="mt-1 text-base font-bold text-[var(--demo-text)] [font-family:var(--demo-font-display)]">
                      {name}
                    </h3>
                    {summary && (
                      <p className="mt-2 text-xs leading-relaxed text-[var(--demo-muted)]">
                        {summary}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--demo-border)] pt-3.5">
                    <div>
                      <span className="font-mono text-sm font-extrabold text-[var(--demo-text)] tabular-nums">
                        {product.price}
                      </span>
                      {unit && (
                        <span className="ml-1 text-xs text-[var(--demo-muted)]">/ {unit}</span>
                      )}
                    </div>

                    {qty > 0 ? (
                      <div className="inline-flex items-center rounded-[var(--demo-radius)] border border-[var(--demo-accent)] bg-[var(--demo-bg)]">
                        <button
                          type="button"
                          disabled={!interactive}
                          aria-label={isEn ? `Decrease ${name}` : `Giảm ${name}`}
                          onClick={() => handleAdjustQty(product.id, -1)}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--demo-text)]"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-[1.75rem] text-center font-mono text-xs font-bold tabular-nums text-[var(--demo-text)]">
                          {qty}
                        </span>
                        <button
                          type="button"
                          disabled={!interactive}
                          aria-label={isEn ? `Increase ${name}` : `Tăng ${name}`}
                          onClick={() => handleAdjustQty(product.id, 1, name)}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--demo-accent)]"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid={`product-add-${product.id}`}
                        disabled={!interactive}
                        onClick={() => handleAdjustQty(product.id, 1, name)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--demo-accent-text)] transition-opacity hover:opacity-90 disabled:cursor-default"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? 'Add to cart' : 'Thêm giỏ'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <CartDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        items={cartItems}
        onChangeQty={(id, delta) => handleAdjustQty(id, delta)}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        mode={checkoutMode}
        brandName={brandName}
        slug={slug}
        lang={lang}
        zaloDisplay={data.zaloDisplay}
        shippingFreeOverVnd={data.shippingFreeOverVnd}
        vietqrDemo={data.vietqrDemo}
        onCheckoutEvent={(action) => onTrackInteraction?.('productGrid', action)}
      />
    </section>
  );
}
