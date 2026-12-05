# Tài liệu Kiến trúc Kỹ thuật — `ytuongkh.duyvo.win`

> **Tài liệu được kiểm toán trực tiếp từ mã nguồn thực tế** (không suy diễn tính năng chưa triển khai).

---

# 1. Tổng quan & Mục tiêu Dự án

- **Tên dự án:** `ytuongkh.duyvo.win` (Cloudflare Worker hiện tại trong `wrangler.jsonc`: `ytuongkh-duyvo-win`; dự án hạ tầng Cloudflare mới khởi tạo sẵn: `ytuongkh-lamwebap`).
- **Mục tiêu cốt lõi:**
  - Cung cấp cổng tiếp nhận ý tưởng thiết kế Website/WebApp song ngữ (Việt/Anh) gồm 3 bước (`Step1BasicInfo` → `Step2ExtendedInfo` → `Step3ReviewConfirm`), tự động nén ảnh thương hiệu, trích xuất màu chủ đạo tại trình duyệt và sinh mã hồ sơ + prompt kỹ thuật chuẩn hóa.
  - Khép kín toàn bộ vòng đời chuyển đổi & bàn giao dự án Web Agency trên cùng một nền tảng: **Tiếp nhận hồ sơ → Sinh Demo trực quan / Demo Factory → Phản hồi ghim trực tiếp trên giao diện (Pin-to-Comment Refinement Launchpad) → Phòng Chốt đơn 1-Link (Deal Room) → Cổng khách hàng (Client Portal) & Hợp đồng/Hóa đơn/Thanh toán → CRM 360° & Dòng thời gian dự án (Nhận yêu cầu → Tư vấn → Demo → Cọc → Nâng cấp → Bảo hành)**.
  - Tích hợp sẵn nền tảng **Core Multi-Purpose Platform** (CMS, E-Commerce/Giỏ hàng, Đơn hàng, Member Workspace, Plugin Registry) và **Clean Architecture Studio** (Menu kéo-thả, POS/Tồn kho/Thuế VN TT78, Preflight QA, Idle Tech Radar) để phục vụ trình diễn trực tiếp lẫn vận hành nội bộ.
- **Đối tượng người dùng chính:**
  1. **Khách hàng vãng lai / Tiềm năng (Public Client):** Gửi form ý tưởng 3 bước, trải nghiệm phòng trưng bày mẫu Demo tương tác, ghim góp ý trực tiếp trên bản Demo, xem & chốt đơn qua link Deal Room, tra cứu Client Portal bằng mã bí mật (`portalAccessToken`).
  2. **Thành viên đăng nhập Google (Authenticated Member):** Sử dụng không gian cá nhân (`CoreLiveWorkspacePage`), lưu danh sách yêu thích/cấu hình, tạo & theo dõi đơn hàng của chính mình.
  3. **Quản trị viên (Verified Admin):** Đăng nhập Google với tài khoản thuộc danh sách cho phép (`AUTHORIZED_ADMIN_EMAILS`) để điều hành toàn bộ Admin Portal (13+ phân hệ: Hồ sơ & Demo, CRM Dự án 360°, Refinement Hub, Architect Studio, AI Agents, Core Hub, CRM/DevOps, Hợp đồng/Hóa đơn, Giới thiệu & Chăm sóc, Cấu hình, Bảo mật Edge...).
- **Môi trường triển khai:**
  - **Production:** Cloudflare Workers kết hợp Cloudflare Static Assets (`wrangler.jsonc`), gắn Custom Domain `ytuongkh.duyvo.win` (và hỗ trợ deploy demo khách lên subdomain mẫu `demoweb-<id>.duyvo.win`).
  - **Local / Preview Full-stack:** Node.js + Express (`server.ts`, cổng `3000`) mount Vite dev middleware (hoặc static `dist/`) và tái sử dụng nguyên vẹn lõi Edge Router (`src/edge/router.ts`) theo chuẩn Web Standard Fetch API.

---

# 2. Tech Stack & Hạ tầng (Infrastructure)

## 2.1. Frontend & Backend Framework
- **Frontend:**
  - React `19.0.1` + React DOM `19.0.1`
  - Vite `8.3.0` (`@vitejs/plugin-react` `6.0.0`)
  - TypeScript `7.0.2`
  - Tailwind CSS `4.3.3` (`@tailwindcss/vite` `4.3.3`)
  - UI & Data Viz: `lucide-react` `0.546.0`, `motion` `12.23.24`, `recharts` `3.11.1`
- **Backend / Edge Runtime:**
  - **Core API Layer:** Web Standard Fetch Router thuần (`src/edge/router.ts`, không phụ thuộc khung Express/Hono riêng lẻ), chạy đồng nhất trên cả Cloudflare Workers (`src/worker/index.ts`) và Node.js (`server.ts`).
  - **Cloudflare CLI / Runtime:** `wrangler` `4.166.0` (`compatibility_date: "2025-09-01"`, `compatibility_flags: ["nodejs_compat"]`).
  - **Local / Node Bridge:** Express `4.21.2`, `tsx` `4.21.0`, `dotenv` `17.2.3`, local SQLite bridge (`src/server/localD1Sqlite.ts` dùng `node:sqlite` trên Node 22+ và fallback in-memory nếu thiếu).
- **AI & Cloud SDKs:**
  - `@google/genai` `3.6.1` (chỉ gọi ở server/edge, không bao giờ gọi từ browser).
  - `firebase` `13.4.0` (Firebase Auth Google Sign-In + Cloud Firestore client SDK).
  - Linting & Rules Audit: `eslint` `10.15.0`, `@firebase/eslint-plugin-security-rules` `0.0.2`.

## 2.2. Hạ tầng Cloudflare & Bindings (`wrangler.jsonc` & Tài nguyên đã khởi tạo)
- **Đang kích hoạt trong `wrangler.jsonc` hiện tại:**
  - **Workers Static Assets (`ASSETS`):** Trỏ tới `./dist`, `not_found_handling: "single-page-application"`, bật `run_worker_first` cho `/`, `/index.html`, `/core`, `/core/*`, `/demo/*`, `/preview/*`, `/client/*`, `/admin`, `/api/*`, `/robots.txt`.
  - **Custom Domain Route:** `pattern: "ytuongkh.duyvo.win"`, `custom_domain: true`.
  - **Cron Triggers:** `"0 1 * * *"` (01:00 UTC hằng ngày) → thực thi `handleScheduledCron()` trong `src/worker/index.ts`: (1) quét các batch phản hồi Refinement đã hết cửa sổ gom và bắn webhook cảnh báo; (2) chạy Idle Tech Radar quét RSS công nghệ & tổng hợp khi còn ngân sách token.
  - **Observability:** `{ "enabled": true }`.
