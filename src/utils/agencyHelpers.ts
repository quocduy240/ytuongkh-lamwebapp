import {
  AgencyClientRecord,
  AgencyCommerceConfig,
  AgencyContractRecord,
  AgencyInvoiceRecord,
  AgencyReferralRecord,
  CareTouchpoint,
  ClientLifecycleStage,
  ClientPortalSnapshot,
  PaymentGatewayConfig,
  SourceHandoverMode,
} from '../types/agency';
import { APP_DOMAIN, Language } from '../types/ideaForm';
import { generateVietQrUrlFromGateway } from '../services/paymentService';

export function formatVnd(amount: number): string {
  const safe = Math.round(Number(amount) || 0);
  return `${safe.toLocaleString('vi-VN')}đ`;
}

export function formatUsd(amount: number): string {
  const safe = Number(amount) || 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
}

export function formatCurrencyPair(
  vnd: number,
  usd: number,
  primary: 'VND' | 'USD' = 'VND'
): { primaryText: string; secondaryText: string } {
  if (primary === 'USD') {
    return { primaryText: formatUsd(usd), secondaryText: formatVnd(vnd) };
  }
  return { primaryText: formatVnd(vnd), secondaryText: formatUsd(usd) };
}

export function isSafeHttpsUrl(raw?: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildVietQrImageUrl(
  gateway: PaymentGatewayConfig,
  amountVnd: number,
  transferContent: string
): string | null {
  return generateVietQrUrlFromGateway(gateway, amountVnd, transferContent);
}

export function generatePortalToken(seed?: string): string {
  const cleanSeed = (seed || 'client')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8);
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `pt_${cleanSeed || 'cli'}_${hex}`;
}

export function generateReferralCode(brandName: string): string {
  const slug = brandName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6);
  const suffix = String(Math.floor(10 + Math.random() * 89));
  return `REF-${slug || 'STUDIO'}${suffix}`;
}

export function generateContractNumber(existingCount: number): string {
  const year = new Date().getFullYear();
  const seq = String(existingCount + 1).padStart(3, '0');
  return `HD-${year}-${seq}`;
}

export function generateInvoiceNumber(existingCount: number): string {
  const year = new Date().getFullYear();
  const seq = String(existingCount + 1).padStart(4, '0');
  return `INV-${year}-${seq}`;
}

export function generateClientCode(existingCount: number): string {
  const year = new Date().getFullYear();
  const seq = String(existingCount + 1).padStart(3, '0');
  return `CLI-${year}-${seq}`;
}

export function generateWarrantyCertCode(brandName: string): string {
  const year = new Date().getFullYear();
  const slug = brandName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 5);
  const rand = String(Math.floor(100 + Math.random() * 899));
  return `LCW-${year}-${slug || 'WEB'}${rand}`;
}

export function buildDefaultCareTouchpoints(baseDate = new Date()): CareTouchpoint[] {
  const plusDays = (d: number) =>
    new Date(baseDate.getTime() + d * 86400 * 1000).toISOString().slice(0, 10);
  return [
    {
      id: `ct_48h_${Date.now()}`,
      stageKey: 'demo_48h',
      title: {
        vi: 'Chăm sóc & nhắc ưu đãi 48h sau khi xem Demo',
        en: '48h Post-Demo Fast-Action Check-in',
      },
      dueDate: plusDays(2),
      status: 'pending',
      channel: 'zalo',
      note: 'Hỏi cảm nhận bản Demo & nhắc ưu đãi chốt sớm 48h.',
    },
    {
      id: `ct_7d_${Date.now() + 1}`,
      stageKey: 'handover_7d',
      title: {
        vi: 'Kiểm tra vận hành 7 ngày sau bàn giao',
        en: '7-Day Post-Launch Health Check',
      },
      dueDate: plusDays(14),
      status: 'pending',
      channel: 'zalo',
      note: 'Kiểm tra tốc độ tải, form liên hệ & kích hoạt lời mời Referral.',
    },
    {
      id: `ct_30d_${Date.now() + 2}`,
      stageKey: 'health_30d',
      title: {
        vi: 'Gửi báo cáo sức khỏe web & SEO ngày thứ 30',
        en: '30-Day Web Health & SEO Digest',
      },
      dueDate: plusDays(37),
      status: 'pending',
      channel: 'email',
      note: 'Tổng hợp tốc độ Edge, lượng khách điền form & gợi ý nâng cấp.',
    },
    {
      id: `ct_ren_${Date.now() + 3}`,
      stageKey: 'renewal_30d',
      title: {
        vi: 'Nhắc gia hạn trước 30 ngày & đánh giá hạn mức năm',
        en: '30-Day Pre-Renewal & Quota Review',
      },
      dueDate: plusDays(335),
      status: 'pending',
      channel: 'zalo',
      note: 'Tổng kết các tính năng đã nâng cấp trong năm & gửi ưu đãi gia hạn.',
    },
  ];
}

