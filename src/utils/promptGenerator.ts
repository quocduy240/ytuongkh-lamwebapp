import { AI_AUTOMATION_SUBTASKS, CONTACT_CHANNEL_OPTIONS } from '../data/defaultConfig';
import { getCachedArchitectDnaMarkdown } from '../services/architectService';
import {
  APP_DOMAIN,
  CatalogConfig,
  CatalogOptionItem,
  ContactChannel,
  CustomConfigEntry,
  IdeaFormData,
  Language,
  PrdLanguage,
  UploadedAssetMeta,
} from '../types/ideaForm';

export function generateRequestCode(): string {
  const now = new Date();
  const year = now.getFullYear();
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  return `YTK-${year}-${randomPart}`;
}

function resolveOptionLabel(
  items: CatalogOptionItem[],
  idOrValue: string,
  lang: Language,
  fallback: { vi: string; en: string }
): string {
  if (!idOrValue) return fallback[lang];
  const found = items.find((i) => i.id === idOrValue);
  if (found) return found.label[lang];
  return idOrValue;
}

export function resolveWebsiteTypeLabel(
  catalog: CatalogConfig,
  id: string,
  lang: Language
): string {
  return resolveOptionLabel(catalog.websiteTypes, id, lang, {
    vi: 'Chưa xác định',
    en: 'Not specified',
  });
}

export function resolvePrimaryGoalLabel(
  catalog: CatalogConfig,
  id: string,
  lang: Language
): string {
  return resolveOptionLabel(catalog.primaryGoals, id, lang, {
    vi: 'Chưa rõ / Nhờ tư vấn',
    en: 'Not sure / Need advice',
  });
}

export function resolveTimelineLabel(
  catalog: CatalogConfig,
  id: string,
  lang: Language
): string {
  return resolveOptionLabel(catalog.timelines, id, lang, {
    vi: 'Linh hoạt',
    en: 'Flexible',
  });
}

export function resolveVisualStyleLabel(
  catalog: CatalogConfig,
  id: string,
  lang: Language
): string {
  return resolveOptionLabel(catalog.visualStyles, id, lang, {
    vi: 'Chưa chọn / Nhờ tư vấn',
    en: 'Not chosen / Need advice',
  });
}

export function resolveContactChannelLabel(
  channel: ContactChannel | string | undefined,
  lang: Language
): string {
  const found = CONTACT_CHANNEL_OPTIONS.find((c) => c.id === channel);
  if (found) return found.label[lang];
  return 'Zalo';
}

export function resolveAiAutomationTaskLabels(ids: string[], lang: Language): string[] {
  return ids.map((id) => {
    const found = AI_AUTOMATION_SUBTASKS.find((t) => t.id === id);
    return found ? found.label[lang] : id;
  });
}

export function resolveFeatureLabels(
  catalog: CatalogConfig,
  ids: string[],
  lang: Language
): string[] {
  return ids.map((id) =>
    resolveOptionLabel(catalog.features, id, lang, { vi: id, en: id })
  );
}

export function resolveDesignBudgetLabel(
  catalog: CatalogConfig,
  id: string,
  lang: Language
): string {
  return resolveOptionLabel(catalog.designBudgets, id, lang, {
    vi: 'Chưa rõ / Nhờ tư vấn',
    en: 'Not sure / Need estimate',
  });
}

export function resolveMaintenanceBudgetLabel(
  catalog: CatalogConfig,
  id: string,
  lang: Language
): string {
  return resolveOptionLabel(catalog.maintenanceBudgets, id, lang, {
    vi: 'Chưa rõ / Nhờ tư vấn',
    en: 'Not sure / Need advice',
  });
}

export function resolveDomainSummary(
  catalog: CatalogConfig,
  data: IdeaFormData,
  lang: Language
): string {
  const base = resolveOptionLabel(catalog.domainOptions, data.domainStatus, lang, {
    vi: 'Chưa rõ',
    en: 'Not sure',
  });
  if (data.domainStatus === 'have_domain' && data.existingDomain.trim()) {
    return `${base}: ${data.existingDomain.trim()}`;
  }
  return base;
}

