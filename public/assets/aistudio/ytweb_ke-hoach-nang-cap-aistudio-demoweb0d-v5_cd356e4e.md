# Kế hoạch Triển khai Chi tiết v5.1 cho Google AI Studio — `ytuongkh.duyvo.win` (Đối chiếu Commit `ed4f711`)

> **Trạng thái nguồn đối chiếu:** Đã `git clone` trực tiếp từ `https://github.com/quocduy240/ytuongkh-lamwebapp.git` tại commit mới nhất **`ed4f711`** (`feat(starter-kit): add $10 Starter Kit features and payment webhooks`). **Điểm mới quan trọng phát hiện từ repo thực tế:**
>
> 1. **`migrations/0010_starter_kit_orders.sql` đã tồn tại** → migration mới **phải là `migrations/0011_funnel_v5_and_geo.sql`**.
> 2. **Đã có 6 Sub-Routers** (bổ sung `src/edge/routes/starterKitRoutes.ts`) và bộ **\$10 Starter Kit** (`starterKitDb.ts`, `starterKitDocGenerator.ts`, `zipBuilder.ts`, `starterKitZipAndCheckout.test.ts`).
> 3. **`src/edge/seoEngine.ts` đã phát sẵn `ProfessionalService` & `FAQPage` toàn cục** (dòng 628, 664), nhưng **chưa có** `/llms-full.txt`, metadata GEO từng bài viết, `cmsGeoGate.ts`, và token Product-Led trong `cmsTokenResolver.ts`.
> 4. **Luật Zero-PII trên `demo_sketches` (`0007_demo_sketches.sql`):** Chỉ lưu `token`, `request_code`, `slug`, `theme_id`, `overrides_json`, `created_at`, `views` (tuyệt đối không lưu SĐT/email/địa chỉ). Mọi bảng công khai mới (`demo_snapshots`) phải giữ nguyên kỷ luật Zero-PII này.

---

## 1. Quy tắc Bất biến (Dán vào đầu mọi phiên Google AI Studio)

1. **Bundle Budget `<= 260 KB gzip` cho JS ban đầu:** Mọi UI/modal mới bắt buộc lazy-load (`lazyWithRetry.ts` / dynamic `import()`). Logic SEO/GEO, ánh xạ X-Quang, Starter Kit Credit, Radar L1–L4, `/llms-full.txt` đặt 100% ở `src/edge/*` (**0 KB** vào initial JS).
2. **Code Thuần (Deterministic-First, `< 5ms`, 0 LLM):** Web Standard API thuần, 0 Node built-ins, 0 gọi LLM ở đường nóng.
3. **Append-Only D1 Migration (`0011_*`):** Chỉ thêm file mới `migrations/0011_funnel_v5_and_geo.sql`. Không sửa `0001`–`0010`.
4. **Zero-PII cho mọi bảng public-token:** `demo_sketches` và `demo_snapshots` không chứa phone/email/raw IP. Đếm thiết bị hội ý bằng hash `SHA-256(IP + UA + daily_salt)`.
5. **Zero-FOUC Styled Edge SSR:** Giữ nguyên `.essr-*` (`#edge-ssr-critical`). Tuyến `/admin`, `/snap`, `/deal`, `/client`, `/phac-thao` cưỡng chế `X-Robots-Tag: noindex, nofollow, noarchive`.
6. **Bảo mật Edge:** Route Admin bắt buộc `verifyAdminOrReject` + `resolveCoreKv(env)`. Outbound fetch giữ SSRF guard (`redirect: 'manual'`, tối đa 3 hop). Không `window.alert`, không hardcode secrets.

---

## 2. Kiến trúc Đích v5.1 — Tận dụng Vũ khí `$10 Starter Kit` Làm Tripwire

Sự xuất hiện của **\$10 Starter Kit** trong commit `ed4f711` tạo ra một **cầu nối vàng** giữa khách còn dè dặt với hợp đồng giá trị cao (`deal_rooms`):

