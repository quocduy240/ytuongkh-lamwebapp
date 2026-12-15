# Đặc tả Nâng cấp Bước 1 — Khóa Bảo mật Production, Mở khóa GEO/AEO (`/llms.txt`), Ổn định UX & Kích hoạt Secrets (`ytuongkh.duyvo.win`)

**Dự án:** `ytuongkh.duyvo.win` (DemoWeb0đ) — Repo `quocduy240/ytuongkh-lamwebapp`  
**Giai đoạn:** Bước 1 / 4 (Nền tảng Bảo mật, Vận hành & Khả năng truy xuất AI Search)  
**Nguyên tắc bắt buộc:** 100% Web Standards thuần trên Cloudflare Workers (D1/KV/R2 native bindings), không cài thêm thư viện ngoài, không phá vỡ các luồng Admin/Client/DemoEngine hiện tại, giữ vững Bundle Budget (`<= 260 KB gzip`).

---

## 1. Mục tiêu & Vấn đề thực tế cần giải quyết ở Bước 1

| Mã | Vấn đề phát hiện trên Production & Codebase | Rủi ro / Tác động | Giải pháp Bước 1 |
| :--- | :--- | :--- | :--- |
| **P0-1** | 10 file spec nội bộ & JSON bài viết nằm trong `public/assets/aistudio/` đang trả **HTTP 200** công khai trên production. | Lộ tài liệu chiến lược, prompt nội bộ và dữ liệu raw JSON cho đối thủ. | Chuyển toàn bộ thư mục sang `docs/aistudio/` ngoài `public/`, cập nhật tham chiếu trong `package.json` và script Python. |
| **P0-2** | `GET /api/health` công khai trả về toàn bộ cờ cấu hình secret (`turnstileSecretConfigured: false`, `encryptionKeyConfigured: false`...). | Phơi bày trực tiếp bề mặt cấu hình thiếu bảo mật cho attacker. | Public `/api/health` chỉ trả trạng thái tối giản (`online`, `runtime`, `antiScraperActive`); chỉ trả full flags khi có Admin Bearer Token hợp lệ. |
| **P0-3** | `robots.txt` và `detectAiScraperOrBot()` đang chặn toàn bộ AI Search bots (`OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`). | Mất hoàn toàn lưu lượng giới thiệu tự nhiên từ AI Search (GEO/AEO). | Tách danh sách AI Training scrapers (chặn) và AI Search bots (cho phép truy cập GET các trang public). |
| **P0-4** | Thiếu `/llms.txt` động và `wrangler.jsonc` chưa khai báo tường minh `/bai-viet/*`, `/deal/*`, `/llms.txt` trong `run_worker_first`. | LLM khó trích dẫn đúng dịch vụ & 64 bài viết; nguy cơ route bài viết/deal bỏ qua Edge Worker. | Bổ sung `GET /llms.txt` sinh động từ D1 + 12 DemoPacks (cache KV), cập nhật `run_worker_first` trong `wrangler.jsonc`. |
| **P0-5** | `DEFAULT_EDGE_SEASON_CONFIG` đang đặt `mode: 'interval_cycle'`, `intervalMinutes: 1` (đổi mùa mỗi 60 giây) và bật hạt hiệu ứng mặc định. | Gây phân tâm thị giác khi khách đọc bảng giá hoặc điền form nhận demo. | Đổi mặc định sang `mode: 'time_windows'` (4 khung giờ tự nhiên) và `enableAmbientParticles: false`, vẫn cho phép đổi thủ công. |
| **P0-6** | Các biến môi trường bí mật trên Cloudflare Workers đang chưa được nạp (`false`). | AI Auto-Fill, AES-256, Turnstile, Resend OTP, Auto-Deploy không chạy thật trên production. | Cung cấp checklist nạp secrets chuẩn qua `wrangler secret put` sau khi deploy code. |

---

## 2. Chi tiết kỹ thuật từng hạng mục

### P0-1: Chuyển `public/assets/aistudio/` ra khỏi thư mục public
1. Di chuyển toàn bộ thư mục `public/assets/aistudio/` sang `docs/aistudio/` (cùng cấp với `migrations/`, `scripts/`, `src/`).
2. Cập nhật đường dẫn manifest trong **`package.json`** (dòng 19–20):
   - Thay mọi chuỗi `public/assets/aistudio/` trong `media:generate-190` và `media:process-190` thành `docs/aistudio/`.
