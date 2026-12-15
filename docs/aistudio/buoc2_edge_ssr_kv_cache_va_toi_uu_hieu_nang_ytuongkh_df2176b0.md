# Đặc tả Nâng cấp Bước 2 — Edge SSR Semantic HTML (`#root`), KV Cache < 30ms & Tối ưu LCP theo Tuyến (`ytuongkh.duyvo.win`)

**Dự án:** `ytuongkh.duyvo.win` (DemoWeb0đ) — Repo `quocduy240/ytuongkh-lamwebapp`  
**Giai đoạn:** Bước 2 / 4 (Chinh phục Google Index, AI Search & Core Web Vitals)  
**Tiền đề:** Đã kiểm chứng `src/main.tsx` sử dụng `createRoot(document.getElementById('root')!).render(...)` (không dùng `hydrateRoot`), cho phép bơm nội dung Semantic HTML trực tiếp vào `<div id="root">` tại Cloudflare Edge mà **không bao giờ gây lỗi hydration mismatch** khi React khởi chạy trên trình duyệt.

---

## 1. Mục tiêu & Bài toán kỹ thuật của Bước 2

| Mã | Hiện trạng đo được trên Production | Hệ quả trực tiếp | Giải pháp Bước 2 |
| :--- | :--- | :--- | :--- |
| **P1-1** | `<body>` của `/`, `/bai-viet/:slug` và `/mau/:slug` hiện chỉ có `<div id="root"></div>` rỗng. | Googlebot và các bot AI đọc trang không thấy nội dung bài viết hay liên kết nội bộ ở byte đầu tiên -> index chậm/yếu. | Bơm Semantic HTML thật (`<main>`, `<article>`, `<h1>`–`<h3>`, `<p>`, `<a href>`) vào `div#root` qua `HTMLRewriter` tại Cloudflare Edge. |
| **P1-2** | `resolveArticleFirstByteSeo` và `resolveDemoPackFirstByteSeo` truy vấn D1 trực tiếp mỗi lượt tải trang (`Server-Timing` đo được `115–679 ms`). | TTFB không ổn định, tốn lượt đọc D1 lặp lại trên cùng bài viết/mẫu ngành. | Cache kết quả SEO + `ssrBodyHtml` vào `CORE_CACHE_KV` (TTL 900s) + tự động xóa cache (invalidate) khi Admin sửa/xóa bài hoặc đổi cấu hình SEO. |
| **P1-3** | `vite.config.ts` chèn `<link rel="preload" as="image" fetchpriority="high">` của ảnh Hero trang chủ vào `dist/index.html` cho **mọi URL**. | Trang `/bai-viet/:slug` và `/mau/:slug` bị lãng phí băng thông ưu tiên cao để tải ảnh Hero trang chủ không hề hiển thị. | Dùng `HTMLRewriter` xóa preload Hero trang chủ khi `pathname !== '/'`, thay bằng preload đúng ảnh cover của bài viết hoặc mẫu ngành. |
| **P1-4** | `Content-Security-Policy` trong `src/edge/security.ts` vẫn giữ `'unsafe-eval'`. | Giảm điểm bảo mật Best Practices & Security Audit dù React 19 + Vite production không cần `eval()`. | Gỡ `'unsafe-eval'` khỏi `script-src` trong `buildSecurityHeaders()`. |

---

## 2. Chi tiết kỹ thuật từng hạng mục

### P1-1: Edge SSR Semantic HTML Injection vào `div#root`
Tạo một module thuần Web Standards mới: **`src/edge/edgeSsrRenderer.ts`** (không dùng thư viện ngoài, có hàm `escapeHtml()` chặt chẽ chống XSS) xuất ra 3 hàm dựng HTML ngữ nghĩa:

1. **`renderHomeSsrHtml(origin, lang, demoPacks, latestPosts)`** (cho tuyến `/`):
   - Dựng `<main data-edge-ssr="home">` chứa:
     - `<h1>` đúng khẩu hiệu chính (*Thiết kế Website & Webapp theo yêu cầu — 0đ có bản Demo chạy thật trong 24–48 giờ*).
     - Đoạn mô tả ngắn 3 giá trị cốt lõi (Nâng cấp web cũ, Dựng webapp mới 100%, Bảo trì DevOps trọn đời trên Cloudflare Edge).
     - Danh sách liên kết `<nav aria-label="Mẫu website theo ngành">` gồm đủ 12 thẻ `<a href="/mau/<slug>">` kèm tên ngành & mô tả ngắn.
     - Danh sách 8–12 bài viết mới nhất `<section>` chứa `<a href="/bai-viet/<slug>">` để bot crawl đi sâu toàn bộ 64+ bài viết ngay từ trang chủ.
2. **`renderArticleSsrHtml(origin, lang, resolvedPost, relatedPosts)`** (cho tuyến `/bai-viet/:slug`):
   - Tận dụng dữ liệu đã giải mã token động từ `resolveCmsPostDynamic(post, ctx)`.
   - Dựng `<main data-edge-ssr="article"><article>`:
     - Breadcrumb chuẩn ngữ nghĩa (`Trang chủ` -> `Bài viết` -> `Tiêu đề`).
     - `<h1>` tiêu đề bài viết, `<time>` ngày xuất bản/cập nhật, tóm tắt (`excerpt`).
     - Ảnh cover `<img src="..." alt="..." width="1200" height="630" loading="eager" />` (nếu có).
     - Nội dung chính của bài viết được chuyển đổi gọn sạch từ Markdown/rich sections sang các thẻ `<h2>`, `<h3>`, `<p>`, `<ul><li>` (loại bỏ toàn bộ script/HTML thô chưa kiểm soát, chỉ giữ văn bản đã escape và cấu trúc tiêu đề/đoạn).
     - Khối **Bài viết liên quan** gồm 3–4 thẻ `<a href="/bai-viet/<slug>">` cùng chuyên mục + CTA `<a href="/">Nhận bản Demo 0đ cho doanh nghiệp của bạn</a>`.
3. **`renderDemoPackSsrHtml(origin, lang, pack)`** (cho tuyến `/mau/:slug`):
   - Dựng `<main data-edge-ssr="demo-pack">` chứa:
     - Breadcrumb (`Trang chủ` -> `Mẫu theo ngành` -> `Tên mẫu`).
     - `<h1>` tiêu đề ngành hàng + mô tả giải pháp chuyển đổi.
     - Ảnh hero mẫu (nếu có), danh sách dịch vụ/sản phẩm mẫu, các khối tính năng tương tác có sẵn (đặt lịch, báo giá, giỏ hàng, FAQ) và câu hỏi thường gặp dạng `<dl>` hoặc `<section>`.
     - Liên kết sang các mẫu ngành liên quan khác (`/mau/...`).

**Tích hợp trong `src/worker/index.ts`:**
- Trong nhánh `HTMLRewriter`, nếu có `ssrBodyHtml` (không rỗng và không phải route riêng tư `/admin`, `/client/*`, `/deal/*`), gắn thêm:
  ```ts
  rewriter = rewriter.on('div#root', {
    element(el) {
      el.setInnerContent(ssrBodyHtml, { html: true });
    },
  });
  ```
- Đặt giới hạn an toàn: `ssrBodyHtml` tối đa ~45 KB UTF-8 để giữ kích thước HTML phản hồi siêu nhẹ, đảm bảo FCP/TTFB cực nhanh.

### P1-2: KV Cache cho Edge SSR + Tự động xóa Cache (Cache Invalidation)
1. **Cấu trúc khóa KV** trên `CORE_CACHE_KV` (TTL mặc định `900` giây = 15 phút):
   - Trang chủ: `edge:ssr:home:<lang>:v1`
   - Bài viết: `edge:ssr:article:<slug>:<lang>:v1`
   - Mẫu ngành: `edge:ssr:demo:<slug>:<lang>:v1`
2. **Luồng đọc trong `src/worker/index.ts` / `src/edge/router.ts`**:
   - Bước 1: Kiểm tra KV trước. Nếu có dữ liệu JSON hợp lệ (`{ seo, ssrBodyHtml, ogType, preloadImageUrl }`), dùng ngay và gán header `X-CF-SSR: kv-hit`.
   - Bước 2: Nếu KV miss, truy vấn D1 / DemoPack, dựng `seo` + `ssrBodyHtml`, gán header `X-CF-SSR: d1-fresh`, và dùng `ctx.waitUntil(kv.put(cacheKey, JSON.stringify(payload), { expirationTtl: 900 }))` để ghi nền không làm chậm phản hồi.
   - Bước 3: Nếu D1 lỗi hoặc không tìm thấy bản ghi, fallback mượt về metadata mặc định và gán `X-CF-SSR: fallback`.
