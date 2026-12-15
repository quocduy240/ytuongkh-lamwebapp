# Tài liệu Kiến trúc Kỹ thuật & Vận hành Toàn diện — `ytuongkh.duyvo.win` (DemoWeb0đ)

> **Phiên bản tài liệu:** v4.0 — **Code-Audited & AI-Onboarding Ready** (kiểm toán trực tiếp từ mã nguồn thực tế). Tài liệu này giúp lập trình viên hoặc AI Agent mới nắm toàn bộ kiến trúc, tuyến đường (routes), API, bảng D1/KV/R2, tính năng tăng trưởng/chuyển đổi, quy tắc bất biến và cổng kiểm thử CI trước khi chỉnh sửa mã nguồn.

---

# 1. Tổng quan & Định vị Sản phẩm

- **Tên dự án / Thương hiệu:** `ytuongkh.duyvo.win` (**DemoWeb0đ**) — Studio thiết kế Website & Webapp chuẩn Fullstack Edge, cam kết **0đ có bản Demo chạy thật trong 24–48 giờ** trước khi đặt cọc.
- **Hạ tầng Production (Cloudflare Workers):**
  - Worker Name: `ytuongkh-duyvo-win` (`wrangler.jsonc`)
  - Custom Domain: `https://ytuongkh.duyvo.win`
  - Bindings kích hoạt thực tế: `ASSETS` (`./dist`), D1 `CORE_DB` (`ytuongkh-lamwebap-db`), KV `CORE_CACHE_KV` (`ytuongkh-lamwebap-kv`), R2 `R2` (`ytuongkh-lamwebap-r2`), Cron `"0 1 * * *"`.
- **Tư duy sản phẩm cốt lõi — Nguyên lý Tảng băng 3/10 Phần nổi & 7/10 Phần chìm (`IcebergArchitectureSection`):**
  - **3/10 Phần nổi:** Giao diện sắc nét, 30 mẫu Demo ngành × 10 phong cách tương tác đa thiết bị, chỉnh chữ trực tiếp trên Demo, hiệu ứng 4 mùa theo đồng hồ Edge.
  - **7/10 Phần chìm:** Kiến trúc Edge-First Modular Monolith, Code Thuần (`< 5ms`, 0 LLM) cho mọi nghiệp vụ cốt lõi (X-Quang website, bóc tách ý tưởng 1 câu, chấm điểm ý định khách, tính giá, bảo mật AES-256-GCM/HMAC/SSRF), Zero-FOUC Styled Edge SSR First-Byte, CRM 360° và hệ thống kiểm thử tự động CI/CD.
- **Vòng đời Chuyển đổi Khép kín (End-to-End Funnel):**
  1. **Phễu chạm đầu 0 ma sát:** Thanh **1-Câu Natural Brief & Nhập bằng Giọng nói (`vi-VN`)** (`InstantSandboxBar`) + **Website X-Quang 2.0 & So găng Đối thủ** (`/audit/:id`) + **30 Mẫu Demo Tương tác theo ngành** (`/mau/:slug`) có chế độ **Chỉnh chữ & màu trực tiếp (Co-Edit Inline)** và **Checklist Tính năng Phổ biến / Nâng cao**.
  2. **Tiếp nhận Ý tưởng Linh hoạt:** Chế độ **Gửi nhanh 30 giây (`QuickIntakeForm`)**, **Phiếu 3 bước Song ngữ VI/EN (`Step1..3`)** kèm Mindmap chọn loại hình (`WebsiteTypeVisualSelector`), điền nhanh AI (`AiIntakeAutoFillBar`), nén ảnh & trích màu client (`imageCompressor.ts`), upload R2 Magic-Byte (`/api/upload`) và lưu tiến độ dang dở (`PartialIntakeSaveCard`).
  3. **Chấm điểm Ý định & Auto-Demo Tức thì (`< 5ms` Code Thuần):** `leadIntentScorer.ts` + `formBehaviorTracker.ts` phân tầng lead `P1..P4` → `autoDemoPipeline.ts` dựng tức thì bản Phác thảo cá nhân hóa (`/phac-thao/:token`) + Link theo dõi tiến độ 24–48h + cảnh báo **Telegram Bot** (`leadAlertNotifier.ts`).
  4. **Sản xuất, Tinh chỉnh & Nâng cấp Demo 7 Bước (`AdminPortal` — 17 phân hệ):** Cấp phát hạ tầng Cloudflare 1-Click (`/api/edge/cf-provision-demo`) → Sinh Blueprint `.md` chuẩn **Modular Monolith + Clean Architecture** (tự ghép SQL `migrations/0001_init.sql` & Cloudflare Bindings theo tính năng đã tick) → QA 6 trụ cột → Lưu Thư viện Dự án Web đã làm → Nhận góp ý Pin-to-Comment (`/api/refinement/*`) → Vòng lặp Nâng cấp dần (Progressive Kaizen Loop).
  5. **Chốt Gói & Vận hành Hậu mãi:** **PricingGuide TCO & Guided Picker** → **Deal Room 2.0 (`/deal/:token`)** (Add-on tương tác, Mobile Sticky CTA, đếm ngược 48h, **Golden Radar `golden_now`** bắn cảnh báo Telegram + kịch bản Zalo Deep Link, thanh toán **VietQR HMAC-SHA256** / **Stripe USD**) → **Client Portal (`/client/:token`)** → **Bánh đà Giới thiệu 2 chiều (`referralAttribution.ts`)** → **CRM 360° & Care Digest tự động**.

---

# 2. Tech Stack, Kiến trúc Runtime & Quy tắc Bất biến (AI Must-Know)

