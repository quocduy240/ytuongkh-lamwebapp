import { useEffect, useState } from 'react';
import {
  BarChart3,
  Clock,
  Cloud,
  Database,
  Flower2,
  LayoutGrid,
  Leaf,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Sliders,
  Snowflake,
  Sun,
  Trash2,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { DEFAULT_ADMIN_SETTINGS } from '../../data/adminDefaultConfig';
import { DEFAULT_SITE_SETTINGS } from '../../data/defaultConfig';
import { DEFAULT_FRONTEND_CMS_CONFIG } from '../../data/frontendCmsDefaults';
import { syncSeasonalConfigToEdge } from '../../services/edgeApiService';
import { saveAdminSettingsDoc, savePublicConfigDoc } from '../../services/firestoreService';
import { isValidZaloNumber } from '../../utils/packageEstimator';
import { FrontendCmsEditorPanel } from './FrontendCmsEditorPanel';
import {
  AdminIntegrationsSettings,
  AnalyticsProviderMode,
  CustomConfigEntry,
  Language,
  PrdLanguage,
  PublicSiteSettings,
  SeasonalThemeConfig,
  SeasonalThemeMode,
  SeasonId,
} from '../../types/ideaForm';

interface AdminConfigTabProps {
  onNotify: (msg: string) => void;
}

export function AdminConfigTab({ onNotify }: AdminConfigTabProps) {
  const {
    lang,
    t,
    user,
    siteSettings,
    adminSettings,
    cloudflareDataMeta,
    refreshFromCloudflare,
    syncAllCurrentDataToCloudflare,
  } = useAppContext();
  const isEn = lang === 'en';

  const [configSubTab, setConfigSubTab] = useState<'general' | 'frontend_cms' | 'cloudflare_db'>(
    'general'
  );
  const [draftPublic, setDraftPublic] = useState<PublicSiteSettings>(siteSettings);
  const [draftPrivate, setDraftPrivate] = useState<AdminIntegrationsSettings>(adminSettings);
  const [savingPublic, setSavingPublic] = useState(false);
  const [savingPrivate, setSavingPrivate] = useState(false);
  const [syncingCfAll, setSyncingCfAll] = useState(false);

  useEffect(() => {
    setDraftPublic(siteSettings);
  }, [siteSettings]);

  useEffect(() => {
    setDraftPrivate(adminSettings);
  }, [adminSettings]);

  const handleSavePublic = async () => {
    if (!user) return;
    setSavingPublic(true);
    try {
      await savePublicConfigDoc('site_settings', draftPublic, user.uid);
      if (draftPublic.seasonalTheme) {
        await syncSeasonalConfigToEdge(draftPublic.seasonalTheme);
      }
      onNotify(
        isEn
          ? 'Saved public config & synced 4-Season schedule to Cloudflare Edge.'
          : 'Đã lưu cấu hình Frontend & đồng bộ lịch 4 mùa lên Cloudflare Edge.'
      );
    } catch {
      onNotify(isEn ? 'Failed to save public settings.' : 'Lỗi khi lưu cấu hình Frontend.');
    } finally {
      setSavingPublic(false);
    }
  };

  const currentSeasonCfg: SeasonalThemeConfig =
    draftPublic.seasonalTheme || DEFAULT_SITE_SETTINGS.seasonalTheme!;

  const patchSeasonalTheme = (patch: Partial<SeasonalThemeConfig>) => {
    setDraftPublic((prev) => ({
      ...prev,
      seasonalTheme: {
        ...(DEFAULT_SITE_SETTINGS.seasonalTheme!),
        ...(prev.seasonalTheme || {}),
        ...patch,
      },
    }));
  };

  const toggleSeasonInRotation = (seasonId: SeasonId) => {
    const existing = currentSeasonCfg.enabledSeasons || ['spring', 'summer', 'autumn', 'winter'];
    const has = existing.includes(seasonId);
    if (has && existing.length <= 1) return; // Always keep at least 1 active season
    const ordered: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
    const next = has
      ? existing.filter((s) => s !== seasonId)
      : ordered.filter((s) => s === seasonId || existing.includes(s));
    patchSeasonalTheme({ enabledSeasons: next });
  };

  const updateTimeWindow = (
    seasonId: SeasonId,
    field: 'startTime' | 'endTime',
    value: string
  ) => {
    const nextWindows = currentSeasonCfg.timeWindows.map((win) =>
      win.season === seasonId ? { ...win, [field]: value } : win
    );
    patchSeasonalTheme({ timeWindows: nextWindows });
  };

  const handleSavePrivate = async () => {
    if (!user) return;
    setSavingPrivate(true);
    try {
      await saveAdminSettingsDoc(draftPrivate, user.uid);
      onNotify(t.admin.savedSuccess);
    } catch {
      onNotify(isEn ? 'Failed to save private settings.' : 'Lỗi khi lưu cấu hình Backend.');
    } finally {
      setSavingPrivate(false);
    }
  };

  const addCustomEntry = (target: 'public' | 'private') => {
    const newEntry: CustomConfigEntry = {
      id: `cfg-${Date.now()}`,
      key: '',
      value: '',
      description: '',
    };
    if (target === 'public') {
      setDraftPublic((prev) => ({ ...prev, customFlags: [...prev.customFlags, newEntry] }));
    } else {
      setDraftPrivate((prev) => ({ ...prev, customConfigs: [...prev.customConfigs, newEntry] }));
    }
  };

  const updateCustomEntry = (
    target: 'public' | 'private',
    id: string,
    field: keyof CustomConfigEntry,
    value: string
  ) => {
    if (target === 'public') {
      setDraftPublic((prev) => ({
        ...prev,
        customFlags: prev.customFlags.map((c) => (c.id === id ? { ...c, [field]: value } : c)),
      }));
    } else {
      setDraftPrivate((prev) => ({
        ...prev,
        customConfigs: prev.customConfigs.map((c) => (c.id === id ? { ...c, [field]: value } : c)),
      }));
    }
  };

  const removeCustomEntry = (target: 'public' | 'private', id: string) => {
    if (target === 'public') {
      setDraftPublic((prev) => ({
        ...prev,
        customFlags: prev.customFlags.filter((c) => c.id !== id),
      }));
    } else {
      setDraftPrivate((prev) => ({
        ...prev,
        customConfigs: prev.customConfigs.filter((c) => c.id !== id),
      }));
    }
  };

  const handleSyncAllToCloudflare = async () => {
    setSyncingCfAll(true);
    try {
      const res = await syncAllCurrentDataToCloudflare();
      if (res.ok) {
        onNotify(
          isEn
            ? `Synced ${res.syncedCount} configs & live records to Cloudflare D1 + KV.`
            : `Đã đồng bộ ${res.syncedCount} cấu hình & bản ghi thật lên Cloudflare D1 + KV.`
        );
      } else {
        onNotify(res.error || (isEn ? 'Cloudflare sync failed.' : 'Đồng bộ Cloudflare thất bại.'));
      }
    } finally {
      setSyncingCfAll(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-tab Switcher */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs">
        {(
          [
            {
              id: 'general',
              icon: Sliders,
              vi: 'Cấu hình Chung, 4 Mùa & Bảo mật',
              en: 'General, 4 Seasons & Security',
            },
            {
              id: 'frontend_cms',
              icon: LayoutGrid,
              vi: 'Chỉnh sửa Thành phần Frontend (Thêm/Sửa/Xóa)',
              en: 'Frontend Live CMS Editor',
            },
            {
              id: 'cloudflare_db',
              icon: Database,
              vi: 'Hạ tầng Dữ liệu Cloudflare D1 & KV',
              en: 'Cloudflare D1 & KV Data Status',
            },
          ] as const
        ).map((tabItem) => {
          const Icon = tabItem.icon;
          const active = configSubTab === tabItem.id;
          return (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setConfigSubTab(tabItem.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 font-semibold transition-colors ${
                active
                  ? 'bg-[#0B192C] text-white'
                  : 'bg-[#F8FAFC] text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{isEn ? tabItem.en : tabItem.vi}</span>
            </button>
          );
        })}
      </div>

      {/* SUBTAB 2: FRONTEND LIVE CMS EDITOR */}
      {configSubTab === 'frontend_cms' && (
        <FrontendCmsEditorPanel
          lang={lang}
          value={draftPublic.frontendCms || DEFAULT_FRONTEND_CMS_CONFIG}
          saving={savingPublic}
          onChange={(nextCms) => setDraftPublic((prev) => ({ ...prev, frontendCms: nextCms }))}
          onSave={handleSavePublic}
          onNotify={onNotify}
        />
      )}

      {/* SUBTAB 3: CLOUDFLARE D1 + KV LIVE DATA CONTROL */}
      {configSubTab === 'cloudflare_db' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-[#0B192C]">
                <Cloud className="h-4 w-4 text-[#C8102E]" />
                <span>
                  {isEn
                    ? 'Cloudflare D1 + KV + R2 Live Data Engine'
                    : 'Trung tâm Dữ liệu Thật trên Hạ tầng Cloudflare (D1 + KV + R2)'}
                </span>
              </h3>
              <p className="mt-1 text-slate-500">
                {isEn
                  ? 'All edits to Frontend components, Articles, Products, Packages, Leads, CRM, and Portals persist directly in Cloudflare D1 and refresh Cloudflare KV edge cache.'
                  : 'Mọi thao tác thêm/sửa/xóa Thành phần Frontend, Bài viết, Sản phẩm, Gói dịch vụ, Khách hàng & CRM được ghi trực tiếp vào Cloudflare D1 và làm mới bộ nhớ đệm Cloudflare KV.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void refreshFromCloudflare().then(() =>
                    onNotify(isEn ? 'Reloaded live data from Cloudflare D1.' : 'Đã tải lại dữ liệu thật từ Cloudflare D1.')
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-[#0B192C] hover:border-[#0B192C]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{isEn ? 'Reload from D1' : 'Tải lại từ D1'}</span>
              </button>
              <button
                type="button"
                disabled={syncingCfAll}
                onClick={() => void handleSyncAllToCloudflare()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60"
              >
                {syncingCfAll ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Cloud className="h-3.5 w-3.5" />
                )}
                <span>
                  {syncingCfAll
                    ? isEn
                      ? 'Syncing...'
                      : 'Đang đồng bộ...'
                    : isEn
                      ? 'Sync All Live Data to Cloudflare D1 + KV'
                      : 'Đồng bộ toàn bộ Cấu hình & Dữ liệu lên Cloudflare D1+KV'}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] text-slate-500">D1 Database Engine</p>
              <p className="mt-1 font-mono text-sm font-bold text-[#0B192C]">
                {cloudflareDataMeta.dbMode}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] text-slate-500">Cloudflare KV Cache</p>
              <p className="mt-1 font-mono text-sm font-bold text-emerald-700">
                {cloudflareDataMeta.kvBound ? 'CONNECTED (KV)' : cloudflareDataMeta.cacheStatus}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] text-slate-500">Configs in D1</p>
              <p className="mt-1 font-mono text-sm font-bold text-[#0B192C] tabular-nums">
                {cloudflareDataMeta.stats.configsCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] text-slate-500">Submissions in D1</p>
              <p className="mt-1 font-mono text-sm font-bold text-[#C8102E] tabular-nums">
                {cloudflareDataMeta.stats.submissionsCount}
              </p>
            </div>
          </div>

          {Object.keys(cloudflareDataMeta.stats.recordsByCollection).length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2">
              <p className="font-bold text-[#0B192C]">
                {isEn ? 'Live Record Counts in Cloudflare D1' : 'Số bản ghi đang lưu trong Cloudflare D1'}
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(cloudflareDataMeta.stats.recordsByCollection).map(([col, cnt]) => (
                  <span
                    key={col}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0B192C]"
                  >
                    {col}: {cnt}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 1: GENERAL, 4 SEASONS & PRIVATE SETTINGS */}
      {configSubTab === 'general' && (
      <div className="space-y-8">
      {/* SECTION A: Public Site Settings & Frontend Feature Flags */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#0B192C]">
              {isEn
                ? '01. Public Frontend Config & Feature Flags'
                : '01. Cấu hình Frontend & Cờ bật/tắt Tính năng'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {isEn
                ? 'Saved to public_config/site_settings — updates all client sessions immediately.'
                : 'Lưu tại public_config/site_settings — đồng bộ tức thì lên toàn bộ trang khách hàng.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDraftPublic(DEFAULT_SITE_SETTINGS)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.admin.resetDefaults}</span>
            </button>
            <button
              type="button"
              disabled={savingPublic}
              onClick={() => void handleSavePublic()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 whitespace-nowrap"
            >
              {savingPublic ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>{savingPublic ? t.admin.saving : t.admin.saveChanges}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-[#0B192C]">
              {isEn ? 'Studio Zalo / Hotline' : 'Số Zalo / Hotline nhận Demo'}
            </label>
            <input
              type="text"
              value={draftPublic.contactZalo}
              onChange={(e) => setDraftPublic({ ...draftPublic, contactZalo: e.target.value })}
              aria-invalid={!isValidZaloNumber(draftPublic.contactZalo)}
              className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm text-[#0B192C] tabular-nums ${
                !isValidZaloNumber(draftPublic.contactZalo)
                  ? 'border-[#C8102E] bg-[#C8102E]/[0.03]'
                  : 'border-slate-300'
              }`}
            />
            {!isValidZaloNumber(draftPublic.contactZalo) && (
              <p role="alert" className="mt-1.5 text-xs font-semibold text-[#C8102E]">
                {isEn
                  ? 'Real Zalo number not configured (public Zalo buttons are hidden).'
                  : 'Chưa cấu hình số Zalo thật (nút Zalo trên trang chủ đang tạm ẩn).'}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B192C]">
              {isEn ? 'Default Language' : 'Ngôn ngữ mặc định'}
            </label>
            <select
              value={draftPublic.defaultLanguage}
              onChange={(e) =>
                setDraftPublic({ ...draftPublic, defaultLanguage: e.target.value as Language })
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B192C]"
            >
              <option value="vi">Tiếng Việt (VI)</option>
              <option value="en">English (EN)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0B192C]">
                {isEn ? 'Max Image (MB)' : 'Ảnh tối đa (MB)'}
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={draftPublic.maxImageSizeMB}
                onChange={(e) =>
                  setDraftPublic({ ...draftPublic, maxImageSizeMB: Number(e.target.value) || 2 })
                }
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B192C]">
                {isEn ? 'Max Ref Links' : 'Link mẫu tối đa'}
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={draftPublic.maxReferenceLinks}
                onChange={(e) =>
                  setDraftPublic({
                    ...draftPublic,
                    maxReferenceLinks: Math.min(5, Math.max(1, Number(e.target.value) || 3)),
                  })
                }
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C] tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Feature Flags Grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              {
                key: 'enableDemoShowcase',
                vi: 'Bật kho 6 mẫu Demo tương tác',
                en: 'Enable 6 Live Demo Showcases',
              },
              {
                key: 'enableImageUpload',
                vi: 'Cho phép tải ảnh lên ở Bước 2',
                en: 'Enable Image Uploads (Step 2)',
              },
              {
                key: 'enableBudgetSection',
                vi: 'Hiển thị mục Ngân sách dự kiến',
                en: 'Show Budget Estimates',
              },
              {
                key: 'enableAiChatbotOption',
                vi: 'Hiển thị tùy chọn AI Chatbot',
                en: 'Show AI Chatbot Feature',
              },
            ] as const
          ).map((flag) => (
            <label
              key={flag.key}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs font-medium text-[#0B192C]"
            >
              <span>{isEn ? flag.en : flag.vi}</span>
              <input
                type="checkbox"
                checked={draftPublic[flag.key]}
                onChange={(e) => setDraftPublic({ ...draftPublic, [flag.key]: e.target.checked })}
                className="h-4 w-4 accent-[#C8102E]"
              />
            </label>
          ))}
        </div>

        {/* Privacy-First Page View & Demo Style Analytics Settings */}
        <div className="border-t border-slate-200 pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B192C]">
                <BarChart3 className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Page View & Demo Style Popularity Tracking'
                    : 'Đo lường Lượt xem trang & Độ phổ biến Mẫu thiết kế'}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {isEn
                  ? 'Tracks page views and DemoShowcaseModal interactions cookie-free in Firestore, with optional GA4 or Plausible forwarding.'
                  : 'Ghi nhận lượt xem trang và phong cách được mở/chọn nhiều nhất trong DemoShowcaseModal (không cookie, không PII), tùy chọn nối thêm GA4 hoặc Plausible.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs font-medium text-[#0B192C]">
              <span>{isEn ? 'Enable Event Tracking' : 'Bật ghi nhận lượt xem & sự kiện'}</span>
              <input
                type="checkbox"
                checked={draftPublic.analytics?.enabled !== false}
                onChange={(e) =>
                  setDraftPublic({
                    ...draftPublic,
                    analytics: {
                      ...(DEFAULT_SITE_SETTINGS.analytics!),
                      ...(draftPublic.analytics || {}),
                      enabled: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-[#C8102E]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs font-medium text-[#0B192C]">
              <span>
                {isEn ? 'Respect Browser Do-Not-Track (DNT)' : 'Tôn trọng cờ Do-Not-Track (DNT)'}
              </span>
              <input
                type="checkbox"
                checked={draftPublic.analytics?.respectDnt !== false}
                onChange={(e) =>
                  setDraftPublic({
                    ...draftPublic,
                    analytics: {
                      ...(DEFAULT_SITE_SETTINGS.analytics!),
                      ...(draftPublic.analytics || {}),
                      respectDnt: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-[#0B192C]"
              />
            </label>

            <div>
              <label className="block text-xs font-semibold text-[#0B192C]">
                {isEn ? 'Analytics Adapter' : 'Bộ thu thập dữ liệu'}
              </label>
              <select
                value={draftPublic.analytics?.provider || 'privacy_first'}
                onChange={(e) =>
                  setDraftPublic({
                    ...draftPublic,
                    analytics: {
                      ...(DEFAULT_SITE_SETTINGS.analytics!),
                      ...(draftPublic.analytics || {}),
                      provider: e.target.value as AnalyticsProviderMode,
                    },
                  })
                }
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B192C]"
              >
                <option value="privacy_first">
                  {isEn ? 'Built-in Privacy-First (Zero 3rd-Party)' : 'Nội bộ Privacy-First (Không bên thứ 3)'}
                </option>
                <option value="plausible">
                  {isEn ? 'Built-in + Plausible Analytics' : 'Nội bộ + Plausible Analytics'}
                </option>
                <option value="ga4">
                  {isEn ? 'Built-in + Google Analytics 4 (GA4)' : 'Nội bộ + Google Analytics 4 (GA4)'}
                </option>
                <option value="hybrid">
                  {isEn ? 'Built-in + GA4 + Plausible' : 'Nội bộ + GA4 + Plausible'}
                </option>
              </select>
            </div>
          </div>

          {(draftPublic.analytics?.provider === 'ga4' ||
            draftPublic.analytics?.provider === 'plausible' ||
            draftPublic.analytics?.provider === 'hybrid') && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(draftPublic.analytics?.provider === 'ga4' ||
                draftPublic.analytics?.provider === 'hybrid') && (
                <div>
                  <label className="block text-xs font-semibold text-[#0B192C]">
                    {isEn ? 'Google Analytics 4 Measurement ID' : 'Mã đo lường Google Analytics 4 (GA4)'}
                  </label>
                  <input
                    type="text"
                    value={draftPublic.analytics?.ga4MeasurementId || ''}
                    onChange={(e) =>
                      setDraftPublic({
                        ...draftPublic,
                        analytics: {
                          ...(DEFAULT_SITE_SETTINGS.analytics!),
                          ...(draftPublic.analytics || {}),
                          ga4MeasurementId: e.target.value.trim(),
                        },
                      })
                    }
                    placeholder="G-XXXXXXXXXX"
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
                  />
                </div>
              )}

              {(draftPublic.analytics?.provider === 'plausible' ||
                draftPublic.analytics?.provider === 'hybrid') && (
                <div>
                  <label className="block text-xs font-semibold text-[#0B192C]">
                    {isEn ? 'Plausible Analytics Domain' : 'Tên miền Plausible Analytics'}
                  </label>
                  <input
                    type="text"
                    value={draftPublic.analytics?.plausibleDomain || ''}
                    onChange={(e) =>
                      setDraftPublic({
                        ...draftPublic,
                        analytics: {
                          ...(DEFAULT_SITE_SETTINGS.analytics!),
                          ...(draftPublic.analytics || {}),
                          plausibleDomain: e.target.value.trim(),
                        },
                      })
                    }
                    placeholder="ytuongkh.duyvo.win"
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4-Season Living Theme & Cloudflare Edge Schedule Settings */}
        <div className="border-t border-slate-200 pt-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B192C]">
                <Flower2 className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Four-Season Theme & Cloudflare Edge Rotation Schedule'
                    : 'Giao diện 4 Mùa (Xuân · Hạ · Thu · Đông) & Lịch chuyển tự động'}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {isEn
                  ? 'Smoothly transitions theme atmosphere via CSS variables & Cloudflare Edge HTMLRewriter + KV without interrupting customer typing.'
                  : 'Tự động luân chuyển sắc thái 4 mùa mượt mà bằng CSS Variables kết hợp Cloudflare Edge (HTMLRewriter + KV), hoàn toàn không ảnh hưởng lúc khách nhập liệu.'}
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0B192C]">
              <span>{isEn ? 'Enable 4-Season Theme' : 'Bật chủ đề 4 mùa'}</span>
              <input
                type="checkbox"
                checked={currentSeasonCfg.enabled}
                onChange={(e) => patchSeasonalTheme({ enabled: e.target.checked })}
                className="h-4 w-4 accent-[#C8102E]"
              />
            </label>
          </div>

          {currentSeasonCfg.enabled && (
            <div className="space-y-4 rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4">
              {/* Row 1: Rotation Mode + Interval (Minutes) + Timezone */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0B192C]">
                    {isEn ? 'Scheduling Mode' : 'Chế độ lịch trình chuyển mùa'}
                  </label>
                  <select
                    value={currentSeasonCfg.mode}
                    onChange={(e) =>
                      patchSeasonalTheme({ mode: e.target.value as SeasonalThemeMode })
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B192C]"
                  >
                    <option value="interval_cycle">
                      {isEn
                        ? 'Auto-rotate by Interval (Minutes)'
                        : 'Tự chuyển luân phiên theo số phút'}
                    </option>
                    <option value="time_schedule">
                      {isEn
                        ? 'Daily Time-of-Day Schedule (HH:MM)'
                        : 'Lịch trình theo khung giờ trong ngày'}
                    </option>
                    <option value="calendar_schedule">
                      {isEn
                        ? 'Real Calendar Season (Monthly)'
                        : 'Tự động theo tháng / mùa thực tế'}
                    </option>
                    <option value="fixed">
                      {isEn ? 'Fixed Single Season' : 'Khóa cố định 1 mùa'}
                    </option>
                  </select>
                </div>

                {currentSeasonCfg.mode === 'interval_cycle' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C]">
                      {isEn
                        ? 'Rotation Interval (Minutes · Default 1)'
                        : 'Chu kỳ đổi mùa (Phút · Mặc định 1 phút)'}
                    </label>
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        type="number"
                        step="0.25"
                        min={0.25}
                        max={1440}
                        value={currentSeasonCfg.intervalMinutes}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 0.25 && v <= 1440) {
                            patchSeasonalTheme({ intervalMinutes: v });
                          }
                        }}
                        className="block w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] tabular-nums"
                      />
                      <div className="flex flex-wrap gap-1">
                        {[0.5, 1, 3, 5, 15].map((presetMin) => (
                          <button
                            key={presetMin}
                            type="button"
                            onClick={() => patchSeasonalTheme({ intervalMinutes: presetMin })}
                            className={`rounded-md border px-2 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                              currentSeasonCfg.intervalMinutes === presetMin
                                ? 'border-[#0B192C] bg-[#0B192C] text-white'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                            }`}
                          >
                            {presetMin}p
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {currentSeasonCfg.mode === 'fixed' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C]">
                      {isEn ? 'Pinned Season' : 'Chọn mùa cố định'}
                    </label>
                    <select
                      value={currentSeasonCfg.fixedSeason}
                      onChange={(e) =>
                        patchSeasonalTheme({ fixedSeason: e.target.value as SeasonId })
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B192C]"
                    >
                      <option value="spring">{isEn ? 'Spring (Xuân)' : 'Mùa Xuân (Hoa đào)'}</option>
                      <option value="summer">{isEn ? 'Summer (Hạ)' : 'Mùa Hạ (Nắng biển)'}</option>
                      <option value="autumn">{isEn ? 'Autumn (Thu)' : 'Mùa Thu (Lá phong)'}</option>
                      <option value="winter">{isEn ? 'Winter (Đông)' : 'Mùa Đông (Sương tuyết)'}</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#0B192C]">
                    {isEn ? 'Schedule Timezone' : 'Múi giờ áp dụng lịch trình'}
                  </label>
                  <select
                    value={currentSeasonCfg.timezone}
                    onChange={(e) => patchSeasonalTheme({ timezone: e.target.value })}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B192C]"
                  >
                    <option value="Asia/Ho_Chi_Minh">Asia/Ho_Chi_Minh (GMT+7)</option>
                    <option value="UTC">UTC (GMT+0)</option>
                    <option value="America/Los_Angeles">America/Los_Angeles (PT)</option>
                    <option value="America/New_York">America/New_York (ET)</option>
                    <option value="Europe/London">Europe/London (GMT)</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Active Seasons Participation */}
              <div>
                <p className="text-xs font-semibold text-[#0B192C]">
                  {isEn
                    ? 'Enabled Seasons in Rotation (keep at least 1)'
                    : 'Các mùa tham gia luân chuyển (chọn tối thiểu 1 mùa)'}
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      { id: 'spring' as SeasonId, vi: 'Xuân', en: 'Spring', icon: Flower2, color: '#BE185D' },
                      { id: 'summer' as SeasonId, vi: 'Hạ', en: 'Summer', icon: Sun, color: '#0284C7' },
                      { id: 'autumn' as SeasonId, vi: 'Thu', en: 'Autumn', icon: Leaf, color: '#B45309' },
                      { id: 'winter' as SeasonId, vi: 'Đông', en: 'Winter', icon: Snowflake, color: '#1D4ED8' },
                    ]
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = currentSeasonCfg.enabledSeasons.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleSeasonInRotation(item.id)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#0B192C] bg-white text-[#0B192C]'
                            : 'border-slate-200 bg-slate-100/70 text-slate-400'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Icon
                            className="h-3.5 w-3.5"
                            style={{ color: active ? item.color : undefined }}
                            aria-hidden="true"
                          />
                          <span>{isEn ? item.en : item.vi}</span>
                        </span>
                        <span className="text-[10px] font-mono">
                          {active ? (isEn ? 'ON' : 'BẬT') : (isEn ? 'OFF' : 'TẮT')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Conditional Row: Time-of-Day Schedule Windows */}
              {currentSeasonCfg.mode === 'time_schedule' && (
                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3.5">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B192C]">
                    <Clock className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
                    <span>
                      {isEn ? 'Daily Time-of-Day Season Windows' : 'Khung giờ hiển thị từng mùa trong ngày'}
                    </span>
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {currentSeasonCfg.timeWindows.map((win) => (
                      <div
                        key={win.season}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-[#F8FAFC] px-3 py-2"
                      >
                        <span className="text-xs font-semibold text-[#0B192C] capitalize">
                          {win.season === 'spring'
                            ? isEn
                              ? 'Spring'
                              : 'Xuân'
                            : win.season === 'summer'
                              ? isEn
                                ? 'Summer'
                                : 'Hạ'
                              : win.season === 'autumn'
                                ? isEn
                                  ? 'Autumn'
                                  : 'Thu'
                                : isEn
                                  ? 'Winter'
                                  : 'Đông'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="time"
                            value={win.startTime}
                            onChange={(e) =>
                              updateTimeWindow(win.season, 'startTime', e.target.value)
                            }
                            className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-[#0B192C]"
                          />
                          <span className="text-xs text-slate-400">–</span>
                          <input
                            type="time"
                            value={win.endTime}
                            onChange={(e) =>
                              updateTimeWindow(win.season, 'endTime', e.target.value)
                            }
                            className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-[#0B192C]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Row 3: UX & Cloudflare Edge Switches */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 text-xs font-medium text-[#0B192C]">
                  <span>
                    {isEn
                      ? 'Show compact manual switcher for visitors'
                      : 'Hiện nút gọn cho khách tự chuyển mùa'}
                  </span>
                  <input
                    type="checkbox"
                    checked={currentSeasonCfg.allowManualSwitch}
                    onChange={(e) => patchSeasonalTheme({ allowManualSwitch: e.target.checked })}
                    className="h-4 w-4 accent-[#C8102E]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 text-xs font-medium text-[#0B192C]">
                  <span>
                    {isEn
                      ? 'Subtle ambient seasonal particles'
                      : 'Hiệu ứng không khí nhẹ (hoa, nắng, lá, tuyết)'}
                  </span>
                  <input
                    type="checkbox"
                    checked={currentSeasonCfg.enableAmbientParticles}
                    onChange={(e) =>
                      patchSeasonalTheme({ enableAmbientParticles: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#0B192C]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 text-xs font-medium text-[#0B192C]">
                  <span className="inline-flex items-center gap-1.5">
                    <Cloud className="h-3.5 w-3.5 text-[#0284C7] shrink-0" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'Cloudflare Edge Clock & KV Sync'
                        : 'Đồng bộ Cloudflare Edge + KV'}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={currentSeasonCfg.syncWithCloudflareEdge}
                    onChange={(e) =>
                      patchSeasonalTheme({ syncWithCloudflareEdge: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#0284C7]"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Extensible Public Custom Flags (Key-Value) */}
        <div className="border-t border-slate-200 pt-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#0B192C]">
                {isEn
                  ? 'Extensible Public Parameters (Key-Value)'
                  : 'Thông số Frontend mở rộng (Key-Value cho nâng cấp về sau)'}
              </p>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Add new configuration keys as future frontend modules are introduced.'
                  : 'Thêm các thông số cấu hình mới khi phát triển tính năng sau này mà không cần sửa DB.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => addCustomEntry('public')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isEn ? 'Add Parameter' : 'Thêm thông số'}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {draftPublic.customFlags.map((entry) => (
              <div
                key={entry.id}
                className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 sm:grid-cols-12"
              >
                <input
                  type="text"
                  value={entry.key}
                  onChange={(e) => updateCustomEntry('public', entry.id, 'key', e.target.value)}
                  placeholder="config_key"
                  className="sm:col-span-3 rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
                />
                <input
                  type="text"
                  value={entry.value}
                  onChange={(e) => updateCustomEntry('public', entry.id, 'value', e.target.value)}
                  placeholder={isEn ? 'Value' : 'Giá trị'}
                  className="sm:col-span-3 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B192C]"
                />
                <input
                  type="text"
                  value={entry.description}
                  onChange={(e) =>
                    updateCustomEntry('public', entry.id, 'description', e.target.value)
                  }
                  placeholder={isEn ? 'Description / Purpose' : 'Mô tả mục đích sử dụng'}
                  className="sm:col-span-5 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => removeCustomEntry('public', entry.id)}
                  aria-label="Remove entry"
                  className="sm:col-span-1 flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-400 hover:border-[#C8102E] hover:text-[#C8102E]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION B: Private Backend Integrations & Secrets (Admin-Only Firestore Collection) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-[#0B192C]">
              <Shield className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
              <span>
                {isEn
                  ? '02. Private Backend Settings & Webhook (Admin-Only)'
                  : '02. Cấu hình Bảo mật Backend & Webhook (Chỉ Admin đọc được)'}
              </span>
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {isEn
                ? 'Isolated in admin_settings/integrations — strictly hidden from public visitors.'
                : 'Tách riêng trong admin_settings/integrations — tuyệt đối không lộ ra trình duyệt khách.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDraftPrivate(DEFAULT_ADMIN_SETTINGS)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.admin.resetDefaults}</span>
            </button>
            <button
              type="button"
              disabled={savingPrivate}
              onClick={() => void handleSavePrivate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60 whitespace-nowrap"
            >
              {savingPrivate ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{savingPrivate ? t.admin.saving : t.admin.saveChanges}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label className="block text-xs font-semibold text-[#0B192C]">
              Webhook URL (Google Apps Script / Make / Telegram)
            </label>
            <input
              type="url"
              value={draftPrivate.webhookUrl}
              onChange={(e) => setDraftPrivate({ ...draftPrivate, webhookUrl: e.target.value })}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-[#0B192C]">
              {isEn ? 'Default PRD Language' : 'Ngôn ngữ PRD mặc định'}
            </label>
            <select
              value={draftPrivate.defaultPrdLanguage}
              onChange={(e) =>
                setDraftPrivate({
                  ...draftPrivate,
                  defaultPrdLanguage: e.target.value as PrdLanguage,
                })
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B192C]"
            >
              <option value="bilingual">{t.admin.prdLangLabels.bilingual}</option>
              <option value="vi">{t.admin.prdLangLabels.vi}</option>
              <option value="en">{t.admin.prdLangLabels.en}</option>
            </select>
          </div>

          <div className="sm:col-span-3 flex items-end">
            <label className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-xs font-medium text-[#0B192C]">
              <span>{isEn ? 'Auto Webhook POST' : 'Tự gửi Webhook'}</span>
              <input
                type="checkbox"
                checked={draftPrivate.enableAutoWebhook}
                onChange={(e) =>
                  setDraftPrivate({ ...draftPrivate, enableAutoWebhook: e.target.checked })
                }
                className="h-4 w-4 accent-[#C8102E]"
              />
            </label>
          </div>
        </div>

        {/* Backend Custom Key-Value Configs */}
        <div className="border-t border-slate-200 pt-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#0B192C]">
                {isEn
                  ? 'Backend Custom Config Registry (Key-Value)'
                  : 'Bảng thông số Backend mở rộng (Key-Value)'}
              </p>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Used for PRD template defaults (e.g., prd_target_stack) and future backend integrations.'
                  : 'Dùng cho cấu hình xuất PRD (vd: prd_target_stack) và các tích hợp mở rộng về sau.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => addCustomEntry('private')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isEn ? 'Add Config' : 'Thêm thông số'}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {draftPrivate.customConfigs.map((entry) => (
              <div
                key={entry.id}
                className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 sm:grid-cols-12"
              >
                <input
                  type="text"
                  value={entry.key}
                  onChange={(e) => updateCustomEntry('private', entry.id, 'key', e.target.value)}
                  placeholder="backend_key"
                  className="sm:col-span-3 rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
                />
                <input
                  type="text"
                  value={entry.value}
                  onChange={(e) => updateCustomEntry('private', entry.id, 'value', e.target.value)}
                  placeholder={isEn ? 'Value' : 'Giá trị'}
                  className="sm:col-span-4 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B192C]"
                />
                <input
                  type="text"
                  value={entry.description}
                  onChange={(e) =>
                    updateCustomEntry('private', entry.id, 'description', e.target.value)
                  }
                  placeholder={isEn ? 'Operational note' : 'Ghi chú sử dụng'}
                  className="sm:col-span-4 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => removeCustomEntry('private', entry.id)}
                  aria-label="Remove entry"
                  className="sm:col-span-1 flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-400 hover:border-[#C8102E] hover:text-[#C8102E]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
      )}
    </div>
  );
}