- **Tài nguyên Cloudflare đã khởi tạo sẵn cho dự án `ytuongkh-lamwebap` (sẵn sàng đấu nối vào `wrangler.jsonc`):**
  - **Cloudflare D1 Database:**
    - Tên database: `ytuongkh-lamwebap-db`
    - `database_id`: `14f0a4f6-e619-45c7-a2cc-f5877ac03abb`
    - *Trạng thái mã nguồn:* Đã viết sẵn toàn bộ lớp D1 (`CORE_DB`, 18 bảng SQLite + `migrations/0001_cloudflare_d1_core.sql`); trong `wrangler.jsonc` hiện vẫn đang để comment placeholder cần bỏ comment & gắn ID trên (khi chưa gắn binding, hệ thống fallback sang D1 REST API → Local SQLite `.data/cloudflare-d1-core.sqlite` → In-memory). *Lưu ý:* Blueprint mới dùng tên binding `DB`, trong khi mã nguồn hiện tại đọc `env.CORE_DB` (cần đồng nhất binding hoặc ánh xạ `env.CORE_DB || env.DB` khi bật).
  - **Cloudflare KV Namespace:**
    - Tên namespace: `ytuongkh-lamwebap-kv`
    - `id`: `36b11cc36f5d4d9a9dee0b00b37a9e52`
    - *Trạng thái mã nguồn:* Đã hỗ trợ cache feed công khai (`core:v1:public-feed`, TTL 120s) qua `env.CORE_CACHE_KV` (trong `wrangler.jsonc` đang comment chờ gắn ID trên; blueprint mới dùng tên binding `KV`, cần ánh xạ `env.CORE_CACHE_KV || env.KV` khi bật).
  - **Cloudflare R2 Bucket:**
    - Tên bucket: `ytuongkh-lamwebap-r2` (binding dự kiến: `R2`)
    - *Trạng thái mã nguồn:* Đã tạo bucket thực tế trên Cloudflare, nhưng **chưa khai báo `r2_buckets` trong `wrangler.jsonc` và chưa có route `/api/upload` / `/api/files/*` trong `src/edge/router.ts`** (hiện ảnh upload từ form khách đang nén JPEG Base64 tại trình duyệt).
- **Không sử dụng:** Hiện **KHÔNG** có cấu hình **Queues** hay **Durable Objects**.

## 2.3. Dịch vụ & API bên thứ ba
- **Firebase Authentication & Cloud Firestore:** Đăng nhập Google (popup + redirect fallback) và lưu trữ dữ liệu cấu hình/hồ sơ/agency/portal (`src/lib/firebase.ts`, `firebase-blueprint.json`, `firestore.rules`).
- **Google Gemini API (`@google/genai`):** Gọi phía server cho Quick Assist, Intake Auto-Fill, AI Agents Orchestrator (4 agents), Demo Factory (Master Pack & Demo HTML/Blueprint), Refinement Prompt Compiler và Idle Tech Radar.
- **Google Workspace APIs (Client-side OAuth, token giữ trong RAM):**
  - Google Sheets API v4 (`spreadsheets.googleapis.com`): tạo/ghi 3 sheet `DoanhThu_POS`, `TonKho_SKU`, `KhaiBaoThue_VN` (`src/services/googleWorkspaceService.ts`).
  - Google Calendar API v3 (`googleapis.com/calendar/v3`): đặt lịch hẹn tư vấn/bàn giao trực tiếp từ Admin.
- **VietQR Quick Link (`img.vietqr.io`):** Sinh ảnh QR chuyển khoản ngân hàng VND động (`src/services/paymentService.ts`).
- **Stripe Checkout Sessions (`api.stripe.com/v1/checkout/sessions`):** Tạo phiên thanh toán USD (Card / Apple Pay / Google Pay) qua `/api/payments/stripe/create-checkout-session`, có fallback sang Payment Link cấu hình sẵn.
- **Cloudflare APIs:**
  - **Cloudflare Turnstile** (`challenges.cloudflare.com/turnstile/v0/siteverify`): chống bot/spam ở bước gửi form và gửi pin.
  - **Cloudflare Workers / DNS REST API:** 1-click deploy bản Demo khách lên Worker/subdomain riêng (`/api/factory/deploy-cloudflare`).
  - **Cloudflare D1 REST API:** cầu nối truy vấn D1 khi chạy Node server cục bộ có biến môi trường Cloudflare.
- **Resend API (`RESEND_API_KEY`):** Gửi email xác thực khách hàng, cảnh báo SuperAdmin và email mời xem Demo.
- **GitHub REST API (`GITHUB_TOKEN`):** Đẩy mã nguồn/pack demo lên nhánh GitHub (`/api/factory/push-github`).
- **Outbound Webhooks (Google Apps Script / Make.com / Zapier):** Proxy an toàn qua `/api/webhook/proxy` với allowlist domain mặc định (`script.google.com`, `script.googleusercontent.com`, `hook.eu2.make.com`, `hook.us1.make.com`, `hooks.zapier.com`).
- **Cầu nối kiểm toán ngoài (`phantichwebsite.duyvo.win`):** Đồng bộ và nhúng báo cáo phân tích website (`/api/edgeaudit/projects`, `/api/edgeaudit/sync`).

---

# 3. Kiến trúc & Cấu trúc Thư mục (Codebase Map)

## 3.1. Cây thư mục chính (tối đa 3 cấp)

