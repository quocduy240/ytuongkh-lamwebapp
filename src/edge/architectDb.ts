/**
 * Cloudflare D1 / Local SQLite Persistence for Clean Architecture Studio,
 * Modular POS/Inventory/VN Tax Ledger, and Idle-Time Tech Radar.
 * Strictly parameterized SQL queries (`?` placeholders) — zero string interpolation.
 */

import type {
  ArchitectBlueprintConfig,
  ArchitectMenuItem,
  ArchitectModuleToggle,
  PosInventoryItem,
  PosOrderItemLine,
  PosOrderRecord,
  TechRadarCategory,
  TechRadarInsight,
  TechRadarSettings,
} from '../types/architectStudio.ts';
import type { D1DatabaseLike } from './cloudflareDb.ts';
import type { ProjectCrmRecord, ProjectTimelineEvent } from '../types/projectCrm.ts';
import { exportProjectCrmSnapshotD1, restoreProjectCrmSnapshotD1 } from './projectCrmDb.ts';

const INITIALIZED_ARCHITECT_DBS = new WeakSet<D1DatabaseLike>();

const ARCHITECT_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS architect_blueprint_config (
    config_id TEXT PRIMARY KEY NOT NULL,
    payload_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS pos_inventory_items (
    id TEXT PRIMARY KEY NOT NULL,
    sku TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    unit TEXT NOT NULL DEFAULT 'cái',
    unit_price_vnd INTEGER NOT NULL DEFAULT 0,
    cost_price_vnd INTEGER NOT NULL DEFAULT 0,
    stock_qty INTEGER NOT NULL DEFAULT 0,
    min_stock_qty INTEGER NOT NULL DEFAULT 5,
    vat_rate_pct REAL NOT NULL DEFAULT 8,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS pos_orders (
    id TEXT PRIMARY KEY NOT NULL,
    order_code TEXT NOT NULL,
    customer_name TEXT NOT NULL DEFAULT 'Khách lẻ',
    customer_tax_code TEXT NOT NULL DEFAULT '',
    payment_method TEXT NOT NULL DEFAULT 'vietqr',
    subtotal_vnd INTEGER NOT NULL DEFAULT 0,
    vat_amount_vnd INTEGER NOT NULL DEFAULT 0,
    total_vnd INTEGER NOT NULL DEFAULT 0,
    einvoice_status TEXT NOT NULL DEFAULT 'issued_tt78',
    items_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_pos_orders_created ON pos_orders (created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS tech_radar_insights (
    id TEXT PRIMARY KEY NOT NULL,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'cloudflare_edge',
    title TEXT NOT NULL,
    summary_vi TEXT NOT NULL DEFAULT '',
    summary_en TEXT NOT NULL DEFAULT '',
    actionable_proposal_vi TEXT NOT NULL DEFAULT '',
    actionable_proposal_en TEXT NOT NULL DEFAULT '',
    impact_score INTEGER NOT NULL DEFAULT 80,
    origin_mode TEXT NOT NULL DEFAULT 'server_rss_0_token',
    adopted_in_dna INTEGER NOT NULL DEFAULT 0,
    published_at TEXT NOT NULL,
    scanned_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tech_radar_scanned ON tech_radar_insights (adopted_in_dna DESC, impact_score DESC, scanned_at DESC)`,
  `CREATE TABLE IF NOT EXISTS tech_radar_settings (
    settings_id TEXT PRIMARY KEY NOT NULL,
    auto_scan_enabled INTEGER NOT NULL DEFAULT 1,
    allow_ai_synthesis INTEGER NOT NULL DEFAULT 1,
    daily_token_limit INTEGER NOT NULL DEFAULT 120000,
    idle_reserve_threshold_pct INTEGER NOT NULL DEFAULT 30,
    daily_tokens_used INTEGER NOT NULL DEFAULT 0,
    usage_date_key TEXT NOT NULL DEFAULT '',
    last_scan_at TEXT NOT NULL DEFAULT '',
    last_scan_mode TEXT NOT NULL DEFAULT 'not_run',
    updated_at TEXT NOT NULL
  )`,
];

export function getDefaultArchitectBlueprint(): ArchitectBlueprintConfig {
  const modules: ArchitectModuleToggle[] = [
    {
      id: 'cms_seo',
      nameVi: 'CMS & SEO Tốc Độ Edge',
      nameEn: 'Edge CMS & Technical SEO',
      layer: 'presentation',
      enabled: true,
      priority: 1,
      descriptionVi: 'Quản trị trang tĩnh/động, bài viết, Schema JSON-LD, cache Cloudflare KV.',
      descriptionEn: 'Autonomous pages, articles, JSON-LD schema, cached via Cloudflare KV.',
      cloudflareBinding: 'KV + D1',
    },
    {
      id: 'ecommerce',
      nameVi: 'Thương Mại Điện Tử & Giỏ Hàng',
      nameEn: 'E-Commerce & Instant Checkout',
      layer: 'application',
      enabled: true,
      priority: 2,
      descriptionVi: 'Danh mục sản phẩm, biến thể, VietQR 0-phí và Stripe/Thẻ quốc tế.',
      descriptionEn: 'Product catalog, variants, zero-fee VietQR and international card checkout.',
      cloudflareBinding: 'D1 + R2 Media',
    },
    {
      id: 'pos_inventory',
      nameVi: 'Quản Lý Bán Hàng (POS) & Kho',
      nameEn: 'POS Sales & Inventory Ledger',
      layer: 'domain',
      enabled: true,
      priority: 3,
      descriptionVi: 'Bán hàng tại quầy/online, trừ kho nguyên tử D1, cảnh báo tồn tối thiểu.',
      descriptionEn: 'Counter & online POS with atomic D1 stock deduction and reorder alerts.',
      cloudflareBinding: 'D1 Transactions',
    },
    {
      id: 'vn_tax_einvoice',
      nameVi: 'Khai Báo Thuế & HĐĐT (TT78/NĐ123)',
      nameEn: 'VN Tax & E-Invoice Compliance',
      layer: 'domain',
      enabled: true,
      priority: 4,
      descriptionVi: 'Tự tính thuế GTGT/TNCN/TNDN 0-token cho Hộ kinh doanh & Doanh nghiệp, xuất CSV/Sheets.',
      descriptionEn: '0-token VAT/PIT/CIT engine for VN household & enterprise regimes with CSV/Sheets export.',
      cloudflareBinding: 'Worker 0-Token Logic',
    },
    {
      id: 'google_workspace',
      nameVi: 'Cầu Nối Google Workspace (Gmail/Sheets/Calendar)',
      nameEn: 'Google Workspace Live Bridge',
      layer: 'infrastructure',
      enabled: true,
      priority: 5,
      descriptionVi: 'Đăng nhập Gmail miễn phí, xuất sổ doanh thu/thuế sang Sheets, đặt lịch duyệt Demo Calendar.',
      descriptionEn: 'Zero-cost Google sign-in, live Google Sheets ledger sync & Calendar scheduling.',
      cloudflareBinding: 'Google Identity + REST',
    },
    {
      id: 'ai_server_first',
      nameVi: 'AI Tự Động Hóa Server-First & Tech Radar',
      nameEn: 'Server-First AI & Idle Tech Radar',
      layer: 'infrastructure',
      enabled: true,
      priority: 6,
      descriptionVi: 'Ưu tiên 85%+ xử lý bằng Server Code (0 token); AI chỉ chạy khi cần hoặc khi server rảnh dư quota.',
      descriptionEn: '85%+ deterministic server code (0 tokens); AI runs on-demand or strictly within spare idle quota.',
      cloudflareBinding: 'Worker Cron + Gemini',
    },
  ];

  const menuItems: ArchitectMenuItem[] = [
    {
      id: 'menu-home',
      labelVi: 'Trang chủ & Giới thiệu',
      labelEn: 'Home & Brand Story',
      path: '/',
      moduleId: 'cms_seo',
      priority: 1,
      visible: true,
      userFlowStep: '01 · Thu hút & Định vị giá trị',
      dataFlowTarget: 'Cloudflare KV Edge Cache',
    },
    {
      id: 'menu-shop',
      labelVi: 'Sản phẩm & Đặt hàng',
      labelEn: 'Shop & Checkout',
      path: '/shop',
      moduleId: 'ecommerce',
      priority: 2,
      visible: true,
      userFlowStep: '02 · Chuyển đổi giỏ hàng & VietQR',
      dataFlowTarget: 'D1 Orders + R2 Product Media',
    },
    {
      id: 'menu-pos',
      labelVi: 'Bán hàng POS & Tồn kho',
      labelEn: 'POS & Stock Control',
      path: '/admin/pos',
      moduleId: 'pos_inventory',
      priority: 3,
      visible: true,
      userFlowStep: '03 · Ghi nhận đơn & Trừ kho tức thì',
      dataFlowTarget: 'D1 Inventory Atomic Ledger',
    },
    {
      id: 'menu-tax',
      labelVi: 'Sổ doanh thu & Khai báo thuế',
      labelEn: 'Revenue & Tax Filing',
      path: '/admin/tax',
      moduleId: 'vn_tax_einvoice',
      priority: 4,
      visible: true,
      userFlowStep: '04 · Tổng hợp kỳ & Xuất bảng kê TT78',
      dataFlowTarget: 'Worker Tax Engine → Google Sheets',
    },
    {
      id: 'menu-booking',
      labelVi: 'Đặt lịch tư vấn (Calendar)',
      labelEn: 'Schedule Review (Calendar)',
      path: '/booking',
      moduleId: 'google_workspace',
      priority: 5,
      visible: true,
      userFlowStep: '05 · Chốt lịch hẹn 1-1 không trùng giờ',
      dataFlowTarget: 'Google Calendar Events API',
    },
    {
      id: 'menu-insights',
      labelVi: 'Tin tức SEO & Radar Công nghệ',
      labelEn: 'SEO Journal & Tech Radar',
      path: '/blog',
      moduleId: 'ai_server_first',
      priority: 6,
      visible: true,
      userFlowStep: '06 · Giữ chân khách & Tự cập nhật chuẩn mới',
      dataFlowTarget: 'Cron RSS 0-Token → D1 Insights',
    },
  ];

  return {
    cloudflareStack: {
      workers: true,
      d1Sqlite: true,
      kvCache: true,
      r2Storage: true,
      turnstile: true,
      earlyHintsBrotli: true,
      strictCspHeaders: true,
      customDomain: 'duyvo.win',
    },
    googleStack: {
      gmailAuth: true,
      googleSheetsSync: true,
      googleCalendarSync: true,
      geminiPolicy: 'server_first_0_token',
    },
    modules,
    menuItems,
    updatedAt: new Date().toISOString(),
  };
}

const DEFAULT_SEED_INVENTORY: Omit<PosInventoryItem, 'updatedAt'>[] = [
  {
    id: 'sku-edge-web',
    sku: 'WEB-EDGE-01',
    name: 'Gói Website Cloudflare Edge Starter',
    category: 'Dịch vụ Web',
    unit: 'gói',
    unitPriceVnd: 8500000,
    costPriceVnd: 2200000,
    stockQty: 24,
    minStockQty: 5,
    vatRatePct: 8,
  },
  {
    id: 'sku-pos-ecom',
    sku: 'ECOM-POS-02',
    name: 'Module Thương mại điện tử + POS Kho D1',
    category: 'Module Mở rộng',
    unit: 'module',
    unitPriceVnd: 6500000,
    costPriceVnd: 1500000,
    stockQty: 18,
    minStockQty: 4,
    vatRatePct: 8,
  },
  {
    id: 'sku-tax-kit',
    sku: 'TAX-TT78-03',
    name: 'Bộ Kết nối Sổ Doanh Thu & Thuế TT78 + Sheets',
    category: 'Tài chính & Thuế',
    unit: 'bộ',
    unitPriceVnd: 3200000,
    costPriceVnd: 650000,
    stockQty: 4,
    minStockQty: 5,
    vatRatePct: 8,
  },
  {
    id: 'sku-care-yr',
    sku: 'CARE-CF-04',
    name: 'Gói Vận hành & Bảo mật Cloudflare 12 tháng',
    category: 'Bảo trì',
    unit: 'năm',
    unitPriceVnd: 2400000,
    costPriceVnd: 400000,
    stockQty: 40,
    minStockQty: 8,
    vatRatePct: 8,
  },
];

const DEFAULT_SEED_RADAR: Omit<TechRadarInsight, 'scannedAt'>[] = [
  {
    id: 'seed-cf-d1-read-rep',
    sourceName: 'Cloudflare Developers',
    sourceUrl: 'https://developers.cloudflare.com/d1/',
    category: 'cloudflare_edge',
    title: 'Cloudflare D1 Global Read Replicas & Free 5GB Storage Tier',
    summaryVi:
      'D1 hỗ trợ đọc phân tán độ trễ thấp toàn cầu cùng 5 triệu lượt đọc/ngày miễn phí — lý tưởng cho CMS, giỏ hàng và sổ doanh thu.',
    summaryEn:
      'D1 delivers low-latency SQLite reads at the edge with 5M daily free reads — ideal for CMS, e-commerce, and revenue ledgers.',
    actionableProposalVi:
      'Áp dụng truy vấn SQL tham số hóa kèm bộ đệm KV 60 giây cho trang danh mục để giảm 80% lượt đọc D1.',
    actionableProposalEn:
      'Pair parameterized D1 queries with 60s KV caching on catalog reads to cut D1 reads by 80%.',
    impactScore: 95,
    originMode: 'server_rss_0_token',
    adoptedInDna: true,
    publishedAt: '2026-10-15T00:00:00.000Z',
  },
  {
    id: 'seed-cf-r2-zero-egress',
    sourceName: 'Cloudflare R2',
    sourceUrl: 'https://developers.cloudflare.com/r2/',
    category: 'cloudflare_edge',
    title: 'Cloudflare R2 Zero Egress + WebP/AVIF Edge Delivery',
    summaryVi:
      'Lưu trữ ảnh sản phẩm, hóa đơn PDF và tài sản thương hiệu trên R2 miễn phí 10GB/tháng với phí băng thông ra 0đ.',
    summaryEn:
      'Store product photos, invoice PDFs, and brand assets on R2 (10GB free tier) with zero egress fees.',
    actionableProposalVi:
      'Nén ảnh phía client sang WebP trước khi tải lên R2 và bật Cache-Control immutable 1 năm tại Edge.',
    actionableProposalEn:
      'Compress client uploads to WebP before storing in R2 and serve with 1-year immutable Edge Cache-Control.',
    impactScore: 92,
    originMode: 'server_rss_0_token',
    adoptedInDna: true,
    publishedAt: '2026-10-20T00:00:00.000Z',
  },
  {
    id: 'seed-google-workspace-bridge',
    sourceName: 'Google Workspace Developers',
    sourceUrl: 'https://developers.google.com/workspace',
    category: 'google_workspace',
    title: 'Client-Side Google Sheets & Calendar Least-Privilege Sync',
    summaryVi:
      'Tích hợp trực tiếp Google Sheets & Calendar bằng token phiên trong bộ nhớ giúp đồng bộ sổ thuế và lịch hẹn Demo 0 chi phí máy chủ.',
    summaryEn:
      'Direct client-side Sheets & Calendar REST calls with in-memory tokens enable zero-server-cost ledger & appointment sync.',
    actionableProposalVi:
      'Chỉ xin đúng 2 quyền tối thiểu (spreadsheets + calendar.events) và luôn bật hộp thoại xác nhận trước khi ghi dữ liệu.',
    actionableProposalEn:
      'Request minimal scopes (spreadsheets + calendar.events) and show an explicit confirmation modal before any mutation.',
    impactScore: 90,
    originMode: 'server_rss_0_token',
    adoptedInDna: true,
    publishedAt: '2026-11-01T00:00:00.000Z',
  },
];

function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function ensureArchitectSchema(db: D1DatabaseLike): Promise<void> {
  if (INITIALIZED_ARCHITECT_DBS.has(db)) return;
  for (const sql of ARCHITECT_SCHEMA_STATEMENTS) {
    await db.prepare(sql).run();
  }

  // Seed default inventory if empty
  const invCount = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM pos_inventory_items`)
    .first<{ cnt?: number }>();
  if (!invCount || Number(invCount.cnt || 0) === 0) {
    const now = new Date().toISOString();
    for (const item of DEFAULT_SEED_INVENTORY) {
      await db
        .prepare(
          `INSERT INTO pos_inventory_items (
            id, sku, name, category, unit, unit_price_vnd, cost_price_vnd,
            stock_qty, min_stock_qty, vat_rate_pct, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO NOTHING`
        )
        .bind(
          item.id,
          item.sku,
          item.name,
          item.category,
          item.unit,
          item.unitPriceVnd,
          item.costPriceVnd,
          item.stockQty,
          item.minStockQty,
          item.vatRatePct,
          now
        )
        .run();
    }
  }

  // Seed 2 starter POS orders so VN Tax & Sheets export has immediate real figures to inspect
  const orderCount = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM pos_orders`)
    .first<{ cnt?: number }>();
  if (!orderCount || Number(orderCount.cnt || 0) === 0) {
    const now = new Date().toISOString();
    const starterOrders: PosOrderRecord[] = [
      {
        id: 'pos-seed-1',
        orderCode: 'POS-2026-001',
        customerName: 'Công ty TNHH Nội thất An Gia',
        customerTaxCode: '0316894512',
        paymentMethod: 'vietqr',
        subtotalVnd: 15000000,
        vatAmountVnd: 1200000,
        totalVnd: 16200000,
        einvoiceStatus: 'issued_tt78',
        items: [
          {
            itemId: 'sku-edge-web',
            sku: 'WEB-EDGE-01',
            name: 'Gói Website Cloudflare Edge Starter',
            qty: 1,
            unitPriceVnd: 8500000,
            vatRatePct: 8,
            lineTotalVnd: 8500000,
          },
          {
            itemId: 'sku-pos-ecom',
            sku: 'ECOM-POS-02',
            name: 'Module Thương mại điện tử + POS Kho D1',
            qty: 1,
            unitPriceVnd: 6500000,
            vatRatePct: 8,
            lineTotalVnd: 6500000,
          },
        ],
        createdAt: now,
      },
      {
        id: 'pos-seed-2',
        orderCode: 'POS-2026-002',
        customerName: 'Hộ kinh doanh Tiệm Trà Thảo Mộc',
        customerTaxCode: '8042195531',
        paymentMethod: 'cash',
        subtotalVnd: 5600000,
        vatAmountVnd: 448000,
        totalVnd: 6048000,
        einvoiceStatus: 'issued_tt78',
        items: [
          {
            itemId: 'sku-tax-kit',
            sku: 'TAX-TT78-03',
            name: 'Bộ Kết nối Sổ Doanh Thu & Thuế TT78 + Sheets',
            qty: 1,
            unitPriceVnd: 3200000,
            vatRatePct: 8,
            lineTotalVnd: 3200000,
          },
          {
            itemId: 'sku-care-yr',
            sku: 'CARE-CF-04',
            name: 'Gói Vận hành & Bảo mật Cloudflare 12 tháng',
            qty: 1,
            unitPriceVnd: 2400000,
            vatRatePct: 8,
            lineTotalVnd: 2400000,
          },
        ],
        createdAt: now,
      },
    ];
    for (const ord of starterOrders) {
      await db
        .prepare(
          `INSERT INTO pos_orders (
            id, order_code, customer_name, customer_tax_code, payment_method,
            subtotal_vnd, vat_amount_vnd, total_vnd, einvoice_status, items_json, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO NOTHING`
        )
        .bind(
          ord.id,
          ord.orderCode,
          ord.customerName,
          ord.customerTaxCode,
          ord.paymentMethod,
          ord.subtotalVnd,
          ord.vatAmountVnd,
          ord.totalVnd,
          ord.einvoiceStatus,
          JSON.stringify(ord.items),
          ord.createdAt
        )
        .run();
    }
  }

  // Seed baseline Tech Radar best practices if empty
  const radarCount = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM tech_radar_insights`)
    .first<{ cnt?: number }>();
  if (!radarCount || Number(radarCount.cnt || 0) === 0) {
    const now = new Date().toISOString();
    for (const item of DEFAULT_SEED_RADAR) {
      await db
        .prepare(
          `INSERT INTO tech_radar_insights (
            id, source_name, source_url, category, title, summary_vi, summary_en,
            actionable_proposal_vi, actionable_proposal_en, impact_score, origin_mode,
            adopted_in_dna, published_at, scanned_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO NOTHING`
        )
        .bind(
          item.id,
          item.sourceName,
          item.sourceUrl,
          item.category,
          item.title,
          item.summaryVi,
          item.summaryEn,
          item.actionableProposalVi,
          item.actionableProposalEn,
          item.impactScore,
          item.originMode,
          item.adoptedInDna ? 1 : 0,
          item.publishedAt,
          now
        )
        .run();
    }
  }

  INITIALIZED_ARCHITECT_DBS.add(db);
}

// ============================================================================
// BLUEPRINT CONFIG
// ============================================================================

export async function getArchitectBlueprintD1(
  db: D1DatabaseLike
): Promise<ArchitectBlueprintConfig> {
  await ensureArchitectSchema(db);
  const row = await db
    .prepare(`SELECT payload_json, updated_at FROM architect_blueprint_config WHERE config_id = ?`)
    .bind('default')
    .first<{ payload_json?: string; updated_at?: string }>();
  if (!row?.payload_json) {
    return getDefaultArchitectBlueprint();
  }
  try {
    const parsed = JSON.parse(row.payload_json) as Partial<ArchitectBlueprintConfig>;
    const defaults = getDefaultArchitectBlueprint();
    return {
      cloudflareStack: { ...defaults.cloudflareStack, ...(parsed.cloudflareStack || {}) },
      googleStack: { ...defaults.googleStack, ...(parsed.googleStack || {}) },
      modules:
        Array.isArray(parsed.modules) && parsed.modules.length > 0
          ? parsed.modules
          : defaults.modules,
      menuItems:
        Array.isArray(parsed.menuItems) && parsed.menuItems.length > 0
          ? parsed.menuItems
          : defaults.menuItems,
      updatedAt: row.updated_at || defaults.updatedAt,
    };
  } catch {
    return getDefaultArchitectBlueprint();
  }
}

export async function saveArchitectBlueprintD1(
  db: D1DatabaseLike,
  input: Partial<ArchitectBlueprintConfig>
): Promise<ArchitectBlueprintConfig> {
  await ensureArchitectSchema(db);
  const current = await getArchitectBlueprintD1(db);
  const now = new Date().toISOString();

  const normalizedModules: ArchitectModuleToggle[] = Array.isArray(input.modules)
    ? input.modules.slice(0, 12).map((m, idx) => ({
        ...m,
        priority: idx + 1,
        enabled: Boolean(m.enabled),
      }))
    : current.modules;

  const normalizedMenu: ArchitectMenuItem[] = Array.isArray(input.menuItems)
    ? input.menuItems.slice(0, 16).map((item, idx) => ({
        ...item,
        id: String(item.id || `menu-${idx + 1}`).slice(0, 48),
        labelVi: String(item.labelVi || '').trim().slice(0, 80) || `Mục ${idx + 1}`,
        labelEn: String(item.labelEn || '').trim().slice(0, 80) || `Menu ${idx + 1}`,
        path: String(item.path || '/').trim().slice(0, 80),
        priority: idx + 1,
        visible: Boolean(item.visible),
        userFlowStep: String(item.userFlowStep || '').slice(0, 120),
        dataFlowTarget: String(item.dataFlowTarget || '').slice(0, 120),
      }))
    : current.menuItems;

  const next: ArchitectBlueprintConfig = {
    cloudflareStack: {
      ...current.cloudflareStack,
      ...(input.cloudflareStack || {}),
      customDomain: String(
        input.cloudflareStack?.customDomain ?? current.cloudflareStack.customDomain
      )
        .trim()
        .slice(0, 120),
    },
    googleStack: {
      ...current.googleStack,
      ...(input.googleStack || {}),
    },
    modules: normalizedModules,
    menuItems: normalizedMenu,
    updatedAt: now,
  };

  await db
    .prepare(
      `INSERT INTO architect_blueprint_config (config_id, payload_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(config_id) DO UPDATE SET
         payload_json = excluded.payload_json,
         updated_at = excluded.updated_at`
    )
    .bind('default', JSON.stringify(next), now)
    .run();

  return next;
}

// ============================================================================
// POS INVENTORY & ORDERS (0-TOKEN SERVER LOGIC)
// ============================================================================

export async function listPosInventoryD1(db: D1DatabaseLike): Promise<PosInventoryItem[]> {
  await ensureArchitectSchema(db);
  const res = await db
    .prepare(`SELECT * FROM pos_inventory_items ORDER BY updated_at DESC, name ASC LIMIT 100`)
    .all<Record<string, unknown>>();
  return res.results.map((r) => ({
    id: String(r.id || ''),
    sku: String(r.sku || ''),
    name: String(r.name || ''),
    category: String(r.category || 'general'),
    unit: String(r.unit || 'cái'),
    unitPriceVnd: Math.max(0, Number(r.unit_price_vnd) || 0),
    costPriceVnd: Math.max(0, Number(r.cost_price_vnd) || 0),
    stockQty: Math.max(0, Number(r.stock_qty) || 0),
    minStockQty: Math.max(0, Number(r.min_stock_qty) || 5),
    vatRatePct: Math.max(0, Math.min(20, Number(r.vat_rate_pct) || 8)),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  }));
}

export async function upsertPosInventoryItemD1(
  db: D1DatabaseLike,
  input: {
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
  }
): Promise<PosInventoryItem> {
  await ensureArchitectSchema(db);
  const now = new Date().toISOString();
  const id =
    (input.id || '').trim().slice(0, 64) ||
    `sku_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const item: PosInventoryItem = {
    id,
    sku: input.sku.trim().toUpperCase().slice(0, 32) || `SKU-${Date.now().toString().slice(-4)}`,
    name: input.name.trim().slice(0, 140),
    category: (input.category || 'Sản phẩm').trim().slice(0, 60),
    unit: (input.unit || 'cái').trim().slice(0, 24),
    unitPriceVnd: Math.max(0, Math.round(Number(input.unitPriceVnd) || 0)),
    costPriceVnd: Math.max(0, Math.round(Number(input.costPriceVnd) || 0)),
    stockQty: Math.max(0, Math.round(Number(input.stockQty) || 0)),
    minStockQty: Math.max(0, Math.round(Number(input.minStockQty) || 5)),
    vatRatePct: Math.max(0, Math.min(20, Number(input.vatRatePct ?? 8))),
    updatedAt: now,
  };

  await db
    .prepare(
      `INSERT INTO pos_inventory_items (
        id, sku, name, category, unit, unit_price_vnd, cost_price_vnd,
        stock_qty, min_stock_qty, vat_rate_pct, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        sku = excluded.sku,
        name = excluded.name,
        category = excluded.category,
        unit = excluded.unit,
        unit_price_vnd = excluded.unit_price_vnd,
        cost_price_vnd = excluded.cost_price_vnd,
        stock_qty = excluded.stock_qty,
        min_stock_qty = excluded.min_stock_qty,
        vat_rate_pct = excluded.vat_rate_pct,
        updated_at = excluded.updated_at`
    )
    .bind(
      item.id,
      item.sku,
      item.name,
      item.category,
      item.unit,
      item.unitPriceVnd,
      item.costPriceVnd,
      item.stockQty,
      item.minStockQty,
      item.vatRatePct,
      item.updatedAt
    )
    .run();

  return item;
}

export async function listPosOrdersD1(db: D1DatabaseLike, limit = 80): Promise<PosOrderRecord[]> {
  await ensureArchitectSchema(db);
  const res = await db
    .prepare(`SELECT * FROM pos_orders ORDER BY created_at DESC LIMIT ?`)
    .bind(Math.max(1, Math.min(200, limit)))
    .all<Record<string, unknown>>();

  return res.results.map((r) => {
    let items: PosOrderItemLine[] = [];
    try {
      const parsed = JSON.parse(String(r.items_json || '[]'));
      if (Array.isArray(parsed)) items = parsed;
    } catch {
      items = [];
    }
    const pm = String(r.payment_method || 'vietqr');
    return {
      id: String(r.id || ''),
      orderCode: String(r.order_code || ''),
      customerName: String(r.customer_name || 'Khách lẻ'),
      customerTaxCode: String(r.customer_tax_code || ''),
      paymentMethod: pm === 'cash' || pm === 'card' ? pm : 'vietqr',
      subtotalVnd: Math.max(0, Number(r.subtotal_vnd) || 0),
      vatAmountVnd: Math.max(0, Number(r.vat_amount_vnd) || 0),
      totalVnd: Math.max(0, Number(r.total_vnd) || 0),
      einvoiceStatus: r.einvoice_status === 'draft' ? 'draft' : 'issued_tt78',
      items,
      createdAt: String(r.created_at || new Date().toISOString()),
    };
  });
}

export async function createPosOrderD1(
  db: D1DatabaseLike,
  input: {
    customerName?: string;
    customerTaxCode?: string;
    paymentMethod?: 'cash' | 'vietqr' | 'card';
    einvoiceStatus?: 'draft' | 'issued_tt78';
    lines: Array<{ itemId: string; qty: number }>;
  }
): Promise<PosOrderRecord> {
  await ensureArchitectSchema(db);
  const inventory = await listPosInventoryD1(db);
  const byId = new Map(inventory.map((i) => [i.id, i]));
  const now = new Date().toISOString();

  const resolvedLines: PosOrderItemLine[] = [];
  let subtotalVnd = 0;
  let vatAmountVnd = 0;

  for (const line of input.lines) {
    const skuItem = byId.get(line.itemId);
    const qty = Math.max(1, Math.min(999, Math.round(Number(line.qty) || 1)));
    if (!skuItem) continue;
    const lineTotalVnd = skuItem.unitPriceVnd * qty;
    const lineVat = Math.round((lineTotalVnd * skuItem.vatRatePct) / 100);
    subtotalVnd += lineTotalVnd;
    vatAmountVnd += lineVat;
    resolvedLines.push({
      itemId: skuItem.id,
      sku: skuItem.sku,
      name: skuItem.name,
      qty,
      unitPriceVnd: skuItem.unitPriceVnd,
      vatRatePct: skuItem.vatRatePct,
      lineTotalVnd,
    });

    // Deduct stock safely (floor at 0)
    const nextQty = Math.max(0, skuItem.stockQty - qty);
    await db
      .prepare(`UPDATE pos_inventory_items SET stock_qty = ?, updated_at = ? WHERE id = ?`)
      .bind(nextQty, now, skuItem.id)
      .run();
  }

  if (resolvedLines.length === 0) {
    throw new Error('Đơn hàng POS cần ít nhất 1 sản phẩm hợp lệ.');
  }

  const order: PosOrderRecord = {
    id: `pos_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    orderCode: `POS-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
    customerName: (input.customerName || 'Khách lẻ').trim().slice(0, 120) || 'Khách lẻ',
    customerTaxCode: (input.customerTaxCode || '').replace(/[^0-9-]/g, '').slice(0, 20),
    paymentMethod:
      input.paymentMethod === 'cash' || input.paymentMethod === 'card'
        ? input.paymentMethod
        : 'vietqr',
    subtotalVnd,
    vatAmountVnd,
    totalVnd: subtotalVnd + vatAmountVnd,
    einvoiceStatus: input.einvoiceStatus === 'draft' ? 'draft' : 'issued_tt78',
    items: resolvedLines,
    createdAt: now,
  };

  await db
    .prepare(
      `INSERT INTO pos_orders (
        id, order_code, customer_name, customer_tax_code, payment_method,
        subtotal_vnd, vat_amount_vnd, total_vnd, einvoice_status, items_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      order.id,
      order.orderCode,
      order.customerName,
      order.customerTaxCode,
      order.paymentMethod,
      order.subtotalVnd,
      order.vatAmountVnd,
      order.totalVnd,
      order.einvoiceStatus,
      JSON.stringify(order.items),
      order.createdAt
    )
    .run();

  return order;
}

// ============================================================================
// TECH RADAR SETTINGS & INSIGHTS (IDLE TOKEN GUARD)
// ============================================================================

export async function getTechRadarSettingsD1(db: D1DatabaseLike): Promise<TechRadarSettings> {
  await ensureArchitectSchema(db);
  const today = todayDateKey();
  const row = await db
    .prepare(`SELECT * FROM tech_radar_settings WHERE settings_id = ?`)
    .bind('default')
    .first<Record<string, unknown>>();

  if (!row) {
    return {
      autoScanEnabled: true,
      allowAiSynthesisWhenSpare: true,
      dailyTokenLimit: 120000,
      idleReserveThresholdPct: 30,
      dailyTokensUsed: 0,
      usageDateKey: today,
      lastScanAt: '',
      lastScanMode: 'not_run',
      updatedAt: new Date().toISOString(),
    };
  }

  const storedDate = String(row.usage_date_key || '');
  const dailyTokensUsed = storedDate === today ? Math.max(0, Number(row.daily_tokens_used) || 0) : 0;

  return {
    autoScanEnabled: Number(row.auto_scan_enabled) !== 0,
    allowAiSynthesisWhenSpare: Number(row.allow_ai_synthesis) !== 0,
    dailyTokenLimit: Math.max(10000, Number(row.daily_token_limit) || 120000),
    idleReserveThresholdPct: Math.max(5, Math.min(90, Number(row.idle_reserve_threshold_pct) || 30)),
    dailyTokensUsed,
    usageDateKey: today,
    lastScanAt: String(row.last_scan_at || ''),
    lastScanMode: String(row.last_scan_mode || 'not_run'),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export async function saveTechRadarSettingsD1(
  db: D1DatabaseLike,
  patch: Partial<TechRadarSettings>
): Promise<TechRadarSettings> {
  await ensureArchitectSchema(db);
  const current = await getTechRadarSettingsD1(db);
  const now = new Date().toISOString();
  const next: TechRadarSettings = {
    autoScanEnabled:
      patch.autoScanEnabled !== undefined ? Boolean(patch.autoScanEnabled) : current.autoScanEnabled,
    allowAiSynthesisWhenSpare:
      patch.allowAiSynthesisWhenSpare !== undefined
        ? Boolean(patch.allowAiSynthesisWhenSpare)
        : current.allowAiSynthesisWhenSpare,
    dailyTokenLimit: Math.max(
      10000,
      Math.min(5_000_000, Math.round(Number(patch.dailyTokenLimit ?? current.dailyTokenLimit)))
    ),
    idleReserveThresholdPct: Math.max(
      5,
      Math.min(
        90,
        Math.round(Number(patch.idleReserveThresholdPct ?? current.idleReserveThresholdPct))
      )
    ),
    dailyTokensUsed: Math.max(
      0,
      Math.round(Number(patch.dailyTokensUsed ?? current.dailyTokensUsed))
    ),
    usageDateKey: patch.usageDateKey || todayDateKey(),
    lastScanAt: patch.lastScanAt !== undefined ? patch.lastScanAt : current.lastScanAt,
    lastScanMode: patch.lastScanMode !== undefined ? patch.lastScanMode : current.lastScanMode,
    updatedAt: now,
  };

  await db
    .prepare(
      `INSERT INTO tech_radar_settings (
        settings_id, auto_scan_enabled, allow_ai_synthesis, daily_token_limit,
        idle_reserve_threshold_pct, daily_tokens_used, usage_date_key,
        last_scan_at, last_scan_mode, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(settings_id) DO UPDATE SET
        auto_scan_enabled = excluded.auto_scan_enabled,
        allow_ai_synthesis = excluded.allow_ai_synthesis,
        daily_token_limit = excluded.daily_token_limit,
        idle_reserve_threshold_pct = excluded.idle_reserve_threshold_pct,
        daily_tokens_used = excluded.daily_tokens_used,
        usage_date_key = excluded.usage_date_key,
        last_scan_at = excluded.last_scan_at,
        last_scan_mode = excluded.last_scan_mode,
        updated_at = excluded.updated_at`
    )
    .bind(
      'default',
      next.autoScanEnabled ? 1 : 0,
      next.allowAiSynthesisWhenSpare ? 1 : 0,
      next.dailyTokenLimit,
      next.idleReserveThresholdPct,
      next.dailyTokensUsed,
      next.usageDateKey,
      next.lastScanAt,
      next.lastScanMode,
      next.updatedAt
    )
    .run();

  return next;
}

export async function listTechRadarInsightsD1(
  db: D1DatabaseLike,
  limit = 40
): Promise<TechRadarInsight[]> {
  await ensureArchitectSchema(db);
  const res = await db
    .prepare(
      `SELECT * FROM tech_radar_insights
       ORDER BY adopted_in_dna DESC, impact_score DESC, scanned_at DESC
       LIMIT ?`
    )
    .bind(Math.max(1, Math.min(100, limit)))
    .all<Record<string, unknown>>();

  return res.results.map((r) => {
    const cat = String(r.category || 'cloudflare_edge');
    const category: TechRadarCategory =
      cat === 'google_workspace' || cat === 'clean_architecture' || cat === 'ai_optimization'
        ? cat
        : 'cloudflare_edge';
    return {
      id: String(r.id || ''),
      sourceName: String(r.source_name || ''),
      sourceUrl: String(r.source_url || ''),
      category,
      title: String(r.title || ''),
      summaryVi: String(r.summary_vi || ''),
      summaryEn: String(r.summary_en || ''),
      actionableProposalVi: String(r.actionable_proposal_vi || ''),
      actionableProposalEn: String(r.actionable_proposal_en || ''),
      impactScore: Math.max(1, Math.min(100, Number(r.impact_score) || 80)),
      originMode:
        r.origin_mode === 'ai_idle_synthesis' ? 'ai_idle_synthesis' : 'server_rss_0_token',
      adoptedInDna: Number(r.adopted_in_dna) !== 0,
      publishedAt: String(r.published_at || ''),
      scannedAt: String(r.scanned_at || ''),
    };
  });
}

export async function upsertTechRadarInsightD1(
  db: D1DatabaseLike,
  insight: TechRadarInsight
): Promise<void> {
  await ensureArchitectSchema(db);
  await db
    .prepare(
      `INSERT INTO tech_radar_insights (
        id, source_name, source_url, category, title, summary_vi, summary_en,
        actionable_proposal_vi, actionable_proposal_en, impact_score, origin_mode,
        adopted_in_dna, published_at, scanned_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        summary_vi = excluded.summary_vi,
        summary_en = excluded.summary_en,
        actionable_proposal_vi = excluded.actionable_proposal_vi,
        actionable_proposal_en = excluded.actionable_proposal_en,
        impact_score = excluded.impact_score,
        origin_mode = excluded.origin_mode,
        scanned_at = excluded.scanned_at`
    )
    .bind(
      insight.id.slice(0, 80),
      insight.sourceName.slice(0, 80),
      insight.sourceUrl.slice(0, 320),
      insight.category,
      insight.title.slice(0, 220),
      insight.summaryVi.slice(0, 500),
      insight.summaryEn.slice(0, 500),
      insight.actionableProposalVi.slice(0, 500),
      insight.actionableProposalEn.slice(0, 500),
      Math.max(1, Math.min(100, Math.round(insight.impactScore))),
      insight.originMode,
      insight.adoptedInDna ? 1 : 0,
      insight.publishedAt.slice(0, 48),
      insight.scannedAt.slice(0, 48)
    )
    .run();
}

export async function setTechRadarAdoptedD1(
  db: D1DatabaseLike,
  insightId: string,
  adoptedInDna: boolean
): Promise<TechRadarInsight | null> {
  await ensureArchitectSchema(db);
  await db
    .prepare(`UPDATE tech_radar_insights SET adopted_in_dna = ? WHERE id = ?`)
    .bind(adoptedInDna ? 1 : 0, insightId.slice(0, 80))
    .run();
  const list = await listTechRadarInsightsD1(db, 100);
  return list.find((i) => i.id === insightId) || null;
}

// ============================================================================
// ZERO-DATA-LOSS D1 SNAPSHOT BACKUP & 1-CLICK RESTORE
// ============================================================================

export async function exportArchitectSnapshotD1(db: D1DatabaseLike): Promise<{
  schemaVersion: '1.0';
  exportedAt: string;
  blueprint: ArchitectBlueprintConfig;
  inventory: PosInventoryItem[];
  orders: PosOrderRecord[];
  radarSettings: TechRadarSettings;
  insights: TechRadarInsight[];
  crmProjects: ProjectCrmRecord[];
  crmProjectEvents: ProjectTimelineEvent[];
}> {
  const [blueprint, inventory, orders, radarSettings, insights, crmSnap] = await Promise.all([
    getArchitectBlueprintD1(db),
    listPosInventoryD1(db),
    listPosOrdersD1(db, 200),
    getTechRadarSettingsD1(db),
    listTechRadarInsightsD1(db, 100),
    exportProjectCrmSnapshotD1(db),
  ]);

  return {
    schemaVersion: '1.0',
    exportedAt: new Date().toISOString(),
    blueprint,
    inventory,
    orders,
    radarSettings,
    insights,
    crmProjects: crmSnap.projects,
    crmProjectEvents: crmSnap.events,
  };
}

export async function restoreArchitectSnapshotD1(
  db: D1DatabaseLike,
  snapshot: {
    blueprint?: Partial<ArchitectBlueprintConfig>;
    inventory?: PosInventoryItem[];
    orders?: PosOrderRecord[];
    radarSettings?: Partial<TechRadarSettings>;
    insights?: TechRadarInsight[];
    crmProjects?: ProjectCrmRecord[];
    crmProjectEvents?: ProjectTimelineEvent[];
  }
): Promise<{
  restoredInventory: number;
  restoredOrders: number;
  restoredInsights: number;
  restoredCrmProjects: number;
  restoredCrmEvents: number;
}> {
  await ensureArchitectSchema(db);

  if (snapshot.blueprint) {
    await saveArchitectBlueprintD1(db, snapshot.blueprint);
  }
  if (snapshot.radarSettings) {
    await saveTechRadarSettingsD1(db, snapshot.radarSettings);
  }

  let restoredInventory = 0;
  if (Array.isArray(snapshot.inventory)) {
    for (const item of snapshot.inventory.slice(0, 200)) {
      if (!item || !item.name) continue;
      await upsertPosInventoryItemD1(db, {
        id: item.id,
        sku: item.sku || '',
        name: item.name,
        category: item.category,
        unit: item.unit,
        unitPriceVnd: Number(item.unitPriceVnd) || 0,
        costPriceVnd: Number(item.costPriceVnd) || 0,
        stockQty: Number(item.stockQty) || 0,
        minStockQty: Number(item.minStockQty) || 5,
        vatRatePct: item.vatRatePct !== undefined ? Number(item.vatRatePct) : 8,
      });
      restoredInventory++;
    }
  }

  let restoredOrders = 0;
  if (Array.isArray(snapshot.orders)) {
    for (const ord of snapshot.orders.slice(0, 200)) {
      if (!ord || !ord.id || !ord.orderCode) continue;
      await db
        .prepare(
          `INSERT INTO pos_orders (
            id, order_code, customer_name, customer_tax_code, payment_method,
            subtotal_vnd, vat_amount_vnd, total_vnd, einvoice_status, items_json, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            customer_name = excluded.customer_name,
            customer_tax_code = excluded.customer_tax_code,
            payment_method = excluded.payment_method,
            subtotal_vnd = excluded.subtotal_vnd,
            vat_amount_vnd = excluded.vat_amount_vnd,
            total_vnd = excluded.total_vnd,
            einvoice_status = excluded.einvoice_status,
            items_json = excluded.items_json`
        )
        .bind(
          String(ord.id).slice(0, 80),
          String(ord.orderCode).slice(0, 48),
          String(ord.customerName || 'Khách lẻ').slice(0, 120),
          String(ord.customerTaxCode || '').slice(0, 24),
          ord.paymentMethod === 'cash' || ord.paymentMethod === 'card'
            ? ord.paymentMethod
            : 'vietqr',
          Math.max(0, Math.round(Number(ord.subtotalVnd) || 0)),
          Math.max(0, Math.round(Number(ord.vatAmountVnd) || 0)),
          Math.max(0, Math.round(Number(ord.totalVnd) || 0)),
          ord.einvoiceStatus === 'draft' ? 'draft' : 'issued_tt78',
          JSON.stringify(Array.isArray(ord.items) ? ord.items : []),
          String(ord.createdAt || new Date().toISOString()).slice(0, 48)
        )
        .run();
      restoredOrders++;
    }
  }

  let restoredInsights = 0;
  if (Array.isArray(snapshot.insights)) {
    for (const ins of snapshot.insights.slice(0, 100)) {
      if (!ins || !ins.id || !ins.title) continue;
      await upsertTechRadarInsightD1(db, ins);
      await setTechRadarAdoptedD1(db, ins.id, Boolean(ins.adoptedInDna));
      restoredInsights++;
    }
  }

  const crmRestored = await restoreProjectCrmSnapshotD1(db, {
    projects: snapshot.crmProjects,
    events: snapshot.crmProjectEvents,
  });

  return {
    restoredInventory,
    restoredOrders,
    restoredInsights,
    restoredCrmProjects: crmRestored.restoredProjects,
    restoredCrmEvents: crmRestored.restoredEvents,
  };
}

