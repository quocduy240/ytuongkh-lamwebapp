# Tài liệu Kiến trúc Kỹ thuật — `ytuongkh.duyvo.win`

> **Tài liệu được kiểm toán trực tiếp từ mã nguồn thực tế** (không suy diễn tính năng chưa triển khai).

---

# 1. Tổng quan & Mục tiêu Dự án

- **Tên dự án:** `ytuongkh.duyvo.win` (tên Worker trong `wrangler.jsonc`: `ytuongkh-duyvo-win`; tài nguyên hạ tầng Cloudflare khởi tạo sẵn: `ytuongkh-lamwebap`).
- **Mục tiêu cốt lõi:**
  - Cung cấp cổng tiếp nhận ý tưởng thiết kế Website/WebApp song ngữ (Việt/Anh) chuẩn responsive đa thiết bị gồm 3 bước (`Step1BasicInfo` kèm bộ chọn loại hình trực quan **Visual Mindmap / Visual Cards** `WebsiteTypeVisualSelector` → `Step2ExtendedInfo` → `Step3ReviewConfirm`), tự động nén ảnh thương hiệu và trích xuất màu chủ đạo tại trình duyệt.
  - Khép kín vòng đời chuyển đổi & bàn giao dự án Web Agency trên cùng một nền tảng: **Tiếp nhận hồ sơ 0đ có Demo (nâng cấp web cũ / dựng webapp mới 100% / không gian tự thiết kế) → Sinh Demo trực quan / Demo Factory → Phản hồi ghim trực tiếp trên giao diện (Pin-to-Comment Refinement Launchpad) → Phòng Chốt đơn 1-Link (Deal Room) → Cổng khách hàng (Client Portal) & Hợp đồng/Hóa đơn/Thanh toán → CRM 360° & Dòng thời gian dự án**.
  - Vận hành **Hệ thống Giao diện 4 Mùa (Xuân · Hạ · Thu · Đông)** đồng bộ qua Cloudflare Edge Clock + `HTMLRewriter` (Zero-FOUC, mặc định 1 phút tự chuyển mà không ảnh hưởng nhập liệu) và **Hệ thống SEO Toàn diện Frontend + Cloudflare Edge** (`HTMLRewriter` first-byte meta/canonical/hreflang/OG/JSON-LD, `/sitemap.xml` & `/robots.txt` động, bảng quản trị SEO Studio trong Backend).
  - Tích hợp sẵn **Core Multi-Purpose Platform** (CMS, E-Commerce/Giỏ hàng, Đơn hàng, Member Workspace, Plugin Registry) và **Clean Architecture Studio** (Menu kéo-thả, POS/Tồn kho/Thuế VN TT78, Preflight QA, Idle Tech Radar).
- **Đối tượng người dùng chính:**
  1. **Khách hàng vãng lai / Tiềm năng (Public Client):** Trải nghiệm slideshow 5 chủ đề, chọn loại hình Website/Webapp qua Mindmap trực quan, gửi form ý tưởng 3 bước, chuyển chủ đề 4 mùa, xem Demo tương tác, ghim góp ý trực tiếp, xem & chốt đơn qua link Deal Room, tra cứu Client Portal bằng mã bí mật (`portalAccessToken`).
  2. **Thành viên đăng nhập Google (Authenticated Member):** Sử dụng `CoreLiveWorkspacePage`, lưu danh sách yêu thích/cấu hình, tạo & theo dõi đơn hàng của chính mình.
  3. **Quản trị viên (Verified Admin):** Đăng nhập Google bằng tài khoản thuộc `AUTHORIZED_ADMIN_EMAILS` để điều hành 16 phân hệ trong `AdminPortal` (Hồ sơ & Demo, CRM Dự án 360°, Refinement Hub, Architect Studio, Demo Sandbox, Core Hub, CRM/DevOps, Hợp đồng/Hóa đơn, Gói dịch vụ & Ưu đãi, Giới thiệu & Chăm sóc, AI Agents, **SEO & Sitemap Toàn diện**, Bảo mật & Hạ tầng Edge, Cấu hình & Lịch 4 Mùa, Danh mục, Cẩm nang).
- **Môi trường triển khai:**
  - **Production:** Cloudflare Workers + Cloudflare Static Assets (`wrangler.jsonc`), Custom Domain `ytuongkh.duyvo.win` (và hỗ trợ deploy demo khách lên subdomain `demoweb-<id>.duyvo.win`).
  - **Local / Preview Full-stack:** Node.js + Express (`server.ts`, cổng `3000`) mount Vite dev middleware (hoặc `dist/` ở production) và dùng chung nguyên vẹn lõi Edge Router (`src/edge/router.ts`), `/robots.txt`, `/sitemap.xml` theo chuẩn Web Standard Fetch API.

---

# 2. Tech Stack & Hạ tầng (Infrastructure)

## 2.1. Frontend & Backend Framework
- **Frontend:**
  - React `19.0.1` + React DOM `19.0.1`
  - Vite `8.3.0` (`@vitejs/plugin-react` `6.1.1`)
  - TypeScript `7.0.2`
  - Tailwind CSS `4.3.3` (`@tailwindcss/vite` `4.3.3`)
  - UI & Biểu đồ: `lucide-react` `0.546.0`, `motion` `12.23.24`, `recharts` `3.11.1`
- **Backend / Edge Runtime:**
  - **Core API Layer:** Web Standard Fetch Router thuần (`src/edge/router.ts`, không phụ thuộc khung Express/Hono), dùng chung giữa Cloudflare Workers (`src/worker/index.ts`) và Node.js (`server.ts`).
  - **Edge Engines thuần Web Standard:** `src/edge/seasonEngine.ts` (4 mùa), `src/edge/seoEngine.ts` (SEO + Sitemap + Robots + Audit 100 điểm), `src/edge/security.ts`, `src/edge/crypto.ts`, `src/edge/preflightQaEngine.ts`.
  - **Cloudflare CLI / Runtime:** `wrangler` `4.166.0` (`compatibility_date: "2025-09-01"`, `compatibility_flags: ["nodejs_compat"]`).
  - **Local / Node Bridge:** Express `4.21.2`, `tsx` `4.21.0`, `dotenv` `17.2.3`, local SQLite bridge (`src/server/localD1Sqlite.ts` dùng `node:sqlite` trên Node 22+ và fallback in-memory).
