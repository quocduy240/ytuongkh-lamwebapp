# Đặc tả Kỹ thuật: Pipeline Tự động hóa Tiếp nhận -> Live Demo Cloudflare Tức Thì & Bộ lọc Hành vi Phân loại Nhu cầu Khách hàng (`ytuongkh.duyvo.win`)

**Dự án:** `ytuongkh.duyvo.win` (DemoWeb0đ) — Repo `quocduy240/ytuongkh-lamwebapp`  
**Mục tiêu cốt lõi:**
1. **Tự động hóa End-to-End (Zero-Wait Demo):** Ngay khi khách hàng gửi yêu cầu từ Frontend (`QuickIntakeForm` hoặc `Step3ReviewConfirm`), Backend tự động khớp dữ liệu, sinh bản Demo sống chạy thật trên hạ tầng Cloudflare (`KV` + `D1` + Edge HTML/SPA) và trả link xem ngay trong **< 2 giây** (kèm tùy chọn nâng cấp ngầm bằng `ctx.waitUntil` lên AI Blueprint / Sub-worker riêng cho khách VIP).
2. **Bộ lọc Hành vi & Chấm điểm Nhu cầu Thật (Behavioral Intent Scoring):** Đo lường cách khách tương tác với form (thời gian, nhịp gõ, sửa chữ, dán rác, chất lượng SĐT/mô tả, mức độ tìm hiểu bảng giá/mẫu) để phân loại chính xác **Khách cần làm thật (P1/P2)** vs **Tham khảo (P3)** vs **Điền cho vui/Test (P4)** — từ đó tự động sắp thứ tự ưu tiên trên CRM và tiết kiệm 100% tài nguyên AI/Cloudflare cho đúng khách hàng tiềm năng.

---

## 1. Kiến trúc Luồng Dữ liệu Mới (Frontend -> Edge Worker -> Cloudflare Infra -> CRM)

```text
[Frontend Form + Behavior Tracker]
  │  (QuickIntakeForm / Step1-3 + FormBehaviorTelemetry)
  ▼
POST /api/security/prepare-submission  (Edge Worker - < 50ms)
  ├── 1. Anti-Bot Guard (Honeypot + Turnstile + Rate Limit)
  ├── 2. Behavioral Intent Scorer (Pure Code, 0đ AI, < 5ms)
  │      ├── P1_URGENT (80–100đ) ──▶ CRM Priority: 'vip'
  │      ├── P2_GENUINE (55–79đ) ──▶ CRM Priority: 'high'
  │      ├── P3_EXPLORING (30–54đ) ▶ CRM Priority: 'standard'
  │      └── P4_NOISE_TEST (<30đ)  ──▶ CRM Priority: 'standard' + flag noise=1 (Chặn Auto-Deploy & Alert)
  │
  ├── 3. Fast Auto-Demo Provisioner (Chỉ chạy cho P1, P2, P3; P4 chỉ trả mẫu tĩnh)
  │      ├── Sinh Demo Record cá nhân hóa theo ngành + brandName + goal + style
  │      ├── Lưu vào CORE_CACHE_KV (`custom_demo:<demoId>:v1`, TTL 30 ngày) & D1
  │      └── Tạo sẵn link chạy thật: `https://ytuongkh.duyvo.win/preview/<demoId>`
  │
  └── 4. Async Background Escalation (`ctx.waitUntil`, không chặn khách)
         ├── P1/P2: Bắn cảnh báo nóng Telegram/Webhook kèm Intent Score + Link Demo + Link CRM
         └── P1 (VIP có GEMINI_API_KEY): Làm giàu thêm AI Blueprint / Push nhánh / Provision Sub-worker
  ▼
[Frontend ThankYouView]
  └── Hiển thị ngay link Demo sống + Nút "Mở xem Demo" + Nút "Trao đổi qua Zalo" (gắn sẵn mã YTK-xxxx)