export function getPortalUrl(portalToken: string, lang: Language = 'vi'): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : `https://${APP_DOMAIN}`;
  return `${origin}/?client=${encodeURIComponent(portalToken)}&lang=${lang}`;
}

export function getReferralShareUrl(referralCode: string, lang: Language = 'vi'): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : `https://${APP_DOMAIN}`;
  return `${origin}/?ref=${encodeURIComponent(referralCode)}&lang=${lang}`;
}

export function buildReferralShareLinks(
  referralCode: string,
  brandName: string,
  commerce: AgencyCommerceConfig,
  lang: Language
): {
  referralUrl: string;
  warmMessage: string;
  facebookShareUrl: string;
  zaloShareUrl: string;
  messengerShareUrl: string;
} {
  const referralUrl = getReferralShareUrl(referralCode, lang);
  const discountPct = commerce.referralProgram.refereeDiscountPercent;
  const warmMessage =
    lang === 'en'
      ? `I built my website (${brandName}) with ${commerce.paymentGateways.sellerBrandName} and loved how fast they delivered a live interactive demo before paying. Use my personal link to get ${discountPct}% off your first build: ${referralUrl} (Code: ${referralCode})`
      : `Mình vừa làm website cho ${brandName} bên ${commerce.paymentGateways.sellerBrandName}, rất ưng vì có bản Demo chạy thật xem trước khi quyết định. Bạn bè nào cần làm web/webapp dùng link riêng của mình để được giảm ngay ${discountPct}% nhé: ${referralUrl} (Mã: ${referralCode})`;

  const encodedUrl = encodeURIComponent(referralUrl);
  const encodedQuote = encodeURIComponent(warmMessage);

  return {
    referralUrl,
    warmMessage,
    facebookShareUrl: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedQuote}`,
    zaloShareUrl: `https://zalo.me/share?url=${encodedUrl}`,
    messengerShareUrl: `https://www.facebook.com/dialog/send?link=${encodedUrl}&redirect_uri=${encodedUrl}`,
  };
}