export function resolveColorDisplayName(
  catalog: CatalogConfig,
  hex: string,
  lang: Language
): string {
  const preset = catalog.presetColors.find(
    (c) => c.hex.toLowerCase() === hex.toLowerCase()
  );
  if (preset) {
    return `${preset.name[lang]} (${hex.toUpperCase()})`;
  }
  return lang === 'en'
    ? `Custom Color (${hex.toUpperCase()})`
    : `Màu tùy chỉnh (${hex.toUpperCase()})`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function slugifyVietnamese(input: string): string {
  return (
    input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'project'
  );
}

function formatDual(vi: string, en: string, mode: PrdLanguage): string {
  if (mode === 'vi') return vi;
  if (mode === 'en') return en;
  if (vi === en) return vi;
  return `${vi} / ${en}`;
}

/**
 * Biên dịch toàn bộ yêu cầu khách hàng thành file Markdown PRD (.md) chuẩn cho Google AI Studio Build Mode.
 * Hỗ trợ linh hoạt 3 chế độ ngôn ngữ: Tiếng Việt ('vi'), Tiếng Anh ('en'), hoặc Song ngữ ('bilingual').
 */
export function generateAIStudioPrompt(
  formData: IdeaFormData,
  catalog: CatalogConfig,
  prdLang: PrdLanguage = 'bilingual',
  requestCode: string = generateRequestCode(),
  overrideAssetsMeta?: UploadedAssetMeta[],
  customBackendConfigs?: CustomConfigEntry[]
): string {
  const createdDate = new Date().toLocaleString(prdLang === 'en' ? 'en-US' : 'vi-VN');
  const assets: UploadedAssetMeta[] =
    overrideAssetsMeta ||
    formData.uploadedAssets.map((a) => ({
      name: a.name,
      size: a.size,
      type: a.type,
      isOversized: a.isOversized,
    }));

  const typeLabel = formatDual(
    resolveWebsiteTypeLabel(catalog, formData.websiteType, 'vi'),
    resolveWebsiteTypeLabel(catalog, formData.websiteType, 'en'),
    prdLang
  );
  const goalLabel = formatDual(
    resolvePrimaryGoalLabel(catalog, formData.primaryGoal, 'vi'),
    resolvePrimaryGoalLabel(catalog, formData.primaryGoal, 'en'),
    prdLang
  );
  const timelineLabel = formatDual(
    resolveTimelineLabel(catalog, formData.timeline, 'vi'),
    resolveTimelineLabel(catalog, formData.timeline, 'en'),
    prdLang
  );
  const styleLabel = formatDual(
    resolveVisualStyleLabel(catalog, formData.visualStyle, 'vi'),
    resolveVisualStyleLabel(catalog, formData.visualStyle, 'en'),
    prdLang
  );
  const domainLabel = formatDual(
    resolveDomainSummary(catalog, formData, 'vi'),
    resolveDomainSummary(catalog, formData, 'en'),
    prdLang
  );
  const designBudgetLabel = formatDual(
    resolveDesignBudgetLabel(catalog, formData.designBudget, 'vi'),
    resolveDesignBudgetLabel(catalog, formData.designBudget, 'en'),
    prdLang
  );
  const maintBudgetLabel = formatDual(
    resolveMaintenanceBudgetLabel(catalog, formData.maintenanceBudget, 'vi'),
    resolveMaintenanceBudgetLabel(catalog, formData.maintenanceBudget, 'en'),
    prdLang
  );

  const featureLines = formData.features.map((fid) =>
    `- ${formatDual(
      resolveOptionLabel(catalog.features, fid, 'vi', { vi: fid, en: fid }),
      resolveOptionLabel(catalog.features, fid, 'en', { vi: fid, en: fid }),
      prdLang
    )}`
  );
  if (
    formData.features.includes('ai_web_automation') &&
    Array.isArray(formData.aiAutomationTasks) &&
    formData.aiAutomationTasks.length > 0
  ) {
    formData.aiAutomationTasks.forEach((taskId) => {
      const task = AI_AUTOMATION_SUBTASKS.find((t) => t.id === taskId);
      if (task) {
        featureLines.push(
          `  - ${formatDual('Tác vụ AI tự động', 'AI Auto-Pilot Task', prdLang)}: ${formatDual(
            task.label.vi,
            task.label.en,
            prdLang
          )}`
        );
      }
    });
  }
  if (formData.otherFeature.trim()) {
    featureLines.push(
      `- ${formatDual('Tính năng bổ sung', 'Additional custom feature', prdLang)}: ${formData.otherFeature.trim()}`
    );
  }
  const featureSection =
    featureLines.length > 0
      ? featureLines.join('\n')
      : `- ${formatDual(
          'Chưa chọn cụ thể (tự đề xuất bộ tính năng tiêu chuẩn phù hợp ngành nghề).',
          'Not specified (propose essential standard features for this industry).',
          prdLang
        )}`;

  const colorSection =
    formData.brandColors.length > 0
      ? formData.brandColors
          .map(
            (hex) =>
              `- ${formatDual(
                resolveColorDisplayName(catalog, hex, 'vi'),
                resolveColorDisplayName(catalog, hex, 'en'),
                prdLang
              )}`
          )
          .join('\n')
      : `- ${formatDual(
          'Chưa chọn màu cố định (đề xuất bảng màu hài hòa theo phong cách & thương hiệu).',
          'No fixed palette (propose a harmonious palette matching the chosen style).',
          prdLang
        )}`;

  const validLinks = formData.referenceLinks.filter((l) => l.url.trim().length > 0);
  const refLinksSection =
    validLinks.length > 0
      ? validLinks
          .map(
            (l, i) =>
              `${i + 1}. **${l.url.trim()}**${
                l.note.trim()
                  ? `\n   - ${formatDual('Điểm yêu thích', 'Liked highlights', prdLang)}: ${l.note.trim()}`
                  : ''
              }`
          )
          .join('\n')
      : `- ${formatDual('Chưa đính kèm link website tham khảo.', 'No reference websites provided.', prdLang)}`;

  const assetsSection =
    assets.length > 0
      ? assets
          .map(
            (a, i) =>
              `${i + 1}. \`${a.name}\` (${formatFileSize(a.size)}${
                a.width && a.height ? `, ${a.width}×${a.height}px` : ''
              }${a.aspectRatio ? `, ${a.aspectRatio}` : ''})${
                a.extractedColors && a.extractedColors.length > 0
                  ? ` — Palette: ${a.extractedColors.join(', ')}`
                  : ''
              }${
                a.isOversized
                  ? ` — *[${formatDual('Vượt 2MB, cần tối ưu dung lượng', 'Over 2MB, optimize before production', prdLang)}]*`
                  : ''
              }`
          )
          .join('\n')
      : `- ${formatDual('Chưa đính kèm tệp hình ảnh/logo.', 'No image/logo files attached.', prdLang)}`;

  const stackConfig = customBackendConfigs?.find((c) => c.key === 'prd_target_stack')?.value;
  const targetStack = stackConfig || 'React + TypeScript + Tailwind CSS + Lucide Icons';

  const h = (vi: string, en: string) => formatDual(vi, en, prdLang);

  return `# ${h('PRD THIẾT KẾ & XÂY DỰNG WEBAPP', 'WEBAPP DESIGN & BUILD PRD')} — ${formData.brandName.trim() || h('DỰ ÁN KHÁCH HÀNG', 'CLIENT PROJECT')}

> ${h('Nguồn thu thập', 'Intake Portal')}: \`${APP_DOMAIN}\`  
> ${h('Mã hồ sơ', 'Request Code')}: \`${requestCode}\`  
> ${h('Ngôn ngữ xuất PRD', 'PRD Output Mode')}: \`${prdLang.toUpperCase()}\`  
> ${h('Thời gian khởi tạo', 'Generated At')}: ${createdDate}

---

## 1. ${h('TỔNG QUAN DỰ ÁN & KHÁCH HÀNG', 'PROJECT OVERVIEW & CLIENT DETAILS')}
- **${h('Thương hiệu / Dự án', 'Brand / Project')}:** ${formData.brandName.trim() || '—'}
- **${h('Người liên hệ', 'Contact Person')}:** ${formData.fullName.trim() || '—'}
- **${h('Kênh liên hệ ưu tiên', 'Preferred Contact Channel')}:** ${resolveContactChannelLabel(formData.contactChannel, prdLang === 'en' ? 'en' : 'vi')} — ${formData.phoneZalo.trim() || '—'}
- **Email:** ${formData.email.trim() || h('Không cung cấp', 'Not provided')}
- **${h('Lĩnh vực hoạt động', 'Industry')}:** ${formData.industry.trim() || '—'}
- **${h('Loại hình Website / Webapp', 'Website / Webapp Type')}:** ${typeLabel}
${formData.templateReferenceUrl.trim() ? `- **${h('Web mẫu tương tự khách dán', 'Similar Website Reference URL')}:** ${formData.templateReferenceUrl.trim()}\n` : ''}- **${h('Mục tiêu cốt lõi', 'Primary Objective')}:** ${goalLabel}${formData.primaryGoal === 'goal_other' && formData.primaryGoalDetail.trim() ? ` — ${formData.primaryGoalDetail.trim()}` : ''}
- **${h('Tiến độ mong muốn', 'Desired Timeline')}:** ${timelineLabel}

### ${h('Mô tả ngắn về sản phẩm / dịch vụ', 'Business & Offering Summary')}
${
  formData.businessSummary.trim() ||
  h(
    'Khách hàng chưa nhập mô tả chi tiết; hãy tạo nội dung mẫu chân thực phù hợp với ngành nghề ở trên.',
    'No detailed description provided; generate realistic domain-authentic copy matching the industry above.'
  )
}

---

## 2. ${h('DANH SÁCH TÍNH NĂNG MONG MUỐN', 'REQUESTED FEATURES & CAPABILITIES')}
${featureSection}

---

## 3. ${h('PHONG CÁCH GIAO DIỆN (UI/UX) & HỆ MÀU', 'VISUAL STYLE & BRAND COLOR SYSTEM')}
- **${h('Phong cách chủ đạo', 'Primary Visual Style')}:** ${styleLabel}
- **${h('Tông màu chủ đạo', 'Dominant Brand Colors')}:**
${colorSection}

---

## 4. ${h('WEBSITE THAM KHẢO & TÀI LIỆU HÌNH ẢNH', 'REFERENCE WEBSITES & BRAND ASSETS')}

### ${h('Website mẫu yêu thích', 'Reference Links')}
${refLinksSection}

### ${h('Hình ảnh / Logo đính kèm', 'Attached Visual Assets')}
${assetsSection}

---

## 5. ${h('HẠ TẦNG & NGÂN SÁCH DỰ KIẾN', 'INFRASTRUCTURE & BUDGET')}
- **${h('Tên miền (Domain)', 'Domain Name')}:** ${domainLabel}
- **${h('Ngân sách thiết kế dự kiến', 'Estimated Build Budget')}:** ${designBudgetLabel}
- **${h('Ngân sách duy trì hằng năm', 'Annual Maintenance Budget')}:** ${maintBudgetLabel}

---

## 6. ${h('GHI CHÚ ĐẶC BIỆT TỪ KHÁCH HÀNG', 'CLIENT FREEFORM NOTES & SPECIAL REQUESTS')}
${
  formData.freeformNotes.trim() ||
  h('Không có ghi chú bổ sung từ khách hàng.', 'No additional notes provided by client.')
}

---

## 7. ${h('CHỈ DẪN TRIỂN KHAI CHO GOOGLE AI STUDIO BUILD MODE', 'IMPLEMENTATION INSTRUCTIONS FOR GOOGLE AI STUDIO BUILD MODE')}
1. ${h(
    `Xây dựng bản Interactive Demo hoàn chỉnh bằng **${targetStack}**, tối ưu Mobile-first (mở qua Zalo) lẫn Desktop 1440px.`,
    `Build a complete Interactive Demo using **${targetStack}**, responsive across mobile chat browsers and 1440px desktops.`
  )}
2. ${h(
    'Áp dụng chuẩn Phong cách chủ đạo và Hệ màu ở Mục 3; đảm bảo độ tương phản WCAG AA dễ đọc cho mọi chữ và nút hành động.',
    'Follow the Visual Style and Brand Color System in Section 3 with accessible WCAG AA contrast across all typography and CTAs.'
  )}
3. ${h(
    `Tạo nội dung mẫu thực tế theo đúng ngành **${formData.industry.trim() || 'khách hàng'}** cho thương hiệu **${formData.brandName.trim() || 'khách hàng'}**.`,
    `Author authentic domain content tailored to **${formData.industry.trim() || 'the target industry'}** for **${formData.brandName.trim() || 'the brand'}**.`
  )}
4. ${h(
    'Triển khai đầy đủ luồng tương tác hoạt động thật tương ứng với Danh sách tính năng ở Mục 2 để khách hàng bấm thử trực tiếp.',
    'Implement working interactive flows matching the requested capabilities in Section 2 so the client can test real interactions.'
  )}
${
  getCachedArchitectDnaMarkdown()
    ? `\n---\n\n${getCachedArchitectDnaMarkdown()}\n`
    : ''
}`;
}

/**
 * Bản tóm tắt thân thiện (.txt) dành riêng cho Khách hàng theo ngôn ngữ họ đang chọn (VI hoặc EN).
 * Tuyệt đối KHÔNG chứa prompt kỹ thuật dành cho AI.
 */
export function generateClientSummaryText(
  formData: IdeaFormData,
  catalog: CatalogConfig,
  lang: Language,
  requestCode: string
): string {
  const createdDate = new Date().toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN');
  const features = resolveFeatureLabels(catalog, formData.features, lang);
  const validLinks = formData.referenceLinks.filter((l) => l.url.trim().length > 0);
  const isEn = lang === 'en';

  const lines: string[] = [
    `============================================================`,
    isEn ? `WEBSITE & WEBAPP BRIEF SUMMARY` : `BẢN TÓM TẮT YÊU CẦU THIẾT KẾ WEBSITE / WEBAPP`,
    `${isEn ? 'Portal' : 'Cổng tiếp nhận'}: ${APP_DOMAIN}`,
    `${isEn ? 'Request Code' : 'Mã hồ sơ'}: ${requestCode}`,
    `${isEn ? 'Submitted' : 'Ngày gửi'}: ${createdDate}`,
    `============================================================`,
    ``,
    isEn ? `1. CONTACT & PROJECT OVERVIEW` : `1. THÔNG TIN LIÊN HỆ & DỰ ÁN`,
    `- ${isEn ? 'Full Name' : 'Họ và tên'}: ${formData.fullName}`,
    `- ${resolveContactChannelLabel(formData.contactChannel, lang)}: ${formData.phoneZalo}`,
    ...(formData.email.trim() ? [`- Email: ${formData.email.trim()}`] : []),
    `- ${isEn ? 'Brand / Project' : 'Thương hiệu / Dự án'}: ${formData.brandName}`,
    `- ${isEn ? 'Category' : 'Loại hình'}: ${resolveWebsiteTypeLabel(catalog, formData.websiteType, lang)}`,
    ...(formData.templateReferenceUrl.trim()
      ? [`- ${isEn ? 'Similar Reference Website' : 'Web mẫu tương tự'}: ${formData.templateReferenceUrl.trim()}`]
      : []),
    `- ${isEn ? 'Industry' : 'Lĩnh vực hoạt động'}: ${formData.industry}`,
    `- ${isEn ? 'Primary Goal' : 'Mục tiêu chính'}: ${resolvePrimaryGoalLabel(catalog, formData.primaryGoal, lang)}${
      formData.primaryGoal === 'goal_other' && formData.primaryGoalDetail.trim()
        ? ` (${formData.primaryGoalDetail.trim()})`
        : ''
    }`,
    `- ${isEn ? 'Desired Timeline' : 'Thời gian mong muốn'}: ${resolveTimelineLabel(catalog, formData.timeline, lang)}`,
    ...(formData.businessSummary.trim()
      ? [`- ${isEn ? 'Summary' : 'Giới thiệu ngắn'}: ${formData.businessSummary.trim()}`]
      : []),
    ``,
    isEn ? `2. FEATURES & VISUAL DIRECTION` : `2. TÍNH NĂNG & PHONG CÁCH MONG MUỐN`,
    `- ${isEn ? 'Selected Features' : 'Tính năng đã chọn'}: ${
      features.length > 0
        ? features.join(', ')
        : isEn
          ? 'Not specified / Need advice'
          : 'Chưa chọn / Nhờ tư vấn'
    }`,
    ...(formData.features.includes('ai_web_automation') &&
    formData.aiAutomationTasks.length > 0
      ? [
          `- ${isEn ? 'AI Auto-Pilot Tasks' : 'Tác vụ AI tự động'}: ${resolveAiAutomationTaskLabels(
            formData.aiAutomationTasks,
            lang
          ).join(', ')}`,
        ]
      : []),
    ...(formData.otherFeature.trim()
      ? [`- ${isEn ? 'Additional Features' : 'Tính năng khác'}: ${formData.otherFeature.trim()}`]
      : []),
    `- ${isEn ? 'Visual Style' : 'Phong cách giao diện'}: ${resolveVisualStyleLabel(catalog, formData.visualStyle, lang)}`,
    `- ${isEn ? 'Brand Colors' : 'Tông màu ưu tiên'}: ${
      formData.brandColors.length > 0
        ? formData.brandColors.map((hex) => resolveColorDisplayName(catalog, hex, lang)).join(', ')
        : isEn
          ? 'Need advice'
          : 'Nhờ tư vấn'
    }`,
    ``,
    isEn ? `3. REFERENCES & ASSETS` : `3. TÀI LIỆU THAM KHẢO`,
    ...(validLinks.length > 0
      ? validLinks.map(
          (l, i) =>
            `  ${i + 1}. ${l.url.trim()}${
              l.note.trim() ? ` (${isEn ? 'Note' : 'Ghi chú'}: ${l.note.trim()})` : ''
            }`
        )
      : [`- ${isEn ? 'No reference links attached' : 'Chưa đính kèm link web mẫu'}`]),
    `- ${isEn ? 'Uploaded Images' : 'Hình ảnh tải lên'}: ${
      formData.uploadedAssets.length > 0
        ? formData.uploadedAssets.map((a) => `${a.name} (${formatFileSize(a.size)})`).join(', ')
        : isEn
          ? 'None'
          : 'Chưa đính kèm'
    }`,
    ``,
    isEn ? `4. INFRASTRUCTURE & BUDGET` : `4. HẠ TẦNG & NGÂN SÁCH DỰ KIẾN`,
    `- ${isEn ? 'Domain' : 'Tên miền'}: ${resolveDomainSummary(catalog, formData, lang)}`,
    `- ${isEn ? 'Build Budget' : 'Ngân sách thiết kế'}: ${resolveDesignBudgetLabel(catalog, formData.designBudget, lang)}`,
    `- ${isEn ? 'Annual Maintenance' : 'Ngân sách duy trì hằng năm'}: ${resolveMaintenanceBudgetLabel(catalog, formData.maintenanceBudget, lang)}`,
    ``,
    isEn ? `5. ADDITIONAL NOTES` : `5. GHI CHÚ THÊM TỪ BẠN`,
    `${formData.freeformNotes.trim() || (isEn ? 'None.' : 'Không có ghi chú bổ sung.')}`,
    ``,
    `------------------------------------------------------------`,
    isEn
      ? `Thank you, ${formData.fullName}, for submitting your brief on ${APP_DOMAIN}.`
      : `Cảm ơn ${formData.fullName} đã gửi yêu cầu tại ${APP_DOMAIN}.`,
    isEn
      ? `We will reach out via Zalo/Phone ${formData.phoneZalo} with your interactive Demo link soon!`
      : `Chúng tôi sẽ liên hệ qua Zalo/SĐT ${formData.phoneZalo} để gửi link bản Demo giao diện sớm nhất!`,
  ];

  return lines.join('\n');
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
