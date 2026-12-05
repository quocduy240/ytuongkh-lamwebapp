/**
 * Real Client-Side Google Workspace Service (Google Sheets v4 + Google Calendar v3)
 * Uses strictly in-memory OAuth access tokens obtained via Firebase Auth (`connectGoogleWorkspace`).
 * Never hardcodes "Sheet1" — reads actual sheet titles from API creation response.
 */

import type { PosInventoryItem, PosOrderRecord, VnTaxSummary } from '../types/architectStudio';

export interface CreatedGoogleSheetResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  sheetsCreated: string[];
}

export interface WorkspaceCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

export interface CreateCalendarEventInput {
  summary: string;
  description: string;
  startIso: string;
  durationMinutes: number;
  attendeeEmail?: string;
}

function escapeSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

async function parseGoogleApiError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: { message?: string; status?: string } };
    if (data?.error?.message) {
      return `${data.error.message} (${res.status})`;
    }
  } catch {
    // ignore parse failure
  }
  if (res.status === 401 || res.status === 403) {
    return 'Phiên kết nối Google Workspace đã hết hạn hoặc thiếu quyền. Hãy bấm "Kết nối Google Workspace" để cấp lại quyền.';
  }
  return `${fallback} (HTTP ${res.status})`;
}

/**
 * Creates a brand-new Google Spreadsheet with 3 structured sheets:
 * 1) DoanhThu_POS
 * 2) TonKho_SKU
 * 3) KhaiBaoThue_VN
 * Reads back the exact sheet titles from Google's creation response before batchUpdate.
 */
export async function exportLedgerToGoogleSheets(
  accessToken: string,
  params: {
    spreadsheetTitle: string;
    orders: PosOrderRecord[];
    inventory: PosInventoryItem[];
    taxSummary: VnTaxSummary;
  }
): Promise<CreatedGoogleSheetResult> {
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: params.spreadsheetTitle,
        locale: 'vi_VN',
      },
      sheets: [
        { properties: { title: 'DoanhThu_POS', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'TonKho_SKU', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'KhaiBaoThue_VN', gridProperties: { frozenRowCount: 1 } } },
      ],
    }),
  });

  if (!createRes.ok) {
    throw new Error(await parseGoogleApiError(createRes, 'Không thể tạo bảng tính Google Sheets'));
  }

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const actualTitles = (created.sheets || [])
    .map((s) => s.properties?.title || '')
    .filter(Boolean);
  const ordersSheet = actualTitles[0] || 'DoanhThu_POS';
  const inventorySheet = actualTitles[1] || 'TonKho_SKU';
  const taxSheet = actualTitles[2] || 'KhaiBaoThue_VN';

  const orderRows: (string | number)[][] = [
    [
      'Mã đơn',
      'Thời gian',
      'Khách hàng',
      'MST Khách',
      'Thanh toán',
      'Tạm tính (VND)',
      'Thuế VAT (VND)',
      'Tổng thu (VND)',
      'Hóa đơn TT78',
      'Chi tiết hàng hóa',
    ],
    ...params.orders.map((o) => [
      o.orderCode,
      o.createdAt,
      o.customerName,
      o.customerTaxCode || '-',
      o.paymentMethod.toUpperCase(),
      o.subtotalVnd,
      o.vatAmountVnd,
      o.totalVnd,
      o.einvoiceStatus === 'issued_tt78' ? 'Đã phát hành TT78' : 'Nháp',
      o.items.map((it) => `${it.name} x${it.qty}`).join('; '),
    ]),
  ];

  const inventoryRows: (string | number)[][] = [
    [
      'SKU',
      'Tên sản phẩm / Dịch vụ',
      'Nhóm hàng',
      'ĐVT',
      'Giá bán (VND)',
      'Giá vốn (VND)',
      'Tồn kho',
      'Ngưỡng cảnh báo',
      'VAT (%)',
      'Cập nhật',
    ],
    ...params.inventory.map((item) => [
      item.sku,
      item.name,
      item.category,
      item.unit,
      item.unitPriceVnd,
      item.costPriceVnd,
      item.stockQty,
      item.minStockQty,
      item.vatRatePct,
      item.updatedAt,
    ]),
  ];

  const ts = params.taxSummary;
  const taxRows: (string | number)[][] = [
    ['Chỉ tiêu khai báo thuế Việt Nam', 'Giá trị', 'Ghi chú nghiệp vụ'],
    [
      'Chế độ tính thuế',
      ts.regime === 'household_business'
        ? 'Hộ kinh doanh (TT40/2021/TT-BTC)'
        : 'Doanh nghiệp khấu trừ (TT78 / NĐ123)',
      ts.filingFormCode,
    ],
    ['Tổng số đơn hàng trong sổ', ts.orderCount, 'Đồng bộ từ Cloudflare D1 POS'],
    ['Tổng doanh thu tính thuế (VND)', ts.grossRevenueVnd, 'Doanh thu bán hàng hóa & dịch vụ'],
    ['Giá vốn ước tính (VND)', ts.estimatedCogsVnd, 'Tính từ giá vốn SKU trong kho'],
    ['Thuế suất GTGT áp dụng (%)', ts.vatRateAppliedPct, 'Theo ngành nghề / thuế suất thực tế'],
    ['Thuế GTGT phải nộp (VND)', ts.vatPayableVnd, 'Tiền thuế GTGT dự kiến'],
    [
      ts.regime === 'household_business' ? 'Thuế suất TNCN (%)' : 'Thuế suất TNDN (%)',
      ts.pitOrCitRateAppliedPct,
      ts.regime === 'household_business' ? 'Theo phụ lục I TT40' : 'Ước tính 20% trên LNTT',
    ],
    [
      ts.regime === 'household_business' ? 'Thuế TNCN phải nộp (VND)' : 'Thuế TNDN ước tính (VND)',
      ts.incomeTaxPayableVnd,
      'Tự động tính bằng Code Server 0-Token',
    ],
    ['TỔNG NGHĨA VỤ THUẾ (VND)', ts.totalTaxPayableVnd, 'GTGT + TNCN/TNDN'],
    ['Lợi nhuận ròng ước tính (VND)', ts.netProfitEstimateVnd, 'Doanh thu - Giá vốn - Tổng thuế'],
    ['Ghi chú tuân thủ', ts.complianceNoteVi, new Date().toISOString()],
  ];

  const updateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      created.spreadsheetId
    )}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `${escapeSheetTitle(ordersSheet)}!A1`, values: orderRows },
          { range: `${escapeSheetTitle(inventorySheet)}!A1`, values: inventoryRows },
          { range: `${escapeSheetTitle(taxSheet)}!A1`, values: taxRows },
        ],
      }),
    }
  );

  if (!updateRes.ok) {
    throw new Error(
      await parseGoogleApiError(updateRes, 'Đã tạo file nhưng lỗi ghi dữ liệu vào Google Sheets')
    );
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title: created.properties?.title || params.spreadsheetTitle,
    sheetsCreated: [ordersSheet, inventorySheet, taxSheet],
  };
}

