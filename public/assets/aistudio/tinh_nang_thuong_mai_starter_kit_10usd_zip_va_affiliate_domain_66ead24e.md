# Đặc tả Tính năng Thương mại: Bán Gói Starter Kit Demo Cá nhân hóa ($10 USD) — Xuất `.zip` Tức Thì, Quản trị Cấu hình Đóng gói Thuần Code & Hoa hồng Domain (`ytuongkh.duyvo.win`)

**Dự án:** `ytuongkh.duyvo.win` (DemoWeb0đ) — Repo `quocduy240/ytuongkh-lamwebapp`  
**Mục tiêu thương mại:** Biến mọi bản Demo trên `/mau/:slug` và `/phac-thao/:token` thành sản phẩm số bán ngay với giá **$10 USD** (hoặc mức giá tùy biến trong Admin). Khách thanh toán qua cổng quốc tế -> tải ngay file `.zip` đặt tên theo đúng thương hiệu của họ, bên trong có sẵn **Source Code Starter + File cấu hình AI Studio/Cloudflare + Cẩm nang từng bước từ A–Z dùng Gmail để làm chủ quy trình AI Studio -> GitHub -> Cloudflare -> Mua Domain riêng (gắn link Reference-Code nhận hoa hồng)**, đồng thời **Admin kiểm soát 100% bật/tắt, giá, cổng thanh toán và quy tắc đóng gói code thuần trong một phân hệ riêng biệt**.

---

## 1. Kiến trúc Tổng thể & Cổng Thanh toán Quốc tế ($10 USD)

### 1.1. Lựa chọn Cổng Thanh toán Quốc tế Phổ biến (Đa cổng, chống giả mạo)

| Cổng thanh toán | Vai trò & Đối tượng | Cơ chế xác thực Server-side |
| :--- | :--- | :--- |
| **1. Stripe Checkout (Chính)** | Thẻ Visa/Mastercard/Amex, **Apple Pay**, **Google Pay**, Stripe Link | Tái sử dụng `/api/payments/stripe/create-checkout-session`, bổ sung `POST /api/payments/stripe/webhook` (xác thực `Stripe-Signature` HMAC-SHA256) & `GET /api/starter-kit/verify` gọi Stripe API xác nhận `payment_status === 'paid'`. |
| **2. Lemon Squeezy / Polar.sh (Khuyên dùng cho cá nhân tại VN)** | Merchant of Record (MoR): Thẻ quốc tế + PayPal + Apple Pay, tự xử lý VAT toàn cầu | Tạo Checkout URL qua API + xác thực Webhook `X-Signature` HMAC-SHA256 trước khi mở khóa `download_token`. |
| **3. PayPal Orders v2** | Khách quốc tế chuộng ví PayPal | Tạo & capture order qua PayPal REST API `/v2/checkout/orders` phía server. |
| **4. VietQR Quy đổi ($10 ≈ 255.000đ)** | Khách Việt không có thẻ quốc tế | Tái sử dụng `VIETQR_WEBHOOK_SECRET` và `generateVietQrUrl()` với nội dung `KIT <orderCode>`. |

> **Nguyên tắc bảo mật thanh toán:** Tuyệt đối **không** mở khóa nút tải `.zip` bằng query param trình duyệt. Mọi link `/api/starter-kit/download/:downloadToken` chỉ hoạt động khi `status === 'paid'` trong **Cloudflare D1 (`starter_kit_orders`)** và `enabled === true` trong cấu hình Admin.

---

## 2. Cơ chế Đóng gói `.zip` 100% Web Standards & Quy tắc Đóng gói Động (`src/edge/zipBuilder.ts`)

