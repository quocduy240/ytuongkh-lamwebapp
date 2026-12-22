export type DealRoomStatus = 'active' | 'approved' | 'deposit_reported' | 'completed';

export type DealTelemetryEventType =
  | 'view'
  | 'demo_click'
  | 'qa_expand'
  | 'approve'
  | 'deposit_click'
  | 'testimonial';

export interface DealRoomAddonOption {
  id: string;
  titleVi: string;
  titleEn?: string;
  descVi: string;
  priceVnd: number;
  etaExtraDays: number;
  recommended?: boolean;
}

export const DEFAULT_DEAL_ROOM_ADDONS: readonly DealRoomAddonOption[] = [
  {
    id: 'bilingual_vi_en',
    titleVi: 'Đa ngôn ngữ Việt – Anh chuẩn SEO',
    titleEn: 'Bilingual VI–EN SEO Architecture',
    descVi: 'Chuyển ngữ toàn site, gắn thẻ hreflang song ngữ và tối ưu tìm kiếm Google quốc tế.',
    priceVnd: 2_500_000,
    etaExtraDays: 2,
    recommended: true,
  },
  {
    id: 'seo_20_articles_ssr',
    titleVi: 'Gói 20 bài viết SEO + Edge SSR & /llms.txt',
    titleEn: '20 SEO Articles Pack + Edge SSR & /llms.txt',
    descVi: 'Khởi tạo 20 bài chuyên ngành kèm dữ liệu cấu trúc JSON-LD và tối ưu xuất hiện trên AI Search.',
    priceVnd: 3_500_000,
    etaExtraDays: 3,
    recommended: true,
  },
  {
    id: 'zalo_telegram_alerts',
    titleVi: 'Tự động thông báo đơn hàng / đặt lịch về Zalo & Telegram',
    titleEn: 'Automated Zalo & Telegram Lead/Order Alerts',
    descVi: 'Khách vừa đặt lịch hoặc gửi đơn là báo ngay về điện thoại chủ shop trong dưới 3 giây.',
    priceVnd: 1_800_000,
    etaExtraDays: 1,
  },
  {
    id: 'devops_care_12m',
    titleVi: 'Gói Bảo trì & Giám sát DevOps 12 tháng',
    titleEn: '12-Month DevOps Care & Uptime Monitoring',
    descVi: 'Sao lưu dữ liệu định kỳ, theo dõi tốc độ Cloudflare Edge 24/7 và hỗ trợ chỉnh sửa nhỏ miễn phí.',
    priceVnd: 2_900_000,
    etaExtraDays: 0,
  },
];

export interface DealRoomQaComparison {
  oldSiteUrl: string;
  oldScore: number | null;
  oldTtfbMs: number | null;
  demoScore: number | null;
  demoTtfbMs: number | null;
  speedGainPct: number | null;
  scoreDelta: number | null;
  checkedAt: string;
}

export interface DealRoomRoiEstimate {
  monthlyLeadsEst: number;
  conversionLiftPct: number;
  hoursSavedPerMonth: number;
  monthlyValueVnd: number;
  paybackWeeks: number;
}

export interface DealRoomRecord {
  id: string;
  dealToken: string;
  requestCode: string;
  brandName: string;
  clientName: string;
  industry: string;
  tierName: string;
  totalVnd: number;
  depositPct: number;
  depositVnd: number;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  demoUrl: string;
  oldSiteUrl: string;
  launchEtaLabel: string;
  offerExpiresAt: string;
  status: DealRoomStatus;
  approvedAt: string;
  approvedByName: string;
  approvalNote: string;
  depositReference: string;
  qaComparison: DealRoomQaComparison | null;
  roiEstimate: DealRoomRoiEstimate;
  viewCount: number;
  lastViewedAt: string;
  totalTimeSec: number;
  clientRating: number;
  clientTestimonial: string;
  allowPublicCaseStudy: boolean;
  referralCode: string;
  addons?: DealRoomAddonOption[];
  selectedAddonIds?: string[];
  revisionRoundUsed?: number;
  revisionRoundLimit?: number;
  sourceAuditId?: string;
  funnelSessionId?: string;
  sourceArticleSlug?: string;
  starterKitOrderCode?: string;
  starterKitCreditVnd?: number;
  stakeholderViews?: number;
  objectionReason?: string;
  nextFollowupAt?: string;
  radarLevel?: 'L1' | 'L2' | 'L3' | 'L4';
  createdAt: string;
  updatedAt: string;
}