```text
.
├── migrations/                       # SQL migrations cho Cloudflare D1
│   └── 0001_cloudflare_d1_core.sql   # Schema nền tảng Core (CMS, Products, Orders, Workspace, Plugins)
├── src/
│   ├── App.tsx                       # SPA entry: định tuyến view (Form, Admin, Demo, DealRoom, Portal, Core)
│   ├── main.tsx                      # React root mount + ErrorBoundary + Context Providers
│   ├── worker/
│   │   └── index.ts                  # Cloudflare Worker entrypoint (fetch + scheduled cron)
│   ├── server/
│   │   └── localD1Sqlite.ts          # Giả lập D1Database bằng SQLite cục bộ / In-memory cho Node dev
│   ├── edge/                         # Lõi API Web Standard chạy chung trên Cloudflare Workers & Node
│   │   ├── router.ts                 # Bộ định tuyến toàn bộ ~60 endpoint /api/* (Routes 1 -> 49)
│   │   ├── security.ts               # Xác thực Firebase JWT (RS256 JWKS), CORS, CSP, Rate Limit, Turnstile, SSRF
│   │   ├── crypto.ts                 # Mã hóa AES-256-GCM PII, HMAC-SHA256, SHA-256 hashing, masking
│   │   ├── aiOrchestrator.ts         # Điều phối 4 AI Agents, 3 tầng model (Eco/Standard/Deep), cache SHA-256
│   │   ├── cloudflareDb.ts           # Adapter D1 + CRUD Core Platform (CMS, Products, Orders, Workspace, Plugins)
│   │   ├── demoFactory.ts            # Sinh Master Pack, Demo HTML/Blueprint, Push GitHub, Deploy Cloudflare, Email
│   │   ├── refinementDb.ts           # D1 CRUD cho Pin-to-Comment Refinement Projects/Batches/Feedback
│   │   ├── refinementEngine.ts       # Gom batch góp ý & biên dịch Prompt sửa code cho AI Studio
│   │   ├── architectDb.ts            # D1 CRUD cho Architect Blueprint, POS, Tech Radar + Snapshot Backup/Restore
│   │   ├── techRadarEngine.ts        # Quét RSS công nghệ & tổng hợp đề xuất nâng cấp khi dư token
│   │   ├── preflightQaEngine.ts      # Bộ kiểm định QA tự động 100% code thuần trước deploy
│   │   ├── dealRoomDb.ts             # D1 CRUD cho Phòng Chốt đơn 1-Link & Telemetry người xem
│   │   └── projectCrmDb.ts           # D1 CRUD cho CRM Dự án Web 360° & Dòng thời gian hợp nhất
│   ├── components/                   # Giao diện React chia theo phân hệ
│   │   ├── admin/                    # 23 components quản trị (AdminPortal, Submissions, ProjectCrm, Refinement, Architect...)
│   │   ├── agency/                   # ContractDocumentView, InvoiceDocumentView (in/xuất tài liệu)
│   │   ├── client/                   # ClientPortalPage, DealRoomPage, Payment*, Referral*
│   │   ├── core/                     # CoreLiveWorkspacePage, RetentionUtilityHub
│   │   ├── demos/                    # ClientCustomDemoPage, DemoFeedbackPinOverlay, InteractiveShowcaseGallery...
│   │   └── *.tsx                     # Form 3 bước (Step1..3), Hero, Header, Footer, PlaybookDrawer, TurnstileWidget...
│   ├── services/                     # Lớp gọi API Edge, Firestore, Google Workspace, Payment, Analytics
│   ├── context/                      # AppContext (Auth, Config, Language) & CorePlatformContext (Feed, Cart)
│   ├── types/                        # Hợp đồng TypeScript cho 8 miền nghiệp vụ (ideaForm, projectCrm, dealRoom...)
│   ├── data/                         # Cấu hình mặc định, mẫu Demo Registry, Industry Presets, Mock Data
│   ├── utils/                        # Nén ảnh & tách màu Canvas, Estimator báo giá, Prompt Generator, Validation, Cadence
│   ├── lib/                          # firebase.ts (khởi tạo Firebase Auth/Firestore + Workspace OAuth in-memory)
│   ├── i18n/                         # translations.ts (từ điển song ngữ VI/EN)
│   └── config/                       # webhook.ts (cấu hình webhook client)
├── server.ts                         # Node Express server (port 3000) bọc Edge Router + Vite dev/static
├── wrangler.jsonc                    # Cấu hình Cloudflare Workers, Static Assets, Cron, D1/KV bindings
├── firebase-blueprint.json           # Lược đồ 18 collection Firestore
├── firestore.rules                   # Luật bảo mật Firestore (RBAC, schema validation, default deny)
└── package.json                      # Scripts build/dev/lint/deploy và dependencies
```

## 3.2. Danh sách API Endpoints quan trọng (`src/edge/router.ts`)