Không cài thêm `jszip` (giữ `<= 260 KB gzip`). Viết module thuần TypeScript **`src/edge/zipBuilder.ts`** (~120 dòng):
- Tạo file `.zip` chuẩn PKZIP bằng `Uint8Array` + **CRC-32 thuần** + nén **DEFLATE** qua `CompressionStream('deflate-raw')` (hoặc chế độ `STORE` cấu hình từ Admin).
- **Quy tắc đặt tên file `.zip` tự động theo cấu hình Admin (`zipNamingPattern`):**
  - Mặc định: `{prefix}-{brandSlug}-starter-kit.zip` (ví dụ `demoweb0d-nha-khoa-an-tam-starter-kit.zip`).
  - Các biến hỗ trợ trong pattern: `{prefix}`, `{brandSlug}`, `{industrySlug}`, `{orderCode}`, `{themeId}` — tất cả đều đi qua `slugifyVietnamese()` và loại bỏ ký tự đặc biệt chống Path Traversal / Header Injection.

### 2.1. Cấu trúc Bộ File `.zip` Tải về (Thay đổi Linh hoạt theo Quy tắc Admin)

```text
demoweb0d-<ten-thuong-hieu>-starter-kit.zip
├── README_START_HERE.md           # [Bật/tắt từ Admin] Cẩm nang Gmail -> AI Studio -> GitHub -> Cloudflare -> Domain
├── AI_STUDIO_BUILD_PROMPT.md      # [Bật/tắt từ Admin] Prompt & Blueprint Clean Architecture điền sẵn thông tin khách
├── CLOUDFLARE_DEPLOY.md           # [Tự sinh theo Bindings] Hướng dẫn lệnh Wrangler tạo D1/KV/R2, Secrets & Deploy
├── LICENSE_DEMOWEB0D.txt          # [Bật/tắt từ Admin] Giấy phép thương mại 1 dự án gắn tên thương hiệu + mã đơn
├── .env.example                   # Cấu hình môi trường Studio & Local (gộp thêm biến Admin khai báo)
├── .github/workflows/
│   └── deploy-cloudflare.yml      # [Bật/tắt từ Admin] Workflow CI/CD tự động deploy khi đẩy code lên GitHub
├── wrangler.jsonc                 # [Sinh theo Bindings] Chỉ khai báo D1 / KV / R2 / Cron theo lựa chọn gói
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html                     # Điền sẵn <title> & <meta description> theo thương hiệu khách
├── migrations/
│   └── 0001_init.sql              # Tự ghép bảng SQL D1 theo các tính năng khách đã chọn + gói cài đặt
└── src/
    ├── demoConfig.json            # Dữ liệu thương hiệu, màu sắc, tính năng khách đã Co-Edit
    ├── App.tsx                    # Entry giao diện React hiển thị đúng cấu hình của khách
    ├── main.tsx
    ├── index.css
    └── worker/
        └── index.ts               # Cloudflare Worker mẫu chuẩn Modular Monolith (khớp bindings đã chọn)
```

---

## 3. Nội dung Chuẩn hóa trong `README_START_HERE.md` (Cầm tay Chỉ việc từ Gmail)

Sinh động bởi **`src/edge/starterKitDocGenerator.ts`** (cá nhân hóa theo tên thương hiệu, ngành, ngôn ngữ `vi`/`en`/`bilingual` cấu hình ở Admin):

1. **Dùng 1 tài khoản Gmail duy nhất:** Đăng nhập xuyên suốt cả 3 nền tảng Google AI Studio, GitHub và Cloudflare.
2. **Bước 1 — Google AI Studio & Cấu hình Môi trường:**
   - Mở `https://aistudio.google.com/` -> Đăng nhập bằng Gmail -> Chọn **Build**.
   - **Cấu hình môi trường Studio:** Mở mục *Settings / Secrets* trong AI Studio, đối chiếu `.env.example` đi kèm để nạp các biến môi trường (`APP_URL`, `GEMINI_API_KEY`, và các biến bổ sung từ Admin).
   - **Clone / Đưa dự án từ file `.zip` lên AI Studio:** Giải nén `.zip` -> Đẩy lên GitHub để Import thẳng vào AI Studio (hoặc tải cấu trúc file vào workspace AI Studio Build) -> Dán `AI_STUDIO_BUILD_PROMPT.md` để AI tiếp tục phát triển tính năng theo đúng kiến trúc sạch.
