/**
 * Sub-Router 2: Cloudflare Demo Provisioner, Edge AI Agents, AI Orchestration & Demo Factory Pipeline
 */

import {
  type RouteDispatchContext,
  DEFAULT_EDGE_AI_CONFIG,
  resolveCoreD1,
  resolveCoreKv,
  jsonResponse,
  safeReadJson,
} from './routeContext.ts';
import {
  GoogleGenAI,
  Type,
} from '@google/genai';
import type {
  AiAgentId,
  AiOrchestrationConfig,
  CustomDemoBlueprint,
  DomainAdvancedFeature,
  EmailProviderMode,
  IdeaFormData,
  Language,
  StudioMasterPack,
} from '../../types/ideaForm.ts';
import {
  runModularAiAgent,
} from '../aiOrchestrator.ts';
import {
  provisionCloudflareDemoInfra,
} from '../cfProvisioner.ts';
import {
  buildSafeProjectIdentity,
  deployDemoWorkerToCloudflare,
  dispatchEmailNotification,
  generateCustomDemoBlueprintWithGemini,
  generateStudioMasterPackWithGemini,
  issueEmailVerificationChallenge,
  pushDemoBranchToGitHub,
  refineStudioMasterPackWithGemini,
  scoreLeadWithGemini,
  verifyEmailVerificationChallenge,
} from '../demoFactory.ts';
import {
  appendEdgeAuditSectionToRpd,
  syncEdgeAuditDirectFromUpstream,
} from '../../services/edgeAuditGmailBridge.ts';
import {
  runAiIntakeAutofillWithGemini,
} from '../refinementEngine.ts';
import type {
  AiIntakeAutofillRequest,
} from '../../types/refinement.ts';
import {
  buildSecurityHeaders,
  checkSlidingWindowRateLimit,
  extractClientIp,
  verifyFirebaseAdminBearer,
} from '../security.ts';
import {
  createEdgeAgentSseStream,
  executeEdgeAgent,
  runEdgeAgentSelfTestSuite,
} from '../../services/agent/agentClient.ts';
import {
  getAiUsageTelemetrySummaryD1,
} from '../../services/agent/guardrails.ts';
import {
  AGENT_CAPABILITY_MATRIX,
  type EdgeAgentExecuteRequest,
  isValidTaskId,
} from '../../services/agent/schemas.ts';

