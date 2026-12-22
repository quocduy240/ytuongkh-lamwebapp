/**
 * Dynamic Starter Kit Source & Guide Generator (100% Pure Web Standards)
 * Reads the Admin `packagingRules`, `affiliate` links, `creditBackEnabled`, and the customer's
 * Co-Edited `StarterKitSnapshot` to assemble a personalized, ready-to-deploy project ZIP.
 */

import { findCatalogFeatureById } from '../data/demoFeatureCatalog.ts';
import {
  buildStarterKitZipFilename,
  slugifyVietnamese,
  type StarterKitAdminConfig,
  type StarterKitSnapshot,
} from '../types/starterKit.ts';
import { buildZipArchive, type ZipInputEntry } from './zipBuilder.ts';

export interface GenerateStarterKitInput {
  orderCode: string;
  snapshot: StarterKitSnapshot;
  config: StarterKitAdminConfig;
  issuedAtIso?: string;
}

export interface GeneratedStarterKitBundle {
  filename: string;
  entries: ZipInputEntry[];
  zipBytes: Uint8Array;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveGuideLang(
  mode: StarterKitAdminConfig['packagingRules']['guideLanguageMode'],
  clientLang?: 'vi' | 'en'
): 'vi' | 'en' | 'bilingual' {
  if (mode === 'vi' || mode === 'en' || mode === 'bilingual') return mode;
  return clientLang === 'en' ? 'en' : 'vi';
}

function resolveEffectivePhone(snapshot: StarterKitSnapshot, sanitize: boolean): string {
  const raw = (snapshot.phone || '').trim();
  if (!raw || sanitize) {
    return '090x xxx xxx';
  }
  return raw.slice(0, 32);
}

function buildDomainAffiliateSection(config: StarterKitAdminConfig, lang: 'vi' | 'en' | 'bilingual'): string {
  if (!config.affiliate.includeDomainAffiliateSection) return '';

  const links = config.affiliate.domainRegistrarLinks || [];
  const cfSignupUrl =
    config.affiliate.cloudflarePartnerRefUrl || 'https://dash.cloudflare.com/sign-up?ref=demoweb0d';

  const lines: string[] = [];
  if (lang === 'en') {
    lines.push('## Step 4 — Buy Your Custom Domain & 1-Click SSL');
    lines.push(
      `Register your custom domain at wholesale pricing and connect it to Cloudflare Workers with free HTTPS & WHOIS privacy (Cloudflare account link: ${cfSignupUrl}):`
    );
  } else {
    lines.push('## Bước 4 — Mua Domain Riêng & Trỏ 1-Click (Có Link Reference-Code Ưu Đãi)');
    lines.push(
      `Để website chạy bằng tên miền thương hiệu của riêng bạn (ví dụ \`thuonghieucuaban.com\`) kèm SSL miễn phí trọn đời, bạn có thể tạo tài khoản Cloudflare qua link đối tác (${cfSignupUrl}) và mua domain tại một trong các nhà cung cấp uy tín dưới đây:`
    );
  }

  lines.push('');
  for (const item of links) {
    const recBadge = item.recommended
      ? lang === 'en'
        ? ' *(Recommended)*'
        : ' *(Khuyên dùng)*'
      : '';
    lines.push(`- **${item.providerName}**${recBadge}: ${item.urlWithRefCode}`);
    if (item.noteVi) {
      lines.push(`  - ${item.noteVi}`);
    }
  }
  lines.push('');
  if (lang !== 'en') {
    lines.push(
      '> **Mẹo gắn tên miền 1 phút:** Trong Cloudflare Dashboard -> **Workers & Pages** -> chọn project của bạn -> tab **Settings** -> **Domains & Routes** -> **Add Custom Domain** -> gõ tên miền vừa mua là xong (tự cấp chứng chỉ SSL xanh).'
    );
    lines.push('');
  }
  return lines.join('\n');
}

function buildReadmeStartHere(params: {
  brandName: string;
  brandSlug: string;
  orderCode: string;
  snapshot: StarterKitSnapshot;
  config: StarterKitAdminConfig;
  effectivePhone: string;
}): string {
  const { brandName, brandSlug, orderCode, snapshot, config, effectivePhone } = params;
  const rules = config.packagingRules;
  const lang = resolveGuideLang(rules.guideLanguageMode, snapshot.lang);
  const creditCode = `${config.creditCodePrefix || 'KIT10'}-${orderCode}`;
  const priceUsd = (config.priceUsdCents / 100).toFixed(2);
  const cfSignupUrl =
    config.affiliate.cloudflarePartnerRefUrl || 'https://dash.cloudflare.com/sign-up?ref=demoweb0d';

  const sections: string[] = [];

  if (lang === 'vi' || lang === 'bilingual') {
    sections.push(`# 🚀 Cẩm Nang Khởi Chạy Nhanh: ${brandName} (Starter Kit — ${orderCode})

Chào mừng bạn sở hữu bộ mã nguồn khởi đầu (**Instant Starter Kit**) được cá nhân hóa riêng cho **${brandName}** (ngành \`${snapshot.industrySlug}\`, giao diện \`${snapshot.themeId}\`).

> **Nguyên tắc 1 Tài khoản Gmail duy nhất:** Bạn chỉ cần **1 địa chỉ Gmail** để đăng nhập xuyên suốt cả 3 nền tảng: **Google AI Studio -> GitHub -> Cloudflare**. Không cần cài phần mềm nặng, làm chủ 100% mã nguồn và hạ tầng.

---

## Bước 1 — Google AI Studio & Cấu hình Môi trường (Chỉnh sửa bằng AI không cần biết code)

1. Truy cập **https://aistudio.google.com/** -> Đăng nhập bằng **Gmail** của bạn -> chọn chế độ **Build**.
2. **Đưa dự án từ file \`.zip\` lên AI Studio:**
   - Cách nhanh nhất: Giải nén file \`.zip\` này, đẩy lên GitHub (xem Bước 2 bên dưới) rồi bấm **Import from GitHub** trong AI Studio.
   - Hoặc mở trực tiếp workspace AI Studio Build và tải cấu trúc thư mục \`src/\`, \`wrangler.jsonc\`, \`package.json\` vào dự án.
3. **Cấu hình Môi trường Studio (Settings / Secrets):**
   - Mở mục **Settings -> Secrets / Environment Variables** trong Google AI Studio.
   - Mở tệp \`.env.example\` trong gói này và nạp đầy đủ các biến: \`APP_URL\`, \`GEMINI_API_KEY\`${rules.includeTurnstileReady ? ', `TURNSTILE_SECRET_KEY`' : ''}${
      rules.extraEnvVars.length > 0
        ? `, ${rules.extraEnvVars.map((v) => `\`${v.key}\``).join(', ')}`
        : ''
    }.
4. **Dán Blueprint để AI phát triển tiếp:**
   - ${
     rules.includeAiStudioPrompt
       ? 'Mở tệp **`AI_STUDIO_BUILD_PROMPT.md`** đi kèm trong gói, copy toàn bộ và dán vào khung chat Google AI Studio để AI nâng cấp thêm trang, form, hoặc kết nối cơ sở dữ liệu đúng chuẩn Clean Architecture.'
       : 'Chỉnh sửa trực tiếp dữ liệu thương hiệu trong `src/demoConfig.json` và giao diện tại `src/App.tsx`.'
   }

---

## Bước 2 — Tạo tài khoản GitHub bằng Gmail & Lưu trữ Mã nguồn

1. Mở **https://github.com/signup** -> chọn **Continue with Google** (dùng đúng Gmail ở Bước 1).
2. Bấm **New Repository**, đặt tên ví dụ: \`${brandSlug}-web\` (nên để chế độ **Private**).
3. Từ Google AI Studio bấm **Save to GitHub**, hoặc đẩy code từ máy tính bằng 3 lệnh:
   \`\`\`bash
   git init && git add . && git commit -m "init: ${brandSlug} starter kit"
   git branch -M main
   git remote add origin https://github.com/<tai-khoan-github>/${brandSlug}-web.git
   git push -u origin main
   \`\`\`

---

## Bước 3 — Tạo tài khoản Cloudflare bằng Gmail & Deploy 24/7 Miễn phí

1. Truy cập **${cfSignupUrl}** -> chọn **Sign up with Google** (dùng đúng Gmail trên).
2. Vào menu **Workers & Pages** -> **Create** -> **Connect to Git** -> chọn repository \`${brandSlug}-web\`.
3. Khai báo Build Command: \`npm run build\` và mở tệp **\`CLOUDFLARE_DEPLOY.md\`** trong gói này để chạy đúng bộ lệnh Wrangler tương ứng gói hạ tầng **\`${rules.cfBindingsPreset}\`** đã đóng gói sẵn.${
      rules.includeGitHubActionsCi
        ? '\n4. File CI/CD tự động `.github/workflows/deploy-cloudflare.yml` đã có sẵn — chỉ cần thêm `CLOUDFLARE_API_TOKEN` & `CLOUDFLARE_ACCOUNT_ID` vào GitHub Secrets là mỗi lần push code web sẽ tự động cập nhật.'
        : ''
    }

---

${buildDomainAffiliateSection(config, 'vi')}---

## Thông số Đóng gói của Gói này
- **Thương hiệu:** ${brandName}
- **Mã đơn hàng:** \`${orderCode}\`
- **Hotline cấu hình trong source:** \`${effectivePhone}\` ${rules.sanitizeClientPhoneInZip ? '*(đã che tự động theo quy tắc bảo mật Admin — bạn có thể đổi lại trong `src/demoConfig.json`)*' : ''}
- **Hạ tầng Cloudflare Preset:** \`${rules.cfBindingsPreset}\`
- **Module đóng gói kèm:** ${rules.defaultIncludedModules.join(', ') || 'core'}
`);

    if (config.creditBackEnabled) {
      sections.push(`## Bước 5 — Đặc quyền Hoàn lại 100% Phí Starter Kit ($${priceUsd} Credit Upgrade)

Nếu sau này bạn muốn đội ngũ **DemoWeb0đ** nâng cấp trọn gói lên hệ thống Fullstack thực chiến (CMS, CRM, thanh toán tự động, tối ưu SEO 98+ điểm), hãy gửi mã ưu đãi sau qua Zalo:

- **Mã Credit Upgrade:** \`${creditCode}\`
- **Quyền lợi:** Trừ thẳng **$${priceUsd} USD** (100% giá gói Starter Kit) vào hóa đơn triển khai trọn gói.
`);
    }

    if (rules.customReadmeFooterNoteVi) {
      sections.push(`> **Ghi chú từ DemoWeb0đ Studio:** ${rules.customReadmeFooterNoteVi}\n`);
    }
  }

  if (lang === 'en' || lang === 'bilingual') {
    sections.push(`${lang === 'bilingual' ? '\n---\n\n' : ''}# 🚀 Quick-Start Playbook (English): ${brandName} (${orderCode})

Use **1 single Gmail account** across **Google AI Studio -> GitHub -> Cloudflare** to customize, version-control, and deploy your site globally in minutes.

1. **Google AI Studio:** Sign in at https://aistudio.google.com/ with Gmail -> open **Build** -> configure Secrets matching \`.env.example\` -> import your repo and paste \`AI_STUDIO_BUILD_PROMPT.md\`.
2. **GitHub:** Sign in at https://github.com/signup with Google -> push this starter kit to \`${brandSlug}-web\`.
3. **Cloudflare Workers:** Sign in at ${cfSignupUrl} with Google -> **Workers & Pages -> Connect to Git** -> follow \`CLOUDFLARE_DEPLOY.md\` (preset: \`${rules.cfBindingsPreset}\`).
4. **Custom Domain:** Connect your own domain in 1 click for free SSL and WHOIS privacy.
${
  lang === 'en'
    ? '\n' + buildDomainAffiliateSection(config, 'en')
    : ''
}${
      config.creditBackEnabled
        ? `\n**100% Credit-Back Upgrade:** Quote code \`${creditCode}\` to deduct $${priceUsd} USD if you later upgrade to a full turnkey build with DemoWeb0đ.\n`
        : ''
    }`);
  }

  return sections.join('\n');
}

function buildAiStudioPromptMd(params: {
  brandName: string;
  brandSlug: string;
  orderCode: string;
  snapshot: StarterKitSnapshot;
  config: StarterKitAdminConfig;
}): string {
  const { brandName, brandSlug, orderCode, snapshot, config } = params;
  const rules = config.packagingRules;
  const featureLines = (snapshot.selectedFeatureIds || []).map((id) => {
    const spec = findCatalogFeatureById(id);
    if (!spec) return `- \`${id}\``;
    return `- **${spec.title}** (\`${spec.cleanArchModule}\`) — Bindings: ${(spec.cfBindings || ['D1']).join(', ')}`;
  });