3. **Bước 2 — Tạo tài khoản GitHub bằng Gmail:**
   - Truy cập `https://github.com/signup` -> **Continue with Google** -> Tạo Repository mới -> Bấm **Save to GitHub** từ AI Studio (hoặc chạy 3 lệnh `git` có sẵn tên repo của khách).
4. **Bước 3 — Tạo tài khoản Cloudflare bằng Gmail & Deploy 24/7:**
   - Truy cập `https://dash.cloudflare.com/sign-up` -> **Sign up with Google** -> Kết nối GitHub trong **Workers & Pages -> Connect to Git** -> Chạy các lệnh tạo tài nguyên trong `CLOUDFLARE_DEPLOY.md`.
5. **Bước 4 — Mua Domain Riêng & Gắn Link Reference-Code Hoa hồng:**
   - Hướng dẫn mua domain giá gốc tại **Cloudflare Registrar** (hoặc các nhà đăng ký đối tác có chương trình Affiliate) -> Trỏ domain vào Worker chỉ bằng 1 click, miễn phí SSL & WHOIS privacy.
   - **Chèn động khối Reference-Code / Affiliate từ cấu hình Admin:** Hiển thị danh sách link đối tác có gắn `?ref=` / `reference-code` của bạn (Cloudflare Partner / Namecheap / Porkbun / Resend / Tools).
6. **Bước 5 — Đặc quyền Hoàn lại $10 (Credit Upgrade):**
   - Nếu bật `creditBackEnabled` trong Admin, hiển thị mã `KIT10-<orderCode>` để khách được trừ thẳng số tiền đã mua Starter Kit nếu sau này thuê **DemoWeb0đ** làm trọn gói.

---

## 4. Phân hệ Quản trị Riêng biệt trong Backend Admin (`AdminStarterKitTab.tsx`)

Thêm một tab riêng biệt trong `AdminPortal.tsx`: **`Starter Kit $10 & Đóng gói`** (id: `'starter_kit'`), lưu cấu hình tập trung trên **Cloudflare KV (`site:starter_kit_config:v1`)** + đồng bộ D1 để thay đổi có hiệu lực ngay lập tức (< 1ms) mà **không cần build hay deploy lại code**.

### 4.1. Schema Cấu hình Quản trị (`StarterKitAdminConfig` trong `src/types/starterKit.ts`)

