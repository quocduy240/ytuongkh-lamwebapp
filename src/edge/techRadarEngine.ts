/**
 * Server-First Autonomous Tech Radar Engine & Clean Architecture DNA Compiler
 *
 * Strategy (Token-Saving 3-Tier Execution):
 * - Tier 0 (0 AI Tokens): Strictly allowlisted official Cloudflare & Google RSS/Atom feeds
 *   parsed with lightweight server code and stored into Cloudflare D1.
 * - Tier 1 (Idle & Spare Token Guard): Only if server has spare daily token budget above
 *   the configured reserve threshold (`idleReserveThresholdPct`) and `allowAiSynthesisWhenSpare`
 *   is enabled, invokes ultra-low-cost `gemini-3.1-flash-lite` to synthesize actionable
 *   Vietnamese + English Demo Architecture recommendations.
 */

import { GoogleGenAI, Type } from '@google/genai';
import type {
  ArchitectBlueprintConfig,
  TechRadarCategory,
  TechRadarInsight,
  TechRadarSettings,
} from '../types/architectStudio.ts';
import type { D1DatabaseLike } from './cloudflareDb.ts';
import {
  getTechRadarSettingsD1,
  listTechRadarInsightsD1,
  saveTechRadarSettingsD1,
  upsertTechRadarInsightD1,
} from './architectDb.ts';

interface OfficialFeedSource {
  id: string;
  name: string;
  url: string;
  category: TechRadarCategory;
}

// Strict SSRF-safe allowlist of official platform developer feeds
const OFFICIAL_TECH_FEEDS: OfficialFeedSource[] = [
  {
    id: 'cf-changelog',
    name: 'Cloudflare Changelog',
    url: 'https://developers.cloudflare.com/changelog/rss/index.xml',
    category: 'cloudflare_edge',
  },
  {
    id: 'cf-blog',
    name: 'Cloudflare Engineering',
    url: 'https://blog.cloudflare.com/rss/',
    category: 'cloudflare_edge',
  },
  {
    id: 'google-webdev',
    name: 'Google Web.dev',
    url: 'https://web.dev/static/blog/feed.xml',
    category: 'clean_architecture',
  },
];

interface RawFeedEntry {
  sourceName: string;
  category: TechRadarCategory;
  title: string;
  link: string;
  publishedAt: string;
  snippet: string;
}

function stripXmlTags(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRssOrAtomEntries(xml: string, source: OfficialFeedSource): RawFeedEntry[] {
  const entries: RawFeedEntry[] = [];
  const itemMatches = [
    ...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi),
    ...xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi),
  ];

  for (const match of itemMatches.slice(0, 5)) {
    const block = match[1] || '';
    const titleMatch = block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const linkHrefMatch = block.match(/<link\b[^>]*href=["']([^"']+)["']/i);
    const linkBodyMatch = block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
    const pubMatch =
      block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i) ||
      block.match(/<published\b[^>]*>([\s\S]*?)<\/published>/i) ||
      block.match(/<updated\b[^>]*>([\s\S]*?)<\/updated>/i);
    const descMatch =
      block.match(/<description\b[^>]*>([\s\S]*?)<\/description>/i) ||
      block.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/i);

    const title = stripXmlTags(titleMatch?.[1] || '').slice(0, 180);
    const rawLink = (linkHrefMatch?.[1] || stripXmlTags(linkBodyMatch?.[1] || '')).trim();
    if (!title || !rawLink.startsWith('https://')) continue;

    entries.push({
      sourceName: source.name,
      category: source.category,
      title,
      link: rawLink.slice(0, 300),
      publishedAt: stripXmlTags(pubMatch?.[1] || '') || new Date().toISOString(),
      snippet: stripXmlTags(descMatch?.[1] || '').slice(0, 320),
    });
  }
  return entries;
}

