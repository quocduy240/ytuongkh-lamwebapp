/**
 * Client Service for Interactive 1-Link Deal Rooms, Before/After QA Comparisons,
 * Live Demo Telemetry Beacons, and Public Case-Study Flywheel.
 */

import { getFirebaseIdToken } from '../lib/firebase';
import type {
  DealRoomRecord,
  DealRoomStatus,
  DealTelemetryEventRecord,
  DealTelemetryEventType,
  PublicCaseStudyItem,
} from '../types/dealRoom';

async function getAdminAuthHeaders(): Promise<HeadersInit> {
  const token = (await getFirebaseIdToken(false)) || '';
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

export async function upsertAdminDealRoom(payload: {
  requestCode: string;
  brandName: string;
  clientName: string;
  industry?: string;
  tierName?: string;
  totalVnd: number;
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
  addons?: DealRoomRecord['addons'];
  selectedAddonIds?: string[];
  revisionRoundUsed?: number;
  revisionRoundLimit?: number;
  sourceAuditId?: string;
}): Promise<{ ok: boolean; dealRoom: DealRoomRecord; dealPath: string }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/deals/admin/upsert', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function fetchAdminDealRooms(): Promise<{
  ok: boolean;
  dealRooms: DealRoomRecord[];
  recentTelemetry: DealTelemetryEventRecord[];
}> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/deals/admin/list', { headers });
  return parseJsonOrThrow(res);
}

export async function runAdminBeforeAfterQa(payload: {
  dealToken: string;
  oldSiteUrl?: string;
  demoUrl: string;
}): Promise<{ ok: boolean; dealRoom: DealRoomRecord }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/deals/admin/compare-qa', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function fetchPublicDealRoom(dealToken: string): Promise<{
  ok: boolean;
  dealRoom: DealRoomRecord;
}> {
  const res = await fetch(`/api/deals/public/${encodeURIComponent(dealToken)}`);
  return parseJsonOrThrow(res);
}

export async function sendDealRoomBeacon(
  dealToken: string,
  payload: {
    eventType: DealTelemetryEventType;
    durationSec?: number;
    deviceHint?: string;
  }
): Promise<void> {
  try {
    await fetch(`/api/deals/public/${encodeURIComponent(dealToken)}/beacon`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch {
    // Non-blocking telemetry beacon
  }
}

export async function submitDealRoomClientAction(
  dealToken: string,
  payload:
    | {
        action: 'approve';
        signerName: string;
        note?: string;
        selectedAddonIds?: string[];
        effectiveTotalVnd?: number;
        effectiveDepositVnd?: number;
      }
    | {
        action: 'report_deposit';
        depositReference?: string;
        selectedAddonIds?: string[];
        effectiveTotalVnd?: number;
        effectiveDepositVnd?: number;
      }
    | {
        action: 'testimonial';
        rating: number;
        testimonial: string;
        allowPublicCaseStudy: boolean;
      }
): Promise<{ ok: boolean; dealRoom: DealRoomRecord }> {
  const res = await fetch(`/api/deals/public/${encodeURIComponent(dealToken)}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function fetchPublicCaseStudies(): Promise<PublicCaseStudyItem[]> {
  try {
    const res = await fetch('/api/deals/public/case-studies');
    if (!res.ok) return [];
    const data = (await res.json()) as { caseStudies?: PublicCaseStudyItem[] };
    return Array.isArray(data.caseStudies) ? data.caseStudies : [];
  } catch {
    return [];
  }
}

export async function applyStarterKitCreditToDeal(
  dealToken: string,
  orderCode: string
): Promise<{ ok: boolean; creditVnd: number; dealRoom: DealRoomRecord }> {
  const res = await fetch(
    `/api/deals/public/${encodeURIComponent(dealToken)}/apply-starter-kit-credit`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderCode }),
    }
  );
  return parseJsonOrThrow(res);
}

export async function pingDealPaymentIntent(dealToken: string): Promise<void> {
  try {
    await fetch(
      `/api/deals/public/${encodeURIComponent(dealToken)}/payment-intent-ping`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intent: 'vietqr_opened' }),
        keepalive: true,
      }
    );
  } catch {
    // Non-blocking radar ping
  }
}

export async function submitDealRoomObjection(
  dealToken: string,
  reason: 'split_lite_mvp' | 'share_boss' | 'remind_7d'
): Promise<{ ok: boolean; dealRoom: DealRoomRecord }> {
  const res = await fetch(
    `/api/deals/public/${encodeURIComponent(dealToken)}/objection`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    }
  );
  return parseJsonOrThrow(res);
}

