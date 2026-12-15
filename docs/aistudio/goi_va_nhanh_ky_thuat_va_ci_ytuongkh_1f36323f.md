# Đặc tả Gói Vá Nhanh Kỹ thuật, Dọn Tài nguyên & CI Guard (`ytuongkh.duyvo.win`)

**Dự án:** `ytuongkh.duyvo.win` (DemoWeb0đ) — Repo `quocduy240/ytuongkh-lamwebapp`  
**Mục tiêu:** Xử lý triệt để 5 điểm tồn đọng kỹ thuật vừa phát hiện khi kiểm tra thực tế trên production & mã nguồn trước khi bước sang giai đoạn phát triển tính năng mới (X-Quang 2.0 & Bánh đà Referral).

---

## 1. Danh sách 5 điểm cần vá ngay

| Mã | Vấn đề thực tế phát hiện | Tác động | Cách xử lý chuẩn xác |
| :--- | :--- | :--- | :--- |
| **QW-1** | `matchXrayIndustryPack()` trong `src/edge/websiteXrayEngine.ts` (dòng 453) mặc định `bestSlug = 'nail-spa'` khi không khớp từ khóa. | Quét `ytuongkh.duyvo.win` hoặc web công ty/B2B bị gợi ý mẫu Nail & Spa -> giảm độ tin cậy. | Đổi fallback sang `'ke-toan-luat'` (mẫu Doanh nghiệp/Tư vấn chuẩn mực), thêm cờ `industryMatched: boolean` và hiển thị nhãn trung tính khi `bestScore === 0`. |
| **QW-2** | `src/edge/routes/healthAndSeoRoutes.ts` (dòng 696, 743, 893, 919) fallback `ogImage` về `/og-preview.jpg`, trong khi `public/` chỉ có `/og-cover.jpg`. | Bài viết hoặc mẫu ngành thiếu ảnh riêng sẽ bị lỗi ảnh khi chia sẻ Zalo/Facebook. | Đổi toàn bộ `/og-preview.jpg` trong `healthAndSeoRoutes.ts` thành `/og-cover.jpg`. |
| **QW-3** | `wrangler.jsonc` bật `not_found_handling: "single-page-application"`, nên các đường dẫn asset cũ như `/assets/aistudio/*.md` trả `HTTP 200` (`text/html`) thay vì `404`. | Gây Soft-404 với Googlebot khi crawl lại đường dẫn cũ. | Trong `src/worker/index.ts`, chặn trả `404 Not Found` (`X-Robots-Tag: noindex`) cho các request đi vào `/assets/aistudio/*` hoặc file tĩnh có đuôi `.md`, `.json`, `.map`, `.sql` không tồn tại. |
| **QW-4** | `src/assets/images/` đang chứa 19 file `.jpg` gốc (~12–15 MB) bị `copy-unbundled-src-assets` copy dư thừa vào `dist/src/assets/images/`. | Làm phình dung lượng deploy Cloudflare Workers Assets dù frontend đã dùng `.webp`. | Chuyển 19 file `.jpg` trong `src/assets/images/` sang `docs/raw_images/` (giữ nguyên `.webp` và `public/og-cover.jpg`), cập nhật dòng 337 `FrontendCmsEditorPanel.tsx` sang `.webp`. |
| **QW-5** | `.github/workflows/` mới có `deploy-cloudflare.yml`, chưa có bước kiểm tra chất lượng tự động (CI Gate) cho PR/push; `src/App.tsx` (3.269 dòng) vẫn lớn. | Nguy cơ đẩy nhầm code lỗi TypeScript hoặc vượt Bundle Budget `<= 260 KB gzip`. | Thêm `.github/workflows/ci.yml` chạy `lint`, `test:unit`, `build`, `check:budget`; tách phần định tuyến/intake hook khỏi `App.tsx` (tùy chọn an toàn). |

---

## 2. Chi tiết kỹ thuật từng hạng mục