3. Cập nhật đường dẫn ví dụ/docstring trong **`scripts/r2_media_pipeline_demoweb0d.py`** (dòng 14, 21) từ `public/assets/aistudio/` thành `docs/aistudio/`.
4. Kiểm tra chắc chắn không còn bất kỳ file nào trong `src/` hoặc `public/` tham chiếu tới `/assets/aistudio/`.

### P0-2: Khóa lộ thông tin cấu hình trên `GET /api/health`
1. Trong **`src/edge/router.ts`** (quanh dòng 815):
   - Khi request `GET /api/health` **không có** header `Authorization: Bearer ...` hợp lệ (kiểm tra qua `verifyFirebaseAdminBearer`), chỉ trả JSON tối giản:
     ```json
     {
       "online": true,
       "runtime": "cloudflare-worker",
       "antiScraperActive": true
     }
     ```
   - Khi request có Admin Bearer Token hợp lệ, trả đầy đủ `EdgeRuntimeStatus` (bao gồm các cờ `*Configured`) để Admin Portal vẫn hiển thị trạng thái kết nối bình thường.
   - Giữ nguyên phản hồi `HEAD /api/health` trả `200` rỗng cho uptime probe.
2. Trong **`src/services/edgeApiService.ts`** (quanh dòng 43):
   - Khi gọi `/api/health` từ ngữ cảnh Admin (đã có token đăng nhập), đính kèm header `Authorization: Bearer <token>`.
   - Khi chưa đăng nhập hoặc trả về payload tối giản, fallback an toàn các cờ boolean về `undefined` / `false` mà không gây lỗi TypeScript hay crash UI.

### P0-3: Tách bạch AI Training Scrapers vs AI Search Bots (GEO/AEO)
1. Trong **`src/edge/seoEngine.ts`**:
   - Tách danh sách bot trong `AI_SCRAPER_AGENTS` thành 2 nhóm rõ ràng:
     - **Chặn cào huấn luyện (Disallow khi `blockAiScrapersInRobots = true`):** `GPTBot`, `CCBot`, `Bytespider`, `Claude-Web`, `anthropic-ai`, `Google-Extended`.
     - **Cho phép AI Search & Trích dẫn (Allow trên public routes, chỉ Disallow các đường dẫn riêng tư `ALWAYS_PRIVATE_ROBOTS_PATHS`):** `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `ClaudeBot`.
   - Trong `buildRobotsTxt()`, xuất block rõ ràng cho AI Search bots (`Allow: /` + danh sách `Disallow` các route riêng tư `/admin`, `/api/`, `/client/`, `/deal/`, `/preview/`), và thêm dòng tham chiếu `# LLMs.txt: ${origin}/llms.txt`.
2. Trong **`src/edge/security.ts`** (`AI_SCRAPER_PATTERNS` & `detectAiScraperOrBot()`):
   - Gỡ `oai-searchbot`, `chatgpt-user`, `perplexitybot`, `claudebot` khỏi `AI_SCRAPER_PATTERNS` để Edge Worker không trả `HTTP 403` khi AI Search truy cập trang chủ, `/bai-viet/:slug`, `/mau/:slug`, `/sitemap.xml` và `/llms.txt`.
   - Vẫn giữ nguyên cơ chế chặn bot trên các endpoint ghi/nhạy cảm `/api/*` và giữ rate-limiting bình thường.

### P0-4: Xây dựng Endpoint động `/llms.txt` & Cập nhật `wrangler.jsonc`
1. Trong **`wrangler.jsonc`**:
   - Cập nhật mảng `assets.run_worker_first` bổ sung tường minh:
     - `"/llms.txt"`
     - `"/bai-viet"`
     - `"/bai-viet/*"`
     - `"/deal/*"`
2. Trong **`src/worker/index.ts`**:
   - Ngay cạnh nhánh xử lý `/robots.txt` và `/sitemap.xml`, thêm nhánh xử lý `GET` / `HEAD` cho `/llms.txt` gọi `serveDynamicLlmsTxt(request, workerEnv)`.