- **AI & Cloud SDKs:**
  - `@google/genai` `3.6.1` (chỉ gọi tại server/edge, không gọi trực tiếp từ trình duyệt).
  - `firebase` `13.4.0` (Firebase Auth Google Sign-In + Cloud Firestore client SDK).
  - Linting & Security Rules Audit: `eslint` `10.15.0`, `@firebase/eslint-plugin-security-rules` `0.0.2`.

## 2.2. Hạ tầng Cloudflare & Bindings (`wrangler.jsonc` & Tài nguyên đã khởi tạo)
- **Đang kích hoạt trong `wrangler.jsonc` hiện tại:**
  - **Workers Static Assets (`ASSETS`):** Trỏ tới `./dist`, `not_found_handling: "single-page-application"`, bật `run_worker_first` cho `/`, `/index.html`, `/core`, `/core/*`, `/demo/*`, `/preview/*`, `/client/*`, `/admin`, `/api/*`, `/robots.txt`, `/sitemap.xml`.
  - **Cloudflare `HTMLRewriter` (trong `src/worker/index.ts`):** Chạy 1 lượt duy nhất trên mọi phản hồi `text/html` để bơm ngay từ byte đầu tiên: (1) thuộc tính `data-season` + meta `cf-season-edge` (Zero-FOUC); (2) thẻ `<title>`, `description`, `robots`, `canonical`, `hreflang`, OpenGraph, Twitter Card, site verification và Schema.org `JSON-LD` kèm HTTP header `X-Robots-Tag`, `X-CF-Season`, `X-CF-SEO`, `Server-Timing`.
  - **Custom Domain Route:** `pattern: "ytuongkh.duyvo.win"`, `custom_domain: true`.
  - **Cron Triggers:** `"0 1 * * *"` (01:00 UTC hằng ngày) → `handleScheduledCron()` quét batch Refinement đã chín để bắn webhook và chạy Idle Tech Radar khi còn dư ngân sách token.
  - **Observability:** `{ "enabled": true }`.
- **Tài nguyên Cloudflare đã khởi tạo sẵn cho dự án `ytuongkh-lamwebap` (sẵn sàng đấu nối vào `wrangler.jsonc`):**
  - **Cloudflare D1 Database:** `ytuongkh-lamwebap-db` (`database_id: 14f0a4f6-e619-45c7-a2cc-f5877ac03abb`). Mã nguồn đã sẵn sàng 18 bảng SQLite + `migrations/0001_cloudflare_d1_core.sql` và ánh xạ `env.CORE_DB || env.DB`; trong `wrangler.jsonc` đang để comment placeholder chờ mở binding (khi chưa gắn binding, tự fallback sang D1 REST API → Local SQLite → In-memory).
  - **Cloudflare KV Namespace:** `ytuongkh-lamwebap-kv` (`id: 36b11cc36f5d4d9a9dee0b00b37a9e52`). Mã nguồn đã đọc/ghi qua `env.CORE_CACHE_KV || env.KV` cho 3 key (`core:v1:public-feed`, `site:season_theme_config:v1`, `site:seo_config:v1`); trong `wrangler.jsonc` đang để comment chờ gắn ID.
  - **Cloudflare R2 Bucket:** `ytuongkh-lamwebap-r2` (binding dự kiến `R2`). Đã tạo bucket thực tế trên Cloudflare nhưng **chưa khai báo `r2_buckets` trong `wrangler.jsonc` và chưa có route `/api/upload` / `/api/files/*`** (hiện ảnh form vẫn nén JPEG Base64 tại trình duyệt).
- **Không sử dụng:** Hiện **KHÔNG** dùng **Queues** hay **Durable Objects**.

## 2.3. Dịch vụ & API bên thứ ba
- **Firebase Authentication & Cloud Firestore:** Đăng nhập Google (popup + redirect fallback) và lưu dữ liệu cấu hình/hồ sơ/agency/portal (`src/lib/firebase.ts`, `firebase-blueprint.json`, `firestore.rules`).
- **Google Gemini API (`@google/genai`):** Gọi phía server/edge cho Quick Assist, Intake Auto-Fill, AI Agents Orchestrator (4 agents), Demo Factory, Refinement Prompt Compiler và Idle Tech Radar.
- **Google Workspace APIs (Client-side OAuth, token giữ trong RAM):**
  - Google Sheets API v4 (`spreadsheets.googleapis.com`): đồng bộ 3 sheet `DoanhThu_POS`, `TonKho_SKU`, `KhaiBaoThue_VN` (`src/services/googleWorkspaceService.ts`).
  - Google Calendar API v3 (`googleapis.com/calendar/v3`): đặt lịch tư vấn/bàn giao từ Admin.
- **VietQR Quick Link (`img.vietqr.io`):** Sinh mã QR chuyển khoản VND động (`src/services/paymentService.ts`).
- **Stripe Checkout Sessions (`api.stripe.com/v1/checkout/sessions`):** Tạo phiên thanh toán USD (Card / Apple Pay / Google Pay) qua `/api/payments/stripe/create-checkout-session`.
- **Cloudflare APIs:** Turnstile (`siteverify`), Workers/DNS REST API (`/api/factory/deploy-cloudflare`), D1 REST API.
- **Resend API (`RESEND_API_KEY`):** Email xác thực chủ hồ sơ, cảnh báo SuperAdmin và thư mời nghiệm thu Demo.
- **GitHub REST API (`GITHUB_TOKEN`):** Đẩy gói mã nguồn demo lên nhánh GitHub (`/api/factory/push-github`).
- **Outbound Webhooks (Google Apps Script / Make.com / Zapier):** Proxy chống SSRF qua `/api/webhook/proxy`.
- **Cầu nối EdgeAudit (`phantichwebsite.duyvo.win`):** Đồng bộ dự án kiểm toán website (`/api/edgeaudit/projects`, `/api/edgeaudit/sync`).

---

# 3. Kiến trúc & Cấu trúc Thư mục (Codebase Map)

## 3.1. Cây thư mục chính (tối đa 3 cấp)

