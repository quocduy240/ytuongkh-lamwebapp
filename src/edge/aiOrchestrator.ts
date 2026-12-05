/**
 * Modular AI Agent Orchestrator (Server-Side / Edge Only)
 * - Plug-and-play Agent Registry (triage_spam, brief_analyzer, executive_digest, architecture_advisor)
 * - 3-Tier Smart Model Routing (Eco -> Standard -> Deep)
 * - Token Budget Enforcement & Auto-Downgrade Controller
 * - SHA-256 Input Hash Deduplication Cache (0-token repeat hits)
 * - Strictly server-side @google/genai usage (never exposes GEMINI_API_KEY)
 */

import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type {
  AiAgentId,
  AiOrchestrationConfig,
  AiRunRecord,
  AiTaskPriority,
  AiTier,
  Language,
} from '../types/ideaForm.ts';
import { sha256Hex } from './crypto.ts';

const ALLOWED_MODELS = new Set([
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
  'gemini-4-neon',
]);

interface CachedAgentResponse {
  summary: string;
  outputMarkdown: string;
  modelUsed: string;
  effectiveTier: AiTier;
  cachedAt: number;
}

const memoryHashCache = new Map<string, CachedAgentResponse>();

interface AgentPromptContext {
  lang: Language;
  requestCode: string;
  payloadSummary: string;
}

interface AgentModuleDefinition {
  id: AiAgentId;
  defaultPriority: AiTaskPriority;
  buildSystemInstruction: (lang: Language) => string;
  buildUserPrompt: (ctx: AgentPromptContext) => string;
}

const AGENT_REGISTRY: Record<AiAgentId, AgentModuleDefinition> = {
  triage_spam: {
    id: 'triage_spam',
    defaultPriority: 'low',
    buildSystemInstruction: (lang) =>
      lang === 'en'
        ? 'You are a concise lead-triage classifier for a web studio. Classify spam risk (Low/Medium/High), lead quality (A/B/C), and give 2 bullet next actions. Keep total response under 120 words.'
        : 'Bạn là trợ lý phân loại hồ sơ khách hàng cho studio thiết kế web. Đánh giá rủi ro spam (Thấp/Trung bình/Cao), chất lượng lead (A/B/C), và gợi ý 2 hành động tiếp theo thật ngắn gọn dưới 120 từ.',
    buildUserPrompt: (ctx) =>
      `Request Code: ${ctx.requestCode}\nClient Brief Data:\n${ctx.payloadSummary}`,
  },
  brief_analyzer: {
    id: 'brief_analyzer',
    defaultPriority: 'normal',
    buildSystemInstruction: (lang) =>
      lang === 'en'
        ? 'You are a senior product consultant for ytuongkh.duyvo.win. Produce a crisp Markdown analysis with: 1) Core Business Insight, 2) Missing Details to Clarify, 3) Recommended Page Structure & Features, 4) Suggested Zalo Follow-up Message. Keep under 350 words.'
        : 'Bạn là chuyên gia tư vấn sản phẩm cao cấp của ytuongkh.duyvo.win. Viết báo cáo phân tích Markdown sắc nét gồm: 1) Nhận định cốt lõi, 2) Thông tin cần hỏi thêm khách, 3) Đề xuất cấu trúc trang & tính năng ưu tiên, 4) Mẫu tin nhắn Zalo gửi khách. Dưới 350 từ.',
    buildUserPrompt: (ctx) =>
      `Analyze client brief ${ctx.requestCode}:\n${ctx.payloadSummary}`,
  },
  executive_digest: {
    id: 'executive_digest',
    defaultPriority: 'low',
    buildSystemInstruction: (lang) =>
      lang === 'en'
        ? 'You are an operations analyst summarizing incoming webapp briefs. Output a clean Markdown executive digest highlighting top industries, common feature requests, priority leads, and 3 growth recommendations. Keep under 350 words.'
        : 'Bạn là chuyên gia phân tích vận hành. Tổng hợp báo cáo định kỳ dạng Markdown từ danh sách hồ sơ khách hàng: nhóm ngành nổi bật, tính năng được hỏi nhiều nhất, hồ sơ ưu tiên xử lý ngay và 3 đề xuất tối ưu chuyển đổi. Dưới 350 từ.',
    buildUserPrompt: (ctx) =>
      `Periodic Portfolio Digest (${ctx.requestCode}):\n${ctx.payloadSummary}`,
  },
  architecture_advisor: {
    id: 'architecture_advisor',
    defaultPriority: 'high',
    buildSystemInstruction: (lang) =>
      lang === 'en'
        ? 'You are a principal full-stack & Cloudflare Workers architect. Provide a concise technical blueprint in Markdown covering: Data Entities, Edge API & Security Boundaries, Cost-Optimized Deployment Plan, and 2-Week Sprint Breakdown. Keep under 450 words.'
        : 'Bạn là kiến trúc sư hệ thống Full-stack & Cloudflare Workers. Đề xuất bản thiết kế kỹ thuật ngắn gọn dạng Markdown gồm: Mô hình dữ liệu, Luồng API & Bảo mật, Phương án triển khai tối ưu chi phí và Lộ trình Sprint 2 tuần. Dưới 450 từ.',
    buildUserPrompt: (ctx) =>
      `Design technical architecture for ${ctx.requestCode}:\n${ctx.payloadSummary}`,
  },
};

