/**
 * Admin Bearer API client for Backend Web-Project Lifecycle 360° CRM & Unified Timeline.
 */

import { auth } from '../lib/firebase';
import type {
  ProjectCrmDetailResponse,
  ProjectCrmListResponse,
  ProjectCrmQuickFilter,
  ProjectCrmRecord,
  ProjectCrmUpsertPayload,
  ProjectEventCreatePayload,
  ProjectEventPatchPayload,
  ProjectLifecycleStage,
  ProjectTimelineEvent,
} from '../types/projectCrm';

async function getAdminAuthHeaders(): Promise<HeadersInit> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (HTTP ${res.status})`);
  }
  return data;
}

export async function fetchCrmProjects(params?: {
  q?: string;
  stage?: ProjectLifecycleStage | 'all';
  quickFilter?: ProjectCrmQuickFilter;
}): Promise<ProjectCrmListResponse> {
  const headers = await getAdminAuthHeaders();
  const sp = new URLSearchParams();
  if (params?.q && params.q.trim()) sp.set('q', params.q.trim());
  if (params?.stage && params.stage !== 'all') sp.set('stage', params.stage);
  if (params?.quickFilter && params.quickFilter !== 'all') {
    sp.set('quickFilter', params.quickFilter);
  }
  const qs = sp.toString();
  const res = await fetch(`/api/project-crm/projects${qs ? `?${qs}` : ''}`, { headers });
  return parseJsonOrThrow<ProjectCrmListResponse>(res);
}

export async function fetchCrmProjectDetail(projectId: string): Promise<ProjectCrmDetailResponse> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch(`/api/project-crm/projects/${encodeURIComponent(projectId)}`, {
    headers,
  });
  return parseJsonOrThrow<ProjectCrmDetailResponse>(res);
}

export async function upsertCrmProject(
  payload: ProjectCrmUpsertPayload
): Promise<{ ok: boolean; project: ProjectCrmRecord; events: ProjectTimelineEvent[]; created: boolean }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/project-crm/projects', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function patchCrmProject(
  projectId: string,
  payload: Partial<ProjectCrmUpsertPayload>
): Promise<{ ok: boolean; project: ProjectCrmRecord; events: ProjectTimelineEvent[] }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch(`/api/project-crm/projects/${encodeURIComponent(projectId)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function deleteCrmProject(projectId: string): Promise<{ ok: boolean }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch(`/api/project-crm/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
    headers,
  });
  return parseJsonOrThrow(res);
}

export async function createCrmProjectEvent(
  projectId: string,
  payload: ProjectEventCreatePayload
): Promise<{ ok: boolean; event: ProjectTimelineEvent }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch(`/api/project-crm/projects/${encodeURIComponent(projectId)}/events`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function patchCrmProjectEvent(
  eventId: string,
  payload: ProjectEventPatchPayload
): Promise<{ ok: boolean; event: ProjectTimelineEvent; createdTechStep?: ProjectTimelineEvent }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch(`/api/project-crm/events/${encodeURIComponent(eventId)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function deleteCrmProjectEvent(eventId: string): Promise<{ ok: boolean }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch(`/api/project-crm/events/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers,
  });
  return parseJsonOrThrow(res);
}