export function buildCareMessageTemplate(
  client: AgencyClientRecord,
  touchpoint: CareTouchpoint,
  commerce: AgencyCommerceConfig
): string {
  const isEn = client.preferredLanguage === 'en';
  const portalUrl = getPortalUrl(client.portalToken, client.preferredLanguage);
  const refUrl = getReferralShareUrl(client.referralCode, client.preferredLanguage);

  if (touchpoint.stageKey === 'demo_48h') {
    return isEn
      ? `Hi ${client.fullName}, hope you've had a chance to explore the live interactive Demo for ${client.brandName} (${client.devOps.demoSubdomainUrl || portalUrl}). Your 48-hour Fast-Action offer (${commerce.fastAction48h.discountPercent}% off + ${commerce.fastAction48h.bonusMaintenanceMonths} bonus months of Edge Maintenance) is active in your Client Portal: ${portalUrl}`
      : `Chào ${client.fullName}, không biết bạn đã xem thử bản Demo chạy thật cho ${client.brandName} chưa ạ? Ưu đãi chốt nhanh trong 48h (giảm ${commerce.fastAction48h.discountPercent}% + tặng ${commerce.fastAction48h.bonusMaintenanceMonths} tháng bảo trì Edge) đã được mở sẵn trong Cổng Khách Hàng riêng của bạn: ${portalUrl}`;
  }

  if (touchpoint.stageKey === 'handover_7d') {
    return isEn
      ? `Hi ${client.fullName}, it's been 7 days since ${client.brandName} went live! Everything on Cloudflare Edge is running smoothly under your Lifetime Core Warranty (${client.lifetimeWarranty.certificateCode}). If you know any friends needing a high-speed website, share your link for 2-sided rewards: ${refUrl}`
      : `Chào ${client.fullName}, đã 7 ngày kể từ khi web ${client.brandName} chính thức lên sóng! Hạ tầng Cloudflare Edge đang chạy ổn định dưới chứng nhận Bảo hành Trọn đời (${client.lifetimeWarranty.certificateCode}). Nếu bạn có bạn bè cần làm web, gửi link riêng này để cả 2 cùng nhận ưu đãi nhé: ${refUrl}`;
  }

  if (touchpoint.stageKey === 'health_30d') {
    return isEn
      ? `Hi ${client.fullName}, here is your 30-day check-in for ${client.brandName}. Your upgrade quota status (${client.upgradeQuota.usedRequests}/${client.upgradeQuota.maxRequestsPerYear} requests used) and latest logs are live in your portal: ${portalUrl}. Let us know if you'd like to schedule your next enhancement!`
      : `Chào ${client.fullName}, gửi bạn bản tổng hợp sức khỏe web ${client.brandName} sau 30 ngày vận hành. Hạn mức nâng cấp năm (${client.upgradeQuota.usedRequests}/${client.upgradeQuota.maxRequestsPerYear} lượt đã dùng) và báo cáo đều sẵn sàng tại Cổng Khách Hàng: ${portalUrl}. Bạn có muốn lên lịch cải tiến đợt tới không?`;
  }

  return isEn
    ? `Hi ${client.fullName}, your annual care & upgrade plan for ${client.brandName} is approaching renewal in 30 days. Let's review your remaining quota and plan any expansion features for the new year: ${portalUrl}`
    : `Chào ${client.fullName}, gói Bảo trì & Nâng cấp năm của ${client.brandName} còn 30 ngày nữa đến kỳ gia hạn. Mình gửi bạn xem lại nhật ký nâng cấp và ưu đãi gia hạn sớm ngay tại Cổng Khách Hàng nhé: ${portalUrl}`;
}

export function getStageLabel(stage: ClientLifecycleStage, lang: Language): string {
  const map: Record<ClientLifecycleStage, { vi: string; en: string }> = {
    lead: { vi: 'Tiềm năng', en: 'Lead' },
    demo_viewed: { vi: 'Đã xem Demo', en: 'Demo Viewed' },
    purchased: { vi: 'Đã mua dịch vụ', en: 'Purchased' },
    expansion: { vi: 'Nhu cầu mở rộng', en: 'Expansion' },
  };
  return map[stage][lang];
}

export function getSourceHandoverLabel(mode: SourceHandoverMode, lang: Language): string {
  if (mode === 'full_handover') {
    return lang === 'en'
      ? 'Full Independence Handover (GitHub Transfer + Deploy Playbook)'
      : 'Bàn giao Toàn quyền (Chuyển Repo GitHub + Tài liệu Deploy)';
  }
  return lang === 'en'
    ? 'Studio-Managed Hosting + GitHub Source Handover on Settlement'
    : 'Studio vận hành tối ưu + Bàn giao mã nguồn GitHub khi tất toán 100%';
}

