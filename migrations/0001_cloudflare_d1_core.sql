-- Cloudflare D1 Core Platform Schema (SQLite)
-- Apply locally:  npx wrangler d1 migrations apply ytuongkh-core-db --local
-- Apply remote:   npx wrangler d1 migrations apply ytuongkh-core-db --remote

CREATE TABLE IF NOT EXISTS core_cms_posts (
  id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Chung',
  cover_tone TEXT NOT NULL DEFAULT 'from-[#0B192C] to-[#1E3A5F]',
  read_minutes INTEGER NOT NULL DEFAULT 3,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  seo_tags_json TEXT NOT NULL DEFAULT '[]',
  author_name TEXT NOT NULL DEFAULT 'Duy Võ Studio',
  updated_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_core_cms_posts_status_updated
  ON core_cms_posts (status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_core_cms_posts_slug
  ON core_cms_posts (slug);

CREATE TABLE IF NOT EXISTS core_products (
  id TEXT PRIMARY KEY NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Dịch vụ',
  price_vnd INTEGER NOT NULL DEFAULT 0,
  compare_at_vnd INTEGER NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  variants_json TEXT NOT NULL DEFAULT '["Tiêu chuẩn"]',
  accent_tone TEXT NOT NULL DEFAULT '#0B192C',
  short_desc TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  featured INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_core_products_status_featured
  ON core_products (status, featured DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS core_orders (
  id TEXT PRIMARY KEY NOT NULL,
  order_code TEXT NOT NULL UNIQUE,
  member_uid TEXT NOT NULL DEFAULT '',
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  shipping_address TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL DEFAULT '[]',
  subtotal_vnd INTEGER NOT NULL DEFAULT 0,
  shipping_fee_vnd INTEGER NOT NULL DEFAULT 0,
  total_vnd INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'vietqr' CHECK (payment_method IN ('cod', 'vietqr', 'bank_transfer')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipping', 'completed', 'cancelled')),
  status_history_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_core_orders_member_created
  ON core_orders (member_uid, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_core_orders_status_created
  ON core_orders (status, created_at DESC);

CREATE TABLE IF NOT EXISTS member_workspaces (
  uid TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  preferred_theme TEXT NOT NULL DEFAULT 'light' CHECK (preferred_theme IN ('light', 'dark', 'brand')),
  wishlist_product_ids_json TEXT NOT NULL DEFAULT '[]',
  recently_viewed_ids_json TEXT NOT NULL DEFAULT '[]',
  saved_demo_templates_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS core_plugin_registry (
  registry_id TEXT PRIMARY KEY NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  plugins_json TEXT NOT NULL DEFAULT '[]',
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
