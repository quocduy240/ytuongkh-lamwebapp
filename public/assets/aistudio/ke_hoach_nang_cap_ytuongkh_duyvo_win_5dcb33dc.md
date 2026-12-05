# Kế hoạch Nâng cấp Chiến lược & Kỹ thuật — `ytuongkh.duyvo.win`

> **Tài liệu thiết kế nâng cấp bám sát kiến trúc thực tế** (`wrangler.jsonc`, `src/edge/router.ts`, `src/worker/index.ts`, D1 18 bảng, Firestore 18 collection và React 19 SPA).
> **Ngày lập:** 05/12/2026

---

## Tóm tắt Điều hành (Executive Summary)

Nền tảng **`ytuongkh.duyvo.win`** đang sở hữu hệ thống backend và vận hành rất hoàn chỉnh: **Cloudflare Edge (`HTMLRewriter`, SEO Engine, Season Engine) + Cloudflare D1 (18 bảng) + Deal Room 1-Link + Refinement Pin-to-Comment + Project CRM 360° + AI Orchestrator**.

Tuy nhiên, phễu chuyển đổi đầu vào (Front-of-Funnel) và một số điểm đấu nối hạ tầng đang tạo ra 4 điểm nghẽn chính:
1. **Hạ tầng Cloudflare đã khởi tạo nhưng chưa mở binding** trong `wrangler.jsonc` (D1, KV, R2); ảnh form vẫn lưu Base64 trong Firestore (nguy cơ chạm trần 1 MiB/document).
2. **Quá tải nhận thức trên Landing Page:** 10 phân khu dồn dập trong 1 trang khiến khách hàng mỏi mắt trước khi kịp tương tác.
3. **"Bức tường Form" ở Bước 1:** Bắt buộc nhập 6 trường thông tin cá nhân/dự án ngay khi khách mới vào, trước khi họ kịp xem dự án thật hoặc trải nghiệm giá trị.
4. **Thiếu neo giá & hiệu ứng "Wow" tức thì:** Chưa công khai khoảng ngân sách tham khảo để lọc khách, và tính năng *AI-Coding / Điền Nhanh 30 Giây* mới dừng ở điền chữ vào form thay vì dựng trước giao diện mini.

Kế hoạch dưới đây chia làm **4 giai đoạn (Giai đoạn 0 → 3)** để giải quyết triệt để các điểm nghẽn trên mà vẫn giữ nguyên nguyên tắc phân tách **Code Thuần (Deterministic)** cho bảo mật/tài chính/SEO và **AI Agent** cho tổng hợp/soạn thảo.

---

## Giai đoạn 0: Mở khóa Hạ tầng Cloudflare Thực tế (Bắt buộc làm trước)

Mục tiêu: Đưa toàn bộ dữ liệu Edge và file tải lên ra khỏi RAM isolate / Base64 Firestore để đảm bảo độ bền và hiệu năng Production.

### 0.1. Kích hoạt D1 & KV trong `wrangler.jsonc`
- Mở binding `CORE_DB` trỏ tới `ytuongkh-lamwebap-db` (`database_id: 14f0a4f6-e619-45c7-a2cc-f5877ac03abb`).
- Mở binding `CORE_CACHE_KV` trỏ tới `ytuongkh-lamwebap-kv` (`id: 36b11cc36f5d4d9a9dee0b00b37a9e52`).
- **Tác động:** Đảm bảo 3 key trọng yếu (`core:v1:public-feed`, `site:season_theme_config:v1`, `site:seo_config:v1`) và 18 bảng D1 đồng bộ toàn cầu, không bị reset khi Worker cold-start.

### 0.2. Đấu nối R2 (`ytuongkh-lamwebap-r2`) thay thế Base64
- Khai báo `r2_buckets` với binding `R2` trong `wrangler.jsonc`.
- Bổ sung 2 endpoint vào `src/edge/router.ts`:
  - `POST /api/upload`:
    - Kiểm tra Turnstile token / rate-limit theo IP.
    - Xác thực magic bytes (`image/jpeg`, `image/png`, `image/webp`) và giới hạn dung lượng (khuyến nghị `<= 2MB`/file).
    - Lưu object vào R2 theo key `intake/<uuid>.jpg` và trả về URL `/api/files/intake/<uuid>.jpg`.
  - `GET /api/files/:key`:
    - Đọc từ `env.R2.get(key)` và trả về kèm header `Cache-Control: public, max-age=31536000, immutable`.
