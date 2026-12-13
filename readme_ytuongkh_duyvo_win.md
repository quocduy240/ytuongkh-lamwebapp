# Tài liệu Kiến trúc Kỹ thuật & Vận hành Toàn diện — `ytuongkh.duyvo.win`

> **Phiên bản tài liệu:** Cập nhật toàn diện theo kiểm toán trực tiếp từ mã nguồn thực tế (Code-Audited — chỉ mô tả đúng các phân hệ, bảng dữ liệu, route API, binding Cloudflare và luồng vận hành đang thực sự chạy trong dự án).

---

# 1. Tổng quan & Giá trị Cốt lõi của Dự án

- **Tên dự án:** `ytuongkh.duyvo.win` (tên Cloudflare Worker trong `wrangler.jsonc`: `ytuongkh-duyvo-win`; tài nguyên hạ tầng Cloudflare đang đấu nối thực tế: D1 `ytuongkh-lamwebap-db`, KV `ytuongkh-lamwebap-kv`, R2 `ytuongkh-lamwebap-r2`).
- **Tư duy sản phẩm cốt lõi — Nguyên lý Tảng băng 3/10 Phần nổi & 7/10 Phần chìm (`IcebergArchitectureSection`):**
  - **3/10 Phần nổi:** Giao diện trực quan, cảm xúc thương hiệu, trải nghiệm đa thiết bị, hiệu ứng 4 mùa mượt mà giúp khách hàng chốt cảm nhận ngay lần chạm đầu tiên.
  - **7/10 Phần chìm:** Kiến trúc Fullstack Clean Architecture, bảo mật Edge/AES-256-GCM/SSRF/HMAC, SEO First-Byte bằng `HTMLRewriter`, D1/KV/R2 Cloudflare Edge, CRM 360°, tự động đối soát thanh toán và quy trình nâng cấp dần không phá vỡ hệ thống.
