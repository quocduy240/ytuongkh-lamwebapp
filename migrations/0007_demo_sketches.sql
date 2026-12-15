-- Migration 0007: Demo Sketches (Auto-personalized instant draft preview after intake submit)
-- Append-only, idempotent D1 migration. Zero client PII stored (no phone/email/address).

CREATE TABLE IF NOT EXISTS demo_sketches (
  token TEXT PRIMARY KEY,
  request_code TEXT NOT NULL,
  slug TEXT NOT NULL,
  theme_id TEXT NOT NULL,
  overrides_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_demo_sketches_request_code
  ON demo_sketches(request_code);

CREATE INDEX IF NOT EXISTS idx_demo_sketches_created_at
  ON demo_sketches(created_at DESC);
