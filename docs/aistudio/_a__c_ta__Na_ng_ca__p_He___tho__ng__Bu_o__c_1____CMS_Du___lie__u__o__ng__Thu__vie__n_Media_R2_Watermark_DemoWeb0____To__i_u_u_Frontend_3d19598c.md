# Đặc tả Nâng cấp Hệ thống (Bước 1) — CMS Dữ liệu Động, Thư viện Media R2 Watermark `DemoWeb0đ` & Tối ưu Frontend

> **Dự án mục tiêu:** `ytuongkh.duyvo.win` (Cloudflare Workers + Static Assets + D1 `ytuongkh-lamwebap-db` + KV `ytuongkh-lamwebap-kv` + R2 `ytuongkh-lamwebap-r2` + Cloud Firestore + React 19 / Tailwind CSS 4)  
> **Mục tiêu bản nâng cấp:** Xây dựng hạ tầng **Single Source of Truth (SSOT)** cho chuỗi **60 bài viết (3 giai đoạn × 20 bài)** có dữ liệu đồng bộ 100% từ Backend, tích hợp **Thư viện Media Cloudflare R2 tự đóng dấu `"DemoWeb0đ"` + chống trùng lặp `SHA-256`**, bật **Drip Publishing tự động bằng Cron**, và **khắc phục 6 lỗi UX/UI** đã kiểm toán trên bản live.

---

## 1. Rào chắn Chống Phá vỡ Hệ thống (Anti-Regression Guardrails)

Khi triển khai bản nâng cấp này, **bắt buộc tuân thủ** các nguyên tắc sau:

1. **Bảo toàn toàn bộ hạ tầng & tính năng hiện hữu:**
   - Không đổi tên hoặc xóa các binding đang chạy trong `wrangler.jsonc`: `ASSETS`, `CORE_DB` (`ytuongkh-lamwebap-db`), `CORE_CACHE_KV` (`ytuongkh-lamwebap-kv`), `R2` (`ytuongkh-lamwebap-r2`).
   - Không xóa/sửa destructive 19 bảng D1 hiện tại, 18 collections Firestore, `firestore.rules`, hoặc 17 phân hệ trong `AdminPortal`.
   - Mọi thay đổi schema D1 phải viết **append-only** (tạo file migration mới `migrations/0003_cms_dynamic_and_r2_media.sql` đồng thời bổ sung khởi tạo idempotent trong `ensureD1Schema()` của `src/edge/cloudflareDb.ts`).
2. **Phân tách 100% Code Thuần (Deterministic — Zero LLM):**
   - Toàn bộ các cơ chế sau bắt buộc viết bằng **Code Thuần**, tuyệt đối không gọi Gemini API: bộ giải mã Dynamic Tokens & Embed Blocks (`cmsTokenResolver.ts`), bộ nén WebP + đóng dấu watermark `"DemoWeb0đ"` (`watermarkProcessor.ts`), kiểm định trùng lặp `SHA-256`, upload/phát ảnh R2, Drip Publishing Cron, và đồng bộ `/sitemap.xml`.
3. **Bảo mật Edge & SEO First-Byte:**
   - Mọi endpoint ghi/xóa CMS, Biến toàn cục và Media R2 bắt buộc đi qua middleware xác thực **Admin Bearer** (`verifyAdminAuth` trong `src/edge/security.ts`).
   - Toàn bộ giá trị động giải mã ra HTML/Markdown phải được escape an toàn chống XSS (`escapeHtmlAttr`, `safeJsonLdStringify`), và ảnh upload phải kiểm định **Magic-Byte thực tế** (`WebP`, `PNG`, `JPEG`) trước khi ghi vào R2.

---

## 2. Kiến trúc Cơ sở Dữ liệu D1 (Append-Only Migration)

Tạo tệp `migrations/0003_cms_dynamic_and_r2_media.sql` và đồng bộ hàm khởi tạo idempotent trong `src/edge/cloudflareDb.ts`:

### 2.1. Mở rộng bảng `core_cms_posts`
Thêm các cột phục vụ chuỗi 60 bài viết (3 giai đoạn), điều hướng liên kết chéo, SEO FAQ, ảnh đại diện R2 và lịch xuất bản tự động:

