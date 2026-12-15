# Đặc tả Tính năng Tăng trưởng: X-Quang 2.0 (So găng Đối thủ), 1-Câu Natural Brief & Bánh đà Referral (`ytuongkh.duyvo.win`)

**Dự án:** `ytuongkh.duyvo.win` (DemoWeb0đ) — Repo `quocduy240/ytuongkh-lamwebapp`  
**Mục tiêu chiến lược:** Khi nền tảng bảo mật, Edge SSR, Auto-Demo và Bộ lọc hành vi đã vận hành ổn định, 3 tính năng dưới đây tập trung vào **tăng tỷ lệ chốt đơn (FOMO với đối thủ), giảm ma sát nhập liệu trên di động (1 câu nói/gõ -> ra Sketch 10s), và tạo vòng lặp tăng trưởng tự nhiên (Referral + Case Study)**.  
**Nguyên tắc kỹ thuật:** 100% Web Standards trên Cloudflare Workers, không cài thêm npm package, giữ vững Bundle Budget (`<= 260 KB gzip`).

---

## 1. X-Quang 2.0: "So găng trực diện với Đối thủ" (Competitor Side-by-Side)

### 1.1. Giá trị chuyển đổi
Chủ doanh nghiệp thường chần chừ nâng cấp website khi chỉ nhìn thấy các lỗi kỹ thuật trừu tượng của chính mình. Nhưng khi thấy **đối thủ cùng ngành tải nhanh hơn 3 lần và đạt điểm SEO/AI cao hơn**, quyết định nâng cấp diễn ra nhanh hơn rất nhiều.

### 1.2. Backend Edge (`src/edge/websiteXrayEngine.ts` & `healthAndSeoRoutes.ts`)
1. **Hàm so sánh thuần logic `compareWebsitesXray(primaryReport, competitorReport)`** trong `src/edge/websiteXrayEngine.ts`:
   - Tính chênh lệch từng trụ cột (`ttfbDeltaMs`, `overallDelta`, `speedDelta`, `mobileDelta`, `imageDelta`, `seoDelta`, `securityDelta`).
   - Tự động sinh danh sách **`competitorAdvantagesVi: string[]`** (tối đa 3–4 điểm mà đối thủ đang làm tốt hơn hoặc web chính đang thua thiệt rõ rệt, ví dụ: *"Đối thủ phản hồi nhanh hơn 640 ms"*, *"Đối thủ đã có thẻ JSON-LD cho Google/AI hiểu dịch vụ"*).
   - Tự động sinh **`winningPlanVi: string[]`**: 3 hạng mục bản nâng cấp DemoWeb0đ sẽ làm để vượt mặt cả đối thủ.
2. **Endpoint `POST /api/xray/compare`** trong `src/edge/routes/healthAndSeoRoutes.ts`:
   - Rate-limit `checkSlidingWindowRateLimit('xray_cmp:' + clientIp, 4)`.
   - Nhận `{ primaryAuditId?: string; primaryUrl?: string; competitorUrl: string }`.
   - Nếu đã có `primaryAuditId` trong `CORE_CACHE_KV`, đọc lại (không cần fetch lại web chính); ngược lại chạy `Promise.allSettled([analyzeWebsiteXray(primaryUrl), analyzeWebsiteXray(competitorUrl)])` song song.
   - Lưu kết quả so sánh vào `CORE_CACHE_KV` tại key `xray:compare:<compareId>:v1` (TTL 14 ngày) và trả về `{ ok: true, id: compareId, shareUrl: `${origin}/audit/${compareId}`, comparison }`.
3. **Hỗ trợ đọc lại ở `GET /api/xray/report/:id`:**
   - Hỗ trợ cả tiền tố `xray-...` (đơn) và `xcmp-...` (so găng đối thủ) để dùng chung 1 đường dẫn `/audit/:id` chia sẻ được cho sếp/đồng đội.

