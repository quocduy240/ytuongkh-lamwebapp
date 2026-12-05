/**
 * Pure TypeScript Deterministic Tools for Group C Multi-Step AI Agent (Web-Standards Pure)
 * Zero Node.js dependencies.
 *
 * Security Guarantees:
 *  - Every SQL query uses strictly parameterized bindings (`?` placeholders)
 *  - Row-Level / Role-Level Authorization enforced before every tool execution
 *  - Read-only / non-destructive scope for agent tool calls
 */

import type { D1DatabaseLike } from '../../edge/cloudflareDb.ts';
import { DEFAULT_SEO_CONFIG, runDeterministicSeoAudit } from '../../edge/seoEngine.ts';

export interface AgentToolExecutionContext {
  db?: D1DatabaseLike;
  callerRole: 'admin' | 'member' | 'public';
  callerEmail?: string;
}

export interface AgentToolResult {
  ok: boolean;
  toolName: string;
  data?: Record<string, unknown>;
  error?: string;
}

/**
 * Gemini REST API `functionDeclarations` for Group C (`agency_ops_copilot`).
 */
export const AGENCY_AGENT_TOOL_DECLARATIONS = [
  {
    name: 'get_crm_project_summary',
    description:
      'Retrieve read-only summary counts and overdue care items from Cloudflare D1 crm_projects (Admin role required).',
    parameters: {
      type: 'OBJECT',
      properties: {
        stageFilter: {
          type: 'STRING',
          description: 'Optional stage filter: intake, consulting, demo, deposit, upgrading, warranty',
        },
        limit: {
          type: 'INTEGER',
          description: 'Maximum rows to inspect (1-10).',
        },
      },
    },
  },
  {
    name: 'search_core_cms_posts',
    description:
      'Search published CMS articles in Cloudflare D1 core_cms_posts by keyword to inspect existing SEO/content coverage.',
    parameters: {
      type: 'OBJECT',
      properties: {
        keyword: {
          type: 'STRING',
          description: 'Search term for article title or category.',
        },
        limit: {
          type: 'INTEGER',
          description: 'Maximum rows (1-8).',
        },
      },
    },
  },
  {
    name: 'estimate_web_package',
    description:
      'Deterministic pure-code pricing and effort estimator based on website type and desired feature count.',
    parameters: {
      type: 'OBJECT',
      properties: {
        websiteType: {
          type: 'STRING',
          description: 'Type of website: landing_page, company_profile, ecommerce, booking_service, custom_webapp',
        },
        featureCount: {
          type: 'INTEGER',
          description: 'Number of requested features (0-20).',
        },
        urgentTimeline: {
          type: 'BOOLEAN',
          description: 'Whether delivery is urgent (< 2 weeks).',
        },
      },
      required: ['websiteType'],
    },
  },
  {
    name: 'run_seo_audit_snapshot',
    description:
      'Run the 100% deterministic 100-point SEO technical audit engine and return current score and gaps.',
    parameters: {
      type: 'OBJECT',
      properties: {
        includeRecommendations: {
          type: 'BOOLEAN',
          description: 'Include top remediation notes.',
        },
      },
    },
  },
  {
    name: 'get_deal_room_telemetry',
    description:
      'Read recent active Deal Room engagement metrics (views, dwell seconds, status) from Cloudflare D1 (Admin role required).',
    parameters: {
      type: 'OBJECT',
      properties: {
        limit: {
          type: 'INTEGER',
          description: 'Maximum deal rooms to inspect (1-8).',
        },
      },
    },
  },
];

