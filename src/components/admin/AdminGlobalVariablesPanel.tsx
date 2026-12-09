import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Database,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  fetchGlobalVariables,
  saveGlobalVariables,
  type GlobalVariableWithUsage,
} from '../../services/cmsDynamicService';
import type { CoreGlobalVariable } from '../../types/corePlatform';

interface AdminGlobalVariablesPanelProps {
  onNotify?: (msg: string) => void;
}

type GroupKey = CoreGlobalVariable['category'];

const GROUP_LABELS: Record<GroupKey, { title: string; subtitle: string; badgeClass: string }> = {
  pricing: {
    title: 'Giá & Gói sản phẩm',
    subtitle: 'Tự động cập nhật giá trị trong toàn bộ chuỗi 60 bài viết & bảng giá nhúng.',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
  stats: {
    title: 'Chỉ số cam kết & Hiệu năng',
    subtitle: 'Thời gian dựng Demo 0đ, mốc hiệu suất Core Web Vitals, uptime Cloudflare.',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  promo: {
    title: 'Ưu đãi & CTA',
    subtitle: 'Thông điệp khuyến mãi đang chạy, tự động đổi đồng loạt trên mọi bài viết.',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  brand: {
    title: 'Thương hiệu & Watermark',
    subtitle: 'Nhãn thương hiệu đóng dấu ảnh R2 (DemoWeb0đ), tên miền và định vị.',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  contact: {
    title: 'Liên hệ & Hotline',
    subtitle: 'Số điện thoại, Zalo, email tư vấn hiển thị đồng bộ trên các bài viết.',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  general: {
    title: 'Biến chung khác',
    subtitle: 'Các tham số tùy biến bổ sung dùng trong bài viết CMS.',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export function AdminGlobalVariablesPanel({ onNotify }: AdminGlobalVariablesPanelProps) {
  const [variables, setVariables] = useState<GlobalVariableWithUsage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add custom variable form
  const [showAddRow, setShowAddRow] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newValVi, setNewValVi] = useState('');
  const [newValEn, setNewValEn] = useState('');
  const [newGroup, setNewGroup] = useState<GroupKey>('pricing');

  const loadVariables = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchGlobalVariables(true);
      setVariables(list);
      setDirty(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách biến toàn cục.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadVariables();
  }, []);

  const grouped = useMemo(() => {
    const map: Record<GroupKey, GlobalVariableWithUsage[]> = {
      pricing: [],
      stats: [],
      promo: [],
      brand: [],
      contact: [],
      general: [],
    };
    for (const v of variables) {
      const g: GroupKey =
        v.category === 'pricing' ||
        v.category === 'stats' ||
        v.category === 'promo' ||
        v.category === 'brand' ||
        v.category === 'contact' ||
        v.category === 'general'
          ? v.category
          : 'general';
      map[g].push(v);
    }
    return map;
  }, [variables]);

  const handleFieldChange = (
    varKey: string,
    field: 'label' | 'valueVi' | 'valueEn' | 'category',
    value: string,
  ) => {
    setVariables((prev) =>
      prev.map((item) => (item.varKey === varKey ? { ...item, [field]: value } : item)),
    );
    setDirty(true);
  };

  const handleAddCustomVariable = () => {
    const cleanKey = newKey
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_');
    if (!cleanKey || cleanKey.length < 2) {
      setError('Mã biến phải có ít nhất 2 ký tự (chữ thường, số, gạch dưới).');
      return;
    }
    if (variables.some((v) => v.varKey === cleanKey)) {
      setError(`Mã biến "{{var.${cleanKey}}}" đã tồn tại.`);
      return;
    }
    const nowIso = new Date().toISOString();
    setVariables((prev) => [
      ...prev,
      {
        varKey: cleanKey,
        label: newLabel.trim() || cleanKey,
        valueVi: newValVi.trim() || '—',
        valueEn: newValEn.trim() || newValVi.trim() || '—',
        category: newGroup,
        description: '',
        updatedBy: 'admin',
        updatedAt: nowIso,
        usageCount: 0,
      },
    ]);
    setNewKey('');
    setNewLabel('');
    setNewValVi('');
    setNewValEn('');
    setShowAddRow(false);
    setDirty(true);
    setError(null);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setError(null);
    try {
      const result = await saveGlobalVariables(
        variables.map((v) => ({
          varKey: v.varKey,
          label: v.label,
          valueVi: v.valueVi,
          valueEn: v.valueEn,
          category: v.category,
          description: v.description || '',
        })),
      );
      // Merge usage counts back
      const usageMap = new Map(variables.map((v) => [v.varKey, v.usageCount || 0]));
      setVariables(
        result.variables.map((v) => ({
          ...v,
          usageCount: usageMap.get(v.varKey) || 0,
        })),
      );
      setDirty(false);
      onNotify?.(
        `Đã lưu ${result.variables.length} Biến Toàn cục (SSOT) lên Cloudflare D1${
          result.kvPersisted ? ' & đồng bộ KV toàn trang' : ''
        }.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lưu biến toàn cục thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyToken = (varKey: string) => {
    const token = `{{var.${varKey}}}`;
    void navigator.clipboard?.writeText(token);
    setCopiedKey(varKey);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-red-600 text-white">
                <Database className="h-4 w-4" />
              </span>
              <h3 className="text-base font-bold text-slate-900">
                Biến Toàn cục (SSOT — Single Source of Truth)
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Sửa 1 chỗ tại đây → tự động đồng bộ ngay trên toàn bộ chuỗi 60 bài viết dùng token{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-red-700">
                {'{{var.<key>}}'}
              </code>
              . Không bao giờ lệch giá hoặc thông số cam kết.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddRow((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm biến mới
            </button>
            <button
              type="button"
              onClick={() => void loadVariables()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Tải lại
            </button>
            <button
              type="button"
              onClick={() => void handleSaveAll()}
              disabled={saving || loading}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm transition ${
                dirty
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-slate-900 hover:bg-slate-800'
              } disabled:opacity-60`}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Lưu & Đồng bộ Toàn trang
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {showAddRow && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Sparkles className="h-3.5 w-3.5 text-red-600" />
              Khai báo Biến Toàn cục mới
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="Mã biến (vd: promo_tet)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
              />
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Tên mô tả"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
              <input
                type="text"
                value={newValVi}
                onChange={(e) => setNewValVi(e.target.value)}
                placeholder="Giá trị Tiếng Việt"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
              <input
                type="text"
                value={newValEn}
                onChange={(e) => setNewValEn(e.target.value)}
                placeholder="Giá trị English"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
              <div className="flex gap-2">
                <select
                  value={newGroup}
                  onChange={(e) => setNewGroup(e.target.value as GroupKey)}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900"
                >
                  <option value="pricing">Giá & Gói</option>
                  <option value="stats">Cam kết & Hiệu năng</option>
                  <option value="promo">Ưu đãi</option>
                  <option value="brand">Thương hiệu</option>
                  <option value="contact">Liên hệ</option>
                  <option value="general">Khác</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddCustomVariable}
                  className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Thêm
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-red-600" />
          Đang tải biến SSOT từ Cloudflare D1...
        </div>
      ) : (
        <div className="space-y-4">
          {(Object.keys(GROUP_LABELS) as GroupKey[]).map((groupKey) => {
            const list = grouped[groupKey];
            if (list.length === 0) return null;
            const meta = GROUP_LABELS[groupKey];
            return (
              <div
                key={groupKey}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
                  <div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                    >
                      <Tag className="h-3 w-3" />
                      {meta.title} ({list.length})
                    </span>
                    <p className="mt-1 text-xs text-slate-500">{meta.subtitle}</p>
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {list.map((item) => (
                    <div
                      key={item.varKey}
                      className="grid gap-3 px-5 py-3.5 lg:grid-cols-12 lg:items-center"
                    >
                      <div className="lg:col-span-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyToken(item.varKey)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                            title="Sao chép token chèn vào bài viết"
                          >
                            {`{{var.${item.varKey}}}`}
                            {copiedKey === item.varKey ? (
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3 text-slate-400" />
                            )}
                          </button>
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                            Đang hiển thị ở {item.usageCount ?? 0} bài viết
                          </span>
                        </div>
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) => handleFieldChange(item.varKey, 'label', e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-xs font-semibold text-slate-700 hover:border-slate-200 focus:border-red-400 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div className="lg:col-span-4">
                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Giá trị (Tiếng Việt)
                        </label>
                        <input
                          type="text"
                          value={item.valueVi}
                          onChange={(e) =>
                            handleFieldChange(item.varKey, 'valueVi', e.target.value)
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-red-500 focus:outline-none"
                        />
                      </div>

                      <div className="lg:col-span-4">
                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Value (English)
                        </label>
                        <input
                          type="text"
                          value={item.valueEn}
                          onChange={(e) =>
                            handleFieldChange(item.varKey, 'valueEn', e.target.value)
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-red-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
