# Đặc tả Nâng cấp: Mở rộng Kho 30 Mẫu Web Demo (30 Ngành × 10 Phong cách) & Tối ưu Tỷ lệ Chốt Gói (`ytuongkh.duyvo.win`)

**Dự án:** `ytuongkh.duyvo.win` (DemoWeb0đ) — Repo `quocduy240/ytuongkh-lamwebapp`  
**Mục tiêu kép:**
1. **Mở rộng quy mô Demo từ 12 lên 30 Ngành hàng chuẩn Việt Nam** (300+ tổ hợp giao diện khi kết hợp 10 `DemoTheme`), vẫn giữ nguyên `<= 260 KB gzip` nhờ cơ chế lazy dynamic `import()` từng JSON pack.
2. **Tối ưu Tỷ lệ Chốt Gói (Conversion & Closing Rate):** Thêm cơ chế **Co-Edit trực tiếp trên Demo**, nâng cấp **Bảng giá dẫn hướng theo mục tiêu**, kích hoạt **Ưu đãi giữ suất & Deal Room chốt nhanh**, và nối **Golden Moment Radar (`followUpCadence.ts`)** bắn kịch bản chốt Zalo về Telegram đúng lúc khách đang phân vân.

---

## Phần 1: Mở rộng lên 30 Mẫu Web Demo Ngành Hàng (`src/data/demoPacks/`)

### 1.1. Danh sách 18 Ngành hàng mới (cộng 12 ngành cũ = 30 ngành)

| Nhóm danh mục | 12 Ngành đã có | 18 Ngành bổ sung mới | Tính năng tương tác nổi bật trên Demo |
| :--- | :--- | :--- | :--- |
| **1. Làm đẹp & Y tế** | `nail-spa`, `medical-clinic`, `nha-khoa` | `salon-toc-barber`, `nha-thuoc-tpcn`, `thu-y-petshop` | Chọn thợ/bác sĩ, đặt lịch khung giờ, giỏ hàng dược phẩm/pet |
| **2. Ẩm thực F&B** | `cafe-fnb`, `nong-san-thuc-duong`, `organic-store` | `nha-hang-lau-nuong`, `tiem-banh-kem`, `hoa-tuoi-qua-tang` | QR Menu tại bàn, đặt bàn, đặt bánh theo size/giờ giao, giỏ hàng |
| **3. Bán lẻ & Thời trang** | — | `thoi-trang-localbrand`, `my-pham-skincare`, `vat-lieu-xay-dung` | Lọc theo size/loại da/mẫu mã, giỏ hàng, tính báo giá theo m² |
| **4. Bất động sản & Du lịch** | `tiec-cuoi-su-kien` | `bat-dong-san`, `khach-san-homestay`, `du-lich-tour` | Lọc căn hộ, tính lãi vay trả góp (`Estimator`), lịch phòng/tour |
| **5. Dịch vụ & Kỹ thuật** | `garage-oto`, `noi-that-xay-dung` | `dien-lanh-sua-chua`, `van-tai-logistics`, `in-an-bao-bi`, `studio-chup-anh` | Đặt thợ theo quận, tính cước km/tải trọng, báo giá số lượng in |
| **6. Giáo dục & Doanh nghiệp B2B** | `edtech-academy`, `gym-yoga`, `ke-toan-luat` | `trung-tam-ngoai-ngu`, `cong-ty-phan-mem-saas` | Đăng ký test trình độ, bảng giá SaaS tháng/năm, đặt lịch Demo B2B |

### 1.2. Kiến trúc Mở rộng An toàn (Không tăng Bundle Đầu & Không trùng lặp)
1. **Thêm 4 Theme mới vào `src/demoEngine/themes.ts`** (nâng từ 6 lên 10 phong cách):
   - `real_estate_gold` (Vàng kim + Xanh than sang trọng — BĐS, Khách sạn, Nội thất)
   - `ocean_resort` (Xanh ngọc + Cát ấm — Du lịch, Homestay, Nha khoa, Spa)
   - `streetwear_bold` (Tương phản mạnh + Nét đậm — Thời trang, Gym, Barber, Auto)
   - `tech_dark_pro` (Nền tối công nghệ + Xanh điện tử — SaaS, Agency, Phần mềm)
