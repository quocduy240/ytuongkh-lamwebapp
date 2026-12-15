# Đặc tả Nâng cấp Bước 4 — Deal Room 2.0 (Toggle Báo giá + VietQR Cọc động), Zalo-First Automation & Tách Module `router.ts` (`ytuongkh.duyvo.win`)

**Dự án:** `ytuongkh.duyvo.win` (DemoWeb0đ) — Repo `quocduy240/ytuongkh-lamwebapp`  
**Giai đoạn:** Bước 4 / 4 (Tự động hóa Chốt đơn, Tăng giá trị Hợp đồng & Kiến trúc Zero-Debt dễ bảo trì dài hạn)  
**Nguyên tắc bắt buộc:** Giữ nguyên 100% chữ ký export của `src/edge/router.ts` (`EdgeEnv`, `handleEdgeApiRequest`, `handleScheduledCron`, các hàm `resolve*` và `serveDynamic*`) để `src/worker/index.ts` và `server.ts` chạy ổn định không đứt gãy; tương thích 100% Cloudflare Workers Web Standards.

---

## 1. Mục tiêu & Giá trị chiến lược của Bước 4

| Mã | Hạn chế hiện tại | Nâng cấp Bước 4 | Giá trị kinh doanh / kỹ thuật |
| :--- | :--- | :--- | :--- |
| **P3-1** | `DealRoomPage.tsx` hiển thị 1 mức giá cố định cứng (`totalVnd`, `depositVnd`), khách không tự chọn thêm tính năng được. | **Deal Room 2.0 (À la carte Toggle + VietQR động):** Khách tự bật/tắt module nâng cao -> giá tổng & tiền cọc tính realtime -> mã VietQR tự cập nhật đúng số tiền mới. | Tăng giá trị hợp đồng trung bình (AOV) tự nhiên, rút ngắn thời gian chốt cọc không cần gửi lại báo giá PDF. |
| **P3-2** | Luồng chăm sóc chủ yếu xoay quanh Email, trong khi >80% chủ SME/shop Việt Nam chốt việc trên Zalo. | **Zalo-First Automation Loop:** Nút deep-link Zalo gắn sẵn mã `YTK-xxxx` + cảnh báo nóng realtime về Telegram/Webhook khi khách duyệt báo giá hoặc bấm đã chuyển cọc. | Phản hồi lead nóng trong < 5 phút, tránh rơi khách ở bước cuối. |
| **P3-3** | `src/edge/router.ts` phình lên **7.412 dòng** trong 1 file duy nhất. | **Tách module theo mô hình Strangler Fig (`src/edge/routes/*`):** `router.ts` gọn lại thành Facade Dispatcher (< 400 dòng), tách 5 sub-router theo miền nghiệp vụ. | Dễ sửa lỗi, không tràn ngữ cảnh AI Studio, tăng tốc phát triển các tính năng tương lai. |

---

## 2. Chi tiết kỹ thuật từng hạng mục

### P3-1: Deal Room 2.0 — Toggle Báo giá À la carte & VietQR Cọc động

#### A. Mở rộng kiểu dữ liệu & Migration D1 an toàn
1. Trong **`src/types/dealRoom.ts`**, bổ sung:
   ```ts
   export interface DealRoomAddonOption {
     id: string;
     titleVi: string;
     titleEn?: string;
     descVi: string;
     priceVnd: number;
     etaExtraDays: number;
     recommended?: boolean;
   }
   ```
   Và mở rộng `DealRoomRecord` với các trường tùy chọn (tương thích ngược với bản ghi cũ trong D1):
   - `addons?: DealRoomAddonOption[]`
   - `selectedAddonIds?: string[]`
   - `revisionRoundUsed?: number` (mặc định `0`)
   - `revisionRoundLimit?: number` (mặc định `2`)
   - `sourceAuditId?: string` (nối với báo cáo X-Quang `/audit/:id` từ Bước 3 nếu có)
2. Tạo migration **`migrations/0007_deal_room_addons.sql`** (dùng `ALTER TABLE` an toàn hoặc lưu kèm JSON):
   - Thêm cột `addons_json TEXT DEFAULT '[]'`, `selected_addon_ids_json TEXT DEFAULT '[]'`, `revision_round_used INTEGER DEFAULT 0`, `revision_round_limit INTEGER DEFAULT 2`, `source_audit_id TEXT DEFAULT ''` vào bảng Deal Room trong D1.
   - Trong `src/edge/dealRoomDb.ts`, bọc fallback đọc/ghi an toàn để nếu database chưa chạy migration vẫn không bị lỗi 500.

