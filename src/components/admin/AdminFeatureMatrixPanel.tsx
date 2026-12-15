import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Database,
  Layers,
  Plus,
  Server,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { DomainAdvancedFeature, Language } from '../../types/ideaForm';
import {
  ADVANCED_FEATURE_CATALOG,
  CF_BINDING_LABELS,
  compileSelectedFeaturesArchitecture,
  FEATURE_GROUP_META,
  type BlueprintFeatureGroup,
  type BlueprintFeatureSpec,
} from '../../data/demoFeatureCatalog';

const FEATURE_GROUP_ORDER: BlueprintFeatureGroup[] = [
  'conversion',
  'operations',
  'retention',
  'cloudflare_infra',
];

interface AdminFeatureMatrixPanelProps {
  features: DomainAdvancedFeature[];
  onChange: (next: DomainAdvancedFeature[]) => void;
  clientRequestedFeatureIds?: string[];
  industryLabel?: string;
  lang: Language;
  compact?: boolean;
}

type GroupFilter = 'all' | BlueprintFeatureGroup | 'custom';

interface MergedFeatureRow {
  feature: DomainAdvancedFeature;
  group: BlueprintFeatureGroup | 'custom';
  catalogSpec?: BlueprintFeatureSpec;
  isClientRequested: boolean;
  isCustom: boolean;
}

function buildMergedCatalogList(
  features: DomainAdvancedFeature[],
  clientRequestedFeatureIds: string[] | undefined,
  lang: Language
): MergedFeatureRow[] {
  const isEn = lang === 'en';
  const clientSet = new Set(clientRequestedFeatureIds || []);
  const incomingById = new Map<string, DomainAdvancedFeature>();
  for (const f of features) {
    incomingById.set(f.id, f);
  }

  const catalogIds = new Set<string>();
  const rows: MergedFeatureRow[] = [];

  for (const spec of ADVANCED_FEATURE_CATALOG) {
    catalogIds.add(spec.id);
    const existing = incomingById.get(spec.id);
    const isClientRequested = clientSet.has(spec.id);
    const feature: DomainAdvancedFeature = existing
      ? existing
      : {
          id: spec.id,
          title: isEn ? spec.titleEn : spec.title,
          category: isEn ? FEATURE_GROUP_META[spec.group].labelEn : FEATURE_GROUP_META[spec.group].labelVi,
          businessImpact: spec.businessImpact,
          implementationHint: spec.implementationHint,
          priority: spec.priority,
          selected: isClientRequested,
        };
    rows.push({
      feature,
      group: spec.group,
      catalogSpec: spec,
      isClientRequested,
      isCustom: false,
    });
  }

  // Keep any custom Admin features or legacy industry-specific items
  for (const feat of features) {
    if (catalogIds.has(feat.id)) continue;
    rows.push({
      feature: feat,
      group: 'custom',
      isClientRequested: clientSet.has(feat.id),
      isCustom: true,
    });
  }

  return rows;
}