  return `# AI Studio Build Prompt — ${brandName} (${orderCode})

Copy and paste everything below into **Google AI Studio Build** to continue expanding this project cleanly:

\`\`\`markdown
You are a Principal Fullstack Engineer upgrading the web application for **${brandName}** (slug: \`${brandSlug}\`, industry: \`${snapshot.industrySlug}\`, theme: \`${snapshot.themeId}\`).

## Architecture & Engineering Rules
1. Follow Modular Monolith + Clean Architecture: \`src/modules/<feature>/{domain,application,infrastructure,presentation}\`.
2. 100% Web Standards on Cloudflare Workers (\`src/worker/index.ts\`) — no Node-only fs/net APIs.
3. Cloudflare Bindings Preset configured for this project: **${rules.cfBindingsPreset}**.
4. Keep mobile-first layout (320px–390px zero horizontal overflow, 44px touch targets) and fast First-Byte load.

## Brand Context
- Brand Name: ${brandName}
- Industry: ${snapshot.industryLabel || snapshot.industrySlug}
- Tagline / Hero: ${snapshot.heroHeadline || snapshot.tagline || brandName}
- Subheadline: ${snapshot.heroSubheadline || 'Giải pháp chuyên nghiệp & tối ưu chuyển đổi'}
- City / Area: ${snapshot.city || 'Việt Nam'}
- Accent Color: ${snapshot.accentHex || '#0B192C'}
- Included Starter Modules: ${rules.defaultIncludedModules.join(', ') || 'core'}
${rules.includeTurnstileReady ? '- Anti-Bot: Cloudflare Turnstile verification guard enabled on mutating API routes.\n' : ''}
## Selected Advanced Features to Implement / Expand
${featureLines.length > 0 ? featureLines.join('\n') : '- Core Lead Capture Form, Service Showcase, Booking CTA, and Edge SEO metadata.'}

## Next Action
Inspect \`src/demoConfig.json\`, \`src/App.tsx\`, \`wrangler.jsonc\`, and \`src/worker/index.ts\`, then extend the UI and API routes while keeping TypeScript strict and zero broken imports.
\`\`\`
`;
}