`[Google / AI Search /llms-full.txt / Bài SEO-GEO] → [X-Quang /audit/:id hoặc /mau/:slug] → [auditToSketchMapper + Outcome-First Checklist] → [Phác thảo /phac-thao/:token] → (Nhánh A: Tự chốt $10 Starter Kit .zip — hoàn 100% khi lên gói lớn | Nhánh B: Share-to-Boss /snap/:shortId qua Zalo) → [Draft Deal Room /deal/:token tự trừ credit Starter Kit] → [Radar L1–L4 & Objection Branching] → [VietQR/Stripe] → [funnel_attribution_ledger]`

---

## 3. Lộ trình 9 Bước Thực thi Chi tiết (Khớp 1:1 với Repo `ed4f711`)

| Step | Hạng mục | File mục tiêu thực tế trong repo | Pha |
| --- | --- | --- | --- |
| **Step 1** | D1 Migration `0011_funnel_v5_and_geo.sql` | `migrations/0011_funnel_v5_and_geo.sql` | Pha 1 |
| **Step 2** | Outcome-First `BlueprintFeatureSpec` & Live Price/ETA | `src/data/demoFeatureCatalog.ts`, `DemoRoute.tsx`, `FeatureChecklistBlock.tsx` | Pha 1 |
| **Step 3** | Unified Pipe: Audit → Auto-Sketch (`< 5ms`) | `src/edge/auditToSketchMapper.ts`, `cmsAndCoreRoutes.ts`, `AuditReportPage.tsx` | Pha 2 |
| **Step 4** | Self-Serve `/phac-thao/:token` → Draft Deal Room | `SketchRoute.tsx`, `dealRoomDb.ts`, `dealAndPaymentRoutes.ts` | Pha 2 |
| **Step 5** | **Cầu nối `$10 Starter Kit` Credit-Back Tripwire** | `starterKitRoutes.ts`, `starterKitDb.ts`, `SketchRoute.tsx`, `DealRoomPage.tsx` | Pha 2 |
| **Step 6** | Share-to-Boss `/snap/:shortId` & Dynamic Zalo OG | `demoSnapshotsDb.ts`, `appRouteMatcher.ts`, `src/worker/index.ts`, `zaloDeepLink.ts` | Pha 2 |
| **Step 7** | Radar Đa bậc `L1 → L4` & Objection Branching | `leadAlertNotifier.ts`, `dealAndPaymentRoutes.ts`, `DealRoomPage.tsx` | Pha 3 |
| **Step 8** | SEO × GEO × Product-Led CMS + `/llms-full.txt` | `seoEngine.ts`, `edgeSsrRenderer.ts`, `cmsTokenResolver.ts`, `cmsGeoGate.ts` | Pha 2–3 |
| **Step 9** | D1 SSoT, BOFU Intent Boost & Attribution View | `leadIntentScorer.ts`, `refinementAndCrmRoutes.ts`, `AdminPortal`, `tests/*` | Pha 3 |

---

### Step 1: Append-Only Migration `migrations/0011_funnel_v5_and_geo.sql`