export function AdminFeatureMatrixPanel({
  features,
  onChange,
  clientRequestedFeatureIds,
  industryLabel,
  lang,
  compact = false,
}: AdminFeatureMatrixPanelProps) {
  const isEn = lang === 'en';
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');
  const [expandedDetailId, setExpandedDetailId] = useState<string | null>(null);
  const [showAddCustom, setShowAddCustom] = useState<boolean>(false);
  const [customTitle, setCustomTitle] = useState<string>('');
  const [customImpact, setCustomImpact] = useState<string>('');
  const [customHint, setCustomHint] = useState<string>('');
  const [customUsesR2, setCustomUsesR2] = useState<boolean>(false);
  const [customUsesCron, setCustomUsesCron] = useState<boolean>(false);
  const [isMatrixExpanded, setIsMatrixExpanded] = useState<boolean>(!compact);

  const mergedRows = useMemo(
    () => buildMergedCatalogList(features, clientRequestedFeatureIds, lang),
    [features, clientRequestedFeatureIds, lang]
  );

  const mergedDomainFeatures = useMemo(
    () => mergedRows.map((r) => r.feature),
    [mergedRows]
  );

  const compiledArch = useMemo(
    () => compileSelectedFeaturesArchitecture(mergedDomainFeatures, clientRequestedFeatureIds),
    [mergedDomainFeatures, clientRequestedFeatureIds]
  );

  const selectedCount = compiledArch.selectedItems.length;
  const clientRequestedCount = useMemo(
    () => mergedRows.filter((r) => r.isClientRequested).length,
    [mergedRows]
  );
  const customCount = useMemo(
    () => mergedRows.filter((r) => r.isCustom).length,
    [mergedRows]
  );

  const visibleRows = useMemo(() => {
    if (groupFilter === 'all') return mergedRows;
    return mergedRows.filter((r) => r.group === groupFilter);
  }, [mergedRows, groupFilter]);

  const handleToggle = (featureId: string) => {
    const next = mergedRows.map((row) =>
      row.feature.id === featureId
        ? { ...row.feature, selected: !row.feature.selected }
        : row.feature
    );
    onChange(next);
  };

  const handleRemoveCustom = (featureId: string) => {
    const next = mergedRows
      .filter((row) => !(row.isCustom && row.feature.id === featureId))
      .map((row) => row.feature);
    onChange(next);
  };

  const handleAddCustomFeature = () => {
    const cleanTitle = customTitle.trim();
    if (cleanTitle.length < 3) return;
    const slug = cleanTitle
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28);
    const id = `custom-${slug || 'feature'}-${Date.now().toString(36).slice(-4)}`;
    const bindingTags = [
      'D1',
      'KV',
      ...(customUsesR2 ? ['R2 upload'] : []),
      ...(customUsesCron ? ['Cron scheduled'] : []),
    ].join(' + ');

    const newFeature: DomainAdvancedFeature = {
      id,
      title: cleanTitle,
      category: isEn ? 'Custom Feature' : 'Tính năng tùy biến',
      businessImpact:
        customImpact.trim() ||
        (isEn
          ? 'Tailored workflow requested by Admin for this client demo.'
          : 'Tính năng nghiệp vụ đặc thù do Quản trị viên bổ sung cho bản Demo này.'),
      implementationHint:
        customHint.trim() ||
        `Modular Clean Architecture (${bindingTags}) with graceful preview fallback.`,
      priority: 'recommended',
      selected: true,
    };

    onChange([...mergedDomainFeatures, newFeature]);
    setCustomTitle('');
    setCustomImpact('');
    setCustomHint('');
    setCustomUsesR2(false);
    setCustomUsesCron(false);
    setShowAddCustom(false);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="h-4 w-4 text-[#C8102E] shrink-0" aria-hidden="true" />
            <p className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
              {isEn
                ? `Advanced Feature Matrix & Blueprint Compiler (${industryLabel || 'Project'})`
                : `Ma trận Tính năng Nâng cao & Trình biên dịch Blueprint (${industryLabel || 'Dự án'})`}
            </p>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {isEn
              ? 'Checked modules automatically generate Clean Architecture folders, D1 SQL tables, API contracts, and wrangler.jsonc bindings.'
              : 'Mỗi tính năng được tick sẽ tự động sinh module Clean Architecture, bảng SQL D1, API contract và cấu hình wrangler.jsonc tương ứng.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {clientRequestedCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {clientRequestedCount} {isEn ? 'client-picked' : 'khách chọn từ Demo'}
            </span>
          )}
          <span className="font-mono text-[11px] font-bold text-[#0B192C] tabular-nums">
            {selectedCount}/{mergedRows.length} {isEn ? 'active' : 'đang bật'}
          </span>
          {compact && (
            <button
              type="button"
              onClick={() => setIsMatrixExpanded((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-[#FAFBFD] px-2.5 py-1 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
            >
              <span>{isMatrixExpanded ? (isEn ? 'Collapse' : 'Thu gọn') : (isEn ? 'Edit Features' : 'Chọn tính năng')}</span>
              {isMatrixExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Live Preview Strip: Cloudflare Bindings + Clean Arch Modules + D1 SQL Tables */}
      <div className="rounded-lg border border-slate-200 bg-[#FAFBFD] p-3 space-y-2.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {/* Bindings */}
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Server className="h-3 w-3 text-[#C8102E]" aria-hidden="true" />
              <span>Cloudflare Bindings</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {(['D1', 'KV', 'R2', 'CRON', 'TURNSTILE'] as const).map((tag) => {
                const active = compiledArch.cfBindings.includes(tag);
                return (
                  <span
                    key={tag}
                    title={CF_BINDING_LABELS[tag]}
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold border ${
                      active
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : 'border-slate-200 bg-white text-slate-400 line-through'
                    }`}
                  >
                    {tag}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Clean Architecture Modules */}
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Layers className="h-3 w-3 text-[#0B192C]" aria-hidden="true" />
              <span>Clean Arch Modules ({compiledArch.modules.length})</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {compiledArch.modules.length > 0 ? (
                compiledArch.modules.map((m) => (
                  <code
                    key={m.cleanArchModule}
                    className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0B192C]"
                  >
                    {m.cleanArchModule}
                  </code>
                ))
              ) : (
                <span className="text-[11px] text-slate-400">
                  {isEn ? 'Core catalog + leads only' : 'Chỉ gồm lõi danh mục + liên hệ'}
                </span>
              )}
            </div>
          </div>

          {/* D1 SQL Tables */}
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Database className="h-3 w-3 text-emerald-700" aria-hidden="true" />
              <span>D1 SQL Tables ({compiledArch.d1TableNames.length})</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {compiledArch.d1TableNames.length > 0 ? (
                compiledArch.d1TableNames.map((table) => (
                  <code
                    key={table}
                    className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-900"
                  >
                    {table}
                  </code>
                ))
              ) : (
                <code className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                  items · demo_feedbacks
                </code>
              )}
            </div>
          </div>
        </div>

        {compiledArch.apiEndpoints.length > 0 && (
          <div className="border-t border-slate-200/80 pt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
            <span className="font-mono font-bold uppercase text-slate-500">
              API ({compiledArch.apiEndpoints.length}):
            </span>
            {compiledArch.apiEndpoints.slice(0, 6).map((ep) => (
              <code
                key={ep}
                className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700 border border-slate-200"
              >
                {ep}
              </code>
            ))}
            {compiledArch.apiEndpoints.length > 6 && (
              <span className="font-mono text-slate-500">
                +{compiledArch.apiEndpoints.length - 6} endpoints
              </span>
            )}
          </div>
        )}
      </div>

      {/* Expandable 4-Group Checklist Matrix */}
      {isMatrixExpanded && (
        <div className="space-y-3">
          {/* Group Filter Tabs + Custom Feature Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setGroupFilter('all')}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  groupFilter === 'all'
                    ? 'border-[#0B192C] bg-[#0B192C] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                {isEn ? `All (${mergedRows.length})` : `Tất cả (${mergedRows.length})`}
              </button>
              {FEATURE_GROUP_ORDER.map((grp) => {
                const countInGroup = mergedRows.filter((r) => r.group === grp).length;
                const activeInGroup = mergedRows.filter(
                  (r) => r.group === grp && r.feature.selected
                ).length;
                return (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setGroupFilter(grp)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      groupFilter === grp
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {isEn ? FEATURE_GROUP_META[grp].labelEn : FEATURE_GROUP_META[grp].labelVi}{' '}
                    <span className="font-mono opacity-80">
                      ({activeInGroup}/{countInGroup})
                    </span>
                  </button>
                );
              })}
              {customCount > 0 && (
                <button
                  type="button"
                  onClick={() => setGroupFilter('custom')}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    groupFilter === 'custom'
                      ? 'border-[#C8102E] bg-[#C8102E] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {isEn ? `Custom (${customCount})` : `Tùy biến (${customCount})`}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAddCustom((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#0B192C] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Add Custom Feature' : 'Thêm tính năng tùy biến'}</span>
            </button>
          </div>

          {/* Inline Add Custom Feature Form */}
          {showAddCustom && (
            <div className="rounded-lg border border-[#0B192C]/25 bg-[#F8FAFC] p-3 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0B192C]">
                {isEn ? 'Add Custom Feature to Blueprint' : 'Thêm tính năng đặc thù vào bản thiết kế .md'}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Feature name (e.g. Lab Result Lookup Portal)...'
                      : 'Tên tính năng (VD: Tra cứu kết quả xét nghiệm / Đấu giá sản phẩm)...'
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
                <input
                  type="text"
                  value={customImpact}
                  onChange={(e) => setCustomImpact(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Business impact (optional)...'
                      : 'Giá trị kinh doanh mang lại (tùy chọn)...'
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3 text-[11px]">
                  <input
                    type="text"
                    value={customHint}
                    onChange={(e) => setCustomHint(e.target.value)}
                    placeholder={
                      isEn ? 'Technical hint (optional)...' : 'Gợi ý kỹ thuật / API (tùy chọn)...'
                    }
                    className="w-56 sm:w-64 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={customUsesR2}
                      onChange={(e) => setCustomUsesR2(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#C8102E]"
                    />
                    <span>Dùng R2 Upload</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={customUsesCron}
                      onChange={(e) => setCustomUsesCron(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#C8102E]"
                    />
                    <span>Dùng Cron Định kỳ</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddCustom(false)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {isEn ? 'Cancel' : 'Hủy'}
                  </button>
                  <button
                    type="button"
                    disabled={customTitle.trim().length < 3}
                    onClick={handleAddCustomFeature}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0B192C] px-3 py-1 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-40"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Add & Select' : 'Thêm & Bật ngay'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Feature Checklist Grid */}
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {visibleRows.map((row) => {
              const { feature, catalogSpec, isClientRequested, isCustom } = row;
              const isExpanded = expandedDetailId === feature.id;
              return (
                <div
                  key={feature.id}
                  className={`rounded-lg border p-3 text-xs transition-colors ${
                    feature.selected
                      ? 'border-[#0B192C] bg-[#F8FAFC]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      id={`feat-chk-${feature.id}`}
                      checked={feature.selected}
                      onChange={() => handleToggle(feature.id)}
                      className="mt-0.5 h-4 w-4 accent-[#C8102E] shrink-0 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <label
                          htmlFor={`feat-chk-${feature.id}`}
                          className="cursor-pointer font-bold text-[#0B192C] leading-snug"
                        >
                          {feature.title}
                        </label>
                        {isClientRequested && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-emerald-900">
                            {isEn ? 'Client Pick' : 'Khách chọn từ Demo'}
                          </span>
                        )}
                        {isCustom && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-900">
                            Custom
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-600 leading-snug">
                        {catalogSpec
                          ? isEn
                            ? catalogSpec.shortDescEn
                            : catalogSpec.shortDescVi
                          : feature.businessImpact}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex flex-wrap items-center gap-1">
                          {(catalogSpec?.cfBindings || ['D1']).map((b) => (
                            <span
                              key={b}
                              className="rounded border border-slate-200 bg-white px-1 py-0.5 font-mono text-[9px] font-semibold text-slate-600"
                            >
                              {b}
                            </span>
                          ))}
                          {catalogSpec && (
                            <code className="font-mono text-[10px] text-slate-500">
                              {catalogSpec.cleanArchModule}
                            </code>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDetailId((prev) => (prev === feature.id ? null : feature.id))
                            }
                            className="text-[10px] font-semibold text-[#0B192C] underline hover:text-[#C8102E]"
                          >
                            {isExpanded
                              ? isEn
                                ? 'Hide SQL'
                                : 'Ẩn chi tiết'
                              : isEn
                                ? 'SQL & Flow'
                                : 'Xem SQL & Luồng'}
                          </button>
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() => handleRemoveCustom(feature.id)}
                              aria-label={isEn ? 'Remove custom feature' : 'Xóa tính năng tùy biến'}
                              className="text-slate-400 hover:text-[#C8102E]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-2 rounded-md border border-slate-200 bg-white p-2.5 space-y-1.5 text-[11px]">
                          {catalogSpec && (
                            <p className="text-slate-700 leading-relaxed">
                              <strong className="text-[#0B192C]">
                                {isEn ? 'User flow: ' : 'Luồng trải nghiệm: '}
                              </strong>
                              {isEn ? catalogSpec.userFlowExampleEn : catalogSpec.userFlowExampleVi}
                            </p>
                          )}
                          <p className="text-slate-600">
                            <strong className="text-[#0B192C]">
                              {isEn ? 'Business impact: ' : 'Hiệu quả kinh doanh: '}
                            </strong>
                            {feature.businessImpact}
                          </p>
                          {catalogSpec?.apiEndpoints && catalogSpec.apiEndpoints.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {catalogSpec.apiEndpoints.map((ep) => (
                                <code
                                  key={ep}
                                  className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-800"
                                >
                                  {ep}
                                </code>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