```ts
export interface StarterKitAdminConfig {
  // 1. Công tắc tổng & Trạng thái thương mại
  enabled: boolean;                    // Bật/Tắt toàn bộ tính năng mua & tải Starter Kit trên toàn site
  showOnDemoRoute: boolean;            // Hiện nút mua trên /mau/:slug
  showOnSketchRoute: boolean;          // Hiện nút mua trên /phac-thao/:token

  // 2. Giá bán & Giới hạn tải
  priceUsdCents: number;               // Mặc định 1000 ($10.00), Admin sửa được ($5, $10, $19...)
  vndExchangeRate: number;             // Tỷ giá quy đổi VietQR (VD: 25500 -> 255.000đ)
  maxDownloads: number;                // Số lượt tải tối đa mỗi đơn (mặc định 5)
  linkExpiryDays: number;              // Số ngày hết hạn link tải (mặc định 7)
  zipFilenamePrefix: string;           // Tiền tố tên file zip (mặc định 'demoweb0d')
  zipNamingPattern: string;            // VD: '{prefix}-{brandSlug}-starter-kit.zip'

  // 3. Bật/Tắt Cổng thanh toán
  gateways: {
    stripe: boolean;
    lemonsqueezy: boolean;
    paypal: boolean;
    vietqr: boolean;
  };

  // 4. Quy tắc Đóng gói Code Thuần (Thay đổi trực tiếp output bên trong file .zip)
  packagingRules: {
    compressionMode: 'deflate' | 'store';
    cfBindingsPreset: 'minimal_worker' | 'worker_d1_kv' | 'fullstack_d1_kv_r2';
    includeGitHubActionsCi: boolean;   // Đính kèm .github/workflows/deploy-cloudflare.yml
    includeAiStudioPrompt: boolean;    // Đính kèm AI_STUDIO_BUILD_PROMPT.md
    includeGmailGuide: boolean;        // Đính kèm README_START_HERE.md
    guideLanguageMode: 'match_client' | 'vi' | 'en' | 'bilingual';
    includeCommercialLicense: boolean; // Đính kèm LICENSE_DEMOWEB0D.txt đóng dấu mã đơn
    includeTurnstileReady: boolean;    // Tự chèn sẵn Turnstile guard mẫu vào worker starter
    sanitizeClientPhoneInZip: boolean; // true = che/dùng placeholder SĐT trong source; false = giữ SĐT khách nhập
    defaultIncludedModules: string[];  // Các tính năng/module mặc định luôn đóng gói kèm (VD: ['seo_edge', 'mobile_dock'])
    extraEnvVars: Array<{ key: string; sampleValue: string; commentVi: string }>;
    customReadmeFooterNoteVi: string;  // Ghi chú / Chính sách hỗ trợ riêng do Admin soạn
  };

  // 5. Hoa hồng Domain (Reference-Code) & Chính sách Hoàn $10
  affiliate: {
    includeDomainAffiliateSection: boolean;
    cloudflarePartnerRefUrl: string;
    domainRegistrarLinks: Array<{
      providerName: string;            // VD: 'Cloudflare Registrar', 'Porkbun', 'Namecheap'
      urlWithRefCode: string;          // Link có gắn sẵn ?ref=... hoặc UTM
      noteVi: string;
      recommended?: boolean;
    }>;
  };
  creditBackEnabled: boolean;          // Hoàn 100% giá gói nếu nâng cấp lên gói Làm Trọn Gói
  creditCodePrefix: string;            // Mặc định 'KIT10'
}
```

### 4.2. Các Khối Chức năng trên Giao diện `AdminStarterKitTab.tsx`
1. **Thanh Master Switch & Thống kê nhanh:**
   - Công tắc lớn **"Bật / Tắt Tính năng Thương mại Starter Kit"** (có cảnh báo rõ khi tắt sẽ ẩn nút mua trên toàn bộ Demo nhưng khách đã trả tiền trước đó vẫn tải lại được nếu còn hạn).
   - 4 thẻ KPI thực tế từ D1: *Tổng doanh thu (USD / VND)*, *Số đơn đã thanh toán*, *Số đơn đang chờ (Pending)*, *Tổng lượt đã tải `.zip`*.
2. **Bảng Tùy biến Thông số Gói & Cổng thanh toán:**
   - Chỉnh giá `$` (`priceUsdCents`), tỷ giá VietQR, số lượt tải tối đa, số ngày hiệu lực, tiền tố & mẫu đặt tên `.zip` (có preview tên file mẫu realtime).
   - Bật/tắt 4 cổng thanh toán (`Stripe`, `Lemon Squeezy`, `PayPal`, `VietQR`).
3. **Bảng "Quy tắc Đóng gói Code Thuần" (Packaging Logic Studio):**
   - Chọn **Cloudflare Bindings Preset** (`Minimal Worker` vs `Worker + D1 + KV` vs `Fullstack D1 + KV + R2`) -> Tự động quyết định cấu trúc `wrangler.jsonc`, `CLOUDFLARE_DEPLOY.md`, `src/worker/index.ts` và `migrations/0001_init.sql` khi xuất `.zip`.
   - Tick bật/tắt các module mặc định được đóng gói thêm vào mọi gói cài đặt (`SEO First-Byte`, `Mobile Thumb Dock`, `Turnstile Anti-Bot`, `GitHub Actions CI/CD`, `Commercial License`).
   - Chọn quy tắc bảo mật dữ liệu đóng gói (`sanitizeClientPhoneInZip`), ngôn ngữ tài liệu (`match_client | vi | en | bilingual`), chế độ nén ZIP (`deflate | store`), và thêm các biến môi trường mẫu (`extraEnvVars`) vào `.env.example`.
   - Nút **"Tải thử 1 gói `.zip` mẫu (Admin Preview)"** để Admin tự tải kiểm tra cấu trúc file `.zip` vừa cấu hình mà không cần thanh toán!
