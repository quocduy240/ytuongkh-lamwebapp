import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../../src/data/defaultConfig';
import {
  ADVANCED_FEATURE_CATALOG,
  compileSelectedFeaturesArchitecture,
} from '../../src/data/demoFeatureCatalog';
import {
  buildDomainAdvancedFeaturesForIndustry,
  getMockIdeaFormData,
} from '../../src/data/mockData';
import type { DomainAdvancedFeature, SubmittedRecord } from '../../src/types/ideaForm';
import {
  buildContextualDemoCredentials,
  generateAiStudioDemoBlueprint,
  resolveAdaptiveCloudflareStack,
} from '../../src/utils/aiStudioDemoBlueprint';

function stripJsoncComments(raw: string): string {
  return raw
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');
}

function makeTestRecord(selectedDemoFeatureIds?: string[]): SubmittedRecord {
  const formData = {
    ...getMockIdeaFormData('vi'),
    brandName: 'Nha Khoa Minh Anh',
    industry: 'Nha khoa thẩm mỹ',
    websiteType: 'booking_service',
    selectedDemoFeatureIds,
  };
  return {
    id: 'sub-test-001',
    requestCode: 'YT-2026-0099',
    submittedAt: '2026-12-15T01:00:00.000Z',
    submittedLanguage: 'vi',
    status: 'new',
    formData,
    uploadedAssetsMeta: [],
    adminNotes: '',
    deliveredDemoUrl: '',
    markdownPrd: '',
    webhookStatus: 'not_configured',
    source: 'local',
  };
}

function pickOnlyCatalogIds(ids: string[]): DomainAdvancedFeature[] {
  const wanted = new Set(ids);
  return ADVANCED_FEATURE_CATALOG.map((spec) => ({
    id: spec.id,
    title: spec.title,
    category: spec.category,
    businessImpact: spec.businessImpact,
    implementationHint: spec.implementationHint,
    priority: spec.priority,
    selected: wanted.has(spec.id),
  }));
}

