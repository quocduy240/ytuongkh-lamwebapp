import { describe, expect, it } from 'vitest';
import { mapAuditReportToSketch } from '../../src/edge/auditToSketchMapper';
import type {
  WebsiteXrayComparisonReport,
  WebsiteXrayReport,
} from '../../src/edge/websiteXrayEngine';

function makeSingleReport(overrides: Partial<WebsiteXrayReport> = {}): WebsiteXrayReport {
  return {
    id: 'xray-ab12cd34',
    analyzedAt: '2026-12-21T10:00:00.000Z',
    requestedUrl: 'https://nhakhoaminhanh.vn',
    finalUrl: 'https://nhakhoaminhanh.vn/',
    domain: 'nhakhoaminhanh.vn',
    detectedBrandName: 'Nha Khoa Minh Anh',
    suggestedPack: 'nha-khoa',
    industryMatched: true,
    overallScore: 54,
    grade: 'needs_upgrade',
    metrics: {
      ttfbMs: 1450,
      htmlBytes: 185000,
      statusCode: 200,
      httpsEnabled: true,
      compression: 'none',
      hasCacheControl: false,
      totalImages: 14,
      lazyImages: 2,
      sizedImages: 4,
      modernFormatImages: 1,
      unoptimizedImagePct: 86,
      titleLength: 32,
      descriptionLength: 0,
      h1Count: 1,
      hasCanonical: false,
      hasOpenGraph: false,
      hasJsonLd: false,
      hasViewport: false,
    },
    pillars: [
      { id: 'speed', titleVi: 'Tốc độ', titleEn: 'Speed', score: 9, maxScore: 20, findings: [] },
      { id: 'seo', titleVi: 'SEO & AI', titleEn: 'SEO', score: 10, maxScore: 20, findings: [] },
      { id: 'mobile', titleVi: 'Di động', titleEn: 'Mobile', score: 10, maxScore: 20, findings: [] },
      { id: 'images', titleVi: 'Hình ảnh', titleEn: 'Images', score: 12, maxScore: 20, findings: [] },
      { id: 'security', titleVi: 'Bảo mật', titleEn: 'Security', score: 13, maxScore: 20, findings: [] },
    ],
    topIssuesVi: [],
    topIssuesEn: [],
    ...overrides,
  };
}

describe('v5 Audit-to-Sketch Mapper (Unified Pipe)', () => {
  it('maps single WebsiteXrayReport weak pillars (< 75%) into preselected features and brand overrides', () => {
    const report = makeSingleReport();
    const mapped = mapAuditReportToSketch(report);

    expect(mapped.slug).toBe('nha-khoa');
    expect(mapped.sourceAuditId).toBe('xray-ab12cd34');
    expect(mapped.entryChannel).toBe('xray_audit');
    expect(mapped.brandName).toContain('Nha Khoa Minh Anh');
    expect(mapped.weakPillars).toContain('speed');
    expect(mapped.weakPillars).toContain('seo_ai');
    expect(mapped.weakPillars).toContain('mobile');
    expect(mapped.weakPillars).toContain('images');
    expect(mapped.preselectedFeatureIds.length).toBeGreaterThanOrEqual(2);
    expect(mapped.auditGapScore).toBe(46);
  });

  it('maps WebsiteXrayComparisonReport trailing competitor pillars (delta <= -10%) into compare_audit sketch', () => {
    const primary = makeSingleReport({ overallScore: 52 });
    const competitor = makeSingleReport({
      id: 'xray-comp9988',
      domain: 'nhakhoaparis.vn',
      detectedBrandName: 'Nha Khoa Paris',
      overallScore: 88,
      grade: 'good',
      pillars: [
        { id: 'speed', titleVi: 'Tốc độ', titleEn: 'Speed', score: 19, maxScore: 20, findings: [] },
        { id: 'seo', titleVi: 'SEO & AI', titleEn: 'SEO', score: 18, maxScore: 20, findings: [] },
        { id: 'mobile', titleVi: 'Di động', titleEn: 'Mobile', score: 18, maxScore: 20, findings: [] },
        { id: 'images', titleVi: 'Hình ảnh', titleEn: 'Images', score: 17, maxScore: 20, findings: [] },
        { id: 'security', titleVi: 'Bảo mật', titleEn: 'Security', score: 16, maxScore: 20, findings: [] },
      ],
    });

    const comparison: WebsiteXrayComparisonReport = {
      id: 'xcmp-55aa66bb',
      comparedAt: '2026-12-21T10:05:00.000Z',
      primaryReport: primary,
      competitorReport: competitor,
      deltas: {
        ttfbDeltaMs: 950,
        overallDelta: -36,
        speedDelta: -10,
        mobileDelta: -8,
        imageDelta: -5,
        seoDelta: -8,
        securityDelta: -3,
      },
      competitorAdvantagesVi: [],
      competitorAdvantagesEn: [],
      winningPlanVi: [],
      winningPlanEn: [],
    };

    const mapped = mapAuditReportToSketch(comparison);
    expect(mapped.entryChannel).toBe('compare_audit');
    expect(mapped.sourceAuditId).toBe('xcmp-55aa66bb');
    expect(mapped.auditGapScore).toBeGreaterThanOrEqual(48);
    expect(mapped.tagline).toContain('nhakhoaparis.vn');
    expect(mapped.preselectedFeatureIds.length).toBeGreaterThanOrEqual(2);
  });
});