* **Lưu ý quan trọng:** Giữ nguyên `0010_starter_kit_orders.sql` đã có. Không thêm cột PII vào `demo_sketches` hoặc `demo_snapshots`.
* **Nội dung SQL:**

  ```sql
  -- Migration 0011: Funnel v5.1 (Snapshots, Attribution, Starter Kit Credit Bridge, SEO/GEO CMS)
  -- Strictly append-only. Follows 0010_starter_kit_orders.sql.
  
  -- 1. Snapshots bất biến cho Share-to-Boss (/snap/:shortId) — Zero-PII
  CREATE TABLE IF NOT EXISTS demo_snapshots (
    short_id TEXT PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL,
    theme_id TEXT NOT NULL,
    overrides_json TEXT NOT NULL DEFAULT '{}',
    selected_feature_ids_json TEXT NOT NULL DEFAULT '[]',
    est_price_min_vnd INTEGER NOT NULL DEFAULT 0,
    est_price_max_vnd INTEGER NOT NULL DEFAULT 0,
    est_days INTEGER NOT NULL DEFAULT 0,
    parent_deal_token TEXT NOT NULL DEFAULT '',
    parent_sketch_token TEXT NOT NULL DEFAULT '',
    source_article_slug TEXT NOT NULL DEFAULT '',
    view_count INTEGER NOT NULL DEFAULT 0,
    unique_device_hashes_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  
  CREATE INDEX IF NOT EXISTS idx_demo_snapshots_parent_deal
    ON demo_snapshots (parent_deal_token);
  
  -- 2. Sổ cái khép vòng doanh thu & hiệu chỉnh trọng số leadIntentScorer
  CREATE TABLE IF NOT EXISTS funnel_attribution_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    funnel_session_id TEXT NOT NULL,
    entry_channel TEXT NOT NULL,          -- xray | xray_compare | demo_pack | voice_brief | article_geo | referral | starter_kit
    source_article_slug TEXT NOT NULL DEFAULT '',
    source_audit_id TEXT NOT NULL DEFAULT '',
    industry_slug TEXT NOT NULL DEFAULT '',
    audit_gap_score INTEGER NOT NULL DEFAULT 0,
    starter_kit_order_code TEXT NOT NULL DEFAULT '',
    intent_tier TEXT NOT NULL DEFAULT 'P3_EXPLORING',
    intent_score INTEGER NOT NULL DEFAULT 50,
    radar_max_level TEXT NOT NULL DEFAULT 'L1',
    stakeholder_views INTEGER NOT NULL DEFAULT 0,
    objection_reason TEXT NOT NULL DEFAULT '',
    outcome_status TEXT NOT NULL DEFAULT 'open', -- open | sketch | starter_kit_paid | deal_created | deposit_paid | lost
    deposit_amount_vnd INTEGER NOT NULL DEFAULT 0,
    hours_to_close REAL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  
  CREATE INDEX IF NOT EXISTS idx_attr_session ON funnel_attribution_ledger (funnel_session_id);
  CREATE INDEX IF NOT EXISTS idx_attr_channel_outcome ON funnel_attribution_ledger (entry_channel, outcome_status);
  CREATE INDEX IF NOT EXISTS idx_attr_article ON funnel_attribution_ledger (source_article_slug);
  
  -- 3. Mở rộng deal_rooms (khớp cấu trúc hiện có ở src/edge/dealRoomDb.ts + 0008)
  ALTER TABLE deal_rooms ADD COLUMN funnel_session_id TEXT NOT NULL DEFAULT '';
  ALTER TABLE deal_rooms ADD COLUMN source_article_slug TEXT NOT NULL DEFAULT '';
  ALTER TABLE deal_rooms ADD COLUMN starter_kit_order_code TEXT NOT NULL DEFAULT '';
  ALTER TABLE deal_rooms ADD COLUMN starter_kit_credit_vnd INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE deal_rooms ADD COLUMN stakeholder_views INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE deal_rooms ADD COLUMN objection_reason TEXT NOT NULL DEFAULT '';
  ALTER TABLE deal_rooms ADD COLUMN next_followup_at TEXT NOT NULL DEFAULT '';
  ALTER TABLE deal_rooms ADD COLUMN radar_level TEXT NOT NULL DEFAULT 'L1';
  
  -- 4. Mở rộng demo_sketches (giữ Zero-PII)
  ALTER TABLE demo_sketches ADD COLUMN funnel_session_id TEXT NOT NULL DEFAULT '';
  ALTER TABLE demo_sketches ADD COLUMN source_audit_id TEXT NOT NULL DEFAULT '';
  ALTER TABLE demo_sketches ADD COLUMN source_article_slug TEXT NOT NULL DEFAULT '';
  ALTER TABLE demo_sketches ADD COLUMN preselected_features_json TEXT NOT NULL DEFAULT '[]';
  
  -- 5. Metadata SEO × GEO cho 60 bài core_cms_posts (0001 + 0004)
  ALTER TABLE core_cms_posts ADD COLUMN industry_slug TEXT NOT NULL DEFAULT '';
  ALTER TABLE core_cms_posts ADD COLUMN funnel_stage TEXT NOT NULL DEFAULT 'MOFU';
  ALTER TABLE core_cms_posts ADD COLUMN answer_first_vi TEXT NOT NULL DEFAULT '';
  ALTER TABLE core_cms_posts ADD COLUMN faq_json TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE core_cms_posts ADD COLUMN geo_score INTEGER NOT NULL DEFAULT 0;
  ```