#### B. Nâng cấp `src/components/client/DealRoomPage.tsx`
1. **Khối Chọn Module Nâng Cao (À la carte Pricing Toggle):**
   - Cung cấp bộ 4–5 add-on chuẩn (Admin có thể tùy biến khi tạo Deal Room, có bộ mặc định nếu rỗng):
     - *Đa ngôn ngữ Việt – Anh chuẩn SEO*
     - *Gói 20 bài viết SEO + Edge SSR & `/llms.txt`*
     - *Tự động thông báo đơn hàng / đặt lịch về Zalo & Telegram*
     - *Gói Bảo trì & Giám sát DevOps 12 tháng*
   - Khi khách gạt công tắc bật/tắt từng module:
     - Tính realtime `effectiveTotalVnd = room.totalVnd + sum(selectedAddons.priceVnd)`.
     - Tính realtime `effectiveDepositVnd = Math.round(effectiveTotalVnd * (room.depositPct / 100))`.
     - Hiển thị rõ mức giá gốc + phần cộng thêm + số ngày triển khai cộng thêm (`etaExtraDays`).
2. **VietQR Cọc động đồng bộ tức thì:**
   - Tái sử dụng `generateVietQrUrl()` và `sanitizeVietQrDescription()` từ `src/services/paymentService.ts` với:
     - `amount = effectiveDepositVnd`
     - `description = sanitizeVietQrDescription("COC " + room.requestCode)`
   - Mỗi khi khách bật/tắt module, ảnh mã VietQR cập nhật ngay đúng số tiền cọc mới + nút **Copy số tài khoản**, **Copy nội dung CK**, **Tải ảnh mã QR**.
3. **Minh bạch phạm vi chỉnh sửa & Lưu lựa chọn lên D1:**
   - Hiển thị huy hiệu tiến độ chỉnh sửa: *"Vòng góp ý miễn phí: `revisionRoundUsed` / `revisionRoundLimit`"* kèm nút mở bản Demo tương tác.
   - Khi khách bấm **"Duyệt cấu hình & Chốt báo giá"** (`approve`) hoặc **"Xác nhận đã chuyển cọc"** (`deposit_reported`): gửi kèm `selectedAddonIds`, `effectiveTotalVnd`, `effectiveDepositVnd` qua `submitDealRoomClientAction()` để lưu lại chính xác trên D1 và hiển thị trong Admin CRM.

---

### P3-2: Zalo-First Automation Loop & Cảnh báo Lead nóng Realtime

#### A. Helper Deep-Link Zalo — `src/utils/zaloDeepLink.ts`
- Hàm `buildZaloContactUrl(phone: string): string` chuẩn hóa SĐT Việt Nam (`09...` / `+84...`) thành `https://zalo.me/<digits>`.
- Hàm `buildZaloPrefillMessage(payload: { requestCode?: string; brandName?: string; action: 'demo_request' | 'deal_approve' | 'deposit_confirm'; amountVnd?: number; dealUrl?: string }): string` sinh sẵn đoạn tin nhắn ngắn gọn, lịch sự để khách bấm 1 nút là **Copy nội dung & Mở Zalo** gửi ngay cho bạn.
- Gắn nút **"Nhận link & trao đổi nhanh qua Zalo"** tại:
  1. `ThankYouView.tsx` (ngay sau khi khách gửi ý tưởng xong).
  2. `DealRoomPage.tsx` (ngay dưới khối VietQR để khách gửi ảnh biên lai chuyển khoản qua Zalo trong 1 chạm).

#### B. Edge Lead Alert Notifier — `src/edge/leadAlertNotifier.ts`
- Viết module thuần `fetch()` chạy nền qua `ctx.waitUntil(...)` (không bao giờ làm chậm response của khách, timeout tối đa `4000ms`, tự nuốt lỗi nếu chưa cấu hình secret):
  - Hỗ trợ **Telegram Bot API** (khi có `env.TELEGRAM_BOT_TOKEN` và `env.TELEGRAM_CHAT_ID`) và/hoặc **Outbound Webhook** (`env.WEBHOOK_URL` — có thể nối sang Zalo OA / Google Chat / Make).
  - Thêm `TELEGRAM_BOT_TOKEN?: string` và `TELEGRAM_CHAT_ID?: string` vào interface `EdgeEnv`.
