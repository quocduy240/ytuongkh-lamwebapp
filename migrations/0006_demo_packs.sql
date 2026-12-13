-- Migration 0006: Data-driven Demo Industry Packs (Bước 8)
-- Append-only, idempotent schema for Cloudflare D1

CREATE TABLE IF NOT EXISTS demo_packs (
  slug TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'draft',
  version INTEGER NOT NULL DEFAULT 1,
  pack_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_demo_packs_status_updated
  ON demo_packs (status, updated_at DESC);