```text
.
├── migrations/                       # SQL migrations cho Cloudflare D1
│   └── 0001_cloudflare_d1_core.sql   # Schema 5 bảng lõi Core Platform
├── public/                           # Tài nguyên tĩnh phục vụ trực tiếp ở root
│   ├── _headers                      # Security & cache headers cho static assets
│   ├── og-cover.jpg                  # Ảnh OpenGraph 16:9 mặc định cho chia sẻ MXH
│   └── robots.txt                    # Fallback tĩnh (Worker/Express sinh động tại /robots.txt)
├── src/
│   ├── App.tsx                       # SPA entry: định tuyến view, Form 3 bước, SeasonThemeProvider, useSeoHead
│   ├── main.tsx                      # React root mount + ErrorBoundary + AppContext/CorePlatformContext
│   ├── worker/
│   │   └── index.ts                  # Cloudflare Worker entrypoint (fetch, /robots.txt, /sitemap.xml, HTMLRewriter, cron)
│   ├── server/
│   │   └── localD1Sqlite.ts          # Giả lập D1Database bằng SQLite cục bộ / In-memory cho Node dev
│   ├── edge/                         # Lõi API & Động cơ Web Standard dùng chung Workers & Express
│   │   ├── router.ts                 # Bộ định tuyến ~65 endpoint /api/* + serveDynamicRobotsTxt/SitemapXml
│   │   ├── seoEngine.ts              # Động cơ SEO thuần: sanitize, resolveSeoForUrl, robots.txt, sitemap.xml, audit 100đ
│   │   ├── seasonEngine.ts           # Động cơ 4 mùa thuần: tính chu kỳ theo đồng hồ Edge, khung giờ, KV sync
│   │   ├── security.ts               # Xác thực Firebase JWT (RS256 JWKS), CORS, CSP, Rate Limit, Turnstile, SSRF
│   │   ├── crypto.ts                 # Mã hóa AES-256-GCM PII, HMAC-SHA256, SHA-256 hashing, masking
│   │   ├── aiOrchestrator.ts         # Điều phối 4 AI Agents, 3 tầng model (Eco/Standard/Deep), SHA-256 hash cache
│   │   ├── cloudflareDb.ts           # Adapter D1 + CRUD Core Platform (CMS, Products, Orders, Workspace, Plugins)
│   │   ├── demoFactory.ts            # Master Pack, Demo HTML/Blueprint, Push GitHub, Deploy Cloudflare, Email
│   │   ├── refinementDb.ts           # D1 CRUD Pin-to-Comment Refinement Projects/Batches/Feedback
│   │   ├── refinementEngine.ts       # Gom batch góp ý & biên dịch Prompt sửa code
│   │   ├── architectDb.ts            # D1 CRUD Architect Blueprint, POS, Tech Radar + Snapshot Backup/Restore
│   │   ├── techRadarEngine.ts        # Quét RSS công nghệ & tổng hợp đề xuất nâng cấp
│   │   ├── preflightQaEngine.ts      # Bộ kiểm định QA tĩnh 100% code thuần
│   │   ├── dealRoomDb.ts             # D1 CRUD Phòng Chốt đơn 1-Link & Telemetry người xem
│   │   └── projectCrmDb.ts           # D1 CRUD CRM Dự án Web 360° & Dòng thời gian hợp nhất
│   ├── components/                   # Giao diện React chia theo phân hệ
│   │   ├── admin/                    # 24 components quản trị (AdminPortal, AdminSeoStudioTab, AdminConfigTab, CRM...)
│   │   ├── agency/                   # ContractDocumentView, InvoiceDocumentView
│   │   ├── client/                   # ClientPortalPage, DealRoomPage, Payment*, Referral*
│   │   ├── core/                     # CoreLiveWorkspacePage, RetentionUtilityHub
│   │   ├── demos/                    # ClientCustomDemoPage, DemoFeedbackPinOverlay, InteractiveShowcaseGallery...
│   │   └── *.tsx                     # HeroSection (5 slides), WebsiteTypeVisualSelector, Step1..3, SeoHeadManager,
│   │                                 # SeasonalAtmosphereCanvas, SeasonalThemeControl, Header, Footer, PlaybookDrawer
│   ├── services/                     # Lớp gọi API Edge, Firestore, Google Workspace, Payment, Analytics
│   ├── context/                      # AppContext, CorePlatformContext, SeasonThemeContext (tách biệt, không re-render form)
│   ├── types/                        # Hợp đồng TypeScript (ideaForm, projectCrm, dealRoom, corePlatform, refinement...)
│   ├── data/                         # defaultConfig, demoTemplates, industryPresets, mockData
│   ├── utils/                        # imageCompressor, packageEstimator, promptGenerator, validation, followUpCadence
│   ├── lib/                          # firebase.ts (Firebase Auth/Firestore + Workspace OAuth RAM-only)
│   ├── i18n/                         # translations.ts (từ điển song ngữ VI/EN)
│   └── config/                       # webhook.ts
├── server.ts                         # Node Express server (port 3000) bọc Edge Router, /robots.txt, /sitemap.xml + Vite
├── wrangler.jsonc                    # Cấu hình Cloudflare Workers, Static Assets, Cron, D1/KV bindings
├── firebase-blueprint.json           # Lược đồ 18 collection Firestore
├── firestore.rules                   # Luật bảo mật Firestore (RBAC, schema validation, default deny)
└── package.json                      # Scripts build/dev/lint/cf:deploy và dependencies
```

## 3.2. Danh sách API Endpoints & Edge Routes quan trọng

