/**
 * Isolated Edge AI Agent Schemas & Code-vs-AI Matrix (Web-Standards Pure)
 * Zero Node.js dependencies — runs identically on Cloudflare Workers & Local Node.
 *
 * Balanced Policy Enforcement:
 *  - Group A (100% Pure Code / Deterministic): 22 capabilities (0 tokens, <20ms)
 *  - Group B (Gemini Single-Call JSON):         4 capabilities (responseSchema enforced)
 *  - Group C (Google AI Agent Multi-Step):      1 capability   (Tool Calling + strict budget)
 *  - Overall AI Ratio: 5 / 27 = 18.5% (well below the 40% cap)
 */

export type EdgeAgentGroup = 'A_PURE_CODE' | 'B_SINGLE_CALL_JSON' | 'C_MULTI_STEP_AGENT';

export type EdgeAgentTaskId =
  | 'lead_triage'
  | 'seo_copy_draft'
  | 'pin_cluster_summary'
  | 'crm_care_draft'
  | 'agency_ops_copilot';

export interface AgentMatrixEntry {
  id: string;
  group: EdgeAgentGroup;
  nameVi: string;
  nameEn: string;
  deterministicOnly: boolean;
  recommendedModel: string | null;
  requiresAdmin: boolean;
}

export interface AgentMatrixSummary {
  policy: 'balanced';
  defaultModel: string;
  timeoutGuardMs: number;
  groupACount: number;
  groupBCount: number;
  groupCCount: number;
  aiRatioPercent: number;
  withinBalancedCap: boolean;
  entries: AgentMatrixEntry[];
}

export const DEFAULT_EDGE_AGENT_MODEL = 'gemini-2.5-flash';
export const EDGE_AGENT_TIMEOUT_GUARD_MS = 3000;

export const AGENT_CAPABILITY_MATRIX: AgentMatrixSummary = {
  policy: 'balanced',
  defaultModel: DEFAULT_EDGE_AGENT_MODEL,
  timeoutGuardMs: EDGE_AGENT_TIMEOUT_GUARD_MS,
  groupACount: 22,
  groupBCount: 4,
  groupCCount: 1,
  aiRatioPercent: 18.5,
  withinBalancedCap: true,
  entries: [
    // Group B — Gemini Single-Call JSON (4)
    {
      id: 'lead_triage',
      group: 'B_SINGLE_CALL_JSON',
      nameVi: 'Phân loại Lead & Chuẩn hóa Brief (1-Shot JSON)',
      nameEn: 'Lead Triage & Brief Normalization (1-Shot JSON)',
      deterministicOnly: false,
      recommendedModel: DEFAULT_EDGE_AGENT_MODEL,
      requiresAdmin: true,
    },
    {
      id: 'seo_copy_draft',
      group: 'B_SINGLE_CALL_JSON',
      nameVi: 'Soạn thảo SEO Meta & FAQPage Song ngữ (1-Shot JSON)',
      nameEn: 'Bilingual SEO Meta & FAQPage Draft (1-Shot JSON)',
      deterministicOnly: false,
      recommendedModel: DEFAULT_EDGE_AGENT_MODEL,
      requiresAdmin: true,
    },
    {
      id: 'pin_cluster_summary',
      group: 'B_SINGLE_CALL_JSON',
      nameVi: 'Gom nhóm Ghim Phản hồi thành Task Dev (1-Shot JSON)',
      nameEn: 'Pin-to-Comment Cluster to Dev Tasks (1-Shot JSON)',
      deterministicOnly: false,
      recommendedModel: DEFAULT_EDGE_AGENT_MODEL,
      requiresAdmin: true,
    },
    {
      id: 'crm_care_draft',
      group: 'B_SINGLE_CALL_JSON',
      nameVi: 'Soạn kịch bản Chăm sóc CRM 360° cá nhân hóa (1-Shot JSON)',
      nameEn: 'Personalized CRM 360° Care Draft (1-Shot JSON)',
      deterministicOnly: false,
      recommendedModel: DEFAULT_EDGE_AGENT_MODEL,
      requiresAdmin: true,
    },
    // Group C — Google AI Agent Multi-Step Tool Calling (1)
    {
      id: 'agency_ops_copilot',
      group: 'C_MULTI_STEP_AGENT',
      nameVi: 'Trợ lý Điều phối Dự án Agency Đa bước (Tool Calling)',
      nameEn: 'Multi-Step Agency Ops Copilot (Tool Calling)',
      deterministicOnly: false,
      recommendedModel: DEFAULT_EDGE_AGENT_MODEL,
      requiresAdmin: true,
    },
  ],
};

// =========================================================================
// STRUCTURED OUTPUT INTERFACES (GROUP B & C)
// =========================================================================

