import { getFirebaseIdToken } from '../lib/firebase';
import {
  AiAgentId,
  AiOrchestrationConfig,
  AiRunRecord,
  CloudflareWorkerDeploymentInfo,
  CompletedWebProject,
  CustomDemoBlueprint,
  DemoFeedbackActionType,
  DemoSiteRecord,
  DomainAdvancedFeature,
  EdgeRuntimeStatus,
  EmailProviderMode,
  EncryptedPiiEnvelope,
  IdeaFormData,
  Language,
  LeadQualification,
  ProjectIdentity,
  PublicSeoConfig,
  SeasonalThemeConfig,
  SeasonId,
  StudioMasterPack,
  SubmittedIntentTier,
} from '../types/ideaForm';
import type { FormBehaviorTelemetry } from '../utils/formBehaviorTracker';
import type { AgentSelfTestCaseResult } from './agent/agentClient';
import type { AiUsageTelemetrySummary } from './agent/guardrails';
import type {
  AgentMatrixSummary,
  EdgeAgentExecuteRequest,
  EdgeAgentExecuteResponse,
} from './agent/schemas';

async function getAdminBearerHeader(): Promise<Record<string, string>> {
  const token = await getFirebaseIdToken(true);
  if (!token) {
    throw new Error('Admin sign-in is required for this action.');
  }
  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchEdgeHealth(): Promise<EdgeRuntimeStatus> {
  try {
    const headers: Record<string, string> = {};
    const token = await getFirebaseIdToken(false);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const resp = await fetch('/api/health', { method: 'GET', headers });
    if (!resp.ok) {
      throw new Error('Health endpoint unavailable');
    }
    const raw = (await resp.json()) as Partial<EdgeRuntimeStatus>;
    const runtime: EdgeRuntimeStatus['runtime'] =
      raw.runtime === 'cloudflare-worker' || raw.runtime === 'node-express'
        ? raw.runtime
        : 'offline';
    return {
      online: Boolean(raw.online),
      runtime,
      encryptionKeyConfigured: Boolean(raw.encryptionKeyConfigured),
      geminiKeyConfigured: Boolean(raw.geminiKeyConfigured),
      turnstileSecretConfigured: Boolean(raw.turnstileSecretConfigured),
      webhookSecretConfigured: Boolean(raw.webhookSecretConfigured),
      resendKeyConfigured: Boolean(raw.resendKeyConfigured),
      githubTokenConfigured: Boolean(raw.githubTokenConfigured),
      cloudflareTokenConfigured: Boolean(raw.cloudflareTokenConfigured),
      cloudflareAccountConfigured: Boolean(raw.cloudflareAccountConfigured),
      cloudflareZoneConfigured: Boolean(raw.cloudflareZoneConfigured),
      antiScraperActive: Boolean(raw.antiScraperActive),
    };
  } catch {
    return {
      online: false,
      runtime: 'offline',
      encryptionKeyConfigured: false,
      geminiKeyConfigured: false,
      turnstileSecretConfigured: false,
      webhookSecretConfigured: false,
      resendKeyConfigured: false,
      githubTokenConfigured: false,
      cloudflareTokenConfigured: false,
      cloudflareAccountConfigured: false,
      cloudflareZoneConfigured: false,
      antiScraperActive: false,
    };
  }
}

export interface EdgeIntentSummary {
  score: number;
  tier: SubmittedIntentTier;
  crmPriority: 'vip' | 'high' | 'standard';
  summaryReasonVi: string;
  flags: string[];
}

export interface EdgeAutoDemoSummary {
  provisioned: boolean;
  mode: 'live_cloudflare' | 'static_fallback';
  demoId?: string;
  demoUrl: string;
  demoPath: string;
  dealToken?: string;
  dealRoomUrl?: string;
  industrySlug?: string;
  themeId?: string;
}

export interface PrepareSubmissionEdgeResponse {
  verified: boolean;
  piiEncrypted: boolean;
  storagePhoneZalo: string;
  storageEmail: string;
  encryptedPii: EncryptedPiiEnvelope;
  crmSynced?: boolean;
  crmProjectId?: string;
  intentAssessment?: EdgeIntentSummary;
  autoDemo?: EdgeAutoDemoSummary;
}

export async function prepareSubmissionAtEdge(payload: {
  phoneZalo: string;
  email: string;
  enablePiiEncryption: boolean;
  honeypotValue: string;
  elapsedSeconds: number;
  minFormSeconds: number;
  enableTimeTrap: boolean;
  enableTurnstile: boolean;
  turnstileToken: string;
  cooldownHours?: number;
  behaviorTelemetry?: Partial<FormBehaviorTelemetry>;
  intakeBrief?: {
    requestCode: string;
    fullName: string;
    brandName: string;
    industry: string;
    websiteType: string;
    preferredStyle?: string;
    timeline?: string;
    contactChannel: string;
    packageScope: string;
    contractValueVnd?: number;
    clientVisionSummary: string;
    existingDomain?: string;
    referralCode?: string;
  };
}): Promise<PrepareSubmissionEdgeResponse> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = await getFirebaseIdToken(false);
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const resp = await fetch('/api/security/prepare-submission', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = (await resp.json().catch(() => ({}))) as Partial<PrepareSubmissionEdgeResponse> & {
    error?: string;
    code?: string;
    retryAfterSeconds?: number;
  };

  if (!resp.ok) {
    const err = new Error(data.error || 'Security verification failed.') as Error & {
      code?: string;
      retryAfterSeconds?: number;
    };
    err.code = data.code;
    if (typeof data.retryAfterSeconds === 'number') {
      err.retryAfterSeconds = data.retryAfterSeconds;
    }
    throw err;
  }

  return {
    verified: Boolean(data.verified),
    piiEncrypted: Boolean(data.piiEncrypted),
    storagePhoneZalo: data.storagePhoneZalo || payload.phoneZalo,
    storageEmail: data.storageEmail ?? payload.email,
    encryptedPii: data.encryptedPii || {},
    crmSynced: Boolean(data.crmSynced),
    crmProjectId: data.crmProjectId,
    intentAssessment: data.intentAssessment,
    autoDemo: data.autoDemo,
  };
}

export async function fetchCustomDemoFromEdge(demoId: string): Promise<DemoSiteRecord | null> {
  const cleanId = demoId.trim().toLowerCase();
  if (!cleanId) return null;
  try {
    const resp = await fetch(`/api/demo/custom/${encodeURIComponent(cleanId)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      ok?: boolean;
      demo?: { siteRecord?: DemoSiteRecord };
    };
    if (data.ok && data.demo?.siteRecord) {
      return data.demo.siteRecord;
    }
    return null;
  } catch {
    return null;
  }
}

export async function decryptSubmissionPiiBatch(
  items: { id: string; phoneZalo?: string; email?: string }[]
): Promise<Record<string, { phoneZalo: string; email: string }>> {
  if (items.length === 0) return {};
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/security/decrypt-batch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ items }),
  });

  if (!resp.ok) {
    return {};
  }
  const data = (await resp.json()) as {
    decrypted?: Record<string, { phoneZalo: string; email: string }>;
  };
  return data.decrypted || {};
}

export async function dispatchWebhookViaEdgeProxy(params: {
  webhookUrl?: string;
  useServerWebhook?: boolean;
  payload: unknown;
  allowedHosts: string[];
  usePlainTextHeader?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = await getFirebaseIdToken(false);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const resp = await fetch('/api/webhook/proxy', {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });
    const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!resp.ok || !data.ok) {
      return { ok: false, error: data.error || 'Webhook proxy failed.' };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error.' };
  }
}

export async function executeAiAgentAtEdge(params: {
  agentId: AiAgentId;
  lang: Language;
  requestCode: string;
  payloadSummary: string;
  config: AiOrchestrationConfig;
  dailyTokensUsed: number;
  monthlyTokensUsed: number;
  bypassCache?: boolean;
}): Promise<AiRunRecord> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/ai/run', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(params),
  });

  const data = (await resp.json().catch(() => ({}))) as { run?: AiRunRecord; error?: string };
  if (!resp.ok || !data.run) {
    throw new Error(data.error || 'AI Agent execution failed.');
  }
  return data.run;
}

export async function executeCronDigestAtEdge(params: {
  lang: Language;
  digestSummary: string;
  config: AiOrchestrationConfig;
  dailyTokensUsed: number;
  monthlyTokensUsed: number;
}): Promise<AiRunRecord> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/ai/cron-run', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(params),
  });

  const data = (await resp.json().catch(() => ({}))) as { run?: AiRunRecord; error?: string };
  if (!resp.ok || !data.run) {
    throw new Error(data.error || 'Scheduled Cron cycle failed.');
  }
  return data.run;
}

// =========================================================================
// DEMO FACTORY EDGE API WRAPPERS
// =========================================================================

export async function sendVerificationCodeAtEdge(params: {
  requestCode: string;
  email: string;
  fullName: string;
  brandName: string;
  lang: Language;
  emailProvider?: EmailProviderMode;
  senderEmail?: string;
  simulateSandbox?: boolean;
}): Promise<{
  challengeToken: string;
  expiresAt: string;
  delivered: boolean;
  channels: string[];
  sandboxPreviewCode?: string;
}> {
  const resp = await fetch('/api/factory/send-verification', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    challengeToken?: string;
    expiresAt?: string;
    delivered?: boolean;
    channels?: string[];
    sandboxPreviewCode?: string;
    error?: string;
  };
  if (!resp.ok || !data.challengeToken) {
    throw new Error(data.error || 'Unable to issue email verification code.');
  }
  return {
    challengeToken: data.challengeToken,
    expiresAt: data.expiresAt || '',
    delivered: Boolean(data.delivered),
    channels: data.channels || [],
    sandboxPreviewCode: data.sandboxPreviewCode,
  };
}

export async function verifyEmailCodeAtEdge(params: {
  challengeToken: string;
  code: string;
  requestCode: string;
  email: string;
  phoneZalo: string;
  fullName: string;
  brandName: string;
  formData: IdeaFormData;
  lang: Language;
  superAdminEmail?: string;
  emailProvider?: EmailProviderMode;
  senderEmail?: string;
  baseDomain?: string;
  simulateSandbox?: boolean;
}): Promise<{
  verified: boolean;
  verifiedAt: string;
  projectIdentity: ProjectIdentity;
  leadQualification: LeadQualification;
  adminEmailDelivered: boolean;
}> {
  const resp = await fetch('/api/factory/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    verified?: boolean;
    verifiedAt?: string;
    projectIdentity?: ProjectIdentity;
    leadQualification?: LeadQualification;
    adminEmailDelivered?: boolean;
    error?: string;
  };
  if (!resp.ok || !data.verified || !data.projectIdentity || !data.leadQualification) {
    throw new Error(data.error || 'Verification code invalid or expired.');
  }
  return {
    verified: true,
    verifiedAt: data.verifiedAt || new Date().toISOString(),
    projectIdentity: data.projectIdentity,
    leadQualification: data.leadQualification,
    adminEmailDelivered: Boolean(data.adminEmailDelivered),
  };
}

export async function notifyClientDemoActionAtEdge(params: {
  demoId: string;
  requestCode: string;
  brandName: string;
  actionType: DemoFeedbackActionType;
  contactChannel: string;
  preferredTime: string;
  selectedPackage: string;
  message: string;
  superAdminEmail?: string;
  emailProvider?: EmailProviderMode;
  senderEmail?: string;
}): Promise<{ notified: boolean; delivered: boolean; channels: string[] }> {
  try {
    const resp = await fetch('/api/factory/notify-client-action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      notified?: boolean;
      delivered?: boolean;
      channels?: string[];
    };
    return {
      notified: Boolean(data.notified),
      delivered: Boolean(data.delivered),
      channels: data.channels || [],
    };
  } catch {
    return { notified: false, delivered: false, channels: [] };
  }
}

export async function buildStudioMasterPackAtEdge(params: {
  requestCode: string;
  formData: IdeaFormData;
  lang: Language;
  baseDomain?: string;
}): Promise<{
  projectIdentity: ProjectIdentity;
  leadQualification: LeadQualification;
  studioPack: StudioMasterPack;
}> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/factory/build-pack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    projectIdentity?: ProjectIdentity;
    leadQualification?: LeadQualification;
    studioPack?: StudioMasterPack;
    error?: string;
  };
  if (!resp.ok || !data.projectIdentity || !data.leadQualification || !data.studioPack) {
    throw new Error(data.error || 'Failed to build AI Studio Master Pack.');
  }
  return {
    projectIdentity: data.projectIdentity,
    leadQualification: data.leadQualification,
    studioPack: data.studioPack,
  };
}

export async function refineStudioMasterPackAtEdge(params: {
  requestCode: string;
  formData: IdeaFormData;
  existingPack: StudioMasterPack;
  adminFeedback: string;
  domainAdvancedFeatures: DomainAdvancedFeature[];
  lang: Language;
  baseDomain?: string;
}): Promise<{
  projectIdentity: ProjectIdentity;
  studioPack: StudioMasterPack;
}> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/factory/refine-pack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    projectIdentity?: ProjectIdentity;
    studioPack?: StudioMasterPack;
    error?: string;
  };
  if (!resp.ok || !data.projectIdentity || !data.studioPack) {
    throw new Error(data.error || 'Failed to refine AI Studio RPD Pack.');
  }
  return {
    projectIdentity: data.projectIdentity,
    studioPack: data.studioPack,
  };
}

export async function deployDemoWorkerToCloudflareAtEdge(params: {
  workerName: string;
  baseDomain: string;
  requestCode: string;
  accountId?: string;
  zoneId?: string;
  blueprint: CustomDemoBlueprint;
}): Promise<{
  ok: boolean;
  deployment?: CloudflareWorkerDeploymentInfo;
  message: string;
}> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/factory/deploy-cloudflare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    deployment?: CloudflareWorkerDeploymentInfo;
    message?: string;
    error?: string;
  };
  return {
    ok: Boolean(resp.ok && data.ok),
    deployment: data.deployment,
    message: data.message || data.error || 'Cloudflare Worker deployment error.',
  };
}

export async function buildCustomDemoAtEdge(params: {
  requestCode: string;
  formData: IdeaFormData;
  lang: Language;
  baseDomain?: string;
  aiStudioMasterSpecMd?: string;
  superAdminRationaleMd?: string;
  domainAdvancedFeatures?: DomainAdvancedFeature[];
  adminFeedback?: string;
  githubConfig?: { enabled: boolean; owner: string; repo: string; baseBranch: string };
  cloudflareConfig?: { enabled: boolean; accountId?: string; zoneId?: string };
  emailConfig?: {
    sendClientEmail: boolean;
    clientEmail?: string;
    provider: EmailProviderMode;
    senderEmail?: string;
  };
}): Promise<{
  projectIdentity: ProjectIdentity;
  blueprint: CustomDemoBlueprint;
  githubResult?: { ok: boolean; branchUrl?: string; message: string };
  cloudflareResult?: {
    ok: boolean;
    deployment?: CloudflareWorkerDeploymentInfo;
    message: string;
  };
  emailResult?: { delivered: boolean; channels: string[]; errors: string[] };
}> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/factory/build-demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    projectIdentity?: ProjectIdentity;
    blueprint?: CustomDemoBlueprint;
    githubResult?: { ok: boolean; branchUrl?: string; message: string };
    cloudflareResult?: {
      ok: boolean;
      deployment?: CloudflareWorkerDeploymentInfo;
      message: string;
    };
    emailResult?: { delivered: boolean; channels: string[]; errors: string[] };
    error?: string;
  };
  if (!resp.ok || !data.projectIdentity || !data.blueprint) {
    throw new Error(data.error || 'Failed to build custom demo.');
  }
  return {
    projectIdentity: data.projectIdentity,
    blueprint: data.blueprint,
    githubResult: data.githubResult,
    cloudflareResult: data.cloudflareResult,
    emailResult: data.emailResult,
  };
}

export async function pushDemoBranchToGitHubAtEdge(params: {
  owner: string;
  repo: string;
  baseBranch: string;
  targetBranch: string;
  demoId: string;
  requestCode: string;
  blueprint: CustomDemoBlueprint;
  aiStudioMasterSpecMd: string;
  superAdminRationaleMd: string;
}): Promise<{ ok: boolean; branchUrl?: string; message: string }> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/factory/push-github', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    branchUrl?: string;
    message?: string;
    error?: string;
  };
  return {
    ok: Boolean(resp.ok && data.ok),
    branchUrl: data.branchUrl,
    message: data.message || data.error || 'GitHub sync error.',
  };
}

export async function sendFactoryEmailAtEdge(params: {
  to: string;
  subject: string;
  textBody: string;
  htmlBody?: string;
  provider: EmailProviderMode;
  senderEmail?: string;
  webhookUrl?: string;
  allowedWebhookHosts?: string[];
}): Promise<{ delivered: boolean; channels: string[]; errors: string[] }> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/factory/send-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    delivered?: boolean;
    channels?: string[];
    errors?: string[];
    error?: string;
  };
  if (!resp.ok) {
    return {
      delivered: false,
      channels: [],
      errors: [data.error || 'Failed to send email.'],
    };
  }
  return {
    delivered: Boolean(data.delivered),
    channels: data.channels || [],
    errors: data.errors || [],
  };
}

export interface EdgeSeasonStateResponse {
  season: SeasonId;
  nextSeason: SeasonId;
  remainingMs: number;
  intervalMs: number;
  serverNowMs: number;
  mode: SeasonalThemeConfig['mode'];
  enabled: boolean;
  config: SeasonalThemeConfig;
  edgeColo?: string;
  edgeTimezone?: string;
  kvBacked?: boolean;
  runtime?: string;
}

export async function fetchEdgeSeasonState(): Promise<EdgeSeasonStateResponse | null> {
  try {
    const resp = await fetch('/api/edge/season-state', { method: 'GET' });
    if (!resp.ok) return null;
    return (await resp.json()) as EdgeSeasonStateResponse;
  } catch {
    return null;
  }
}

export async function syncSeasonalConfigToEdge(
  seasonalTheme: SeasonalThemeConfig
): Promise<{ ok: boolean; kvBacked?: boolean; season?: SeasonId; error?: string }> {
  try {
    const authHeaders = await getAdminBearerHeader();
    const resp = await fetch('/api/edge/season-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ seasonalTheme }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      kvBacked?: boolean;
      season?: SeasonId;
      error?: string;
    };
    if (!resp.ok) {
      return { ok: false, error: data.error || 'Failed to sync seasonal config to Edge.' };
    }
    return { ok: true, kvBacked: Boolean(data.kvBacked), season: data.season };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Edge seasonal sync unavailable.',
    };
  }
}

export async function fetchEdgeSeoConfig(): Promise<{
  config: PublicSeoConfig;
  kvBacked?: boolean;
  runtime?: string;
} | null> {
  try {
    const resp = await fetch('/api/edge/seo-config', { method: 'GET' });
    if (!resp.ok) return null;
    return (await resp.json()) as {
      config: PublicSeoConfig;
      kvBacked?: boolean;
      runtime?: string;
    };
  } catch {
    return null;
  }
}

export async function syncSeoConfigToEdge(
  seo: PublicSeoConfig
): Promise<{ ok: boolean; kvBacked?: boolean; runtime?: string; error?: string }> {
  try {
    const authHeaders = await getAdminBearerHeader();
    const resp = await fetch('/api/edge/seo-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ seo }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      kvBacked?: boolean;
      runtime?: string;
      error?: string;
    };
    if (!resp.ok) {
      return { ok: false, error: data.error || 'Failed to sync SEO config to Edge.' };
    }
    return { ok: true, kvBacked: Boolean(data.kvBacked), runtime: data.runtime };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Edge SEO sync unavailable.',
    };
  }
}

export interface PortfolioScrapeDiagnostics {
  httpStatus: number;
  finalUrl: string;
  responseTimeMs: number;
  embedAllowed: boolean;
  extractedHeadingsCount: number;
  navLinksCount: number;
  hasOpenGraph: boolean;
  hasJsonLd: boolean;
  serverHeader?: string;
}

export async function scrapeCompletedProjectByUrl(url: string): Promise<{
  ok: true;
  project: CompletedWebProject;
  diagnostics: PortfolioScrapeDiagnostics;
} | {
  ok: false;
  error: string;
}> {
  try {
    const authHeaders = await getAdminBearerHeader();
    const resp = await fetch('/api/edge/portfolio-scrape', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ url }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      project?: CompletedWebProject;
      diagnostics?: PortfolioScrapeDiagnostics;
      error?: string;
    };
    if (!resp.ok || !data.ok || !data.project || !data.diagnostics) {
      return {
        ok: false,
        error: data.error || 'Không thể trích xuất thông tin từ đường dẫn này.',
      };
    }
    return {
      ok: true,
      project: data.project,
      diagnostics: data.diagnostics,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Lỗi kết nối dịch vụ quét URL.',
    };
  }
}

export interface CfProvisionedResourceStatus {
  name: string;
  id?: string;
  state: 'created' | 'reused' | 'skipped' | 'failed';
  message?: string;
}

export interface ProvisionCloudflareDemoResponse {
  ok: boolean;
  mode: 'live' | 'missing_credentials' | 'partial_error';
  projectSlug: string;
  d1Name: string;
  d1Id: string;
  kvTitle: string;
  kvId: string;
  r2Bucket: string;
  adminToken: string;
  resources: {
    d1: CfProvisionedResourceStatus;
    kv: CfProvisionedResourceStatus;
    r2: CfProvisionedResourceStatus;
    queue?: CfProvisionedResourceStatus;
  };
  error?: string;
  hintVi?: string;
  provisionedAt?: string;
}

export async function provisionCloudflareDemoInfraAtEdge(params: {
  projectSlug: string;
  accountId?: string;
  includeQueue?: boolean;
}): Promise<ProvisionCloudflareDemoResponse> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/edge/cf-provision-demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as Partial<ProvisionCloudflareDemoResponse> & {
    error?: string;
  };

  if (!data || typeof data.mode !== 'string') {
    throw new Error(data?.error || 'Không thể khởi tạo hạ tầng Cloudflare lúc này.');
  }

  return {
    ok: Boolean(data.ok),
    mode: data.mode,
    projectSlug: data.projectSlug || params.projectSlug,
    d1Name: data.d1Name || `${params.projectSlug}-db`,
    d1Id: data.d1Id || '',
    kvTitle: data.kvTitle || `${params.projectSlug}-kv`,
    kvId: data.kvId || '',
    r2Bucket: data.r2Bucket || `${params.projectSlug}-r2`,
    adminToken: data.adminToken || '',
    resources: data.resources || {
      d1: { name: `${params.projectSlug}-db`, state: 'failed' },
      kv: { name: `${params.projectSlug}-kv`, state: 'failed' },
      r2: { name: `${params.projectSlug}-r2`, state: 'failed' },
    },
    error: data.error,
    hintVi: data.hintVi,
    provisionedAt: data.provisionedAt,
  };
}

// =========================================================================
// ISOLATED EDGE AI AGENT BRIDGE & TELEMETRY WRAPPERS (/api/agent/*)
// =========================================================================

export interface EdgeAgentTelemetryPayload {
  ok: boolean;
  matrix: AgentMatrixSummary;
  telemetry: AiUsageTelemetrySummary;
  bindings: {
    runtime: string;
    d1Active: boolean;
    d1Mode: string;
    kvActive: boolean;
    r2Active: boolean;
    geminiKeyConfigured: boolean;
  };
}

export async function executeEdgeAgentAtEdge(
  payload: EdgeAgentExecuteRequest
): Promise<EdgeAgentExecuteResponse> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/agent/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = (await resp.json().catch(() => ({}))) as EdgeAgentExecuteResponse & { error?: string };
  if (!data || typeof data.taskId !== 'string') {
    throw new Error(data?.error || 'Edge Agent request failed.');
  }
  return data;
}

export async function fetchEdgeAgentTelemetryAtEdge(): Promise<EdgeAgentTelemetryPayload> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/agent/telemetry', {
    method: 'GET',
    headers: { ...authHeaders },
  });
  const data = (await resp.json().catch(() => ({}))) as EdgeAgentTelemetryPayload & { error?: string };
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || 'Failed to load Edge Agent telemetry.');
  }
  return data;
}

export async function runEdgeAgentSelfTestAtEdge(): Promise<{
  ok: boolean;
  ranAt: string;
  cases: AgentSelfTestCaseResult[];
}> {
  const authHeaders = await getAdminBearerHeader();
  const resp = await fetch('/api/agent/self-test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({}),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    ranAt?: string;
    cases?: AgentSelfTestCaseResult[];
    error?: string;
  };
  if (!resp.ok || !Array.isArray(data.cases)) {
    throw new Error(data.error || 'Failed to execute Edge Agent self-test.');
  }
  return {
    ok: Boolean(data.ok),
    ranAt: data.ranAt || new Date().toISOString(),
    cases: data.cases,
  };
}




