import type { DemoTheme, DemoThemeId } from '../types/demoEngine';

export const DEMO_THEMES: Record<DemoThemeId, DemoTheme> = {
  minimal_modern: {
    id: 'minimal_modern',
    name: { vi: 'Tối giản hiện đại', en: 'Minimal Modern' },
    description: {
      vi: 'Sạch sẽ, khoảng trắng thoáng, nhấn xanh dương sắc nét.',
      en: 'Clean whitespace with crisp cobalt accents.',
    },
    dotColor: '#2563EB',
    colors: {
      bg: '#FFFFFF',
      surface: '#F8FAFC',
      text: '#0F172A',
      muted: '#475569',
      accent: '#2563EB',
      accentText: '#FFFFFF',
      border: '#E2E8F0',
    },
    fontDisplay: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    fontBody: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    radius: '0.75rem',
    shadow: '0 1px 2px rgba(15, 23, 42, 0.06)',
    mode: 'light',
  },
  luxury_premium: {
    id: 'luxury_premium',
    name: { vi: 'Sang trọng cao cấp', en: 'Luxury & Editorial' },
    description: {
      vi: 'Nền kem đá trầm ấm, phối nâu espresso và điểm nhấn vàng đồng.',
      en: 'Warm limestone canvas with deep espresso and amber-gold accents.',
    },
    dotColor: '#B45309',
    colors: {
      bg: '#FAF8F5',
      surface: '#FFFFFF',
      text: '#1C1917',
      muted: '#57534E',
      accent: '#B45309',
      accentText: '#FAF8F5',
      border: '#E7E2DA',
    },
    fontDisplay: '"Playfair Display", Georgia, serif',
    fontBody: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    radius: '0.5rem',
    shadow: '0 4px 16px rgba(28, 25, 23, 0.06)',
    mode: 'light',
  },
  nail_spa_beauty: {
    id: 'nail_spa_beauty',
    name: { vi: 'Thanh lịch & Spa', en: 'Warm Botanical Spa' },
    description: {
      vi: 'Nền sứ kem dịu mắt cùng sắc nâu hoa hồng tinh tế.',
      en: 'Soft porcelain cream paired with muted rosewood accents.',
    },
    dotColor: '#8C5E58',
    colors: {
      bg: '#FDFBF9',
      surface: '#FFFFFF',
      text: '#2C2220',
      muted: '#6B5A55',
      accent: '#8C5E58',
      accentText: '#FFFFFF',
      border: '#EAE0D8',
    },
    fontDisplay: '"Playfair Display", Georgia, serif',
    fontBody: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    radius: '1rem',
    shadow: '0 4px 18px rgba(44, 34, 32, 0.06)',
    mode: 'light',
  },
  tech_dark: {
    id: 'tech_dark',
    name: { vi: 'Công nghệ nền tối', en: 'Tech Dark Mode' },
    description: {
      vi: 'Nền đêm sâu tương phản cao, điểm nhấn xanh cyan sắc sảo.',
      en: 'High-contrast obsidian dark mode with electric sky accents.',
    },
    dotColor: '#0EA5E9',
    colors: {
      bg: '#090D16',
      surface: '#111827',
      text: '#F1F5F9',
      muted: '#94A3B8',
      accent: '#38BDF8',
      accentText: '#082F49',
      border: '#1E293B',
    },
    fontDisplay: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    fontBody: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    radius: '0.75rem',
    shadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
    mode: 'dark',
  },
  friendly_creative: {
    id: 'friendly_creative',
    name: { vi: 'Thân thiện sáng tạo', en: 'Friendly & Creative' },
    description: {
      vi: 'Sắc kem nắng ấm áp, góc bo mềm mại và nhấn cam san hô.',
      en: 'Warm sunlight cream, rounded geometry, and terracotta-coral highlights.',
    },
    dotColor: '#EA580C',
    colors: {
      bg: '#FFFBF5',
      surface: '#FFFFFF',
      text: '#1E293B',
      muted: '#475569',
      accent: '#EA580C',
      accentText: '#FFFFFF',
      border: '#FED7AA',
    },
    fontDisplay: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    fontBody: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    radius: '1.125rem',
    shadow: '0 6px 18px rgba(234, 88, 12, 0.08)',
    mode: 'light',
  },
  corporate_pro: {
    id: 'corporate_pro',
    name: { vi: 'Doanh nghiệp chuẩn mực', en: 'Corporate Pro' },
    description: {
      vi: 'Khung lưới kỷ luật, sắc xanh navy vững chãi và điểm đỏ chuẩn mực.',
      en: 'Structured corporate grid with authoritative navy and crimson accents.',
    },
    dotColor: '#0B192C',
    colors: {
      bg: '#F8FAFC',
      surface: '#FFFFFF',
      text: '#0B192C',
      muted: '#475569',
      accent: '#C8102E',
      accentText: '#FFFFFF',
      border: '#CBD5E1',
    },
    fontDisplay: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    fontBody: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    radius: '0.5rem',
    shadow: '0 2px 10px rgba(11, 25, 44, 0.07)',
    mode: 'light',
  },
};

export const DEMO_THEME_LIST: readonly DemoTheme[] = [
  DEMO_THEMES.minimal_modern,
  DEMO_THEMES.luxury_premium,
  DEMO_THEMES.nail_spa_beauty,
  DEMO_THEMES.tech_dark,
  DEMO_THEMES.friendly_creative,
  DEMO_THEMES.corporate_pro,
] as const;

export function getDemoTheme(themeId?: string | null): DemoTheme {
  if (themeId && Object.prototype.hasOwnProperty.call(DEMO_THEMES, themeId)) {
    return DEMO_THEMES[themeId as DemoThemeId];
  }
  return DEMO_THEMES.minimal_modern;
}

export function themeToCssVars(theme: DemoTheme): Record<string, string> {
  return {
    '--demo-bg': theme.colors.bg,
    '--demo-surface': theme.colors.surface,
    '--demo-text': theme.colors.text,
    '--demo-muted': theme.colors.muted,
    '--demo-accent': theme.colors.accent,
    '--demo-accent-text': theme.colors.accentText,
    '--demo-border': theme.colors.border,
    '--demo-font-display': theme.fontDisplay,
    '--demo-font-body': theme.fontBody,
    '--demo-radius': theme.radius,
    '--demo-shadow': theme.shadow,
  };
}
