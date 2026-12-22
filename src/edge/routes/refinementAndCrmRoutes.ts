/**
 * Sub-Router 5: Visual Refinement Feedback Loop, Architect Studio / Tech Radar, Project 360 CRM, Public Intake & Scheduled Cron
 */

import {
  type EdgeEnv,
  type RouteDispatchContext,
  generateSecurePortalToken,
  resolveCoreD1,
  resolveCoreKv,
  invalidateCoreCaches,
  jsonResponse,
  safeReadJson,
} from './routeContext.ts';
import {
  buildGoldenMomentZaloScript,
  buildPaymentStallZaloScript,
  dispatchLeadAlert,
  scheduleLeadAlert,
  shouldTriggerGoldenMoment,
} from '../leadAlertNotifier.ts';
import {
  getDealRoomByTokenD1,
  listDealRoomsD1,
  listDueFollowupDealsD1,
} from '../dealRoomDb.ts';
import { getFunnelAttributionSummaryD1 } from '../funnelAttributionDb.ts';
import { computeDealRoomEffectivePricing } from '../../types/dealRoom.ts';
import type {
  Language,
} from '../../types/ideaForm.ts';
import {
  dispatchEmailNotification,
} from '../demoFactory.ts';
import {
  publishDueScheduledPostsD1,
} from '../cloudflareDb.ts';
import type {
  ArchitectBlueprintConfig,
  TechRadarSettings,
} from '../../types/architectStudio.ts';
import {
  createPosOrderD1,
  exportArchitectSnapshotD1,
  getArchitectBlueprintD1,
  getTechRadarSettingsD1,
  listPosInventoryD1,
  listPosOrdersD1,
  listTechRadarInsightsD1,
  restoreArchitectSnapshotD1,
  saveArchitectBlueprintD1,
  saveTechRadarSettingsD1,
  setTechRadarAdoptedD1,
  upsertPosInventoryItemD1,
} from '../architectDb.ts';
import {
  buildArchitectDnaMarkdown,
  runTechRadarScan,
} from '../techRadarEngine.ts';
import {
  runPreflightDemoQa,
} from '../preflightQaEngine.ts';
import type {
  ProjectCrmQuickFilter,
  ProjectCrmUpsertPayload,
  ProjectEventCreatePayload,
  ProjectEventPatchPayload,
} from '../../types/projectCrm.ts';
import {
  addCrmProjectEventD1,
  deleteCrmProjectD1,
  deleteCrmProjectEventD1,
  getCrmProjectDetailD1,
  getPublicCrmProgressByTokenD1,
  listCareDueCrmProjectsD1,
  listCrmProjectsD1,
  updateCrmProjectEventD1,
  upsertCrmProjectD1,
} from '../projectCrmDb.ts';
import {
  addRefinementFeedbackPinD1,
  deleteRefinementFeedbackPinD1,
  ensureRefinementProjectD1,
  flushRefinementBatchNowD1,
  getActiveCollectingBatchD1,
  getRefinementBatchByIdD1,
  getRefinementProjectD1,
  getRefinementSettingsD1,
  listRefinementBatchesD1,
  listRefinementProjectsD1,
  markBatchWebhookNotifiedD1,
  sanitizeProjectKey,
  saveRefinementSettingsD1,
  sweepMaturedRefinementBatchesD1,
  updateRefinementBatchStateD1,
  upsertRefinementProjectD1,
} from '../refinementDb.ts';
import {
  compileAiStudioRefinementPrompt,
  dispatchRefinementWebhook,
  generateEmbeddableFeedbackWidgetScript,
} from '../refinementEngine.ts';
import type {
  RefinementBatchStatus,
  RefinementFeedbackCategory,
  RefinementPriority,
  RefinementSettings,
  RefinementViewportType,
} from '../../types/refinement.ts';
import {
  checkSlidingWindowRateLimit,
  verifyFirebaseAdminBearer,
} from '../security.ts';
import {
  executeEdgeAgent,
} from '../../services/agent/agentClient.ts';