```

---

## 2. Chi tiết Triển khai Bộ lọc Hành vi Khách hàng (Behavioral Intent Filter)

### 2.1. Frontend Telemetry Tracker (`src/utils/formBehaviorTracker.ts`)
Tạo module nhẹ thu thập chỉ số hành vi tổng hợp trên trình duyệt (**tuyệt đối không lưu nội dung từng phím bấm để đảm bảo riêng tư**, chỉ lưu các bộ đếm):

```ts
export interface FormBehaviorTelemetry {
  totalFormMs: number;          // Tổng thời gian từ lúc mở/chạm form đến lúc bấm gửi
  activeFocusMs: number;        // Tổng thời gian con trỏ thực sự nằm trong các ô input
  keystrokeCount: number;       // Tổng số lần nhấn phím có gõ chữ
  backspaceCount: number;       // Số lần xóa/sửa (người thật suy nghĩ thường > 0)
  pasteCount: number;           // Số lần dán (Ctrl+V / Paste)
  fieldTouchCount: number;      // Số trường đã chạm vào tương tác
  exploredPricing: boolean;     // Có cuộn/bấm xem Bảng giá trước khi gửi không
  exploredDemo: boolean;        // Có mở xem ít nhất 1 mẫu ngành trước khi gửi không
  intakeMode: 'quick' | 'full'; // Điền form nhanh hay đầy đủ 3 bước
}
```

**Tích hợp vào Frontend:**
- Tạo hook `useFormBehaviorTracker()` gắn `onFocus`, `onBlur`, `onKeyDown`, `onPaste` vào container của `QuickIntakeForm.tsx` và cụm `Step1BasicInfo` / `Step2ExtendedInfo` / `Step3ReviewConfirm`.
- Đánh dấu `exploredPricing = true` khi người dùng xem `PricingGuide` hoặc chọn gói trên `Step2`; đánh dấu `exploredDemo = true` khi người dùng từng mở `DemoRoute` hoặc `DemoShowcaseModal`.
- Gửi kèm `behaviorTelemetry` trong payload của `prepareSubmissionAtEdge()` (`src/services/edgeApiService.ts` & `src/App.tsx`).

### 2.2. Backend Intent & Priority Scorer (`src/edge/leadIntentScorer.ts`)
Viết module **100% Pure TypeScript** (chạy trong < 5ms, không cần gọi AI), chấm điểm **0–100** dựa trên 3 nhóm tiêu chí:

1. **Nhóm A — Hành vi nhập liệu thật (Tối đa 35 điểm):**
   - `activeFocusMs >= 12_000` (dành >= 12 giây gõ thật): **+15đ** (`>= 5_000ms`: **+8đ**; `< 2_000ms` mà điền nhiều chữ: **-10đ** nghi ngờ autofill rác/bot).
   - `backspaceCount >= 2` & `keystrokeCount >= 15`: **+10đ** (dấu hiệu người thật vừa nghĩ vừa sửa câu chữ).
   - `pasteCount === 0` hoặc tỷ lệ paste thấp: **+5đ** (paste toàn bộ vào mọi ô bị trừ điểm).
   - `fieldTouchCount >= 4`: **+5đ**.

2. **Nhóm B — Chất lượng thông tin & Phát hiện điền cho vui (Tối đa 40 điểm):**
   - **Kiểm tra SĐT Việt Nam hợp lệ (`phoneZalo`):** Đúng đầu số `03/05/07/08/09` (10 số) hoặc `+84` -> **+15đ**. Nếu là dãy số lặp (`0900000000`, `0987654321`, `0123456789`, >= 6 số giống nhau liên tiếp) -> **-30đ** và gắn cờ `fake_phone`.
   - **Bộ lọc từ khóa điền thử / vô nghĩa (`brandName`, `fullName`, `clientVisionSummary`):**
     - Danh sách mẫu rác: `^(test|thu|thử|demo|abc|xyz|asdf|qwer|123|aaa+|ok|khong|không)$` hoặc chuỗi lặp ký tự (`(.)\1{4,}`).
     - Nếu khớp ở `brandName` hoặc `fullName` -> **-35đ** và gắn cờ `gibberish_or_test`.
     - Nếu `brandName` có tên thương hiệu rõ ràng (>= 2 từ có nghĩa) -> **+10đ**.
   - **Độ sâu mô tả nhu cầu (`clientVisionSummary`):**
     - `>= 40` ký tự và chứa ít nhất 5 từ phân biệt -> **+15đ** (`>= 15` ký tự -> **+7đ**).

3. **Nhóm C — Mức độ sẵn sàng chi trả & Cấp thiết (Tối đa 25 điểm):**
   - Điền quy trình đầy đủ 3 bước (`intakeMode === 'full'`) -> **+8đ**.
   - Có cung cấp `existingDomain` (đã có web cũ cần nâng cấp) hoặc `email` hợp lệ không phải mail rác -> **+7đ**.
   - Có tương tác xem bảng giá (`exploredPricing`) hoặc xem mẫu (`exploredDemo`) -> **+5đ**.
   - Chọn gói/mục tiêu có ngân sách hoặc thời hạn rõ ràng -> **+5đ**.

**Đầu ra chuẩn hóa (`LeadIntentAssessment`):**
```ts
export type LeadIntentTier = 'P1_URGENT' | 'P2_GENUINE' | 'P3_EXPLORING' | 'P4_NOISE_TEST';

