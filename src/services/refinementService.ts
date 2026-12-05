/**
 * Frontend Client Service for AI Zero-Friction Intake & Visual Demo Refinement Launchpad.
 * Communicates strictly with server-side /api/* Edge routes (never touches secrets or DB directly).
 */

import { auth } from '../lib/firebase';
import type { Language } from '../types/ideaForm';
import type {
  AiIntakeAutofillRequest,
  AiIntakeAutofillResponse,
  CompileLaunchResponse,
  RefinementAdminOverview,
  RefinementBatch,
  RefinementBatchStatus,
  RefinementFeedbackCategory,
  RefinementFeedbackItem,
  RefinementPriority,
  RefinementProject,
  RefinementSettings,
  RefinementViewportType,
} from '../types/refinement';

async function buildAdminHeaders(): Promise<Record<string, string>> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseJsonOrThrow<T>(resp: Response): Promise<T> {
  const data = (await resp.json().catch(() => ({}))) as { error?: string } & T;
  if (!resp.ok) {
    throw new Error(data.error || `Request failed (${resp.status})`);
  }
  return data;
}

// ============================================================================
// 1. AI ZERO-FRICTION INTAKE AUTO-FILL (STEP 1)
// ============================================================================

export async function runAiIntakeAutofill(
  payload: AiIntakeAutofillRequest
): Promise<AiIntakeAutofillResponse> {
  const resp = await fetch('/api/ai/intake-autofill', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<AiIntakeAutofillResponse>(resp);
}

// ============================================================================
// 2. PUBLIC DEMO VISUAL PIN-TO-COMMENT CLIENT API
// ============================================================================

export async function fetchPublicRefinementProject(params: {
  projectKey: string;
  title?: string;
  demoUrl?: string;
}): Promise<{
  ok: boolean;
  project: Pick<
    RefinementProject,
    'projectKey' | 'title' | 'currentRound' | 'demoUrl' | 'cloudflareWorkerUrl'
  >;
  activeBatch: RefinementBatch | null;
  batchWindowMinutes: number;
  autoTriggerItemCount: number;
}> {
  const q = new URLSearchParams({ projectKey: params.projectKey });
  if (params.title) q.set('title', params.title);
  if (params.demoUrl) q.set('demoUrl', params.demoUrl);
  const resp = await fetch(`/api/refinement/public/project?${q.toString()}`);
  return parseJsonOrThrow(resp);
}

export async function submitPublicFeedbackPin(payload: {
  projectKey: string;
  projectTitle?: string;
  clientName?: string;
  clientEmail?: string;
  demoUrl?: string;
  authorName?: string;
  category: RefinementFeedbackCategory;
  priority: RefinementPriority;
  comment: string;
  pagePath?: string;
  sectionLabel?: string;
  cssSelector?: string;
  coordXPct: number;
  coordYPct: number;
  viewportType: RefinementViewportType;
  viewportWidth: number;
  viewportHeight: number;
  screenshotDataUrl?: string;
}): Promise<{
  ok: boolean;
  item: RefinementFeedbackItem;
  batch: RefinementBatch;
  autoPromotedToReady: boolean;
}> {
  const resp = await fetch('/api/refinement/public/pin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(resp);
}

export async function deletePublicFeedbackPin(
  pinId: string,
  projectKey: string
): Promise<{ ok: boolean; batch: RefinementBatch | null }> {
  const q = new URLSearchParams({ projectKey });
  const resp = await fetch(
    `/api/refinement/public/pin/${encodeURIComponent(pinId)}?${q.toString()}`,
    { method: 'DELETE' }
  );
  return parseJsonOrThrow(resp);
}

export async function flushPublicRefinementBatch(
  projectKey: string
): Promise<{ ok: boolean; batch: RefinementBatch; webhookSent: boolean }> {
  const resp = await fetch('/api/refinement/public/flush', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectKey }),
  });
  return parseJsonOrThrow(resp);
}

// ============================================================================
// 3. ADMIN SMART REFINEMENT LAUNCHPAD API
// ============================================================================

export async function fetchAdminRefinementOverview(): Promise<RefinementAdminOverview> {
  const headers = await buildAdminHeaders();
  const resp = await fetch('/api/refinement/admin/overview', { headers });
  return parseJsonOrThrow<RefinementAdminOverview>(resp);
}

export async function saveAdminRefinementProject(payload: {
  projectKey: string;
  title?: string;
  clientName?: string;
  clientEmail?: string;
  demoUrl?: string;
  githubRepoUrl?: string;
  cloudflareWorkerUrl?: string;
  aistudioProjectUrl?: string;
}): Promise<{ ok: boolean; project: RefinementProject }> {
  const headers = await buildAdminHeaders();
  const resp = await fetch('/api/refinement/admin/project', {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(resp);
}

export async function saveAdminRefinementSettings(
  payload: Partial<RefinementSettings> & { testWebhook?: boolean }
): Promise<{
  ok: boolean;
  settings: RefinementSettings;
  testResult?: { ok: boolean; httpStatus?: number; error?: string };
}> {
  const headers = await buildAdminHeaders();
  const resp = await fetch('/api/refinement/admin/settings', {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(resp);
}

export async function compileAndLaunchSmartRefinement(payload: {
  batchId: string;
  extraAdminNote?: string;
  lang?: Language;
}): Promise<CompileLaunchResponse> {
  const headers = await buildAdminHeaders();
  const resp = await fetch('/api/refinement/admin/compile-launch', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<CompileLaunchResponse>(resp);
}

export async function updateAdminRefinementBatchStatus(payload: {
  batchId: string;
  status: RefinementBatchStatus;
  notifyWebhook?: boolean;
}): Promise<{ ok: boolean; batch: RefinementBatch }> {
  const headers = await buildAdminHeaders();
  const resp = await fetch('/api/refinement/admin/batch-status', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(resp);
}

export function buildWorkerEmbedSnippet(project: RefinementProject): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ytuongkh.duyvo.win';
  return `<script src="${origin}/api/refinement/widget.js?project=${encodeURIComponent(
    project.projectKey
  )}&token=${encodeURIComponent(project.widgetToken)}" defer></script>`;
}