* **Prompt cho AI Studio:**

  > *"Tạo file `migrations/0011_funnel_v5_and_geo.sql` đúng nội dung append-only trên (không sửa `0001`–`0010`, giữ Zero-PII cho `demo_sketches` và `demo_snapshots`). Kiểm tra `src/server/localD1Sqlite.ts` đảm bảo chạy idempotent trên local dev, rồi chạy `npm run lint && npm run test:unit`."*

---

### Step 2: Outcome-First `BlueprintFeatureSpec` & Thanh Giá/Ngày Sống

* **Interface thực tế hiện tại** (`src/data/demoFeatureCatalog.ts:11`): `BlueprintFeatureSpec` có sẵn `tier`, `group`, `titleEn`, `shortDescVi/En`, `detailExplainVi/En`, `userFlowExampleVi/En`, `cleanArchModule`, `d1TablesSql?`, `apiEndpoints?`, `cfBindings?`, `recommendedIndustries?`.
* **Bổ sung thêm 4 trường optional:**
  * `businessOutcomeVi?: string` (ví dụ: *"Giữ khách đặt lịch ngoài giờ qua Zalo 1 chạm"*)
  * `estPriceDeltaVnd?: number` (Core = `0`)
  * `estDaysDelta?: number`
  * `targetAuditPillars?: Array<'speed' | 'mobile' | 'images' | 'seo_ai' | 'security'>`
* **Cập nhật UI:**
  * `src/demoEngine/blocks/FeatureChecklistBlock.tsx`: Mặc định hiện `businessOutcomeVi` + badge giá; ẩn `cfBindings` (`D1/KV/R2`) & `cleanArchModule` vào toggle *"Xem kiến trúc kỹ thuật"* (mặc định đóng).
  * `src/demoEngine/DemoRoute.tsx`: Thanh pill dính hiển thị `min–max VNĐ` & `số ngày dự kiến` cập nhật tức thì và truyền sang `intakeBrief`.
* **Prompt cho AI Studio:**

  > *"Mở rộng `BlueprintFeatureSpec` trong `src/data/demoFeatureCatalog.ts` với 4 trường optional (`businessOutcomeVi`, `estPriceDeltaVnd`, `estDaysDelta`, `targetAuditPillars`). Cập nhật `FeatureChecklistBlock.tsx` sang chế độ Outcome-First mặc định (ẩn badge D1/KV/R2 sau toggle) và thêm pill ước tính giá/ngày trong `DemoRoute.tsx`. Giữ nguyên lazy-load và cập nhật `tests/unit/aiStudioBlueprintFeatures.test.ts`."*

---

### Step 3: Đường ống 1 Mạch `X-Quang / So găng → Auto-Demo Sketch`

* **Tạo mới:** `src/edge/auditToSketchMapper.ts` (thuần Web Standard, `< 5ms`, 0 LLM).
* **Tích hợp vào:**
  * `src/edge/routes/cmsAndCoreRoutes.ts` (mở rộng `POST /api/demo-sketch` nhận `sourceAuditId`, `funnelSessionId`, `sourceArticleSlug`)
  * `src/components/AuditReportPage.tsx` (nút **"Tạo ngay bản vượt đối thủ"** → tạo sketch và mở thẳng `/phac-thao/:token`)
