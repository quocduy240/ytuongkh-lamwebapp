# Đặc tả Nâng cấp Bước 3 — Instant Live Sandbox 15 Giây & Máy X-Quang Website Cũ (`/audit/:id`) (`ytuongkh.duyvo.win`)

**Dự án:** `ytuongkh.duyvo.win` (DemoWeb0đ) — Repo `quocduy240/ytuongkh-lamwebapp`  
**Giai đoạn:** Bước 3 / 4 (Đột phá Tỷ lệ Chuyển đổi & Lead Magnet Tự Lan Truyền)  
**Nguyên tắc kiến trúc:** 100% Pure-Code (chi phí AI = 0đ cho cả 2 tính năng), tái sử dụng tối đa `DemoEngine` (`src/demoEngine/`) và chuẩn bảo vệ SSRF của `portfolioScraperEngine.ts`, lazy-load toàn bộ UI mới để giữ nguyên Bundle Budget (`<= 260 KB gzip`).

---

## 1. Tư duy đột phá & Luồng chuyển đổi mới

| Luồng cũ (Ma sát cao) | Luồng mới Bước 3 (Giá trị tức thì) | Cơ chế kỹ thuật cốt lõi |
| :--- | :--- | :--- |
| Khách điền form -> Đợi 24–48 giờ -> Mới thấy bản demo đầu tiên. | **Instant Live Sandbox 15s:** Khách nhập Tên thương hiệu + Chọn ngành -> Mở ngay website tương tác mang tên chính mình tại `/mau/<slug>?brand=...` có đặt lịch/giỏ hàng chạy thật -> Bấm 1 nút đặt làm bản Custom 0đ. | Pure helper `personalizeDemoPack()` + `resolveBlueprint(pack, themeId, overrides)` có sẵn. |
| Nhóm khách "Nâng cấp web cũ" chỉ có nút chọn radio trong form. | **Máy X-Quang Website Cũ (`/audit/:id`):** Khách dán URL web cũ -> Worker đo TTFB, ảnh, mobile, SEO, bảo mật -> Xuất link báo cáo chia sẻ được kèm nút mở thẳng bản Demo nâng cấp mang tên thương hiệu của họ. | Edge pure-code analyzer (`websiteXrayEngine.ts`) + `CORE_CACHE_KV` (TTL 14 ngày) + `AuditReportPage.tsx`. |

---

## 2. Chi tiết kỹ thuật từng hạng mục

### P2-1: Instant Live Sandbox 15 Giây trên `DemoEngine`

#### A. Hàm cá nhân hóa thuần logic — `src/demoEngine/personalizePack.ts`
Tạo file mới xuất ra:
```ts
export interface InstantPersonalizationInput {
  brandName?: string;
  phone?: string;
  accentHex?: string;
  city?: string;
}
```
- **Sanitize đầu vào chặt chẽ:**
  - `brandName`: trim, loại bỏ thẻ HTML/ký tự điều khiển, giới hạn tối đa `60` ký tự.
  - `phone`: chỉ giữ chữ số, dấu `+`, khoảng trắng, dấu `-`, giới hạn tối đa `20` ký tự.
  - `accentHex`: kiểm chứng bằng `isValidHexColor()` từ `src/types/demoEngine.ts`.
  - `city`: giới hạn tối đa `40` ký tự.
- **Hàm `personalizeDemoPack(pack: DemoIndustryPack, input: InstantPersonalizationInput): DemoIndustryPack`:**
  - Không mutate object gốc (trả về bản clone sạch).
  - Thay `pack.brandName` bằng `input.brandName` (nếu có).
  - Nếu có `input.accentHex`, gán vào `pack.customAccentHex`.
  - Cập nhật thông minh các block liên quan trong `pack.blocks`:
    - `hero`: giữ nguyên cấu trúc copy ngành, gắn tên thương hiệu vào `eyebrow` hoặc phụ đề tự nhiên (không phá layout).
    - `contact` / `booking` / `qr_menu`: thay số điện thoại / Zalo hiển thị bằng `input.phone` (nếu khách có nhập) và khu vực bằng `input.city` (nếu có).
  - Cập nhật `seo.title` để tab trình duyệt hiện ngay `<Tên Thương Hiệu> — Bản Demo Tức Thì | DemoWeb0đ`.