```sql
-- Mở rộng bảng core_cms_posts (chạy an toàn khi cột chưa tồn tại trong ensureD1Schema)
ALTER TABLE core_cms_posts ADD COLUMN phase INTEGER DEFAULT 1;                -- 1, 2, hoặc 3
ALTER TABLE core_cms_posts ADD COLUMN series_order INTEGER DEFAULT 0;         -- Thứ tự 1..60
ALTER TABLE core_cms_posts ADD COLUMN topic_cluster TEXT DEFAULT '';          -- Nhóm ngành/chủ đề (vd: edtech, spa, ecommerce, edge-tech)
ALTER TABLE core_cms_posts ADD COLUMN prev_slug TEXT DEFAULT '';              -- Slug bài trước trong lộ trình
ALTER TABLE core_cms_posts ADD COLUMN next_slug TEXT DEFAULT '';              -- Slug bài tiếp theo trong lộ trình
ALTER TABLE core_cms_posts ADD COLUMN related_slugs_json TEXT DEFAULT '[]';   -- JSON mảng slug liên kết chéo giữa 3 giai đoạn
ALTER TABLE core_cms_posts ADD COLUMN cta_preset TEXT DEFAULT '';             -- Preset form 3 bước (vd: spa, ecommerce, edtech, travel, corporate, upgrade)
ALTER TABLE core_cms_posts ADD COLUMN cover_media_key TEXT DEFAULT '';        -- R2 key ảnh đại diện độc nhất (cms/p1/bai-01/cover.webp)
ALTER TABLE core_cms_posts ADD COLUMN faq_json TEXT DEFAULT '[]';             -- JSON [{q, a}] sinh FAQPage JSON-LD
ALTER TABLE core_cms_posts ADD COLUMN tokens_used_json TEXT DEFAULT '[]';     -- JSON danh sách token/block đã dùng để thống kê & kiểm định
ALTER TABLE core_cms_posts ADD COLUMN scheduled_at TEXT DEFAULT NULL;         -- ISO UTC cho Drip Publishing (status = 'scheduled')
ALTER TABLE core_cms_posts ADD COLUMN reading_minutes INTEGER DEFAULT 5;      -- Thời gian đọc ước tính
ALTER TABLE core_cms_posts ADD COLUMN lang TEXT DEFAULT 'vi';                 -- 'vi' | 'en'

CREATE INDEX IF NOT EXISTS idx_cms_posts_phase_order ON core_cms_posts (phase, series_order);
CREATE INDEX IF NOT EXISTS idx_cms_posts_scheduled ON core_cms_posts (status, scheduled_at);
```

### 2.2. Tạo bảng `core_cms_media` (Thư viện Media R2 chống trùng lặp)
Quản lý tập trung 180–240 ảnh độc nhất của 60 bài viết trên R2 `ytuongkh-lamwebap-r2`:

```sql
CREATE TABLE IF NOT EXISTS core_cms_media (
  id TEXT PRIMARY KEY,
  r2_key TEXT NOT NULL UNIQUE,                    -- Chuẩn: cms/p{1|2|3}/{post_slug}/{cover|fig-01|fig-02|fig-03}.webp
  post_slug TEXT NOT NULL DEFAULT '',             -- Gắn với bài viết nào (rỗng nếu là ảnh dùng chung)
  phase INTEGER DEFAULT 0,                        -- 1, 2, 3 hoặc 0 (dùng chung)
  role TEXT NOT NULL DEFAULT 'inline',            -- 'cover' | 'inline_1' | 'inline_2' | 'inline_3' | 'shared'
  sha256_hash TEXT NOT NULL UNIQUE,               -- Chống upload trùng lặp tuyệt đối trên toàn thư viện
  mime_type TEXT NOT NULL DEFAULT 'image/webp',
  width INTEGER DEFAULT 0,
  height INTEGER DEFAULT 0,
  size_bytes INTEGER DEFAULT 0,
  alt_text TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  watermarked INTEGER NOT NULL DEFAULT 1,         -- 1 = Đã đóng dấu DemoWeb0đ
  watermark_label TEXT NOT NULL DEFAULT 'DemoWeb0đ',
  version_ts INTEGER NOT NULL DEFAULT 0,          -- Dùng để bust cache khi thay ảnh cùng r2_key (?v=...)
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cms_media_post ON core_cms_media (post_slug, role);
CREATE INDEX IF NOT EXISTS idx_cms_media_phase ON core_cms_media (phase);
```