export interface LeadIntentAssessment {
  score: number;               // 0..100 (clamp)
  tier: LeadIntentTier;
  crmPriority: 'vip' | 'high' | 'standard';
  autoProvisionAllowed: boolean; // true cho P1, P2, P3; false cho P4
  shouldAlertAdmin: boolean;     // true cho P1, P2; false cho P3, P4
  flags: string[];               // VD: ['valid_vn_phone', 'thoughtful_typing', 'has_domain'] hoặc ['fake_phone', 'gibberish_or_test']
  summaryReasonVi: string;       // Giải thích 1 dòng để Admin đọc lướt hiểu ngay
}
```
- **Ngưỡng phân loại:**
  - `80–100`: `P1_URGENT` (`crmPriority: 'vip'`, `autoProvisionAllowed: true`, `shouldAlertAdmin: true`)
  - `55–79`: `P2_GENUINE` (`crmPriority: 'high'`, `autoProvisionAllowed: true`, `shouldAlertAdmin: true`)
  - `30–54`: `P3_EXPLORING` (`crmPriority: 'standard'`, `autoProvisionAllowed: true`, `shouldAlertAdmin: false`)
  - `0–29`: `P4_NOISE_TEST` (`crmPriority: 'standard'`, `autoProvisionAllowed: false`, `shouldAlertAdmin: false`)

---

## 3. Pipeline Tự động hóa Tạo & Chạy Demo trên Cloudflare (`src/edge/autoDemoPipeline.ts`)

Để đảm bảo **nhanh nhất có thể** (tránh khách thoát trang vì phải chờ AI sinh code 20–40 giây), áp dụng kiến trúc **Dual-Speed Edge Provisioning**:

### Bước 1: Đồng bộ Tức thì (< 1.5 giây — Trả link ngay trong response Submit)
Trong `src/edge/autoDemoPipeline.ts`, viết hàm `provisionInstantCloudflareDemo(env, intakeBrief, intent)`:
1. **Kiểm tra bộ lọc:** Nếu `intent.tier === 'P4_NOISE_TEST'`, không tạo bản ghi KV/D1 riêng, chỉ trả về đường dẫn mẫu tĩnh `/mau/minimal_modern` để tiết kiệm tài nguyên.
2. **Khớp ngành & gói giao diện thông minh:**
   - Ánh xạ `industry`, `websiteType`, `clientVisionSummary` sang 1 trong 12 `SEED_DEMO_PACK_SLUGS` (`nail-spa`, `medical-clinic`, `edtech-academy`, `organic-store`, `cafe-fnb`, `nha-khoa`, `gym-yoga`, `garage-oto`, `ke-toan-luat`, `noi-that-xay-dung`, `nong-san-thuc-duong`, `tiec-cuoi-su-kien`).
   - Ánh xạ `preferredStyle` (nếu có) sang `DemoThemeId` tương ứng.
3. **Sinh `demoId` & `dealToken` bảo mật không lộ PII:**
   - `demoId = "demoweb-" + sha256(requestCode + brandName).slice(0, 10)`
   - `dealToken = "deal-" + randomHex(12)`
4. **Lưu cấu hình Demo sống lên Cloudflare KV & D1:**
   - Ghi JSON cấu hình cá nhân hóa (`brandName`, `phoneZalo` đã che hoặc hiển thị theo cấu hình, `industrySlug`, `themeId`, `customAccentHex`, `services`, `visionSummary`, `requestCode`, `createdAt`) vào `CORE_CACHE_KV` tại key `custom_demo:<demoId>:v1` (TTL 30 ngày).
   - Đồng thời ghi 1 bản ghi Deal Room tương ứng vào D1 (`dealRoomDb.ts`) để khách có thể xem Demo -> góp ý -> chốt cọc trên cùng hệ sinh thái.
   - Link chạy thật trả về ngay lập tức:
     - `demoUrl`: `https://ytuongkh.duyvo.win/preview/${demoId}`
     - `dealRoomUrl`: `https://ytuongkh.duyvo.win/deal/${dealToken}`
