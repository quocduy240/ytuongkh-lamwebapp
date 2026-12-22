import type { CoreWorkspaceTab } from '../components/core/CoreLiveWorkspacePage';
import type { DemoThemeId } from '../types/demoEngine';
import type { DemoTemplateId } from '../types/demoSandbox';
import type { DemoStyleId } from '../types/ideaForm';

export const DEMO_TEMPLATE_BASE_STYLE_MAP: Record<DemoTemplateId, DemoStyleId> = {
  minimal_modern: 'minimal_modern',
  luxury_premium: 'luxury_premium',
  corporate_pro: 'corporate_pro',
  real_estate_luxury: 'luxury_premium',
  interior_studio: 'minimal_modern',
  tech_dark: 'tech_dark',
  fashion_ecommerce: 'luxury_premium',
  retail_electronics: 'corporate_pro',
  organic_store: 'friendly_creative',
  resort_hotel: 'luxury_premium',
  travel_homestay: 'friendly_creative',
  friendly_creative: 'friendly_creative',
  nail_spa_beauty: 'nail_spa_beauty',
  medical_clinic_pro: 'corporate_pro',
  edtech_academy: 'minimal_modern',
};

export const VALID_DEMO_TEMPLATES: DemoTemplateId[] = Object.keys(
  DEMO_TEMPLATE_BASE_STYLE_MAP
) as DemoTemplateId[];

export const VALID_DEMO_ROUTE_THEMES = new Set<DemoThemeId>([
  'minimal_modern',
  'luxury_premium',
  'nail_spa_beauty',
  'tech_dark',
  'friendly_creative',
  'corporate_pro',
  'real_estate_gold',
  'ocean_resort',
  'streetwear_bold',
  'tech_dark_pro',
]);

export const CTA_PRESET_WEBSITE_TYPE_MAP: Record<
  string,
  { websiteType: string; labelVi: string; labelEn: string }
> = {
  spa: { websiteType: 'nail_spa', labelVi: 'Website Spa / Làm đẹp', labelEn: 'Spa & Beauty Website' },
  nail_spa: { websiteType: 'nail_spa', labelVi: 'Website Nail & Spa', labelEn: 'Nail & Spa Website' },
  ecommerce: { websiteType: 'ecommerce', labelVi: 'Website Bán hàng / TMĐT', labelEn: 'E-commerce Store' },
  edtech: { websiteType: 'custom_webapp', labelVi: 'Webapp Giáo dục / LMS', labelEn: 'EdTech / LMS Webapp' },
  travel: { websiteType: 'booking_service', labelVi: 'Website Du lịch & Đặt lịch', labelEn: 'Travel & Booking' },
  booking_service: { websiteType: 'booking_service', labelVi: 'Website Đặt lịch dịch vụ', labelEn: 'Service Booking' },
  corporate: { websiteType: 'company_profile', labelVi: 'Website Giới thiệu Doanh nghiệp', labelEn: 'Corporate Profile' },
  company_profile: { websiteType: 'company_profile', labelVi: 'Website Giới thiệu Doanh nghiệp', labelEn: 'Corporate Profile' },
  upgrade: { websiteType: 'company_profile', labelVi: 'Nâng cấp Website hiện có', labelEn: 'Website Upgrade' },
  landing: { websiteType: 'landing_page', labelVi: 'Landing Page chuyển đổi', labelEn: 'Landing Page' },
  landing_page: { websiteType: 'landing_page', labelVi: 'Landing Page chuyển đổi', labelEn: 'Landing Page' },
  custom_webapp: { websiteType: 'custom_webapp', labelVi: 'Webapp quản lý riêng', labelEn: 'Custom Webapp' },
};

export function detectAdminRoute(pathname: string, search = ''): boolean {
  try {
    const params = new URLSearchParams(search);
    if (params.get('admin') === 'true') return true;
    const path = pathname.replace(/\/+$/, '').toLowerCase();
    return path === '/admin';
  } catch {
    return false;
  }
}

export function detectInitialAdminView(): boolean {
  if (typeof window === 'undefined') return false;
  return detectAdminRoute(window.location.pathname, window.location.search);
}

export function detectCoreWorkspaceRoute(pathname: string, search = ''): CoreWorkspaceTab | null {
  try {
    const params = new URLSearchParams(search);
    const coreParam = params.get('core');
    if (
      coreParam === 'cms' ||
      coreParam === 'orders' ||
      coreParam === 'modules' ||
      coreParam === 'commerce'
    ) {
      return coreParam;
    }
    if (coreParam === 'true' || coreParam === '1') return 'commerce';
    const path = pathname.replace(/\/+$/, '').toLowerCase();
    if (path === '/core' || path.startsWith('/core/')) {
      const seg = path.replace(/^\/core\/?/, '');
      if (seg === 'cms' || seg === 'orders' || seg === 'modules') return seg;
      return 'commerce';
    }
  } catch {
    // Ignore
  }
  return null;
}