| Nhóm | Method | Path | Quyền truy cập | Chức năng chính |
|---|---|---|---|---|
| **Edge SEO & Theme** | `GET/HEAD` | `/robots.txt`, `/api/edge/robots.txt` | Public | Sinh động `robots.txt` (chặn AI scraper + khóa `/admin`, `/client/`, `/deal/`, `/preview/`, trỏ `Sitemap`) |
| | `GET/HEAD` | `/sitemap.xml`, `/api/edge/sitemap.xml` | Public | Sinh động XML Sitemap kèm `xhtml:link` hreflang VI/EN, 12 trang Demo và bài viết Core CMS (D1 published) |
| | `GET/HEAD` | `/api/edge/seo-config` | Public | Đọc cấu hình SEO từ Cloudflare KV + điểm kiểm định SEO 100 điểm |
| | `POST` | `/api/edge/seo-config` | Admin Bearer | Validate & đồng bộ cấu hình SEO Studio lên Cloudflare KV |
| | `GET/HEAD` | `/api/edge/season-state` | Public | Trả mùa đang chạy, thời gian còn lại theo đồng hồ Cloudflare Edge & `edgeColo` |
| | `POST` | `/api/edge/season-config` | Admin Bearer | Validate & đồng bộ lịch chuyển 4 mùa lên Cloudflare KV |
| **Hệ thống & Bảo mật** | `GET/HEAD` | `/api/health` | Public | Kiểm tra trạng thái Worker, D1/KV, khóa mã hóa, Gemini API |
| | `POST` | `/api/security/prepare-submission` | Public + Turnstile | Kiểm định Turnstile/Honeypot/Time-Trap/Cooldown, mã hóa PII AES-256-GCM |
| | `POST` | `/api/security/decrypt-batch` | Admin Bearer | Giải mã hàng loạt PII của hồ sơ khách hàng |
| | `POST` | `/api/webhook/proxy` | Public / Admin | Chuyển tiếp webhook (Apps Script/Make/Zapier) chống SSRF & ghi log |
| | `GET` | `/api/webhook/logs` | Admin Bearer | Xem tối đa 60 log giao nhận webhook gần nhất |
| **AI & Tự động hóa** | `POST` | `/api/ai/run` | Admin Bearer | Chạy 1 trong 4 AI Agents (`triage_spam`, `brief_analyzer`, `executive_digest`, `architecture_advisor`) |
| | `POST` | `/api/ai/cron-run` | `x-cron-secret` / Admin | Chạy định kỳ tổng hợp AI digest |
| | `POST` | `/api/ai/quick-assist` | Public (Rate-limited) | Trợ lý tối ưu mô tả ý tưởng ở form khách |
| | `POST` | `/api/ai/intake-autofill` | Public (Rate-limited) | Phân tích đoạn mô tả tự do để điền nhanh form 3 bước |
| **Demo Factory & Email** | `POST` | `/api/factory/send-verification`, `/verify-email`, `/notify-client-action` | Public | Xác thực chủ hồ sơ qua email (HMAC) & gửi cảnh báo tương tác khách |
| | `POST` | `/api/factory/build-pack`, `/build-demo`, `/refine-pack`, `/push-github`, `/deploy-cloudflare`, `/send-email` | Admin Bearer | Dựng Master Pack/Demo, đẩy GitHub, deploy Cloudflare Worker/DNS, gửi email Resend |
| **Thanh toán** | `POST` | `/api/payments/stripe/create-checkout-session` | Public / Client | Tạo Stripe Checkout Session (USD) cho hóa đơn/cọc |
| **Sandbox & Core Platform** | `GET/POST` | `/api/sandbox/sessions` | Public / Admin | Ghi nhận & liệt kê phiên khách thử nghiệm Demo Sandbox |
| | `GET/POST` | `/api/core/public-feed`, `/public-feed/sync` | Public / Admin | Lấy & làm nóng cache feed CMS + Sản phẩm + Plugins (KV → RAM → D1) |
| | `GET` | `/api/core/db-status` | Admin Bearer | Kiểm tra chế độ D1 (`native` / `rest` / `local-sqlite` / `memory`) |
| | `GET/POST/PUT/DELETE` | `/api/core/cms`, `/cms/:id`, `/products`, `/products/:id` | Public GET / Admin Write | CRUD bài viết CMS & sản phẩm/gói dịch vụ trên D1 |
| | `GET/POST/PATCH` | `/api/core/orders`, `/orders/:id` | User / Admin | Tạo đơn hàng & cập nhật trạng thái đơn |
| | `GET/POST/PUT` | `/api/core/workspace`, `/api/core/plugins`, `/api/core/seed` | Member / Admin | Lưu workspace thành viên, bật/tắt plugin, seed dữ liệu mẫu D1 |
| **EdgeAudit Bridge** | `GET/POST` | `/api/edgeaudit/projects`, `/api/edgeaudit/sync` | Admin Bearer | Đọc và đồng bộ dự án kiểm toán từ `phantichwebsite.duyvo.win` |
| **Refinement Launchpad** | `GET/POST/DELETE` | `/api/refinement/widget.js`, `/public/project`, `/public/pin`, `/public/pin/:id`, `/public/flush` | Public (Token) | Nhúng widget Pin-to-Comment, ghim/xóa góp ý theo `(x%, y%)`, chốt gửi batch |
| | `GET/PUT/POST` | `/api/refinement/admin/*` (`overview`, `project`, `settings`, `compile-launch`, `batch-status`) | Admin Bearer | Quản trị dự án Refinement, biên dịch Prompt AI Studio, đổi trạng thái batch |
| **Architect Studio & POS** | `GET/PUT/POST` | `/api/architect/*` (`overview`, `blueprint`, `pos/inventory`, `pos/order`, `radar/*`, `preflight-qa`, `backup`, `restore`) | Admin Bearer | Clean Architecture, POS + VAT TT78, Tech Radar, Preflight QA, Backup/Restore D1 JSON |
| **Deal Room 1-Link** | `GET/POST` | `/api/deals/admin/*` & `/api/deals/public/*` | Admin / Public Token | Tạo Phòng Chốt đơn, so sánh QA, đo beacon tương tác & chốt đặt cọc |
| **Project CRM 360°** | `GET/POST/PATCH/DELETE` | `/api/project-crm/projects`, `/projects/:id`, `/projects/:id/events`, `/events/:eventId` | Admin Bearer | Quản trị dự án 6 giai đoạn & dòng thời gian hợp nhất |

---

# 4. Mô hình Dữ liệu & Lưu trữ (Data Schema)

Hệ thống vận hành theo mô hình **Dual-Store**: **Cloudflare D1 (SQLite quan hệ)** cho các phân hệ tốc độ cao/Edge API và **Cloud Firestore (NoSQL)** cho cấu hình realtime (bao gồm 4 mùa & SEO), hồ sơ intake và tài liệu Agency.

## 4.1. Cơ sở dữ liệu quan hệ D1 / SQLite (18 bảng)