| Nhóm | Method | Path | Quyền truy cập | Chức năng chính |
|---|---|---|---|---|
| **Hệ thống & Bảo mật** | `GET/HEAD` | `/api/health` | Public | Kiểm tra trạng thái Worker, D1/KV, khóa mã hóa, Gemini API |
| | `POST` | `/api/security/prepare-submission` | Public + Turnstile | Kiểm định Turnstile, áp cooldown/rate-limit, mã hóa PII (AES-256-GCM) |
| | `POST` | `/api/security/decrypt-batch` | Admin Bearer | Giải mã hàng loạt PII của hồ sơ khách hàng |
| | `POST` | `/api/webhook/proxy` | Public / Admin | Chuyển tiếp webhook (Apps Script/Make/Zapier) chống SSRF & ghi log |
| | `GET` | `/api/webhook/logs` | Admin Bearer | Xem tối đa 60 log giao nhận webhook gần nhất |
| **AI & Tự động hóa** | `POST` | `/api/ai/run` | Admin Bearer | Chạy 1 trong 4 AI Agents (`triage_spam`, `brief_analyzer`, `executive_digest`, `architecture_advisor`) |
| | `POST` | `/api/ai/cron-run` | `x-cron-secret` / Admin | Chạy định kỳ tổng hợp AI digest |
| | `POST` | `/api/ai/quick-assist` | Public (Rate-limited) | Trợ lý nhanh tối ưu mô tả ý tưởng ở form khách |
| | `POST` | `/api/ai/intake-autofill` | Public (Rate-limited) | Phân tích đoạn văn tự do để điền nhanh form 3 bước |
| **Demo Factory & Email** | `POST` | `/api/factory/send-verification` | Public | Gửi email xác thực chủ sở hữu hồ sơ kèm chữ ký HMAC |
| | `POST` | `/api/factory/verify-email` | Public | Xác minh token email hợp lệ |
| | `POST` | `/api/factory/notify-client-action` | Public | Gửi cảnh báo khi khách tương tác (duyệt/góp ý) |
| | `POST` | `/api/factory/build-pack` | Admin Bearer | Sinh Master Pack kỹ thuật từ hồ sơ khách |
| | `POST` | `/api/factory/build-demo` | Admin Bearer | Sinh giao diện Demo HTML/JSON theo yêu cầu |
| | `POST` | `/api/factory/refine-pack` | Admin Bearer | Tinh chỉnh Master Pack theo phản hồi mới |
| | `POST` | `/api/factory/push-github` | Admin Bearer | Đẩy gói Demo lên kho GitHub |
| | `POST` | `/api/factory/deploy-cloudflare` | Admin Bearer | Triển khai Demo lên Cloudflare Workers/DNS |
| | `POST` | `/api/factory/send-email` | Admin Bearer | Gửi email mời khách nghiệm thu Demo qua Resend |
| **Thanh toán** | `POST` | `/api/payments/stripe/create-checkout-session` | Public / Client | Tạo Stripe Checkout Session (USD) cho hóa đơn/cọc |
| **Sandbox & Core Platform** | `GET/POST` | `/api/sandbox/sessions` | Public / Admin | Ghi nhận & liệt kê phiên khách thử nghiệm Demo Sandbox |
| | `GET` | `/api/core/public-feed` | Public (KV Cache) | Lấy feed CMS + Sản phẩm + Plugins (ưu tiên KV → RAM → D1) |
| | `POST` | `/api/core/public-feed/sync` | Admin Bearer | Đồng bộ và làm nóng lại cache public feed |
| | `GET` | `/api/core/db-status` | Admin Bearer | Kiểm tra chế độ D1 (Native / REST / Local SQLite / Memory) |
| | `GET/POST/PUT/DELETE` | `/api/core/cms`, `/api/core/cms/:id` | Public GET / Admin Write | Quản trị bài viết CMS trên D1 |
| | `GET/POST/PUT/DELETE` | `/api/core/products`, `/api/core/products/:id` | Public GET / Admin Write | Quản trị danh mục sản phẩm/gói dịch vụ trên D1 |
| | `GET/POST/PATCH` | `/api/core/orders`, `/api/core/orders/:id` | User/Admin | Tạo đơn hàng mới & cập nhật trạng thái đơn |
| | `GET/POST/PUT` | `/api/core/workspace` | Member Bearer | Lưu/đọc không gian cá nhân (wishlist, saved prefs) của thành viên |
| | `GET/POST/PUT` | `/api/core/plugins` | Public GET / Admin Write | Bật/tắt & cấu hình registry plugin mở rộng |
| | `POST` | `/api/core/seed` | Admin Bearer | Khởi tạo dữ liệu mẫu Core Platform vào D1 |
| **EdgeAudit Bridge** | `GET/POST` | `/api/edgeaudit/projects`, `/api/edgeaudit/sync` | Admin Bearer | Đọc và đồng bộ dự án phân tích từ `phantichwebsite.duyvo.win` |
| **Refinement Launchpad** | `GET` | `/api/refinement/widget.js` | Public | Trả script nhúng Pin-to-Comment cho site Demo ngoài |
| | `GET` | `/api/refinement/public/project` | Public (Token) | Lấy cấu hình dự án & danh sách ghim công khai |
| | `POST/DELETE` | `/api/refinement/public/pin`, `/pin/:id` | Public + Turnstile | Khách ghim phản hồi theo tọa độ `(x%, y%)` hoặc xóa pin |
| | `POST` | `/api/refinement/public/flush` | Public | Khách bấm chốt gửi sớm toàn bộ batch phản hồi |
| | `GET/PUT/POST` | `/api/refinement/admin/*` (`overview`, `project`, `settings`, `compile-launch`, `batch-status`) | Admin Bearer | Quản trị dự án Refinement, biên dịch Prompt AI Studio, đổi trạng thái batch |
| **Architect Studio & POS** | `GET/PUT` | `/api/architect/overview`, `/api/architect/blueprint` | Admin Bearer | Quản trị cấu trúc Clean Architecture, menu kéo-thả & Industry Presets |
| | `POST` | `/api/architect/pos/inventory`, `/api/architect/pos/order` | Admin Bearer | Quản lý tồn kho SKU & tạo đơn POS kèm tính thuế VN TT78 |
| | `POST/PUT` | `/api/architect/radar/scan`, `/adopt`, `/settings` | Admin Bearer | Quét RSS Tech Radar, áp dụng đề xuất & cài đặt giới hạn token |
| | `POST` | `/api/architect/preflight-qa` | Admin Bearer | Chạy kiểm định Preflight QA trước khi phát hành |
| | `GET/POST` | `/api/architect/backup`, `/api/architect/restore` | Admin Bearer | Xuất & khôi phục snapshot JSON toàn bộ bảng D1 (gồm cả Project CRM) |
| **Deal Room 1-Link** | `GET/POST` | `/api/deals/admin/list`, `/upsert`, `/compare-qa` | Admin Bearer | Tạo/cập nhật Phòng Chốt đơn & chạy so sánh QA đối thủ |
| | `GET/POST` | `/api/deals/public/case-studies`, `/:token`, `/:token/beacon`, `/:token/action` | Public (Token) | Khách xem Deal Room, gửi nhịp đo tương tác (beacon) & bấm chốt/đặt cọc |
| **Project CRM 360°** | `GET/POST` | `/api/project-crm/projects` | Admin Bearer | Lọc, tìm kiếm, tính KPI pipeline & tạo/cập nhật dự án web CRM |
| | `GET/PATCH/DELETE` | `/api/project-crm/projects/:id` | Admin Bearer | Xem chi tiết dự án + dòng thời gian, chuyển giai đoạn 6 bước hoặc xóa |
| | `POST` | `/api/project-crm/projects/:id/events` | Admin Bearer | Ghi nhật ký dòng thời gian (`idea`, `revision`, `technical`, `care`, `stage_change`, `deposit`) |
| | `PATCH/DELETE` | `/api/project-crm/events/:eventId` | Admin Bearer | Đánh dấu hoàn tất/sửa hoặc xóa mục trên dòng thời gian |

---

# 4. Mô hình Dữ liệu & Lưu trữ (Data Schema)

Hệ thống vận hành theo mô hình **Dual-Store**: **Cloudflare D1 (SQLite quan hệ)** cho các phân hệ tốc độ cao/Edge API và **Cloud Firestore (NoSQL)** cho cấu hình realtime, hồ sơ intake và tài liệu Agency.

