-- Append-Only Migration 0004: Dynamic CMS (60-Article Series), Global SSOT Variables & R2 Media Library (DemoWeb0đ)
-- Safe for Cloudflare D1 production (`ytuongkh-lamwebap-db`) and local SQLite dev.

-- 1. Extend core_cms_posts with 3-phase series metadata, cross-links, CTA preset, R2 cover, FAQ JSON-LD & Drip Publishing
ALTER TABLE core_cms_posts ADD COLUMN phase INTEGER DEFAULT 1;
ALTER TABLE core_cms_posts ADD COLUMN series_order INTEGER DEFAULT 0;
ALTER TABLE core_cms_posts ADD COLUMN topic_cluster TEXT DEFAULT '';
ALTER TABLE core_cms_posts ADD COLUMN prev_slug TEXT DEFAULT '';
ALTER TABLE core_cms_posts ADD COLUMN next_slug TEXT DEFAULT '';
ALTER TABLE core_cms_posts ADD COLUMN related_slugs_json TEXT DEFAULT '[]';
ALTER TABLE core_cms_posts ADD COLUMN cta_preset TEXT DEFAULT '';
ALTER TABLE core_cms_posts ADD COLUMN cover_media_key TEXT DEFAULT '';
ALTER TABLE core_cms_posts ADD COLUMN faq_json TEXT DEFAULT '[]';
ALTER TABLE core_cms_posts ADD COLUMN tokens_used_json TEXT DEFAULT '[]';
ALTER TABLE core_cms_posts ADD COLUMN scheduled_at TEXT DEFAULT NULL;
ALTER TABLE core_cms_posts ADD COLUMN published_at TEXT DEFAULT NULL;
ALTER TABLE core_cms_posts ADD COLUMN reading_minutes INTEGER DEFAULT 5;
ALTER TABLE core_cms_posts ADD COLUMN lang TEXT DEFAULT 'vi';

CREATE INDEX IF NOT EXISTS idx_cms_posts_phase_order ON core_cms_posts (phase, series_order);
CREATE INDEX IF NOT EXISTS idx_cms_posts_scheduled ON core_cms_posts (status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_cms_posts_slug ON core_cms_posts (slug);

-- 2. Deduplicated Cloudflare R2 Media Library (SHA-256 unique + DemoWeb0đ watermark metadata)
CREATE TABLE IF NOT EXISTS core_cms_media (
  id TEXT PRIMARY KEY,
  r2_key TEXT NOT NULL UNIQUE,
  post_slug TEXT NOT NULL DEFAULT '',
  phase INTEGER DEFAULT 0,
  role TEXT NOT NULL DEFAULT 'inline_1',
  sha256_hash TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL DEFAULT 'image/webp',
  width INTEGER DEFAULT 0,
  height INTEGER DEFAULT 0,
  size_bytes INTEGER DEFAULT 0,
  alt_text TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  watermarked INTEGER NOT NULL DEFAULT 1,
  watermark_label TEXT NOT NULL DEFAULT 'DemoWeb0đ',
  version_ts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cms_media_post ON core_cms_media (post_slug, role);
CREATE INDEX IF NOT EXISTS idx_cms_media_phase ON core_cms_media (phase);

-- 3. Global Single-Source-of-Truth (SSOT) Variables synced across all 60 articles & Frontend
CREATE TABLE IF NOT EXISTS core_global_variables (
  var_key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  value_vi TEXT NOT NULL DEFAULT '',
  value_en TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by TEXT NOT NULL DEFAULT 'system'
);

INSERT OR IGNORE INTO core_global_variables (var_key, category, label, value_vi, value_en, description, updated_by) VALUES
  ('brand_name', 'brand', 'Tên thương hiệu Watermark', 'DemoWeb0đ', 'DemoWeb0đ', 'Thương hiệu hiển thị trên dấu ảnh R2 và nội dung chuỗi bài viết.', 'system'),
  ('site_domain', 'brand', 'Tên miền chính', 'ytuongkh.duyvo.win', 'ytuongkh.duyvo.win', 'Tên miền gốc dùng cho canonical và watermark.', 'system'),
  ('demo_cost', 'pricing', 'Chi phí làm Demo ban đầu', '0đ', '$0', 'Chi phí dựng bản Demo tương tác ban đầu cho khách xem trước.', 'system'),
  ('demo_time', 'stats', 'Thời gian nhận bản Demo', '24–48 giờ', '24–48 hours', 'Thời gian cam kết gửi bản Demo chạy thật qua Zalo.', 'system'),
  ('process_stages', 'stats', 'Số giai đoạn quy trình', '6 giai đoạn', '6 stages', 'Quy trình chuẩn hóa từ tiếp nhận ý tưởng đến bảo trì dài lâu.', 'system'),
  ('uptime_sla', 'stats', 'Cam kết ổn định hạ tầng', '99.9%', '99.9%', 'Tỷ lệ hoạt động ổn định trên mạng biên Cloudflare Edge.', 'system'),
  ('lcp_new', 'stats', 'Tốc độ tải bản Fullstack mới', '0.7s LCP', '0.7s LCP', 'Thời gian hiển thị nội dung chính trên di động bản nâng cấp.', 'system'),
  ('lcp_old', 'stats', 'Tốc độ trung bình web cũ', '5.4s', '5.4s', 'Thời gian tải trung bình của website cũ trước khi tối ưu.', 'system'),
  ('mobile_score', 'stats', 'Điểm tối ưu Mobile', '98/100 Mobile', '98/100 Mobile', 'Điểm hiệu năng PageSpeed trung bình trên điện thoại.', 'system'),
  ('starter_price', 'pricing', 'Khung giá gói phổ biến', '7.5 – 13.5 triệu VNĐ', '$300 – $550', 'Khung đầu tư phổ biến cho giải pháp website Fullstack hoàn chỉnh.', 'system'),
  ('promo_current', 'promo', 'Ưu đãi đang áp dụng', 'Miễn phí 100% bản Demo chạy thật 24–48h', '100% Free Live Demo in 24–48h', 'Thông điệp ưu đãi đồng bộ toàn bộ bài viết và banner CTA.', 'system');