function buildCloudflareDeployMd(params: {
  brandName: string;
  brandSlug: string;
  config: StarterKitAdminConfig;
}): string {
  const { brandName, brandSlug, config } = params;
  const preset = config.packagingRules.cfBindingsPreset;
  const rules = config.packagingRules;

  const lines: string[] = [
    `# Cloudflare Workers Deploy Guide — ${brandName}`,
    '',
    `Active Infrastructure Preset: **\`${preset}\`**`,
    '',
    '## 1. Install dependencies & login Wrangler',
    '```bash',
    'npm install',
    'npx wrangler login',
    '```',
    '',
  ];

  if (preset === 'minimal_worker') {
    lines.push(
      '## 2. Minimal Worker Mode (Zero D1/KV/R2 provisioning needed)',
      'Your `wrangler.jsonc` is configured as a pure Edge Worker + Static SPA Assets. You can deploy immediately without creating databases.',
      ''
    );
  } else {
    lines.push('## 2. Provision Cloudflare Bindings (Run once)');
    lines.push('```bash');
    lines.push(`# Create D1 SQLite Database and paste database_id into wrangler.jsonc`);
    lines.push(`npx wrangler d1 create ${brandSlug}-db`);
    lines.push(`npx wrangler d1 migrations apply ${brandSlug}-db --remote`);
    lines.push('');
    lines.push('# Create KV Namespace for fast Edge caching and paste id into wrangler.jsonc');
    lines.push(`npx wrangler kv namespace create ${brandSlug.toUpperCase().replace(/-/g, '_')}_KV`);
    if (preset === 'fullstack_d1_kv_r2') {
      lines.push('');
      lines.push('# Create R2 Object Storage Bucket for media/files');
      lines.push(`npx wrangler r2 bucket create ${brandSlug}-media`);
    }
    lines.push('```');
    lines.push('');
  }

  lines.push('## 3. Configure Secrets (Optional)');
  lines.push('```bash');
  lines.push('npx wrangler secret put GEMINI_API_KEY');
  if (rules.includeTurnstileReady) {
    lines.push('npx wrangler secret put TURNSTILE_SECRET_KEY');
  }
  for (const envVar of rules.extraEnvVars) {
    lines.push(`npx wrangler secret put ${envVar.key}`);
  }
  lines.push('```');
  lines.push('');
  lines.push('## 4. Build & Deploy to Global Edge');
  lines.push('```bash');
  lines.push('npm run build');
  lines.push('npx wrangler deploy');
  lines.push('```');
  lines.push('');

  return lines.join('\n');
}

