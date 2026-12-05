/**
 * Client Service for Clean Architecture Studio, POS/Inventory/VN Tax (0-Token),
 * and Autonomous Idle Tech Radar.
 */

import { auth } from '../lib/firebase';
import type {
  ArchitectBlueprintConfig,
  ArchitectD1Snapshot,
  ArchitectStudioOverview,
  PosInventoryItem,
  PosOrderRecord,
  PreflightQaReport,
  TechRadarInsight,
  TechRadarSettings,
  VnTaxRegime,
  VnTaxSector,
  VnTaxSummary,
} from '../types/architectStudio';
import type { Language } from '../types/ideaForm';

const ARCHITECT_DNA_CACHE_KEY = 'ytuongkh_architect_dna_md_v1';

export function getCachedArchitectDnaMarkdown(): string {
  try {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(ARCHITECT_DNA_CACHE_KEY) || '';
  } catch {
    return '';
  }
}

export function setCachedArchitectDnaMarkdown(markdown: string): void {
  try {
    if (typeof window === 'undefined') return;
    if (markdown.trim()) {
      window.localStorage.setItem(ARCHITECT_DNA_CACHE_KEY, markdown.trim());
    }
  } catch {
    // Ignore storage quota errors
  }
}

async function getAdminAuthHeaders(): Promise<HeadersInit> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (HTTP ${res.status})`);
  }
  return data;
}

export async function fetchArchitectOverview(lang: Language = 'vi'): Promise<ArchitectStudioOverview> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch(`/api/architect/overview?lang=${lang}`, { headers });
  const data = await parseJsonOrThrow<ArchitectStudioOverview>(res);
  if (data.dnaMarkdown) {
    setCachedArchitectDnaMarkdown(data.dnaMarkdown);
  }
  return data;
}

export async function saveArchitectBlueprint(
  blueprint: ArchitectBlueprintConfig,
  lang: Language = 'vi'
): Promise<{ ok: boolean; blueprint: ArchitectBlueprintConfig; dnaMarkdown: string }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/architect/blueprint', {
    method: 'PUT',
    headers,
    body: JSON.stringify({ blueprint, lang }),
  });
  const data = await parseJsonOrThrow<{
    ok: boolean;
    blueprint: ArchitectBlueprintConfig;
    dnaMarkdown: string;
  }>(res);
  if (data.dnaMarkdown) {
    setCachedArchitectDnaMarkdown(data.dnaMarkdown);
  }
  return data;
}

export async function upsertPosInventoryItem(payload: {
  id?: string;
  sku: string;
  name: string;
  category?: string;
  unit?: string;
  unitPriceVnd: number;
  costPriceVnd?: number;
  stockQty: number;
  minStockQty?: number;
  vatRatePct?: number;
}): Promise<{ ok: boolean; item: PosInventoryItem; inventory: PosInventoryItem[] }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/architect/pos/inventory', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function createPosOrder(payload: {
  customerName?: string;
  customerTaxCode?: string;
  paymentMethod?: 'cash' | 'vietqr' | 'card';
  einvoiceStatus?: 'draft' | 'issued_tt78';
  lines: Array<{ itemId: string; qty: number }>;
}): Promise<{
  ok: boolean;
  order: PosOrderRecord;
  inventory: PosInventoryItem[];
  orders: PosOrderRecord[];
}> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/architect/pos/order', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function triggerTechRadarScan(params?: {
  forceAiIfSpare?: boolean;
  lang?: Language;
}): Promise<{
  ok: boolean;
  modeUsed: string;
  scannedCount: number;
  aiSynthesizedCount: number;
  tokensConsumed: number;
  spareBudgetPct: number;
  settings: TechRadarSettings;
  insights: TechRadarInsight[];
  dnaMarkdown: string;
}> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/architect/radar/scan', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      forceAiIfSpare: Boolean(params?.forceAiIfSpare),
      lang: params?.lang || 'vi',
    }),
  });
  const data = await parseJsonOrThrow<{
    ok: boolean;
    modeUsed: string;
    scannedCount: number;
    aiSynthesizedCount: number;
    tokensConsumed: number;
    spareBudgetPct: number;
    settings: TechRadarSettings;
    insights: TechRadarInsight[];
    dnaMarkdown: string;
  }>(res);
  if (data.dnaMarkdown) {
    setCachedArchitectDnaMarkdown(data.dnaMarkdown);
  }
  return data;
}

export async function toggleTechRadarAdopt(
  insightId: string,
  adoptedInDna: boolean,
  lang: Language = 'vi'
): Promise<{
  ok: boolean;
  insight: TechRadarInsight;
  insights: TechRadarInsight[];
  dnaMarkdown: string;
}> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/architect/radar/adopt', {
    method: 'POST',
    headers,
    body: JSON.stringify({ insightId, adoptedInDna, lang }),
  });
  const data = await parseJsonOrThrow<{
    ok: boolean;
    insight: TechRadarInsight;
    insights: TechRadarInsight[];
    dnaMarkdown: string;
  }>(res);
  if (data.dnaMarkdown) {
    setCachedArchitectDnaMarkdown(data.dnaMarkdown);
  }
  return data;
}

export async function saveTechRadarSettings(
  patch: Partial<TechRadarSettings>
): Promise<{ ok: boolean; settings: TechRadarSettings }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/architect/radar/settings', {
    method: 'PUT',
    headers,
    body: JSON.stringify(patch),
  });
  return parseJsonOrThrow(res);
}

export async function runPreflightDemoQaAtEdge(
  url: string
): Promise<{ ok: boolean; report: PreflightQaReport }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/architect/preflight-qa', {
    method: 'POST',
    headers,
    body: JSON.stringify({ url }),
  });
  return parseJsonOrThrow(res);
}

export async function fetchArchitectD1Backup(): Promise<{
  ok: boolean;
  snapshot: ArchitectD1Snapshot;
}> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/architect/backup', { headers });
  return parseJsonOrThrow(res);
}

export async function restoreArchitectD1Backup(
  snapshot: Partial<ArchitectD1Snapshot>,
  lang: Language = 'vi'
): Promise<
  ArchitectStudioOverview & {
    stats: { restoredInventory: number; restoredOrders: number; restoredInsights: number };
  }
> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/architect/restore', {
    method: 'POST',
    headers,
    body: JSON.stringify({ snapshot, lang }),
  });
  const data = await parseJsonOrThrow<
    ArchitectStudioOverview & {
      stats: { restoredInventory: number; restoredOrders: number; restoredInsights: number };
    }
  >(res);
  if (data.dnaMarkdown) {
    setCachedArchitectDnaMarkdown(data.dnaMarkdown);
  }
  return data;
}

// ============================================================================
// DETERMINISTIC 0-TOKEN VIETNAM TAX CALCULATOR (TT40/2021 & TT78/NĐ123)
// ============================================================================

const HOUSEHOLD_TAX_RATES: Record<VnTaxSector, { vatPct: number; pitPct: number }> = {
  retail_goods: { vatPct: 1, pitPct: 0.5 },
  services_construction: { vatPct: 5, pitPct: 2 },
  manufacturing_fnb: { vatPct: 3, pitPct: 1.5 },
  other_business: { vatPct: 2, pitPct: 1 },
};

export function computeVnTaxSummary(
  orders: PosOrderRecord[],
  inventory: PosInventoryItem[],
  regime: VnTaxRegime,
  sector: VnTaxSector
): VnTaxSummary {
  const costById = new Map(inventory.map((i) => [i.id, i.costPriceVnd]));
  const costBySku = new Map(inventory.map((i) => [i.sku, i.costPriceVnd]));

  let grossRevenueVnd = 0;
  let totalOutputVatVnd = 0;
  let estimatedCogsVnd = 0;

  for (const order of orders) {
    grossRevenueVnd += order.subtotalVnd;
    totalOutputVatVnd += order.vatAmountVnd;
    for (const line of order.items) {
      const unitCost =
        costById.get(line.itemId) ??
        costBySku.get(line.sku) ??
        Math.round(line.unitPriceVnd * 0.45);
      estimatedCogsVnd += unitCost * line.qty;
    }
  }

  if (regime === 'household_business') {
    const rate = HOUSEHOLD_TAX_RATES[sector] || HOUSEHOLD_TAX_RATES.retail_goods;
    const vatPayableVnd = Math.round((grossRevenueVnd * rate.vatPct) / 100);
    const incomeTaxPayableVnd = Math.round((grossRevenueVnd * rate.pitPct) / 100);
    const totalTaxPayableVnd = vatPayableVnd + incomeTaxPayableVnd;
    const netProfitEstimateVnd = grossRevenueVnd - estimatedCogsVnd - totalTaxPayableVnd;

    return {
      regime,
      sector,
      orderCount: orders.length,
      grossRevenueVnd,
      estimatedCogsVnd,
      vatRateAppliedPct: rate.vatPct,
      pitOrCitRateAppliedPct: rate.pitPct,
      vatPayableVnd,
      incomeTaxPayableVnd,
      totalTaxPayableVnd,
      netProfitEstimateVnd,
      filingFormCode: 'Mẫu 01/CNKD (TT40/2021/TT-BTC)',
      complianceNoteVi:
        'Áp dụng Hộ kinh doanh kê khai trực tiếp trên doanh thu (Mẫu 01/CNKD). Xuất Sổ doanh thu & CSV đối chiếu nhanh với cổng Thuế Điện Tử eTax.',
      complianceNoteEn:
        'Household business direct revenue method (Form 01/CNKD under Circular 40/2021/TT-BTC). Ready for eTax reconciliation.',
    };
  }

  // Enterprise Deduction Method (Khấu trừ GTGT + 20% TNDN ước tính trên lợi nhuận trước thuế)
  const effectiveVatPct =
    grossRevenueVnd > 0 ? Number(((totalOutputVatVnd / grossRevenueVnd) * 100).toFixed(2)) : 8;
  const grossProfitBeforeCit = Math.max(0, grossRevenueVnd - estimatedCogsVnd);
  const citRatePct = 20;
  const incomeTaxPayableVnd = Math.round((grossProfitBeforeCit * citRatePct) / 100);
  const totalTaxPayableVnd = totalOutputVatVnd + incomeTaxPayableVnd;
  const netProfitEstimateVnd = grossRevenueVnd - estimatedCogsVnd - incomeTaxPayableVnd;

  return {
    regime,
    sector,
    orderCount: orders.length,
    grossRevenueVnd,
    estimatedCogsVnd,
    vatRateAppliedPct: effectiveVatPct,
    pitOrCitRateAppliedPct: citRatePct,
    vatPayableVnd: totalOutputVatVnd,
    incomeTaxPayableVnd,
    totalTaxPayableVnd,
    netProfitEstimateVnd,
    filingFormCode: 'Tờ khai 01/GTGT + Hóa đơn điện tử TT78/NĐ123',
    complianceNoteVi:
      'Áp dụng Doanh nghiệp phương pháp khấu trừ: thuế GTGT đầu ra tổng hợp từ hóa đơn TT78, thuế TNDN tạm tính 20% trên lợi nhuận trước thuế.',
    complianceNoteEn:
      'Enterprise VAT deduction method (Form 01/GTGT + Circular 78 e-Invoice) with estimated 20% Corporate Income Tax on pre-tax profit.',
  };
}

export function downloadVnTaxCsv(orders: PosOrderRecord[], summary: VnTaxSummary): void {
  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows: (string | number)[][] = [
    ['SO DOANH THU & KHAI BAO THUE VIET NAM', summary.filingFormCode],
    ['Tong so don', summary.orderCount],
    ['Tong doanh thu (VND)', summary.grossRevenueVnd],
    ['Thue GTGT phai nop (VND)', summary.vatPayableVnd],
    ['Thue TNCN/TNDN uoc tinh (VND)', summary.incomeTaxPayableVnd],
    ['Tong nghia vu thue (VND)', summary.totalTaxPayableVnd],
    [],
    [
      'Ma Don',
      'Thoi Gian',
      'Khach Hang',
      'MST Khach',
      'Phuong Thuc',
      'Tam Tinh (VND)',
      'VAT (VND)',
      'Tong Cong (VND)',
      'Hoa Don TT78',
    ],
    ...orders.map((o) => [
      o.orderCode,
      o.createdAt,
      o.customerName,
      o.customerTaxCode || '',
      o.paymentMethod.toUpperCase(),
      o.subtotalVnd,
      o.vatAmountVnd,
      o.totalVnd,
      o.einvoiceStatus === 'issued_tt78' ? 'Da phat hanh' : 'Nhap',
    ]),
  ];

  // UTF-8 BOM for clean Vietnamese characters in Microsoft Excel
  const csv = '\uFEFF' + rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `so-doanh-thu-thue-vn-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
