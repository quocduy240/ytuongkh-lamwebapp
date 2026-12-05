import type { DemoStyleId, Language, LocalizedText } from './ideaForm.ts';

export type DemoTemplateId =
  | DemoStyleId
  | 'edtech_academy'
  | 'medical_clinic_pro'
  | 'real_estate_luxury'
  | 'interior_studio'
  | 'fashion_ecommerce'
  | 'retail_electronics'
  | 'organic_store'
  | 'resort_hotel'
  | 'travel_homestay';

export type ShowcaseCategoryGroup =
  | 'all'
  | 'brand_b2b'
  | 'realestate_interior'
  | 'ecommerce_retail'
  | 'travel_fnb'
  | 'service_edu';

export type MiniPreviewLayout =
  | 'editorial'
  | 'realestate'
  | 'ecommerce'
  | 'hospitality'
  | 'booking'
  | 'saas';

export type DemoThemeMode = 'light' | 'dark' | 'brand';

export type DemoSandboxMode = 'view' | 'edit' | 'admin';

export type VisitorSegment = 'anonymous' | 'potential' | 'returning' | 'registered';

export type EditableModuleKey =
  | 'hero'
  | 'metrics'
  | 'services'
  | 'articles'
  | 'videos'
  | 'social'
  | 'quickContact';

export interface DemoMetricItem {
  id: string;
  value: string;
  label: string;
}

export interface DemoServiceItem {
  id: string;
  name: string;
  category: string;
  priceLabel: string;
  highlight: string;
  description: string;
}

export interface DemoArticleItem {
  id: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  readTime: string;
  publishedAt: string;
  featured?: boolean;
}

export interface DemoVideoItem {
  id: string;
  title: string;
  channelName: string;
  youtubeUrl: string;
  duration: string;
  category: string;
}

export type SocialPlatformId =
  | 'zalo'
  | 'facebook'
  | 'youtube'
  | 'tiktok'
  | 'instagram'
  | 'website';

export interface DemoSocialLink {
  id: string;
  platform: SocialPlatformId;
  label: string;
  url: string;
  enabled: boolean;
}

export interface DemoModuleVisibility {
  hero: boolean;
  metrics: boolean;
  services: boolean;
  articles: boolean;
  videos: boolean;
  social: boolean;
  quickContact: boolean;
}

export interface DemoDraftState {
  templateId: DemoTemplateId;
  themeMode: DemoThemeMode;
  brandName: string;
  industryTag: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  accentColor: string;
  metrics: DemoMetricItem[];
  services: DemoServiceItem[];
  articles: DemoArticleItem[];
  videos: DemoVideoItem[];
  youtubeChannelName: string;
  youtubeChannelUrl: string;
  socialLinks: DemoSocialLink[];
  contactPhone: string;
  contactZalo: string;
  contactMessenger: string;
  contactEmail: string;
  contactAddress: string;
  modules: DemoModuleVisibility;
  editCount: number;
  updatedAt: string;
}

export interface DemoTemplateDefinition {
  id: DemoTemplateId;
  baseStyleId: DemoStyleId;
  editorialIndex: string;
  slideNumber: 1 | 2 | 3 | 4 | 5;
  showcaseGroup: Exclude<ShowcaseCategoryGroup, 'all'>;
  previewLayout: MiniPreviewLayout;
  previewDomain: string;
  swatches: [string, string, string];
  suggestedWebsiteType?: string;
  name: LocalizedText;
  category: LocalizedText;
  shortDesc: LocalizedText;
  defaultAccent: string;
  defaultTheme: DemoThemeMode;
  buildInitialDraft: (lang: Language) => DemoDraftState;
}

export interface DemoMockPack {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  applyToDraft: (draft: DemoDraftState, lang: Language) => DemoDraftState;
}

export interface SandboxLeadContact {
  fullName: string;
  email?: string;
  zalo?: string;
  messenger?: string;
  phone?: string;
  brandGoal?: string;
  registeredAt: string;
}

export interface SandboxInteractionEvent {
  id: string;
  type:
    | 'view_demo'
    | 'switch_theme'
    | 'edit_object'
    | 'toggle_module'
    | 'add_article'
    | 'add_video'
    | 'load_mock_pack'
    | 'click_contact'
    | 'open_guide'
    | 'open_admin_sandbox'
    | 'register_lead';
  templateId: DemoTemplateId;
  detail: string;
  timestamp: string;
}

export interface SandboxVisitorSession {
  visitorId: string;
  firstSeenAt: string;
  lastActiveAt: string;
  visitCount: number;
  segment: VisitorSegment;
  demosExplored: DemoTemplateId[];
  activeTemplateId: DemoTemplateId;
  themeModeUsed: DemoThemeMode;
  totalEdits: number;
  customBrandPreview: string;
  draftModulesEnabled: number;
  articlesCount: number;
  videosCount: number;
  eventsLog: SandboxInteractionEvent[];
  lead?: SandboxLeadContact;
  source: 'local' | 'edge_server' | 'sample';
}
