import type { DemoThemeMode } from './demoSandbox.ts';
import type { LocalizedText } from './ideaForm.ts';

export type UserRole = 'guest' | 'member' | 'admin';

export type CoreModuleId =
  | 'cms'
  | 'commerce'
  | 'orders'
  | 'accounting'
  | 'vn_tax'
  | 'ai_agents';

export type CoreModuleStatus = 'live' | 'extension_ready';

export interface CorePluginDescriptor {
  id: CoreModuleId;
  name: LocalizedText;
  shortDesc: LocalizedText;
  category: 'core' | 'finance' | 'automation';
  status: CoreModuleStatus;
  enabled: boolean;
  priorityOrder: number;
  allowedRoles: UserRole[];
  collections: string[];
  aiCapabilities: string[];
}

export type CoreCmsStatus = 'draft' | 'scheduled' | 'published';

export interface CoreCmsFaqItem {
  q: string;
  a: string;
}

export interface CoreCmsPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  coverTone: string;
  readMinutes: number;
  status: CoreCmsStatus;
  seoTags: string[];
  authorName: string;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
  // Step 1 Dynamic CMS 60-article series fields (optional for full backward compatibility)
  phase?: 1 | 2 | 3;
  seriesOrder?: number;
  topicCluster?: string;
  prevSlug?: string;
  nextSlug?: string;
  relatedSlugs?: string[];
  ctaPreset?: string;
  coverMediaKey?: string;
  coverVersionTs?: number;
  faqItems?: CoreCmsFaqItem[];
  tokensUsed?: string[];
  scheduledAt?: string | null;
  publishedAt?: string | null;
  readingMinutes?: number;
  lang?: 'vi' | 'en';
  // v5 SEO x GEO x Product-Led CMS fields
  industrySlug?: string;
  funnelStage?: 'tofu' | 'mofu' | 'bofu';
  answerFirstVi?: string;
  geoScore?: number;
}

export type CoreGlobalVariableCategory = 'pricing' | 'stats' | 'promo' | 'brand' | 'contact' | 'general';

export interface CoreGlobalVariable {
  varKey: string;
  label: string;
  category: CoreGlobalVariableCategory;
  valueVi: string;
  valueEn: string;
  description: string;
  updatedAt: string;
  updatedBy: string;
  usageCount?: number;
}

export type CoreCmsMediaRole = 'cover' | 'inline_1' | 'inline_2' | 'inline_3' | 'shared';

export interface CoreCmsMediaItem {
  id: string;
  r2Key: string;
  postSlug: string;
  phase: 0 | 1 | 2 | 3;
  role: CoreCmsMediaRole;
  sha256Hash: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  altText: string;
  caption: string;
  watermarked: boolean;
  watermarkLabel: string;
  versionTs: number;
  createdAt: string;
  updatedAt: string;
}

export interface CmsDynamicBlockPayload {
  id: string;
  type:
    | 'pricing-cards'
    | 'portfolio-showcase'
    | 'live-preview'
    | 'before-after'
    | 'iceberg-3-7'
    | 'roadmap-6-steps'
    | 'cta-form'
    | 'img-r2';
  rawTag: string;
  attrs: Record<string, string>;
  missingReason?: string;
  media?: CoreCmsMediaItem | null;
  resolvedData?: unknown;
}

export interface CmsResolvedPostResponse {
  post: CoreCmsPost;
  resolvedTitle: string;
  resolvedExcerpt: string;
  resolvedContent: string;
  resolvedFaq: CoreCmsFaqItem[];
  resolvedBlocks: CmsDynamicBlockPayload[];
  missingTokens: string[];
  coverMedia: CoreCmsMediaItem | null;
  mediaMap?: Record<
    string,
    {
      r2_key: string;
      width: number;
      height: number;
      alt_text: string;
      caption: string;
      version_ts: number;
    }
  >;
  prevPost: Pick<CoreCmsPost, 'slug' | 'title' | 'phase' | 'seriesOrder'> | null;
  nextPost: Pick<CoreCmsPost, 'slug' | 'title' | 'phase' | 'seriesOrder'> | null;
  relatedPosts: Array<
    Pick<
      CoreCmsPost,
      'slug' | 'title' | 'excerpt' | 'phase' | 'seriesOrder' | 'coverMediaKey' | 'coverVersionTs' | 'category'
    >
  >;
  globalVars: Record<string, CoreGlobalVariable>;
}

export interface CmsIntegrityIssue {
  postId: string;
  postSlug: string;
  postTitle: string;
  phase: number;
  severity: 'error' | 'warning';
  code: 'missing_token' | 'missing_cover' | 'low_inline_media' | 'broken_nav_slug' | 'duplicate_slug';
  message: string;
}

export interface CmsIntegrityAuditReport {
  checkedAt: string;
  totalPosts: number;
  publishedPosts: number;
  scheduledPosts: number;
  draftPosts: number;
  totalMedia: number;
  postsMissingMedia: number;
  postsWithBrokenTokens: number;
  postsWithBrokenNav: number;
  issues: CmsIntegrityIssue[];
}

export interface CmsBatchImportReport {
  ok: boolean;
  imported: number;
  updated: number;
  skipped: number;
  errors: Array<{ index: number; slug?: string; error: string }>;
}

export type CoreProductStatus = 'active' | 'archived';

export interface CoreProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  priceVnd: number;
  compareAtVnd: number;
  stock: number;
  variants: string[];
  accentTone: string;
  shortDesc: string;
  status: CoreProductStatus;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export interface CoreCartItem {
  productId: string;
  sku: string;
  name: string;
  variant: string;
  priceVnd: number;
  quantity: number;
}

export type CoreOrderStatus =
  | 'pending'
  | 'confirmed'
  | 'shipping'
  | 'completed'
  | 'cancelled';

export type CorePaymentMethod = 'cod' | 'vietqr' | 'bank_transfer';

export interface CoreOrderStatusLog {
  status: CoreOrderStatus;
  at: string;
  note: string;
}

export interface CoreOrder {
  id: string;
  orderCode: string;
  memberUid: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  note: string;
  items: CoreCartItem[];
  subtotalVnd: number;
  shippingFeeVnd: number;
  totalVnd: number;
  paymentMethod: CorePaymentMethod;
  status: CoreOrderStatus;
  statusHistory: CoreOrderStatusLog[];
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export interface MemberWorkspace {
  uid: string;
  displayName: string;
  email: string;
  preferredTheme: DemoThemeMode;
  wishlistProductIds: string[];
  recentlyViewedIds: string[];
  savedDemoTemplates: string[];
  updatedAt: string;
}

export type CloudflareDbEngineMode =
  | 'cloudflare-d1-binding'
  | 'cloudflare-d1-rest'
  | 'local-d1-sqlite';

export interface EdgeCorePublicFeedPayload {
  version: string;
  syncedAt: string;
  cacheStatus: 'HIT-KV' | 'HIT-MEM' | 'D1-LIVE' | 'MISS' | 'LOCAL';
  dbMode?: CloudflareDbEngineMode;
  kvBound?: boolean;
  posts: CoreCmsPost[];
  products: CoreProduct[];
  plugins: CorePluginDescriptor[];
}

export interface RetentionFeatureSpec {
  id: string;
  priority: number;
  group: LocalizedText;
  title: LocalizedText;
  impact: LocalizedText;
  integrationNote: LocalizedText;
  status: 'active' | 'ready';
}
