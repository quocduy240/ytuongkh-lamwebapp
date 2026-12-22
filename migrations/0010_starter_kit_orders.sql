CREATE TABLE IF NOT EXISTS starter_kit_orders (
  id TEXT PRIMARY KEY NOT NULL,
  order_code TEXT NOT NULL UNIQUE,
  download_token TEXT NOT NULL UNIQUE,
  brand_name TEXT NOT NULL,
  industry_slug TEXT NOT NULL,
  theme_id TEXT NOT NULL DEFAULT 'minimal_modern',
  customer_email TEXT NOT NULL DEFAULT '',
  customer_phone TEXT NOT NULL DEFAULT '',
  payment_provider TEXT NOT NULL DEFAULT 'stripe',
  provider_session_id TEXT NOT NULL DEFAULT '',
  amount_cents INTEGER NOT NULL DEFAULT 1000,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'refunded', 'expired')),
  snapshot_json TEXT NOT NULL,
  packaging_config_json TEXT NOT NULL DEFAULT '{}',
  download_count INTEGER NOT NULL DEFAULT 0,
  max_downloads INTEGER NOT NULL DEFAULT 5,
  expires_at TEXT NOT NULL,
  paid_at TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_starter_kit_token ON starter_kit_orders (download_token);
CREATE INDEX IF NOT EXISTS idx_starter_kit_session ON starter_kit_orders (provider_session_id);
CREATE INDEX IF NOT EXISTS idx_starter_kit_status ON starter_kit_orders (status, created_at DESC);