* **Logic:** Đọc báo cáo `xray:report:*` / `xray:compare:*` từ KV → lọc trụ cột `< 75/100` hoặc thua đối thủ `>= 10` điểm → map sang `preselectedFeatureIds` qua `targetAuditPillars` → khớp ngành bằng `matchPack.ts` → ghi `funnel_attribution_ledger`.
* **Prompt cho AI Studio:**

  > *"Tạo `src/edge/auditToSketchMapper.ts` ánh xạ deterministic 5 trụ cột báo cáo X-Quang/So găng sang `slug` và `preselectedFeatureIds`. Nối vào `POST /api/demo-sketch` trong `cmsAndCoreRoutes.ts` và nút 'Tạo ngay bản vượt đối thủ' ở `AuditReportPage.tsx`, ghi `funnel_attribution_ledger`. Thêm `tests/unit/auditToSketchMapper.test.ts`."*

---

### Step 4: Self-Serve `/phac-thao/:token` → Draft Deal Room

* **Cập nhật:**
  * `src/edge/dealRoomDb.ts`: helper idempotent `createOrGetDraftDealFromSketch(...)` dùng đúng cột `total_vnd`, `deposit_pct`, `deposit_vnd`, `tier_name`, `source_audit_id`, `roi_estimate_json`.
  * `src/edge/routes/dealAndPaymentRoutes.ts`: endpoint `POST /api/demo-sketch/:token/upgrade-to-deal` (rate-limit `5 req/phút/IP`, tính giá 100% ở Edge).
  * `src/demoEngine/SketchRoute.tsx`: Mobile Sticky Bar chọn `Lite MVP` / `Growth Full` + nút **"Giữ suất dựng Demo ưu tiên 24h"**.
* **Prompt cho AI Studio:**

  > *"Thêm `POST /api/demo-sketch/:token/upgrade-to-deal` (idempotent, rate-limit, tính giá server-side) và helper tương ứng trong `src/edge/dealRoomDb.ts`. Cập nhật `SketchRoute.tsx` thêm thanh Mobile Sticky Bar chọn `Lite MVP`/`Growth Full` để chuyển thẳng sang `/deal/:token`. Mở rộng `tests/e2e/demo-sketch.spec.ts`."*

---

### Step 5: Cầu nối Vàng `$10 Starter Kit` Credit-Back Tripwire (Mới từ Commit `ed4f711`!)

* **Tại sao bước này cực kỳ đột phá:** Commit `ed4f711` đã dựng xong `POST /api/starter-kit/checkout`, webhook Stripe & LemonSqueezy, và `starterKitDocGenerator.ts` + `zipBuilder.ts`. Thay vì để `$10 Starter Kit` đứng tách rời khỏi phễu chính, hãy biến nó thành **bước đệm "không thể từ chối"**:
  1. **Trên `/phac-thao/:token` (`SketchRoute.tsx`):** Cạnh nút *"Giữ suất dựng Demo 24h"*, đặt thêm lựa chọn phụ ít áp lực hơn: **"Tải trọn bộ Blueprint & Code khung \$10 (Hoàn 100% khi làm web trọn gói)"**.
  2. **Khi webhook `paid` kích hoạt** (`starterKitRoutes.ts` dòng 653 Stripe / 720 LemonSqueezy):
     * Ghi `outcome_status = 'starter_kit_paid'`, `starter_kit_order_code` vào `funnel_attribution_ledger`.
     * Tự nâng điểm lead trong `crm_projects` / `leadIntentScorer.ts` lên **`P1_HOT_VIP`** (khách đã từng trả tiền thật luôn chuyển đổi cao gấp 5–10× khách chỉ điền form!).
     * Bắn Telegram Alert kèm link tải `.zip` + script Zalo đề nghị **tặng lại 100% khoản \$10 đó** (`starter_kit_credit_vnd`) khi nâng cấp lên `/deal/:token`.
  3. **Trên `/deal/:token` (`DealRoomPage.tsx`):** Tự kiểm tra mã `starter_kit_order_code` đã `status = 'paid'` trong `starter_kit_orders` → tự động trừ `starter_kit_credit_vnd` khỏi `deposit_vnd` / `total_vnd` và hiển thị badge *"Đã khấu trừ 100% phí Starter Kit"*.