- **Mục tiêu vận hành khép kín trên 1 nền tảng duy nhất:**
  1. **Tiếp nhận Ý tưởng 3 bước Song ngữ (VI/EN):** `Step1BasicInfo` (kèm bộ chọn loại hình trực quan **Visual Mindmap / Visual Cards** `WebsiteTypeVisualSelector`) → `Step2ExtendedInfo` → `Step3ReviewConfirm`, hỗ trợ điền nhanh bằng AI (`AiIntakeAutoFillBar`), tự nén ảnh thương hiệu & trích màu tại trình duyệt, upload trực tiếp lên Cloudflare R2 (`/api/upload`), cấp ngay **Link theo dõi tiến độ Demo 24–48h** (`/api/crm/public/register-intake`).
  2. **Chuỗi Sản xuất, Tinh chỉnh & Nâng cấp Demo 7 Bước Chuẩn hóa:** Từ hồ sơ khách → Giải trình nhu cầu Admin → **Khởi tạo hạ tầng Cloudflare 1-Click** (`/api/edge/cf-provision-demo`) + **Sinh bộ `.md` Fullstack Clean Architecture thích ứng Cloudflare** → Đẩy AI Studio → GitHub → Cloudflare Auto-Deploy → QA 6 trụ cột → **Tự quét lưu Thư viện Dự án Web đã làm & Xem Live đa thiết bị** → **Nhận góp ý Pin-to-Comment / `/gop-y` của khách → Sinh `.md` tinh chỉnh tức thì** → **Vòng lặp Nâng cấp dần (Progressive Kaizen Loop: Demo Live → Gemini phân tích → `.md` nâng cấp #1, #2, #3... → AI Studio → Deploy)**.
  3. **Chuyển đổi & Quản trị Agency 360°:** Deal Room 1-Link (`/deal/:token`) có đo nhiệt tương tác & thanh toán VietQR (kèm webhook đối soát HMAC-SHA256) / Stripe Checkout → Client Portal (`/client/:token`) → Hợp đồng/Hóa đơn song ngữ → CRM Dự án 6 giai đoạn & Dòng thời gian hợp nhất.
  4. **Trải nghiệm Edge Hiệu năng cao:** Giao diện 4 Mùa (Xuân · Hạ · Thu · Đông) đồng bộ đồng hồ Edge + `HTMLRewriter` Zero-FOUC (chuyển mùa không làm re-render form), SEO First-Byte toàn diện kèm `/robots.txt` & `/sitemap.xml` động.
  5. **Nền tảng Mở rộng (Core Platform & Clean Architecture Studio):** CMS, E-Commerce/Giỏ hàng, Đơn hàng, Member Workspace, Plugin Registry, Menu kéo-thả, POS/Tồn kho/Thuế VN TT78, Preflight QA Code Thuần và Idle Tech Radar.
- **3 nhóm đối tượng người dùng:**
  1. **Khách hàng vãng lai / Tiềm năng (Public Client):** Xem slideshow 5 chủ đề, tìm hiểu tư duy Tảng băng 3/10–7/10, xem trực tiếp các dự án Web đã làm trên khung mô phỏng đa thiết bị (Desktop/Tablet/Mobile), gửi ý tưởng 3 bước, theo dõi tiến độ Demo 24–48h, xem Demo & ghim góp ý trực tiếp, chốt đơn qua Deal Room và tra cứu Client Portal bằng mã bí mật (`portalAccessToken`).
  2. **Thành viên đăng nhập Google (Authenticated Member):** Sử dụng `CoreLiveWorkspacePage`, đồng bộ danh sách yêu thích/cấu hình, đặt & theo dõi đơn hàng cá nhân.
  3. **Quản trị viên (Verified Admin):** Đăng nhập Google bằng tài khoản thuộc danh sách Admin (kết hợp `AUTHORIZED_ADMIN_EMAILS` gốc + danh sách Admin động lưu trong Cloudflare KV `/api/security/dynamic-admins`) để điều hành **17 phân hệ** trong `AdminPortal`:
     - `submissions` (Hồ sơ & Cẩm nang Tạo Demo 7 bước)
     - `project_crm` (CRM Dự án 360°)
     - `refinement_hub` (Refinement Launchpad Pin-to-Comment)
     - `architect_studio` (Clean Architecture Studio, POS & Tech Radar)
     - `demo_sandbox` (Demo Sandbox & Phiên thử nghiệm)
     - `portfolio_projects` (Dự án Web đã làm + Plugin Quét URL + Khung Xem Live Đa thiết bị)
     - `core_hub` (Core Platform: CMS, Sản phẩm, Đơn hàng, Plugins)
     - `crm_devops` (Khách hàng Agency & DevOps Registry)
     - `contracts_invoices` (Hợp đồng & Hóa đơn song ngữ)
     - `packages_promo` (Gói dịch vụ, Ưu đãi & Cổng thanh toán)
     - `referrals_care` (Giới thiệu 2 chiều & Chăm sóc khách hàng)
     - `ai_agents` (AI Agents Orchestrator, Isolated Edge Agent Telemetry & Self-Test)
     - `seo_studio` (SEO & Sitemap Toàn diện + Audit 100 điểm)
     - `security_edge` (Bảo mật, Dynamic Admins, Webhook Monitor & Hạ tầng Edge)
     - `config` (Cấu hình Site & Lịch chuyển 4 Mùa)
     - `catalog` (Danh mục Loại hình, Tính năng, Phong cách)
     - `playbook` (Cẩm nang Vận hành Backend toàn diện + Nút đồng bộ 1-Click)
- **Môi trường triển khai:**
  - **Production:** Cloudflare Workers + Cloudflare Static Assets (`wrangler.jsonc`), Custom Domain `ytuongkh.duyvo.win`, tự động CI/CD qua `.github/workflows/deploy-cloudflare.yml` mỗi khi đẩy lên nhánh `main`.
  - **Local / Preview Full-stack:** Node.js + Express (`server.ts`, cổng `3000`) mount Vite dev middleware (hoặc `dist/` ở production) dùng chung nguyên vẹn lõi Edge Router (`src/edge/router.ts`), `/robots.txt`, `/sitemap.xml` và cầu nối SQLite cục bộ (`src/server/localD1Sqlite.ts`).

---

# 2. Tech Stack & Hạ tầng (Infrastructure)

## 2.1. Frontend, Backend & Runtime
- **Frontend:**
  - React `19.0.1` + React DOM `19.0.1`
  - Vite `8.3.0` (`@vitejs/plugin-react` `6.1.1`)
  - TypeScript `7.0.2`
  - Tailwind CSS `4.3.3` (`@tailwindcss/vite` `4.3.3`)
  - UI, Hiệu ứng & Biểu đồ: `lucide-react` `0.546.0`, `motion` `12.23.24`, `recharts` `3.11.1`
- **Backend / Edge Runtime:**
  - **Core API Layer:** Web Standard Fetch Router thuần (`src/edge/router.ts`, không phụ thuộc khung nặng Express/Hono), dùng chung giữa Cloudflare Workers (`src/worker/index.ts`) và Node.js (`server.ts`).
  - **Động cơ Code Thuần Web Standard (`src/edge/`):**
    - `seasonEngine.ts` (chu kỳ 4 mùa theo đồng hồ Edge)
    - `seoEngine.ts` (SEO First-Byte + Sitemap + Robots + Audit 100 điểm)
    - `portfolioScraperEngine.ts` (quét metadata URL chống SSRF + Proxy HTML Live Preview cô lập nguồn)
    - `cfProvisioner.ts` (khởi tạo idempotent D1/KV/R2/Queue qua Cloudflare REST API)
    - `security.ts` (Firebase JWT RS256 JWKS, CORS, CSP `frame-src 'self' https:`, Sliding-Window Rate Limit, Turnstile, SSRF, Dynamic Admins KV)
    - `crypto.ts` (AES-256-GCM PII, HMAC-SHA256, SHA-256, masking)
    - `preflightQaEngine.ts` (kiểm định QA tĩnh 100% code thuần)
  - **Cloudflare CLI / Runtime:** `wrangler` `4.166.0` (`compatibility_date: "2025-09-01"`, `compatibility_flags: ["nodejs_compat"]`).
  - **Local / Node Bridge:** Express `4.21.2`, `tsx` `4.21.0`, `dotenv` `17.2.3`, `src/server/localD1Sqlite.ts` (`node:sqlite` trên Node 22+ và fallback in-memory).
- **AI, Firebase & Chất lượng mã:**
  - `@google/genai` `3.6.1` (chỉ gọi tại server/edge; tách riêng lớp Isolated Edge Agent trong `src/services/agent/*`).
  - `firebase` `13.4.0` (Firebase Auth Google Sign-In + Cloud Firestore client SDK).
  - `eslint` `10.15.0`, `@firebase/eslint-plugin-security-rules` `0.0.2`.

## 2.2. Hạ tầng Cloudflare Đang Kích hoạt Thực tế (`wrangler.jsonc`)
Toàn bộ các tài nguyên cốt lõi đã được **đấu nối và kích hoạt trực tiếp** trong `wrangler.jsonc`:
- **Workers Static Assets (`ASSETS`):** Trỏ tới `./dist`, `not_found_handling: "single-page-application"`, bật `run_worker_first` cho `/`, `/index.html`, `/core`, `/core/*`, `/demo/*`, `/preview/*`, `/client/*`, `/admin`, `/api/*`, `/robots.txt`, `/sitemap.xml`.
- **Cloudflare D1 Database (`CORE_DB`):** `ytuongkh-lamwebap-db` (`database_id: 14f0a4f6-e619-45c7-a2cc-f5877ac03abb`, `migrations_dir: "migrations"`). Đang vận hành **19 bảng SQLite** (tự động fallback D1 REST API → Local SQLite → In-memory khi chạy dev cục bộ).
- **Cloudflare KV Namespace (`CORE_CACHE_KV`):** `ytuongkh-lamwebap-kv` (`id: 36b11cc36f5d4d9a9dee0b00b37a9e52`) phục vụ 4 khóa cấu hình/cache toàn cầu (`core:v1:public-feed`, `site:season_theme_config:v1`, `site:seo_config:v1`, `security:dynamic_admins:v1`).
- **Cloudflare R2 Bucket (`R2`):** `ytuongkh-lamwebap-r2` phục vụ lưu trữ ảnh thương hiệu form tiếp nhận qua `POST /api/upload` (kiểm định Magic-Byte `<= 2MB`) và phát ảnh bất biến qua `GET /api/files/*`.
- **Cloudflare `HTMLRewriter` (`src/worker/index.ts`):** Chạy 1 lượt duy nhất trên mọi phản hồi `text/html` để bơm First-Byte: `data-season`, `cf-season-edge`, `<title>`, `description`, `robots`, `canonical`, `hreflang`, OpenGraph, Twitter Card, site verification, JSON-LD kèm header `X-Robots-Tag`, `X-CF-Season`, `X-CF-SEO`, `Server-Timing`.
- **Custom Domain Route:** `pattern: "ytuongkh.duyvo.win"`, `custom_domain: true` (kèm `workers_dev: true`, `observability: { enabled: true }`).
- **Cron Triggers (`"0 1 * * *"` — 01:00 UTC hằng ngày):** `handleScheduledCron()` thực thi 3 tác vụ bền vững không chặn nhau:
  1. Quét các batch Refinement đã chín để bắn webhook.
  2. Chạy Idle Tech Radar khi còn dư ngân sách token.
  3. Tổng hợp CRM Proactive Care Digest cho các dự án đến/quá hạn chăm sóc (`next_care_at <= today`).
- **GitHub Actions CI/CD (`.github/workflows/deploy-cloudflare.yml`):** Tự động chạy trên `push` vào `main` hoặc `workflow_dispatch`: Node 22 → `npm ci` → `npm run lint` (`tsc --noEmit`) → `cloudflare/wrangler-action@v3` (`deploy`).
- **Lưu ý phạm vi Cloudflare hiện tại của site chính:** Site chính `ytuongkh.duyvo.win` chưa sử dụng Durable Objects hay Queues, nhưng **bộ sinh cấu hình Demo cho khách (`aiStudioDemoBlueprint.ts` + `cfProvisioner.ts`)** tự động nhận diện hồ sơ khách để khuyến nghị & cấp phát thêm **Queues, Turnstile, Images CDN, Cron, Email Routing, Durable Objects, Stream, Web Analytics** cho từng dự án Demo con.

## 2.3. Dịch vụ & API bên thứ ba
- **Firebase Auth & Cloud Firestore:** Google Sign-In (`signInWithPopup` + fallback `signInWithRedirect`), lưu cấu hình realtime, hồ sơ intake và phân hệ Agency (`src/lib/firebase.ts`, `firebase-blueprint.json`, `firestore.rules`).
- **Google Gemini API (`@google/genai`):** Phục vụ Isolated Edge AI Agent (`/api/agent/*`), AI Agents Orchestrator (4 agents), Quick Assist, Intake Auto-Fill, Demo Factory, Refinement Compiler và Idle Tech Radar.
- **Google Workspace APIs (Client-side OAuth, token giữ hoàn toàn trong RAM):**
  - Google Sheets API v4: đồng bộ 3 sheet `DoanhThu_POS`, `TonKho_SKU`, `KhaiBaoThue_VN`.
  - Google Calendar API v3: đặt lịch tư vấn/bàn giao trực tiếp từ Admin.
- **VietQR (`img.vietqr.io`) + Webhook đối soát tự động:** Sinh mã QR chuyển khoản VND động và đối soát tiền về tự động qua `POST /api/payments/vietqr/webhook` xác thực chữ ký HMAC-SHA256.
- **Stripe Checkout Sessions (`api.stripe.com/v1/checkout/sessions`):** Tạo phiên thanh toán quốc tế USD (Card / Apple Pay / Google Pay).
- **Cloudflare REST APIs:** Turnstile `siteverify`, khởi tạo tài nguyên Demo 1-Click (`/api/edge/cf-provision-demo`), deploy Worker/DNS (`/api/factory/deploy-cloudflare`), D1 REST API.
- **Resend API (`RESEND_API_KEY`):** Gửi email xác thực chủ hồ sơ, cảnh báo SuperAdmin và thư mời nghiệm thu Demo.
- **GitHub REST API (`GITHUB_TOKEN`):** Đẩy gói mã nguồn Demo lên nhánh GitHub (`/api/factory/push-github`).
- **Outbound Webhooks (Apps Script / Make.com / Zapier):** Proxy chống SSRF qua `/api/webhook/proxy`.
- **Cầu nối EdgeAudit (`phantichwebsite.duyvo.win`):** Đồng bộ dự án kiểm toán website (`/api/edgeaudit/projects`, `/api/edgeaudit/sync`).

---

# 3. Kiến trúc & Bản đồ Mã nguồn (Codebase Map)

## 3.1. Cây thư mục chính

```text
.
├── .github/workflows/
│   └── deploy-cloudflare.yml         # CI/CD tự động type-check & deploy lên Cloudflare Workers khi push main
├── migrations/                       # Append-only SQL migrations cho Cloudflare D1
│   ├── 0001_cloudflare_d1_core.sql   # 5 bảng lõi Core Platform
│   └── 0002_ai_agent_telemetry.sql   # Bảng ai_usage_logs đo telemetry Isolated Edge AI Agent
├── public/                           # Tài nguyên tĩnh phục vụ trực tiếp ở root
│   ├── _headers                      # Security & cache headers cho static assets
│   ├── og-cover.jpg                  # Ảnh OpenGraph 16:9 mặc định
│   └── robots.txt                    # Fallback tĩnh (Worker/Express sinh động tại /robots.txt)
├── src/
│   ├── App.tsx                       # SPA entry: định tuyến view, Form 3 bước, Iceberg, Portfolio Showcase, Season & SEO
│   ├── main.tsx                      # React root mount + ErrorBoundary + AppContext/CorePlatformContext
│   ├── worker/
│   │   └── index.ts                  # Cloudflare Worker entrypoint (fetch, /robots.txt, /sitemap.xml, HTMLRewriter, cron)
│   ├── server/
│   │   └── localD1Sqlite.ts          # Giả lập D1Database bằng node:sqlite / In-memory cho Node dev
│   ├── edge/                         # 17 module API & Động cơ Web Standard dùng chung Workers & Express
│   │   ├── router.ts                 # Bộ định tuyến ~75 endpoint /api/* + serveDynamicRobotsTxt/SitemapXml
│   │   ├── seoEngine.ts              # Động cơ SEO thuần: sanitize, resolveSeoForUrl, robots.txt, sitemap.xml, audit 100đ
│   │   ├── seasonEngine.ts           # Động cơ 4 mùa thuần: tính chu kỳ theo đồng hồ Edge, khung giờ, KV sync
│   │   ├── portfolioScraperEngine.ts # Quét metadata URL chống SSRF + Proxy HTML Live Preview (opaque-origin sandbox)
│   │   ├── cfProvisioner.ts          # Cấp phát tự động 1-Click D1/KV/R2/Queue idempotent qua Cloudflare API
│   │   ├── security.ts               # Firebase JWT (RS256 JWKS), Dynamic Admins KV, CORS, CSP, Rate Limit, Turnstile, SSRF
│   │   ├── crypto.ts                 # AES-256-GCM PII, HMAC-SHA256, SHA-256 hashing, masking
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
│   ├── services/
│   │   ├── agent/                    # Kiến trúc Isolated Edge AI Agent (5 files)
│   │   │   ├── agentClient.ts        # Thực thi Agent với 3000ms guard, SSE & logging D1
│   │   │   ├── fallback.ts           # Graceful deterministic fallback khi AI lỗi/timeout/hết ngân sách
│   │   │   ├── guardrails.ts         # Phòng vệ Prompt Injection & kiểm soát vai trò/ngân sách
│   │   │   ├── schemas.ts            # Hợp đồng cấu trúc I/O chặt chẽ cho từng tác vụ Agent
│   │   │   └── tools.ts              # Danh mục công cụ nội bộ an toàn cho Agent
│   │   └── *.ts                      # edgeApiService, firestoreService, agencyFirestoreService, paymentService,
│   │                                 # corePlatformService, refinementService, dealRoomService, projectCrmService,
│   │                                 # architectService, demoSandboxService, googleWorkspaceService, analyticsService,
│   │                                 # edgeAuditGmailBridge, webhookMonitorService
│   ├── components/
│   │   ├── admin/                    # 28 components quản trị:
│   │   │                             # AdminPortal (17 tabs), AdminSubmissionsTab, DemoDeploymentPlaybookPanel (7 bước),
│   │   │                             # AiStudioDemoBlueprintModal (6 tabs gồm Vòng Nâng cấp), AdminPortfolioProjectsTab,
│   │   │                             # AdminPlaybookTab, AdminProjectCrmTab, AdminRefinementHubTab, AdminArchitectStudioTab,
│   │   │                             # AdminSeoStudioTab, AdminAiAgentsTab, EdgeAgentBridgePanel, AdminSecurityEdgeTab...
│   │   ├── agency/                   # ContractDocumentView, InvoiceDocumentView
│   │   ├── client/                   # ClientPortalPage, DealRoomPage, Payment*, Referral*
│   │   ├── core/                     # CoreLiveWorkspacePage, RetentionUtilityHub
│   │   ├── demos/                    # ClientCustomDemoPage, DemoFeedbackPinOverlay, InteractiveShowcaseGallery...
│   │   └── *.tsx                     # HeroSection, IcebergArchitectureSection, CompletedProjectsSection,
│   │                                 # CompletedProjectPreviewModal (Desktop/Tablet/Mobile Live Simulator),
│   │                                 # WebsiteTypeVisualSelector, Step1..3, AiIntakeAutoFillBar, SeoHeadManager,
│   │                                 # SeasonalAtmosphereCanvas, SeasonalThemeControl, Header, Footer, PlaybookDrawer
│   ├── utils/                        # aiStudioDemoBlueprint (Generator 7 bước + CF Adaptive Stack + Kaizen Loop),
│   │                                 # imageCompressor, packageEstimator, promptGenerator, validation, followUpCadence, agencyHelpers
│   ├── context/                      # AppContext, CorePlatformContext, SeasonThemeContext (tách biệt chống re-render form)
│   ├── types/                        # Hợp đồng TypeScript (ideaForm, projectCrm, dealRoom, corePlatform, refinement, agency...)
│   ├── data/                         # defaultConfig (kèm Playbook 7 bước chuẩn), demoTemplates, industryPresets, mockData
│   ├── lib/                          # firebase.ts (Firebase Auth/Firestore + Workspace OAuth RAM-only)
│   └── i18n/                         # translations.ts (từ điển song ngữ VI/EN)
├── server.ts                         # Node Express server (port 3000) bọc Edge Router, /robots.txt, /sitemap.xml + Vite
├── wrangler.jsonc                    # Cấu hình Cloudflare Workers, Static Assets, Cron, D1 (CORE_DB), KV (CORE_CACHE_KV), R2
├── firebase-blueprint.json           # Lược đồ 18 collection Firestore
├── firestore.rules                   # Luật bảo mật Firestore (RBAC, schema validation, default deny)
└── package.json                      # Scripts dev/build/lint/cf:dev/cf:check/cf:deploy và dependencies
```

## 3.2. Danh sách Đầy đủ API Endpoints & Edge Routes (`src/edge/router.ts`)

| Nhóm | Method | Path | Quyền truy cập | Chức năng chính |
|---|---|---|---|---|
| **Edge SEO & 4 Mùa** | `GET/HEAD` | `/robots.txt`, `/api/edge/robots.txt` | Public | Sinh động `robots.txt` (chặn AI scraper, khóa `/admin`, `/client/`, `/deal/`, `/preview/`, trỏ `Sitemap`) |
| | `GET/HEAD` | `/sitemap.xml`, `/api/edge/sitemap.xml` | Public | Sinh động XML Sitemap kèm `xhtml:link` hreflang VI/EN, 12 Demo mẫu và bài viết Core CMS (`published`) |
| | `GET/HEAD` | `/api/edge/seo-config` | Public | Đọc cấu hình SEO từ KV + chấm điểm kiểm định SEO 100 điểm |
| | `POST` | `/api/edge/seo-config` | Admin Bearer | Validate & đồng bộ cấu hình SEO Studio lên Cloudflare KV |
| | `GET/HEAD` | `/api/edge/season-state` | Public | Trả mùa đang chạy, thời gian còn lại theo đồng hồ Cloudflare Edge & `edgeColo` |
| | `POST` | `/api/edge/season-config` | Admin Bearer | Validate & đồng bộ lịch chuyển 4 mùa lên Cloudflare KV |
| **Portfolio & Demo Infra** | `POST` | `/api/edge/portfolio-scrape` | Admin Bearer | Plugin Code Thuần (SSRF-guarded) quét URL live để trích Title, Mô tả, OG Image, Favicon, Tech Stack |
| | `GET` | `/api/edge/portfolio-live-preview?url=...` | Public (Rate-limited) | Proxy HTML Code Thuần (SSRF-guarded + CSP sandbox `opaque-origin`) dự phòng xem Live các site chặn iframe |
| | `POST` | `/api/edge/cf-provision-demo` | Admin Bearer | Khởi tạo tự động 1-Click D1 / KV / R2 / Queue (idempotent) trên Cloudflare cho dự án Demo khách |
| **Isolated Edge AI Agent** | `POST` | `/api/agent/execute` | Admin Bearer | Thực thi tác vụ AI cô lập với bộ canh giờ 3000ms, Guardrails & Graceful Deterministic Fallback |
| | `GET` | `/api/agent/telemetry` | Admin Bearer | Đọc thống kê D1 `ai_usage_logs` + Ma trận cân bằng Code Thuần vs. AI |
| | `POST` | `/api/agent/self-test` | Admin Bearer | Tự kiểm thử 3 ca chuẩn (Happy Path / Fallback / Prompt Injection) |
| **R2 Media & Hệ thống** | `GET/HEAD` | `/api/health` | Public | Kiểm tra trạng thái Worker, D1, KV, R2, khóa mã hóa, Gemini API |
| | `POST` | `/api/upload` | Public (Rate-limited) | Upload ảnh thương hiệu (`<= 2MB`, kiểm định Magic-Byte JPEG/PNG/WebP/GIF) lên Cloudflare R2 |
| | `GET/HEAD` | `/api/files/*` | Public | Phát ảnh từ Cloudflare R2 kèm kiểm định đường dẫn an toàn & cache `immutable` |
| **Bảo mật & Webhook** | `POST` | `/api/security/prepare-submission` | Public + Turnstile | Kiểm định Turnstile/Honeypot/Time-Trap/Cooldown, mã hóa PII AES-256-GCM |
| | `POST` | `/api/security/decrypt-batch` | Admin Bearer | Giải mã hàng loạt PII của hồ sơ khách hàng |
| | `GET/POST` | `/api/security/dynamic-admins` | Admin Bearer | Đọc/cập nhật danh sách email Admin động lưu trên Cloudflare KV (`security:dynamic_admins:v1`) |
| | `POST` | `/api/webhook/proxy` | Public / Admin | Chuyển tiếp webhook (Apps Script/Make/Zapier) chống SSRF & ghi log |
| | `GET` | `/api/webhook/logs` | Admin Bearer | Xem tối đa 60 log giao nhận webhook gần nhất |
| **AI Orchestrator & Form** | `POST` | `/api/ai/run` | Admin Bearer | Chạy 1 trong 4 AI Agents (`triage_spam`, `brief_analyzer`, `executive_digest`, `architecture_advisor`) |
| | `POST` | `/api/ai/cron-run` | `x-cron-secret` / Admin | Chạy định kỳ tổng hợp AI digest |
| | `POST` | `/api/ai/quick-assist` | Public (Rate-limited) | Trợ lý tối ưu mô tả ý tưởng ở form khách |
| | `POST` | `/api/ai/intake-autofill` | Public (Rate-limited) | Phân tích đoạn mô tả tự do để điền nhanh form 3 bước |
| **Demo Factory & Email** | `POST` | `/api/factory/send-verification`, `/verify-email`, `/notify-client-action` | Public | Xác thực chủ hồ sơ qua email (HMAC) & gửi cảnh báo tương tác khách |
| | `POST` | `/api/factory/build-pack`, `/build-demo`, `/refine-pack`, `/push-github`, `/deploy-cloudflare`, `/send-email` | Admin Bearer | Dựng Master Pack/Demo, đẩy GitHub, deploy Cloudflare Worker/DNS, gửi email Resend |
| **Thanh toán** | `POST` | `/api/payments/stripe/create-checkout-session` | Public / Client | Tạo Stripe Checkout Session (USD) cho hóa đơn/cọc |
| | `POST` | `/api/payments/vietqr/webhook` | HMAC-SHA256 | Webhook đối soát chuyển khoản VietQR tự động theo mã `DVW-` / `REQ-` / `PRJ-` / `ORD-` |
| **Theo dõi Tiến độ Công khai** | `POST` | `/api/crm/public/register-intake` | Public | Cấp tức thì link theo dõi Demo 24–48h & kích hoạt phân loại Lead chạy nền (non-blocking) |
| | `GET` | `/api/crm/public/progress/:token` | Public (Token) | Tra cứu tiến độ 6 giai đoạn đã lọc sạch PII cho khách hàng |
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

# 4. Mô hình Dữ liệu & Lưu trữ (Dual-Store Architecture)

Hệ thống vận hành đồng bộ theo mô hình **Dual-Store + Edge Cache + R2 Object Storage**:
- **Cloudflare D1 (`ytuongkh-lamwebap-db`)**: Lưu dữ liệu quan hệ tốc độ cao tại Edge.
- **Cloud Firestore**: Lưu cấu hình realtime (Site, 4 Mùa, SEO, Thư viện Dự án Web đã làm, Playbook), hồ sơ intake và tài liệu Agency.
- **Cloudflare KV (`ytuongkh-lamwebap-kv`)**: Cache toàn cầu siêu nhanh cho First-Byte `HTMLRewriter`, Public Feed và Dynamic Admins.
- **Cloudflare R2 (`ytuongkh-lamwebap-r2`)**: Lưu trữ tệp ảnh thương hiệu của khách hàng.

## 4.1. Cơ sở dữ liệu quan hệ Cloudflare D1 / SQLite (19 bảng)

### A. Core Multi-Purpose Platform (`migrations/0001_cloudflare_d1_core.sql`)
- **`core_cms_posts`**: Bài viết CMS (`published` tự động vào `/sitemap.xml`).
- **`core_products`**: Sản phẩm / gói dịch vụ storefront (`sku`, `price_vnd`, `stock_qty`, `featured`).
- **`core_orders`**: Đơn hàng (`order_code`, `member_uid`, `items_json`, `payment_status`, `order_status`).
- **`member_workspaces`**: Không gian làm việc riêng của thành viên đăng nhập Google.
- **`core_plugin_registry`**: Sổ đăng ký bật/tắt module & plugin mở rộng.

### B. AI Agent Edge Telemetry (`migrations/0002_ai_agent_telemetry.sql`)
- **`ai_usage_logs`**: Ghi vết toàn bộ lượt gọi Isolated Edge AI Agent (`id`, `task_id`, `agent_group`, `model_used`, `caller_role`, `caller_id`, `prompt_token_count`, `candidates_token_count`, `latency_ms`, `fallback_triggered`, `degraded_mode`, `cache_hit`, `blocked_reason`, `tools_used_json`, `r2_artifact_key`, `created_at`).

### C. Refinement Launchpad (`src/edge/refinementDb.ts`)
- **`refinement_projects`**, **`refinement_batches`**, **`refinement_feedback_items`**, **`refinement_settings`**: Quản lý dự án ghim góp ý theo tọa độ `(x%, y%)`, gom batch và biên dịch Prompt sửa code.

### D. Clean Architecture Studio, POS & Tech Radar (`src/edge/architectDb.ts`)
- **`architect_blueprint_config`**, **`pos_inventory_items`**, **`pos_orders`**, **`tech_radar_insights`**, **`tech_radar_settings`**: Blueprint Clean Architecture, bán hàng/tồn kho/thuế VAT TT78, và radar quét RSS công nghệ định kỳ.

### E. Deal Rooms 1-Link (`src/edge/dealRoomDb.ts`)
- **`deal_rooms`**, **`deal_telemetry_events`**: Phòng chốt đơn 1-Link, bảng so sánh Trước/Sau & QA, đo lượt xem và thời gian dừng từng mục.

### F. Project CRM 360° & Unified Timeline (`src/edge/projectCrmDb.ts`)
- **`crm_projects`**, **`crm_project_events`**: Quản lý dự án 6 giai đoạn (`received` → `consulting` → `demo` → `deposit` → `upgrading` → `warranty`), nhắc lịch chăm sóc (`next_care_at`) và dòng thời gian hợp nhất.

## 4.2. Cloud Firestore Collections (`firebase-blueprint.json` & `firestore.rules`)
Gồm **18 collection** (cộng thêm `admins/{uid}`):
- **Cấu hình công khai:** `public_config` (`site_settings` gồm `seasonalTheme`, `seo`, `portfolioProjects`; `catalog`; `playbook` — public get, admin write), `agency_config` (`commerce`).
- **Cấu hình quản trị:** `admin_settings` (chứa cấu hình Webhook, Bảo mật Edge, Demo Factory, AI Orchestration, Backend Playbook — admin only).
- **Tiếp nhận & AI:** `submissions` (public create có kiểm định schema + admin quản trị), `ai_runs` (immutable, admin only).
- **Demo & Phản hồi:** `demo_sites` (public single-doc get theo `demoId`), `demo_feedback` (public create ràng buộc vào `demoId` tồn tại).
- **Vận hành Agency & Client Portal:** `agency_clients`, `agency_contracts`, `agency_invoices`, `agency_referrals`, `client_portals` (public single-doc get theo token 24–96 ký tự, cho khách ký duyệt hợp đồng & gửi ghi chú nâng cấp).
- **Phân tích:** `analytics_events` (cookie-free, zero-PII).
- **Mirror/Backup Core Platform:** `core_cms_posts`, `core_products`, `core_orders`, `member_workspaces`, `core_plugin_registry`.

## 4.3. Cloudflare KV, R2, Edge RAM & Browser Storage
- **Cloudflare KV (`CORE_CACHE_KV`):**
  - `core:v1:public-feed`: cache JSON tổng hợp bài viết CMS, sản phẩm công khai và plugins (TTL 120s).
  - `site:season_theme_config:v1`: cấu hình lịch chuyển đổi giao diện 4 mùa cho `HTMLRewriter` & `/api/edge/season-state`.
  - `site:seo_config:v1`: cấu hình SEO toàn diện cho `HTMLRewriter`, `/robots.txt`, `/sitemap.xml`.
  - `security:dynamic_admins:v1`: danh sách email quản trị viên bổ sung động không cần sửa mã nguồn.
- **Cloudflare R2 (`R2` — `ytuongkh-lamwebap-r2`):** Lưu ảnh thương hiệu tải lên qua `POST /api/upload` (kiểm định Magic-Byte `<= 2MB`) và phục vụ qua `GET /api/files/*`.
- **Trình duyệt (`localStorage`):**
  - `ytuongkh_duyvo_win_draft_v2`, `ytuongkh_duyvo_win_cooldown_v1`, `ytuongkh_duyvo_win_lang_v2`, `ytuongkh_season_particles_pref_v1`.
  - `ytuongkh_demo_sop_v2_<requestCode>` & `ytuongkh_demo_sop_panel_collapsed_v1`: trạng thái hoàn thành Checklist Cẩm nang 7 bước theo từng hồ sơ khách.
  - `ytuongkh_cf_demo_infra_v1_<requestCode>`: lưu kết quả khởi tạo hạ tầng Cloudflare 1-Click (D1 ID, KV ID, R2 Bucket, Queue, ADMIN_TOKEN) theo từng hồ sơ.
  - `ytuongkh_upgrade_loop_v1_<requestCode>`: lịch sử các vòng Nâng cấp dần (#1, #2, #3...) và liên kết Task Gemini phân tích.
  - `duyvo_core_cart_v1`, `duyvo_core_guest_workspace_v1`, `dv_demo_sandbox_drafts_v1`, `dv_demo_sandbox_visitor_v1`, `dv_demo_sandbox_visitors_dir_v1`, `ytuongkh_analytics_events_v1`, `ytuongkh_architect_dna_md_v1`, `dv_webhook_delivery_logs_v1`.
- **Trình duyệt (`sessionStorage`):** `ytuongkh_analytics_session_v1`.
- **RAM-only (không lưu storage):** Google Workspace OAuth Access Token (`cachedWorkspaceAccessToken`).

---

# 5. Các Luồng Vận hành Cốt lõi (End-to-End Workflows)

## 5.1. First-Byte Edge SEO & Giao diện 4 Mùa Zero-FOUC
1. Cloudflare Worker (`src/worker/index.ts`) chặn AI scraper, đọc đồng thời `site:season_theme_config:v1` và `site:seo_config:v1` từ KV, tính mùa đang chạy + metadata SEO đúng đường dẫn (cưỡng chế `noindex, nofollow, noarchive` cho `/admin`, `/client/*`, `/deal/*`, `/preview/*`).
2. `HTMLRewriter` bơm ngay từ byte đầu tiên `<html data-season="..." lang="...">`, `<title>`, meta, canonical, `hreflang`, OG/Twitter và JSON-LD.
3. React mount `SeasonThemeProvider` (tách riêng Context nên chuyển mùa mỗi 1 phút không làm re-render form, tự tạm hoãn khi khách đang gõ) và `useSeoHead` cập nhật `<head>` theo ngôn ngữ VI/EN.

## 5.2. Tiếp nhận Ý tưởng 3 bước, R2 Upload, Mã hóa PII & Theo dõi Tiến độ 24–48h
1. Khách xem slideshow 5 chủ đề (`HeroSection`), nắm rõ giá trị 3/10–7/10 (`IcebergArchitectureSection`), xem thử dự án đã làm (`CompletedProjectsSection`), chọn loại hình qua Mindmap (`WebsiteTypeVisualSelector`) và hoàn tất Form 3 bước (hoặc dán mô tả vào `AiIntakeAutoFillBar`).
2. Ảnh thương hiệu được nén tại trình duyệt (`imageCompressor.ts` — JPEG `1024px`, trích 2 mã màu trong `< 25ms`) và tải lên Cloudflare R2 (`POST /api/upload`, kiểm định Magic-Byte).
3. Gửi form qua `POST /api/security/prepare-submission` (Turnstile + Honeypot + Time-Trap + Cooldown + mã hóa PII AES-256-GCM) → lưu Firestore `submissions` → chuyển tiếp webhook chống SSRF → cấp **Link theo dõi tiến độ 24–48h** (`POST /api/crm/public/register-intake`) đồng thời kích hoạt phân loại Lead chạy nền bằng Isolated Edge AI Agent.

## 5.3. Quy trình 7 Bước Chuẩn hóa: Tạo Demo → Cloudflare → Tinh chỉnh Khách → Vòng lặp Nâng cấp dần
Toàn bộ quy trình được tích hợp trực tiếp trong Tab **Hồ sơ** (`DemoDeploymentPlaybookPanel.tsx` + `AiStudioDemoBlueprintModal.tsx` 6 tab + `src/utils/aiStudioDemoBlueprint.ts` + `src/edge/cfProvisioner.ts`):

- **Bước 01 — Đọc giải trình & Quy ước URL `demo`:** Giải mã PII AES-256-GCM 1-Click, xem bảng giải trình trực quan nhu cầu khách hàng, tự động đối chiếu cặp URL chuẩn có chữ **`demo` đứng đầu** (`demo.<tenmien>` ↔ `<tenmien>` hoặc `demo-<slug>.duyvo.win` ↔ `<slug>.duyvo.win`).
- **Bước 02 — Cấp phát Hạ tầng Cloudflare 1-Click & Sinh `.md` Bản Đầu (Tab 01 & Tab 03):**
  - Bấm **Khởi tạo hạ tầng Cloudflare 1-Click** (`POST /api/edge/cf-provision-demo` qua `cfProvisioner.ts`) để tự tạo/tái sử dụng idempotent **D1 + KV + R2 (+ Queue nếu cần)** và sinh `ADMIN_TOKEN` cục bộ bằng Web Crypto (giữ lệnh CLI `./init-cf-project.sh <slug>` làm phương án dự phòng).
  - Bộ phân tích **Adaptive Cloudflare Stack** tự động bật các dịch vụ Cloudflare phù hợp hồ sơ khách (Lõi Workers + Static Assets + D1 + KV + R2, cộng mở rộng Turnstile, Edge Rate Limit, Images CDN, Cron, Queues, Email Routing, Durable Objects, Stream, Web Analytics).
  - Bật **1-Click Token Góp ý Trực tiếp** để nhúng cứng nút Ghim góp ý nổi + trang `/gop-y` ngay từ bản Demo đầu tiên.
  - Xuất 1 tệp `.md` duy nhất (kèm `.github/workflows/deploy-cloudflare.yml`, `migrations/0001_init.sql`, `ensureD1Schema()`, Fullstack Clean Architecture, Zero-LLM core).
- **Bước 03 — AI Studio → Push GitHub → Cloudflare Auto-Deploy:** Dán `.md` vào Google AI Studio → Push GitHub → Cloudflare Workers Builds / GitHub Actions tự build & phát hành bản Demo online.
- **Bước 04 — Kiểm định QA 6 Trụ cột & Chạy thực tế:** Chấm kỹ thuật ở Temperature `0.1–0.2` (Bảo mật/RBAC, Giao diện/Responsive, Logic nghiệp vụ, Dữ liệu/D1, SEO/Hiệu năng, Góp ý Demo).
- **Bước 05 — Tự quét lưu Thư viện Dự án & Gửi Zalo (Tab 04 & Tab 05):** Dán link Demo vừa live → gọi `/api/edge/portfolio-scrape` tự quét ảnh bìa/tiêu đề/mô tả + gắn mã hồ sơ `clientRequestCode`, `productionUrl`, cờ `isDemoProject` → lưu thẳng vào Thư viện Dự án Web đã làm → copy tin nhắn Zalo bàn giao theo ngữ cảnh.
- **Bước 06 — Thu thập Góp ý Khách → Sinh `.md` Tinh chỉnh Tức thì (Tab 02):** Gom tự động góp ý Pin-to-Comment trên D1, trang `/gop-y`, `demo_feedback` Firestore và ghi chú Zalo → xuất ngay `refine-demo-<slug>-v<N>-aistudio.md` → dán vào AI Studio cập nhật → Deploy lại → đánh dấu `resolved` → chốt đơn & chuyển sang tên miền chính thức (bỏ chữ `demo`).
- **Bước 07 — Vòng lặp Nâng cấp dần (Progressive Kaizen Upgrade Loop — Tab 06 `upgrade`):**
  1. Copy link Demo đang chạy kèm Prompt kiểm toán chuyên sâu (biết rõ lịch sử các vòng trước) → dán sang Task Gemini phân tích (`https://gemini.google.com/app/f3481b8ea9661b4f?hl=vi`, có thể tùy chỉnh URL).
  2. Nhận bản đề xuất nâng cấp `.md` từ Gemini → dán ngược vào Tab `06 · Vòng Nâng cấp`.
  3. Hệ thống biên dịch tự động tệp `upgrade-demo-<slug>-nangcap-<N>-aistudio.md` kèm rào chắn chống phá vỡ hệ thống (Anti-Regression, không làm hỏng D1/API/UI đang chạy) → copy cho AI Studio nâng cấp → Deploy → lưu nhật ký vòng và tự động tiến sang **Nâng cấp #2, #3...**.

## 5.4. Thư viện Dự án Web đã làm & Khung Xem Sản phẩm Live Đa Thiết Bị
- **Plugin Quét URL Code Thuần (`POST /api/edge/portfolio-scrape`):** Tự bóc tách Title, Description, OG Image, Favicon, Schema & công nghệ của bất kỳ website HTTPS hợp lệ nào (có kiểm tra chống SSRF chặt chẽ, 0 token AI).
- **Khung Xem Sản phẩm Live Đa Thiết Bị (`CompletedProjectPreviewModal.tsx`):**
  - Dùng `ResizeObserver` tính tỷ lệ scale chính xác cho **Desktop (`1280px`)**, **Tablet (`768×1024`)**, **Mobile (`390×844`)** và chế độ **Toàn khung (Full-Frame)**.
  - **Chế độ Trực tiếp ↔ Proxy Dự phòng:** Mở trực tiếp qua CSP `frame-src 'self' https:`; nếu site đích gửi `X-Frame-Options: DENY` / `frame-ancestors`, watchdog `5.5s` hỗ trợ chuyển 1-Click sang `GET /api/edge/portfolio-live-preview?url=...` (bơm `<base href>`, gỡ meta refresh/script cản trở và khóa `sandbox` opaque-origin an toàn).

## 5.5. Deal Room 1-Link, Thanh toán, CRM 360° & Core Platform
- **Deal Room 1-Link (`/deal/:token`):** So sánh Trước/Sau & QA, gửi nhịp đo tương tác (`/beacon`), thanh toán **VietQR** (đối soát tự động qua webhook `POST /api/payments/vietqr/webhook` xác thực HMAC-SHA256 khớp mã `DVW-` / `REQ-` / `PRJ-` / `ORD-`) hoặc **Stripe Checkout** (`/api/payments/stripe/create-checkout-session`).
- **CRM Dự án 360°:** Quản lý 6 giai đoạn, dòng thời gian sự kiện hợp nhất (`idea`, `revision`, `technical`, `care`, `stage_change`, `deposit`), nhắc chăm sóc tự động qua Cron `0 1 * * *`, sao lưu/khôi phục JSON toàn bộ D1 (`/api/architect/backup`, `/restore`).
- **Core Platform & Clean Architecture Studio:** Quản lý CMS/Sản phẩm/Đơn hàng/Plugins cache tại KV (`core:v1:public-feed`), POS + tồn kho + VAT TT78 đồng bộ Google Sheets/Calendar, Preflight QA tĩnh và Idle Tech Radar.

## 5.6. Kiến trúc Isolated Edge AI Agent (`src/services/agent/*`)
- Mọi lời gọi Agent đi qua `POST /api/agent/execute` với:
  - **Guardrails (`guardrails.ts`):** Phát hiện Prompt Injection, kiểm tra vai trò và giới hạn ngân sách.
  - **Timeout Guard `3000ms` & Graceful Fallback (`fallback.ts`):** Tự động chuyển mượt về xử lý Code Thuần khi AI chậm/lỗi/quá tải.
  - **Telemetry D1 (`ai_usage_logs`):** Ghi nhận token, độ trễ, cache hit, trạng thái fallback tại `GET /api/agent/telemetry`.
  - **Self-Test tự động (`POST /api/agent/self-test`):** Kiểm chứng 3 kịch bản (Happy Path, Fallback, Prompt Injection) ngay trong giao diện Admin.

---

# 6. Phân tách Code Thuần (Deterministic) vs. AI & Điểm Tối ưu Tiếp theo

## 6.1. Nguyên tắc Phân tách Bắt buộc

| Bắt buộc giữ 100% bằng Code Thuần (Deterministic — Không giao AI) | Phần dùng AI có kiểm soát (Adapter + Fallback) |
|---|---|
| **Xác thực, Bảo mật & SEO Kỹ thuật:** Firebase JWT RS256 JWKS, Dynamic Admins KV, `firestore.rules`, AES-256-GCM PII, HMAC-SHA256 (VietQR/Email), chống SSRF, Magic-Byte Upload R2, Sliding-Window Rate Limit, Turnstile, `HTMLRewriter` SEO/4 Mùa, `/sitemap.xml`, `/robots.txt`, Audit SEO 100 điểm. | **Tư vấn & Điền nhanh Intake:** `quick-assist`, `intake-autofill` (bóc tách mô tả tự do sang form 3 bước). |
| **Hạ tầng Demo & Bộ Sinh `.md` Chuẩn hóa:** Khởi tạo Cloudflare 1-Click (`cfProvisioner.ts`), Adaptive Cloudflare Stack, sinh `.md` bản đầu / tinh chỉnh / nâng cấp dần (`aiStudioDemoBlueprint.ts`), quét metadata URL & Proxy Live Preview (`portfolioScraperEngine.ts`). | **Phân tích & Điều phối AI Agents:** `triage_spam` (chạy nền khi nhận hồ sơ mới), `brief_analyzer`, `executive_digest`, `architecture_advisor`, biên dịch Prompt Refinement, quét Tech Radar khi dư ngân sách. |
| **Tài chính, Dữ liệu & QA Tĩnh:** Định giá gói (`packageEstimator.ts`), POS trừ kho & VAT TT78, đối soát VietQR Webhook, Stripe Checkout, CRUD D1/Firestore, Backup/Restore JSON, nén ảnh Canvas JPEG & trích màu (`imageCompressor.ts`), `preflightQaEngine.ts`. | **Vòng lặp Nâng cấp dần ngoài hệ thống (Human-in-the-Loop):** Sử dụng Task Gemini phân tích link Demo thực tế rồi biên dịch ngược vào `.md` nâng cấp có kiểm soát chống hồi quy. |

## 6.2. Các Hạng mục Đã Hoàn thiện & Cơ hội Mở rộng Tiếp theo
- **Đã hoàn thiện so với phiên bản trước:** Đấu nối hoàn chỉnh D1 (`CORE_DB`), KV (`CORE_CACHE_KV`) và R2 (`R2`) trong `wrangler.jsonc`; hoàn thiện upload/phát ảnh R2 Magic-Byte; hoàn thiện webhook đối soát VietQR HMAC-SHA256; hỗ trợ Dynamic Admin Emails qua KV; kích hoạt Auto Lead Triage chạy nền & Link theo dõi tiến độ 24–48h; tích hợp Cron CRM Proactive Care Digest; hoàn thiện CI/CD GitHub Actions; hoàn thiện Quy trình 7 Bước Tạo Demo + Cấp phát Cloudflare 1-Click + Vòng lặp Nâng cấp dần + Khung Xem Live Đa thiết bị.
- **Cơ hội mở rộng tiếp theo:**
  1. Tự động gửi thông báo Zalo OA / Telegram cho Admin & Khách từ CRM Proactive Care Digest hằng ngày.
  2. Tích hợp trực tiếp tạo Pull Request GitHub từ kết quả biên dịch Refinement / Progressive Upgrade (giảm thao tác copy-paste qua AI Studio khi khách muốn chỉnh sửa nhỏ).
  3. Theo dõi tự động trạng thái uptime & SSL của các dự án trong Thư viện Dự án Web đã làm (`portfolioProjects`).

---

# 7. Bảo mật, Biến môi trường & Hướng dẫn Chạy / Deploy

## 7.1. Cơ chế Xác thực, Phân quyền & Phòng vệ Edge
- **Frontend Auth:** Firebase Auth Google Sign-In (`signInWithPopup` + fallback `signInWithRedirect`); Google Workspace OAuth giữ access token hoàn toàn trong RAM.
- **Edge API Auth (`src/edge/security.ts`):**
  - Xác minh `Authorization: Bearer <Firebase ID Token>` bằng Web Crypto RS256 JWKS (cache 30 phút), kiểm tra `exp`, `aud`/`iss`, `email_verified === true`.
  - **Phân quyền 3 cấp:** `public` (form, demo, SEO feeds, portfolio live preview, Deal Room/Refinement/Progress/Portal bằng token), `member` (tài khoản Google đã xác thực email), `admin` (email thuộc `AUTHORIZED_ADMIN_EMAILS` hoặc `security:dynamic_admins:v1` trên KV).
- **Bảo mật Nội dung & Iframe Preview:**
  - CSP cho phép `frame-src 'self' https:` để khung xem sản phẩm tải trang đích HTTPS; tuyến `/api/edge/portfolio-live-preview` khóa `Content-Security-Policy` cô lập (`sandbox allow-scripts allow-forms`) tránh thực thi trên cùng origin `ytuongkh.duyvo.win`.
  - Chặn SSRF (cấm `localhost`, IP nội bộ `10.x`, `127.x`, `169.254.x`, `192.168.x`, `::1`, non-HTTP/HTTPS) trên `/api/webhook/proxy`, `/api/edge/portfolio-scrape`, `/api/edge/portfolio-live-preview`.
  - Kiểm định Magic-Byte thực tế của tệp ảnh khi upload lên R2 (`<= 2MB`).
  - Escape nghiêm ngặt mọi chuỗi SEO (`escapeHtmlAttr`, `escapeXml`, `safeJsonLdStringify`) và cưỡng chế `X-Robots-Tag: noindex, nofollow, noarchive` cho tuyến riêng tư.

## 7.2. Biến môi trường & Secrets (Chỉ liệt kê TÊN biến theo `.env.example` & `wrangler.jsonc`)
- **Ứng dụng & AI:** `GEMINI_API_KEY`, `APP_URL`, `FIREBASE_PROJECT_ID`, `NODE_ENV`, `DISABLE_HMR`
- **Bảo mật & Mã hóa:** `ENCRYPTION_MASTER_KEY`, `TURNSTILE_SECRET_KEY`, `VERIFY_SIGNING_SECRET`, `CRON_SECRET`, `VIETQR_WEBHOOK_SECRET`
- **Hạ tầng Cloudflare:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_D1_DATABASE_ID`
- **Tích hợp Bên thứ ba:** `WEBHOOK_URL`, `RESEND_API_KEY`, `GITHUB_TOKEN`, `STRIPE_SECRET_KEY`
- **Bindings đang chạy trong `wrangler.jsonc`:** `ASSETS`, `CORE_DB` (`ytuongkh-lamwebap-db`), `CORE_CACHE_KV` (`36b11cc36f5d4d9a9dee0b00b37a9e52`), `R2` (`ytuongkh-lamwebap-r2`).

## 7.3. Lệnh Chạy, Kiểm thử & Deploy nhanh (`package.json`)

```bash
# 1. Cài đặt phụ thuộc & chạy phát triển full-stack cục bộ (Express + Vite, port 3000)
npm install
npm run dev

# 2. Kiểm tra kiểu TypeScript & đóng gói production
npm run lint          # tsc --noEmit
npm run build         # vite build

# 3. Chạy thử & kiểm tra cấu hình trên môi trường Cloudflare Workers cục bộ
npm run cf:dev        # wrangler dev
npm run cf:check      # wrangler deploy --dry-run

# 4. Áp dụng SQL migrations lên Cloudflare D1 (khi có migration mới)
npx wrangler d1 migrations apply ytuongkh-lamwebap-db --remote

# 5. Thiết lập Secrets trên Cloudflare Worker (chỉ cần làm 1 lần hoặc khi đổi khóa)
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put ENCRYPTION_MASTER_KEY
npx wrangler secret put CLOUDFLARE_API_TOKEN
npx wrangler secret put VIETQR_WEBHOOK_SECRET

# 6. Deploy thủ công (hoặc tự động khi git push main qua GitHub Actions)
npm run cf:deploy     # wrangler deploy
```

## 7.4. Kiểm thử bắt buộc (Playwright E2E, Ngân sách Bundle & Lighthouse CI)

> **Quy tắc cứng cho mọi phiên nâng cấp (từ Bước 8 trở đi):**
> - Mọi thay đổi mã nguồn **bắt buộc phải giữ xanh cả 6 bộ kiểm thử E2E** trong `tests/e2e/` trên cả hai viewport `mobile` (`390×844`) và `desktop` (`1440×900`).
> - **Mỗi tính năng mới bắt buộc đi kèm test E2E của chính tính năng đó** trong `tests/e2e/` (chọn phần tử bằng `data-testid`, không chọn bằng class Tailwind, không gọi Firebase/Turnstile thật).
> - Không sửa giao diện hay hành vi thực tế của trang chỉ để test "dễ qua".
> - GitHub Actions (`.github/workflows/deploy-cloudflare.yml`) chạy job `verify` (`lint` → `build` → `check:budget` → `test:e2e` → `test:lhci`) **trước** job `deploy` (`needs: verify`). Nếu bất kỳ bước nào đỏ, pipeline sẽ **chặn deploy** và tải lên `playwright-report/` để kiểm tra.

```bash
# Kiểm tra ngân sách JS ban đầu (bắt buộc <= 260 KB gzip)
npm run check:budget

# Cài Chromium cho Playwright (chỉ cần 1 lần trên máy mới)
npx playwright install --with-deps chromium

# Chạy toàn bộ 6 test E2E (mobile + desktop, chạy offline không phụ thuộc mạng ngoài)
npm run test:e2e

# Chạy Lighthouse CI (mobile, 3 lần chạy; chặn nếu Perf < 0.85, CLS > 0.1, LCP > 2500ms, A11y < 0.9)
npm run test:lhci
```

Danh sách 6 bộ test E2E bắt buộc trong `tests/e2e/`:
1. `cta-scroll.spec.ts` — Bấm CTA **"Nhận Demo 0đ"** (thanh dính mobile, header, hero) phải cuộn `#bieu-mau` dừng trong `0–120px` tính từ đỉnh viewport.
2. `sticky-bar.spec.ts` — Trên mobile, ở hero thanh dính chỉ hiện CTA nhận Demo; trong phiếu chi tiết khi cuộn sâu (`+800/+2000/+3500px`) luôn giữ nút chuyển bước.
3. `quick-intake.spec.ts` — Gửi trống hiện đủ 3 lỗi (nhu cầu, tên, Zalo/SĐT); điền đủ gửi thành công tới trang cảm ơn, payload `register-intake` có `intakeMode: 'quick'` và không chứa chuỗi `undefined`.
4. `full-intake.spec.ts` — Bước 1 chưa chọn loại hình mà bấm tiếp thì `#websiteType-error` nằm gọn trong viewport; đi đủ 3 bước với email bỏ trống gửi thành công.
5. `analytics-privacy.spec.ts` — Ghi đủ `form_view`, `form_start`, `form_submit_success` trong `localStorage['ytuongkh_analytics_events_v1']` và tuyệt đối không rò rỉ tên, SĐT hay email.
6. `zalo-placeholder.spec.ts` — Với cấu hình mặc định `0908 000 000`, trang không hiển thị bất kỳ link `zalo.me` nào.

> **Lưu ý cấu hình Firebase hiện tại:** `firebase-applet-config.json` trỏ tới `projectId: "gen-lang-client-0128606853"`, `firestoreDatabaseId: "ai-studio-f7e55ef4-7dab-43e7-8410-e9007f0f0c14"`, đã đồng bộ luật bảo mật `firestore.rules`.