### 1.3. Giao diện `src/components/AuditReportPage.tsx`
- Ngay dưới Header điểm tổng của trang `/audit/:id`, thêm thanh **"So găng với 1 Website Đối thủ cùng ngành"**:
  - Ô nhập URL đối thủ + nút **"Đo & So sánh ngay"**.
  - Khi có kết quả so sánh, hiển thị **Bảng đối đầu 2 cột** (Web của bạn vs Đối thủ) với thanh tiến trình 5 trụ cột, làm nổi bật các chỉ số đang thua và khối **"Lộ trình vượt mặt đối thủ trên Cloudflare Edge"**.
  - Nút CTA chính giữ nguyên luồng chuyển đổi: **"Dựng bản Demo vượt đối thủ trong 15s"** (mở thẳng `/mau/<suggestedPack>?brand=...&instant=1`) và **"Nhận bản thiết kế nâng cấp 0đ"** (đổ sẵn dữ liệu so sánh vào `QuickIntakeForm`).

---

## 2. Nhập liệu 1 Câu Tự Nhiên (Voice / Text) -> Mở Sketch 10 Giây

### 2.1. Vấn đề trên Di động
Người dùng di động ngại gõ từng ô: Tên thương hiệu, Ngành hàng, Mục tiêu, Phong cách. Trong repo đã có sẵn `matchPackFromBrief` (`src/demoEngine/matchPack.ts`) và `AiIntakeAutoFillBar.tsx`.

### 2.2. Nâng cấp `InstantSandboxBar.tsx` & `src/utils/naturalBriefParser.ts`
1. **Pure Parser `src/utils/naturalBriefParser.ts` (0đ AI, chạy < 2ms):**
   - Nhận 1 câu tiếng Việt tự nhiên, ví dụ: *"Mình mở phòng khám nha khoa An Tâm ở Cần Thơ, số 0912345678, cần đặt lịch và bảng giá"*.
   - Tự động bóc tách:
     - `phone`: bắt mẫu SĐT Việt Nam (`0[35789]\d{8}` hoặc `+84...`).
     - `brandName`: trích cụm danh từ riêng viết hoa hoặc cụm sau từ khóa *"tên là / tên / thương hiệu / tiệm / phòng khám / quán / công ty"*.
     - `city`: đối chiếu danh sách 63 tỉnh thành phổ biến (Hà Nội, TP.HCM, Đà Nẵng, Cần Thơ, Hải Phòng, Bình Dương...).
     - `industrySlug`: gọi lại logic từ khóa của `matchPack.ts` để chọn đúng 1 trong 12 `SEED_DEMO_PACK_SLUGS`.
2. **Tích hợp nút Mic (Web Speech API) trên `InstantSandboxBar.tsx`:**
   - Thêm 1 tab hoặc ô nhập nhanh **"Mô tả 1 câu (hoặc Nói)"** kèm nút micro sử dụng `window.SpeechRecognition || window.webkitSpeechRecognition` (`lang = 'vi-VN'`). (Tự động ẩn nút micro nếu trình duyệt không hỗ trợ, chỉ giữ ô nhập 1 câu).
   - Khi khách nói hoặc gõ xong và bấm **"Dựng Sketch ngay"**:
     - Chạy `parseNaturalBrief(text)` điền tự động `brandName`, `industrySlug`, `phone`, `city` -> mở ngay `/mau/<slug>?brand=...&phone=...&city=...&instant=1` (hoặc gọi `/api/refinement/autofill` nếu người dùng bấm chế độ AI chuyên sâu khi `GEMINI_API_KEY` đã bật).

---

## 3. Bánh đà Tăng trưởng: Tự động hóa Case Study, Referral & E-E-A-T