5. **Cập nhật ngược vào `Project CRM 360°` (`projectCrmDb.ts`):**
   - Lưu `priority` (`vip` / `high` / `standard`), `intent_score`, `intent_tier`, `intent_flags_json`, `demo_url`, `deal_room_url` vào bản ghi CRM và tự động chuyển `stage` từ `'intake'` sang `'demo'` nếu đã cấp link Demo thành công!

### Bước 2: Nâng cấp Bất đồng bộ ở Nền (`ctx.waitUntil` — Không làm khách chờ)
Ngay sau khi trả response HTTP 200 cho Frontend, `ctx.waitUntil(...)` thực hiện song song:
1. **Gửi cảnh báo nóng cho Admin (chỉ `P1_URGENT` & `P2_GENUINE`):**
   - Gửi qua Telegram Bot / Webhook gồm: Cấp ưu tiên (`🔥 P1 VIP 92/100`), Tên thương hiệu, SĐT/Zalo, Lý do chấm điểm (`valid_vn_phone`, `has_domain`...), Link xem Demo đã cấp cho khách, Link CRM.
2. **Làm giàu AI & Provision Sub-worker riêng (chỉ `P1_URGENT` khi đủ secrets):**
   - Nếu `env.GEMINI_API_KEY` đã cấu hình: gọi `generateCustomDemoBlueprintWithGemini()` nâng cấp nội dung chuyên sâu theo ngành và cập nhật đè vào `custom_demo:<demoId>:v1` trong KV (lần mở tiếp theo khách tự thấy nội dung AI viết riêng mà không cần đổi link!).
   - Nếu `env.CLOUDFLARE_API_TOKEN` & `env.CLOUDFLARE_ACCOUNT_ID` đã cấu hình: kích hoạt `deployDemoWorkerToCloudflare()` dựng sub-worker độc lập `https://${demoId}.duyvo.win` và cập nhật lại URL vào CRM + thông báo cho Admin.
3. **Gửi Email tự động cho Khách (nếu khách nhập email & có `RESEND_API_KEY`):**
   - Gửi ngay email chứa Link Demo + Mã hồ sơ `YTK-xxxx` + Link Deal Room.

---

## 4. Cập nhật Database (Migration D1), Route `/preview/:demoId` & Giao diện

### 4.1. Migration D1 (`migrations/0008_intent_scoring_and_autodemo.sql`)
Bổ sung các cột phục vụ lọc hành vi & lưu link Demo tức thì vào bảng CRM (`cf_project_crm` / kiểm tra tên bảng thực tế trong `projectCrmDb.ts` khi áp dụng):
```sql
ALTER TABLE cf_project_crm ADD COLUMN intent_score INTEGER DEFAULT 50;
ALTER TABLE cf_project_crm ADD COLUMN intent_tier TEXT DEFAULT 'P3_EXPLORING';
ALTER TABLE cf_project_crm ADD COLUMN intent_flags_json TEXT DEFAULT '[]';
ALTER TABLE cf_project_crm ADD COLUMN intent_summary TEXT DEFAULT '';
ALTER TABLE cf_project_crm ADD COLUMN auto_demo_url TEXT DEFAULT '';
ALTER TABLE cf_project_crm ADD COLUMN deal_room_url TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_cf_project_crm_intent_priority
  ON cf_project_crm (intent_score DESC, created_at DESC);
```
*(Lưu ý: trong `projectCrmDb.ts`, bọc `ALTER TABLE` tự động hoặc try/catch an toàn tương thích cả khi chưa chạy migration).*