## 2.1. Tech Stack thực tế (`package.json`)
- **Frontend SPA:** React `19.0.1`, Vite `8.3.0`, TypeScript `7.0.2`, Tailwind CSS `4.3.3` (`@tailwindcss/vite`), `lucide-react` `0.546.0`, `motion` `12.23.24`, `recharts` `3.11.1`.
- **Edge Backend & Worker:** Web Standard Fetch API thuần (0 Express/Hono trong Worker) — dùng chung 100% giữa:
  - **Production:** Cloudflare Workers (`src/worker/index.ts`, `wrangler` `4.166.0`, `compatibility_date: "2025-09-01"`, `nodejs_compat`).
  - **Local / Preview:** Node.js + Express `4.21.2` (`server.ts`, port `3000`, `tsx`) mount Vite middleware + cầu nối cục bộ (`localD1Sqlite.ts`, `LOCAL_KV_ADAPTER` in-memory TTL, `LOCAL_R2_ADAPTER` disk).
- **AI, Auth & Storage:** `@google/genai` `3.6.1` (chỉ chạy ở server/edge, tuyệt đối không lộ khóa xuống browser), `firebase` `13.4.0` (Google Sign-In + Firestore, tách chunk `vendor-firebase` và loại khỏi `modulepreload`), Cloudflare D1 / KV / R2.
- **Testing & Quality Gates:** Vitest `5.1.2` (`tests/unit/`), Playwright `1.66.0` (`tests/e2e/`), Lighthouse CI `@lhci/cli` `0.17.0`, Bundle Budget Script (`scripts/check-bundle-budget.mjs`).