function sanitizeModelName(candidate: string | undefined, fallback: string): string {
  const clean = (candidate || '').trim();
  if (ALLOWED_MODELS.has(clean)) return clean;
  return fallback;
}

function resolveModelAndThinking(
  tier: AiTier,
  config: AiOrchestrationConfig
): { model: string; thinkingLevel: ThinkingLevel } {
  if (tier === 'eco') {
    const model = sanitizeModelName(config.budget.ecoModel, 'gemini-3.1-flash-lite');
    return {
      model,
      thinkingLevel: model === 'gemini-3.1-flash-lite' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
    };
  }
  if (tier === 'deep') {
    const model = sanitizeModelName(config.budget.deepModel, 'gemini-4-hydrogen');
    return {
      model,
      thinkingLevel: model === 'gemini-3.1-flash-lite' ? ThinkingLevel.MINIMAL : ThinkingLevel.HIGH,
    };
  }
  const model = sanitizeModelName(config.budget.standardModel, 'gemini-4-hydrogen');
  return {
    model,
    thinkingLevel: model === 'gemini-3.1-flash-lite' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
  };
}

export interface RunAgentInput {
  agentId: AiAgentId;
  lang: Language;
  requestCode: string;
  payloadSummary: string;
  config: AiOrchestrationConfig;
  dailyTokensUsed: number;
  monthlyTokensUsed: number;
  bypassCache?: boolean;
  geminiApiKey?: string;
}