### 2.3. Tạo bảng `core_global_variables` (Biến Toàn cục SSOT)
Nơi quản trị tập trung mọi thông số dùng chung trên 60 bài viết và toàn website:

```sql
CREATE TABLE IF NOT EXISTS core_global_variables (
  var_key TEXT PRIMARY KEY,                       -- Ví dụ: demo_cost, demo_time, lcp_speed, uptime, starter_price_range
  label TEXT NOT NULL,                            -- Nhãn dễ hiểu cho Admin
  category TEXT NOT NULL DEFAULT 'general',       -- 'pricing' | 'stats' | 'promo' | 'brand' | 'contact'
  value_vi TEXT NOT NULL DEFAULT '',
  value_en TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by TEXT NOT NULL DEFAULT 'system'
);
```

**Dữ liệu Seed mặc định cho `core_global_variables` (chạy idempotent `INSERT OR IGNORE`):**

| `var_key` | `category` | `label` | `value_vi` (mặc định) | `value_en` (mặc định) |
| :--- | :--- | :--- | :--- | :--- |
| `brand_name` | `brand` | Tên thương hiệu Watermark | `DemoWeb0đ` | `DemoWeb0đ` |
| `site_domain` | `brand` | Tên miền chính | `ytuongkh.duyvo.win` | `ytuongkh.duyvo.win` |
| `demo_cost` | `pricing` | Chi phí làm Demo ban đầu | `0đ` | `$0` |
| `demo_time` | `stats` | Thời gian nhận bản Demo | `24–48 giờ` | `24–48 hours` |
| `process_stages` | `stats` | Số giai đoạn quy trình | `6 giai đoạn` | `6 stages` |
| `uptime_sla` | `stats` | Cam kết ổn định hạ tầng | `99.9%` | `99.9%` |
| `lcp_new` | `stats` | Tốc độ tải bản Fullstack mới | `0.7s LCP` | `0.7s LCP` |
| `lcp_old` | `stats` | Tốc độ trung bình web cũ | `5.4s` | `5.4s` |
| `mobile_score` | `stats` | Điểm tối ưu Mobile | `98/100 Mobile` | `98/100 Mobile` |
| `starter_price` | `pricing` | Khung giá gói phổ biến | `7.5 – 13.5 triệu VNĐ` | `$300 – $550` |
| `promo_current` | `promo` | Ưu đãi đang áp dụng | `Miễn phí 100% bản Demo chạy thật 24–48h` | `100% Free Live Demo in 24–48h` |

---

## 3. Hệ thống Dynamic Tokens & Embed Blocks (`src/edge/cmsTokenResolver.ts`)

Tạo module code thuần `src/edge/cmsTokenResolver.ts` (dùng chung ở Edge Router và Frontend) để giải mã toàn bộ nội dung bài viết theo thời gian thực từ nguồn dữ liệu gốc (SSOT).

### 3.1. Từ điển Inline Tokens (`{{...}}`)

| Cú pháp Token | Nguồn dữ liệu thực tế | Ví dụ kết quả hiển thị |
| :--- | :--- | :--- |
| `{{var.<var_key>}}` | D1 `core_global_variables` (cache KV `core:v1:global-vars`) | `{{var.demo_time}}` → `24–48 giờ` |
| `{{pkg.<sku_or_slug>.name}}` | D1 `core_products` / `packages_promo` | `Gói Webapp Doanh nghiệp` |
| `{{pkg.<sku_or_slug>.price}}` | D1 `core_products` (`price_vnd` định dạng chuẩn VNĐ) | `9.500.000đ` |
| `{{project.<slug>.name}}` | `portfolioProjects` (đồng bộ KV `core:v1:portfolio-snapshot`) | `Trung Tâm Dạy Thêm Nhân Trí` |
| `{{project.<slug>.url}}` | `portfolioProjects` | `https://daythemnhantri.com` |
| `{{project.<slug>.category}}` | `portfolioProjects` | `Giáo dục & Cổng học vụ CMS` |
| `{{project.count}}` | Tổng số dự án `published` trong `portfolioProjects` | `3+ sản phẩm thực tế` |

