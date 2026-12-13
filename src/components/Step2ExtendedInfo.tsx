import { ChangeEvent, DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  ImagePlus,
  Link2,
  Loader2,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { AI_AUTOMATION_SUBTASKS } from '../data/defaultConfig';
import {
  DemoStyleId,
  DomainStatus,
  FormStep,
  IdeaFormData,
  UploadedAsset,
  ValidationErrors,
} from '../types/ideaForm';
import { compressImage, uploadCompressedImageToR2 } from '../utils/imageCompressor';
import { computeInstantPackageEstimate } from '../utils/packageEstimator';
import { InfoTooltip } from './InfoTooltip';
import { PartialIntakeSaveCard } from './PartialIntakeSaveCard';

interface Step2ExtendedInfoProps {
  data: IdeaFormData;
  errors: ValidationErrors;
  onChange: <K extends keyof IdeaFormData>(field: K, value: IdeaFormData[K]) => void;
  onPreviewDemo: (styleId: DemoStyleId) => void;
  onNotify: (msg: string) => void;
  onSubmitPartial?: (step: FormStep) => void;
  isSubmitting?: boolean;
  submitError?: string | null;
  cooldownRemainingMs?: number;
  cooldownHours?: number;
  honeypotValue?: string;
  onHoneypotChange?: (val: string) => void;
  onTurnstileToken?: (token: string) => void;
}

const RECOMMENDED_FEATURES_BY_TYPE: Record<string, string[]> = {
  ecommerce: ['cart_payment', 'cms', 'zalo_messenger', 'basic_seo'],
  company_profile: ['contact_booking', 'cms', 'zalo_messenger', 'basic_seo'],
  landing_page: ['contact_booking', 'zalo_messenger', 'basic_seo'],
  booking_service: ['contact_booking', 'zalo_messenger', 'basic_seo', 'cms'],
  nail_spa: ['contact_booking', 'zalo_messenger', 'basic_seo', 'cms'],
  custom_webapp: ['contact_booking', 'cms', 'ai_chatbot', 'basic_seo'],
  unsure: ['contact_booking', 'zalo_messenger', 'basic_seo'],
};

export function Step2ExtendedInfo({
  data,
  errors,
  onChange,
  onPreviewDemo,
  onNotify,
  onSubmitPartial,
  isSubmitting = false,
  submitError = null,
  cooldownRemainingMs = 0,
  cooldownHours = 24,
  honeypotValue = '',
  onHoneypotChange,
  onTurnstileToken,
}: Step2ExtendedInfoProps) {
  const { lang, t, catalog, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const [customColor, setCustomColor] = useState('#0B192C');
  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Progressive disclosure on mobile for optional Sections 3 & 4 (always expandable in 1 tap)
  const [openRefsSection, setOpenRefsSection] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return (
      window.innerWidth >= 640 ||
      data.uploadedAssets.length > 0 ||
      data.referenceLinks.some((l) => l.url.trim().length > 0)
    );
  });
  const [openInfraSection, setOpenInfraSection] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return (
      window.innerWidth >= 640 ||
      Boolean(errors.existingDomain) ||
      data.domainStatus === 'have_domain'
    );
  });

  useEffect(() => {
    if (errors.referenceLinks && Object.keys(errors.referenceLinks).length > 0) {
      setOpenRefsSection(true);
    }
  }, [errors.referenceLinks]);

  useEffect(() => {
    if (errors.existingDomain) {
      setOpenInfraSection(true);
    }
  }, [errors.existingDomain]);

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

  const recommendedFeatureIds = useMemo(() => {
    const raw = RECOMMENDED_FEATURES_BY_TYPE[data.websiteType] || RECOMMENDED_FEATURES_BY_TYPE.unsure;
    const enabledSet = new Set(visibleFeatures.map((f) => f.id));
    return raw.filter((id) => enabledSet.has(id));
  }, [data.websiteType, visibleFeatures]);

  const handleApplyRecommendedFeatures = () => {
    if (recommendedFeatureIds.length === 0) return;
    onChange('features', recommendedFeatureIds);
    onNotify(
      isEn
        ? `Selected ${recommendedFeatureIds.length} recommended features for your project type.`
        : `Đã chọn nhanh ${recommendedFeatureIds.length} tính năng tối ưu nhất cho loại website của bạn.`
    );
  };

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
        isEn
          ? `Maximum of ${maxUploadFiles} images reached. Remove one to add another.`
          : `Bạn đã tải lên tối đa ${maxUploadFiles} ảnh. Hãy xóa bớt nếu muốn thêm ảnh khác.`
      );
      return;
    }

    const incomingFiles = Array.from(fileList);
    if (incomingFiles.length > remainingSlots) {
      setUploadNotice(
        isEn
          ? `Only ${maxUploadFiles} images are allowed. Extra files were skipped.`
          : `Hệ thống giới hạn tối đa ${maxUploadFiles} ảnh. Các ảnh vượt quá đã được bỏ qua.`
      );
    }

    const files = incomingFiles.slice(0, remainingSlots);
    const nonImages = files.filter((f) => !f.type.startsWith('image/'));
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));

    if (nonImages.length > 0) {
      setUploadNotice(
        isEn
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
        const uploadRes = await uploadCompressedImageToR2(result);
        const uploadedUrl = uploadRes.ok && uploadRes.fileUrl ? uploadRes.fileUrl : undefined;
        const compressedBytes = result.sizeKB * 1024;
        compressedAssets.push({
          id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: result.name,
          size: compressedBytes,
          sizeKB: result.sizeKB,
          type: result.mimeType,
          dataUrl: uploadedUrl || result.base64,
          fileUrl: uploadedUrl,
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
          isEn
            ? `Heads up: An image still exceeds ${maxImageMB}MB after optimization.`
            : `Lưu ý: Có ảnh vẫn vượt quá ${maxImageMB}MB sau khi tối ưu.`
        );
      }

      onChange('uploadedAssets', [...data.uploadedAssets, ...compressedAssets]);
    } catch {
      setUploadNotice(
        isEn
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
  const filledLinksCount = data.referenceLinks.filter((l) => l.url.trim().length > 0).length;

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

  const liveEstimate = useMemo(() => computeInstantPackageEstimate(data, lang), [data, lang]);

  return (
    <div className="space-y-9">
      {/* Transparent Live Budget Estimator Widget (Updates instantly as features & style change) */}
      <div className="rounded-xl border border-[#0B192C]/15 bg-[#0B192C] p-4 sm:p-5 text-white">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FCA5A5]">
              {isEn ? 'LIVE TRANSPARENT ESTIMATOR' : 'DỰ TOÁN CHI PHÍ & TIẾN ĐỘ MINH BẠCH'}
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-display text-lg sm:text-xl font-extrabold text-white tabular-nums">
                {liveEstimate.priceRangeLabel}
              </span>
              <span className="text-xs font-medium text-slate-300">
                {liveEstimate.tierName}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-200 tabular-nums border-t border-white/10 pt-2.5 sm:border-t-0 sm:pt-0">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                {isEn ? 'Complimentary Demo' : 'Bản Demo 0đ'}
              </span>
              <strong className="font-semibold text-emerald-300">
                {liveEstimate.demoEtaLabel}
              </strong>
            </div>
            <span className="h-6 w-px bg-white/15" aria-hidden="true" />
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                {isEn ? 'Selected Modules' : 'Tính năng đã chọn'}
              </span>
              <strong className="font-semibold text-white">
                {data.features.length}{' '}
                {isEn ? 'modules' : 'nhóm'}
              </strong>
            </div>
          </div>
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-slate-300">
          {isEn
            ? 'Updates live as you toggle features below. Includes Cloudflare Edge hosting, SSL, and anti-bot security — 0 VND to preview your real interactive Demo.'
            : 'Tự động cập nhật ngay khi bạn chọn/bỏ tính năng bên dưới. Đã gồm kiến trúc Edge Cloudflare, bảo mật dữ liệu & bản Demo tương tác 0đ để duyệt trước khi chốt.'}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
        {t.step2.optionalBannerPrefix}{' '}
        <strong className="font-semibold text-[#0B192C]">{t.step2.optionalBannerStrong}</strong>
        {t.step2.optionalBannerSuffix}{' '}
        <strong className="font-semibold text-[#0B192C]">{t.step2.optionalBannerAdvice}</strong>.
      </div>

      {/* 1. Desired Features */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-bold text-[#0B192C] sm:text-xl">
              {t.step2.sec1Title}
            </h2>
            <InfoTooltip guideKey="features" />
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {data.features.length} {isEn ? 'selected' : 'đã chọn'}
            </span>
            <button
              type="button"
              onClick={handleApplyRecommendedFeatures}
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Auto-pick best fit' : 'Chọn nhanh gợi ý'}</span>
            </button>
          </div>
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
                className={`flex min-h-[84px] cursor-pointer items-start gap-3.5 rounded-xl border p-4 transition-all active:scale-[0.99] ${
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
                    className={`flex min-h-[64px] items-start gap-2.5 rounded-lg border p-3 text-left transition-all ${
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
          <label htmlFor="otherFeature" className="block text-sm font-semibold text-[#0B192C]">
            {t.step2.otherFeatureLabel}{' '}
            <span className="font-normal text-slate-400">{t.step1.optionalTag}</span>
          </label>
          <input
            id="otherFeature"
            type="text"
            value={data.otherFeature}
            onChange={(e) => onChange('otherFeature', e.target.value)}
            placeholder={t.step2.otherFeaturePh}
            className="mt-1.5 block min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
          />
        </div>
      </section>

      {/* 2. Visual Style & Colors */}
      <section>
        <div className="flex items-center gap-2 pb-3.5 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-[#0B192C] sm:text-xl">
            {t.step2.sec2Title}
          </h2>
          <InfoTooltip guideKey="visualStyle" />
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-3">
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
                className={`flex w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.6rem)] cursor-pointer flex-col justify-between rounded-xl border p-4 text-left transition-all active:scale-[0.99] ${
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
                  <div className="mt-3.5 flex items-center justify-start gap-2 border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreviewDemo(style.demoStyleId!);
                      }}
                      className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#C8102E] hover:underline whitespace-nowrap"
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
        <div className="mt-5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5">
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
                  className={`flex min-h-[44px] items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#0B192C] bg-white text-[#0B192C] ring-1 ring-[#0B192C]'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <span
                    className="h-5 w-5 shrink-0 rounded border border-black/10"
                    style={{ backgroundColor: color.hex }}
                  />
                  <span className="leading-tight whitespace-normal">{color.name[lang]}</span>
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
                className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
              />
              <span className="font-mono text-xs text-slate-600 uppercase tabular-nums">
                {customColor}
              </span>
              <button
                type="button"
                onClick={addCustomColor}
                className="min-h-[44px] sm:min-h-[40px] rounded-lg border border-[#0B192C] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                {t.step2.addColorBtn}
              </button>
            </div>

            {data.brandColors.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5">
                {data.brandColors.map((hex) => (
                  <div
                    key={hex}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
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
                      className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:text-[#C8102E]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. References & Image Uploads (Collapsible on Mobile for Effortless Scrolling) */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setOpenRefsSection((prev) => !prev)}
          aria-expanded={openRefsSection}
          className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5"
        >
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[#0B192C] sm:text-lg">
              {t.step2.sec3Title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {filledLinksCount} {isEn ? 'reference links' : 'link tham khảo'} ·{' '}
              {data.uploadedAssets.length}/{maxUploadFiles} {isEn ? 'images' : 'ảnh tải lên'} ·{' '}
              {t.step1.optionalTag}
            </p>
          </div>
          {openRefsSection ? (
            <ChevronUp className="h-5 w-5 shrink-0 text-slate-500" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0 text-slate-500" />
          )}
        </button>

        {openRefsSection && (
          <div className="border-t border-slate-200 px-4 py-5 sm:px-5 space-y-5">
            <div data-field="referenceLinks" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-semibold text-[#0B192C]">
                    {t.step2.refLinksTitle} ({t.step2.maxPrefix} {maxRefLinks})
                  </p>
                  <InfoTooltip guideKey="referenceLinks" compact />
                </div>
                {data.referenceLinks.length < maxRefLinks && (
                  <button
                    type="button"
                    onClick={addReferenceLink}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap shrink-0"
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
                      className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 sm:grid-cols-12"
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
                            inputMode="url"
                            value={link.url}
                            onChange={(e) => updateReferenceLink(link.id, 'url', e.target.value)}
                            placeholder="https://example.com"
                            className={`block min-h-[44px] w-full rounded-lg border bg-white py-2 pl-9 pr-3 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none ${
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
                          className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
                        />
                      </div>

                      <div className="flex items-end justify-end sm:col-span-1">
                        <button
                          type="button"
                          onClick={() => removeReferenceLink(link.id)}
                          aria-label={`Remove reference link ${index + 1}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-[#C8102E] hover:text-[#C8102E] transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {siteSettings.enableImageUpload && (
              <div className="pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <label className="text-sm font-semibold text-[#0B192C]">
                    {t.step2.uploadLabel}
                  </label>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {data.uploadedAssets.length}/{maxUploadFiles} {isEn ? 'images' : 'ảnh'}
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
                  className={`mt-2 flex min-h-[120px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-7 text-center transition-colors ${
                    isDragging
                      ? 'border-[#C8102E] bg-[#C8102E]/[0.03]'
                      : 'border-slate-300 bg-[#F8FAFC] hover:border-[#0B192C]'
                  } ${isCompressing ? 'opacity-75 pointer-events-none' : ''}`}
                >
                  {isCompressing ? (
                    <>
                      <Loader2
                        className="h-7 w-7 animate-spin text-[#C8102E]"
                        aria-hidden="true"
                      />
                      <p className="mt-2.5 text-sm font-semibold text-[#0B192C]">
                        {t.step3.compressingImages}
                      </p>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="h-7 w-7 text-slate-500" aria-hidden="true" />
                      <p className="mt-2.5 text-sm font-semibold text-[#0B192C]">
                        {t.step2.uploadCta}
                      </p>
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
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                    <span>
                      {uploadNotice ||
                        (isEn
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
                                src={asset.fileUrl || asset.dataUrl}
                                alt={asset.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="p-2.5">
                              <p
                                className="truncate text-xs font-medium text-[#0B192C]"
                                title={asset.name}
                              >
                                {asset.name}
                              </p>
                              <div className="mt-0.5 flex items-center justify-between gap-1">
                                <p
                                  className={`font-mono text-[11px] tabular-nums ${
                                    asset.isOversized
                                      ? 'font-semibold text-amber-700'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  {displayKB} KB
                                </p>
                                {asset.fileUrl && (
                                  <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-emerald-700">
                                    R2 Cloud
                                  </span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeAsset(asset.id)}
                              aria-label={`Remove ${asset.name}`}
                              className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-[#0B192C]/85 text-white hover:bg-[#C8102E] transition-colors"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>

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
                                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] uppercase tabular-nums transition-colors ${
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
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap shrink-0"
                        >
                          <span>{t.step2.aiVisionApplyBtn}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4. Infrastructure & Budget (Collapsible on Mobile) */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setOpenInfraSection((prev) => !prev)}
          aria-expanded={openInfraSection}
          className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5"
        >
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[#0B192C] sm:text-lg">
              {t.step2.sec4Title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEn ? 'Domain status & reference budget' : 'Tình trạng tên miền & mức ngân sách dự kiến'}
            </p>
          </div>
          {openInfraSection ? (
            <ChevronUp className="h-5 w-5 shrink-0 text-slate-500" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0 text-slate-500" />
          )}
        </button>

        {openInfraSection && (
          <div className="border-t border-slate-200 px-4 py-5 sm:px-5 space-y-6">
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
                      className={`min-h-[68px] rounded-xl border p-3.5 text-left transition-all ${
                        active
                          ? 'border-[#0B192C] bg-[#0B192C]/[0.04] ring-1 ring-[#0B192C]'
                          : 'border-slate-200 bg-white hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#0B192C]">
                          {opt.label[lang]}
                        </span>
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
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {opt.desc[lang]}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>

              {data.domainStatus === 'have_domain' && (
                <div data-field="existingDomain" className="mt-3 max-w-md">
                  <label
                    htmlFor="existingDomain"
                    className="block text-xs font-medium text-slate-600"
                  >
                    {t.step2.existingDomainLabel} <span className="text-[#C8102E]">*</span>
                  </label>
                  <input
                    id="existingDomain"
                    type="text"
                    inputMode="url"
                    value={data.existingDomain}
                    onChange={(e) => onChange('existingDomain', e.target.value)}
                    placeholder={t.step2.existingDomainPh}
                    aria-invalid={Boolean(errors.existingDomain)}
                    className={`mt-1 block min-h-[46px] w-full rounded-xl border bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none ${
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
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {visibleDesignBudgets.map((budget) => {
                      const active = data.designBudget === budget.id;
                      return (
                        <button
                          key={budget.id}
                          type="button"
                          onClick={() => onChange('designBudget', budget.id)}
                          aria-pressed={active}
                          className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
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
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {visibleMaintBudgets.map((budget) => {
                      const active = data.maintenanceBudget === budget.id;
                      return (
                        <button
                          key={budget.id}
                          type="button"
                          onClick={() => onChange('maintenanceBudget', budget.id)}
                          aria-pressed={active}
                          className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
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
        )}
      </section>

      {onSubmitPartial && (
        <PartialIntakeSaveCard
          step={2}
          data={data}
          errors={errors}
          isSubmitting={isSubmitting}
          submitError={submitError}
          cooldownRemainingMs={cooldownRemainingMs}
          cooldownHours={cooldownHours}
          honeypotValue={honeypotValue}
          onHoneypotChange={onHoneypotChange || (() => {})}
          onTurnstileToken={onTurnstileToken || (() => {})}
          onChange={onChange}
          onSubmitPartial={onSubmitPartial}
        />
      )}
    </div>
  );
}