2. **Tạo 18 file JSON Pack trong `src/data/demoPacks/<slug>.json`**:
   - Tuân thủ nghiêm ngặt schema `DemoIndustryPack` (đã có `validateIndustryPack()` kiểm tra).
   - Mỗi pack phải có đủ: `industry`, `brandName`, `tagline`, `categoryGroup` (1 trong 6 nhóm trên để lọc), `recommendedThemes`, `seo`, và tối thiểu 6–8 blocks tương tác (`hero`, `services`/`product_grid`, `estimator`/`booking`/`qr_menu`, `stats`, `testimonials`, `faq`, `contact`).
   - Ảnh minh họa dùng `DemoSafeImage` trỏ tới ảnh WebP có sẵn trong `/assets/demo/` hoặc SVG fallback sắc nét theo ngành (không tạo hàng chục ảnh nặng làm phình repo).
3. **Cập nhật `src/data/demoPacks/index.ts`:**
   - Thêm đủ 18 slug mới vào `SEED_DEMO_PACK_SLUGS`, `SLUG_ALIAS_MAP` và `SEED_PACK_LOADERS` (dùng dynamic `() => import('./<slug>.json')` để Vite tách chunk riêng cho từng mẫu).
4. **Cập nhật các bộ nhận diện & SEO đồng bộ theo 30 ngành:**
   - `src/demoEngine/matchPack.ts` & `src/edge/websiteXrayEngine.ts` & `src/utils/naturalBriefParser.ts`: bổ sung bộ từ khóa cho đủ 18 ngành mới (đặc biệt tách rõ `cong-ty-phan-mem-saas` để các web công nghệ/agency được nhận diện chuẩn).
   - `src/edge/seoEngine.ts` (`buildSitemapXml`) & `serveDynamicLlmsTxt`: tự động xuất toàn bộ 30 URL `/mau/<slug>` lên `sitemap.xml` và `/llms.txt`.
5. **Nâng cấp UI Chọn Mẫu (`InteractiveShowcaseGallery.tsx` & `InstantSandboxBar.tsx`):**
   - Thêm **6 Tab lọc theo Nhóm ngành** + **Ô tìm kiếm nhanh theo tên ngành** (ví dụ gõ *"bất động sản"*, *"bánh"*, *"thú y"*) để khách không bị ngợp giữa 30 mẫu.

---

## Phần 2: Tối ưu Tỷ lệ Chốt Gói (Conversion & Closing Upgrades)

### 2.1. "Co-Edit Inline" ngay trên Bản Demo (`/preview/:demoId` & `/mau/:slug`)
Biến khách hàng từ người "xem bị động" thành người "tự tay thiết kế nháp" (tăng tâm lý sở hữu trước khi báo giá):
1. Trong **`src/demoEngine/DemoRoute.tsx`** và **`src/demoEngine/blocks/HeroBlock.tsx`**:
   - Thêm nút gạt **"Chỉnh chữ & màu trực tiếp"** trên thanh Sticky Bar của Demo.
   - Khi bật chế độ Co-Edit:
     - Cho phép khách click sửa trực tiếp **Tên thương hiệu**, **Tiêu đề Hero**, **Phụ đề**, **Số Hotline/Zalo** và **Màu chủ đạo** ngay trên giao diện Demo thật.
     - Tự động lưu bản chỉnh sửa vào `localStorage` + đồng bộ lên URL/KV (`POST /api/demo/custom/save-draft`) kèm nút **"Chốt cấu hình này & Nhận báo giá 0đ"**.
   - Khi khách bấm chốt, toàn bộ nội dung khách vừa tự sửa được đính kèm vào `intakeBrief` gửi về CRM -> Bạn không cần hỏi lại khách muốn viết gì trên Hero nữa!

### 2.2. Nâng cấp `PricingGuide.tsx` — Dẫn hướng Gói & Neo Tâm lý Chi phí
Khách hay phân vân không biết chọn gói nào và sợ phát sinh chi phí ẩn. Nâng cấp `src/components/PricingGuide.tsx` với 3 điểm:
1. **Mini-Quiz 10 giây "Gợi ý gói phù hợp nhất"** ngay đầu khối Bảng giá (3 nút chọn nhanh: *Quy mô: Cá nhân/Shop nhỏ vs Công ty/Phòng khám vs Hệ thống riêng* -> tự động highlight viền đỏ + nhãn **"Phù hợp nhất với bạn"** vào đúng 1 gói).
2. **Thanh So sánh Chi phí Sở hữu Thực tế (TCO Comparison)** gọn ngay dưới 3–4 cột giá:
   - So sánh 2 cột: *Làm web giá rẻ truyền thống (hay chậm, phí gia hạn hosting/SSL hằng năm, tự lo bảo trì)* vs *Kiến trúc DemoWeb0đ Cloudflare Edge (0đ server cơ bản, có Demo trước khi cọc, tốc độ < 150ms)*.