## 4.1. Cơ sở dữ liệu quan hệ D1 / SQLite (18 bảng)

### A. Core Multi-Purpose Platform (`migrations/0001_cloudflare_d1_core.sql`)
- **`core_cms_posts`**: `id (PK)`, `slug (UNIQUE)`, `title`, `excerpt`, `content_markdown`, `category`, `cover_image_url`, `status ('draft'|'published')`, `seo_title`, `seo_description`, `tags_json`, `author_email`, `published_at`, `created_at`, `updated_at`.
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
- **`crm_projects`**: `id (PK)`, `submission_id`, `request_code`, `client_name`, `company_name`, `phone`, `zalo`, `email`, `industry`, `project_title`, `stage ('received'|'consulting'|'demo'|'deposit'|'upgrading'|'warranty')`, `priority ('low'|'normal'|'high'|'urgent')`, `health_status ('on_track'|'waiting_client'|'at_risk'|'completed')`, `demo_url`, `live_url`, `repo_url`, `domain_name`, `hosting_provider`, `quote_vnd`, `deposit_vnd`, `paid_vnd`, `next_care_at`, `care_note`, `summary_note`, `tags_json`, `tech_stack_json`, `created_at`, `updated_at`.
- **`crm_project_events`**: `id (PK)`, `project_id (FK -> crm_projects.id ON DELETE CASCADE)`, `event_type ('idea'|'revision'|'technical'|'care'|'stage_change'|'deposit')`, `title`, `content`, `stage_at_event`, `status ('open'|'in_progress'|'done')`, `author_email`, `attachments_json`, `event_at`, `created_at`, `updated_at`.
  - **Quan hệ chính:** `crm_project_events.project_id` liên kết 1-N tới `crm_projects.id`; `crm_projects.submission_id` / `request_code` liên kết lỏng tới hồ sơ `submissions` (Firestore) và `deal_rooms` (D1).

## 4.2. Cloud Firestore Collections (`firebase-blueprint.json` & `firestore.rules`)
Gồm **18 collection** (cộng thêm `admins/{uid}` kiểm soát quyền):
- **Cấu hình:** `public_config` (read public, admin write), `admin_settings` (admin only), `agency_config` (admin only).
- **Tiếp nhận & AI:** `submissions` (public create có kiểm định schema + admin read/update/delete), `ai_runs` (admin only).
- **Demo & Phản hồi:** `demo_sites` (public read, admin write), `demo_feedback` (public create có giới hạn độ dài, admin manage).
- **Vận hành Agency & Client Portal:** `agency_clients`, `agency_contracts`, `agency_invoices`, `agency_referrals`, `client_portals` (khách đọc bằng token/truy vấn đơn lẻ, admin toàn quyền).
- **Phân tích:** `analytics_events` (public create theo schema sự kiện, admin đọc).
- **Mirror/Backup Core Platform:** `core_cms_posts`, `core_products`, `core_orders`, `member_workspaces`, `core_plugin_registry`.

## 4.3. Lưu trữ Cache, KV, R2 & Browser Storage
- **Cloudflare KV (`ytuongkh-lamwebap-kv` · ID `36b11cc36f5d4d9a9dee0b00b37a9e52`) & Edge RAM Cache:**
  - Key `core:v1:public-feed`: cache JSON tổng hợp bài viết CMS, sản phẩm công khai và plugins (TTL 120s, đọc qua `CORE_CACHE_KV` sau khi mở binding trong `wrangler.jsonc`).
  - Trong RAM Worker/Node: `EDGE_CORE_FEED_MEM_CACHE`, `EDGE_WEBHOOK_LOGS` (tối đa 60 mục), `memoryHashCache` (cache kết quả AI theo SHA-256 input), `jwksCache` (khóa công khai Google JWKS TTL 30 phút), bản đồ Rate Limit & Cooldown theo IP.
- **Cloudflare R2 (`ytuongkh-lamwebap-r2`):**
  - Bucket đã được khởi tạo sẵn trên Cloudflare để hướng tới lưu tệp/ảnh thực tế (`uploads/<timestamp>-<uuid>.<ext>`), hiện chờ gắn binding `R2` vào `wrangler.jsonc` và bổ sung endpoint `/api/upload`, `/api/files/:key` để tách dần ảnh Base64 khỏi Firestore.
- **Trình duyệt (`localStorage`):**
  - `ytuongkh_duyvo_win_draft_v2`: tự động lưu bản nháp form 3 bước của khách.
  - `ytuongkh_duyvo_win_cooldown_v1`: bộ đếm thời gian chờ chống gửi form trùng lặp.
  - `ytuongkh_duyvo_win_lang_v2`: ngôn ngữ VI/EN đang chọn.
  - `duyvo_core_cart_v1` & `duyvo_core_guest_workspace_v1`: giỏ hàng (tối đa 30 món) & workspace khách vãng lai.
  - `dv_demo_sandbox_drafts_v1`, `dv_demo_sandbox_visitor_v1`, `dv_demo_sandbox_visitors_dir_v1`: bản nháp cấu hình Demo Sandbox và phiên khách xem mẫu.
  - `ytuongkh_analytics_events_v1`: bộ đệm sự kiện analytics cục bộ khi offline/fallback.
  - `ytuongkh_architect_dna_md_v1`: cache Markdown kiến trúc DNA tại Admin Studio.
  - `dv_webhook_delivery_logs_v1`: nhật ký giám sát webhook phía Admin UI.
- **Trình duyệt (`sessionStorage`):**
  - `ytuongkh_analytics_session_v1`: mã băm phiên ẩn danh phục vụ funnel analytics.
- **Không lưu xuống đĩa/Storage (RAM-only):** Google Workspace OAuth Access Token (`cachedWorkspaceAccessToken` trong `src/lib/firebase.ts`).

---

# 5. Luồng Người dùng & Luồng Dữ liệu (Userflow & Dataflow)