## 2.2. 6 Luật Bất biến Kiến trúc (Cấm vi phạm khi mở rộng)
1. **Bundle Budget `<= 260 KB gzip` cho JS ban đầu:** Mọi trang phụ, 30 pack JSON demo (`SEED_PACK_LOADERS`), AdminPortal, Recharts, Firebase SDK phải lazy-load (`lazyWithRetry.ts` / dynamic `import()`). `vite.config.ts` cấu hình `build.modulePreload.resolveDependencies` loại bỏ `vendor-firebase`.
2. **Code Thuần (Deterministic-First) cho mọi lõi nghiệp vụ & Edge:** `edgeSsrRenderer.ts`, `websiteXrayEngine.ts`, `leadIntentScorer.ts`, `naturalBriefParser.ts`, `seasonEngine.ts`, `seoEngine.ts`, `portfolioScraperEngine.ts`, `preflightQaEngine.ts`, `cfProvisioner.ts`, `security.ts`, `crypto.ts` chạy 100% Web Standards, 0 LLM, 0 Node built-ins.
3. **Zero-FOUC Styled Edge SSR — Không cloaking:** Nội dung SSR bơm vào `<div id="root">` tại `src/worker/index.ts` dùng khung hiển thị `.essr-*` (`EDGE_SSR_CRITICAL_CSS`, ~2.4 KB raw / ~1 KB gzip) khớp 1:1 bố cục React (không `display: none`) và tự dọn `#edge-ssr-critical` sau `createRoot().render()` trong `src/main.tsx`.
4. **D1 Migration chỉ mở rộng (Append-Only):** Thêm tệp mới `migrations/00xx_*.sql` (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN`), không `DROP TABLE/COLUMN` phá hủy dữ liệu.
5. **Bảo mật Đa lớp tại Edge:** Mọi route Admin đều xác thực `verifyFirebaseAdminBearer(authHeader, projectId, resolveCoreKv(env))` (hỗ trợ cả bootstrap Admin & Dynamic Admins KV). Mọi outbound fetch đều kiểm định SSRF kèm vòng lặp `redirect: 'manual'` tối đa 3 hop.
6. **Không gọi `window.alert` / Không hardcode bí mật:** Secrets nằm trong Cloudflare Worker Secrets / `.env` (liệt kê tên biến tại `.env.example`).

---

# 3. Bản đồ Mã nguồn (Codebase Map)

```text
.
├── .github/workflows/
│   ├── ci.yml                              # CI Quality Gate: tsc, vitest, vite build, check:budget, wrangler dry-run
│   └── deploy-cloudflare.yml               # Verify (tsc + unit + budget + Playwright E2E + LHCI) → Deploy Cloudflare
├── migrations/                             # 9 Append-Only D1 migrations + seed media
│   ├── 0001_cloudflare_d1_core.sql         # 5 bảng lõi Core Platform (CMS, Products, Orders, Workspaces, Plugins)
│   ├── 0002_ai_agent_telemetry.sql         # Bảng ai_usage_logs (Isolated Edge AI Agent telemetry)
│   ├── 0003_cloudflare_live_data.sql       # cf_site_configs, cf_submissions, cf_app_records
│   ├── 0004_cms_dynamic_and_r2_media.sql   # core_cms_media (R2), core_global_variables, cột CMS mở rộng
│   ├── 0005_intake_mode.sql                # intake_mode, last_step trên cf_submissions
│   ├── 0006_demo_packs.sql                 # demo_packs (lưu/override mẫu demo ngành trên D1)
│   ├── 0007_demo_sketches.sql              # demo_sketches (phác thảo tức thì /phac-thao/:token)
│   ├── 0008_deal_room_addons.sql           # Add-ons, giới hạn vòng chỉnh sửa, source_audit_id trên deal_rooms
│   ├── 0009_intent_scoring_and_autodemo.sql# intent_score, intent_tier, intent_flags_json, auto_demo_url trên crm_projects
│   └── seed_34_media_first10_d1.sql        # Seed 34 ảnh WebP R2 cho 10 bài CMS đầu tiên
├── scripts/
│   ├── check-bundle-budget.mjs             # Kiểm định ngân sách initial JS <= 260 KB gzip từ dist/index.html
│   ├── optimize-images.mjs                 # Tối ưu ảnh WebP tĩnh
│   └── r2_media_pipeline_demoweb0d.py      # Pipeline sinh/xử lý/upload 190+ ảnh CMS lên R2 & SQL D1
├── src/
│   ├── main.tsx                            # React root mount + ErrorBoundary + xóa #edge-ssr-critical qua rAF
│   ├── App.tsx                             # SPA Shell: định tuyến view, Form 3 bước/Quick, X-Ray, Demo, Deal, Portal, Admin
│   ├── worker/
│   │   └── index.ts                        # Cloudflare Worker: /robots.txt, /sitemap.xml, /llms.txt, /api/*,
│   │                                       # Static Assets, Soft-404 guard, HTMLRewriter (SEO + 4 Mùa + Styled SSR + LCP sync), Cron
│   ├── server/
│   │   └── localD1Sqlite.ts                # Adapter giả lập D1Database bằng node:sqlite / In-memory cho Node dev
│   ├── edge/                               # Lõi Backend Edge Web Standard (dùng chung Workers & Express)
│   │   ├── router.ts                       # Thin Facade (< 200 dòng): CORS, Anti-Scraper, Rate Limit → 5 Sub-Routers
│   │   ├── routes/                         # Kiến trúc Strangler Fig — 5 Sub-Router + Context dùng chung
│   │   │   ├── routeContext.ts             # EdgeEnv, RouteDispatchContext, D1/KV/Cache helpers, verifyAdminOrReject
│   │   │   ├── healthAndSeoRoutes.ts       # /api/health, 4 Mùa, SEO Config, Portfolio Scrape/Proxy, X-Ray 2.0, Edge SSR, /llms.txt
│   │   │   ├── factoryRoutes.ts            # AI Orchestrator, Isolated Edge Agent, Demo Factory, CF Provisioner 1-Click
│   │   │   ├── dealAndPaymentRoutes.ts     # prepare-submission (Intent+AutoDemo), Webhook Proxy, Deal Room 2.0, Stripe, VietQR, Dynamic Admins
│   │   │   ├── cmsAndCoreRoutes.ts         # Sandbox, Core Platform, R2 Upload/Files, CF Bootstrap, CMS 60 bài, Demo Packs & Sketches
│   │   │   └── refinementAndCrmRoutes.ts   # Pin-to-Comment Refinement, Architect Studio/POS/Tech Radar, CRM 360°, Cron (gồm Golden Radar)
│   │   ├── edgeSsrRenderer.ts              # Styled Critical CSS (.essr-*) + Semantic HTML SSR cho /, /bai-viet/:slug, /mau/:slug
│   │   ├── websiteXrayEngine.ts            # X-Quang 2.0 (5 trụ cột/100đ + compareWebsitesXray so găng đối thủ, SSRF manual redirect)
│   │   ├── leadIntentScorer.ts             # Chấm điểm ý định P1..P4 (< 5ms, hành vi form + nội dung + referral)
│   │   ├── autoDemoPipeline.ts             # Cấp phát Phác thảo tức thì (/phac-thao/:token) & leo thang tạo Demo
│   │   ├── leadAlertNotifier.ts            # Telegram Bot alerts + Golden Radar (golden_now) + kịch bản Zalo 1 chạm
│   │   ├── demoPacksDb.ts                  # Đọc/lưu/cache 30 Demo Packs (D1 + KV + seed JSON)
│   │   ├── demoSketchesDb.ts               # CRUD bản Phác thảo tức thì trên D1
│   │   ├── cmsMediaEngine.ts               # Quản trị & phát ảnh CMS R2 + SVG blueprint fallback
│   │   ├── cmsMediaBlueprintSvg.ts         # Trình dựng ảnh minh họa SVG Code Thuần cho bài viết chưa upload WebP
│   │   ├── cmsTokenResolver.ts             # Giải mã token động ({{VAR}}, bảng giá, portfolio) trong bài CMS
│   │   ├── adminCmsMediaSync.ts            # Đồng bộ manifest ảnh R2 hàng loạt vào D1
│   │   ├── siteDataDb.ts                   # D1 storage cho cf_site_configs, cf_submissions, cf_app_records
│   │   ├── seasonEngine.ts                 # Đồng hồ 4 Mùa Edge (mặc định time_schedule, tắt hạt rơi, đổi thủ công)
│   │   ├── seoEngine.ts                    # Metadata SEO, robots.txt (AI Search vs Training), sitemap.xml (30 mẫu + CMS), audit 100đ
│   │   ├── security.ts                     # RS256 JWKS, Dynamic Admins KV, CORS (kèm PATCH), CSP, Permissions-Policy mic=(self), SSRF
│   │   ├── crypto.ts                       # AES-256-GCM PII, HMAC-SHA256, SHA-256, masking
│   │   ├── preflightQaEngine.ts            # QA tĩnh HTTPS công khai (manual redirect SSRF-safe)
│   │   ├── portfolioScraperEngine.ts       # Quét metadata URL + Proxy HTML Live Preview cô lập (opaque-origin)
│   │   ├── cfProvisioner.ts                # Cấp phát 1-Click idempotent D1/KV/R2/Queue qua Cloudflare REST API
│   │   ├── aiOrchestrator.ts               # 4 AI Agents + 3 tầng model + SHA-256 hash cache
│   │   ├── cloudflareDb.ts                 # D1 CRUD Core Platform + CMS Media + Global Variables
│   │   ├── demoFactory.ts                  # Master Pack, GitHub push, Cloudflare Worker deploy, Resend email
│   │   ├── refinementDb.ts / refinementEngine.ts  # Pin-to-Comment D1 + Prompt Compiler + Widget Shadow-DOM
│   │   ├── architectDb.ts / techRadarEngine.ts    # Clean Architecture Studio, POS/VAT TT78, Tech Radar, Backup/Restore D1
│   │   ├── dealRoomDb.ts                   # Deal Room 2.0 (addons, telemetry, public case studies)
│   │   └── projectCrmDb.ts                 # CRM Dự án 6 giai đoạn, intent score, VietQR auto-reconciliation
│   ├── demoEngine/                         # Động cơ Demo Tương tác 30 Ngành × 10 Phong cách
│   │   ├── DemoRoute.tsx                   # Trang /mau/:slug: Multi-Device Frame (Desktop/Tablet/Phone), Sticky Pill Bar, Co-Edit Inline
│   │   ├── SketchRoute.tsx                 # Trang /phac-thao/:token (có chế độ ?embed=1)
│   │   ├── DemoRenderer.tsx                # Render khối theo Blueprint + Theme CSS vars
│   │   ├── themes.ts                       # 10 Theme (6 lõi + real_estate_gold, ocean_resort, streetwear_bold, tech_dark_pro)
│   │   ├── matchPack.ts                    # Khớp ngành hàng 100% code thuần (30 ngành + alias)
│   │   ├── personalizePack.ts / personalize.ts / resolveBlueprint.ts  # Cá nhân hóa thương hiệu/SĐT/thành phố/Co-Edit
│   │   ├── ThankYouSketchCard.tsx          # Thẻ hiển thị phác thảo tức thì ngay trên trang Cảm ơn
│   │   └── blocks/                         # 18 block tương tác (HeroBlock Co-Edit, FeatureChecklistBlock, Booking, QrMenu, Estimator...)
│   ├── data/
│   │   ├── demoPacks/*.json + index.ts     # 30 gói JSON ngành hàng chuẩn hóa + SEED_PACK_LOADERS dynamic import()
│   │   ├── demoFeatureCatalog.ts           # Danh mục Tính năng Core & Nâng cao (4 nhóm + SQL D1 + API + CF Bindings + CleanArch)
│   │   ├── cms60ArticlesMatrix.ts          # Ma trận 60 bài viết SEO + 210 blueprint ảnh R2
│   │   ├── phase1/2/3ArticlesPack.ts       # Nội dung 60 bài viết CMS chia 3 pha
│   │   └── defaultConfig.ts, agencyDefaults.ts, mockData.ts, demoTemplates.ts, industryBlueprintPresets.ts...
│   ├── components/
│   │   ├── HeroSection.tsx                 # Zero-Flash Hero Mount (initial={false}), Slideshow 5 chủ đề
│   │   ├── InstantSandboxBar.tsx           # 1-Câu Natural Brief + Voice vi-VN + Quét X-Quang nhanh
│   │   ├── AuditReportPage.tsx             # Trang /audit/:id: Điểm 5 trụ cột + So găng Đối thủ 2 cột + Nút nhận Demo vượt đối thủ
│   │   ├── PricingGuide.tsx                # Mini-Quiz 3 nút chọn quy mô + Bảng TCO vs Web giá rẻ + Cam kết 3 Không
│   │   ├── client/DealRoomPage.tsx         # Deal Room 2.0: Add-ons, Mobile Sticky CTA, Đếm ngược 48h, VietQR/Stripe
│   │   ├── admin/                          # AdminPortal (17 tabs), AdminSubmissionsTab, AiStudioDemoBlueprintModal (preview SQL/Bindings)...
│   │   └── core/, demos/, agency/, ...     # CmsArticleDetailPage, CoreLiveWorkspacePage, CompletedProjectPreviewModal, Step1..3...
│   ├── services/
│   │   ├── agent/*                         # Isolated Edge AI Agent (3000ms guard, guardrails, fallback, D1 telemetry)
│   │   └── *.ts                            # edgeApiService, cloudflareDataService, cmsDynamicService, firestoreService, dealRoomService...
│   └── utils/
│       ├── aiStudioDemoBlueprint.ts        # Sinh Blueprint Modular Monolith Clean Architecture + migrations/0001_init.sql tự động
│       ├── naturalBriefParser.ts           # Bóc tách 1 câu tự nhiên (< 2ms: brandName, phone, city, industrySlug)
│       ├── formBehaviorTracker.ts          # Đo hành vi khách (không PII) phục vụ Lead Intent Scoring
│       ├── referralAttribution.ts          # Theo dõi mã giới thiệu ?ref= & quy công bánh đà giới thiệu
│       ├── zaloDeepLink.ts                 # Tạo link Zalo deep-link kèm tin nhắn mẫu theo ngữ cảnh
│       ├── appRouteMatcher.ts              # Bộ khớp toàn bộ tuyến SPA (đồng bộ 1:1 với wrangler.jsonc)
│       └── lazyWithRetry.ts                # Tự reload an toàn khi chunk Vite đổi hash sau deploy
├── tests/
│   ├── unit/                               # 11 file Vitest (95 unit tests)
│   └── e2e/                                # 9 file Playwright E2E (mobile 390×844 & desktop 1440×900)
├── server.ts                               # Express local bridge (port 3000, D1 SQLite, KV TTL RAM, R2 disk, Vite middleware)
├── wrangler.jsonc                          # Cấu hình Cloudflare Workers, Static Assets, run_worker_first, Cron, D1/KV/R2
└── vite.config.ts                          # Vite 8 build + chunk splitting + loại vendor-firebase khỏi modulePreload
```

---

# 4. Tuyến đường Công khai / Riêng tư & Bảng API Đầy đủ

## 4.1. Định tuyến SPA & Đồng bộ Edge (`appRouteMatcher.ts` ↔ `wrangler.jsonc` ↔ `src/worker/index.ts`)

| Route Pattern | Đối tượng | Chính sách SEO / Edge SSR | Chức năng |
|---|---|---|---|
| `/` | Public | **Indexable · Styled Edge SSR (KV 900s) + Hero LCP Sync** | Trang chủ, 1-Câu Natural Brief/Voice, Pricing TCO, Portfolio Live, Form 3 bước / Nhanh |
| `/mau/:slug` (`?theme=...`) | Public | **Indexable · Styled Edge SSR (KV 900s) + Route LCP Preload** | 30 Mẫu Demo Ngành × 10 Theme, Multi-Device Frame, Co-Edit Inline, Checklist Tính năng |
| `/bai-viet`, `/bai-viet/:slug` | Public | **Indexable · Styled Edge SSR (KV 900s) + Article JSON-LD** | Kho 60 bài viết CMS động (R2 WebP + SVG fallback + Token giá/biến toàn cục) |
| `/core`, `/core/:tab` | Public / Member | **Indexable** | Không gian trải nghiệm Core CMS, Storefront, Đơn hàng & Plugins |
| `/demo/:templateId` | Public | **Indexable** | Thư viện Standalone Demo Templates |
| `/phac-thao/:token` (`?embed=1`) | Public (Token) | `noindex, nofollow, noarchive` | Bản phác thảo cá nhân hóa tức thì từ Auto-Demo Pipeline / Natural Brief |
| `/audit/:id` (`xray-...` / `xcmp-...`) | Public (Token) | `noindex, nofollow` + **Dynamic OG Preview Zalo/FB** | Báo cáo Website X-Quang 5 trụ cột & Bảng đối đầu 2 cột So găng Đối thủ |
| `/deal/:token` | Client (Token) | `noindex, nofollow, noarchive` | Deal Room 2.0 (Add-ons, đếm ngược 48h, Mobile Sticky CTA, VietQR/Stripe, Golden Radar) |
| `/client/:token` | Client (Token) | `noindex, nofollow, noarchive` | Client Portal (tiến độ 6 giai đoạn, hợp đồng, hóa đơn, góp ý nâng cấp) |
| `/preview/demoweb-*` | Client (Token) | `noindex, nofollow, noarchive` | Bản xem trước Demo riêng của khách |
| `/admin` | Verified Admin | `noindex, nofollow, noarchive` (không bơm Edge SSR) | Cổng Quản trị Agency 17 phân hệ |
| `/robots.txt`, `/sitemap.xml`, `/llms.txt` | Public / Bots | Edge Dynamic (KV + D1) | Khai báo SEO & GEO/AEO cho Googlebot và AI Search Bots |
| `/assets/aistudio/*`, `/*.md`, `/*.sql`, `/*.map` | Blocked | **404 Not Found** (`noindex`) | Chặn Soft-404 & rò rỉ tài liệu nội bộ ở Edge |

## 4.2. Tổng hợp 5 Sub-Routers API (`/api/*` trong `src/edge/routes/`)

| Sub-Router | Endpoints tiêu biểu | Quyền | Chức năng chính |
|---|---|---|---|
| **1. `healthAndSeoRoutes.ts`** | `GET/HEAD /api/health`; `GET/POST /api/edge/season-state`, `season-config`, `seo-config`; `POST /api/edge/portfolio-scrape`; `GET /api/edge/portfolio-live-preview`; `POST /api/xray/analyze`, `POST /api/xray/compare`, `GET /api/xray/report/:id` | Public / Rate-limited / Admin | Health probe (tối giản cho public, đầy đủ flag cho Admin), 4 Mùa, SEO Studio, Quét & Proxy Live Portfolio, **Website X-Ray 2.0 & So găng Đối thủ** (4 req/phút/IP, lưu KV 14 ngày) |
| **2. `factoryRoutes.ts`** | `POST /api/agent/execute`, `GET /api/agent/telemetry`, `POST /api/agent/self-test`; `POST /api/ai/run`, `cron-run`, `quick-assist`, `intake-autofill`; `POST /api/edge/cf-provision-demo`; `POST /api/factory/*` (`send-verification`, `verify-email`, `notify-client-action`, `build-pack`, `build-demo`, `refine-pack`, `push-github`, `deploy-cloudflare`, `send-email`) | Public (Rate-limited) / Admin Bearer | Isolated Edge AI Agent (timeout 3000ms + fallback + D1 telemetry), AI Orchestrator 4 Agents, Cấp phát Cloudflare 1-Click idempotent, Demo Factory, Resend & GitHub push |
| **3. `dealAndPaymentRoutes.ts`** | `POST /api/security/prepare-submission`, `decrypt-batch`, `GET/POST /api/security/dynamic-admins`; `POST /api/webhook/proxy`, `GET /api/webhook/logs`; `POST /api/payments/stripe/create-checkout-session`, `POST /api/payments/vietqr/webhook`; `GET/POST /api/deals/admin/*` & `/api/deals/public/*` (alias `/api/deal-room/*`) | Public / HMAC / Admin Bearer | Tiếp nhận chống spam + mã hóa AES-256-GCM + **Lead Intent Scorer + Auto-Demo + Telegram Alert**, Deal Room 2.0 (addons, beacon, **Golden Radar `golden_now`**, case studies), Stripe USD & VietQR HMAC-SHA256 |
| **4. `cmsAndCoreRoutes.ts`** | `GET/POST /api/sandbox/sessions`; `GET/POST /api/core/public-feed`, `db-status`, `cms`, `products`, `orders`, `workspace`, `plugins`, `seed`, `variables`, `media`, `media/upload`, `cms/batch-import`, `cms/audit-integrity`, `cms/seed-60-matrix`, `portfolio-snapshot/sync`; `POST /api/upload`, `GET /api/files/*`; `GET/POST /api/cf/*`; `GET/PUT/DELETE /api/demo-packs/*`; `POST/GET /api/demo-sketch`, `/api/admin/demo-sketches`; `GET/POST /api/edgeaudit/*` | Public / Member / Admin Bearer | Core Platform D1/KV, upload & phát R2 Magic-Byte, CMS 60 bài + 210 ảnh R2 + biến toàn cục, quản trị **30 Demo Packs** & **Demo Sketches (`/phac-thao/:token`)**, cầu nối EdgeAudit |
| **5. `refinementAndCrmRoutes.ts`** | `GET/POST/DELETE /api/refinement/*`; `GET/PUT/POST /api/architect/*` (`overview`, `blueprint`, `pos/*`, `radar/*`, `preflight-qa`, `backup`, `restore`); `GET/POST/PATCH/DELETE /api/project-crm/projects/*`; `POST /api/crm/public/register-intake`, `GET /api/crm/public/progress/:token` | Public (Token) / Admin Bearer | Widget Pin-to-Comment Shadow-DOM, Clean Architecture Studio, POS/VAT TT78, Tech Radar, Preflight QA, Backup/Restore D1 JSON, CRM Dự án 360° & Tiến độ 24–48h |

---

# 5. Mô hình Dữ liệu (Cloudflare D1 + KV + R2 + Firestore)

## 5.1. Cloudflare D1 (`ytuongkh-lamwebap-db` — 26 bảng SQLite)
- **Core Platform & CMS Động (`0001`, `0004`):** `core_cms_posts`, `core_products`, `core_orders`, `member_workspaces`, `core_plugin_registry`, `core_cms_media`, `core_global_variables`.
- **AI Agent Telemetry (`0002`):** `ai_usage_logs`.
- **Cloudflare Live Site Data (`0003`, `0005`):** `cf_site_configs`, `cf_submissions` (có `intake_mode`, `last_step`), `cf_app_records`.
- **DemoEngine & Phác thảo Tức thì (`0006`, `0007`):** `demo_packs`, `demo_sketches`.
- **Refinement Pin-to-Comment (`refinementDb.ts`):** `refinement_projects`, `refinement_batches`, `refinement_feedback_items`, `refinement_settings`.
- **Architect Studio, POS & Tech Radar (`architectDb.ts`):** `architect_blueprint_config`, `pos_inventory_items`, `pos_orders`, `tech_radar_insights`, `tech_radar_settings`.
- **Deal Room 2.0 (`dealRoomDb.ts`, `0008`):** `deal_rooms` (có `addons_json`, `selected_addon_ids_json`, `revision_round_used/limit`, `source_audit_id`), `deal_telemetry_events`.
- **CRM Dự án 360° & Intent Scoring (`projectCrmDb.ts`, `0009`):** `crm_projects` (có `intent_score`, `intent_tier`, `intent_flags_json`, `intent_summary`, `auto_demo_url`), `crm_project_events`.

## 5.2. Cloudflare KV (`CORE_CACHE_KV` — `ytuongkh-lamwebap-kv`)
- `site:season_theme_config:v1`, `site:seo_config:v1`, `security:dynamic_admins:v1`
- `site:llms_txt:v1` (TTL 900s)
- `edge:ssr:home:{vi|en}:v1`, `edge:ssr:article:{slug}:{vi|en}:v1`, `edge:ssr:demo:{slug}:{vi|en}:v1` (TTL 900s, tự xóa chủ động khi Admin cập nhật CMS/Demo/Site)
- `core:v1:public-feed`, `core:v1:global-vars`, `core:v1:portfolio-snapshot`
- `xray:report:{xray-...}`, `xray:compare:{xcmp-...}` (TTL 14 ngày)
- `alert:golden_moment:{dealToken}` (chống bắn lặp Telegram trong 12 giờ)

## 5.3. Cloudflare R2 (`ytuongkh-lamwebap-r2`) & Cloud Firestore
- **R2:** Ảnh thương hiệu khách upload (`intake/*`, kiểm định Magic-Byte `<= 2MB`) và thư viện ảnh bài viết CMS WebP (`/api/files/*`, `immutable`).
- **Firestore (`firebase-blueprint.json` + `firestore.rules`):** 18 collection (cấu hình realtime, `submissions`, `demo_sites`, `demo_feedback`, `agency_*`, `client_portals`, `analytics_events` zero-PII, mirror Core Platform). Database ID: `ai-studio-f7e55ef4-7dab-43e7-8410-e9007f0f0c14` trên project `gen-lang-client-0128606853`.

---

# 6. Các Phân hệ Nổi bật & Nâng cấp Mới nhất

## 6.1. Hệ thống DemoEngine 30 Ngành × 10 Phong cách & Co-Edit Inline
- **30 ngành hàng (`src/data/demoPacks/*.json`):** 12 ngành gốc (`nail-spa`, `medical-clinic`, `edtech-academy`, `organic-store`, `cafe-fnb`, `nha-khoa`, `gym-yoga`, `garage-oto`, `ke-toan-luat`, `noi-that-xay-dung`, `nong-san-thuc-duong`, `tiec-cuoi-su-kien`) + **18 ngành mở rộng** (`bat-dong-san`, `khach-san-homestay`, `du-lich-tour`, `thu-y-petshop`, `salon-toc-barber`, `thoi-trang-localbrand`, `my-pham-skincare`, `nha-thuoc-tpcn`, `vat-lieu-xay-dung`, `dien-lanh-sua-chua`, `van-tai-logistics`, `in-an-bao-bi`, `studio-chup-anh`, `hoa-tuoi-qua-tang`, `nha-hang-lau-nuong`, `tiem-banh-kem`, `trung-tam-ngoai-ngu`, `cong-ty-phan-mem-saas`). Tất cả lazy-load qua `SEED_PACK_LOADERS` nên không tăng initial JS.
- **10 Theme (`src/demoEngine/themes.ts`):** `minimal_modern`, `luxury_premium`, `nail_spa_beauty`, `tech_dark`, `friendly_creative`, `corporate_pro`, `real_estate_gold`, `ocean_resort`, `streetwear_bold`, `tech_dark_pro`.
- **Trải nghiệm đa thiết bị & Tương tác sâu (`DemoRoute.tsx`, `HeroBlock.tsx`, `FeatureChecklistBlock.tsx`):**
  - Khung **Smartphone Bezel / Tablet Frame / Desktop** + **Sticky Section Pill Bar** cuộn mượt.
  - **Co-Edit Inline:** Bật chế độ sửa trực tiếp tên thương hiệu, tiêu đề Hero, phụ đề, hotline ngay trên Demo → bấm **"Chốt cấu hình này → Nhận báo giá 0đ"** đổ toàn bộ dữ liệu sửa + tính năng đã tick vào `intakeBrief`.
  - **Feature Checklist (Core + Nâng cao 4 nhóm):** Giải thích dạng Accordion + badge hạ tầng Cloudflare (D1/KV/R2) để khách chọn nhu cầu thật.

## 6.2. Danh mục Tính năng & Trình Sinh Blueprint Modular Monolith Clean Architecture
- **`src/data/demoFeatureCatalog.ts`:** Định nghĩa `BlueprintFeatureSpec` gồm Core & Advanced (4 nhóm: `conversion`, `operations`, `retention`, `cloudflare_infra`), mỗi mục khai báo đầy đủ `cleanArchModule`, `d1TablesSql`, `apiEndpoints`, `cfBindings`.
- **`AdminSubmissionsTab.tsx` + `AiStudioDemoBlueprintModal.tsx` + `src/utils/aiStudioDemoBlueprint.ts`:**
  - Hiển thị các tính năng khách đã chọn từ Demo, cho phép Admin tick bổ sung hoặc thêm custom feature, xem trước **Cloudflare Bindings** và **bảng SQL** sẽ sinh ra.
  - Tự động xuất cấu trúc **Modular Monolith + Clean Architecture** (`src/modules/<module>/{domain,application,infrastructure,presentation}`) và ghép sẵn file `migrations/0001_init.sql` chạy ngay trên Cloudflare D1.

## 6.3. Tính năng Tăng trưởng: Website X-Quang 2.0, Natural Brief Voice & Bánh đà Giới thiệu
- **Website X-Quang 2.0 & So găng Đối thủ (`websiteXrayEngine.ts`, `AuditReportPage.tsx`):**
  - Chấm điểm 5 trụ cột (Tốc độ, Mobile, Ảnh, SEO/AI, Bảo mật — tổng 100 điểm), kiểm tra SSRF chặt và manual redirect chain tối đa 3 hop.
  - `POST /api/xray/compare` (4 req/phút/IP): tái sử dụng `primaryAuditId` từ KV, quét đối thủ, tính delta 5 trụ cột, sinh `competitorAdvantagesVi` & `winningPlanVi`, lưu `xcmp-...` TTL 14 ngày và chia sẻ qua `/audit/xcmp-...` có thẻ OpenGraph động cho Zalo/Facebook.
- **1-Câu Natural Brief & Voice (`naturalBriefParser.ts`, `InstantSandboxBar.tsx`):** Bóc tách `< 2ms` `brandName`, `phone`, `city`, `industrySlug` từ 1 câu nói/nhập tự nhiên; tích hợp Web Speech API (`vi-VN`, đã mở quyền same-origin `Permissions-Policy: microphone=(self)`).
- **Bánh đà Giới thiệu (`referralAttribution.ts`):** Bắt mã `?ref=` từ URL (tách biệt với `preset`), gắn vào hồ sơ intake và tăng điểm ưu tiên Lead Intent.

## 6.4. Tối ưu Chuyển đổi: Pricing TCO, Deal Room 2.0, Golden Radar & Auto-Demo
- **PricingGuide (`PricingGuide.tsx`):** Mini-Quiz 3 nút chọn quy mô tự động highlight gói phù hợp + bảng so sánh **Chi phí thực tế (TCO)** giữa Web giá rẻ truyền thống vs DemoWeb0đ Cloudflare Edge + Cam kết **3 Không**.
- **Deal Room 2.0 & Golden Radar (`DealRoomPage.tsx`, `leadAlertNotifier.ts`, `zaloDeepLink.ts`):**
  - Thanh chốt cọc dính đáy màn hình trên mobile, đếm ngược giữ suất ưu đãi 48h, chọn Add-on cộng dồn tự động vào VietQR/Stripe.
  - Khi khách xem Deal Room `>= 2` lần hoặc dừng `> 90s` chưa duyệt, trigger `golden_now` (realtime + Cron `0 1 * * *`) tự gửi cảnh báo Telegram kèm kịch bản mở lời Zalo 1 chạm (chống trùng 12h trên KV).
- **Lọc Hành vi & Auto-Demo (`leadIntentScorer.ts`, `autoDemoPipeline.ts`):** Phân loại `P1_HOT_VIP` / `P2_HIGH_INTENT` / `P3_EXPLORING` / `P4_LOW_PRIORITY`, cấp ngay link `/phac-thao/:token` và bắn thông báo Telegram cho lead chất lượng cao.

## 6.5. Zero-FOUC Styled Edge SSR, Zero-Flash Hero & Hiệu năng
- **`src/edge/edgeSsrRenderer.ts` + `src/worker/index.ts` + `src/main.tsx`:**
  - Bơm `<style id="edge-ssr-critical">` (~2.4 KB raw / ~1 KB gzip, prefix `.essr-*`) cùng HTML ngữ nghĩa có bố cục Header + Hero 2 cột (ảnh Hero đồng bộ 1:1 với `<link rel="preload" as="image">` của bản build Vite) + Lưới thẻ / Khung bài viết.
  - `src/main.tsx` tự xóa `#edge-ssr-critical` trong `requestAnimationFrame` ngay sau khi React render.
- **`src/components/HeroSection.tsx`:** Thêm `initial={false}` cho 2 `<AnimatePresence>` và slide đầu tiên để lần mount đầu hiển thị ở `opacity: 1` không chớp.
- **`src/utils/lazyWithRetry.ts` & `vite.config.ts`:** Chống lỗi `Failed to fetch dynamically imported module` khi người dùng đang mở tab cũ gặp bản deploy mới; loại `vendor-firebase` khỏi `modulepreload` giữ initial JS tại **`251.6 KB <= 260 KB gzip`**.

## 6.6. Cron Định kỳ (`0 1 * * *` — `handleScheduledCron`)
Thực thi đồng thời 5 tác vụ nền an toàn (không chặn nhau):
1. Tự động xuất bản bài viết CMS đã tới lịch (`publishDueScheduledPostsD1`) và xóa cache SSR liên quan.
2. Quét batch góp ý Refinement đã chín để bắn webhook.
3. Quét Idle Tech Radar khi còn dư ngân sách token.
4. Quét **Golden Radar** các Deal Room nóng chưa duyệt để bắn Telegram kèm kịch bản Zalo.
5. Tổng hợp **CRM Proactive Care Digest** cho dự án đến/quá hạn chăm sóc.

---

# 7. Bảo mật, Biến môi trường & Hướng dẫn Chạy / Kiểm thử / Deploy

## 7.1. Lớp Phòng vệ Bảo mật Đã Kiểm định
- **Xác thực Admin & Member (`src/edge/security.ts`):** Xác minh Firebase ID Token bằng Web Crypto RS256 JWKS (cache 30 phút), `email_verified === true`. **100% route Admin** truyền `resolveCoreKv(env)` để hỗ trợ đồng thời bootstrap Admin và Dynamic Admins KV (`security:dynamic_admins:v1`).
- **Headers & CORS:** `Permissions-Policy: camera=(), microphone=(self), geolocation=(), payment=()` (cho phép Web Speech API same-origin, chặn cross-origin), `Cross-Origin-Opener-Policy: same-origin-allow-popups` (Firebase popup), CSP không dùng `unsafe-eval`, CORS chặt theo allowlist origin hỗ trợ đủ `GET, POST, PUT, PATCH, DELETE, OPTIONS`.
- **Chống SSRF toàn diện:** Áp dụng trên `websiteXrayEngine.ts`, `portfolioScraperEngine.ts`, `preflightQaEngine.ts`, `refinementEngine.ts` và `validateSafeWebhookUrl` — chặn loopback, RFC1918, link-local/cloud metadata (`169.254.169.254`), CGNAT (`100.64.0.0/10`), IPv6 nội bộ (`[::1]`, `fe80:`, `fc/fd`, `::ffff:`), ép `redirect: 'manual'` kiểm định từng hop chuyển hướng (tối đa 3 hop).
- **Bảo vệ Dữ liệu & Tệp:** Mã hóa PII AES-256-GCM, ký xác thực HMAC-SHA256 (VietQR webhook, email verification), kiểm định Magic-Byte thực tế khi upload ảnh R2 (`<= 2MB`), cưỡng chế `X-Robots-Tag: noindex, nofollow, noarchive` trên mọi tuyến nội bộ.

## 7.2. Biến môi trường & Secrets (Tên biến theo `.env.example` & `wrangler.jsonc`)
- **Ứng dụng & AI:** `GEMINI_API_KEY`, `APP_URL`, `FIREBASE_PROJECT_ID`, `NODE_ENV`, `DISABLE_HMR`
- **Bảo mật & Mã hóa:** `ENCRYPTION_MASTER_KEY`, `TURNSTILE_SECRET_KEY`, `VERIFY_SIGNING_SECRET`, `CRON_SECRET`, `VIETQR_WEBHOOK_SECRET`
- **Hạ tầng Cloudflare:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_D1_DATABASE_ID`
- **Thông báo & Tích hợp:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `WEBHOOK_URL`, `RESEND_API_KEY`, `GITHUB_TOKEN`, `STRIPE_SECRET_KEY`
- **Bindings Cloudflare (`wrangler.jsonc`):** `ASSETS`, `CORE_DB`, `CORE_CACHE_KV`, `R2`.

## 7.3. Lệnh Chạy, Kiểm thử & Deploy (`package.json`)

```bash
# 1. Phát triển full-stack cục bộ (Express + Vite + SQLite D1 + RAM KV + Disk R2, port 3000)
npm install
npm run dev

# 2. Bộ kiểm chứng bắt buộc trước khi commit / deploy
npm run lint          # tsc --noEmit (0 lỗi)
npm run test:unit     # Vitest: 11 file, 95 unit tests
npm run build         # Vite production build
npm run check:budget  # Bắt buộc <= 260 KB gzip (hiện ~251.6 KB)
npm run cf:check      # wrangler deploy --dry-run (kiểm tra Worker bundle & bindings)

# 3. Kiểm thử E2E & Lighthouse CI (chạy trên CI trước khi deploy)
npm run test:e2e      # Playwright: 9 bộ test trên mobile (390×844) & desktop (1440×900)
npm run test:lhci     # Lighthouse CI mobile (Perf >= 0.85, CLS <= 0.1, LCP <= 2500ms, A11y >= 0.9)

# 4. Áp dụng SQL migrations lên Cloudflare D1 (khi có file migrations/00xx_*.sql mới)
npx wrangler d1 migrations apply ytuongkh-lamwebap-db --remote

# 5. Thiết lập Secrets trên Cloudflare Worker & Deploy
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put ENCRYPTION_MASTER_KEY
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_CHAT_ID
npm run cf:deploy     # Hoặc git push main để GitHub Actions chạy verify → deploy tự động
```

## 7.4. Danh mục Kiểm thử Tự động Hiện có (`tests/`)
- **Unit Tests (`tests/unit/` — 11 files):**
  1. `edgeSsrCache.test.ts` — Styled Edge SSR (`.essr-*`, CSS size guard, KV cache, route-aware LCP sync, CSP no `unsafe-eval`, `/admin` isolation).
  2. `edgeSecurityGeo.test.ts` — `/api/health` lockdown, AI Search vs Training bots, `/llms.txt`, SeasonEngine, `Permissions-Policy: microphone=(self)`, CORS `PATCH`, IPv6/CGNAT SSRF guard.
  3. `naturalBriefAndXrayCompare.test.ts` — `naturalBriefParser` (`< 2ms`), X-Ray 2.0 `compareWebsitesXray`, `/api/xray/compare` & `/api/xray/report/:id`.
  4. `instantSandboxAndXray.test.ts` — Website X-Ray 5 trụ cột, SSRF validation, Instant Sandbox.
  5. `demoEngine.test.ts` — Kiểm định 30 Demo Packs, 10 Themes, `matchPack`, `personalizePack`, `resolveBlueprint`.
  6. `demoSketch.test.ts` — Tạo & truy xuất Phác thảo tức thì `/api/demo-sketch`.
  7. `aiStudioBlueprintFeatures.test.ts` — `demoFeatureCatalog`, ánh xạ Modular Monolith Clean Architecture & SQL D1 tự động.
  8. `conversionAndGoldenRadar.test.ts` — Pricing TCO, Deal Room Golden Radar (`golden_now`), Zalo script.
  9. `dealRoomAndRouterSplit.test.ts` — Deal Room 2.0 add-ons, tính giá & định tuyến 5 sub-routers.
  10. `leadIntentScorer.test.ts` — Chấm điểm ý định `P1..P4` & bộ lọc hành vi.
  11. `appRouteMatcher.test.ts` — Khớp toàn bộ tuyến đường SPA (`/mau`, `/bai-viet`, `/audit`, `/phac-thao`, `/deal`, `/client`, `/admin`).
- **Playwright E2E (`tests/e2e/` — 9 files):** `cta-scroll`, `sticky-bar`, `quick-intake`, `full-intake`, `analytics-privacy`, `zalo-placeholder`, `demo-engine`, `demo-interactive`, `demo-sketch`.
