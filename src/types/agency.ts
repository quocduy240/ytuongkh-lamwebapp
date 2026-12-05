import { Language, LocalizedText } from './ideaForm';

export type ClientLifecycleStage = 'lead' | 'demo_viewed' | 'purchased' | 'expansion';

export type SourceHandoverMode = 'managed_escrow' | 'full_handover';
export type SourceHandoverStatus =
  | 'not_started'
  | 'in_development'
  | 'ready_on_settlement'
  | 'handed_over';

export type DnsStatus = 'demo_subdomain' | 'dns_pending' | 'custom_domain_live';

export interface UpgradeChangelogEntry {
  id: string;
  version: string;
  date: string;
  title: string;
  type: 'initial_build' | 'enhancement' | 'new_feature' | 'security_patch';
  gitCommitOrTag: string;
  notes: string;
}

export interface DevOpsRegistry {
  aiStudioProjectName: string;
  aiStudioSpecVersion: string;
  githubOwner: string;
  githubRepo: string;
  githubBranch: string;
  githubReleaseTag: string;
  cloudflareWorkerName: string;
  cloudflarePagesProject: string;
  productionDomain: string;
  demoSubdomainUrl: string;
  dnsStatus: DnsStatus;
  firebaseProjectId: string;
  firebaseDatabaseId: string;
  envKeysChecklist: string[];
  sourceHandoverMode: SourceHandoverMode;
  sourceHandoverStatus: SourceHandoverStatus;
  sourceHandoverDate?: string;
  upgradeChangelog: UpgradeChangelogEntry[];
}

export interface UpgradeQuotaLogEntry {
  id: string;
  date: string;
  title: string;
  category: 'enhancement' | 'new_feature';
  status: 'requested' | 'in_progress' | 'deployed';
  gitTag?: string;
  notes?: string;
}

export interface AnnualUpgradeQuota {
  enabled: boolean;
  planName: string;
  startsAt: string;
  expiresAt: string;
  maxRequestsPerYear: number;
  maxFeaturesPerYear: number;
  usedRequests: number;
  usedFeatures: number;
  entries: UpgradeQuotaLogEntry[];
}

export interface LifetimeWarrantyInfo {
  active: boolean;
  certificateCode: string;
  hostedOnStudioInfra: boolean;
  thirdPartyCodeUntouched: boolean;
  activatedAt?: string;
  notes: string;
}

export type CareTouchpointKey = 'demo_48h' | 'handover_7d' | 'health_30d' | 'renewal_30d';

export interface CareTouchpoint {
  id: string;
  stageKey: CareTouchpointKey;
  title: LocalizedText;
  dueDate: string;
  status: 'pending' | 'done' | 'skipped';
  channel: 'zalo' | 'email' | 'messenger' | 'phone';
  note: string;
  completedAt?: string;
}

export interface AgencyClientRecord {
  id: string;
  clientCode: string;
  submissionId?: string;
  requestCode?: string;
  fullName: string;
  brandName: string;
  email: string;
  phoneZalo: string;
  industry: string;
  preferredLanguage: Language;
  preferredCurrency: 'VND' | 'USD';
  stage: ClientLifecycleStage;
  selectedTierId: string;
  activeCarePlanIds: string[];
  demoLiveAt?: string;
  fastActionOfferExpiresAt?: string;
  portalToken: string;
  referralCode: string;
  referredByCode?: string;
  referralCreditVnd: number;
  referralFreeMonthsEarned: number;
  referralBonusRequestsEarned: number;
  devOps: DevOpsRegistry;
  upgradeQuota: AnnualUpgradeQuota;
  lifetimeWarranty: LifetimeWarrantyInfo;
  careTouchpoints: CareTouchpoint[];
  internalNotes: string;
  createdAt: string;
  updatedAt: string;
  source: 'firestore' | 'mock';
}

export interface ServicePackageTier {
  id: string;
  code: 'starter' | 'personal_pro' | 'business_enterprise';
  name: LocalizedText;
  audience: LocalizedText;
  tagline: LocalizedText;
  priceVnd: number;
  priceUsd: number;
  deliveryDays: string;
  recommended: boolean;
  enabled: boolean;
  includesSourceHandover: boolean;
  includesLifetimeCoreWarranty: boolean;
  wholesaleInfraCostNote: LocalizedText;
  features: LocalizedText[];
}

export interface RecurringCarePlan {
  id: string;
  code: 'annual_maintenance' | 'annual_upgrade' | 'managed_ops_ai' | 'lifetime_warranty';
  name: LocalizedText;
  summary: LocalizedText;
  billingCycle: 'yearly' | 'monthly' | 'one_time_bundled';
  priceVnd: number;
  priceUsd: number;
  defaultMaxRequestsPerYear?: number;
  defaultMaxFeaturesPerYear?: number;
  enabled: boolean;
  highlights: LocalizedText[];
}

export interface ServiceAddonItem {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  priceVnd: number;
  priceUsd: number;
  enabled: boolean;
}