function buildWranglerJsonc(brandSlug: string, config: StarterKitAdminConfig): string {
  const preset = config.packagingRules.cfBindingsPreset;
  const lines: string[] = [
    '{',
    '  "$schema": "node_modules/wrangler/config-schema.json",',
    `  "name": "${brandSlug}-web",`,
    '  "main": "src/worker/index.ts",',
    '  "compatibility_date": "2025-09-01",',
    '  "workers_dev": true,',
    '  "assets": {',
    '    "directory": "./dist",',
    '    "binding": "ASSETS",',
    '    "not_found_handling": "single-page-application"',
    '  },',
    '  "vars": {',
    `    "APP_NAME": "${brandSlug}"`,
    '  }',
  ];

  if (preset === 'worker_d1_kv' || preset === 'fullstack_d1_kv_r2') {
    lines[lines.length - 1] = '  },';
    lines.push(
      '  "d1_databases": [',
      '    {',
      '      "binding": "CORE_DB",',
      `      "database_name": "${brandSlug}-db",`,
      '      "database_id": "REPLACE_WITH_YOUR_D1_DATABASE_ID",',
      '      "migrations_dir": "migrations"',
      '    }',
      '  ],',
      '  "kv_namespaces": [',
      '    {',
      '      "binding": "CORE_CACHE_KV",',
      '      "id": "REPLACE_WITH_YOUR_KV_NAMESPACE_ID"',
      '    }',
      preset === 'fullstack_d1_kv_r2' ? '  ],' : '  ]'
    );
  }

  if (preset === 'fullstack_d1_kv_r2') {
    lines.push(
      '  "r2_buckets": [',
      '    {',
      '      "binding": "R2",',
      `      "bucket_name": "${brandSlug}-media"`,
      '    }',
      '  ]'
    );
  }

  lines.push('}');
  return lines.join('\n') + '\n';
}