describe('Phase 2 Pillar 3 — Feature-driven Modular Monolith Blueprint & Cloudflare Compiler', () => {
  it('syncs buildDomainAdvancedFeaturesForIndustry with demoFeatureCatalog and preserves client-picked Demo features', () => {
    const formData = {
      ...getMockIdeaFormData('vi'),
      industry: 'Nha khoa thẩm mỹ',
      websiteType: 'booking_service',
      selectedDemoFeatureIds: ['adv-booking-realtime', 'adv-loyalty-crm'],
    };
    const features = buildDomainAdvancedFeaturesForIndustry(formData, 'vi');

    expect(features.length).toBe(ADVANCED_FEATURE_CATALOG.length);
    const selectedIds = features.filter((f) => f.selected).map((f) => f.id);
    expect(selectedIds).toContain('adv-booking-realtime');
    expect(selectedIds).toContain('adv-loyalty-crm');
    expect(selectedIds).toHaveLength(2);
  });

  it('compiles Booking + VietQR selection into Modular Monolith folders, deduplicated D1 SQL, API contracts, and omits unused R2/Cron bindings', () => {
    const record = makeTestRecord(['adv-booking-realtime']);
    const domainFeatures = pickOnlyCatalogIds(['adv-booking-realtime', 'adv-vietqr-checkout']);
    const credentials = buildContextualDemoCredentials({
      formData: record.formData,
      projectSlug: 'demo-nha-khoa-minh-anh',
      requestCode: record.requestCode,
      mode: 'auto',
    });

    const stack = resolveAdaptiveCloudflareStack({
      formData: record.formData,
      projectSlug: 'demo-nha-khoa-minh-anh',
      domainFeatures,
    });

    expect(stack.needsR2).toBe(false);
    expect(stack.needsScheduledHandler).toBe(false);
    expect(stack.wranglerJsonc).toContain('"d1_databases"');
    expect(stack.wranglerJsonc).toContain('"kv_namespaces"');
    expect(stack.wranglerJsonc).not.toContain('"r2_buckets"');
    expect(stack.wranglerJsonc).not.toContain('"crons"');
    expect(stack.workerEnvLines.join('\n')).not.toContain('R2?: R2Bucket;');
    expect(() => JSON.parse(stripJsoncComments(stack.wranglerJsonc))).not.toThrow();

    const md = generateAiStudioDemoBlueprint({
      record,
      formData: record.formData,
      catalog: DEFAULT_CATALOG,
      projectSlug: 'demo-nha-khoa-minh-anh',
      domainFeatures,
      credentials,
    });

    // Modular Monolith Clean Architecture tree & Dependency Rule
    expect(md).toContain('src/modules/');
    expect(md).toContain('booking/');
    expect(md).toContain('orders-vietqr/');
    expect(md).toContain('domain/');
    expect(md).toContain('application/');
    expect(md).toContain('infrastructure/');
    expect(md).toContain('presentation/');
    expect(md).toContain('presentation → application → domain ← infrastructure');
    expect(md).toContain('[KHÁCH CHỌN TỪ DEMO]');

    // D1 SQL tables generated without duplicate CREATE TABLE IF NOT EXISTS bookings
    const bookingTableMatches = md.match(/CREATE TABLE IF NOT EXISTS bookings\b/g) || [];
    expect(bookingTableMatches.length).toBe(1);
    expect(md).toContain('CREATE TABLE IF NOT EXISTS orders');
    expect(md).toContain('CREATE INDEX IF NOT EXISTS idx_bookings_slot');
    expect(md).toContain('CREATE INDEX IF NOT EXISTS idx_orders_status');

    // API endpoints contract
    expect(md).toContain('GET /api/booking/slots');
    expect(md).toContain('POST /api/booking/create');
    expect(md).toContain('POST /api/orders/create');
    expect(md).toContain('GET /api/orders/:orderCode');
  });

  it('enables R2 + Cron bindings, scheduled() handler, and matching SQL/modules when R2 Media + Cron Reminders + Loyalty CRM are checked', () => {
    const record = makeTestRecord(['adv-r2-media-watermark', 'adv-cron-reminders']);
    const domainFeatures = pickOnlyCatalogIds([
      'adv-r2-media-watermark',
      'adv-cron-reminders',
      'adv-loyalty-crm',
    ]);
    const credentials = buildContextualDemoCredentials({
      formData: record.formData,
      projectSlug: 'demo-studio-minh-anh',
      requestCode: record.requestCode,
      mode: 'auto',
    });

    const stack = resolveAdaptiveCloudflareStack({
      formData: record.formData,
      projectSlug: 'demo-studio-minh-anh',
      domainFeatures,
    });

    expect(stack.needsR2).toBe(true);
    expect(stack.needsScheduledHandler).toBe(true);
    expect(stack.wranglerJsonc).toContain('"r2_buckets"');
    expect(stack.wranglerJsonc).toContain('"triggers"');
    expect(stack.wranglerJsonc).toContain('"crons": ["0 1 * * *"]');
    expect(stack.workerEnvLines.join('\n')).toContain('R2?: R2Bucket;');
    expect(() => JSON.parse(stripJsoncComments(stack.wranglerJsonc))).not.toThrow();

    const md = generateAiStudioDemoBlueprint({
      record,
      formData: record.formData,
      catalog: DEFAULT_CATALOG,
      projectSlug: 'demo-studio-minh-anh',
      domainFeatures,
      credentials,
    });

    expect(md).toContain('r2-media/');
    expect(md).toContain('retention-cron/');
    expect(md).toContain('loyalty-crm/');
    expect(md).toContain('CREATE TABLE IF NOT EXISTS media_assets');
    expect(md).toContain('CREATE TABLE IF NOT EXISTS scheduled_reminders');
    expect(md).toContain('CREATE TABLE IF NOT EXISTS loyalty_members');
    expect(md).toContain('POST /api/admin/media/upload');
    expect(md).toContain('POST /api/admin/reminders/run-now');
    expect(md).toContain('GET /api/loyalty/lookup');
    expect(md).toContain('scheduled(controller, env, ctx)');
  });

  it('synthesizes clean module + D1 table + endpoints for custom Admin features and embeds 4-viewport Responsive + DevOps QA gates', () => {
    const record = makeTestRecord([]);
    const customFeatures: DomainAdvancedFeature[] = [
      {
        id: 'custom-lab-results',
        title: 'Tra cứu kết quả xét nghiệm online',
        category: 'Tính năng tùy biến',
        businessImpact: 'Khách tự tải phiếu kết quả bằng mã hồ sơ bảo mật.',
        implementationHint: 'D1 + R2 upload PDF/ảnh kết quả + Cron dọn link hết hạn.',
        priority: 'essential',
        selected: true,
      },
    ];

    const compiled = compileSelectedFeaturesArchitecture(customFeatures);
    expect(compiled.modules[0]?.cleanArchModule).toBe('modules/lab-results');
    expect(compiled.d1TableNames).toContain('custom_lab_results');
    expect(compiled.needsR2).toBe(true);
    expect(compiled.needsCron).toBe(true);

    const credentials = buildContextualDemoCredentials({
      formData: record.formData,
      projectSlug: 'demo-lab-minh-anh',
      requestCode: record.requestCode,
      mode: 'auto',
    });
    const md = generateAiStudioDemoBlueprint({
      record,
      formData: record.formData,
      catalog: DEFAULT_CATALOG,
      projectSlug: 'demo-lab-minh-anh',
      domainFeatures: customFeatures,
      credentials,
    });

    expect(md).toContain('lab-results/');
    expect(md).toContain('CREATE TABLE IF NOT EXISTS custom_lab_results');
    expect(md).toContain('GET /api/lab-results');

    // Section 5: Multi-Device Responsive & Cloudflare DevOps QA Verification
    expect(md).toContain('320px');
    expect(md).toContain('390px');
    expect(md).toContain('768px');
    expect(md).toContain('1280px');
    expect(md).toContain('npx tsc --noEmit');
    expect(md).toContain('npm run build');
    expect(md).toContain('npx wrangler deploy --dry-run');
  });
});