#### B. Tích hợp Query Params & Sticky Conversion Bar trong `src/demoEngine/DemoRoute.tsx`
1. Đọc query params từ `window.location.search`: `brand`, `phone`, `accent`, `city`, `instant=1`, `theme`.
2. Nếu có ít nhất `brand` hoặc `instant=1`:
   - Áp dụng `personalizeDemoPack(loadedPack, queryInput)` trước khi gọi `resolveBlueprint()`.
   - Hiển thị **Instant Sandbox Sticky Bar** gọn đẹp ở mép dưới (hoặc top bar) gồm:
     - Nhãn: *"Bản nháp tức thì cho **[Tên thương hiệu]** — Mọi nút đặt lịch/báo giá đều bấm thử được"*.
     - Nút **Chỉnh nhanh** (mở popover nhỏ đổi lại Tên thương hiệu / SĐT / Màu chủ đạo realtime không cần reload trang, đồng bộ URL bằng `window.history.replaceState`).
     - Nút **Copy link gửi đồng đội** (copy URL đầy đủ kèm query params, hiện toast *"Đã sao chép link bản nháp"*).
     - Nút CTA chính **Nâng cấp thành bản Custom 100% (0đ)**: gọi `onUsePack` kèm payload mở rộng `{ brandName, phone, accentHex, industrySlug }` để đổ sẵn toàn bộ thông tin vào form nhận ý tưởng (`QuickIntakeForm` / `Step1BasicInfo`), khách không phải gõ lại.

#### C. Thanh Tạo Nhanh trên Trang Chủ — `src/components/InstantSandboxBar.tsx`
- Đặt ngay dưới `HeroSection` (hoặc tích hợp làm 1 tab *"Thử ngay trong 15s"* trong khối đầu trang chủ tại `src/App.tsx`).
- Giao diện tối giản, 1 hàng trên desktop / xếp dọc gọn trên mobile:
  1. Ô nhập **Tên thương hiệu / Cửa hàng** (placeholder: *"VD: Nha khoa An Tâm, Tiệm bánh Mộc..."*).
  2. Dropdown chọn **1 trong 12 ngành mẫu** (lấy từ `SEED_DEMO_PACK_SLUGS` kèm tên tiếng Việt/Anh thân thiện).
  3. Ô nhập **SĐT / Zalo** (tùy chọn) + 5 chấm chọn nhanh màu chủ đạo.
  4. Nút **Tạo Demo Sống (15s)** -> điều hướng sang `/mau/<slug>?brand=...&phone=...&accent=...&instant=1`.
- Có thêm tab chuyển nhanh sang **X-Quang Website Cũ** (dán URL web hiện tại -> gọi `POST /api/xray/analyze` -> điều hướng tới `/audit/<id>`).

---

### P2-2: Máy X-Quang Website Cũ (`/audit/:id`)

#### A. Edge Pure-Code Analyzer — `src/edge/websiteXrayEngine.ts`
- **Tái sử dụng chuẩn bảo vệ SSRF nghiêm ngặt** tương đương `portfolioScraperEngine.ts`:
  - Chỉ chấp nhận `https://` (tự động thử nâng cấp `http://` -> `https://` hoặc báo rõ nếu site chưa có HTTPS).
  - Chặn tuyệt đối IP loopback (`127.0.0.0/8`, `::1`), RFC1918 (`10.x`, `172.16-31.x`, `192.168.x`), link-local (`169.254.x.x`), `localhost`, `.internal`, `.local`.
  - Theo dõi redirect thủ công tối đa 3 hop (mỗi hop kiểm tra lại SSRF), timeout 8 giây, giới hạn đọc body 260 KB.