export function detectInitialCoreWorkspace(): CoreWorkspaceTab | null {
  if (typeof window === 'undefined') return null;
  return detectCoreWorkspaceRoute(window.location.pathname, window.location.search);
}

export function detectStandaloneDemoRoute(pathname: string, search = ''): DemoTemplateId | null {
  try {
    const params = new URLSearchParams(search);
    const demo = params.get('demo') as DemoTemplateId | null;
    if (demo && VALID_DEMO_TEMPLATES.includes(demo)) {
      return demo;
    }
    const pathMatch = pathname.match(/^\/demo\/([a-z_]+)\/?$/i);
    if (pathMatch) {
      const pathDemo = pathMatch[1].toLowerCase() as DemoTemplateId;
      if (VALID_DEMO_TEMPLATES.includes(pathDemo)) {
        return pathDemo;
      }
    }
  } catch {
    // Ignore
  }
  return null;
}

export function detectInitialStandaloneDemo(): DemoTemplateId | null {
  if (typeof window === 'undefined') return null;
  return detectStandaloneDemoRoute(window.location.pathname, window.location.search);
}

export function detectCustomDemoId(pathname: string, search = '', hostname = ''): string | null {
  try {
    const host = hostname.toLowerCase();
    const subMatch = host.match(/^(demoweb-[a-z0-9-]+)\./i);
    if (subMatch && subMatch[1]) {
      return subMatch[1].toLowerCase();
    }
    const pathMatch = pathname.match(/^\/(?:preview|demo)\/(demoweb-[a-z0-9-]+)\/?$/i);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1].toLowerCase();
    }
    const params = new URLSearchParams(search);
    const previewParam = params.get('preview');
    if (previewParam && /^demoweb-[a-z0-9-]+$/i.test(previewParam.trim())) {
      return previewParam.trim().toLowerCase();
    }
  } catch {
    // Ignore
  }
  return null;
}

export function detectInitialCustomDemoId(): string | null {
  if (typeof window === 'undefined') return null;
  return detectCustomDemoId(
    window.location.pathname,
    window.location.search,
    window.location.hostname
  );
}

export function detectClientPortalToken(pathname: string, search = ''): string | null {
  try {
    const params = new URLSearchParams(search);
    const paramToken = params.get('client')?.trim();
    if (paramToken && /^[a-z0-9_-]{16,96}$/i.test(paramToken)) {
      return paramToken;
    }
    const pathMatch = pathname.match(/^\/client\/([a-z0-9_-]{16,96})\/?$/i);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1];
    }
  } catch {
    // Ignore
  }
  return null;
}

export function detectInitialClientPortalToken(): string | null {
  if (typeof window === 'undefined') return null;
  return detectClientPortalToken(window.location.pathname, window.location.search);
}

export function detectDealRoomToken(pathname: string, search = ''): string | null {
  try {
    const params = new URLSearchParams(search);
    const dealToken = params.get('deal')?.trim();
    if (dealToken && /^[a-z0-9_-]{8,64}$/i.test(dealToken)) {
      return dealToken;
    }
    const pathMatch = pathname.match(/^\/deal\/([a-z0-9_-]{8,64})\/?$/i);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1];
    }
  } catch {
    // Ignore
  }
  return null;
}

export function detectInitialDealRoomToken(): string | null {
  if (typeof window === 'undefined') return null;
  return detectDealRoomToken(window.location.pathname, window.location.search);
}

export function detectReferralCode(search = ''): string {
  try {
    const params = new URLSearchParams(search);
    const ref = params.get('ref')?.trim();
    // Skip article slug refs (those are handled by preset/article attribution)
    if (ref && !params.get('preset') && /^[a-z0-9_-]{3,40}$/i.test(ref)) {
      return ref.toUpperCase();
    }
  } catch {
    // Ignore
  }
  return '';
}

export function detectInitialReferralCode(): string {
  if (typeof window === 'undefined') return '';
  return detectReferralCode(window.location.search);
}

export function detectArticleRouteFromPathname(pathname: string): {
  active: boolean;
  slug: string | null;
} {
  try {
    const clean = pathname.replace(/\/+$/, '');
    if (clean === '/bai-viet') {
      return { active: true, slug: null };
    }
    const m = clean.match(/^\/bai-viet\/([a-z0-9_-]{2,140})$/i);
    if (m && m[1]) {
      return { active: true, slug: m[1].toLowerCase() };
    }
  } catch {
    // Ignore
  }
  return { active: false, slug: null };
}

export function detectDemoPackRoute(
  pathname: string,
  search = ''
): { slug: string; themeId: DemoThemeId | null } | null {
  try {
    const clean = pathname.replace(/\/+$/, '');
    const m = clean.match(/^\/mau\/([a-z0-9_-]{2,80})$/i);
    if (!m || !m[1]) return null;
    const rawTheme = (new URLSearchParams(search).get('theme') || '').trim();
    const themeId = VALID_DEMO_ROUTE_THEMES.has(rawTheme as DemoThemeId)
      ? (rawTheme as DemoThemeId)
      : null;
    return { slug: m[1].toLowerCase(), themeId };
  } catch {
    return null;
  }
}

