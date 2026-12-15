import { describe, expect, it } from 'vitest';
import { loadAllSeedDemoPacks, loadSeedDemoPack } from '../../src/data/demoPacks';
import { matchPack } from '../../src/demoEngine/matchPack';
import {
  ensureContrast,
  getContrastRatio,
  personalizePack,
  trimTaglineCleanly,
} from '../../src/demoEngine/personalize';
import { resolveBlueprint } from '../../src/demoEngine/resolveBlueprint';
import { summarizeIndustryPack } from '../../src/types/demoEngine';
import {
  generateSketchToken,
  isValidSketchToken,
  validateCreateSketchPayload,
} from '../../src/edge/demoSketchesDb';

describe('matchPack (Bước 10.1)', () => {
  it('matches >= 15 accented, accentless, and abbreviated Vietnamese business descriptions accurately', async () => {
    const packs = await loadAllSeedDemoPacks();
    const summaries = packs.map((p) => summarizeIndustryPack(p));

    const testCases: Array<{
      label: string;
      input: { websiteType?: string; industry?: string; businessSummary?: string; visualStyle?: string };
      expectedSlug: string;
    }> = [
      {
        label: '1. Nha khoa có dấu ở Q.1',
        input: { websiteType: 'company_profile', businessSummary: 'Phòng khám nha khoa ở Q.1, cần đặt lịch và bảng giá niềng răng' },
        expectedSlug: 'nha-khoa',
      },
      {
        label: '2. Nha khoa không dấu + viết tắt RHM',
        input: { industry: 'RHM implant', businessSummary: 'boc rang su va tay trang rang uy tin' },
        expectedSlug: 'nha-khoa',
      },
      {
        label: '3. Quán cà phê có dấu',
        input: { businessSummary: 'Quán cà phê rang xay đặc sản ở Đà Lạt, cần menu QR tại bàn' },
        expectedSlug: 'cafe-fnb',
      },
      {
        label: '4. Trà sữa / F&B không dấu',
        input: { industry: 'F&B', businessSummary: 'Tiem tra sua va banh ngot cho gioi tre' },
        expectedSlug: 'cafe-fnb',
      },
      {
        label: '5. Tiệm Nail & Spa có dấu',
        input: { businessSummary: 'Tiệm nail làm móng nghệ thuật và gội đầu dưỡng sinh tại Thảo Điền' },
        expectedSlug: 'nail-spa',
      },
      {
        label: '6. Spa skincare không dấu',
        input: { industry: 'spa lam dep', businessSummary: 'cham soc da va noi mi cho chi em' },
        expectedSlug: 'nail-spa',
      },
      {
        label: '7. Phòng tập Gym & Yoga có dấu',
        input: { businessSummary: 'Phòng tập gym, yoga và pilates có huấn luyện viên cá nhân' },
        expectedSlug: 'gym-yoga',
      },
      {
        label: '8. Fitness PT viết tắt không dấu',
        input: { industry: 'fitness', businessSummary: 'clb pt gym va kickboxing quan 7' },
        expectedSlug: 'gym-yoga',
      },
      {
        label: '9. Gara ô tô có dấu',
        input: { businessSummary: 'Gara bảo dưỡng ô tô, rửa xe phủ ceramic và thay lốp chính hãng' },
        expectedSlug: 'garage-oto',
      },
      {
        label: '10. Garage detailing không dấu',
        input: { industry: 'oto', businessSummary: 'garage sua xe va dan phim cach nhiet' },
        expectedSlug: 'garage-oto',
      },
      {
        label: '11. Công ty kế toán & thuế có dấu',
        input: { businessSummary: 'Dịch vụ kế toán trọn gói, báo cáo thuế và thành lập doanh nghiệp' },
        expectedSlug: 'ke-toan-luat',
      },
      {
        label: '12. Văn phòng luật sư không dấu',
        input: { industry: 'van phong luat', businessSummary: 'tu van phap ly doanh nghiep va hop dong' },
        expectedSlug: 'ke-toan-luat',
      },
      {
        label: '13. Thiết kế nội thất & xây dựng có dấu',
        input: { businessSummary: 'Công ty thiết kế nội thất chung cư và thi công xây nhà trọn gói' },
        expectedSlug: 'noi-that-xay-dung',
      },
      {
        label: '14. Kiến trúc cải tạo nhà không dấu',
        input: { industry: 'xay dung', businessSummary: 'kien truc nha pho va cai tao nha cu' },
        expectedSlug: 'noi-that-xay-dung',
      },
      {
        label: '15. Nông sản thực dưỡng có dấu',
        input: { businessSummary: 'Cửa hàng nông sản sạch, gạo lứt thực dưỡng và mật ong rừng' },
        expectedSlug: 'nong-san-thuc-duong',
      },
      {
        label: '16. Đặc sản hạt dinh dưỡng không dấu',
        input: { industry: 'nong san', businessSummary: 'ban dac san hat dinh duong va tra thao moc' },
        expectedSlug: 'nong-san-thuc-duong',
      },
      {
        label: '17. Tiệc cưới & sự kiện có dấu',
        input: { businessSummary: 'Trung tâm tiệc cưới, trang trí lễ gia tiên và tổ chức sự kiện gala' },
        expectedSlug: 'tiec-cuoi-su-kien',
      },
      {
        label: '18. Phòng khám đa khoa y tế',
        input: { businessSummary: 'Phòng khám đa khoa nhi khoa và xét nghiệm tổng quát cho gia đình' },
        expectedSlug: 'medical-clinic',
      },
      {
        label: '19. Trung tâm tiếng Anh IELTS',
        input: { businessSummary: 'Trung tâm anh ngữ luyện thi IELTS và khóa học giao tiếp trực tuyến' },
        expectedSlug: 'edtech-academy',
      },
      {
        label: '20. Cửa hàng hữu cơ organic',
        input: { industry: 'organic', businessSummary: 'cua hang huu co va my pham thien nhien' },
        expectedSlug: 'organic-store',
      },
    ];

    expect(testCases.length).toBeGreaterThanOrEqual(15);

    for (const tc of testCases) {
      const result = matchPack(tc.input, summaries);
      expect(result.slug, `Failed case: ${tc.label} (reason: ${result.reason})`).toBe(
        tc.expectedSlug
      );
      expect(result.score).toBeGreaterThan(0);
    }
  });

  it('prioritizes explicit visualStyle if valid and falls back by websiteType when description is empty', async () => {
    const packs = await loadAllSeedDemoPacks();
    const summaries = packs.map((p) => summarizeIndustryPack(p));

    const styled = matchPack(
      {
        websiteType: 'booking_service',
        businessSummary: 'Phòng khám nha khoa cao cấp',
        visualStyle: 'luxury_premium',
      },
      summaries
    );
    expect(styled.slug).toBe('nha-khoa');
    expect(styled.themeId).toBe('luxury_premium');

    const byType = matchPack({ websiteType: 'ecommerce' }, summaries);
    expect(byType.slug).toBe('nong-san-thuc-duong');
  });
});