### 4.2. Endpoint đọc Custom Demo tại Edge (`src/edge/router.ts` & `ClientCustomDemoPage.tsx`)
1. Thêm `GET /api/demo/custom/:demoId` trong `src/edge/router.ts`:
   - Đọc từ `CORE_CACHE_KV` key `custom_demo:<demoId>:v1` (fallback đọc D1 nếu KV hết hạn).
   - Trả về JSON cấu hình Demo để `ClientCustomDemoPage.tsx` (tuyến `/preview/demoweb-...`) render trực tiếp bằng `DemoRenderer` / `InteractiveDemoFramework` mà **không cần phụ thuộc Firestore** đối với khách vãng lai.
2. Cập nhật **`ThankYouView.tsx`**:
   - Nhận `autoDemoResult` (`demoUrl`, `dealRoomUrl`, `intentTier`) từ response của `prepareSubmissionAtEdge()`.
   - Nếu có `demoUrl` (`P1`/`P2`/`P3`):
     - Hiển thị nổi bật khối **"Bản Demo sống trên Cloudflare Edge đã sẵn sàng!"** kèm nút **"Mở xem Demo ngay"** (`target="_blank"`), nút **"Copy link gửi đồng đội"** và nút **"Gửi mã & trao đổi qua Zalo"** (`https://zalo.me/...`).
   - Nếu là `P4_NOISE_TEST`: hiển thị nhẹ nhàng nút xem kho mẫu ngành, không tạo áp lực giả.
3. Cập nhật **`AdminProjectCrmTab.tsx` & `AdminSubmissionsTab.tsx`**:
   - Thêm cột/huy hiệu **Độ thật & Ưu tiên** (`🔥 P1 · 92đ`, `⚡ P2 · 68đ`, `👀 P3 · 42đ`, `🚫 P4 · Noise`) và mặc định sắp xếp dự án mới theo **Điểm nhu cầu từ cao xuống thấp**.
   - Thêm bộ lọc 1 chạm: **`Chỉ xem Khách thật (P1 + P2)`** và **`Ẩn điền thử/rác (P4)`**.

---

## 5. Tiêu chí Nghiệm thu (Acceptance Criteria)

1. **Test 1 — Khách thật cần gấp (`P1_URGENT`):**
   - Mở trang chủ, xem qua Bảng giá, điền form chậm rãi (> 15s, có gõ/sửa chữ), nhập SĐT VN thật (`0912345678`), tên thương hiệu rõ ràng (`Nha khoa Quốc tế Minh Tâm`), mô tả >= 50 ký tự hoặc kèm domain cũ -> Bấm Gửi.
   - **Kết quả:** Response trả về trong `< 2 giây`, `intentTier === 'P1_URGENT'`, `intentScore >= 80`, màn hình `ThankYouView` hiện ngay link `https://ytuongkh.duyvo.win/preview/demoweb-...` bấm mở chạy thật 100%, CRM tự động gắn `priority: 'vip'`, `stage: 'demo'` và bắn cảnh báo nóng về Telegram/Webhook.
2. **Test 2 — Khách điền cho vui / Test rác (`P4_NOISE_TEST`):**
   - Nhập nhanh `< 5s`, tên `test`, thương hiệu `abc`, SĐT `0900000000`, mô tả `test thu`.
   - **Kết quả:** Vẫn không crash, `intentTier === 'P4_NOISE_TEST'`, `intentScore < 30`, **không** sinh bản Demo KV/Worker riêng, **không** gọi Gemini API, **không** bắn thông báo làm phiền Admin, trong CRM bị đẩy xuống cuối và ẩn được bằng bộ lọc.
3. **Kỹ thuật & Hiệu năng:**
   - `npm run lint`, `npm run test:unit`, `npm run build` và `npm run check:budget` (`<= 260 KB gzip`) đều **PASS**.
   - Viết unit test trong `tests/unit/leadIntentScorer.test.ts` phủ đủ 4 ngưỡng `P1`–`P4` và các case SĐT giả / chuỗi lặp / paste rác.

