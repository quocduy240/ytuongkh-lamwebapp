/**
 * Types for the Backend Customer & Web-Project Lifecycle 360° CRM
 * and Unified Project Timeline (Ideas, Revisions, Technical Steps, Client Care).
 */

export type ProjectLifecycleStage =
  | 'intake'
  | 'consulting'
  | 'demo'
  | 'deposit'
  | 'upgrading'
  | 'warranty';

export type ProjectPriority = 'standard' | 'high' | 'vip';

export type ProjectIntentTier = 'P1_URGENT' | 'P2_GENUINE' | 'P3_EXPLORING' | 'P4_NOISE_TEST';

export type ProjectDomainStatus = 'not_purchased' | 'configuring_dns' | 'ssl_active';

export type ProjectPaymentStatus = 'unpaid' | 'deposit_paid' | 'partial' | 'paid_full';

export type ProjectEventCategory =
  | 'client_idea'
  | 'revision_request'
  | 'tech_step'
  | 'client_care'
  | 'stage_change';

export type RevisionItemStatus = 'pending' | 'in_progress' | 'done';

export type RevisionScopeType = 'in_scope' | 'upgrade_addon';

export interface ProjectStageMeta {
  id: ProjectLifecycleStage;
  step: string;
  labelVi: string;
  labelEn: string;
  shortVi: string;
  shortEn: string;
}

export const PROJECT_LIFECYCLE_STAGES: ProjectStageMeta[] = [
  {
    id: 'intake',
    step: '01',
    labelVi: 'Nhận yêu cầu',
    labelEn: 'Intake',
    shortVi: 'Nhận brief',
    shortEn: 'Intake',
  },
  {
    id: 'consulting',
    step: '02',
    labelVi: 'Tư vấn & Chốt ý tưởng',
    labelEn: 'Consulting',
    shortVi: 'Tư vấn',
    shortEn: 'Consult',
  },
  {
    id: 'demo',
    step: '03',
    labelVi: 'Dựng & Gửi Demo',
    labelEn: 'Demo Sent',
    shortVi: 'Demo',
    shortEn: 'Demo',
  },
  {
    id: 'deposit',
    step: '04',
    labelVi: 'Chốt đơn & Đặt cọc',
    labelEn: 'Deposit',
    shortVi: 'Chốt cọc',
    shortEn: 'Deposit',
  },
  {
    id: 'upgrading',
    step: '05',
    labelVi: 'Triển khai & Nâng cấp',
    labelEn: 'Build & Upgrade',
    shortVi: 'Nâng cấp',
    shortEn: 'Upgrade',
  },
  {
    id: 'warranty',
    step: '06',
    labelVi: 'Bàn giao & Bảo hành',
    labelEn: 'Handover & Care',
    shortVi: 'Bảo hành',
    shortEn: 'Warranty',
  },
];

export interface ProjectCrmRecord {
  id: string;
  projectCode: string;
  submissionId: string;
  requestCode: string;
  dealToken: string;

  // Client & Lead Identity
  clientName: string;
  brandName: string;
  industry: string;
  phoneZalo: string;
  email: string;
  contactChannel: string;
  leadSource: string;
  priority: ProjectPriority;
  ownerName: string;
  tags: string[];

  // 6-Stage Lifecycle
  stage: ProjectLifecycleStage;

  // Key Links & Infrastructure
  demoUrl: string;
  liveUrl: string;
  repoUrl: string;
  cloudflareUrl: string;
  dealRoomUrl: string;
  driveAssetsUrl: string;
  domainName: string;
  domainStatus: ProjectDomainStatus;
  infraProvider: string;
  renewalDate: string; // YYYY-MM-DD
  currentVersion: string;
  techStackSummary: string;

  // Financial & Delivery
  packageScope: string;
  contractValueVnd: number;
  paidAmountVnd: number;
  paymentStatus: ProjectPaymentStatus;
  closedDate: string; // YYYY-MM-DD
  targetLaunchDate: string; // YYYY-MM-DD

  // Care & Executive Memory
  nextAction: string;
  nextCareDate: string; // YYYY-MM-DD
  clientVisionSummary: string;
  adminPrivateNotes: string;

