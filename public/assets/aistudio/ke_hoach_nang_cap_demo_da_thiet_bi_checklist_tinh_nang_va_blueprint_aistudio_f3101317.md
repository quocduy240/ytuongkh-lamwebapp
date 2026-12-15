# Kế hoạch Nâng cấp Đột phá: Mẫu Demo Đa Thiết Bị Đẳng Cấp, Checklist Tính Năng Tương Tác & Tự Động Hóa Blueprint `.md` Cho AI Studio (`ytuongkh.duyvo.win`)

**Dự án:** `ytuongkh.duyvo.win` (DemoWeb0đ) — Repo `quocduy240/ytuongkh-lamwebapp`  
**Phạm vi:** Rà soát và nâng cấp trực tiếp trên kiến trúc hiện có (`src/demoEngine/`, `src/components/admin/`, `src/utils/aiStudioDemoBlueprint.ts`, `src/data/mockData.ts`, `src/types/`).  
**Chuẩn kiến trúc mục tiêu:** Clean Architecture + Modular Monolith + Fullstack DevOps trên hạ tầng **Cloudflare (Workers, D1, KV, R2, Turnstile, Cron Triggers)**, tối ưu 100% cho quy trình edit code trong **Google AI Studio**.

---

## 1. Hiện trạng đọc từ Repo & Những khoảng trống cần giải quyết

Qua rà soát toàn bộ mã nguồn hiện tại (`0170a7b`):
1. **`DemoEngine` (`DemoRenderer.tsx`, `DemoRoute.tsx`, 15 blocks):**
   - Đã có 8 block tĩnh + 7 block tương tác lazy-load và 6 theme CSS variables (`--demo-*`).
   - **Khoảng trống:** Khi xem trên smartphone thật hoặc chế độ mobile preview, chưa có **Mobile Thumb-Zone Bottom Bar** (thanh thao tác nhanh dưới đáy màn hình + `safe-area-inset-bottom`), chưa có thanh điều hướng cuộn ngang sticky giữa các phần, Hero/Cards chưa có chiều sâu thị giác (fluid typography, subtle glassmorphism, micro-motion, khung thiết bị thật iPhone/iPad/MacBook khi preview trên desktop).
2. **Trình bày Tính năng cho Khách hàng (`Feature Discovery`):**
   - Khách xem Demo `/mau/:slug` hoặc `/preview/:id` mới chỉ thấy vài block mẫu, **chưa có bảng Checklist Tính năng Phổ biến & Tính năng Nâng cao** để hiểu hết sức mạnh của một webapp thực thụ, và chưa có phần giải thích chi tiết (expandable) giúp khách hiểu *"tính năng này giúp tăng doanh thu / giảm công vận hành thế nào"*.
3. **Cầu nối Admin Checklist -> Plan `.md` cho AI Studio (`AdminSubmissionsTab.tsx`, `AiStudioDemoBlueprintModal.tsx`, `aiStudioDemoBlueprint.ts`):**
   - `aiStudioDemoBlueprint.ts` (2.189 dòng) đã có sẵn bộ sinh `demo-<slug>-aistudio-cloudflare.md` chuẩn Clean Architecture & Cloudflare, và có trường `DomainAdvancedFeature[]`.
   - **Khoảng trống:**
     - `buildDomainAdvancedFeaturesForIndustry()` trong `mockData.ts` mới chỉ phủ vài ngành, chưa có **Master Feature Catalog** tách rõ *Phổ biến (Core)* vs *Nâng cao (Advanced)* kèm đặc tả kỹ thuật ánh xạ xuống D1/KV/R2/Routes.
     - Khi Admin check chọn thêm tính năng nâng cao, phần `### 2.3` trong file `.md` xuất ra hiện chỉ liệt kê tên tính năng dạng văn bản, **chưa tự động sinh ra bảng SQL D1 bổ sung, API route hợp đồng, và Module Clean Architecture tương ứng** để AI Studio code chính xác trong 1 lần chạy.

---

## 2. Kiến trúc Nâng cấp 3 Trụ cột

### Trụ cột 1: Nâng cấp Thẩm mỹ & Responsive Đa Thiết Bị cho Toàn bộ Mẫu Demo (`src/demoEngine/`)

