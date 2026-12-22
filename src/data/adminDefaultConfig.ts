import type { AdminIntegrationsSettings } from '../types/ideaForm';
import { CURRENT_SCHEMA_VERSION } from './defaultConfig';

export const DEFAULT_ADMIN_SETTINGS: AdminIntegrationsSettings = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  webhookUrl: 'https://script.google.com/macros/s/DEMO-SANDBOX-TEMP-WEBHOOK/exec',
  webhookDeliveryMode: 'direct_gas',
  enableAutoWebhook: true,
  defaultPrdLanguage: 'bilingual',
  securityEdge: {
    enablePiiEncryption: true,
    enableAntiScraper: true,
    enableEdgeRateLimit: true,
    rateLimitMaxRequestsPerMinute: 20,
    enableTurnstileVerification: false,
    allowedWebhookHosts: [
      'script.google.com',
      'script.googleusercontent.com',
      'hook.eu2.make.com',
      'hook.us1.make.com',
    ],
    enableMockDataFallback: false,
    simulateAiInMockMode: false,
    simulateWebhookInMockMode: false,
    productionDomain: 'ytuongkh.duyvo.win',
    cloudflareWorkerName: 'ytuongkh-duyvo-win',
    cloudflareAccountId: 'cf-sandbox-account-demo-0001',
    cloudflareZoneId: 'cf-sandbox-zone-ytuongkh-0001',
    firebaseProjectIdRef: 'gen-lang-client-0128606853',
    geminiSecretVarName: 'GEMINI_API_KEY',
    encryptionSecretVarName: 'ENCRYPTION_MASTER_KEY',
    turnstileSecretVarName: 'TURNSTILE_SECRET_KEY',
    cronSecretVarName: 'CRON_SECRET',
  },
  demoFactory: {
    approvalMode: 'manual',
    requireEmailVerification: true,
    autoBuildMinScore: 70,
    maxFreeDemosPerContact: 1,
    demoTtlDays: 7,
    emailProvider: 'both',
    superAdminEmail: 'duyvothucduong@gmail.com',
    senderEmail: 'noreply@duyvo.win',
    wildcardBaseDomain: 'duyvo.win',
    githubEnabled: false,
    githubOwner: '',
    githubRepo: '',
    githubBaseBranch: 'main',
    autoSilentAnalysisOnLoad: true,
    aiStudioWorkspaceEmail: 'quocduy240@gmail.com',
    cloudflareAutoDeployEnabled: false,
  },
  aiOrchestration: {
    masterEnabled: true,
    budget: {
      enabled: true,
      dailyTokenLimit: 120000,
      monthlyTokenLimit: 2500000,
      autoDowngradeThresholdPct: 80,
      pauseLowPriorityOnCap: true,
      enableHashCache: true,
      cacheTtlHours: 72,
      ecoModel: 'gemini-3.1-flash-lite',
      standardModel: 'gemini-4-hydrogen',
      deepModel: 'gemini-4-hydrogen',
    },
    cron: {
      enabled: true,
      cronExpression: '0 1 * * *',
      timezone: 'Asia/Ho_Chi_Minh',
      runDigestOnCron: true,
      runBackgroundTriageOnCron: true,
      maxItemsPerCycle: 10,
    },
    agents: [
      {
        id: 'triage_spam',
        enabled: true,
        tier: 'eco',
        priority: 'low',
        backgroundEligible: true,
        name: {
          vi: 'Agent Lọc Spam & Phân loại Lead',
          en: 'Spam Filter & Lead Triage Agent',
        },
        description: {
          vi: 'Chạy nền bằng model siêu tiết kiệm để gắn nhãn độ nghiêm túc, ngành nghề và lọc nội dung rác.',
          en: 'Background eco-tier agent that flags lead intent, industry fit, and potential spam at minimal token cost.',
        },
      },
      {
        id: 'brief_analyzer',
        enabled: true,
        tier: 'standard',
        priority: 'normal',
        backgroundEligible: false,
        name: {
          vi: 'Agent Phân tích Hồ sơ & Đề xuất Giải pháp',
          en: 'Brief Analyzer & Solution Proposer',
        },
        description: {
          vi: 'Đọc toàn bộ hồ sơ khách hàng, chỉ ra điểm còn thiếu, đề xuất cấu trúc trang, báo giá sơ bộ và kịch bản nhắn Zalo.',
          en: 'Analyzes client briefs, identifies missing requirements, and proposes sitemap, estimate tier, and Zalo follow-up.',
        },
      },
      {
        id: 'executive_digest',
        enabled: true,
        tier: 'standard',
        priority: 'low',
        backgroundEligible: true,
        name: {
          vi: 'Agent Tổng hợp Báo cáo Định kỳ (Cron)',
          en: 'Scheduled Executive Digest Agent',
        },
        description: {
          vi: 'Tự động tổng hợp xu hướng khách hàng, nhóm ngành tiềm năng và tỷ lệ chuyển đổi theo lịch định kỳ.',
          en: 'Generates periodic summaries of incoming client trends, top industries, and action priorities on schedule.',
        },
      },
      {
        id: 'architecture_advisor',
        enabled: true,
        tier: 'deep',
        priority: 'high',
        backgroundEligible: false,
        name: {
          vi: 'Agent Tư vấn Kiến trúc & Lộ trình Kỹ thuật',
          en: 'Deep Architecture & Roadmap Advisor',
        },
        description: {
          vi: 'Chỉ kích hoạt theo yêu cầu Admin cho dự án webapp phức tạp để đề xuất mô hình dữ liệu, API và lộ trình sprint.',
          en: 'On-demand deep reasoning agent for complex webapps producing data models, integrations, and sprint milestones.',
        },
      },
    ],
  },
  customConfigs: [
    {
      id: 'bcfg-1',
      key: 'studio_brand_owner',
      value: 'Duy Vo Studio (ytuongkh.duyvo.win)',
      description: 'Tên đơn vị triển khai hiển thị trong tài liệu PRD xuất ra',
    },
    {
      id: 'bcfg-2',
      key: 'prd_target_stack',
      value: 'React + TypeScript + Tailwind CSS + Cloudflare Workers',
      description: 'Stack kỹ thuật mặc định chèn vào mục Chỉ dẫn triển khai của file PRD .md',
    },
  ],
  backendPlaybook: {
    submissions: {
      pageTitle: {
        vi: 'Cẩm nang Quy trình 7 Giai đoạn: Hồ sơ → Demo Cloudflare → Vòng Nâng cấp Gemini → Chốt đơn',
        en: '7-Stage Operational Playbook: Brief → Cloudflare Demo → Gemini Upgrade Loop → Go Live',
      },
      intro: {
        vi: 'Hướng dẫn chi tiết từng thao tác theo đúng luồng mới nhất: Giải trình Brief → 1-Click tạo D1/KV/R2 & Xuất .md 1-Shot (Clean Architecture + GitHub Actions + /gop-y) → AI Studio → Push GitHub → Cloudflare Auto-Deploy → Quét Demo vào Thư viện → Tinh chỉnh khách & Vòng lặp Nâng cấp dần qua Gemini (Nâng cấp 1 → 2 → 3...).',
        en: 'End-to-end operational guide for the latest workflow: Visual Brief Rationale → 1-Click Cloudflare Provisioning & 1-Shot .md (Clean Architecture + GitHub Actions + /gop-y) → AI Studio → GitHub → Cloudflare Auto-Deploy → Portfolio Auto-Scan → Client Refinement & Progressive Gemini Upgrade Loop.',
      },
      entries: [
        {
          id: 'adm-sub-1',
          title: {
            vi: 'Giai đoạn 01 — Giải trình Brief, Giải mã PII & Quy ước cặp Link demo → Trang thật',
            en: 'Stage 01 — Visual Brief Rationale, PII Unlock & Leading "demo" URL Rule',
          },
          quickSummary: {
            vi: 'Mở hồ sơ khách, bấm "Giải mã Brief ngay" (nếu đang khóa AES-256-GCM) để hệ thống lấy đúng SĐT/Email tạo tài khoản Backend Demo & link Zalo. Kiểm tra 4 thẻ tóm tắt, phân tách 3/10 Phần nổi – 7/10 Phần chìm và danh sách rủi ro thiếu dữ liệu.',
            en: 'Open the client brief and unlock AES-256-GCM PII if sealed so contextual Demo Backend login & Zalo links populate accurately. Review the 4 executive cards, 3/10 vs 7/10 architecture split, and missing-data risk checks.',
          },
          example: {
            vi: 'Link Demo và Link Trang thật luôn chỉ khác đúng chữ "demo" ở đầu: https://demo.tenmienkhach.com ↔ https://tenmienkhach.com (hoặc https://demo-thuonghieu.duyvo.win ↔ https://thuonghieu.duyvo.win).',
            en: 'Demo and Production URLs differ only by the leading "demo": https://demo.clientdomain.com ↔ https://clientdomain.com (or demo-<slug>.duyvo.win ↔ <slug>.duyvo.win).',
          },
          tip: {
            vi: 'Nếu khách để trống domain riêng, hệ thống tự sinh slug chuẩn không dấu từ tên thương hiệu và đồng bộ sang CRM 360° chỉ với 1 nút bấm.',
            en: 'If no custom domain is provided, a clean slug is auto-generated from the brand name and synced to CRM 360° in one click.',
          },
        },
        {
          id: 'adm-sub-2',
          title: {
            vi: 'Giai đoạn 02 — 1-Click Tạo D1 + KV + R2 (Thay init-cf-project.sh) & Chọn Dịch vụ CF Tự động',
            en: 'Stage 02 — 1-Click Cloudflare Provisioning (D1+KV+R2) & Adaptive CF Services',
          },
          quickSummary: {
            vi: 'Vào Modal Tab 01 → bấm "Tạo ngay D1 + KV + R2 (Thay init-cf-project.sh)" để Edge API (/api/edge/cf-provision-demo) tự tạo hoặc tái sử dụng idempotent D1, KV, R2 (và Queue nếu bật) trên tài khoản Cloudflare, đồng thời tự sinh ADMIN_TOKEN ngẫu nhiên cục bộ. Rà soát/bật-tắt thêm dịch vụ CF tự gợi ý theo ngành (Turnstile, Rate Limit, Images CDN, Cron, Queues, Email, Durable Objects, Stream, Web Analytics).',
            en: 'In Modal Tab 01, click "Provision D1 + KV + R2 (Replaces init-cf-project.sh)" to idempotently create/reuse Cloudflare resources via server-side API and generate a local ADMIN_TOKEN. Toggle any auto-recommended Cloudflare add-ons (Turnstile, Rate Limit, Images CDN, Cron, Queues, Email, Durable Objects, Stream).',
          },
          example: {
            vi: 'Ví dụ quán ăn/đặt lịch sẽ tự bật D1 + KV + R2 + Turnstile + Rate Limit + Images CDN + Cron/Email; mọi dịch vụ nâng cao đều dùng Adapter dự phòng Zero-Crash nên chạy mượt ngay cả trên gói Cloudflare Free.',
            en: 'E.g. booking/F&B briefs auto-select D1 + KV + R2 + Turnstile + Rate Limit + Images CDN + Cron/Email, all guarded by Zero-Crash Clean Architecture adapters.',
          },
          tip: {
            vi: 'Dự phòng Terminal: nếu server chưa cấu hình CLOUDFLARE_API_TOKEN, bạn vẫn chạy được lệnh "init-cf-project.sh demo-<slug>" rồi dán log vào Tab 02 để Regex tự bóc tách D1_ID & KV_ID.',
            en: 'CLI fallback: if CLOUDFLARE_API_TOKEN is not yet configured on the server, run "init-cf-project.sh demo-<slug>" locally and paste the output in Tab 02 for automatic Regex extraction.',
          },
        },
        {
          id: 'adm-sub-3',
          title: {
            vi: 'Giai đoạn 03 — Kích hoạt Token Góp ý & Xuất file .md 1-Shot (Clean Arch + GitHub Actions)',
            en: 'Stage 03 — Activate Feedback Token & Export 1-Shot .md (Clean Arch + GitHub Actions)',
          },
          quickSummary: {
            vi: 'Bấm "Kích hoạt Token nhận góp ý trực tiếp" để nhúng cứng nút Ghim Comment + trang /gop-y vào bản Demo (lưu cả D1 cục bộ lẫn đẩy thẳng về Backend này). Giữ bật checkbox "GitHub Actions CI/CD" để file .md đính kèm sẵn .github/workflows/deploy-cloudflare.yml rồi bấm "Copy .md & Mở AI Studio".',
            en: 'Click "Activate Live Feedback Token" to embed the Floating Comment Pin + /gop-y page directly into the Demo. Keep "GitHub Actions CI/CD" enabled so .github/workflows/deploy-cloudflare.yml is generated automatically, then click "Copy .md & Open AI Studio".',
          },
          example: {
            vi: 'File .md 1-shot đã điền sẵn D1_ID/KV_ID/R2 thật, kiến trúc 3 lớp (src/core/ thuần 0-LLM, src/worker/, src/client/), migrations/0001_init.sql và ensureD1Schema(env.DB) tự tạo bảng ngay lần truy cập đầu tiên.',
            en: 'The 1-shot .md pre-fills real D1/KV/R2 IDs, 3-layer Clean Architecture (pure src/core/, src/worker/, src/client/), migrations/0001_init.sql, and lazy idempotent ensureD1Schema(env.DB).',
          },
          tip: {
            vi: 'Tuyệt đối không dán ADMIN_TOKEN hay CLOUDFLARE_API_TOKEN vào mã nguồn Git hoặc Firestore — file workflow dùng 100% GitHub Secrets (${{ secrets.* }}).',
            en: 'Never commit ADMIN_TOKEN or CLOUDFLARE_API_TOKEN to Git or Firestore — the workflow reads strictly from ${{ secrets.* }}.',
          },
        },
        {
          id: 'adm-sub-4',
          title: {
            vi: 'Giai đoạn 04 — AI Studio → Push GitHub → Cloudflare Auto-Deploy & QA 6 Trụ Cột',
            en: 'Stage 04 — AI Studio → Push GitHub → Cloudflare Auto-Deploy & 6-Pillar QA',
          },
          quickSummary: {
            vi: 'Dán file .md 1 lần vào AI Studio → đợi sinh xong mã nguồn → bấm Push to GitHub. Chọn 1 trong 2 cách Auto-Deploy: (A) Nối repo vào Cloudflare Workers Builds (Build: npm run build · Deploy: npx wrangler deploy) hoặc (B) Thêm 2 GitHub Secrets (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID + tùy chọn ADMIN_TOKEN) để GitHub Actions tự build, chạy migrations/0001_init.sql và deploy mỗi lần push.',
            en: 'Paste the .md once into AI Studio → click Push to GitHub. Auto-deploy via either (A) Cloudflare Workers Builds (Build: npm run build · Deploy: npx wrangler deploy) or (B) GitHub Actions by adding CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID (+ optional ADMIN_TOKEN) in GitHub Secrets.',
          },
          example: {
            vi: 'Trước khi gửi khách, mở Tab 03 (Prompt QA 6 Trụ Cột — đặt Temperature 0.1–0.2) để AI Studio tự rà soát Luồng chính, Edge Cases, OWASP/0-LLM, Hiệu năng KV, Mobile 375px và Clean Architecture; sau đó test nhanh đăng nhập Backend Demo & gửi thử 1 góp ý tại /gop-y.',
            en: 'Before handoff, run the Tab 03 6-Pillar QA Audit (Temp 0.1–0.2) covering Core Flows, Edge Cases, OWASP/Zero-LLM, KV Perf, Mobile 375px, and Clean Architecture, then test Demo Backend login and /gop-y.',
          },
          tip: {
            vi: 'Khi chạy GitHub Actions lần đầu, Worker tự chạy migration D1 remote và đồng bộ Secret ADMIN_TOKEN — không cần mở Terminal máy cá nhân.',
            en: 'On first GitHub Actions run, D1 remote migrations and ADMIN_TOKEN secret sync execute automatically with zero local CLI steps.',
          },
        },
        {
          id: 'adm-sub-5',
          title: {
            vi: 'Giai đoạn 05 — Tự Quét Link Demo Live vào Thư viện Dự án & Bàn giao Zalo Khách',
            en: 'Stage 05 — Auto-Scan Live Demo into Portfolio Library & Send Zalo Handoff',
          },
          quickSummary: {
            vi: 'Mở Tab 04 trong Modal → dán URL Demo vừa live → bấm "Quét Demo Live & Lưu Thư viện" (/api/edge/portfolio-scrape, 100% code thuần). Hệ thống tự bóc tách tiêu đề, mô tả, ảnh đại diện, màu sắc, tính năng và lưu vào Thư viện Dự án kèm Mã khách (clientRequestCode) + Link Trang thật tương ứng (productionUrl).',
            en: 'Open Modal Tab 04 → enter the live Demo URL → click "Scan Demo Live & Save Library" (100% pure code) to extract metadata, cover image, and features into Portfolio Projects linked with clientRequestCode and productionUrl.',
          },
          example: {
            vi: 'Mặc định bản Demo mới lưu ở trạng thái nháp ẩn ("hidden") để không lộ ra trang chủ trước khi khách đồng ý; ngay bên dưới bấm "Copy tin Zalo bàn giao" để gửi Link Demo + Tài khoản Backend (Email/SĐT khách) + hướng dẫn góp ý tại /gop-y.',
            en: 'New demos save as hidden drafts by default until client approval; right below, copy the pre-filled Zalo handoff message with Demo URL, contextual Backend login, and /gop-y instructions.',
          },
          tip: {
            vi: 'Bấm "Mở Zalo khách" sẽ mở thẳng hội thoại zalo.me/<SĐT> để dán tin bàn giao trong 3 giây.',
            en: 'Click "Open Client Zalo" to launch zalo.me/<phone> directly and paste the handoff message in seconds.',
          },
        },
        {
          id: 'adm-sub-6',
          title: {
            vi: 'Giai đoạn 06 — Vòng lặp Tinh chỉnh theo Góp ý Khách (Comment → .md v2/v3 → Chốt đơn)',
            en: 'Stage 06 — Client Feedback Refinement Loop (Comments → .md v2/v3 → Go Live)',
          },
          quickSummary: {
            vi: 'Khi khách góp ý bằng nút Ghim điểm, trang /gop-y hoặc nhắn Zalo, mở Tab 05 trong Modal. Toàn bộ góp ý (D1 + Firestore + ghi chú Admin) tự gom theo mức ưu tiên P0/P1/P2 để bấm xuất tức thì file "refine-demo-<slug>-v<N>-aistudio.md" kèm chỉ thị Anti-Regression chống phá vỡ code đang chạy.',
            en: 'When clients leave pinned comments, /gop-y submissions, or Zalo notes, open Modal Tab 05. All signals aggregate by P0/P1/P2 priority to export "refine-demo-<slug>-v<N>-aistudio.md" with strict anti-regression guardrails.',
          },
          example: {
            vi: 'Dán file refine v2 vào AI Studio → Push GitHub → GitHub Actions/Cloudflare tự deploy bản mới trong ~1 phút → bấm "Copy tin Zalo báo đã sửa v2" và đánh dấu đợt góp ý "Đã xử lý (resolved)".',
            en: 'Paste refine v2 into AI Studio → Push GitHub → auto-redeploy in ~1 min → copy the Zalo v2 update notice and mark the batch resolved.',
          },
          tip: {
            vi: 'Khi khách chốt đơn, chỉ cần trỏ tên miền thật (bỏ chữ "demo" đầu) vào cùng Cloudflare Worker & chuyển trạng thái dự án trong Thư viện sang "published" nếu khách cho phép trưng bày.',
            en: 'Upon deal sign-off, attach the production custom domain (removing leading "demo") to the same Cloudflare Worker and optionally publish the project in Portfolio.',
          },
        },
        {
          id: 'adm-sub-7',
          title: {
            vi: 'Giai đoạn 07 — Vòng lặp Nâng cấp Dần (Gemini Phân tích → .md → AI Studio → Deploy → Nâng cấp 1, 2, 3...)',
            en: 'Stage 07 — Progressive Kaizen Upgrade Loop (Gemini Audit → .md → AI Studio → Deploy → Round 1, 2, 3...)',
          },
          quickSummary: {
            vi: 'Tiếp bước ngay sau bản Demo live: mở Tab 06 (Vòng Nâng cấp) trong Modal hoặc bấm trực tiếp "Copy Link Demo & Mở Gemini" tại Bước 07. Hệ thống tự chép Link Demo đang chạy + Prompt phân tích Vòng #N gửi vào Task Gemini (https://gemini.google.com/app/f3481b8ea9661b4f?hl=vi) → dán đề xuất .md Gemini trả về vào Bước B → copy file upgrade-demo-<slug>-nangcap-<N>-aistudio.md (đã bọc Anti-Regression + giữ nguyên Cloudflare D1/KV/R2) dán vào AI Studio → Deploy.',
            en: 'Right after the Demo goes live, open Modal Tab 06 (Upgrade Loop) or click "Copy Demo Link & Open Gemini" in Step 07. Send the live Demo URL + round-aware audit prompt to your Gemini analysis task → paste Gemini’s .md proposal → copy the anti-regression upgrade .md into AI Studio → Deploy → advance to Round #N+1.',
          },
          example: {
            vi: 'Nâng cấp #1 làm sắc nét Hero/CTA, Mobile 375px & luồng chính → Deploy → bấm "Hoàn tất Deploy Nâng cấp #1 → Sang Vòng #2". Nâng cấp #2 tự đính kèm tóm tắt Vòng #1 để Gemini không lặp lại và nâng tiếp chiều sâu 7/10 vận hành, SEO & tốc độ.',
            en: 'Upgrade #1 sharpens Hero/CTA, Mobile 375px & core flows → Deploy → advance to Upgrade #2, which automatically injects Round #1 history so Gemini builds progressively instead of repeating itself.',
          },
          tip: {
            vi: 'Sau mỗi vòng nâng cấp quan trọng, bấm "Quét lại Demo Live vào Thư viện" ngay tại Bước D để cập nhật ảnh bìa và thông số mới nhất.',
            en: 'After each major upgrade deploy, click "Re-scan Live Demo to Library" in Step D to keep the showcase snapshot fresh.',
          },
        },
      ],
    },
    config: {
      pageTitle: {
        vi: 'Cẩm nang Tab Cấu hình Hệ thống',
        en: 'System Config & Flags Playbook',
      },
      intro: {
        vi: 'Nơi quản lý tập trung mọi thông số vận hành, Webhook bảo mật và các cờ bật/tắt tính năng cho Frontend mà không cần sửa code.',
        en: 'Centralized place for site settings, private Webhook URL, feature toggles, and extensible key-value parameters.',
      },
      entries: [
        {
          id: 'adm-cfg-1',
          title: { vi: 'Cách gắn Webhook nhận thông báo tức thì', en: 'Connecting a Webhook (Sheets / Make / Telegram)' },
          quickSummary: {
            vi: 'Dán URL Google Apps Script hoặc Make.com vào ô Webhook URL (lưu riêng trong collection bảo mật chỉ Admin đọc được).',
            en: 'Paste your Google Apps Script or Make.com endpoint. Stored in admin-only Firestore collection so visitors never see it.',
          },
          example: {
            vi: 'URL Google Apps Script dạng: https://script.google.com/macros/s/.../exec',
            en: 'Example Make webhook: https://hook.eu2.make.com/xxxxxxxx',
          },
          tip: {
            vi: 'Khi nâng cấp thêm tính năng mới sau này, dùng mục "Thông số mở rộng (Key-Value)" để lưu cấu hình ngay mà không cần đổi cấu trúc DB.',
            en: 'Use Custom Key-Value Entries to store new flags or parameters cleanly as your platform grows.',
          },
        },
      ],
    },
    catalog: {
      pageTitle: {
        vi: 'Cẩm nang Tab Danh mục & Link Demo',
        en: 'Catalog & Demo Links Playbook',
      },
      intro: {
        vi: 'Chỉnh sửa tên/mô tả song ngữ Anh-Việt cho từng lựa chọn trên Frontend và gắn link Demo trực quan để khách bấm xem hiểu ngay.',
        en: 'Edit bilingual VI/EN labels for form options, toggle visibility, and map internal or custom live Demo URLs.',
      },
      entries: [
        {
          id: 'adm-cat-1',
          title: { vi: 'Dùng trang Demo nội bộ hay gắn link ngoài?', en: 'Built-in Demo pages vs Custom URLs' },
          quickSummary: {
            vi: 'Mặc định 6 phong cách (gồm cả Nail & Spa) đều gắn sẵn trang Demo tương tác dùng chung tên miền ytuongkh.duyvo.win. Nếu bạn có web thực tế muốn khoe, chỉ cần dán vào ô "Link Demo ngoài".',
            en: 'All 6 styles (including Nail & Spa) ship with interactive demos on ytuongkh.duyvo.win. Paste a Custom Demo URL anytime to override with a live client site.',
          },
          example: {
            vi: 'Bấm nút "Copy link Zalo" cạnh từng phong cách để lấy đường dẫn https://ytuongkh.duyvo.win/?demo=luxury_premium&lang=vi gửi thẳng cho khách.',
            en: 'Click "Copy Zalo Link" to share https://ytuongkh.duyvo.win/?demo=luxury_premium&lang=en directly with prospects.',
          },
          tip: {
            vi: 'Luôn điền đủ cả Tiếng Việt và Tiếng Anh để giao diện khách chuyển đổi ngôn ngữ không bị trống chữ.',
            en: 'Fill both VI and EN fields so switching languages stays seamless across every option.',
          },
        },
      ],
    },
    playbook: {
      pageTitle: {
        vi: 'Cẩm nang Tab Biên tập Hướng dẫn',
        en: 'Contextual Playbook Editor Guide',
      },
      intro: {
        vi: 'Cập nhật nhanh nội dung "Cẩm nang bước này" và các hộp giải thích dấu (?) ở Frontend cũng như hướng dẫn vận hành Backend.',
        en: 'Customize step-by-step client help drawers and (?) technical tooltips in both Vietnamese and English.',
      },
      entries: [
        {
          id: 'adm-pb-1',
          title: { vi: 'Nguyên tắc viết cẩm nang dễ hiểu cho khách', en: 'Writing jargon-free client help' },
          quickSummary: {
            vi: 'Mỗi mục nên viết theo công thức 3 phần ngắn: 1 câu giải thích dễ hiểu + 1 ví dụ đời thực + 1 mẹo chọn nhanh.',
            en: 'Follow the 3-part formula: 1 plain sentence + 1 real-life example + 1 quick selection tip.',
          },
          example: {
            vi: 'Thay vì nói "Headless CMS API", hãy viết: "Trang quản trị giúp bạn tự đăng bài dễ như Facebook".',
            en: 'Instead of "Headless CMS", write: "An admin panel to publish news and edit prices without coding".',
          },
          tip: {
            vi: 'Bấm "Lưu cẩm nang" sẽ cập nhật tức thì lên Frontend cho tất cả khách hàng đang truy cập.',
            en: 'Clicking Save immediately updates the live Frontend help drawer for all visitors.',
          },
        },
        {
          id: 'adm-pb-2',
          title: {
            vi: 'Đồng bộ Cẩm nang Vận hành Backend theo Workflow mới nhất',
            en: 'Sync Backend Playbooks to the Latest Workflow',
          },
          quickSummary: {
            vi: 'Khi hệ thống nâng cấp quy trình tạo Demo (1-Click Cloudflare D1/KV/R2, GitHub Actions CI/CD, Quét Demo Live, Tinh chỉnh .md v2), chuyển sang mục "Cẩm nang Vận hành (Backend)" và bấm "Đồng bộ Workflow mới nhất & Lưu" để cập nhật tức thì dữ liệu trên Firestore.',
            en: 'Whenever the Demo workflow upgrades (1-Click Cloudflare provisioning, GitHub Actions CI/CD, Auto-Scan, Refinement loop), switch to "Backend Tab Playbooks" and click "Sync Latest Workflow & Save" to update Firestore immediately.',
          },
          example: {
            vi: 'Bạn cũng có thể chỉnh sửa trực tiếp từng bước (Entry #1..#6) cho từng tab Backend hoặc nạp lại bản mới nhất riêng cho 1 tab mà không ghi đè các ghi chú nội bộ ở tab khác.',
            en: 'You can edit individual entries per Backend tab or sync just the active tab without overwriting custom notes in other tabs.',
          },
          tip: {
            vi: 'Mọi thay đổi sau khi lưu sẽ hiển thị ngay lập tức khi bấm nút "Cẩm nang tab này" ở góc trên thanh công cụ Admin.',
            en: 'Saved changes immediately appear in the "Tab Playbook" drawer on the Admin top bar.',
          },
        },
      ],
    },
    ai_agents: {
      pageTitle: {
        vi: 'Cẩm nang Tab AI Agents & Ngân sách Token',
        en: 'AI Agents & Token Budget Playbook',
      },
      intro: {
        vi: 'Điều phối các AI Agent theo dạng module cắm-rút, định tuyến 3 tầng model và đặt trần ngân sách để tối ưu chi phí vận hành dài hạn.',
        en: 'Orchestrate modular AI agents with 3-tier model routing, hash caching, token caps, and scheduled Cron cycles.',
      },
      entries: [
        {
          id: 'adm-ai-1',
          title: { vi: 'Nguyên tắc tiết kiệm Token tự động 3 tầng', en: 'How 3-tier Token Cost Optimization works' },
          quickSummary: {
            vi: 'Tác vụ nền/lọc spam dùng model siêu nhẹ (Eco); phân tích hồ sơ dùng model cân bằng (Standard); khi đạt ngưỡng cảnh báo (vd 80% hạn mức ngày), hệ thống tự hạ cấp xuống Eco và ưu tiên trả kết quả từ Hash Cache (0 token).',
            en: 'Background triage runs on Eco tier; brief analysis runs on Standard; above your warning threshold (e.g. 80%), non-critical tasks auto-downgrade or return 0-token cached results.',
          },
          example: {
            vi: 'Nếu Admin bấm phân tích lại cùng một hồ sơ chưa thay đổi nội dung trong vòng 72 giờ, Hash Cache trả kết quả tức thì không tốn thêm token nào.',
            en: 'Re-running an analyzer on an unchanged brief within 72h hits Hash Cache instantly at zero token cost.',
          },
          tip: {
            vi: 'Khóa GEMINI_API_KEY luôn nằm an toàn trong Cloudflare/Server Secrets — không bao giờ nhập khóa API lên trình duyệt.',
            en: 'GEMINI_API_KEY stays strictly inside server/Cloudflare Secrets and is never entered in the browser UI.',
          },
        },
      ],
    },
    security_edge: {
      pageTitle: {
        vi: 'Cẩm nang Tab Bảo mật, Nén ảnh & Hạ tầng Edge',
        en: 'Security, Compression & Edge Playbook',
      },
      intro: {
        vi: 'Quản lý tập trung mọi công tắc nén ảnh Canvas (PRD2), chế độ gửi Google Apps Script Webhook, mã hoá AES-256-GCM và lá chắn chống Bot / AI Scraper.',
        en: 'Centralized switches for PRD2 Canvas image compression, Google Apps Script webhook mode, AES-256-GCM PII encryption, and Anti-Bot / Anti-Scraper shields.',
      },
      entries: [
        {
          id: 'adm-sec-1',
          title: { vi: 'Chọn chế độ Webhook: Trực tiếp GAS hay Edge Proxy?', en: 'Webhook Mode: Direct GAS vs Edge Proxy' },
          quickSummary: {
            vi: 'Chế độ "Trực tiếp GAS (text/plain)" gửi thẳng từ trình duyệt sang Google Apps Script tránh lỗi CORS preflight (chuẩn PRD2). Chế độ "Edge Proxy" đi qua Cloudflare Worker giúp giấu hoàn toàn URL Webhook khỏi trình duyệt.',
            en: '"Direct GAS (text/plain)" posts straight to Google Apps Script without CORS preflight (PRD2). "Edge Proxy" routes through Cloudflare Worker to hide your Webhook URL completely.',
          },
          example: {
            vi: 'Khi bật mã hoá AES-256-GCM, SĐT/Zalo và Email khách hàng được mã hoá thành phong bì enc:v1:... trước khi lưu Firestore và chỉ tự động giải mã khi Admin đăng nhập.',
            en: 'With AES-256-GCM enabled, client phone and email are sealed as enc:v1:... before Firestore write and decrypted only for the signed-in Admin.',
          },
          tip: {
            vi: 'Bật đồng thời Honeypot + Time-Trap (4 giây) + Anti-AI-Scraper để chặn 95% bot tự động mà khách hàng thật không phải bấm captcha rườm rà.',
            en: 'Enable Honeypot + 4s Time-Trap + Anti-Scraper together to block automated bots invisibly without annoying real prospects.',
          },
        },
        {
          id: 'adm-sec-2',
          title: {
            vi: 'Cấu hình Secret cho 1-Click Tạo Hạ tầng Cloudflare (D1 + KV + R2) & CI/CD',
            en: 'Server Secrets for 1-Click Cloudflare Provisioning (D1+KV+R2) & CI/CD',
          },
          quickSummary: {
            vi: 'Để nút "Tạo ngay D1 + KV + R2" trong Modal Tạo Demo chạy hoàn toàn tự động qua Cloudflare REST API v4 (thay init-cf-project.sh), cần nạp 2 biến bí mật ở phía Worker/Server: CLOUDFLARE_ACCOUNT_ID và CLOUDFLARE_API_TOKEN (quyền Account: D1 Edit, Workers KV Storage Edit, Workers R2 Storage Edit, Workers Scripts Edit).',
            en: 'To enable 1-Click D1/KV/R2 provisioning via Cloudflare REST API v4 (replacing init-cf-project.sh), configure CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (Account D1/KV/R2/Workers Scripts Edit) as server/Worker secrets.',
          },
          example: {
            vi: 'Lệnh nạp nhanh bằng Wrangler: wrangler secret put CLOUDFLARE_ACCOUNT_ID và wrangler secret put CLOUDFLARE_API_TOKEN. Trạng thái kết nối hiển thị ngay tại bảng kiểm tra Edge Runtime.',
            en: 'Set via Wrangler: wrangler secret put CLOUDFLARE_ACCOUNT_ID and wrangler secret put CLOUDFLARE_API_TOKEN. Live status shows in the Edge Runtime panel.',
          },
          tip: {
            vi: 'ADMIN_TOKEN của từng dự án Demo chỉ sinh bằng Web Crypto trên trình duyệt Admin và nạp qua Cloudflare/GitHub Secrets — tuyệt đối không lưu vào Firestore hay repo Git.',
            en: 'Each Demo ADMIN_TOKEN is generated via Web Crypto locally and stored only in Cloudflare/GitHub Secrets — never in Firestore or Git.',
          },
        },
      ],
    },
    seo_studio: {
      pageTitle: {
        vi: 'Cẩm nang Tab Quản trị SEO Toàn diện (Frontend & Edge)',
        en: 'Full-Stack SEO Studio Playbook (Frontend & Edge)',
      },
      intro: {
        vi: 'Quản lý tập trung thẻ Title/Description song ngữ VI-EN, OpenGraph chia sẻ Zalo/Facebook, Schema.org JSON-LD, robots.txt và sitemap.xml động đồng bộ thẳng lên Cloudflare Edge KV.',
        en: 'Manage bilingual VI/EN meta tags, OpenGraph social cards, Schema.org JSON-LD, dynamic robots.txt, and XML sitemaps synced to Firestore and Cloudflare Edge KV.',
      },
      entries: [
        {
          id: 'adm-seo-1',
          title: {
            vi: 'Quy tắc vàng để đạt 100/100 điểm SEO chuẩn Google',
            en: 'Checklist for 100/100 Technical & On-Page SEO',
          },
          quickSummary: {
            vi: 'Giữ thẻ Title 30–60 ký tự, Meta Description 120–160 ký tự, bật Schema.org JSON-LD + FAQPage và bật Edge HTMLRewriter để bot tìm kiếm đọc được ngay từ byte đầu tiên.',
            en: 'Keep Titles 30–60 chars, Descriptions 120–160 chars, enable Schema.org JSON-LD + FAQPage, and keep Edge HTMLRewriter active for first-byte crawler visibility.',
          },
          example: {
            vi: 'Sau khi lưu, bấm kiểm tra trực tiếp /sitemap.xml và /robots.txt để xác nhận các tuyến /admin, /client, /deal luôn được khóa noindex an toàn.',
            en: 'After saving, open /sitemap.xml and /robots.txt directly to verify public URLs are listed while /admin, /client, and /deal remain blocked.',
          },
          tip: {
            vi: 'Mỗi lần bấm "Lưu & Đồng bộ Edge", cấu hình SEO sẽ cập nhật tức thì vào Firestore và Cloudflare KV mà không cần build lại code.',
            en: 'Clicking "Save & Sync Edge" updates both Firestore and Cloudflare KV instantly with zero rebuild required.',
          },
        },
      ],
    },
    portfolio_projects: {
      pageTitle: {
        vi: 'Cẩm nang Tab Dự án Web đã làm & Plugin Quét URL Code thuần',
        en: 'Completed Web Projects & Pure-Code URL Plugin Playbook',
      },
      intro: {
        vi: 'Thêm mới và biên tập các dự án web thực tế hiển thị ngoài trang chủ. Chỉ cần dán đường link web, plugin 100% code thuần tại Edge sẽ tự động bóc tách tiêu đề, mô tả, ảnh đại diện, màu thương hiệu, tính năng và kiểm tra khả năng nhúng iframe.',
        en: 'Manage live showcase websites on the homepage. Paste any HTTPS link and the 100% deterministic Edge plugin extracts title, description, cover image, theme color, headings, and iframe embed compatibility automatically.',
      },
      entries: [
        {
          id: 'adm-port-1',
          title: {
            vi: 'Thêm dự án mới trong 10 giây bằng Plugin Code thuần',
            en: 'Import a live project in 10 seconds (100% Pure Code)',
          },
          quickSummary: {
            vi: 'Dán URL (vd: https://tenmien.com/) → Bấm "Quét & Nhập bằng Code thuần" → Kiểm tra lại 4 thẻ tính năng vừa bóc tách → Bấm "Lưu lên Firestore" để xuất bản ngay ra Frontend.',
            en: 'Paste any public HTTPS URL → Click "Scrape with Pure Code" → Review the structured feature cards → Save to Firestore to publish immediately.',
          },
          example: {
            vi: 'Ba dự án mẫu chuẩn ban đầu: daythemnhantri.com, langthangboston.com, toankhaisang.app.',
            en: 'Initial live showcase projects: daythemnhantri.com, langthangboston.com, toankhaisang.app.',
          },
          tip: {
            vi: 'Plugin tự kiểm tra header X-Frame-Options & CSP frame-ancestors để bật chế độ khung xem phù hợp mà không gây lỗi khung trắng cho khách.',
            en: 'The plugin automatically inspects X-Frame-Options and CSP frame-ancestors to configure the live preview frame cleanly.',
          },
        },
        {
          id: 'adm-port-2',
          title: {
            vi: 'Đồng bộ tự động từ Bước 05 Tạo Demo (Gắn Mã Khách & Link Trang Thật)',
            en: 'Auto-Synced Live Demos (Client Code & Production URL Mapping)',
          },
          quickSummary: {
            vi: 'Khi Admin bấm "Quét Demo Live & Lưu Thư viện" ở Tab 04 của Modal Tạo Demo, dự án sẽ tự động xuất hiện tại đây kèm nhãn DEMO, Mã hồ sơ khách (clientRequestCode) và Link Trang thật dự kiến (productionUrl — bỏ chữ "demo" đầu).',
            en: 'When Admin clicks "Scan Demo Live & Save Library" in Demo Modal Tab 04, the project appears here tagged with DEMO, clientRequestCode, and planned productionUrl.',
          },
          example: {
            vi: 'Mặc định Demo mới được lưu dạng ẩn ("hidden") để quản lý nội bộ; sau khi khách chốt đơn và lên domain thật, chỉ cần đổi URL chính sang productionUrl và chuyển trạng thái sang "published".',
            en: 'New demos default to "hidden" for internal review; once the client signs off and launches on the production domain, switch the live URL to productionUrl and publish.',
          },
          tip: {
            vi: 'Bấm "Quét lại URL" bất cứ lúc nào sau khi khách duyệt bản tinh chỉnh v2/v3 để cập nhật ảnh bìa và tiêu đề mới nhất.',
            en: 'Re-scrape the URL after v2/v3 refinement deploys to refresh cover image and metadata in one click.',
          },
        },
      ],
    },
    refinement_hub: {
      pageTitle: {
        vi: 'Cẩm nang Quy trình Tinh chỉnh Demo & Làm việc thông minh 1-Click',
        en: 'Smart Demo Refinement & 1-Click Launchpad Playbook',
      },
      intro: {
        vi: 'Tổng hợp tự động toàn bộ ghim góp ý trực quan từ khách trên Demo Sandbox hoặc Cloudflare Worker rời theo chu kỳ phút cài đặt, sau đó kích hoạt 1-Click mở đồng loạt 3 tab + biên dịch Prompt chuẩn AI Studio + Auto-Copy.',
        en: 'Automatically batches visual feedback pins from live demos or external Cloudflare Workers on a configurable timer, then runs 1-Click Smart Launch (3 workspace tabs + AI Studio Master Prompt + Auto-Copy).',
      },
      entries: [
        {
          id: 'adm-refinement-1',
          title: {
            vi: 'Gắn 3 đường dẫn dự án & nhúng 1 dòng Script lên Worker',
            en: 'Link 3 Workspace URLs & Embed 1-Line Worker Script',
          },
          quickSummary: {
            vi: 'Nhập Link AI Studio, GitHub Repo và Cloudflare Worker vào dự án. Sao chép 1 dòng Script nhúng dán vào cuối <body> bản Worker rời để khách chấm ghim trực tiếp đổ về đây.',
            en: 'Save AI Studio, GitHub Repo, and Cloudflare Worker URLs per project. Copy the 1-line Shadow-DOM embed script into any external Worker demo to stream client pins directly here.',
          },
          example: {
            vi: 'Khi chuông thông báo báo có đợt sẵn sàng, bấm "Khởi động Làm việc thông minh" → hệ thống mở sẵn 3 tab & copy Prompt, bạn chỉ cần Ctrl+V vào AI Studio.',
            en: 'When the top-bar bell signals a ready batch, click "Start Smart Workflow" to open all 3 tabs and auto-copy the compiled AI Studio prompt.',
          },
          tip: {
            vi: 'Cho phép Pop-up 1 lần duy nhất cho domain quản trị trên trình duyệt để mở mượt đồng loạt cả 3 tab làm việc.',
            en: 'Allow pop-ups once for your Admin domain so all 3 workspace tabs open together without interruption.',
          },
        },
        {
          id: 'adm-refinement-2',
          title: {
            vi: 'Kết nối trực tiếp với Modal Tạo Demo (Kích hoạt Token ở Tab 01 → Xuất .md Sửa ở Tab 05)',
            en: 'Direct Sync with Demo Modal (Tab 01 Token Activation → Tab 05 Instant Refine .md)',
          },
          quickSummary: {
            vi: 'Không cần copy dán script thủ công nữa: chỉ cần bấm "Kích hoạt Token nhận góp ý trực tiếp" ở Bước 01 của Modal Tạo Demo, toàn bộ Widget Ghim Comment + trang /gop-y sẽ được nhúng cứng vào bản Demo đầu tiên và đổ thẳng dữ liệu về cả tab này lẫn Bước 05 của hồ sơ khách.',
            en: 'No manual script pasting needed: click "Activate Live Feedback Token" in Demo Modal Tab 01 to hard-embed the Comment Pin Widget + /gop-y page straight into the first Demo build, streaming feedback here and into Modal Tab 05.',
          },
          example: {
            vi: 'Xuất file refine-demo-<slug>-v2-aistudio.md → dán AI Studio → Push GitHub (GitHub Actions tự deploy lại Cloudflare) → quay lại bấm đánh dấu đợt góp ý "Đã xử lý (resolved)" & gửi tin Zalo báo khách.',
            en: 'Export refine-demo-<slug>-v2-aistudio.md → paste into AI Studio → Push GitHub (auto-redeploys Cloudflare) → mark the batch resolved and notify the client on Zalo.',
          },
          tip: {
            vi: 'Nên ghi thêm nhận xét trao đổi trực tiếp qua Zalo vào ô "Ghi chú nhanh của Admin" ở Bước 05 để AI Studio xử lý gộp 1 lần sạch sẽ.',
            en: 'Log quick client Zalo remarks in Modal Tab 05 so AI Studio applies both pinned comments and Zalo requests in one clean pass.',
          },
        },
      ],
    },
    architect_studio: {
      pageTitle: {
        vi: 'Cẩm nang Studio Kiến trúc Clean Architecture, POS/Thuế VN & Tech Radar',
        en: 'Clean Architecture Studio, POS/VN Tax & Idle Tech Radar Playbook',
      },
      intro: {
        vi: 'Quản trị khung kiến trúc Cloudflare + Google miễn phí tối đa, kéo-thả ưu tiên Menu/Module, chạy POS + Kho + Khai báo Thuế VN bằng Code Server 0-Token, đồng bộ trực tiếp Google Sheets/Calendar và tự học công nghệ mới khi server rảnh.',
        en: 'Design zero-cost Cloudflare + Google Clean Architecture stacks, drag-and-drop navigation priorities, run 0-token POS/Inventory/VN Tax, sync live Google Sheets/Calendar, and auto-learn updates via Idle Tech Radar.',
      },
      entries: [
        {
          id: 'adm-arch-1',
          title: {
            vi: 'Kéo-thả Menu & Nạp Bộ DNA Kiến trúc vào mọi bản RPD Demo',
            en: 'Drag-and-Drop Navigation & Auto-Inject Architecture DNA into RPDs',
          },
          quickSummary: {
            vi: 'Kéo-thả thứ tự ưu tiên Menu & Module phù hợp UserFlow/DataFlow rồi bấm "Lưu Cấu hình D1". Mọi file RPD xuất cho Google AI Studio sẽ tự động đính kèm Bộ DNA này.',
            en: 'Reorder Menu & Module priorities to match UserFlow/DataFlow and save to D1. Every exported AI Studio RPD automatically injects this Clean Architecture DNA.',
          },
          example: {
            vi: 'Bật Cloudflare Workers + D1 + KV + R2, sắp xếp "POS & Kho" lên ưu tiên #2 → AI dựng Demo chuẩn Clean Architecture ngay từ lần đầu.',
            en: 'Enable Cloudflare Workers + D1 + KV + R2 and drag POS/Inventory to priority #2 to guide Demo generation cleanly.',
          },
          tip: {
            vi: 'Luôn kiểm tra Tech Radar (0-Token RSS + AI khi dư hạn mức) và bấm "Nạp vào DNA" cho các kỹ thuật mới hữu ích.',
            en: 'Review Idle Tech Radar suggestions and click "Adopt into DNA" to continuously upgrade all future client demos.',
          },
        },
      ],
    },
    demo_sandbox: {
      pageTitle: {
        vi: 'Cẩm nang Phân nhóm Khách thử Demo & Chăm sóc CRM',
        en: 'Interactive Demo Sandbox & Visitor CRM Playbook',
      },
      intro: {
        vi: 'Theo dõi hành vi khách hàng chỉnh sửa trực tiếp các mẫu web demo, tự động phân thành 4 nhóm tâm lý mua hàng (Khách vãng lai, Khách tiềm năng, Khách quay lại, Khách đã đăng ký) và áp dụng kịch bản chốt đơn phù hợp.',
        en: 'Track visitors editing interactive demo sandboxes, automatically segment them into 4 buying-intent tiers (Anonymous, Potential, Returning, Registered), and apply tailored conversion playbooks.',
      },
      entries: [
        {
          id: 'adm-sandbox-1',
          title: {
            vi: 'Quy tắc phân nhóm 4 tầng & ưu tiên liên hệ',
            en: '4-Tier Visitor Segmentation & Follow-up Priority',
          },
          quickSummary: {
            vi: 'Khách đã đăng ký (để lại tên + Email/Zalo/Messenger/SĐT) được ưu tiên gọi/nhắn trong 15 phút kèm bản nháp giao diện họ vừa tự thiết kế. Khách tiềm năng (chỉnh sửa sâu >= 3 thao tác) và Khách quay lại (>= 2 phiên) cần kích hoạt ưu đãi dùng thử hoặc mời lưu nháp đám mây.',
            en: 'Registered visitors (Name + Email/Zalo/Messenger/Phone) get top-priority outreach within 15 minutes referencing their customized draft. Potential (>= 3 edits) and Returning (>= 2 visits) visitors receive targeted cloud-save prompts.',
          },
          example: {
            vi: 'Bấm nút "Copy kịch bản chốt đơn" ngay trên từng dòng khách để lấy sẵn lời chào cá nhân hoá theo đúng mẫu web và thương hiệu khách vừa gõ thử.',
            en: 'Use "Copy outreach script" on any visitor row to copy a personalized message referencing the exact demo template and brand name they customized.',
          },
          tip: {
            vi: 'Dữ liệu khách chỉnh sửa được lưu nhẹ ở localStorage của khách và đồng bộ về Edge API /api/sandbox/sessions để không gây nặng database chính.',
            en: 'Visitor edits persist lightly in browser localStorage and sync to Edge API /api/sandbox/sessions to keep primary Firestore lean.',
          },
        },
      ],
    },
    core_hub: {
      pageTitle: {
        vi: 'Cẩm nang Lõi Core Đa Nhu Cầu (CMS, Bán hàng & Đơn hàng)',
        en: 'Multi-Purpose Core Hub Playbook (CMS, Commerce & Orders)',
      },
      intro: {
        vi: 'Điều hành tập trung bài viết CMS, danh mục sản phẩm/gói dịch vụ, duyệt trạng thái đơn hàng và đẩy bản chiếu mới lên Cloudflare Edge Cache (KV/SWR).',
        en: 'Centrally manage CMS articles, storefront products, order fulfillment statuses, and push fresh snapshots to Cloudflare Edge Cache (KV/SWR).',
      },
      entries: [
        {
          id: 'adm-core-1',
          title: {
            vi: 'Đồng bộ Hybrid Firestore → Cloudflare Edge Cache',
            en: 'Hybrid Firestore → Cloudflare Edge Cache Sync',
          },
          quickSummary: {
            vi: 'Mỗi khi Admin xuất bản bài viết CMS hoặc cập nhật sản phẩm mới, hệ thống ghi chuẩn vào Firestore và tự động gọi /api/core/public-feed/sync để làm mới bộ nhớ đệm Edge.',
            en: 'Whenever Admin publishes a CMS article or updates a product, Firestore stores the source of truth and automatically refreshes /api/core/public-feed/sync.',
          },
          example: {
            vi: 'Bấm nút "Đẩy Cloudflare Edge Cache" trên đầu trang bất cứ lúc nào để làm ấm bộ nhớ đệm cho toàn bộ khách truy cập.',
            en: 'Click "Push Edge Cache" anytime to warm the public SWR/KV feed for incoming visitors.',
          },
          tip: {
            vi: 'Các phân hệ Kế toán thu chi và Khai báo thuế VN đã được khai báo sẵn chuẩn Plugin Contract trong tab Mô-đun & Mở rộng để cắm thêm nhanh khi cần.',
            en: 'Accounting and VN Tax modules are pre-declared in the Plugin Registry contract for seamless drop-in expansion.',
          },
        },
      ],
    },
    project_crm: {
      pageTitle: {
        vi: 'Cẩm nang Quản lý Khách hàng & Dòng thời gian Dự án 360°',
        en: '360° Client & Web-Project Lifecycle Timeline Playbook',
      },
      intro: {
        vi: 'Theo dõi xuyên suốt 6 giai đoạn từ Nhận yêu cầu → Tư vấn → Demo → Cọc → Nâng cấp → Bảo hành. Lưu gọn mọi ý tưởng khách chia sẻ, yêu cầu chỉnh sửa và bước kỹ thuật đã làm trên một dòng thời gian duy nhất.',
        en: 'Track every web project across 6 stages from Intake to Warranty with a unified chronological log of client ideas, revisions, technical steps, and care touchpoints.',
      },
      entries: [
        {
          id: 'adm-pcrm-1',
          title: {
            vi: 'Ghi vết Ý tưởng → Yêu cầu sửa → Bước kỹ thuật',
            en: 'Trace Idea → Revision Request → Technical Step',
          },
          quickSummary: {
            vi: 'Ghim các ý tưởng cốt lõi khách chia sẻ để không quên gu thẩm mỹ khi nâng cấp sau này. Khi hoàn thành một yêu cầu chỉnh sửa, bấm "Xong & Ghi kỹ thuật" để tự động lưu mốc kỹ thuật.',
            en: 'Pin core client ideas so design preferences remain visible months later. Click "Done & Log Tech Step" on any revision to keep an auditable engineering log.',
          },
          example: {
            vi: 'Gõ bất kỳ từ khóa nào (tên khách, tên miền, hoặc chi tiết ý tưởng như "bảng giá", "An Cường") vào ô tìm kiếm để tìm xuyên suốt cả dự án lẫn dòng thời gian.',
            en: 'Search any keyword (client name, domain, or an idea keyword) to find matching projects across both profile fields and timeline logs.',
          },
          tip: {
            vi: 'Từ tab Hồ sơ & Demo, bấm "Mở Hồ sơ Dự án 360°" để đồng bộ tự động mọi thông tin khách gửi sang CRM mà không cần nhập lại.',
            en: 'Click "Open 360° Project CRM" from any brief in Briefs & Demos to auto-sync the client profile with one click.',
          },
        },
      ],
    },
    crm_devops: {
      pageTitle: {
        vi: 'Cẩm nang CRM 4 Giai đoạn & Sổ Kỹ thuật DevOps',
        en: '4-Stage CRM & DevOps Registry Playbook',
      },
      intro: {
        vi: 'Quản lý trọn vòng đời khách hàng từ Tiềm năng đến Mở rộng, gắn chặt hồ sơ kỹ thuật AI Studio → GitHub → Cloudflare để nâng cấp nhanh trong vài phút.',
        en: 'Track clients from Lead to Expansion alongside full AI Studio → GitHub → Cloudflare metadata, source handover, and annual upgrade quotas.',
      },
      entries: [
        {
          id: 'adm-crm-1',
          title: { vi: 'Ghi vết kỹ thuật chuẩn để dễ mở rộng sau này', en: 'Maintain clean DevOps lineage for fast upgrades' },
          quickSummary: {
            vi: 'Mỗi khi bàn giao hoặc nâng cấp, cập nhật ngay GitHub Release Tag, Cloudflare Worker và Nhật ký nâng cấp (Changelog) để đồng bộ lên Cổng Khách Hàng.',
            en: 'Update GitHub Release Tag, Cloudflare Worker name, and Changelog on every release so both Admin and Client Portal stay synchronized.',
          },
          example: {
            vi: 'Bấm "Chuyển từ Yêu cầu" để kéo hồ sơ khách đã gửi ý tưởng vào CRM kèm sẵn link Cổng Khách Hàng & mã Referral.',
            en: 'Use "Import from Submission" to convert any incoming brief into a CRM client with an instant Client Portal token and referral code.',
          },
          tip: {
            vi: 'Luôn gửi link Cổng Khách Hàng ngay sau khi Demo chạy live để khách thấy rõ tiến độ, ưu đãi 48h và sự chuyên nghiệp.',
            en: 'Share the private Client Portal URL right when the live Demo is ready to maximize 48h conversion trust.',
          },
        },
      ],
    },
    contracts_invoices: {
      pageTitle: {
        vi: 'Cẩm nang Hợp đồng Tự động & Hóa đơn chuẩn Google',
        en: 'Auto-Contract & Google-Style Billing Playbook',
      },
      intro: {
        vi: 'Tự động dựng Hợp đồng dịch vụ từ bản Demo kèm điều khoản Bảo hành Lõi Trọn đời, Bàn giao mã nguồn và xuất Hóa đơn đa kênh VN & Quốc tế.',
        en: 'Generate bilingual service contracts directly from Demo scopes with Lifetime Core Warranty, Source Handover clauses, and Google-style VND/USD invoices.',
      },
      entries: [
        {
          id: 'adm-bill-1',
          title: { vi: 'Chia mốc thanh toán & Đối soát VietQR / Apple Pay / Google Pay', en: 'Milestone billing with VietQR & Express Wallets' },
          quickSummary: {
            vi: 'Chia mốc 50/50 hoặc 40/40/20 giúp khách lớn dễ xuống tiền hơn; hệ thống tự tạo sẵn hóa đơn từng đợt kèm mã VietQR chính xác số tiền và link Stripe hỗ trợ Apple Pay / Google Pay.',
            en: 'Use 50/50 or 40/40/20 splits to lower decision friction; invoices auto-render exact VietQR codes for Vietnam and Stripe Express (Apple Pay / Google Pay) for international clients.',
          },
          example: {
            vi: 'Bấm "In / Lưu PDF" trên Hợp đồng hoặc Hóa đơn để xuất tài liệu khổ A4 sắc nét chuẩn doanh nghiệp.',
            en: 'Click "Print / Save PDF" on any Contract or Invoice for a crisp A4 Google-style billing document.',
          },
          tip: {
            vi: 'Bàn giao mã nguồn GitHub nên đặt mặc định ở mốc tất toán 100% để bảo vệ quyền lợi hai bên.',
            en: 'Keep GitHub source handover anchored to 100% final settlement for balanced protection.',
          },
        },
      ],
    },
    packages_promo: {
      pageTitle: {
        vi: 'Cẩm nang Đóng gói "Mua sỉ Big Tech — Bán lẻ Trọn gói"',
        en: 'Wholesale-to-Retail Packaging & Promotions Playbook',
      },
      intro: {
        vi: 'Tùy chỉnh linh hoạt 3 phân khúc gói chính, 4 gói dịch vụ sau bán hàng, khuyến mãi 48h/Flash Sale giới hạn suất và tài khoản thanh toán VN/Quốc tế.',
        en: 'Configure your 3 retail tiers, 4 recurring care & warranty plans, 48h/Flash Sale scarcity rules, and VN/Global payment rails.',
      },
      entries: [
        {
          id: 'adm-pkg-1',
          title: { vi: 'Biên lợi nhuận cao từ hạ tầng Cloudflare & Google Cloud', en: 'Cloudflare + Google Cloud retail margin strategy' },
          quickSummary: {
            vi: 'Chi phí hạ tầng biên chỉ ~15k–50k/tháng/web nhờ Cloudflare Edge & Firebase, cho phép biên lợi nhuận gộp 85–92% trên gói Bảo trì & Nâng cấp năm.',
            en: 'Marginal edge hosting stays near $1–$2/mo per client, yielding 85–92% gross margin on annual Maintenance & Upgrade Retainers.',
          },
          example: {
            vi: 'Giới hạn Flash Sale ở mức 3 suất/tháng theo năng lực thực tế tạo sự khan hiếm đáng tin cậy thay vì giảm giá đại trà.',
            en: 'Cap Flash Sale at 3 high-touch slots per month for authentic engineering scarcity.',
          },
          tip: {
            vi: 'Cấu hình Stripe Payment Link đã bật Apple Pay & Google Pay trong Stripe Dashboard để khách Mỹ/Âu/Úc chạm thanh toán trong 5 giây.',
            en: 'Enable Apple Pay & Google Pay on your Stripe Payment Link so international buyers pay in one tap.',
          },
        },
      ],
    },
    starter_kit: {
      pageTitle: {
        vi: 'Cẩm nang Instant Starter Kit ($10) & Admin Packaging Studio',
        en: 'Instant Starter Kit ($10) & Admin Packaging Studio Playbook',
      },
      intro: {
        vi: 'Quản trị toàn diện gói bán mã nguồn .zip tự động, công tắc bật/tắt tức thì, quy tắc đóng gói code thuần Cloudflare Workers và link Reference-Code mua domain.',
        en: 'Control the commercial $10 Starter Kit kill switch, pure-code Cloudflare packaging rules, preview ZIP downloads, affiliate domain links, and orders.',
      },
      entries: [
        {
          id: 'adm-sk-1',
          title: {
            vi: 'Thử nghiệm tệp .ZIP trước khi lưu lên Cloudflare KV',
            en: 'Preview .ZIP Output Before Saving to Cloudflare KV',
          },
          quickSummary: {
            vi: 'Bấm "Tải thử .ZIP mẫu" để kiểm chứng ngay file wrangler.jsonc, .env.example, README 1-Gmail và danh sách link Domain Reference-Code.',
            en: 'Click "Test Sample .ZIP" to inspect the exact wrangler.jsonc, .env.example, 1-Gmail README, and domain affiliate links generated by your rules.',
          },
          example: {
            vi: 'Đổi Cloudflare Preset sang Fullstack D1 + KV + R2 rồi bấm "Tải thử .ZIP mẫu" để xác nhận wrangler.jsonc đã tự thêm đủ r2_buckets và migrations/0001_init.sql.',
            en: 'Switch Cloudflare Preset to Fullstack D1 + KV + R2 and click "Test Sample .ZIP" to verify wrangler.jsonc includes r2_buckets and migrations/0001_init.sql.',
          },
          tip: {
            vi: 'Dùng nút Duyệt Paid trong bảng đơn hàng để mở khóa tức thì cho các đơn chuyển khoản VietQR cần hỗ trợ tay.',
            en: 'Use the Mark Paid button in the orders table to unlock manual bank transfers immediately.',
          },
        },
      ],
    },
    attribution_geo: {
      pageTitle: {
        vi: 'Cẩm nang Phễu Attribution & Bảng điểm GEO (v5)',
        en: 'Funnel Attribution & GEO Scoreboard Playbook',
      },
      intro: {
        vi: 'Theo dõi tỷ lệ chuyển đổi từ bài viết SEO/GEO, X-Quang Website, chia sẻ Sếp (/snap) và gói Starter Kit $10 sang Deal Room & tiền cọc.',
        en: 'Track conversion from SEO/GEO articles, Website X-Ray, Share-to-Boss snapshots, and $10 Starter Kit purchases into Deal Rooms and paid deposits.',
      },
      entries: [
        {
          id: 'adm-attr-1',
          title: {
            vi: 'Ưu tiên nâng cấp các bài BOFU dưới 80 điểm GEO',
            en: 'Upgrade BOFU Articles Below 80 GEO Score',
          },
          quickSummary: {
            vi: 'Đảm bảo mỗi bài có đoạn Answer-First 25–70 từ, 1 bảng so sánh, 3 FAQ và token {{DEMO_CARD:<slug>}} hoặc {{XRAY_CTA}}.',
            en: 'Ensure every article has a 25-70 word Answer-First summary, 1 comparison table, 3 FAQs, and a {{DEMO_CARD:<slug>}} or {{XRAY_CTA}} token.',
          },
          example: {
            vi: 'Kiểm tra /llms-full.txt sau khi xuất bản bài mới để xác nhận AI Search đọc đúng bảng giá và 30 mẫu ngành.',
            en: 'Inspect /llms-full.txt after publishing to verify AI Search indexes current pricing and all 30 demo packs.',
          },
          tip: {
            vi: 'Khách mua Starter Kit $10 sẽ tự động được gắn nhãn P1_HOT_VIP và được khấu trừ 100% khi đặt cọc trong Deal Room.',
            en: 'Buyers of the $10 Starter Kit are auto-tagged P1_HOT_VIP and receive 100% credit-back inside the Deal Room.',
          },
        },
      ],
    },
    referrals_care: {
      pageTitle: {
        vi: 'Cẩm nang Giới thiệu 2 Chiều & Chăm sóc 4 Điểm chạm',
        en: '2-Sided Referral & Lifecycle Care Playbook',
      },
      intro: {
        vi: 'Biến mỗi khách hàng hài lòng thành đại sứ thương hiệu thông qua link giới thiệu cá nhân Zalo/Facebook và kịch bản chăm sóc chủ động.',
        en: 'Turn delighted clients into organic growth channels with personal Zalo/Facebook referral links and proactive 4-touchpoint care.',
      },
      entries: [
        {
          id: 'adm-ref-1',
          title: { vi: 'Kích hoạt Referral đúng "Điểm chạm hưng phấn"', en: 'Trigger Referrals at Peak Delight Moments' },
          quickSummary: {
            vi: 'Thời điểm khách dễ giới thiệu bạn thân nhất là ngay khi nhận Demo ấn tượng hoặc ngày thứ 7 sau khi web mới lên sóng mượt mà.',
            en: 'Clients share most willingly right after experiencing their live Demo or 7 days post-launch when results are fresh.',
          },
          example: {
            vi: 'Khách gửi link ?ref=REF-LUASPA88 cho bạn → Bạn được giảm 10% đơn đầu → Khách cũ chọn đổi 3 tháng Bảo trì, +1 lượt Nâng cấp hoặc hoa hồng tiền mặt.',
            en: 'Client shares ?ref=REF-LUASPA88 → Friend gets 10% off → Referrer chooses 3 free maintenance months, +1 upgrade slot, or cash credit.',
          },
          tip: {
            vi: 'Hệ thống tự bắt mã ?ref= trên trang chủ và hiển thị lời chào ưu đãi bạn thân ngay khi khách mới mở link.',
            en: 'The public intake portal automatically captures ?ref= URL parameters and shows a warm friend-offer banner.',
          },
        },
      ],
    },
  },
};

