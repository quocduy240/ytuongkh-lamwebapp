import { useMemo, useState } from 'react';
import { Bell, CheckCircle2, Minus, Plus, QrCode, ShoppingBag } from 'lucide-react';
import { pickLocalizedText, type QrMenuBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';
import { DemoSafeImage } from './DemoSafeImage';
import { CartDrawer, type DemoCartItem } from './CartDrawer';
import {
  DEMO_COMPLETION_NOTICE,
  calculateCartTotals,
  formatVnd,
  safeSessionGet,
  safeSessionSet,
} from '../interactiveUtils';

export function QrMenuBlock({
  data,
  viewport,
  interactive,
  lang,
  brandName,
  slug = 'demo',
  onAction,
  onTrackInteraction,
}: DemoBlockProps<QrMenuBlockData>) {
  const isMobile = viewport === 'mobile';
  const isEn = lang === 'en';
  const storageKey = `demo_qrmenu_${slug}`;

  const [activeCategoryId, setActiveCategoryId] = useState<string>(data.categories[0]?.id || 'ALL');
  const [quantities, setQuantities] = useState<Record<string, number>>(() =>
    safeSessionGet<Record<string, number>>(storageKey, {})
  );
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [waiterCalled, setWaiterCalled] = useState(false);

  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);
  const tableLabel =
    pickLocalizedText(data.tableLabel, lang) || (isEn ? 'Table 06 · QR Menu' : 'Bàn 06 · Menu QR');
  const callWaiterLabel =
    pickLocalizedText(data.callWaiterLabel, lang) ||
    (isEn ? 'Call staff' : 'Gọi nhân viên phục vụ');

  const visibleItems = useMemo(() => {
    if (!activeCategoryId || activeCategoryId === 'ALL') return data.items;
    return data.items.filter((item) => item.categoryId === activeCategoryId);
  }, [data.items, activeCategoryId]);

  const updateQuantities = (updater: (prev: Record<string, number>) => Record<string, number>) => {
    setQuantities((prev) => {
      const next = updater(prev);
      safeSessionSet(storageKey, next);
      return next;
    });
  };

  const handleQty = (itemId: string, delta: number, label?: string) => {
    if (!interactive) return;
    updateQuantities((prev) => {
      const nextQty = Math.max(0, (prev[itemId] || 0) + delta);
      const copy = { ...prev };
      if (nextQty === 0) {
        delete copy[itemId];
      } else {
        copy[itemId] = nextQty;
      }
      return copy;
    });
    if (delta > 0) {
      onTrackInteraction?.('qrMenu', 'add_item');
      if (label) onAction?.(label);
    }
  };

  const cartItems: DemoCartItem[] = useMemo(() => {
    return data.items
      .filter((item) => (quantities[item.id] || 0) > 0)
      .map((item) => ({
        id: item.id,
        name: pickLocalizedText(item.name, lang),
        unitPriceVnd: item.priceVnd,
        quantity: quantities[item.id] || 0,
        note: notes[item.id]?.trim() || undefined,
      }));
  }, [data.items, quantities, notes, lang]);

  const totals = useMemo(
    () =>
      calculateCartTotals(
        cartItems.map((c) => ({ id: c.id, unitPriceVnd: c.unitPriceVnd, quantity: c.quantity })),
        { freeShippingOverVnd: 0, defaultShippingFeeVnd: 0 }
      ),
    [cartItems]
  );

  return (
    <section
      data-testid="demo-qrmenu-block"
      className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)]"
    >
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--demo-accent)]">
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tableLabel}</span>
            </p>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--demo-text)] text-balance [font-family:var(--demo-font-display)] sm:text-3xl">
              {heading}
            </h2>
            {subheading && (
              <p className="mt-2 text-sm leading-relaxed text-[var(--demo-muted)]">{subheading}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!interactive}
              onClick={() => {
                setWaiterCalled(true);
                onTrackInteraction?.('qrMenu', 'call_waiter');
                onAction?.(callWaiterLabel);
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--demo-text)] hover:border-[var(--demo-accent)] disabled:cursor-default"
            >
              <Bell className="h-4 w-4 text-[var(--demo-accent)]" aria-hidden="true" />
              <span>{callWaiterLabel}</span>
            </button>

            <button
              type="button"
              data-testid="qrmenu-cart-open-btn"
              disabled={!interactive}
              onClick={() => {
                setDrawerOpen(true);
                onTrackInteraction?.('qrMenu', 'open_order');
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-4 py-2 text-xs font-bold text-[var(--demo-accent-text)] shadow-[var(--demo-shadow)] hover:opacity-90 disabled:cursor-default"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>
                {isEn ? 'Order' : 'Giỏ món'} ({totals.itemCount})
              </span>
              {totals.subtotalVnd > 0 && (
                <span className="rounded bg-black/15 px-1.5 py-0.5 font-mono tabular-nums">
                  {formatVnd(totals.subtotalVnd)}
                </span>
              )}
            </button>
          </div>
        </div>

        {waiterCalled && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-[var(--demo-radius)] border border-[var(--demo-accent)] bg-[var(--demo-bg)] px-4 py-3 text-xs text-[var(--demo-text)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {isEn
                  ? 'Staff notification sent for Table 06 (demo).'
                  : 'Đã gửi tín hiệu gọi phục vụ cho Bàn 06 (minh họa).'}
              </p>
              <p className="mt-0.5 text-[var(--demo-muted)]">{DEMO_COMPLETION_NOTICE[lang]}</p>
            </div>
          </div>
        )}

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label={isEn ? 'Menu categories' : 'Nhóm món'}
          className="mt-6 flex gap-2 overflow-x-auto pb-1.5"
        >
          {data.categories.map((cat) => {
            const active = cat.id === activeCategoryId;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={!interactive}
                onClick={() => setActiveCategoryId(cat.id)}
                className={`min-h-[44px] shrink-0 rounded-[var(--demo-radius)] border px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[var(--demo-accent)] bg-[var(--demo-accent)] text-[var(--demo-accent-text)]'
                    : 'border-[var(--demo-border)] bg-[var(--demo-bg)] text-[var(--demo-text)]'
                }`}
              >
                {pickLocalizedText(cat.label, lang)}
              </button>
            );
          })}
        </div>

        {/* Menu Items */}
        <div className={`mt-5 grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
          {visibleItems.map((item) => {
            const name = pickLocalizedText(item.name, lang);
            const desc = pickLocalizedText(item.description, lang);
            const tag = pickLocalizedText(item.tag, lang);
            const qty = quantities[item.id] || 0;

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] p-4 shadow-[var(--demo-shadow)]"
              >
                <div className="flex items-start gap-3.5">
                  {item.imageUrl && (
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-[var(--demo-radius)] border border-[var(--demo-border)]">
                      <DemoSafeImage
                        src={item.imageUrl}
                        alt={name}
                        width={160}
                        height={160}
                        fallbackLabel={name}
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[var(--demo-text)] [font-family:var(--demo-font-display)]">
                        {name}
                      </h3>
                      {tag && (
                        <span className="rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--demo-accent)]">
                          {tag}
                        </span>
                      )}
                    </div>
                    {desc && (
                      <p className="mt-1 text-xs leading-relaxed text-[var(--demo-muted)]">{desc}</p>
                    )}
                    <p className="mt-2 font-mono text-sm font-extrabold text-[var(--demo-accent)] tabular-nums">
                      {item.priceLabel || formatVnd(item.priceVnd)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--demo-border)] pt-3">
                  <input
                    type="text"
                    disabled={!interactive}
                    value={notes[item.id] || ''}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [item.id]: e.target.value.slice(0, 60) }))
                    }
                    aria-label={isEn ? `Note for ${name}` : `Ghi chú cho ${name}`}
                    placeholder={isEn ? 'Note (less ice, 50% sugar...)' : 'Ghi chú (ít đá, ít ngọt...)'}
                    className="min-h-[44px] min-w-[160px] flex-1 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-3 py-1.5 text-xs text-[var(--demo-text)] placeholder:text-[var(--demo-muted)] focus:border-[var(--demo-accent)] focus:outline-none"
                  />

                  {qty > 0 ? (
                    <div className="inline-flex items-center rounded-[var(--demo-radius)] border border-[var(--demo-accent)] bg-[var(--demo-surface)]">
                      <button
                        type="button"
                        disabled={!interactive}
                        aria-label={isEn ? `Remove one ${name}` : `Bớt ${name}`}
                        onClick={() => handleQty(item.id, -1)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--demo-text)]"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="min-w-[1.75rem] text-center font-mono text-xs font-bold tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        disabled={!interactive}
                        aria-label={isEn ? `Add one ${name}` : `Thêm ${name}`}
                        onClick={() => handleQty(item.id, 1, name)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--demo-accent)]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!interactive}
                      onClick={() => handleQty(item.id, 1, name)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--demo-accent-text)] hover:opacity-90 disabled:cursor-default"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? 'Add' : 'Chọn món'}</span>
                    </button>
                  )}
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
        onChangeQty={(id, delta) => handleQty(id, delta)}
        onRemoveItem={(id) =>
          updateQuantities((prev) => {
            const copy = { ...prev };
            delete copy[id];
            return copy;
          })
        }
        onClearCart={() => updateQuantities(() => ({}))}
        mode="zalo"
        brandName={brandName}
        slug={slug}
        lang={lang}
        zaloDisplay={data.zaloDisplay}
        shippingFreeOverVnd={0}
        onCheckoutEvent={(action) => onTrackInteraction?.('qrMenu', action)}
      />
    </section>
  );
}
