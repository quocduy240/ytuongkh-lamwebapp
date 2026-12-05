import { PaymentGatewayConfig } from '../types/agency';

export const VIETQR_IMAGE_BASE_URL = 'https://img.vietqr.io/image';
export const STRIPE_CHECKOUT_SESSION_ENDPOINT = '/api/payments/stripe/create-checkout-session';

export type VietQrTemplate = 'compact2' | 'compact' | 'qr_only' | 'print';
export type StripeWalletMethod = 'apple_pay' | 'google_pay' | 'card';
export type StripeSplitMode = 'full' | 'deposit_50';

export interface VietQrBankAccount {
  /** 6-digit Napas bank BIN (e.g. "970436") or VietQR bank short code (e.g. "VCB", "MB", "TCB") */
  bankBin: string;
  /** Destination bank account number */
  accountNumber: string;
  /** Optional account holder name printed on the QR card */
  accountName?: string;
  /** Optional human-readable bank name */
  bankName?: string;
}

export interface GenerateVietQrUrlParams {
  /** Order amount in VND (rounded to nearest non-negative integer) */
  orderAmount: number;
  /** Transfer memo / order description embedded in the QR payload */
  description: string;
  /** Beneficiary bank account details */
  bankAccount: VietQrBankAccount;
  /** VietQR visual layout template (defaults to 'compact2') */
  template?: VietQrTemplate;
  /** Optional numeric cache buster used when refreshing the QR image */
  cacheBuster?: number;
}

export interface VietQrGenerationResult {
  qrUrl: string | null;
  amountVnd: number;
  description: string;
  bankId: string;
  accountNumber: string;
  accountName: string;
  template: VietQrTemplate;
  isValid: boolean;
}

export interface StripeCheckoutSessionParams {
  invoiceId: string;
  invoiceNumber: string;
  brandName: string;
  amountUsd: number;
  amountCents?: number;
  currency?: 'usd';
  walletMethod: StripeWalletMethod;
  splitMode: StripeSplitMode;
  customerEmail?: string;
  stripePaymentLinkUrl?: string;
  successUrl?: string;
  cancelUrl?: string;
}

export interface StripeCheckoutSessionResult {
  mode: 'checkout_session' | 'payment_link' | 'stub';
  sessionId: string;
  checkoutUrl: string | null;
  walletMethod: StripeWalletMethod;
  amountCents: number;
  currency: 'usd';
  invoiceNumber: string;
  createdAtIso: string;
  error?: string;
}

const VALID_TEMPLATES = new Set<VietQrTemplate>(['compact2', 'compact', 'qr_only', 'print']);

/**
 * Normalizes a bank BIN or VietQR bank short code into a URL-safe identifier accepted by vietqr.io.
 */
export function normalizeVietQrBankId(bankBinOrCode: string): string {
  const trimmed = (bankBinOrCode || '').trim();
  const numericOnly = trimmed.replace(/[^0-9]/g, '');
  if (numericOnly.length >= 6) {
    return numericOnly.slice(0, 6);
  }
  return trimmed.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 16);
}

/**
 * Sanitizes a transfer description for Napas 247 / VietQR compatibility:
 * strips Vietnamese diacritics, collapses whitespace, and caps length to 60 chars.
 */
