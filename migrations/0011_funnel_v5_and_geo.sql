CREATE TABLE IF NOT EXISTS demo_snapshots (
  short_id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  theme_id TEXT NOT NULL,
  brand_name TEXT NOT NULL DEFAULT '',
  tagline TEXT NOT NULL DEFAULT '',
  selected_features_json TEXT NOT NULL DEFAULT '[]',
  estimated_min_vnd INTEGER NOT NULL DEFAULT 0,
  estimated_max_vnd INTEGER NOT NULL DEFAULT 0,
  estimated_days INTEGER NOT NULL DEFAULT 3,
  parent_sketch_token TEXT DEFAULT '',
  parent_deal_token TEXT DEFAULT '',
  view_count INTEGER NOT NULL DEFAULT 0,
  unique_device_hashes_json TEXT NOT NULL DEFAULT '[]',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_demo_snapshots_parent_deal
  ON demo_snapshots(parent_deal_token);

CREATE TABLE IF NOT EXISTS funnel_attribution_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  funnel_session_id TEXT NOT NULL,
  entry_channel TEXT NOT NULL,
  industry_slug TEXT NOT NULL DEFAULT '',
  source_article_slug TEXT DEFAULT '',
  source_audit_id TEXT DEFAULT '',
  sketch_token TEXT DEFAULT '',
  snapshot_id TEXT DEFAULT '',
  starter_kit_order_code TEXT DEFAULT '',
  deal_token TEXT DEFAULT '',
  intent_tier TEXT DEFAULT 'P3_EXPLORING',
  outcome_status TEXT NOT NULL DEFAULT 'visited',
  deposit_vnd INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_attr_session
  ON funnel_attribution_ledger(funnel_session_id);

CREATE INDEX IF NOT EXISTS idx_attr_channel_outcome
  ON funnel_attribution_ledger(entry_channel, outcome_status);

CREATE INDEX IF NOT EXISTS idx_attr_article
  ON funnel_attribution_ledger(source_article_slug);

ALTER TABLE deal_rooms ADD COLUMN funnel_session_id TEXT DEFAULT '';
ALTER TABLE deal_rooms ADD COLUMN source_article_slug TEXT DEFAULT '';
ALTER TABLE deal_rooms ADD COLUMN starter_kit_order_code TEXT DEFAULT '';
ALTER TABLE deal_rooms ADD COLUMN starter_kit_credit_vnd INTEGER NOT NULL DEFAULT 0;
ALTER TABLE deal_rooms ADD COLUMN stakeholder_views INTEGER NOT NULL DEFAULT 0;
ALTER TABLE deal_rooms ADD COLUMN objection_reason TEXT DEFAULT '';
ALTER TABLE deal_rooms ADD COLUMN next_followup_at TEXT DEFAULT '';
ALTER TABLE deal_rooms ADD COLUMN radar_level TEXT DEFAULT 'L1';

ALTER TABLE demo_sketches ADD COLUMN funnel_session_id TEXT DEFAULT '';
ALTER TABLE demo_sketches ADD COLUMN source_audit_id TEXT DEFAULT '';
ALTER TABLE demo_sketches ADD COLUMN source_article_slug TEXT DEFAULT '';
ALTER TABLE demo_sketches ADD COLUMN preselected_features_json TEXT NOT NULL DEFAULT '[]';

ALTER TABLE core_cms_posts ADD COLUMN industry_slug TEXT DEFAULT '';
ALTER TABLE core_cms_posts ADD COLUMN funnel_stage TEXT DEFAULT 'tofu';
ALTER TABLE core_cms_posts ADD COLUMN answer_first_vi TEXT DEFAULT '';
ALTER TABLE core_cms_posts ADD COLUMN faq_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE core_cms_posts ADD COLUMN geo_score INTEGER NOT NULL DEFAULT 0;