export function detectDemoPackRouteFromLocation(): {
  slug: string;
  themeId: DemoThemeId | null;
} | null {
  if (typeof window === 'undefined') return null;
  return detectDemoPackRoute(window.location.pathname, window.location.search);
}

export function detectSketchRoute(
  pathname: string,
  search = ''
): { token: string; embed: boolean } | null {
  try {
    const clean = pathname.replace(/\/+$/, '');
    const m = clean.match(/^\/phac-thao\/([A-Za-z0-9_-]{16,80})$/);
    if (!m || !m[1]) return null;
    const params = new URLSearchParams(search);
    const embed = params.get('embed') === '1' || params.get('embed') === 'true';
    return { token: m[1], embed };
  } catch {
    return null;
  }
}

export function detectSketchRouteFromLocation(): { token: string; embed: boolean } | null {
  if (typeof window === 'undefined') return null;
  return detectSketchRoute(window.location.pathname, window.location.search);
}

export function detectSnapshotRoute(pathname: string): { shortId: string } | null {
  try {
    const clean = pathname.replace(/\/+$/, '');
    const m = clean.match(/^\/snap\/([A-Za-z0-9_-]{8,24})$/);
    if (!m || !m[1]) return null;
    return { shortId: m[1] };
  } catch {
    return null;
  }
}

export function detectSnapshotRouteFromLocation(): { shortId: string } | null {
  if (typeof window === 'undefined') return null;
  return detectSnapshotRoute(window.location.pathname);
}

export function detectAuditRoute(pathname: string): { auditId: string } | null {
  try {
    const clean = pathname.replace(/\/+$/, '');
    const m = clean.match(/^\/audit\/((?:xray|xcmp)-[a-z0-9]{8,16})$/i);
    if (!m || !m[1]) return null;
    return { auditId: m[1].toLowerCase() };
  } catch {
    return null;
  }
}

export function detectAuditRouteFromLocation(): { auditId: string } | null {
  if (typeof window === 'undefined') return null;
  return detectAuditRoute(window.location.pathname);
}

export interface StarterKitSuccessRouteParams {
  token: string;
  sessionId?: string;
  provider?: string;
}

export function detectStarterKitSuccessRoute(
  pathname: string,
  search = ''
): StarterKitSuccessRouteParams | null {
  try {
    const clean = pathname.replace(/\/+$/, '').toLowerCase();
    if (clean !== '/starter-kit/success') return null;
    const params = new URLSearchParams(search);
    const token = (params.get('token') || '').trim();
    const sessionId = (params.get('session_id') || '').trim() || undefined;
    const provider = (params.get('provider') || '').trim() || undefined;
    return { token, sessionId, provider };
  } catch {
    return null;
  }
}

export function detectStarterKitSuccessRouteFromLocation(): StarterKitSuccessRouteParams | null {
  if (typeof window === 'undefined') return null;
  return detectStarterKitSuccessRoute(window.location.pathname, window.location.search);
}

export interface DetectedAppRouteSnapshot {
  isAdmin: boolean;
  coreWorkspace: CoreWorkspaceTab | null;
  standaloneDemo: DemoTemplateId | null;
  customDemoId: string | null;
  clientPortalToken: string | null;
  dealRoomToken: string | null;
  referralCode: string;
  articleRoute: { active: boolean; slug: string | null };
  demoPackRoute: { slug: string; themeId: DemoThemeId | null } | null;
  sketchRoute: { token: string; embed: boolean } | null;
  snapRoute: { shortId: string } | null;
  auditRoute: { auditId: string } | null;
  starterKitSuccessRoute: StarterKitSuccessRouteParams | null;
}

export function detectRouteFromPathname(
  pathname: string,
  search = '',
  hostname = ''
): DetectedAppRouteSnapshot {
  return {
    isAdmin: detectAdminRoute(pathname, search),
    coreWorkspace: detectCoreWorkspaceRoute(pathname, search),
    standaloneDemo: detectStandaloneDemoRoute(pathname, search),
    customDemoId: detectCustomDemoId(pathname, search, hostname),
    clientPortalToken: detectClientPortalToken(pathname, search),
    dealRoomToken: detectDealRoomToken(pathname, search),
    referralCode: detectReferralCode(search),
    articleRoute: detectArticleRouteFromPathname(pathname),
    demoPackRoute: detectDemoPackRoute(pathname, search),
    sketchRoute: detectSketchRoute(pathname, search),
    snapRoute: detectSnapshotRoute(pathname),
    auditRoute: detectAuditRoute(pathname),
    starterKitSuccessRoute: detectStarterKitSuccessRoute(pathname, search),
  };
}