- Cập nhật `src/utils/imageCompressor.ts` & luồng gửi form: giữ nguyên nén ảnh JPEG (`1024px`, chất lượng `0.78`) và trích 2 mã màu thương hiệu bằng Canvas 64×64, nhưng upload nhị phân lên `/api/upload` rồi chỉ lưu mảng URL vào Firestore `submissions`.

---

## Giai đoạn 1: Tái cấu trúc UI/UX & Giảm ma sát chuyển đổi (Frontend)

Mục tiêu: Rút gọn chiều dài cuộn trang ~40%, xây dựng niềm tin trước khi xin thông tin liên hệ và giữ nét thẩm mỹ chuyên nghiệp chuẩn Fullstack/DevOps.

### 1.1. Tái sắp xếp nhịp điệu trang trong `src/App.tsx`
1. **Tinh gọn `HeroSection.tsx`:** Rút từ 5 slide xuống **1 Hero chủ đạo** (hoặc tối đa 3 slide) với thông điệp đinh *"Mô tả ý tưởng — Nhận Demo chạy thật 0đ sau 24–48h"* kèm 2 nút CTA: `Tạo bản nháp 30 giây` (cuộn tới Form) và `Xem dự án thật`.
2. **Đưa Bằng chứng & Giải pháp lên trước Form:** Đặt khối **Dự án đã làm** (`daythemnhantri.com`, `langthangboston.com`, `toankhaisang.app`) và **3 Giải pháp** ngay dưới Hero để khách hàng xác nhận uy tín và đúng nhu cầu trước khi mở Form.
3. **Thu gọn các khối nội dung dài:**
   - Chuyển **4 bài Góc Chuyên Gia** vào `PlaybookDrawer.tsx` (hoặc Modal đọc nhanh theo chủ đề) thay vì trải dài trên Landing Page.
   - Tại `InteractiveShowcaseGallery.tsx`, mặc định chỉ hiển thị 3–6 mẫu tiêu biểu theo tab ngành nghề kèm nút mở rộng toàn bộ 15 mẫu.

### 1.2. Thiết kế lại Form 3 bước theo cơ chế "Mở dần từng lớp" (Progressive Disclosure)
Cập nhật luồng giữa `Step1BasicInfo.tsx` → `Step2ExtendedInfo.tsx` → `Step3ReviewConfirm.tsx`:
- **Bước 1 — Khơi gợi Ý tưởng (0 trường thông tin cá nhân):**
  - Chỉ giữ: *Chọn nhanh 1 chạm* (`Shop`, `Đặt lịch`, `Landing Page`), thanh **Điền Nhanh 30 Giây** (`AiIntakeAutoFillBar`), *`WebsiteTypeVisualSelector`* (Mindmap / Thẻ ảnh) và chọn Ngành nghề.
- **Bước 2 — Tính năng, Ảnh mẫu & Khung ngân sách:**
  - Chọn các module chức năng, upload ảnh mẫu (lên R2) và xem ngay khoảng giá tham khảo.
- **Bước 3 — Xác nhận & Chốt nhận Demo 0đ:**
  - Chuyển cụm `Họ tên`, `Email`, `Kênh liên hệ nhanh` (`Zalo` / `Telegram` / `Messenger` / `WhatsApp`) xuống bước này ngay trên nút `Gửi để nhận Demo 0đ`.
  - Cập nhật migration nhẹ cho `localStorage` (`ytuongkh_duyvo_win_draft_v2`) để không làm hỏng bản nháp cũ của khách.

### 1.3. Kiểm soát Hiệu ứng 4 Mùa (`SeasonThemeContext` & `SeasonalAtmosphereCanvas.tsx`)
- Đổi mặc định `ytuongkh_season_particles_pref_v1` sang **tắt hạt rơi** (hoặc chỉ render `SeasonalAtmosphereCanvas` giới hạn trong vùng `HeroSection` và `Footer`, tự ẩn khi viewport cuộn vào Form và Showcase).
- Giữ nguyên cơ chế Zero-FOUC `data-season` của `HTMLRewriter` (`src/edge/seasonEngine.ts`) để sắc thái màu theo mùa vẫn tinh tế mà không gây phân tán sự tập trung khi đọc Form.

