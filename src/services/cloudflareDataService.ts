/**
 * Cloudflare-First Real Data Client Service (`/api/cf/*`)
 * Connects frontend & Admin Portal directly to Cloudflare D1 + Cloudflare KV.
 * Uses Firebase ID Token strictly as the verified Admin authentication Bearer token.
 */

import { getFirebaseIdToken } from '../lib/firebase';
import type {
  CoreCmsPost,
  CorePluginDescriptor,
  CoreProduct,
} from '../types/corePlatform';

export type CfConfigKey =
  | 'site_settings'
  | 'catalog'
  | 'playbook'
  | 'agency_commerce'
  | 'admin_settings';

export type CfCollectionName =
  | 'ai_runs'
  | 'demo_sites'
  | 'demo_feedback'
  | 'agency_clients'
  | 'agency_contracts'
  | 'agency_invoices'
  | 'agency_referrals'
  | 'client_portals'
  | 'analytics_events';

export interface CfPublicBootstrapResponse {
  ok: boolean;
  dbMode?: string;
  kvBound?: boolean;
  cacheStatus?: string;
  configs?: {
    site_settings?: Record<string, unknown>;
    catalog?: Record<string, unknown>;
    playbook?: Record<string, unknown>;
    agency_commerce?: Record<string, unknown>;
  };
}

export interface CfAdminBootstrapResponse {
  ok: boolean;
  dbMode?: string;
  kvBound?: boolean;
  adminSettings?: Record<string, unknown> | null;
  submissions?: Record<string, unknown>[];
  aiRuns?: Record<string, unknown>[];
  demoSites?: Record<string, unknown>[];
  demoFeedbacks?: Record<string, unknown>[];
  agencyClients?: Record<string, unknown>[];
  agencyContracts?: Record<string, unknown>[];
  agencyInvoices?: Record<string, unknown>[];
  agencyReferrals?: Record<string, unknown>[];
  analyticsEvents?: Record<string, unknown>[];
  stats?: {
    configsCount: number;
    submissionsCount: number;
    recordsByCollection: Record<string, number>;
  };
}

// Lightweight live event bus so any service write immediately refreshes AppContext state without reload
type CfDataListener = (event: { type: 'config' | 'submission' | 'record' | 'all'; key?: string; payload?: unknown }) => void;
const listeners = new Set<CfDataListener>();

export function subscribeCfDataEvents(listener: CfDataListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitCfDataEvent(event: {
  type: 'config' | 'submission' | 'record' | 'all';
  key?: string;
  payload?: unknown;
}): void {
  listeners.forEach((fn) => {
    try {
      fn(event);
    } catch {
      // Non-fatal
    }
  });
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = await getFirebaseIdToken(false);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Public or unauthenticated fallback
  }
  return headers;
}

export async function fetchCfPublicBootstrap(): Promise<CfPublicBootstrapResponse | null> {
  try {
    const res = await fetch('/api/cf/bootstrap', { method: 'GET' });
    if (!res.ok) return null;
    return (await res.json()) as CfPublicBootstrapResponse;
  } catch {
    return null;
  }
}

export async function fetchCfAdminBootstrap(): Promise<CfAdminBootstrapResponse | null> {
  try {
    const headers = await getBearerHeaders();
    if (!headers.Authorization) return null;
    const res = await fetch('/api/cf/admin/bootstrap', { method: 'GET', headers });
    if (!res.ok) return null;
    return (await res.json()) as CfAdminBootstrapResponse;
  } catch {
    return null;
  }
}

export async function saveCfConfig(
  key: CfConfigKey,
  payload: unknown
): Promise<{ ok: boolean; dbMode?: string; kvPersisted?: boolean; error?: string }> {
  const headers = await getBearerHeaders();
  const res = await fetch(`/api/cf/config/${encodeURIComponent(key)}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ payload }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    dbMode?: string;
    kvPersisted?: boolean;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Cloudflare D1 save failed (${res.status})`);
  }
  emitCfDataEvent({ type: 'config', key, payload });
  return { ok: true, dbMode: data.dbMode, kvPersisted: data.kvPersisted };
}