- **Thu thập & Chấm điểm minh bạch 5 trụ cột (tổng 100 điểm, mỗi trụ cột 20 điểm):**
  1. **Tốc độ & Hạ tầng (20đ):** đo `ttfbMs` thực tế, kiểm tra nén `content-encoding` (`br`/`gzip`), header `cache-control`, dung lượng HTML thô.
  2. **Thân thiện Mobile (20đ):** kiểm tra thẻ `<meta name="viewport" content="width=device-width...">`, kiểm tra lỗi phóng to/cố định chiều rộng phổ biến.
  3. **Tối ưu Hình ảnh (20đ):** đếm tổng số thẻ `<img>`, tỷ lệ ảnh có `loading="lazy"`, tỷ lệ ảnh khai báo `width`/`height` chống nhảy khung (CLS), tỷ lệ dùng định dạng hiện đại `.webp`/`.avif`.
  4. **SEO & AI Search (20đ):** kiểm tra `<title>` (độ dài 20–65 ký tự), `<meta name="description">` (50–160 ký tự), `<link rel="canonical">`, OpenGraph (`og:title`, `og:image`), đúng 1 thẻ `<h1>`, có JSON-LD (`application/ld+json`).
  5. **Bảo mật cơ bản (20đ):** HTTPS, `Strict-Transport-Security`, `X-Content-Type-Options`, `Content-Security-Policy`.
- **Gợi ý mẫu nâng cấp tự động (Deterministic Industry Matcher):**
  - Quét từ khóa tiếng Việt/Anh trong `<title>`, `<meta description>`, `<h1>` và đường dẫn để ánh xạ sang 1 trong 12 `SEED_DEMO_PACK_SLUGS` (ví dụ: *nha khoa/răng/implant* -> `nha-khoa`; *nail/spa/massage/làm đẹp* -> `nail-spa`; *cafe/cà phê/trà/nhà hàng* -> `cafe-fnb`; *ô tô/garage/xe* -> `garage-oto`; *nội thất/xây dựng/kiến trúc* -> `noi-that-xay-dung`; *phòng khám/bác sĩ/y tế* -> `medical-clinic`; *học/trung tâm/khóa học* -> `edtech-academy`; *gym/yoga/pilates* -> `gym-yoga`; *kế toán/luật/thuế* -> `ke-toan-luat`; *cưới/sự kiện* -> `tiec-cuoi-su-kien`; *thực dưỡng/hữu cơ/nông sản* -> `nong-san-thuc-duong` hoặc `organic-store`).
  - Trích xuất luôn `detectedBrandName` (từ `og:site_name` hoặc phần đầu `<title>`) để nối thẳng sang Instant Live Sandbox chỉ bằng 1 cú bấm!

#### B. API Routes trong `src/edge/router.ts` & Cấu hình `wrangler.jsonc`
1. `POST /api/xray/analyze`:
   - Áp dụng `checkSlidingWindowRateLimit('xray:' + clientIp, 5)` (tối đa 5 lượt/phút/IP).
   - Validate `body.url` hợp lệ, gọi `analyzeWebsiteXray(body.url)`.
   - Sinh `auditId` an toàn (`xray-` + 10 ký tự base36/hex ngẫu nhiên từ `crypto.getRandomValues`).
   - Lưu báo cáo JSON vào `CORE_CACHE_KV` tại key `xray:report:<auditId>:v1` với `expirationTtl: 1209600` (14 ngày).
   - Trả về `200`: `{ ok: true, id: auditId, shareUrl: `${origin}/audit/${auditId}`, report }`.
2. `GET /api/xray/report/:id`:
   - Kiểm tra định dạng `id` (`^xray-[a-z0-9]{8,16}$`), đọc từ `CORE_CACHE_KV`.
   - Trả `200` kèm `{ ok: true, report }` hoặc `404` nếu không tồn tại/đã hết hạn.
3. Trong **`wrangler.jsonc`**:
   - Bổ sung `"/audit/*"` vào `assets.run_worker_first`.