- Kích hoạt cảnh báo cho **4 sự kiện có giá trị chuyển đổi cao nhất** (kèm mức ưu tiên `🔥 HOT` / `⚡ WARM`):
  1. `deposit_reported` (`🔥🔥 ĐÃ BÁO CHUYỂN CỌC`): Tên khách, Thương hiệu, Mã `YTK-xxxx`, Số tiền cọc, Add-ons đã chọn, Mã tham chiếu CK.
  2. `deal_approved` (`🔥 ĐÃ DUYỆT BÁO GIÁ`): Tên khách, Thương hiệu, Tổng giá trị chốt, Link Deal Room.
  3. `new_intake_submission` (`⚡ YÊU CẦU DEMO MỚI`): Mã hồ sơ, Ngành hàng, Kênh liên hệ ưu tiên.
  4. `deal_first_view` (`👀 KHÁCH ĐANG XEM DEAL ROOM`): Chỉ gửi 1 lần đầu (chống spam bằng cờ KV `alert:deal_view:<token>` TTL 6 giờ) để bạn biết đúng thời điểm khách đang mở xem báo giá.

---

### P3-3: Tái cấu trúc Zero-Debt cho `src/edge/router.ts` (7.412 dòng -> 5 Sub-Routers)

#### Nguyên tắc tách an toàn (Strangler Fig Pattern)
1. **Không thay đổi bất kỳ export nào** của `src/edge/router.ts` (`EdgeEnv`, `handleEdgeApiRequest`, `handleScheduledCron`, `resolveArticleFirstByteSeo`, `resolveDemoPackFirstByteSeo`, `serveDynamicRobotsTxt`, `serveDynamicSitemapXml`, `serveDynamicLlmsTxt`).
2. Tạo context dùng chung **`src/edge/routes/routeContext.ts`** chứa:
   - `RouteDispatchContext` (`request`, `url`, `pathname`, `method`, `env`, `ctx`, `corsHeaders`, `clientIp`, `projectId`)
   - Các helper dùng chung: `jsonResponse`, `safeReadJson`, `resolveCoreD1`, `verifyAdminOrReject`.
3. Tách lần lượt 5 sub-router trả về `Promise<Response | null>` (`null` nghĩa là không khớp route -> chuyển tiếp sang sub-router kế tiếp):
   - **`src/edge/routes/healthAndSeoRoutes.ts`**: `/api/health`, `/api/edge/season-*`, `/api/edge/seo-config`, `/api/edge/robots.txt`, `/api/edge/sitemap.xml`, `/api/xray/*`, `/api/edge/portfolio-*`.
   - **`src/edge/routes/factoryRoutes.ts`**: `/api/factory/*`, `/api/edge/cf-provision-demo`, `/api/ai/*`, `/api/agent/*`.
   - **`src/edge/routes/dealAndPaymentRoutes.ts`**: `/api/deal-room/*`, `/api/payments/*`, `/api/webhook/*`, `/api/security/*`.
   - **`src/edge/routes/cmsAndCoreRoutes.ts`**: `/api/core/*`, `/api/demo-packs/*`, `/api/sandbox/*`, `/api/r2/*`.
   - **`src/edge/routes/refinementAndCrmRoutes.ts`**: `/api/refinement/*`, `/api/crm/*`, `/api/architect/*`.
4. Trong `src/edge/router.ts`, hàm `handleEdgeApiRequest` gọi tuần tự mảng 5 sub-router; nếu không có router nào khớp thì trả `404` chuẩn như cũ.
5. Kiểm chứng không phát sinh circular dependency giữa các file trong `src/edge/routes/`.

---

## 3. Tiêu chí nghiệm thu (Acceptance Criteria)

Chạy đầy đủ bộ kiểm thử sau khi triển khai (`npm run lint && npm run build && npm run check:budget && npm run test:unit && npx wrangler deploy --dry-run`):

1. **Deal Room 2.0:**
   - Mở `/deal/<token>`, bật/tắt 2 add-on -> tổng giá và tiền cọc cập nhật tức thì; ảnh mã VietQR đổi URL sang đúng số tiền cọc mới.
   - Bấm **Duyệt báo giá** và **Đã chuyển cọc** -> reload trang vẫn giữ nguyên `selectedAddonIds`, trạng thái và số tiền đã chốt.
   - Nút **Mở Zalo xác nhận** mở đúng `https://zalo.me/...` và sao chép sẵn đoạn tin nhắn có mã `YTK-xxxx`.