### A. Core Multi-Purpose Platform (`migrations/0001_cloudflare_d1_core.sql`)
- **`core_cms_posts`**: `id (PK)`, `slug (UNIQUE)`, `title`, `excerpt`, `content_markdown`, `category`, `cover_image_url`, `status ('draft'|'published')`, `seo_title`, `seo_description`, `tags_json`, `author_email`, `published_at`, `created_at`, `updated_at` *(các bài `published` tự động xuất hiện trong `/sitemap.xml`)*.
- **`core_products`**: `id (PK)`, `sku (UNIQUE)`, `slug (UNIQUE)`, `name`, `short_description`, `price_vnd`, `compare_at_price_vnd`, `category`, `image_url`, `stock_qty`, `status`, `featured`, `metadata_json`, `created_at`, `updated_at`.
- **`core_orders`**: `id (PK)`, `order_code (UNIQUE)`, `member_uid`, `customer_name`, `customer_email`, `customer_phone`, `shipping_address`, `notes`, `items_json`, `subtotal_vnd`, `discount_vnd`, `total_vnd`, `payment_method`, `payment_status`, `order_status`, `created_at`, `updated_at`.
- **`member_workspaces`**: `member_uid (PK)`, `email`, `display_name`, `tier`, `saved_product_ids_json`, `saved_post_ids_json`, `recent_order_codes_json`, `preferences_json`, `updated_at`.
- **`core_plugin_registry`**: `id (PK)`, `name`, `category`, `description`, `version`, `enabled`, `route_path`, `config_json`, `updated_at`.

### B. Refinement Launchpad (`src/edge/refinementDb.ts`)
- **`refinement_projects`**: `id (PK)`, `project_code (UNIQUE)`, `public_token (UNIQUE)`, `submission_id`, `client_name`, `client_email`, `demo_url`, `repo_name`, `ai_studio_url`, `target_stack`, `status`, `batch_window_minutes`, `webhook_url`, `created_at`, `updated_at`.
- **`refinement_batches`**: `id (PK)`, `project_id (FK -> refinement_projects.id)`, `batch_number`, `status`, `opens_at`, `closes_at`, `flushed_at`, `compiled_prompt`, `compiled_summary`, `webhook_notified_at`, `item_count`, `created_at`, `updated_at`.
- **`refinement_feedback_items`**: `id (PK)`, `batch_id (FK -> refinement_batches.id)`, `project_id`, `page_url`, `route_path`, `viewport_width`, `viewport_height`, `x_percent`, `y_percent`, `dom_selector`, `element_text`, `category`, `priority`, `comment`, `author_name`, `status`, `created_at`.
- **`refinement_settings`**: `id (PK)`, `default_batch_window_minutes`, `default_webhook_url`, `auto_notify_enabled`, `ai_model`, `updated_at`.

### C. Clean Architecture Studio, POS & Tech Radar (`src/edge/architectDb.ts`)
- **`architect_blueprint_config`**: `id (PK)`, `project_name`, `active_industry_preset`, `menu_items_json`, `modules_json`, `ai_dna_markdown`, `sheets_spreadsheet_id`, `updated_at`.
- **`pos_inventory_items`**: `id (PK)`, `sku (UNIQUE)`, `name`, `category`, `unit_price_vnd`, `cost_price_vnd`, `stock_qty`, `vat_rate_percent`, `updated_at`.
- **`pos_orders`**: `id (PK)`, `order_code (UNIQUE)`, `customer_name`, `customer_phone`, `tax_code`, `items_json`, `subtotal_vnd`, `vat_amount_vnd`, `total_vnd`, `payment_method`, `status`, `synced_to_sheets`, `created_at`.
- **`tech_radar_insights`**: `id (PK)`, `title`, `source_name`, `source_url`, `category`, `impact_score`, `summary_vi`, `upgrade_proposal_vi`, `status`, `created_at`.
- **`tech_radar_settings`**: `id (PK)`, `enabled`, `monthly_token_budget`, `tokens_used_this_month`, `min_spare_percent`, `rss_feeds_json`, `last_scan_at`, `updated_at`.

### D. Deal Rooms 1-Link (`src/edge/dealRoomDb.ts`)
- **`deal_rooms`**: `id (PK)`, `public_token (UNIQUE)`, `submission_id`, `request_code`, `client_name`, `client_email`, `client_phone`, `business_name`, `industry`, `demo_url`, `staging_url`, `recommended_package`, `price_vnd`, `deposit_vnd`, `discount_vnd`, `deposit_deadline_iso`, `status`, `case_study_public`, `before_after_json`, `pricing_options_json`, `qa_comparison_json`, `view_count`, `total_dwell_sec`, `last_viewed_at`, `created_at`, `updated_at`.
- **`deal_telemetry_events`**: `id (PK)`, `deal_room_id (FK -> deal_rooms.id)`, `event_type`, `section_id`, `dwell_sec`, `meta_json`, `created_at`.

### E. Project CRM 360° & Unified Timeline (`src/edge/projectCrmDb.ts`)
- **`crm_projects`**: `id (PK)`, `submission_id`, `request_code`, `client_name`, `company_name`, `phone`, `zalo`, `email`, `industry`, `project_title`, `stage ('received'|'consulting'|'demo'|'deposit'|'upgrading'|'warranty')`, `priority`, `health_status`, `demo_url`, `live_url`, `repo_url`, `domain_name`, `hosting_provider`, `quote_vnd`, `deposit_vnd`, `paid_vnd`, `next_care_at`, `care_note`, `summary_note`, `tags_json`, `tech_stack_json`, `created_at`, `updated_at`.
- **`crm_project_events`**: `id (PK)`, `project_id (FK -> crm_projects.id ON DELETE CASCADE)`, `event_type ('idea'|'revision'|'technical'|'care'|'stage_change'|'deposit')`, `title`, `content`, `stage_at_event`, `status ('open'|'in_progress'|'done')`, `author_email`, `attachments_json`, `event_at`, `created_at`, `updated_at`.

## 4.2. Cloud Firestore Collections (`firebase-blueprint.json` & `firestore.rules`)
Gồm **18 collection** (cộng thêm `admins/{uid}` kiểm soát quyền):
- **Cấu hình:** `public_config` (`site_settings` chứa cả `seasonalTheme` và `seo`, `catalog`, `playbook` — public get, admin write), `admin_settings` (admin only), `agency_config` (public get `commerce`, admin write).
- **Tiếp nhận & AI:** `submissions` (public create có kiểm định schema + admin read/update/delete), `ai_runs` (immutable, admin only).
- **Demo & Phản hồi:** `demo_sites` (public single-doc get theo `demoId`, admin list/write), `demo_feedback` (public create gắn với `demoId` tồn tại, admin manage).
- **Vận hành Agency & Client Portal:** `agency_clients`, `agency_contracts`, `agency_invoices`, `agency_referrals` (admin only), `client_portals` (public single-doc get theo token 24–96 ký tự & cho khách tự ký duyệt hợp đồng/gửi ghi chú nâng cấp).
- **Phân tích:** `analytics_events` (public create theo schema sự kiện, admin đọc).
- **Mirror/Backup Core Platform:** `core_cms_posts`, `core_products`, `core_orders`, `member_workspaces`, `core_plugin_registry`.