export function sanitizeVietQrDescription(description: string, maxLength = 60): string {
  return (description || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (ch) => (ch === 'đ' ? 'd' : 'D'))
    .replace(/[^a-zA-Z0-9 ._\-/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, Math.max(1, maxLength));
}

/**
 * Generates a dynamic VietQR image URL using the vietqr.io Quick Link API
 * (`https://img.vietqr.io/image/<BANK_ID>-<ACCOUNT_NO>-<TEMPLATE>.png?...`)
 * along with sanitized metadata for display in PaymentMethodSelector.
 */
export function generateVietQrPayload(params: GenerateVietQrUrlParams): VietQrGenerationResult {
  const bankId = normalizeVietQrBankId(params.bankAccount.bankBin);
  const accountNumber = (params.bankAccount.accountNumber || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 32);
  const accountName = (params.bankAccount.accountName || '').trim().slice(0, 64);
  const amountVnd = Math.max(0, Math.round(Number(params.orderAmount) || 0));
  const description = sanitizeVietQrDescription(params.description, 60);
  const template: VietQrTemplate =
    params.template && VALID_TEMPLATES.has(params.template) ? params.template : 'compact2';

  if (!bankId || !accountNumber) {
    return {
      qrUrl: null,
      amountVnd,
      description,
      bankId,
      accountNumber,
      accountName,
      template,
      isValid: false,
    };
  }

  const query = new URLSearchParams();
  if (amountVnd > 0) {
    query.set('amount', String(amountVnd));
  }
  if (description) {
    query.set('addInfo', description);
  }
  if (accountName) {
    query.set('accountName', accountName);
  }
  if (params.cacheBuster && params.cacheBuster > 0) {
    query.set('_r', String(Math.floor(params.cacheBuster)));
  }

  const queryString = query.toString();
  const basePath = `${VIETQR_IMAGE_BASE_URL}/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNumber)}-${template}.png`;
  const qrUrl = queryString ? `${basePath}?${queryString}` : basePath;

  return {
    qrUrl,
    amountVnd,
    description,
    bankId,
    accountNumber,
    accountName,
    template,
    isValid: true,
  };
}

/**
 * Generates a dynamic VietQR image URL from order amount, description, and bank account details.
 * Returns `null` if required bank BIN/code or account number is missing.
 */
export function generateVietQrUrl(params: GenerateVietQrUrlParams): string | null {
  return generateVietQrPayload(params).qrUrl;
}

/**
 * Convenience helper that builds a dynamic VietQR URL directly from a PaymentGatewayConfig record.
 */
export function generateVietQrUrlFromGateway(
  gateway: PaymentGatewayConfig,
  orderAmount: number,
  description: string,
  options?: {
    template?: VietQrTemplate;
    cacheBuster?: number;
  }
): string | null {
  if (!gateway.vietQrEnabled) return null;
  return generateVietQrUrl({
    orderAmount,
    description,
    bankAccount: {
      bankBin: gateway.vietQrBankBin,
      accountNumber: gateway.vietQrAccountNumber,
      accountName: gateway.vietQrAccountName,
      bankName: gateway.vietQrBankName,
    },
    template: options?.template || gateway.vietQrTemplate || 'compact2',
    cacheBuster: options?.cacheBuster,
  });
}

// =========================================================================
// STRIPE CHECKOUT SESSION SERVICE (Apple Pay, Google Pay & International Cards)
// =========================================================================

/**
 * Builds a validated HTTPS Stripe Payment Link URL with invoice reference and wallet tracking.
 * Rejects non-HTTPS schemes to prevent unsafe link injection.
 */
export function buildStripePaymentLinkUrl(
  baseUrl: string | undefined | null,
  invoiceNumber: string,
  preferredWallet?: StripeWalletMethod
): string | null {
  if (!baseUrl || !baseUrl.trim()) return null;
  try {
    const parsed = new URL(baseUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (invoiceNumber.trim()) {
      parsed.searchParams.set('client_reference_id', invoiceNumber.trim());
    }
    if (preferredWallet) {
      parsed.searchParams.set('utm_medium', preferredWallet);
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Validates that a Stripe checkout redirect URL returned by the API uses HTTPS.
 */
function sanitizeStripeCheckoutUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Builds same-origin return URLs preserving current portal query params (`?client=...&lang=...`)
 * so PaymentStatusHandler can automatically detect completion or cancellation upon Stripe redirect.
 */
export function buildPortalReturnUrls(
  invoiceNumber: string,
  walletMethod: StripeWalletMethod
): { successUrl?: string; cancelUrl?: string } {
  if (typeof window === 'undefined' || !window.location?.origin) {
    return {};
  }
  const railParam = walletMethod === 'card' ? 'stripe_card' : walletMethod;
  const baseParams = new URLSearchParams(window.location.search);
  ['payment_status', 'stripe_status', 'session_id', 'payment_intent', 'rail', 'invoice'].forEach(
    (k) => baseParams.delete(k)
  );

  const successParams = new URLSearchParams(baseParams);
  successParams.set('payment_status', 'success');
  successParams.set('invoice', invoiceNumber);
  successParams.set('rail', railParam);
  // Stripe replaces literal {CHECKOUT_SESSION_ID} in success_url
  const successUrl = `${window.location.origin}${window.location.pathname}?${successParams.toString()}&session_id={CHECKOUT_SESSION_ID}`;

  const cancelParams = new URLSearchParams(baseParams);
  cancelParams.set('payment_status', 'cancelled');
  cancelParams.set('invoice', invoiceNumber);
  cancelParams.set('rail', railParam);
  const cancelUrl = `${window.location.origin}${window.location.pathname}?${cancelParams.toString()}`;

  return { successUrl, cancelUrl };
}

/**
 * Creates a Stripe Checkout Session supporting Apple Pay, Google Pay, and international cards:
 *  1. Calls the server-side proxy `POST /api/payments/stripe/create-checkout-session` so
 *     `STRIPE_SECRET_KEY` never leaves the server.
 *  2. If the server has `STRIPE_SECRET_KEY` configured, returns the live `checkout.stripe.com` URL.
 *  3. If the server is running without `STRIPE_SECRET_KEY` yet, falls back gracefully to a
 *     validated HTTPS Stripe Payment Link (if configured in Studio settings) or a typed stub session.
 */
export async function createStripeCheckoutSession(
  params: StripeCheckoutSessionParams
): Promise<StripeCheckoutSessionResult> {
  const safeAmountCents = Math.max(
    50,
    Math.round(Number(params.amountCents) || Number(params.amountUsd) * 100 || 0)
  );
  const createdAtIso = new Date().toISOString();
  const safeRef = params.invoiceNumber.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'order';
  const returnUrls = buildPortalReturnUrls(params.invoiceNumber, params.walletMethod);
  const paymentLinkFallback = buildStripePaymentLinkUrl(
    params.stripePaymentLinkUrl,
    params.invoiceNumber,
    params.walletMethod
  );

  try {
    const response = await fetch(STRIPE_CHECKOUT_SESSION_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        invoiceId: params.invoiceId,
        invoiceNumber: params.invoiceNumber,
        brandName: params.brandName,
        amountCents: safeAmountCents,
        currency: 'usd',
        walletMethod: params.walletMethod,
        splitMode: params.splitMode,
        customerEmail: params.customerEmail,
        successUrl: params.successUrl || returnUrls.successUrl,
        cancelUrl: params.cancelUrl || returnUrls.cancelUrl,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      configured?: boolean;
      mode?: 'checkout_session' | 'stub';
      sessionId?: string;
      checkoutUrl?: string | null;
      error?: string;
      createdAtIso?: string;
    };

    if (response.ok && data.configured && data.sessionId) {
      const safeCheckoutUrl = sanitizeStripeCheckoutUrl(data.checkoutUrl);
      if (safeCheckoutUrl) {
        return {
          mode: 'checkout_session',
          sessionId: data.sessionId,
          checkoutUrl: safeCheckoutUrl,
          walletMethod: params.walletMethod,
          amountCents: safeAmountCents,
          currency: 'usd',
          invoiceNumber: params.invoiceNumber,
          createdAtIso: data.createdAtIso || createdAtIso,
        };
      }
    }

    if (!response.ok && data.error) {
      // If Stripe API returned a server error and a Payment Link is available, fall back smoothly;
      // otherwise surface the error cleanly without breaking the UI.
      if (paymentLinkFallback) {
        return {
          mode: 'payment_link',
          sessionId: `plink_${safeRef}_${params.walletMethod}`,
          checkoutUrl: paymentLinkFallback,
          walletMethod: params.walletMethod,
          amountCents: safeAmountCents,
          currency: 'usd',
          invoiceNumber: params.invoiceNumber,
          createdAtIso,
        };
      }
      throw new Error(data.error);
    }

    // Server responded cleanly with configured: false -> prefer configured HTTPS Payment Link if set
    if (paymentLinkFallback) {
      return {
        mode: 'payment_link',
        sessionId: `plink_${safeRef}_${params.walletMethod}`,
        checkoutUrl: paymentLinkFallback,
        walletMethod: params.walletMethod,
        amountCents: safeAmountCents,
        currency: 'usd',
        invoiceNumber: params.invoiceNumber,
        createdAtIso,
      };
    }

    return {
      mode: 'stub',
      sessionId: data.sessionId || `cs_stub_${safeRef}_${Date.now().toString(36)}`,
      checkoutUrl: null,
      walletMethod: params.walletMethod,
      amountCents: safeAmountCents,
      currency: 'usd',
      invoiceNumber: params.invoiceNumber,
      createdAtIso: data.createdAtIso || createdAtIso,
    };
  } catch (err) {
    if (paymentLinkFallback) {
      return {
        mode: 'payment_link',
        sessionId: `plink_${safeRef}_${params.walletMethod}`,
        checkoutUrl: paymentLinkFallback,
        walletMethod: params.walletMethod,
        amountCents: safeAmountCents,
        currency: 'usd',
        invoiceNumber: params.invoiceNumber,
        createdAtIso,
      };
    }
    throw err instanceof Error
      ? err
      : new Error('Unable to create Stripe checkout session.');
  }
}