2. **Cảnh báo Lead nóng:**
   - Khi cấu hình `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` (qua `wrangler secret put`), bấm `approve` hoặc `deposit_reported` trên Deal Room -> nhận tin nhắn Telegram trong `< 3 giây`, không làm chậm response HTTP của khách.
   - Khi chưa cấu hình Telegram secrets -> mọi hành động trên Deal Room vẫn thành công 100%, không lỗi 500.
3. **Tách module `router.ts`:**
   - `src/edge/router.ts` giảm từ 7.412 dòng xuống **< 500 dòng** (chỉ giữ dispatcher & re-exports).
   - 100% endpoint API cũ (`/api/health`, `/api/core/db-status`, `/api/demo-packs/*`, `/api/deal-room/*`, `/api/xray/*`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`) hoạt động y hệt trước khi tách.
   - `npm run lint`, `npm run test:unit`, `npm run check:budget` (`<= 260 KB gzip`) và `npx wrangler deploy --dry-run` đều **PASS**.

---

## 4. Prompt triển khai cho Google AI Studio

Copy toàn bộ đoạn prompt dưới đây kèm file đặc tả này vào Google AI Studio cùng mã nguồn repo `ytuongkh-lamwebapp`:

```text
Bạn là Principal Systems Architect & Fullstack TypeScript Engineer đang thực hiện Bước 4 (hoàn thiện) cho dự án ytuongkh.duyvo.win (DemoWeb0đ).
Hãy triển khai ĐẦY ĐỦ và CHÍNH XÁC 3 hạng mục trong file đặc tả Bước 4 đính kèm, tuân thủ nghiêm ngặt:
- 100% Web Standards tương thích Cloudflare Workers (không cài thêm npm package mới).
- Giữ nguyên 100% các export công khai từ `src/edge/router.ts` để `src/worker/index.ts` và `server.ts` không bị gãy bất kỳ import nào.
- Mọi thay đổi DB đều tương thích ngược với bản ghi cũ trong D1 và không làm vượt Bundle Budget <= 260 KB gzip.

Danh sách công việc:
1. [P3-1] Mở rộng `src/types/dealRoom.ts` thêm `DealRoomAddonOption`, `addons`, `selectedAddonIds`, `revisionRoundUsed`, `revisionRoundLimit`, `sourceAuditId`. Tạo `migrations/0007_deal_room_addons.sql` và cập nhật `src/edge/dealRoomDb.ts` đọc/ghi an toàn có fallback. Nâng cấp `src/components/client/DealRoomPage.tsx`: thêm khối bật/tắt Add-ons tính tổng giá & tiền cọc realtime, cập nhật mã VietQR động qua `generateVietQrUrl()` từ `src/services/paymentService.ts`, hiển thị bộ đếm vòng góp ý miễn phí, và gửi kèm `selectedAddonIds` khi khách bấm duyệt/báo cọc.
2. [P3-2] Tạo `src/utils/zaloDeepLink.ts` (chuẩn hóa link `https://zalo.me/...` + tạo sẵn tin nhắn copy có mã `YTK-xxxx`) và gắn nút Zalo-First vào `ThankYouView.tsx` & `DealRoomPage.tsx`. Tạo `src/edge/leadAlertNotifier.ts` gửi cảnh báo nền qua `ctx.waitUntil()` tới Telegram Bot (`TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID`) hoặc `WEBHOOK_URL` cho 4 sự kiện (`deposit_reported`, `deal_approved`, `new_intake_submission`, `deal_first_view` chống spam qua KV).
3. [P3-3] Tái cấu trúc `src/edge/router.ts` (7.412 dòng) theo mô hình Strangler Fig: tạo `src/edge/routes/routeContext.ts` và tách 5 sub-router (`healthAndSeoRoutes.ts`, `factoryRoutes.ts`, `dealAndPaymentRoutes.ts`, `cmsAndCoreRoutes.ts`, `refinementAndCrmRoutes.ts`), giữ `src/edge/router.ts` gọn dưới 500 dòng làm Facade Dispatcher và giữ nguyên toàn bộ các export hiện có.

Sau khi hoàn tất, kiểm tra `tsc --noEmit`, `vitest run`, `npm run build`, `npm run check:budget`, liệt kê các file đã tạo/tách và xác nhận toàn bộ tiêu chí nghiệm thu của Bước 4.
```
