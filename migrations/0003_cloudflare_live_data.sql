-- Append-Only Cloudflare D1 Migration: Live Site CMS Configs, Submissions & App Records
-- Safe to run repeatedly (`CREATE TABLE IF NOT EXISTS` & `CREATE INDEX IF NOT EXISTS`).
-- Apply remotely with:
--   npx wrangler d1 migrations apply ytuongkh-lamwebap-db --remote

-- 1. Key-value structured configs stored durably in Cloudflare D1 (+ mirrored to Cloudflare KV for public reads)
-- Keys: 'site_settings', 'catalog', 'playbook', 'agency_commerce', 'admin_settings', 'core_bootstrap_meta'
CREATE TABLE IF NOT EXISTS cf_site_configs (
  config_key TEXT PRIMARY KEY NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

-- 2. Live client idea submissions on Cloudflare D1
CREATE TABLE IF NOT EXISTS cf_submissions (
  id TEXT PRIMARY KEY NOT NULL,
  request_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  brand_name TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cf_submissions_created
  ON cf_submissions (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cf_submissions_status
  ON cf_submissions (status, updated_at DESC);

-- 3. Live Agency, Demo, AI Run, Client Portal & Analytics records on Cloudflare D1
CREATE TABLE IF NOT EXISTS cf_app_records (
  collection_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT '',
  lookup_token TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (collection_name, record_id)
);

CREATE INDEX IF NOT EXISTS idx_cf_app_records_col_updated
  ON cf_app_records (collection_name, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_cf_app_records_col_token
  ON cf_app_records (collection_name, lookup_token);