4. **Trình Quản lý Reference-Code Domain & Link Đối tác:**
   - Thêm/sửa/xóa danh sách link mua domain có gắn `reference-code` (ví dụ link Cloudflare Partner, Namecheap, Porkbun), chọn 1 link làm *Khuyên dùng*.
5. **Danh sách Đơn hàng Starter Kit (`starter_kit_orders`):**
   - Tìm kiếm theo mã đơn, email, tên thương hiệu; lọc `paid` / `pending` / `expired`.
   - Hành động nhanh cho Admin: **Đánh dấu đã thu tiền (Manual Unlock)** (dành cho trường hợp khách chuyển khoản VietQR sai cú pháp cần duyệt tay), **Tăng thêm +3 lượt tải**, **Copy link tải gửi lại cho khách**, **Hoàn tiền / Khóa link**.

---

## 5. Database D1, API Endpoints & Giao diện Khách hàng

### 5.1. Migration D1 (`migrations/0010_starter_kit_orders.sql`)
```sql
CREATE TABLE IF NOT EXISTS starter_kit_orders (
  id TEXT PRIMARY KEY NOT NULL,
  order_code TEXT NOT NULL UNIQUE,
  download_token TEXT NOT NULL UNIQUE,
  brand_name TEXT NOT NULL,
  industry_slug TEXT NOT NULL,
  theme_id TEXT NOT NULL DEFAULT 'minimal_modern',
  customer_email TEXT NOT NULL DEFAULT '',
  customer_phone TEXT NOT NULL DEFAULT '',
  payment_provider TEXT NOT NULL DEFAULT 'stripe',
  provider_session_id TEXT NOT NULL DEFAULT '',
  amount_cents INTEGER NOT NULL DEFAULT 1000,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'refunded', 'expired')),
  snapshot_json TEXT NOT NULL,
  packaging_config_json TEXT NOT NULL DEFAULT '{}',
  download_count INTEGER NOT NULL DEFAULT 0,
  max_downloads INTEGER NOT NULL DEFAULT 5,
  expires_at TEXT NOT NULL,
  paid_at TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_starter_kit_token ON starter_kit_orders (download_token);
CREATE INDEX IF NOT EXISTS idx_starter_kit_session ON starter_kit_orders (provider_session_id);
CREATE INDEX IF NOT EXISTS idx_starter_kit_status ON starter_kit_orders (status, created_at DESC);
```

### 5.2. API Routes Mới (`src/edge/routes/starterKitRoutes.ts` nối vào `router.ts`)
1. **Public Config (Zero-Secret):** `GET /api/starter-kit/public-config`
   - Trả về `{ enabled, showOnDemoRoute, showOnSketchRoute, priceUsdCents, priceVnd, gateways, creditBackEnabled, zipNamingPreview }` để Frontend biết có hiển thị nút mua và giá hiện tại hay không (nếu `enabled === false`, Frontend ẩn hoàn toàn nút mua).
2. **Checkout & Verify & Download (Public, Rate-limited):**
   - `POST /api/starter-kit/checkout`: Kiểm tra `config.enabled === true` (nếu tắt trả `403`), chụp lại `packaging_config_json` tại thời điểm mua, tạo đơn `pending` trong D1 và tạo Checkout Session ở cổng thanh toán đã bật.
   - `POST /api/payments/stripe/webhook` & `GET /api/starter-kit/verify?token=...&session_id=...`: Xác thực thanh toán phía server, cập nhật `paid`, gửi Email + Telegram Alert (`💰 ĐƠN STARTER KIT MỚI`).
   - `GET /api/starter-kit/download/:downloadToken`: Kiểm tra `status === 'paid'`, còn hạn & còn lượt -> gọi `starterKitDocGenerator` + `zipBuilder` áp dụng đúng `packagingRules` -> trả file `.zip` tên động.