export async function createCfSubmission(
  record: Record<string, unknown>
): Promise<{ ok: boolean; record?: Record<string, unknown> }> {
  const res = await fetch('/api/cf/submissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ record }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    record?: Record<string, unknown>;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Failed to save submission to Cloudflare D1 (${res.status})`);
  }
  emitCfDataEvent({ type: 'submission' });
  return { ok: true, record: data.record };
}

export async function patchCfSubmission(
  id: string,
  patch: Record<string, unknown>,
  fullRecord?: Record<string, unknown>
): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch(`/api/cf/submissions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(fullRecord ? { record: fullRecord } : { patch }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Cloudflare D1 submission update failed (${res.status})`);
  }
  emitCfDataEvent({ type: 'submission' });
}

export async function deleteCfSubmission(id: string): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch(`/api/cf/submissions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Cloudflare D1 submission delete failed (${res.status})`);
  }
  emitCfDataEvent({ type: 'submission' });
}

export async function upsertCfRecord(
  collection: CfCollectionName,
  id: string,
  record: Record<string, unknown>,
  lookupToken?: string
): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch(
    `/api/cf/records/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify({ record, lookupToken }),
    }
  );
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Cloudflare D1 record save failed (${res.status})`);
  }
  emitCfDataEvent({ type: 'record', key: collection });
}

export async function deleteCfRecord(collection: CfCollectionName, id: string): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch(
    `/api/cf/records/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers,
    }
  );
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Cloudflare D1 record delete failed (${res.status})`);
  }
  emitCfDataEvent({ type: 'record', key: collection });
}

export async function fetchCfPublicDemoSite(
  demoId: string
): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(`/api/cf/public/demo-site/${encodeURIComponent(demoId)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { record?: Record<string, unknown> | null };
    return data.record || null;
  } catch {
    return null;
  }
}

export async function postCfPublicDemoFeedback(record: Record<string, unknown>): Promise<void> {
  const res = await fetch('/api/cf/public/demo-feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ record }),
  });
  if (!res.ok) {
    throw new Error(`Failed to submit feedback (${res.status})`);
  }
  emitCfDataEvent({ type: 'record', key: 'demo_feedback' });
}

export async function fetchCfPublicClientPortal(
  portalToken: string
): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(`/api/cf/public/client-portal/${encodeURIComponent(portalToken)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { record?: Record<string, unknown> | null };
    return data.record || null;
  } catch {
    return null;
  }
}

export async function patchCfPublicClientPortal(
  portalToken: string,
  payload: { action: 'accept_contract' | 'upgrade_note'; signerName?: string; note?: string }
): Promise<boolean> {
  try {
    const res = await fetch(`/api/cf/public/client-portal/${encodeURIComponent(portalToken)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function postCfPublicAnalyticsEvent(record: Record<string, unknown>): Promise<void> {
  try {
    await fetch('/api/cf/public/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ record }),
    });
  } catch {
    // Non-blocking telemetry
  }
}

export async function ensureCoreD1Bootstrapped(seed: {
  posts: CoreCmsPost[];
  products: CoreProduct[];
  plugins: CorePluginDescriptor[];
}): Promise<{ ok: boolean; seededNow?: boolean; alreadySeeded?: boolean }> {
  try {
    const headers = await getBearerHeaders();
    const res = await fetch('/api/cf/core/ensure-seeded', {
      method: 'POST',
      headers,
      body: JSON.stringify(seed),
    });
    if (!res.ok) return { ok: false };
    return (await res.json()) as { ok: boolean; seededNow?: boolean; alreadySeeded?: boolean };
  } catch {
    return { ok: false };
  }
}
