export type DealRoomStatus = 'active' | 'approved' | 'deposit_reported' | 'completed';

export type DealTelemetryEventType =
  | 'view'
  | 'demo_click'
  | 'qa_expand'
  | 'approve'
  | 'deposit_click'
  | 'testimonial';

export interface DealRoomQaComparison {
  oldSiteUrl: string;
  oldScore: number | null;
  oldTtfbMs: number | null;
  demoScore: number | null;
  demoTtfbMs: number | null;
  speedGainPct: number | null;
  scoreDelta: number | null;
  checkedAt: string;
}

export interface DealRoomRoiEstimate {
  monthlyLeadsEst: number;
  conversionLiftPct: number;
  hoursSavedPerMonth: number;
  monthlyValueVnd: number;
  paybackWeeks: number;
}

export interface DealRoomRecord {
  id: string;
  dealToken: string;
  requestCode: string;
  brandName: string;
  clientName: string;
  industry: string;
  tierName: string;
  totalVnd: number;
  depositPct: number;
  depositVnd: number;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  demoUrl: string;
  oldSiteUrl: string;
  launchEtaLabel: string;
  offerExpiresAt: string;
  status: DealRoomStatus;
  approvedAt: string;
  approvedByName: string;
  approvalNote: string;
  depositReference: string;
  qaComparison: DealRoomQaComparison | null;
  roiEstimate: DealRoomRoiEstimate;
  viewCount: number;
  lastViewedAt: string;
  totalTimeSec: number;
  clientRating: number;
  clientTestimonial: string;
  allowPublicCaseStudy: boolean;
  referralCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface DealTelemetryEventRecord {
  id: string;
  dealToken: string;
  requestCode: string;
  brandName: string;
  eventType: DealTelemetryEventType;
  durationSec: number;
  deviceHint: string;
  createdAt: string;
}

export interface PublicCaseStudyItem {
  id: string;
  brandName: string;
  industry: string;
  demoUrl: string;
  demoScore: number | null;
  oldScore: number | null;
  speedGainPct: number | null;
  clientRating: number;
  clientTestimonial: string;
  referralCode: string;
  updatedAt: string;
}
