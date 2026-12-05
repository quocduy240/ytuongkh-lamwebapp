import { auth } from '../lib/firebase';
import { SubmittedRecord, WebhookDeliveryMode } from '../types/ideaForm';

export type WebhookProviderKind =
  | 'google_apps_script'
  | 'make_com'
  | 'server_secret'
  | 'custom_webhook';

export type WebhookDeliveryStatus = 'delivering' | 'success' | 'error' | 'simulated';

export type WebhookTaskType = 'prd_generation' | 'prd_test_ping' | 'demo_factory_alert';

export interface WebhookDeliveryLogEntry {
  id: string;
  timestamp: string;
  taskType: WebhookTaskType;
  requestCode: string;
  brandName: string;
  provider: WebhookProviderKind;
  targetHost: string;
  deliveryMode: WebhookDeliveryMode | 'edge_secret' | 'sandbox';
  status: WebhookDeliveryStatus;
  httpStatus?: number;
  latencyMs?: number;
  prdChars?: number;
  errorMessage?: string;
  source: 'client' | 'edge_server' | 'submission_record';
}

const STORAGE_KEY = 'dv_webhook_delivery_logs_v1';
const MAX_LOCAL_LOGS = 80;

type Listener = (logs: WebhookDeliveryLogEntry[]) => void;
const listeners = new Set<Listener>();
let storageBound = false;

export function extractSafeHostname(rawUrl?: string | null): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return 'unconfigured';
  if (trimmed.includes('DEMO-SANDBOX-TEMP-WEBHOOK')) return 'sandbox.local';
  try {
    const parsed = new URL(trimmed);
    return parsed.hostname.toLowerCase();
  } catch {
    return trimmed.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase().slice(0, 64) || 'custom';
  }
}

export function detectWebhookProvider(
  rawUrl?: string | null,
  useServerSecret?: boolean
): WebhookProviderKind {
  const host = extractSafeHostname(rawUrl);
  if (host.includes('script.google.com') || host.includes('script.googleusercontent.com')) {
    return 'google_apps_script';
  }
  if (host.includes('make.com') || host.includes('integromat.com')) {
    return 'make_com';
  }
  if (useServerSecret) {
    return 'server_secret';
  }
  return 'custom_webhook';
}

export function loadWebhookDeliveryLogs(): WebhookDeliveryLogEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_LOCAL_LOGS) as WebhookDeliveryLogEntry[];
  } catch {
    return [];
  }
}

function persistAndNotify(nextLogs: WebhookDeliveryLogEntry[]): void {
  const trimmed = nextLogs.slice(0, MAX_LOCAL_LOGS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore quota errors
    }
  }
  listeners.forEach((cb) => cb(trimmed));
}

export function recordWebhookDelivery(entry: WebhookDeliveryLogEntry): void {
  const existing = loadWebhookDeliveryLogs();
  const deduped = existing.filter((item) => item.id !== entry.id);
  persistAndNotify([entry, ...deduped]);
}

export function updateWebhookDelivery(
  id: string,
  patch: Partial<Omit<WebhookDeliveryLogEntry, 'id'>>
): void {
  const existing = loadWebhookDeliveryLogs();
  let found = false;
  const updated = existing.map((item) => {
    if (item.id === id) {
      found = true;
      return { ...item, ...patch };
    }
    return item;
  });
  if (found) {
    persistAndNotify(updated);
  }
}

export function clearLocalWebhookDeliveryLogs(): void {
  persistAndNotify([]);
}

export function subscribeWebhookDeliveryLogs(listener: Listener): () => void {
  listeners.add(listener);
  if (typeof window !== 'undefined' && !storageBound) {
    storageBound = true;
    window.addEventListener('storage', (evt) => {
      if (evt.key === STORAGE_KEY) {
        const latest = loadWebhookDeliveryLogs();
        listeners.forEach((cb) => cb(latest));
      }
    });
  }
  listener(loadWebhookDeliveryLogs());
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Fetches server-side Edge Proxy webhook delivery logs (Admin Firebase Bearer required).
 */
export async function fetchEdgeWebhookLogs(): Promise<{
  ok: boolean;
  logs: WebhookDeliveryLogEntry[];
}> {
  try {
    const user = auth.currentUser;
    if (!user) return { ok: false, logs: [] };
    const token = await user.getIdToken();
    const resp = await fetch('/api/webhook/logs', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!resp.ok) {
      return { ok: false, logs: [] };
    }
    const data = (await resp.json().catch(() => ({}))) as {
      logs?: WebhookDeliveryLogEntry[];
    };
    return {
      ok: true,
      logs: Array.isArray(data.logs) ? data.logs : [],
    };
  } catch {
    return { ok: false, logs: [] };
  }
}

/**
 * Synthesizes baseline PRD webhook delivery entries from SubmittedRecord items
 * and merges them with live client and Edge Proxy logs (deduplicated, newest first).
 */
export function mergeWebhookDeliveryLogs(params: {
  localLogs: WebhookDeliveryLogEntry[];
  serverLogs: WebhookDeliveryLogEntry[];
  submissions: SubmittedRecord[];
  configuredWebhookUrl?: string;
  configuredDeliveryMode?: WebhookDeliveryMode;
  serverSecretConfigured?: boolean;
}): WebhookDeliveryLogEntry[] {
  const byKey = new Map<string, WebhookDeliveryLogEntry>();

  const defaultHost = extractSafeHostname(params.configuredWebhookUrl);
  const defaultProvider = detectWebhookProvider(
    params.configuredWebhookUrl,
    params.serverSecretConfigured
  );

  // 1. Baseline historical PRD delivery logs from submissions
  for (const sub of params.submissions.slice(0, 25)) {
    if (sub.webhookStatus === 'not_configured') continue;
    const status: WebhookDeliveryStatus = sub.webhookStatus === 'sent' ? 'success' : 'error';
    const entry: WebhookDeliveryLogEntry = {
      id: `sub_wh_${sub.id}`,
      timestamp: sub.submittedAt,
      taskType: 'prd_generation',
      requestCode: sub.requestCode,
      brandName: sub.formData.brandName || sub.formData.fullName || sub.requestCode,
      provider: defaultProvider,
      targetHost: params.serverSecretConfigured && defaultHost === 'unconfigured'
        ? 'server-secret'
        : defaultHost,
      deliveryMode: params.configuredDeliveryMode || 'direct_gas',
      status,
      httpStatus: status === 'success' ? 200 : 502,
      prdChars: sub.markdownPrd?.length || 0,
      errorMessage:
        status === 'error'
          ? 'Upstream webhook rejected or timed out during PRD delivery.'
          : undefined,
      source: 'submission_record',
    };
    byKey.set(`req:${sub.requestCode}:${status}`, entry);
  }

  // 2. Server-side Edge Proxy logs (higher precision than baseline submission flag)
  for (const log of params.serverLogs) {
    byKey.set(`srv:${log.id}`, log);
  }

  // 3. Real-time local delivery logs (highest priority & immediate feedback)
  for (const log of params.localLogs) {
    byKey.set(`loc:${log.id}`, log);
  }

  return Array.from(byKey.values())
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 60);
}