## 5.1. Luồng Tiếp nhận Ý tưởng 3 bước (Client Intake → Firestore + Webhook + CRM)
1. **Mở web & Nhập liệu:** Khách truy cập `ytuongkh.duyvo.win`, có thể dán đoạn mô tả tự do vào `AiIntakeAutoFillBar` (gọi `/api/ai/intake-autofill`) hoặc tự nhập qua 3 bước (`Step1BasicInfo` → `Step2ExtendedInfo` → `Step3ReviewConfirm`). Dữ liệu liên tục autosave vào `localStorage`.
2. **Xử lý ảnh tại trình duyệt (0-token):** Khi khách tải ảnh logo/tham khảo (`imageCompressor.ts`), trình duyệt tự nén xuống JPEG tối đa `1024px` (chất lượng `0.78`, tối đa 5 ảnh) và dùng Canvas 64×64 trích xuất 2 mã màu thương hiệu chủ đạo trong `< 25ms`.
3. **Bảo mật & Tiền xử lý ở Edge:** Khi bấm Gửi, frontend gọi `POST /api/security/prepare-submission` kèm Turnstile token → Edge kiểm tra anti-bot, rate-limit, cooldown, mã hóa PII bằng AES-256-GCM (nếu có `ENCRYPTION_MASTER_KEY`) và trả payload an toàn.
4. **Lưu trữ & Thông báo:** Frontend lưu hồ sơ vào Firestore (`submissions`), gửi sự kiện webhook qua `/api/webhook/proxy` (đến Google Apps Script / Make / Zapier), sinh bản tóm tắt/prompt kỹ thuật và hiển thị `ThankYouView` kèm mã hồ sơ (`DVW-...`).

## 5.2. Luồng Demo Factory & Phản hồi Ghim trực quan (Pin-to-Comment Refinement)
1. **Dựng Demo:** Admin vào `AdminSubmissionsTab` → chọn hồ sơ → gọi `/api/factory/build-pack` hoặc `/api/factory/build-demo` → tùy chọn đẩy GitHub (`/api/factory/push-github`), deploy Cloudflare (`/api/factory/deploy-cloudflare`) và gửi email mời khách (`/api/factory/send-email`).
2. **Khách ghim góp ý trực tiếp:** Khách mở bản Demo (nội bộ hoặc nhúng `/api/refinement/widget.js`) → bấm vào vị trí bất kỳ trên màn hình (`DemoFeedbackPinOverlay`) → gửi tọa độ `(x_percent, y_percent)`, `dom_selector`, `element_text`, mức ưu tiên và ghi chú tự do lên `POST /api/refinement/public/pin` → lưu vào `refinement_feedback_items` thuộc batch đang mở trong D1.
3. **Gom batch & Biên dịch Prompt sửa code:** Khi khách bấm gửi sớm (`/api/refinement/public/flush`) hoặc Cron `0 1 * * *` quét các batch hết cửa sổ thời gian, Admin vào `AdminRefinementHubTab` gọi `/api/refinement/admin/compile-launch` để Gemini tổng hợp toàn bộ pin thành 1 Prompt kỹ thuật hoàn chỉnh copy sang AI Studio/IDE.

## 5.3. Luồng Chốt đơn 1-Link (Deal Room) & Thanh toán
1. **Tạo Deal Room:** Admin tạo phòng chốt đơn (`/api/deals/admin/upsert`), đính kèm link Demo, bảng so sánh QA, các gói giá/đặt cọc và hạn ưu đãi → sinh link `/deal/<public_token>`.
2. **Khách xem & đo lường:** Khách mở link (`DealRoomPage`), trình duyệt định kỳ gửi `POST /api/deals/public/:token/beacon` (ghi nhận `section_id`, thời lượng xem vào `deal_telemetry_events`) và hiển thị thanh toán VietQR (ảnh động `img.vietqr.io`) hoặc Stripe Checkout (`/api/payments/stripe/create-checkout-session`).
3. **Khách chốt đơn:** Bấm xác nhận/đặt cọc gửi `POST /api/deals/public/:token/action` cập nhật trạng thái `deal_rooms` và kích hoạt cảnh báo về Admin.

## 5.4. Luồng Quản trị CRM Dự án 360° & Dòng thời gian hợp nhất
1. **Tạo hoặc Liên kết hồ sơ:** Admin mở tab `AdminProjectCrmTab` (hoặc bấm nút mở nhanh từ từng hồ sơ trong `AdminSubmissionsTab`) → gọi `POST /api/project-crm/projects` để đồng bộ khách từ hồ sơ intake vào bảng `crm_projects`.
2. **Theo dõi tiến trình 6 giai đoạn:** `Nhận yêu cầu (received)` → `Tư vấn (consulting)` → `Demo (demo)` → `Cọc (deposit)` → `Nâng cấp (upgrading)` → `Bảo hành (warranty)`. Mỗi lần chuyển giai đoạn qua `PATCH /api/project-crm/projects/:id`, backend tự ghi vết mốc `stage_change` vào `crm_project_events`.
3. **Nhật ký hợp nhất:** Admin ghi nhanh các mục thuộc 4 nhóm lọc chính (**Ý tưởng khách**, **Yêu cầu sửa**, **Bước kỹ thuật**, **Chăm sóc**) + trạng thái xử lý (`open` / `in_progress` / `done`), tra cứu nhanh link Demo/Live/Repo/Tên miền/Cọc/Lịch chăm sóc và sao lưu toàn bộ cùng snapshot D1 (`/api/architect/backup`).

## 5.5. Các điểm Dữ liệu Phi cấu trúc đi qua hệ thống
- **Văn bản tự do của khách hàng:** Mô tả ý tưởng ở `AiIntakeAutoFillBar`, mục tiêu kinh doanh/yêu cầu riêng ở Form 3 bước, bình luận ghim trên `DemoFeedbackPinOverlay` (`comment`), phản hồi `demo_feedback`.
- **Hình ảnh & Đường dẫn tham khảo:** Tối đa 5 ảnh tải lên (chuyển thành Base64 JPEG data URL sau nén), danh sách `referenceLinks` (URL website mẫu khách thích).
- **Nội dung Nhật ký & Tài liệu:** Ghi chú ý tưởng/kỹ thuật/chăm sóc tự do trong `crm_project_events.content`, ghi chú hợp đồng/hóa đơn, nội dung Markdown trong `core_cms_posts.content_markdown` và `architect_blueprint_config.ai_dna_markdown`.
- **Dữ liệu ngoài phi chuẩn:** Tin RSS thô từ các nguồn công nghệ trong `techRadarEngine.ts` và phản hồi JSON từ webhook/edgeaudit ngoài.

---

# 6. Điểm nghẽn Thủ công & Cơ hội Tự động hóa (Quan trọng cho AI Agent)

