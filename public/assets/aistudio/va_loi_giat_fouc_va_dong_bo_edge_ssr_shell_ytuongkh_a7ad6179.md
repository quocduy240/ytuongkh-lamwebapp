# Đặc tả Khắc phục Triệt để Lỗi Giật Khung & Chữ Thô (Zero-FOUC Styled Edge SSR Shell) (`ytuongkh.duyvo.win`)

**Dự án:** `ytuongkh.duyvo.win` (DemoWeb0đ) — Repo `quocduy240/ytuongkh-lamwebapp`  
**Hiện tượng:** Khi tải trang lần đầu, màn hình hiển thị toàn chữ thô đen trắng trước, sau đó mới nhấp nháy nhảy sang khung giao diện React chuẩn (CLS cao, cảm giác bất đồng bộ).  
**Mục tiêu:** Mili-giây đầu tiên (First Paint) hiển thị **đúng bộ khung Header + Hero 2 cột + Ảnh Hero + Màu sắc chuẩn**, chuyển tiếp vào React **0ms giật, 0 nhấp nháy**, vẫn giữ 100% nội dung ngữ nghĩa cho Googlebot & AI Search.

---

## 1. Ba nguyên nhân gốc rễ xác định từ mã nguồn

1. **`src/edge/edgeSsrRenderer.ts` xuất HTML trần không có CSS bố cục:**
   - `renderHomeSsrHtml()`, `renderArticleSsrHtml()` và `renderDemoPackSsrHtml()` chỉ xuất `<main data-edge-ssr="...">` với các thẻ `<h1>`, `<ul>`, `<p>` trần không có `class` hay `<style>` khung. Khi trình duyệt vừa nhận HTML trước lúc JS/CSS chạy xong, nó vẽ toàn bộ chữ trần này lên màn hình.
2. **`src/components/HeroSection.tsx` (dòng 294–297) làm chữ bị chớp `opacity: 0` lúc React mount:**
   - Cột ảnh bên phải (dòng 412) đã có `isFirstHeroSlide ? false : ...`, nhưng `<AnimatePresence mode="wait">` ở cột chữ bên trái (dòng 294–297) lại đang đặt `initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}`. Khi React thay thế Edge SSR, toàn bộ tiêu đề và nút CTA bị chớp tắt về trong suốt rồi mới trượt lên.
3. **`index.html` preload cả chunk `firebase` trong critical path:**
   - Vite mặc định tạo `<link rel="modulepreload">` cho cả `vendor-firebase` dù khách vãng lai chưa dùng tới, làm kéo dài nhẹ thời gian chờ `main.tsx` khởi chạy.

---

## 2. Giải pháp Kỹ thuật Chi tiết

### Fix 1: Nhúng Styled Critical Shell vào `src/edge/edgeSsrRenderer.ts` & `src/worker/index.ts`
Không ẩn nội dung SSR bằng `display: none` (tránh bị Google coi là cloaking). Thay vào đó, đồng bộ **giao diện đầu tiên (Above-the-Fold)** giống hệt React:

1. **Tạo hàm `buildEdgeSsrCriticalCss()` trong `src/edge/edgeSsrRenderer.ts` (~1.5 KB minified):**
   - Định nghĩa các class prefix riêng `.essr-*` (tuyệt đối không xung đột với Tailwind) bao gồm:
     - `.essr-header`: thanh header cao `64px`, nền `var(--season-header-bg, rgba(255,255,255,0.94))`, viền dưới mảnh, logo `DemoWeb0đ` + 3 link điều hướng.
     - `.essr-hero`: lưới 2 cột (`grid-template-columns: 1fr` trên mobile, `1.05fr 0.95fr` trên `>= 1024px`), khoảng cách `max-width: 72rem; margin: 0 auto; padding: 2.5rem 1.5rem`.
     - `.essr-h1`: cỡ chữ `clamp(1.75rem, 3.2vw, 2.75rem)`, đậm `800`, màu `#0B192C`, `font-family: "Be Vietnam Pro", system-ui, sans-serif`.
     - `.essr-btn-primary`: nút đỏ `var(--season-accent, #C8102E)`, chữ trắng, bo góc `12px`, `min-height: 44px`.
     - `.essr-hero-stage`: khung ảnh bên phải `aspect-ratio: 16 / 10; border-radius: 16px; overflow: hidden; background: #e2e8f0`.
     - `.essr-section` & `.essr-grid`: phần danh sách 12–30 mẫu ngành & bài viết phía dưới được xếp thành lưới thẻ có nền `#FFFFFF`, viền `#E2E8F0`, bo góc `12px`, padding `14px` (hoàn toàn sạch đẹp như các card thật của website).
     - `.essr-article`: khung trang bài viết căn giữa `max-width: 48rem; margin: 0 auto; padding: 2rem 1rem`, `line-height: 1.75`, ảnh cover bo góc `16px`.
2. **Truyền ảnh Hero LCP vào `renderHomeSsrHtml()`:**
   - Trong `src/worker/index.ts`, đọc nhanh `href` của thẻ `<link rel="preload" as="image">` (hoặc dùng fallback `/og-cover.jpg`) để `renderHomeSsrHtml()` đặt đúng thẻ `<img src="..." class="essr-hero-img" fetchpriority="high" />` vào cột phải `.essr-hero-stage`.
   - Trong `src/worker/index.ts`, khi `ssrBodyHtml` được bơm vào `div#root`, chèn kèm `<style id="edge-ssr-critical">${EDGE_SSR_CRITICAL_CSS}</style>` vào cuối `<head>`.