### QW-1: Sửa Logic Gợi ý Ngành của Máy X-Quang (`src/edge/websiteXrayEngine.ts`)
1. Trong `matchXrayIndustryPack()` (quanh dòng 444–470):
   - Khai báo `let bestSlug: SeedDemoPackSlug = 'ke-toan-luat';` (thay cho `'nail-spa'`).
   - Mở rộng thêm bộ từ khóa nhận diện cho nhóm web công nghệ / thiết kế web / dịch vụ doanh nghiệp (`thiet ke web`, `webapp`, `phan mem`, `agency`, `cong ty`, `giai phap`, `doanh nghiep`, `tu van`, `dich vu`) ánh xạ về `'ke-toan-luat'` hoặc `'edtech-academy'` tùy ngữ cảnh.
   - Bổ sung trường `industryMatched: boolean` vào object trả về (`true` khi `bestScore > 0`, `false` khi `bestScore === 0`).
2. Trong `src/components/AuditReportPage.tsx`:
   - Nếu `report.industryMatched === false`, hiển thị tiêu đề khối gợi ý là *"Giao diện Đề xuất Chuẩn Doanh Nghiệp (Chế độ Tối giản)"* thay vì gán cứng tên ngành cụ thể.

### QW-2: Vá đường dẫn OpenGraph bị thiếu (`src/edge/routes/healthAndSeoRoutes.ts`)
- Tìm tất cả 4 vị trí dùng `/og-preview.jpg` trong `src/edge/routes/healthAndSeoRoutes.ts` (dòng 696, 743, 893, 919) và thay thế hoàn toàn bằng `/og-cover.jpg`.
- Kiểm tra toàn repo (`grep -rn "og-preview" src/`) đảm bảo không còn tham chiếu tới file không tồn tại này.

### QW-3: Ngăn Soft-404 cho các đường dẫn tài liệu/asset cũ (`src/worker/index.ts` & `wrangler.jsonc`)
1. Trong **`wrangler.jsonc`**, bổ sung `"/assets/aistudio/*"` vào `assets.run_worker_first` để Worker chặn được trước khi rơi vào SPA fallback.
2. Trong **`src/worker/index.ts`** (ngay sau nhánh `/robots.txt`, `/sitemap.xml`, `/llms.txt`):
   - Nếu `url.pathname.startsWith('/assets/aistudio/')` hoặc đường dẫn kết thúc bằng `.map` / `.sql` / `.md`: trả ngay `new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow' } })`.

### QW-4: Dọn sạch 19 file `.jpg` dư thừa khỏi `src/assets/images/`
1. Di chuyển toàn bộ 19 file `src/assets/images/*.jpg` sang thư mục lưu trữ `docs/raw_images/` (giữ nguyên 38 file `.webp` và `-800w.webp` trong `src/assets/images/`, giữ nguyên `public/og-cover.jpg`).
2. Trong **`src/components/admin/FrontendCmsEditorPanel.tsx`** (dòng 337):
   - Đổi `image: '/src/assets/images/hero_slide_infinite_build_1796448073080.jpg'` thành `'/src/assets/images/hero_slide_infinite_build_1796448073080.webp'`.
3. Xác nhận `src/utils/responsiveImages.ts` vẫn giữ cơ chế tự động nâng cấp chuỗi `.jpg` cũ lưu trong D1/KV sang `.webp` để không ảnh hưởng dữ liệu cũ.

### QW-5: Thêm GitHub Actions CI Guard (`.github/workflows/ci.yml`) & Tách gọn `src/App.tsx`
1. Tạo mới **`.github/workflows/ci.yml`** chạy trên `push` và `pull_request` vào `main`:
   - Cài đặt dependencies (`npm ci`).
   - Chạy lần lượt:
     1. `npm run lint` (`tsc --noEmit`)
     2. `npm run test:unit` (`vitest run`)
     3. `npm run build`
     4. `npm run check:budget` (bắt buộc `<= 260 KB gzip`)
     5. `npx wrangler deploy --dry-run` (kiểm tra cấu hình Worker không lỗi cú pháp)