function buildEnvExample(brandSlug: string, config: StarterKitAdminConfig): string {
  const rules = config.packagingRules;
  const lines: string[] = [
    `# Environment Variables for ${brandSlug} (Local Dev & Google AI Studio Secrets)`,
    `APP_URL="https://${brandSlug}.workers.dev"`,
    '',
    '# Optional: Google Gemini API key (configured in AI Studio Secrets or wrangler secret put)',
    'GEMINI_API_KEY=""',
  ];

  if (rules.includeTurnstileReady) {
    lines.push(
      '',
      '# Cloudflare Turnstile Secret Key (Anti-bot protection on lead forms)',
      'TURNSTILE_SECRET_KEY=""'
    );
  }

  for (const extra of rules.extraEnvVars) {
    lines.push('');
    if (extra.commentVi) {
      lines.push(`# ${extra.commentVi}`);
    }
    lines.push(`${extra.key}="${extra.sampleValue}"`);
  }

  return lines.join('\n') + '\n';
}

function buildMigrationsInitSql(snapshot: StarterKitSnapshot, _config: StarterKitAdminConfig): string {
  const chunks: string[] = [
    `CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'website',
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_leads_status_created ON leads (status, created_at DESC);`,
  ];

  const seenIds = new Set<string>();
  for (const featureId of snapshot.selectedFeatureIds || []) {
    if (seenIds.has(featureId)) continue;
    seenIds.add(featureId);
    const spec = findCatalogFeatureById(featureId);
    if (spec?.d1TablesSql) {
      const cleanSql = spec.d1TablesSql
        .split('\n')
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .trim();
      if (cleanSql) chunks.push(cleanSql);
    }
  }

  return chunks.join('\n\n') + '\n';
}

