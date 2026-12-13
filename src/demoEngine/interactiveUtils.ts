/**
 * Pure deterministic calculators & helpers for interactive Demo Engine blocks.
 * Zero React/DOM/Node dependencies — safe for client, Edge, and Vitest.
 */

export const DEMO_COMPLETION_NOTICE = {
  vi: 'Đây là demo — trên web thật, yêu cầu sẽ về Zalo/Admin của bạn.',
  en: 'This is a demo — on your live website, requests go straight to your Zalo/Admin.',
} as const;

export interface CartLineInput {
  id: string;
  unitPriceVnd: number;
  quantity: number;
}

export interface CartTotalsResult {
  itemCount: number;
  subtotalVnd: number;
  shippingFeeVnd: number;
  totalVnd: number;
  qualifiesFreeShipping: boolean;
}

export function parseVndAmount(priceStr: string): number {
  const digits = String(priceStr || '').replace(/[^\d]/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function formatVnd(amount: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  return `${safe.toLocaleString('vi-VN')}₫`;
}

export function calculateCartTotals(
  items: readonly CartLineInput[],
  options?: { freeShippingOverVnd?: number; defaultShippingFeeVnd?: number }
): CartTotalsResult {
  let itemCount = 0;
  let subtotalVnd = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(Number.isFinite(item.quantity) ? item.quantity : 0));
    const unit = Math.max(0, Math.round(Number.isFinite(item.unitPriceVnd) ? item.unitPriceVnd : 0));
    if (qty <= 0) continue;
    itemCount += qty;
    subtotalVnd += unit * qty;
  }

  const freeOver = options?.freeShippingOverVnd ?? 300_000;
  const defaultFee = options?.defaultShippingFeeVnd ?? 25_000;
  const qualifiesFreeShipping = subtotalVnd > 0 && subtotalVnd >= freeOver;
  const shippingFeeVnd = subtotalVnd === 0 || qualifiesFreeShipping ? 0 : defaultFee;

  return {
    itemCount,
    subtotalVnd,
    shippingFeeVnd,
    totalVnd: subtotalVnd + shippingFeeVnd,
    qualifiesFreeShipping,
  };
}

export interface EstimateRangeInput {
  areaSqm: number;
  baseRatePerSqmVnd: number;
  finishMultiplier: number;
  variancePct?: number;
}

export interface EstimateRangeResult {
  areaSqm: number;
  baseVnd: number;
  minVnd: number;
  maxVnd: number;
}

export function calculateEstimateRange(input: EstimateRangeInput): EstimateRangeResult {
  const areaSqm = Math.max(1, Number.isFinite(input.areaSqm) ? input.areaSqm : 1);
  const baseRate = Math.max(0, Number.isFinite(input.baseRatePerSqmVnd) ? input.baseRatePerSqmVnd : 0);
  const multiplier = Math.max(
    0.1,
    Number.isFinite(input.finishMultiplier) ? input.finishMultiplier : 1
  );
  const variancePct = Math.min(
    50,
    Math.max(0, Number.isFinite(input.variancePct ?? 10) ? (input.variancePct ?? 10) : 10)
  );

  const rawBase = areaSqm * baseRate * multiplier;
  const roundTo100k = (n: number) => Math.round(n / 100_000) * 100_000;
  const baseVnd = roundTo100k(rawBase);
  const minVnd = roundTo100k(rawBase * (1 - variancePct / 100));
  const maxVnd = roundTo100k(rawBase * (1 + variancePct / 100));

  return {
    areaSqm,
    baseVnd,
    minVnd,
    maxVnd,
  };
}

/**
 * Deterministic 32-bit FNV-1a hash — identical output for identical inputs across devices.
 */
export function deterministicHash(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface UpcomingDayOption {
  isoDate: string;
  dayOfMonth: number;
  monthNumber: number;
  weekdayVi: string;
  weekdayEn: string;
}

const WEEKDAYS_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function generateUpcomingDays(count = 14, baseDate: Date = new Date()): UpcomingDayOption[] {
  const safeCount = Math.max(1, Math.min(30, Math.floor(count)));
  const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const out: UpcomingDayOption[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    out.push({
      isoDate: `${yyyy}-${mm}-${dd}`,
      dayOfMonth: d.getDate(),
      monthNumber: d.getMonth() + 1,
      weekdayVi: WEEKDAYS_VI[d.getDay()],
      weekdayEn: WEEKDAYS_EN[d.getDay()],
    });
  }
  return out;
}

export interface SlotAvailabilityItem {
  slot: string;
  available: boolean;
}

/**
 * Deterministically marks ~30% of slots as booked per (slug, isoDate),
 * always guaranteeing at least 2 available slots so the demo flow never dead-ends.
 */
export function generateSlotAvailability(
  slug: string,
  isoDate: string,
  slots: readonly string[]
): SlotAvailabilityItem[] {
  if (slots.length === 0) return [];
  const items: SlotAvailabilityItem[] = slots.map((slot, index) => {
    const h = deterministicHash(`${slug}|${isoDate}|${slot}|${index}`);
    const booked = h % 10 < 3; // ~30% booked deterministically
    return { slot, available: !booked };
  });

  const availableCount = items.filter((item) => item.available).length;
  const minOpen = Math.min(2, items.length);
  if (availableCount < minOpen) {
    let needed = minOpen - availableCount;
    for (let i = 0; i < items.length && needed > 0; i += 1) {
      if (!items[i].available) {
        items[i].available = true;
        needed -= 1;
      }
    }
  }
  return items;
}

export interface MonthDayAvailability {
  day: number;
  isoDate: string;
  weekday: number; // 0 = Sun ... 6 = Sat
  status: 'available' | 'limited' | 'booked';
}

export function generateMonthAvailability(
  slug: string,
  year: number,
  monthIndexZeroBased: number
): MonthDayAvailability[] {
  const daysInMonth = new Date(year, monthIndexZeroBased + 1, 0).getDate();
  const mm = String(monthIndexZeroBased + 1).padStart(2, '0');
  const out: MonthDayAvailability[] = [];

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dd = String(day).padStart(2, '0');
    const isoDate = `${year}-${mm}-${dd}`;
    const weekday = new Date(year, monthIndexZeroBased, day).getDay();
    const h = deterministicHash(`${slug}|avail|${isoDate}`);
    const mod = h % 10;
    const status: 'available' | 'limited' | 'booked' =
      mod < 3 ? 'booked' : mod < 6 ? 'limited' : 'available';
    out.push({ day, isoDate, weekday, status });
  }
  return out;
}

export function generateDemoBookingCode(prefix: string, seed: string): string {
  const cleanPrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4) || 'DEMO';
  const num = String((deterministicHash(seed) % 9000) + 1000);
  return `${cleanPrefix}-${num}`;
}

export function computeDemoLoyaltyPoints(phoneInput: string, targetPoints: number): number {
  const digits = phoneInput.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const safeTarget = Math.max(5, targetPoints);
  const h = deterministicHash(`loyalty|${digits}`);
  return Math.max(1, (h % (safeTarget - 1)) + 1);
}

export function safeSessionGet<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return fallback;
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeSessionSet(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}