3. **Admin Management (Bắt buộc `verifyAdminOrReject`):**
   - `GET /api/admin/starter-kit/config` & `PUT /api/admin/starter-kit/config` (lưu KV `site:starter_kit_config:v1`).
   - `GET /api/admin/starter-kit/orders` & `PATCH /api/admin/starter-kit/orders/:id` (duyệt tay `mark_paid`, gia hạn lượt tải, thu hồi `refunded`).
   - `POST /api/admin/starter-kit/preview-zip`: Sinh ngay 1 file `.zip` mẫu theo `packagingRules` hiện tại để Admin kiểm tra trước khi bật bán.

### 5.3. Giao diện Khách hàng (`StarterKitModal.tsx` & `/starter-kit/success`)
- **`DemoRoute.tsx` & `SketchRoute.tsx`:** Chỉ hiển thị nút **"Tải Source + Hướng dẫn ($X)"** khi `/api/starter-kit/public-config` trả `enabled: true` và bật cho route tương ứng.
- **`StarterKitModal.tsx` (lazy-loaded):** Hiển thị đúng mức giá, tên file `.zip` xem trước, các cổng thanh toán đang được Admin bật, và thông báo chính sách hoàn tiền credit nếu `creditBackEnabled === true`.
- **`StarterKitSuccessPage.tsx` (`/starter-kit/success`):** Tự verify thanh toán -> hiển thị nút tải `.zip` + bộ đếm lượt tải còn lại + nút mở nhanh hướng dẫn bước đầu.

---

## 6. Tiêu chí Nghiệm thu (Acceptance Criteria)

1. **Quản trị Admin Độc lập & Kill Switch:**
   - Trong `AdminPortal` -> tab `Starter Kit $10 & Đóng gói`, khi gạt **Tắt (`enabled = false`)** và lưu -> trang `/mau/...` và `/phac-thao/...` ẩn ngay nút mua; gọi `POST /api/starter-kit/checkout` trả `403`.
   - Khi đổi giá từ `$10` sang `$15`, bật/tắt cổng PayPal, đổi `cfBindingsPreset` từ `minimal_worker` sang `fullstack_d1_kv_r2`, thêm 1 biến vào `extraEnvVars` và bấm **"Tải thử `.zip` mẫu"**:
     - Tên file `.zip`, giá hiển thị ngoài frontend, nội dung `wrangler.jsonc`, `.env.example`, `migrations/0001_init.sql` và `README_START_HERE.md` trong `.zip` thay đổi **chính xác 100%** theo cấu hình mới.
2. **Đóng gói `.zip` Edge Pure-Code & Bảo mật:**
   - Giải nén bằng `unzip -t` báo `No errors detected`, tiếng Việt UTF-8 hiển thị chuẩn, `README_START_HERE.md` có đủ hướng dẫn Gmail -> AI Studio -> GitHub -> Cloudflare -> Mua Domain kèm `urlWithRefCode` đã cấu hình trong Admin.
   - Link tải khi đơn còn `pending` trả `402/403`; đơn `paid` tải đúng số lượt quy định.
3. **Quality Gates:**
   - `npm run lint`, `npm run test:unit` (gồm `tests/unit/starterKitZipAndCheckout.test.ts` test cả PKZIP, CRC-32, `packagingRules` và Admin kill switch), `npm run build`, `npm run check:budget` (`<= 260 KB gzip`) đều **PASS**.

---

## 7. Prompt Triển khai cho Google AI Studio

Copy toàn bộ đoạn prompt dưới đây kèm file kế hoạch này vào Google AI Studio cùng mã nguồn repo `ytuongkh-lamwebapp`:

```text
Bạn là Principal Fullstack & FinTech/Edge Engineer đang triển khai tính năng thương mại "Instant Starter Kit + Admin Packaging Studio" cho dự án ytuongkh.duyvo.win (DemoWeb0đ).
Hãy triển khai ĐẦY ĐỦ các phần trong file đặc tả đính kèm, tuân thủ nghiêm ngặt:
- 100% Web Standards tương thích Cloudflare Workers (không cài thêm npm package như jszip; viết PKZIP thuần Uint8Array + CRC32 + CompressionStream/STORE).
- Giữ vững Bundle Budget <= 260 KB gzip (lazy-load AdminStarterKitTab, StarterKitModal và StarterKitSuccessPage).
- Tách router mới `src/edge/routes/starterKitRoutes.ts` và nối vào `src/edge/router.ts`, toàn bộ route Admin phải dùng `verifyAdminOrReject`.

Danh sách công việc:
1. [Types & Migration] Tạo `src/types/starterKit.ts` (`StarterKitAdminConfig`, `StarterKitOrderRecord`, `DEFAULT_STARTER_KIT_CONFIG`), `migrations/0010_starter_kit_orders.sql` và `src/edge/starterKitDb.ts` (CRUD đơn hàng + đọc/lưu config trên KV `site:starter_kit_config:v1`).
2. [Pure ZIP & Dynamic Packaging Engine] Tạo `src/edge/zipBuilder.ts` (PKZIP chuẩn UTF-8 + CRC-32 thuần, hỗ trợ `deflate` & `store`) và `src/edge/starterKitDocGenerator.ts` sinh bộ file trong `.zip` tuân theo đúng `packagingRules` của Admin (`cfBindingsPreset`, `includeGitHubActionsCi`, `includeAiStudioPrompt`, `includeGmailGuide`, `guideLanguageMode`, `includeCommercialLicense`, `sanitizeClientPhoneInZip`, `defaultIncludedModules`, `extraEnvVars`, `zipNamingPattern`, và danh sách link `domainRegistrarLinks` có `reference-code`).
3. [Edge API Routes] Tạo `src/edge/routes/starterKitRoutes.ts` (nối vào `src/edge/router.ts`):
   - Public: `GET /api/starter-kit/public-config`, `POST /api/starter-kit/checkout` (Stripe, Lemon Squeezy, PayPal, VietQR; chặn 403 nếu `enabled === false`), `POST /api/payments/stripe/webhook`, `GET /api/starter-kit/verify`, `GET /api/starter-kit/download/:downloadToken`.
   - Admin (`verifyAdminOrReject`): `GET/PUT /api/admin/starter-kit/config`, `GET /api/admin/starter-kit/orders`, `PATCH /api/admin/starter-kit/orders/:id`, `POST /api/admin/starter-kit/preview-zip`.
4. [Admin Portal Tab & Customer UX] Tạo `src/components/admin/AdminStarterKitTab.tsx` (tab riêng trong `AdminPortal.tsx` có Master Switch bật/tắt, KPI doanh thu, tùy biến giá/cổng thanh toán, bảng Quy tắc Đóng gói Code Thuần + nút Tải thử `.zip` mẫu, quản lý link Reference-Code Domain, và bảng quản lý đơn hàng). Tạo `src/components/StarterKitModal.tsx` + `src/components/StarterKitSuccessPage.tsx` (nối route `/starter-kit/success` trong `appRouteMatcher.ts` & `wrangler.jsonc`), gắn nút mua trên `DemoRoute.tsx` & `SketchRoute.tsx` theo `public-config`.
5. [Tests] Viết `tests/unit/starterKitZipAndCheckout.test.ts` kiểm chứng PKZIP signature, CRC-32, thay đổi file trong `.zip` theo `packagingRules`, Kill Switch bật/tắt, chặn tải khi chưa `paid`, và sự hiện diện của hướng dẫn Gmail/AI Studio/GitHub/Cloudflare/Reference-Code.

Sau khi hoàn tất, kiểm tra `tsc --noEmit`, `vitest run`, `npm run build`, `npm run check:budget` và báo cáo kết quả chi tiết.
```