### 3.1. Nối khép kín Deal Room -> Referral Partner -> Trang chủ
1. **Hiển thị Thẻ Đối tác Giới thiệu trên `DealRoomPage.tsx`:**
   - Khi dự án có `room.referralCode` (đã có sẵn trong `dealRoomDb.ts`) và khách đã `approved` / `completed` (hoặc vừa gửi đánh giá `clientRating >= 4`), hiển thị khối **"Giới thiệu bạn bè làm Web — Nhận ngay ưu đãi bảo trì / hoa hồng"**:
     - Hiển thị mã `room.referralCode` và link riêng `https://ytuongkh.duyvo.win/?ref=${room.referralCode}`.
     - Nút **Copy link giới thiệu** và nút **Gửi qua Zalo cho đối tác** (dùng `zaloDeepLink.ts`).
2. **Bắt & Lưu mã giới thiệu (`?ref=...`) tại Frontend (`src/utils/referralAttribution.ts` & `src/App.tsx`):**
   - Khi người dùng truy cập `https://ytuongkh.duyvo.win/?ref=YTKREF...`:
     - Lưu `{ code, capturedAt }` vào `localStorage` (hiệu lực 30 ngày) và dọn sạch query `?ref=` bằng `history.replaceState` nếu cần.
   - Khi khách gửi form (`QuickIntakeForm` hoặc `Step3ReviewConfirm`), tự động đọc `referralCode` đang lưu và gửi kèm vào `intakeBrief.referralCode` tới `POST /api/security/prepare-submission`.
3. **Ghi nhận Referral tự động trên Backend (`src/edge/routes/dealAndPaymentRoutes.ts` & `projectCrmDb.ts`):**
   - Trong `prepare-submission`, nếu `intakeBrief.referralCode` hợp lệ:
     - Lưu `referral_code` vào hồ sơ CRM mới (`leadSource: 'client_referral'`) và cộng `+10 điểm` vào `leadIntentScorer.ts` (khách được giới thiệu có tỷ lệ chốt cao hơn hẳn khách vãng lai).
     - Khi dự án được giới thiệu chuyển sang `deposit_paid`, ghi nhận 1 sự kiện chăm sóc vào timeline của dự án gốc để Admin tặng thưởng đúng hẹn.
4. **Đưa Case Study đã duyệt vào `/llms.txt` & Edge SSR Trang chủ:**
   - Trong `serveDynamicLlmsTxt` (`healthAndSeoRoutes.ts`) và `renderHomeSsrHtml` (`edgeSsrRenderer.ts`):
     - Đọc tối đa 5 Case Study có `allowPublicCaseStudy === true` và `clientRating >= 4` từ `dealRoomDb.ts` (cache trong KV chung với SSR/llms.txt).
     - Bổ sung mục **"Dự án khách hàng đã nghiệm thu"** vào `/llms.txt` giúp tăng độ tin cậy E-E-A-T khi AI Search đánh giá thương hiệu `ytuongkh.duyvo.win`.

---

## 4. Tiêu chí Nghiệm thu (Acceptance Criteria)

1. **X-Quang 2.0:**
   - Từ trang `/audit/xray-...`, nhập 1 URL đối thủ hợp lệ -> trả về bảng so sánh 5 trụ cột, danh sách điểm đối thủ đang hơn, và tạo được link `/audit/xcmp-...` mở lại bình thường sau khi F5.
   - Kiểm thử SSRF với `competitorUrl` nội bộ (`http://127.0.0.1`) -> bị chặn ngay với HTTP 400/422.
2. **1-Câu Natural Brief:**
   - Nhập `"Tiệm Nail Hoa Sen ở Đà Nẵng 0905123456 cần đặt lịch"` -> `parseNaturalBrief()` bóc đúng `industrySlug: 'nail-spa'`, `brandName: 'Tiệm Nail Hoa Sen'`, `city: 'Đà Nẵng'`, `phone: '0905123456'` và mở thẳng bản Demo cá nhân hóa.
   - Có unit test trong `tests/unit/naturalBriefAndXrayCompare.test.ts` cho cả `parseNaturalBrief()` và `compareWebsitesXray()`.