## 4.3. Lưu trữ Cache, KV, R2 & Browser Storage
- **Cloudflare KV (`ytuongkh-lamwebap-kv` · ID `36b11cc36f5d4d9a9dee0b00b37a9e52`) & Edge RAM Cache:**
  - `core:v1:public-feed`: cache JSON tổng hợp bài viết CMS, sản phẩm công khai và plugins (TTL 120s).
  - `site:season_theme_config:v1`: cấu hình lịch chuyển đổi giao diện 4 mùa cho `HTMLRewriter` & `/api/edge/season-state`.
  - `site:seo_config:v1`: cấu hình SEO toàn diện (meta VI/EN, route rules, Schema.org JSON-LD, FAQPage, robots/sitemap flags) cho `HTMLRewriter`, `/robots.txt`, `/sitemap.xml`.
  - Trong RAM Worker/Node: `EDGE_CORE_FEED_MEM_CACHE`, `EDGE_WEBHOOK_LOGS` (tối đa 60 mục), `memoryHashCache` (cache kết quả AI theo SHA-256 input), `jwksCache` (Google JWKS TTL 30 phút), bản đồ Rate Limit & Cooldown theo IP.
- **Cloudflare R2 (`ytuongkh-lamwebap-r2`):** Bucket đã khởi tạo sẵn trên Cloudflare, hiện chờ gắn binding `R2` và bổ sung endpoint upload để tách ảnh Base64 khỏi Firestore.
- **Trình duyệt (`localStorage`):**
  - `ytuongkh_duyvo_win_draft_v2`: tự động lưu bản nháp form 3 bước.
  - `ytuongkh_duyvo_win_cooldown_v1`: bộ đếm thời gian chờ chống gửi trùng.
  - `ytuongkh_duyvo_win_lang_v2`: ngôn ngữ VI/EN đang chọn.
  - `ytuongkh_season_particles_pref_v1`: tùy chọn bật/tắt hiệu ứng hạt 4 mùa của khách.
  - `duyvo_core_cart_v1` & `duyvo_core_guest_workspace_v1`: giỏ hàng (tối đa 30 món) & workspace khách vãng lai.
  - `dv_demo_sandbox_drafts_v1`, `dv_demo_sandbox_visitor_v1`, `dv_demo_sandbox_visitors_dir_v1`: bản nháp Demo Sandbox & phiên xem mẫu.
  - `ytuongkh_analytics_events_v1`: đệm sự kiện analytics cục bộ.
  - `ytuongkh_architect_dna_md_v1`: cache Markdown kiến trúc DNA tại Admin Studio.
  - `dv_webhook_delivery_logs_v1`: nhật ký giám sát webhook phía Admin UI.
- **Trình duyệt (`sessionStorage`):** `ytuongkh_analytics_session_v1` (mã băm phiên ẩn danh).
- **RAM-only (không ghi xuống storage):** Google Workspace OAuth Access Token (`cachedWorkspaceAccessToken` trong `src/lib/firebase.ts`).

---

# 5. Luồng Người dùng & Luồng Dữ liệu (Userflow & Dataflow)

## 5.1. Luồng Phục vụ First-Byte SEO & Giao diện 4 Mùa tại Cloudflare Edge
1. **Crawler / Trình duyệt gửi request HTML:** Cloudflare Worker (`src/worker/index.ts`) chặn AI scraper (nếu khớp UA), đọc đồng thời `site:season_theme_config:v1` và `site:seo_config:v1` từ KV, tính mùa đang chạy + metadata SEO theo đúng đường dẫn (`/` / `/demo/*` / `/core` hoặc khóa `noindex, nofollow, noarchive` cho `/admin`, `/client/*`, `/deal/*`, `/preview/*`).
2. **Bơm First-Byte bằng `HTMLRewriter`:** Trước khi trả về trình duyệt, Edge viết lại `<html data-season="..." lang="...">`, `<title>`, các thẻ `<meta>`, `<link rel="canonical">`, `hreflang`, OpenGraph, Twitter Card và `<script type="application/ld+json" id="edge-seo-jsonld">`, đồng thời gắn HTTP header `X-Robots-Tag`, `X-CF-Season`, `X-CF-SEO`.
3. **Đồng bộ mượt ở Frontend:** React mount `SeasonThemeProvider` (tách riêng Context nên chuyển mùa mỗi 1 phút không làm re-render form hay mất chữ khách đang gõ; tự tạm hoãn nếu khách đang focus ô nhập liệu) và `useSeoHead` (`SeoHeadManager.tsx`) tự cập nhật `<head>` theo ngôn ngữ VI/EN và view SPA hiện tại.
4. **Admin cập nhật SEO / Lịch 4 Mùa:** Trong `AdminSeoStudioTab` hoặc `AdminConfigTab`, khi Admin bấm lưu → ghi vào Firestore `public_config/site_settings` và gọi `POST /api/edge/seo-config` hoặc `POST /api/edge/season-config` (xác thực Admin Bearer) để đồng bộ ngay lên Cloudflare KV.

## 5.2. Luồng Tiếp nhận Ý tưởng 3 bước (Client Intake → Firestore + Webhook + CRM)
1. **Mở web & Chọn nhu cầu:** Khách xem slideshow 5 chủ đề ở `HeroSection` (có thể chọn nhanh 1 trong 3 giải pháp: Nâng cấp web cũ / Webapp mới 100% / Không gian tự thiết kế), chọn loại hình Website/Webapp qua **Mindmap trực quan hoặc Thẻ ảnh** (`WebsiteTypeVisualSelector`) và điền 3 bước (`Step1BasicInfo` → `Step2ExtendedInfo` → `Step3ReviewConfirm`), tự lưu nháp vào `localStorage`.
2. **Xử lý ảnh tại trình duyệt (0-token):** `imageCompressor.ts` nén tối đa 5 ảnh xuống JPEG `1024px` (chất lượng `0.78`) và dùng Canvas 64×64 tách 2 mã màu thương hiệu trong `< 25ms`.
3. **Bảo mật & Tiền xử lý ở Edge:** Bấm gửi → gọi `POST /api/security/prepare-submission` kèm Turnstile token → kiểm tra Honeypot, Time-Trap, Rate-Limit, Cooldown và mã hóa PII bằng AES-256-GCM.
4. **Lưu trữ & Thông báo:** Lưu vào Firestore (`submissions`), chuyển tiếp webhook qua `/api/webhook/proxy`, sinh prompt kỹ thuật và hiển thị `ThankYouView` kèm mã hồ sơ (`DVW-...`).