3. **Cam kết Giảm Rủi Ro 3 Không** đặt cạnh nút CTA mỗi gói: *"0đ Demo trước · Không đúng ý không cọc · Bàn giao mã nguồn sạch"*.

### 2.3. Tối ưu `DealRoomPage.tsx` — Thúc đẩy Hành động Chốt Cọc
1. **Khối "Đặc quyền giữ suất triển khai ưu tiên" (Urgency thật):**
   - Dùng `room.offerExpiresAt` (đã có trong `DealRoomRecord`) hiển thị đồng hồ đếm ngược 48h giữ suất tặng kèm **Gói Cài đặt Edge SEO + Nạp sẵn nội dung mẫu** khi duyệt báo giá trước hạn.
2. **Nút Xác nhận 2 bước siêu gọn trên Mobile:**
   - Ghim thanh nổi dưới cùng trên màn hình điện thoại: hiển thị **Tổng tiền / Tiền cọc hiện tại** + nút **"Duyệt & Mở QR Cọc"** để khách không phải cuộn lên xuống tìm nút bấm.

### 2.4. Kích hoạt "Golden Moment Radar" từ `followUpCadence.ts` lên Edge Cron & Telegram
Bạn đã viết sẵn `computeZeroLeakFollowUpQueue()` trong `src/utils/followUpCadence.ts` — giờ nối nó chạy tự động phía Backend:
1. Tách hoặc dùng chung logic chấm điểm `golden_now` trong `src/edge/leadAlertNotifier.ts` / `handleScheduledCron()` (`src/edge/router.ts`):
   - Khi khách trên Deal Room có **`viewCount >= 2` hoặc `totalTimeSec >= 90` mà `status === 'active'`** (đang xem kỹ nhưng còn lưỡng lự):
     - Bắn 1 cảnh báo Telegram **`🌟 GOLDEN MOMENT — KHÁCH ĐANG CÂN NHẮC CHỐT`** (chống trùng qua KV 12h/lần) kèm sẵn **kịch bản tin nhắn Zalo cá nhân hóa** lấy từ logic `followUpCadence` để bạn copy gửi ngay.
   - Trong Cron hằng ngày (`0 1 * * *`), tổng hợp danh sách khách `d1_demo` (gửi Demo 24h chưa phản hồi) và `d3_proof` (3 ngày chưa chốt) gửi 1 bản tóm tắt duy nhất về Telegram/Email Admin mỗi sáng lúc 8h00 sáng VN.

---

## 3. Tiêu chí Nghiệm thu (Acceptance Criteria)

1. **Kho 30 Mẫu Demo:**
   - `SEED_DEMO_PACK_SLUGS.length === 30`; tất cả 30 file JSON vượt qua `validateIndustryPack()` trong unit test tự động (`tests/unit/demoEngine.test.ts`).
   - `GET /sitemap.xml` và `GET /llms.txt` liệt kê đủ 30 đường dẫn `/mau/<slug>`.
   - Mở ngẫu nhiên 5 mẫu mới (ví dụ `/mau/bat-dong-san`, `/mau/nha-hang-lau-nuong`, `/mau/thoi-trang-localbrand`, `/mau/cong-ty-phan-mem-saas`, `/mau/thu-y-petshop`) render đầy đủ các block tương tác, đổi qua lại 10 phong cách mượt mà.
   - `npm run check:budget` **bắt buộc vẫn `<= 260 KB gzip`** (nhờ dynamic import từng JSON pack).
2. **Tối ưu Tỷ lệ Chốt Gói:**
   - Trên Demo (`/mau/...`), bật Co-Edit sửa tên thương hiệu + tiêu đề Hero -> bấm Chốt cấu hình -> dữ liệu sửa được đổ thẳng vào form nhận báo giá.
   - Trên `PricingGuide`, bấm chọn quy mô -> tự highlight đúng gói gợi ý.
   - Unit test xác nhận `matchPackFromBrief` và `matchXrayIndustryPack` nhận diện chính xác cả 18 ngành mới; `npm run lint`, `npm run test:unit`, `npm run build` đều **PASS**.

---

## 4. Lộ trình Đưa vào Google AI Studio (Khuyến nghị chia 2 lượt để không tràn Token)

Vì tạo 18 file JSON pack chi tiết (~13 KB/file) cùng lúc khá dài, hãy chạy **2 prompt liên tiếp** trong Google AI Studio:

### Prompt Lượt A — Tạo 18 Ngành Mới, 4 Theme Mới & Cập nhật Bộ Nhận Diện (30 Mẫu)
```text
Bạn là Principal Frontend & Design Systems Engineer đang mở rộng hệ thống DemoEngine của ytuongkh.duyvo.win từ 12 lên 30 mẫu ngành hàng.
Hãy thực hiện ĐẦY ĐỦ Phần 1 của file đặc tả đính kèm, tuân thủ:
- Mỗi file JSON trong `src/data/demoPacks/` phải qua được `validateIndustryPack()` (đầy đủ `slug`, `industry`, `brandName`, `tagline`, `recommendedThemes`, `suggestedWebsiteType`, `features`, `status: 'published'`, `version: 1`, `seo`, và 6-8 `blocks` tương tác phong phú bằng tiếng Việt + tiếng Anh tự nhiên).
- Dùng dynamic `import()` trong `SEED_PACK_LOADERS` để KHÔNG làm tăng initial JS bundle (giữ <= 260 KB gzip).
- Tái sử dụng các ảnh `/assets/demo/*.webp` có sẵn hoặc SVG/gradient fallback của `DemoSafeImage`, không thêm ảnh nặng mới.

Công việc Lượt A:
1. Thêm 4 theme mới (`real_estate_gold`, `ocean_resort`, `streetwear_bold`, `tech_dark_pro`) vào `src/types/demoEngine.ts` và `src/demoEngine/themes.ts`.
2. Tạo đủ 18 file JSON pack mới trong `src/data/demoPacks/` (`bat-dong-san`, `khach-san-homestay`, `du-lich-tour`, `thu-y-petshop`, `salon-toc-barber`, `thoi-trang-localbrand`, `my-pham-skincare`, `nha-thuoc-tpcn`, `vat-lieu-xay-dung`, `dien-lanh-sua-chua`, `van-tai-logistics`, `in-an-bao-bi`, `studio-chup-anh`, `hoa-tuoi-qua-tang`, `nha-hang-lau-nuong`, `tiem-banh-kem`, `trung-tam-ngoai-ngu`, `cong-ty-phan-mem-saas`) và đăng ký đầy đủ vào `src/data/demoPacks/index.ts`.
3. Cập nhật từ khóa nhận diện 30 ngành trong `src/demoEngine/matchPack.ts`, `src/edge/websiteXrayEngine.ts` và `src/utils/naturalBriefParser.ts`.
4. Thêm 6 Tab lọc nhóm ngành + ô tìm kiếm nhanh vào `InstantSandboxBar.tsx` / giao diện chọn mẫu, và viết test kiểm chứng tất cả 30 JSON packs đều hợp lệ trong `tests/unit/demoEngine.test.ts`.

Kiểm tra `tsc --noEmit`, `vitest run` và `npm run check:budget`.
```

### Prompt Lượt B — Nâng cấp Tối ưu Tỷ lệ Chốt Gói (Co-Edit Demo, Pricing Guide, Deal Room & Golden Radar)
```text
Bạn là Principal Fullstack & Conversion Engineer đang triển khai Phần 2 (Tối ưu Tỷ lệ Chốt Gói) cho dự án ytuongkh.duyvo.win theo file đặc tả đính kèm:

1. [Co-Edit Inline Demo] Cập nhật `src/demoEngine/DemoRoute.tsx` và `src/demoEngine/blocks/HeroBlock.tsx` thêm nút bật chế độ "Chỉnh chữ & màu trực tiếp" cho phép khách sửa tên thương hiệu, tiêu đề Hero, phụ đề, hotline ngay trên Demo và bấm "Chốt cấu hình này -> Nhận báo giá 0đ" để đổ toàn bộ nội dung vừa sửa vào `intakeBrief`.
2. [PricingGuide TCO & Guided Picker] Nâng cấp `src/components/PricingGuide.tsx`: thêm Mini-Quiz 3 nút chọn quy mô tự động highlight gói phù hợp nhất, thêm bảng so sánh Chi phí thực tế (Web giá rẻ truyền thống vs DemoWeb0đ Cloudflare Edge) và cam kết 3 Không.
3. [Deal Room Mobile Sticky & Golden Radar] Cập nhật `src/components/client/DealRoomPage.tsx` thêm thanh chốt cọc ghim dưới cùng trên mobile + khối đếm ngược giữ suất ưu đãi 48h. Nối logic `golden_now` (khách xem Deal Room >= 2 lần hoặc > 90s chưa duyệt) vào `src/edge/leadAlertNotifier.ts` & Cron trong `src/edge/router.ts` để tự động gửi cảnh báo Telegram kèm kịch bản nhắn Zalo chốt đơn viết sẵn.

Kiểm tra `tsc --noEmit`, `vitest run`, `npm run build`, `npm run check:budget` và báo cáo chi tiết.
```
