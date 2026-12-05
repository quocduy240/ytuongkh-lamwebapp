import { useEffect, useState } from 'react';
import { Eye, Link2, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { DEFAULT_CATALOG } from '../../data/defaultConfig';
import { savePublicConfigDoc } from '../../services/firestoreService';
import { CatalogConfig, CatalogOptionItem, DemoStyleId } from '../../types/ideaForm';
import { DesignStyleAnalyticsPanel } from './DesignStyleAnalyticsPanel';

interface AdminCatalogTabProps {
  onPreviewDemo: (styleId: DemoStyleId) => void;
  onNotify: (msg: string) => void;
}

type CatalogSectionKey =
  | 'visualStyles'
  | 'websiteTypes'
  | 'features'
  | 'designBudgets'
  | 'maintenanceBudgets';

const DEMO_OPTIONS: { id: '' | DemoStyleId; label: string }[] = [
  { id: '', label: '— None —' },
  { id: 'minimal_modern', label: 'Demo: Minimal & Modern' },
  { id: 'luxury_premium', label: 'Demo: Luxury & Editorial' },
  { id: 'nail_spa_beauty', label: 'Demo: Nail & Spa Beauty' },
  { id: 'tech_dark', label: 'Demo: Tech Dark Mode' },
  { id: 'friendly_creative', label: 'Demo: Friendly & Vibrant' },
  { id: 'corporate_pro', label: 'Demo: Executive Corporate' },
];

export function AdminCatalogTab({ onPreviewDemo, onNotify }: AdminCatalogTabProps) {
  const { lang, t, user, catalog, buildShareableDemoUrl } = useAppContext();
  const isEn = lang === 'en';

  const [draft, setDraft] = useState<CatalogConfig>(catalog);
  const [activeSection, setActiveSection] = useState<CatalogSectionKey>('visualStyles');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(catalog);
  }, [catalog]);

  const sectionTabs: { key: CatalogSectionKey; vi: string; en: string }[] = [
    { key: 'visualStyles', vi: 'Phong cách & Link Demo', en: 'Styles & Demo Links' },
    { key: 'websiteTypes', vi: 'Loại hình Website', en: 'Website Categories' },
    { key: 'features', vi: 'Tính năng (Checklist)', en: 'Feature Checklist' },
    { key: 'designBudgets', vi: 'Ngân sách Thiết kế', en: 'Build Budgets' },
    { key: 'maintenanceBudgets', vi: 'Ngân sách Duy trì', en: 'Annual Budgets' },
  ];

  const items = draft[activeSection];

  const updateItem = (id: string, patch: Partial<CatalogOptionItem>) => {
    setDraft((prev) => ({
      ...prev,
      [activeSection]: prev[activeSection].map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const addNewItem = () => {
    const id = `custom_${Date.now().toString(36)}`;
    const newItem: CatalogOptionItem = {
      id,
      label: { vi: 'Mục mới (VI)', en: 'New Option (EN)' },
      desc: { vi: 'Mô tả ngắn tiếng Việt', en: 'Short English description' },
      enabled: true,
      customDemoUrl: '',
    };
    setDraft((prev) => ({
      ...prev,
      [activeSection]: [...prev[activeSection], newItem],
    }));
  };

  const removeItem = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      [activeSection]: prev[activeSection].filter((item) => item.id !== id),
    }));
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await savePublicConfigDoc('catalog', draft, user.uid);
      onNotify(t.admin.savedSuccess);
    } catch {
      onNotify(isEn ? 'Failed to save catalog.' : 'Lỗi khi lưu danh mục.');
    } finally {
      setSaving(false);
    }
  };

  const copyZaloUrl = async (item: CatalogOptionItem) => {
    const url =
      item.customDemoUrl?.trim() ||
      (item.demoStyleId ? buildShareableDemoUrl(item.demoStyleId, lang) : '');
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      onNotify(t.demo.copiedLink);
    } catch {
      onNotify(url);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {sectionTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveSection(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeSection === tab.key
                  ? 'bg-[#0B192C] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-400'
              }`}
            >
              {isEn ? tab.en : tab.vi}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={addNewItem}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isEn ? 'Add Option' : 'Thêm mục mới'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDraft(DEFAULT_CATALOG)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:border-[#0B192C] whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.admin.resetDefaults}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>{saving ? t.admin.saving : t.admin.saveChanges}</span>
          </button>
        </div>
      </div>

      {/* Design Style Popularity & Page View Analytics (shown on Styles & Demo Links tab) */}
      {activeSection === 'visualStyles' && (
        <DesignStyleAnalyticsPanel onPreviewDemo={onPreviewDemo} />
      )}

      {/* Bilingual Item Cards */}
      <div className="space-y-4">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-semibold text-slate-500">ID: {item.id}</span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0B192C]">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={(e) => updateItem(item.id, { enabled: e.target.checked })}
                    className="h-4 w-4 accent-[#C8102E]"
                  />
                  <span>{isEn ? 'Visible on Frontend' : 'Hiển thị trên Frontend'}</span>
                </label>
              </div>

              <div className="flex items-center gap-2">
                {item.demoStyleId && (
                  <>
                    <button
                      type="button"
                      onClick={() => onPreviewDemo(item.demoStyleId!)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{t.step2.previewDemoBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyZaloUrl(item)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C] whitespace-nowrap"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>{t.step2.copyDemoLinkBtn}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  aria-label={`Delete ${item.id}`}
                  className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-400 hover:border-[#C8102E] hover:text-[#C8102E]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#0B192C]">
                  Tiếng Việt (VI) — Nhãn hiển thị
                </label>
                <input
                  type="text"
                  value={item.label.vi}
                  onChange={(e) =>
                    updateItem(item.id, { label: { ...item.label, vi: e.target.value } })
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B192C]">
                  English (EN) — Display Label
                </label>
                <input
                  type="text"
                  value={item.label.en}
                  onChange={(e) =>
                    updateItem(item.id, { label: { ...item.label, en: e.target.value } })
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C]"
                />
              </div>

              {item.desc && (
                <>
                  <div>
                    <label className="block text-xs text-slate-500">Mô tả ngắn (VI)</label>
                    <input
                      type="text"
                      value={item.desc.vi}
                      onChange={(e) =>
                        updateItem(item.id, {
                          desc: { vi: e.target.value, en: item.desc?.en || '' },
                        })
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500">Short Description (EN)</label>
                    <input
                      type="text"
                      value={item.desc.en}
                      onChange={(e) =>
                        updateItem(item.id, {
                          desc: { vi: item.desc?.vi || '', en: e.target.value },
                        })
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700"
                    />
                  </div>
                </>
              )}

              {(activeSection === 'visualStyles' ||
                activeSection === 'websiteTypes' ||
                activeSection === 'features') && (
                <>
                  <div>
                    <label className="block text-xs text-slate-500">
                      {isEn ? 'Built-in Demo Route (ytuongkh.duyvo.win)' : 'Trang Demo nội bộ gắn kèm'}
                    </label>
                    <select
                      value={item.demoStyleId || ''}
                      onChange={(e) =>
                        updateItem(item.id, {
                          demoStyleId: (e.target.value || undefined) as DemoStyleId | undefined,
                        })
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C]"
                    >
                      {DEMO_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-500">
                      {isEn
                        ? 'Custom External Demo URL (optional override)'
                        : 'Link Demo ngoài tùy chỉnh (nếu muốn gắn thêm)'}
                    </label>
                    <input
                      type="url"
                      value={item.customDemoUrl || ''}
                      onChange={(e) => updateItem(item.id, { customDemoUrl: e.target.value })}
                      placeholder="https://..."
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