export async function handleFactoryRoutes(c: RouteDispatchContext): Promise<Response | null> {
  const { request, pathname, method, env, ctx, corsHeaders, clientIp, projectId } = c;

  // Route 1G2: POST /api/edge/cf-provision-demo — Admin-only 1-Click Cloudflare D1 + KV + R2 Provisioner
  // Replaces manual `init-cf-project.sh <slug>` CLI using server-side CLOUDFLARE_API_TOKEN.
  if (pathname === '/api/edge/cf-provision-demo' && method === 'POST') {
    const adminCheck = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!adminCheck.ok) {
      return jsonResponse({ error: adminCheck.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const ip = extractClientIp(request);
    const rate = checkSlidingWindowRateLimit(`cf_provision:${adminCheck.admin.email || ip}`, 12);
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Thao tác khởi tạo Cloudflare quá nhanh. Vui lòng đợi vài giây rồi thử lại.' },
        429,
        corsHeaders
      );
    }

    const body = await safeReadJson<{
      projectSlug?: string;
      accountId?: string;
      includeQueue?: boolean;
    }>(request);

    if (!body || typeof body.projectSlug !== 'string' || !body.projectSlug.trim()) {
      return jsonResponse({ error: 'Thiếu tên slug dự án (projectSlug) hợp lệ.' }, 400, corsHeaders);
    }

    const result = await provisionCloudflareDemoInfra({
      apiToken: env.CLOUDFLARE_API_TOKEN,
      accountId: (body.accountId || '').trim() || env.CLOUDFLARE_ACCOUNT_ID,
      projectSlug: body.projectSlug,
      includeQueue: Boolean(body.includeQueue),
    });

    return jsonResponse(
      {
        ...result,
        runtime: env.RUNTIME_NAME || 'cloudflare-worker',
      },
      result.mode === 'missing_credentials' ? 200 : result.ok ? 200 : 422,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      }
    );
  }

  // Route 1H: POST /api/agent/execute — Isolated Edge AI Agent (3000ms Guard, SSE, Graceful Fallback)
  if (pathname === '/api/agent/execute' && method === 'POST') {
    const adminCheck = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!adminCheck.ok) {
      return jsonResponse({ error: adminCheck.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const body = await safeReadJson<Partial<EdgeAgentExecuteRequest>>(request);
    if (!body || !isValidTaskId(body.taskId) || typeof body.prompt !== 'string') {
      return jsonResponse(
        {
          error:
            'Payload không hợp lệ. Yêu cầu taskId thuộc danh sách cho phép và chuỗi prompt.',
          allowedTasks: AGENT_CAPABILITY_MATRIX.entries.map((e) => e.id),
        },
        400,
        corsHeaders
      );
    }

    const { db } = resolveCoreD1(env);
    const kv = resolveCoreKv(env) || undefined;
    const callerEmail = adminCheck.admin.email || 'admin';
    const deps = {
      apiKey: env.GEMINI_API_KEY,
      db: db || undefined,
      kv,
      r2: env.R2,
      callerRole: 'admin' as const,
      callerId: callerEmail,
      callerEmail,
      ctx,
    };

    const agentReq: EdgeAgentExecuteRequest = {
      taskId: body.taskId,
      prompt: body.prompt,
      context:
        body.context && typeof body.context === 'object' && !Array.isArray(body.context)
          ? body.context
          : undefined,
      lang: body.lang === 'en' ? 'en' : 'vi',
      stream: Boolean(body.stream),
      bypassCache: Boolean(body.bypassCache),
      timeoutMs: typeof body.timeoutMs === 'number' ? body.timeoutMs : undefined,
      simulateFailure:
        body.simulateFailure === 'timeout' ||
        body.simulateFailure === 'upstream_500' ||
        body.simulateFailure === 'invalid_schema'
          ? body.simulateFailure
          : null,
    };

    const wantsSse =
      agentReq.stream || (request.headers.get('accept') || '').includes('text/event-stream');

    if (wantsSse) {
      const stream = createEdgeAgentSseStream(agentReq, deps);
      return new Response(stream, {
        status: 200,
        headers: {
          ...buildSecurityHeaders(true),
          ...corsHeaders,
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-store',
          Connection: 'keep-alive',
        },
      });
    }

    const result = await executeEdgeAgent(agentReq, deps);
    const httpStatus = !result.ok && result.blockedReason ? 422 : 200;
    return jsonResponse(result, httpStatus, {
      ...corsHeaders,
      'Cache-Control': 'no-store',
      'X-Edge-Agent-Degraded': String(result.degradedMode),
      'X-Edge-Agent-Latency-Ms': String(result.latencyMs),
    });
  }

  // Route 1I: GET /api/agent/telemetry — D1 ai_usage_logs summary + Balanced Code-vs-AI Matrix
  if (pathname === '/api/agent/telemetry' && method === 'GET') {
    const adminCheck = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!adminCheck.ok) {
      return jsonResponse({ error: adminCheck.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const { db, mode } = resolveCoreD1(env);
    const kv = resolveCoreKv(env);
    const telemetry = await getAiUsageTelemetrySummaryD1(db || undefined);

    return jsonResponse(
      {
        ok: true,
        matrix: AGENT_CAPABILITY_MATRIX,
        telemetry,
        bindings: {
          runtime: env.RUNTIME_NAME || 'cloudflare-worker',
          d1Active: Boolean(db),
          d1Mode: mode,
          kvActive: Boolean(kv),
          r2Active: Boolean(env.R2),
          geminiKeyConfigured: Boolean((env.GEMINI_API_KEY || '').trim()),
        },
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      }
    );
  }

  // Route 1J: POST /api/agent/self-test — Automated 3-Case Verification (Happy Path / Fallback / Prompt Injection)
  if (pathname === '/api/agent/self-test' && method === 'POST') {
    const adminCheck = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!adminCheck.ok) {
      return jsonResponse({ error: adminCheck.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    const kv = resolveCoreKv(env) || undefined;
    const callerEmail = adminCheck.admin.email || 'admin';
    const report = await runEdgeAgentSelfTestSuite({
      apiKey: env.GEMINI_API_KEY,
      db: db || undefined,
      kv,
      r2: env.R2,
      callerRole: 'admin',
      callerId: callerEmail,
      callerEmail,
      ctx,
    });

    return jsonResponse(report, 200, {
      ...corsHeaders,
      'Cache-Control': 'no-store',
    });
  }

  // Route 5: POST /api/ai/run — Execute a Modular AI Agent with 3-tier routing & Token Budget guard
  if (pathname === '/api/ai/run' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      agentId?: AiAgentId;
      lang?: Language;
      requestCode?: string;
      payloadSummary?: string;
      config?: AiOrchestrationConfig;
      dailyTokensUsed?: number;
      monthlyTokensUsed?: number;
      bypassCache?: boolean;
    }>(request);

    const validAgents: AiAgentId[] = [
      'triage_spam',
      'brief_analyzer',
      'executive_digest',
      'architecture_advisor',
    ];
    if (!body || !body.agentId || !validAgents.includes(body.agentId)) {
      return jsonResponse({ error: 'Invalid or unsupported agentId.' }, 400, corsHeaders);
    }

    try {
      const record = await runModularAiAgent({
        agentId: body.agentId,
        lang: body.lang === 'en' ? 'en' : 'vi',
        requestCode: String(body.requestCode || 'PORTFOLIO').slice(0, 40),
        payloadSummary: String(body.payloadSummary || '').slice(0, 6000),
        config: body.config || DEFAULT_EDGE_AI_CONFIG,
        dailyTokensUsed: Number(body.dailyTokensUsed || 0),
        monthlyTokensUsed: Number(body.monthlyTokensUsed || 0),
        bypassCache: Boolean(body.bypassCache),
        geminiApiKey: env.GEMINI_API_KEY,
      });

      return jsonResponse({ run: record }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        {
          error: err instanceof Error ? err.message : 'AI Agent execution failed.',
        },
        500,
        corsHeaders
      );
    }
  }

  // Route 6: POST /api/ai/cron-run — On-demand or Scheduled Cron Cycle execution
  if (pathname === '/api/ai/cron-run' && method === 'POST') {
    const cronHeader = request.headers.get('x-cron-secret');
    const authorizedByCronSecret =
      Boolean(env.CRON_SECRET) && cronHeader === env.CRON_SECRET;

    if (!authorizedByCronSecret) {
      const authResult = await verifyFirebaseAdminBearer(
        request.headers.get('authorization'),
        projectId,
        resolveCoreKv(env)
      );
      if (!authResult.ok) {
        return jsonResponse({ error: authResult.error }, 401, corsHeaders);
      }
    }

    const body = await safeReadJson<{
      lang?: Language;
      digestSummary?: string;
      config?: AiOrchestrationConfig;
      dailyTokensUsed?: number;
      monthlyTokensUsed?: number;
    }>(request);

    if (!body) {
      return jsonResponse({ error: 'Invalid cron payload.' }, 400, corsHeaders);
    }

    try {
      const record = await runModularAiAgent({
        agentId: 'executive_digest',
        lang: body.lang === 'en' ? 'en' : 'vi',
        requestCode: `CRON-${new Date().toISOString().slice(0, 10)}`,
        payloadSummary: String(body.digestSummary || 'No new submissions in this cycle.').slice(
          0,
          6000
        ),
        config: body.config || DEFAULT_EDGE_AI_CONFIG,
        dailyTokensUsed: Number(body.dailyTokensUsed || 0),
        monthlyTokensUsed: Number(body.monthlyTokensUsed || 0),
        bypassCache: false,
        geminiApiKey: env.GEMINI_API_KEY,
      });
      return jsonResponse({ run: record }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Cron AI cycle failed.' },
        500,
        corsHeaders
      );
    }
  }

  // =========================================================================
  // DEMO FACTORY ROUTES (Email Verification, Lead Scoring, Master Pack, Custom Demo & GitHub)
  // =========================================================================

  // Route 7: POST /api/factory/send-verification (Public, rate-limited)
  if (pathname === '/api/factory/send-verification' && method === 'POST') {
    const body = await safeReadJson<{
      requestCode?: string;
      email?: string;
      fullName?: string;
      brandName?: string;
      lang?: Language;
      emailProvider?: EmailProviderMode;
      senderEmail?: string;
      simulateSandbox?: boolean;
    }>(request);

    const requestCode = String(body?.requestCode || '').trim().toUpperCase().slice(0, 32);
    const email = String(body?.email || '').trim().slice(0, 160);
    if (!requestCode || !email || !email.includes('@')) {
      return jsonResponse({ error: 'Valid requestCode and email are required.' }, 400, corsHeaders);
    }

    const signingSecret = env.VERIFY_SIGNING_SECRET || env.ENCRYPTION_MASTER_KEY;
    const challenge = await issueEmailVerificationChallenge({
      requestCode,
      email,
      signingSecret,
    });

    const isEn = body?.lang === 'en';
    const brand = String(body?.brandName || body?.fullName || 'Client').slice(0, 100);
    const subject = isEn
      ? `[${requestCode}] Verify your email to prioritize your free Demo — Duy Vo Studio`
      : `[${requestCode}] Mã xác nhận 6 số để ưu tiên dựng bản Demo miễn phí — Duy Vo Studio`;
    const textBody = isEn
      ? `Hello ${body?.fullName || brand},\n\nYour 6-digit verification code for brief ${requestCode} is: ${challenge.code}\nThis code expires in 30 minutes.\n\nNo payment or obligation is required.\n— Duy Vo Studio (ytuongkh.duyvo.win)`
      : `Xin chào ${body?.fullName || brand},\n\nMã xác minh 6 chữ số cho hồ sơ ${requestCode} của bạn là: ${challenge.code}\nMã có hiệu lực trong 30 phút.\n\nBản Demo hoàn toàn miễn phí và không phát sinh ràng buộc chi phí.\n— Duy Vo Studio (ytuongkh.duyvo.win)`;
    const htmlBody = `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0B192C;padding:24px;border:1px solid #E2E8F0;border-radius:12px;">
      <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#64748B;margin:0 0 8px;">Duy Vo Studio · ${requestCode}</p>
      <h2 style="margin:0 0 12px;font-size:20px;">${isEn ? 'Confirm your email address' : 'Xác nhận địa chỉ Email của bạn'}</h2>
      <p style="font-size:14px;line-height:1.6;color:#334155;">${isEn ? 'Enter the 6-digit code below so our team can prioritize building your tailored interactive Demo:' : 'Nhập mã 6 chữ số bên dưới để hệ thống ưu tiên lập kế hoạch và dựng bản Demo tương tác riêng cho bạn:'}</p>
      <div style="margin:20px 0;padding:16px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:10px;text-align:center;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.25em;color:#0B192C;">${challenge.code}</div>
      <p style="font-size:12px;color:#64748B;">${isEn ? 'Valid for 30 minutes. 100% complimentary prototype, zero auto-billing.' : 'Mã có hiệu lực 30 phút. Bản Demo hoàn toàn miễn phí, không tự động tính phí.'}</p>
    </div>`;

    const dispatch = body?.simulateSandbox
      ? { delivered: false, channels: ['sandbox'], errors: [] }
      : await dispatchEmailNotification({
          to: email,
          subject,
          htmlBody,
          textBody,
          provider: body?.emailProvider || 'both',
          senderEmail: body?.senderEmail,
          resendApiKey: env.RESEND_API_KEY,
          webhookUrl: env.WEBHOOK_URL,
        });

    const exposePreviewCode = Boolean(body?.simulateSandbox) || !dispatch.delivered;

    return jsonResponse(
      {
        challengeToken: challenge.challengeToken,
        expiresAt: challenge.expiresAt,
        delivered: dispatch.delivered,
        channels: dispatch.channels,
        ...(exposePreviewCode ? { sandboxPreviewCode: challenge.code } : {}),
      },
      200,
      corsHeaders
    );
  }

  // Route 8: POST /api/factory/verify-email (Public, rate-limited)
  if (pathname === '/api/factory/verify-email' && method === 'POST') {
    const body = await safeReadJson<{
      challengeToken?: string;
      code?: string;
      requestCode?: string;
      email?: string;
      phoneZalo?: string;
      fullName?: string;
      brandName?: string;
      formData?: IdeaFormData;
      lang?: Language;
      superAdminEmail?: string;
      emailProvider?: EmailProviderMode;
      senderEmail?: string;
      baseDomain?: string;
      simulateSandbox?: boolean;
    }>(request);

    if (!body?.challengeToken || !body?.code || !body?.requestCode || !body?.email) {
      return jsonResponse({ error: 'Missing required verification fields.' }, 400, corsHeaders);
    }

    const signingSecret = env.VERIFY_SIGNING_SECRET || env.ENCRYPTION_MASTER_KEY;
    const verifyRes = await verifyEmailVerificationChallenge({
      challengeToken: body.challengeToken,
      code: body.code,
      requestCode: body.requestCode,
      email: body.email,
      signingSecret,
    });

    if (!verifyRes.ok) {
      return jsonResponse({ error: verifyRes.error || 'Verification failed.' }, 400, corsHeaders);
    }

    const lang: Language = body.lang === 'en' ? 'en' : 'vi';
    const projectIdentity = await buildSafeProjectIdentity({
      brandOrName: body.brandName || body.fullName || body.requestCode,
      email: body.email,
      phone: body.phoneZalo || '',
      requestCode: body.requestCode,
      baseDomain: body.baseDomain || 'duyvo.win',
    });

    const leadQualification = await scoreLeadWithGemini({
      formData:
        body.formData ||
        ({
          fullName: body.fullName || '',
          contactChannel: 'zalo',
          phoneZalo: body.phoneZalo || '',
          email: body.email || '',
          brandName: body.brandName || '',
          websiteType: '',
          templateReferenceUrl: '',
          industry: '',
          primaryGoal: '',
          primaryGoalDetail: '',
          businessSummary: '',
          timeline: '',
          features: [],
          aiAutomationTasks: [],
          otherFeature: '',
          visualStyle: '',
          brandColors: [],
          referenceLinks: [],
          uploadedAssets: [],
          domainStatus: 'need_advice',
          existingDomain: '',
          designBudget: '',
          maintenanceBudget: '',
          freeformNotes: '',
        } as IdeaFormData),
      requestCode: body.requestCode,
      lang,
      geminiApiKey: body.simulateSandbox ? '' : env.GEMINI_API_KEY,
    });

    const adminEmail = (body.superAdminEmail || 'duyvothucduong@gmail.com').trim();
    const adminSubject = `[${body.requestCode}] Hồ sơ đã xác minh Email (${leadQualification.score}/100) — ${body.brandName || body.fullName}`;
    const adminText = [
      `Khách hàng vừa xác minh Email thành công!`,
      `- Mã hồ sơ: ${body.requestCode}`,
      `- Thương hiệu: ${body.brandName || body.fullName}`,
      `- Điểm nhu cầu AI: ${leadQualification.score}/100 (Hạng ${leadQualification.tier} · Rủi ro spam: ${leadQualification.spamRisk})`,
      `- Định danh an toàn: ${projectIdentity.demoId} | Nhánh Git: ${projectIdentity.gitBranchName}`,
      `- Link duyệt Backend: ${(env.APP_URL || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '')}/?admin=true`,
    ].join('\n');

    const adminEmailRes = await dispatchEmailNotification({
      to: adminEmail,
      subject: adminSubject,
      textBody: adminText,
      htmlBody: `<div style="font-family:sans-serif;max-width:560px;padding:20px;border:1px solid #E2E8F0;border-radius:12px;color:#0B192C;">
        <h2 style="margin:0 0 12px;">Hồ sơ mới đã xác minh Email · ${body.requestCode}</h2>
        <p style="margin:6px 0;"><strong>Thương hiệu:</strong> ${body.brandName || body.fullName}</p>
        <p style="margin:6px 0;"><strong>Điểm chất lượng Lead:</strong> ${leadQualification.score}/100 (Hạng ${leadQualification.tier})</p>
        <p style="margin:6px 0;"><strong>Dự kiến Subdomain:</strong> <code>${projectIdentity.subdomainUrl}</code></p>
        <p style="margin:6px 0;"><strong>Dự kiến nhánh Git:</strong> <code>${projectIdentity.gitBranchName}</code></p>
        <p style="margin:16px 0 0;"><a href="${(env.APP_URL || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '')}/?admin=true" style="display:inline-block;padding:10px 18px;background:#C8102E;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Mở Backend để duyệt & Build Demo</a></p>
      </div>`,
      provider: body.emailProvider || 'both',
      senderEmail: body.senderEmail,
      resendApiKey: env.RESEND_API_KEY,
      webhookUrl: env.WEBHOOK_URL,
    });

    return jsonResponse(
      {
        verified: true,
        verifiedAt: new Date().toISOString(),
        projectIdentity,
        leadQualification,
        adminEmailDelivered: adminEmailRes.delivered,
      },
      200,
      corsHeaders
    );
  }

  // Route 9: POST /api/factory/notify-client-action (Public, rate-limited — triggered on demoweb-<id>.duyvo.win)
  if (pathname === '/api/factory/notify-client-action' && method === 'POST') {
    const body = await safeReadJson<{
      demoId?: string;
      requestCode?: string;
      brandName?: string;
      actionType?: 'request_proposal' | 'request_revision' | 'request_extend';
      contactChannel?: string;
      preferredTime?: string;
      selectedPackage?: string;
      message?: string;
      superAdminEmail?: string;
      emailProvider?: EmailProviderMode;
      senderEmail?: string;
    }>(request);

    if (!body?.demoId || !body?.actionType) {
      return jsonResponse({ error: 'Missing demoId or actionType.' }, 400, corsHeaders);
    }

    const actionLabels: Record<string, string> = {
      request_proposal: 'KHÁCH MUỐN NHẬN LỘ TRÌNH & BÁO GIÁ CHI TIẾT (VIP)',
      request_revision: 'Khách gửi góp ý chỉnh sửa bản Demo',
      request_extend: 'Khách yêu cầu gia hạn bản Demo thêm 7 ngày',
    };

    const label = actionLabels[body.actionType] || body.actionType;
    const adminEmail = (body.superAdminEmail || 'duyvothucduong@gmail.com').trim();
    const subject = `[${body.requestCode || body.demoId}] ${label} — ${body.brandName || body.demoId}`;
    const textBody = [
      `${label}`,
      `- Demo ID: ${body.demoId}`,
      `- Mã hồ sơ: ${body.requestCode || 'N/A'}`,
      `- Thương hiệu: ${body.brandName || 'N/A'}`,
      `- Kênh liên hệ mong muốn: ${body.contactChannel || 'Chưa ghi'}`,
      `- Khung giờ thuận tiện: ${body.preferredTime || 'Linh hoạt'}`,
      `- Gói quan tâm: ${body.selectedPackage || 'Cần tư vấn'}`,
      `- Lời nhắn khách hàng: ${body.message || '(Không có)'}`,
    ].join('\n');

    const res = await dispatchEmailNotification({
      to: adminEmail,
      subject,
      textBody,
      htmlBody: `<div style="font-family:sans-serif;max-width:560px;padding:20px;border:1px solid #E2E8F0;border-radius:12px;color:#0B192C;">
        <p style="font-size:12px;font-weight:700;color:#C8102E;text-transform:uppercase;margin:0 0 8px;">${label}</p>
        <h2 style="margin:0 0 12px;">${body.brandName || body.demoId} (${body.requestCode || body.demoId})</h2>
        <p style="margin:6px 0;"><strong>Kênh liên hệ:</strong> ${body.contactChannel || '—'}</p>
        <p style="margin:6px 0;"><strong>Thời gian thuận tiện:</strong> ${body.preferredTime || '—'}</p>
        <p style="margin:6px 0;"><strong>Gói quan tâm:</strong> ${body.selectedPackage || '—'}</p>
        <p style="margin:12px 0;padding:12px;background:#F8FAFC;border-radius:8px;">${String(body.message || '').replace(/</g, '&lt;')}</p>
        <p><a href="${(env.APP_URL || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '')}/?admin=true" style="display:inline-block;padding:10px 18px;background:#0B192C;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Xem chi tiết trong Backend</a></p>
      </div>`,
      provider: body.emailProvider || 'both',
      senderEmail: body.senderEmail,
      resendApiKey: env.RESEND_API_KEY,
      webhookUrl: env.WEBHOOK_URL,
    });

    return jsonResponse({ notified: true, delivered: res.delivered, channels: res.channels }, 200, corsHeaders);
  }

  // Route 10: POST /api/factory/build-pack (Admin Bearer required)
  if (pathname === '/api/factory/build-pack' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      requestCode?: string;
      formData?: IdeaFormData;
      lang?: Language;
      baseDomain?: string;
    }>(request);

    if (!body?.formData || !body?.requestCode) {
      return jsonResponse({ error: 'Missing requestCode or formData.' }, 400, corsHeaders);
    }

    try {
      const lang: Language = body.lang === 'en' ? 'en' : 'vi';
      const projectIdentity = await buildSafeProjectIdentity({
        brandOrName: body.formData.brandName || body.formData.fullName || body.requestCode,
        email: body.formData.email || '',
        phone: body.formData.phoneZalo || '',
        requestCode: body.requestCode,
        baseDomain: body.baseDomain || 'duyvo.win',
      });
      const leadQualification = await scoreLeadWithGemini({
        formData: body.formData,
        requestCode: body.requestCode,
        lang,
        geminiApiKey: env.GEMINI_API_KEY,
      });
      const studioPack = await generateStudioMasterPackWithGemini({
        formData: body.formData,
        requestCode: body.requestCode,
        identity: projectIdentity,
        leadQualification,
        lang,
        geminiApiKey: env.GEMINI_API_KEY,
      });

      // Synergy Item 5: Auto-sync EdgeAudit technical diagnosis & merge Section 7 into RPD Master Spec
      if (body.formData.email) {
        const edgeAudit = await syncEdgeAuditDirectFromUpstream({
          clientGmail: body.formData.email,
          brandName: body.formData.brandName,
          existingDomain: body.formData.existingDomain,
          templateReferenceUrl: body.formData.templateReferenceUrl,
          timeoutMs: 5500,
        }).catch(() => null);
        if (edgeAudit?.enrichedRpdSectionMarkdown) {
          studioPack.aiStudioMasterSpecMd = appendEdgeAuditSectionToRpd(
            studioPack.aiStudioMasterSpecMd,
            edgeAudit.enrichedRpdSectionMarkdown
          );
        }
      }

      return jsonResponse({ projectIdentity, leadQualification, studioPack }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to build AI Studio Master Pack.' },
        500,
        corsHeaders
      );
    }
  }

  // Route 11: POST /api/factory/build-demo (Admin Bearer required)
  if (pathname === '/api/factory/build-demo' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      requestCode?: string;
      formData?: IdeaFormData;
      lang?: Language;
      baseDomain?: string;
      aiStudioMasterSpecMd?: string;
      superAdminRationaleMd?: string;
      domainAdvancedFeatures?: DomainAdvancedFeature[];
      adminFeedback?: string;
      githubConfig?: { enabled?: boolean; owner?: string; repo?: string; baseBranch?: string };
      cloudflareConfig?: { enabled?: boolean; accountId?: string; zoneId?: string };
      emailConfig?: {
        sendClientEmail?: boolean;
        clientEmail?: string;
        provider?: EmailProviderMode;
        senderEmail?: string;
      };
    }>(request);

    if (!body?.formData || !body?.requestCode) {
      return jsonResponse({ error: 'Missing requestCode or formData.' }, 400, corsHeaders);
    }

    try {
      const lang: Language = body.lang === 'en' ? 'en' : 'vi';
      const baseDomain = body.baseDomain || 'duyvo.win';
      const projectIdentity = await buildSafeProjectIdentity({
        brandOrName: body.formData.brandName || body.formData.fullName || body.requestCode,
        email: body.formData.email || '',
        phone: body.formData.phoneZalo || '',
        requestCode: body.requestCode,
        baseDomain,
      });

      const blueprint = await generateCustomDemoBlueprintWithGemini({
        formData: body.formData,
        requestCode: body.requestCode,
        lang,
        geminiApiKey: env.GEMINI_API_KEY,
        domainAdvancedFeatures: body.domainAdvancedFeatures,
        adminFeedback: body.adminFeedback,
      });

      let githubResult: { ok: boolean; branchUrl?: string; message: string } | undefined;
      if (body.githubConfig?.enabled && body.githubConfig.owner && body.githubConfig.repo) {
        githubResult = await pushDemoBranchToGitHub({
          githubToken: env.GITHUB_TOKEN,
          owner: body.githubConfig.owner,
          repo: body.githubConfig.repo,
          baseBranch: body.githubConfig.baseBranch || 'main',
          targetBranch: projectIdentity.gitBranchName,
          demoId: projectIdentity.demoId,
          requestCode: body.requestCode,
          baseDomain,
          blueprint,
          aiStudioMasterSpecMd: body.aiStudioMasterSpecMd || '',
          superAdminRationaleMd: body.superAdminRationaleMd || '',
        });
      }

      let cloudflareResult:
        | {
            ok: boolean;
            deployment?: StudioMasterPack['cloudflareDeployment'];
            message: string;
          }
        | undefined;
      if (body.cloudflareConfig?.enabled) {
        cloudflareResult = await deployDemoWorkerToCloudflare({
          apiToken: env.CLOUDFLARE_API_TOKEN,
          accountId: body.cloudflareConfig.accountId || env.CLOUDFLARE_ACCOUNT_ID,
          zoneId: body.cloudflareConfig.zoneId || env.CLOUDFLARE_ZONE_ID,
          workerName: projectIdentity.demoId,
          baseDomain,
          requestCode: body.requestCode,
          blueprint,
        });
      }

      let emailResult: { delivered: boolean; channels: string[]; errors: string[] } | undefined;
      const clientEmail = body.emailConfig?.clientEmail || body.formData.email;
      if (body.emailConfig?.sendClientEmail && clientEmail && clientEmail.includes('@')) {
        const isEn = lang === 'en';
        const previewFullUrl = `${(env.APP_URL || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '')}${projectIdentity.fallbackPreviewUrl}`;
        emailResult = await dispatchEmailNotification({
          to: clientEmail,
          subject: isEn
            ? `Your tailored interactive Demo is ready — ${blueprint.brandName}`
            : `Bản Demo tương tác riêng cho ${blueprint.brandName} đã sẵn sàng`,
          textBody: isEn
            ? `Hello ${body.formData.fullName},\n\nYour complimentary interactive prototype for ${blueprint.brandName} is live:\n- Subdomain: ${projectIdentity.subdomainUrl}\n- Direct Preview Link: ${previewFullUrl}\n\nNo payment or obligation required. Open on your phone to test the real experience and let us know what you think.\n— Duy Vo Studio`
            : `Xin chào ${body.formData.fullName},\n\nBản Demo tương tác riêng dành cho ${blueprint.brandName} đã sẵn sàng để bạn trải nghiệm trên điện thoại & máy tính:\n- Tên miền Demo: ${projectIdentity.subdomainUrl}\n- Link truy cập nhanh: ${previewFullUrl}\n\nBản Demo hoàn toàn miễn phí và không ràng buộc. Bạn hãy xem thử và bấm góp ý hoặc yêu cầu lộ trình bất cứ lúc nào thấy phù hợp nhé.\n— Duy Vo Studio`,
          htmlBody: `<div style="font-family:sans-serif;max-width:560px;padding:24px;border:1px solid #E2E8F0;border-radius:12px;color:#0B192C;">
            <p style="font-size:12px;color:#64748B;text-transform:uppercase;margin:0 0 8px;">Duy Vo Studio · ${body.requestCode}</p>
            <h2 style="margin:0 0 12px;">${isEn ? `Your custom Demo for ${blueprint.brandName} is ready` : `Bản Demo riêng cho ${blueprint.brandName} đã sẵn sàng`}</h2>
            <p style="font-size:14px;line-height:1.6;color:#334155;">${isEn ? 'Explore the live interactive experience we crafted directly from your brief. 100% complimentary with zero obligation.' : 'Mời bạn trải nghiệm trực tiếp giao diện tương tác được dựng riêng từ hồ sơ ý tưởng của bạn. Hoàn toàn miễn phí, không ràng buộc.'}</p>
            <p style="margin:20px 0;"><a href="${previewFullUrl}" style="display:inline-block;padding:12px 22px;background:#0B192C;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">${isEn ? 'Open Interactive Demo' : 'Mở xem Bản Demo Tương tác'}</a></p>
            <p style="font-size:12px;color:#64748B;">Subdomain: ${projectIdentity.subdomainUrl}</p>
          </div>`,
          provider: body.emailConfig.provider || 'both',
          senderEmail: body.emailConfig.senderEmail,
          resendApiKey: env.RESEND_API_KEY,
          webhookUrl: env.WEBHOOK_URL,
        });
      }

      return jsonResponse(
        {
          projectIdentity,
          blueprint,
          githubResult,
          cloudflareResult,
          emailResult,
        },
        200,
        corsHeaders
      );
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to build Custom Demo.' },
        500,
        corsHeaders
      );
    }
  }

  // Route 12: POST /api/factory/push-github (Admin Bearer required)
  if (pathname === '/api/factory/push-github' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      owner?: string;
      repo?: string;
      baseBranch?: string;
      targetBranch?: string;
      demoId?: string;
      requestCode?: string;
      blueprint?: CustomDemoBlueprint;
      aiStudioMasterSpecMd?: string;
      superAdminRationaleMd?: string;
    }>(request);

    if (!body?.owner || !body?.repo || !body?.targetBranch || !body?.demoId || !body?.blueprint) {
      return jsonResponse({ error: 'Missing required GitHub push parameters.' }, 400, corsHeaders);
    }

    const result = await pushDemoBranchToGitHub({
      githubToken: env.GITHUB_TOKEN,
      owner: body.owner,
      repo: body.repo,
      baseBranch: body.baseBranch || 'main',
      targetBranch: body.targetBranch,
      demoId: body.demoId,
      requestCode: body.requestCode || body.demoId,
      blueprint: body.blueprint,
      aiStudioMasterSpecMd: body.aiStudioMasterSpecMd || '',
      superAdminRationaleMd: body.superAdminRationaleMd || '',
    });

    return jsonResponse(result, result.ok ? 200 : 400, corsHeaders);
  }

  // Route 13: POST /api/factory/send-email (Admin Bearer required — test email or Demo invite)
  if (pathname === '/api/factory/send-email' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      to?: string;
      subject?: string;
      textBody?: string;
      htmlBody?: string;
      provider?: EmailProviderMode;
      senderEmail?: string;
      webhookUrl?: string;
      allowedWebhookHosts?: string[];
    }>(request);

    if (!body?.to || !body?.subject) {
      return jsonResponse({ error: 'Missing recipient email or subject.' }, 400, corsHeaders);
    }

    const result = await dispatchEmailNotification({
      to: body.to,
      subject: body.subject,
      textBody: body.textBody || body.subject,
      htmlBody:
        body.htmlBody ||
        `<div style="font-family:sans-serif;padding:16px;color:#0B192C;"><p>${String(body.textBody || body.subject).replace(/</g, '&lt;')}</p></div>`,
      provider: body.provider || 'both',
      senderEmail: body.senderEmail,
      resendApiKey: env.RESEND_API_KEY,
      webhookUrl: body.webhookUrl || env.WEBHOOK_URL,
      allowedWebhookHosts: body.allowedWebhookHosts,
    });

    return jsonResponse(result, 200, corsHeaders);
  }

  // Route 14: POST /api/factory/refine-pack (Admin Bearer required — iterative SuperAdmin RPD deepening)
  if (pathname === '/api/factory/refine-pack' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      requestCode?: string;
      formData?: IdeaFormData;
      existingPack?: StudioMasterPack;
      adminFeedback?: string;
      domainAdvancedFeatures?: DomainAdvancedFeature[];
      lang?: Language;
      baseDomain?: string;
    }>(request);

    if (!body?.requestCode || !body?.formData || !body?.existingPack) {
      return jsonResponse(
        { error: 'Missing requestCode, formData, or existingPack.' },
        400,
        corsHeaders
      );
    }

    try {
      const lang: Language = body.lang === 'en' ? 'en' : 'vi';
      const projectIdentity = await buildSafeProjectIdentity({
        brandOrName: body.formData.brandName || body.formData.fullName || body.requestCode,
        email: body.formData.email || '',
        phone: body.formData.phoneZalo || '',
        requestCode: body.requestCode,
        baseDomain: body.baseDomain || 'duyvo.win',
      });

      const studioPack = await refineStudioMasterPackWithGemini({
        formData: body.formData,
        requestCode: body.requestCode,
        identity: projectIdentity,
        existingPack: body.existingPack,
        adminFeedback: body.adminFeedback || '',
        domainAdvancedFeatures:
          body.domainAdvancedFeatures || body.existingPack.domainAdvancedFeatures || [],
        lang,
        geminiApiKey: env.GEMINI_API_KEY,
      });

      // Synergy Item 5: Keep Section 7 EdgeAudit Technical Diagnosis merged idempotently on every refine
      if (body.formData.email) {
        const edgeAudit = await syncEdgeAuditDirectFromUpstream({
          clientGmail: body.formData.email,
          brandName: body.formData.brandName,
          existingDomain: body.formData.existingDomain,
          templateReferenceUrl: body.formData.templateReferenceUrl,
          timeoutMs: 5500,
        }).catch(() => null);
        if (edgeAudit?.enrichedRpdSectionMarkdown) {
          studioPack.aiStudioMasterSpecMd = appendEdgeAuditSectionToRpd(
            studioPack.aiStudioMasterSpecMd,
            edgeAudit.enrichedRpdSectionMarkdown
          );
        }
      }

      return jsonResponse({ projectIdentity, studioPack }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to refine AI Studio RPD Pack.' },
        500,
        corsHeaders
      );
    }
  }

  // Route 15: POST /api/factory/deploy-cloudflare (Admin Bearer required — real Cloudflare Worker + Subdomain API v4)
  if (pathname === '/api/factory/deploy-cloudflare' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      workerName?: string;
      baseDomain?: string;
      requestCode?: string;
      accountId?: string;
      zoneId?: string;
      blueprint?: CustomDemoBlueprint;
    }>(request);

    if (!body?.workerName || !body?.blueprint) {
      return jsonResponse(
        { error: 'Missing required workerName or blueprint for Cloudflare deployment.' },
        400,
        corsHeaders
      );
    }

    const result = await deployDemoWorkerToCloudflare({
      apiToken: env.CLOUDFLARE_API_TOKEN,
      accountId: body.accountId || env.CLOUDFLARE_ACCOUNT_ID,
      zoneId: body.zoneId || env.CLOUDFLARE_ZONE_ID,
      workerName: body.workerName,
      baseDomain: body.baseDomain || 'duyvo.win',
      requestCode: body.requestCode || body.workerName,
      blueprint: body.blueprint,
    });

    return jsonResponse(result, result.ok ? 200 : 400, corsHeaders);
  }

  // ROUTE 19: POST /api/ai/quick-assist — Server-Side Contextual Gemini 4 Hydrogen Assistant
  if (pathname === '/api/ai/quick-assist' && request.method === 'POST') {
    const ip = extractClientIp(request);
    const limitCheck = checkSlidingWindowRateLimit(`quick-assist:${ip}`, 18);
    if (!limitCheck.allowed) {
      return jsonResponse(
        { error: 'Bạn thao tác hơi nhanh, vui lòng thử lại sau vài giây.' },
        429,
        corsHeaders
      );
    }

    const apiKey = (env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return jsonResponse(
        {
          error:
            'Trợ lý AI server-side chưa được cấu hình GEMINI_API_KEY trong Settings > Secrets.',
        },
        503,
        corsHeaders
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      question?: string;
      lang?: Language;
      activePage?: string;
      userRole?: string;
      contextSummary?: string;
    };

    const question = typeof body.question === 'string' ? body.question.trim().slice(0, 500) : '';
    if (question.length < 2) {
      return jsonResponse({ error: 'Vui lòng nhập câu hỏi ngắn gọn.' }, 400, corsHeaders);
    }

    const replyLang = body.lang === 'en' ? 'English' : 'Vietnamese';
    const activePage = typeof body.activePage === 'string' ? body.activePage.slice(0, 80) : 'core';
    const userRole = typeof body.userRole === 'string' ? body.userRole.slice(0, 24) : 'guest';
    const contextSummary =
      typeof body.contextSummary === 'string' ? body.contextSummary.slice(0, 1200) : '';

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `User role: ${userRole}\nActive screen: ${activePage}\nContext: ${contextSummary}\nUser question: ${question}`,
        config: {
          systemInstruction: `You are a concise, practical product specialist inside a modular web platform (CMS, Storefront, Order Management, Interactive Demo Sandbox, Cloudflare Edge + Firestore Hybrid). Answer strictly in ${replyLang}, max 4 short sentences, actionable and helpful. Return valid JSON matching the schema with 1-3 short suggestedActions (actionTarget must be one of: commerce, cms, orders, modules, sandbox, intake, google_signin).`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Concise helpful answer tailored to the active screen and catalog context.',
              },
              suggestedActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    actionTarget: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        reply?: string;
        suggestedActions?: Array<{ label?: string; actionTarget?: string }>;
      };

      const allowedTargets = new Set([
        'commerce',
        'cms',
        'orders',
        'modules',
        'sandbox',
        'intake',
        'google_signin',
      ]);

      const suggestedActions = Array.isArray(parsed.suggestedActions)
        ? parsed.suggestedActions
            .filter(
              (a) =>
                typeof a?.label === 'string' &&
                a.label.trim().length > 0 &&
                typeof a?.actionTarget === 'string' &&
                allowedTargets.has(a.actionTarget)
            )
            .slice(0, 3)
            .map((a) => ({
              label: String(a.label).slice(0, 48),
              actionTarget: String(a.actionTarget),
            }))
        : [];

      return jsonResponse(
        {
          ok: true,
          modelUsed: 'gemini-4-hydrogen',
          reply:
            typeof parsed.reply === 'string' && parsed.reply.trim()
              ? parsed.reply.trim()
              : rawText,
          suggestedActions,
        },
        200,
        corsHeaders
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI service unavailable';
      return jsonResponse({ error: `AI Quick-Assist error: ${msg}` }, 502, corsHeaders);
    }
  }

  // ROUTE 20: POST /api/ai/intake-autofill — Zero-Friction AI Intake (Text + URL + Sample Image)
  if (pathname === '/api/ai/intake-autofill' && method === 'POST') {
    const limitCheck = checkSlidingWindowRateLimit(`intake-autofill:${clientIp}`, 12);
    if (!limitCheck.allowed) {
      return jsonResponse(
        { error: 'Bạn thao tác hơi nhanh, vui lòng thử lại sau vài giây.' },
        429,
        corsHeaders
      );
    }

    const body = await safeReadJson<AiIntakeAutofillRequest>(request);
    if (!body) {
      return jsonResponse({ error: 'Dữ liệu đầu vào không hợp lệ.' }, 400, corsHeaders);
    }

    try {
      const result = await runAiIntakeAutofillWithGemini(body, env.GEMINI_API_KEY);
      return jsonResponse(result, 200, corsHeaders);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI Intake Auto-Fill error';
      return jsonResponse({ error: msg }, 400, corsHeaders);
    }
  }

  return null;
}

