/**
 * Sub-Router 6: Commercial Instant Starter Kit ($10 USD) + Admin Packaging Studio
 * 100% Web Standards Cloudflare Workers router.
 *
 * Public Routes:
 *   GET  /api/starter-kit/public-config
 *   POST /api/starter-kit/checkout
 *   POST /api/payments/stripe/webhook
 *   POST /api/payments/lemonsqueezy/webhook
 *   GET  /api/starter-kit/verify
 *   GET  /api/starter-kit/download/:downloadToken
 *
 * Admin Routes (strictly protected by verifyAdminOrReject):
 *   GET  /api/admin/starter-kit/config
 *   PUT  /api/admin/starter-kit/config
 *   GET  /api/admin/starter-kit/orders
 *   PATCH /api/admin/starter-kit/orders/:id
 *   POST /api/admin/starter-kit/preview-zip
 */

import {
  type RouteDispatchContext,
  jsonResponse,
  resolveCoreD1,
  safeReadJson,
  verifyAdminOrReject,
} from './routeContext.ts';
import { hmacSha256Hex, verifyHmacSha256Signature } from '../crypto.ts';
import { buildSecurityHeaders, checkSlidingWindowRateLimit } from '../security.ts';
import {
  buildStarterKitCreditZaloScript,
  scheduleLeadAlert,
} from '../leadAlertNotifier.ts';
import {
  normalizeFunnelSessionId,
  recordFunnelAttributionD1,
} from '../funnelAttributionDb.ts';
import { upsertCrmProjectD1 } from '../projectCrmDb.ts';
import {
  createStarterKitOrderD1,
  getStarterKitOrderByIdD1,
  getStarterKitOrderBySessionIdD1,
  getStarterKitOrderByTokenD1,
  incrementStarterKitDownloadCountD1,
  listStarterKitOrdersD1,
  loadStarterKitConfig,
  markStarterKitOrderPaidD1,
  saveStarterKitConfig,
  updateStarterKitOrderAdminD1,
  updateStarterKitProviderSessionD1,
} from '../starterKitDb.ts';
import { generateStarterKitZip } from '../starterKitDocGenerator.ts';
import {
  buildStarterKitZipFilename,
  computeStarterKitPriceVnd,
  normalizeStarterKitConfig,
  toStarterKitPublicConfig,
  type StarterKitAdminConfig,
  type StarterKitOrderRecord,
  type StarterKitOrderStatus,
  type StarterKitPaymentProvider,
  type StarterKitSnapshot,
} from '../../types/starterKit.ts';

const STRIPE_SIGNATURE_TOLERANCE_SEC = 300; // 5 minutes

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verifies Stripe `Stripe-Signature: t=...,v1=...` using Web Crypto HMAC-SHA256.
 */
export async function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret: string,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<boolean> {
  const cleanSecret = webhookSecret.trim();
  const cleanHeader = signatureHeader.trim();
  if (!cleanSecret || !cleanHeader) return false;

  let timestamp = 0;
  const v1Signatures: string[] = [];
  for (const part of cleanHeader.split(',')) {
    const [k, v] = part.split('=').map((s) => s.trim());
    if (k === 't') {
      timestamp = Number(v) || 0;
    } else if (k === 'v1' && v && /^[0-9a-f]{64}$/i.test(v)) {
      v1Signatures.push(v.toLowerCase());
    }
  }

  if (!timestamp || v1Signatures.length === 0) return false;
  if (Math.abs(nowSec - timestamp) > STRIPE_SIGNATURE_TOLERANCE_SEC) return false;

  const expected = await hmacSha256Hex(`${timestamp}.${rawBody}`, cleanSecret);
  return v1Signatures.some((sig) => constantTimeEqual(expected, sig));
}

function buildPublicOrderSummary(order: StarterKitOrderRecord, origin: string) {
  const isExpired = Date.now() > Date.parse(order.expiresAt);
  const remainingDownloads = Math.max(0, order.maxDownloads - order.downloadCount);
  const creditCode = order.packagingConfig.creditBackEnabled
    ? `${order.packagingConfig.creditCodePrefix || 'KIT10'}-${order.orderCode}`
    : '';
  const zipFilename = buildStarterKitZipFilename(order.packagingConfig, {
    brandName: order.brandName,
    industrySlug: order.industrySlug,
    orderCode: order.orderCode,
    themeId: order.themeId,
  });

  return {
    id: order.id,
    orderCode: order.orderCode,
    brandName: order.brandName,
    industrySlug: order.industrySlug,
    themeId: order.themeId,
    paymentProvider: order.paymentProvider,
    amountCents: order.amountCents,
    currency: order.currency,
    status: isExpired && order.status === 'pending' ? 'expired' : order.status,
    downloadCount: order.downloadCount,
    maxDownloads: order.maxDownloads,
    remainingDownloads,
    expiresAt: order.expiresAt,
    isExpired,
    paidAt: order.paidAt,
    createdAt: order.createdAt,
    zipFilename,
    creditCode,
    downloadUrl:
      order.status === 'paid' && !isExpired && remainingDownloads > 0
        ? `${origin}/api/starter-kit/download/${encodeURIComponent(order.downloadToken)}`
        : null,
    affiliate: order.packagingConfig.affiliate,
    packagingSummary: {
      cfBindingsPreset: order.packagingConfig.packagingRules.cfBindingsPreset,
      includeGmailGuide: order.packagingConfig.packagingRules.includeGmailGuide,
      includeAiStudioPrompt: order.packagingConfig.packagingRules.includeAiStudioPrompt,
      includeGitHubActionsCi: order.packagingConfig.packagingRules.includeGitHubActionsCi,
      includeCommercialLicense: order.packagingConfig.packagingRules.includeCommercialLicense,
    },
  };
}