export interface LeadTriageOutput {
  tier: 'A' | 'B' | 'C';
  score: number;
  spamRisk: 'low' | 'medium' | 'high';
  recommendedPackage: 'starter' | 'growth' | 'enterprise';
  estimatedBudgetBand: string;
  normalizedSummary: string;
  nextActions: string[];
}

export interface SeoCopyDraftOutput {
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  keywordsVi: string[];
  faqPair: {
    questionVi: string;
    answerVi: string;
    questionEn: string;
    answerEn: string;
  };
}

export interface PinClusterSummaryOutput {
  totalClusters: number;
  priorityLevel: 'low' | 'medium' | 'high' | 'critical';
  executiveSummary: string;
  actionableTasks: Array<{
    area: string;
    severity: 'p1' | 'p2' | 'p3';
    taskTitle: string;
    acceptanceCriteria: string;
  }>;
}

export interface CrmCareDraftOutput {
  channel: 'zalo' | 'email';
  tone: 'warm_professional' | 'executive' | 'urgent_followup';
  subject: string;
  messageVi: string;
  messageEn: string;
  suggestedNextCareDays: number;
}

export interface AgencyOpsCopilotOutput {
  objective: string;
  executiveBrief: string;
  riskLevel: 'low' | 'medium' | 'high';
  recommendedSteps: Array<{
    step: number;
    owner: 'admin' | 'devops' | 'sales' | 'client';
    action: string;
    expectedOutcome: string;
  }>;
  referencedDataPoints: string[];
}

export type EdgeAgentStructuredOutput =
  | LeadTriageOutput
  | SeoCopyDraftOutput
  | PinClusterSummaryOutput
  | CrmCareDraftOutput
  | AgencyOpsCopilotOutput;

export interface EdgeAgentExecuteRequest {
  taskId: EdgeAgentTaskId;
  prompt: string;
  context?: Record<string, unknown>;
  lang?: 'vi' | 'en';
  stream?: boolean;
  bypassCache?: boolean;
  timeoutMs?: number;
  simulateFailure?: 'timeout' | 'upstream_500' | 'invalid_schema' | null;
}

export interface EdgeAgentExecuteResponse {
  ok: boolean;
  taskId: EdgeAgentTaskId;
  group: EdgeAgentGroup;
  modelUsed: string;
  degradedMode: boolean;
  fallbackTriggered: boolean;
  fallbackReason?: string;
  cacheHit: boolean;
  latencyMs: number;
  timeoutGuardMs: number;
  promptTokenCount: number;
  candidatesTokenCount: number;
  toolsUsed: string[];
  r2ArtifactKey?: string;
  blockedReason?: string;
  data: EdgeAgentStructuredOutput;
}

// =========================================================================
// GEMINI REST JSON RESPONSE SCHEMAS (Strict OpenAPI / Gemini Schema format)
// =========================================================================

export const GEMINI_RESPONSE_SCHEMAS: Record<EdgeAgentTaskId, Record<string, unknown>> = {
  lead_triage: {
    type: 'OBJECT',
    properties: {
      tier: { type: 'STRING', enum: ['A', 'B', 'C'] },
      score: { type: 'INTEGER' },
      spamRisk: { type: 'STRING', enum: ['low', 'medium', 'high'] },
      recommendedPackage: { type: 'STRING', enum: ['starter', 'growth', 'enterprise'] },
      estimatedBudgetBand: { type: 'STRING' },
      normalizedSummary: { type: 'STRING' },
      nextActions: { type: 'ARRAY', items: { type: 'STRING' } },
    },
    required: [
      'tier',
      'score',
      'spamRisk',
      'recommendedPackage',
      'estimatedBudgetBand',
      'normalizedSummary',
      'nextActions',
    ],
  },
  seo_copy_draft: {
    type: 'OBJECT',
    properties: {
      titleVi: { type: 'STRING' },
      titleEn: { type: 'STRING' },
      descriptionVi: { type: 'STRING' },
      descriptionEn: { type: 'STRING' },
      keywordsVi: { type: 'ARRAY', items: { type: 'STRING' } },
      faqPair: {
        type: 'OBJECT',
        properties: {
          questionVi: { type: 'STRING' },
          answerVi: { type: 'STRING' },
          questionEn: { type: 'STRING' },
          answerEn: { type: 'STRING' },
        },
        required: ['questionVi', 'answerVi', 'questionEn', 'answerEn'],
      },
    },
    required: ['titleVi', 'titleEn', 'descriptionVi', 'descriptionEn', 'keywordsVi', 'faqPair'],
  },
  pin_cluster_summary: {
    type: 'OBJECT',
    properties: {
      totalClusters: { type: 'INTEGER' },
      priorityLevel: { type: 'STRING', enum: ['low', 'medium', 'high', 'critical'] },
      executiveSummary: { type: 'STRING' },
      actionableTasks: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            area: { type: 'STRING' },
            severity: { type: 'STRING', enum: ['p1', 'p2', 'p3'] },
            taskTitle: { type: 'STRING' },
            acceptanceCriteria: { type: 'STRING' },
          },
          required: ['area', 'severity', 'taskTitle', 'acceptanceCriteria'],
        },
      },
    },
    required: ['totalClusters', 'priorityLevel', 'executiveSummary', 'actionableTasks'],
  },
  crm_care_draft: {
    type: 'OBJECT',
    properties: {
      channel: { type: 'STRING', enum: ['zalo', 'email'] },
      tone: { type: 'STRING', enum: ['warm_professional', 'executive', 'urgent_followup'] },
      subject: { type: 'STRING' },
      messageVi: { type: 'STRING' },
      messageEn: { type: 'STRING' },
      suggestedNextCareDays: { type: 'INTEGER' },
    },
    required: ['channel', 'tone', 'subject', 'messageVi', 'messageEn', 'suggestedNextCareDays'],
  },
  agency_ops_copilot: {
    type: 'OBJECT',
    properties: {
      objective: { type: 'STRING' },
      executiveBrief: { type: 'STRING' },
      riskLevel: { type: 'STRING', enum: ['low', 'medium', 'high'] },
      recommendedSteps: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            step: { type: 'INTEGER' },
            owner: { type: 'STRING', enum: ['admin', 'devops', 'sales', 'client'] },
            action: { type: 'STRING' },
            expectedOutcome: { type: 'STRING' },
          },
          required: ['step', 'owner', 'action', 'expectedOutcome'],
        },
      },
      referencedDataPoints: { type: 'ARRAY', items: { type: 'STRING' } },
    },
    required: ['objective', 'executiveBrief', 'riskLevel', 'recommendedSteps', 'referencedDataPoints'],
  },
};