3. Trong **`src/edge/router.ts`** (cạnh `serveDynamicSitemapXml`):
   - Viết hàm `export async function serveDynamicLlmsTxt(request: Request, env: EdgeEnv): Promise<Response>`:
     - Trả `Content-Type: text/plain; charset=utf-8` và `Cache-Control: public, max-age=900, stale-while-revalidate=3600`.
     - Ưu tiên đọc bản cache từ KV key `site:llms_txt:v1` (TTL 900 giây); nếu miss thì sinh nội dung Markdown chuẩn `llms.txt` gồm:
       1. Giới thiệu ngắn về **DemoWeb0đ (`ytuongkh.duyvo.win`)**: dịch vụ thiết kế Website & Webapp theo yêu cầu, có bản Demo chạy thật 0đ trong 24–48 giờ, kiến trúc Cloudflare Edge.
       2. Liên kết chính: Trang chủ (`/`), Không gian Core (`/core`), Kho bài viết (`/bai-viet`).
       3. Danh sách 12 mẫu Demo tương tác theo ngành (`/mau/<slug>` kèm mô tả ngắn từ `demoPacks`).
       4. Tối đa 25 bài viết mới nhất/nổi bật có `status === 'published'` lấy từ D1 (`listCoreCmsPostsD1(db, true)`) theo định dạng `- [Tiêu đề](https://ytuongkh.duyvo.win/bai-viet/<slug>): <tóm tắt ngắn>`.
     - Nếu D1 chưa gắn hoặc lỗi, vẫn fallback mượt mà trả phần giới thiệu + 12 mẫu ngành (không bao giờ trả 500).

### P0-5: Ổn định UX mặc định của `SeasonEngine`
1. Trong **`src/edge/seasonEngine.ts`** (`DEFAULT_EDGE_SEASON_CONFIG`):
   - Đổi `mode` từ `'interval_cycle'` sang `'time_windows'` (đổi sắc thái tự nhiên theo 4 khung giờ trong ngày thay vì nhấp nháy đổi mùa mỗi 60 giây).
   - Đổi `enableAmbientParticles` mặc định thành `false` (giảm tải GPU mobile và tránh phân tâm khi khách điền form).
   - Giữ `allowManualSwitch: true` để người dùng hoặc Admin vẫn có thể trải nghiệm/chuyển đổi thủ công nếu thích.
2. Lưu ý: Nếu KV (`site:season_theme_config:v1`) đã lưu cấu hình cũ `interval_cycle` 1 phút, sau khi deploy cần bấm cập nhật 1 lần trong Admin hoặc xóa key KV để áp dụng cấu hình mới.

### P0-6: Checklist Kích hoạt Cloudflare Secrets trên Production (Thực hiện sau khi deploy)
Chạy tại máy local (thư mục gốc repo đã đăng nhập `npx wrangler login`) để kích hoạt toàn bộ tính năng đang `false`:

```bash
# 1. Khóa mã hóa AES-256 (tạo chuỗi ngẫu nhiên >= 32 ký tự)
npx wrangler secret put ENCRYPTION_MASTER_KEY

# 2. Gemini API Key (kích hoạt AI Intake Auto-Fill, Lead Scorer, Demo Factory)
npx wrangler secret put GEMINI_API_KEY

# 3. Cloudflare Turnstile Secret Key (chống bot/spam form phía server)
npx wrangler secret put TURNSTILE_SECRET_KEY

# 4. Resend API Key (gửi OTP xác thực email & thông báo Demo)
npx wrangler secret put RESEND_API_KEY

# 5. Webhook URL (Google Apps Script / Telegram / Zalo bridge nếu dùng)
npx wrangler secret put WEBHOOK_URL

# 6. Cloudflare Account ID & Zone ID (32 ký tự hex — kích hoạt auto-provision demo)
npx wrangler secret put CLOUDFLARE_ACCOUNT_ID
npx wrangler secret put CLOUDFLARE_ZONE_ID

# 7. GitHub Personal Access Token (tùy chọn — nếu dùng tính năng auto-push branch client)
npx wrangler secret put GITHUB_TOKEN
```

---

## 3. Tiêu chí nghiệm thu (Acceptance Criteria)

Sau khi triển khai và chạy `npm run build && npm run check:budget && npm run lint && npm run test:unit`, xác nhận toàn bộ các điều kiện sau:

1. **Build & Ngân sách hiệu năng:**
   - `npm run lint` (TypeScript) trả exit code `0`.
   - `npm run check:budget` đạt `PASSED` (`<= 260 KB gzip`).
   - Thư mục `dist/assets/aistudio/` **không tồn tại**.
2. **Kiểm chứng trên Production (`https://ytuongkh.duyvo.win`):**
   - `GET /assets/aistudio/YTUONGKH_AISTUDIO_INTEGRATION_PLAN_8979a585.md` không còn trả nội dung file spec (không còn rò rỉ tài liệu nội bộ).
   - `GET /api/health` (không token) chỉ trả `{"online":true,"runtime":"cloudflare-worker","antiScraperActive":true}`, không chứa các khóa `*Configured`.
   - `GET /robots.txt` cho phép `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot` truy cập public và dẫn tới `/sitemap.xml`.
   - `GET /llms.txt` trả `HTTP 200`, `Content-Type: text/plain; charset=utf-8`, liệt kê đầy đủ dịch vụ, 12 ngành mẫu và danh sách bài viết từ D1.
   - `curl -A "PerplexityBot/1.0"` tới `/` và `/llms.txt` trả `HTTP 200` (không bị chặn 403).
   - Tải trang `/` nhiều lần cách nhau 1 phút: `X-CF-Season` giữ ổn định theo khung giờ Việt Nam (`Asia/Ho_Chi_Minh`), không nhảy mùa mỗi phút.

---

## 4. Prompt triển khai cho Google AI Studio

Copy toàn bộ đoạn prompt dưới đây kèm file đặc tả này vào Google AI Studio cùng mã nguồn repo `ytuongkh-lamwebapp`:

```text
Bạn là Principal Cloudflare Workers & Fullstack TypeScript Engineer đang nâng cấp dự án ytuongkh.duyvo.win (DemoWeb0đ).
Hãy thực hiện CHÍNH XÁC và ĐẦY ĐỦ Bước 1 theo file đặc tả đính kèm, tuân thủ nghiêm ngặt các nguyên tắc:
1. Chỉ dùng Web Standards thuần tương thích Cloudflare Workers (không thêm npm package mới, không dùng Node-only APIs trong src/edge/ và src/worker/).
2. Giữ nguyên mọi tính năng hiện có của Frontend, DemoEngine, Client Portal và Admin Portal; không phá vỡ TypeScript strict hoặc Bundle Budget <= 260 KB gzip.

Danh sách công việc cần làm:
- [P0-1] Di chuyển toàn bộ thư mục `public/assets/aistudio/` sang `docs/aistudio/`. Cập nhật mọi tham chiếu trong `package.json` và `scripts/r2_media_pipeline_demoweb0d.py`.
- [P0-2] Cập nhật `GET /api/health` trong `src/edge/router.ts`: nếu không có Admin Bearer Token hợp lệ thì chỉ trả `{ online: true, runtime, antiScraperActive }`; nếu có Admin Bearer Token hợp lệ thì trả đầy đủ `EdgeRuntimeStatus`. Cập nhật `src/services/edgeApiService.ts` để gửi Bearer Token khi đang ở ngữ cảnh Admin và xử lý an toàn trường hợp payload tối giản.
- [P0-3] Trong `src/edge/seoEngine.ts` và `src/edge/security.ts`, tách AI Training bots (chặn) khỏi AI Search bots (`OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `ClaudeBot` — cho phép truy cập GET các route public, vẫn disallow các route private và vẫn bảo vệ `/api/*`).
- [P0-4] Cập nhật `wrangler.jsonc` thêm `"/llms.txt"`, `"/bai-viet"`, `"/bai-viet/*"`, `"/deal/*"` vào `assets.run_worker_first`. Triển khai `serveDynamicLlmsTxt` trong `src/edge/router.ts` (cache KV 900s, đọc D1 bài viết published + 12 DemoPacks, fallback an toàn) và nối route `/llms.txt` trong `src/worker/index.ts`.
- [P0-5] Cập nhật `DEFAULT_EDGE_SEASON_CONFIG` trong `src/edge/seasonEngine.ts`: đổi `mode: 'time_windows'` và `enableAmbientParticles: false`.

Sau khi sửa xong, hãy kiểm tra lại toàn bộ type (`tsc --noEmit`), liệt kê rõ các file đã thay đổi/di chuyển và xác nhận từng tiêu chí nghiệm thu.
```