## 6.1. Các khâu đang Hardcoded hoặc thao tác Thủ công nhiều bước
1. **Danh sách Admin cố định trong mã nguồn:** `AUTHORIZED_ADMIN_EMAILS` đang viết cứng (`duyvothucduong@gmail.com`, `quocduy240@gmail.com`) ở cả frontend (`src/lib/firebase.ts`) và edge (`src/edge/security.ts`) thay vì quản trị động qua bảng vai trò.
2. **Quy trình từ Refinement / Master Pack → Sửa mã nguồn vẫn thủ công:** Hệ thống đã biên dịch ra Prompt sửa code (`/api/refinement/admin/compile-launch`, `/api/factory/build-pack`), nhưng Admin vẫn phải sao chép thủ công Prompt đó dán vào AI Studio/IDE, chỉnh sửa và deploy lại.
3. **Đối soát thanh toán VietQR thủ công:** Hệ thống sinh mã ảnh VietQR động nhưng **chưa có webhook ngân hàng (Casso/SePay)** để tự động xác nhận tiền về; Admin phải tự kiểm tra sao kê và cập nhật `paid_vnd` / `payment_status` trong CRM & Hóa đơn.
4. **Chăm sóc khách hàng & Nhắc lịch theo dõi thủ công:** `crm_projects.next_care_at` và `followUpCadence.ts` mới dừng ở mức hiển thị cảnh báo quá hạn trên Admin UI và sinh mẫu tin nhắn; Admin vẫn phải tự mở Zalo/Email để gửi đi.
5. **Đồng bộ kép Firestore ↔ D1 & Hoàn tất đấu nối hạ tầng Cloudflare:** Một số thực thể tồn tại song song giữa Firestore (`submissions`, `agency_*`) và D1 (`deal_rooms`, `crm_projects`, `core_*`), đòi hỏi thao tác đồng bộ thủ công (ví dụ bấm nút "Đồng bộ CRM" hoặc chạy `/api/core/public-feed/sync`). Các tài nguyên Cloudflare thật (`ytuongkh-lamwebap-db`, `ytuongkh-lamwebap-kv`, `ytuongkh-lamwebap-r2`) đã được khởi tạo sẵn nhưng chưa bỏ comment / đấu nối vào `wrangler.jsonc` và `src/edge/router.ts` (đặc biệt R2 chưa gắn route upload để giảm tải ảnh Base64 trên Firestore).

## 6.2. Phân tách bắt buộc: Code Thuần (Deterministic) vs. Tiềm năng AI Agent

| Bắt buộc giữ 100% bằng Code Thuần (Deterministic — Không giao AI) | Tiềm năng cao cho AI Agent tự động hóa |
|---|---|
| **Xác thực & Phân quyền:** Xác minh chữ ký RS256 Firebase JWT qua JWKS (`security.ts`), luật `firestore.rules`, kiểm soát RBAC. | **Chuẩn hóa Brief phi cấu trúc:** Mở rộng `intake-autofill` + `brief_analyzer` tự đọc mô tả dài/link tham khảo của khách để bóc tách phạm vi, hạng mục trang và câu hỏi còn thiếu. |
| **Mã hóa & Bảo vệ biên:** AES-256-GCM PII (`crypto.ts`), chống SSRF webhook, Rate Limiter, Turnstile verification, chuẩn hóa/sanitize input. | **Tổng hợp & Phân nhóm Ghim Phản hồi:** Gom các pin trùng lặp từ nhiều lượt góp ý trên Demo, tự gắn độ ưu tiên kỹ thuật và đề xuất bản vá mã nguồn (PR/diff) trên GitHub. |
| **Tính toán tài chính & Thuế:** Định giá gói (`packageEstimator.ts`), công nợ/cọc (`quote_vnd - paid_vnd`), POS trừ tồn kho & tính VAT TT78 (`architectDb.ts`), sinh URL VietQR, tạo Stripe Checkout Session. | **Trợ lý Chăm sóc CRM 360°:** Đọc lịch sử `crm_project_events` + `deal_telemetry_events` (khách dừng lâu ở mục giá hay demo) để tự soạn kịch bản tin nhắn Zalo/Email cá nhân hóa đúng ngữ cảnh trước ngày `next_care_at`. |
| **CRUD D1/Firestore & Sao lưu:** Mọi truy vấn SQL có tham số hóa, chuyển giai đoạn CRM ghi audit `stage_change`, Backup/Restore JSON snapshot (`/api/architect/backup`, `/restore`), đồng bộ Google Sheets/Calendar theo API chính thức. | **Tư vấn Kiến trúc & Tech Radar:** Mở rộng `techRadarEngine.ts` + `architecture_advisor` để đối chiếu tin công nghệ mới với `tech_stack_json` của từng dự án đang ở giai đoạn `upgrading`/`warranty` và đề xuất gói nâng cấp định kỳ. |
| **Xử lý media cơ bản & QA tĩnh:** Nén ảnh Canvas JPEG & trích màu thương hiệu (`imageCompressor.ts`), chấm điểm `preflightQaEngine.ts`. | **Tự động phân loại Lead & Triage:** Kích hoạt tự động `triage_spam` ngay sau khi có hồ sơ mới để gắn nhãn độ ưu tiên (`priority`) và tạo sẵn bản ghi nháp trong `crm_projects`. |

---

# 7. Ràng buộc Kỹ thuật, Xác thực & Bảo mật

## 7.1. Cơ chế Đăng nhập, Phiên & Phân quyền (Auth / Session / RBAC)
- **Xác thực người dùng (Frontend):** Firebase Auth Google Sign-In (`signInWithPopup` kèm fallback `signInWithRedirect`). Hỗ trợ thêm luồng OAuth riêng phía client (`requestGoogleWorkspaceAccessToken`) chỉ giữ access token Google Sheets/Calendar trong biến RAM, tuyệt đối không lưu `localStorage`.
- **Xác thực phía Edge API (`src/edge/security.ts`):**
  - Mọi endpoint bảo vệ yêu cầu header `Authorization: Bearer <Firebase ID Token>`.
  - Edge tự xác minh token không cần Firebase Admin SDK: kiểm tra thuật toán `RS256`, hạn dùng `exp`, `aud`/`iss` trùng `FIREBASE_PROJECT_ID`, `email_verified === true`, và đối chiếu chữ ký bằng Web Crypto API (`RSASSA-PKCS1-v1_5` + `SHA-256`) dùng Google JWKS (cache 30 phút).
  - **Phân quyền 3 cấp:**
    1. `public`: truy cập form, demo showcase, feed công khai, Deal Room / Refinement / Client Portal bằng `public_token` / `portalAccessToken`.
    2. `member`: tài khoản Google đã xác thực email (dùng `/api/core/workspace`, xem/tạo đơn hàng của chính mình).
    3. `admin`: tài khoản Google đã xác thực và có email nằm trong `AUTHORIZED_ADMIN_EMAILS`.
  - **Cron nội bộ:** `/api/ai/cron-run` hỗ trợ header `x-cron-secret` khớp `CRON_SECRET` (hoặc Admin Bearer).
