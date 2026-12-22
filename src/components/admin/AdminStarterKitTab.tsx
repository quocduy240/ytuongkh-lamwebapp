import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileArchive,
  Globe,
  Loader2,
  Plus,
  Power,
  RefreshCw,
  Save,
  Search,
  Settings2,
  Trash2,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  AVAILABLE_PACKAGING_MODULES,
  DEFAULT_STARTER_KIT_CONFIG,
  buildStarterKitZipFilename,
  computeStarterKitPriceVnd,
  type StarterKitAdminConfig,
  type StarterKitBindingsPreset,
  type StarterKitGuideLanguageMode,
  type StarterKitKpiSummary,
  type StarterKitOrderRecord,
  type StarterKitOrderStatus,
} from '../../types/starterKit';

interface AdminStarterKitTabProps {
  onNotify: (msg: string) => void;
}

interface EnvStatusFlags {
  stripeSecretConfigured: boolean;
  stripeWebhookConfigured: boolean;
  lemonsqueezyConfigured: boolean;
  paypalConfigured: boolean;
  vietqrConfigured: boolean;
}

const VND_FMT = new Intl.NumberFormat('vi-VN');

export function AdminStarterKitTab({ onNotify }: AdminStarterKitTabProps) {
  const { user, lang } = useAppContext();
  const isEn = lang === 'en';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewingZip, setPreviewingZip] = useState(false);
  const [config, setConfig] = useState<StarterKitAdminConfig>(() =>
    structuredClone(DEFAULT_STARTER_KIT_CONFIG)
  );
  const [envStatus, setEnvStatus] = useState<EnvStatusFlags | null>(null);
  const [orders, setOrders] = useState<StarterKitOrderRecord[]>([]);
  const [kpi, setKpi] = useState<StarterKitKpiSummary>({
    totalOrders: 0,
    paidOrders: 0,
    pendingOrders: 0,
    refundedOrExpiredOrders: 0,
    totalRevenueUsdCents: 0,
    totalRevenueVnd: 0,
    totalDownloads: 0,
  });
  const [statusFilter, setStatusFilter] = useState<StarterKitOrderStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actingOrderId, setActingOrderId] = useState<string | null>(null);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const token = user ? await user.getIdToken() : '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, [user]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (searchQuery.trim()) qs.set('q', searchQuery.trim());

      const [cfgResp, ordResp] = await Promise.all([
        fetch('/api/admin/starter-kit/config', { headers }),
        fetch(`/api/admin/starter-kit/orders?${qs.toString()}`, { headers }),
      ]);

      if (cfgResp.ok) {
        const cfgData = (await cfgResp.json()) as {
          config?: StarterKitAdminConfig;
          envStatus?: EnvStatusFlags;
        };
        if (cfgData.config) setConfig(cfgData.config);
        if (cfgData.envStatus) setEnvStatus(cfgData.envStatus);
      }
      if (ordResp.ok) {
        const ordData = (await ordResp.json()) as {
          orders?: StarterKitOrderRecord[];
          kpi?: StarterKitKpiSummary;
        };
        if (Array.isArray(ordData.orders)) setOrders(ordData.orders);
        if (ordData.kpi) setKpi(ordData.kpi);
      }
    } catch {
      onNotify(
        isEn
          ? 'Could not load Starter Kit Studio data.'
          : 'Không thể tải dữ liệu Starter Kit Studio.'
      );
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders, statusFilter, searchQuery, isEn, onNotify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveConfig = async (nextConfig: StarterKitAdminConfig = config) => {
    setSaving(true);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/admin/starter-kit/config', {
        method: 'PUT',
        headers,
        body: JSON.stringify(nextConfig),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        config?: StarterKitAdminConfig;
        error?: string;
      };
      if (!resp.ok || !data.ok) {
        onNotify(data.error || 'Lưu cấu hình Starter Kit thất bại.');
        return;
      }
      if (data.config) setConfig(data.config);
      onNotify(
        isEn
          ? 'Saved Starter Kit config & packaging rules to Cloudflare KV!'
          : 'Đã lưu cấu hình & quy tắc đóng gói Starter Kit lên Cloudflare KV!'
      );
    } catch {
      onNotify('Lỗi kết nối khi lưu cấu hình Starter Kit.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMasterSwitch = () => {
    const next = { ...config, enabled: !config.enabled };
    setConfig(next);
    void handleSaveConfig(next);
  };

  const handlePreviewZip = async () => {
    setPreviewingZip(true);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/admin/starter-kit/preview-zip', {
        method: 'POST',
        headers,
        body: JSON.stringify({ configOverride: config }),
      });
      if (!resp.ok) {
        onNotify('Không thể tạo file .zip mẫu.');
        return;
      }
      const blob = await resp.blob();
      const previewFilename = buildStarterKitZipFilename(config, {
        brandName: 'Nha Khoa An Tâm',
        industrySlug: 'nha-khoa',
        orderCode: 'KIT-PREVIEW',
        themeId: 'minimal_modern',
      });
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = previewFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
      onNotify(`Đã tải tệp .zip mẫu: ${previewFilename}`);
    } catch {
      onNotify('Lỗi tạo tệp .zip mẫu.');
    } finally {
      setPreviewingZip(false);
    }
  };

  const handleOrderAction = async (
    orderId: string,
    action: 'mark_paid' | 'add_downloads' | 'refund'
  ) => {
    setActingOrderId(orderId);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(`/api/admin/starter-kit/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ action, addDownloads: 3, extendDays: 7 }),
      });
      if (!resp.ok) {
        onNotify('Cập nhật đơn hàng thất bại.');
        return;
      }
      onNotify(
        action === 'mark_paid'
          ? 'Đã duyệt thanh toán & mở khóa link tải .zip cho khách!'
          : action === 'add_downloads'
            ? 'Đã cộng thêm +3 lượt tải & gia hạn +7 ngày.'
            : 'Đã đánh dấu hoàn tiền / khóa link tải.'
      );
      await loadAll();
    } finally {
      setActingOrderId(null);
    }
  };

  const toggleModule = (moduleId: string) => {
    const current = config.packagingRules.defaultIncludedModules;
    const exists = current.includes(moduleId);
    setConfig({
      ...config,
      packagingRules: {
        ...config.packagingRules,
        defaultIncludedModules: exists
          ? current.filter((m) => m !== moduleId)
          : [...current, moduleId],
      },
    });
  };

  const previewFilename = buildStarterKitZipFilename(config, {
    brandName: 'Nha Khoa An Tâm',
    industrySlug: 'nha-khoa',
    orderCode: 'KIT-A1B2C3',
    themeId: 'minimal_modern',
  });
  const computedVnd = computeStarterKitPriceVnd(config);

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        <span>{isEn ? 'Loading Starter Kit Studio...' : 'Đang tải Starter Kit Packaging Studio...'}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Master Kill Switch */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#C8102E]">
              Instant Starter Kit ($10 USD) · Admin Packaging Studio
            </p>
            <h2 className="mt-0.5 font-display text-xl font-extrabold text-[#0B192C]">
              {isEn
                ? 'Master Switch, Pure-Code Packaging Rules & Orders'
                : 'Công tắc Bật/Tắt, Quy tắc Đóng gói Code Thuần & Đơn hàng'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleMasterSwitch}
              disabled={saving}
              data-testid="admin-starter-kit-master-switch"
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold shadow-sm transition-colors ${
                config.enabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              <Power className="h-4 w-4" aria-hidden="true" />
              <span>
                {config.enabled
                  ? isEn
                    ? 'SELLING: ENABLED'
                    : 'ĐANG BẬT BÁN (LIVE)'
                  : isEn
                    ? 'SELLING: PAUSED'
                    : 'ĐANG TẠM TẮT (403)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handlePreviewZip()}
              disabled={previewingZip}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#0B192C] bg-white px-3.5 py-2 text-xs font-bold text-[#0B192C] hover:bg-slate-50"
            >
              {previewingZip ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isEn ? 'Test Sample .ZIP' : 'Tải thử .ZIP mẫu'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSaveConfig()}
              disabled={saving}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0B192C] px-4 py-2 text-xs font-bold text-white hover:bg-[#162C4A] disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isEn ? 'Save All Rules' : 'Lưu cấu hình'}</span>
            </button>
          </div>
        </div>

        {/* Route Visibility Toggles */}
        <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-slate-100 pt-3.5 text-xs text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={config.showOnDemoRoute}
              onChange={(e) => setConfig({ ...config, showOnDemoRoute: e.target.checked })}
              className="h-4 w-4 rounded accent-[#C8102E]"
            />
            <span>Hiển thị nút mua trên trang 30 Mẫu Demo (`/mau/:slug`)</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={config.showOnSketchRoute}
              onChange={(e) => setConfig({ ...config, showOnSketchRoute: e.target.checked })}
              className="h-4 w-4 rounded accent-[#C8102E]"
            />
            <span>Hiển thị nút mua trên Bản Phác Thảo (`/phac-thao/:token`)</span>
          </label>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Đơn đã thanh toán</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
            {kpi.paidOrders}
            <span className="ml-1.5 text-xs font-normal text-slate-400">/ {kpi.totalOrders}</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Doanh thu USD / VNĐ</p>
          <p className="mt-1 font-display text-xl font-extrabold text-[#0B192C] tabular-nums">
            ${(kpi.totalRevenueUsdCents / 100).toFixed(2)}
            {kpi.totalRevenueVnd > 0 && (
              <span className="block text-xs font-semibold text-[#C8102E]">
                + {VND_FMT.format(kpi.totalRevenueVnd)} đ
              </span>
            )}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Chờ thanh toán (Pending)</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-amber-600 tabular-nums">
            {kpi.pendingOrders}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Tổng lượt tải .ZIP</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#0B192C] tabular-nums">
            {kpi.totalDownloads}
          </p>
        </div>
      </section>

      {/* Pricing, Gateways & ZIP Naming */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="font-display text-base font-extrabold text-[#0B192C]">
            1. Giá bán, Giới hạn tải & Cổng thanh toán
          </h3>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Giá USD (Cents)</label>
              <input
                type="number"
                min={100}
                max={50000}
                step={100}
                value={config.priceUsdCents}
                onChange={(e) =>
                  setConfig({ ...config, priceUsdCents: Math.max(100, Number(e.target.value) || 1000) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                = ${(config.priceUsdCents / 100).toFixed(2)} USD (~{VND_FMT.format(computedVnd)} đ)
              </p>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Tỷ giá VNĐ / 1 USD</label>
              <input
                type="number"
                min={15000}
                max={50000}
                step={100}
                value={config.vndExchangeRate}
                onChange={(e) =>
                  setConfig({ ...config, vndExchangeRate: Math.max(15000, Number(e.target.value) || 25500) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Số lượt tải tối đa</label>
              <input
                type="number"
                min={1}
                max={50}
                value={config.maxDownloads}
                onChange={(e) =>
                  setConfig({ ...config, maxDownloads: Math.max(1, Number(e.target.value) || 5) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Hạn link tải (ngày)</label>
              <input
                type="number"
                min={1}
                max={90}
                value={config.linkExpiryDays}
                onChange={(e) =>
                  setConfig({ ...config, linkExpiryDays: Math.max(1, Number(e.target.value) || 7) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <p className="mb-2 text-xs font-bold text-slate-700">Cổng thanh toán kích hoạt:</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {(
                [
                  { id: 'stripe', label: 'Stripe (Cards/Apple/Google Pay)', ready: envStatus?.stripeSecretConfigured },
                  { id: 'vietqr', label: 'VietQR Napas 247 (VNĐ)', ready: envStatus?.vietqrConfigured ?? true },
                  { id: 'lemonsqueezy', label: 'Lemon Squeezy (MoR)', ready: envStatus?.lemonsqueezyConfigured },
                  { id: 'paypal', label: 'PayPal Checkout', ready: envStatus?.paypalConfigured },
                ] as const
              ).map((gw) => (
                <label
                  key={gw.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={config.gateways[gw.id]}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          gateways: { ...config.gateways, [gw.id]: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[#C8102E]"
                    />
                    <span className="truncate">{gw.label}</span>
                  </span>
                  <span
                    className={`shrink-0 text-[10px] font-bold ${
                      gw.ready ? 'text-emerald-700' : 'text-amber-600'
                    }`}
                  >
                    {gw.ready ? 'READY' : 'ENV?'}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={config.creditBackEnabled}
                onChange={(e) => setConfig({ ...config, creditBackEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#C8102E]"
              />
              <span>Bật mã hoàn 100% phí nâng cấp</span>
            </label>
            <input
              type="text"
              value={config.creditCodePrefix}
              onChange={(e) => setConfig({ ...config, creditCodePrefix: e.target.value })}
              placeholder="KIT10"
              className="rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
            />
          </div>
        </section>

        {/* Pure-Code Packaging Rules */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
            <h3 className="font-display text-base font-extrabold text-[#0B192C]">
              2. Quy tắc Đóng gói Code Thuần (Packaging Rules)
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Tiền tố tệp .ZIP</label>
              <input
                type="text"
                value={config.zipFilenamePrefix}
                onChange={(e) => setConfig({ ...config, zipFilenamePrefix: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Mẫu đặt tên .ZIP</label>
              <input
                type="text"
                value={config.zipNamingPattern}
                onChange={(e) => setConfig({ ...config, zipNamingPattern: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
          </div>
          <p className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-1.5 font-mono text-[11px] text-slate-600">
            <FileArchive className="h-3.5 w-3.5 text-[#C8102E] shrink-0" aria-hidden="true" />
            <span className="truncate">Preview: {previewFilename}</span>
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Cloudflare Preset</label>
              <select
                value={config.packagingRules.cfBindingsPreset}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    packagingRules: {
                      ...config.packagingRules,
                      cfBindingsPreset: e.target.value as StarterKitBindingsPreset,
                    },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
              >
                <option value="minimal_worker">Minimal Worker (0 DB)</option>
                <option value="worker_d1_kv">Worker + D1 + KV</option>
                <option value="fullstack_d1_kv_r2">Fullstack D1 + KV + R2</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Ngôn ngữ Cẩm nang</label>
              <select
                value={config.packagingRules.guideLanguageMode}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    packagingRules: {
                      ...config.packagingRules,
                      guideLanguageMode: e.target.value as StarterKitGuideLanguageMode,
                    },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
              >
                <option value="bilingual">Song ngữ VI + EN</option>
                <option value="match_client">Theo ngôn ngữ khách</option>
                <option value="vi">Chỉ Tiếng Việt</option>
                <option value="en">English Only</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Chế độ nén ZIP</label>
              <select
                value={config.packagingRules.compressionMode}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    packagingRules: {
                      ...config.packagingRules,
                      compressionMode: e.target.value === 'store' ? 'store' : 'deflate',
                    },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
              >
                <option value="deflate">DEFLATE (Nhỏ gọn)</option>
                <option value="store">STORE (Không nén)</option>
              </select>
            </div>
          </div>

          {/* File Inclusion Toggles */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs text-slate-700">
            {(
              [
                ['includeGmailGuide', 'Kèm README 1-Gmail (AI Studio/GitHub/CF)'],
                ['includeAiStudioPrompt', 'Kèm AI_STUDIO_BUILD_PROMPT.md'],
                ['includeGitHubActionsCi', 'Kèm GitHub Actions CI/CD (.yml)'],
                ['includeCommercialLicense', 'Kèm LICENSE_DEMOWEB0D.txt'],
                ['includeTurnstileReady', 'Cài sẵn Guard Turnstile + .env'],
                ['sanitizeClientPhoneInZip', 'Che SĐT thật thành 090x xxx xxx'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.packagingRules[key]}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      packagingRules: { ...config.packagingRules, [key]: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-[#C8102E]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          {/* Default Included Modules */}
          <div className="border-t border-slate-100 pt-3">
            <p className="mb-2 text-xs font-bold text-slate-700">Module đóng gói mặc định:</p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs">
              {AVAILABLE_PACKAGING_MODULES.map((mod) => (
                <label
                  key={mod.id}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={config.packagingRules.defaultIncludedModules.includes(mod.id)}
                    onChange={() => toggleModule(mod.id)}
                    className="h-4 w-4 accent-[#0B192C]"
                  />
                  <span className="truncate font-medium">{mod.labelVi}</span>
                </label>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Extra Env Vars & Domain Reference-Code Affiliate Manager */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-extrabold text-[#0B192C]">
              3. Biến môi trường bổ sung trong `.env.example` & Footer Note
            </h3>
            <button
              type="button"
              onClick={() =>
                setConfig({
                  ...config,
                  packagingRules: {
                    ...config.packagingRules,
                    extraEnvVars: [
                      ...config.packagingRules.extraEnvVars,
                      { key: 'NEW_API_KEY', sampleValue: '', commentVi: 'Mô tả biến môi trường' },
                    ],
                  },
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:border-[#0B192C]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm biến</span>
            </button>
          </div>

          <div className="space-y-2">
            {config.packagingRules.extraEnvVars.map((envVar, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                <input
                  type="text"
                  value={envVar.key}
                  onChange={(e) => {
                    const next = [...config.packagingRules.extraEnvVars];
                    next[idx] = { ...next[idx], key: e.target.value };
                    setConfig({
                      ...config,
                      packagingRules: { ...config.packagingRules, extraEnvVars: next },
                    });
                  }}
                  placeholder="VAR_KEY"
                  className="col-span-4 rounded-lg border border-slate-300 px-2 py-1.5 font-mono"
                />
                <input
                  type="text"
                  value={envVar.commentVi}
                  onChange={(e) => {
                    const next = [...config.packagingRules.extraEnvVars];
                    next[idx] = { ...next[idx], commentVi: e.target.value };
                    setConfig({
                      ...config,
                      packagingRules: { ...config.packagingRules, extraEnvVars: next },
                    });
                  }}
                  placeholder="Ghi chú tiếng Việt"
                  className="col-span-7 rounded-lg border border-slate-300 px-2 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = config.packagingRules.extraEnvVars.filter((_, i) => i !== idx);
                    setConfig({
                      ...config,
                      packagingRules: { ...config.packagingRules, extraEnvVars: next },
                    });
                  }}
                  aria-label="Remove env var"
                  className="col-span-1 inline-flex justify-center text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Lời nhắn cuối trang `README_START_HERE.md`
            </label>
            <textarea
              rows={2}
              value={config.packagingRules.customReadmeFooterNoteVi}
              onChange={(e) =>
                setConfig({
                  ...config,
                  packagingRules: {
                    ...config.packagingRules,
                    customReadmeFooterNoteVi: e.target.value,
                  },
                })
              }
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
            />
          </div>
        </section>

        {/* Domain Affiliate Reference-Code Links */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
              <h3 className="font-display text-sm font-extrabold text-[#0B192C]">
                4. Link Domain Reference-Code (Affiliate)
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                setConfig({
                  ...config,
                  affiliate: {
                    ...config.affiliate,
                    domainRegistrarLinks: [
                      ...config.affiliate.domainRegistrarLinks,
                      {
                        providerName: 'New Registrar',
                        urlWithRefCode: 'https://example.com/?ref=demoweb0d',
                        noteVi: 'Ưu đãi tên miền cho khách DemoWeb0đ',
                        recommended: false,
                      },
                    ],
                  },
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:border-[#0B192C]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm nhà cung cấp</span>
            </button>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.affiliate.includeDomainAffiliateSection}
              onChange={(e) =>
                setConfig({
                  ...config,
                  affiliate: {
                    ...config.affiliate,
                    includeDomainAffiliateSection: e.target.checked,
                  },
                })
              }
              className="h-4 w-4 accent-[#C8102E]"
            />
            <span>Nhúng mục Mua Domain kèm Reference-Code vào README & Trang cảm ơn</span>
          </label>

          <div className="text-xs">
            <label className="mb-1 block font-semibold text-slate-600">
              Cloudflare Partner Ref URL
            </label>
            <input
              type="url"
              value={config.affiliate.cloudflarePartnerRefUrl}
              onChange={(e) =>
                setConfig({
                  ...config,
                  affiliate: { ...config.affiliate, cloudflarePartnerRefUrl: e.target.value },
                })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
            />
          </div>

          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {config.affiliate.domainRegistrarLinks.map((link, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 bg-[#FAFBFD] p-2.5 space-y-1.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={link.providerName}
                    onChange={(e) => {
                      const next = [...config.affiliate.domainRegistrarLinks];
                      next[idx] = { ...next[idx], providerName: e.target.value };
                      setConfig({
                        ...config,
                        affiliate: { ...config.affiliate, domainRegistrarLinks: next },
                      });
                    }}
                    placeholder="Tên nhà cung cấp"
                    className="w-40 rounded border border-slate-300 bg-white px-2 py-1 font-semibold"
                  />
                  <input
                    type="url"
                    value={link.urlWithRefCode}
                    onChange={(e) => {
                      const next = [...config.affiliate.domainRegistrarLinks];
                      next[idx] = { ...next[idx], urlWithRefCode: e.target.value };
                      setConfig({
                        ...config,
                        affiliate: { ...config.affiliate, domainRegistrarLinks: next },
                      });
                    }}
                    placeholder="https://...?ref=..."
                    className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = config.affiliate.domainRegistrarLinks.filter((_, i) => i !== idx);
                      setConfig({
                        ...config,
                        affiliate: { ...config.affiliate, domainRegistrarLinks: next },
                      });
                    }}
                    aria-label="Remove registrar"
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <input
                  type="text"
                  value={link.noteVi}
                  onChange={(e) => {
                    const next = [...config.affiliate.domainRegistrarLinks];
                    next[idx] = { ...next[idx], noteVi: e.target.value };
                    setConfig({
                      ...config,
                      affiliate: { ...config.affiliate, domainRegistrarLinks: next },
                    });
                  }}
                  placeholder="Ghi chú ưu điểm cho khách"
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Orders Management Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-display text-base font-extrabold text-[#0B192C]">
            5. Quản lý Đơn hàng Starter Kit ({orders.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mã đơn, brand, email..."
                className="rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as StarterKitOrderStatus | 'all')
              }
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="paid">Đã thanh toán (Paid)</option>
              <option value="pending">Chờ duyệt (Pending)</option>
              <option value="refunded">Đã hoàn tiền</option>
              <option value="expired">Hết hạn</option>
            </select>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:border-[#0B192C]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tải lại</span>
            </button>
          </div>
        </div>

        {orders.length === 0 ? (
          <p className="mt-6 py-8 text-center text-xs text-slate-500">
            Chưa có đơn hàng Starter Kit nào khớp bộ lọc hiện tại.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2 pr-3">Mã đơn</th>
                  <th className="py-2 pr-3">Thương hiệu / Ngành</th>
                  <th className="py-2 pr-3">Khách hàng</th>
                  <th className="py-2 pr-3">Cổng / Số tiền</th>
                  <th className="py-2 pr-3">Trạng thái</th>
                  <th className="py-2 pr-3">Lượt tải</th>
                  <th className="py-2 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#0B192C]">
                      {ord.orderCode}
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-[#0B192C]">{ord.brandName}</p>
                      <p className="text-[11px] text-slate-500">
                        {ord.industrySlug} · {ord.themeId}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">
                      <p>{ord.customerEmail || '—'}</p>
                      {ord.customerPhone && (
                        <p className="text-[11px] text-slate-400">{ord.customerPhone}</p>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">
                      <span className="uppercase text-[10px] font-bold text-slate-500">
                        {ord.paymentProvider}
                      </span>
                      <p className="font-bold text-[#0B192C]">
                        {ord.currency === 'VND'
                          ? `${VND_FMT.format(ord.amountCents)} đ`
                          : `$${(ord.amountCents / 100).toFixed(2)}`}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold uppercase ${
                          ord.status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : ord.status === 'pending'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {ord.status === 'paid' && (
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        )}
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums">
                      {ord.downloadCount} / {ord.maxDownloads}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                      {ord.status !== 'paid' && (
                        <button
                          type="button"
                          disabled={actingOrderId === ord.id}
                          onClick={() => void handleOrderAction(ord.id, 'mark_paid')}
                          className="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          Duyệt Paid
                        </button>
                      )}
                      {ord.status === 'paid' && (
                        <button
                          type="button"
                          disabled={actingOrderId === ord.id}
                          onClick={() => void handleOrderAction(ord.id, 'add_downloads')}
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#0B192C]"
                        >
                          +3 tải
                        </button>
                      )}
                      {ord.status !== 'refunded' && (
                        <button
                          type="button"
                          disabled={actingOrderId === ord.id}
                          onClick={() => void handleOrderAction(ord.id, 'refund')}
                          className="rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                        >
                          Khóa
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
export default AdminStarterKitTab;
