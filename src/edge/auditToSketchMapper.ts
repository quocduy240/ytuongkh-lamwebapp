import {
  ADVANCED_FEATURE_CATALOG,
  isFeatureRecommendedForIndustry,
  type AuditPillarTarget,
} from '../data/demoFeatureCatalog';
import { isValidDemoSlug, type DemoThemeId } from '../types/demoEngine';
import type {
  WebsiteXrayComparisonReport,
  WebsiteXrayReport,
  XrayPillarId,
} from './websiteXrayEngine';

export interface AuditToSketchMappingResult {
  slug: string;
  themeId: DemoThemeId;
  brandName: string;
  tagline: string;
  preselectedFeatureIds: string[];
  weakPillars: AuditPillarTarget[];
  auditGapScore: number;
  entryChannel: 'xray_audit' | 'compare_audit';
  sourceAuditId: string;
}

const VALID_FALLBACK_SLUG = 'ke-toan-luat';

function mapXrayPillarToCatalogTarget(pillarId: XrayPillarId): AuditPillarTarget {
  if (pillarId === 'seo') return 'seo_ai';
  return pillarId;
}

function isComparisonReport(
  input: WebsiteXrayReport | WebsiteXrayComparisonReport,
): input is WebsiteXrayComparisonReport {
  return (
    typeof input === 'object' &&
    input !== null &&
    'primaryReport' in input &&
    'competitorReport' in input
  );
}

function pickRecommendedThemeForSlug(slug: string): DemoThemeId {
  if (slug === 'nail-spa' || slug === 'my-pham-skincare' || slug === 'hoa-tuoi-qua-tang') {
    return 'nail_spa_beauty';
  }
  if (slug === 'cafe-fnb' || slug === 'nha-hang-lau-nuong' || slug === 'tiem-banh-kem') {
    return 'friendly_creative';
  }
  if (slug === 'nha-khoa' || slug === 'medical-clinic' || slug === 'nha-thuoc-tpcn') {
    return 'corporate_pro';
  }
  if (slug === 'cong-ty-phan-mem-saas' || slug === 'garage-oto') {
    return 'tech_dark_pro';
  }
  if (slug === 'bat-dong-san' || slug === 'noi-that-xay-dung') {
    return 'real_estate_gold';
  }
  if (slug === 'khach-san-homestay' || slug === 'du-lich-tour') {
    return 'ocean_resort';
  }
  if (slug === 'thoi-trang-localbrand' || slug === 'gym-yoga') {
    return 'streetwear_bold';
  }
  return 'minimal_modern';
}

function sanitizeBrandFromAudit(raw: string, domain: string): string {
  const cleaned = String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  if (cleaned.length >= 2) return cleaned;
  const host = String(domain || '')
    .replace(/^www\./i, '')
    .split('.')[0]
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!host) return 'Thương hiệu của bạn';
  return host.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 60);
}

/**
 * Pure deterministic (< 5ms, 0 LLM) mapper from an X-Ray or Competitor Comparison report
 * into a Zero-PII Auto-Demo Sketch blueprint with preselected advanced modules.
 */
export function mapAuditReportToSketch(
  input: WebsiteXrayReport | WebsiteXrayComparisonReport,
): AuditToSketchMappingResult {
  const comparison = isComparisonReport(input) ? input : null;
  const primary = comparison ? comparison.primaryReport : (input as WebsiteXrayReport);
  const competitor = comparison ? comparison.competitorReport : null;

  const weakSet = new Set<AuditPillarTarget>();
  let trailingGapPoints = 0;

  for (const pillar of primary.pillars) {
    const pct = pillar.maxScore > 0 ? (pillar.score / pillar.maxScore) * 100 : 100;
    const target = mapXrayPillarToCatalogTarget(pillar.id);
    if (pct < 75) {
      weakSet.add(target);
    }
    if (competitor) {
      const compPillar = competitor.pillars.find((p) => p.id === pillar.id);
      if (compPillar) {
        const deltaPct =
          pillar.maxScore > 0
            ? ((pillar.score - compPillar.score) / pillar.maxScore) * 100
            : 0;
        if (deltaPct <= -10) {
          weakSet.add(target);
          trailingGapPoints += Math.abs(Math.round(deltaPct));
        }
      }
    }
  }

  // Fallback when site is already decent: prioritize speed + seo_ai to stay ahead
  if (weakSet.size === 0) {
    weakSet.add('speed');
    weakSet.add('seo_ai');
  }

  const weakPillars = Array.from(weakSet);
  const rawSlug = String(primary.suggestedPack || '').trim().toLowerCase();
  const slug = isValidDemoSlug(rawSlug) ? rawSlug : VALID_FALLBACK_SLUG;
  const themeId = pickRecommendedThemeForSlug(slug);

  // Score each advanced catalog module by (industry match + weak pillar overlap)
  const scoredCandidates = ADVANCED_FEATURE_CATALOG.map((spec) => {
    const targets = spec.targetAuditPillars || [];
    const pillarHits = targets.filter((t) => weakSet.has(t)).length;
    const industryHit = isFeatureRecommendedForIndustry(spec, slug) ? 1 : 0;
    return {
      spec,
      pillarHits,
      industryHit,
      score: pillarHits * 3 + industryHit * 2 + (spec.priority === 'essential' ? 1 : 0),
    };
  })
    .filter((item) => item.pillarHits > 0)
    .sort((a, b) => b.score - a.score);

  const preselectedFeatureIds = scoredCandidates.slice(0, 4).map((c) => c.spec.id);
  const brandName = sanitizeBrandFromAudit(primary.detectedBrandName, primary.domain);

  const auditGapScore = comparison
    ? Math.max(
        0,
        Math.min(
          100,
          Math.max(
            100 - primary.overallScore,
            Math.max(0, competitor ? competitor.overallScore - primary.overallScore : 0) +
              Math.round(trailingGapPoints / 4),
          ),
        ),
      )
    : Math.max(0, Math.min(100, 100 - primary.overallScore));

  const tagline = comparison && competitor
    ? `Bản nâng cấp Cloudflare Edge vượt ${competitor.domain} — Tải < 0.8s & chuẩn chuyển đổi`
    : `Bản nâng cấp chuẩn tốc độ & SEO AI cho ${brandName} (khắc phục ${weakPillars.length} điểm yếu X-Quang)`;

  return {
    slug,
    themeId,
    brandName,
    tagline: tagline.slice(0, 90),
    preselectedFeatureIds,
    weakPillars,
    auditGapScore,
    entryChannel: comparison ? 'compare_audit' : 'xray_audit',
    sourceAuditId: comparison ? comparison.id : primary.id,
  };
}