### 3.2. Từ điển Dynamic Embed Blocks (`[block:...]` & `[img:r2 ...]`)

Các khối động được viết trên 1 dòng riêng trong Markdown của bài viết, API trả về kèm payload `resolvedBlocks` đã nạp sẵn dữ liệu mới nhất để Frontend render component tương tác tương ứng:

| Cú pháp Block | Thành phần Frontend tái sử dụng | Hành vi đồng bộ động |
| :--- | :--- | :--- |
| `[block:pricing-cards category="all\|ecommerce\|service\|edtech"]` | Thẻ gói dịch vụ từ `packages_promo` / `core_products` | Tự cập nhật khi Admin đổi giá, mô tả gói hoặc ưu đãi |
| `[block:portfolio-showcase id="daythemnhantri\|langthangboston\|toankhaisang\|all"]` | Card dự án từ `CompletedProjectsSection` | Tự cập nhật ảnh, 3 tính năng nổi bật, nút *Xem & Phân tích* và *Làm tương tự* |
| `[block:live-preview id="<slug>" device="desktop\|mobile"]` | Khung mô phỏng đa thiết bị (`CompletedProjectPreviewModal` bản inline) | Cho phép khách trải nghiệm trực tiếp website thật ngay giữa bài viết |
| `[block:before-after]` | Thanh kéo so sánh Website cũ (`5.4s`) vs Fullstack mới (`0.7s LCP`) | Đồng bộ thông số từ `core_global_variables` |
| `[block:iceberg-3-7]` | Sơ đồ Tảng băng 3/10 – 7/10 tương tác | Tái sử dụng `IcebergArchitectureSection` phiên bản gọn |
| `[block:roadmap-6-steps]` | Quy trình 6 giai đoạn từ `playbook` | Tự cập nhật nếu Admin sửa nội dung quy trình |
| `[block:cta-form preset="<type>" title="..." subtitle="..."]` | Banner CTA chuyển đổi | Bấm vào sẽ điều hướng tới `/?preset=<type>&ref=<post_slug>#intake-form` và tự điền sẵn loại hình web |
| `[img:r2 key="cms/p1/bai-01/fig-01.webp" alt="..." caption="..."]` | Component `<CmsR2Figure />` | Tra cứu `core_cms_media` theo `r2_key`, tự gắn `/api/files/<r2_key>?v=<version_ts>`, `width`, `height`, `loading="lazy"`, `decoding="async"` chống nhảy khung CLS |

### 3.3. Quy tắc Xử lý Dự phòng & Xóa Cache Tự động
- **An toàn hiển thị (Zero Broken Token):** Nếu một token trỏ tới khóa/gói/dự án đã bị xóa, ở chế độ khách (`public`) bộ Resolver tự ẩn block hoặc thay bằng chuỗi dự phòng sạch (tuyệt đối không để lộ `{{...}}` hay `[block:...]`). Ở chế độ `Admin Preview`, hiển thị khung cảnh báo màu vàng nêu rõ tên token thiếu để Admin xử lý.
- **Đồng bộ Portfolio vào KV:** Mỗi khi Admin lưu `portfolioProjects` trong `AdminPortfolioProjectsTab`, gọi bổ sung `POST /api/core/portfolio-snapshot/sync` để lưu bản chụp nhẹ JSON vào KV `core:v1:portfolio-snapshot`, giúp Worker giải mã `{{project.*}}` và `[block:portfolio-showcase]` ở độ trễ dưới 5ms.
- **Tự động xóa/làm mới Cache KV:** Mọi thao tác `POST/PUT/PATCH/DELETE` vào `/api/core/cms`, `/api/core/products`, `/api/core/variables`, `/api/core/media`, hoặc `/api/core/portfolio-snapshot/sync` phải gọi `invalidateCoreCaches(env)` để cập nhật ngay `core:v1:public-feed` và `core:v1:global-vars`.

