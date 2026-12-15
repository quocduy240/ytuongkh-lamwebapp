/**
 * 30-Day Referral Attribution Storage (`?ref=...` -> localStorage)
 *
 * Captures `?ref=CODE` on first landing, persists `{ code, capturedAt }` in localStorage
 * for 30 days, and automatically feeds `referralCode` into intake submissions even after
 * the visitor reloads or navigates without query parameters.
 */

export const REFERRAL_STORAGE_KEY = 'demoweb0d_referral_v1';
export const REFERRAL_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const REFERRAL_CODE_REGEX = /^[A-Z0-9_-]{4,40}$/;

export interface StoredReferralAttribution {
  code: string;
  capturedAt: number;
}

export function normalizeReferralCode(raw: unknown): string {
  const cleaned = String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 40);
  if (!REFERRAL_CODE_REGEX.test(cleaned)) return '';
  return cleaned;
}

export function saveReferralCode(rawCode: string, nowMs = Date.now()): string {
  const code = normalizeReferralCode(rawCode);
  if (!code) return '';
  if (typeof window === 'undefined' || !window.localStorage) return code;
  try {
    const payload: StoredReferralAttribution = { code, capturedAt: nowMs };
    window.localStorage.setItem(REFERRAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore private-mode storage quota errors
  }
  return code;
}

export function getActiveReferralCode(nowMs = Date.now()): string {
  if (typeof window === 'undefined' || !window.localStorage) return '';
  try {
    const raw = window.localStorage.getItem(REFERRAL_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as Partial<StoredReferralAttribution>;
    const code = normalizeReferralCode(parsed?.code);
    const capturedAt = typeof parsed?.capturedAt === 'number' ? parsed.capturedAt : 0;
    if (!code || !capturedAt || nowMs - capturedAt > REFERRAL_TTL_MS) {
      window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
      return '';
    }
    return code;
  } catch {
    return '';
  }
}

export function clearReferralCode(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Inspects current URL for `?ref=...` (or `?refCode=...`), persists it for 30 days,
 * and optionally removes the query parameter via `history.replaceState` to keep URLs clean.
 * Falls back to any unexpired code already saved in localStorage.
 */
export function captureReferralFromUrl(options?: { cleanUrl?: boolean }): string {
  if (typeof window === 'undefined') return '';
  try {
    const url = new URL(window.location.href);
    const rawFromUrl = url.searchParams.get('ref') || url.searchParams.get('refCode') || '';
    const normalized = normalizeReferralCode(rawFromUrl);

    if (normalized) {
      saveReferralCode(normalized);
      if (options?.cleanUrl) {
        url.searchParams.delete('ref');
        url.searchParams.delete('refCode');
        const nextRelative = `${url.pathname}${url.search}${url.hash}`;
        try {
          window.history.replaceState(null, '', nextRelative);
        } catch {
          // Non-fatal in sandboxed iframes
        }
      }
      return normalized;
    }
  } catch {
    // Ignore malformed URL
  }
  return getActiveReferralCode();
}