---

## Giai đoạn 2: Tích hợp 4 Tính năng Chuyển đổi Mới (Tận dụng lõi sẵn có)

### 2.1. Live Sandbox "Preview Mini 30 Giây" (Nâng cấp `AiIntakeAutoFillBar`)
- **Backend (`POST /api/ai/intake-autofill` trong `src/edge/router.ts`):** Mở rộng JSON output của `gemini-3.1-flash-lite` thêm object `previewBlueprint`:
  - `brandName`: Tên thương hiệu gợi ý
  - `heroHeadline`: Tiêu đề chính theo ngành
  - `heroSubheadline`: Mô tả giá trị cốt lõi
  - `primaryCta`: Nhãn nút hành động
  - `sections`: Mảng 3–4 khối bố cục gợi ý
- **Frontend:** Kết hợp `previewBlueprint` với 2 mã màu vừa trích từ `imageCompressor.ts` để render ngay một **Mini Interactive Preview Card** (có nút gạt xem Mobile / Desktop) ngay tại Bước 1. Khách hàng nhìn thấy ý tưởng của mình thành hình trong 10 giây trước khi quyết định để lại thông tin.

### 2.2. Công cụ Ước lượng Ngân sách Minh bạch (Tận dụng `src/utils/packageEstimator.ts`)
- Đưa logic tính giá deterministic trong `packageEstimator.ts` ra thành widget tương tác ngay tại **Bước 2** (`Step2ExtendedInfo.tsx`) và khối **3 Giải pháp**.
- Khách tick chọn gói nền tảng (*Landing Page* / *Web Đặt lịch* / *Webapp Quản trị & AI-Coding*) + module cộng thêm (*VietQR*, *POS & VAT TT78*, *Google Sheets Sync*, *Đa ngôn ngữ*) → hiển thị tức thì **khoảng giá tham khảo** và **thời gian triển khai dự kiến**.
- Lưu kết quả ước lượng vào `submissions` để tự động map sang `recommended_package` và `price_vnd` khi Admin khởi tạo `deal_rooms`.

### 2.3. Link Theo dõi Tiến độ Demo 24–48h Công khai (`crm_projects` + `ClientPortalPage`)
- Khi `POST /api/security/prepare-submission` và lưu `submissions` thành công:
  - Tự động tạo bản ghi nháp trong `crm_projects` (`stage: 'received'`) và 1 bản ghi `client_portals` với `portalAccessToken`.
  - Hiển thị ngay đường dẫn theo dõi `/client/<token>` trên `ThankYouView`.
- Trên `ClientPortalPage.tsx`, hiển thị thanh tiến trình **6 giai đoạn** đọc từ `crm_projects.stage` và danh sách `crm_project_events` (chỉ lọc các sự kiện công khai, ẩn ghi chú nội bộ) để khách tự theo dõi tiến độ làm Demo 0đ.

### 2.4. Thanh trượt Before / After cho Giải pháp Nâng cấp Web cũ
- Tận dụng trường `before_after_json` đã có sẵn trong bảng `deal_rooms` (`src/edge/dealRoomDb.ts`).
- Xây dựng component dùng chung `BeforeAfterSlider.tsx` hiển thị ở 2 nơi:
  - Trong thẻ giải pháp **Nâng cấp Website cũ** ở trang chủ (so sánh trực quan giao diện cũ vỡ khung mobile vs giao diện mới tối ưu tốc độ).
  - Bên trong `DealRoomPage.tsx` của từng khách hàng.

---

## Giai đoạn 3: Tự động hóa AI Agent & Đối soát Tài chính (Backend & Cron)

Giữ nguyên nguyên tắc phân tách: **100% code thuần cho bảo mật, SEO kỹ thuật và tài chính**; chỉ giao AI Agent khâu phân loại, tổng hợp và soạn thảo.

### 3.1. Tự động phân loại Lead (`triage_spam` + `brief_analyzer`)
- Ngay sau khi tiếp nhận `submissions`, kích hoạt `src/edge/aiOrchestrator.ts` (tầng Eco `gemini-3.1-flash-lite`, tận dụng `memoryHashCache` SHA-256) để chấm điểm tiềm năng Lead (Tier A/B/C), bóc tách phạm vi từ `referenceLinks` và ghi log vào `crm_project_events`.

