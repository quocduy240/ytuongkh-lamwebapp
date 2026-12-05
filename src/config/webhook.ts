import { dispatchWebhookViaEdgeProxy } from '../services/edgeApiService';
import {
  detectWebhookProvider,
  extractSafeHostname,
  recordWebhookDelivery,
  updateWebhookDelivery,
  type WebhookTaskType,
} from '../services/webhookMonitorService';
import {
  CatalogConfig,
  IdeaFormData,
  Language,
  WebhookDeliveryMode,
} from '../types/ideaForm';
import {
  resolveDesignBudgetLabel,
  resolveMaintenanceBudgetLabel,
  resolveTimelineLabel,
  resolveWebsiteTypeLabel,
} from '../utils/promptGenerator';

// Dán URL Web App từ Google Apps Script vào đây
export const WEBHOOK_URL = '';

export const SANDBOX_TEMP_WEBHOOK_MARKER = 'DEMO-SANDBOX-TEMP-WEBHOOK';

export function isSandboxWebhookUrl(url?: string): boolean {
  const trimmed = (url || '').trim();
  return !trimmed || trimmed.includes(SANDBOX_TEMP_WEBHOOK_MARKER);
}

export interface GasWebhookImagePayload {
  name: string;
  mimeType: string;
  base64: string;
}

/**
 * PRD2 Exact Google Apps Script JSON Payload Structure
 */
export interface GasWebhookPayload {
  name: string;
  phone: string;
  zalo: string;
  email: string;
  brandName: string;
  projectTypes: string[];
  deadline: string;
  designBudget: string;
  maintenanceBudget: string;
  referenceLinks: string[];
  notes: string;
  prdMarkdown: string;
  images: GasWebhookImagePayload[];
}

export function buildGasWebhookPayload(
  formData: IdeaFormData,
  catalog: CatalogConfig,
  submittedLanguage: Language,
  markdownPrd: string
): GasWebhookPayload {
  const websiteTypeLabel = resolveWebsiteTypeLabel(catalog, formData.websiteType, submittedLanguage);
  const featureLabels = formData.features
    .map((fid) => catalog.features.find((f) => f.id === fid)?.label[submittedLanguage] || fid)
    .filter(Boolean);

  const projectTypes = [websiteTypeLabel, ...featureLabels].filter(Boolean);

  const formattedReferenceLinks = formData.referenceLinks
    .filter((item) => item.url.trim().length > 0 || item.note.trim().length > 0)
    .map((item) => {
      const url = item.url.trim();
      const note = item.note.trim();
      if (url && note) return `${url} — ${note}`;
      return url || note;
    });

  const images: GasWebhookImagePayload[] = formData.uploadedAssets.slice(0, 5).map((asset) => ({
    name: asset.name,
    mimeType: asset.type || 'image/jpeg',
    base64: asset.dataUrl,
  }));

  return {
    name: formData.fullName.trim(),
    phone: formData.phoneZalo.trim(),
    zalo: formData.phoneZalo.trim(),
    email: formData.email.trim(),
    brandName: formData.brandName.trim(),
    projectTypes,
    deadline: resolveTimelineLabel(catalog, formData.timeline, submittedLanguage),
    designBudget: resolveDesignBudgetLabel(catalog, formData.designBudget, submittedLanguage),
    maintenanceBudget: resolveMaintenanceBudgetLabel(
      catalog,
      formData.maintenanceBudget,
      submittedLanguage
    ),
    referenceLinks: formattedReferenceLinks,
    notes: formData.freeformNotes.trim(),
    prdMarkdown: markdownPrd,
    images,
  };
}

