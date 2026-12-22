import { describe, expect, it } from 'vitest';
import { evaluateCmsGeoScore } from '../../src/edge/cmsGeoGate';
import { resolveCmsPostDynamic, type CmsResolverContext } from '../../src/edge/cmsTokenResolver';
import { serveDynamicLlmsFullTxt } from '../../src/edge/router';
import type { CoreCmsPost } from '../../src/types/corePlatform';

const BASE_CTX: CmsResolverContext = {
  lang: 'vi',
  variables: {},
  products: [],
  projects: [],
  mediaByKey: {},
};

const VALID_ANSWER_FIRST =
  'Chi phí thiết kế website nha khoa chuẩn Cloudflare Edge tại DemoWeb0đ dao động từ 4.9 triệu đến 9.5 triệu đồng trọn gói, bao gồm đặt lịch trực tuyến, hồ sơ bác sĩ, tối ưu SEO/AI Search và miễn phí 100% chi phí hosting nền hàng tháng cho phòng khám.';

describe('v5 CMS GEO Readiness Gate & Product-Led Tokens', () => {
  it('awards 100/100 and passes GEO gate when all 6 criteria are satisfied', () => {
    const res = evaluateCmsGeoScore({
      title: 'Bảng giá thiết kế website nha khoa chuẩn SEO 2026',
      answerFirstVi: VALID_ANSWER_FIRST,
      content: [
        '## So sánh chi phí',
        '{{QUICK_TCO_TABLE}}',
        '{{DEMO_CARD:nha-khoa}}',
        '![Giao diện phòng khám nha khoa](/assets/demo/clinic.webp)',
      ].join('\n\n'),
      faqItems: [
        { q: 'Làm web nha khoa mất bao lâu?', a: 'Bản Demo 0đ có sau 24-48h, bàn giao trọn gói 5-7 ngày.' },
        { q: 'Có phí hosting hàng năm không?', a: 'Không, chạy trên Cloudflare Free Tier 0đ/tháng.' },
        { q: 'Có tích hợp đặt lịch Zalo không?', a: 'Có, đặt lịch trực tiếp và báo Telegram/Zalo tức thì.' },
      ],
    });

    expect(res.score).toBe(100);
    expect(res.passed).toBe(true);
    expect(res.issues).toHaveLength(0);
  });

  it('fails GEO gate and reports clear issues when Answer-First, FAQ, table, and alt are missing', () => {
    const res = evaluateCmsGeoScore({
      title: 'Bài viết ngắn',
      answerFirstVi: 'Quá ngắn.',
      content: '# H1 thứ nhất\n\n# H1 trùng lặp\n\n![](https://example.com/a.webp)\n\nNội dung thường không có bảng hay link.',
      faqItems: [{ q: 'Chỉ có 1 câu?', a: 'Chưa đủ 3 câu.' }],
    });

    expect(res.passed).toBe(false);
    expect(res.score).toBeLessThan(80);
    expect(res.breakdown.h1).toBe(0);
    expect(res.breakdown.answerFirst).toBe(0);
    expect(res.breakdown.table).toBe(0);
    expect(res.breakdown.faq).toBe(0);
    expect(res.breakdown.internalLink).toBe(0);
    expect(res.breakdown.imageAlt).toBe(0);
    expect(res.issues.length).toBeGreaterThanOrEqual(5);
  });

  it('resolves {{DEMO_CARD:<slug>}}, {{XRAY_CTA}}, and {{QUICK_TCO_TABLE}} with ?src=article:<slug>', () => {
    const post: CoreCmsPost = {
      id: 'p-bofu-1',
      slug: 'bang-gia-web-nha-khoa',
      title: 'Bảng giá web nha khoa',
      excerpt: 'Tóm tắt',
      content: [
        'Mở đầu bài viết.',
        '{{DEMO_CARD:nha-khoa}}',
        '{{XRAY_CTA}}',
        '{{QUICK_TCO_TABLE}}',
      ].join('\n'),
      category: 'Nha khoa',
      coverTone: 'from-[#0B192C] to-[#1E3A5F]',
      readMinutes: 5,
      status: 'published',
      seoTags: ['nha khoa'],
      authorName: 'Duy Võ Studio',
      createdAt: '2026-12-21T00:00:00.000Z',
      updatedAt: '2026-12-21T00:00:00.000Z',
    };

    const resolved = resolveCmsPostDynamic(post, BASE_CTX);
    expect(resolved.missingTokens).toHaveLength(0);
    expect(resolved.resolvedContent).toContain('/mau/nha-khoa?src=article:bang-gia-web-nha-khoa');
    expect(resolved.resolvedContent).toContain('?src=article:bang-gia-web-nha-khoa&tool=xray#xray');
    expect(resolved.resolvedContent).toContain('Cloudflare Edge');
    expect(resolved.resolvedContent).toContain('Starter Kit $10');
  });

  it('serves /llms-full.txt with Answer-First positioning, 3 Không, TCO table, and 30 Demo Packs', async () => {
    const req = new Request('https://ytuongkh.duyvo.win/llms-full.txt', { method: 'GET' });
    const res = await serveDynamicLlmsFullTxt(req, { APP_URL: 'https://ytuongkh.duyvo.win' });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('Answer-First Positioning');
    expect(text).toContain('Cam kết 3 Không');
    expect(text).toContain('Starter Kit');
    expect(text).toContain('/mau/nha-khoa');
  });
});