### 3.2. Webhook Đối soát VietQR Tự động (Casso / SePay)
- Bổ sung `POST /api/payments/vietqr/webhook` vào `src/edge/router.ts`, xác thực chữ ký HMAC-SHA256 qua `src/edge/crypto.ts`.
- Khớp mã `DVW-...` hoặc `order_code` từ nội dung chuyển khoản → tự động cập nhật `paid_vnd` trong `crm_projects`, trạng thái `deal_rooms` / `core_orders` và ghi sự kiện `deposit` vào `crm_project_events`.

### 3.3. Nhắc lịch & Soạn kịch bản Chăm sóc CRM từ Cron `0 1 * * *`
- Mở rộng `handleScheduledCron()` trong `src/worker/index.ts` để quét các `crm_projects` có `next_care_at <= hôm nay`.
- Dùng `executive_digest` kết hợp `followUpCadence.ts` đọc lịch sử `crm_project_events` và `deal_telemetry_events` (mức độ khách xem Deal Room) để soạn sẵn tin nhắn Zalo/Email cá nhân hóa, gửi thông báo về Telegram/Resend cho Admin duyệt 1-click.

### 3.4. Quản trị `AUTHORIZED_ADMIN_EMAILS` động
- Giữ danh sách email gốc làm bootstrap fallback trong `src/edge/security.ts`, đồng thời ưu tiên đọc quyền Admin từ Firestore `admins/{uid}` kết hợp cache KV để thêm/bớt cộng sự không cần sửa code và redeploy.

---

## Checklist & Lộ trình Triển khai

| Giai đoạn | Hạng mục công việc chính | Tệp / Hạ tầng tác động | Trạng thái |
| :--- | :--- | :--- | :--- |
| **GĐ 0** | Mở binding D1 (`CORE_DB`) & KV (`CORE_CACHE_KV`) | `wrangler.jsonc` | [ ] Chờ thực hiện |
| **GĐ 0** | Gắn R2 (`R2`), tạo `/api/upload`, `/api/files/:key` & cập nhật nén ảnh | `wrangler.jsonc`, `router.ts`, `imageCompressor.ts` | [ ] Chờ thực hiện |
| **GĐ 1** | Tinh gọn Hero, đưa Dự án thật & 3 Giải pháp lên trước Form | `App.tsx`, `HeroSection.tsx`, `PlaybookDrawer.tsx` | [ ] Chờ thực hiện |
| **GĐ 1** | Chuyển Form 3 bước sang Progressive Disclosure (bỏ contact ở Bước 1) | `Step1BasicInfo.tsx`, `Step2ExtendedInfo.tsx`, `Step3ReviewConfirm.tsx` | [ ] Chờ thực hiện |
| **GĐ 1** | Tắt hạt rơi 4 mùa mặc định / giới hạn vùng Hero & Footer | `SeasonalAtmosphereCanvas.tsx`, `seasonEngine.ts` | [ ] Chờ thực hiện |
| **GĐ 2** | Mở rộng `/api/ai/intake-autofill` & dựng Live Mini-Preview Card | `router.ts`, `AiIntakeAutoFillBar` | [ ] Chờ thực hiện |
| **GĐ 2** | Công khai widget Ước lượng giá từ `packageEstimator.ts` | `packageEstimator.ts`, `Step2ExtendedInfo.tsx` | [ ] Chờ thực hiện |
| **GĐ 2** | Sinh link Client Portal theo dõi tiến độ Demo 24–48h ngay khi submit | `projectCrmDb.ts`, `ClientPortalPage.tsx`, `ThankYouView` | [ ] Chờ thực hiện |
| **GĐ 2** | Dựng `BeforeAfterSlider` dùng chung cho Trang chủ & Deal Room | `BeforeAfterSlider.tsx`, `DealRoomPage.tsx` | [ ] Chờ thực hiện |
| **GĐ 3** | Auto-triage Lead, Webhook đối soát VietQR, Cron chăm sóc CRM & Admin động | `aiOrchestrator.ts`, `router.ts`, `worker/index.ts`, `security.ts` | [ ] Chờ thực hiện |
