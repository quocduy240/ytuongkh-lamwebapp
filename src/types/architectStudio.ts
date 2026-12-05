export type ArchitectModuleId =
  | 'cms_seo'
  | 'ecommerce'
  | 'pos_inventory'
  | 'vn_tax_einvoice'
  | 'google_workspace'
  | 'ai_server_first';

export interface ArchitectModuleToggle {
  id: ArchitectModuleId;
  nameVi: string;
  nameEn: string;
  layer: 'domain' | 'application' | 'infrastructure' | 'presentation';
  enabled: boolean;
  priority: number;
  descriptionVi: string;
  descriptionEn: string;
  cloudflareBinding: string;
}

export interface ArchitectMenuItem {
  id: string;
  labelVi: string;
  labelEn: string;
  path: string;
  moduleId: ArchitectModuleId;
  priority: number;
  visible: boolean;
  userFlowStep: string;
  dataFlowTarget: string;
}

export interface CloudflareFreeStackConfig {
  workers: boolean;
  d1Sqlite: boolean;
  kvCache: boolean;
  r2Storage: boolean;
  turnstile: boolean;
  earlyHintsBrotli: boolean;
  strictCspHeaders: boolean;
  customDomain: string;
}

export interface GoogleFreeStackConfig {
  gmailAuth: boolean;
  googleSheetsSync: boolean;
  googleCalendarSync: boolean;
  geminiPolicy: 'server_first_0_token' | 'balanced_spare_budget';
}

export interface ArchitectBlueprintConfig {
  cloudflareStack: CloudflareFreeStackConfig;
  googleStack: GoogleFreeStackConfig;
  modules: ArchitectModuleToggle[];
  menuItems: ArchitectMenuItem[];
  updatedAt: string;
}

export type VnTaxRegime = 'household_business' | 'enterprise_deduction';
export type VnTaxSector =
  | 'retail_goods'
  | 'services_construction'
  | 'manufacturing_fnb'
  | 'other_business';

export interface PosInventoryItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  unitPriceVnd: number;
  costPriceVnd: number;
  stockQty: number;
  minStockQty: number;
  vatRatePct: number;
  updatedAt: string;
}

export interface PosOrderItemLine {
  itemId: string;
  sku: string;
  name: string;
  qty: number;
  unitPriceVnd: number;
  vatRatePct: number;
  lineTotalVnd: number;
}

export interface PosOrderRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerTaxCode: string;
  paymentMethod: 'cash' | 'vietqr' | 'card';
  subtotalVnd: number;
  vatAmountVnd: number;
  totalVnd: number;
  einvoiceStatus: 'draft' | 'issued_tt78';
  items: PosOrderItemLine[];
  createdAt: string;
}

export interface VnTaxSummary {
  regime: VnTaxRegime;
  sector: VnTaxSector;
  orderCount: number;
  grossRevenueVnd: number;
  estimatedCogsVnd: number;
  vatRateAppliedPct: number;
  pitOrCitRateAppliedPct: number;
  vatPayableVnd: number;
  incomeTaxPayableVnd: number;
  totalTaxPayableVnd: number;
  netProfitEstimateVnd: number;
  filingFormCode: string;
  complianceNoteVi: string;
  complianceNoteEn: string;
}

export type TechRadarCategory =
  | 'cloudflare_edge'
  | 'google_workspace'
  | 'clean_architecture'
  | 'ai_optimization';

export interface TechRadarInsight {
  id: string;
  sourceName: string;
  sourceUrl: string;
  category: TechRadarCategory;
  title: string;
  summaryVi: string;
  summaryEn: string;
  actionableProposalVi: string;
  actionableProposalEn: string;
  impactScore: number;
  originMode: 'server_rss_0_token' | 'ai_idle_synthesis';
  adoptedInDna: boolean;
  publishedAt: string;
  scannedAt: string;
}

export interface TechRadarSettings {
  autoScanEnabled: boolean;
  allowAiSynthesisWhenSpare: boolean;
  dailyTokenLimit: number;
  idleReserveThresholdPct: number;
  dailyTokensUsed: number;
  usageDateKey: string;
  lastScanAt: string;
  lastScanMode: string;
  updatedAt: string;
}

export interface ArchitectStudioOverview {
  ok: boolean;
  blueprint: ArchitectBlueprintConfig;
  inventory: PosInventoryItem[];
  orders: PosOrderRecord[];
  radarSettings: TechRadarSettings;
  insights: TechRadarInsight[];
  dnaMarkdown: string;
}

export interface PreflightQaCheck {
  id: string;
  category: 'performance' | 'security' | 'seo' | 'mobile_ux';
  labelVi: string;
  labelEn: string;
  status: 'pass' | 'warn' | 'fail';
  points: number;
  maxPoints: number;
  detailVi: string;
  detailEn: string;
}

export interface PreflightQaReport {
  url: string;
  checkedAt: string;
  httpStatus: number;
  ttfbMs: number;
  isCloudflareEdge: boolean;
  pageTitle: string;
  totalScore: number;
  grade: 'A+' | 'A' | 'B' | 'C';
  checks: PreflightQaCheck[];
  zaloSummaryVi: string;
}

export interface ArchitectD1Snapshot {
  schemaVersion: '1.0';
  exportedAt: string;
  blueprint: ArchitectBlueprintConfig;
  inventory: PosInventoryItem[];
  orders: PosOrderRecord[];
  radarSettings: TechRadarSettings;
  insights: TechRadarInsight[];
}

