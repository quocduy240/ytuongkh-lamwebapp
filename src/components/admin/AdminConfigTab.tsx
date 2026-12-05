import { useEffect, useState } from 'react';
import { BarChart3, Loader2, Plus, RotateCcw, Save, Shield, Trash2 } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { DEFAULT_ADMIN_SETTINGS, DEFAULT_SITE_SETTINGS } from '../../data/defaultConfig';
import { saveAdminSettingsDoc, savePublicConfigDoc } from '../../services/firestoreService';
import {
  AdminIntegrationsSettings,
  AnalyticsProviderMode,
  CustomConfigEntry,
  Language,
  PrdLanguage,
  PublicSiteSettings,
} from '../../types/ideaForm';

interface AdminConfigTabProps {
  onNotify: (msg: string) => void;
}

export function AdminConfigTab({ onNotify }: AdminConfigTabProps) {
  const { lang, t, user, siteSettings, adminSettings } = useAppContext();
  const isEn = lang === 'en';

  const [draftPublic, setDraftPublic] = useState<PublicSiteSettings>(siteSettings);
  const [draftPrivate, setDraftPrivate] = useState<AdminIntegrationsSettings>(adminSettings);
  const [savingPublic, setSavingPublic] = useState(false);
  const [savingPrivate, setSavingPrivate] = useState(false);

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
      onNotify(t.admin.savedSuccess);
    } catch {
      onNotify(isEn ? 'Failed to save public settings.' : 'Lỗi khi lưu cấu hình Frontend.');
    } finally {
      setSavingPublic(false);
    }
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

  return (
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
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C] tabular-nums"
            />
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
  );
}