export async function handleRefinementAndCrmRoutes(c: RouteDispatchContext): Promise<Response | null> {
  const { request, url, pathname, method, env, ctx, corsHeaders, publicWidgetCors, clientIp, projectId } = c;

  // ROUTE 21: GET /api/refinement/widget.js — Shadow-DOM Embeddable Worker Feedback Script
  if (pathname === '/api/refinement/widget.js' && method === 'GET') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return new Response('// Refinement DB unavailable', {
        status: 503,
        headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
      });
    }

    const rawKey = url.searchParams.get('project') || '';
    const token = (url.searchParams.get('token') || '').trim();
    const project = rawKey ? await getRefinementProjectD1(db, rawKey) : null;

    if (!project || !token || project.widgetToken !== token) {
      return new Response('// Invalid project or widget token', {
        status: 403,
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          ...publicWidgetCors,
        },
      });
    }

    const script = generateEmbeddableFeedbackWidgetScript({
      apiOrigin: url.origin,
      projectKey: project.projectKey,
      widgetToken: project.widgetToken,
      projectTitle: project.title,
    });

    return new Response(script, {
      status: 200,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'public, max-age=120',
        ...publicWidgetCors,
      },
    });
  }

  // ROUTE 22: GET /api/refinement/public/project — Fetch Public Project Pin State & Countdown
  if (pathname === '/api/refinement/public/project' && method === 'GET') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, publicWidgetCors);
    }

    const rawKey = url.searchParams.get('projectKey') || '';
    if (!rawKey.trim()) {
      return jsonResponse({ error: 'Missing projectKey.' }, 400, publicWidgetCors);
    }

    const projectKey = sanitizeProjectKey(rawKey);
    const reqOrigin = request.headers.get('origin') || '';
    const isSameOrigin = !reqOrigin || reqOrigin === url.origin;
    const providedToken = (url.searchParams.get('token') || '').trim();

    let project = await getRefinementProjectD1(db, projectKey);
    if (!project && isSameOrigin) {
      project = await ensureRefinementProjectD1(db, {
        projectKey,
        title: (url.searchParams.get('title') || projectKey).slice(0, 140),
        demoUrl: (url.searchParams.get('demoUrl') || '').slice(0, 320),
      });
    }
    if (!project) {
      return jsonResponse({ error: 'Project not found.' }, 404, publicWidgetCors);
    }
    if (!isSameOrigin && (!providedToken || providedToken !== project.widgetToken)) {
      return jsonResponse({ error: 'Invalid widget token.' }, 403, publicWidgetCors);
    }

    const [activeBatch, settings] = await Promise.all([
      getActiveCollectingBatchD1(db, project.projectKey),
      getRefinementSettingsD1(db),
    ]);

    return jsonResponse(
      {
        ok: true,
        project: {
          projectKey: project.projectKey,
          title: project.title,
          currentRound: project.currentRound,
          demoUrl: project.demoUrl,
          cloudflareWorkerUrl: project.cloudflareWorkerUrl,
        },
        activeBatch,
        batchWindowMinutes: settings.defaultBatchWindowMinutes,
        autoTriggerItemCount: settings.autoTriggerItemCount,
      },
      200,
      publicWidgetCors
    );
  }

  // ROUTE 23: POST /api/refinement/public/pin — Submit Visual Pin-to-Comment on Live Demo / Worker
  if (pathname === '/api/refinement/public/pin' && method === 'POST') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, publicWidgetCors);
    }

    const body = await safeReadJson<{
      projectKey?: string;
      widgetToken?: string;
      projectTitle?: string;
      clientName?: string;
      clientEmail?: string;
      demoUrl?: string;
      authorName?: string;
      category?: RefinementFeedbackCategory;
      priority?: RefinementPriority;
      comment?: string;
      pagePath?: string;
      sectionLabel?: string;
      cssSelector?: string;
      coordXPct?: number;
      coordYPct?: number;
      viewportType?: RefinementViewportType;
      viewportWidth?: number;
      viewportHeight?: number;
      screenshotDataUrl?: string;
    }>(request);

    if (!body?.projectKey || !body?.comment || body.comment.trim().length < 2) {
      return jsonResponse(
        { error: 'Vui lòng nhập nội dung góp ý trước khi lưu ghim.' },
        400,
        publicWidgetCors
      );
    }

    const projectKey = sanitizeProjectKey(body.projectKey);
    const reqOrigin = request.headers.get('origin') || '';
    const isSameOrigin = !reqOrigin || reqOrigin === url.origin;
    const existingProject = await getRefinementProjectD1(db, projectKey);

    if (!isSameOrigin) {
      if (
        !existingProject ||
        !body.widgetToken ||
        body.widgetToken.trim() !== existingProject.widgetToken
      ) {
        return jsonResponse(
          { error: 'Unauthorized external widget token.' },
          403,
          publicWidgetCors
        );
      }
    }

    const result = await addRefinementFeedbackPinD1(db, {
      projectKey,
      projectTitle: body.projectTitle,
      clientName: body.clientName,
      clientEmail: body.clientEmail,
      demoUrl: body.demoUrl,
      authorName: body.authorName,
      category: body.category,
      priority: body.priority,
      comment: body.comment,
      pagePath: body.pagePath,
      sectionLabel: body.sectionLabel,
      cssSelector: body.cssSelector,
      coordXPct: body.coordXPct,
      coordYPct: body.coordYPct,
      viewportType: body.viewportType,
      viewportWidth: body.viewportWidth,
      viewportHeight: body.viewportHeight,
      screenshotDataUrl: body.screenshotDataUrl,
    });

    if (result.autoPromotedToReady) {
      const settings = await getRefinementSettingsD1(db);
      const targetHook = settings.webhookUrl || env.WEBHOOK_URL || '';
      if (targetHook) {
        const hookRes = await dispatchRefinementWebhook({
          webhookUrl: targetHook,
          project: result.project,
          batch: result.batch,
          appBaseUrl: env.APP_URL || url.origin,
          event: 'batch_ready',
        });
        if (hookRes.ok) {
          await markBatchWebhookNotifiedD1(db, result.batch.id);
        }
      }
    }

    return jsonResponse(
      {
        ok: true,
        item: result.item,
        batch: result.batch,
        autoPromotedToReady: result.autoPromotedToReady,
      },
      201,
      publicWidgetCors
    );
  }

  // ROUTE 24: DELETE /api/refinement/public/pin/:id — Remove Pin While Still Collecting
  if (pathname.startsWith('/api/refinement/public/pin/') && method === 'DELETE') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, publicWidgetCors);
    }

    const pinId = pathname.replace('/api/refinement/public/pin/', '').trim();
    const projectKey = sanitizeProjectKey(url.searchParams.get('projectKey') || '');
    const token = (url.searchParams.get('token') || '').trim();
    const reqOrigin = request.headers.get('origin') || '';
    const isSameOrigin = !reqOrigin || reqOrigin === url.origin;

    if (!isSameOrigin) {
      const proj = await getRefinementProjectD1(db, projectKey);
      if (!proj || !token || proj.widgetToken !== token) {
        return jsonResponse({ error: 'Unauthorized widget token.' }, 403, publicWidgetCors);
      }
    }

    const updatedBatch = await deleteRefinementFeedbackPinD1(db, pinId, projectKey);
    return jsonResponse({ ok: true, batch: updatedBatch }, 200, publicWidgetCors);
  }

  // ROUTE 25: POST /api/refinement/public/flush — Client Triggers Immediate Handoff to Admin
  if (pathname === '/api/refinement/public/flush' && method === 'POST') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, publicWidgetCors);
    }

    const body = await safeReadJson<{ projectKey?: string; widgetToken?: string }>(request);
    if (!body?.projectKey) {
      return jsonResponse({ error: 'Missing projectKey.' }, 400, publicWidgetCors);
    }
    const projectKey = sanitizeProjectKey(body.projectKey);
    const reqOrigin = request.headers.get('origin') || '';
    const isSameOrigin = !reqOrigin || reqOrigin === url.origin;
    const project = await getRefinementProjectD1(db, projectKey);

    if (!project) {
      return jsonResponse({ error: 'Project not found.' }, 404, publicWidgetCors);
    }
    if (!isSameOrigin && (!body.widgetToken || body.widgetToken.trim() !== project.widgetToken)) {
      return jsonResponse({ error: 'Unauthorized widget token.' }, 403, publicWidgetCors);
    }

    const flushed = await flushRefinementBatchNowD1(db, projectKey);
    if (!flushed) {
      return jsonResponse(
        { error: 'Không có điểm góp ý nào đang chờ chốt đợt.' },
        400,
        publicWidgetCors
      );
    }

    const settings = await getRefinementSettingsD1(db);
    const targetHook = settings.webhookUrl || env.WEBHOOK_URL || '';
    let webhookSent = false;
    if (targetHook && !flushed.webhookNotifiedAt) {
      const hookRes = await dispatchRefinementWebhook({
        webhookUrl: targetHook,
        project,
        batch: flushed,
        appBaseUrl: env.APP_URL || url.origin,
        event: 'batch_ready',
      });
      if (hookRes.ok) {
        webhookSent = true;
        await markBatchWebhookNotifiedD1(db, flushed.id);
      }
    }

    return jsonResponse({ ok: true, batch: flushed, webhookSent }, 200, publicWidgetCors);
  }

  // ROUTE 26: GET /api/refinement/admin/overview — Admin Overview + Auto-Sweep Matured Batches
  if (pathname === '/api/refinement/admin/overview' && method === 'GET') {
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

    const sweep = await sweepMaturedRefinementBatchesD1(db);
    const settings = await getRefinementSettingsD1(db);
    const targetHook = settings.webhookUrl || env.WEBHOOK_URL || '';
    let webhookDispatchedCount = 0;

    if (targetHook && sweep.pendingWebhookNotification.length > 0) {
      for (const batch of sweep.pendingWebhookNotification) {
        const proj = await getRefinementProjectD1(db, batch.projectKey);
        if (!proj) continue;
        const hookRes = await dispatchRefinementWebhook({
          webhookUrl: targetHook,
          project: proj,
          batch,
          appBaseUrl: env.APP_URL || url.origin,
          event: 'batch_ready',
        });
        if (hookRes.ok) {
          webhookDispatchedCount += 1;
          await markBatchWebhookNotifiedD1(db, batch.id);
        }
      }
    }

    const [projects, batches] = await Promise.all([
      listRefinementProjectsD1(db),
      listRefinementBatchesD1(db, 80),
    ]);

    const readyCount = batches.filter((b) => b.status === 'ready_for_admin').length;

    return jsonResponse(
      {
        projects,
        batches,
        settings,
        readyCount,
        newlyMaturedCount: sweep.newlyMatured.length,
        webhookDispatchedCount,
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 27: PUT /api/refinement/admin/project — Create/Update Project Workspace Links (GitHub / CF Worker / AI Studio)
  if (pathname === '/api/refinement/admin/project' && method === 'PUT') {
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
      projectKey?: string;
      title?: string;
      clientName?: string;
      clientEmail?: string;
      demoUrl?: string;
      githubRepoUrl?: string;
      cloudflareWorkerUrl?: string;
      aistudioProjectUrl?: string;
    }>(request);

    if (!body?.projectKey) {
      return jsonResponse({ error: 'Missing projectKey.' }, 400, corsHeaders);
    }

    const project = await upsertRefinementProjectD1(db, {
      projectKey: body.projectKey,
      title: body.title,
      clientName: body.clientName,
      clientEmail: body.clientEmail,
      demoUrl: body.demoUrl,
      githubRepoUrl: body.githubRepoUrl,
      cloudflareWorkerUrl: body.cloudflareWorkerUrl,
      aistudioProjectUrl: body.aistudioProjectUrl,
    });

    return jsonResponse({ ok: true, project }, 200, corsHeaders);
  }

  // ROUTE 28: PUT /api/refinement/admin/settings — Save Batch Window Minutes, Trigger Count & Webhook
  if (pathname === '/api/refinement/admin/settings' && method === 'PUT') {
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

    const body = await safeReadJson<Partial<RefinementSettings> & { testWebhook?: boolean }>(
      request
    );
    if (!body) {
      return jsonResponse({ error: 'Invalid settings payload.' }, 400, corsHeaders);
    }

    const saved = await saveRefinementSettingsD1(db, body);
    let testResult: { ok: boolean; httpStatus?: number; error?: string } | undefined;

    if (body.testWebhook && (saved.webhookUrl || env.WEBHOOK_URL)) {
      const dummyProject = await ensureRefinementProjectD1(db, {
        projectKey: 'studio-webhook-test',
        title: 'Kiểm tra kết nối Webhook Tinh chỉnh',
      });
      testResult = await dispatchRefinementWebhook({
        webhookUrl: saved.webhookUrl || env.WEBHOOK_URL || '',
        project: dummyProject,
        batch: {
          id: 'test-ping',
          projectKey: dummyProject.projectKey,
          roundNumber: 1,
          status: 'ready_for_admin',
          itemCount: 3,
          batchWindowMinutes: saved.defaultBatchWindowMinutes,
          batchReadyAt: new Date().toISOString(),
          consolidatedMarkdown: 'Test ping from Admin Refinement Launchpad.',
          compiledAiPrompt: '',
          webhookNotifiedAt: '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          items: [],
        },
        appBaseUrl: env.APP_URL || url.origin,
        event: 'test_ping',
      });
    }

    return jsonResponse({ ok: true, settings: saved, testResult }, 200, corsHeaders);
  }

  // ROUTE 29: POST /api/refinement/admin/compile-launch — 1-Click Smart Launchpad AI Prompt Compiler
  if (pathname === '/api/refinement/admin/compile-launch' && method === 'POST') {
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
      batchId?: string;
      extraAdminNote?: string;
      lang?: Language;
    }>(request);

    if (!body?.batchId) {
      return jsonResponse({ error: 'Missing batchId.' }, 400, corsHeaders);
    }

    const batch = await getRefinementBatchByIdD1(db, body.batchId);
    if (!batch) {
      return jsonResponse({ error: 'Refinement batch not found.' }, 404, corsHeaders);
    }

    const project = await ensureRefinementProjectD1(db, { projectKey: batch.projectKey });
    const settings = await getRefinementSettingsD1(db);

    try {
      const compiled = await compileAiStudioRefinementPrompt({
        project,
        batch,
        extraAdminNote: body.extraAdminNote,
        lang: body.lang === 'en' ? 'en' : 'vi',
        geminiApiKey: env.GEMINI_API_KEY,
      });

      const updatedBatch =
        (await updateRefinementBatchStateD1(db, batch.id, {
          status: 'in_progress',
          compiledAiPrompt: compiled.prompt,
        })) || batch;

      const workspaceTabs: Array<{
        key: 'aistudio' | 'github' | 'cloudflare' | 'demo';
        label: string;
        url: string;
      }> = [];

      const aiStudioUrl = project.aistudioProjectUrl || settings.defaultAiStudioUrl;
      if (aiStudioUrl) {
        workspaceTabs.push({ key: 'aistudio', label: 'Google AI Studio', url: aiStudioUrl });
      }
      if (project.githubRepoUrl) {
        workspaceTabs.push({ key: 'github', label: 'GitHub Repo Demo', url: project.githubRepoUrl });
      }
      if (project.cloudflareWorkerUrl) {
        workspaceTabs.push({
          key: 'cloudflare',
          label: 'Cloudflare Worker Live',
          url: project.cloudflareWorkerUrl,
        });
      } else if (project.demoUrl) {
        workspaceTabs.push({ key: 'demo', label: 'Bản Demo Live', url: project.demoUrl });
      }

      return jsonResponse(
        {
          ok: true,
          batch: updatedBatch,
          project,
          compiledAiPrompt: compiled.prompt,
          modelUsed: compiled.modelUsed,
          workspaceTabs,
        },
        200,
        corsHeaders
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to compile AI Studio prompt.';
      return jsonResponse({ error: msg }, 502, corsHeaders);
    }
  }

  // ROUTE 30: POST /api/refinement/admin/batch-status — Transition Batch Round Lifecycle
  if (pathname === '/api/refinement/admin/batch-status' && method === 'POST') {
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
      batchId?: string;
      status?: RefinementBatchStatus;
      notifyWebhook?: boolean;
    }>(request);

    const validStatuses = new Set<RefinementBatchStatus>([
      'collecting',
      'ready_for_admin',
      'in_progress',
      'deployed_verify',
      'resolved',
    ]);

    if (!body?.batchId || !body.status || !validStatuses.has(body.status)) {
      return jsonResponse({ error: 'Invalid batchId or status.' }, 400, corsHeaders);
    }

    const updated = await updateRefinementBatchStateD1(db, body.batchId, {
      status: body.status,
    });
    if (!updated) {
      return jsonResponse({ error: 'Batch not found.' }, 404, corsHeaders);
    }

    if (body.notifyWebhook && body.status === 'deployed_verify') {
      const [project, settings] = await Promise.all([
        getRefinementProjectD1(db, updated.projectKey),
        getRefinementSettingsD1(db),
      ]);
      const hookUrl = settings.webhookUrl || env.WEBHOOK_URL || '';
      if (project && hookUrl) {
        await dispatchRefinementWebhook({
          webhookUrl: hookUrl,
          project,
          batch: updated,
          appBaseUrl: env.APP_URL || url.origin,
          event: 'deployed_verify',
        });
      }
    }

    return jsonResponse({ ok: true, batch: updated }, 200, corsHeaders);
  }

  // =========================================================================
  // CLEAN ARCHITECTURE STUDIO + POS/VN TAX + IDLE TECH RADAR (ROUTES 31-35)
  // =========================================================================

  // ROUTE 31: GET /api/architect/overview — Blueprint, POS Inventory/Orders, Tech Radar & DNA
  if (pathname === '/api/architect/overview' && method === 'GET') {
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

    const langParam = url.searchParams.get('lang') === 'en' ? 'en' : 'vi';
    const [blueprint, inventory, orders, radarSettings, insights] = await Promise.all([
      getArchitectBlueprintD1(db),
      listPosInventoryD1(db),
      listPosOrdersD1(db, 80),
      getTechRadarSettingsD1(db),
      listTechRadarInsightsD1(db, 40),
    ]);
    const dnaMarkdown = buildArchitectDnaMarkdown(blueprint, insights, langParam);

    return jsonResponse(
      {
        ok: true,
        blueprint,
        inventory,
        orders,
        radarSettings,
        insights,
        dnaMarkdown,
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 32: PUT /api/architect/blueprint — Persist Drag-and-Drop Menu, Modules & Free-Tier Stack
  if (pathname === '/api/architect/blueprint' && method === 'PUT') {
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
      blueprint?: Partial<ArchitectBlueprintConfig>;
      lang?: Language;
    }>(request);

    if (!body?.blueprint) {
      return jsonResponse({ error: 'Missing blueprint payload.' }, 400, corsHeaders);
    }

    const blueprint = await saveArchitectBlueprintD1(db, body.blueprint);
    const insights = await listTechRadarInsightsD1(db, 40);
    const dnaMarkdown = buildArchitectDnaMarkdown(
      blueprint,
      insights,
      body.lang === 'en' ? 'en' : 'vi'
    );

    return jsonResponse({ ok: true, blueprint, dnaMarkdown }, 200, corsHeaders);
  }

  // ROUTE 33A: POST /api/architect/pos/inventory — Upsert or Restock SKU Item (0-Token Server Logic)
  if (pathname === '/api/architect/pos/inventory' && method === 'POST') {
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
      id?: string;
      sku?: string;
      name?: string;
      category?: string;
      unit?: string;
      unitPriceVnd?: number;
      costPriceVnd?: number;
      stockQty?: number;
      minStockQty?: number;
      vatRatePct?: number;
    }>(request);

    if (!body?.name || !body.name.trim()) {
      return jsonResponse({ error: 'Product name is required.' }, 400, corsHeaders);
    }

    const saved = await upsertPosInventoryItemD1(db, {
      id: body.id,
      sku: body.sku || '',
      name: body.name,
      category: body.category,
      unit: body.unit,
      unitPriceVnd: Number(body.unitPriceVnd) || 0,
      costPriceVnd: Number(body.costPriceVnd) || 0,
      stockQty: Number(body.stockQty) || 0,
      minStockQty: Number(body.minStockQty) || 5,
      vatRatePct: body.vatRatePct !== undefined ? Number(body.vatRatePct) : 8,
    });
    const inventory = await listPosInventoryD1(db);

    return jsonResponse({ ok: true, item: saved, inventory }, 200, corsHeaders);
  }

  // ROUTE 33B: POST /api/architect/pos/order — Create POS Order + Atomic Stock Deduction
  if (pathname === '/api/architect/pos/order' && method === 'POST') {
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
      customerName?: string;
      customerTaxCode?: string;
      paymentMethod?: 'cash' | 'vietqr' | 'card';
      einvoiceStatus?: 'draft' | 'issued_tt78';
      lines?: Array<{ itemId: string; qty: number }>;
    }>(request);

    if (!Array.isArray(body?.lines) || body.lines.length === 0) {
      return jsonResponse({ error: 'Order must contain at least one item line.' }, 400, corsHeaders);
    }

    try {
      const order = await createPosOrderD1(db, {
        customerName: body.customerName,
        customerTaxCode: body.customerTaxCode,
        paymentMethod: body.paymentMethod,
        einvoiceStatus: body.einvoiceStatus,
        lines: body.lines,
      });
      const [inventory, orders] = await Promise.all([
        listPosInventoryD1(db),
        listPosOrdersD1(db, 80),
      ]);
      return jsonResponse({ ok: true, order, inventory, orders }, 201, corsHeaders);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create POS order.';
      return jsonResponse({ error: msg }, 400, corsHeaders);
    }
  }

  // ROUTE 34: POST /api/architect/radar/scan — 0-Token Official RSS Scan + Spare-Token AI Guard
  if (pathname === '/api/architect/radar/scan' && method === 'POST') {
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

    const body = await safeReadJson<{ forceAiIfSpare?: boolean; lang?: Language }>(request);
    const result = await runTechRadarScan({
      db,
      geminiApiKey: env.GEMINI_API_KEY,
      forceAiIfSpare: Boolean(body?.forceAiIfSpare),
    });
    const blueprint = await getArchitectBlueprintD1(db);
    const dnaMarkdown = buildArchitectDnaMarkdown(
      blueprint,
      result.insights,
      body?.lang === 'en' ? 'en' : 'vi'
    );

    return jsonResponse({ ...result, dnaMarkdown }, 200, corsHeaders);
  }

  // ROUTE 35A: POST /api/architect/radar/adopt — Toggle Tech Radar Insight into Demo Design DNA
  if (pathname === '/api/architect/radar/adopt' && method === 'POST') {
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
      insightId?: string;
      adoptedInDna?: boolean;
      lang?: Language;
    }>(request);

    if (!body?.insightId) {
      return jsonResponse({ error: 'Missing insightId.' }, 400, corsHeaders);
    }

    const updated = await setTechRadarAdoptedD1(db, body.insightId, Boolean(body.adoptedInDna));
    if (!updated) {
      return jsonResponse({ error: 'Insight not found.' }, 404, corsHeaders);
    }

    const [blueprint, insights] = await Promise.all([
      getArchitectBlueprintD1(db),
      listTechRadarInsightsD1(db, 40),
    ]);
    const dnaMarkdown = buildArchitectDnaMarkdown(
      blueprint,
      insights,
      body.lang === 'en' ? 'en' : 'vi'
    );

    return jsonResponse({ ok: true, insight: updated, insights, dnaMarkdown }, 200, corsHeaders);
  }

  // ROUTE 35B: PUT /api/architect/radar/settings — Update Idle Token Guard & Auto-Scan Policy
  if (pathname === '/api/architect/radar/settings' && method === 'PUT') {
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

    const body = await safeReadJson<Partial<TechRadarSettings>>(request);
    const settings = await saveTechRadarSettingsD1(db, body || {});

    return jsonResponse({ ok: true, settings }, 200, corsHeaders);
  }

  // ROUTE 36: POST /api/architect/preflight-qa — 0-Token Server-Side Demo QA, SEO & Security Scorecard
  if (pathname === '/api/architect/preflight-qa' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853',
      resolveCoreKv(env)
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }

    const body = await safeReadJson<{ url?: string }>(request);
    if (!body?.url) {
      return jsonResponse({ error: 'Vui lòng nhập URL bản Demo cần kiểm định.' }, 400, corsHeaders);
    }

    try {
      const report = await runPreflightDemoQa(body.url);
      return jsonResponse({ ok: true, report }, 200, corsHeaders);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Pre-flight QA failed.';
      return jsonResponse({ error: msg }, 400, corsHeaders);
    }
  }

  // ROUTE 37A: GET /api/architect/backup — Zero-Data-Loss D1 Snapshot Export
  if (pathname === '/api/architect/backup' && method === 'GET') {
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

    const snapshot = await exportArchitectSnapshotD1(db);
    return jsonResponse({ ok: true, snapshot }, 200, corsHeaders);
  }

  // ROUTE 37B: POST /api/architect/restore — Zero-Data-Loss D1 Snapshot 1-Click Restore
  if (pathname === '/api/architect/restore' && method === 'POST') {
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
      snapshot?: {
        blueprint?: Partial<ArchitectBlueprintConfig>;
        inventory?: Parameters<typeof restoreArchitectSnapshotD1>[1]['inventory'];
        orders?: Parameters<typeof restoreArchitectSnapshotD1>[1]['orders'];
        radarSettings?: Partial<TechRadarSettings>;
        insights?: Parameters<typeof restoreArchitectSnapshotD1>[1]['insights'];
      };
      lang?: Language;
    }>(request);

    if (!body?.snapshot || typeof body.snapshot !== 'object') {
      return jsonResponse({ error: 'File sao lưu JSON không hợp lệ.' }, 400, corsHeaders);
    }

    const stats = await restoreArchitectSnapshotD1(db, body.snapshot);
    const [blueprint, inventory, orders, radarSettings, insights] = await Promise.all([
      getArchitectBlueprintD1(db),
      listPosInventoryD1(db),
      listPosOrdersD1(db, 80),
      getTechRadarSettingsD1(db),
      listTechRadarInsightsD1(db, 40),
    ]);
    const dnaMarkdown = buildArchitectDnaMarkdown(
      blueprint,
      insights,
      body.lang === 'en' ? 'en' : 'vi'
    );

    return jsonResponse(
      {
        ok: true,
        stats,
        blueprint,
        inventory,
        orders,
        radarSettings,
        insights,
        dnaMarkdown,
      },
      200,
      corsHeaders
    );
  }

  // ============================================================================
  // BACKEND CUSTOMER & WEB-PROJECT LIFECYCLE 360° CRM + UNIFIED TIMELINE
  // ============================================================================

  // ROUTE 45: GET /api/project-crm/projects — Search & Filter Web Projects across Profiles & Timeline
  if (pathname === '/api/project-crm/projects' && method === 'GET') {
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
    const q = url.searchParams.get('q') || '';
    const stage = url.searchParams.get('stage') || '';
    const rawQf = url.searchParams.get('quickFilter') || 'all';
    const quickFilter: ProjectCrmQuickFilter =
      rawQf === 'care_due' ||
      rawQf === 'open_revisions' ||
      rawQf === 'unpaid' ||
      rawQf === 'genuine_only' ||
      rawQf === 'hide_noise'
        ? rawQf
        : 'all';

    const data = await listCrmProjectsD1(db, { q, stage, quickFilter });
    return jsonResponse({ ok: true, ...data }, 200, corsHeaders);
  }

  // ROUTE 46: POST /api/project-crm/projects — Create, Update, or 1-Click Sync from Brief Submission
  if (pathname === '/api/project-crm/projects' && method === 'POST') {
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
    const body = await safeReadJson<ProjectCrmUpsertPayload>(request);
    if (!body || (!body.brandName && !body.clientName)) {
      return jsonResponse(
        { error: 'Vui lòng cung cấp Tên thương hiệu hoặc Tên khách hàng.' },
        400,
        corsHeaders
      );
    }
    try {
      const result = await upsertCrmProjectD1(db, {
        ...body,
        actorName: body.actorName || adminAuth.admin.email || 'Admin',
      });
      return jsonResponse({ ok: true, ...result }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to save CRM project.' },
        400,
        corsHeaders
      );
    }
  }

  // ROUTE 47: GET/PATCH/DELETE /api/project-crm/projects/:id
  const crmProjectMatch = pathname.match(/^\/api\/project-crm\/projects\/([a-zA-Z0-9_-]{3,80})$/);
  if (crmProjectMatch && (method === 'GET' || method === 'PATCH' || method === 'DELETE')) {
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
    const projectId = crmProjectMatch[1];

    if (method === 'GET') {
      const detail = await getCrmProjectDetailD1(db, projectId);
      if (!detail) {
        return jsonResponse({ error: 'Không tìm thấy hồ sơ dự án.' }, 404, corsHeaders);
      }
      return jsonResponse({ ok: true, ...detail }, 200, corsHeaders);
    }

    if (method === 'PATCH') {
      const existing = await getCrmProjectDetailD1(db, projectId);
      if (!existing) {
        return jsonResponse({ error: 'Không tìm thấy hồ sơ dự án.' }, 404, corsHeaders);
      }
      const body = await safeReadJson<Partial<ProjectCrmUpsertPayload>>(request);
      if (!body) {
        return jsonResponse({ error: 'Invalid JSON payload.' }, 400, corsHeaders);
      }
      try {
        const result = await upsertCrmProjectD1(db, {
          ...body,
          id: projectId,
          clientName: body.clientName ?? existing.project.clientName,
          brandName: body.brandName ?? existing.project.brandName,
          actorName: body.actorName || adminAuth.admin.email || 'Admin',
        });
        return jsonResponse({ ok: true, project: result.project, events: result.events }, 200, corsHeaders);
      } catch (err) {
        return jsonResponse(
          { error: err instanceof Error ? err.message : 'Unable to update CRM project.' },
          400,
          corsHeaders
        );
      }
    }

    if (method === 'DELETE') {
      await deleteCrmProjectD1(db, projectId);
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }
  }

  // ROUTE 48: POST /api/project-crm/projects/:id/events — Add Timeline Event (Idea / Revision / Tech / Care)
  const crmProjectEventMatch = pathname.match(
    /^\/api\/project-crm\/projects\/([a-zA-Z0-9_-]{3,80})\/events$/
  );
  if (crmProjectEventMatch && method === 'POST') {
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
    const projectId = crmProjectEventMatch[1];
    const body = await safeReadJson<ProjectEventCreatePayload>(request);
    if (!body || !body.title || !body.title.trim()) {
      return jsonResponse({ error: 'Vui lòng nhập tiêu đề mục dòng thời gian.' }, 400, corsHeaders);
    }
    try {
      const event = await addCrmProjectEventD1(db, projectId, {
        ...body,
        actorName: body.actorName || adminAuth.admin.email || 'Admin',
      });
      return jsonResponse({ ok: true, event }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to log timeline event.' },
        400,
        corsHeaders
      );
    }
  }

  // ROUTE 49: PATCH/DELETE /api/project-crm/events/:eventId — Pin, Update Status, Convert to Tech Step, or Delete
  const crmEventMatch = pathname.match(/^\/api\/project-crm\/events\/([a-zA-Z0-9_-]{3,80})$/);
  if (crmEventMatch && (method === 'PATCH' || method === 'DELETE')) {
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
    const eventId = crmEventMatch[1];

    if (method === 'PATCH') {
      const body = await safeReadJson<ProjectEventPatchPayload>(request);
      if (!body) {
        return jsonResponse({ error: 'Invalid JSON payload.' }, 400, corsHeaders);
      }
      const res = await updateCrmProjectEventD1(db, eventId, {
        ...body,
        actorName: body.actorName || adminAuth.admin.email || 'Admin',
      });
      if (!res) {
        return jsonResponse({ error: 'Không tìm thấy mục dòng thời gian.' }, 404, corsHeaders);
      }
      return jsonResponse({ ok: true, ...res }, 200, corsHeaders);
    }

    if (method === 'DELETE') {
      await deleteCrmProjectEventD1(db, eventId);
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }
  }

  // ============================================================================
  // PHASE 2.3 & 3.1: PUBLIC DEMO 24–48H PROGRESS TRACKER + AUTO LEAD TRIAGE
  // ============================================================================

  // ROUTE 52: POST /api/crm/public/register-intake — Issue Instant Public Tracking Link + Background Triage
  if (pathname === '/api/crm/public/register-intake' && method === 'POST') {
    const rate = checkSlidingWindowRateLimit(`crm-public-intake:${clientIp}`, 12);
    if (!rate.allowed) {
      return jsonResponse({ error: 'Too many requests. Please try again later.' }, 429, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      requestCode?: string;
      submissionId?: string;
      fullName?: string;
      brandName?: string;
      email?: string;
      industry?: string;
      websiteType?: string;
      contactChannel?: string;
      packageScope?: string;
      clientVisionSummary?: string;
      existingDomain?: string;
      timeline?: string;
      intakeMode?: unknown;
      lastStep?: unknown;
    }>(request);

    const requestCode = String(body?.requestCode || '').trim().slice(0, 64);
    const brandName = String(body?.brandName || body?.fullName || '').trim().slice(0, 140);
    const optionalEmail = String(body?.email || '').trim().slice(0, 160);
    if (!requestCode || !brandName) {
      return jsonResponse({ error: 'Missing requestCode or brandName.' }, 400, corsHeaders);
    }
    if (optionalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(optionalEmail)) {
      return jsonResponse({ error: 'Invalid email format.' }, 400, corsHeaders);
    }

    const validatedIntakeMode: 'quick' | 'partial' | 'full' =
      body?.intakeMode === 'quick' || body?.intakeMode === 'partial' || body?.intakeMode === 'full'
        ? body.intakeMode
        : 'full';
    const validatedLastStep: 1 | 2 | 3 | undefined =
      typeof body?.lastStep === 'number' &&
      Number.isInteger(body.lastStep) &&
      (body.lastStep === 1 || body.lastStep === 2 || body.lastStep === 3)
        ? body.lastStep
        : undefined;

    const intakeTags: string[] =
      validatedIntakeMode === 'quick'
        ? ['intake:quick']
        : validatedIntakeMode === 'partial'
          ? [validatedLastStep ? `intake:partial:step${validatedLastStep}` : 'intake:partial']
          : ['intake:full'];
    const leadSourceLabel =
      validatedIntakeMode === 'quick'
        ? 'Form Gửi nhanh 30s'
        : validatedIntakeMode === 'partial'
          ? `Form Dở dang (Bước ${validatedLastStep || 1})`
          : 'Form Website';
    const defaultNextAction =
      validatedIntakeMode === 'quick'
        ? 'Nhắn Zalo gọi lại sớm — Lead gửi nhanh 30 giây'
        : validatedIntakeMode === 'partial'
          ? `Nhắn Zalo gọi lại sớm — Lead dừng ở Bước ${validatedLastStep || 1}`
          : 'Lập phương án kiến trúc & dựng bản Demo tương tác 24-48h';

    const portalAccessToken = generateSecurePortalToken();
    try {
      // Check if prepare-submission already created & scored this project so we never downgrade stage/tags or send duplicate alerts
      const existingByCode = await db
        .prepare(`SELECT id, deal_token, stage, tags_json, intent_tier FROM crm_projects WHERE request_code = ? LIMIT 1`)
        .bind(requestCode)
        .first<{
          id?: string;
          deal_token?: string;
          stage?: string;
          tags_json?: string;
          intent_tier?: string;
        }>()
        .catch(() => null);

      let mergedTags = intakeTags;
      if (existingByCode?.tags_json) {
        try {
          const parsedExisting = JSON.parse(existingByCode.tags_json);
          if (Array.isArray(parsedExisting)) {
            mergedTags = Array.from(new Set([...parsedExisting.map(String), ...intakeTags]));
          }
        } catch {
          // keep intakeTags
        }
      }

      const preservedDealToken = existingByCode?.deal_token?.trim() || portalAccessToken;
      const preservedStage =
        existingByCode?.stage && existingByCode.stage !== 'intake'
          ? (existingByCode.stage as ProjectCrmUpsertPayload['stage'])
          : 'intake';

      const saved = await upsertCrmProjectD1(db, {
        requestCode,
        submissionId: String(body?.submissionId || '').trim().slice(0, 80),
        dealToken: preservedDealToken,
        clientName: String(body?.fullName || brandName).trim().slice(0, 120),
        brandName,
        ...(optionalEmail ? { email: optionalEmail } : {}),
        industry: String(body?.industry || '').trim().slice(0, 120),
        contactChannel: String(body?.contactChannel || 'zalo').trim().slice(0, 40),
        leadSource: leadSourceLabel,
        tags: mergedTags,
        stage: preservedStage,
        domainName: String(body?.existingDomain || '').trim().slice(0, 140),
        packageScope: String(body?.packageScope || '').trim().slice(0, 240),
        clientVisionSummary: String(body?.clientVisionSummary || '').trim().slice(0, 1200),
        ...(existingByCode ? {} : { nextAction: defaultNextAction }),
        actorName: 'Hệ thống Tiếp nhận',
      });

      const finalToken = saved.project.dealToken || preservedDealToken;
      const isNoiseLead = saved.project.intentTier === 'P4_NOISE_TEST';

      // Phase 3.1: Non-blocking Background Lead Triage via Isolated Edge AI Agent (skip for P4 noise leads)
      if (!isNoiseLead) {
        const triageWork = (async () => {
          try {
            const triageRes = await executeEdgeAgent(
              {
                taskId: 'lead_triage',
                lang: 'vi',
                prompt: `Phân loại hồ sơ mới ${requestCode} (${validatedIntakeMode}${validatedLastStep ? ` bước ${validatedLastStep}` : ''}) của ${brandName} (${body?.websiteType || 'web'}, ngành ${body?.industry || 'chưa rõ'}). Mô tả: ${body?.clientVisionSummary || 'Chưa có mô tả chi tiết'}.`,
                context: {
                  requestCode,
                  brandName,
                  industry: body?.industry || '',
                  websiteType: body?.websiteType || '',
                  packageScope: body?.packageScope || '',
                  timeline: body?.timeline || '',
                  intakeMode: validatedIntakeMode,
                  ...(validatedLastStep ? { lastStep: validatedLastStep } : {}),
                },
              },
              {
                apiKey: env.GEMINI_API_KEY,
                db,
                kv: resolveCoreKv(env) || undefined,
                r2: env.R2,
                callerRole: 'public',
                callerId: `intake:${requestCode}`,
                ctx,
              }
            );
            if (triageRes.ok && triageRes.data) {
              const out = triageRes.data as unknown as Record<string, unknown>;
              const priority = String(out.tier || 'B');
              const summary = String(out.normalizedSummary || '').slice(0, 600);
              await addCrmProjectEventD1(db, saved.project.id, {
                category: 'tech_step',
                title: `[AI-TRIAGE] Tự động phân loại hồ sơ (Hạng ${priority})`,
                content:
                  summary ||
                  `Đã chạy phân loại nhanh tự động (${triageRes.degradedMode ? 'Pure-Code Fallback' : triageRes.modelUsed}).`,
                actorName: 'Edge AI Triage',
              });
            }
          } catch {
            // Non-fatal background work
          }
        })();

        if (ctx?.waitUntil) {
          ctx.waitUntil(triageWork);
        } else {
          void triageWork;
        }
      }

      // Only fire fallback lead alert when prepare-submission did NOT already score & alert this project
      if (!existingByCode?.intent_tier && !isNoiseLead) {
        scheduleLeadAlert(ctx, env, {
          eventType: 'new_intake_submission',
          brandName,
          clientName: String(body?.fullName || brandName).trim().slice(0, 120),
          requestCode,
          industry: String(body?.industry || body?.websiteType || '').trim().slice(0, 100) || undefined,
          contactChannel: String(body?.contactChannel || 'zalo').trim().slice(0, 40),
          dealUrl: `${(env.APP_URL || url.origin).replace(/\/+$/, '')}/client/${encodeURIComponent(finalToken)}`,
        });
      }

      return jsonResponse(
        {
          ok: true,
          portalAccessToken: finalToken,
          trackingUrl: `/client/${finalToken}`,
          projectCode: saved.project.projectCode,
          stage: saved.project.stage,
          intakeMode: validatedIntakeMode,
          ...(validatedLastStep ? { lastStep: validatedLastStep } : {}),
        },
        200,
        corsHeaders
      );
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to register public tracking link.' },
        500,
        corsHeaders
      );
    }
  }

  // ROUTE 53: GET /api/crm/public/progress/:token — Read-Only Sanitized 6-Stage Demo Progress
  const crmProgressMatch = pathname.match(/^\/api\/crm\/public\/progress\/([a-zA-Z0-9_-]{12,96})$/);
  if (crmProgressMatch && method === 'GET') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const token = crmProgressMatch[1];
    const progress = await getPublicCrmProgressByTokenD1(db, token);
    if (!progress) {
      return jsonResponse({ error: 'Không tìm thấy liên kết theo dõi tiến độ Demo.' }, 404, corsHeaders);
    }
    return jsonResponse({ ok: true, progress }, 200, corsHeaders);
  }

  // ROUTE 54: GET /api/project-crm/attribution-summary — Admin-only Funnel Attribution & GEO Scoreboard
  if (pathname === '/api/project-crm/attribution-summary' && method === 'GET') {
    const auth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      resolveCoreKv(env)
    );
    if (!auth.ok) {
      return jsonResponse({ ok: false, error: auth.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    const summary = await getFunnelAttributionSummaryD1(db);
    return jsonResponse(
      { ok: true, summary, generatedAt: new Date().toISOString() },
      200,
      { ...corsHeaders, 'Cache-Control': 'no-store' }
    );
  }

  return null;
}

/**
 * Scheduled Cloudflare Cron Handler
 * 1) Sweeps matured client feedback refinement batches and triggers one-time Admin webhooks.
 * 2) Runs Autonomous Idle Tech Radar (0-token RSS + spare-token AI synthesis when enabled).
 * 3) Phase 3.3: Scans CRM projects due for follow-up care (next_care_date <= today) and drafts personalized Zalo/Email notes.
 */
export async function handleScheduledCron(env: EdgeEnv): Promise<void> {
  const { db } = resolveCoreD1(env);
  if (!db) return;

  try {
    const sweep = await sweepMaturedRefinementBatchesD1(db);
    const settings = await getRefinementSettingsD1(db);
    const targetHook = settings.webhookUrl || env.WEBHOOK_URL || '';
    if (targetHook && sweep.pendingWebhookNotification.length > 0) {
      for (const batch of sweep.pendingWebhookNotification) {
        const proj = await getRefinementProjectD1(db, batch.projectKey);
        if (!proj) continue;
        const hookRes = await dispatchRefinementWebhook({
          webhookUrl: targetHook,
          project: proj,
          batch,
          appBaseUrl: env.APP_URL || 'https://ytuongkh.duyvo.win',
          event: 'batch_ready',
        });
        if (hookRes.ok) {
          await markBatchWebhookNotifiedD1(db, batch.id);
        }
      }
    }
  } catch {
    // Keep scheduled cron resilient
  }

  try {
    const radarSettings = await getTechRadarSettingsD1(db);
    if (radarSettings.autoScanEnabled) {
      await runTechRadarScan({
        db,
        geminiApiKey: env.GEMINI_API_KEY,
      });
    }
  } catch {
    // Keep scheduled tech radar resilient
  }

  // Phase 3.3: Automated CRM Proactive Care Digest for projects where next_care_date <= today
  try {
    const dueProjects = await listCareDueCrmProjectsD1(db, 6);
    if (dueProjects.length > 0) {
      const digestLines: string[] = [];
      for (const proj of dueProjects) {
        const careRes = await executeEdgeAgent(
          {
            taskId: 'crm_care_draft',
            lang: 'vi',
            prompt: `Soạn tin nhắn chăm sóc khách hàng ${proj.clientName} (${proj.brandName}, mã ${proj.projectCode}) đang ở giai đoạn ${proj.stage}. Việc cần trao đổi: ${proj.nextAction || 'Hỏi thăm trải nghiệm website và hỗ trợ tối ưu'}.`,
            context: {
              projectCode: proj.projectCode,
              clientName: proj.clientName,
              brandName: proj.brandName,
              stage: proj.stage,
              nextAction: proj.nextAction,
              liveUrl: proj.liveUrl || proj.demoUrl,
            },
          },
          {
            apiKey: env.GEMINI_API_KEY,
            db,
            kv: resolveCoreKv(env) || undefined,
            r2: env.R2,
            callerRole: 'admin',
            callerId: 'cron:crm-care',
          }
        );
        const out = (careRes.data || {}) as unknown as Record<string, unknown>;
        const draftMsg = String(out.messageVi || out.subject || proj.nextAction || '').slice(0, 320);
        digestLines.push(`• ${proj.brandName} (${proj.projectCode}) [${proj.stage}]: ${draftMsg}`);
      }

      if (env.RESEND_API_KEY && digestLines.length > 0) {
        await dispatchEmailNotification({
          to: 'duyvothucduong@gmail.com',
          subject: `[CRM Auto-Care] ${dueProjects.length} dự án đến lịch chăm sóc hôm nay`,
          textBody: `Danh sách dự án đến lịch chăm sóc:\n\n${digestLines.join('\n')}`,
          htmlBody: `<div style="font-family:sans-serif;padding:16px;color:#0B192C;"><h3>Dự án đến lịch chăm sóc (${dueProjects.length})</h3><ul>${digestLines
            .map((l) => `<li>${l.replace(/</g, '&lt;')}</li>`)
            .join('')}</ul></div>`,
          provider: 'resend',
          resendApiKey: env.RESEND_API_KEY,
        });
      }
    }
  } catch {
    // Keep scheduled CRM care resilient
  }

  // Task 4 (Step 1 Upgrade): Deterministic Drip Publishing Cron — Auto-publish due scheduled CMS posts & refresh KV/Sitemap
  try {
    const drip = await publishDueScheduledPostsD1(db, new Date().toISOString());
    if (drip.publishedCount > 0) {
      await invalidateCoreCaches(db, env, {
        home: true,
        articleSlugs: drip.publishedSlugs,
        llmsTxt: true,
      });
    }
  } catch {
    // Keep scheduled drip publishing isolated and resilient
  }

  // Golden Moment Radar & Daily Follow-Up Digest (golden_now + D+1 + D+3 active Deal Rooms)
  try {
    await runGoldenMomentAndFollowUpCron(env);
  } catch {
    // Keep scheduled Golden Moment Radar resilient
  }
}

/**
 * Deterministic Cron scanner for active Deal Rooms:
 * 1) Fires real-time `golden_moment` alerts (12h KV deduped) for rooms with >= 2 views or >= 90s duration.
 * 2) Sends 1 consolidated `daily_followup_digest` (20h KV deduped) covering golden_now, D+1, and D+3 leads.
 */
export async function runGoldenMomentAndFollowUpCron(
  env: EdgeEnv,
  nowMs = Date.now()
): Promise<{
  goldenCount: number;
  d1Count: number;
  d3Count: number;
  dueFollowupCount: number;
  l4StallCount: number;
  digestSent: boolean;
}> {
  const { db } = resolveCoreD1(env);
  if (!db) {
    return { goldenCount: 0, d1Count: 0, d3Count: 0, dueFollowupCount: 0, l4StallCount: 0, digestSent: false };
  }

  const kv = resolveCoreKv(env);
  const baseUrl = (env.APP_URL || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '');
  const rooms = await listDealRoomsD1(db, 80);
  const activeRooms = rooms.filter((r) => r.status === 'active');

  let goldenCount = 0;
  let d1Count = 0;
  let d3Count = 0;
  let dueFollowupCount = 0;
  let l4StallCount = 0;
  const digestLines: string[] = [];

  for (const room of activeRooms) {
    const dealUrl = `${baseUrl}/deal/${encodeURIComponent(room.dealToken)}`;
    const pricing = computeDealRoomEffectivePricing(room);
    const createdMs = new Date(room.createdAt).getTime();
    const ageHours = Number.isFinite(createdMs) ? Math.max(0, (nowMs - createdMs) / 3_600_000) : 0;

    if (shouldTriggerGoldenMoment(room)) {
      goldenCount += 1;
      const zaloScript = buildGoldenMomentZaloScript({
        clientName: room.clientName,
        brandName: room.brandName,
        requestCode: room.requestCode,
        dealUrl,
      });
      await dispatchLeadAlert(env, {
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
        zaloScriptVi: zaloScript,
      });
      digestLines.push(
        `🌟 [GOLDEN NOW] ${room.brandName} (${room.requestCode}) · ${room.viewCount} lượt / ${room.totalTimeSec}s · ${dealUrl}`
      );
      continue;
    }

    if (ageHours >= 72) {
      d3Count += 1;
      digestLines.push(
        `📌 [D+3 NHẮC NHẸ] ${room.brandName} (${room.requestCode}) · Gửi thêm Case Study & hỏi lịch chốt · ${dealUrl}`
      );
    } else if (ageHours >= 24) {
      d1Count += 1;
      digestLines.push(
        `⏰ [D+1 HỎI DEMO] ${room.brandName} (${room.requestCode}) · Hỏi cảm nhận Demo & ưu đãi 48h · ${dealUrl}`
      );
    }
  }

  // Objection follow-ups due (next_followup_at <= now)
  try {
    const dueDeals = await listDueFollowupDealsD1(db, new Date(nowMs).toISOString(), 25);
    for (const room of dueDeals) {
      dueFollowupCount += 1;
      const dealUrl = `${baseUrl}/deal/${encodeURIComponent(room.dealToken)}`;
      digestLines.push(
        `🗓️ [HẸN NHẮC LẠI] ${room.brandName} (${room.requestCode}) · Lý do: ${room.objectionReason || 'Chưa sẵn sàng'} · ${dealUrl}`
      );
    }
  } catch {
    // Non-fatal
  }

  // Radar L4: Payment-Stall scanner (copied bank/VietQR >= 10 minutes ago without paid confirmation)
  if (kv) {
    try {
      const rawTokens = await kv.get('radar:l4:pending:tokens');
      const tokenList: string[] = rawTokens ? (JSON.parse(rawTokens) as string[]) : [];
      if (Array.isArray(tokenList) && tokenList.length > 0) {
        const remainingTokens: string[] = [];
        const tenMinMs = 10 * 60 * 1000;
        for (const token of tokenList.slice(0, 60)) {
          const itemRaw = await kv.get(`radar:l4:pending:${token}`);
          if (!itemRaw) continue;
          let parsed: { armedAtMs?: number; action?: string; brandName?: string } | null = null;
          try {
            parsed = JSON.parse(itemRaw) as { armedAtMs?: number; action?: string; brandName?: string };
          } catch {
            continue;
          }
          const armedAtMs = Number(parsed?.armedAtMs || 0);
          if (!armedAtMs || nowMs - armedAtMs < tenMinMs) {
            remainingTokens.push(token);
            continue;
          }

          const room = await getDealRoomByTokenD1(db, token);
          if (room && (room.status === 'active' || room.status === 'approved')) {
            l4StallCount += 1;
            const pricing = computeDealRoomEffectivePricing(room);
            const dealUrl = `${baseUrl}/deal/${encodeURIComponent(room.dealToken)}`;
            const zaloScript = buildPaymentStallZaloScript({
              clientName: room.clientName,
              brandName: room.brandName,
              requestCode: room.requestCode,
              depositVnd: pricing.effectiveDepositVnd,
            });
            await dispatchLeadAlert(env, {
              eventType: 'radar_l4_payment_stall',
              brandName: room.brandName,
              clientName: room.clientName,
              requestCode: room.requestCode,
              dealToken: room.dealToken,
              totalVnd: pricing.effectiveTotalVnd,
              depositVnd: pricing.effectiveDepositVnd,
              dealUrl,
              zaloScriptVi: zaloScript,
            });
            digestLines.push(
              `🚨 [L4 PAYMENT STALL] ${room.brandName} (${room.requestCode}) · Đã copy STK/QR >10p chưa thanh toán · ${dealUrl}`
            );
          }
          // Disarm once fired or already settled
          await kv.delete?.(`radar:l4:pending:${token}`).catch(() => {});
        }
        await kv.put('radar:l4:pending:tokens', JSON.stringify(remainingTokens), {
          expirationTtl: 86_400,
        });
      }
    } catch {
      // Keep Cron resilient
    }
  }

  let digestSent = false;
  if (digestLines.length > 0) {
    const dateKey = new Date(nowMs).toISOString().slice(0, 10);
    const res = await dispatchLeadAlert(env, {
      eventType: 'daily_followup_digest',
      digestDateKey: dateKey,
      digestLines,
    });
    digestSent = res.dispatched;
  }

  return { goldenCount, d1Count, d3Count, dueFollowupCount, l4StallCount, digestSent };
}

