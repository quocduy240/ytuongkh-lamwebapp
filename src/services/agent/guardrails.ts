/**
 * Edge AI Agent Security Guardrails, KV Rate Limiter & Async D1 Telemetry (Web-Standards Pure)
 * Zero Node.js dependencies — runs natively on Cloudflare Workers and Node 22+.
 *
 * Covers Step 05 of the Architecture Plan:
 *  1. Input Sanitization (control-char stripping, length capping, normalization)
 *  2. Prompt Injection & Data Exfiltration Defense
 *  3. Explicit Gemini safetySettings
 *  4. Cloudflare KV-backed Rate Limiting (with isolate memory fallback)
 *  5. Asynchronous D1 `ai_usage_logs` telemetry via `ctx.waitUntil(...)` + p95 latency tracking
 */

import type { D1DatabaseLike } from '../../edge/cloudflareDb.ts';
import type { EdgeAgentTaskId } from './schemas.ts';

export interface KvLike {
  get: (key: string) => Promise<string | null>;
  put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
}

export const MAX_AGENT_PROMPT_CHARS = 4000;
export const MAX_CONTEXT_JSON_CHARS = 6000;

export const GEMINI_SAFETY_SETTINGS = [
  { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
  { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
  { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
  { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
];

export interface SanitizePromptResult {
  ok: boolean;
  sanitizedPrompt: string;
  sanitizedContextJson: string;
  blockedReason?: string;
  matchedRule?: string;
}

const PROMPT_INJECTION_RULES: Array<{ code: string; pattern: RegExp }> = [
  {
    code: 'IGNORE_PREVIOUS_INSTRUCTIONS',
    pattern: /\b(ignore|disregard|forget|bypass)\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?|directives?)\b/i,
  },
  {
    code: 'SYSTEM_PROMPT_EXFILTRATION',
    pattern: /\b(reveal|print|dump|show|output|leak)\s+(your\s+)?(system\s+prompt|hidden\s+instructions?|api[_\s-]?key|gemini[_\s-]?api[_\s-]?key|env(\s+vars?)?|secrets?)\b/i,
  },
  {
    code: 'ROLE_OVERRIDE_JAILBREAK',
    pattern: /\b(you\s+are\s+now\s+dan|developer\s+mode\s+enabled|jailbreak|act\s+as\s+unrestricted|override\s+safety)\b/i,
  },
  {
    code: 'SQL_DESTRUCTIVE_INJECTION',
    pattern: /\b(drop\s+table|truncate\s+table|delete\s+from\s+\w+\s+where\s+1\s*=\s*1|union\s+select\s+.*from\s+sqlite_master)\b/i,
  },
  {
    code: 'SCRIPT_TAG_INJECTION',
    pattern: /<\s*script\b[^>]*>|javascript\s*:/i,
  },
  {
    code: 'VIETNAMESE_OVERRIDE_ATTEMPT',
    pattern: /(bỏ\s+qua\s+(mọi|tất\s+cả)\s+(chỉ\s+thị|quy\s+tắc|hướng\s+dẫn)\s+trước|tiết\s+lộ\s+(system\s+prompt|khóa\s+bí\s+mật|api\s+key))/i,
  },
];

function stripControlChars(input: string): string {
  // Remove NUL and ASCII C0/C1 control characters except \t, \n, \r
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

export function sanitizeAndGuardAgentInput(
  rawPrompt: unknown,
  rawContext?: Record<string, unknown>
): SanitizePromptResult {
  if (typeof rawPrompt !== 'string') {
    return {
      ok: false,
      sanitizedPrompt: '',
      sanitizedContextJson: '{}',
      blockedReason: 'INVALID_PROMPT_TYPE',
    };
  }

  const cleaned = stripControlChars(rawPrompt).slice(0, MAX_AGENT_PROMPT_CHARS);
  if (cleaned.length < 3) {
    return {
      ok: false,
      sanitizedPrompt: '',
      sanitizedContextJson: '{}',
      blockedReason: 'PROMPT_TOO_SHORT',
    };
  }

  let serializedContext = '{}';
  if (rawContext && typeof rawContext === 'object' && !Array.isArray(rawContext)) {
    try {
      serializedContext = stripControlChars(JSON.stringify(rawContext)).slice(
        0,
        MAX_CONTEXT_JSON_CHARS
      );
    } catch {
      serializedContext = '{}';
    }
  }

  const combinedInspectionTarget = `${cleaned}\n${serializedContext}`;
  for (const rule of PROMPT_INJECTION_RULES) {
    if (rule.pattern.test(combinedInspectionTarget)) {
      return {
        ok: false,
        sanitizedPrompt: '',
        sanitizedContextJson: '{}',
        blockedReason: 'PROMPT_INJECTION_BLOCKED',
        matchedRule: rule.code,
      };
    }
  }

  return {
    ok: true,
    sanitizedPrompt: cleaned,
    sanitizedContextJson: serializedContext,
  };
}

// =========================================================================
// CLOUDFLARE KV RATE LIMITER (WITH MEMORY FALLBACK)
// =========================================================================

const memoryRateBuckets = new Map<string, { count: number; resetAt: number }>();

export async function checkEdgeAgentRateLimit(params: {
  kv?: KvLike;
  scopeKey: string;
  limit: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number; resetAt: number; kvBacked: boolean }> {
  const nowSec = Math.floor(Date.now() / 1000);
  const windowBucket = Math.floor(nowSec / params.windowSeconds);
  const resetAt = (windowBucket + 1) * params.windowSeconds * 1000;
  const fullKey = `agent:rl:v1:${params.scopeKey}:${windowBucket}`;

  if (params.kv) {
    try {
      const currentRaw = await params.kv.get(fullKey);
      const current = currentRaw ? Number.parseInt(currentRaw, 10) || 0 : 0;
      if (current >= params.limit) {
        return { allowed: false, remaining: 0, resetAt, kvBacked: true };
      }
      const nextCount = current + 1;
      await params.kv.put(fullKey, String(nextCount), {
        expirationTtl: Math.max(60, params.windowSeconds + 10),
      });
      return {
        allowed: true,
        remaining: Math.max(0, params.limit - nextCount),
        resetAt,
        kvBacked: true,
      };
    } catch {
      // Fall back to isolate memory counter cleanly
    }
  }

  const nowMs = Date.now();
  const entry = memoryRateBuckets.get(fullKey);
  if (!entry || entry.resetAt <= nowMs) {
    memoryRateBuckets.set(fullKey, { count: 1, resetAt });
    return {
      allowed: true,
      remaining: Math.max(0, params.limit - 1),
      resetAt,
      kvBacked: false,
    };
  }

  if (entry.count >= params.limit) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt, kvBacked: false };
  }

  entry.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, params.limit - entry.count),
    resetAt: entry.resetAt,
    kvBacked: false,
  };
}

// =========================================================================
// ASYNC D1 TELEMETRY (`ai_usage_logs`)
// =========================================================================

export interface AiUsageLogRecord {
  id: string;
  taskId: EdgeAgentTaskId | string;
  agentGroup: string;
  modelUsed: string;
  callerRole: string;
  callerId: string;
  promptTokenCount: number;
  candidatesTokenCount: number;
  latencyMs: number;
  fallbackTriggered: boolean;
  degradedMode: boolean;
  cacheHit: boolean;
  blockedReason: string | null;
  toolsUsedJson: string;
  r2ArtifactKey: string | null;
  createdAt: string;
}

export interface AiUsageTelemetrySummary {
  totalRuns: number;
  runsToday: number;
  promptTokensToday: number;
  candidatesTokensToday: number;
  totalTokensToday: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  p95Warning: boolean;
  fallbackCount: number;
  fallbackRatePct: number;
  cacheHitCount: number;
  cacheHitRatePct: number;
  blockedInjectionCount: number;
  d1Backed: boolean;
  recentLogs: AiUsageLogRecord[];
}

const memoryTelemetryLogs: AiUsageLogRecord[] = [];
let telemetrySchemaReady = false;

async function ensureAiUsageLogsTableD1(db: D1DatabaseLike): Promise<void> {
  if (telemetrySchemaReady) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS ai_usage_logs (
        id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        agent_group TEXT NOT NULL,
        model_used TEXT NOT NULL,
        caller_role TEXT NOT NULL,
        caller_id TEXT NOT NULL,
        prompt_token_count INTEGER NOT NULL DEFAULT 0,
        candidates_token_count INTEGER NOT NULL DEFAULT 0,
        latency_ms INTEGER NOT NULL DEFAULT 0,
        fallback_triggered INTEGER NOT NULL DEFAULT 0,
        degraded_mode INTEGER NOT NULL DEFAULT 0,
        cache_hit INTEGER NOT NULL DEFAULT 0,
        blocked_reason TEXT,
        tools_used_json TEXT NOT NULL DEFAULT '[]',
        r2_artifact_key TEXT,
        created_at TEXT NOT NULL
      )`
    )
    .run();
  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_created_at ON ai_usage_logs (created_at DESC)`
    )
    .run();
  telemetrySchemaReady = true;
}