4. Trong **`src/worker/index.ts`**:
   - Đánh dấu route `/audit/*` là `noindex, nofollow` trên `X-Robots-Tag` (tránh spam index các trang báo cáo tạm của domain bên thứ ba), nhưng vẫn giữ OpenGraph title động (*"Báo cáo X-Quang Website — &lt;domain&gt; | DemoWeb0đ"*) để khi khách gửi link qua Zalo/Facebook hiện thẻ preview chuyên nghiệp.

#### C. Giao diện Trang Báo cáo — `src/components/AuditReportPage.tsx` (Lazy-loaded)
1. Đăng ký route `/audit/:id` trong `src/App.tsx` (lazy import `AuditReportPage`).
2. Bố cục trang báo cáo rõ ràng, giàu sức thuyết phục:
   - **Header tổng quan:** Tên miền được kiểm tra, Điểm sức khỏe tổng (`/100` kèm phân loại Tốt / Cần nâng cấp / Báo động), TTFB thực tế đo được (`xxx ms`) và nút **Copy link gửi sếp / đồng đội**.
   - **5 Thẻ trụ cột chi tiết:** Hiển thị điểm từng hạng mục + danh sách các điểm đạt (xanh) và lỗ hổng cần vá (đỏ/vàng) kèm giải thích dễ hiểu cho chủ doanh nghiệp (không chỉ toàn thuật ngữ kỹ thuật).
   - **Khối So sánh Trực diện (Before vs After):**
     - Cột trái (*Web hiện tại*): TTFB thực tế, tỷ lệ ảnh chưa tối ưu, số lỗ hổng SEO/Mobile.
     - Cột phải (*Bản nâng cấp DemoWeb0đ trên Cloudflare Edge*): TTFB mục tiêu `< 150 ms`, ảnh WebP responsive + Edge SSR, đầy đủ Schema & Mobile UX.
   - **2 nút hành động mạnh:**
     - **Xem thử bản nâng cấp mang tên thương hiệu bạn ngay (15s):** mở `/mau/<suggestedPack>?brand=<detectedBrandName>&instant=1`.
     - **Nhận bản thiết kế nâng cấp riêng 0đ trong 24h:** đổ sẵn URL web cũ + danh sách lỗi phát hiện vào `QuickIntakeForm` ở chế độ *Nâng cấp web cũ*.

---

### P2-3: Đo lường Phễu Chuyển đổi (`src/services/analyticsService.ts`)
Bổ sung 4 hàm sự kiện nhẹ (tuyệt đối không gửi SĐT hay email thô vào analytics):
- `trackInstantSandboxCreated(industrySlug: string, hasPhone: boolean)`
- `trackInstantSandboxConvertClick(industrySlug: string, themeId: string)`
- `trackXrayAuditCompleted(score: number, suggestedPack: string)`
- `trackXrayToSandboxClick(suggestedPack: string)`

---

## 3. Tiêu chí nghiệm thu (Acceptance Criteria)

Chạy kiểm tra `npm run lint && npm run build && npm run check:budget && npm run test:unit` và kiểm thử thực tế:

1. **Instant Live Sandbox 15s:**
   - Từ trang chủ, nhập tên thương hiệu + chọn ngành bất kỳ trong 12 ngành -> chuyển sang `/mau/<slug>?brand=...&instant=1` trong `< 1 giây`, hiển thị đúng tên thương hiệu, SĐT (nếu nhập) và màu chủ đạo mới.
   - Mở lại đúng URL đó ở tab ẩn danh -> vẫn giữ nguyên bản cá nhân hóa (chia sẻ được qua Zalo/link).
   - Bấm **"Nâng cấp thành bản Custom 100% (0đ)"** -> tự chuyển về form và điền sẵn tên thương hiệu, SĐT, ngành và phong cách.
   - Kiểm thử bảo mật: truyền `?brand=<script>alert(1)</script>` -> bị sanitize sạch, không chạy script.