## 5.3. Luồng Demo Factory, Refinement Pin-to-Comment, Deal Room & CRM 360°
- **Demo Factory & Pin-to-Comment:** Admin dựng Demo từ hồ sơ (`/api/factory/build-demo`, `/deploy-cloudflare`) → khách ghim góp ý trực tiếp theo tọa độ `(x%, y%)` lên `/api/refinement/public/pin` → Cron `0 1 * * *` hoặc khách bấm chốt gửi sớm (`/flush`) → Admin biên dịch Prompt sửa code (`/api/refinement/admin/compile-launch`).
- **Deal Room 1-Link & Thanh toán:** Admin tạo phòng chốt đơn (`/api/deals/admin/upsert`) → khách mở `/deal/<token>`, trình duyệt gửi nhịp đo tương tác (`/beacon`), thanh toán VietQR hoặc Stripe Checkout (`/api/payments/stripe/create-checkout-session`), bấm chốt đơn (`/action`).
- **CRM Dự án 360°:** Đồng bộ hồ sơ vào `crm_projects`, chuyển 6 giai đoạn (`received` → `consulting` → `demo` → `deposit` → `upgrading` → `warranty`) kèm tự ghi vết `stage_change` vào `crm_project_events`, sao lưu/khôi phục JSON toàn bộ D1 (`/api/architect/backup`, `/restore`).

## 5.4. Các điểm Dữ liệu Phi cấu trúc đi qua hệ thống
- **Văn bản tự do của khách:** Mô tả ý tưởng ở Form 3 bước / `AiIntakeAutoFillBar`, ghi chú ghim trên `DemoFeedbackPinOverlay`, phản hồi `demo_feedback`.
- **Hình ảnh & URL tham khảo:** Tối đa 5 ảnh nén JPEG Base64 và danh sách `referenceLinks`.
- **Nội dung quản trị & SEO:** Bài viết Markdown `core_cms_posts`, nhật ký `crm_project_events`, câu hỏi FAQPage & mô tả SEO song ngữ trong `AdminSeoStudioTab`, tin RSS thô trong `techRadarEngine.ts`.

---

# 6. Điểm nghẽn Thủ công & Cơ hội Tự động hóa (Quan trọng cho AI Agent)

## 6.1. Các khâu đang Hardcoded hoặc thao tác Thủ công nhiều bước
1. **Danh sách Admin cố định trong mã nguồn:** `AUTHORIZED_ADMIN_EMAILS` đang khai báo cứng (`duyvothucduong@gmail.com`, `quocduy240@gmail.com`) ở cả `src/lib/firebase.ts` và `src/edge/security.ts`.
2. **Từ Prompt biên dịch → Sửa mã nguồn vẫn thủ công:** Sau khi `/api/refinement/admin/compile-launch` hoặc `/api/factory/build-pack` tạo Prompt, Admin vẫn cần copy thủ công sang IDE/AI Studio để sửa code và deploy.
3. **Đối soát chuyển khoản VietQR thủ công:** Hệ thống tạo QR động nhưng chưa có webhook ngân hàng (Casso/SePay) tự đối soát tiền về vào `paid_vnd` / hóa đơn.
4. **Chăm sóc khách hàng theo lịch `next_care_at` thủ công:** Hệ thống đã cảnh báo quá hạn và gợi ý kịch bản (`followUpCadence.ts`) nhưng Admin vẫn tự gửi qua Zalo/Email.
5. **Hoàn tất đấu nối D1/KV/R2 trong `wrangler.jsonc`:** Các tài nguyên thật (`ytuongkh-lamwebap-db`, `ytuongkh-lamwebap-kv`, `ytuongkh-lamwebap-r2`) đã khởi tạo nhưng vẫn đang comment trong `wrangler.jsonc` (và R2 chưa gắn route upload để tách ảnh Base64 khỏi Firestore).

## 6.2. Phân tách bắt buộc: Code Thuần (Deterministic) vs. Tiềm năng AI Agent

| Bắt buộc giữ 100% bằng Code Thuần (Deterministic — Không giao AI) | Tiềm năng cao cho AI Agent tự động hóa |
|---|---|
| **Xác thực, Bảo mật & SEO Kỹ thuật:** Xác minh Firebase JWT RS256 JWKS (`security.ts`), `firestore.rules`, AES-256-GCM PII (`crypto.ts`), chống SSRF, Rate Limiter, Turnstile, chuẩn hóa/escape SEO (`seoEngine.ts`), sinh `/sitemap.xml` & `/robots.txt`, khóa `noindex` tuyến riêng tư, tính chu kỳ 4 mùa (`seasonEngine.ts`). | **Tối ưu nội dung SEO & FAQ theo ngành:** Dựa trên từ khóa khách tìm kiếm và bài viết `core_cms_posts` mới, AI Agent đề xuất bản nháp Title/Description/FAQPage VI-EN để Admin duyệt 1-click trong `AdminSeoStudioTab`. |
| **Tính toán tài chính & Thuế:** Định giá gói (`packageEstimator.ts`), công nợ/cọc, POS trừ kho & tính VAT TT78 (`architectDb.ts`), sinh URL VietQR, tạo Stripe Checkout Session. | **Chuẩn hóa Brief & Gom nhóm Ghim Phản hồi:** Mở rộng `brief_analyzer` bóc tách phạm vi từ mô tả dài/link tham khảo; gom pin trùng lặp trên Demo và đề xuất diff/PR trên GitHub. |
| **CRUD D1/Firestore, KV Sync & Sao lưu:** Truy vấn SQL có tham số hóa, Audit 100 điểm SEO (`runDeterministicSeoAudit`), Backup/Restore JSON D1, đồng bộ Google Sheets/Calendar. | **Trợ lý Chăm sóc CRM 360° & Tech Radar:** Đọc lịch sử `crm_project_events` + `deal_telemetry_events` để soạn tin nhắn chăm sóc cá nhân hóa trước ngày `next_care_at`, và đối chiếu Tech Radar với `tech_stack_json` từng dự án. |
| **Xử lý media & QA tĩnh:** Nén ảnh Canvas JPEG & trích màu (`imageCompressor.ts`), chấm điểm `preflightQaEngine.ts`. | **Phân loại Lead tự động:** Kích hoạt `triage_spam` ngay khi nhận hồ sơ mới để chấm điểm tier A/B/C và khởi tạo nháp `crm_projects`. |