---

## 6. Prompt Triển khai cho Google AI Studio

Copy toàn bộ prompt sau kèm file đặc tả này vào Google AI Studio cùng mã nguồn repo `ytuongkh-lamwebapp`:

```text
Bạn là Principal Cloudflare Workers & Fullstack TypeScript Engineer đang nâng cấp hệ thống tiếp nhận khách hàng và tự động hóa sinh Demo cho dự án ytuongkh.duyvo.win (DemoWeb0đ).
Hãy triển khai ĐẦY ĐỦ và CHÍNH XÁC kiến trúc trong file đặc tả đính kèm, tuân thủ:
- 100% Web Standards tương thích Cloudflare Workers (không cài thêm npm package, không dùng Node-only API trong src/edge/ và src/worker/).
- Giữ vững Bundle Budget <= 260 KB gzip và không làm gãy các luồng Admin/Client/DemoEngine hiện có.

Các phần việc cần triển khai theo đúng thứ tự:
1. [Behavior Tracker] Tạo `src/utils/formBehaviorTracker.ts` (hook `useFormBehaviorTracker` đếm tổng hợp `totalFormMs`, `activeFocusMs`, `keystrokeCount`, `backspaceCount`, `pasteCount`, `fieldTouchCount`, `exploredPricing`, `exploredDemo`, `intakeMode` — không lưu nội dung phím bấm). Tích hợp vào `QuickIntakeForm.tsx`, `Step1BasicInfo.tsx`..`Step3ReviewConfirm.tsx`, và gửi kèm trong `prepareSubmissionAtEdge` (`src/services/edgeApiService.ts` + `src/App.tsx`).
2. [Intent Scorer] Tạo `src/edge/leadIntentScorer.ts` (Pure Code < 5ms, chấm 0–100đ theo 3 trục Hành vi + Chất lượng SĐT/Nội dung + Sẵn sàng chi trả, phân 4 cấp `P1_URGENT`, `P2_GENUINE`, `P3_EXPLORING`, `P4_NOISE_TEST`).
3. [Auto-Demo Pipeline] Tạo `src/edge/autoDemoPipeline.ts`: trong `POST /api/security/prepare-submission` (`src/edge/router.ts`), chấm điểm ngay; nếu `autoProvisionAllowed === true` (P1–P3) thì ánh xạ ngành & cá nhân hóa ngay vào KV (`custom_demo:<demoId>:v1`, TTL 30 ngày) + tạo Deal Room trên D1 + trả về `demoUrl` (`/preview/<demoId>`) và `dealRoomUrl` trong < 2 giây. Dùng `ctx.waitUntil()` để gửi cảnh báo nóng (chỉ P1/P2) và làm giàu AI Blueprint / Deploy Sub-worker nền (chỉ P1 khi có secrets).
4. [Persistence & Preview API] Tạo `migrations/0008_intent_scoring_and_autodemo.sql`, cập nhật `src/edge/projectCrmDb.ts` (an toàn tương thích ngược) và thêm `GET /api/demo/custom/:demoId` trong `src/edge/router.ts` để `ClientCustomDemoPage.tsx` đọc trực tiếp từ Cloudflare KV/D1 không phụ thuộc Firestore.
5. [Frontend UX & Admin Queue] Cập nhật `ThankYouView.tsx` hiển thị ngay thẻ Link Demo sống + nút Mở Demo + nút Zalo; cập nhật `AdminProjectCrmTab.tsx` / `AdminSubmissionsTab.tsx` hiển thị huy hiệu `Intent Score` (`P1–P4`), mặc định sắp xếp ưu tiên dự án điểm cao và thêm bộ lọc nhanh ẩn `P4_NOISE_TEST`. Viết unit test `tests/unit/leadIntentScorer.test.ts`.

Sau khi hoàn tất, kiểm tra `tsc --noEmit`, `vitest run`, `npm run build`, `npm run check:budget`, liệt kê rõ các file đã tạo/sửa và xác nhận các tiêu chí nghiệm thu.
```