function buildWorkerIndexTs(brandName: string, config: StarterKitAdminConfig): string {
  const preset = config.packagingRules.cfBindingsPreset;
  const rules = config.packagingRules;
  const hasD1 = preset !== 'minimal_worker';
  const hasR2 = preset === 'fullstack_d1_kv_r2';
  const hasSecurityHeaders = rules.defaultIncludedModules.includes('security_headers');
  const hasSeoEdge = rules.defaultIncludedModules.includes('seo_edge');

  return `/**
 * Cloudflare Worker Entry (Modular Monolith — 100% Web Standards)
 * Brand: ${brandName} | Preset: ${preset}
 */

export interface Env {
  ASSETS?: { fetch(request: Request): Promise<Response> };
  APP_NAME?: string;${hasD1 ? '\n  CORE_DB?: D1Database;\n  CORE_CACHE_KV?: KVNamespace;' : ''}${hasR2 ? '\n  R2?: R2Bucket;' : ''}${
    rules.includeTurnstileReady ? '\n  TURNSTILE_SECRET_KEY?: string;' : ''
  }
}

function baseHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json; charset=utf-8',${
      hasSecurityHeaders
        ? `
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',`
        : ''
    }
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return new Response(
        JSON.stringify({
          ok: true,
          brand: ${JSON.stringify(brandName)},
          preset: ${JSON.stringify(preset)},
          timestamp: new Date().toISOString(),
        }),
        { status: 200, headers: baseHeaders() }
      );
    }
${
  hasSeoEdge
    ? `
    if (url.pathname === '/robots.txt') {
      return new Response('User-agent: *\\nAllow: /\\n', {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
`
    : ''
}
    if (url.pathname === '/api/lead' && request.method === 'POST') {
      const body = (await request.json().catch(() => null)) as {
        fullName?: string;
        phone?: string;
        email?: string;
        note?: string;
        turnstileToken?: string;
      } | null;

      if (!body || !body.fullName) {
        return new Response(JSON.stringify({ error: 'Missing fullName.' }), {
          status: 400,
          headers: baseHeaders(),
        });
      }
${
  rules.includeTurnstileReady
    ? `
      if (env.TURNSTILE_SECRET_KEY && body.turnstileToken) {
        const verifyForm = new URLSearchParams();
        verifyForm.set('secret', env.TURNSTILE_SECRET_KEY);
        verifyForm.set('response', body.turnstileToken);
        const tsResp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          body: verifyForm,
        });
        const tsData = (await tsResp.json().catch(() => ({}))) as { success?: boolean };
        if (!tsData.success) {
          return new Response(JSON.stringify({ error: 'Turnstile verification failed.' }), {
            status: 403,
            headers: baseHeaders(),
          });
        }
      }
`
    : ''
}${
    hasD1
      ? `
      if (env.CORE_DB) {
        const id = crypto.randomUUID();
        await env.CORE_DB.prepare(
          'INSERT INTO leads (id, full_name, phone, email, note) VALUES (?, ?, ?, ?, ?)'
        )
          .bind(
            id,
            String(body.fullName).slice(0, 120),
            String(body.phone || '').slice(0, 40),
            String(body.email || '').slice(0, 160),
            String(body.note || '').slice(0, 1000)
          )
          .run();
      }
`
      : ''
  }
      return new Response(JSON.stringify({ ok: true }), {
        status: 201,
        headers: baseHeaders(),
      });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Starter Kit Worker Ready', { status: 200 });
  },
};
`;
}

function buildStarterAppTsx(includeMobileDock: boolean): string {
  return `import { useState } from 'react';
import demoConfig from './demoConfig.json';