---

# 7. Ràng buộc Kỹ thuật, Xác thực & Bảo mật

## 7.1. Cơ chế Đăng nhập, Phiên & Phân quyền (Auth / Session / RBAC)
- **Frontend Auth:** Firebase Auth Google Sign-In (`signInWithPopup` kèm fallback `signInWithRedirect`); OAuth Google Workspace (`requestGoogleWorkspaceAccessToken`) chỉ giữ access token trong RAM.
- **Edge API Auth (`src/edge/security.ts`):**
  - Endpoint bảo vệ yêu cầu `Authorization: Bearer <Firebase ID Token>`.
  - Edge tự xác minh RS256 JWKS (cache 30 phút), `exp`, `aud`/`iss` trùng `FIREBASE_PROJECT_ID`, `email_verified === true` bằng Web Crypto API (không phụ thuộc Firebase Admin SDK).
  - **Phân quyền 3 cấp:** `public` (form, demo, SEO feeds, Deal Room/Refinement/Portal bằng token), `member` (tài khoản Google đã xác thực email dùng Workspace/đơn hàng cá nhân), `admin` (email thuộc `AUTHORIZED_ADMIN_EMAILS`, gồm quyền ghi `/api/edge/seo-config` và `/api/edge/season-config`).
  - **Cron nội bộ:** `/api/ai/cron-run` chấp nhận header `x-cron-secret` khớp `CRON_SECRET` hoặc Admin Bearer.
- **Bảo mật Firestore (`firestore.rules`):** Áp dụng **Default Deny**, kiểm định chặt danh sách khóa/kiểu dữ liệu/độ dài cho mọi public create, giới hạn ghi cấu hình/quản trị chỉ cho `isBootstrappedAdmin() || isAdmin()`.
- **Phòng vệ Edge, SEO Safety & HTTP Headers:**
  - Chặn AI scraper theo User-Agent ở Worker (`GPTBot`, `ClaudeBot`, `CCBot`, `Bytespider`...).
  - Escape nghiêm ngặt mọi chuỗi SEO trước khi tiêm vào `HTMLRewriter` (`escapeHtmlAttr`), XML (`escapeXml`) và JSON-LD (`safeJsonLdStringify` chống thoát thẻ `</script>`), đồng thời kiểm duyệt scheme URL (`https:` hoặc đường dẫn tương đối `/...`).
  - Cưỡng chế `X-Robots-Tag: noindex, nofollow, noarchive` và `<meta name="robots">` trên mọi tuyến `/admin`, `/client/*`, `/deal/*`, `/preview/*`.
  - CORS allowlist chặt theo miền (`ytuongkh.duyvo.win`, `*.duyvo.win`, `localhost`, `*.run.app`, `*.pages.dev`, `*.workers.dev`), đầy đủ CSP/HSTS/X-Content-Type-Options/COOP (`same-origin-allow-popups`), và chống SSRF trên `/api/webhook/proxy`.

## 7.2. Biến môi trường & Secrets đang sử dụng (Chỉ liệt kê TÊN biến)
*(Kiểm chứng trực tiếp từ `.env.example`, `server.ts`, `src/edge/router.ts`, `src/worker/index.ts`)*

- **AI & Ứng dụng:** `GEMINI_API_KEY`, `APP_URL`, `NODE_ENV`, `DISABLE_HMR`
- **Bảo mật, Mã hóa & Anti-Bot:** `ENCRYPTION_MASTER_KEY`, `TURNSTILE_SECRET_KEY`, `VERIFY_SIGNING_SECRET`, `CRON_SECRET`, `FIREBASE_PROJECT_ID`
- **Hạ tầng Cloudflare:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_D1_DATABASE_ID`
- **Tích hợp Bên thứ ba:** `WEBHOOK_URL`, `RESEND_API_KEY`, `GITHUB_TOKEN`, `STRIPE_SECRET_KEY`
- **Bindings Runtime trên Worker (`wrangler.jsonc` & Tài nguyên đã khởi tạo):**
  - Đang active: `ASSETS`
  - Sẵn sàng mở binding trong `wrangler.jsonc`: D1 `ytuongkh-lamwebap-db` (`14f0a4f6-e619-45c7-a2cc-f5877ac03abb` → `CORE_DB`/`DB`), KV `ytuongkh-lamwebap-kv` (`36b11cc36f5d4d9a9dee0b00b37a9e52` → `CORE_CACHE_KV`/`KV`), R2 `ytuongkh-lamwebap-r2` (`R2`).

## 7.3. Giới hạn Kỹ thuật & Lưu ý Vận hành
- **Giới hạn payload & ảnh tải lên:** Express giới hạn body `15mb`; client nén tối đa 5 ảnh (`1024px`, JPEG `0.78`) lưu dạng Base64 Data URL nên cần chú ý giới hạn **1 MiB/document** của Firestore cho đến khi đấu nối R2 upload.
- **Trạng thái in-memory trên Cloudflare Workers:** Rate limit, cooldown, `memoryHashCache` và `EDGE_WEBHOOK_LOGS` (60 mục) nằm trong isolate RAM và sẽ reset khi cold-start; cấu hình 4 mùa (`site:season_theme_config:v1`) và SEO (`site:seo_config:v1`) bền vững toàn cầu ngay khi mở binding `CORE_CACHE_KV` trong `wrangler.jsonc`.
- **Giới hạn CPU/Timeout & Độ trễ AI:** Các endpoint Gemini áp dụng phân tầng model (`gemini-3.1-flash-lite`, `gemini-4-hydrogen`, `gemini-4-neon`), tự hạ tầng theo trần ngân sách token và cache SHA-256.
- **Cấu hình Firebase hiện tại:** `firebase-applet-config.json` trỏ `projectId: "gen-lang-client-0128606853"`, `firestoreDatabaseId: "ai-studio-f7e55ef4-7dab-43e7-8410-e9007f0f0c14"`, đã triển khai `firestore.rules`.