3. **Bánh đà Referral & Case Study:**
   - Truy cập `/?ref=TESTREF01` -> reload trang không cần query param -> gửi form -> kiểm tra payload `prepare-submission` có `referralCode: 'TESTREF01'` và `leadIntentScorer` cộng thêm điểm tin cậy.
   - `/llms.txt` xuất thêm mục dự án nghiệm thu nếu D1 có bản ghi `allowPublicCaseStudy = 1` và `clientRating >= 4`.
4. **Hiệu năng & Chất lượng:**
   - `npm run lint`, `npm run test:unit`, `npm run build`, `npm run check:budget` (`<= 260 KB gzip`) đều **PASS**.

---

## 5. Prompt Triển khai cho Google AI Studio

```text
Bạn là Principal Fullstack & Growth Engineer đang triển khai giai đoạn Tính năng Tăng trưởng cho dự án ytuongkh.duyvo.win (DemoWeb0đ).
Hãy triển khai ĐẦY ĐỦ và CHÍNH XÁC 3 tính năng trong file đặc tả đính kèm, tuân thủ 100% Web Standards Cloudflare Workers, không cài thêm npm package, giữ vững Bundle Budget <= 260 KB gzip:

1. [X-Quang 2.0 — So găng Đối thủ] Trong `src/edge/websiteXrayEngine.ts`, viết `compareWebsitesXray(primaryReport, competitorReport)` tính delta 5 trụ cột và sinh `competitorAdvantagesVi` + `winningPlanVi`. Thêm `POST /api/xray/compare` trong `src/edge/routes/healthAndSeoRoutes.ts` (rate-limit 4 req/phút/IP, hỗ trợ tái sử dụng `primaryAuditId` từ KV, bảo vệ SSRF chặt chẽ, lưu kết quả `xcmp-...` vào `CORE_CACHE_KV` TTL 14 ngày) và hỗ trợ đọc lại qua `GET /api/xray/report/:id`. Nâng cấp `src/components/AuditReportPage.tsx` thêm thanh nhập URL đối thủ và bảng đối đầu 2 cột.
2. [1-Câu Natural Brief & Voice] Tạo `src/utils/naturalBriefParser.ts` (pure code < 2ms bóc tách `brandName`, `phone`, `city`, `industrySlug` dựa trên `matchPack.ts`). Tích hợp vào `src/components/InstantSandboxBar.tsx` kèm nút nhập bằng giọng nói (Web Speech API `vi-VN`, tự ẩn nếu trình duyệt không hỗ trợ) để mở thẳng Demo cá nhân hóa chỉ từ 1 câu.
3. [Bánh đà Referral & Case Study] Tạo `src/utils/referralAttribution.ts` bắt `?ref=...` trên URL (lưu `localStorage` 30 ngày) và tự động gửi kèm `referralCode` trong `prepareSubmissionAtEdge()` (`src/App.tsx`, `src/services/edgeApiService.ts`), cộng điểm tin cậy trong `src/edge/leadIntentScorer.ts`. Cập nhật `src/components/client/DealRoomPage.tsx` hiển thị Thẻ Đối tác Giới thiệu (`referralCode` + link Zalo 1 chạm) khi khách duyệt hoặc đánh giá >= 4 sao. Cập nhật `serveDynamicLlmsTxt` trong `healthAndSeoRoutes.ts` đưa các Case Study đã duyệt lên `/llms.txt`.
4. [Tests] Viết unit test `tests/unit/naturalBriefAndXrayCompare.test.ts` phủ `parseNaturalBrief`, `compareWebsitesXray` và logic cộng điểm referral.

Sau khi hoàn tất, chạy `tsc --noEmit`, `vitest run`, `npm run build`, `npm run check:budget` và báo cáo kết quả chi tiết.
```