export async function runModularAiAgent(input: RunAgentInput): Promise<AiRunRecord> {
  const nowIso = new Date().toISOString();
  const runId = `airun_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const agentModule = AGENT_REGISTRY[input.agentId];
  const agentConfig = input.config.agents.find((a) => a.id === input.agentId);
  const requestedTier: AiTier = agentConfig?.tier || 'standard';
  const priority: AiTaskPriority = agentConfig?.priority || agentModule.defaultPriority;

  if (!input.config.masterEnabled || (agentConfig && !agentConfig.enabled)) {
    return {
      id: runId,
      agentId: input.agentId,
      targetRequestCode: input.requestCode,
      priority,
      requestedTier,
      effectiveTier: requestedTier,
      modelUsed: 'disabled',
      downgraded: false,
      cacheHit: false,
      inputHash: '',
      promptTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      summary:
        input.lang === 'en'
          ? 'Agent is currently disabled in Backend settings.'
          : 'AI Agent này đang bị tắt trong cấu hình Backend.',
      outputMarkdown: '',
      status: 'skipped_budget',
      createdAt: nowIso,
    };
  }

  const normalizedInput = `${input.agentId}|${input.lang}|${input.payloadSummary.trim().slice(0, 6000)}`;
  const inputHash = await sha256Hex(normalizedInput);

  // 1. Hash Deduplication Cache check (0 tokens!)
  const ttlMs = Math.max(1, input.config.budget.cacheTtlHours || 72) * 3600 * 1000;
  if (input.config.budget.enableHashCache && !input.bypassCache) {
    const cached = memoryHashCache.get(inputHash);
    if (cached && Date.now() - cached.cachedAt < ttlMs) {
      return {
        id: runId,
        agentId: input.agentId,
        targetRequestCode: input.requestCode,
        priority,
        requestedTier,
        effectiveTier: cached.effectiveTier,
        modelUsed: cached.modelUsed,
        downgraded: false,
        cacheHit: true,
        inputHash,
        promptTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        summary: cached.summary,
        outputMarkdown: cached.outputMarkdown,
        status: 'completed',
        createdAt: nowIso,
      };
    }
  }

  // 2. Token Budget Guard & Smart Auto-Downgrade
  let effectiveTier: AiTier = requestedTier;
  let downgraded = false;

  if (input.config.budget.enabled) {
    const dailyCap = Math.max(5000, input.config.budget.dailyTokenLimit || 120000);
    const monthlyCap = Math.max(50000, input.config.budget.monthlyTokenLimit || 2500000);
    const dailyPct = (input.dailyTokensUsed / dailyCap) * 100;
    const monthlyPct = (input.monthlyTokensUsed / monthlyCap) * 100;
    const peakPct = Math.max(dailyPct, monthlyPct);

    if (peakPct >= 100 && (priority === 'low' || input.config.budget.pauseLowPriorityOnCap)) {
      return {
        id: runId,
        agentId: input.agentId,
        targetRequestCode: input.requestCode,
        priority,
        requestedTier,
        effectiveTier: 'eco',
        modelUsed: 'budget-cap-paused',
        downgraded: true,
        cacheHit: false,
        inputHash,
        promptTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        summary:
          input.lang === 'en'
            ? 'Paused automatically because token budget cap was reached.'
            : 'Đã tự động tạm dừng vì ngân sách Token đạt trần cấu hình.',
        outputMarkdown: '',
        status: 'skipped_budget',
        createdAt: nowIso,
      };
    }

    const warnPct = Math.max(40, Math.min(99, input.config.budget.autoDowngradeThresholdPct || 80));
    if (peakPct >= warnPct && effectiveTier !== 'eco') {
      effectiveTier = effectiveTier === 'deep' ? 'standard' : 'eco';
      downgraded = true;
    }
  }

  const apiKey = (input.geminiApiKey || '').trim();
  if (!apiKey) {
    throw new Error(
      input.lang === 'en'
        ? 'GEMINI_API_KEY is not configured in server Secrets.'
        : 'Chưa cấu hình GEMINI_API_KEY trong Secrets phía máy chủ.'
    );
  }

  const { model, thinkingLevel } = resolveModelAndThinking(effectiveTier, input.config);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const response = await ai.models.generateContent({
    model,
    contents: agentModule.buildUserPrompt({
      lang: input.lang,
      requestCode: input.requestCode,
      payloadSummary: input.payloadSummary.slice(0, 6000),
    }),
    config: {
      systemInstruction: agentModule.buildSystemInstruction(input.lang),
      thinkingConfig: { thinkingLevel },
    },
  });

  const outputMarkdown = (response.text || '').trim();
  const promptTokens = response.usageMetadata?.promptTokenCount || 0;
  const outputTokens = response.usageMetadata?.candidatesTokenCount || 0;
  const totalTokens = response.usageMetadata?.totalTokenCount || promptTokens + outputTokens;

  const firstLine =
    outputMarkdown
      .split('\n')
      .map((l) => l.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim())
      .find((l) => l.length > 10) || 'AI analysis completed';
  const summary = firstLine.slice(0, 180);

  if (input.config.budget.enableHashCache && outputMarkdown) {
    memoryHashCache.set(inputHash, {
      summary,
      outputMarkdown,
      modelUsed: model,
      effectiveTier,
      cachedAt: Date.now(),
    });
  }

  return {
    id: runId,
    agentId: input.agentId,
    targetRequestCode: input.requestCode,
    priority,
    requestedTier,
    effectiveTier,
    modelUsed: model,
    downgraded,
    cacheHit: false,
    inputHash,
    promptTokens,
    outputTokens,
    totalTokens,
    summary,
    outputMarkdown,
    status: 'completed',
    createdAt: nowIso,
  };
}