export async function submitToWebhook(params: {
  formData: IdeaFormData;
  catalog: CatalogConfig;
  submittedLanguage: Language;
  markdownPrd: string;
  dynamicWebhookUrl?: string;
  useServerWebhook?: boolean;
  deliveryMode?: WebhookDeliveryMode;
  allowedHosts?: string[];
  enableAutoWebhook?: boolean;
  requestCode?: string;
  taskType?: WebhookTaskType;
}): Promise<{ status: 'not_configured' | 'sent' | 'failed'; errorMessage?: string }> {
  if (params.enableAutoWebhook === false) {
    return { status: 'not_configured' };
  }

  const endpoint = (params.dynamicWebhookUrl || WEBHOOK_URL).trim();
  const hasRealClientEndpoint = !isSandboxWebhookUrl(endpoint);
  const startedAt = Date.now();
  const logId = `wh_${startedAt}_${Math.random().toString(36).slice(2, 7)}`;
  const requestCode = params.requestCode || `PRD-${String(startedAt).slice(-6)}`;
  const brandName =
    params.formData.brandName.trim() || params.formData.fullName.trim() || 'Client Brief';
  const taskType: WebhookTaskType = params.taskType || 'prd_generation';
  const prdChars = params.markdownPrd.length;

  // If no client-configured endpoint is active, use Cloudflare Worker Secret WEBHOOK_URL when configured
  if (!hasRealClientEndpoint && params.useServerWebhook) {
    recordWebhookDelivery({
      id: logId,
      timestamp: new Date(startedAt).toISOString(),
      taskType,
      requestCode,
      brandName,
      provider: 'server_secret',
      targetHost: 'server-secret',
      deliveryMode: 'edge_secret',
      status: 'delivering',
      prdChars,
      source: 'client',
    });

    const payload = {
      ...buildGasWebhookPayload(
        params.formData,
        params.catalog,
        params.submittedLanguage,
        params.markdownPrd
      ),
      requestCode,
    };
    const proxyRes = await dispatchWebhookViaEdgeProxy({
      useServerWebhook: true,
      payload,
      allowedHosts: params.allowedHosts || [],
      usePlainTextHeader: true,
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    if (!proxyRes.ok) {
      updateWebhookDelivery(logId, {
        status: 'error',
        httpStatus: 502,
        latencyMs,
        errorMessage: proxyRes.error || 'Server webhook delivery failed.',
      });
      return { status: 'failed', errorMessage: proxyRes.error };
    }
    updateWebhookDelivery(logId, {
      status: 'success',
      httpStatus: 200,
      latencyMs,
    });
    return { status: 'sent' };
  }

  // PRD2 requirement: if WEBHOOK_URL is empty or using the temporary sandbox URL, simulate 800ms submission
  if (!hasRealClientEndpoint) {
    if (!endpoint) {
      return { status: 'not_configured' };
    }
    recordWebhookDelivery({
      id: logId,
      timestamp: new Date(startedAt).toISOString(),
      taskType,
      requestCode,
      brandName,
      provider: 'google_apps_script',
      targetHost: 'sandbox.local',
      deliveryMode: 'sandbox',
      status: 'delivering',
      prdChars,
      source: 'client',
    });
    await new Promise((resolve) => setTimeout(resolve, 800));
    updateWebhookDelivery(logId, {
      status: 'simulated',
      httpStatus: 200,
      latencyMs: Math.max(1, Date.now() - startedAt),
    });
    return { status: 'sent' };
  }

  const provider = detectWebhookProvider(endpoint, false);
  const targetHost = extractSafeHostname(endpoint);
  const effectiveMode: WebhookDeliveryMode = params.deliveryMode || 'direct_gas';

  recordWebhookDelivery({
    id: logId,
    timestamp: new Date(startedAt).toISOString(),
    taskType,
    requestCode,
    brandName,
    provider,
    targetHost,
    deliveryMode: effectiveMode,
    status: 'delivering',
    prdChars,
    source: 'client',
  });

  const payload = {
    ...buildGasWebhookPayload(
      params.formData,
      params.catalog,
      params.submittedLanguage,
      params.markdownPrd
    ),
    requestCode,
  };

  // Mode 1: Edge Worker Proxy (hides Webhook URL from browser & enforces host allowlist)
  if (effectiveMode === 'edge_proxy') {
    const proxyRes = await dispatchWebhookViaEdgeProxy({
      webhookUrl: endpoint,
      payload,
      allowedHosts: params.allowedHosts || [],
      usePlainTextHeader: true,
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    if (!proxyRes.ok) {
      updateWebhookDelivery(logId, {
        status: 'error',
        httpStatus: 502,
        latencyMs,
        errorMessage: proxyRes.error || 'Edge proxy webhook delivery failed.',
      });
      return { status: 'failed', errorMessage: proxyRes.error };
    }
    updateWebhookDelivery(logId, {
      status: 'success',
      httpStatus: 200,
      latencyMs,
    });
    return { status: 'sent' };
  }

  // Mode 2 (PRD2 Default): Direct Google Apps Script / Make.com POST with text/plain;charset=utf-8
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);

    if (!response.ok) {
      const errorMessage = `Webhook HTTP ${response.status}`;
      updateWebhookDelivery(logId, {
        status: 'error',
        httpStatus: response.status,
        latencyMs,
        errorMessage,
      });
      return {
        status: 'failed',
        errorMessage,
      };
    }
    updateWebhookDelivery(logId, {
      status: 'success',
      httpStatus: response.status,
      latencyMs,
    });
    return { status: 'sent' };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Network error';
    updateWebhookDelivery(logId, {
      status: 'error',
      latencyMs: Math.max(1, Date.now() - startedAt),
      errorMessage,
    });
    return {
      status: 'failed',
      errorMessage,
    };
  }
}
