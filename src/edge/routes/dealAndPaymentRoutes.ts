/**
 * Sub-Router 3: Deal Room 2.0, Stripe Checkout, VietQR Reconciliation Webhook, Webhook Proxy & Security Helpers
 */

import {
  type RouteDispatchContext,
  type EdgeWebhookDeliveryLog,
  EDGE_WEBHOOK_LOGS,
  resolveCoreD1,
  resolveCoreKv,
  recordEdgeWebhookLog,
  classifyEdgeWebhookProvider,
  jsonResponse,
  safeReadJson,
} from './routeContext.ts';
import {
  decryptSensitiveValue,
  encryptSensitiveValue,
  maskEmailForStorage,
  maskPhoneForStorage,
  sha256Hex,
  verifyHmacSha256Signature,
} from '../crypto.ts';
import {
  updateCoreOrderStatusD1,
} from '../cloudflareDb.ts';
import {
  runPreflightDemoQa,
} from '../preflightQaEngine.ts';
import {
  computeDealRoomEffectivePricing,
  type DealRoomAddonOption,
  type DealRoomQaComparison,
  type DealRoomStatus,
  type DealTelemetryEventType,
} from '../../types/dealRoom.ts';
import {
  applyStarterKitCreditToDealD1,
  createOrGetDraftDealFromSketchD1,
  getDealRoomByTokenD1,
  listDealRoomsD1,
  listPublicCaseStudiesD1,
  listRecentDealTelemetryD1,
  recordDealObjectionD1,
  recordDealTelemetryD1,
  updateDealRoomClientActionD1,
  updateDealRoomQaComparisonD1,
  upsertDealRoomD1,
  type DealObjectionReason,
  type SelfServePackageTier,
} from '../dealRoomDb.ts';
import {
  getDemoSketchByTokenD1,
  isValidSketchToken,
} from '../demoSketchesDb.ts';
import {
  normalizeFunnelSessionId,
  recordFunnelAttributionD1,
} from '../funnelAttributionDb.ts';
import {
  buildGoldenMomentZaloScript,
  buildStarterKitCreditZaloScript,
  scheduleLeadAlert,
  shouldTriggerGoldenMoment,
} from '../leadAlertNotifier.ts';
import type {
  ProjectCrmUpsertPayload,
} from '../../types/projectCrm.ts';
import {
  addCrmProjectEventD1,
  applyVietQrDepositReconciliationD1,
  upsertCrmProjectD1,
} from '../projectCrmDb.ts';
import {
  getStarterKitOrderByOrderCodeD1,
  markStarterKitOrderPaidD1,
} from '../starterKitDb.ts';
import {
  checkSlidingWindowRateLimit,
  checkSubmissionCooldown,
  DEFAULT_ALLOWED_WEBHOOK_HOSTS,
  extractClientIp,
  loadDynamicAdminEmails,
  recordSubmissionCooldown,
  saveDynamicAdminEmails,
  validateSafeWebhookUrl,
  verifyFirebaseAdminBearer,
  verifyTurnstileToken,
} from '../security.ts';
import type { FormBehaviorTelemetry } from '../../utils/formBehaviorTracker.ts';
import {
  evaluateLeadIntent,
  type LeadIntentAssessment,
} from '../leadIntentScorer.ts';
import {
  provisionInstantCloudflareDemo,
  scheduleAutoDemoBackgroundEscalation,
  type AutoDemoIntakeBrief,
  type InstantAutoDemoResult,
} from '../autoDemoPipeline.ts';