2. **Máy X-Quang Website Cũ (`/audit/:id`):**
   - Dán 1 URL công khai hợp lệ -> trả báo cáo điểm `/100`, 5 trụ cột, TTFB thật, và link `/audit/xray-...` mở lại được sau khi reload.
   - Kiểm thử SSRF: gửi `http://127.0.0.1`, `http://169.254.169.254/latest/meta-data/`, `http://localhost:8787` -> bị chặn ngay với HTTP 400/422.
   - Từ trang `/audit/:id`, bấm nút mở bản nâng cấp -> mở đúng `/mau/<suggestedPack>?brand=...&instant=1`.
3. **Ngân sách hiệu năng:**
   - `AuditReportPage` được lazy-load riêng chunk; `npm run check:budget` đạt `PASSED (<= 260 KB gzip)`.
   - Viết thêm unit test trong `tests/unit/` cho `personalizeDemoPack()` và bộ phân tích HTML/SSRF của `websiteXrayEngine.ts`.

---

## 4. Prompt triển khai cho Google AI Studio

Copy toàn bộ đoạn prompt dưới đây kèm file đặc tả này vào Google AI Studio cùng mã nguồn repo `ytuongkh-lamwebapp`:

```text
Bạn là Principal Fullstack TypeScript & Growth Engineer đang thực hiện Bước 3 nâng cấp dự án ytuongkh.duyvo.win (DemoWeb0đ).
Hãy triển khai ĐẦY ĐỦ và CHÍNH XÁC 2 tính năng đột phá chuyển đổi trong file đặc tả Bước 3 đính kèm, tuân thủ nghiêm ngặt:
- 100% Pure-Code & Web Standards (không cần gọi LLM API, không cài thêm npm package, không dùng Node-only API trong src/edge/ và src/worker/).
- Sanitize chặt chẽ mọi query param và giữ nguyên lớp bảo vệ SSRF nghiêm ngặt.
- Lazy-load toàn bộ trang mới để giữ vững Bundle Budget <= 260 KB gzip.

Danh sách công việc:
1. [P2-1] Tạo `src/demoEngine/personalizePack.ts` (sanitize input + `personalizeDemoPack` không mutate pack gốc). Cập nhật `src/demoEngine/DemoRoute.tsx` đọc query params (`brand`, `phone`, `accent`, `city`, `instant=1`), hiển thị Instant Sandbox Sticky Bar (chỉnh nhanh realtime, copy link chia sẻ, CTA đổ sẵn dữ liệu vào form nhận ý tưởng). Tạo `src/components/InstantSandboxBar.tsx` (2 tab: "Thử ngay Demo 15s" & "X-Quang Website Cũ") và gắn gọn vào trang chủ `src/App.tsx`.
2. [P2-2] Tạo `src/edge/websiteXrayEngine.ts` (SSRF-safe HTTPS fetcher, đo TTFB thật, chấm điểm minh bạch 5 trụ cột /100, tự động gợi ý 1 trong 12 DemoPack & trích xuất tên thương hiệu). Thêm `POST /api/xray/analyze` (rate-limit 5 req/phút/IP, lưu báo cáo vào `CORE_CACHE_KV` TTL 14 ngày) và `GET /api/xray/report/:id` trong `src/edge/router.ts`. Bổ sung `"/audit/*"` vào `wrangler.jsonc` (`run_worker_first`) và cấu hình `noindex` + OG title động cho `/audit/*` trong `src/worker/index.ts`. Tạo trang lazy-loaded `src/components/AuditReportPage.tsx` và nối route `/audit/:id` trong `src/App.tsx`.
3. [P2-3] Thêm 4 hàm tracking phễu chuyển đổi (không chứa PII) vào `src/services/analyticsService.ts` và bổ sung unit tests cho `personalizeDemoPack` + `websiteXrayEngine` trong `tests/unit/`.

Sau khi hoàn tất, kiểm tra `tsc --noEmit`, `vitest run` và xác nhận tất cả tiêu chí nghiệm thu của Bước 3.
```
