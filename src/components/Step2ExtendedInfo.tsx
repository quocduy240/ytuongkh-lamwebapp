import { ChangeEvent, DragEvent, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Eye,
  ImagePlus,
  Link2,
  Loader2,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { AI_AUTOMATION_SUBTASKS } from '../data/defaultConfig';
import {
  DemoStyleId,
  DomainStatus,
  IdeaFormData,
  UploadedAsset,
  ValidationErrors,
} from '../types/ideaForm';
import { compressImage } from '../utils/imageCompressor';
import { InfoTooltip } from './InfoTooltip';

interface Step2ExtendedInfoProps {
  data: IdeaFormData;
  errors: ValidationErrors;
  onChange: <K extends keyof IdeaFormData>(field: K, value: IdeaFormData[K]) => void;
  onPreviewDemo: (styleId: DemoStyleId) => void;
  onNotify: (msg: string) => void;
}

export function Step2ExtendedInfo({
  data,
  errors,
  onChange,
  onPreviewDemo,
  onNotify,
}: Step2ExtendedInfoProps) {
  const { lang, t, catalog, siteSettings } = useAppContext();
  const [customColor, setCustomColor] = useState('#0B192C');
  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const compressionCfg = siteSettings.compression;
  const maxUploadFiles = Math.max(1, Math.min(10, compressionCfg?.maxFiles || 5));
  const maxImageMB = Math.max(1, siteSettings.maxImageSizeMB || 2);
  const maxImageBytes = maxImageMB * 1024 * 1024;
  const maxRefLinks = Math.max(1, Math.min(5, siteSettings.maxReferenceLinks || 3));

  const visibleFeatures = catalog.features.filter(
    (f) => f.enabled && (siteSettings.enableAiChatbotOption || f.id !== 'ai_chatbot')
  );
  const visibleStyles = catalog.visualStyles.filter((s) => s.enabled);
  const visibleDomains = catalog.domainOptions.filter((d) => d.enabled);
  const visibleDesignBudgets = catalog.designBudgets.filter((b) => b.enabled);
  const visibleMaintBudgets = catalog.maintenanceBudgets.filter((b) => b.enabled);

  const toggleFeature = (featureId: string) => {
    const exists = data.features.includes(featureId);
    if (featureId === 'unsure_features') {
      onChange('features', exists ? [] : ['unsure_features']);
      onChange('aiAutomationTasks', []);
      return;
    }
    const withoutUnsure = data.features.filter((f) => f !== 'unsure_features');
    const updated = exists
      ? withoutUnsure.filter((f) => f !== featureId)
      : [...withoutUnsure, featureId];
    onChange('features', updated);

    if (featureId === 'ai_web_automation') {
      if (exists) {
        onChange('aiAutomationTasks', []);
      } else if (data.aiAutomationTasks.length === 0) {
        onChange('aiAutomationTasks', ['ai_auto_blog', 'ai_auto_seo']);
      }
    }
  };

  const toggleAiAutomationTask = (taskId: string) => {
    const exists = data.aiAutomationTasks.includes(taskId);
    const updated = exists
      ? data.aiAutomationTasks.filter((id) => id !== taskId)
      : [...data.aiAutomationTasks, taskId];
    onChange('aiAutomationTasks', updated);
  };

  const toggleColor = (hex: string) => {
    const normalized = hex.toUpperCase();
    const exists = data.brandColors.some((c) => c.toUpperCase() === normalized);
    if (exists) {
      onChange(
        'brandColors',
        data.brandColors.filter((c) => c.toUpperCase() !== normalized)
      );
      return;
    }
    if (data.brandColors.length >= 2) {
      onChange('brandColors', [data.brandColors[1], normalized]);
      return;
    }
    onChange('brandColors', [...data.brandColors, normalized]);
  };

  const addCustomColor = () => {
    const normalized = customColor.toUpperCase();
    if (data.brandColors.some((c) => c.toUpperCase() === normalized)) return;
    if (data.brandColors.length >= 2) {
      onChange('brandColors', [data.brandColors[1], normalized]);
    } else {
      onChange('brandColors', [...data.brandColors, normalized]);
    }
  };

  const updateReferenceLink = (id: string, field: 'url' | 'note', value: string) => {
    onChange(
      'referenceLinks',
      data.referenceLinks.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const addReferenceLink = () => {
    if (data.referenceLinks.length >= maxRefLinks) return;
    onChange('referenceLinks', [
      ...data.referenceLinks,
      { id: `ref-${Date.now()}`, url: '', note: '' },
    ]);
  };

  const removeReferenceLink = (id: string) => {
    if (data.referenceLinks.length <= 1) {
      onChange('referenceLinks', [{ id: 'ref-1', url: '', note: '' }]);
      return;
    }
    onChange(
      'referenceLinks',
      data.referenceLinks.filter((item) => item.id !== id)
    );
  };

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadNotice(null);

    const remainingSlots = maxUploadFiles - data.uploadedAssets.length;
    if (remainingSlots <= 0) {
      setUploadNotice(
        lang === 'en'
          ? `Maximum of ${maxUploadFiles} images reached. Remove one to add another.`
          : `Bạn đã tải lên tối đa ${maxUploadFiles} ảnh. Hãy xóa bớt nếu muốn thêm ảnh khác.`
      );
      return;
    }

    const incomingFiles = Array.from(fileList);
    if (incomingFiles.length > remainingSlots) {
      setUploadNotice(
        lang === 'en'
          ? `Only ${maxUploadFiles} images are allowed. Extra files were skipped.`
          : `Hệ thống giới hạn tối đa ${maxUploadFiles} ảnh. Các ảnh vượt quá đã được bỏ qua.`
      );
    }

    const files = incomingFiles.slice(0, remainingSlots);
    const nonImages = files.filter((f) => !f.type.startsWith('image/'));
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));

    if (nonImages.length > 0) {
      setUploadNotice(
        lang === 'en'
          ? 'Only image files (PNG, JPG, WebP, SVG) are supported.'
          : 'Chỉ hỗ trợ định dạng hình ảnh (PNG, JPG, WebP, SVG).'
      );
    }

    if (imageFiles.length === 0) return;

    setIsCompressing(true);
    try {
      const compressedAssets: UploadedAsset[] = [];
      for (const file of imageFiles) {
        const result = await compressImage(file, compressionCfg);
        const compressedBytes = result.sizeKB * 1024;
        compressedAssets.push({
          id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: result.name,
          size: compressedBytes,
          sizeKB: result.sizeKB,
          type: result.mimeType,
          dataUrl: result.base64,
          isOversized: compressedBytes > maxImageBytes,
          compressed: Boolean(compressionCfg?.enabled),
          width: result.width,
          height: result.height,
          aspectRatio: result.aspectRatio,
          extractedColors: result.extractedColors,
        });
      }

      if (compressedAssets.some((a) => a.isOversized)) {
        setUploadNotice(
          lang === 'en'
            ? `Heads up: An image still exceeds ${maxImageMB}MB after optimization.`
            : `Lưu ý: Có ảnh vẫn vượt quá ${maxImageMB}MB sau khi tối ưu.`
        );
      }

      onChange('uploadedAssets', [...data.uploadedAssets, ...compressedAssets]);
    } catch {
      setUploadNotice(
        lang === 'en'
          ? 'Could not optimize one or more image files. Please try again with PNG/JPG.'
          : 'Không thể xử lý một số tệp hình ảnh. Vui lòng thử lại với ảnh PNG/JPG.'
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    void processFiles(e.target.files);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void processFiles(e.dataTransfer.files);
  };

  const removeAsset = (id: string) => {
    onChange(
      'uploadedAssets',
      data.uploadedAssets.filter((item) => item.id !== id)
    );
  };

  const oversizedCount = data.uploadedAssets.filter((a) => a.isOversized).length;

  // Aggregate unique 0-token extracted dominant colors across uploaded images
  const detectedImageColors = Array.from(
    new Set(
      data.uploadedAssets.flatMap((a) => (Array.isArray(a.extractedColors) ? a.extractedColors : []))
    )
  ).slice(0, 4);

  const applyDetectedPalette = () => {
    if (detectedImageColors.length === 0) return;
    onChange('brandColors', detectedImageColors.slice(0, 2));
    onNotify(t.step2.aiVisionAppliedToast);
  };

  return (
    <div className="space-y-10">
      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-sm text-slate-600">
        {t.step2.optionalBannerPrefix}{' '}
        <strong className="font-semibold text-[#0B192C]">{t.step2.optionalBannerStrong}</strong>
        {t.step2.optionalBannerSuffix}{' '}
        <strong className="font-semibold text-[#0B192C]">{t.step2.optionalBannerAdvice}</strong>.
      </div>

      {/* 1. Desired Features */}
      <section>
        <div className="flex items-center gap-2 pb-4 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-[#0B192C] sm:text-xl">
            {t.step2.sec1Title}
          </h2>
          <InfoTooltip guideKey="features" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visibleFeatures.map((feature) => {
            const isChecked = data.features.includes(feature.id);
            return (
              <div
                key={feature.id}
                onClick={() => toggleFeature(feature.id)}
                role="checkbox"
                aria-checked={isChecked}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleFeature(feature.id);
                  }
                }}
                className={`flex min-h-[88px] cursor-pointer items-start gap-3.5 rounded-xl border p-4 transition-all ${
                  isChecked
                    ? 'border-[#0B192C] bg-[#0B192C]/[0.04] ring-1 ring-[#0B192C]'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                    isChecked
                      ? 'border-[#C8102E] bg-[#C8102E] text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="font-display text-sm font-bold text-[#0B192C]">
                      {feature.label[lang]}
                    </span>
                    {feature.tooltipKey && <InfoTooltip guideKey={feature.tooltipKey} compact />}
                  </div>
                  {feature.desc && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {feature.desc[lang]}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* AI Auto-Pilot Sub-task selector when ai_web_automation is enabled */}
        {data.features.includes('ai_web_automation') && (
          <div className="mt-4 rounded-xl border border-[#0B192C]/20 bg-[#F8FAFC] p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0B192C] sm:text-sm">
              <Sparkles className="h-4 w-4 text-[#C8102E] shrink-0" aria-hidden="true" />
              <span>{t.step2.aiAutoSubTitle}</span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {AI_AUTOMATION_SUBTASKS.map((task) => {
                const active = data.aiAutomationTasks.includes(task.id);
                return (
                  <button
                    key={task.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleAiAutomationTask(task.id)}
                    className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-all ${
                      active
                        ? 'border-[#0B192C] bg-white ring-1 ring-[#0B192C]'
                        : 'border-slate-200 bg-white/70 hover:border-slate-400'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        active
                          ? 'border-[#C8102E] bg-[#C8102E] text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {active && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-[#0B192C]">
                        {task.label[lang]}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">
                        {task.desc[lang]}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-4">
          <label htmlFor="otherFeature" className="block text-sm font-medium text-[#0B192C]">
            {t.step2.otherFeatureLabel}{' '}
            <span className="font-normal text-slate-400">{t.step1.optionalTag}</span>
          </label>
          <input
            id="otherFeature"
            type="text"
            value={data.otherFeature}
            onChange={(e) => onChange('otherFeature', e.target.value)}
            placeholder={t.step2.otherFeaturePh}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
          />
        </div>
      </section>

      {/* 2. Visual Style & Colors + Live Interactive Demo Buttons */}
      <section>
        <div className="flex items-center gap-2 pb-4 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-[#0B192C] sm:text-xl">
            {t.step2.sec2Title}
          </h2>
          <InfoTooltip guideKey="visualStyle" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleStyles.map((style) => {
            const isSelected = data.visualStyle === style.id;
            return (
              <div
                key={style.id}
                onClick={() => onChange('visualStyle', style.id)}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onChange('visualStyle', style.id);
                  }
                }}
                className={`flex cursor-pointer flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                  isSelected
                    ? 'border-[#0B192C] bg-[#0B192C]/[0.04] ring-1 ring-[#0B192C]'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      {(style.swatches || []).map((hex) => (
                        <span
                          key={hex}
                          className="h-4 w-4 rounded-sm border border-slate-300/80"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        isSelected
                          ? 'border-[#C8102E] bg-[#C8102E] text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                  </div>
                  <p className="mt-3 font-display text-sm font-bold text-[#0B192C]">
                    {style.label[lang]}
                  </p>
                  {style.desc && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {style.desc[lang]}
                    </p>
                  )}
                </div>

                {siteSettings.enableDemoShowcase && style.demoStyleId && (
                  <div className="mt-4 flex items-center justify-start gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreviewDemo(style.demoStyleId!);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#C8102E] hover:underline whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.step2.previewDemoBtn}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Brand Color Picker */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#0B192C]">{t.step2.colorTitle}</p>
              <p className="mt-0.5 text-xs text-slate-500">{t.step2.colorSubtitle}</p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {t.step2.selectedColorsCount}: {data.brandColors.length}/2 {t.step2.colorUnit}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {catalog.presetColors.map((color) => {
              const active = data.brandColors.some(
                (c) => c.toUpperCase() === color.hex.toUpperCase()
              );
              return (
                <button
                  key={color.hex}
                  type="button"
                  onClick={() => toggleColor(color.hex)}
                  aria-pressed={active}
                  className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#0B192C] bg-white text-[#0B192C] ring-1 ring-[#0B192C]'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <span
                    className="h-5 w-5 shrink-0 rounded border border-black/10"
                    style={{ backgroundColor: color.hex }}
                  />
                  <span className="truncate">{color.name[lang]}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <label
                htmlFor="customColorPicker"
                className="text-xs font-medium text-slate-600 whitespace-nowrap"
              >
                {t.step2.customColorLabel}
              </label>
              <input
                id="customColorPicker"
                type="color"
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
                className="h-9 w-11 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
              />
              <span className="font-mono text-xs text-slate-600 uppercase tabular-nums">
                {customColor}
              </span>
              <button
                type="button"
                onClick={addCustomColor}
                className="rounded-md border border-[#0B192C] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                {t.step2.addColorBtn}
              </button>
            </div>

            {data.brandColors.length > 0 && (
              <div className="flex flex-wrap items-center gap-3">
                {data.brandColors.map((hex) => (
                  <div
                    key={hex}
                    className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs"
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-sm border border-black/10"
                      style={{ backgroundColor: hex }}
                    />
                    <span className="font-mono text-[#0B192C] uppercase tabular-nums">{hex}</span>
                    <button
                      type="button"
                      onClick={() => toggleColor(hex)}
                      aria-label={`Remove ${hex}`}
                      className="text-slate-400 hover:text-[#C8102E]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. References & Image Uploads */}
      <section>
        <div className="flex items-center gap-2 pb-4 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-[#0B192C] sm:text-xl">
            {t.step2.sec3Title}
          </h2>
          <InfoTooltip guideKey="referenceLinks" />
        </div>

        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-[#0B192C]">
              {t.step2.refLinksTitle} ({t.step2.maxPrefix} {maxRefLinks})
            </p>
            {data.referenceLinks.length < maxRefLinks && (
              <button
                type="button"
                onClick={addReferenceLink}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.step2.addRefLinkBtn}</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            {data.referenceLinks.map((link, index) => {
              const linkError = errors.referenceLinks?.[link.id];
              return (
                <div
                  key={link.id}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-12"
                >
                  <div className="sm:col-span-5">
                    <label
                      htmlFor={`ref-url-${link.id}`}
                      className="block text-xs font-medium text-slate-600"
                    >
                      {t.step2.refUrlLabel} #{index + 1}
                    </label>
                    <div className="relative mt-1">
                      <Link2
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id={`ref-url-${link.id}`}
                        type="url"
                        value={link.url}
                        onChange={(e) => updateReferenceLink(link.id, 'url', e.target.value)}
                        placeholder="https://example.com"
                        className={`block w-full rounded-lg border bg-white py-2.5 pl-9 pr-3 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none ${
                          linkError ? 'border-[#C8102E]' : 'border-slate-300'
                        }`}
                      />
                    </div>
                    {linkError && (
                      <p role="alert" className="mt-1 text-xs font-medium text-[#C8102E]">
                        {linkError}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-6">
                    <label
                      htmlFor={`ref-note-${link.id}`}
                      className="block text-xs font-medium text-slate-600"
                    >
                      {t.step2.refNoteLabel}
                    </label>
                    <input
                      id={`ref-note-${link.id}`}
                      type="text"
                      value={link.note}
                      onChange={(e) => updateReferenceLink(link.id, 'note', e.target.value)}
                      placeholder={t.step2.refNotePh}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-end justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => removeReferenceLink(link.id)}
                      aria-label={`Remove reference link ${index + 1}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:border-[#C8102E] hover:text-[#C8102E] transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Image Uploader (Controlled by Backend Feature Flag & PRD2 Canvas Compression) */}
        {siteSettings.enableImageUpload && (
          <div className="mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label className="text-sm font-medium text-[#0B192C]">{t.step2.uploadLabel}</label>
              <span className="text-xs text-slate-500 tabular-nums">
                {data.uploadedAssets.length}/{maxUploadFiles}{' '}
                {lang === 'en' ? 'images' : 'ảnh'}
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => !isCompressing && fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isCompressing) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
                isDragging
                  ? 'border-[#C8102E] bg-[#C8102E]/[0.03]'
                  : 'border-slate-300 bg-[#F8FAFC] hover:border-[#0B192C]'
              } ${isCompressing ? 'opacity-75 pointer-events-none' : ''}`}
            >
              {isCompressing ? (
                <>
                  <Loader2 className="h-7 w-7 animate-spin text-[#C8102E]" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-semibold text-[#0B192C]">
                    {t.step3.compressingImages}
                  </p>
                </>
              ) : (
                <>
                  <ImagePlus className="h-7 w-7 text-slate-500" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-semibold text-[#0B192C]">{t.step2.uploadCta}</p>
                  <p className="mt-1 text-xs text-slate-500">{t.step2.uploadSub}</p>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                disabled={isCompressing}
                onChange={handleFileInput}
                className="hidden"
              />
            </div>

            {(uploadNotice || oversizedCount > 0) && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <span>
                  {uploadNotice ||
                    (lang === 'en'
                      ? `${oversizedCount} uploaded image(s) exceed ${maxImageMB}MB.`
                      : `Hiện có ${oversizedCount} ảnh vượt quá ${maxImageMB}MB.`)}
                </span>
              </div>
            )}

            {data.uploadedAssets.length > 0 && (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                  {data.uploadedAssets.map((asset) => {
                    const displayKB = asset.sizeKB || Math.max(1, Math.round(asset.size / 1024));
                    return (
                      <div
                        key={asset.id}
                        className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                          <img
                            src={asset.dataUrl}
                            alt={asset.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="p-2.5">
                          <p className="truncate text-xs font-medium text-[#0B192C]" title={asset.name}>
                            {asset.name}
                          </p>
                          <p
                            className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                              asset.isOversized ? 'font-semibold text-amber-700' : 'text-slate-500'
                            }`}
                          >
                            {displayKB} KB
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeAsset(asset.id)}
                          aria-label={`Remove ${asset.name}`}
                          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#0B192C]/80 text-white hover:bg-[#C8102E] transition-colors"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* 0-Token AI Vision Dominant Color Extraction Suggestion Strip */}
                {detectedImageColors.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B192C]">
                        <Palette className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
                        <span>{t.step2.aiVisionColorsTitle}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {detectedImageColors.map((hex) => {
                          const isChosen = data.brandColors.some(
                            (c) => c.toUpperCase() === hex.toUpperCase()
                          );
                          return (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => toggleColor(hex)}
                              title={
                                lang === 'en'
                                  ? `Toggle ${hex} in brand colors`
                                  : `Chọn / bỏ màu ${hex}`
                              }
                              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px] uppercase tabular-nums transition-colors ${
                                isChosen
                                  ? 'border-[#0B192C] bg-white font-semibold text-[#0B192C] ring-1 ring-[#0B192C]'
                                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                              }`}
                            >
                              <span
                                className="h-3.5 w-3.5 rounded-sm border border-black/15"
                                style={{ backgroundColor: hex }}
                              />
                              <span>{hex}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={applyDetectedPalette}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#0B192C] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{t.step2.aiVisionApplyBtn}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4. Infrastructure & Budget (Budget gated by enableBudgetSection flag) */}
      <section>
        <div className="pb-4 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-[#0B192C] sm:text-xl">
            {t.step2.sec4Title}
          </h2>
        </div>

        <div className="mt-5 space-y-6">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-[#0B192C]">{t.step2.domainLabel}</span>
              <InfoTooltip guideKey="domain" compact />
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {visibleDomains.map((opt) => {
                const active = data.domainStatus === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange('domainStatus', opt.id as DomainStatus)}
                    aria-pressed={active}
                    className={`rounded-xl border p-3.5 text-left transition-all ${
                      active
                        ? 'border-[#0B192C] bg-[#0B192C]/[0.04] ring-1 ring-[#0B192C]'
                        : 'border-slate-200 bg-white hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#0B192C]">{opt.label[lang]}</span>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          active
                            ? 'border-[#C8102E] bg-[#C8102E] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </span>
                    </div>
                    {opt.desc && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{opt.desc[lang]}</p>
                    )}
                  </button>
                );
              })}
            </div>

            {data.domainStatus === 'have_domain' && (
              <div className="mt-3 max-w-md">
                <label htmlFor="existingDomain" className="block text-xs font-medium text-slate-600">
                  {t.step2.existingDomainLabel} <span className="text-[#C8102E]">*</span>
                </label>
                <input
                  id="existingDomain"
                  type="text"
                  value={data.existingDomain}
                  onChange={(e) => onChange('existingDomain', e.target.value)}
                  placeholder={t.step2.existingDomainPh}
                  aria-invalid={Boolean(errors.existingDomain)}
                  className={`mt-1 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none ${
                    errors.existingDomain ? 'border-[#C8102E]' : 'border-slate-300'
                  }`}
                />
                {errors.existingDomain && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#C8102E]">
                    {errors.existingDomain}
                  </p>
                )}
              </div>
            )}
          </div>

          {siteSettings.enableBudgetSection && (
            <>
              <div>
                <p className="text-sm font-semibold text-[#0B192C]">{t.step2.designBudgetLabel}</p>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  {visibleDesignBudgets.map((budget) => {
                    const active = data.designBudget === budget.id;
                    return (
                      <button
                        key={budget.id}
                        type="button"
                        onClick={() => onChange('designBudget', budget.id)}
                        aria-pressed={active}
                        className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          active
                            ? 'border-[#0B192C] bg-[#0B192C] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        {budget.label[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold text-[#0B192C]">
                    {t.step2.maintBudgetLabel}
                  </span>
                  <InfoTooltip guideKey="maintenanceBudget" compact />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  {visibleMaintBudgets.map((budget) => {
                    const active = data.maintenanceBudget === budget.id;
                    return (
                      <button
                        key={budget.id}
                        type="button"
                        onClick={() => onChange('maintenanceBudget', budget.id)}
                        aria-pressed={active}
                        className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          active
                            ? 'border-[#0B192C] bg-[#0B192C] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        {budget.label[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