function makeDeterministicInsightId(sourceName: string, title: string): string {
  const slug = `${sourceName}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `rad_${slug || Date.now().toString(36)}`;
}

function classifyServerFirstProposal(entry: RawFeedEntry): {
  impactScore: number;
  proposalVi: string;
  proposalEn: string;
} {
  const text = `${entry.title} ${entry.snippet}`.toLowerCase();
  if (text.includes('d1') || text.includes('sqlite') || text.includes('database')) {
    return {
      impactScore: 93,
      proposalVi:
        'Tối ưu truy vấn D1 SQLite tham số hóa + chỉ mục (index) cho dữ liệu bán hàng & CMS tốc độ cao.',
      proposalEn:
        'Apply parameterized D1 SQLite queries & compound indexes for faster commerce & CMS reads.',
    };
  }
  if (text.includes('worker') || text.includes('kv') || text.includes('r2') || text.includes('cache')) {
    return {
      impactScore: 91,
      proposalVi:
        'Khai thác Cloudflare Workers/KV/R2 gói miễn phí để cache giao diện và phân phối ảnh 0đ băng thông.',
      proposalEn:
        'Leverage Cloudflare Workers/KV/R2 free tier for edge caching and zero-egress media delivery.',
    };
  }
  if (text.includes('security') || text.includes('waf') || text.includes('turnstile') || text.includes('bot')) {
    return {
      impactScore: 94,
      proposalVi:
        'Bổ sung lớp bảo vệ Turnstile + Security Headers nghiêm ngặt cho form khách hàng và API quản trị.',
      proposalEn:
        'Strengthen client forms & Admin APIs with Cloudflare Turnstile and strict security headers.',
    };
  }
  if (text.includes('core web vitals') || text.includes('lcp') || text.includes('inp') || text.includes('css')) {
    return {
      impactScore: 89,
      proposalVi:
        'Cập nhật tiêu chuẩn tối ưu LCP/INP vào mẫu Demo để đạt điểm hiệu năng di động vượt trội.',
      proposalEn:
        'Bake latest LCP/INP optimizations into Demo templates for superior mobile performance scores.',
    };
  }
  return {
    impactScore: 84,
    proposalVi:
      'Đánh giá áp dụng trực tiếp vào tầng Infrastructure Clean Architecture của bộ Demo mới.',
    proposalEn:
      'Evaluate integrating into the Infrastructure layer of our Clean Architecture Demo starter.',
  };
}

export async function runTechRadarScan(params: {
  db: D1DatabaseLike;
  geminiApiKey?: string;
  forceAiIfSpare?: boolean;
}): Promise<{
  ok: boolean;
  modeUsed: 'server_rss_0_token' | 'rss_plus_ai_idle_synthesis';
  scannedCount: number;
  aiSynthesizedCount: number;
  tokensConsumed: number;
  spareBudgetPct: number;
  settings: TechRadarSettings;
  insights: TechRadarInsight[];
}> {
  const settings = await getTechRadarSettingsD1(params.db);
  const nowIso = new Date().toISOString();

  // TIER 0: Fetch official allowlisted RSS/Atom feeds with 0 AI tokens
  const fetchedEntries: RawFeedEntry[] = [];
  await Promise.all(
    OFFICIAL_TECH_FEEDS.map(async (feed) => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5500);
        const resp = await fetch(feed.url, {
          headers: {
            Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml',
            'User-Agent': 'aistudio-build-tech-radar/1.0',
          },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!resp.ok) return;
        const xml = await resp.text();
        const parsed = parseRssOrAtomEntries(xml, feed);
        fetchedEntries.push(...parsed);
      } catch {
        // Keep radar resilient if any external feed times out
      }
    })
  );

  // Store 0-token normalized insights into Cloudflare D1
  for (const entry of fetchedEntries.slice(0, 10)) {
    const id = makeDeterministicInsightId(entry.sourceName, entry.title);
    const heuristic = classifyServerFirstProposal(entry);
    await upsertTechRadarInsightD1(params.db, {
      id,
      sourceName: entry.sourceName,
      sourceUrl: entry.link,
      category: entry.category,
      title: entry.title,
      summaryVi: entry.snippet || entry.title,
      summaryEn: entry.snippet || entry.title,
      actionableProposalVi: heuristic.proposalVi,
      actionableProposalEn: heuristic.proposalEn,
      impactScore: heuristic.impactScore,
      originMode: 'server_rss_0_token',
      adoptedInDna: false,
      publishedAt: entry.publishedAt,
      scannedAt: nowIso,
    });
  }

  // TIER 1: Idle & Spare Token Budget Guard
  const remainingTokens = Math.max(0, settings.dailyTokenLimit - settings.dailyTokensUsed);
  const spareBudgetPct = Math.round((remainingTokens / settings.dailyTokenLimit) * 100);
  const canRunIdleAi =
    Boolean(params.geminiApiKey) &&
    settings.allowAiSynthesisWhenSpare &&
    spareBudgetPct >= settings.idleReserveThresholdPct &&
    fetchedEntries.length > 0 &&
    (params.forceAiIfSpare !== false);

  let aiSynthesizedCount = 0;
  let tokensConsumed = 0;
  let modeUsed: 'server_rss_0_token' | 'rss_plus_ai_idle_synthesis' = 'server_rss_0_token';

  if (canRunIdleAi && params.geminiApiKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey: params.geminiApiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const digestInput = fetchedEntries
        .slice(0, 6)
        .map(
          (e, i) =>
            `${i + 1}. [${e.sourceName}] ${e.title} (${e.link}) — ${e.snippet.slice(0, 160)}`
        )
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Bạn là Kiến trúc sư Fullstack + DevOps chuyên tối ưu gói miễn phí Cloudflare (Workers, D1, KV, R2, Turnstile) và Google (Auth, Workspace, Web Vitals).
Hãy chắt lọc tối đa 3 cập nhật thực chiến giá trị nhất từ danh sách sau thành đề xuất nâng cấp cho hệ thống sản xuất Web Demo Clean Architecture:
${digestInput}`,
        config: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    sourceName: { type: Type.STRING },
                    sourceUrl: { type: Type.STRING },
                    category: {
                      type: Type.STRING,
                      enum: [
                        'cloudflare_edge',
                        'google_workspace',
                        'clean_architecture',
                        'ai_optimization',
                      ],
                    },
                    summaryVi: { type: Type.STRING },
                    summaryEn: { type: Type.STRING },
                    actionableProposalVi: { type: Type.STRING },
                    actionableProposalEn: { type: Type.STRING },
                    impactScore: { type: Type.INTEGER },
                  },
                  required: [
                    'title',
                    'summaryVi',
                    'summaryEn',
                    'actionableProposalVi',
                    'actionableProposalEn',
                    'impactScore',
                  ],
                },
              },
            },
          },
        },
      });

      const usage = response.usageMetadata;
      tokensConsumed = Number(usage?.totalTokenCount || 950);
      const parsed = JSON.parse(response.text || '{}') as {
        recommendations?: Array<{
          title?: string;
          sourceName?: string;
          sourceUrl?: string;
          category?: TechRadarCategory;
          summaryVi?: string;
          summaryEn?: string;
          actionableProposalVi?: string;
          actionableProposalEn?: string;
          impactScore?: number;
        }>;
      };

      const recs = Array.isArray(parsed.recommendations) ? parsed.recommendations.slice(0, 3) : [];
      for (const rec of recs) {
        if (!rec.title) continue;
        const safeUrl =
          rec.sourceUrl && rec.sourceUrl.startsWith('https://')
            ? rec.sourceUrl
            : fetchedEntries[0]?.link || 'https://developers.cloudflare.com/';
        await upsertTechRadarInsightD1(params.db, {
          id: makeDeterministicInsightId('ai-radar', rec.title),
          sourceName: rec.sourceName || 'AI Tech Radar Synthesis',
          sourceUrl: safeUrl,
          category: rec.category || 'cloudflare_edge',
          title: rec.title,
          summaryVi: rec.summaryVi || rec.title,
          summaryEn: rec.summaryEn || rec.title,
          actionableProposalVi: rec.actionableProposalVi || '',
          actionableProposalEn: rec.actionableProposalEn || '',
          impactScore: Math.max(70, Math.min(99, Number(rec.impactScore) || 90)),
          originMode: 'ai_idle_synthesis',
          adoptedInDna: false,
          publishedAt: nowIso,
          scannedAt: nowIso,
        });
        aiSynthesizedCount++;
      }
      if (aiSynthesizedCount > 0) {
        modeUsed = 'rss_plus_ai_idle_synthesis';
      }
    } catch {
      // Fall back gracefully to 0-token RSS results
    }
  }

  const nextSettings = await saveTechRadarSettingsD1(params.db, {
    dailyTokensUsed: settings.dailyTokensUsed + tokensConsumed,
    lastScanAt: nowIso,
    lastScanMode: modeUsed,
  });

  const insights = await listTechRadarInsightsD1(params.db, 40);

  return {
    ok: true,
    modeUsed,
    scannedCount: fetchedEntries.length,
    aiSynthesizedCount,
    tokensConsumed,
    spareBudgetPct,
    settings: nextSettings,
    insights,
  };
}

