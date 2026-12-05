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

export type CoreCmsStatus = 'draft' | 'published';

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
