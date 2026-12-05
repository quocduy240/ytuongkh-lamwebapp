import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  GripVertical,
  HardDriveDownload,
  HardDriveUpload,
  Layers,
  Loader2,
  Package,
  Plus,
  Radar,
  Receipt,
  RefreshCw,
  Save,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  INDUSTRY_BLUEPRINT_PRESETS,
  type IndustryBlueprintPreset,
} from '../../data/industryBlueprintPresets';
import {
  clearWorkspaceAccessToken,
  connectGoogleWorkspace,
  getWorkspaceAccessToken,
  getWorkspaceConnectedAt,
} from '../../lib/firebase';
import {
  computeVnTaxSummary,
  createPosOrder,
  downloadVnTaxCsv,
  fetchArchitectD1Backup,
  fetchArchitectOverview,
  restoreArchitectD1Backup,
  runPreflightDemoQaAtEdge,
  saveArchitectBlueprint,
  saveTechRadarSettings,
  toggleTechRadarAdopt,
  triggerTechRadarScan,
  upsertPosInventoryItem,
} from '../../services/architectService';
import {
  createGoogleCalendarEvent,
  exportLedgerToGoogleSheets,
  listUpcomingCalendarEvents,
  type CreatedGoogleSheetResult,
  type WorkspaceCalendarEvent,
} from '../../services/googleWorkspaceService';
import type {
  ArchitectBlueprintConfig,
  ArchitectD1Snapshot,
  ArchitectMenuItem,
  ArchitectModuleToggle,
  PosInventoryItem,
  PosOrderRecord,
  PreflightQaReport,
  TechRadarInsight,
  TechRadarSettings,
  VnTaxRegime,
  VnTaxSector,
} from '../../types/architectStudio';

interface AdminArchitectStudioTabProps {
  onNotify: (msg: string) => void;
}

type StudioSubTab = 'blueprint' | 'pos_tax' | 'workspace' | 'radar' | 'qa_backup';

interface PendingWorkspaceAction {
  type: 'export_sheets' | 'create_calendar';
  title: string;
  description: string;
  details: Array<{ label: string; value: string }>;
  onConfirm: () => Promise<void>;
}

const VND_FORMATTER = new Intl.NumberFormat('vi-VN');

function formatVnd(amount: number): string {
  return `${VND_FORMATTER.format(Math.round(amount || 0))} đ`;
}

function reorderList<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return list;
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

function defaultTomorrowIsoLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 30, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminArchitectStudioTab({ onNotify }: AdminArchitectStudioTabProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';

  const [subTab, setSubTab] = useState<StudioSubTab>('blueprint');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Core D1 state
  const [blueprint, setBlueprint] = useState<ArchitectBlueprintConfig | null>(null);
  const [inventory, setInventory] = useState<PosInventoryItem[]>([]);
  const [orders, setOrders] = useState<PosOrderRecord[]>([]);
  const [radarSettings, setRadarSettings] = useState<TechRadarSettings | null>(null);
  const [insights, setInsights] = useState<TechRadarInsight[]>([]);
  const [dnaMarkdown, setDnaMarkdown] = useState('');

  // Blueprint Drag & Drop + Collapsible states
  const [savingBlueprint, setSavingBlueprint] = useState(false);
  const [dragMenuIdx, setDragMenuIdx] = useState<number | null>(null);
  const [dragModuleIdx, setDragModuleIdx] = useState<number | null>(null);
  const [showDnaPreview, setShowDnaPreview] = useState(false);
  const [copiedDna, setCopiedDna] = useState(false);
  const [stackSectionOpen, setStackSectionOpen] = useState(true);

  // POS & VN Tax states
  const [cartLines, setCartLines] = useState<Array<{ itemId: string; qty: number }>>([]);
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posCustomerTaxCode, setPosCustomerTaxCode] = useState('');
  const [posPaymentMethod, setPosPaymentMethod] = useState<'vietqr' | 'cash' | 'card'>('vietqr');
  const [posSubmitting, setPosSubmitting] = useState(false);
  const [showNewSkuForm, setShowNewSkuForm] = useState(false);
  const [newSku, setNewSku] = useState({
    sku: '',
    name: '',
    category: 'Dịch vụ / Sản phẩm',
    unit: 'gói',
    unitPriceVnd: 1500000,
    costPriceVnd: 500000,
    stockQty: 20,
    minStockQty: 5,
    vatRatePct: 8,
  });
  const [savingSku, setSavingSku] = useState(false);
  const [taxRegime, setTaxRegime] = useState<VnTaxRegime>('household_business');
  const [taxSector, setTaxSector] = useState<VnTaxSector>('retail_goods');

  // Google Workspace real OAuth & API states (in-memory token only)
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(() => getWorkspaceAccessToken());
  const [workspaceConnectedAt, setWorkspaceConnectedAt] = useState<string | null>(() =>
    getWorkspaceConnectedAt()
  );
  const [connectingWorkspace, setConnectingWorkspace] = useState(false);
  const [sheetTitle, setSheetTitle] = useState(
    `So_Doanh_Thu_Thue_VN_${new Date().toISOString().slice(0, 10)}`
  );
  const [lastCreatedSheet, setLastCreatedSheet] = useState<CreatedGoogleSheetResult | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<WorkspaceCalendarEvent[]>([]);
  const [loadingCalendar, setLoadingCalendar] = useState(false);
  const [calSummary, setCalSummary] = useState(
    isEn ? 'Client Demo Walkthrough & Tax Sync' : 'Họp duyệt Bản Demo & Rà soát Khai báo Thuế'
  );
  const [calDescription, setCalDescription] = useState(
    'Rà soát bản Demo Cloudflare Workers + D1, luồng POS/Kho và đối chiếu sổ doanh thu Google Sheets.'
  );
  const [calStartLocal, setCalStartLocal] = useState<string>(() => defaultTomorrowIsoLocal());
  const [calDuration, setCalDuration] = useState<number>(45);
  const [calAttendee, setCalAttendee] = useState('');
  const [lastCreatedEvent, setLastCreatedEvent] = useState<WorkspaceCalendarEvent | null>(null);

  // Explicit Confirmation Modal state (Mandatory before Google Sheets / Calendar writes)
  const [pendingAction, setPendingAction] = useState<PendingWorkspaceAction | null>(null);
  const [confirmRunning, setConfirmRunning] = useState(false);

  // Tech Radar states
  const [scanningRadar, setScanningRadar] = useState(false);
  const [savingRadarCfg, setSavingRadarCfg] = useState(false);
  const [adoptingId, setAdoptingId] = useState<string | null>(null);

  // Industry Preset + Pre-Flight QA + Zero-Data-Loss D1 Backup/Restore states
  const [applyingPresetId, setApplyingPresetId] = useState<string | null>(null);
  const [qaUrlInput, setQaUrlInput] = useState('https://ytuongkh.duyvo.win');
  const [runningQa, setRunningQa] = useState(false);
  const [qaReport, setQaReport] = useState<PreflightQaReport | null>(null);
  const [copiedQaReport, setCopiedQaReport] = useState(false);
  const [backingUpD1, setBackingUpD1] = useState(false);
  const [restoringD1, setRestoringD1] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchArchitectOverview(lang);
      setBlueprint(data.blueprint);
      setInventory(data.inventory);
      setOrders(data.orders);
      setRadarSettings(data.radarSettings);
      setInsights(data.insights);
      setDnaMarkdown(data.dnaMarkdown);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to load Architect Studio data.'
            : 'Không thể tải dữ liệu Studio Kiến trúc.'
      );
    } finally {
      setLoading(false);
    }
  }, [lang, isEn]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const taxSummary = useMemo(
    () => computeVnTaxSummary(orders, inventory, taxRegime, taxSector),
    [orders, inventory, taxRegime, taxSector]
  );

  const lowStockCount = useMemo(
    () => inventory.filter((item) => item.stockQty <= item.minStockQty).length,
    [inventory]
  );

  const cartSummary = useMemo(() => {
    const byId = new Map(inventory.map((i) => [i.id, i]));
    let subtotal = 0;
    let vat = 0;
    const detailed = cartLines
      .map((line) => {
        const item = byId.get(line.itemId);
        if (!item) return null;
        const lineSub = item.unitPriceVnd * line.qty;
        const lineVat = Math.round((lineSub * item.vatRatePct) / 100);
        subtotal += lineSub;
        vat += lineVat;
        return { item, qty: line.qty, lineSub, lineVat };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    return { detailed, subtotal, vat, total: subtotal + vat };
  }, [cartLines, inventory]);

  // =========================================================================
  // BLUEPRINT HANDLERS (DRAG-AND-DROP + SAVE TO D1)
  // =========================================================================

  const handleMoveMenu = (fromIdx: number, toIdx: number) => {
    if (!blueprint) return;
    const reordered = reorderList<ArchitectMenuItem>(blueprint.menuItems, fromIdx, toIdx).map(
      (item, idx) => ({ ...item, priority: idx + 1 })
    );
    setBlueprint({ ...blueprint, menuItems: reordered });
  };

  const handleToggleMenuVisible = (menuId: string) => {
    if (!blueprint) return;
    setBlueprint({
      ...blueprint,
      menuItems: blueprint.menuItems.map((m) =>
        m.id === menuId ? { ...m, visible: !m.visible } : m
      ),
    });
  };

  const handleMoveModule = (fromIdx: number, toIdx: number) => {
    if (!blueprint) return;
    const reordered = reorderList<ArchitectModuleToggle>(blueprint.modules, fromIdx, toIdx).map(
      (mod, idx) => ({ ...mod, priority: idx + 1 })
    );
    setBlueprint({ ...blueprint, modules: reordered });
  };

  const handleToggleModule = (moduleId: ArchitectModuleToggle['id']) => {
    if (!blueprint) return;
    setBlueprint({
      ...blueprint,
      modules: blueprint.modules.map((m) =>
        m.id === moduleId ? { ...m, enabled: !m.enabled } : m
      ),
    });
  };

  const handleSaveBlueprint = async () => {
    if (!blueprint) return;
    setSavingBlueprint(true);
    try {
      const res = await saveArchitectBlueprint(blueprint, lang);
      setBlueprint(res.blueprint);
      setDnaMarkdown(res.dnaMarkdown);
      onNotify(
        isEn
          ? 'Saved Clean Architecture blueprint & synced DNA to RPD generator.'
          : 'Đã lưu Cấu hình Clean Architecture vào Cloudflare D1 & đồng bộ vào trình xuất RPD.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi lưu cấu hình.');
    } finally {
      setSavingBlueprint(false);
    }
  };

  const handleCopyDna = async () => {
    if (!dnaMarkdown) return;
    try {
      await navigator.clipboard.writeText(dnaMarkdown);
      setCopiedDna(true);
      window.setTimeout(() => setCopiedDna(false), 2000);
      onNotify(isEn ? 'Copied Architecture DNA Markdown.' : 'Đã sao chép Bộ DNA Kiến trúc.');
    } catch {
      onNotify(isEn ? 'Could not access clipboard.' : 'Trình duyệt không cho phép sao chép tự động.');
    }
  };

  // =========================================================================
  // POS & INVENTORY HANDLERS (0-TOKEN SERVER D1)
  // =========================================================================

  const handleAddToCart = (itemId: string) => {
    setCartLines((prev) => {
      const found = prev.find((l) => l.itemId === itemId);
      if (found) {
        return prev.map((l) => (l.itemId === itemId ? { ...l, qty: l.qty + 1 } : l));
      }
      return [...prev, { itemId, qty: 1 }];
    });
  };

  const handleUpdateCartQty = (itemId: string, delta: number) => {
    setCartLines((prev) =>
      prev
        .map((l) => (l.itemId === itemId ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0)
    );
  };

  const handleSubmitPosOrder = async () => {
    if (cartLines.length === 0) return;
    setPosSubmitting(true);
    try {
      const res = await createPosOrder({
        customerName: posCustomerName.trim() || 'Khách lẻ',
        customerTaxCode: posCustomerTaxCode.trim(),
        paymentMethod: posPaymentMethod,
        einvoiceStatus: 'issued_tt78',
        lines: cartLines,
      });
      setInventory(res.inventory);
      setOrders(res.orders);
      setCartLines([]);
      setPosCustomerName('');
      setPosCustomerTaxCode('');
      onNotify(
        isEn
          ? `Issued POS order ${res.order.orderCode} & deducted stock atomically.`
          : `Đã lập đơn POS ${res.order.orderCode} (HĐ TT78) và tự động trừ kho trên D1.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi lập đơn POS.');
    } finally {
      setPosSubmitting(false);
    }
  };

  const handleQuickRestock = async (item: PosInventoryItem, addQty: number) => {
    try {
      const res = await upsertPosInventoryItem({
        ...item,
        stockQty: item.stockQty + addQty,
      });
      setInventory(res.inventory);
      onNotify(
        isEn
          ? `Restocked +${addQty} ${item.sku}.`
          : `Đã nhập kho thêm +${addQty} ${item.unit} cho mã ${item.sku}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi cập nhật kho.');
    }
  };

  const handleCreateSku = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.name.trim()) return;
    setSavingSku(true);
    try {
      const res = await upsertPosInventoryItem(newSku);
      setInventory(res.inventory);
      setShowNewSkuForm(false);
      setNewSku({
        sku: '',
        name: '',
        category: 'Dịch vụ / Sản phẩm',
        unit: 'gói',
        unitPriceVnd: 1500000,
        costPriceVnd: 500000,
        stockQty: 20,
        minStockQty: 5,
        vatRatePct: 8,
      });
      onNotify(
        isEn ? `Added SKU ${res.item.sku}.` : `Đã thêm mã hàng ${res.item.sku} vào kho D1.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi thêm SKU.');
    } finally {
      setSavingSku(false);
    }
  };

  // =========================================================================
  // REAL GOOGLE WORKSPACE HANDLERS (IN-MEMORY TOKEN + MANDATORY CONFIRM MODAL)
  // =========================================================================

  const handleConnectWorkspace = async () => {
    setConnectingWorkspace(true);
    try {
      const { accessToken } = await connectGoogleWorkspace();
      setWorkspaceToken(accessToken);
      setWorkspaceConnectedAt(getWorkspaceConnectedAt());
      onNotify(
        isEn
          ? 'Connected Google Sheets & Calendar (in-memory session).'
          : 'Đã kết nối Google Sheets & Google Calendar thành công (lưu token trong RAM phiên hiện tại).'
      );
      void handleLoadCalendarEvents(accessToken);
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Google Workspace connection cancelled.'
            : 'Chưa hoàn tất kết nối Google Workspace.'
      );
    } finally {
      setConnectingWorkspace(false);
    }
  };

  const handleDisconnectWorkspace = () => {
    clearWorkspaceAccessToken();
    setWorkspaceToken(null);
    setWorkspaceConnectedAt(null);
    setCalendarEvents([]);
    onNotify(
      isEn ? 'Cleared Google Workspace session token from memory.' : 'Đã ngắt phiên Google Workspace khỏi bộ nhớ.'
    );
  };

  const handleLoadCalendarEvents = async (tokenOverride?: string) => {
    const token = tokenOverride || workspaceToken || getWorkspaceAccessToken();
    if (!token) return;
    setLoadingCalendar(true);
    try {
      const events = await listUpcomingCalendarEvents(token);
      setCalendarEvents(events);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi đọc Google Calendar.');
    } finally {
      setLoadingCalendar(false);
    }
  };

  const requestExportToSheets = () => {
    const token = workspaceToken || getWorkspaceAccessToken();
    if (!token) {
      setSubTab('workspace');
      onNotify(
        isEn
          ? 'Please connect Google Workspace first before exporting to Sheets.'
          : 'Vui lòng bấm "Kết nối Google Workspace" trước khi xuất sang Google Sheets.'
      );
      return;
    }

    const title = sheetTitle.trim() || `So_Doanh_Thu_Thue_VN_${new Date().toISOString().slice(0, 10)}`;
    setPendingAction({
      type: 'export_sheets',
      title: isEn
        ? 'Confirm Export to Google Sheets'
        : 'Xác nhận xuất dữ liệu sang Google Sheets',
      description: isEn
        ? 'This action will create a new spreadsheet in your Google account with 3 sheets containing live POS orders, SKU inventory, and Vietnam Tax summary.'
        : 'Hành động này sẽ tạo một bảng tính Google Sheets mới trong tài khoản Google của bạn gồm 3 trang tính (DoanhThu_POS, TonKho_SKU, KhaiBaoThue_VN).',
      details: [
        { label: isEn ? 'Spreadsheet Title' : 'Tên bảng tính mới', value: title },
        {
          label: isEn ? 'Orders / SKUs Included' : 'Số bản ghi đồng bộ',
          value: `${orders.length} đơn hàng · ${inventory.length} mã SKU`,
        },
        {
          label: isEn ? 'Gross Revenue / Est. Tax' : 'Doanh thu / Tổng thuế ước tính',
          value: `${formatVnd(taxSummary.grossRevenueVnd)} / ${formatVnd(taxSummary.totalTaxPayableVnd)}`,
        },
        {
          label: isEn ? 'Tax Regime' : 'Chế độ kê khai',
          value: taxSummary.filingFormCode,
        },
      ],
      onConfirm: async () => {
        const result = await exportLedgerToGoogleSheets(token, {
          spreadsheetTitle: title,
          orders,
          inventory,
          taxSummary,
        });
        setLastCreatedSheet(result);
        onNotify(
          isEn
            ? `Created live Google Sheet "${result.title}".`
            : `Đã xuất thành công bảng tính Google Sheets "${result.title}".`
        );
      },
    });
  };

  const requestCreateCalendarEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const token = workspaceToken || getWorkspaceAccessToken();
    if (!token) {
      onNotify(
        isEn
          ? 'Please connect Google Workspace first.'
          : 'Vui lòng kết nối Google Workspace trước khi tạo lịch hẹn.'
      );
      return;
    }
    if (!calSummary.trim() || !calStartLocal) return;

    const startDate = new Date(calStartLocal);
    setPendingAction({
      type: 'create_calendar',
      title: isEn
        ? 'Confirm New Google Calendar Event'
        : 'Xác nhận tạo lịch hẹn trên Google Calendar',
      description: isEn
        ? 'This will add a real event to your primary Google Calendar.'
        : 'Thao tác này sẽ ghi trực tiếp một sự kiện mới vào Google Calendar chính của bạn.',
      details: [
        { label: isEn ? 'Event Title' : 'Tiêu đề sự kiện', value: calSummary.trim() },
        {
          label: isEn ? 'Start Time' : 'Thời gian bắt đầu',
          value: startDate.toLocaleString(isEn ? 'en-US' : 'vi-VN'),
        },
        {
          label: isEn ? 'Duration' : 'Thời lượng',
          value: `${calDuration} ${isEn ? 'minutes' : 'phút'}`,
        },
        ...(calAttendee.trim()
          ? [{ label: isEn ? 'Attendee Email' : 'Khách mời', value: calAttendee.trim() }]
          : []),
      ],
      onConfirm: async () => {
        const created = await createGoogleCalendarEvent(token, {
          summary: calSummary.trim(),
          description: calDescription.trim(),
          startIso: startDate.toISOString(),
          durationMinutes: calDuration,
          attendeeEmail: calAttendee.trim() || undefined,
        });
        setLastCreatedEvent(created);
        await handleLoadCalendarEvents(token);
        onNotify(
          isEn
            ? `Created Google Calendar event "${created.summary}".`
            : `Đã tạo lịch hẹn "${created.summary}" trên Google Calendar.`
        );
      },
    });
  };

  const executePendingWorkspaceAction = async () => {
    if (!pendingAction) return;
    setConfirmRunning(true);
    try {
      await pendingAction.onConfirm();
      setPendingAction(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Google Workspace error.');
    } finally {
      setConfirmRunning(false);
    }
  };

  // =========================================================================
  // IDLE TECH RADAR HANDLERS
  // =========================================================================

  const handleRunRadarScan = async (forceAiIfSpare: boolean) => {
    setScanningRadar(true);
    try {
      const res = await triggerTechRadarScan({ forceAiIfSpare, lang });
      setRadarSettings(res.settings);
      setInsights(res.insights);
      setDnaMarkdown(res.dnaMarkdown);
      onNotify(
        isEn
          ? `Radar scanned ${res.scannedCount} official items (${res.modeUsed}, ${res.tokensConsumed} AI tokens).`
          : `Tech Radar đã quét ${res.scannedCount} bản tin chính thức (${
              res.aiSynthesizedCount > 0
                ? `+${res.aiSynthesizedCount} đề xuất AI, tốn ${res.tokensConsumed} token`
                : '0 token AI — chế độ tiết kiệm'
            }).`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi chạy Tech Radar.');
    } finally {
      setScanningRadar(false);
    }
  };

  const handleToggleAdoptInsight = async (insight: TechRadarInsight) => {
    setAdoptingId(insight.id);
    try {
      const res = await toggleTechRadarAdopt(insight.id, !insight.adoptedInDna, lang);
      setInsights(res.insights);
      setDnaMarkdown(res.dnaMarkdown);
      onNotify(
        !insight.adoptedInDna
          ? isEn
            ? `Adopted "${insight.title}" into Demo Architecture DNA.`
            : `Đã nạp "${insight.title}" vào Bộ DNA Thiết kế Demo.`
          : isEn
            ? `Removed "${insight.title}" from Demo DNA.`
            : `Đã gỡ "${insight.title}" khỏi Bộ DNA Thiết kế Demo.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi cập nhật DNA.');
    } finally {
      setAdoptingId(null);
    }
  };

  const handleSaveRadarSettings = async () => {
    if (!radarSettings) return;
    setSavingRadarCfg(true);
    try {
      const res = await saveTechRadarSettings(radarSettings);
      setRadarSettings(res.settings);
      onNotify(
        isEn
          ? 'Saved Idle Tech Radar token budget policy.'
          : 'Đã lưu chính sách quét ngầm & ngưỡng dự phòng token AI.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi lưu cài đặt Tech Radar.');
    } finally {
      setSavingRadarCfg(false);
    }
  };

  // =========================================================================
  // 1-CLICK INDUSTRY PRESETS + PRE-FLIGHT QA + D1 BACKUP/RESTORE HANDLERS
  // =========================================================================

  const handleApplyIndustryPreset = async (
    preset: IndustryBlueprintPreset,
    seedSkus: boolean
  ) => {
    setApplyingPresetId(preset.id);
    try {
      const nextBlueprint: ArchitectBlueprintConfig = {
        ...preset.blueprint,
        updatedAt: new Date().toISOString(),
      };
      const saved = await saveArchitectBlueprint(nextBlueprint, lang);
      setBlueprint(saved.blueprint);
      setDnaMarkdown(saved.dnaMarkdown);
      setTaxRegime(preset.defaultTaxRegime);
      setTaxSector(preset.defaultTaxSector);

      if (seedSkus) {
        let latestInventory = inventory;
        for (const skuItem of preset.starterSkus) {
          const res = await upsertPosInventoryItem(skuItem);
          latestInventory = res.inventory;
        }
        setInventory(latestInventory);
      }

      onNotify(
        isEn
          ? `Applied "${preset.nameEn}" blueprint${seedSkus ? ' & starter SKUs' : ''} to Cloudflare D1.`
          : `Đã nạp gói ngành "${preset.nameVi}"${seedSkus ? ' kèm SKU mẫu' : ''} vào D1 & đồng bộ Bộ DNA RPD.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi áp dụng gói ngành mẫu.');
    } finally {
      setApplyingPresetId(null);
    }
  };

  const handleRunPreflightQa = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!qaUrlInput.trim()) return;
    setRunningQa(true);
    try {
      const res = await runPreflightDemoQaAtEdge(qaUrlInput.trim());
      setQaReport(res.report);
      onNotify(
        isEn
          ? `Pre-Flight QA complete: ${res.report.totalScore}/100 (Grade ${res.report.grade}).`
          : `Kiểm định bản Demo hoàn tất: ${res.report.totalScore}/100 (Hạng ${res.report.grade}) — 0 token AI.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể kiểm định URL này.');
    } finally {
      setRunningQa(false);
    }
  };

  const handleCopyQaZalo = async () => {
    if (!qaReport) return;
    try {
      await navigator.clipboard.writeText(qaReport.zaloSummaryVi);
      setCopiedQaReport(true);
      window.setTimeout(() => setCopiedQaReport(false), 2000);
      onNotify(
        isEn
          ? 'Copied Pre-Flight QA certificate for client.'
          : 'Đã sao chép Phiếu điểm Kiểm định Demo gửi Zalo cho khách.'
      );
    } catch {
      onNotify(isEn ? 'Could not copy report.' : 'Không thể truy cập clipboard.');
    }
  };

  const handleDownloadD1Backup = async () => {
    setBackingUpD1(true);
    try {
      const res = await fetchArchitectD1Backup();
      const json = JSON.stringify(res.snapshot, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cloudflare-d1-architect-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setLastBackupAt(res.snapshot.exportedAt);
      onNotify(
        isEn
          ? 'Downloaded complete Cloudflare D1 JSON backup snapshot.'
          : 'Đã tải về file Sao lưu toàn bộ dữ liệu Cloudflare D1 (.json).'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi sao lưu D1.');
    } finally {
      setBackingUpD1(false);
    }
  };

  const handleRestoreD1File = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoringD1(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<ArchitectD1Snapshot>;
      if (!parsed || typeof parsed !== 'object' || (!parsed.blueprint && !parsed.inventory && !parsed.orders)) {
        throw new Error('File JSON không đúng định dạng Snapshot của Architect Studio.');
      }
      const res = await restoreArchitectD1Backup(parsed, lang);
      setBlueprint(res.blueprint);
      setInventory(res.inventory);
      setOrders(res.orders);
      setRadarSettings(res.radarSettings);
      setInsights(res.insights);
      setDnaMarkdown(res.dnaMarkdown);
      onNotify(
        isEn
          ? `Restored D1 snapshot (${res.stats.restoredInventory} SKUs, ${res.stats.restoredOrders} orders, ${res.stats.restoredInsights} radar insights).`
          : `Đã khôi phục D1 thành công (${res.stats.restoredInventory} mã kho, ${res.stats.restoredOrders} đơn POS, ${res.stats.restoredInsights} tin Tech Radar).`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi khôi phục file sao lưu.');
    } finally {
      setRestoringD1(false);
    }
  };

  // =========================================================================
  // LOADING / ERROR STATES
  // =========================================================================

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-slate-200/80 bg-white py-20">
        <div className="flex items-center gap-2.5 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-[#0B192C]" />
          <span>{isEn ? 'Loading Clean Architecture Studio...' : 'Đang tải Studio Kiến trúc & Dữ liệu D1...'}</span>
        </div>
      </div>
    );
  }

  if (errorMsg || !blueprint || !radarSettings) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
        <p className="text-sm font-semibold text-[#C8102E]">
          {errorMsg || (isEn ? 'Unable to load Architect Studio.' : 'Không thể khởi tạo Studio Kiến trúc.')}
        </p>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{isEn ? 'Retry' : 'Tải lại'}</span>
        </button>
      </div>
    );
  }

  const sparePct = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        ((radarSettings.dailyTokenLimit - radarSettings.dailyTokensUsed) /
          Math.max(1, radarSettings.dailyTokenLimit)) *
          100
      )
    )
  );
  const adoptedCount = insights.filter((i) => i.adoptedInDna).length;

  return (
    <div className="space-y-6 min-w-0">
      {/* Top Studio Header & Sub-Navigation */}
      <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-200/80 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#C8102E]">
              CLEAN ARCHITECTURE · CLOUDFLARE + GOOGLE ZERO-COST MAX
            </p>
            <h1 className="mt-1 font-display text-lg font-extrabold tracking-tight text-[#0B192C] sm:text-xl">
              {isEn
                ? 'Architecture Studio, Modular POS/VN Tax & Idle Tech Radar'
                : 'Studio Kiến trúc Clean Architecture, POS/Thuế VN & Tech Radar Tự học'}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 max-w-3xl">
              {isEn
                ? 'Server-first 0-token workflows on Cloudflare Workers/D1/KV/R2, drag-and-drop UserFlow & Menu priorities, live Google Sheets/Calendar sync, and spare-token tech self-learning.'
                : 'Ưu tiên xử lý bằng Code Server (0 token) trên hạ tầng miễn phí Cloudflare Workers/D1/KV/R2, kéo-thả Menu chuẩn UserFlow/DataFlow, đồng bộ trực tiếp Google Sheets/Calendar và tự học công nghệ mới khi rảnh.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyDna()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
            >
              {copiedDna ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedDna ? (isEn ? 'Copied DNA' : 'Đã sao chép DNA') : (isEn ? 'Copy Demo DNA' : 'Sao chép DNA RPD')}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C] hover:text-[#0B192C] whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{isEn ? 'Refresh' : 'Đồng bộ D1'}</span>
            </button>
          </div>
        </div>

        {/* Hairline Sub-Tab Switcher (Overflow-Safe Horizontal Scroll on Mobile) */}
        <div className="flex items-center gap-1 overflow-x-auto bg-[#FAFBFD] px-4 py-2">
          {(
            [
              {
                id: 'blueprint',
                icon: Layers,
                label: isEn ? '01 · Clean Architecture & Menu DnD' : '01 · Kiến trúc & Kéo-thả Menu',
              },
              {
                id: 'pos_tax',
                icon: Receipt,
                label: isEn
                  ? `02 · POS, Inventory & VN Tax (${orders.length})`
                  : `02 · POS, Kho & Thuế VN (${orders.length})`,
              },
              {
                id: 'workspace',
                icon: FileSpreadsheet,
                label: isEn
                  ? `03 · Google Sheets & Calendar`
                  : `03 · Google Sheets & Calendar`,
              },
              {
                id: 'radar',
                icon: Radar,
                label: isEn
                  ? `04 · Idle Tech Radar (${adoptedCount} DNA)`
                  : `04 · Tech Radar Tự học (${adoptedCount} DNA)`,
              },
              {
                id: 'qa_backup',
                icon: ShieldCheck,
                label: isEn
                  ? '05 · Pre-Flight QA & D1 Backup'
                  : '05 · Kiểm định Demo & Sao lưu D1',
              },
            ] as Array<{ id: StudioSubTab; icon: typeof Layers; label: string }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:bg-white hover:text-[#0B192C]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: CLEAN ARCHITECTURE + CLOUDFLARE/GOOGLE STACK + MENU DND    */}
      {/* ===================================================================== */}
      {subTab === 'blueprint' && (
        <div className="space-y-6">
          {/* 1-Click Industry Blueprint Presets Strip */}
          <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
            <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#C8102E]" />
                <h2 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn
                    ? '1-Click Industry Blueprint Presets (Menu + Clean Architecture + Starter SKUs)'
                    : 'Kho Gói Ngành Mẫu 1-Click (Nạp nhanh Kiến trúc + Menu UserFlow + Thuế & Kho)'}
                </h2>
              </div>
              <span className="font-mono text-[11px] text-slate-400">0-TOKEN INSTANT SWITCH</span>
            </div>
            <div className="grid grid-cols-1 divide-y divide-slate-200/70 sm:grid-cols-2 xl:grid-cols-4 sm:divide-y-0 sm:divide-x">
              {INDUSTRY_BLUEPRINT_PRESETS.map((preset) => {
                const isApplying = applyingPresetId === preset.id;
                return (
                  <div key={preset.id} className="flex flex-col justify-between p-4 space-y-3">
                    <div>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C8102E]">
                        {preset.code} PRESET
                      </span>
                      <p className="mt-1 font-display text-xs font-extrabold text-[#0B192C]">
                        {isEn ? preset.nameEn : preset.nameVi}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                        {isEn ? preset.taglineEn : preset.taglineVi}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        disabled={Boolean(applyingPresetId)}
                        onClick={() => void handleApplyIndustryPreset(preset, false)}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C] disabled:opacity-50"
                      >
                        {isApplying ? '...' : isEn ? 'Apply Layout' : 'Nạp Kiến trúc'}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(applyingPresetId)}
                        onClick={() => void handleApplyIndustryPreset(preset, true)}
                        className="flex-1 rounded-lg bg-[#0B192C] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#132845] disabled:opacity-50"
                      >
                        {isApplying ? '...' : isEn ? '+ Starter SKUs' : '+ Nạp cả SKU'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Collapsible 4-Layer Clean Architecture + Cloudflare/Google Free Stack */}
          <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <Cloud className="h-4 w-4 text-[#0B192C] shrink-0" />
                <h2 className="font-display text-sm font-bold text-[#0B192C] truncate">
                  {isEn
                    ? 'Cloudflare Free-Tier Max & Google Stack + 4-Layer Clean Architecture'
                    : 'Hạ tầng Miễn phí Tối đa (Cloudflare + Google) & 4 Tầng Clean Architecture'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStackSectionOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#0B192C] shrink-0"
              >
                <span>{stackSectionOpen ? (isEn ? 'Collapse' : 'Thu gọn') : (isEn ? 'Expand' : 'Mở rộng')}</span>
                {stackSectionOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </div>

            {stackSectionOpen && (
              <div className="p-5 space-y-5">
                {/* 4 Clean Architecture Layers */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    {
                      num: 'L1',
                      title: 'Domain Layer',
                      sub: isEn
                        ? 'Pure VN Tax rules, POS totals, Lead scoring — 0 external deps, 0 AI tokens.'
                        : 'Luật tính Thuế VN, POS, chấm điểm hồ sơ — Thuần TypeScript, 0 phụ thuộc, 0 token.',
                    },
                    {
                      num: 'L2',
                      title: 'Application Layer',
                      sub: isEn
                        ? 'Use-cases: Checkout, Inventory deduction, Batch compilation, RPD Builder.'
                        : 'Nghiệp vụ: Lập đơn trừ kho, gom đợt góp ý, biên dịch RPD Master Spec.',
                    },
                    {
                      num: 'L3',
                      title: 'Infrastructure Layer',
                      sub: isEn
                        ? 'Cloudflare Workers + D1 SQLite + KV Cache + R2 + Google OAuth/Sheets/Calendar.'
                        : 'Cloudflare Workers + D1 SQLite + KV Cache + R2 + Google OAuth/Sheets/Calendar.',
                    },
                    {
                      num: 'L4',
                      title: 'Presentation Layer',
                      sub: isEn
                        ? 'Responsive React UI, zero overlap, collapsible panels, DnD menu priorities.'
                        : 'Giao diện React full-responsive, không chồng lấn, thu gọn-mở rộng, kéo-thả Menu.',
                    },
                  ].map((layer) => (
                    <div
                      key={layer.num}
                      className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3.5"
                    >
                      <p className="font-mono text-[11px] font-bold text-[#C8102E]">{layer.num}</p>
                      <p className="mt-1 font-display text-sm font-bold text-[#0B192C]">
                        {layer.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{layer.sub}</p>
                    </div>
                  ))}
                </div>

                {/* Cloudflare & Google Toggles */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-lg border border-slate-200/80 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                        Cloudflare Free-Tier Max
                      </p>
                      <input
                        type="text"
                        value={blueprint.cloudflareStack.customDomain}
                        onChange={(e) =>
                          setBlueprint({
                            ...blueprint,
                            cloudflareStack: {
                              ...blueprint.cloudflareStack,
                              customDomain: e.target.value,
                            },
                          })
                        }
                        placeholder="duyvo.win"
                        aria-label="Cloudflare Custom Domain"
                        className="w-40 rounded border border-slate-200 bg-[#FAFBFD] px-2.5 py-1 font-mono text-xs text-[#0B192C]"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(
                        [
                          ['workers', 'Cloudflare Workers (Edge Compute)'],
                          ['d1Sqlite', 'Cloudflare D1 (SQLite Database)'],
                          ['kvCache', 'Cloudflare KV (Edge Read Cache)'],
                          ['r2Storage', 'Cloudflare R2 (0-Egress Media)'],
                          ['turnstile', 'Cloudflare Turnstile Anti-Bot'],
                          ['earlyHintsBrotli', 'Early Hints + Brotli + HTTP/3'],
                          ['strictCspHeaders', 'Strict CSP + HSTS Security'],
                        ] as const
                      ).map(([key, label]) => (
                        <label
                          key={key}
                          className="flex items-center gap-2 rounded border border-slate-200/70 bg-[#FAFBFD] px-2.5 py-2 text-xs text-[#0B192C] cursor-pointer hover:border-slate-300"
                        >
                          <input
                            type="checkbox"
                            checked={blueprint.cloudflareStack[key]}
                            onChange={(e) =>
                              setBlueprint({
                                ...blueprint,
                                cloudflareStack: {
                                  ...blueprint.cloudflareStack,
                                  [key]: e.target.checked,
                                },
                              })
                            }
                            className="h-3.5 w-3.5 accent-[#0B192C]"
                          />
                          <span className="truncate">{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200/80 p-4 space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                      Google Identity & Workspace + Token Policy
                    </p>
                    <div className="space-y-2">
                      {(
                        [
                          ['gmailAuth', 'Google Sign-In via Gmail (Zero Password Maintenance)'],
                          ['googleSheetsSync', 'Google Sheets Live Sync (POS, Kho & Thuế VN)'],
                          ['googleCalendarSync', 'Google Calendar Auto-Booking (Lịch duyệt Demo & Hạn thuế)'],
                        ] as const
                      ).map(([key, label]) => (
                        <label
                          key={key}
                          className="flex items-center gap-2 rounded border border-slate-200/70 bg-[#FAFBFD] px-3 py-2 text-xs text-[#0B192C] cursor-pointer hover:border-slate-300"
                        >
                          <input
                            type="checkbox"
                            checked={blueprint.googleStack[key]}
                            onChange={(e) =>
                              setBlueprint({
                                ...blueprint,
                                googleStack: {
                                  ...blueprint.googleStack,
                                  [key]: e.target.checked,
                                },
                              })
                            }
                            className="h-3.5 w-3.5 accent-[#0B192C]"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                    <div className="pt-1">
                      <label className="block text-[11px] font-semibold text-slate-500">
                        {isEn ? 'AI Execution Policy' : 'Chính sách dùng AI vs Code Server'}
                      </label>
                      <select
                        value={blueprint.googleStack.geminiPolicy}
                        onChange={(e) =>
                          setBlueprint({
                            ...blueprint,
                            googleStack: {
                              ...blueprint.googleStack,
                              geminiPolicy:
                                e.target.value === 'balanced_spare_budget'
                                  ? 'balanced_spare_budget'
                                  : 'server_first_0_token',
                            },
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0B192C]"
                      >
                        <option value="server_first_0_token">
                          {isEn
                            ? 'Server-First 0-Token (Max Cost Saving — AI only on explicit trigger)'
                            : 'Ưu tiên Code Server 0-Token (Tiết kiệm tối đa — chỉ gọi AI khi bấm)'}
                        </option>
                        <option value="balanced_spare_budget">
                          {isEn
                            ? 'Balanced + Idle Spare Token Synthesis (Auto-upgrade when spare quota)'
                            : 'Cân bằng + AI chạy ngầm khi dư hạn mức Token (Khuyên dùng)'}
                        </option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Drag-and-Drop Priority Studio: Menu UserFlow/DataFlow + Modular Clean Architecture */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* LEFT: Drag-and-Drop Menu Priority aligned with UserFlow & DataFlow */}
            <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
              <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3.5">
                <h2 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn
                    ? 'Drag & Drop Navigation Priority (UserFlow → DataFlow)'
                    : 'Kéo-Thả Sắp Xếp Ưu Tiên Menu (Chuẩn UserFlow → DataFlow)'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {isEn
                    ? 'Drag handles (or use ↑/↓ on mobile) to reorder menu priority. Saved directly into D1 & Demo RPD.'
                    : 'Kéo thả thanh nắm (hoặc dùng nút ↑/↓ trên điện thoại) để sắp xếp thứ tự ưu tiên Menu cho bản Demo.'}
                </p>
              </div>

              <div className="divide-y divide-slate-200/70">
                {blueprint.menuItems.map((item, idx) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDragMenuIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragMenuIdx !== null) {
                        handleMoveMenu(dragMenuIdx, idx);
                        setDragMenuIdx(null);
                      }
                    }}
                    onDragEnd={() => setDragMenuIdx(null)}
                    className={`flex items-start gap-3 p-3.5 transition-colors ${
                      dragMenuIdx === idx ? 'bg-slate-100/80' : 'hover:bg-[#FAFBFD]'
                    } ${!item.visible ? 'opacity-55' : ''}`}
                  >
                    <div
                      className="mt-0.5 cursor-grab text-slate-400 hover:text-[#0B192C] shrink-0"
                      title={isEn ? 'Drag to reorder' : 'Kéo để đổi thứ tự'}
                    >
                      <GripVertical className="h-4 w-4" />
                    </div>

                    <span className="mt-0.5 w-6 font-mono text-xs font-bold text-[#C8102E] tabular-nums shrink-0">
                      #{idx + 1}
                    </span>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-xs font-bold text-[#0B192C]">
                          {isEn ? item.labelEn : item.labelVi}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">{item.path}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600">
                        <span className="font-semibold text-[#0B192C]">UserFlow:</span>{' '}
                        {item.userFlowStep}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 truncate">
                        DataFlow → {item.dataFlowTarget}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveMenu(idx, idx - 1)}
                        aria-label="Move up"
                        className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === blueprint.menuItems.length - 1}
                        onClick={() => handleMoveMenu(idx, idx + 1)}
                        aria-label="Move down"
                        className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleMenuVisible(item.id)}
                        aria-label={item.visible ? 'Hide item' : 'Show item'}
                        className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C]"
                      >
                        {item.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* RIGHT: Drag-and-Drop Modular Clean Architecture Plug-ins */}
            <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
              <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3.5">
                <h2 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn
                    ? 'Modular Clean Architecture Plug-ins (Drag Priority)'
                    : 'Các Module Mở Rộng Cắm-Rút (Kéo-Thả Ưu Tiên Triển Khai)'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {isEn
                    ? 'Enable/disable & prioritize CMS, E-Commerce, POS, VN Tax, Workspace, and Server-First AI.'
                    : 'Bật/tắt & xếp thứ tự ưu tiên cho CMS, TMĐT, POS/Kho, Khai báo Thuế VN, Google Workspace.'}
                </p>
              </div>

              <div className="divide-y divide-slate-200/70">
                {blueprint.modules.map((mod, idx) => (
                  <div
                    key={mod.id}
                    draggable
                    onDragStart={() => setDragModuleIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragModuleIdx !== null) {
                        handleMoveModule(dragModuleIdx, idx);
                        setDragModuleIdx(null);
                      }
                    }}
                    onDragEnd={() => setDragModuleIdx(null)}
                    className={`flex items-start gap-3 p-3.5 transition-colors ${
                      dragModuleIdx === idx ? 'bg-slate-100/80' : 'hover:bg-[#FAFBFD]'
                    } ${!mod.enabled ? 'opacity-55' : ''}`}
                  >
                    <div className="mt-0.5 cursor-grab text-slate-400 hover:text-[#0B192C] shrink-0">
                      <GripVertical className="h-4 w-4" />
                    </div>

                    <input
                      type="checkbox"
                      checked={mod.enabled}
                      onChange={() => handleToggleModule(mod.id)}
                      aria-label={isEn ? mod.nameEn : mod.nameVi}
                      className="mt-1 h-4 w-4 accent-[#0B192C] shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono text-[11px] font-bold text-[#C8102E] tabular-nums">
                          #{idx + 1}
                        </span>
                        <span className="text-xs font-bold text-[#0B192C]">
                          {isEn ? mod.nameEn : mod.nameVi}
                        </span>
                        <span className="font-mono text-[10px] uppercase text-slate-400">
                          {mod.layer} · {mod.cloudflareBinding}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {isEn ? mod.descriptionEn : mod.descriptionVi}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveModule(idx, idx - 1)}
                        aria-label="Move module up"
                        className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === blueprint.modules.length - 1}
                        onClick={() => handleMoveModule(idx, idx + 1)}
                        aria-label="Move module down"
                        className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Save Bar + Live DNA Markdown Preview */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#0B192C]">
                  {isEn
                    ? 'Auto-Inject into AI Studio RPD Master Spec'
                    : 'Tự động tiêm Bộ DNA Kiến trúc vào mọi file RPD xuất cho AI Studio'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {isEn
                    ? `Last saved: ${new Date(blueprint.updatedAt).toLocaleString('en-US')}`
                    : `Cập nhật gần nhất: ${new Date(blueprint.updatedAt).toLocaleString('vi-VN')}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDnaPreview((v) => !v)}
                  className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                >
                  {showDnaPreview
                    ? isEn
                      ? 'Hide DNA Markdown'
                      : 'Ẩn xem trước DNA'
                    : isEn
                      ? 'Preview DNA Markdown'
                      : 'Xem trước Bộ DNA RPD'}
                </button>
                <button
                  type="button"
                  disabled={savingBlueprint}
                  onClick={() => void handleSaveBlueprint()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60"
                >
                  {savingBlueprint ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>{isEn ? 'Save Architecture to D1' : 'Lưu Cấu hình vào Cloudflare D1'}</span>
                </button>
              </div>
            </div>

            {showDnaPreview && (
              <pre className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-[#FAFBFD] p-4 font-mono text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap">
                {dnaMarkdown}
              </pre>
            )}
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: MODULAR POS, INVENTORY & VIETNAM TAX (0-TOKEN SERVER CODE) */}
      {/* ===================================================================== */}
      {subTab === 'pos_tax' && (
        <div className="space-y-6">
          {/* Top KPI Strip */}
          <div className="grid grid-cols-1 divide-y divide-slate-200/80 rounded-xl border border-slate-200/80 bg-white sm:grid-cols-2 lg:grid-cols-4 sm:divide-y-0 sm:divide-x">
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-500">
                {isEn ? 'Gross Revenue (Taxable)' : 'Tổng Doanh thu tính thuế'}
              </p>
              <p className="mt-1 font-display text-lg font-extrabold text-[#0B192C] tabular-nums">
                {formatVnd(taxSummary.grossRevenueVnd)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {taxSummary.orderCount} {isEn ? 'POS orders on D1' : 'đơn hàng trên D1'}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-500">
                {isEn ? 'VAT Payable (GTGT)' : 'Thuế GTGT dự kiến phải nộp'}
              </p>
              <p className="mt-1 font-display text-lg font-extrabold text-[#0B192C] tabular-nums">
                {formatVnd(taxSummary.vatPayableVnd)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {isEn ? 'Rate:' : 'Thuế suất:'} {taxSummary.vatRateAppliedPct}%
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-500">
                {taxRegime === 'household_business'
                  ? isEn
                    ? 'PIT Payable (TNCN)'
                    : 'Thuế TNCN (Hộ KD TT40)'
                  : isEn
                    ? 'CIT Estimate (TNDN 20%)'
                    : 'Thuế TNDN tạm tính (20%)'}
              </p>
              <p className="mt-1 font-display text-lg font-extrabold text-[#C8102E] tabular-nums">
                {formatVnd(taxSummary.incomeTaxPayableVnd)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {isEn ? 'Total Tax:' : 'Tổng thuế:'} {formatVnd(taxSummary.totalTaxPayableVnd)}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-500">
                {isEn ? 'Est. Net Profit & Stock Alerts' : 'Lợi nhuận ròng & Cảnh báo kho'}
              </p>
              <p className="mt-1 font-display text-lg font-extrabold text-emerald-700 tabular-nums">
                {formatVnd(taxSummary.netProfitEstimateVnd)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {lowStockCount > 0 ? (
                  <span className="font-semibold text-[#C8102E]">
                    {lowStockCount} {isEn ? 'low-stock SKU(s)' : 'mã hàng sắp hết tồn kho'}
                  </span>
                ) : (
                  <span>{isEn ? 'All SKUs healthy' : 'Tồn kho ổn định'}</span>
                )}
              </p>
            </div>
          </div>

          {/* Vietnam Tax Configuration & Export Bar (0-Token Deterministic) */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 space-y-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 flex-1">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {isEn ? 'Vietnam Tax Regime' : 'Chế độ Khai báo Thuế Việt Nam'}
                  </label>
                  <select
                    value={taxRegime}
                    onChange={(e) => setTaxRegime(e.target.value as VnTaxRegime)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs font-semibold text-[#0B192C]"
                  >
                    <option value="household_business">
                      Hộ kinh doanh — Kê khai trực tiếp (Mẫu 01/CNKD · TT40/2021)
                    </option>
                    <option value="enterprise_deduction">
                      Doanh nghiệp — Phương pháp khấu trừ (01/GTGT · HĐĐT TT78/NĐ123)
                    </option>
                  </select>
                </div>

                {taxRegime === 'household_business' && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {isEn ? 'Business Sector (Circular 40 Rates)' : 'Ngành nghề tính thuế (Phụ lục I TT40)'}
                    </label>
                    <select
                      value={taxSector}
                      onChange={(e) => setTaxSector(e.target.value as VnTaxSector)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs font-semibold text-[#0B192C]"
                    >
                      <option value="retail_goods">Phân phối, cung cấp hàng hóa (1% GTGT + 0.5% TNCN)</option>
                      <option value="manufacturing_fnb">Sản xuất, vận tải, F&B có hàng hóa (3% GTGT + 1.5% TNCN)</option>
                      <option value="services_construction">Dịch vụ, tư vấn, phần mềm (5% GTGT + 2% TNCN)</option>
                      <option value="other_business">Hoạt động kinh doanh khác (2% GTGT + 1% TNCN)</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    downloadVnTaxCsv(orders, taxSummary);
                    onNotify(
                      isEn
                        ? 'Downloaded VN Tax & Revenue CSV.'
                        : 'Đã tải file CSV Sổ doanh thu & Khai báo thuế VN (chuẩn font Excel).'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Download Tax CSV' : 'Xuất CSV Thuế VN'}</span>
                </button>

                <button
                  type="button"
                  onClick={requestExportToSheets}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132845] whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Export Live Google Sheets' : 'Xuất trực tiếp Google Sheets'}</span>
                </button>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 border-t border-slate-100 pt-3">
              <strong className="text-[#0B192C]">{taxSummary.filingFormCode}:</strong>{' '}
              {isEn ? taxSummary.complianceNoteEn : taxSummary.complianceNoteVi}
            </p>
          </section>

          {/* POS Quick Checkout + Inventory Ledger */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* POS Quick Sale (5 cols) */}
            <section className="xl:col-span-5 rounded-xl border border-slate-200/80 bg-white overflow-hidden">
              <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-[#C8102E]" />
                  <h2 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn ? 'POS Quick Checkout (Atomic D1 Stock)' : 'Bán Hàng POS Nhanh (Trừ Kho Nguyên Tử D1)'}
                  </h2>
                </div>
              </div>

              <div className="p-4 space-y-4">
                {/* Quick SKU Picker */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {inventory.slice(0, 6).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={item.stockQty <= 0}
                      onClick={() => handleAddToCart(item.id)}
                      className="flex flex-col items-start rounded-lg border border-slate-200 bg-[#FAFBFD] p-2.5 text-left hover:border-[#0B192C] disabled:opacity-40 transition-colors"
                    >
                      <span className="font-mono text-[10px] text-slate-400">{item.sku}</span>
                      <span className="text-xs font-bold text-[#0B192C] line-clamp-1">{item.name}</span>
                      <div className="mt-1 flex w-full items-center justify-between text-[11px] tabular-nums">
                        <span className="font-semibold text-[#C8102E]">{formatVnd(item.unitPriceVnd)}</span>
                        <span className="text-slate-500">
                          {isEn ? 'Stock:' : 'Tồn:'} {item.stockQty}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Cart Items */}
                <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3 space-y-2">
                  {cartSummary.detailed.length === 0 ? (
                    <p className="py-2 text-center text-xs text-slate-500">
                      {isEn
                        ? 'Tap any SKU above to add to POS order.'
                        : 'Bấm chọn sản phẩm phía trên để lên đơn POS nhanh.'}
                    </p>
                  ) : (
                    cartSummary.detailed.map(({ item, qty, lineSub }) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#0B192C] truncate">{item.name}</p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {formatVnd(lineSub)} (VAT {item.vatRatePct}%)
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQty(item.id, -1)}
                            className="h-6 w-6 rounded border border-slate-300 bg-white font-bold text-[#0B192C]"
                          >
                            -
                          </button>
                          <span className="w-6 text-center font-mono font-bold tabular-nums">{qty}</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQty(item.id, 1)}
                            className="h-6 w-6 rounded border border-slate-300 bg-white font-bold text-[#0B192C]"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQty(item.id, -qty)}
                            aria-label="Remove"
                            className="ml-1 text-slate-400 hover:text-[#C8102E]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Customer & Payment Fields */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    value={posCustomerName}
                    onChange={(e) => setPosCustomerName(e.target.value)}
                    placeholder={isEn ? 'Customer name (Walk-in)' : 'Tên khách hàng (mặc định Khách lẻ)'}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#0B192C]"
                  />
                  <input
                    type="text"
                    value={posCustomerTaxCode}
                    onChange={(e) => setPosCustomerTaxCode(e.target.value)}
                    placeholder={isEn ? 'Tax ID / MST (optional)' : 'Mã số thuế xuất HĐĐT (tuỳ chọn)'}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-[#0B192C]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  {(
                    [
                      ['vietqr', 'VietQR 0%'],
                      ['cash', isEn ? 'Cash' : 'Tiền mặt'],
                      ['card', isEn ? 'Card' : 'Thẻ / POS'],
                    ] as const
                  ).map(([pm, label]) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPosPaymentMethod(pm)}
                      className={`flex-1 rounded-lg border py-1.5 text-xs font-semibold transition-colors ${
                        posPaymentMethod === pm
                          ? 'border-[#0B192C] bg-[#0B192C] text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Totals + Checkout Button */}
                <div className="border-t border-slate-200/80 pt-3 space-y-1 text-xs tabular-nums">
                  <div className="flex justify-between text-slate-600">
                    <span>{isEn ? 'Subtotal' : 'Tạm tính'}</span>
                    <span>{formatVnd(cartSummary.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>{isEn ? 'Output VAT' : 'Thuế GTGT (TT78)'}</span>
                    <span>{formatVnd(cartSummary.vat)}</span>
                  </div>
                  <div className="flex justify-between font-display text-sm font-extrabold text-[#0B192C] pt-1">
                    <span>{isEn ? 'Total Payable' : 'Tổng thanh toán'}</span>
                    <span className="text-[#C8102E]">{formatVnd(cartSummary.total)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={posSubmitting || cartLines.length === 0}
                  onClick={() => void handleSubmitPosOrder()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#C8102E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#A50D26] disabled:opacity-50"
                >
                  {posSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {isEn
                      ? 'Confirm POS Sale & Issue TT78 Record'
                      : 'Chốt đơn POS, Trừ kho & Ghi Sổ Hóa đơn TT78'}
                  </span>
                </button>
              </div>
            </section>

            {/* Inventory & Recent POS Orders (7 cols) */}
            <div className="xl:col-span-7 space-y-6">
              {/* Inventory SKU Table */}
              <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3">
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-[#0B192C]" />
                    <h2 className="font-display text-sm font-bold text-[#0B192C]">
                      {isEn ? 'Inventory Ledger (Cloudflare D1)' : 'Quản Lý Tồn Kho SKU (Cloudflare D1)'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewSkuForm((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isEn ? 'New SKU' : 'Thêm mã hàng'}</span>
                  </button>
                </div>

                {showNewSkuForm && (
                  <form
                    onSubmit={(e) => void handleCreateSku(e)}
                    className="grid grid-cols-1 gap-2.5 border-b border-slate-200 bg-[#FAFBFD] p-4 sm:grid-cols-3"
                  >
                    <input
                      type="text"
                      value={newSku.sku}
                      onChange={(e) => setNewSku({ ...newSku, sku: e.target.value })}
                      placeholder="Mã SKU (vd: CF-PRO-01)"
                      className="rounded border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={newSku.name}
                      onChange={(e) => setNewSku({ ...newSku, name: e.target.value })}
                      placeholder={isEn ? 'Product / Service Name *' : 'Tên sản phẩm / dịch vụ *'}
                      className="sm:col-span-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newSku.unitPriceVnd}
                      onChange={(e) => setNewSku({ ...newSku, unitPriceVnd: Number(e.target.value) })}
                      placeholder="Giá bán (VND)"
                      className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newSku.stockQty}
                      onChange={(e) => setNewSku({ ...newSku, stockQty: Number(e.target.value) })}
                      placeholder="Tồn đầu kỳ"
                      className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                    />
                    <button
                      type="submit"
                      disabled={savingSku}
                      className="rounded bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132845]"
                    >
                      {savingSku ? '...' : isEn ? 'Save SKU' : 'Lưu vào kho'}
                    </button>
                  </form>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-[#FAFBFD] text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">SKU / Tên</th>
                        <th className="px-3 py-2.5 font-semibold text-right">Giá bán</th>
                        <th className="px-3 py-2.5 font-semibold text-right">VAT</th>
                        <th className="px-3 py-2.5 font-semibold text-right">Tồn kho</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Nhập nhanh</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {inventory.map((item) => {
                        const isLow = item.stockQty <= item.minStockQty;
                        return (
                          <tr key={item.id} className="hover:bg-[#FAFBFD]">
                            <td className="px-4 py-2.5">
                              <p className="font-semibold text-[#0B192C]">{item.name}</p>
                              <p className="font-mono text-[10px] text-slate-400">
                                {item.sku} · {item.category}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold text-[#0B192C]">
                              {formatVnd(item.unitPriceVnd)}
                            </td>
                            <td className="px-3 py-2.5 text-right text-slate-500">{item.vatRatePct}%</td>
                            <td
                              className={`px-3 py-2.5 text-right font-bold ${
                                isLow ? 'text-[#C8102E]' : 'text-emerald-700'
                              }`}
                            >
                              {item.stockQty} {item.unit}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => void handleQuickRestock(item, 10)}
                                className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
                              >
                                +10
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Recent POS Revenue & E-Invoice Ledger */}
              <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
                <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3">
                  <h2 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn ? 'Recent POS Orders & TT78 Ledger' : 'Sổ Doanh Thu & Hóa Đơn TT78 Gần Nhất'}
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-[#FAFBFD] text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Mã đơn</th>
                        <th className="px-3 py-2.5 font-semibold">Khách hàng</th>
                        <th className="px-3 py-2.5 font-semibold">Thanh toán</th>
                        <th className="px-3 py-2.5 font-semibold text-right">VAT</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Tổng thu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {orders.slice(0, 8).map((ord) => (
                        <tr key={ord.id} className="hover:bg-[#FAFBFD]">
                          <td className="px-4 py-2.5 font-mono font-semibold text-[#0B192C]">
                            {ord.orderCode}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-[#0B192C]">{ord.customerName}</p>
                            {ord.customerTaxCode && (
                              <p className="font-mono text-[10px] text-slate-400">
                                MST: {ord.customerTaxCode}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-mono uppercase text-[11px] text-slate-600">
                            {ord.paymentMethod}
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-500">
                            {formatVnd(ord.vatAmountVnd)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-bold text-[#0B192C]">
                            {formatVnd(ord.totalVnd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: REAL GOOGLE WORKSPACE (SHEETS & CALENDAR LIVE OAUTH)       */}
      {/* ===================================================================== */}
      {subTab === 'workspace' && (
        <div className="space-y-6">
          {/* Official Google Sign-In / Workspace Connection Card */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                <h2 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn
                    ? 'Live Google Workspace OAuth (Sheets + Calendar)'
                    : 'Kết nối Trực tiếp Google Workspace (Sheets + Calendar)'}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 max-w-2xl">
                {workspaceToken
                  ? isEn
                    ? `Active in-memory OAuth session (connected ${workspaceConnectedAt ? new Date(workspaceConnectedAt).toLocaleTimeString('en-US') : 'just now'}). Token is never written to localStorage and requires confirmation before every write.`
                    : `Đã kết nối Google Sheets & Calendar (phiên RAM lúc ${workspaceConnectedAt ? new Date(workspaceConnectedAt).toLocaleTimeString('vi-VN') : 'vừa xong'}). Token chỉ giữ trong bộ nhớ tạm và luôn hỏi xác nhận trước khi ghi dữ liệu.`
                  : isEn
                    ? 'Authorize Google Sheets and Google Calendar via your Gmail account to export POS/Tax ledgers and book Demo Review events directly.'
                    : 'Cấp quyền trực tiếp qua tài khoản Gmail để xuất Sổ doanh thu/Thuế VN sang Google Sheets thật và đặt lịch duyệt Demo/hạn kê khai thuế trên Google Calendar.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {/* Official Google-styled button */}
              <button
                type="button"
                disabled={connectingWorkspace}
                onClick={() => void handleConnectWorkspace()}
                className="inline-flex items-center gap-2.5 rounded-lg border border-[#747775] bg-white px-4 py-2 text-xs font-semibold text-[#1f1f1f] shadow-xs hover:bg-[#f8f9fa] disabled:opacity-60 whitespace-nowrap"
              >
                {connectingWorkspace ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#4285F4]" />
                ) : (
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                )}
                <span>
                  {workspaceToken
                    ? isEn
                      ? 'Reconnect Google Workspace'
                      : 'Làm mới phiên Google Workspace'
                    : isEn
                      ? 'Connect Google Sheets & Calendar'
                      : 'Kết nối Google Sheets & Calendar'}
                </span>
              </button>

              {workspaceToken && (
                <button
                  type="button"
                  onClick={handleDisconnectWorkspace}
                  className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs font-semibold text-slate-600 hover:border-[#C8102E] hover:text-[#C8102E]"
                >
                  {isEn ? 'Clear Token' : 'Ngắt phiên'}
                </button>
              )}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Live Google Sheets Export Card */}
            <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
              <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                  <h3 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn ? 'Google Sheets — Live Ledger & Tax Workbook' : 'Google Sheets — Xuất Sổ Bán Hàng, Kho & Thuế VN'}
                  </h3>
                </div>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {isEn ? 'New Spreadsheet Title' : 'Tên tệp Google Sheets sẽ tạo'}
                  </label>
                  <input
                    type="text"
                    value={sheetTitle}
                    onChange={(e) => setSheetTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs font-medium text-[#0B192C]"
                  />
                </div>

                <div className="rounded-lg border border-slate-200/70 bg-[#FAFBFD] p-3.5 text-xs space-y-1 tabular-nums">
                  <p className="font-semibold text-[#0B192C]">
                    {isEn ? '3 Structured Sheets Included:' : 'Tự động tạo 3 trang tính chuẩn kế toán:'}
                  </p>
                  <p className="text-slate-600">
                    1. <span className="font-mono">DoanhThu_POS</span> — {orders.length} đơn hàng · {formatVnd(taxSummary.grossRevenueVnd)}
                  </p>
                  <p className="text-slate-600">
                    2. <span className="font-mono">TonKho_SKU</span> — {inventory.length} mã hàng tồn kho thực tế
                  </p>
                  <p className="text-slate-600">
                    3. <span className="font-mono">KhaiBaoThue_VN</span> — {taxSummary.filingFormCode} ({formatVnd(taxSummary.totalTaxPayableVnd)})
                  </p>
                </div>

                <button
                  type="button"
                  onClick={requestExportToSheets}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#132845]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Review & Export to Google Sheets' : 'Xác nhận & Xuất sang Google Sheets'}</span>
                </button>

                {lastCreatedSheet && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs space-y-1.5">
                    <p className="font-bold text-emerald-900">
                      {isEn ? 'Exported successfully!' : 'Đã xuất thành công bảng tính thật!'}
                    </p>
                    <p className="text-emerald-800">{lastCreatedSheet.title}</p>
                    <a
                      href={lastCreatedSheet.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#0B192C] underline"
                    >
                      <span>{isEn ? 'Open in Google Sheets' : 'Mở ngay trên Google Sheets'}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            </section>

            {/* Live Google Calendar Sync Card */}
            <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#C8102E]" />
                  <h3 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn ? 'Google Calendar — Demo & Tax Reminders' : 'Google Calendar — Đặt Lịch Duyệt Demo & Hạn Thuế'}
                  </h3>
                </div>
                {workspaceToken && (
                  <button
                    type="button"
                    disabled={loadingCalendar}
                    onClick={() => void handleLoadCalendarEvents()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#0B192C]"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingCalendar ? 'animate-spin' : ''}`} />
                    <span>{isEn ? 'Reload' : 'Tải lịch'}</span>
                  </button>
                )}
              </div>

              <div className="p-5 space-y-4">
                <form onSubmit={requestCreateCalendarEvent} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {isEn ? 'Event Summary' : 'Tiêu đề sự kiện'}
                    </label>
                    <input
                      type="text"
                      required
                      value={calSummary}
                      onChange={(e) => setCalSummary(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs text-[#0B192C]"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {isEn ? 'Date & Time' : 'Ngày & Giờ'}
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={calStartLocal}
                        onChange={(e) => setCalStartLocal(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs text-[#0B192C]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {isEn ? 'Duration (min)' : 'Thời lượng (phút)'}
                      </label>
                      <select
                        value={calDuration}
                        onChange={(e) => setCalDuration(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs text-[#0B192C]"
                      >
                        <option value={30}>30 phút</option>
                        <option value={45}>45 phút</option>
                        <option value={60}>60 phút</option>
                        <option value={90}>90 phút</option>
                      </select>
                    </div>
                  </div>

                  <input
                    type="email"
                    value={calAttendee}
                    onChange={(e) => setCalAttendee(e.target.value)}
                    placeholder={isEn ? 'Client email to invite (optional)' : 'Email khách hàng tham gia (tuỳ chọn)'}
                    className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs text-[#0B192C]"
                  />

                  <textarea
                    rows={2}
                    value={calDescription}
                    onChange={(e) => setCalDescription(e.target.value)}
                    placeholder={isEn ? 'Agenda notes...' : 'Nội dung cuộc họp / ghi chú triển khai...'}
                    className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs text-[#0B192C]"
                  />

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#C8102E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#A50D26]"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Review & Add to Google Calendar' : 'Xác nhận & Tạo lịch Google Calendar'}</span>
                  </button>
                </form>

                {lastCreatedEvent && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs space-y-1">
                    <p className="font-bold text-emerald-900">{lastCreatedEvent.summary}</p>
                    {lastCreatedEvent.htmlLink && (
                      <a
                        href={lastCreatedEvent.htmlLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#0B192C] underline"
                      >
                        <span>{isEn ? 'View on Google Calendar' : 'Mở sự kiện trên Google Calendar'}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                )}

                {calendarEvents.length > 0 && (
                  <div className="border-t border-slate-200/80 pt-3 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {isEn ? 'Upcoming Events (Primary Calendar)' : 'Lịch sắp tới trên Google Calendar'}
                    </p>
                    <div className="divide-y divide-slate-100">
                      {calendarEvents.slice(0, 5).map((ev) => (
                        <div key={ev.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0B192C] truncate">{ev.summary || '(Không tiêu đề)'}</p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {ev.start?.dateTime
                                ? new Date(ev.start.dateTime).toLocaleString(isEn ? 'en-US' : 'vi-VN')
                                : ev.start?.date || ''}
                            </p>
                          </div>
                          {ev.htmlLink && (
                            <a
                              href={ev.htmlLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-slate-400 hover:text-[#0B192C] shrink-0"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 4: AUTONOMOUS IDLE TECH RADAR (0-TOKEN RSS + SPARE AI GUARD)  */}
      {/* ===================================================================== */}
      {subTab === 'radar' && (
        <div className="space-y-6">
          {/* Spare Token Guard & Scan Trigger */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 space-y-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-[#C8102E]" />
                  <h2 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn
                      ? 'Server-First Tech Radar (0-Token RSS + Idle Spare-Token AI Guard)'
                      : 'Tech Radar Tự Học Ngầm (Code Server 0-Token + AI Khi Dư Hạn Mức)'}
                  </h2>
                </div>
                <p className="text-xs text-slate-600 max-w-2xl">
                  {isEn
                    ? 'Cron scans official Cloudflare & Google feeds at 0 AI tokens. Lightweight Gemini Flash-Lite synthesis runs ONLY when remaining daily quota exceeds your reserve threshold.'
                    : 'Cron tự động quét RSS chính thức từ Cloudflare & Google Web.dev tốn 0 token AI. Chỉ kích hoạt Gemini Flash-Lite siêu nhẹ để tổng hợp đề xuất nâng cấp khi hạn mức token dư vượt ngưỡng an toàn.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={scanningRadar}
                  onClick={() => void handleRunRadarScan(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] disabled:opacity-60 whitespace-nowrap"
                >
                  {scanningRadar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radar className="h-3.5 w-3.5" />}
                  <span>{isEn ? 'Scan RSS (0-Token)' : 'Quét RSS (0-Token)'}</span>
                </button>

                <button
                  type="button"
                  disabled={scanningRadar}
                  onClick={() => void handleRunRadarScan(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60 whitespace-nowrap"
                >
                  {scanningRadar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  <span>{isEn ? 'Scan + Idle AI Synthesis' : 'Quét + Tổng hợp AI (nếu dư token)'}</span>
                </button>
              </div>
            </div>

            {/* Budget Controls */}
            <div className="grid grid-cols-1 gap-4 border-t border-slate-200/80 pt-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200/70 bg-[#FAFBFD] p-3">
                <p className="text-[11px] text-slate-500">{isEn ? 'Spare Daily Quota' : 'Hạn mức Token dư hôm nay'}</p>
                <p className="mt-1 font-display text-lg font-extrabold text-[#0B192C] tabular-nums">
                  {sparePct}%
                </p>
                <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {VND_FORMATTER.format(radarSettings.dailyTokensUsed)} /{' '}
                  {VND_FORMATTER.format(radarSettings.dailyTokenLimit)} tokens
                </p>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600">
                  {isEn ? 'Daily Token Cap' : 'Trần Token AI / ngày'}
                </label>
                <input
                  type="number"
                  min={10000}
                  step={10000}
                  value={radarSettings.dailyTokenLimit}
                  onChange={(e) =>
                    setRadarSettings({
                      ...radarSettings,
                      dailyTokenLimit: Math.max(10000, Number(e.target.value) || 120000),
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600">
                  {isEn ? 'Min Spare Reserve (%)' : 'Ngưỡng dự phòng tối thiểu (%)'}
                </label>
                <input
                  type="number"
                  min={5}
                  max={90}
                  value={radarSettings.idleReserveThresholdPct}
                  onChange={(e) =>
                    setRadarSettings({
                      ...radarSettings,
                      idleReserveThresholdPct: Math.max(5, Math.min(90, Number(e.target.value) || 30)),
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs tabular-nums"
                />
              </div>

              <div className="flex flex-col justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-[#0B192C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={radarSettings.autoScanEnabled}
                    onChange={(e) =>
                      setRadarSettings({ ...radarSettings, autoScanEnabled: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#0B192C]"
                  />
                  <span>{isEn ? 'Cron Auto-Scan' : 'Chạy ngầm theo Cron'}</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-[#0B192C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={radarSettings.allowAiSynthesisWhenSpare}
                    onChange={(e) =>
                      setRadarSettings({
                        ...radarSettings,
                        allowAiSynthesisWhenSpare: e.target.checked,
                      })
                    }
                    className="h-3.5 w-3.5 accent-[#0B192C]"
                  />
                  <span>{isEn ? 'Allow AI When Spare' : 'Bật AI khi dư hạn mức'}</span>
                </label>
                <button
                  type="button"
                  disabled={savingRadarCfg}
                  onClick={() => void handleSaveRadarSettings()}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                >
                  {savingRadarCfg ? '...' : isEn ? 'Save Policy' : 'Lưu chính sách'}
                </button>
              </div>
            </div>
          </section>

          {/* Discovered & Curated Insights */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {insights.map((ins) => (
              <article
                key={ins.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-5 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-semibold uppercase tracking-wider text-slate-500">
                      {ins.sourceName} ·{' '}
                      {ins.originMode === 'ai_idle_synthesis'
                        ? 'AI IDLE SYNTHESIS'
                        : '0-TOKEN SERVER RSS'}
                    </span>
                    <span className="font-mono font-bold text-[#C8102E] tabular-nums">
                      IMPACT {ins.impactScore}/100
                    </span>
                  </div>

                  <h3 className="font-display text-sm font-bold text-[#0B192C] leading-snug">
                    {ins.title}
                  </h3>

                  <p className="text-xs leading-relaxed text-slate-600">
                    {isEn ? ins.summaryEn : ins.summaryVi}
                  </p>

                  <div className="rounded-lg border border-slate-200/70 bg-[#FAFBFD] p-3 text-xs text-[#0B192C]">
                    <p className="font-semibold text-[11px] uppercase tracking-wider text-slate-500">
                      {isEn ? 'Actionable Demo Upgrade' : 'Đề xuất áp dụng vào bản Demo'}
                    </p>
                    <p className="mt-1 leading-relaxed">
                      {isEn ? ins.actionableProposalEn : ins.actionableProposalVi}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <a
                    href={ins.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#0B192C]"
                  >
                    <span>{isEn ? 'Official Docs' : 'Nguồn chính thức'}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>

                  <button
                    type="button"
                    disabled={adoptingId === ins.id}
                    onClick={() => void handleToggleAdoptInsight(ins)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      ins.adoptedInDna
                        ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-[#0B192C] text-white hover:bg-[#132845]'
                    }`}
                  >
                    {adoptingId === ins.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : ins.adoptedInDna ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {ins.adoptedInDna
                        ? isEn
                          ? 'Active in Demo DNA'
                          : 'Đã nạp vào DNA Demo'
                        : isEn
                          ? 'Adopt into Demo DNA'
                          : 'Nạp vào Bộ DNA Demo'}
                    </span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 5: 0-TOKEN PRE-FLIGHT DEMO QA & ZERO-DATA-LOSS D1 BACKUP      */}
      {/* ===================================================================== */}
      {subTab === 'qa_backup' && (
        <div className="space-y-6">
          {/* Pre-Flight Demo QA Scanner (0-Token Server-Side Audit) */}
          <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
            <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[#C8102E]" />
                <h2 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn
                    ? '0-Token Pre-Flight Demo QA, SEO & Security Scorecard'
                    : 'Trạm Kiểm Định Sức Khỏe Bản Demo Trước Khi Gửi Khách (0-Token Server)'}
                </h2>
              </div>
              <span className="font-mono text-[11px] text-slate-400">SSRF-PROTECTED · HTTPS ONLY</span>
            </div>

            <div className="p-5 space-y-5">
              <form
                onSubmit={(e) => void handleRunPreflightQa(e)}
                className="flex flex-col gap-2.5 sm:flex-row"
              >
                <input
                  type="url"
                  required
                  value={qaUrlInput}
                  onChange={(e) => setQaUrlInput(e.target.value)}
                  placeholder="https://ten-du-an.duyvo.win"
                  className="flex-1 rounded-lg border border-slate-300 bg-[#FAFBFD] px-3.5 py-2.5 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={runningQa}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B192C] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60 whitespace-nowrap"
                >
                  {runningQa ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  <span>{isEn ? 'Run Pre-Flight QA (0-Token)' : 'Chạy Kiểm Định 100 Điểm'}</span>
                </button>
              </form>

              {qaReport && (
                <div className="space-y-4 border-t border-slate-200/80 pt-5">
                  <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex h-16 w-16 flex-col items-center justify-center rounded-xl border border-slate-300 bg-white shrink-0">
                        <span className="font-display text-xl font-extrabold text-[#0B192C] tabular-nums leading-none">
                          {qaReport.totalScore}
                        </span>
                        <span className="mt-0.5 font-mono text-[10px] font-bold text-[#C8102E]">
                          HẠNG {qaReport.grade}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-[#0B192C] truncate">
                          {qaReport.pageTitle || qaReport.url}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                          HTTP {qaReport.httpStatus} · TTFB {qaReport.ttfbMs} ms ·{' '}
                          {qaReport.isCloudflareEdge ? 'Cloudflare Edge Active' : 'Origin Direct'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyQaZalo()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap shrink-0"
                    >
                      {copiedQaReport ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedQaReport
                          ? isEn
                            ? 'Copied Report'
                            : 'Đã chép Phiếu điểm'
                          : isEn
                            ? 'Copy Client QA Certificate'
                            : 'Sao chép Phiếu điểm gửi Zalo'}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {qaReport.checks.map((chk) => (
                      <div
                        key={chk.id}
                        className="flex items-start justify-between gap-3 rounded-lg border border-slate-200/80 bg-white p-3.5"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {chk.status === 'pass' ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600 shrink-0" />
                          ) : (
                            <TriangleAlert
                              className={`mt-0.5 h-4 w-4 shrink-0 ${
                                chk.status === 'warn' ? 'text-amber-600' : 'text-[#C8102E]'
                              }`}
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0B192C]">
                              {isEn ? chk.labelEn : chk.labelVi}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 break-words">
                              {isEn ? chk.detailEn : chk.detailVi}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#0B192C] tabular-nums shrink-0">
                          {chk.points}/{chk.maxPoints}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Zero-Data-Loss Cloudflare D1 Snapshot Backup & 1-Click Restore */}
          <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
            <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-[#0B192C]">
                {isEn
                  ? 'Zero-Data-Loss Cloudflare D1 Snapshot Backup & 1-Click Restore'
                  : 'Sao Lưu & Khôi Phục Toàn Bộ Dữ Liệu Cloudflare D1 (1-Click Snapshot)'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {isEn
                  ? 'Export Blueprint, DnD Menu, POS Inventory/Orders, and Tech Radar into 1 portable JSON file — restore anytime after resetting SQLite or migrating Workers.'
                  : 'Xuất trọn bộ Cấu hình Kiến trúc, Menu kéo-thả, Kho SKU, Đơn POS và Tech Radar thành 1 file JSON an toàn. Khôi phục tức thì bất cứ lúc nào khi reset SQLite hoặc chuyển Worker.'}
              </p>
            </div>

            <div className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 text-xs tabular-nums">
                <p className="font-semibold text-[#0B192C]">
                  {isEn ? 'Current Live D1 Records:' : 'Dữ liệu hiện hành trong Cloudflare D1:'}
                </p>
                <p className="text-slate-600">
                  {blueprint.modules.length} modules · {blueprint.menuItems.length} menu items ·{' '}
                  {inventory.length} SKU · {orders.length} đơn POS · {insights.length} tin Tech Radar
                </p>
                {lastBackupAt && (
                  <p className="font-mono text-[11px] text-emerald-700">
                    Sao lưu gần nhất: {new Date(lastBackupAt).toLocaleString(isEn ? 'en-US' : 'vi-VN')}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={backingUpD1}
                  onClick={() => void handleDownloadD1Backup()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60 whitespace-nowrap"
                >
                  {backingUpD1 ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <HardDriveDownload className="h-3.5 w-3.5" />
                  )}
                  <span>{isEn ? 'Download D1 Snapshot (.json)' : 'Tải file Sao lưu D1 (.json)'}</span>
                </button>

                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] cursor-pointer whitespace-nowrap">
                  {restoringD1 ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <HardDriveUpload className="h-3.5 w-3.5" />
                  )}
                  <span>{isEn ? 'Restore from Snapshot (.json)' : 'Khôi phục từ file JSON'}</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    disabled={restoringD1}
                    onChange={(e) => void handleRestoreD1File(e)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* EXPLICIT CONFIRMATION MODAL FOR GOOGLE SHEETS & CALENDAR MUTATIONS    */}
      {/* ===================================================================== */}
      {pendingAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="workspace-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#C8102E]">
                GOOGLE WORKSPACE WRITE CONFIRMATION
              </p>
              <h3
                id="workspace-confirm-title"
                className="mt-1 font-display text-base font-extrabold text-[#0B192C]"
              >
                {pendingAction.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {pendingAction.description}
              </p>
            </div>

            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-[#FAFBFD] px-3.5 py-1 text-xs">
              {pendingAction.details.map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-3 py-2">
                  <span className="text-slate-500 shrink-0">{row.label}</span>
                  <span className="text-right font-semibold text-[#0B192C] break-words">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={confirmRunning}
                onClick={() => setPendingAction(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
              >
                {isEn ? 'Cancel' : 'Hủy bỏ'}
              </button>
              <button
                type="button"
                disabled={confirmRunning}
                onClick={() => void executePendingWorkspaceAction()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60"
              >
                {confirmRunning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isEn ? 'Confirm & Execute' : 'Xác nhận thực hiện'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