3. **Cache Invalidation chủ động trong `src/edge/router.ts`**:
   - Viết helper `invalidateEdgeSsrCache(env, targets: { home?: boolean; articleSlugs?: string[]; demoSlugs?: string[] })` gọi `Promise.allSettled` xóa đồng thời cả bản `vi` và `en` trong KV (và xóa luôn `site:llms_txt:v1` nếu CMS/DemoPack thay đổi).
   - Gọi helper này trong các route ghi dữ liệu:
     - `POST` / `PUT` / `DELETE /api/core/cms` -> xóa `articleSlugs: [slug]` + `home: true` + `site:llms_txt:v1`.
     - Route lưu/cập nhật DemoPack -> xóa `demoSlugs: [slug]` + `home: true` + `site:llms_txt:v1`.
     - `POST /api/edge/seo-config` -> xóa `home: true`.

### P1-3: Route-Aware Image Preload (Tối ưu LCP đúng trang)
Trong `src/worker/index.ts`:
1. Khi `url.pathname !== '/'`:
   - Dùng `HTMLRewriter` gỡ thẻ preload ảnh Hero trang chủ khỏi `<head>`:
     ```ts
     rewriter = rewriter.on('link[rel="preload"][as="image"]', {
       element(el) {
         el.remove();
       },
     });
     ```
2. Khi `url.pathname` là `/bai-viet/:slug` hoặc `/mau/:slug` và bản ghi đã resolve có `preloadImageUrl` hợp lệ (bắt đầu bằng `/` hoặc `https://`):
   - Trong handler `.on('head', ...)`, chèn đúng 1 thẻ:
     ```html
     <link rel="preload" as="image" href="..." fetchpriority="high" />
     ```
3. Trang chủ `/` vẫn giữ nguyên thẻ preload ảnh Hero WebP responsive (`imagesrcset` 800w / 1376w) từ `vite.config.ts`.

### P1-4: Siết `Content-Security-Policy` bỏ `'unsafe-eval'`
Trong **`src/edge/security.ts`** (`buildSecurityHeaders`, quanh dòng 156):
- Xóa `'unsafe-eval'` khỏi chỉ thị `script-src`:
  ```ts
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://apis.google.com https://accounts.google.com https://www.gstatic.com"
  ```
- Kiểm chứng toàn bộ các trang (Trang chủ, Bài viết, DemoEngine 12 ngành, Admin Portal, Google Sign-In) hoạt động không lỗi console CSP.

---

## 3. Tiêu chí nghiệm thu (Acceptance Criteria)

Chạy kiểm tra local (`npm run lint && npm run build && npm run check:budget && npm run test:unit`) và kiểm chứng trực tiếp trên production sau khi deploy:

1. **Nội dung SSR thực tế trong `<body>` (`curl` không chạy JS):**
   - `curl -sS https://ytuongkh.duyvo.win/` có chứa `data-edge-ssr="home"`, thẻ `<h1>`, và các link `<a href="/mau/...">`, `<a href="/bai-viet/...">` bên trong `<div id="root">`.
   - `curl -sS https://ytuongkh.duyvo.win/bai-viet/tai-sao-web-tai-cham-mat-khach` có chứa `data-edge-ssr="article"`, thẻ `<article>`, `<h1>` đúng tiêu đề bài viết và nội dung văn bản đầy đủ.
   - `curl -sS https://ytuongkh.duyvo.win/mau/nail-spa` có chứa `data-edge-ssr="demo-pack"`, thẻ `<h1>` và mô tả ngành Nail & Spa.
2. **Hiệu năng KV Cache:**
   - Lượt gọi đầu tiên trả header `X-CF-SSR: d1-fresh`, lượt gọi thứ 2 trở đi trả `X-CF-SSR: kv-hit` với `Server-Timing` `cf-seo;dur=<30` (nhanh hơn rõ rệt so với mức 115–679 ms trước đó).
   - Khi Admin sửa tiêu đề 1 bài viết trong CMS và lưu, gọi lại URL bài viết đó nhận ngay nội dung mới (cache đã được invalidate).