export function buildClientPortalSnapshot(
  client: AgencyClientRecord,
  contracts: AgencyContractRecord[],
  invoices: AgencyInvoiceRecord[],
  referrals: AgencyReferralRecord[]
): ClientPortalSnapshot {
  const clientContracts = contracts
    .filter((c) => c.clientId === client.id && c.status !== 'cancelled')
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  const latestContract = clientContracts[0] || null;

  const clientInvoices = invoices
    .filter((inv) => inv.clientId === client.id && inv.status !== 'void')
    .sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));

  const clientReferrals = referrals.filter((r) => r.referrerClientId === client.id);
  const convertedCount = clientReferrals.filter(
    (r) => r.status === 'converted_paid' || r.status === 'reward_settled'
  ).length;

  return {
    portalToken: client.portalToken,
    clientId: client.id,
    clientCode: client.clientCode,
    brandName: client.brandName,
    clientDisplayName: client.fullName,
    industry: client.industry,
    preferredLanguage: client.preferredLanguage,
    preferredCurrency: client.preferredCurrency,
    stage: client.stage,
    demoSubdomainUrl: client.devOps.demoSubdomainUrl || '',
    productionDomain: client.devOps.productionDomain || '',
    dnsStatus: client.devOps.dnsStatus,
    githubRepoDisplay:
      client.devOps.githubOwner && client.devOps.githubRepo
        ? `${client.devOps.githubOwner}/${client.devOps.githubRepo} (${client.devOps.githubBranch || 'main'})`
        : '',
    githubReleaseTag: client.devOps.githubReleaseTag || 'v1.0.0',
    sourceHandoverMode: client.devOps.sourceHandoverMode,
    sourceHandoverStatus: client.devOps.sourceHandoverStatus,
    sourceHandoverDate: client.devOps.sourceHandoverDate || '',
    fastActionOfferExpiresAt: client.fastActionOfferExpiresAt || '',
    lifetimeWarranty: client.lifetimeWarranty,
    upgradeQuota: client.upgradeQuota,
    recentChangelog: (client.devOps.upgradeChangelog || []).slice(0, 8),
    activeContract: latestContract
      ? {
          id: latestContract.id,
          contractNumber: latestContract.contractNumber,
          status: latestContract.status,
          packageTierName: latestContract.packageTierName,
          currency: latestContract.currency,
          items: latestContract.items,
          subtotalVnd: latestContract.subtotalVnd,
          subtotalUsd: latestContract.subtotalUsd,
          discountVnd: latestContract.discountVnd,
          discountUsd: latestContract.discountUsd,
          taxPercent: latestContract.taxPercent,
          taxVnd: latestContract.taxVnd,
          taxUsd: latestContract.taxUsd,
          totalVnd: latestContract.totalVnd,
          totalUsd: latestContract.totalUsd,
          milestones: latestContract.milestones,
          sourceHandoverMode: latestContract.sourceHandoverMode,
          includesLifetimeCoreWarranty: latestContract.includesLifetimeCoreWarranty,
          upgradeQuotaMaxRequests: latestContract.upgradeQuotaMaxRequests,
          upgradeQuotaMaxFeatures: latestContract.upgradeQuotaMaxFeatures,
          deliveryTimeline: latestContract.deliveryTimeline,
          customTermsNote: latestContract.customTermsNote,
          voucherCode: latestContract.voucherCode || '',
          appliedFastAction48h: latestContract.appliedFastAction48h,
          appliedFlashSale: latestContract.appliedFlashSale,
          createdAt: latestContract.createdAt,
        }
      : null,
    invoices: clientInvoices.slice(0, 12).map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      milestoneLabel: inv.milestoneLabel,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      status: inv.status,
      currency: inv.currency,
      items: inv.items,
      subtotalVnd: inv.subtotalVnd,
      subtotalUsd: inv.subtotalUsd,
      discountVnd: inv.discountVnd,
      discountUsd: inv.discountUsd,
      taxPercent: inv.taxPercent,
      taxVnd: inv.taxVnd,
      taxUsd: inv.taxUsd,
      totalVnd: inv.totalVnd,
      totalUsd: inv.totalUsd,
      paidAmountVnd: inv.paidAmountVnd,
      paidAmountUsd: inv.paidAmountUsd,
      paymentRailUsed: inv.paymentRailUsed,
      paymentReference: inv.paymentReference || '',
      paidAt: inv.paidAt || '',
      notes: inv.notes || '',
    })),
    referralCode: client.referralCode,
    referralCount: clientReferrals.length,
    referralConvertedCount: convertedCount,
    referralCreditVnd: client.referralCreditVnd,
    referralFreeMonthsEarned: client.referralFreeMonthsEarned,
    referralBonusRequestsEarned: client.referralBonusRequestsEarned,
    referralEntries: [...clientReferrals]
      .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''))
      .slice(0, 50)
      .map((r) => ({
        id: r.id,
        refereeDisplayName: r.refereeName,
        refereeBrand: r.refereeBrand,
        status: r.status,
        refereeDiscountApplied: r.refereeDiscountApplied,
        rewardChoice: r.rewardChoice,
        rewardAmountVnd: r.rewardAmountVnd,
        rewardAmountUsd: r.rewardAmountUsd,
        rewardMonths: r.rewardMonths,
        rewardUpgradeRequests: r.rewardUpgradeRequests,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      })),
    clientAcceptedContract: Boolean(latestContract?.clientAcceptedAt),
    clientAcceptedAt: latestContract?.clientAcceptedAt || '',
    clientAcceptedName: latestContract?.clientAcceptedName || '',
    clientUpgradeRequestNote: '',
    clientUpgradeRequestedAt: '',
    updatedAt: new Date().toISOString(),
  };
}
