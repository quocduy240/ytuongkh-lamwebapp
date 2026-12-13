import type { IdeaFormData, Language, SubmittedRecord } from '../types/ideaForm';

export interface InstantPackageEstimate {
  tierKey: 'starter' | 'growth' | 'flagship';
  tierName: string;
  tierTagline: string;
  priceRangeLabel: string;
  demoEtaLabel: string;
  launchEtaLabel: string;
  recommendedHighlights: string[];
  complexityScore: number;
}

const FEATURE_WEIGHTS: Record<string, number> = {
  ecommerce: 28,
  online_payment: 18,
  ai_web_automation: 22,
  booking_calendar: 14,
  multilingual: 14,
  crm_integration: 16,
  member_portal: 18,
  blog_cms: 8,
  seo_analytics: 6,
  contact_zalo: 4,
};

const TYPE_BASE_MILLION_VND: Record<string, [number, number]> = {
  landing_page: [4.5, 7.5],
  corporate_intro: [7.5, 13.0],
  ecommerce_shop: [12.0, 22.0],
  booking_service: [9.5, 16.5],
  portfolio_personal: [5.5, 9.5],
  education_course: [11.0, 19.5],
  real_estate: [10.5, 18.0],
  unsure: [7.0, 13.0],
};

function formatMillionVnd(value: number): string {
  const rounded = Math.round(value * 2) / 2;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

/**
 * Deterministic, instant (0ms) transparent package & timeline estimator
 * derived from Step 1–2 client selections to eliminate hesitation before submission.
 */
export function computeInstantPackageEstimate(
  data: IdeaFormData,
  lang: Language
): InstantPackageEstimate {
  const isEn = lang === 'en';
  const [baseMin, baseMax] = TYPE_BASE_MILLION_VND[data.websiteType] || [7.5, 13.5];

  let extraWeight = 0;
  for (const feat of data.features) {
    extraWeight += FEATURE_WEIGHTS[feat] ?? 6;
  }

  const hasAiAuto = data.features.includes('ai_web_automation');
  const aiTaskCount = hasAiAuto ? (data.aiAutomationTasks?.length || 0) : 0;
  extraWeight += aiTaskCount * 3;

  if (data.otherFeature.trim().length > 10) {
    extraWeight += 8;
  }

  const isUrgent =
    data.timeline === 'asap' ||
    data.timeline === 'urgent' ||
    data.timeline === '1_2_weeks' ||
    data.timeline.toLowerCase().includes('gap');

  const complexityScore = Math.min(100, Math.round(25 + extraWeight));
  const addMin = Math.round((extraWeight / 20) * 1.5 * 2) / 2;
  const addMax = Math.round((extraWeight / 16) * 2.2 * 2) / 2;

  const minVnd = Math.max(4.5, baseMin + addMin);
  const maxVnd = Math.max(minVnd + 3.0, baseMax + addMax);

  let tierKey: InstantPackageEstimate['tierKey'] = 'starter';
  if (complexityScore >= 65 || data.websiteType === 'ecommerce_shop' || hasAiAuto) {
    tierKey = 'flagship';
  } else if (complexityScore >= 40 || data.features.length >= 3) {
    tierKey = 'growth';
  }

  const tierMap = {
    starter: {
      vi: {
        name: 'Studio Tinh Gọn (Starter)',
        tagline: 'Tập trung tốc độ, thẩm mỹ sắc nét và chuyển đổi khách liên hệ tức thì.',
      },
      en: {
        name: 'Studio Essentials (Starter)',
        tagline: 'Focused on high-craft aesthetics, instant load speed, and immediate lead capture.',
      },
    },
    growth: {
      vi: {
        name: 'Studio Tăng Trưởng (Growth)',
        tagline: 'Kiến trúc đa trang chuẩn SEO, CMS tự chủ và tối ưu phễu chuyển đổi đơn hàng.',
      },
      en: {
        name: 'Studio Growth Architecture',
        tagline: 'SEO-engineered multi-page experience with autonomous CMS and conversion funnels.',
      },
    },
    flagship: {
      vi: {
        name: 'Studio Toàn Diện (Flagship Edge)',
        tagline: 'Hệ sinh thái thương mại & tự động hóa vận hành tốc độ cao trên hạ tầng Cloud Edge toàn cầu.',
      },
      en: {
        name: 'Studio Flagship Edge Platform',
        tagline: 'Full commerce & automated operations suite running globally on Cloud Edge.',
      },
    },
  };

  const minUsd = Math.round((minVnd * 40) / 50) * 50;
  const maxUsd = Math.round((maxVnd * 40) / 50) * 50;

  const priceRangeLabel = isEn
    ? `$${minUsd.toLocaleString('en-US')} – $${maxUsd.toLocaleString('en-US')}`
    : `${formatMillionVnd(minVnd)} – ${formatMillionVnd(maxVnd)} triệu VNĐ`;

  const demoEtaLabel = isUrgent
    ? isEn
      ? '24 – 36 hours (Priority)'
      : '24 – 36 giờ (Ưu tiên)'
    : tierKey === 'flagship'
      ? isEn
        ? '48 – 72 hours'
        : '48 – 72 giờ'
      : isEn
        ? '24 – 48 hours'
        : '24 – 48 giờ';

  const launchEtaLabel =
    tierKey === 'starter'
      ? isEn
        ? '5 – 8 working days'
        : '5 – 8 ngày làm việc'
      : tierKey === 'growth'
        ? isEn
          ? '8 – 14 working days'
          : '8 – 14 ngày làm việc'
        : isEn
          ? '14 – 21 working days'
          : '14 – 21 ngày làm việc';

  const recommendedHighlights = isEn
    ? [
        'Complimentary interactive live Demo before any commitment',
        'Cloudflare Edge deployment for sub-second mobile speed',
        'Visual Pin-to-Comment refinement directly on your Demo',
      ]
    : [
        'Dựng bản Demo tương tác miễn phí để duyệt trước khi ký',
        'Hạ tầng Cloudflare Edge tải trang dưới 1 giây trên di động',
        'Ghim góp ý trực tiếp ngay trên bản Demo để tinh chỉnh tức thì',
      ];

  return {
    tierKey,
    tierName: tierMap[tierKey][lang].name,
    tierTagline: tierMap[tierKey][lang].tagline,
    priceRangeLabel,
    demoEtaLabel,
    launchEtaLabel,
    recommendedHighlights,
    complexityScore,
  };
}

export const PLACEHOLDER_ZALO_DIGITS = '0908000000';

export function isValidZaloNumber(contactZalo?: string | null): boolean {
  const digits = (contactZalo || '').replace(/\D/g, '');
  return digits.length >= 9 && digits !== PLACEHOLDER_ZALO_DIGITS;
}

export function normalizeZaloDirectUrl(contactZalo: string): string {
  const digits = (contactZalo || '').replace(/\D/g, '');
  if (!digits) return 'https://zalo.me/';
  return `https://zalo.me/${digits}`;
}

export function buildZaloFastTrackMessage(
  record: SubmittedRecord,
  estimate: InstantPackageEstimate,
  lang: Language
): string {
  const { formData, requestCode } = record;
  const brand = formData.brandName.trim() || formData.fullName.trim() || 'Dự án mới';
  if (lang === 'en') {
    return [
      `Hi Studio! I just submitted brief ${requestCode} for "${brand}".`,
      `• Contact: ${formData.fullName} (${formData.phoneZalo})`,
      `• Estimated tier: ${estimate.tierName} (${estimate.priceRangeLabel})`,
      `• Demo target: ${estimate.demoEtaLabel}`,
      `Please prioritize my complimentary interactive Demo & quick consultation.`,
    ].join('\n');
  }
  return [
    `Chào Studio, mình vừa gửi hồ sơ ý tưởng ${requestCode} cho thương hiệu "${brand}".`,
    `• Người liên hệ: ${formData.fullName} (${formData.phoneZalo})`,
    `• Gói ước tính: ${estimate.tierName} (${estimate.priceRangeLabel})`,
    `• Mốc nhận Demo dự kiến: ${estimate.demoEtaLabel}`,
    `Nhờ Studio ưu tiên xem hồ sơ và lên bản Demo tương tác sớm giúp mình nhé!`,
  ].join('\n');
}