* **Prompt cho AI Studio:**

  > *"Kết nối module Starter Kit có sẵn (`starterKitRoutes.ts`, `starterKitDb.ts`) vào phễu chính: (1) trên `SketchRoute.tsx`, thêm nút phụ '\$10 Blueprint & Code khung — Hoàn 100% khi đặt cọc'; (2) trong webhook Stripe/LemonSqueezy của `starterKitRoutes.ts`, ghi `funnel_attribution_ledger` (`starter_kit_paid`), nâng lead lên `P1_HOT_VIP` và bắn alert Telegram kèm Zalo script; (3) cho phép `dealRoomDb.ts` & `DealRoomPage.tsx` tự khấu trừ `starter_kit_credit_vnd` từ đơn `starter_kit_orders` đã `paid`. Mở rộng `tests/unit/starterKitZipAndCheckout.test.ts`."*

---

### Step 6: Vòng lặp `Share-to-Boss` (`/snap/:shortId`) & Dynamic Zalo OG

* **Tạo mới:** `src/edge/demoSnapshotsDb.ts` (Zero-PII, cache KV 24h).
* **Cập nhật:**
  * `src/utils/appRouteMatcher.ts` & `src/worker/index.ts`: thêm `/snap/:shortId`, `X-Robots-Tag: noindex, nofollow, noarchive`, bơm **Dynamic OG tags** qua `HTMLRewriter` để link gửi Zalo hiện đúng tên thương hiệu + ngành.
  * `src/edge/routes/cmsAndCoreRoutes.ts`: `POST /api/demo-snapshot`, `GET /api/demo-snapshot/:shortId`.
  * `DemoRoute.tsx`, `SketchRoute.tsx`, `DealRoomPage.tsx`: nút **"Gửi Sếp / Đối tác xem & góp ý"** qua `zaloDeepLink.ts`.
* **Tín hiệu hội ý nội bộ:** Lưu `SHA-256(IP + UA + daily_salt)` vào `unique_device_hashes_json`. Khi `>= 2` thiết bị khác nhau xem → tăng `stakeholder_views` và kích hoạt Radar **`L3_MULTI_DEVICE`**.
* **Prompt cho AI Studio:**

  > *"Xây dựng `src/edge/demoSnapshotsDb.ts` (Zero-PII), API `POST /api/demo-snapshot` & `GET /api/demo-snapshot/:shortId` (cache KV), đồng bộ route `/snap/:shortId` trong `appRouteMatcher.ts` và `src/worker/index.ts` kèm Dynamic OG tags (`HTMLRewriter`, `noindex`). Khi có >= 2 thiết bị khác nhau xem (hash ẩn danh), tự tăng `stakeholder_views` và nâng Radar `L3_MULTI_DEVICE`."*

---

### Step 7: Radar Đa bậc `L1 → L4` & Objection Branching

* **Mở rộng sạch trên nền `src/edge/leadAlertNotifier.ts` hiện có** (giữ nguyên các hàm `buildDealViewDedupKvKey`, `buildGoldenMomentDedupKvKey`, `buildDailyDigestDedupKvKey`, `shouldTriggerGoldenMoment`, `buildGoldenMomentZaloScript` để không phá test cũ):
  * Thêm `buildRadarLevelDedupKvKey(dealToken, level)` cho `L1`, `L2`, `L3`, `L4`.
  * `L1`: Tạo sketch / audit có SĐT.
  * `L2`: Sửa Co-Edit `>= 3` trường, tick `>= 2` feature nâng cao, hoặc mở Draft Deal Room.
  * `L3`: `stakeholder_views >= 2` (gửi Sếp) hoặc **mua `$10 Starter Kit` thành công**.
  * `L4`: Đã bấm tạo/copy mã **VietQR / mở Stripe** mà sau **10–15 phút** chưa thanh toán → Telegram khẩn + Zalo script.