export interface VoucherCodeItem {
  id: string;
  code: string;
  label: LocalizedText;
  discountType: 'percent' | 'fixed_vnd';
  discountValue: number;
  maxUses: number;
  usedCount: number;
  validUntil: string;
  active: boolean;
}

export interface FastAction48hConfig {
  enabled: boolean;
  windowHours: number;
  discountPercent: number;
  bonusMaintenanceMonths: number;
  headline: LocalizedText;
}

export interface FlashSaleConfig {
  enabled: boolean;
  campaignTitle: LocalizedText;
  monthlySlotCap: number;
  claimedSlots: number;
  discountPercent: number;
  validUntil: string;
}

export interface ReferralProgramConfig {
  enabled: boolean;
  refereeDiscountPercent: number;
  refereeFixedBonusVnd: number;
  referrerCashRewardVnd: number;
  referrerCashRewardUsd: number;
  referrerFreeMaintenanceMonths: number;
  referrerBonusUpgradeRequests: number;
  headline: LocalizedText;
}

export interface PaymentGatewayConfig {
  sellerLegalName: string;
  sellerBrandName: string;
  sellerAddress: string;
  sellerTaxId: string;
  sellerEmail: string;
  sellerPhoneZalo: string;
  vndPerUsd: number;
  defaultTaxRatePercent: number;
  // Vietnam Rails
  vietQrEnabled: boolean;
  vietQrBankBin: string;
  vietQrBankName: string;
  vietQrAccountNumber: string;
  vietQrAccountName: string;
  vietQrTemplate: 'compact2' | 'compact' | 'qr_only';
  momoEnabled: boolean;
  momoPhoneOrLink: string;
  // International Rails (Stripe Payment Link supports Apple Pay + Google Pay + Cards natively)
  stripeEnabled: boolean;
  stripePaymentLinkUrl: string;
  stripeApplePayEnabled: boolean;
  stripeGooglePayEnabled: boolean;
  paypalEnabled: boolean;
  paypalMeUrl: string;
  paypalEmail: string;
  wiseEnabled: boolean;
  wiseAccountHolder: string;
  wiseBankName: string;
  wiseRoutingOrIban: string;
  wiseAccountNumber: string;
  wiseSwiftBic: string;
  wisePaymentLinkUrl: string;
}

export interface AgencyCommerceConfig {
  schemaVersion: number;
  packages: ServicePackageTier[];
  carePlans: RecurringCarePlan[];
  addons: ServiceAddonItem[];
  vouchers: VoucherCodeItem[];
  fastAction48h: FastAction48hConfig;
  flashSale: FlashSaleConfig;
  referralProgram: ReferralProgramConfig;
  paymentGateways: PaymentGatewayConfig;
}

export type MilestoneSplitTemplate = 'full_100' | 'split_50_50' | 'split_40_40_20';

export interface ContractMilestone {
  id: string;
  label: LocalizedText;
  percent: number;
  amountVnd: number;
  amountUsd: number;
  dueCondition: LocalizedText;
  invoiceId?: string;
  paid: boolean;
}

export interface ContractLineItem {
  id: string;
  title: string;
  category: 'package' | 'addon' | 'care_plan' | 'warranty' | 'discount';
  quantity: number;
  unitPriceVnd: number;
  unitPriceUsd: number;
  totalVnd: number;
  totalUsd: number;
}

export interface AgencyContractRecord {
  id: string;
  contractNumber: string;
  clientId: string;
  clientName: string;
  brandName: string;
  demoUrl: string;
  language: Language;
  currency: 'VND' | 'USD';
  status: 'draft' | 'sent' | 'accepted' | 'completed' | 'cancelled';
  packageTierId: string;
  packageTierName: string;
  items: ContractLineItem[];
  subtotalVnd: number;
  subtotalUsd: number;
  discountVnd: number;
  discountUsd: number;
  voucherCode?: string;
  appliedFastAction48h: boolean;
  appliedFlashSale: boolean;
  taxPercent: number;
  taxVnd: number;
  taxUsd: number;
  totalVnd: number;
  totalUsd: number;
  milestoneTemplate: MilestoneSplitTemplate;
  milestones: ContractMilestone[];
  sourceHandoverMode: SourceHandoverMode;
  includesLifetimeCoreWarranty: boolean;
  upgradeQuotaMaxRequests: number;
  upgradeQuotaMaxFeatures: number;
  deliveryTimeline: string;
  customTermsNote: string;
  clientAcceptedAt?: string;
  clientAcceptedName?: string;
  createdAt: string;
  updatedAt: string;
  source: 'firestore' | 'mock';
}

export type InvoiceStatus = 'draft' | 'issued' | 'deposit_paid' | 'paid' | 'overdue' | 'void';
export type PaymentRailUsed =
  | 'vietqr'
  | 'momo'
  | 'apple_pay'
  | 'google_pay'
  | 'stripe_card'
  | 'paypal'
  | 'wise_swift'
  | 'manual_bank';