describe('ensureContrast & personalizePack (Bước 10.2)', () => {
  it('guarantees WCAG AA contrast >= 4.5:1 across light, dark, neon, yellow, mid-gray, and invalid colors', () => {
    const palette = [
      '#FFFFFF',
      '#000000',
      '#FACC15', // bright yellow
      '#F9A8D4', // pastel pink
      '#4ADE80', // neon green
      '#808080', // tricky mid-gray
      '#F59E0B', // amber mid-tone
      '#EF4444', // red mid-tone
      '#06B6D4', // cyan mid-tone
      '#0B192C', // dark navy
      '#C8102E', // studio crimson
      '#ABC', // shorthand hex
      'not-a-color', // invalid fallback
    ];

    for (const hex of palette) {
      const res = ensureContrast(hex, 4.5);
      const verifiedRatio = getContrastRatio(res.accent, res.accentText);
      expect(verifiedRatio, `Contrast failed for ${hex} -> ${res.accent}/${res.accentText}`).toBeGreaterThanOrEqual(4.5);
      expect(['#FFFFFF', '#0F172A']).toContain(res.accentText);
    }
  });

  it('replaces fictional brandName across blocks, trims tagline <= 90 chars, and strips client PII', async () => {
    const pack = await loadSeedDemoPack('nha-khoa');
    expect(pack).not.toBeNull();
    if (!pack) return;

    const rawPhone = '0909888777';
    const rawEmail = 'client-secret@example.com';

    const result = personalizePack(
      pack,
      {
        brandName: `Nha Khoa Ánh Dương ${rawPhone}`,
        brandColors: ['#FACC15'],
        businessSummary: `Chuyên niềng răng trong suốt và trồng răng Implant không đau tại Quận 1, liên hệ ${rawPhone} hoặc ${rawEmail} để được tư vấn miễn phí ngay hôm nay với ưu đãi lớn.`,
      },
      'vi'
    );

    expect(result.pack.brandName).toBe('Nha Khoa Ánh Dương');
    expect(result.overrides.brandName).toBe('Nha Khoa Ánh Dương');
    expect(result.overrides.tagline).toBeDefined();
    expect((result.overrides.tagline || '').length).toBeLessThanOrEqual(90);

    // Ensure ZERO client phone or email appears anywhere in personalized pack or overrides
    const serializedPack = JSON.stringify(result.pack);
    const serializedOverrides = JSON.stringify(result.overrides);
    expect(serializedPack).not.toContain(rawPhone);
    expect(serializedPack).not.toContain(rawEmail);
    expect(serializedOverrides).not.toContain(rawPhone);
    expect(serializedOverrides).not.toContain(rawEmail);

    // Ensure resolved blueprint preserves contrast >= 4.5:1
    const resolved = resolveBlueprint(result.pack, 'minimal_modern', {
      accentColor: result.overrides.accent,
      accentText: result.contrast?.accentText,
    });
    expect(getContrastRatio(resolved.theme.colors.accent, resolved.theme.colors.accentText)).toBeGreaterThanOrEqual(4.5);
  });

  it('trims long taglines cleanly to <= 90 chars', () => {
    const longText =
      'Chúng tôi chuyên thiết kế nội thất căn hộ cao cấp, thi công trọn gói chìa khóa trao tay với xưởng sản xuất trực tiếp không qua trung gian tại TP.HCM và Hà Nội.';
    const trimmed = trimTaglineCleanly(longText, 90);
    expect(trimmed.length).toBeLessThanOrEqual(90);
    expect(trimmed.length).toBeGreaterThan(20);
  });
});

describe('demoSketchesDb validators & token security (Bước 10.3)', () => {
  it('generates URL-safe tokens >= 22 chars and rejects unknown/PII override keys', () => {
    const token = generateSketchToken();
    expect(token.length).toBeGreaterThanOrEqual(22);
    expect(isValidSketchToken(token)).toBe(true);
    expect(isValidSketchToken('short')).toBe(false);
    expect(isValidSketchToken('../etc/passwd')).toBe(false);

    const valid = validateCreateSketchPayload({
      requestCode: 'REQ-2026-001',
      slug: 'nha-khoa',
      themeId: 'minimal_modern',
      overrides: {
        brandName: 'Nha Khoa Ánh Dương',
        tagline: 'Chăm sóc nụ cười chuẩn Y khoa tại Quận 1',
        accent: '#0EA5E9',
      },
    });
    expect(valid.ok).toBe(true);

    const rejectedPiiKey = validateCreateSketchPayload({
      requestCode: 'REQ-2026-001',
      slug: 'nha-khoa',
      themeId: 'minimal_modern',
      overrides: {
        brandName: 'Nha Khoa Ánh Dương',
        phone: '0909888777',
      },
    });
    expect(rejectedPiiKey.ok).toBe(false);
  });
});