export async function handleDealAndPaymentRoutes(c: RouteDispatchContext): Promise<Response | null> {
  const { request, url, pathname, method, env, ctx, corsHeaders, clientIp, projectId } = c;
  const dealPathname = pathname.startsWith('/api/deal-room/')
    ? pathname.replace(/^\/api\/deal-room\//, '/api/deals/')
    : pathname;

  // Route 2: POST /api/security/prepare-submission
  // Verifies Honeypot, Time-Trap, optional Turnstile, Layer-2 Anti-Spam Cooldown (Admin exempt),
  // and optionally seals PII via AES-256-GCM.
  if (pathname === '/api/security/prepare-submission' && method === 'POST') {
    const body = await safeReadJson<{
      phoneZalo?: string;
      email?: string;
      enablePiiEncryption?: boolean;
      honeypotValue?: string;
      elapsedSeconds?: number;
      minFormSeconds?: number;
      enableTimeTrap?: boolean;
      enableTurnstile?: boolean;
      turnstileToken?: string;
      cooldownHours?: number;
      behaviorTelemetry?: Partial<FormBehaviorTelemetry>;
      intakeBrief?: {
        requestCode?: string;
        fullName?: string;
        brandName?: string;
        industry?: string;
        websiteType?: string;
        preferredStyle?: string;
        timeline?: string;
        contactChannel?: string;
        packageScope?: string;
        contractValueVnd?: number;
        clientVisionSummary?: string;
        existingDomain?: string;
        referralCode?: string;
      };
    }>(request);

    if (!body) {
      return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
    }

    if (body.honeypotValue && body.honeypotValue.trim().length > 0) {
      return jsonResponse(
        { error: 'Bot submission rejected.', code: 'HONEYPOT_TRIGGERED' },
        403,
        corsHeaders
      );
    }

    if (body.enableTimeTrap) {
      const minSec = Math.max(1, Math.min(60, Number(body.minFormSeconds) || 4));
      if (typeof body.elapsedSeconds === 'number' && body.elapsedSeconds < minSec) {
        return jsonResponse(
          {
            error: 'Form submitted unusually fast. Please review and try again.',
            code: 'TIME_TRAP',
          },
          429,
          corsHeaders
        );
      }
    }

    if (body.enableTurnstile && env.TURNSTILE_SECRET_KEY) {
      const tsCheck = await verifyTurnstileToken(
        body.turnstileToken || '',
        env.TURNSTILE_SECRET_KEY,
        clientIp
      );
      if (!tsCheck.success) {
        return jsonResponse(
          { error: 'Turnstile human verification failed.', code: 'TURNSTILE_FAILED' },
          403,
          corsHeaders
        );
      }
    }

    const phone = String(body.phoneZalo || '').trim();
    const email = String(body.email || '').trim();

    // Layer 2 Anti-Spam Cooldown (IP + SHA-256 email hash), automatically exempted for verified Admin
    const rawCooldownHours =
      typeof body.cooldownHours === 'number' && Number.isFinite(body.cooldownHours)
        ? Math.max(0, Math.min(168, body.cooldownHours))
        : 24;

    let isVerifiedAdmin = false;
    const authHeader = request.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const adminCheck = await verifyFirebaseAdminBearer(authHeader, projectId, resolveCoreKv(env));
      isVerifiedAdmin = adminCheck.ok;
    }

    const cooldownKeys: string[] = [];
    if (!isVerifiedAdmin && rawCooldownHours > 0) {
      cooldownKeys.push(`ip:${clientIp}`);
      if (email) {
        const emailHash = (await sha256Hex(email.toLowerCase())).slice(0, 24);
        cooldownKeys.push(`email:${emailHash}`);
      }
      const cooldownStatus = checkSubmissionCooldown(cooldownKeys, rawCooldownHours);
      if (!cooldownStatus.allowed) {
        return jsonResponse(
          {
            error:
              'Bạn vừa gửi yêu cầu gần đây. Vui lòng đợi hết thời gian chờ trước khi gửi yêu cầu mới.',
            code: 'SUBMISSION_COOLDOWN',
            retryAfterSeconds: cooldownStatus.retryAfterSeconds,
          },
          429,
          { ...corsHeaders, 'Retry-After': String(cooldownStatus.retryAfterSeconds) }
        );
      }
    }

    // Pure-code (< 5ms) Lead Intent Scoring + Instant Cloudflare Auto-Demo Pipeline
    let crmSynced = false;
    let crmProjectId: string | undefined;
    let intentAssessment: LeadIntentAssessment | undefined;
    let autoDemo: InstantAutoDemoResult | undefined;

    const brief = body.intakeBrief;
    if (brief && typeof brief === 'object' && brief.requestCode && (brief.fullName || brief.brandName)) {
      const cleanCode = String(brief.requestCode).trim().slice(0, 48);
      const cleanClient = String(brief.fullName || '').trim().slice(0, 120);
      const cleanBrand = String(brief.brandName || cleanClient).trim().slice(0, 140);
      const cleanIndustry = String(brief.industry || '').trim().slice(0, 120);
      const cleanChannel = String(brief.contactChannel || 'zalo').trim().slice(0, 32);
      const cleanDomain = String(brief.existingDomain || '').trim().slice(0, 180);
      const cleanScope = String(brief.packageScope || '').trim().slice(0, 160);
      const cleanSummary = String(brief.clientVisionSummary || '').trim().slice(0, 2000);
      const cleanWebsiteType = String(brief.websiteType || '').trim().slice(0, 48);
      const cleanPreferredStyle = String(brief.preferredStyle || '').trim().slice(0, 48);
      const cleanTimeline = String(brief.timeline || '').trim().slice(0, 64);
      const rawReferralCode = String(brief.referralCode || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 40);
      const cleanReferralCode = /^[A-Z0-9_-]{4,40}$/.test(rawReferralCode)
        ? rawReferralCode
        : '';
      const estValue =
        typeof brief.contractValueVnd === 'number' &&
        Number.isFinite(brief.contractValueVnd) &&
        brief.contractValueVnd >= 0
          ? Math.min(5_000_000_000, Math.round(brief.contractValueVnd))
          : 0;

      // Step A: Pure-code deterministic intent scoring (< 5ms, 0 LLM tokens)
      intentAssessment = evaluateLeadIntent({
        fullName: cleanClient,
        brandName: cleanBrand,
        phoneZalo: phone,
        email,
        industry: cleanIndustry,
        websiteType: cleanWebsiteType,
        clientVisionSummary: cleanSummary,
        existingDomain: cleanDomain,
        packageScope: cleanScope,
        timeline: cleanTimeline,
        referralCode: cleanReferralCode,
        elapsedSeconds: body.elapsedSeconds,
        behaviorTelemetry: body.behaviorTelemetry,
      });

      const autoDemoBrief: AutoDemoIntakeBrief = {
        requestCode: cleanCode,
        fullName: cleanClient || cleanBrand,
        brandName: cleanBrand,
        industry: cleanIndustry,
        websiteType: cleanWebsiteType,
        preferredStyle: cleanPreferredStyle,
        contactChannel: cleanChannel,
        packageScope: cleanScope,
        contractValueVnd: estValue,
        clientVisionSummary: cleanSummary,
        existingDomain: cleanDomain,
        email,
        phoneZalo: phone,
      };

      // Step B: Speed 1 (< 1.5s) — Instant Cloudflare KV + D1 Auto-Demo (skipped for P4_NOISE_TEST)
      try {
        autoDemo = await provisionInstantCloudflareDemo({
          env,
          brief: autoDemoBrief,
          intent: intentAssessment,
          origin: url.origin,
        });
      } catch {
        autoDemo = undefined;
      }

      // Step C: Persist verified client brief + Intent Score + Auto-Demo URL into D1 Project CRM 360°
      const { db } = resolveCoreD1(env);
      if (db) {
        try {
          const crmTags: string[] = [];
          if (intentAssessment.tier === 'P1_URGENT') crmTags.push('vip-intent', 'auto-demo');
          else if (intentAssessment.tier === 'P2_GENUINE') crmTags.push('khach-that', 'auto-demo');
          else if (intentAssessment.tier === 'P3_EXPLORING') crmTags.push('tham-khao', 'auto-demo');
          else crmTags.push('noise');

          if (cleanReferralCode) {
            crmTags.push('referral', `ref:${cleanReferralCode}`);
          }

          const crmPayload: ProjectCrmUpsertPayload = {
            requestCode: cleanCode,
            dealToken: autoDemo?.dealToken || '',
            clientName: cleanClient || cleanBrand,
            brandName: cleanBrand,
            industry: cleanIndustry,
            phoneZalo: phone.slice(0, 80),
            email: email.slice(0, 140),
            contactChannel: cleanChannel,
            leadSource: cleanReferralCode ? 'client_referral' : 'website_intake_form',
            priority: intentAssessment.crmPriority,
            tags: crmTags,
            stage: autoDemo?.provisioned ? 'demo' : 'intake',
            demoUrl: autoDemo?.provisioned ? autoDemo.demoUrl : '',
            autoDemoUrl: autoDemo?.provisioned ? autoDemo.demoUrl : '',
            dealRoomUrl: autoDemo?.dealRoomUrl || '',
            domainName: cleanDomain,
            packageScope: cleanScope,
            contractValueVnd: estValue,
            clientVisionSummary: cleanSummary,
            intentScore: intentAssessment.score,
            intentTier: intentAssessment.tier,
            intentFlags: intentAssessment.flags,
            intentSummary: intentAssessment.summaryReasonVi,
            nextAction:
              intentAssessment.tier === 'P4_NOISE_TEST'
                ? 'Hồ sơ nghi điền thử/nhiễu (P4) — chỉ kiểm tra lại nếu khách chủ động nhắn Zalo'
                : autoDemo?.provisioned
                  ? `Liên hệ khách qua ${cleanChannel} — Bản Demo sống đã khởi tạo (${intentAssessment.tier} · ${intentAssessment.score}đ)`
                  : 'Liên hệ khách qua ' + cleanChannel + ' & gửi bản Demo phác thảo',
          };

          const saved = await upsertCrmProjectD1(db, crmPayload);
          crmSynced = true;
          crmProjectId = saved.project.id;

          if (saved.created) {
            await addCrmProjectEventD1(db, saved.project.id, {
              category: 'client_idea',
              title: `Khách gửi phiếu ý tưởng mới (${cleanCode}) · ${intentAssessment.tier} (${intentAssessment.score}đ)`,
              content:
                [
                  cleanSummary ||
                    `Thương hiệu ${cleanBrand}${cleanIndustry ? ` · Ngành ${cleanIndustry}` : ''}${cleanScope ? ` · Dự kiến ${cleanScope}` : ''}.`,
                  cleanReferralCode ? `Mã đối tác giới thiệu: ${cleanReferralCode} (+10đ tin cậy)` : '',
                  `Phân loại hành vi: ${intentAssessment.summaryReasonVi}`,
                  autoDemo?.provisioned ? `Auto-Demo Cloudflare: ${autoDemo.demoUrl}` : 'Không cấp phát Auto-Demo (P4 Noise)',
                ]
                  .filter(Boolean)
                  .join('\n'),
              actorName: cleanClient || 'Khách hàng',
            });
          }
        } catch {
          // Graceful degradation: never block submission if D1 is warming or unavailable
          crmSynced = false;
        }
      }

      // Step D: Speed 2 (Non-blocking ctx.waitUntil) — P1/P2 Alert, P1 AI Enrichment & Optional Email
      if (autoDemo) {
        scheduleAutoDemoBackgroundEscalation({
          ctx,
          env,
          brief: autoDemoBrief,
          intent: intentAssessment,
          demoResult: autoDemo,
          crmProjectId,
        });
      }
    }

    const intentPayload = intentAssessment
      ? {
          score: intentAssessment.score,
          tier: intentAssessment.tier,
          crmPriority: intentAssessment.crmPriority,
          summaryReasonVi: intentAssessment.summaryReasonVi,
          flags: intentAssessment.flags,
        }
      : undefined;

    if (!body.enablePiiEncryption) {
      if (!isVerifiedAdmin && rawCooldownHours > 0) {
        recordSubmissionCooldown(cooldownKeys, rawCooldownHours);
      }
      return jsonResponse(
        {
          verified: true,
          piiEncrypted: false,
          storagePhoneZalo: phone,
          storageEmail: email,
          encryptedPii: {},
          crmSynced,
          ...(crmProjectId ? { crmProjectId } : {}),
          ...(intentPayload ? { intentAssessment: intentPayload } : {}),
          ...(autoDemo ? { autoDemo } : {}),
        },
        200,
        corsHeaders
      );
    }

    const encryptedPhone = await encryptSensitiveValue(phone, env.ENCRYPTION_MASTER_KEY);
    const encryptedEmail = email
      ? await encryptSensitiveValue(email, env.ENCRYPTION_MASTER_KEY)
      : '';

    if (!isVerifiedAdmin && rawCooldownHours > 0) {
      recordSubmissionCooldown(cooldownKeys, rawCooldownHours);
    }

    return jsonResponse(
      {
        verified: true,
        piiEncrypted: true,
        storagePhoneZalo: maskPhoneForStorage(phone),
        storageEmail: maskEmailForStorage(email),
        encryptedPii: {
          phoneZalo: encryptedPhone,
          email: encryptedEmail,
        },
        crmSynced,
        ...(crmProjectId ? { crmProjectId } : {}),
        ...(intentPayload ? { intentAssessment: intentPayload } : {}),
        ...(autoDemo ? { autoDemo } : {}),
      },
      200,
      corsHeaders
    );
  }

  // Route 3: POST /api/webhook/proxy — Safe Edge Proxy for Google Apps Script / Make Webhooks
  // Supports server-side WEBHOOK_URL secret (hiding endpoint from public visitors) + strict host allowlist.
  if (pathname === '/api/webhook/proxy' && method === 'POST') {
    const body = await safeReadJson<{
      webhookUrl?: string;
      useServerWebhook?: boolean;
      payload?: unknown;
      allowedHosts?: string[];
      usePlainTextHeader?: boolean;
    }>(request);

    if (!body || !body.payload) {
      return jsonResponse({ error: 'Missing webhook payload.' }, 400, corsHeaders);
    }

    let targetUrl = '';
    let effectiveAllowedHosts = DEFAULT_ALLOWED_WEBHOOK_HOSTS;

    if (body.useServerWebhook) {
      targetUrl = (env.WEBHOOK_URL || '').trim();
      if (!targetUrl) {
        return jsonResponse(
          { ok: false, error: 'Server WEBHOOK_URL secret is not configured.' },
          400,
          corsHeaders
        );
      }
    } else {
      targetUrl = String(body.webhookUrl || '').trim();
      if (!targetUrl) {
        return jsonResponse({ error: 'Missing webhookUrl.' }, 400, corsHeaders);
      }
      // Only allow custom host allowlists when caller is a verified Firebase Admin
      if (Array.isArray(body.allowedHosts) && body.allowedHosts.length > 0) {
        const authCheck = await verifyFirebaseAdminBearer(
          request.headers.get('authorization'),
          projectId,
          resolveCoreKv(env)
        );
        if (authCheck.ok) {
          effectiveAllowedHosts = body.allowedHosts;
        }
      }
    }

    const urlCheck = validateSafeWebhookUrl(targetUrl, effectiveAllowedHosts);
    if (!urlCheck.valid || !urlCheck.parsedUrl) {
      return jsonResponse(
        { error: urlCheck.reason || 'Disallowed webhook target.' },
        400,
        corsHeaders
      );
    }

    const startedAt = Date.now();
    const safePayload =
      body.payload && typeof body.payload === 'object'
        ? (body.payload as Record<string, unknown>)
        : {};
    const prdMarkdown = typeof safePayload.prdMarkdown === 'string' ? safePayload.prdMarkdown : '';
    const rawBrand =
      typeof safePayload.brandName === 'string'
        ? safePayload.brandName
        : typeof safePayload.name === 'string'
          ? safePayload.name
          : 'PRD Task';
    const rawReqCode =
      typeof safePayload.requestCode === 'string' ? safePayload.requestCode : 'PRD-WEBHOOK';
    const brandName = rawBrand.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 64) || 'PRD Task';
    const requestCode = rawReqCode.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 32) || 'PRD-WEBHOOK';
    const targetHost = urlCheck.parsedUrl.hostname.toLowerCase();
    const provider = classifyEdgeWebhookProvider(targetHost, body.useServerWebhook);
    const deliveryMode: EdgeWebhookDeliveryLog['deliveryMode'] = body.useServerWebhook
      ? 'edge_secret'
      : 'edge_proxy';
    const taskType: EdgeWebhookDeliveryLog['taskType'] =
      requestCode.toUpperCase().includes('TEST') ? 'prd_test_ping' : 'prd_generation';

    try {
      const upstream = await fetch(urlCheck.parsedUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': body.usePlainTextHeader
            ? 'text/plain;charset=utf-8'
            : 'application/json;charset=utf-8',
        },
        body: JSON.stringify(body.payload),
      });

      const latencyMs = Math.max(1, Date.now() - startedAt);

      if (!upstream.ok) {
        const errMsg = `Upstream webhook returned HTTP ${upstream.status}.`;
        recordEdgeWebhookLog({
          id: `ewh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
          taskType,
          requestCode,
          brandName,
          provider,
          targetHost,
          deliveryMode,
          status: 'error',
          httpStatus: upstream.status,
          latencyMs,
          prdChars: prdMarkdown.length,
          errorMessage: errMsg,
          source: 'edge_server',
        });
        return jsonResponse(
          { ok: false, status: upstream.status, error: errMsg },
          502,
          corsHeaders
        );
      }

      recordEdgeWebhookLog({
        id: `ewh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        taskType,
        requestCode,
        brandName,
        provider,
        targetHost,
        deliveryMode,
        status: 'success',
        httpStatus: upstream.status,
        latencyMs,
        prdChars: prdMarkdown.length,
        source: 'edge_server',
      });

      return jsonResponse({ ok: true, status: upstream.status, latencyMs }, 200, corsHeaders);
    } catch {
      const latencyMs = Math.max(1, Date.now() - startedAt);
      const errMsg = 'Failed to reach upstream webhook endpoint.';
      recordEdgeWebhookLog({
        id: `ewh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        taskType,
        requestCode,
        brandName,
        provider,
        targetHost,
        deliveryMode,
        status: 'error',
        latencyMs,
        prdChars: prdMarkdown.length,
        errorMessage: errMsg,
        source: 'edge_server',
      });
      return jsonResponse(
        { ok: false, error: errMsg },
        502,
        corsHeaders
      );
    }
  }

  // Route 3B: GET /api/webhook/logs — Admin-only real-time webhook delivery telemetry
  if (pathname === '/api/webhook/logs' && method === 'GET') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }
    return jsonResponse({ logs: EDGE_WEBHOOK_LOGS }, 200, corsHeaders);
  }

  // =========================================================================
  // ADMIN-ONLY AUTHENTICATED EDGE ROUTES (Require Verified Firebase ID Token)
  // =========================================================================

  // Route 4: POST /api/security/decrypt-batch — Decrypt AES-256-GCM PII envelopes for verified Admin
  if (pathname === '/api/security/decrypt-batch' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      items?: { id: string; phoneZalo?: string; email?: string }[];
    }>(request);

    if (!body || !Array.isArray(body.items)) {
      return jsonResponse({ error: 'Invalid decrypt batch payload.' }, 400, corsHeaders);
    }

    const results: Record<string, { phoneZalo: string; email: string }> = {};
    for (const item of body.items.slice(0, 100)) {
      results[item.id] = {
        phoneZalo: item.phoneZalo
          ? await decryptSensitiveValue(item.phoneZalo, env.ENCRYPTION_MASTER_KEY)
          : '',
        email: item.email
          ? await decryptSensitiveValue(item.email, env.ENCRYPTION_MASTER_KEY)
          : '',
      };
    }

    return jsonResponse({ decrypted: results }, 200, corsHeaders);
  }

  // Route 16: POST /api/payments/stripe/create-checkout-session
  // Creates a Stripe Checkout Session supporting Apple Pay, Google Pay, and international cards
  // strictly on the server so STRIPE_SECRET_KEY is never exposed to the browser.
  if (pathname === '/api/payments/stripe/create-checkout-session' && method === 'POST') {
    const ip = extractClientIp(request);
    const rate = checkSlidingWindowRateLimit(`stripe_checkout:${ip}`, 20);
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Too many checkout requests. Please wait a moment and try again.' },
        429,
        corsHeaders
      );
    }

    const body = await safeReadJson<{
      invoiceId?: string;
      invoiceNumber?: string;
      brandName?: string;
      amountCents?: number;
      currency?: string;
      walletMethod?: string;
      splitMode?: string;
      customerEmail?: string;
      successUrl?: string;
      cancelUrl?: string;
    }>(request);

    if (!body) {
      return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
    }

    const amountCents = Math.round(Number(body.amountCents) || 0);
    if (!Number.isFinite(amountCents) || amountCents < 50 || amountCents > 50_000_000) {
      return jsonResponse(
        { error: 'amountCents must be an integer between 50 ($0.50) and 50,000,000 ($500,000).' },
        400,
        corsHeaders
      );
    }

    const currency = (body.currency || 'usd').trim().toLowerCase();
    if (currency !== 'usd') {
      return jsonResponse(
        { error: 'Only USD is supported for international Stripe Checkout sessions.' },
        400,
        corsHeaders
      );
    }

    const walletMethod =
      body.walletMethod === 'apple_pay' ||
      body.walletMethod === 'google_pay' ||
      body.walletMethod === 'card'
        ? body.walletMethod
        : 'card';
    const splitMode = body.splitMode === 'deposit_50' ? 'deposit_50' : 'full';
    const invoiceId = (body.invoiceId || '').replace(/[^a-zA-Z0-9_\-.]/g, '').slice(0, 64) || 'order';
    const invoiceNumber =
      (body.invoiceNumber || '').replace(/[^a-zA-Z0-9_\-.]/g, '').slice(0, 40) || 'INVOICE';
    const brandName = (body.brandName || 'Digital Project')
      .replace(/[\r\n\t<>]/g, ' ')
      .trim()
      .slice(0, 80);

    // Restrict redirect return URLs strictly to the current origin or configured APP_URL origin
    const allowedOrigins = new Set<string>([url.origin]);
    if (env.APP_URL) {
      try {
        allowedOrigins.add(new URL(env.APP_URL).origin);
      } catch {
        // Ignore malformed APP_URL
      }
    }
    const resolveSafeReturnUrl = (rawUrl: string | undefined, fallback: string): string => {
      if (!rawUrl) return fallback;
      try {
        const parsed = new URL(rawUrl.trim());
        if (
          (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
          allowedOrigins.has(parsed.origin)
        ) {
          return parsed.toString();
        }
      } catch {
        // Fall back to safe origin URL
      }
      return fallback;
    };

    const baseOrigin = url.origin;
    const defaultSuccessUrl = `${baseOrigin}/?payment_status=success&session_id={CHECKOUT_SESSION_ID}&invoice=${encodeURIComponent(invoiceNumber)}&rail=${encodeURIComponent(walletMethod === 'card' ? 'stripe_card' : walletMethod)}`;
    const defaultCancelUrl = `${baseOrigin}/?payment_status=cancelled&invoice=${encodeURIComponent(invoiceNumber)}&rail=${encodeURIComponent(walletMethod === 'card' ? 'stripe_card' : walletMethod)}`;

    const successUrl = resolveSafeReturnUrl(body.successUrl, defaultSuccessUrl);
    const cancelUrl = resolveSafeReturnUrl(body.cancelUrl, defaultCancelUrl);

    const stripeSecretKey = (env.STRIPE_SECRET_KEY || '').trim();
    if (!stripeSecretKey) {
      return jsonResponse(
        {
          configured: false,
          mode: 'stub',
          sessionId: `cs_stub_${invoiceNumber.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}_${Date.now().toString(36)}`,
          checkoutUrl: null,
          walletMethod,
          amountCents,
          currency: 'usd',
          invoiceNumber,
          createdAtIso: new Date().toISOString(),
        },
        200,
        corsHeaders
      );
    }

    try {
      const formBody = new URLSearchParams();
      formBody.set('mode', 'payment');
      // Stripe Checkout with 'card' automatically presents Apple Pay, Google Pay, and international cards
      formBody.set('payment_method_types[0]', 'card');
      formBody.set('client_reference_id', invoiceNumber);
      formBody.set('success_url', successUrl);
      formBody.set('cancel_url', cancelUrl);
      formBody.set('line_items[0][quantity]', '1');
      formBody.set('line_items[0][price_data][currency]', 'usd');
      formBody.set('line_items[0][price_data][unit_amount]', String(amountCents));
      formBody.set(
        'line_items[0][price_data][product_data][name]',
        `${brandName} — ${invoiceNumber}${splitMode === 'deposit_50' ? ' (50% Deposit)' : ''}`
      );
      formBody.set(
        'line_items[0][price_data][product_data][description]',
        `International Checkout (${walletMethod === 'apple_pay' ? 'Apple Pay' : walletMethod === 'google_pay' ? 'Google Pay' : 'Credit Card'})`
      );
      formBody.set('metadata[invoice_id]', invoiceId);
      formBody.set('metadata[invoice_number]', invoiceNumber);
      formBody.set('metadata[brand_name]', brandName);
      formBody.set('metadata[preferred_wallet]', walletMethod);
      formBody.set('metadata[split_mode]', splitMode);

      if (body.customerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.customerEmail.trim())) {
        formBody.set('customer_email', body.customerEmail.trim().slice(0, 120));
      }

      const stripeResp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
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
              'Stripe Checkout session creation failed. Please verify your Stripe configuration.',
          },
          502,
          corsHeaders
        );
      }

      return jsonResponse(
        {
          configured: true,
          mode: 'checkout_session',
          sessionId: stripeData.id,
          checkoutUrl: stripeData.url,
          walletMethod,
          amountCents,
          currency: 'usd',
          invoiceNumber,
          createdAtIso: new Date().toISOString(),
        },
        200,
        corsHeaders
      );
    } catch {
      return jsonResponse(
        { error: 'Unable to reach Stripe Checkout API. Please try again.' },
        502,
        corsHeaders
      );
    }
  }

  // =========================================================================
  // CONVERSION OS: 1-LINK DEAL ROOMS, BEFORE/AFTER QA, TELEMETRY & FLYWHEEL
  // =========================================================================

  // ROUTE 38: POST /api/deals/admin/upsert — Create/Update Interactive 1-Link Deal Room 2.0
  if (dealPathname === '/api/deals/admin/upsert' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853',
      resolveCoreKv(env)
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      requestCode?: string;
      brandName?: string;
      clientName?: string;
      industry?: string;
      tierName?: string;
      totalVnd?: number;
      depositPct?: number;
      bankCode?: string;
      accountNumber?: string;
      accountName?: string;
      demoUrl?: string;
      oldSiteUrl?: string;
      launchEtaLabel?: string;
      offerHours?: number;
      status?: DealRoomStatus;
      runBeforeAfterQa?: boolean;
      addons?: DealRoomAddonOption[];
      selectedAddonIds?: string[];
      revisionRoundUsed?: number;
      revisionRoundLimit?: number;
      sourceAuditId?: string;
    }>(request);

    if (!body?.requestCode || !body.brandName) {
      return jsonResponse({ error: 'Missing requestCode or brandName.' }, 400, corsHeaders);
    }

    let qaComparison: DealRoomQaComparison | undefined;
    if (body.runBeforeAfterQa && body.demoUrl && body.demoUrl.trim().startsWith('https://')) {
      const [demoRes, oldRes] = await Promise.all([
        runPreflightDemoQa(body.demoUrl).catch(() => null),
        body.oldSiteUrl && body.oldSiteUrl.trim().startsWith('https://')
          ? runPreflightDemoQa(body.oldSiteUrl).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (demoRes || oldRes) {
        const oldScore = oldRes?.totalScore ?? null;
        const demoScore = demoRes?.totalScore ?? null;
        const oldTtfbMs = oldRes?.ttfbMs ?? null;
        const demoTtfbMs = demoRes?.ttfbMs ?? null;
        const speedGainPct =
          oldTtfbMs && demoTtfbMs && oldTtfbMs > 0
            ? Math.round(((oldTtfbMs - demoTtfbMs) / oldTtfbMs) * 100)
            : null;
        const scoreDelta =
          oldScore !== null && demoScore !== null ? demoScore - oldScore : null;
        qaComparison = {
          oldSiteUrl: body.oldSiteUrl || '',
          oldScore,
          oldTtfbMs,
          demoScore,
          demoTtfbMs,
          speedGainPct,
          scoreDelta,
          checkedAt: new Date().toISOString(),
        };
      }
    }

    const dealRoom = await upsertDealRoomD1(db, {
      requestCode: body.requestCode,
      brandName: body.brandName,
      clientName: body.clientName || body.brandName,
      industry: body.industry,
      tierName: body.tierName,
      totalVnd: Number(body.totalVnd) || 9_500_000,
      depositPct: body.depositPct,
      bankCode: body.bankCode,
      accountNumber: body.accountNumber,
      accountName: body.accountName,
      demoUrl: body.demoUrl,
      oldSiteUrl: body.oldSiteUrl,
      launchEtaLabel: body.launchEtaLabel,
      offerHours: body.offerHours,
      status: body.status,
      qaComparison,
      addons: body.addons,
      selectedAddonIds: body.selectedAddonIds,
      revisionRoundUsed: body.revisionRoundUsed,
      revisionRoundLimit: body.revisionRoundLimit,
      sourceAuditId: body.sourceAuditId,
    });

    return jsonResponse(
      {
        ok: true,
        dealRoom,
        dealPath: `/?deal=${encodeURIComponent(dealRoom.dealToken)}`,
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 39: GET /api/deals/admin/list — List Deal Rooms & Live Golden Moment Telemetry
  if (dealPathname === '/api/deals/admin/list' && method === 'GET') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853',
      resolveCoreKv(env)
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const [dealRooms, recentTelemetry] = await Promise.all([
      listDealRoomsD1(db, 80),
      listRecentDealTelemetryD1(db, 30),
    ]);
    return jsonResponse({ ok: true, dealRooms, recentTelemetry }, 200, corsHeaders);
  }

  // ROUTE 40: POST /api/deals/admin/compare-qa — 0-Token Before vs After QA Benchmark
  if (dealPathname === '/api/deals/admin/compare-qa' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853',
      resolveCoreKv(env)
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      dealToken?: string;
      oldSiteUrl?: string;
      demoUrl?: string;
    }>(request);

    if (!body?.dealToken || !body.demoUrl) {
      return jsonResponse({ error: 'Missing dealToken or demoUrl.' }, 400, corsHeaders);
    }

    try {
      const [demoRes, oldRes] = await Promise.all([
        runPreflightDemoQa(body.demoUrl),
        body.oldSiteUrl && body.oldSiteUrl.trim()
          ? runPreflightDemoQa(body.oldSiteUrl).catch(() => null)
          : Promise.resolve(null),
      ]);

      const oldScore = oldRes?.totalScore ?? null;
      const demoScore = demoRes.totalScore;
      const oldTtfbMs = oldRes?.ttfbMs ?? null;
      const demoTtfbMs = demoRes.ttfbMs;
      const speedGainPct =
        oldTtfbMs && oldTtfbMs > 0 ? Math.round(((oldTtfbMs - demoTtfbMs) / oldTtfbMs) * 100) : null;
      const scoreDelta = oldScore !== null ? demoScore - oldScore : null;

      const qaComparison: DealRoomQaComparison = {
        oldSiteUrl: body.oldSiteUrl || '',
        oldScore,
        oldTtfbMs,
        demoScore,
        demoTtfbMs,
        speedGainPct,
        scoreDelta,
        checkedAt: new Date().toISOString(),
      };

      const dealRoom = await updateDealRoomQaComparisonD1(db, body.dealToken, qaComparison);
      if (!dealRoom) {
        return jsonResponse({ error: 'Deal Room not found.' }, 404, corsHeaders);
      }
      return jsonResponse({ ok: true, dealRoom }, 200, corsHeaders);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to compare QA.';
      return jsonResponse({ error: msg }, 400, corsHeaders);
    }
  }

  // ROUTE 44: GET /api/deals/public/case-studies — Verified Public Case-Study Flywheel
  if (dealPathname === '/api/deals/public/case-studies' && method === 'GET') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: true, caseStudies: [] }, 200, corsHeaders);
    }
    const caseStudies = await listPublicCaseStudiesD1(db, 6);
    return jsonResponse({ ok: true, caseStudies }, 200, corsHeaders);
  }

  // ROUTE 41: GET /api/deals/public/:token — Load Client 1-Link Deal Room + Track View
  const dealPublicMatch = dealPathname.match(/^\/api\/deals\/public\/([a-zA-Z0-9_-]{8,64})$/);
  if (dealPublicMatch && method === 'GET') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const token = dealPublicMatch[1];
    const ua = (request.headers.get('user-agent') || '').toLowerCase();
    const deviceHint = /mobile|iphone|android/.test(ua) ? 'mobile' : 'desktop';
    const room = await recordDealTelemetryD1(db, {
      dealToken: token,
      eventType: 'view',
      deviceHint,
    });
    if (!room) {
      return jsonResponse({ error: 'Không tìm thấy Phòng Chốt Deal hoặc liên kết đã hết hạn.' }, 404, corsHeaders);
    }
    const pricing = computeDealRoomEffectivePricing(room);
    const dealUrl = `${(env.APP_URL || url.origin).replace(/\/+$/, '')}/?deal=${encodeURIComponent(room.dealToken)}`;
    scheduleLeadAlert(ctx, env, {
      eventType: 'deal_first_view',
      brandName: room.brandName,
      clientName: room.clientName,
      requestCode: room.requestCode,
      dealToken: room.dealToken,
      totalVnd: pricing.effectiveTotalVnd,
      depositVnd: pricing.effectiveDepositVnd,
      dealUrl,
    });
    if (shouldTriggerGoldenMoment(room)) {
      scheduleLeadAlert(ctx, env, {
        eventType: 'golden_moment',
        brandName: room.brandName,
        clientName: room.clientName,
        requestCode: room.requestCode,
        dealToken: room.dealToken,
        totalVnd: pricing.effectiveTotalVnd,
        depositVnd: pricing.effectiveDepositVnd,
        viewCount: room.viewCount,
        totalTimeSec: room.totalTimeSec,
        dealUrl,
        zaloScriptVi: buildGoldenMomentZaloScript({
          clientName: room.clientName,
          brandName: room.brandName,
          requestCode: room.requestCode,
          dealUrl,
        }),
      });
    }
    return jsonResponse({ ok: true, dealRoom: room }, 200, corsHeaders);
  }

  // ROUTE 42: POST /api/deals/public/:token/beacon — 0-Token Engagement Telemetry Beacon
  const dealBeaconMatch = dealPathname.match(/^\/api\/deals\/public\/([a-zA-Z0-9_-]{8,64})\/beacon$/);
  if (dealBeaconMatch && method === 'POST') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const token = dealBeaconMatch[1];
    const body = await safeReadJson<{
      eventType?: DealTelemetryEventType;
      durationSec?: number;
      deviceHint?: string;
    }>(request);

    const validTypes = new Set<DealTelemetryEventType>([
      'view',
      'demo_click',
      'qa_expand',
      'approve',
      'deposit_click',
      'testimonial',
    ]);
    const eventType =
      body?.eventType && validTypes.has(body.eventType) ? body.eventType : 'view';

    const room = await recordDealTelemetryD1(db, {
      dealToken: token,
      eventType,
      durationSec: body?.durationSec,
      deviceHint: body?.deviceHint,
    });
    if (!room) {
      return jsonResponse({ error: 'Deal Room not found.' }, 404, corsHeaders);
    }
    if (shouldTriggerGoldenMoment(room)) {
      const pricing = computeDealRoomEffectivePricing(room);
      const dealUrl = `${(env.APP_URL || url.origin).replace(/\/+$/, '')}/?deal=${encodeURIComponent(room.dealToken)}`;
      scheduleLeadAlert(ctx, env, {
        eventType: 'golden_moment',
        brandName: room.brandName,
        clientName: room.clientName,
        requestCode: room.requestCode,
        dealToken: room.dealToken,
        totalVnd: pricing.effectiveTotalVnd,
        depositVnd: pricing.effectiveDepositVnd,
        viewCount: room.viewCount,
        totalTimeSec: room.totalTimeSec,
        dealUrl,
        zaloScriptVi: buildGoldenMomentZaloScript({
          clientName: room.clientName,
          brandName: room.brandName,
          requestCode: room.requestCode,
          dealUrl,
        }),
      });
    }
    return jsonResponse(
      { ok: true, viewCount: room.viewCount, totalTimeSec: room.totalTimeSec },
      200,
      corsHeaders
    );
  }

  // ROUTE 43: POST /api/deals/public/:token/action — Client 1-Click Approval, Deposit & Testimonial (Deal Room 2.0)
  const dealActionMatch = dealPathname.match(/^\/api\/deals\/public\/([a-zA-Z0-9_-]{8,64})\/action$/);
  if (dealActionMatch && method === 'POST') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const token = dealActionMatch[1];
    const body = await safeReadJson<{
      action?: 'approve' | 'report_deposit' | 'testimonial';
      signerName?: string;
      note?: string;
      depositReference?: string;
      rating?: number;
      testimonial?: string;
      allowPublicCaseStudy?: boolean;
      selectedAddonIds?: string[];
      effectiveTotalVnd?: number;
      effectiveDepositVnd?: number;
    }>(request);

    if (!body?.action) {
      return jsonResponse({ error: 'Missing action.' }, 400, corsHeaders);
    }

    const rawAddonIds = Array.isArray(body.selectedAddonIds)
      ? body.selectedAddonIds.map((id) => String(id || '').trim()).filter(Boolean)
      : undefined;

    let updated = null;
    if (body.action === 'approve') {
      updated = await updateDealRoomClientActionD1(db, token, {
        type: 'approve',
        signerName: body.signerName || '',
        note: body.note,
        selectedAddonIds: rawAddonIds,
      });
    } else if (body.action === 'report_deposit') {
      updated = await updateDealRoomClientActionD1(db, token, {
        type: 'report_deposit',
        depositReference: body.depositReference,
        selectedAddonIds: rawAddonIds,
      });
    } else if (body.action === 'testimonial') {
      updated = await updateDealRoomClientActionD1(db, token, {
        type: 'testimonial',
        rating: Number(body.rating) || 5,
        testimonial: body.testimonial || '',
        allowPublicCaseStudy: Boolean(body.allowPublicCaseStudy),
      });
    } else {
      return jsonResponse({ error: 'Unsupported action.' }, 400, corsHeaders);
    }

    if (!updated) {
      return jsonResponse({ error: 'Deal Room not found.' }, 404, corsHeaders);
    }

    if (body.action === 'approve' || body.action === 'report_deposit') {
      const pricing = computeDealRoomEffectivePricing(updated);
      const selectedAddonTitles = pricing.selectedAddons.map((a) => a.titleVi);
      const kv = resolveCoreKv(env);
      if (kv && body.action === 'report_deposit') {
        await kv.delete?.(`radar:l4:pending:${updated.dealToken}`).catch(() => undefined);
      }
      await recordFunnelAttributionD1(db, {
        funnelSessionId: normalizeFunnelSessionId(updated.funnelSessionId || updated.requestCode),
        industrySlug: updated.industry,
        sourceArticleSlug: updated.sourceArticleSlug,
        sourceAuditId: updated.sourceAuditId,
        starterKitOrderCode: updated.starterKitOrderCode,
        dealToken: updated.dealToken,
        intentTier: 'P1_URGENT',
        outcomeStatus: body.action === 'report_deposit' ? 'deposit_paid' : 'deal_approved',
        depositVnd: body.action === 'report_deposit' ? pricing.effectiveDepositVnd : 0,
      });
      scheduleLeadAlert(ctx, env, {
        eventType: body.action === 'approve' ? 'deal_approved' : 'deposit_reported',
        brandName: updated.brandName,
        clientName: body.signerName || updated.clientName,
        requestCode: updated.requestCode,
        dealToken: updated.dealToken,
        totalVnd: pricing.effectiveTotalVnd,
        depositVnd: pricing.effectiveDepositVnd,
        selectedAddonTitles: selectedAddonTitles.length > 0 ? selectedAddonTitles : undefined,
        depositReference:
          body.action === 'report_deposit'
            ? body.depositReference || updated.depositReference || updated.requestCode
            : undefined,
        dealUrl: `${(env.APP_URL || url.origin).replace(/\/+$/, '')}/?deal=${encodeURIComponent(updated.dealToken)}`,
      });
    }

    return jsonResponse({ ok: true, dealRoom: updated }, 200, corsHeaders);
  }

  // ROUTE 43B: POST /api/demo-sketch/:token/upgrade-to-deal — Self-Serve Sketch -> Draft Deal Room (5 req/min/IP)
  const sketchUpgradeMatch = pathname.match(/^\/api\/demo-sketch\/([A-Za-z0-9_-]{16,80})\/upgrade-to-deal$/);
  if (sketchUpgradeMatch && method === 'POST') {
    const rl = checkSlidingWindowRateLimit(`sketch_upgrade_deal:${clientIp}`, 5);
    if (!rl.allowed) {
      return jsonResponse(
        { ok: false, error: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau 1 phút.', retryAfterSeconds: rl.retryAfterSeconds },
        429,
        { ...corsHeaders, 'Retry-After': String(rl.retryAfterSeconds) }
      );
    }

    const rawSketchToken = decodeURIComponent(sketchUpgradeMatch[1]).trim();
    if (!isValidSketchToken(rawSketchToken)) {
      return jsonResponse({ ok: false, error: 'Invalid sketch token.' }, 400, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: false, error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const sketch = await getDemoSketchByTokenD1(db, rawSketchToken, false);
    if (!sketch) {
      return jsonResponse({ ok: false, error: 'Không tìm thấy bản phác thảo.' }, 404, corsHeaders);
    }

    const body = await safeReadJson<{
      packageTier?: string;
      starterKitOrderCode?: string;
      funnelSessionId?: string;
    }>(request);

    const packageTier: SelfServePackageTier =
      body?.packageTier === 'lite_mvp' ? 'lite_mvp' : 'growth_full';

    let verifiedKitCode = '';
    let verifiedCreditVnd = 0;
    const rawKitCode = String(body?.starterKitOrderCode || '').trim().toUpperCase();
    if (rawKitCode && /^KIT-[A-Z0-9]{4,16}$/.test(rawKitCode)) {
      const kitOrder = await getStarterKitOrderByOrderCodeD1(db, rawKitCode);
      if (kitOrder && kitOrder.status === 'paid') {
        verifiedKitCode = kitOrder.orderCode;
        verifiedCreditVnd =
          kitOrder.currency === 'VND'
            ? kitOrder.amountCents
            : Math.max(250_000, Math.round((kitOrder.amountCents / 100) * 25_000));
      }
    }

    const baseOrigin = (env.APP_URL || url.origin).replace(/\/+$/, '');
    const sessionId = normalizeFunnelSessionId(
      body?.funnelSessionId || sketch.funnelSessionId || sketch.requestCode
    );
    const { dealRoom, created } = await createOrGetDraftDealFromSketchD1(db, {
      sketchToken: sketch.token,
      requestCode: sketch.requestCode,
      brandName: sketch.overrides.brandName || sketch.slug,
      industry: sketch.slug,
      packageTier,
      demoUrl: `${baseOrigin}/phac-thao/${encodeURIComponent(sketch.token)}`,
      sourceAuditId: sketch.sourceAuditId,
      sourceArticleSlug: sketch.sourceArticleSlug,
      funnelSessionId: sessionId,
      starterKitOrderCode: verifiedKitCode || undefined,
      starterKitCreditVnd: verifiedCreditVnd || undefined,
    });

    await recordFunnelAttributionD1(db, {
      funnelSessionId: sessionId,
      entryChannel: sketch.sourceAuditId
        ? 'xray_audit'
        : sketch.sourceArticleSlug
          ? 'seo_article'
          : 'demo_gallery',
      industrySlug: sketch.slug,
      sourceArticleSlug: sketch.sourceArticleSlug,
      sourceAuditId: sketch.sourceAuditId,
      sketchToken: sketch.token,
      starterKitOrderCode: verifiedKitCode || undefined,
      dealToken: dealRoom.dealToken,
      intentTier: verifiedKitCode ? 'P1_URGENT' : 'P2_GENUINE',
      outcomeStatus: 'deal_drafted',
    });

    return jsonResponse(
      {
        ok: true,
        created,
        dealToken: dealRoom.dealToken,
        dealUrl: `/?deal=${encodeURIComponent(dealRoom.dealToken)}`,
        dealRoom,
      },
      created ? 201 : 200,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      }
    );
  }

  // ROUTE 43C: POST /api/deals/public/:token/apply-starter-kit-credit — Verify paid KIT code & credit 100% into deposit
  const dealApplyKitMatch = dealPathname.match(
    /^\/api\/deals\/public\/([a-zA-Z0-9_-]{8,64})\/apply-starter-kit-credit$/
  );
  if (dealApplyKitMatch && method === 'POST') {
    const rl = checkSlidingWindowRateLimit(`deal_apply_kit:${clientIp}`, 10);
    if (!rl.allowed) {
      return jsonResponse({ ok: false, error: 'Too many requests.' }, 429, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: false, error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const token = dealApplyKitMatch[1];
    const body = await safeReadJson<{ orderCode?: string }>(request);
    const code = String(body?.orderCode || '').trim().toUpperCase();
    if (!/^KIT-[A-Z0-9]{4,16}$/.test(code)) {
      return jsonResponse({ ok: false, error: 'Mã Starter Kit không hợp lệ (định dạng KIT-XXXXXX).' }, 400, corsHeaders);
    }
    const kitOrder = await getStarterKitOrderByOrderCodeD1(db, code);
    if (!kitOrder || kitOrder.status !== 'paid') {
      return jsonResponse(
        { ok: false, error: 'Không tìm thấy đơn Starter Kit đã thanh toán với mã này.' },
        404,
        corsHeaders
      );
    }
    const creditVnd =
      kitOrder.currency === 'VND'
        ? kitOrder.amountCents
        : Math.max(250_000, Math.round((kitOrder.amountCents / 100) * 25_000));
    const updated = await applyStarterKitCreditToDealD1(db, token, kitOrder.orderCode, creditVnd);
    if (!updated) {
      return jsonResponse({ ok: false, error: 'Deal Room not found.' }, 404, corsHeaders);
    }
    return jsonResponse({ ok: true, creditVnd, dealRoom: updated }, 200, corsHeaders);
  }

  // ROUTE 43D: POST /api/deals/public/:token/payment-intent-ping — Arm L4 Payment-Stall Radar
  const dealPayPingMatch = dealPathname.match(
    /^\/api\/deals\/public\/([a-zA-Z0-9_-]{8,64})\/payment-intent-ping$/
  );
  if (dealPayPingMatch && method === 'POST') {
    const rl = checkSlidingWindowRateLimit(`deal_pay_ping:${clientIp}`, 20);
    if (!rl.allowed) {
      return jsonResponse({ ok: false, error: 'Rate limit exceeded.' }, 429, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: false, error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const token = dealPayPingMatch[1];
    const room = await getDealRoomByTokenD1(db, token);
    if (!room) {
      return jsonResponse({ ok: false, error: 'Deal Room not found.' }, 404, corsHeaders);
    }
    const kv = resolveCoreKv(env);
    const nowMs = Date.now();
    if (kv && room.status !== 'deposit_reported' && room.status !== 'completed') {
      const pendingKey = `radar:l4:pending:${room.dealToken}`;
      const existing = await kv.get(pendingKey).catch(() => null);
      if (!existing) {
        await kv
          .put(
            pendingKey,
            JSON.stringify({
              dealToken: room.dealToken,
              requestCode: room.requestCode,
              brandName: room.brandName,
              clientName: room.clientName,
              depositVnd: computeDealRoomEffectivePricing(room).effectiveDepositVnd,
              pingedAtMs: nowMs,
            }),
            { expirationTtl: 6 * 60 * 60 }
          )
          .catch(() => undefined);
      }
      // Track active pending token in a compact KV list for Cron scanning
      try {
        const idxRaw = await kv.get('radar:l4:pending:tokens');
        const list = idxRaw ? (JSON.parse(idxRaw) as string[]) : [];
        if (!list.includes(room.dealToken)) {
          const next = [room.dealToken, ...list].slice(0, 60);
          await kv.put('radar:l4:pending:tokens', JSON.stringify(next), { expirationTtl: 12 * 60 * 60 });
        }
      } catch {
        // Non-fatal
      }
    }
    return jsonResponse({ ok: true, armed: true, pingedAtMs: nowMs }, 200, corsHeaders);
  }

  // ROUTE 43E: POST /api/deals/public/:token/objection — Structured Objection Branching
  const dealObjectionMatch = dealPathname.match(
    /^\/api\/deals\/public\/([a-zA-Z0-9_-]{8,64})\/objection$/
  );
  if (dealObjectionMatch && method === 'POST') {
    const rl = checkSlidingWindowRateLimit(`deal_objection:${clientIp}`, 10);
    if (!rl.allowed) {
      return jsonResponse({ ok: false, error: 'Rate limit exceeded.' }, 429, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: false, error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const token = dealObjectionMatch[1];
    const body = await safeReadJson<{ reason?: string }>(request);
    const reason = body?.reason as DealObjectionReason | undefined;
    if (reason !== 'split_lite_mvp' && reason !== 'share_boss' && reason !== 'remind_7d') {
      return jsonResponse({ ok: false, error: 'Invalid objection reason.' }, 400, corsHeaders);
    }
    const updated = await recordDealObjectionD1(db, token, reason);
    if (!updated) {
      return jsonResponse({ ok: false, error: 'Deal Room not found.' }, 404, corsHeaders);
    }
    const dealUrl = `${(env.APP_URL || url.origin).replace(/\/+$/, '')}/?deal=${encodeURIComponent(updated.dealToken)}`;
    scheduleLeadAlert(ctx, env, {
      eventType: 'deal_objection',
      brandName: updated.brandName,
      clientName: updated.clientName,
      requestCode: updated.requestCode,
      dealToken: updated.dealToken,
      objectionReason: reason,
      nextFollowupAt: updated.nextFollowupAt,
      dealUrl,
    });
    return jsonResponse({ ok: true, dealRoom: updated }, 200, corsHeaders);
  }

  // ============================================================================
  // PHASE 3.2: AUTOMATED VIETQR BANK TRANSFER RECONCILIATION WEBHOOK (HMAC-SHA256)
  // ============================================================================

  // ROUTE 54: POST /api/payments/vietqr/webhook
  if (pathname === '/api/payments/vietqr/webhook' && method === 'POST') {
    const rate = checkSlidingWindowRateLimit(`vietqr-webhook:${clientIp}`, 40);
    if (!rate.allowed) {
      return jsonResponse({ error: 'Rate limit exceeded.' }, 429, corsHeaders);
    }

    const webhookSecret = (env.VIETQR_WEBHOOK_SECRET || env.VERIFY_SIGNING_SECRET || '').trim();
    if (!webhookSecret) {
      return jsonResponse(
        { error: 'VIETQR_WEBHOOK_SECRET is not configured on Edge runtime.' },
        503,
        corsHeaders
      );
    }

    const rawBody = await request.text();
    const providedSig =
      request.headers.get('x-vietqr-signature') ||
      request.headers.get('x-webhook-signature') ||
      '';
    const sigValid = await verifyHmacSha256Signature(rawBody, providedSig, webhookSecret);
    if (!sigValid) {
      return jsonResponse({ error: 'Invalid HMAC-SHA256 webhook signature.' }, 401, corsHeaders);
    }

    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'Invalid JSON payload.' }, 400, corsHeaders);
    }

    const transferContent = String(
      payload.content || payload.description || payload.addInfo || payload.transferContent || ''
    ).trim();
    const amountVnd = Math.round(
      Number(payload.amount || payload.transferAmount || payload.amountVnd || 0) || 0
    );
    const transactionId = String(
      payload.transactionId || payload.referenceCode || payload.id || `VQR-${Date.now()}`
    ).slice(0, 80);
    const bankCode = String(payload.bankCode || payload.gateway || '').slice(0, 32);

    if (!transferContent || amountVnd <= 0) {
      return jsonResponse({ error: 'Missing transfer content or positive amount.' }, 400, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    // Extract standardized reference token (DVW-..., REQ-..., PRJ-..., ORD-..., KIT-...)
    const codeMatch = transferContent.toUpperCase().match(/\b(?:DVW|REQ|PRJ|ORD|KIT)-[A-Z0-9-]{3,40}\b/);
    const matchedCode = codeMatch ? codeMatch[0] : '';
    if (!matchedCode) {
      return jsonResponse(
        { ok: true, matched: false, reason: 'No DVW/REQ/PRJ/ORD/KIT code detected in transfer content.' },
        200,
        corsHeaders
      );
    }

    if (matchedCode.startsWith('KIT-')) {
      const kitOrder = await getStarterKitOrderByOrderCodeD1(db, matchedCode);
      if (kitOrder && amountVnd >= kitOrder.amountCents) {
        const paidKit = await markStarterKitOrderPaidD1(db, kitOrder.id, transactionId);
        if (paidKit) {
          const baseOrigin = (env.APP_URL || url.origin).replace(/\/+$/, '');
          const downloadUrl = `${baseOrigin}/starter-kit/success?token=${encodeURIComponent(paidKit.downloadToken)}`;
          await recordFunnelAttributionD1(db, {
            funnelSessionId: normalizeFunnelSessionId(paidKit.orderCode),
            entryChannel: 'starter_kit',
            industrySlug: paidKit.industrySlug,
            sketchToken: paidKit.snapshot?.sketchToken,
            starterKitOrderCode: paidKit.orderCode,
            intentTier: 'P1_URGENT',
            outcomeStatus: 'starter_kit_paid',
          });
          scheduleLeadAlert(ctx, env, {
            eventType: 'radar_l3_starter_kit',
            requestCode: paidKit.orderCode,
            brandName: paidKit.brandName,
            clientName: paidKit.customerEmail || paidKit.brandName,
            starterKitOrderCode: paidKit.orderCode,
            starterKitCreditVnd: amountVnd,
            dealUrl: downloadUrl,
            zaloScriptVi: buildStarterKitCreditZaloScript({
              clientName: paidKit.customerEmail || 'anh/chị',
              brandName: paidKit.brandName,
              orderCode: paidKit.orderCode,
              creditVnd: amountVnd,
              dealUrl: downloadUrl,
            }),
          });
        }
        return jsonResponse(
          {
            ok: true,
            matchedCode,
            starterKitMatched: true,
            orderId: kitOrder.id,
          },
          200,
          corsHeaders
        );
      }
      return jsonResponse(
        { ok: true, matchedCode, starterKitMatched: false },
        200,
        corsHeaders
      );
    }

    let orderMatched = false;
    if (matchedCode.startsWith('ORD-')) {
      const updatedOrder = await updateCoreOrderStatusD1(
        db,
        matchedCode,
        'confirmed',
        `VietQR Auto-Reconciled +${amountVnd.toLocaleString('vi-VN')}đ (TX: ${transactionId})`
      );
      orderMatched = Boolean(updatedOrder);
    }

    const crmRes = await applyVietQrDepositReconciliationD1(db, {
      referenceCode: matchedCode,
      amountVnd,
      transactionId,
      bankCode,
      rawContent: transferContent,
    });

    return jsonResponse(
      {
        ok: true,
        matchedCode,
        crmMatched: crmRes.matched,
        orderMatched,
        projectCode: crmRes.projectCode,
        newPaidVnd: crmRes.newPaidVnd,
        paymentStatus: crmRes.paymentStatus,
      },
      200,
      corsHeaders
    );
  }

  // ============================================================================
  // PHASE 3.4: DYNAMIC ADMIN EMAILS BACKED BY CLOUDFLARE KV
  // ============================================================================

  // ROUTE 55: GET/POST /api/security/dynamic-admins (Admin Bearer required)
  if (pathname === '/api/security/dynamic-admins' && (method === 'GET' || method === 'POST')) {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }

    if (method === 'GET') {
      const data = await loadDynamicAdminEmails(kv);
      return jsonResponse({ ok: true, ...data, kvBound: Boolean(kv) }, 200, corsHeaders);
    }

    const body = await safeReadJson<{ emails?: string[] }>(request);
    if (!body || !Array.isArray(body.emails)) {
      return jsonResponse({ error: 'emails array is required.' }, 400, corsHeaders);
    }
    const saved = await saveDynamicAdminEmails(kv, body.emails);
    return jsonResponse({ ok: true, ...saved }, 200, corsHeaders);
  }

  return null;
}