export default function App() {
  const [submitted, setSubmitted] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    try {
      await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, phone }),
      });
    } catch {
      // Static preview fallback
    }
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <span className="text-lg font-extrabold tracking-tight" style={{ color: demoConfig.accentHex }}>
            {demoConfig.brandName}
          </span>
          <a
            href="#contact"
            className="rounded-lg px-4 py-2 text-xs font-bold text-white"
            style={{ backgroundColor: demoConfig.accentHex }}
          >
            Liên hệ ngay
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-14">
        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {demoConfig.industryLabel} · {demoConfig.city}
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            {demoConfig.heroHeadline}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-600">
            {demoConfig.heroSubheadline}
          </p>
          <div className="mt-6 flex flex-wrap gap-3 text-xs text-slate-600">
            <span>Hotline: <strong>{demoConfig.phone}</strong></span>
            <span>·</span>
            <span>Theme: <strong>{demoConfig.themeId}</strong></span>
          </div>
        </section>

        <section id="contact" className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">Đăng ký tư vấn nhanh</h2>
          {submitted ? (
            <p className="mt-3 text-sm font-semibold text-emerald-700">
              Cảm ơn {fullName}! Chúng tôi sẽ liên hệ lại sớm nhất.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Họ và tên"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="tel"
                placeholder="Số điện thoại / Zalo"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg px-4 py-2 text-sm font-bold text-white"
                style={{ backgroundColor: demoConfig.accentHex }}
              >
                Gửi yêu cầu
              </button>
            </form>
          )}
        </section>
      </main>
${
  includeMobileDock
    ? `
      {/* Mobile Thumb-Zone Bottom Action Dock */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-slate-200 bg-white/95 p-3 backdrop-blur sm:hidden">
        <a
          href="#contact"
          className="flex-1 rounded-lg py-2.5 text-center text-xs font-bold text-white"
          style={{ backgroundColor: demoConfig.accentHex }}
        >
          Đặt lịch / Tư vấn ({demoConfig.phone})
        </a>
      </div>`
    : ''
}
    </div>
  );
}
`;
}

function buildGithubActionsYml(brandSlug: string): string {
  return `name: Deploy ${brandSlug} to Cloudflare Workers

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
      - name: Deploy with Wrangler
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: \${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
`;
}

function buildCommercialLicense(params: {
  brandName: string;
  orderCode: string;
  issuedAtIso: string;
}): string {
  return `DEMOWEB0D SINGLE-PROJECT COMMERCIAL STARTER KIT LICENSE
=======================================================

Licensee / Brand : ${params.brandName}
Order Code       : ${params.orderCode}
Issued At (UTC)  : ${params.issuedAtIso}
Issuer           : DemoWeb0đ Studio (https://ytuongkh.duyvo.win)

GRANT OF LICENSE
1. You are granted a non-exclusive, worldwide, perpetual license to modify, deploy,
   and commercially operate this Starter Kit for ONE (1) end-user website or web app
   belonging to "${params.brandName}".
2. You own 100% of your custom content, brand assets, and modifications deployed on
   your own GitHub and Cloudflare account.
3. You may NOT resell, redistribute, or republish the unmodified Starter Kit template
   as a competing template marketplace product.
`;
}

/**
 * Generates all dynamic files and compresses them into a valid PKZIP buffer
 * strictly adhering to the Admin's `packagingRules`.
 */
export async function generateStarterKitZip(
  input: GenerateStarterKitInput
): Promise<GeneratedStarterKitBundle> {
  const { orderCode, snapshot, config } = input;
  const issuedAtIso = input.issuedAtIso || new Date().toISOString();
  const brandName = (snapshot.brandName || 'My Brand').trim().slice(0, 120);
  const brandSlug = slugifyVietnamese(brandName, 'brand');
  const rules = config.packagingRules;
  const effectivePhone = resolveEffectivePhone(snapshot, rules.sanitizeClientPhoneInZip);
  const accentHex = snapshot.accentHex && /^#[0-9a-fA-F]{6}$/.test(snapshot.accentHex)
    ? snapshot.accentHex
    : '#0B192C';

  const filename = buildStarterKitZipFilename(config, {
    brandName,
    industrySlug: snapshot.industrySlug,
    orderCode,
    themeId: snapshot.themeId,
  });

  const entries: ZipInputEntry[] = [];

  if (rules.includeGmailGuide) {
    entries.push({
      path: 'README_START_HERE.md',
      content: buildReadmeStartHere({
        brandName,
        brandSlug,
        orderCode,
        snapshot,
        config,
        effectivePhone,
      }),
    });
  }

  if (rules.includeAiStudioPrompt) {
    entries.push({
      path: 'AI_STUDIO_BUILD_PROMPT.md',
      content: buildAiStudioPromptMd({
        brandName,
        brandSlug,
        orderCode,
        snapshot,
        config,
      }),
    });
  }

  entries.push({
    path: 'CLOUDFLARE_DEPLOY.md',
    content: buildCloudflareDeployMd({ brandName, brandSlug, config }),
  });

  if (rules.includeCommercialLicense) {
    entries.push({
      path: 'LICENSE_DEMOWEB0D.txt',
      content: buildCommercialLicense({ brandName, orderCode, issuedAtIso }),
    });
  }

  entries.push({
    path: '.env.example',
    content: buildEnvExample(brandSlug, config),
  });

  if (rules.includeGitHubActionsCi) {
    entries.push({
      path: '.github/workflows/deploy-cloudflare.yml',
      content: buildGithubActionsYml(brandSlug),
    });
  }

  entries.push({
    path: 'wrangler.jsonc',
    content: buildWranglerJsonc(brandSlug, config),
  });

  entries.push({
    path: 'package.json',
    content:
      JSON.stringify(
        {
          name: `${brandSlug}-starter-kit`,
          private: true,
          version: '1.0.0',
          type: 'module',
          scripts: {
            dev: 'vite',
            build: 'vite build',
            preview: 'vite preview',
            deploy: 'npm run build && wrangler deploy',
          },
          dependencies: {
            react: '^19.0.0',
            'react-dom': '^19.0.0',
          },
          devDependencies: {
            '@vitejs/plugin-react': '^4.3.4',
            tailwindcss: '^4.0.0',
            typescript: '^5.7.0',
            vite: '^6.0.0',
            wrangler: '^4.0.0',
          },
        },
        null,
        2
      ) + '\n',
  });

  entries.push({
    path: 'tsconfig.json',
    content:
      JSON.stringify(
        {
          compilerOptions: {
            target: 'ES2022',
            lib: ['ES2022', 'DOM', 'DOM.Iterable'],
            module: 'ESNext',
            moduleResolution: 'bundler',
            jsx: 'react-jsx',
            strict: true,
            noEmit: true,
            skipLibCheck: true,
          },
          include: ['src'],
        },
        null,
        2
      ) + '\n',
  });

  entries.push({
    path: 'vite.config.ts',
    content: `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
});
`,
  });

  entries.push({
    path: 'index.html',
    content: `<!doctype html>