3. **Tối ưu LCP theo tuyến:**
   - HTML trả về của `/bai-viet/tai-sao-web-tai-cham-mat-khach` **không còn** chứa `hero_slide_infinite_build_1796448073080` trong `<link rel="preload" as="image">`, thay bằng ảnh cover của chính bài viết đó.
4. **Trải nghiệm React & Bảo mật:**
   - Mở trực tiếp bằng trình duyệt các tuyến `/`, `/bai-viet/...`, `/mau/nail-spa`, `/admin`: React render đầy đủ bình thường, không lỗi Console, không lỗi CSP sau khi bỏ `'unsafe-eval'`.
   - `npm run check:budget` vẫn đạt `PASSED (<= 260 KB gzip)`.

---

## 4. Prompt triển khai cho Google AI Studio

Copy toàn bộ đoạn prompt dưới đây kèm file đặc tả này vào Google AI Studio cùng mã nguồn repo `ytuongkh-lamwebapp`:

```text
Bạn là Principal Cloudflare Workers & Web Performance Engineer đang thực hiện Bước 2 nâng cấp dự án ytuongkh.duyvo.win (DemoWeb0đ).
Hãy triển khai ĐẦY ĐỦ và CHÍNH XÁC 4 hạng mục trong file đặc tả Bước 2 đính kèm, tuân thủ nghiêm ngặt:
- 100% Web Standards tương thích Cloudflare Workers (không cài thêm npm package, không dùng Node-only API trong src/edge/ và src/worker/).
- Escape HTML tuyệt đối an toàn chống XSS khi dựng Semantic HTML.
- Không phá vỡ các tính năng hiện tại, không tăng initial JS bundle vượt ngân sách <= 260 KB gzip.

Danh sách công việc:
1. [P1-1] Tạo mới `src/edge/edgeSsrRenderer.ts` với các hàm `renderHomeSsrHtml`, `renderArticleSsrHtml`, `renderDemoPackSsrHtml` (có escape HTML an toàn, giới hạn dung lượng gọn nhẹ <= 45 KB, đầy đủ semantic tags `<h1>`, `<article>`, breadcrumb và internal links `<a href>`). Tích hợp bơm vào `div#root` qua `HTMLRewriter` trong `src/worker/index.ts` cho các route public `/`, `/bai-viet/:slug`, `/mau/:slug` (tuyệt đối không bơm vào route private `/admin`, `/client/*`, `/deal/*`).
2. [P1-2] Bổ sung lớp KV Cache (`CORE_CACHE_KV`, TTL 900s) cho dữ liệu Edge SEO + `ssrBodyHtml` (keys `edge:ssr:home:<lang>:v1`, `edge:ssr:article:<slug>:<lang>:v1`, `edge:ssr:demo:<slug>:<lang>:v1`), dùng `ctx.waitUntil()` để ghi nền không chặn response, xuất header `X-CF-SSR: kv-hit | d1-fresh | fallback`. Viết helper `invalidateEdgeSsrCache` trong `src/edge/router.ts` và gọi khi tạo/sửa/xóa bài CMS, cập nhật DemoPack hoặc cập nhật SEO Config.
3. [P1-3] Trong `src/worker/index.ts`, khi `url.pathname !== '/'`, dùng `HTMLRewriter` gỡ thẻ `<link rel="preload" as="image">` của ảnh Hero trang chủ; nếu là `/bai-viet/:slug` hoặc `/mau/:slug` có ảnh cover/hero hợp lệ thì chèn `<link rel="preload" as="image" href="..." fetchpriority="high" />` cho đúng ảnh của trang đó.
4. [P1-4] Trong `src/edge/security.ts`, gỡ `'unsafe-eval'` khỏi `script-src` trong `Content-Security-Policy`.

Sau khi hoàn tất, kiểm tra lại `tsc --noEmit`, liệt kê chi tiết các file đã tạo/sửa và xác nhận mọi tiêu chí nghiệm thu của Bước 2.
```