3. **Dọn sạch `<style id="edge-ssr-critical">` sau khi React mount:**
   - Trong `src/main.tsx`, ngay sau `createRoot(...).render(...)`, gọi `requestAnimationFrame(() => document.getElementById('edge-ssr-critical')?.remove())` để DOM sạch hoàn toàn sau khi Tailwind CSS đã tiếp quản.

### Fix 2: Loại bỏ Nhấp nháy `opacity: 0` ở `src/components/HeroSection.tsx`
- Tại `src/components/HeroSection.tsx` (dòng 294–302):
  - Thêm `initial={false}` lên thẻ `<AnimatePresence initial={false} mode="wait">` ở cả cột chữ bên trái (dòng 294) và cột ảnh bên phải (dòng 409).
  - Ở `m.div` cột chữ (dòng 297), cập nhật:
    ```tsx
    initial={prefersReducedMotion || isFirstHeroSlide ? false : { opacity: 0, y: 10 }}
    ```
  - **Kết quả:** Lần render đầu tiên của React hiển thị slide 0 ở trạng thái `opacity: 1` ngay lập tức, chỉ chạy hiệu ứng trượt nhẹ khi người dùng bấm chuyển sang slide 2, 3.

### Fix 3: Giảm độ trễ khởi động React (`vite.config.ts`)
- Trong `vite.config.ts` (`build`), cấu hình `modulePreload.resolveDependencies` để **loại trừ `vendor-firebase`** khỏi danh sách `<link rel="modulepreload">` tự động trong `dist/index.html` (Firebase vẫn được `src/lib/firebase.ts` tải động khi cần đăng nhập/Admin/submit, không chặn băng thông tải khung React ban đầu).

---

## 3. Tiêu chí Nghiệm thu (Acceptance Criteria)

1. Mở tab ẩn danh, bật DevTools -> Network -> chỉnh tốc độ **Slow 3G** hoặc chặn tạm JS trong DevTools rồi tải `https://ytuongkh.duyvo.win/`:
   - Giao diện hiển thị ngay **Header chuẩn + Hero 2 cột + Tiêu đề lớn + Nút CTA đỏ + Ảnh Hero** và lưới thẻ gọn đẹp bên dưới — **tuyệt đối không còn cảnh trang toàn chữ đen trắng thô**.
2. Bật lại JS bình thường và tải trang `https://ytuongkh.duyvo.win/` và `/bai-viet/...`:
   - Chuyển giao từ HTML ban đầu sang React diễn ra êm mượt, không nhấp nháy `opacity: 0`, Cumulative Layout Shift (CLS) trong Lighthouse **< 0.05**.
3. `dist/index.html` không còn `<link rel="modulepreload">` cho `vendor-firebase-*.js`.
4. `npm run lint`, `npm run test:unit`, `npm run build` và `npm run check:budget` (`<= 260 KB gzip`) đều **PASS**.

---

## 4. Prompt Triển khai cho Google AI Studio

Copy đoạn prompt dưới đây kèm file đặc tả này vào Google AI Studio cùng repo `ytuongkh-lamwebapp`:

```text
Bạn là Principal Web Performance & Frontend Architect đang xử lý triệt để lỗi giật khung / FOUC khi tải trang lần đầu trên ytuongkh.duyvo.win.
Hãy triển khai ĐẦY ĐỦ 3 hạng mục trong file đặc tả đính kèm:

1. [Styled Edge SSR Critical Shell] Trong `src/edge/edgeSsrRenderer.ts`, tạo `EDGE_SSR_CRITICAL_CSS` (~1.5 KB với class prefix `.essr-*` không đụng Tailwind) và cập nhật `renderHomeSsrHtml`, `renderArticleSsrHtml`, `renderDemoPackSsrHtml` sử dụng đúng cấu trúc Header + Hero 2 cột (có ảnh Hero bên phải) + Lưới thẻ card / Khung bài viết căn giữa chuẩn mực giống hệt React. Cập nhật `src/worker/index.ts` chèn `<style id="edge-ssr-critical">` vào `<head>` khi bơm `ssrBodyHtml`. Trong `src/main.tsx`, xóa `#edge-ssr-critical` trong `requestAnimationFrame` sau khi `createRoot` render.
2. [Zero-Flash Hero Mount] Trong `src/components/HeroSection.tsx`, thêm `initial={false}` cho `<AnimatePresence>` ở cột chữ và cột ảnh, đồng thời đặt `initial={prefersReducedMotion || isFirstHeroSlide ? false : { opacity: 0, y: 10 }}` để lần mount đầu tiên hiển thị ngay ở `opacity: 1` không bị chớp.
3. [Tối ưu ModulePreload] Trong `vite.config.ts`, cấu hình `build.modulePreload.resolveDependencies` để bỏ `vendor-firebase` khỏi danh sách `<link rel="modulepreload">` ban đầu trong `dist/index.html` (vẫn giữ dynamic import khi cần).

Sau khi hoàn tất, kiểm tra `tsc --noEmit`, `vitest run`, `npm run build`, `npm run check:budget` và xác nhận không còn lỗi FOUC / CLS.
```