---

## 4. Pipeline Thư viện Media R2 & Tự đóng dấu Watermark `DemoWeb0đ`

### 4.1. Bộ xử lý Ảnh & Watermark Code Thuần (`src/utils/watermarkProcessor.ts`)
Chạy trực tiếp trên trình duyệt Admin trước khi upload lên R2 (không tốn CPU Worker, không phụ thuộc thư viện nặng phía server):

1. **Chuẩn hóa kích thước theo vai trò (`role`):**
   - `cover`: Crop/scale thông minh về đúng **`1200×630`** (tỷ lệ 16:9 chuẩn OpenGraph Facebook/Zalo).
   - `inline_1` / `inline_2` / `inline_3`: Thu gọn chiều rộng tối đa **`1280px`**, giữ nguyên tỷ lệ ảnh gốc.
2. **Đóng dấu Logo / Watermark `"DemoWeb0đ"` sắc nét 100% tiếng Việt:**
   - **Tự nhận diện độ sáng vùng góc (Adaptive Luminance):** Đọc pixel vùng góc dưới bên phải để tính độ sáng trung bình `L`. Nếu nền tối (`L < 128`), vẽ nền pill tối trong suốt nhẹ + chữ trắng + điểm nhấn đỏ `#EF4444`; nếu nền sáng (`L >= 128`), vẽ nền pill trắng mờ + chữ đậm `#0F172A` + điểm nhấn đỏ `#DC2626`.
   - **Thiết kế Watermark nhất quán:**
     - Góc dưới phải (cách mép `20px`): Pill bo tròn bán trong suốt (`opacity 0.85`), icon chấm/khiên nhỏ màu đỏ + dòng chữ **`DemoWeb0đ`** (in đậm, font hệ thống chuẩn dấu tiếng Việt `đ`) + dòng phụ mảnh `ytuongkh.duyvo.win`.
     - Dấu chìm chống sao chép nhẹ (tùy chọn bật/tắt): 1 lớp chữ chìm `DemoWeb0đ` độ mờ `0.06` ở vùng giữa cho ảnh infographic/sơ đồ kỹ thuật.
   - **Xuất định dạng tối ưu:** Xuất `canvas.toBlob(..., 'image/webp', 0.85)` (fallback `image/jpeg` nếu trình duyệt không hỗ trợ WebP), giới hạn dung lượng sau nén `<= 500KB`.
3. **Tính mã băm chống trùng lặp (`SHA-256`):**
   - Tính `sha256_hash` trên **ảnh gốc trước khi đóng watermark** (hoặc ảnh sau chuẩn hóa) bằng `crypto.subtle.digest('SHA-256', buffer)` và gửi kèm trong `FormData` lên backend. Server cũng tự tính lại `SHA-256` của payload nhận được để xác thực kép.

### 4.2. Quy ước Đường dẫn & API Quản lý Media R2 (`src/edge/cmsMediaEngine.ts` + `router.ts`)

- **Quy ước key R2 bắt buộc:** `cms/p{phase}/{post_slug}/{role}.webp` (ví dụ: `cms/p1/tai-sao-web-cu-cham/cover.webp`, `cms/p1/tai-sao-web-cu-cham/fig-01.webp`).
- **Các endpoint mới trong `src/edge/router.ts`:**

| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/core/variables` | Public GET | Trả toàn bộ Biến Toàn cục từ KV/D1 kèm bộ đếm số bài đang sử dụng (nếu là Admin) |
| `PUT` | `/api/core/variables` | Admin Bearer | Cập nhật hàng loạt hoặc từng biến trong `core_global_variables` + xóa cache KV |
| `POST` | `/api/core/portfolio-snapshot/sync` | Admin Bearer | Đồng bộ danh sách `portfolioProjects` vào KV `core:v1:portfolio-snapshot` cho CMS Resolver |
| `GET` | `/api/core/media` | Admin Bearer | Liệt kê ảnh trong `core_cms_media` (lọc theo `phase`, `post_slug`, `role`, tìm theo `alt_text`) |
| `POST` | `/api/core/media/upload` | Admin Bearer | Kiểm tra Magic-Byte (`WebP/PNG/JPEG`, `<= 2MB`), kiểm tra trùng `sha256_hash` (trả `409 Conflict` nếu trùng), ghi R2 & lưu `core_cms_media` |
| `PUT` | `/api/core/media/:id/replace` | Admin Bearer | Thay thế file ảnh mới vào đúng `r2_key` cũ, tăng `version_ts`, cập nhật `sha256_hash`, giúp toàn bộ bài viết đang dùng ảnh đó tự đổi theo |
| `DELETE` | `/api/core/media/:id` | Admin Bearer | Xóa ảnh khỏi R2 và D1 (trả cảnh báo nếu đang được dùng làm `cover_media_key` hoặc trong nội dung bài `published`) |
| `POST` | `/api/core/cms/batch-import` | Admin Bearer | Nhập hàng loạt bài viết dạng JSON (20 bài/đợt cho Bước 3), tự động trích `tokens_used_json`, validate slug & trả báo cáo chi tiết |
| `POST` | `/api/core/cms/audit-integrity` | Admin Bearer | Kiểm định Code Thuần toàn bộ 60 bài: phát hiện token lỗi, ảnh thiếu (`< 1 cover` hoặc `< 2 inline`), ảnh trùng, hoặc `prev_slug`/`next_slug` bị gãy |

- **Mở rộng `GET /api/files/*`:** Cho phép phát an toàn các tệp dưới tiền tố `cms/` từ R2 `ytuongkh-lamwebap-r2` với header `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff` và `ETag`.

---

## 5. Nâng cấp Giao diện Quản trị (`AdminPortal`) & Drip Publishing Cron

### 5.1. Mở rộng Tab `core_hub` trong `AdminPortal`
Bổ sung 3 phân khu trực quan trong `AdminCoreHubTab`:
1. **Phân khu "Biến Toàn cục (SSOT)":**
   - Bảng chỉnh sửa nhanh các biến theo nhóm (`Giá & Gói`, `Chỉ số cam kết`, `Ưu đãi`, `Thương hiệu`).
   - Hiển thị huy hiệu **"Đang hiển thị ở X bài viết"** cạnh mỗi biến và nút **"Lưu & Đồng bộ Toàn trang"**.
2. **Phân khu "Thư viện Media R2 (`DemoWeb0đ`)":**
   - Khu vực kéo-thả nhiều ảnh cùng lúc, chọn `Giai đoạn`, `Bài viết`, `Vai trò (Cover / Ảnh nội dung 1–3)`.
   - Xem trước ảnh đã gắn watermark `"DemoWeb0đ"` và dung lượng WebP ngay trước khi nhấn tải lên.
   - Nút **"Copy Shortcode `[img:r2 ...]`"** và nút **"Thay ảnh tại chỗ"** (giữ nguyên `r2_key`).
   - Bộ lọc nhanh *"Bài chưa đủ 1 Cover + 2–3 ảnh"* để kiểm soát tiến độ 180–240 ảnh.
3. **Phân khu "Chuỗi 60 Bài viết & Import Hàng loạt":**
   - Bộ lọc theo `Giai đoạn 1 / 2 / 3`, `Topic Cluster`, và `Trạng thái (draft / scheduled / published)`.
   - Trong trình soạn thảo bài viết: thêm **Thanh chèn nhanh Token / Block / Ảnh R2**, ô cấu hình `prev_slug`, `next_slug`, `cta_preset`, `scheduled_at`, trình soạn `FAQ (Q&A)`, và chế độ **Xem trước đã giải mã dữ liệu động**.
   - Nút **"Import JSON theo đợt (20 bài)"** và nút **"Kiểm định toàn bộ bài viết (0 lỗi token / 0 ảnh trùng)"**.

### 5.2. Kích hoạt Drip Publishing tự động bằng Cron có sẵn (`0 1 * * *`)
Trong `handleScheduledCron()` của `src/worker/index.ts`, bổ sung tác vụ thứ 4 chạy độc lập (bọc `try/catch` không chặn 3 tác vụ cũ):
- Quét bảng `core_cms_posts` tìm các bài có `status = 'scheduled'` và `scheduled_at <= datetime('now')`.
- Cập nhật `status = 'published'`, `published_at = COALESCE(published_at, CURRENT_TIMESTAMP)`.
- Nếu có ít nhất 1 bài được xuất bản, tự động làm mới KV `core:v1:public-feed`. Vì `/sitemap.xml` đọc các bài `published` từ D1, các bài mới sẽ tự động xuất hiện trong Sitemap ngay lập tức.

---

## 6. Nâng cấp Trang Đọc bài viết & Khắc phục 6 Lỗi UX/UI Frontend

### 6.1. Trang Chi tiết Bài viết & Context-Aware CTA Pre-fill
- **Định tuyến bài viết chuẩn SEO:** Hỗ trợ `/bai-viet/:slug` (và giữ tương thích `/core/*`), bơm First-Byte trong `HTMLRewriter`: `<title>`, `description`, `canonical`, `og:image` trỏ thẳng về `/api/files/<cover_media_key>`, cùng JSON-LD kép **`Article` + `FAQPage`**.
- **Trải nghiệm đọc giữ chân khách hàng:**
  - Thanh Breadcrumb thể hiện vị trí trong lộ trình (`Kiến thức → Giai đoạn X → Bài Y/60`).
  - Mục lục tự động (Table of Contents) sinh từ H2/H3.
  - Render đầy đủ các Dynamic Embed Blocks (`[block:live-preview]`, `[block:before-after]`, `[block:iceberg-3-7]`, `[block:pricing-cards]`, `[block:cta-form]`).
  - Cuối bài hiển thị khối **Câu hỏi thường gặp (FAQ)**, thanh điều hướng **Bài trước / Bài tiếp theo trong lộ trình (`prev_slug` / `next_slug`)**, và 2–3 **Bài liên quan ở giai đoạn kế tiếp**.
- **Cơ chế Pre-fill Form 3 bước theo ngữ cảnh (`/?preset=<type>&ref=<slug>`):**
  - Khi người dùng bấm nút CTA trong bất kỳ bài viết nào, `App.tsx` đọc query `preset` và `ref`, tự động chọn sẵn loại hình website tương ứng trong `Step1BasicInfo` (như `ecommerce`, `spa`, `edtech`, `travel`, `corporate`, `upgrade`), ghi nhận nguồn `ref` vào metadata hồ sơ, và cuộn mượt xuống Form 3 bước.

### 6.2. Khắc phục 6 Lỗi UX/UI đã kiểm toán trên bản live `ytuongkh.duyvo.win`

| # | Lỗi phát hiện trên bản live | Yêu cầu chỉnh sửa cụ thể trong mã nguồn |
| :--- | :--- | :--- |
| **1** | **Widget 4 mùa đè dòng bản quyền ở Footer** (`© 2026...` góc dưới trái) | Thêm padding đáy an toàn cho `Footer.tsx` (`pb-24 sm:pb-20`) hoặc dùng `IntersectionObserver` tự động thu gọn/dịch chuyển `SeasonalThemeControl` khi Footer lọt vào vùng nhìn thấy. |
| **2** | **Đánh số mục bị trùng ở Bước 3 Form** (Badge `02` nhưng tiêu đề ghi `01. Ghi chú tự do...`, Badge `03` ghi `02. Xem lại nhanh...`) | Sửa lại chuỗi tiêu đề trong `Step3ReviewConfirm.tsx` (và `src/i18n/translations.ts`) để khớp chính xác `02. Ghi chú tự do & Yêu cầu đặc biệt` và `03. Xem lại nhanh thông tin yêu cầu`. |
| **3** | **Mô tả phụ Bước 1 mâu thuẫn với thanh tiến độ** (Tab ghi *"Liên hệ & mục tiêu"* trong khi thanh dưới ghi *"Chưa cần nhập SĐT hay Email"*) | Đổi mô tả phụ tab `01 Bước 1 · Cơ bản` thành **`Loại hình & mục tiêu`** (bản EN: `Type & Goals`) cho đồng nhất với việc thu thập thông tin liên hệ ở Bước 3. |
| **4** | **Cắt chữ (`...`) & rớt dòng quá hẹp ở nhiều thẻ** (chế độ *Sơ đồ tư duy* rớt 5 dòng, nhãn dự án 3, nút tầng Tảng băng 3/7, chip màu, thẻ mùa) | Trong `WebsiteTypeVisualSelector.tsx`, chuyển bố cục card Sơ đồ tư duy sang flex gọn hơn (ảnh thumbnail `w-14 h-14` hoặc đặt phía trên trên màn hình nhỏ), dùng `line-clamp-2` có `title` tooltip thay vì ép cột quá hẹp; tăng độ rộng / `whitespace-normal` hợp lý cho nhãn thẻ dự án, 7 nút tầng Tảng băng và chip màu. |
| **5** | **Lưới 3 cột bị lẻ 1 thẻ ở hàng cuối (Orphan card)** ở 7 loại hình web (Thẻ ảnh) và 7 phong cách giao diện | Chuyển container hàng cuối sang flex-wrap căn giữa hoặc dùng grid linh hoạt (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` kèm căn giữa mục lẻ trên desktop, hoặc bổ sung lựa chọn thứ 8 *"Tư vấn thiết kế riêng"* để tròn 8 thẻ `4×2` / `2×4`). |
| **6** | **Liên kết điều hướng Header và Footer chưa đồng bộ** | Đồng bộ danh sách link giữa `Header.tsx` và `Footer.tsx` để cùng chứa các mục cốt lõi: `Gửi ý tưởng`, `Dự án đã làm`, `3 Giải pháp`, `Kiến thức (60 bài)`, `Mẫu Demo`, `Quy trình`, `Giải đáp`. |

---

## 7. Checklist Kiểm thử & Nghiệm thu Bước 1

Trước khi chuyển sang Bước 2 (lập Ma trận 60 bài) và Bước 3 (sản xuất nội dung & nạp 180–240 ảnh lên R2), xác nhận đạt 100% các mục sau:

1. **Kiểm định Build & Cloudflare:**
   - `npm run lint` (`tsc --noEmit`) trả về 0 lỗi.
   - `npm run build` và `npm run cf:check` (`wrangler deploy --dry-run`) thành công.
   - Áp dụng migration thành công: `npx wrangler d1 migrations apply ytuongkh-lamwebap-db --remote`.
2. **Kiểm định Dữ liệu Động (SSOT):**
   - Tạo 2 bài viết nháp cùng dùng `{{var.starter_price}}` và `[block:portfolio-showcase id="daythemnhantri"]`.
   - Đổi `starter_price` trong *Biến Toàn cục* → tải lại 2 bài viết, xác nhận cả 2 tự đổi giá mới ngay lập tức (kể cả khi xem nguồn HTML First-Byte).
3. **Kiểm định Media R2 & Watermark `DemoWeb0đ`:**
   - Upload 1 ảnh nền sáng và 1 ảnh nền tối qua *Thư viện Media R2* → kiểm tra ảnh trả về từ `/api/files/cms/...` có định dạng WebP, hiển thị rõ watermark `"DemoWeb0đ"` đúng dấu tiếng Việt.
   - Thử upload lại chính ảnh đó cho bài khác → xác nhận hệ thống chặn và báo lỗi `409 Conflict` (chống trùng lặp hoạt động).
   - Dùng tính năng *Thay ảnh tại chỗ* → kiểm tra bài viết tự hiển thị ảnh mới không cần sửa nội dung bài.
4. **Kiểm định Drip Publishing & UI Fixes:**
   - Tạo 1 bài `scheduled` với thời gian trong quá khứ, kích hoạt Cron test → bài tự chuyển sang `published` và xuất hiện trong `/sitemap.xml`.
   - Kiểm tra trực quan trên Desktop & Mobile: Footer không còn bị widget 4 mùa che, đánh số Bước 3 chính xác, bấm CTA từ bài viết có `?preset=spa` tự chọn đúng loại hình ở Bước 1.