/**
 * Lists up to 8 upcoming events from the signed-in user's primary Google Calendar.
 */
export async function listUpcomingCalendarEvents(
  accessToken: string
): Promise<WorkspaceCalendarEvent[]> {
  const timeMin = new Date().toISOString();
  const query = new URLSearchParams({
    timeMin,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '8',
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${query.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    throw new Error(await parseGoogleApiError(res, 'Không thể tải danh sách lịch Google Calendar'));
  }

  const data = (await res.json()) as { items?: WorkspaceCalendarEvent[] };
  return Array.isArray(data.items) ? data.items : [];
}

/**
 * Creates a real event on the signed-in user's primary Google Calendar.
 */
export async function createGoogleCalendarEvent(
  accessToken: string,
  input: CreateCalendarEventInput
): Promise<WorkspaceCalendarEvent> {
  const startDate = new Date(input.startIso);
  if (Number.isNaN(startDate.getTime())) {
    throw new Error('Thời gian bắt đầu lịch hẹn không hợp lệ.');
  }
  const endDate = new Date(
    startDate.getTime() + Math.max(15, Math.min(240, input.durationMinutes)) * 60_000
  );
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh';

  const payload: Record<string, unknown> = {
    summary: input.summary.trim(),
    description: input.description.trim(),
    start: { dateTime: startDate.toISOString(), timeZone },
    end: { dateTime: endDate.toISOString(), timeZone },
  };

  if (input.attendeeEmail && input.attendeeEmail.includes('@')) {
    payload.attendees = [{ email: input.attendeeEmail.trim() }];
  }

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(await parseGoogleApiError(res, 'Không thể tạo sự kiện trên Google Calendar'));
  }

  return (await res.json()) as WorkspaceCalendarEvent;
}