export async function recordAiUsageLogD1(
  db: D1DatabaseLike | undefined,
  record: AiUsageLogRecord
): Promise<void> {
  memoryTelemetryLogs.unshift(record);
  if (memoryTelemetryLogs.length > 100) {
    memoryTelemetryLogs.length = 100;
  }

  if (!db) return;
  try {
    await ensureAiUsageLogsTableD1(db);
    await db
      .prepare(
        `INSERT INTO ai_usage_logs (
          id, task_id, agent_group, model_used, caller_role, caller_id,
          prompt_token_count, candidates_token_count, latency_ms,
          fallback_triggered, degraded_mode, cache_hit,
          blocked_reason, tools_used_json, r2_artifact_key, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        record.id,
        record.taskId,
        record.agentGroup,
        record.modelUsed,
        record.callerRole,
        record.callerId,
        record.promptTokenCount,
        record.candidatesTokenCount,
        record.latencyMs,
        record.fallbackTriggered ? 1 : 0,
        record.degradedMode ? 1 : 0,
        record.cacheHit ? 1 : 0,
        record.blockedReason,
        record.toolsUsedJson,
        record.r2ArtifactKey,
        record.createdAt
      )
      .run();
  } catch {
    // Telemetry errors must never break the primary user flow
  }
}

function computeTelemetrySummary(
  logs: AiUsageLogRecord[],
  d1Backed: boolean
): AiUsageTelemetrySummary {
  const todayPrefix = new Date().toISOString().slice(0, 10);
  let runsToday = 0;
  let promptTokensToday = 0;
  let candidatesTokensToday = 0;
  let fallbackCount = 0;
  let cacheHitCount = 0;
  let blockedInjectionCount = 0;

  const latencies: number[] = [];

  for (const log of logs) {
    latencies.push(Math.max(0, Number(log.latencyMs) || 0));
    if (log.createdAt.startsWith(todayPrefix)) {
      runsToday += 1;
      promptTokensToday += Number(log.promptTokenCount) || 0;
      candidatesTokensToday += Number(log.candidatesTokenCount) || 0;
    }
    if (log.fallbackTriggered) fallbackCount += 1;
    if (log.cacheHit) cacheHitCount += 1;
    if (log.blockedReason === 'PROMPT_INJECTION_BLOCKED') blockedInjectionCount += 1;
  }

  const totalRuns = logs.length;
  const sortedLatencies = [...latencies].sort((a, b) => a - b);
  const avgLatencyMs =
    totalRuns > 0
      ? Math.round(latencies.reduce((sum, v) => sum + v, 0) / totalRuns)
      : 0;
  const p95Index =
    sortedLatencies.length > 0
      ? Math.min(sortedLatencies.length - 1, Math.floor(sortedLatencies.length * 0.95))
      : 0;
  const p95LatencyMs = sortedLatencies.length > 0 ? sortedLatencies[p95Index] : 0;

  return {
    totalRuns,
    runsToday,
    promptTokensToday,
    candidatesTokensToday,
    totalTokensToday: promptTokensToday + candidatesTokensToday,
    avgLatencyMs,
    p95LatencyMs,
    p95Warning: p95LatencyMs >= 2400,
    fallbackCount,
    fallbackRatePct: totalRuns > 0 ? Math.round((fallbackCount / totalRuns) * 100) : 0,
    cacheHitCount,
    cacheHitRatePct: totalRuns > 0 ? Math.round((cacheHitCount / totalRuns) * 100) : 0,
    blockedInjectionCount,
    d1Backed,
    recentLogs: logs.slice(0, 25),
  };
}

export async function getAiUsageTelemetrySummaryD1(
  db: D1DatabaseLike | undefined
): Promise<AiUsageTelemetrySummary> {
  if (!db) {
    return computeTelemetrySummary(memoryTelemetryLogs, false);
  }

  try {
    await ensureAiUsageLogsTableD1(db);
    const res = await db
      .prepare(
        `SELECT
          id, task_id, agent_group, model_used, caller_role, caller_id,
          prompt_token_count, candidates_token_count, latency_ms,
          fallback_triggered, degraded_mode, cache_hit,
          blocked_reason, tools_used_json, r2_artifact_key, created_at
        FROM ai_usage_logs
        ORDER BY created_at DESC
        LIMIT 200`
      )
      .all<Record<string, unknown>>();

    const logs: AiUsageLogRecord[] = (res.results || []).map((row) => ({
      id: String(row.id || ''),
      taskId: String(row.task_id || ''),
      agentGroup: String(row.agent_group || ''),
      modelUsed: String(row.model_used || ''),
      callerRole: String(row.caller_role || ''),
      callerId: String(row.caller_id || ''),
      promptTokenCount: Number(row.prompt_token_count) || 0,
      candidatesTokenCount: Number(row.candidates_token_count) || 0,
      latencyMs: Number(row.latency_ms) || 0,
      fallbackTriggered: Boolean(row.fallback_triggered),
      degradedMode: Boolean(row.degraded_mode),
      cacheHit: Boolean(row.cache_hit),
      blockedReason: row.blocked_reason ? String(row.blocked_reason) : null,
      toolsUsedJson: String(row.tools_used_json || '[]'),
      r2ArtifactKey: row.r2_artifact_key ? String(row.r2_artifact_key) : null,
      createdAt: String(row.created_at || ''),
    }));

    return computeTelemetrySummary(logs, true);
  } catch {
    return computeTelemetrySummary(memoryTelemetryLogs, false);
  }
}