#### A. Chuẩn hóa Responsive Thực thụ + Khung Thiết Bị Thật
1. **CSS Responsive + Container-aware trong `DemoRenderer.tsx` & tất cả 15 `blocks/`:**
   - Thay thế các kích thước cứng bằng **Fluid Typography** (`clamp(...)` cho `h1`, `h2`, số liệu KPI) và **CSS Grid auto-fit** (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`), đảm bảo không bao giờ tràn ngang (`overflow-x-hidden`), nút bấm trên mobile đạt chuẩn chạm tối thiểu **`44×44px`**.
   - Hỗ trợ **Safe Area** cho iPhone/Android màn hình tràn viền (`pb-[max(0.75rem,env(safe-area-inset-bottom))]`).
2. **Device Frame Simulator cao cấp trong `DemoRoute.tsx` (khi xem trên Desktop):**
   - Khi người dùng bấm chuyển `Mobile (390px)` / `Tablet (768px)` / `Desktop` trên thanh công cụ:
     - Ở chế độ `Mobile`: bọc `DemoRenderer` trong khung **Smartphone Bezel** tinh tế (có tai thỏ/Dynamic Island, thanh trạng thái, bo góc `rounded-[40px]`, viền kim loại mảnh) kèm nút xoay ngang/dọc hoặc cuộn mượt độc lập.
     - Ở chế độ `Tablet`: khung **iPad Pro** cân đối.
     - Ở chế độ `Desktop`: toàn màn hình sắc nét, không bị bó hẹp.
3. **Thanh Điều hướng Cuộn Ngang Sticky & Mobile Thumb-Zone Bottom Bar:**
   - **Sticky Section Pill Bar** dưới Header của Demo: trên mobile vuốt ngang mượt (`overflow-x-auto no-scrollbar snap-x`) giúp khách nhảy nhanh tới *Dịch vụ · Bảng giá · Đặt lịch · Tính năng · Hỏi đáp · Liên hệ*.
   - **Mobile Bottom Action Dock** (chỉ hiện trên màn hình `< 768px` hoặc chế độ preview `mobile`): thanh nổi cố định ở đáy ngón tay cái gồm 3 nút hành động đúng ngữ cảnh ngành (*Gọi/Zalo · Đặt lịch / Giỏ hàng · Bảng tính năng*).

#### B. Nâng tầm Thẩm mỹ & Chiều sâu Thị giác (`themes.ts` & `HeroBlock.tsx` / `ServicesBlock.tsx`)
- Bổ sung vào `DemoTheme` (`src/types/demoEngine.ts`) các token thị giác hiện đại: `glassSurface`, `heroGradient`, `cardElevation`, `badgeBg`.
- Nâng cấp **`HeroBlock.tsx`**: hỗ trợ 3 biến thể cuốn hút (`split_editorial`, `immersive_glass`, `bento_showcase`), có huy hiệu tin cậy nổi (`Floating Trust Pill` trên ảnh hero), hiệu ứng hover tinh tế (`transition-transform duration-300`), và hỗ trợ ảnh tỷ lệ chuẩn `aspect-[4/3]` / `aspect-[16/10]` chống nhảy khung (CLS = 0).

---

### Trụ cột 2: Block "Checklist Tính năng Phổ biến & Nâng cao" Tương tác ngay trên Demo

#### A. Kho Dữ liệu Tính năng Chuẩn hóa — `src/data/demoFeatureCatalog.ts`
Tạo module catalog tập trung (tương thích 100% với `DomainAdvancedFeature` trong `src/types/ideaForm.ts`), chia rõ **2 tầng**:

1. **Nhóm Phổ biến (Tiêu chuẩn — Đã có sẵn trên mọi bản DemoWeb0đ):**
   - *Giao diện Mobile-First & Đa thiết bị chuẩn 60fps*
   - *SEO First-Byte (Edge HTMLRewriter, Sitemap XML, Schema JSON-LD, `/llms.txt`)*
   - *Bảo mật Cloudflare Đa lớp (HTTPS, Anti-Spam Turnstile, Chống cào AI Scraper)*
   - *Kết nối Zalo / Hotline / Google Maps 1 chạm*
   - *Trang Quản trị CMS cơ bản trên Cloudflare D1*

2. **Nhóm Nâng cao Đột phá (Khách & Admin có thể tích chọn bổ sung):**
   Mỗi tính năng nâng cao trong catalog mang đủ metadata **Kinh doanh + Kỹ thuật Clean Architecture**:
   ```ts
   export interface BlueprintFeatureSpec extends DomainAdvancedFeature {
     tier: 'popular' | 'advanced';
     group: 'conversion' | 'operations' | 'retention' | 'cloudflare_infra';
     shortDescVi: string;       // Mô tả 1 dòng hiển thị trên checklist
     detailExplainVi: string;   // Giải thích chi tiết khi khách bấm mở rộng
     userFlowExampleVi: string; // Ví dụ luồng chạy thực tế (VD: Khách đặt -> D1 lưu -> Zalo báo)
     // Metadata tự động bơm vào file .md cho AI Studio:
     cleanArchModule: string;   // VD: 'modules/booking'
     d1TablesSql?: string;      // DDL SQL bảng D1 cần tạo thêm
     apiEndpoints?: string[];   // VD: ['GET /api/booking/slots', 'POST /api/booking/create']
     cfBindings?: Array<'D1' | 'KV' | 'R2' | 'CRON' | 'TURNSTILE'>;
   }
   ```
   Các nhóm tính năng nâng cao tiêu biểu (có cả bộ chung và bộ riêng theo ngành):
   - *Đặt lịch chọn KTV/Bác sĩ theo khung giờ thực (D1 + KV Lock chống trùng lịch)*
   - *Giỏ hàng & Thanh toán VietQR Động đối soát mã đơn (D1 Orders + QR)*
   - *CRM Mini & Tích điểm thành viên theo SĐT (D1 Loyalty + Cron nhắc lịch)*
   - *Cổng Khách hàng / Tra cứu Bảo hành / Tiến độ (Client Portal + Token)*
   - *Tính Dự toán / Báo giá Tự động nhiều bước (Interactive Estimator -> CRM Lead)*
   - *Thư viện Media WebP Watermark lưu trên Cloudflare R2 (R2 Upload + Presigned/Edge Cache)*
   - *Đa ngôn ngữ Việt – Anh động & Edge Geo-Routing (KV + i18n)*
   - *Cảnh báo Đơn hàng / Lịch hẹn tức thì về Telegram / Zalo OA Webhook*

#### B. Component Giao diện trên Demo — `src/demoEngine/blocks/FeatureChecklistBlock.tsx`
- Nhúng tự động ở cuối mỗi bản Demo trong `DemoRenderer.tsx` (hoặc điều khiển bật/tắt qua prop).
- **Trải nghiệm người dùng (Accordion + Interactive Selection):**
  - Chia 2 tab hoặc 2 cột rõ ràng: **Tính năng Phổ biến (Tiêu chuẩn)** và **Tính năng Nâng cao Mở rộng**.
  - Mỗi dòng là 1 thẻ checklist gọn đẹp:
    - Bên trái: Dấu check xanh (với mục Phổ biến) hoặc **ô Checkbox tương tác** (với mục Nâng cao để khách tự tích chọn nếu muốn thêm vào web của mình).
    - Ở giữa: Tên tính năng + Tag nhóm (`Tăng chốt đơn`, `Tự động hóa`, `Cloudflare Edge`) + 1 dòng tóm tắt ngắn.
    - Bên phải: Nút **"Xem chi tiết"** (`ChevronDown`) — **khi khách bấm vào sẽ mở rộng mượt mà (Accordion)** phần giải thích:
      1. *Lợi ích thực tế cho chủ doanh nghiệp* (`businessImpact`)
      2. *Cách tính năng hoạt động* (`detailExplainVi` & `userFlowExampleVi`)
      3. *Hạ tầng Cloudflare sử dụng* (hiển thị badge nhỏ: `D1 Database`, `KV Cache`, `R2 Storage`, `Workers Cron`).
- **Đồng bộ lựa chọn của khách:**
  - Các tính năng nâng cao mà khách đã tick chọn trên Demo được lưu vào state của `DemoRoute` và tự động gửi kèm khi khách bấm **"Nhận báo giá & Dựng bản chính thức (0đ)"**, hiển thị sẵn trong hồ sơ khách trên Admin!

---

### Trụ cột 3: Admin Checklist Builder -> Tự Động Hóa Plan `.md` Chuẩn Fullstack Clean Architecture cho AI Studio

#### A. Nâng cấp Giao diện Chọn Tính năng ở Admin (`AdminSubmissionsTab.tsx` & `AiStudioDemoBlueprintModal.tsx`)
- Thay thế danh sách `domainFeaturesDraft` đơn giản hiện tại bằng **Admin Advanced Feature Matrix**:
  - Hiển thị rõ những tính năng **Khách đã tự tick trên Demo** (gắn nhãn *"Khách yêu cầu"*).
  - Cho phép Admin **check chọn thêm** bất kỳ tính năng nâng cao nào từ `demoFeatureCatalog.ts` (lọc theo 4 nhóm: *Conversion, Operations, Retention, Cloudflare Infra*), hoặc **thêm 1 tính năng tùy biến (Custom Feature)** với tên + mô tả ngắn.
  - Tự động hiển thị bản xem trước **Cloudflare Bindings & D1 Tables** sẽ được sinh ra theo các tính năng vừa check.

#### B. Nâng cấp Trình Sinh Plan `.md` — `src/utils/aiStudioDemoBlueprint.ts`
Mở rộng `generateAiStudioDemoBlueprint()` (giữ nguyên toàn bộ 6-Pillar QA & Cloudflare Blueprint hiện có) để **tự động biên dịch các tính năng đã check** thành đặc tả kiến trúc chuẩn mực để Google AI Studio đọc là code đúng ngay:

1. **Tự động sinh Sơ đồ Modular Monolith + Clean Architecture theo đúng các tính năng đã chọn:**
   ```text
   src/
     modules/
       <từng module ứng với tính năng Admin đã check, VD: booking/, orders-vietqr/, loyalty/, r2-media/>
         domain/         # Pure TypeScript entities, business rules, validators (0 dependency)
         application/    # Use-cases (CreateBookingUseCase, CalculateQuoteUseCase...)
         infrastructure/ # D1Repository, KVLockAdapter, R2StorageAdapter
         presentation/   # React components & API route handlers
     shared/
       edge/             # Error handler, Turnstile guard, Rate limiter, CORS
       ui/               # Responsive shell, Mobile Bottom Bar, Design tokens
   ```
   - Kèm **Quy tắc phụ thuộc (Dependency Rule)**: `presentation` -> `application` -> `domain` <- `infrastructure`. Cấm tuyệt đối import chéo giữa `modules/*` hoặc gọi trực tiếp DB trong React component.

2. **Tự động hợp nhất Schema SQL D1 (`migrations/0001_init.sql`):**
   - Thu thập toàn bộ `d1TablesSql` từ các tính năng được Admin check (ví dụ: có check Đặt lịch -> tự sinh `CREATE TABLE IF NOT EXISTS bookings (...)`; có check Giỏ hàng VietQR -> tự sinh `CREATE TABLE IF NOT EXISTS orders (...)`; có check Tích điểm -> tự sinh `CREATE TABLE IF NOT EXISTS loyalty_members (...)`) và ghép thành một file `migrations/0001_init.sql` hoàn chỉnh, có `CREATE INDEX` đầy đủ và cơ chế `ensureSchema()` tự chạy an toàn khi khởi động Worker.

3. **Tự động sinh Hợp đồng API & Bindings Cloudflare (`wrangler.jsonc` + `src/worker/env.ts`):**
   - Liệt kê chính xác danh sách `apiEndpoints` cần triển khai cho các tính năng đã check.
   - Tự động cấu hình `wrangler.jsonc` tương ứng (`d1_databases`, `kv_namespaces`, `r2_buckets` chỉ bật khi có tính năng dùng R2, `triggers.crons` chỉ bật khi có tính năng nhắc lịch/Cron).

4. **Tự động sinh Checklist DevOps & Mobile Responsive Verification cuối file `.md`:**
   - Bắt buộc AI Studio khi build xong phải kiểm chứng đủ:
     - Responsive 320px / 390px (iPhone) / 768px (Tablet) / 1280px (Desktop) không vỡ khung, không tràn ngang.
     - `tsc --noEmit` PASS, `npm run build` PASS, `npx wrangler deploy --dry-run` PASS.
     - Mọi endpoint D1/KV/R2 có fallback an toàn nếu chưa bind resource ở môi trường dev.

---

## 3. Lộ trình Triển khai (Chia 2 Pha Gọn gàng để Edit trong AI Studio)

| Pha | Phạm vi thực hiện | File chính tác động |
| :--- | :--- | :--- |
| **Pha 1: Nâng cấp UI Demo Đa thiết bị & Feature Checklist cho Khách** | Nâng cấp responsive + Device Frame Simulator + Mobile Thumb-Zone Dock; xây `demoFeatureCatalog.ts` & `FeatureChecklistBlock.tsx` (có Accordion giải thích chi tiết & checkbox gửi kèm nhu cầu). | `src/types/demoEngine.ts`, `src/demoEngine/themes.ts`, `src/demoEngine/DemoRenderer.tsx`, `src/demoEngine/DemoRoute.tsx`, `src/demoEngine/blocks/HeroBlock.tsx`, `src/data/demoFeatureCatalog.ts`, `src/demoEngine/blocks/FeatureChecklistBlock.tsx` |
| **Pha 2: Nâng cấp Admin Feature Matrix & Auto-Blueprint `.md` Chuẩn Clean Architecture** | Nâng cấp UI check chọn tính năng ở Admin; nâng cấp `aiStudioDemoBlueprint.ts` tự động tổng hợp cây thư mục Modular Monolith, SQL `migrations/0001_init.sql`, Cloudflare bindings & API routes theo đúng checklist đã chọn. | `src/data/mockData.ts`, `src/components/admin/AdminSubmissionsTab.tsx`, `src/components/admin/AiStudioDemoBlueprintModal.tsx`, `src/utils/aiStudioDemoBlueprint.ts`, `tests/unit/aiStudioBlueprintFeatures.test.ts` |

---

## 4. Tiêu chí Nghiệm thu (Acceptance Criteria)

1. **Đa thiết bị & Responsive Demo:**
   - Mở `/mau/nail-spa` (hoặc bất kỳ mẫu nào) trên màn hình `375px` / `390px`: không có thanh cuộn ngang (`scrollWidth <= clientWidth`), nút bấm `>= 44px`, hiển thị **Mobile Bottom Action Dock** ở đáy màn hình, cuộn mượt qua thanh Sticky Section Pills.
   - Trên Desktop, bấm chuyển chế độ `Mobile` hiển thị khung Smartphone Bezel trực quan.
2. **Checklist Tính năng Tương tác:**
   - Trên Demo hiển thị rõ 2 nhóm *Tính năng Phổ biến* và *Tính năng Nâng cao*.
   - Bấm vào bất kỳ tính năng nào -> mở rộng phần chú thích chi tiết (*Lợi ích kinh doanh + Luồng chạy + Hạ tầng Cloudflare*).
   - Tick chọn 2 tính năng nâng cao trên Demo -> bấm gửi yêu cầu -> dữ liệu 2 tính năng đó xuất hiện sẵn ở trạng thái đã chọn trong hồ sơ Admin.
3. **Admin -> Plan `.md` cho AI Studio:**
   - Trong `AdminSubmissionsTab` / `AiStudioDemoBlueprintModal`, Admin check thêm 2 tính năng nâng cao (ví dụ *Đặt lịch theo khung giờ* và *Giỏ hàng VietQR*).
   - File `.md` xuất ra **bắt buộc** chứa:
     - Cây thư mục **Modular Monolith + Clean Architecture** có đúng các module tương ứng 2 tính năng vừa check.
     - Đoạn SQL `migrations/0001_init.sql` chứa đúng các bảng `CREATE TABLE` phục vụ 2 tính năng đó.
     - File `wrangler.jsonc` và danh sách API endpoint khớp 100% với cấu hình Cloudflare Workers (D1/KV/R2).
4. **Quality Gates:**
   - `npm run lint`, `npm run test:unit`, `npm run build` và `npm run check:budget` (`<= 260 KB gzip`) đều **PASS**.

---

## 5. Prompt Triển khai cho Google AI Studio

Copy lần lượt từng prompt bên dưới kèm file kế hoạch này vào Google AI Studio để chỉnh sửa mã nguồn chính xác:

### Prompt Pha 1 (Demo Đa thiết bị + Checklist Tính năng Tương tác)
```text
Bạn là Principal UI/UX & Frontend Architect đang nâng cấp hệ thống DemoEngine của dự án ytuongkh.duyvo.win.
Hãy đọc kỹ Phần 2 (Trụ cột 1 & Trụ cột 2) trong file kế hoạch đính kèm và triển khai ĐẦY ĐỦ:

1. Tạo `src/data/demoFeatureCatalog.ts` định nghĩa `BlueprintFeatureSpec` (kế thừa `DomainAdvancedFeature`) với đầy đủ danh sách Tính năng Phổ biến (Core) và Tính năng Nâng cao (chia 4 nhóm: conversion, operations, retention, cloudflare_infra), mỗi mục đều có `shortDescVi`, `detailExplainVi`, `userFlowExampleVi`, `cleanArchModule`, `d1TablesSql`, `apiEndpoints`, `cfBindings`.
2. Tạo `src/demoEngine/blocks/FeatureChecklistBlock.tsx` (lazy-load hoặc nhẹ < 8KB): trình bày 2 nhóm Phổ biến & Nâng cao dạng checklist, có nút mở rộng (Accordion) hiển thị giải thích chi tiết & badge hạ tầng Cloudflare (D1/KV/R2), và cho phép khách tick chọn tính năng nâng cao mong muốn để truyền lên `DemoRoute`.
3. Nâng cấp `src/demoEngine/DemoRenderer.tsx`, `src/demoEngine/DemoRoute.tsx`, `src/demoEngine/themes.ts` và `src/demoEngine/blocks/HeroBlock.tsx`:
   - Bổ sung khung Smartphone Bezel / Tablet Frame khi preview trên Desktop.
   - Bổ sung Sticky Section Pill Bar (vuốt ngang mượt trên mobile) và Mobile Thumb-Zone Bottom Action Dock (hỗ trợ `env(safe-area-inset-bottom)`).
   - Chuẩn hóa fluid typography, chống tràn ngang trên màn hình 320px–390px và nâng cấp thẩm mỹ HeroBlock.
   - Nối danh sách tính năng khách đã tick trên `FeatureChecklistBlock` vào payload `onUsePack` để chuyển về form nhận báo giá.

Sau khi sửa xong, chạy `tsc --noEmit`, `npm run build`, `npm run check:budget` (đảm bảo <= 260 KB gzip) và báo cáo chi tiết.
```

### Prompt Pha 2 (Admin Feature Checklist + Tự động hóa Plan `.md` Clean Architecture & Cloudflare DevOps)
```text
Bạn là Principal Fullstack Architect (Clean Architecture, Modular Monolith & Cloudflare DevOps) đang hoàn thiện Pha 2 cho dự án ytuongkh.duyvo.win.
Hãy đọc kỹ Trụ cột 3 trong file kế hoạch đính kèm và triển khai ĐẦY ĐỦ:

1. Cập nhật `src/data/mockData.ts` (`buildDomainAdvancedFeaturesForIndustry`) để tích hợp/đồng bộ với `src/data/demoFeatureCatalog.ts`.
2. Nâng cấp `src/components/admin/AdminSubmissionsTab.tsx` và `src/components/admin/AiStudioDemoBlueprintModal.tsx`:
   - Hiển thị rõ các tính năng khách đã tick từ Demo và toàn bộ danh mục tính năng nâng cao từ `demoFeatureCatalog.ts` theo 4 nhóm để Admin check chọn thêm (hoặc tự thêm custom feature).
   - Hiển thị preview nhanh các Cloudflare Bindings (D1, KV, R2, Cron) và bảng SQL sẽ được sinh ra theo lựa chọn hiện tại.
3. Nâng cấp `src/utils/aiStudioDemoBlueprint.ts` (`generateAiStudioDemoBlueprint`):
   - Tự động ánh xạ danh sách `domainFeatures` đã chọn thành:
     a) Cấu trúc thư mục **Modular Monolith + Clean Architecture** (`src/modules/<feature-module>/{domain,application,infrastructure,presentation}`) với Dependency Rule nghiêm ngặt.
     b) Script `migrations/0001_init.sql` tự động ghép đủ `CREATE TABLE` & `CREATE INDEX` cho đúng các tính năng đã check.
     c) Cấu hình `wrangler.jsonc`, `src/worker/env.ts` và danh sách API endpoint hợp đồng khớp với các tính năng đã check.
     d) Checklist kiểm thử Responsive đa thiết bị (320px/390px/768px/1280px) và DevOps Cloudflare Workers trong phần nghiệm thu của file `.md`.
4. Viết unit test `tests/unit/aiStudioBlueprintFeatures.test.ts` kiểm chứng rằng khi check chọn các tính năng nâng cao khác nhau, file `.md` xuất ra chứa đúng SQL tables, Clean Architecture modules và Cloudflare bindings tương ứng.

Sau khi hoàn tất, chạy `tsc --noEmit`, `vitest run`, `npm run build`, `npm run check:budget` và báo cáo kết quả.
```