  // Behavioral Intent Scoring & Auto-Demo (Step 4+ Upgrade)
  intentScore?: number;
  intentTier?: ProjectIntentTier;
  intentFlags?: string[];
  intentSummary?: string;
  autoDemoUrl?: string;

  // Computed rollups returned from D1
  openRevisionsCount: number;
  pinnedCount: number;
  totalEventsCount: number;
  latestEventTitle: string;
  latestEventAt: string;

  createdAt: string;
  updatedAt: string;
}

export interface ProjectTimelineEvent {
  id: string;
  projectId: string;
  category: ProjectEventCategory;
  title: string;
  content: string;
  status: RevisionItemStatus; // Meaningful for revision_request
  priority: ProjectPriority;
  scopeType: RevisionScopeType;
  versionTag: string;
  referenceUrl: string;
  actorName: string;
  isPinned: boolean;
  eventAt: string; // ISO timestamp
  createdAt: string;
  updatedAt: string;
}

export interface ProjectCrmSummary {
  total: number;
  byStage: Record<ProjectLifecycleStage, number>;
  careDueCount: number;
  openRevisionsTotal: number;
  unpaidBalanceCount: number;
  totalContractVnd: number;
  totalPaidVnd: number;
  genuineLeadCount?: number;
  noiseLeadCount?: number;
}

export type ProjectCrmQuickFilter =
  | 'all'
  | 'care_due'
  | 'open_revisions'
  | 'unpaid'
  | 'genuine_only'
  | 'hide_noise';

export interface ProjectCrmListResponse {
  ok: boolean;
  projects: ProjectCrmRecord[];
  summary: ProjectCrmSummary;
}

export interface ProjectCrmDetailResponse {
  ok: boolean;
  project: ProjectCrmRecord;
  events: ProjectTimelineEvent[];
}

export interface ProjectCrmUpsertPayload {
  id?: string;
  submissionId?: string;
  requestCode?: string;
  dealToken?: string;
  clientName: string;
  brandName: string;
  industry?: string;
  phoneZalo?: string;
  email?: string;
  contactChannel?: string;
  leadSource?: string;
  priority?: ProjectPriority;
  ownerName?: string;
  tags?: string[];
  stage?: ProjectLifecycleStage;
  demoUrl?: string;
  liveUrl?: string;
  repoUrl?: string;
  cloudflareUrl?: string;
  dealRoomUrl?: string;
  driveAssetsUrl?: string;
  domainName?: string;
  domainStatus?: ProjectDomainStatus;
  infraProvider?: string;
  renewalDate?: string;
  currentVersion?: string;
  techStackSummary?: string;
  packageScope?: string;
  contractValueVnd?: number;
  paidAmountVnd?: number;
  paymentStatus?: ProjectPaymentStatus;
  closedDate?: string;
  targetLaunchDate?: string;
  nextAction?: string;
  nextCareDate?: string;
  clientVisionSummary?: string;
  adminPrivateNotes?: string;
  initialIdeaNote?: string;
  actorName?: string;
  intentScore?: number;
  intentTier?: ProjectIntentTier;
  intentFlags?: string[];
  intentSummary?: string;
  autoDemoUrl?: string;
}

export interface ProjectEventCreatePayload {
  category: ProjectEventCategory;
  title: string;
  content?: string;
  status?: RevisionItemStatus;
  priority?: ProjectPriority;
  scopeType?: RevisionScopeType;
  versionTag?: string;
  referenceUrl?: string;
  actorName?: string;
  isPinned?: boolean;
  eventAt?: string;
  updateNextCareDate?: string;
  updateNextAction?: string;
  updateCurrentVersion?: string;
}

export interface ProjectEventPatchPayload {
  category?: ProjectEventCategory;
  title?: string;
  content?: string;
  status?: RevisionItemStatus;
  priority?: ProjectPriority;
  scopeType?: RevisionScopeType;
  versionTag?: string;
  referenceUrl?: string;
  isPinned?: boolean;
  convertToTechStep?: boolean;
  techStepSummary?: string;
  actorName?: string;
}