- **Bảo mật lớp Firestore (`firestore.rules`):** Áp dụng chiến lược **Default Deny** (`match /{document=**} { allow read, write: if false; }`), kiểm tra chặt cấu trúc trường/độ dài cho thao tác public create (`submissions`, `demo_feedback`, `analytics_events`), và giới hạn ghi cấu hình/quản trị chỉ cho `isBootstrappedAdmin() || isAdmin()`.
- **Phòng vệ Edge & Bảo mật HTTP:**
  - Bộ lọc chặn AI scraper & tool tự động theo User-Agent (`GPTBot`, `ClaudeBot`, `CCBot`, `Bytespider`, `curl/`, `python-requests`...).
  - CORS chỉ phản hồi với các origin nằm trong allowlist (`ytuongkh.duyvo.win`, `*.duyvo.win`, `localhost`, `*.run.app`, `*.pages.dev`, `*.workers.dev`).
  - Gắn đầy đủ security headers: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Cross-Origin-Opener-Policy: same-origin-allow-popups` (để không gãy popup Google Sign-In).
  - Bảo vệ chống SSRF trên `/api/webhook/proxy`: bắt buộc HTTPS, chặn dải IP nội bộ/loopback (`localhost`, `127.*`, `10.*`, `192.168.*`, `172.16-31.*`, `169.254.*`) và chỉ cho phép host trong allowlist.

## 7.2. Biến môi trường & Secrets đang sử dụng (Chỉ liệt kê TÊN biến)
*(Nguồn kiểm chứng: `.env.example`, `server.ts`, `src/edge/router.ts`, `src/worker/index.ts`)*

- **AI & Ứng dụng:** `GEMINI_API_KEY`, `APP_URL`, `NODE_ENV`, `DISABLE_HMR`
- **Bảo mật, Mã hóa & Anti-Bot:** `ENCRYPTION_MASTER_KEY`, `TURNSTILE_SECRET_KEY`, `VERIFY_SIGNING_SECRET`, `CRON_SECRET`, `FIREBASE_PROJECT_ID`
- **Hạ tầng Cloudflare:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_D1_DATABASE_ID`
- **Tích hợp Bên thứ ba:** `WEBHOOK_URL`, `RESEND_API_KEY`, `GITHUB_TOKEN`, `STRIPE_SECRET_KEY`
- **Bindings Runtime trên Worker (`wrangler.jsonc` & Tài nguyên đã khởi tạo):**
  - Đang active: `ASSETS`
  - Đã tạo trên Cloudflare (chờ mở binding & đồng nhất tên trong `wrangler.jsonc`): D1 `ytuongkh-lamwebap-db` (`14f0a4f6-e619-45c7-a2cc-f5877ac03abb` → `CORE_DB`/`DB`), KV `ytuongkh-lamwebap-kv` (`36b11cc36f5d4d9a9dee0b00b37a9e52` → `CORE_CACHE_KV`/`KV`), R2 `ytuongkh-lamwebap-r2` (`R2`).
  - Secret dự kiến bổ sung nếu kích hoạt đăng nhập quản trị bằng token theo blueprint: `ADMIN_TOKEN` *(chưa sử dụng trong `src/edge/router.ts` hiện tại — đang dùng Firebase RS256 JWKS)*.

## 7.3. Giới hạn Kỹ thuật & Lưu ý Vận hành
- **Giới hạn payload & ảnh tải lên:**
  - Express server cục bộ đặt giới hạn thân yêu cầu `15mb` (`express.json({ limit: '15mb' })` trong `server.ts`).
  - Nén ảnh tại client mặc định tối đa **5 tệp**, cạnh lớn nhất `1024px`, chất lượng JPEG `0.78`; ảnh hiện lưu dưới dạng Base64 Data URL nên cần lưu ý giới hạn kích thước tài liệu **1 MiB** của Cloud Firestore khi gửi nhiều ảnh lớn (có thể chuyển sang lưu tệp lên bucket R2 `ytuongkh-lamwebap-r2` khi đấu nối route upload).
- **Giới hạn trạng thái in-memory trên Cloudflare Workers:**
  - Rate limit bucket, cooldown map, `memoryHashCache` (AI) và `EDGE_WEBHOOK_LOGS` (tối đa 60 mục) đang lưu trong bộ nhớ isolate của Worker; chúng sẽ tự reset khi Worker cold-start hoặc chạy trên nhiều POP khác nhau.
  - Để lưu trữ bền vững trên Production Cloudflare Workers, cần mở cấu hình trong `wrangler.jsonc` gắn đúng ID đã tạo cho D1 `ytuongkh-lamwebap-db` (`14f0a4f6-e619-45c7-a2cc-f5877ac03abb`), KV `ytuongkh-lamwebap-kv` (`36b11cc36f5d4d9a9dee0b00b37a9e52`) và R2 `ytuongkh-lamwebap-r2`, đồng thời chạy migration lên D1 remote.
- **Giới hạn CPU/Timeout & Độ trễ API AI:**
  - Các endpoint gọi Gemini (`build-demo`, `build-pack`, `compile-launch`, `ai/run`) phụ thuộc độ trễ mạng/model; `aiOrchestrator.ts` giới hạn chặt 3 model (`gemini-3.1-flash-lite`, `gemini-4-hydrogen`, `gemini-4-neon`), áp cơ chế tự động hạ tầng model theo ngân sách token và cache SHA-256 để tránh lặp token.
- **Cấu hình Firebase hiện tại:**
  - Tệp `firebase-applet-config.json` đã được khởi tạo đầy đủ với `projectId: "gen-lang-client-0128606853"`, `firestoreDatabaseId: "ai-studio-f7e55ef4-7dab-43e7-8410-e9007f0f0c14"` và đã triển khai `firestore.rules`.