export interface DealRoomEffectivePricing {
  availableAddons: DealRoomAddonOption[];
  validSelectedIds: string[];
  selectedAddons: DealRoomAddonOption[];
  addonsTotalVnd: number;
  starterKitCreditVnd: number;
  effectiveTotalVnd: number;
  effectiveDepositVnd: number;
  finalVnd: number;
  extraDays: number;
}

/**
 * Pure deterministic pricing calculator shared by DealRoomPage (browser) and dealRoomDb (Edge D1).
 * Always validates addon IDs against the room catalog or DEFAULT_DEAL_ROOM_ADDONS.
 */
export function computeDealRoomEffectivePricing(
  room: Pick<
    DealRoomRecord,
    'totalVnd' | 'depositPct' | 'addons' | 'selectedAddonIds' | 'starterKitCreditVnd'
  >,
  overrideSelectedIds?: readonly string[]
): DealRoomEffectivePricing {
  const availableAddons: DealRoomAddonOption[] =
    Array.isArray(room.addons) && room.addons.length > 0
      ? room.addons
      : [...DEFAULT_DEAL_ROOM_ADDONS];

  const allowedMap = new Map<string, DealRoomAddonOption>();
  for (const opt of availableAddons) {
    if (opt && typeof opt.id === 'string' && opt.id.trim()) {
      allowedMap.set(opt.id.trim(), opt);
    }
  }

  const rawSelected = overrideSelectedIds ?? room.selectedAddonIds ?? [];
  const validSelectedIds: string[] = [];
  const seen = new Set<string>();
  for (const rawId of rawSelected) {
    const id = typeof rawId === 'string' ? rawId.trim() : '';
    if (id && allowedMap.has(id) && !seen.has(id)) {
      seen.add(id);
      validSelectedIds.push(id);
    }
  }

  const selectedAddons = validSelectedIds
    .map((id) => allowedMap.get(id)!)
    .filter(Boolean);

  const addonsTotalVnd = selectedAddons.reduce(
    (sum, item) => sum + Math.max(0, Math.round(Number(item.priceVnd) || 0)),
    0
  );
  const extraDays = selectedAddons.reduce(
    (sum, item) => sum + Math.max(0, Math.round(Number(item.etaExtraDays) || 0)),
    0
  );
  const baseTotalVnd = Math.max(0, Math.round(Number(room.totalVnd) || 0));
  const depositPct = Math.max(10, Math.min(100, Math.round(Number(room.depositPct) || 40)));
  const grossTotalVnd = baseTotalVnd + addonsTotalVnd;
  const starterKitCreditVnd = Math.min(
    grossTotalVnd,
    Math.max(0, Math.round(Number(room.starterKitCreditVnd) || 0))
  );
  const effectiveTotalVnd = Math.max(0, grossTotalVnd - starterKitCreditVnd);
  const rawDepositVnd = Math.round((grossTotalVnd * depositPct) / 100);
  const effectiveDepositVnd = Math.max(0, rawDepositVnd - starterKitCreditVnd);
  const finalVnd = Math.max(0, effectiveTotalVnd - effectiveDepositVnd);

  return {
    availableAddons,
    validSelectedIds,
    selectedAddons,
    addonsTotalVnd,
    starterKitCreditVnd,
    effectiveTotalVnd,
    effectiveDepositVnd,
    finalVnd,
    extraDays,
  };
}

export interface DealTelemetryEventRecord {
  id: string;
  dealToken: string;
  requestCode: string;
  brandName: string;
  eventType: DealTelemetryEventType;
  durationSec: number;
  deviceHint: string;
  createdAt: string;
}

export interface PublicCaseStudyItem {
  id: string;
  brandName: string;
  industry: string;
  demoUrl: string;
  demoScore: number | null;
  oldScore: number | null;
  speedGainPct: number | null;
  clientRating: number;
  clientTestimonial: string;
  referralCode: string;
  updatedAt: string;
}