* **Thêm vào `DealRoomPage.tsx` & `dealAndPaymentRoutes.ts`:**
  * Beacon `POST /api/deals/public/:token/payment-intent-ping`.
  * Endpoint `POST /api/deals/public/:token/objection` + 3 nút gọn trong Deal Room:
    1. `"Chia 2 đợt / Gói Lite MVP"`
    2. `"Gửi Sếp / Đối tác xem cùng"` (mở Share-to-Boss)
    3. `"Hẹn nhắc sau 7 ngày"` (ghi `next_followup_at = +7d` → Cron `0 1 * * *` nhắc Admin digest).
* **Prompt cho AI Studio:**

  > *"Mở rộng `src/edge/leadAlertNotifier.ts` hỗ trợ Radar 4 bậc `L1→L4` (giữ tương thích ngược mọi export cũ và test `conversionAndGoldenRadar.test.ts`). Thêm `payment-intent-ping` và `objection` trong `dealAndPaymentRoutes.ts`, bổ sung 3 nút Objection Branching trong `DealRoomPage.tsx`, và tích hợp quét `next_followup_at` vào Cron trong `refinementAndCrmRoutes.ts`."*

---

### Step 8: SEO × GEO × Product-Led CMS + `/llms-full.txt`

* **Đối chiếu thực tế:** `seoEngine.ts` đã xuất `ProfessionalService` & `FAQPage` toàn cục. Step này nâng cấp lên **GEO cấp độ từng bài viết** (toàn bộ chạy tại Edge, **0 KB** client JS):
  1. **`src/edge/seoEngine.ts` + `src/worker/index.ts`:** Thêm route `GET /llms-full.txt` (KV 900s) xuất Markdown sạch gồm Answer-First định vị DemoWeb0đ, Cam kết 3 Không, bảng giá TCO + `$10 Starter Kit`, và danh sách 30 mẫu Demo ngành.
  2. **`src/edge/edgeSsrRenderer.ts`:** Với `/bai-viet/:slug`, khi bài có `faq_json` và `industry_slug`, bơm thêm **JSON-LD `FAQPage` (cấp bài)** và **`Service`** cạnh `Article JSON-LD`, giữ nguyên Zero-FOUC `.essr-*`.
  3. **`src/edge/cmsTokenResolver.ts`:** Hỗ trợ 3 token Product-Led mới (tự gắn `?src=article:<slug>`):
     * `{{DEMO_CARD:<slug>}}` (thẻ mở thẳng `/mau/:slug`)
     * `{{XRAY_CTA}}` (dẫn về quét X-Quang 2.0)
     * `{{QUICK_TCO_TABLE}}` (bảng so sánh TCO Edge vs Web giá rẻ + link `$10 Starter Kit`)
  4. **Tạo mới `src/edge/cmsGeoGate.ts`:** Bộ chấm điểm `geo_score` (0–100) code thuần trước khi xuất bản: 1 `H1` (+15), `answer_first_vi` 25–70 chữ (+25), `>= 1` bảng `<table>` (+20), `>= 3` FAQ (+15), `>= 1` link nội bộ tới `/mau/:slug` hoặc `/audit` (+15), đủ `alt` ảnh WebP R2 (+10).
* **Prompt cho AI Studio:**

  > *"Triển khai SEO × GEO cấp bài viết ở Edge (0 KB tăng vào client JS): (1) thêm `GET /llms-full.txt` (KV 900s) trong `seoEngine.ts` & `src/worker/index.ts`; (2) cập nhật `edgeSsrRenderer.ts` phát thêm JSON-LD `FAQPage` cấp bài và `Service` cho `/bai-viet/:slug`; (3) mở rộng `cmsTokenResolver.ts` hỗ trợ `{{DEMO_CARD:<slug>}}`, `{{XRAY_CTA}}`, `{{QUICK_TCO_TABLE}}` kèm `?src=article:<slug>`; (4) tạo `src/edge/cmsGeoGate.ts` chấm `geo_score` 0–100. Viết `tests/unit/cmsGeoAndTokens.test.ts`."*