<html lang="${snapshot.lang === 'en' ? 'en' : 'vi'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(brandName)} — Website Chính Thức</title>
    <meta name="description" content="${escapeHtml(snapshot.heroSubheadline || snapshot.tagline || brandName)}" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
  });

  if (rules.cfBindingsPreset !== 'minimal_worker') {
    entries.push({
      path: 'migrations/0001_init.sql',
      content: buildMigrationsInitSql(snapshot, config),
    });
  }

  entries.push({
    path: 'src/demoConfig.json',
    content:
      JSON.stringify(
        {
          orderCode,
          brandName,
          brandSlug,
          industrySlug: snapshot.industrySlug,
          industryLabel: snapshot.industryLabel || snapshot.industrySlug,
          themeId: snapshot.themeId,
          accentHex,
          tagline: snapshot.tagline || `${brandName} — Giải pháp tối ưu`,
          heroHeadline: snapshot.heroHeadline || brandName,
          heroSubheadline:
            snapshot.heroSubheadline ||
            snapshot.tagline ||
            'Website tốc độ cao trên hạ tầng Cloudflare Edge.',
          city: snapshot.city || 'Việt Nam',
          phone: effectivePhone,
          selectedFeatureIds: snapshot.selectedFeatureIds || [],
          includedStarterModules: rules.defaultIncludedModules,
          cfBindingsPreset: rules.cfBindingsPreset,
          generatedAt: issuedAtIso,
        },
        null,
        2
      ) + '\n',
  });

  entries.push({
    path: 'src/App.tsx',
    content: buildStarterAppTsx(rules.defaultIncludedModules.includes('mobile_dock')),
  });

  entries.push({
    path: 'src/main.tsx',
    content: `import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
`,
  });

  entries.push({
    path: 'src/index.css',
    content: `@import "tailwindcss";\n`,
  });

  entries.push({
    path: 'src/worker/index.ts',
    content: buildWorkerIndexTs(brandName, config),
  });

  const zipBytes = await buildZipArchive(entries, {
    compressionMode: rules.compressionMode,
    now: new Date(issuedAtIso),
  });

  return { filename, entries, zipBytes };
}
