/**
 * Shared Types for AI Zero-Friction Intake & Visual Demo Refinement Launchpad
 * Used across Edge API (Cloudflare Workers / Node Express) and React Frontend.
 */

import type { DemoStyleId, Language } from './ideaForm.ts';

export type RefinementFeedbackCategory =
  | 'layout_ui'
  | 'content_media'
  | 'color_type'
  | 'feature_flow'
  | 'bug_responsive';

export type RefinementPriority = 'low' | 'normal' | 'high' | 'urgent';

export type RefinementBatchStatus =
  | 'collecting'
  | 'ready_for_admin'
  | 'in_progress'
  | 'deployed_verify'
  | 'resolved';

export type RefinementViewportType = 'desktop' | 'tablet' | 'mobile';

export interface RefinementProject {
  projectKey: string;
  title: string;
  clientName: string;
  clientEmail: string;
  demoUrl: string;
  githubRepoUrl: string;
  cloudflareWorkerUrl: string;
  aistudioProjectUrl: string;
  widgetToken: string;
  currentRound: number;
  createdAt: string;
  updatedAt: string;
}

export interface RefinementFeedbackItem {
  id: string;
  batchId: string;
  projectKey: string;
  pinNumber: number;
  authorName: string;
  category: RefinementFeedbackCategory;
  priority: RefinementPriority;
  comment: string;
  pagePath: string;
  sectionLabel: string;
  cssSelector: string;
  coordXPct: number;
  coordYPct: number;
  viewportType: RefinementViewportType;
  viewportWidth: number;
  viewportHeight: number;
  screenshotDataUrl: string;
  status: 'open' | 'addressed';
  createdAt: string;
}

export interface RefinementBatch {
  id: string;
  projectKey: string;
  roundNumber: number;
  status: RefinementBatchStatus;
  itemCount: number;
  batchWindowMinutes: number;
  batchReadyAt: string;
  consolidatedMarkdown: string;
  compiledAiPrompt: string;
  webhookNotifiedAt: string;
  createdAt: string;
  updatedAt: string;
  items: RefinementFeedbackItem[];
}

export interface RefinementSettings {
  defaultBatchWindowMinutes: number;
  autoTriggerItemCount: number;
  webhookUrl: string;
  autoCopyPrompt: boolean;
  openTabsOnLaunch: boolean;
  defaultAiStudioUrl: string;
  updatedAt: string;
}

export interface RefinementAdminOverview {
  projects: RefinementProject[];
  batches: RefinementBatch[];
  settings: RefinementSettings;
  readyCount: number;
  newlyMaturedCount: number;
  webhookDispatchedCount: number;
}

export interface AiIntakeAutofillRequest {
  description?: string;
  referenceUrl?: string;
  sampleImageBase64?: string;
  sampleImageMimeType?: string;
  lang?: Language;
}

export interface AiIntakeAutofillFields {
  brandName?: string;
  websiteType?: string;
  industry?: string;
  primaryGoal?: string;
  businessSummary?: string;
  targetAudience?: string;
  visualStyle?: DemoStyleId;
  brandColors?: string[];
  desiredFeatures?: string[];
  requiredPages?: string[];
  existingDomain?: string;
  templateReferenceUrl?: string;
  freeformNotes?: string;
}

export interface AiIntakePreviewBlueprint {
  brandName: string;
  heroHeadline: string;
  heroSubheadline: string;
  primaryCta: string;
  sections: string[];
  accentHex?: string;
}

export interface AiIntakeAutofillResponse {
  ok: boolean;
  modelUsed: string;
  fields: AiIntakeAutofillFields;
  previewBlueprint?: AiIntakePreviewBlueprint;
  extractedCount: number;
  sourceSignals: {
    usedText: boolean;
    usedUrl: boolean;
    urlTitle?: string;
    usedImage: boolean;
  };
  confidenceSummary: string;
}

export interface CompileLaunchResponse {
  ok: boolean;
  batch: RefinementBatch;
  project: RefinementProject;
  compiledAiPrompt: string;
  modelUsed: string;
  workspaceTabs: Array<{
    key: 'aistudio' | 'github' | 'cloudflare' | 'demo';
    label: string;
    url: string;
  }>;
}