export interface AgencyInvoiceRecord {
  id: string;
  invoiceNumber: string;
  contractId: string;
  contractNumber: string;
  clientId: string;
  clientName: string;
  brandName: string;
  clientEmail: string;
  milestoneLabel: string;
  language: Language;
  currency: 'VND' | 'USD';
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  items: ContractLineItem[];
  subtotalVnd: number;
  subtotalUsd: number;
  discountVnd: number;
  discountUsd: number;
  taxPercent: number;
  taxVnd: number;
  taxUsd: number;
  totalVnd: number;
  totalUsd: number;
  paidAmountVnd: number;
  paidAmountUsd: number;
  paymentRailUsed?: PaymentRailUsed;
  paymentReference?: string;
  paidAt?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  source: 'firestore' | 'mock';
}

export type ReferralStatus = 'lead_submitted' | 'demo_viewed' | 'converted_paid' | 'reward_settled';
export type ReferralRewardChoice = 'free_maintenance' | 'upgrade_credit' | 'cash_commission';

export interface AgencyReferralRecord {
  id: string;
  referralCode: string;
  referrerClientId: string;
  referrerName: string;
  referrerBrand: string;
  refereeName: string;
  refereeBrand: string;
  refereeContact: string;
  submissionRequestCode?: string;
  status: ReferralStatus;
  refereeDiscountApplied: string;
  rewardChoice: ReferralRewardChoice;
  rewardAmountVnd: number;
  rewardAmountUsd: number;
  rewardMonths: number;
  rewardUpgradeRequests: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
  source: 'firestore' | 'mock';
}

export interface ClientPortalInvoiceSummary {
  id: string;
  invoiceNumber: string;
  milestoneLabel: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  currency: 'VND' | 'USD';
  items: ContractLineItem[];
  subtotalVnd: number;
  subtotalUsd: number;
  discountVnd: number;
  discountUsd: number;
  taxPercent: number;
  taxVnd: number;
  taxUsd: number;
  totalVnd: number;
  totalUsd: number;
  paidAmountVnd: number;
  paidAmountUsd: number;
  paymentRailUsed?: PaymentRailUsed;
  paymentReference?: string;
  paidAt?: string;
  notes: string;
}

export interface ClientPortalContractSummary {
  id: string;
  contractNumber: string;
  status: AgencyContractRecord['status'];
  packageTierName: string;
  currency: 'VND' | 'USD';
  items: ContractLineItem[];
  subtotalVnd: number;
  subtotalUsd: number;
  discountVnd: number;
  discountUsd: number;
  taxPercent: number;
  taxVnd: number;
  taxUsd: number;
  totalVnd: number;
  totalUsd: number;
  milestones: ContractMilestone[];
  sourceHandoverMode: SourceHandoverMode;
  includesLifetimeCoreWarranty: boolean;
  upgradeQuotaMaxRequests: number;
  upgradeQuotaMaxFeatures: number;
  deliveryTimeline: string;
  customTermsNote: string;
  voucherCode?: string;
  appliedFastAction48h: boolean;
  appliedFlashSale: boolean;
  createdAt: string;
}

export interface ClientPortalReferralEntry {
  id: string;
  refereeDisplayName: string;
  refereeBrand: string;
  status: ReferralStatus;
  refereeDiscountApplied: string;
  rewardChoice: ReferralRewardChoice;
  rewardAmountVnd: number;
  rewardAmountUsd: number;
  rewardMonths: number;
  rewardUpgradeRequests: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClientPortalSnapshot {
  portalToken: string;
  clientId: string;
  clientCode: string;
  brandName: string;
  clientDisplayName: string;
  industry: string;
  preferredLanguage: Language;
  preferredCurrency: 'VND' | 'USD';
  stage: ClientLifecycleStage;
  demoSubdomainUrl: string;
  productionDomain: string;
  dnsStatus: DnsStatus;
  githubRepoDisplay: string;
  githubReleaseTag: string;
  sourceHandoverMode: SourceHandoverMode;
  sourceHandoverStatus: SourceHandoverStatus;
  sourceHandoverDate?: string;
  fastActionOfferExpiresAt?: string;
  lifetimeWarranty: LifetimeWarrantyInfo;
  upgradeQuota: AnnualUpgradeQuota;
  recentChangelog: UpgradeChangelogEntry[];
  activeContract?: ClientPortalContractSummary | null;
  invoices: ClientPortalInvoiceSummary[];
  referralCode: string;
  referralCount: number;
  referralConvertedCount: number;
  referralCreditVnd: number;
  referralFreeMonthsEarned: number;
  referralBonusRequestsEarned: number;
  referralEntries?: ClientPortalReferralEntry[];
  // Client self-service mutable fields (guarded strictly in firestore.rules)
  clientAcceptedContract: boolean;
  clientAcceptedAt?: string;
  clientAcceptedName?: string;
  clientUpgradeRequestNote?: string;
  clientUpgradeRequestedAt?: string;
  updatedAt: string;
}