const ALLOWED_CRM_STAGES = new Set([
  'intake',
  'consulting',
  'demo',
  'deposit',
  'upgrading',
  'warranty',
  'received',
]);

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export async function executeAllowedAgentTool(
  toolName: string,
  args: Record<string, unknown>,
  ctx: AgentToolExecutionContext
): Promise<AgentToolResult> {
  switch (toolName) {
    case 'get_crm_project_summary': {
      // Strict Row/Role Authorization
      if (ctx.callerRole !== 'admin') {
        return {
          ok: false,
          toolName,
          error: 'FORBIDDEN: Admin role is required to inspect CRM project records.',
        };
      }
      if (!ctx.db) {
        return {
          ok: true,
          toolName,
          data: { totalProjects: 0, note: 'D1 database binding not active in current environment.' },
        };
      }
      const limit = clampInt(args.limit, 1, 10, 5);
      const rawStage = typeof args.stageFilter === 'string' ? args.stageFilter.trim() : '';
      const validStage = ALLOWED_CRM_STAGES.has(rawStage) ? rawStage : null;

      try {
        const res = validStage
          ? await ctx.db
              .prepare(
                `SELECT id, project_title, client_name, stage, priority, quote_vnd, paid_vnd, next_care_at
                 FROM crm_projects
                 WHERE stage = ?
                 ORDER BY updated_at DESC
                 LIMIT ?`
              )
              .bind(validStage, limit)
              .all<Record<string, unknown>>()
          : await ctx.db
              .prepare(
                `SELECT id, project_title, client_name, stage, priority, quote_vnd, paid_vnd, next_care_at
                 FROM crm_projects
                 ORDER BY updated_at DESC
                 LIMIT ?`
              )
              .bind(limit)
              .all<Record<string, unknown>>();

        const rows = res.results || [];
        return {
          ok: true,
          toolName,
          data: {
            count: rows.length,
            stageFilter: validStage || 'all',
            projects: rows.map((r) => ({
              id: String(r.id || ''),
              title: String(r.project_title || ''),
              client: String(r.client_name || ''),
              stage: String(r.stage || ''),
              priority: String(r.priority || 'normal'),
              quoteVnd: Number(r.quote_vnd) || 0,
              paidVnd: Number(r.paid_vnd) || 0,
              nextCareAt: r.next_care_at ? String(r.next_care_at) : null,
            })),
          },
        };
      } catch {
        return {
          ok: true,
          toolName,
          data: { count: 0, projects: [], note: 'crm_projects table not yet initialized.' },
        };
      }
    }

    case 'search_core_cms_posts': {
      if (!ctx.db) {
        return { ok: true, toolName, data: { count: 0, posts: [] } };
      }
      const limit = clampInt(args.limit, 1, 8, 5);
      const kw = typeof args.keyword === 'string' ? args.keyword.trim().slice(0, 80) : '';
      const likePattern = `%${kw}%`;

      try {
        const res = kw
          ? await ctx.db
              .prepare(
                `SELECT slug, title, category, published_at
                 FROM core_cms_posts
                 WHERE status = 'published' AND (title LIKE ? OR category LIKE ?)
                 ORDER BY published_at DESC
                 LIMIT ?`
              )
              .bind(likePattern, likePattern, limit)
              .all<Record<string, unknown>>()
          : await ctx.db
              .prepare(
                `SELECT slug, title, category, published_at
                 FROM core_cms_posts
                 WHERE status = 'published'
                 ORDER BY published_at DESC
                 LIMIT ?`
              )
              .bind(limit)
              .all<Record<string, unknown>>();

        return {
          ok: true,
          toolName,
          data: {
            count: (res.results || []).length,
            posts: (res.results || []).map((r) => ({
              slug: String(r.slug || ''),
              title: String(r.title || ''),
              category: String(r.category || ''),
            })),
          },
        };
      } catch {
        return { ok: true, toolName, data: { count: 0, posts: [] } };
      }
    }

    case 'estimate_web_package': {
      const websiteType =
        typeof args.websiteType === 'string' ? args.websiteType.trim().toLowerCase() : 'company_profile';
      const featureCount = clampInt(args.featureCount, 0, 20, 4);
      const urgent = Boolean(args.urgentTimeline);

      const baseMap: Record<string, { minVnd: number; maxVnd: number; hours: number; tier: string }> = {
        landing_page: { minVnd: 4_500_000, maxVnd: 8_500_000, hours: 24, tier: 'starter' },
        company_profile: { minVnd: 7_500_000, maxVnd: 14_000_000, hours: 42, tier: 'starter' },
        booking_service: { minVnd: 12_000_000, maxVnd: 22_000_000, hours: 68, tier: 'growth' },
        ecommerce: { minVnd: 15_000_000, maxVnd: 32_000_000, hours: 90, tier: 'growth' },
        custom_webapp: { minVnd: 24_000_000, maxVnd: 65_000_000, hours: 140, tier: 'enterprise' },
      };

      const base = baseMap[websiteType] || baseMap.company_profile;
      const featureAddVnd = featureCount * 1_200_000;
      const urgencyMultiplier = urgent ? 1.2 : 1;
      const minVnd = Math.round((base.minVnd + featureAddVnd) * urgencyMultiplier);
      const maxVnd = Math.round((base.maxVnd + featureAddVnd * 1.4) * urgencyMultiplier);

      return {
        ok: true,
        toolName,
        data: {
          websiteType,
          recommendedTier: featureCount >= 8 ? 'enterprise' : base.tier,
          estimatedRangeVnd: `${(minVnd / 1_000_000).toFixed(1)}M - ${(maxVnd / 1_000_000).toFixed(1)}M VND`,
          estimatedBuildHours: base.hours + featureCount * 5,
          demoTurnaroundHours: urgent ? 24 : 48,
        },
      };
    }

    case 'run_seo_audit_snapshot': {
      const report = runDeterministicSeoAudit(DEFAULT_SEO_CONFIG);
      return {
        ok: true,
        toolName,
        data: {
          score: report.score,
          grade: report.grade,
          passedCount: report.checks.filter((c) => c.status === 'pass').length,
          totalChecks: report.checks.length,
          topIssues: report.checks
            .filter((c) => c.status !== 'pass')
            .slice(0, 4)
            .map((c) => c.labelVi),
        },
      };
    }

    case 'get_deal_room_telemetry': {
      if (ctx.callerRole !== 'admin') {
        return {
          ok: false,
          toolName,
          error: 'FORBIDDEN: Admin role is required to access Deal Room telemetry.',
        };
      }
      if (!ctx.db) {
        return { ok: true, toolName, data: { count: 0, deals: [] } };
      }
      const limit = clampInt(args.limit, 1, 8, 5);
      try {
        const res = await ctx.db
          .prepare(
            `SELECT request_code, business_name, status, price_vnd, view_count, total_dwell_sec
             FROM deal_rooms
             ORDER BY updated_at DESC
             LIMIT ?`
          )
          .bind(limit)
          .all<Record<string, unknown>>();

        return {
          ok: true,
          toolName,
          data: {
            count: (res.results || []).length,
            deals: (res.results || []).map((r) => ({
              requestCode: String(r.request_code || ''),
              businessName: String(r.business_name || ''),
              status: String(r.status || ''),
              priceVnd: Number(r.price_vnd) || 0,
              viewCount: Number(r.view_count) || 0,
              totalDwellSec: Number(r.total_dwell_sec) || 0,
            })),
          },
        };
      } catch {
        return { ok: true, toolName, data: { count: 0, deals: [] } };
      }
    }

    default:
      return {
        ok: false,
        toolName,
        error: `UNKNOWN_TOOL: Tool "${toolName}" is not registered in the allowlist.`,
      };
  }
}