export function mergeAdminSettings(
  remote?: Partial<AdminIntegrationsSettings> | null
): AdminIntegrationsSettings {
  if (!remote) return DEFAULT_ADMIN_SETTINGS;
  const remoteAi = remote.aiOrchestration;
  const mergedAgents =
    Array.isArray(remoteAi?.agents) && remoteAi.agents.length > 0
      ? DEFAULT_ADMIN_SETTINGS.aiOrchestration.agents.map((defAgent) => {
          const found = remoteAi.agents.find((a) => a.id === defAgent.id);
          return found ? { ...defAgent, ...found } : defAgent;
        })
      : DEFAULT_ADMIN_SETTINGS.aiOrchestration.agents;

  return {
    ...DEFAULT_ADMIN_SETTINGS,
    ...remote,
    securityEdge: {
      ...DEFAULT_ADMIN_SETTINGS.securityEdge,
      ...(remote.securityEdge || {}),
      allowedWebhookHosts: Array.isArray(remote.securityEdge?.allowedWebhookHosts)
        ? remote.securityEdge.allowedWebhookHosts
        : DEFAULT_ADMIN_SETTINGS.securityEdge.allowedWebhookHosts,
    },
    demoFactory: {
      ...DEFAULT_ADMIN_SETTINGS.demoFactory,
      ...(remote.demoFactory || {}),
    },
    aiOrchestration: {
      ...DEFAULT_ADMIN_SETTINGS.aiOrchestration,
      ...(remoteAi || {}),
      budget: {
        ...DEFAULT_ADMIN_SETTINGS.aiOrchestration.budget,
        ...(remoteAi?.budget || {}),
      },
      cron: {
        ...DEFAULT_ADMIN_SETTINGS.aiOrchestration.cron,
        ...(remoteAi?.cron || {}),
      },
      agents: mergedAgents,
    },
    customConfigs: Array.isArray(remote.customConfigs)
      ? remote.customConfigs
      : DEFAULT_ADMIN_SETTINGS.customConfigs,
    backendPlaybook: {
      ...DEFAULT_ADMIN_SETTINGS.backendPlaybook,
      ...(remote.backendPlaybook || {}),
    },
  };
}

