-- Append-Only Cloudflare D1 Migration: Quick & Partial Intake Mode tracking
-- Safe to apply via:
--   npx wrangler d1 migrations apply ytuongkh-lamwebap-db --local
--   npx wrangler d1 migrations apply ytuongkh-lamwebap-db --remote

ALTER TABLE cf_submissions ADD COLUMN intake_mode TEXT DEFAULT 'full';
ALTER TABLE cf_submissions ADD COLUMN last_step INTEGER;

CREATE INDEX IF NOT EXISTS idx_cf_submissions_intake_mode
  ON cf_submissions (intake_mode, created_at DESC);