---

### Step 9: D1 SSoT, BOFU Intent Boost, Attribution Dashboard & Full QA

* **Cập nhật:**
  * `src/edge/leadIntentScorer.ts`: cộng điểm ưu tiên cho `source_audit_id`, đọc bài `BOFU >= 60%`, `stakeholder_views >= 2`, và **`starter_kit_paid` (tự đẩy lên `P1_HOT_VIP`)**.
  * `src/edge/routes/refinementAndCrmRoutes.ts`: API Admin `GET /api/project-crm/attribution-summary` (bắt buộc `verifyAdminOrReject` + `resolveCoreKv(env)`) thống kê tỷ lệ chuyển đổi & tiền cọc theo `entry_channel`, `industry_slug`, `intent_tier`, `source_article_slug`.
  * `AdminPortal`: thêm sub-tab lazy-load **Attribution & GEO**.
  * Rà soát client service để chắc chắn phễu public ghi về D1 làm Single Source of Truth duy nhất (Firebase chỉ phục vụ Google Sign-In Admin).
* **Prompt cho AI Studio:**

  > *"Cập nhật `leadIntentScorer.ts` cộng điểm cho tín hiệu BOFU, `source_audit_id`, `stakeholder_views` và tự đẩy `starter_kit_paid` lên `P1_HOT_VIP`. Thêm endpoint Admin `GET /api/project-crm/attribution-summary` kèm sub-tab lazy-load trong `AdminPortal`. Kiểm tra lại luồng public giữ D1 làm SSoT, sau đó chạy toàn bộ cổng kiểm thử CI."*

---

## 4. Lệnh Kiểm chứng & Deploy Production

```bash
# 1. Cổng kiểm thử bắt buộc trước khi merge/deploy
npm run lint          # tsc --noEmit (0 lỗi)
npm run test:unit     # Hiện có 14 file unit test + các file mới
npm run build         # Vite 8 production build
npm run check:budget  # Bắt buộc <= 260 KB gzip
npm run cf:check      # wrangler deploy --dry-run

# 2. Kiểm thử E2E & Lighthouse CI
npm run test:e2e      # 9 bộ Playwright (mobile 390×844 & desktop 1440×900)
npm run test:lhci     # Perf >= 0.85, CLS <= 0.1, LCP <= 2500ms, A11y >= 0.9

# 3. Áp dụng Migration 0011 lên D1 Production & Deploy
npx wrangler d1 migrations apply ytuongkh-lamwebap-db --remote
npm run cf:deploy
```

---

## 5. Ngưỡng Đánh giá & Điều chỉnh Sau Deploy (`If X → Do Y`)

| Dấu hiệu thực tế sau 200 phiên / 14 ngày | Hành động điều chỉnh |
| --- | --- |
| `< 15%` khách `/audit/:id` bấm tạo `/phac-thao/:token` | Đưa CTA lên sát điểm số tổng, làm nổi bật khoảng cách thua đối thủ |
| Khách thoát nhiều ở `/phac-thao/:token` trước khi mở Deal Room | Đẩy nút **`$10 Starter Kit` (hoàn 100% khi làm trọn gói)** làm lựa chọn nổi bật thứ 2 |
| Cảnh báo `L4` bắn quá dày gây nhiễu Telegram | Tăng thời gian chờ từ 10 phút lên 15–20 phút, lọc riêng tier `P1`/`P2` |
| Bài CMS view cao nhưng CTR sang Demo `< 3%` | Đưa `{{DEMO_CARD:<slug>}}` hoặc `{{XRAY_CTA}}` lên ngay sau đoạn `Answer-First` |
| `P1_HOT_VIP` chốt kém hơn `P2_HIGH_INTENT` | Hiệu chỉnh trọng số `leadIntentScorer.ts` theo số liệu `funnel_attribution_ledger` |