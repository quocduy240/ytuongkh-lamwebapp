-- Append-Only Cloudflare D1 Migration: AI Agent Edge Telemetry (`ai_usage_logs`)
-- Safe to run repeatedly (`CREATE TABLE IF NOT EXISTS` & `CREATE INDEX IF NOT EXISTS`).
-- Apply with:
--   npx wrangler d1 migrations apply ytuongkh-lamwebap-db --remote

CREATE TABLE IF NOT EXISTS ai_usage_logs (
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
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_created_at
  ON ai_usage_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_task_status
  ON ai_usage_logs (task_id, fallback_triggered, created_at DESC);