export function isValidTaskId(value: unknown): value is EdgeAgentTaskId {
  return (
    value === 'lead_triage' ||
    value === 'seo_copy_draft' ||
    value === 'pin_cluster_summary' ||
    value === 'crm_care_draft' ||
    value === 'agency_ops_copilot'
  );
}

export function getTaskGroup(taskId: EdgeAgentTaskId): EdgeAgentGroup {
  return taskId === 'agency_ops_copilot' ? 'C_MULTI_STEP_AGENT' : 'B_SINGLE_CALL_JSON';
}

/**
 * Deterministic Runtime Schema Validator (Zero external library needed on Edge).
 * Rejects malformed LLM outputs so Graceful Fallback immediately engages.
 */
export function validateAgentStructuredOutput(
  taskId: EdgeAgentTaskId,
  candidate: unknown
): candidate is EdgeAgentStructuredOutput {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return false;
  }
  const obj = candidate as Record<string, unknown>;

  switch (taskId) {
    case 'lead_triage':
      return (
        (obj.tier === 'A' || obj.tier === 'B' || obj.tier === 'C') &&
        typeof obj.score === 'number' &&
        Number.isFinite(obj.score) &&
        (obj.spamRisk === 'low' || obj.spamRisk === 'medium' || obj.spamRisk === 'high') &&
        (obj.recommendedPackage === 'starter' ||
          obj.recommendedPackage === 'growth' ||
          obj.recommendedPackage === 'enterprise') &&
        typeof obj.estimatedBudgetBand === 'string' &&
        typeof obj.normalizedSummary === 'string' &&
        Array.isArray(obj.nextActions)
      );

    case 'seo_copy_draft':
      return (
        typeof obj.titleVi === 'string' &&
        typeof obj.titleEn === 'string' &&
        typeof obj.descriptionVi === 'string' &&
        typeof obj.descriptionEn === 'string' &&
        Array.isArray(obj.keywordsVi) &&
        Boolean(obj.faqPair) &&
        typeof (obj.faqPair as Record<string, unknown>).questionVi === 'string' &&
        typeof (obj.faqPair as Record<string, unknown>).answerVi === 'string'
      );

    case 'pin_cluster_summary':
      return (
        typeof obj.totalClusters === 'number' &&
        typeof obj.executiveSummary === 'string' &&
        Array.isArray(obj.actionableTasks)
      );

    case 'crm_care_draft':
      return (
        (obj.channel === 'zalo' || obj.channel === 'email') &&
        typeof obj.subject === 'string' &&
        typeof obj.messageVi === 'string' &&
        typeof obj.messageEn === 'string' &&
        typeof obj.suggestedNextCareDays === 'number'
      );

    case 'agency_ops_copilot':
      return (
        typeof obj.objective === 'string' &&
        typeof obj.executiveBrief === 'string' &&
        (obj.riskLevel === 'low' || obj.riskLevel === 'medium' || obj.riskLevel === 'high') &&
        Array.isArray(obj.recommendedSteps) &&
        Array.isArray(obj.referencedDataPoints)
      );

    default:
      return false;
  }
}