2. **Tách gọn `src/App.tsx` (không làm thay đổi hành vi):**
   - Trích xuất phần phân tích URL thành route state ban đầu (`detectRouteFromPathname`) ra file riêng `src/utils/appRouteMatcher.ts` kèm unit test nhỏ, giúp `src/App.tsx` nhẹ hơn và dễ đọc hơn khi nối thêm tính năng mới ở bước sau.

---

## 3. Tiêu chí Nghiệm thu (Acceptance Criteria)

1. `curl -sS -X POST -H "Content-Type: application/json" -d '{"url":"https://ytuongkh.duyvo.win"}' https://ytuongkh.duyvo.win/api/xray/analyze` **không còn** trả `suggestedPack: "nail-spa"`.
2. `curl -sS -o /dev/null -w "%{http_code}" https://ytuongkh.duyvo.win/assets/aistudio/YTUONGKH_AISTUDIO_INTEGRATION_PLAN_8979a585.md` trả về **`404`** (không còn Soft-404 `200`).
3. Thư mục `src/assets/images/` chỉ còn file `.webp` (`0` file `.jpg`), kích thước thư mục giảm từ ~17 MB xuống **< 5 MB**.
4. Toàn bộ `npm run lint`, `npm run test:unit`, `npm run build`, `npm run check:budget` và CI workflow `.github/workflows/ci.yml` chạy **PASS 100%**.

---

## 4. Prompt Triển khai cho Google AI Studio

```text
Bạn là Senior Fullstack & DevOps Engineer đang thực hiện gói Vá Nhanh Kỹ thuật cho dự án ytuongkh.duyvo.win (DemoWeb0đ).
Hãy triển khai ĐẦY ĐỦ 5 hạng mục QW-1 đến QW-5 trong file đặc tả đính kèm, giữ nguyên mọi tính năng hiện có và đảm bảo `npm run lint`, `npm run test:unit`, `npm run build`, `npm run check:budget` đều PASS:

1. [QW-1] Trong `src/edge/websiteXrayEngine.ts`, đổi fallback mặc định của `matchXrayIndustryPack()` từ `'nail-spa'` sang `'ke-toan-luat'`, bổ sung từ khóa nhóm doanh nghiệp/công nghệ/agency và thêm cờ `industryMatched: boolean` vào báo cáo X-Ray; cập nhật `AuditReportPage.tsx` hiển thị nhãn trung tính khi `industryMatched === false`.
2. [QW-2] Trong `src/edge/routes/healthAndSeoRoutes.ts`, thay toàn bộ `/og-preview.jpg` thành `/og-cover.jpg`.
3. [QW-3] Thêm `"/assets/aistudio/*"` vào `run_worker_first` trong `wrangler.jsonc`, và trả `404` (`X-Robots-Tag: noindex, nofollow`) trong `src/worker/index.ts` cho `/assets/aistudio/*` hoặc file `.md`/`.sql`/`.map` không tồn tại.
4. [QW-4] Di chuyển toàn bộ 19 file `.jpg` trong `src/assets/images/` sang `docs/raw_images/` (giữ nguyên các file `.webp` và `public/og-cover.jpg`), cập nhật `src/components/admin/FrontendCmsEditorPanel.tsx` dòng 337 sang `.webp`.
5. [QW-5] Tạo `.github/workflows/ci.yml` chạy `lint`, `test:unit`, `build`, `check:budget` và `wrangler deploy --dry-run`. Tách hàm nhận diện route từ `src/App.tsx` sang `src/utils/appRouteMatcher.ts` để làm gọn `App.tsx` mà không đổi hành vi.

Sau khi hoàn tất, kiểm tra lại toàn bộ unit test và báo cáo kết quả từng hạng mục.
```