async function fetchPaypalAccessToken(
  clientId: string,
  clientSecret: string,
  mode: 'sandbox' | 'live'
): Promise<{ accessToken: string; apiBase: string } | null> {
  const apiBase =
    mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  const basic = btoa(`${clientId}:${clientSecret}`);
  const resp = await fetch(`${apiBase}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!resp.ok) return null;
  const data = (await resp.json().catch(() => ({}))) as { access_token?: string };
  if (!data.access_token) return null;
  return { accessToken: data.access_token, apiBase };
}

function buildZipDownloadResponse(
  zipBytes: Uint8Array,
  filename: string,
  corsHeaders: Record<string, string>,
  extraHeaders?: Record<string, string>
): Response {
  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 110) || 'starter-kit.zip';
  return new Response(zipBytes as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${safeFilename}"`,
      'Content-Length': String(zipBytes.byteLength),
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      ...buildSecurityHeaders(false),
      ...corsHeaders,
      ...(extraHeaders || {}),
    },
  });
}

export async function handleStarterKitRoutes(
  c: RouteDispatchContext
): Promise<Response | null> {
  const { request, url, pathname, method, env, ctx, corsHeaders, clientIp } = c;
  const baseOrigin = (env.APP_URL || url.origin).replace(/\/+$/, '');

  // =========================================================================
  // 1. PUBLIC: GET /api/starter-kit/public-config
  // =========================================================================
  if (pathname === '/api/starter-kit/public-config' && method === 'GET') {
    const { db } = resolveCoreD1(env);
    const config = await loadStarterKitConfig(env, db);
    return jsonResponse(
      {
        ok: true,
        config: toStarterKitPublicConfig(config),
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'public, max-age=30, stale-while-revalidate=60',
      }
    );
  }

  // =========================================================================
  // 2. PUBLIC: POST /api/starter-kit/checkout
  // =========================================================================
  if (pathname === '/api/starter-kit/checkout' && method === 'POST') {
    const rate = checkSlidingWindowRateLimit(`starter_kit_checkout:${clientIp}`, 15);
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Quá nhiều yêu cầu thanh toán. Vui lòng thử lại sau ít phút.' },
        429,
        { ...corsHeaders, 'Retry-After': String(rate.retryAfterSeconds) }
      );
    }

    const { db } = resolveCoreD1(env);
    const config = await loadStarterKitConfig(env, db);

    // Master Kill Switch Enforcement (strict 403)
    if (!config.enabled) {
      return jsonResponse(
        {
          error: 'Tính năng mua Starter Kit đang tạm đóng bởi Quản trị viên.',
          code: 'STARTER_KIT_DISABLED',
        },
        403,
        corsHeaders
      );
    }

    const body = await safeReadJson<{
      paymentProvider?: StarterKitPaymentProvider;
      customerEmail?: string;
      customerPhone?: string;
      snapshot?: Partial<StarterKitSnapshot>;
    }>(request);

    if (!body || !body.snapshot || typeof body.snapshot !== 'object') {
      return jsonResponse({ error: 'Thiếu thông tin bản cấu hình Demo (snapshot).' }, 400, corsHeaders);
    }

    const provider: StarterKitPaymentProvider =
      body.paymentProvider === 'lemonsqueezy' ||
      body.paymentProvider === 'paypal' ||
      body.paymentProvider === 'vietqr'
        ? body.paymentProvider
        : 'stripe';

    if (!config.gateways[provider]) {
      return jsonResponse(
        {
          error: `Cổng thanh toán ${provider} hiện chưa được bật.`,
          code: 'GATEWAY_DISABLED',
        },
        400,
        corsHeaders
      );
    }

    const customerEmail = String(body.customerEmail || '').trim().slice(0, 160);
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return jsonResponse({ error: 'Địa chỉ email không hợp lệ.' }, 400, corsHeaders);
    }
    const customerPhone = String(body.customerPhone || body.snapshot.phone || '')
      .trim()
      .slice(0, 40);

    const cleanBrand = String(body.snapshot.brandName || 'My Brand')
      .replace(/[\r\n\t<>]/g, ' ')
      .trim()
      .slice(0, 100);
    const cleanIndustrySlug = String(body.snapshot.industrySlug || 'nha-khoa')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 64) || 'nha-khoa';
    const cleanThemeId = String(body.snapshot.themeId || 'minimal_modern')
      .trim()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 48) || 'minimal_modern';

    const cleanSnapshot: StarterKitSnapshot = {
      brandName: cleanBrand || 'My Brand',
      industrySlug: cleanIndustrySlug,
      industryLabel: String(body.snapshot.industryLabel || '').trim().slice(0, 100) || undefined,
      themeId: cleanThemeId,
      accentHex:
        typeof body.snapshot.accentHex === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test(body.snapshot.accentHex.trim())
          ? body.snapshot.accentHex.trim()
          : undefined,
      tagline: String(body.snapshot.tagline || '').trim().slice(0, 220) || undefined,
      heroHeadline: String(body.snapshot.heroHeadline || '').trim().slice(0, 220) || undefined,
      heroSubheadline: String(body.snapshot.heroSubheadline || '').trim().slice(0, 420) || undefined,
      city: String(body.snapshot.city || '').trim().slice(0, 80) || undefined,
      phone: customerPhone || undefined,
      lang: body.snapshot.lang === 'en' ? 'en' : 'vi',
      sourceRoute:
        body.snapshot.sourceRoute === 'sketch' ? 'sketch' : 'demo',
      sketchToken: String(body.snapshot.sketchToken || '').trim().slice(0, 80) || undefined,
      selectedFeatureIds: Array.isArray(body.snapshot.selectedFeatureIds)
        ? body.snapshot.selectedFeatureIds.map((id) => String(id).trim().slice(0, 64)).filter(Boolean).slice(0, 24)
        : [],
      selectedFeatureTitles: Array.isArray(body.snapshot.selectedFeatureTitles)
        ? body.snapshot.selectedFeatureTitles.map((t) => String(t).trim().slice(0, 120)).filter(Boolean).slice(0, 24)
        : [],
    };

    const isVietQr = provider === 'vietqr';
    const priceVnd = computeStarterKitPriceVnd(config);
    const amountCents = isVietQr ? priceVnd : config.priceUsdCents;
    const currency = isVietQr ? 'VND' : 'USD';

    const order = await createStarterKitOrderD1(db, {
      brandName: cleanSnapshot.brandName,
      industrySlug: cleanSnapshot.industrySlug,
      themeId: cleanSnapshot.themeId,
      customerEmail,
      customerPhone,
      paymentProvider: provider,
      amountCents,
      currency,
      snapshot: cleanSnapshot,
      packagingConfig: config,
    });

    const successUrl = `${baseOrigin}/starter-kit/success?token=${encodeURIComponent(
      order.downloadToken
    )}`;
    const cancelUrl = `${baseOrigin}/mau/${encodeURIComponent(cleanSnapshot.industrySlug)}`;

    // Provider A: VietQR Napas 247 (Vietnam domestic)
    if (provider === 'vietqr') {
      const bankCode = (env.VIETQR_BANK_CODE || 'MB').trim().toUpperCase();
      const accountNumber = (env.VIETQR_ACCOUNT_NUMBER || '0909888999').trim();
      const accountName = (env.VIETQR_ACCOUNT_NAME || 'DUY VO STUDIO').trim();
      const transferContent = `KIT ${order.orderCode}`;
      const vietQrUrl = `https://img.vietqr.io/image/${encodeURIComponent(
        bankCode
      )}-${encodeURIComponent(accountNumber)}-compact2.png?amount=${priceVnd}&addInfo=${encodeURIComponent(
        transferContent
      )}&accountName=${encodeURIComponent(accountName)}`;

      return jsonResponse(
        {
          ok: true,
          configured: true,
          provider: 'vietqr',
          orderId: order.id,
          orderCode: order.orderCode,
          downloadToken: order.downloadToken,
          amountVnd: priceVnd,
          amountUsdCents: config.priceUsdCents,
          transferContent,
          vietQrUrl,
          bankInfo: { bankCode, accountNumber, accountName },
          verifyUrl: `${baseOrigin}/starter-kit/success?token=${encodeURIComponent(order.downloadToken)}`,
        },
        200,
        corsHeaders
      );
    }

    // Provider B: Stripe Checkout (Apple Pay, Google Pay, Cards)
    if (provider === 'stripe') {
      const stripeSecret = (env.STRIPE_SECRET_KEY || '').trim();
      if (!stripeSecret) {
        return jsonResponse(
          {
            ok: true,
            configured: false,
            mode: 'stub',
            provider: 'stripe',
            orderId: order.id,
            orderCode: order.orderCode,
            downloadToken: order.downloadToken,
            checkoutUrl: null,
            verifyUrl: successUrl,
            message:
              'STRIPE_SECRET_KEY chưa được cấu hình trên Cloudflare Worker Secrets. Bạn có thể chuyển sang VietQR hoặc Admin có thể duyệt đơn thủ công để test luồng tải ZIP.',
          },
          200,
          corsHeaders
        );
      }

      try {
        const formBody = new URLSearchParams();
        formBody.set('mode', 'payment');
        formBody.set('payment_method_types[0]', 'card');
        formBody.set('client_reference_id', order.orderCode);
        formBody.set('success_url', `${successUrl}&session_id={CHECKOUT_SESSION_ID}`);
        formBody.set('cancel_url', cancelUrl);
        formBody.set('line_items[0][quantity]', '1');
        formBody.set('line_items[0][price_data][currency]', 'usd');
        formBody.set('line_items[0][price_data][unit_amount]', String(config.priceUsdCents));
        formBody.set(
          'line_items[0][price_data][product_data][name]',
          `Instant Starter Kit — ${cleanSnapshot.brandName} (${order.orderCode})`
        );
        formBody.set(
          'line_items[0][price_data][product_data][description]',
          `Personalized React + Cloudflare Workers Source ZIP + AI Studio & Deploy Playbook (${cleanSnapshot.industrySlug})`
        );
        formBody.set('metadata[order_id]', order.id);
        formBody.set('metadata[order_code]', order.orderCode);
        formBody.set('metadata[download_token]', order.downloadToken);
        formBody.set('metadata[product_type]', 'starter_kit');
        if (customerEmail) {
          formBody.set('customer_email', customerEmail);
        }

        const stripeResp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeSecret}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formBody.toString(),
        });
        const stripeData = (await stripeResp.json().catch(() => ({}))) as {
          id?: string;
          url?: string;
          error?: { message?: string };
        };
        if (!stripeResp.ok || !stripeData.id || !stripeData.url) {
          return jsonResponse(
            {
              error:
                stripeData.error?.message ||
                'Không thể khởi tạo phiên Stripe Checkout. Vui lòng thử lại.',
            },
            502,
            corsHeaders
          );
        }

        await updateStarterKitProviderSessionD1(db, order.id, stripeData.id);
        return jsonResponse(
          {
            ok: true,
            configured: true,
            provider: 'stripe',
            orderId: order.id,
            orderCode: order.orderCode,
            downloadToken: order.downloadToken,
            sessionId: stripeData.id,
            checkoutUrl: stripeData.url,
          },
          200,
          corsHeaders
        );
      } catch {
        return jsonResponse(
          { error: 'Không thể kết nối tới cổng Stripe. Vui lòng thử lại.' },
          502,
          corsHeaders
        );
      }
    }

    // Provider C: Lemon Squeezy (Merchant of Record)
    if (provider === 'lemonsqueezy') {
      const lsKey = (env.LEMONSQUEEZY_API_KEY || '').trim();
      const lsStoreId = (env.LEMONSQUEEZY_STORE_ID || '').trim();
      const lsVariantId = (env.LEMONSQUEEZY_VARIANT_ID || '').trim();
      if (!lsKey || !lsStoreId || !lsVariantId) {
        return jsonResponse(
          {
            ok: true,
            configured: false,
            mode: 'stub',
            provider: 'lemonsqueezy',
            orderId: order.id,
            orderCode: order.orderCode,
            downloadToken: order.downloadToken,
            checkoutUrl: null,
            verifyUrl: successUrl,
            message:
              'LEMONSQUEEZY_API_KEY / STORE_ID / VARIANT_ID chưa được cấu hình trên Worker Secrets.',
          },
          200,
          corsHeaders
        );
      }

      try {
        const lsResp = await fetch('https://api.lemonsqueezy.com/v1/checkouts', {
          method: 'POST',
          headers: {
            Accept: 'application/vnd.api+json',
            'Content-Type': 'application/vnd.api+json',
            Authorization: `Bearer ${lsKey}`,
          },
          body: JSON.stringify({
            data: {
              type: 'checkouts',
              attributes: {
                custom_price: config.priceUsdCents,
                product_options: {
                  name: `Starter Kit — ${cleanSnapshot.brandName}`,
                  redirect_url: successUrl,
                },
                checkout_data: {
                  email: customerEmail || undefined,
                  custom: {
                    order_id: order.id,
                    order_code: order.orderCode,
                    download_token: order.downloadToken,
                  },
                },
              },
              relationships: {
                store: { data: { type: 'stores', id: lsStoreId } },
                variant: { data: { type: 'variants', id: lsVariantId } },
              },
            },
          }),
        });
        const lsData = (await lsResp.json().catch(() => ({}))) as {
          data?: { id?: string; attributes?: { url?: string } };
        };
        const checkoutUrl = lsData.data?.attributes?.url;
        if (!lsResp.ok || !checkoutUrl) {
          return jsonResponse(
            { error: 'Không thể khởi tạo phiên Lemon Squeezy Checkout.' },
            502,
            corsHeaders
          );
        }
        if (lsData.data?.id) {
          await updateStarterKitProviderSessionD1(db, order.id, lsData.data.id);
        }
        return jsonResponse(
          {
            ok: true,
            configured: true,
            provider: 'lemonsqueezy',
            orderId: order.id,
            orderCode: order.orderCode,
            downloadToken: order.downloadToken,
            checkoutUrl,
          },
          200,
          corsHeaders
        );
      } catch {
        return jsonResponse(
          { error: 'Không thể kết nối tới cổng Lemon Squeezy.' },
          502,
          corsHeaders
        );
      }
    }

    // Provider D: PayPal REST Checkout
    const ppClientId = (env.PAYPAL_CLIENT_ID || '').trim();
    const ppSecret = (env.PAYPAL_CLIENT_SECRET || '').trim();
    const ppMode: 'sandbox' | 'live' = env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox';
    if (!ppClientId || !ppSecret) {
      return jsonResponse(
        {
          ok: true,
          configured: false,
          mode: 'stub',
          provider: 'paypal',
          orderId: order.id,
          orderCode: order.orderCode,
          downloadToken: order.downloadToken,
          checkoutUrl: null,
          verifyUrl: successUrl,
          message: 'PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET chưa được cấu hình trên Worker Secrets.',
        },
        200,
        corsHeaders
      );
    }

    try {
      const auth = await fetchPaypalAccessToken(ppClientId, ppSecret, ppMode);
      if (!auth) {
        return jsonResponse({ error: 'Xác thực PayPal OAuth thất bại.' }, 502, corsHeaders);
      }
      const ppResp = await fetch(`${auth.apiBase}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: order.orderCode,
              custom_id: order.id,
              description: `Instant Starter Kit — ${cleanSnapshot.brandName}`,
              amount: {
                currency_code: 'USD',
                value: (config.priceUsdCents / 100).toFixed(2),
              },
            },
          ],
          application_context: {
            brand_name: 'DemoWeb0đ Studio',
            return_url: `${successUrl}&provider=paypal`,
            cancel_url: cancelUrl,
            user_action: 'PAY_NOW',
          },
        }),
      });
      const ppData = (await ppResp.json().catch(() => ({}))) as {
        id?: string;
        links?: Array<{ rel?: string; href?: string }>;
      };
      const approveUrl = ppData.links?.find((l) => l.rel === 'approve')?.href;
      if (!ppResp.ok || !ppData.id || !approveUrl) {
        return jsonResponse({ error: 'Không thể tạo đơn hàng PayPal.' }, 502, corsHeaders);
      }
      await updateStarterKitProviderSessionD1(db, order.id, ppData.id);
      return jsonResponse(
        {
          ok: true,
          configured: true,
          provider: 'paypal',
          orderId: order.id,
          orderCode: order.orderCode,
          downloadToken: order.downloadToken,
          paypalOrderId: ppData.id,
          checkoutUrl: approveUrl,
        },
        200,
        corsHeaders
      );
    } catch {
      return jsonResponse({ error: 'Không thể kết nối tới cổng PayPal.' }, 502, corsHeaders);
    }
  }

  // =========================================================================
  // 3. PUBLIC WEBHOOK: POST /api/payments/stripe/webhook
  // =========================================================================
  if (pathname === '/api/payments/stripe/webhook' && method === 'POST') {
    const webhookSecret = (env.STRIPE_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
      return jsonResponse(
        { error: 'STRIPE_WEBHOOK_SECRET is not configured on Edge runtime.' },
        503,
        corsHeaders
      );
    }

    const rawBody = await request.text();
    const sigHeader = request.headers.get('stripe-signature') || '';
    const valid = await verifyStripeWebhookSignature(rawBody, sigHeader, webhookSecret);
    if (!valid) {
      return jsonResponse({ error: 'Invalid Stripe webhook signature.' }, 401, corsHeaders);
    }

    let event: {
      type?: string;
      data?: {
        object?: {
          id?: string;
          payment_status?: string;
          metadata?: Record<string, string>;
        };
      };
    } = {};
    try {
      event = JSON.parse(rawBody) as typeof event;
    } catch {
      return jsonResponse({ error: 'Invalid JSON payload.' }, 400, corsHeaders);
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data?.object;
      if (session && session.payment_status === 'paid') {
        const { db } = resolveCoreD1(env);
        const orderId = session.metadata?.order_id || '';
        const order = orderId
          ? await getStarterKitOrderByIdD1(db, orderId)
          : session.id
            ? await getStarterKitOrderBySessionIdD1(db, session.id)
            : null;

        if (order) {
          const paid = await markStarterKitOrderPaidD1(db, order.id, session.id);
          if (paid) {
            const creditVnd =
              paid.currency === 'VND'
                ? paid.amountCents
                : Math.max(250_000, Math.round((paid.amountCents / 100) * 25_000));
            const downloadUrl = `${baseOrigin}/starter-kit/success?token=${encodeURIComponent(paid.downloadToken)}`;
            await recordFunnelAttributionD1(db, {
              funnelSessionId: normalizeFunnelSessionId(paid.orderCode),
              entryChannel: 'starter_kit',
              industrySlug: paid.industrySlug,
              sketchToken: paid.snapshot?.sketchToken,
              starterKitOrderCode: paid.orderCode,
              intentTier: 'P1_URGENT',
              outcomeStatus: 'starter_kit_paid',
            });
            if (db) {
              await upsertCrmProjectD1(db, {
                requestCode: paid.orderCode,
                brandName: paid.brandName,
                clientName: paid.customerEmail || paid.brandName,
                industry: paid.industrySlug,
                priority: 'vip',
                stage: 'intake',
                leadSource: 'starter_kit',
                tags: ['P1_HOT_VIP', 'starter-kit-paid'],
                packageScope: `Starter Kit VIP ($${(paid.amountCents / 100).toFixed(0)} — Hoàn 100% cọc)`,
                demoUrl: downloadUrl,
                adminPrivateNotes: `P1_HOT_VIP | Starter Kit đã thanh toán | Credit ${creditVnd.toLocaleString('vi-VN')}đ`,
              }).catch(() => undefined);
            }
            scheduleLeadAlert(ctx, env, {
              eventType: 'radar_l3_starter_kit',
              requestCode: paid.orderCode,
              brandName: `${paid.brandName} (Starter Kit $${(paid.amountCents / 100).toFixed(2)})`,
              clientName: paid.customerEmail || paid.brandName,
              starterKitOrderCode: paid.orderCode,
              starterKitCreditVnd: creditVnd,
              depositReference: `Stripe ${session.id || paid.orderCode}`,
              dealUrl: downloadUrl,
              zaloScriptVi: buildStarterKitCreditZaloScript({
                clientName: paid.customerEmail || 'anh/chị',
                brandName: paid.brandName,
                orderCode: paid.orderCode,
                creditVnd,
                dealUrl: downloadUrl,
              }),
            });
          }
          return jsonResponse({ ok: true, received: true, unlockedOrderId: order.id }, 200, corsHeaders);
        }
      }
    }

    return jsonResponse({ ok: true, received: true }, 200, corsHeaders);
  }

  // =========================================================================
  // 3B. PUBLIC WEBHOOK: POST /api/payments/lemonsqueezy/webhook
  // =========================================================================
  if (pathname === '/api/payments/lemonsqueezy/webhook' && method === 'POST') {
    const lsSecret = (env.LEMONSQUEEZY_WEBHOOK_SECRET || '').trim();
    if (!lsSecret) {
      return jsonResponse({ error: 'LEMONSQUEEZY_WEBHOOK_SECRET is not configured.' }, 503, corsHeaders);
    }
    const rawBody = await request.text();
    const sig = request.headers.get('x-signature') || '';
    const valid = await verifyHmacSha256Signature(rawBody, sig, lsSecret);
    if (!valid) {
      return jsonResponse({ error: 'Invalid Lemon Squeezy signature.' }, 401, corsHeaders);
    }
    let payload: {
      meta?: { event_name?: string; custom_data?: { order_id?: string } };
      data?: { id?: string; attributes?: { status?: string } };
    } = {};
    try {
      payload = JSON.parse(rawBody) as typeof payload;
    } catch {
      return jsonResponse({ error: 'Invalid JSON payload.' }, 400, corsHeaders);
    }
    const eventName = payload.meta?.event_name || '';
    const orderId = payload.meta?.custom_data?.order_id || '';
    if ((eventName === 'order_created' || eventName === 'order_paid') && orderId) {
      const { db } = resolveCoreD1(env);
      const paid = await markStarterKitOrderPaidD1(db, orderId, payload.data?.id);
      if (paid) {
        const creditVnd =
          paid.currency === 'VND'
            ? paid.amountCents
            : Math.max(250_000, Math.round((paid.amountCents / 100) * 25_000));
        const downloadUrl = `${baseOrigin}/starter-kit/success?token=${encodeURIComponent(paid.downloadToken)}`;
        await recordFunnelAttributionD1(db, {
          funnelSessionId: normalizeFunnelSessionId(paid.orderCode),
          entryChannel: 'starter_kit',
          industrySlug: paid.industrySlug,
          sketchToken: paid.snapshot?.sketchToken,
          starterKitOrderCode: paid.orderCode,
          intentTier: 'P1_URGENT',
          outcomeStatus: 'starter_kit_paid',
        });
        if (db) {
          await upsertCrmProjectD1(db, {
            requestCode: paid.orderCode,
            brandName: paid.brandName,
            clientName: paid.customerEmail || paid.brandName,
            industry: paid.industrySlug,
            priority: 'vip',
            stage: 'intake',
            leadSource: 'starter_kit',
            tags: ['P1_HOT_VIP', 'starter-kit-paid'],
            packageScope: `Starter Kit VIP ($${(paid.amountCents / 100).toFixed(0)} — Hoàn 100% cọc)`,
            demoUrl: downloadUrl,
            adminPrivateNotes: `P1_HOT_VIP | Starter Kit đã thanh toán | Credit ${creditVnd.toLocaleString('vi-VN')}đ`,
          }).catch(() => undefined);
        }
        scheduleLeadAlert(ctx, env, {
          eventType: 'radar_l3_starter_kit',
          requestCode: paid.orderCode,
          brandName: `${paid.brandName} (Starter Kit)`,
          clientName: paid.customerEmail || paid.brandName,
          starterKitOrderCode: paid.orderCode,
          starterKitCreditVnd: creditVnd,
          dealUrl: downloadUrl,
          zaloScriptVi: buildStarterKitCreditZaloScript({
            clientName: paid.customerEmail || 'anh/chị',
            brandName: paid.brandName,
            orderCode: paid.orderCode,
            creditVnd,
            dealUrl: downloadUrl,
          }),
        });
      }
    }
    return jsonResponse({ ok: true, received: true }, 200, corsHeaders);
  }

  // =========================================================================
  // 4. PUBLIC: GET /api/starter-kit/verify
  // =========================================================================
  if (pathname === '/api/starter-kit/verify' && method === 'GET') {
    const token = (url.searchParams.get('token') || '').trim();
    if (!token || !/^skt_[a-f0-9]{24,80}$/i.test(token)) {
      return jsonResponse({ error: 'Token xác thực đơn hàng không hợp lệ.' }, 400, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    let order = await getStarterKitOrderByTokenD1(db, token);
    if (!order) {
      return jsonResponse({ error: 'Không tìm thấy đơn hàng Starter Kit.' }, 404, corsHeaders);
    }

    // Server-side verification fallback if Stripe redirect arrived before webhook
    const sessionId = (url.searchParams.get('session_id') || '').trim();
    if (order.status === 'pending' && sessionId && env.STRIPE_SECRET_KEY) {
      try {
        const stripeResp = await fetch(
          `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
          {
            headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY.trim()}` },
          }
        );
        if (stripeResp.ok) {
          const s = (await stripeResp.json().catch(() => ({}))) as {
            id?: string;
            payment_status?: string;
            metadata?: Record<string, string>;
          };
          const matchesOrder =
            s.metadata?.order_id === order.id ||
            (Boolean(order.providerSessionId) && s.id === order.providerSessionId);
          if (s.payment_status === 'paid' && matchesOrder) {
            const paid = await markStarterKitOrderPaidD1(db, order.id, s.id);
            if (paid) order = paid;
          }
        }
      } catch {
        // Non-fatal: keep pending until webhook arrives
      }
    }

    // Server-side PayPal capture if returning from PayPal approval
    const paypalOrderId = (
      url.searchParams.get('paypal_order_id') ||
      (url.searchParams.get('provider') === 'paypal' ? order.providerSessionId : '')
    ).trim();
    if (
      order.status === 'pending' &&
      order.paymentProvider === 'paypal' &&
      paypalOrderId &&
      env.PAYPAL_CLIENT_ID &&
      env.PAYPAL_CLIENT_SECRET
    ) {
      try {
        const ppMode: 'sandbox' | 'live' = env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox';
        const auth = await fetchPaypalAccessToken(
          env.PAYPAL_CLIENT_ID.trim(),
          env.PAYPAL_CLIENT_SECRET.trim(),
          ppMode
        );
        if (auth) {
          const capResp = await fetch(
            `${auth.apiBase}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${auth.accessToken}`,
                'Content-Type': 'application/json',
              },
            }
          );
          const capData = (await capResp.json().catch(() => ({}))) as { status?: string };
          if (capResp.ok && capData.status === 'COMPLETED') {
            const paid = await markStarterKitOrderPaidD1(db, order.id, paypalOrderId);
            if (paid) order = paid;
          }
        }
      } catch {
        // Non-fatal
      }
    }

    return jsonResponse(
      {
        ok: true,
        order: buildPublicOrderSummary(order, baseOrigin),
      },
      200,
      { ...corsHeaders, 'Cache-Control': 'no-store' }
    );
  }

  // =========================================================================
  // 5. PUBLIC: GET /api/starter-kit/download/:downloadToken
  // =========================================================================
  const downloadMatch = pathname.match(/^\/api\/starter-kit\/download\/([a-zA-Z0-9_-]{16,120})$/);
  if (downloadMatch && method === 'GET') {
    const token = downloadMatch[1];
    const { db } = resolveCoreD1(env);
    const order = await getStarterKitOrderByTokenD1(db, token);

    if (!order) {
      return jsonResponse({ error: 'Liên kết tải xuống không tồn tại.' }, 404, corsHeaders);
    }

    if (order.status !== 'paid') {
      return jsonResponse(
        {
          error: 'Đơn hàng chưa hoàn tất thanh toán. Không thể tải tệp .zip.',
          code: 'ORDER_NOT_PAID',
          status: order.status,
        },
        403,
        corsHeaders
      );
    }

    if (Date.now() > Date.parse(order.expiresAt)) {
      return jsonResponse(
        {
          error: 'Liên kết tải xuống đã hết hạn. Vui lòng liên hệ Zalo kèm mã đơn để gia hạn.',
          code: 'LINK_EXPIRED',
        },
        410,
        corsHeaders
      );
    }

    if (order.downloadCount >= order.maxDownloads) {
      return jsonResponse(
        {
          error: `Đã hết số lượt tải cho phép (${order.maxDownloads} lượt). Liên hệ hỗ trợ để cấp thêm lượt.`,
          code: 'DOWNLOAD_LIMIT_REACHED',
        },
        429,
        corsHeaders
      );
    }

    const bundle = await generateStarterKitZip({
      orderCode: order.orderCode,
      snapshot: order.snapshot,
      config: order.packagingConfig,
      issuedAtIso: order.paidAt || order.createdAt,
    });

    await incrementStarterKitDownloadCountD1(db, order.id);

    return buildZipDownloadResponse(bundle.zipBytes, bundle.filename, corsHeaders, {
      'X-Starter-Kit-Order': order.orderCode,
    });
  }

  // =========================================================================
  // ADMIN ROUTES (Strictly Protected by verifyAdminOrReject)
  // =========================================================================

  if (pathname === '/api/admin/starter-kit/config' && method === 'GET') {
    const auth = await verifyAdminOrReject(c);
    if (!auth.ok) return auth.response;

    const { db } = resolveCoreD1(env);
    const config = await loadStarterKitConfig(env, db);
    return jsonResponse(
      {
        ok: true,
        config,
        publicConfig: toStarterKitPublicConfig(config),
        envStatus: {
          stripeSecretConfigured: Boolean((env.STRIPE_SECRET_KEY || '').trim()),
          stripeWebhookConfigured: Boolean((env.STRIPE_WEBHOOK_SECRET || '').trim()),
          lemonsqueezyConfigured: Boolean(
            (env.LEMONSQUEEZY_API_KEY || '').trim() &&
              (env.LEMONSQUEEZY_STORE_ID || '').trim() &&
              (env.LEMONSQUEEZY_VARIANT_ID || '').trim()
          ),
          paypalConfigured: Boolean(
            (env.PAYPAL_CLIENT_ID || '').trim() && (env.PAYPAL_CLIENT_SECRET || '').trim()
          ),
          vietqrConfigured: true,
        },
      },
      200,
      corsHeaders
    );
  }

  if (pathname === '/api/admin/starter-kit/config' && method === 'PUT') {
    const auth = await verifyAdminOrReject(c);
    if (!auth.ok) return auth.response;

    const body = await safeReadJson<Partial<StarterKitAdminConfig>>(request);
    if (!body || typeof body !== 'object') {
      return jsonResponse({ error: 'Invalid Starter Kit config payload.' }, 400, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    const saved = await saveStarterKitConfig(env, db, body, auth.email || 'admin');
    return jsonResponse(
      {
        ok: true,
        config: saved.config,
        publicConfig: toStarterKitPublicConfig(saved.config),
        kvSaved: saved.kvSaved,
        d1Saved: saved.d1Saved,
      },
      200,
      corsHeaders
    );
  }

  if (pathname === '/api/admin/starter-kit/orders' && method === 'GET') {
    const auth = await verifyAdminOrReject(c);
    if (!auth.ok) return auth.response;

    const { db } = resolveCoreD1(env);
    const rawStatus = (url.searchParams.get('status') || 'all').trim() as
      | StarterKitOrderStatus
      | 'all';
    const q = (url.searchParams.get('q') || '').trim();
    const result = await listStarterKitOrdersD1(db, { status: rawStatus, query: q, limit: 150 });

    return jsonResponse(
      {
        ok: true,
        orders: result.orders,
        kpi: result.kpi,
      },
      200,
      corsHeaders
    );
  }

  const adminOrderPatchMatch = pathname.match(
    /^\/api\/admin\/starter-kit\/orders\/([a-zA-Z0-9_-]{4,96})$/
  );
  if (adminOrderPatchMatch && method === 'PATCH') {
    const auth = await verifyAdminOrReject(c);
    if (!auth.ok) return auth.response;

    const orderId = adminOrderPatchMatch[1];
    const body = await safeReadJson<{
      action?: 'mark_paid' | 'add_downloads' | 'refund' | 'expire';
      addDownloads?: number;
      extendDays?: number;
    }>(request);

    if (!body?.action) {
      return jsonResponse({ error: 'Missing action (mark_paid | add_downloads | refund | expire).' }, 400, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    const updated = await updateStarterKitOrderAdminD1(db, orderId, body);
    if (!updated) {
      return jsonResponse({ error: 'Starter Kit order not found.' }, 404, corsHeaders);
    }
    return jsonResponse({ ok: true, order: updated }, 200, corsHeaders);
  }

  if (pathname === '/api/admin/starter-kit/preview-zip' && method === 'POST') {
    const auth = await verifyAdminOrReject(c);
    if (!auth.ok) return auth.response;

    const body = await safeReadJson<{
      configOverride?: Partial<StarterKitAdminConfig>;
      snapshot?: Partial<StarterKitSnapshot>;
    }>(request);

    const { db } = resolveCoreD1(env);
    const persistedConfig = await loadStarterKitConfig(env, db);
    const effectiveConfig = body?.configOverride
      ? normalizeStarterKitConfig(body.configOverride)
      : persistedConfig;

    const previewSnapshot: StarterKitSnapshot = {
      brandName: String(body?.snapshot?.brandName || 'Nha Khoa An Tâm').trim().slice(0, 100),
      industrySlug: String(body?.snapshot?.industrySlug || 'nha-khoa').trim().toLowerCase().slice(0, 64),
      industryLabel: String(body?.snapshot?.industryLabel || 'Nha khoa & Y tế').trim().slice(0, 100),
      themeId: String(body?.snapshot?.themeId || 'minimal_modern').trim().slice(0, 48),
      accentHex: body?.snapshot?.accentHex || '#0F766E',
      tagline: body?.snapshot?.tagline || 'Chăm sóc nụ cười chuẩn y khoa & đặt lịch nhanh 24/7',
      heroHeadline: body?.snapshot?.heroHeadline || 'Nha Khoa An Tâm — Đặt Lịch Khám Chỉ 30 Giây',
      heroSubheadline:
        body?.snapshot?.heroSubheadline ||
        'Bản mẫu Preview ZIP sinh trực tiếp từ Admin Packaging Studio (Cloudflare Workers Pure Code).',
      city: body?.snapshot?.city || 'TP. Hồ Chí Minh',
      phone: body?.snapshot?.phone || '0901 234 567',
      lang: body?.snapshot?.lang === 'en' ? 'en' : 'vi',
      sourceRoute: 'admin_preview',
      selectedFeatureIds: body?.snapshot?.selectedFeatureIds || ['adv-booking-calendar'],
    };

    const bundle = await generateStarterKitZip({
      orderCode: 'KIT-PREVIEW',
      snapshot: previewSnapshot,
      config: effectiveConfig,
    });

    return buildZipDownloadResponse(bundle.zipBytes, bundle.filename, corsHeaders, {
      'X-Starter-Kit-Preview': 'true',
      'X-Starter-Kit-File-Count': String(bundle.entries.length),
    });
  }

  return null;
}
