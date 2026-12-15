-- Append-only migration 0009: Behavioral Intent Scoring & Instant Cloudflare Auto-Demo columns on crm_projects
-- (Follows 0008_deal_room_addons.sql; strictly additive — zero breaking changes)

ALTER TABLE crm_projects ADD COLUMN intent_score INTEGER NOT NULL DEFAULT 50;
ALTER TABLE crm_projects ADD COLUMN intent_tier TEXT NOT NULL DEFAULT 'P3_EXPLORING';
ALTER TABLE crm_projects ADD COLUMN intent_flags_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE crm_projects ADD COLUMN intent_summary TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_projects ADD COLUMN auto_demo_url TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_crm_projects_intent_priority
  ON crm_projects (intent_score DESC, created_at DESC);