/**
 * Compiles the live Clean Architecture + Cloudflare/Google Zero-Cost Max DNA
 * + Drag-and-Drop Menu/Module Priority + Adopted Tech Radar Insights
 * into a reusable Markdown block injected into every Demo RPD.
 */
export function buildArchitectDnaMarkdown(
  config: ArchitectBlueprintConfig,
  insights: TechRadarInsight[],
  lang: 'vi' | 'en' = 'vi'
): string {
  const isEn = lang === 'en';
  const enabledModules = [...config.modules]
    .filter((m) => m.enabled)
    .sort((a, b) => a.priority - b.priority);
  const visibleMenus = [...config.menuItems]
    .filter((m) => m.visible)
    .sort((a, b) => a.priority - b.priority);
  const adoptedInsights = insights.filter((i) => i.adoptedInDna);

  const cfFlags: string[] = [];
  if (config.cloudflareStack.workers) cfFlags.push('Cloudflare Workers (Edge Compute)');
  if (config.cloudflareStack.d1Sqlite) cfFlags.push('Cloudflare D1 (SQLite Parameterized)');
  if (config.cloudflareStack.kvCache) cfFlags.push('Cloudflare KV (Edge Read Cache)');
  if (config.cloudflareStack.r2Storage) cfFlags.push('Cloudflare R2 (Zero-Egress Media)');
  if (config.cloudflareStack.turnstile) cfFlags.push('Cloudflare Turnstile Anti-Bot');
  if (config.cloudflareStack.earlyHintsBrotli) cfFlags.push('Early Hints + Brotli + HTTP/3');
  if (config.cloudflareStack.strictCspHeaders) cfFlags.push('Strict CSP / HSTS / Zero-Trust Headers');

  const gFlags: string[] = [];
  if (config.googleStack.gmailAuth) gFlags.push('Google Sign-In (Gmail Identity)');
  if (config.googleStack.googleSheetsSync) gFlags.push('Google Sheets Live Sync');
  if (config.googleStack.googleCalendarSync) gFlags.push('Google Calendar Appointments');

  const lines: string[] = [
    isEn
      ? '## CLEAN ARCHITECTURE & ZERO-COST CLOUDFLARE + GOOGLE DNA'
      : '## BỘ DNA KIẾN TRÚC CLEAN ARCHITECTURE (CLOUDFLARE + GOOGLE MAX FREE)',
    '',
    `- **${isEn ? 'Cloudflare Free-Tier Max Stack' : 'Hạ tầng Cloudflare Miễn phí Tối đa'}:** ${cfFlags.join(' · ')} (Domain: \`${config.cloudflareStack.customDomain || 'duyvo.win'}\`)`,
    `- **${isEn ? 'Google Identity & Workspace' : 'Xác thực & Tiện ích Google Workspace'}:** ${gFlags.join(' · ')}`,
    `- **${isEn ? 'Server-First Token Policy' : 'Nguyên tắc Tiết kiệm Token AI'}:** ${
      isEn
        ? '85%+ deterministic Server Code (0 AI tokens) for POS, Inventory, VN Tax, Caching & Routing; AI runs strictly on-demand or within idle spare quota.'
        : 'Ưu tiên 85%+ xử lý bằng Code chạy trên Server (0 token AI) cho POS, Kho, Khai báo Thuế, Cache & Điều phối; chỉ gọi AI khi cần hoặc khi server rảnh dư hạn mức token.'
    }`,
    `- **${isEn ? 'UI/UX & Responsive Standard' : 'Chuẩn Giao diện Đa thiết bị'}:** ${
      isEn
        ? 'Full-responsive zero-overlap layout, collapsible sections, zero horizontal overflow, priority-ordered navigation aligned with UserFlow & DataFlow.'
        : 'Full-responsive mọi thiết bị, tuyệt đối không chồng lấn/che khuất/tràn màn hình, thu gọn-mở rộng mượt mà, thứ tự menu đúng UserFlow & DataFlow.'
    }`,
    '',
    `### ${isEn ? 'Active Modular Clean Architecture Stack (Priority Order)' : 'Các Module Clean Architecture Kích Hoạt (Theo Thứ Tự Ưu Tiên)'}`,
    ...enabledModules.map(
      (m, idx) =>
        `${idx + 1}. **${isEn ? m.nameEn : m.nameVi}** (\`${m.layer}\` · \`${m.cloudflareBinding}\`) — ${isEn ? m.descriptionEn : m.descriptionVi}`
    ),
    '',
    `### ${isEn ? 'Navigation Priority, UserFlow & DataFlow' : 'Thứ Tự Ưu Tiên Menu, UserFlow & DataFlow (Kéo-Thả)'}`,
    ...visibleMenus.map(
      (item, idx) =>
        `${idx + 1}. **${isEn ? item.labelEn : item.labelVi}** (\`${item.path}\`) → _${item.userFlowStep}_ → \`${item.dataFlowTarget}\``
    ),
  ];

  if (adoptedInsights.length > 0) {
    lines.push(
      '',
      `### ${isEn ? 'Adopted Tech Radar Innovations (Auto-Learned)' : 'Giải Pháp Công Nghệ Mới Đã Nạp Từ Tech Radar Tự Học'}`
    );
    adoptedInsights.forEach((ins, idx) => {
      lines.push(
        `${idx + 1}. **${ins.title}** (${ins.sourceName}, Impact ${ins.impactScore}/100): ${
          isEn ? ins.actionableProposalEn : ins.actionableProposalVi
        }`
      );
    });
  }

  return lines.join('\n').trim();
}
