import { Suspense, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Gift,
  Loader2,
  Send,
  X,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { FloatingContactButtons } from './components/FloatingContactButtons';
import { Footer } from './components/Footer';
import { FrontendCustomBlocks } from './components/FrontendCustomBlocks';
import { Header } from './components/Header';
import { HeroSection, type SolutionNeedId } from './components/HeroSection';
import { InstantSandboxBar } from './components/InstantSandboxBar';
import { QuickIntakeForm } from './components/QuickIntakeForm';
import { SeasonalAtmosphereCanvas } from './components/SeasonalAtmosphereCanvas';
import { type SeoActiveView, useSeoHead } from './components/SeoHeadManager';
import { Step1BasicInfo } from './components/Step1BasicInfo';
import { TrustStrip } from './components/TrustStrip';
import { ViewportDeferredSection } from './components/ViewportDeferredSection';
import { submitToWebhook } from './config/webhook';
import { useAppContext } from './context/AppContext';
import { useCorePlatform } from './context/CorePlatformContext';
import { SeasonThemeProvider } from './context/SeasonThemeContext';
import { getFirebase, prefetchFirebase } from './lib/firebase';
import {
  trackFormStart,
  trackFormStepComplete,
  trackFormSubmitAttempt,
  trackFormSubmitError,
  trackFormSubmitSuccess,
  trackFormValidationError,
  trackFormView,
  trackPageView,
} from './services/analyticsService';
import { prepareSubmissionAtEdge } from './services/edgeApiService';
import {
  markBehaviorExploredDemo,
  markBehaviorExploredPricing,
  useFormBehaviorTracker,
} from './utils/formBehaviorTracker';
import { lazyWithRetry } from './utils/lazyWithRetry';

// Lazy-load heavy routes, modals, below-the-fold sections, and secondary form steps
const AdminPortal = lazyWithRetry(
  () => import('./components/admin/AdminPortal').then((mod) => ({ default: mod.AdminPortal })),
  'AdminPortal'
);
const DemoShowcaseModal = lazyWithRetry(
  () =>
    import('./components/demos/DemoShowcaseModal').then((mod) => ({
      default: mod.DemoShowcaseModal,
    })),
  'DemoShowcaseModal'
);
const StandaloneDemoPage = lazyWithRetry(
  () =>
    import('./components/demos/StandaloneDemoPage').then((mod) => ({
      default: mod.StandaloneDemoPage,
    })),
  'StandaloneDemoPage'
);
const ClientCustomDemoPage = lazyWithRetry(
  () =>
    import('./components/demos/ClientCustomDemoPage').then((mod) => ({
      default: mod.ClientCustomDemoPage,
    })),
  'ClientCustomDemoPage'
);
const ClientPortalPage = lazyWithRetry(
  () =>
    import('./components/client/ClientPortalPage').then((mod) => ({
      default: mod.ClientPortalPage,
    })),
  'ClientPortalPage'
);
const DealRoomPage = lazyWithRetry(
  () =>
    import('./components/client/DealRoomPage').then((mod) => ({
      default: mod.DealRoomPage,
    })),
  'DealRoomPage'
);
const CoreLiveWorkspacePage = lazyWithRetry(
  () =>
    import('./components/core/CoreLiveWorkspacePage').then((mod) => ({
      default: mod.CoreLiveWorkspacePage,
    })),
  'CoreLiveWorkspacePage'
);
const CmsArticleDetailPage = lazyWithRetry(
  () =>
    import('./components/core/CmsArticleDetailPage').then((mod) => ({
      default: mod.CmsArticleDetailPage,
    })),
  'CmsArticleDetailPage'
);
const DemoRoute = lazyWithRetry(() => import('./demoEngine/DemoRoute'), 'DemoRoute');
const SketchRoute = lazyWithRetry(() => import('./demoEngine/SketchRoute'), 'SketchRoute');
const AuditReportPage = lazyWithRetry(
  () => import('./components/AuditReportPage'),
  'AuditReportPage'
);
const CompletedProjectsSection = lazyWithRetry(
  () =>
    import('./components/CompletedProjectsSection').then((mod) => ({
      default: mod.CompletedProjectsSection,
    })),
  'CompletedProjectsSection'
);
const BeforeAfterSlider = lazyWithRetry(
  () =>
    import('./components/BeforeAfterSlider').then((mod) => ({
      default: mod.BeforeAfterSlider,
    })),
  'BeforeAfterSlider'
);
const IcebergArchitectureSection = lazyWithRetry(
  () =>
    import('./components/IcebergArchitectureSection').then((mod) => ({
      default: mod.IcebergArchitectureSection,
    })),
  'IcebergArchitectureSection'
);
const MetricStripAndProcess = lazyWithRetry(
  () =>
    import('./components/MetricStripAndProcess').then((mod) => ({
      default: mod.MetricStripAndProcess,
    })),
  'MetricStripAndProcess'
);
const PublicCaseStudiesStrip = lazyWithRetry(
  () =>
    import('./components/PublicCaseStudiesStrip').then((mod) => ({
      default: mod.PublicCaseStudiesStrip,
    })),
  'PublicCaseStudiesStrip'
);
const PricingGuide = lazyWithRetry(
  () =>
    import('./components/PricingGuide').then((mod) => ({
      default: mod.PricingGuide,
    })),
  'PricingGuide'
);
const TestimonialsSection = lazyWithRetry(
  () =>
    import('./components/TestimonialsSection').then((mod) => ({
      default: mod.TestimonialsSection,
    })),
  'TestimonialsSection'
);
const FaqSection = lazyWithRetry(
  () =>
    import('./components/FaqSection').then((mod) => ({
      default: mod.FaqSection,
    })),
  'FaqSection'
);
const Step2ExtendedInfo = lazyWithRetry(
  () =>
    import('./components/Step2ExtendedInfo').then((mod) => ({
      default: mod.Step2ExtendedInfo,
    })),
  'Step2ExtendedInfo'
);
const Step3ReviewConfirm = lazyWithRetry(
  () =>
    import('./components/Step3ReviewConfirm').then((mod) => ({
      default: mod.Step3ReviewConfirm,
    })),
  'Step3ReviewConfirm'
);
const ThankYouView = lazyWithRetry(
  () =>
    import('./components/ThankYouView').then((mod) => ({
      default: mod.ThankYouView,
    })),
  'ThankYouView'
);
const PlaybookDrawer = lazyWithRetry(
  () =>
    import('./components/PlaybookDrawer').then((mod) => ({
      default: mod.PlaybookDrawer,
    })),
  'PlaybookDrawer'
);
const SeasonalThemeControl = lazyWithRetry(
  () =>
    import('./components/SeasonalThemeControl').then((mod) => ({
      default: mod.SeasonalThemeControl,
    })),
  'SeasonalThemeControl'
);

import type { CoreWorkspaceTab } from './components/core/CoreLiveWorkspacePage';
import {
  CompletedWebProject,
  DemoStyleId,
  FormStep,
  FrontendPlaybookKey,
  IdeaFormData,
  INITIAL_FORM_DATA,
  IntakeMode,
  SubmittedRecord,
  ValidationErrors,
} from './types/ideaForm';
import type { DemoTemplateDefinition, DemoTemplateId } from './types/demoSandbox';
import type { AiIntakeAutofillFields } from './types/refinement';
import type { ThankYouSketchState } from './demoEngine/ThankYouSketchCard';
import type { WebsiteXrayReport } from './edge/websiteXrayEngine';
import { buildInstantSandboxUrl } from './demoEngine/personalizePack';
import { computeInstantPackageEstimate } from './utils/packageEstimator';
import { resolveFirstErrorKey, scrollToFirstError } from './utils/scrollToFirstError';
import {
  hasErrors,
  validatePartialIntake,
  validateQuickIntake,
  validateStep1,
  validateStep2,
  validateStep3,
} from './utils/validation';

const DRAFT_STORAGE_KEY = 'ytuongkh_duyvo_win_draft_v2';
const COOLDOWN_STORAGE_KEY = 'ytuongkh_duyvo_win_cooldown_v1';

interface CooldownMeta {
  submittedAtMs: number;
  requestCode: string;
}

function loadCooldownFromStorage(): CooldownMeta | null {
  try {
    const raw = localStorage.getItem(COOLDOWN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CooldownMeta>;
    if (typeof parsed.submittedAtMs === 'number' && parsed.submittedAtMs > 0) {
      return {
        submittedAtMs: parsed.submittedAtMs,
        requestCode: String(parsed.requestCode || ''),
      };
    }
    return null;
  } catch {
    return null;
  }
}

const DEMO_TEMPLATE_BASE_STYLE_MAP: Record<DemoTemplateId, DemoStyleId> = {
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

const VALID_DEMO_TEMPLATES: DemoTemplateId[] = Object.keys(
  DEMO_TEMPLATE_BASE_STYLE_MAP
) as DemoTemplateId[];

type FormUiMode = 'quick' | 'full';

function loadDraftFromStorage(): IdeaFormData {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return INITIAL_FORM_DATA;
    const parsed = JSON.parse(raw) as Partial<IdeaFormData> & { _intakeMode?: unknown };
    const { _intakeMode: _ignoredMode, ...rest } = parsed;
    void _ignoredMode;
    return {
      ...INITIAL_FORM_DATA,
      ...rest,
      referenceLinks:
        Array.isArray(parsed.referenceLinks) && parsed.referenceLinks.length > 0
          ? parsed.referenceLinks
          : INITIAL_FORM_DATA.referenceLinks,
      uploadedAssets: Array.isArray(parsed.uploadedAssets) ? parsed.uploadedAssets : [],
      features: Array.isArray(parsed.features) ? parsed.features : [],
      aiAutomationTasks: Array.isArray(parsed.aiAutomationTasks) ? parsed.aiAutomationTasks : [],
      brandColors: Array.isArray(parsed.brandColors) ? parsed.brandColors : [],
    };
  } catch {
    return INITIAL_FORM_DATA;
  }
}

function loadInitialIntakeMode(): FormUiMode {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { _intakeMode?: unknown };
      if (parsed._intakeMode === 'quick' || parsed._intakeMode === 'full') {
        return parsed._intakeMode;
      }
    }
  } catch {
    // Ignore storage errors
  }
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    return 'quick';
  }
  return 'full';
}

function detectInitialAdminView(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === 'true') return true;
    const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    return path === '/admin';
  } catch {
    return false;
  }
}

function detectInitialCoreWorkspace(): CoreWorkspaceTab | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const coreParam = params.get('core');
    if (coreParam === 'cms' || coreParam === 'orders' || coreParam === 'modules' || coreParam === 'commerce') {
      return coreParam;
    }
    if (coreParam === 'true' || coreParam === '1') return 'commerce';
    const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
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

function detectInitialStandaloneDemo(): DemoTemplateId | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const demo = params.get('demo') as DemoTemplateId | null;
    if (demo && VALID_DEMO_TEMPLATES.includes(demo)) {
      return demo;
    }
    const pathMatch = window.location.pathname.match(/^\/demo\/([a-z_]+)\/?$/i);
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

function detectInitialCustomDemoId(): string | null {
  try {
    const host = window.location.hostname.toLowerCase();
    const subMatch = host.match(/^(demoweb-[a-z0-9-]+)\./i);
    if (subMatch && subMatch[1]) {
      return subMatch[1].toLowerCase();
    }
    const pathMatch = window.location.pathname.match(/^\/(?:preview|demo)\/(demoweb-[a-z0-9-]+)\/?$/i);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1].toLowerCase();
    }
    const params = new URLSearchParams(window.location.search);
    const previewParam = params.get('preview');
    if (previewParam && /^demoweb-[a-z0-9-]+$/i.test(previewParam.trim())) {
      return previewParam.trim().toLowerCase();
    }
  } catch {
    // Ignore
  }
  return null;
}

function detectInitialClientPortalToken(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramToken = params.get('client')?.trim();
    if (paramToken && /^[a-z0-9_-]{16,96}$/i.test(paramToken)) {
      return paramToken;
    }
    const pathMatch = window.location.pathname.match(/^\/client\/([a-z0-9_-]{16,96})\/?$/i);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1];
    }
  } catch {
    // Ignore
  }
  return null;
}

function detectInitialDealRoomToken(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const dealToken = params.get('deal')?.trim();
    if (dealToken && /^[a-z0-9_-]{8,64}$/i.test(dealToken)) {
      return dealToken;
    }
    const pathMatch = window.location.pathname.match(/^\/deal\/([a-z0-9_-]{8,64})\/?$/i);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1];
    }
  } catch {
    // Ignore
  }
  return null;
}

function detectInitialReferralCode(): string {
  try {
    const params = new URLSearchParams(window.location.search);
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

function detectArticleRouteFromPathname(pathname: string): { active: boolean; slug: string | null } {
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

const VALID_DEMO_ROUTE_THEMES = new Set<DemoStyleId>([
  'minimal_modern',
  'luxury_premium',
  'nail_spa_beauty',
  'tech_dark',
  'friendly_creative',
  'corporate_pro',
]);

function detectDemoPackRouteFromLocation(): { slug: string; themeId: DemoStyleId | null } | null {
  try {
    const clean = window.location.pathname.replace(/\/+$/, '');
    const m = clean.match(/^\/mau\/([a-z0-9_-]{2,80})$/i);
    if (!m || !m[1]) return null;
    const rawTheme = (new URLSearchParams(window.location.search).get('theme') || '').trim();
    const themeId = VALID_DEMO_ROUTE_THEMES.has(rawTheme as DemoStyleId)
      ? (rawTheme as DemoStyleId)
      : null;
    return { slug: m[1].toLowerCase(), themeId };
  } catch {
    return null;
  }
}

function detectSketchRouteFromLocation(): { token: string; embed: boolean } | null {
  try {
    const clean = window.location.pathname.replace(/\/+$/, '');
    const m = clean.match(/^\/phac-thao\/([A-Za-z0-9_-]{16,80})$/);
    if (!m || !m[1]) return null;
    const params = new URLSearchParams(window.location.search);
    const embed = params.get('embed') === '1' || params.get('embed') === 'true';
    return { token: m[1], embed };
  } catch {
    return null;
  }
}

function detectAuditRouteFromLocation(): { auditId: string } | null {
  try {
    const clean = window.location.pathname.replace(/\/+$/, '');
    const m = clean.match(/^\/audit\/(xray-[a-z0-9]{8,16})$/i);
    if (!m || !m[1]) return null;
    return { auditId: m[1].toLowerCase() };
  } catch {
    return null;
  }
}

const CTA_PRESET_WEBSITE_TYPE_MAP: Record<string, { websiteType: string; labelVi: string; labelEn: string }> = {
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

export default function App() {
  const {
    lang,
    setLang,
    t,
    isAdmin,
    ensureAuthInitialized,
    siteSettings,
    catalog,
    publicPlaybook,
    adminSettings,
    edgeStatus,
    buildShareableDemoUrl,
  } = useAppContext();
  const { ensureCoreHydrated } = useCorePlatform();

  const [formData, setFormData] = useState<IdeaFormData>(() => {
    const draft = loadDraftFromStorage();
    const urlRef = detectInitialReferralCode();
    return urlRef ? { ...draft, referralCode: urlRef } : draft;
  });
  const [intakeMode, setIntakeMode] = useState<FormUiMode>(() => loadInitialIntakeMode());
  const [currentStep, setCurrentStep] = useState<FormStep>(1);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<SubmittedRecord | null>(null);

  // Invisible Anti-Bot states (all toggleable in Backend Security tab)
  const [honeypotValue, setHoneypotValue] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const formOpenedAtRef = useRef<number>(Date.now());

  const [isAdminView, setIsAdminView] = useState<boolean>(() => detectInitialAdminView());
  const [activeCoreTab, setActiveCoreTab] = useState<CoreWorkspaceTab | null>(() =>
    detectInitialCoreWorkspace()
  );
  const [standaloneDemoStyle, setStandaloneDemoStyle] = useState<DemoTemplateId | null>(() =>
    detectInitialStandaloneDemo()
  );
  const [activeCustomDemoId, setActiveCustomDemoId] = useState<string | null>(() =>
    detectInitialCustomDemoId()
  );
  const [activeClientPortalToken, setActiveClientPortalToken] = useState<string | null>(() =>
    detectInitialClientPortalToken()
  );
  const [activeDealRoomToken, setActiveDealRoomToken] = useState<string | null>(() =>
    detectInitialDealRoomToken()
  );
  const [articleRoute, setArticleRoute] = useState<{ active: boolean; slug: string | null }>(() =>
    detectArticleRouteFromPathname(window.location.pathname)
  );
  const [demoPackRoute, setDemoPackRoute] = useState<{
    slug: string;
    themeId: DemoStyleId | null;
  } | null>(() => detectDemoPackRouteFromLocation());
  const [sketchRoute, setSketchRoute] = useState<{
    token: string;
    embed: boolean;
  } | null>(() => detectSketchRouteFromLocation());
  const [auditRoute, setAuditRoute] = useState<{ auditId: string } | null>(() =>
    detectAuditRouteFromLocation()
  );
  const [cachedAuditReport, setCachedAuditReport] = useState<WebsiteXrayReport | null>(null);
  const [sketchState, setSketchState] = useState<ThankYouSketchState>({ status: 'idle' });
  const [modalDemoStyle, setModalDemoStyle] = useState<DemoStyleId | null>(null);
  const [isPlaybookOpen, setIsPlaybookOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [cooldownMeta, setCooldownMeta] = useState<CooldownMeta | null>(() =>
    loadCooldownFromStorage()
  );
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const [isFormInView, setIsFormInView] = useState(false);

  const formCardRef = useRef<HTMLDivElement>(null);
  const lastTrackedPageRef = useRef<string>('');
  const funnelFiredRef = useRef({
    formView: false,
    formStart: false,
    step1Complete: false,
    step2Complete: false,
    submitSuccess: false,
  });

  const behaviorTracker = useFormBehaviorTracker();

  useEffect(() => {
    if (modalDemoStyle || standaloneDemoStyle || demoPackRoute) {
      markBehaviorExploredDemo();
    }
  }, [modalDemoStyle, standaloneDemoStyle, demoPackRoute]);

  useEffect(() => {
    if (isAdminView || submittedRecord || !isFormInView) return;
    if (funnelFiredRef.current.formView) return;
    funnelFiredRef.current.formView = true;
    trackFormView(lang);
  }, [isFormInView, submittedRecord, isAdminView, lang]);

  const activeSeoView: SeoActiveView = activeCustomDemoId
    ? 'preview'
    : activeClientPortalToken
      ? 'client'
      : activeDealRoomToken
        ? 'deal'
        : isAdminView
          ? 'admin'
          : activeCoreTab
            ? 'core'
            : standaloneDemoStyle
              ? 'demo'
              : 'home';

  useSeoHead({
    seoConfig: siteSettings.seo,
    lang,
    activeView: activeSeoView,
    demoId: standaloneDemoStyle,
    coreTab: activeCoreTab,
    faqItems: siteSettings.frontendCms?.faqs,
    showFaq: siteSettings.frontendCms?.sectionVisibility?.showFaq !== false,
  });

  // Privacy-first automatic page view tracking across public views & intake steps
  useEffect(() => {
    if (isAdminView) return;
    const pagePath = activeCustomDemoId
      ? `/preview/${activeCustomDemoId}`
      : activeClientPortalToken
        ? '/client/:token'
        : standaloneDemoStyle
          ? `/demo/${standaloneDemoStyle}`
          : submittedRecord
            ? '/thank-you'
            : currentStep === 1
              ? '/'
              : `/step-${currentStep}`;
    const trackKey = `${pagePath}:${lang}`;
    if (lastTrackedPageRef.current === trackKey) return;
    lastTrackedPageRef.current = trackKey;
    trackPageView(pagePath, lang, {
      styleId: standaloneDemoStyle
        ? DEMO_TEMPLATE_BASE_STYLE_MAP[standaloneDemoStyle]
        : undefined,
      source: standaloneDemoStyle ? 'standalone' : activeClientPortalToken ? 'portal' : 'app',
    });
  }, [
    isAdminView,
    activeCustomDemoId,
    activeClientPortalToken,
    standaloneDemoStyle,
    submittedRecord,
    currentStep,
    lang,
  ]);

  // Warm up Firebase SDK quietly when visitor reaches Step 3 or scrolls into Quick Intake
  useEffect(() => {
    if (!submittedRecord && (currentStep === 3 || (intakeMode === 'quick' && isFormInView))) {
      prefetchFirebase();
    }
  }, [currentStep, intakeMode, isFormInView, submittedRecord]);

  // Ensure Firebase Auth is initialized when entering Admin / Core / Client / Deal views
  useEffect(() => {
    if (isAdminView || activeCoreTab || activeClientPortalToken || activeDealRoomToken) {
      void ensureAuthInitialized();
    }
  }, [
    isAdminView,
    activeCoreTab,
    activeClientPortalToken,
    activeDealRoomToken,
    ensureAuthInitialized,
  ]);

  // Ensure Core D1 + 60-article defaults pack hydrates only when Admin / Core / Articles are active
  useEffect(() => {
    if (isAdminView || activeCoreTab || articleRoute.active) {
      ensureCoreHydrated();
    }
  }, [isAdminView, activeCoreTab, articleRoute.active, ensureCoreHydrated]);

  const cooldownHours = Math.max(
    0,
    Math.min(168, Number(siteSettings.security?.submissionCooldownHours ?? 24))
  );
  const cooldownRemainingMs =
    !isAdmin && cooldownHours > 0 && cooldownMeta
      ? Math.max(0, cooldownMeta.submittedAtMs + cooldownHours * 3600 * 1000 - nowTick)
      : 0;

  useEffect(() => {
    if (isAdmin || cooldownRemainingMs <= 0) return;
    const intervalMs = cooldownRemainingMs <= 120_000 ? 1000 : 30_000;
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isAdmin, cooldownRemainingMs]);

  // Track whether the intake form section is visible in viewport for context-aware mobile sticky bar
  useEffect(() => {
    const el = formCardRef.current;
    if (!el || submittedRecord) {
      setIsFormInView(false);
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setIsFormInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsFormInView(entry.isIntersecting);
        }
      },
      {
        threshold: 0,
        rootMargin: '-35% 0px -35% 0px',
      }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [
    submittedRecord,
    isAdminView,
    activeCoreTab,
    standaloneDemoStyle,
    activeCustomDemoId,
    activeClientPortalToken,
    activeDealRoomToken,
    articleRoute.active,
    demoPackRoute?.slug,
    sketchRoute?.token,
    auditRoute?.auditId,
    siteSettings.frontendCms?.sectionVisibility?.showIdeaForm,
  ]);

  // Sync browser Back/Forward for /bai-viet, /bai-viet/:slug, /mau/:slug, /phac-thao/:token, and /audit/:id
  useEffect(() => {
    const onPopState = () => {
      setArticleRoute(detectArticleRouteFromPathname(window.location.pathname));
      setDemoPackRoute(detectDemoPackRouteFromLocation());
      setSketchRoute(detectSketchRouteFromLocation());
      setAuditRoute(detectAuditRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Context-aware CTA pre-fill on initial mount when arriving via /?preset=<type>&ref=<slug>#bieu-mau
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const presetKey = (params.get('preset') || '').trim().toLowerCase();
      const refSlug = (params.get('ref') || '').trim();
      const hash = window.location.hash.toLowerCase();
      if (!presetKey) {
        if (hash === '#bieu-mau' || hash === '#intake-form') {
          window.setTimeout(() => {
            formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 140);
        }
        return;
      }
      const mapped = CTA_PRESET_WEBSITE_TYPE_MAP[presetKey];
      if (!mapped) return;
      const sourceNote = refSlug ? `[Nguồn bài viết: /bai-viet/${refSlug}]` : '';
      setFormData((prev) => {
        const notes = (prev.freeformNotes || '').trim();
        const nextNotes =
          sourceNote && !notes.includes(sourceNote)
            ? notes
              ? `${notes}\n${sourceNote}`
              : sourceNote
            : notes;
        return {
          ...prev,
          websiteType: mapped.websiteType,
          ...(presetKey === 'upgrade' ? { domainStatus: 'have_domain' as const } : {}),
          freeformNotes: nextNotes,
        };
      });
      setCurrentStep(1);
      window.setTimeout(() => {
        formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
    } catch {
      // Ignore URL parse errors
    }
  }, []);

  // Discreet owner shortcut: Ctrl+Shift+A / Cmd+Shift+A opens Admin Portal without exposing Admin UI to visitors
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setIsAdminView((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auto-save local draft seamlessly (including selected intakeMode) without losing progress
  useEffect(() => {
    try {
      const compactAssets = formData.uploadedAssets.filter((a) => !a.isOversized);
      const payloadToPersist = {
        ...formData,
        uploadedAssets: compactAssets,
        _intakeMode: intakeMode,
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payloadToPersist));
    } catch {
      try {
        localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({ ...formData, uploadedAssets: [], _intakeMode: intakeMode })
        );
      } catch {
        // Ignore storage unavailable errors
      }
    }
  }, [formData, intakeMode]);

  const showToast = (message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  const syncUrlParams = (updates: {
    admin?: boolean;
    core?: CoreWorkspaceTab | null;
    demo?: DemoTemplateId | null;
    preview?: string | null;
    client?: string | null;
  }) => {
    try {
      const url = new URL(window.location.href);
      if (updates.admin !== undefined) {
        if (updates.admin) url.searchParams.set('admin', 'true');
        else url.searchParams.delete('admin');
      }
      if (updates.core !== undefined) {
        if (updates.core) url.searchParams.set('core', updates.core);
        else {
          url.searchParams.delete('core');
          if (/^\/core(\/|$)/i.test(url.pathname)) {
            url.pathname = '/';
          }
        }
      }
      if (updates.demo !== undefined) {
        if (updates.demo) url.searchParams.set('demo', updates.demo);
        else url.searchParams.delete('demo');
      }
      if (updates.preview !== undefined) {
        if (updates.preview) url.searchParams.set('preview', updates.preview);
        else {
          url.searchParams.delete('preview');
          if (/^\/preview\//i.test(url.pathname)) {
            url.pathname = '/';
          }
        }
      }
      if (updates.client !== undefined) {
        if (updates.client) url.searchParams.set('client', updates.client);
        else {
          url.searchParams.delete('client');
          if (/^\/client\//i.test(url.pathname)) {
            url.pathname = '/';
          }
        }
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore
    }
  };

  const scrollToFormTop = () => {
    formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const [aiUndoSnapshot, setAiUndoSnapshot] = useState<IdeaFormData | null>(null);

  const markFormStarted = () => {
    if (funnelFiredRef.current.formStart) return;
    funnelFiredRef.current.formStart = true;
    trackFormStart(lang);
  };

  const handleFieldChange = <K extends keyof IdeaFormData>(field: K, value: IdeaFormData[K]) => {
    markFormStarted();
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (field in errors) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as keyof ValidationErrors];
        return next;
      });
    }
  };

  const handleApplyAiAutofill = (fields: AiIntakeAutofillFields, summary: string) => {
    markFormStarted();
    setAiUndoSnapshot(formData);
    setFormData((prev) => {
      const extraLines: string[] = [];
      if (fields.targetAudience) {
        extraLines.push(
          lang === 'en'
            ? `Target audience: ${fields.targetAudience}`
            : `Khách hàng mục tiêu: ${fields.targetAudience}`
        );
      }
      if (fields.requiredPages && fields.requiredPages.length > 0) {
        extraLines.push(
          lang === 'en'
            ? `Suggested pages: ${fields.requiredPages.join(', ')}`
            : `Cấu trúc trang đề xuất: ${fields.requiredPages.join(', ')}`
        );
      }
      if (fields.freeformNotes) {
        extraLines.push(fields.freeformNotes);
      }
      const extraBlock = extraLines.join('\n');
      const nextNotes = extraBlock
        ? prev.freeformNotes.trim()
          ? `${prev.freeformNotes.trim()}\n${extraBlock}`
          : extraBlock
        : prev.freeformNotes;

      return {
        ...prev,
        brandName: fields.brandName || prev.brandName,
        websiteType: fields.websiteType || prev.websiteType,
        industry: fields.industry || prev.industry,
        primaryGoal: fields.primaryGoal || prev.primaryGoal,
        businessSummary: fields.businessSummary || prev.businessSummary,
        visualStyle: fields.visualStyle || prev.visualStyle,
        brandColors:
          fields.brandColors && fields.brandColors.length > 0
            ? fields.brandColors
            : prev.brandColors,
        features:
          fields.desiredFeatures && fields.desiredFeatures.length > 0
            ? fields.desiredFeatures
            : prev.features,
        existingDomain: fields.existingDomain || prev.existingDomain,
        templateReferenceUrl: fields.templateReferenceUrl || prev.templateReferenceUrl,
        freeformNotes: nextNotes,
      };
    });
    setErrors({});
    showToast(summary);
  };

  const handleUndoAiAutofill = () => {
    if (!aiUndoSnapshot) return;
    setFormData(aiUndoSnapshot);
    setAiUndoSnapshot(null);
    showToast(
      lang === 'en'
        ? 'Restored previous form values before quick auto-fill.'
        : 'Đã hoàn tác về dữ liệu biểu mẫu trước khi điền nhanh.'
    );
  };

  const focusFirstErrorField = (errObj: ValidationErrors, step: FormStep = currentStep) => {
    scrollToFirstError(errObj, step, scrollToFormTop);
  };

  const handleApplyQuickPreset = (patch: Partial<IdeaFormData>, label: string) => {
    markFormStarted();
    setFormData((prev) => ({
      ...prev,
      ...patch,
    }));
    setErrors((prev) => {
      const next = { ...prev };
      if (patch.websiteType) delete next.websiteType;
      return next;
    });
    showToast(
      lang === 'en'
        ? `Quick setup applied: ${label}`
        : `Đã chọn nhanh gói mẫu: ${label} — bạn có thể tuỳ chỉnh thêm bất kỳ mục nào.`
    );
  };

  const handleSelectSolutionNeed = (needId: SolutionNeedId) => {
    const configMap: Record<
      SolutionNeedId,
      {
        tagVi: string;
        tagEn: string;
        toastVi: string;
        toastEn: string;
        patch: Partial<IdeaFormData>;
      }
    > = {
      upgrade_existing: {
        tagVi: '[Nhu cầu ưu tiên: Nâng cấp & Tái thiết Website cũ — giữ trọn SEO & tăng tốc]',
        tagEn: '[Priority Need: Upgrade & Modernize Existing Website — preserve SEO & boost speed]',
        toastVi: 'Đã chọn nhu cầu "Nâng cấp Website cũ" — hãy điền link web hiện tại để nhận bản Demo 0đ.',
        toastEn: 'Selected "Upgrade Existing Website" — share your current site URL for a free Demo.',
        patch: {
          domainStatus: 'have_domain',
        },
      },
      new_custom_webapp: {
        tagVi: '[Nhu cầu ưu tiên: Thiết kế Webapp mới 100% theo ý tưởng & tính năng riêng]',
        tagEn: '[Priority Need: 100% Bespoke New Webapp — tailored features & workflow]',
        toastVi: 'Đã chọn nhu cầu "Thiết kế Webapp mới 100%" — hãy chia sẻ ý tưởng bạn mong muốn.',
        toastEn: 'Selected "100% New Custom Webapp" — describe your exact vision below.',
        patch: {
          websiteType: 'custom_webapp',
        },
      },
      ai_coding_workspace: {
        tagVi:
          '[Nhu cầu ưu tiên: Tạo Môi trường Tự Thiết kế Chuyên nghiệp cùng AI-Coding thấu hiểu ngôn ngữ tự nhiên]',
        tagEn:
          '[Priority Need: Pro Self-Design Workspace Powered by Natural-Language AI-Coding]',
        toastVi:
          'Đã chọn nhu cầu "Môi trường Tự Thiết kế AI-Coding" — chia sẻ mục tiêu để chúng tôi dựng không gian chuẩn cho bạn.',
        toastEn:
          'Selected "AI-Coding Self-Design Studio" — share your goals so we can tailor your workspace.',
        patch: {
          websiteType: 'custom_webapp',
          primaryGoal: 'internal_ops',
        },
      },
    };

    const selected = configMap[needId];
    const tagLine = lang === 'en' ? selected.tagEn : selected.tagVi;

    setFormData((prev) => {
      const existingNotes = (prev.freeformNotes || '').trim();
      const nextNotes = existingNotes.includes(tagLine)
        ? existingNotes
        : existingNotes
          ? `${existingNotes}\n${tagLine}`
          : tagLine;
      return {
        ...prev,
        ...selected.patch,
        websiteType: prev.websiteType || selected.patch.websiteType || '',
        freeformNotes: nextNotes,
      };
    });
    setSubmittedRecord(null);
    setCurrentStep(1);
    showToast(lang === 'en' ? selected.toastEn : selected.toastVi);
    window.setTimeout(scrollToFormTop, 80);
  };

  const handleSelectPricingTier = (websiteType: string, tierName: string) => {
    const tagLine =
      lang === 'en'
        ? `[Interested in Pricing Category: ${tierName}]`
        : `[Quan tâm khoảng giá: ${tierName}]`;
    setFormData((prev) => {
      const existingNotes = (prev.freeformNotes || '').trim();
      const nextNotes = existingNotes.includes(tagLine)
        ? existingNotes
        : existingNotes
          ? `${existingNotes}\n${tagLine}`
          : tagLine;
      return {
        ...prev,
        websiteType,
        freeformNotes: nextNotes,
      };
    });
    setErrors((prev) => {
      const next = { ...prev };
      delete next.websiteType;
      return next;
    });
    setSubmittedRecord(null);
    setCurrentStep(1);
    showToast(
      lang === 'en'
        ? `Selected "${tierName}" — fill in your brief below to receive a free working Demo!`
        : `Đã chọn "${tierName}" — điền thông tin bên dưới để nhận bản Demo chạy thật 0đ!`
    );
    window.setTimeout(scrollToFormTop, 80);
  };

  const handleNextStep = () => {
    if (currentStep === 1) {
      const step1Errors = validateStep1(formData, lang);
      if (hasErrors(step1Errors)) {
        setErrors(step1Errors);
        const firstKey = resolveFirstErrorKey(step1Errors, 1);
        if (firstKey) trackFormValidationError(1, firstKey, lang);
        focusFirstErrorField(step1Errors, 1);
        return;
      }
      if (!funnelFiredRef.current.step1Complete) {
        funnelFiredRef.current.step1Complete = true;
        trackFormStepComplete(1, lang);
      }
      setErrors({});
      setCurrentStep(2);
      scrollToFormTop();
      return;
    }

    if (currentStep === 2) {
      const step2Errors = validateStep2(formData, lang);
      if (hasErrors(step2Errors)) {
        setErrors(step2Errors);
        const firstKey = resolveFirstErrorKey(step2Errors, 2);
        if (firstKey) trackFormValidationError(2, firstKey, lang);
        focusFirstErrorField(step2Errors, 2);
        return;
      }
      if (!funnelFiredRef.current.step2Complete) {
        funnelFiredRef.current.step2Complete = true;
        trackFormStepComplete(2, lang);
      }
      setErrors({});
      setCurrentStep(3);
      scrollToFormTop();
    }
  };

  const handlePrevStep = () => {
    setErrors({});
    if (currentStep === 2) setCurrentStep(1);
    if (currentStep === 3) setCurrentStep(2);
    scrollToFormTop();
  };

  const handleStepTabClick = (targetStep: FormStep) => {
    if (submittedRecord || targetStep === currentStep) return;

    if (targetStep > currentStep && !isAdmin) {
      if (currentStep === 1) {
        const step1Errors = validateStep1(formData, lang);
        if (hasErrors(step1Errors)) {
          setErrors(step1Errors);
          const firstKey = resolveFirstErrorKey(step1Errors, 1);
          if (firstKey) trackFormValidationError(1, firstKey, lang);
          focusFirstErrorField(step1Errors, 1);
          return;
        }
        if (!funnelFiredRef.current.step1Complete) {
          funnelFiredRef.current.step1Complete = true;
          trackFormStepComplete(1, lang);
        }
      }
      if (targetStep === 3) {
        const step1Errors = validateStep1(formData, lang);
        const step2Errors = validateStep2(formData, lang);
        const combined = { ...step1Errors, ...step2Errors };
        if (hasErrors(combined)) {
          setErrors(combined);
          if (hasErrors(step1Errors)) {
            const firstKey = resolveFirstErrorKey(step1Errors, 1);
            if (firstKey) trackFormValidationError(1, firstKey, lang);
            setCurrentStep(1);
            focusFirstErrorField(step1Errors, 1);
          } else {
            const firstKey = resolveFirstErrorKey(step2Errors, 2);
            if (firstKey) trackFormValidationError(2, firstKey, lang);
            setCurrentStep(2);
            focusFirstErrorField(step2Errors, 2);
          }
          return;
        }
        if (!funnelFiredRef.current.step2Complete) {
          funnelFiredRef.current.step2Complete = true;
          trackFormStepComplete(2, lang);
        }
      }
    }

    setErrors({});
    setCurrentStep(targetStep);
  };

  const handleApplyStyleFromDemo = (
    styleId: DemoStyleId,
    suggestedColors?: string[],
    customBrandName?: string
  ) => {
    setFormData((prev) => ({
      ...prev,
      visualStyle: styleId,
      brandName:
        customBrandName && customBrandName.trim().length > 0 && !prev.brandName.trim()
          ? customBrandName.trim()
          : prev.brandName,
      brandColors:
        suggestedColors && suggestedColors.length > 0
          ? suggestedColors.slice(0, 2)
          : prev.brandColors,
    }));
    showToast(
      lang === 'en'
        ? 'Visual style & sandbox customization applied to your brief!'
        : 'Đã áp dụng phong cách và tuỳ chỉnh Demo vào phiếu yêu cầu của bạn!'
    );
  };

  const handleCopyDemoLink = async (styleId: DemoStyleId, customUrl?: string) => {
    const url = customUrl?.trim() || buildShareableDemoUrl(styleId, lang);
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.demo.copiedLink);
    } catch {
      showToast(url);
    }
  };

  const handleCopyTemplateLink = async (templateId: DemoTemplateId) => {
    const url = `${window.location.origin}/?demo=${encodeURIComponent(templateId)}&lang=${lang}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.demo.copiedLink);
    } catch {
      showToast(url);
    }
  };

  const handleSelectTemplateForBrief = (template: DemoTemplateDefinition) => {
    const refUrl = `${window.location.origin}/?demo=${encodeURIComponent(template.id)}`;
    const tagLine =
      lang === 'en'
        ? `[Selected Template ${template.editorialIndex}: ${template.name.en} — ${template.category.en}]`
        : `[Mẫu đã chọn ${template.editorialIndex}: ${template.name.vi} — ${template.category.vi}]`;

    setFormData((prev) => {
      const existingNotes = (prev.freeformNotes || '').trim();
      const nextNotes = existingNotes.includes(template.name[lang])
        ? existingNotes
        : existingNotes
          ? `${existingNotes}\n${tagLine}`
          : tagLine;

      return {
        ...prev,
        visualStyle: template.baseStyleId,
        brandColors: template.swatches.slice(0, 2),
        templateReferenceUrl: refUrl,
        websiteType: prev.websiteType || template.suggestedWebsiteType || '',
        freeformNotes: nextNotes,
      };
    });

    showToast(
      lang === 'en'
        ? `Selected "${template.name.en}" — share any tweaks you want in the brief below!`
        : `Đã chọn mẫu "${template.name.vi}" — hãy chia sẻ thêm điểm bạn muốn biến tấu để Studio đáp ứng nhanh nhất nhé!`
    );
    window.setTimeout(scrollToFormTop, 100);
  };

  const handleAdoptCompletedProjectForBrief = (project: CompletedWebProject) => {
    const tagLine =
      lang === 'en'
        ? `[Live Reference Project: ${project.title.en} (${project.url}) — ${project.category.en}]`
        : `[Tham khảo dự án thực tế: ${project.title.vi} (${project.url}) — ${project.category.vi}]`;

    setFormData((prev) => {
      const existingNotes = (prev.freeformNotes || '').trim();
      const nextNotes = existingNotes.includes(project.domain)
        ? existingNotes
        : existingNotes
          ? `${existingNotes}\n${tagLine}`
          : tagLine;

      return {
        ...prev,
        templateReferenceUrl: project.url,
        websiteType: prev.websiteType || project.suggestedWebsiteType || 'custom_webapp',
        brandColors:
          prev.brandColors.length > 0 ? prev.brandColors : [project.themeColor, '#0B192C'],
        freeformNotes: nextNotes,
      };
    });

    setSubmittedRecord(null);
    setCurrentStep(1);
    showToast(
      lang === 'en'
        ? `Linked "${project.title.en}" as your reference — describe your business below for a free Demo!`
        : `Đã gắn dự án thực tế "${project.title.vi}" làm mẫu tham khảo — hãy điền thông tin để nhận bản Demo 0đ!`
    );
    window.setTimeout(scrollToFormTop, 100);
  };

  const handleSubmit = async (options?: { mode?: IntakeMode; lastStep?: FormStep }) => {
    const effectiveMode: IntakeMode =
      options?.mode || (intakeMode === 'quick' ? 'quick' : 'full');
    const effectiveLastStep: FormStep | undefined =
      effectiveMode === 'partial'
        ? options?.lastStep || currentStep
        : effectiveMode === 'full'
          ? 3
          : undefined;

    if (effectiveMode === 'quick') {
      const quickErrors = validateQuickIntake(formData, lang);
      if (hasErrors(quickErrors)) {
        setErrors(quickErrors);
        const firstKey = resolveFirstErrorKey(quickErrors);
        if (firstKey) trackFormValidationError(1, firstKey, lang);
        scrollToFirstError(quickErrors, undefined, scrollToFormTop);
        return;
      }
    } else if (effectiveMode === 'partial') {
      const partialErrors = validatePartialIntake(formData, lang);
      if (hasErrors(partialErrors)) {
        setErrors(partialErrors);
        const firstKey = resolveFirstErrorKey(partialErrors, 3);
        if (firstKey) trackFormValidationError(effectiveLastStep || currentStep, firstKey, lang);
        scrollToFirstError(partialErrors, 3, scrollToFormTop);
        return;
      }
    } else {
      const step1Errors = validateStep1(formData, lang);
      if (hasErrors(step1Errors)) {
        setErrors(step1Errors);
        const firstKey = resolveFirstErrorKey(step1Errors, 1);
        if (firstKey) trackFormValidationError(1, firstKey, lang);
        setCurrentStep(1);
        focusFirstErrorField(step1Errors, 1);
        return;
      }

      const step2Errors = validateStep2(formData, lang);
      if (hasErrors(step2Errors)) {
        setErrors(step2Errors);
        const firstKey = resolveFirstErrorKey(step2Errors, 2);
        if (firstKey) trackFormValidationError(2, firstKey, lang);
        setCurrentStep(2);
        focusFirstErrorField(step2Errors, 2);
        return;
      }

      const step3Errors = validateStep3(formData, lang);
      if (hasErrors(step3Errors)) {
        setErrors(step3Errors);
        const firstKey = resolveFirstErrorKey(step3Errors, 3);
        if (firstKey) trackFormValidationError(3, firstKey, lang);
        setCurrentStep(3);
        focusFirstErrorField(step3Errors, 3);
        return;
      }
    }

    const effectiveFormData: IdeaFormData =
      effectiveMode === 'quick' || effectiveMode === 'partial'
        ? {
            ...formData,
            websiteType: formData.websiteType || 'unsure',
            brandName: formData.brandName.trim() || formData.fullName.trim(),
            industry:
              formData.industry.trim() ||
              (lang === 'en' ? 'Not specified / Need advice' : 'Chưa rõ / Nhờ tư vấn'),
          }
        : formData;

    setSubmitError(null);
    trackFormSubmitAttempt(lang);

    // Client-side Honeypot & Time-Trap check (controlled by Backend siteSettings.security)
    const sec = siteSettings.security;
    if (sec?.enableHoneypot && honeypotValue.trim().length > 0) {
      trackFormSubmitError('honeypot', lang);
      setSubmitError(
        lang === 'en'
          ? 'Automated submission blocked.'
          : 'Hệ thống phát hiện thao tác tự động bất thường.'
      );
      return;
    }

    const elapsedSeconds = (Date.now() - formOpenedAtRef.current) / 1000;
    if (sec?.enableTimeTrap && !isAdmin && elapsedSeconds < (sec.minFormSeconds || 4)) {
      trackFormSubmitError('time_trap', lang);
      setSubmitError(
        lang === 'en'
          ? 'Please take a quick moment to review your brief before submitting.'
          : 'Bạn thao tác hơi nhanh — vui lòng kiểm tra lại thông tin trong vài giây rồi bấm gửi lại.'
      );
      return;
    }

    if (sec?.enableTurnstile && sec.turnstileSiteKey.trim() && !turnstileToken) {
      trackFormSubmitError('turnstile', lang);
      setSubmitError(
        lang === 'en'
          ? 'Please complete the human verification check before submitting.'
          : 'Vui lòng hoàn tất bước xác nhận bảo mật phía trên trước khi gửi.'
      );
      return;
    }

    // Layer 1 Anti-Spam Cooldown Check (Exempt for authenticated Admin)
    if (!isAdmin && cooldownHours > 0 && cooldownRemainingMs > 0) {
      trackFormSubmitError('cooldown', lang);
      const minsLeft = Math.max(1, Math.ceil(cooldownRemainingMs / 60000));
      const h = Math.floor(minsLeft / 60);
      const m = minsLeft % 60;
      const waitText =
        lang === 'en'
          ? h > 0
            ? `${h}h ${m}m`
            : `${m}m`
          : h > 0
            ? `${h} giờ ${m} phút`
            : `${m} phút`;
      setSubmitError(
        lang === 'en'
          ? `You recently submitted a request. Please wait ${waitText} before creating a new brief, or reach us directly on Zalo ${siteSettings.contactZalo}.`
          : `Bạn vừa gửi yêu cầu gần đây. Vui lòng chờ thêm ${waitText} để tạo yêu cầu mới, hoặc nhắn trực tiếp qua Zalo ${siteSettings.contactZalo} để bổ sung thông tin.`
      );
      return;
    }

    setIsSubmitting(true);
    const { generateAIStudioPrompt, generateRequestCode } = await import('./utils/promptGenerator');
    const requestCode = generateRequestCode();
    const submittedAt = new Date().toISOString();
    const uploadedAssetsMeta = effectiveFormData.uploadedAssets.map((a) => ({
      name: a.name,
      size: a.size,
      sizeKB: a.sizeKB || Math.max(1, Math.round(a.size / 1024)),
      type: a.type,
      isOversized: a.isOversized,
      compressed: Boolean(a.compressed),
      ...(a.fileUrl ? { fileUrl: a.fileUrl } : {}),
      ...(a.width ? { width: a.width } : {}),
      ...(a.height ? { height: a.height } : {}),
      ...(a.aspectRatio ? { aspectRatio: a.aspectRatio } : {}),
      ...(a.extractedColors && a.extractedColors.length > 0
        ? { extractedColors: a.extractedColors }
        : {}),
    }));
    const markdownPrd = generateAIStudioPrompt(
      effectiveFormData,
      catalog,
      adminSettings.defaultPrdLanguage || 'bilingual',
      requestCode,
      uploadedAssetsMeta,
      adminSettings.customConfigs
    );

    // Layer 1 & Layer 2 Edge Security Verification (Cooldown + Anti-Bot + AES-256-GCM PII Sealing)
    let encryptionEnvelope:
      | {
          piiEncrypted: boolean;
          storagePhoneZalo: string;
          storageEmail: string;
          encryptedPii: { phoneZalo?: string; email?: string };
        }
      | undefined;

    const instantEst = computeInstantPackageEstimate(effectiveFormData, lang);
    const briefSummaryParts = [
      effectiveFormData.businessSummary?.trim(),
      effectiveFormData.freeformNotes?.trim(),
    ].filter(Boolean);

    const behaviorSnapshot = behaviorTracker.getSnapshot(
      effectiveMode === 'quick' ? 'quick' : 'full'
    );
    let edgeIntentAssessment:
      | {
          score: number;
          tier: 'P1_URGENT' | 'P2_GENUINE' | 'P3_EXPLORING' | 'P4_NOISE_TEST';
          crmPriority: 'vip' | 'high' | 'standard';
          summaryReasonVi: string;
          flags: string[];
        }
      | undefined;
    let edgeAutoDemo:
      | {
          provisioned: boolean;
          mode: 'live_cloudflare' | 'static_fallback';
          demoId?: string;
          demoUrl: string;
          demoPath: string;
          dealToken?: string;
          dealRoomUrl?: string;
          industrySlug?: string;
          themeId?: string;
        }
      | undefined;

    try {
      const edgePrep = await prepareSubmissionAtEdge({
        phoneZalo: effectiveFormData.phoneZalo,
        email: effectiveFormData.email,
        enablePiiEncryption: Boolean(sec?.enablePiiEncryption),
        honeypotValue,
        elapsedSeconds,
        minFormSeconds: sec?.minFormSeconds || 4,
        enableTimeTrap: Boolean(sec?.enableTimeTrap) && !isAdmin,
        enableTurnstile: Boolean(sec?.enableTurnstile && sec.turnstileSiteKey.trim()),
        turnstileToken,
        cooldownHours,
        behaviorTelemetry: behaviorSnapshot,
        intakeBrief: {
          requestCode,
          fullName: effectiveFormData.fullName,
          brandName: effectiveFormData.brandName,
          industry: effectiveFormData.industry,
          websiteType: effectiveFormData.websiteType,
          preferredStyle: effectiveFormData.visualStyle || '',
          timeline: effectiveFormData.timeline || '',
          contactChannel: effectiveFormData.contactChannel || 'zalo',
          packageScope: `${instantEst.tierName} (${instantEst.priceRangeLabel})`,
          clientVisionSummary: briefSummaryParts.join(' · ').slice(0, 1200),
          existingDomain: effectiveFormData.existingDomain || '',
        },
      });
      encryptionEnvelope = {
        piiEncrypted: edgePrep.piiEncrypted,
        storagePhoneZalo: edgePrep.storagePhoneZalo,
        storageEmail: edgePrep.storageEmail,
        encryptedPii: edgePrep.encryptedPii,
      };
      edgeIntentAssessment = edgePrep.intentAssessment;
      edgeAutoDemo = edgePrep.autoDemo;
    } catch (edgeErr) {
      const typedErr = edgeErr as Error & { code?: string; retryAfterSeconds?: number };
      const code = typedErr.code;
      if (
        code === 'HONEYPOT_TRIGGERED' ||
        code === 'TIME_TRAP' ||
        code === 'TURNSTILE_FAILED' ||
        code === 'SUBMISSION_COOLDOWN'
      ) {
        if (code === 'SUBMISSION_COOLDOWN' && typedErr.retryAfterSeconds && cooldownHours > 0) {
          const syncedSubmittedAtMs =
            Date.now() - Math.max(0, cooldownHours * 3600 - typedErr.retryAfterSeconds) * 1000;
          const nextMeta: CooldownMeta = {
            submittedAtMs: syncedSubmittedAtMs,
            requestCode: cooldownMeta?.requestCode || '',
          };
          setCooldownMeta(nextMeta);
          setNowTick(Date.now());
          try {
            localStorage.setItem(COOLDOWN_STORAGE_KEY, JSON.stringify(nextMeta));
          } catch {
            // Ignore
          }
        }
        const edgeReasonMap: Record<string, string> = {
          HONEYPOT_TRIGGERED: 'honeypot',
          TIME_TRAP: 'time_trap',
          TURNSTILE_FAILED: 'turnstile',
          SUBMISSION_COOLDOWN: 'cooldown',
        };
        trackFormSubmitError(edgeReasonMap[code] || 'edge_blocked', lang);
        setIsSubmitting(false);
        setSubmitError(
          edgeErr instanceof Error ? edgeErr.message : t.step3.submitErrorGeneric
        );
        return;
      }
      // Graceful fallback if Edge endpoint is unavailable in static-only preview
      encryptionEnvelope = undefined;
    }

    // Layer 2: Dispatch PRD2 Google Apps Script Webhook (Direct text/plain or Cloudflare Edge Secret Proxy)
    const activeWebhookUrl = isAdmin ? adminSettings.webhookUrl : '';
    const webhookRes = await submitToWebhook({
      formData: effectiveFormData,
      catalog,
      submittedLanguage: lang,
      markdownPrd,
      dynamicWebhookUrl: activeWebhookUrl,
      useServerWebhook: Boolean(edgeStatus.webhookSecretConfigured),
      deliveryMode: adminSettings.webhookDeliveryMode,
      allowedHosts: adminSettings.securityEdge.allowedWebhookHosts,
      enableAutoWebhook: adminSettings.enableAutoWebhook,
    });

    if (webhookRes.status === 'failed') {
      trackFormSubmitError('network', lang);
      setIsSubmitting(false);
      setSubmitError(t.step3.submitErrorGeneric);
      return;
    }

    // Layer 3: Persist lightweight metadata & encrypted PII envelope to D1 + lazy Firestore mirror
    let firestoreDocId = requestCode;
    let source: 'firestore' | 'local' = 'firestore';
    try {
      const [, fsService] = await Promise.all([
        getFirebase().catch(() => null),
        import('./services/firestoreService'),
      ]);
      firestoreDocId = await fsService.createSubmissionInFirestore(
        requestCode,
        lang,
        effectiveFormData,
        encryptionEnvelope,
        {
          intakeMode: effectiveMode,
          lastStep: effectiveLastStep,
          ...(edgeIntentAssessment
            ? {
                intentScore: edgeIntentAssessment.score,
                intentTier: edgeIntentAssessment.tier,
                intentSummary: edgeIntentAssessment.summaryReasonVi,
              }
            : {}),
          ...(edgeAutoDemo?.provisioned ? { autoDemoUrl: edgeAutoDemo.demoUrl } : {}),
          ...(edgeAutoDemo?.dealRoomUrl ? { dealRoomUrl: edgeAutoDemo.dealRoomUrl } : {}),
        }
      );
    } catch (err) {
      console.error('Firestore submission fallback:', err);
      source = 'local';
    }

    // Layer 4: Register public Demo 24-48h tracking link in D1 + trigger non-blocking Edge Lead Triage
    let portalAccessToken: string | undefined;
    try {
      const regRes = await fetch('/api/crm/public/register-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestCode,
          submissionId: firestoreDocId,
          intakeMode: effectiveMode,
          ...(effectiveLastStep ? { lastStep: effectiveLastStep } : {}),
          fullName: effectiveFormData.fullName.trim(),
          brandName: (effectiveFormData.brandName || effectiveFormData.fullName).trim(),
          industry: effectiveFormData.industry.trim(),
          websiteType: effectiveFormData.websiteType,
          contactChannel: effectiveFormData.contactChannel || 'zalo',
          packageScope: `${instantEst.tierName} (${instantEst.priceRangeLabel})`,
          clientVisionSummary: briefSummaryParts.join(' · ').slice(0, 1200),
          existingDomain: effectiveFormData.existingDomain || '',
          timeline: effectiveFormData.timeline || '',
        }),
      });
      if (regRes.ok) {
        const regData = (await regRes.json()) as { ok?: boolean; portalAccessToken?: string };
        if (regData.ok && typeof regData.portalAccessToken === 'string') {
          portalAccessToken = regData.portalAccessToken;
        }
      }
    } catch {
      // Non-blocking fallback when Edge CRM endpoint is unavailable
    }

    const record: SubmittedRecord = {
      id: firestoreDocId,
      requestCode,
      submittedLanguage: lang,
      status: 'new',
      intakeMode: effectiveMode,
      ...(effectiveLastStep ? { lastStep: effectiveLastStep } : {}),
      submittedAt,
      formData: effectiveFormData,
      uploadedAssetsMeta,
      adminNotes: '',
      deliveredDemoUrl: edgeAutoDemo?.provisioned ? edgeAutoDemo.demoUrl : '',
      markdownPrd,
      webhookStatus: webhookRes.status,
      source,
      piiEncrypted: Boolean(encryptionEnvelope?.piiEncrypted),
      encryptedPii: encryptionEnvelope?.encryptedPii,
      portalAccessToken,
      ...(edgeIntentAssessment
        ? {
            intentScore: edgeIntentAssessment.score,
            intentTier: edgeIntentAssessment.tier,
            intentSummary: edgeIntentAssessment.summaryReasonVi,
          }
        : {}),
      ...(edgeAutoDemo?.provisioned ? { autoDemoUrl: edgeAutoDemo.demoUrl } : {}),
      ...(edgeAutoDemo?.dealRoomUrl ? { dealRoomUrl: edgeAutoDemo.dealRoomUrl } : {}),
    };

    const nowMs = Date.now();
    if (!isAdmin && cooldownHours > 0) {
      const nextCooldown: CooldownMeta = { submittedAtMs: nowMs, requestCode };
      setCooldownMeta(nextCooldown);
      setNowTick(nowMs);
      try {
        localStorage.setItem(COOLDOWN_STORAGE_KEY, JSON.stringify(nextCooldown));
      } catch {
        // Ignore
      }
    }

    setSubmittedRecord(record);
    setIsSubmitting(false);
    setSubmitError(null);
    if (!funnelFiredRef.current.submitSuccess) {
      funnelFiredRef.current.submitSuccess = true;
      trackFormSubmitSuccess(lang, effectiveMode);
    }

    // Non-blocking parallel generation of instant personalized demo sketch (never blocks ThankYouView)
    const sketchBrandName = (
      effectiveFormData.brandName ||
      effectiveFormData.fullName ||
      ''
    ).trim();
    setSketchState({ status: 'loading', brandName: sketchBrandName });
    void (async () => {
      try {
        const [{ loadAllSeedDemoPacks, loadSeedDemoPack }, { matchPack }, { personalizePack }, { summarizeIndustryPack }] =
          await Promise.all([
            import('./data/demoPacks'),
            import('./demoEngine/matchPack'),
            import('./demoEngine/personalize'),
            import('./types/demoEngine'),
          ]);

        const allPacks = await loadAllSeedDemoPacks();
        const summaries = allPacks.map((p) => summarizeIndustryPack(p));
        const matched = matchPack(
          {
            websiteType: effectiveFormData.websiteType,
            industry: effectiveFormData.industry,
            businessSummary: effectiveFormData.businessSummary,
            solutionNeed: effectiveFormData.freeformNotes || undefined,
            visualStyle: effectiveFormData.visualStyle || undefined,
          },
          summaries
        );

        const chosenPack =
          allPacks.find((p) => p.slug === matched.slug) ||
          (await loadSeedDemoPack(matched.slug));
        if (!chosenPack) {
          setSketchState({ status: 'error' });
          return;
        }

        const personalized = personalizePack(
          chosenPack,
          {
            brandName: sketchBrandName,
            brandColors: effectiveFormData.brandColors,
            industry: effectiveFormData.industry,
            businessSummary: effectiveFormData.businessSummary,
          },
          lang
        );

        const res = await fetch('/api/demo-sketch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requestCode,
            slug: matched.slug,
            themeId: matched.themeId,
            overrides: personalized.overrides,
          }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          setSketchState({ status: 'error' });
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          token?: string;
          url?: string;
        };
        if (!data.ok || !data.token) {
          setSketchState({ status: 'error' });
          return;
        }

        setSketchState({
          status: 'ready',
          token: data.token,
          url: data.url || `/phac-thao/${data.token}`,
          slug: matched.slug,
          themeId: matched.themeId,
          pack: chosenPack,
          overrides: personalized.overrides,
        });
      } catch {
        setSketchState({ status: 'error' });
      }
    })();

    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }

    scrollToFormTop();
  };

  const handleCreateNew = () => {
    if (!isAdmin && cooldownHours > 0 && cooldownRemainingMs > 0) {
      showToast(
        lang === 'en'
          ? 'Please wait until the cooldown finishes before starting a new request.'
          : 'Vui lòng chờ hết thời gian quy định trước khi tạo yêu cầu mới.'
      );
      return;
    }
    funnelFiredRef.current = {
      formView: false,
      formStart: false,
      step1Complete: false,
      step2Complete: false,
      submitSuccess: false,
    };
    setFormData(INITIAL_FORM_DATA);
    setErrors({});
    setSubmittedRecord(null);
    setSketchState({ status: 'idle' });
    setCurrentStep(1);
    behaviorTracker.reset();
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }
    scrollToFormTop();
  };

  const handleOpenAdminView = () => {
    setStandaloneDemoStyle(null);
    setActiveCoreTab(null);
    setIsAdminView(true);
    syncUrlParams({ admin: true, demo: null, core: null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCoreWorkspace = (tab: CoreWorkspaceTab = 'commerce') => {
    setIsAdminView(false);
    setStandaloneDemoStyle(null);
    setActiveCoreTab(tab);
    syncUrlParams({ admin: false, demo: null, core: tab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitAdminView = () => {
    setIsAdminView(false);
    syncUrlParams({ admin: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenArticleRoute = (slug: string | null) => {
    setIsAdminView(false);
    setStandaloneDemoStyle(null);
    setActiveCoreTab(null);
    setActiveCustomDemoId(null);
    setArticleRoute({ active: true, slug });
    const nextPath = slug ? `/bai-viet/${encodeURIComponent(slug)}` : '/bai-viet';
    try {
      window.history.pushState({}, '', nextPath);
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateHomeWithPreset = (preset?: string, refSlug?: string) => {
    setArticleRoute({ active: false, slug: null });
    const presetKey = (preset || '').trim().toLowerCase();
    const mapped = presetKey ? CTA_PRESET_WEBSITE_TYPE_MAP[presetKey] : undefined;
    if (mapped) {
      const sourceNote = refSlug ? `[Nguồn bài viết: /bai-viet/${refSlug}]` : '';
      setFormData((prev) => {
        const notes = (prev.freeformNotes || '').trim();
        const nextNotes =
          sourceNote && !notes.includes(sourceNote)
            ? notes
              ? `${notes}\n${sourceNote}`
              : sourceNote
            : notes;
        return {
          ...prev,
          websiteType: mapped.websiteType,
          ...(presetKey === 'upgrade' ? { domainStatus: 'have_domain' as const } : {}),
          freeformNotes: nextNotes,
        };
      });
      setSubmittedRecord(null);
      setCurrentStep(1);
      showToast(
        lang === 'en'
          ? `Pre-selected "${mapped.labelEn}" from article — ready to request your 0đ Demo!`
          : `Đã chọn sẵn "${mapped.labelVi}" từ bài viết — điền nhanh để nhận Demo 0đ!`
      );
      try {
        const qs = new URLSearchParams();
        qs.set('preset', presetKey);
        if (refSlug) qs.set('ref', refSlug);
        window.history.pushState({}, '', `/?${qs.toString()}#bieu-mau`);
      } catch {
        // ignore
      }
      window.setTimeout(scrollToFormTop, 160);
    } else {
      try {
        window.history.pushState({}, '', '/');
      } catch {
        // ignore
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleQuickTestMockData = () => {
    void import('./data/mockData').then(({ getMockIdeaFormData }) => {
      setFormData(getMockIdeaFormData(lang));
      setErrors({});
      setSubmittedRecord(null);
      setIntakeMode('full');
      setCurrentStep(1);
      setIsAdminView(false);
      syncUrlParams({ admin: false, demo: null });
      showToast(
        lang === 'en'
          ? 'Mock data populated across all 3 steps.'
          : 'Đã điền dữ liệu mẫu cho cả 3 bước để kiểm thử nhanh.'
      );
      window.setTimeout(scrollToFormTop, 120);
    });
  };

  // ROUTE 0: Bespoke Client Custom Demo Page (demoweb-<id>.duyvo.win or /preview/<demoId> or ?preview=<demoId>)
  if (activeCustomDemoId) {
    const isSubdomainHost = /^demoweb-[a-z0-9-]+\./i.test(window.location.hostname);
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
            <Loader2 className="h-6 w-6 animate-spin text-[#0B192C]" />
          </div>
        }
      >
        <ClientCustomDemoPage
          demoId={activeCustomDemoId}
          onExitToPortal={
            isSubdomainHost
              ? undefined
              : () => {
                  setActiveCustomDemoId(null);
                  syncUrlParams({ preview: null });
                }
          }
        />
      </Suspense>
    );
  }

  // ROUTE 0B: Dedicated Client Portal (?client=<token> or /client/<token>)
  if (activeClientPortalToken) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
            <Loader2 className="h-6 w-6 animate-spin text-[#0B192C]" />
          </div>
        }
      >
        <ClientPortalPage
          portalToken={activeClientPortalToken}
          onExit={() => {
            setActiveClientPortalToken(null);
            syncUrlParams({ client: null });
          }}
        />
      </Suspense>
    );
  }

  // ROUTE 0C: Live Multi-Purpose Core Workspace (?core=commerce|cms|orders|modules or /core)
  if (activeCoreTab) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
            <Loader2 className="h-6 w-6 animate-spin text-[#0B192C]" />
          </div>
        }
      >
        <CoreLiveWorkspacePage
          initialTab={activeCoreTab}
          onExitToIntake={() => {
            setActiveCoreTab(null);
            syncUrlParams({ core: null });
            window.scrollTo({ top: 0 });
          }}
          onOpenDemoTemplate={(templateId) => {
            setActiveCoreTab(null);
            setStandaloneDemoStyle(templateId);
            syncUrlParams({ core: null, demo: templateId });
            window.scrollTo({ top: 0 });
          }}
          onOpenAdminPortal={handleOpenAdminView}
          onOpenArticleSlug={handleOpenArticleRoute}
          onNavigateHomeWithPreset={handleNavigateHomeWithPreset}
          onNotify={showToast}
        />

        <AnimatePresence>
          {toastMessage && (
            <m.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.18 }}
              role="status"
              aria-live="polite"
              className="no-print fixed top-16 right-4 z-[65] max-w-sm rounded-xl bg-[#0B192C] px-4 py-3 text-xs font-medium text-white shadow-xl"
            >
              {toastMessage}
            </m.div>
          )}
        </AnimatePresence>
      </Suspense>
    );
  }

  // ROUTE 0B: Interactive 1-Link Client Deal Room (?deal=<token>)
  if (activeDealRoomToken) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#FAFBFD]">
            <Loader2 className="h-6 w-6 animate-spin text-[#0B192C]" />
          </div>
        }
      >
        <DealRoomPage
          dealToken={activeDealRoomToken}
          onExit={() => {
            setActiveDealRoomToken(null);
            try {
              const url = new URL(window.location.href);
              url.searchParams.delete('deal');
              window.history.replaceState({}, '', url.toString());
            } catch {
              // ignore
            }
            window.scrollTo({ top: 0 });
          }}
        />
      </Suspense>
    );
  }

  // ROUTE 1: Standalone Single-Domain Demo Page (?demo=<styleId>)
  if (standaloneDemoStyle) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
            <Loader2 className="h-6 w-6 animate-spin text-[#0B192C]" />
          </div>
        }
      >
        <StandaloneDemoPage
          styleId={standaloneDemoStyle}
          onSelectStyle={(next) => {
            setStandaloneDemoStyle(next);
            syncUrlParams({ demo: next });
          }}
          onUseStyleInForm={(selected, customBrandName, accentColor) => {
            const styleObj = catalog.visualStyles.find((s) => s.id === selected);
            const colors = accentColor
              ? [accentColor, ...(styleObj?.swatches?.slice(-1) || [])]
              : styleObj?.swatches?.slice(-2);
            handleApplyStyleFromDemo(selected, colors, customBrandName);
            setStandaloneDemoStyle(null);
            syncUrlParams({ demo: null });
            window.setTimeout(scrollToFormTop, 120);
          }}
          onExitDemo={() => {
            setStandaloneDemoStyle(null);
            syncUrlParams({ demo: null });
          }}
          onOpenAdminView={handleOpenAdminView}
        />
      </Suspense>
    );
  }

  // ROUTE 1B: Data-Driven Demo Engine Route (/mau/:slug?theme=<themeId>)
  if (demoPackRoute) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#0F172A] text-white">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        }
      >
        <DemoRoute
          slug={demoPackRoute.slug}
          initialThemeId={demoPackRoute.themeId}
          lang={lang}
          onBackHome={() => {
            setDemoPackRoute(null);
            try {
              window.history.pushState({}, '', '/');
            } catch {
              // ignore
            }
            window.scrollTo({ top: 0 });
          }}
          onUsePack={({
            pack,
            themeId,
            themeName,
            brandName: instantBrandName,
            phone: instantPhone,
            accentHex: instantAccentHex,
            city: instantCity,
            fromInstantSandbox,
          }) => {
            const noteLine = fromInstantSandbox
              ? `Từ Demo Sống 15s: ${pack.industry.vi} · ${themeName}${instantCity ? ` (${instantCity})` : ''}`
              : `Thích mẫu: ${pack.brandName} · ${themeName}`;
            setFormData((prev) => {
              const existing = (prev.freeformNotes || '').trim();
              const nextNotes = existing.includes(noteLine)
                ? existing
                : existing
                  ? `${existing}\n${noteLine}`
                  : noteLine;
              const nextBrandColors = instantAccentHex
                ? [instantAccentHex, ...prev.brandColors.filter((c) => c !== instantAccentHex)].slice(0, 3)
                : prev.brandColors;
              return {
                ...prev,
                brandName: instantBrandName || prev.brandName,
                phoneZalo: instantPhone || prev.phoneZalo,
                industry: pack.industry[lang] || pack.industry.vi || prev.industry,
                websiteType: pack.suggestedWebsiteType,
                visualStyle: themeId,
                brandColors: nextBrandColors,
                freeformNotes: nextNotes,
              };
            });
            setErrors((prev) => {
              const next = { ...prev };
              delete next.websiteType;
              delete next.brandName;
              delete next.phoneZalo;
              return next;
            });
            setSubmittedRecord(null);
            setIntakeMode(fromInstantSandbox ? 'quick' : 'full');
            setCurrentStep(1);
            setDemoPackRoute(null);
            try {
              window.history.pushState({}, '', '/#bieu-mau');
            } catch {
              // ignore
            }
            showToast(
              lang === 'en'
                ? `Applied "${instantBrandName || pack.brandName}" (${themeName}) to your brief.`
                : `Đã điền sẵn thông tin "${instantBrandName || pack.brandName} · ${themeName}" vào phiếu nhận Demo 0đ.`
            );
            window.setTimeout(scrollToFormTop, 160);
          }}
        />
      </Suspense>
    );
  }

  // ROUTE 1C: Instant Personalized Demo Sketch Route (/phac-thao/:token)
  if (sketchRoute) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#0F172A] text-white">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        }
      >
        <SketchRoute
          token={sketchRoute.token}
          embed={sketchRoute.embed}
          lang={lang}
          onBackHome={() => {
            setSketchRoute(null);
            try {
              window.history.pushState({}, '', '/');
            } catch {
              // ignore
            }
            window.scrollTo({ top: 0 });
          }}
        />
      </Suspense>
    );
  }

  // ROUTE 1D: Shareable Website X-Ray Audit Report (/audit/:id)
  if (auditRoute) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#FAFBFD] text-[#0B192C]">
            <Loader2 className="h-6 w-6 animate-spin text-[#C8102E]" />
          </div>
        }
      >
        <AuditReportPage
          auditId={auditRoute.auditId}
          initialReport={cachedAuditReport}
          lang={lang}
          onBackHome={() => {
            setAuditRoute(null);
            try {
              window.history.pushState({}, '', '/');
            } catch {
              // ignore
            }
            window.scrollTo({ top: 0 });
          }}
          onOpenUpgradeSandbox={(report) => {
            const sandboxUrl = buildInstantSandboxUrl(report.suggestedPack, {
              brandName: report.detectedBrandName,
            });
            try {
              window.history.pushState({}, '', sandboxUrl);
            } catch {
              // ignore
            }
            setAuditRoute(null);
            setDemoPackRoute({ slug: report.suggestedPack, themeId: null });
            window.scrollTo({ top: 0 });
          }}
          onRequestCustomUpgrade={(report) => {
            const issuesSummary = (lang === 'en' ? report.topIssuesEn : report.topIssuesVi)
              .slice(0, 4)
              .join('; ');
            const auditLine =
              lang === 'en'
                ? `[Website X-Ray ${report.overallScore}/100 — ${report.domain}] Key findings: ${issuesSummary || 'Needs speed & mobile modernization'}`
                : `[Nâng cấp từ X-Quang ${report.overallScore}/100 — ${report.domain}] Điểm cần xử lý: ${issuesSummary || 'Tối ưu tốc độ, mobile & SEO'}`;
            setFormData((prev) => ({
              ...prev,
              brandName: report.detectedBrandName || prev.brandName,
              domainStatus: 'have_domain',
              existingDomain: report.finalUrl || report.domain,
              websiteType: prev.websiteType || 'company_profile',
              freeformNotes: prev.freeformNotes
                ? `${prev.freeformNotes}\n${auditLine}`
                : auditLine,
            }));
            setSubmittedRecord(null);
            setIntakeMode('quick');
            setCurrentStep(1);
            setAuditRoute(null);
            try {
              window.history.pushState({}, '', '/#bieu-mau');
            } catch {
              // ignore
            }
            showToast(
              lang === 'en'
                ? `Loaded X-Ray findings for ${report.domain} into your upgrade brief.`
                : `Đã gắn kết quả X-Quang của ${report.domain} vào phiếu nhận Demo nâng cấp 0đ.`
            );
            window.setTimeout(scrollToFormTop, 160);
          }}
        />
      </Suspense>
    );
  }

  // ROUTE 2: Backend Admin Portal (?admin=true)
  if (isAdminView) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
            <Loader2 className="h-6 w-6 animate-spin text-[#0B192C]" />
          </div>
        }
      >
        <AdminPortal
          onBackToClient={handleExitAdminView}
          onQuickTestMockData={handleQuickTestMockData}
          onPreviewDemo={(sid) => setModalDemoStyle(sid)}
          onPreviewCustomDemo={(demoId) => {
            setActiveCustomDemoId(demoId);
            syncUrlParams({ preview: demoId });
            window.scrollTo({ top: 0 });
          }}
          onOpenClientPortal={(portalToken) => {
            setIsAdminView(false);
            setActiveClientPortalToken(portalToken);
            syncUrlParams({ admin: false, client: portalToken });
            window.scrollTo({ top: 0 });
          }}
          onOpenCoreWorkspace={(tab) => handleOpenCoreWorkspace(tab)}
          onNotify={showToast}
        />

        {modalDemoStyle && (
          <DemoShowcaseModal
            isOpen={Boolean(modalDemoStyle)}
            initialStyleId={modalDemoStyle}
            onClose={() => setModalDemoStyle(null)}
            onApplyStyle={(sid, colors) => handleApplyStyleFromDemo(sid, colors)}
            onOpenStandalone={(sid) => {
              setModalDemoStyle(null);
              setIsAdminView(false);
              setStandaloneDemoStyle(sid);
              syncUrlParams({ admin: false, demo: sid });
            }}
          />
        )}

        <AnimatePresence>
          {toastMessage && (
            <m.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.18 }}
              role="status"
              aria-live="polite"
              className="no-print fixed bottom-5 right-5 z-50 max-w-sm rounded-lg bg-[#0B192C] px-4 py-3 text-xs font-medium text-white shadow-lg"
            >
              {toastMessage}
            </m.div>
          )}
        </AnimatePresence>
      </Suspense>
    );
  }

  // ROUTE 2B: Dynamic Knowledge Hub & Article Detail (/bai-viet & /bai-viet/:slug)
  if (articleRoute.active) {
    return (
      <SeasonThemeProvider rawConfig={siteSettings.seasonalTheme} activeOnPage={false}>
        <div className="min-h-screen flex flex-col bg-[#FAFBFD] text-[#0B192C]">
          <Header
            onStartForm={() => handleNavigateHomeWithPreset('corporate', articleRoute.slug || undefined)}
            onOpenKnowledgeHub={() => handleOpenArticleRoute(null)}
            onNavigateHome={() => handleNavigateHomeWithPreset()}
          />
          <main className="flex-1">
            <Suspense
              fallback={
                <div className="flex min-h-[50vh] items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-[#C8102E]" />
                </div>
              }
            >
              <CmsArticleDetailPage
                slug={articleRoute.slug}
                onNavigateSlug={(nextSlug) => handleOpenArticleRoute(nextSlug)}
                onNavigateHomeWithPreset={handleNavigateHomeWithPreset}
              />
            </Suspense>
          </main>
          <Footer
            isAdminView={isAdminView}
            onToggleAdminView={handleOpenAdminView}
            onOpenKnowledgeHub={() => handleOpenArticleRoute(null)}
          />
        </div>
      </SeasonThemeProvider>
    );
  }

  // ROUTE 3: Client Frontend Portal
  const activePlaybookKey: FrontendPlaybookKey = submittedRecord
    ? 'frontend_thankyou'
    : currentStep === 1
      ? 'frontend_step1'
      : currentStep === 2
        ? 'frontend_step2'
        : 'frontend_step3';

  const hasAnyValidationError = hasErrors(errors);

  return (
    <SeasonThemeProvider rawConfig={siteSettings.seasonalTheme} activeOnPage={true}>
      <div
        className={`season-shell relative min-h-screen flex flex-col text-[#0B192C] ${
          !submittedRecord ? 'pb-20 md:pb-0' : ''
        }`}
      >
        <SeasonalAtmosphereCanvas />
        <Header
          onStartForm={scrollToFormTop}
          onOpenKnowledgeHub={() => handleOpenArticleRoute(null)}
        />

        <main className="relative z-10 flex-1">
          {siteSettings.frontendCms?.sectionVisibility?.showHero !== false && (
            <HeroSection
              onStartForm={scrollToFormTop}
              onSelectSolutionNeed={handleSelectSolutionNeed}
            />
          )}

          <InstantSandboxBar
            lang={lang}
            onLaunchSandbox={(sandboxUrl) => {
              try {
                window.history.pushState({}, '', sandboxUrl);
              } catch {
                // ignore
              }
              const nextRoute = detectDemoPackRouteFromLocation();
              if (nextRoute) {
                setDemoPackRoute(nextRoute);
                window.scrollTo({ top: 0 });
              }
            }}
            onOpenAuditReport={(auditId, initialReport) => {
              if (initialReport && typeof initialReport === 'object') {
                setCachedAuditReport(initialReport as WebsiteXrayReport);
              }
              try {
                window.history.pushState({}, '', `/audit/${encodeURIComponent(auditId)}`);
              } catch {
                // ignore
              }
              setAuditRoute({ auditId });
              window.scrollTo({ top: 0 });
            }}
          />

          <FrontendCustomBlocks placement="after_hero" onFallbackAction={scrollToFormTop} />

          {/* Compact Trust Strip right after Hero */}
          {siteSettings.frontendCms?.sectionVisibility?.showTrustStrip !== false && <TrustStrip />}

          {/* Live Completed Projects BEFORE Intake Form */}
          {siteSettings.frontendCms?.sectionVisibility?.showCompletedProjects !== false && (
            <ViewportDeferredSection minHeight={520} anchorIds={['du-an-da-lam', 'du-an']}>
              <Suspense fallback={<div style={{ minHeight: '520px' }} aria-hidden="true" />}>
                <CompletedProjectsSection
                  onAdoptProjectForBrief={handleAdoptCompletedProjectForBrief}
                />
              </Suspense>
            </ViewportDeferredSection>
          )}

          <FrontendCustomBlocks placement="after_projects" onFallbackAction={scrollToFormTop} />

          {/* Crisp Bright Studio Intake Card */}
          {siteSettings.frontendCms?.sectionVisibility?.showIdeaForm !== false && (
          <section
            id="bieu-mau"
            ref={formCardRef}
            aria-label={t.formCard.title}
            className="relative z-10 mx-auto my-8 sm:my-12 max-w-4xl px-3.5 sm:px-6 lg:px-8 scroll-mt-16 sm:scroll-mt-20"
          >
            {/* Warm Referral Attribution Ribbon when arriving via ?ref=CODE */}
            {formData.referralCode && !submittedRecord && (
              <div className="no-print mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-xs text-emerald-950">
                <div className="flex items-center gap-2 min-w-0">
                  <Gift className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  <p className="leading-snug">
                    <strong className="font-semibold">
                      {lang === 'en' ? 'Friend Referral Active:' : 'Ưu đãi Khách hàng Giới thiệu:'}
                    </strong>{' '}
                    <span className="font-mono font-bold text-[#0B192C]">
                      {formData.referralCode}
                    </span>{' '}
                    <span className="text-emerald-800">
                      {lang === 'en'
                        ? '— Your welcome discount will be attached to this project brief.'
                        : '— Quyền lợi giảm giá bạn thân sẽ được tự động gắn vào hồ sơ dự án này.'}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={lang === 'en' ? 'Remove referral code' : 'Gỡ mã giới thiệu'}
                  onClick={() => handleFieldChange('referralCode', '')}
                  className="shrink-0 rounded p-1 text-emerald-700 hover:bg-emerald-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="season-form-card rounded-2xl border">
            {/* Workspace Card Toolbar: Title + Draft Auto-Save + VI/EN Switcher + Contextual Playbook Button */}
            <div className="border-b border-slate-200/80 px-3.5 py-3.5 sm:px-9 sm:py-5">
              <div className="flex items-start justify-between gap-2.5 sm:items-center">
                <div className="min-w-0">
                  <p className="font-display text-sm sm:text-base font-bold tracking-tight text-[#0B192C] leading-snug">
                    {t.formCard.title}
                  </p>
                  {!submittedRecord && (
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                      {intakeMode === 'quick'
                        ? lang === 'en'
                          ? 'Auto-saved · Under 30 sec'
                          : 'Tự lưu nháp · Chỉ ~30 giây'
                        : lang === 'en'
                          ? 'Auto-saved · Under 2 mins'
                          : 'Tự lưu nháp · Chỉ ~2 phút'}
                    </p>
                  )}
                </div>

                <div className="no-print flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {/* Unified VI / EN Language Switcher (Preserves all form inputs) */}
                  <div
                    role="group"
                    aria-label="Language switcher"
                    className="inline-flex items-center rounded-lg border border-slate-200 bg-[#FAFBFD] p-0.5 text-[11px] sm:text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setLang('vi')}
                      aria-pressed={lang === 'vi'}
                      className={`min-h-[34px] min-w-[32px] sm:min-h-[36px] sm:min-w-[38px] rounded-md px-2 sm:px-2.5 py-1 font-semibold transition-colors whitespace-nowrap ${
                        lang === 'vi'
                          ? 'bg-[#0B192C] text-white'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      VI
                    </button>
                    <button
                      type="button"
                      onClick={() => setLang('en')}
                      aria-pressed={lang === 'en'}
                      className={`min-h-[34px] min-w-[32px] sm:min-h-[36px] sm:min-w-[38px] rounded-md px-2 sm:px-2.5 py-1 font-semibold transition-colors whitespace-nowrap ${
                        lang === 'en'
                          ? 'bg-[#0B192C] text-white'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      EN
                    </button>
                  </div>

                  {/* Contextual Playbook Button (Compact label on smartphone) */}
                  <button
                    type="button"
                    onClick={() => setIsPlaybookOpen(true)}
                    className="inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="sm:hidden">{lang === 'en' ? 'Guide' : 'Gợi ý'}</span>
                    <span className="hidden sm:inline">{t.formCard.stepGuideBtn}</span>
                  </button>
                </div>
              </div>

              {/* Intake Mode Segmented Control: Quick 30s vs Full 2m */}
              {!submittedRecord && (
                <div
                  role="group"
                  aria-label={lang === 'en' ? 'Form mode' : 'Chế độ điền phiếu'}
                  className="no-print mt-3.5 sm:mt-4 grid grid-cols-2 gap-1 rounded-xl border border-slate-200/90 bg-slate-100/80 p-1"
                >
                  <button
                    type="button"
                    data-testid="intake-mode-quick"
                    aria-pressed={intakeMode === 'quick'}
                    onClick={() => {
                      setErrors({});
                      setSubmitError(null);
                      setIntakeMode('quick');
                    }}
                    className={`min-h-[42px] rounded-lg px-2.5 py-2 text-center font-display text-xs sm:text-sm font-bold transition-all ${
                      intakeMode === 'quick'
                        ? 'bg-[#0B192C] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    {lang === 'en' ? 'Quick · 30 sec' : 'Gửi nhanh · 30 giây'}
                  </button>
                  <button
                    type="button"
                    data-testid="intake-mode-full"
                    aria-pressed={intakeMode === 'full'}
                    onClick={() => {
                      setErrors({});
                      setSubmitError(null);
                      setIntakeMode('full');
                    }}
                    className={`min-h-[42px] rounded-lg px-2.5 py-2 text-center font-display text-xs sm:text-sm font-bold transition-all ${
                      intakeMode === 'full'
                        ? 'bg-[#0B192C] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    {lang === 'en' ? 'Detailed brief · 2 min' : 'Phiếu chi tiết · 2 phút'}
                  </button>
                </div>
              )}

              {/* 3-Step Responsive Stepper (Only shown in Detailed 'full' mode) */}
              {!submittedRecord && intakeMode === 'full' && (
                <div className="mt-3.5 sm:mt-5">
                  {/* Smartphone Compact Segmented Step Rail (< sm) */}
                  <div className="sm:hidden">
                    <ol
                      className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200/90 bg-slate-100/80 p-1"
                      aria-label="Form progress"
                    >
                      {([1, 2, 3] as FormStep[]).map((stepNum) => {
                        const isActive = currentStep === stepNum;
                        const isCompleted = currentStep > stepNum;
                        const compactLabel =
                          lang === 'en'
                            ? stepNum === 1
                              ? 'Basics'
                              : stepNum === 2
                                ? 'Details'
                                : 'Confirm'
                            : stepNum === 1
                              ? 'Cơ bản'
                              : stepNum === 2
                                ? 'Mở rộng'
                                : 'Xác nhận';
                        return (
                          <li key={stepNum} className="min-w-0">
                            <button
                              type="button"
                              onClick={() => handleStepTabClick(stepNum)}
                              aria-current={isActive ? 'step' : undefined}
                              className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-center transition-all duration-150 ${
                                isActive
                                  ? 'bg-[#0B192C] text-white shadow-xs'
                                  : isCompleted
                                    ? 'bg-white text-[#0B192C] shadow-[0_1px_2px_rgba(11,25,44,0.06)]'
                                    : 'text-slate-600 active:bg-white/70'
                              }`}
                            >
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold tabular-nums ${
                                  isActive
                                    ? 'bg-[#C8102E] text-white'
                                    : isCompleted
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-slate-200/80 text-slate-600'
                                }`}
                              >
                                {isCompleted ? (
                                  <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                                ) : (
                                  stepNum
                                )}
                              </span>
                              <span className="font-display text-[12px] font-bold leading-none whitespace-nowrap">
                                {compactLabel}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>

                    {/* Slim Continuous Progress Bar + Quiet Active Step Subtitle */}
                    <div className="mt-2 flex items-center justify-between gap-2 px-0.5 text-[11px] text-slate-500">
                      <span className="font-mono font-semibold text-[#0B192C] tabular-nums whitespace-nowrap shrink-0">
                        {lang === 'en' ? `Step ${currentStep}/3` : `Bước ${currentStep}/3`}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="truncate font-medium text-slate-600">
                        {t.formCard.steps[currentStep - 1]?.subtitle}
                      </span>
                    </div>
                    <div
                      className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-200/80"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded-full bg-[#C8102E] transition-all duration-200"
                        style={{ width: `${(currentStep / 3) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Tablet & Desktop Editorial 3-Step Cards (>= sm) */}
                  <ol className="hidden sm:grid sm:grid-cols-3 sm:gap-4" aria-label="Form progress">
                    {([1, 2, 3] as FormStep[]).map((stepNum, idx) => {
                      const meta = t.formCard.steps[idx];
                      const isActive = currentStep === stepNum;
                      const isCompleted = currentStep > stepNum;
                      const stepCode = `0${stepNum}`;
                      return (
                        <li key={stepNum}>
                          <button
                            type="button"
                            onClick={() => handleStepTabClick(stepNum)}
                            aria-current={isActive ? 'step' : undefined}
                            className={`group flex min-h-[56px] w-full flex-col justify-center rounded-xl border px-4 py-3.5 text-left transition-all ${
                              isActive
                                ? 'border-[#0B192C] bg-[#0B192C] text-white'
                                : isCompleted
                                  ? 'border-slate-200/90 bg-[#FAFBFD] text-[#0B192C] hover:border-[#0B192C]'
                                  : 'border-slate-200/80 bg-white text-slate-500 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="inline-flex items-baseline gap-2 min-w-0">
                                <span
                                  className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                                    isActive
                                      ? 'text-[#FCA5A5]'
                                      : isCompleted
                                        ? 'text-[#C8102E]'
                                        : 'text-slate-400'
                                  }`}
                                >
                                  {stepCode}
                                </span>
                                <span className="font-display text-sm font-bold whitespace-nowrap truncate">
                                  {meta.title}
                                </span>
                              </span>
                              {isCompleted && (
                                <Check
                                  className="h-3.5 w-3.5 shrink-0 text-[#C8102E] stroke-[3]"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <span
                              className={`mt-1 block text-xs truncate ${
                                isActive ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              {meta.subtitle}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </div>

            {/* Form Body */}
            <div className="p-4 sm:p-8 lg:p-11">
              {hasAnyValidationError && !submittedRecord && (
                <div
                  role="alert"
                  data-testid="form-validation-banner"
                  className="mb-6 rounded-xl border border-[#C8102E]/30 bg-[#C8102E]/[0.05] px-4 py-3 text-sm font-medium text-[#C8102E]"
                >
                  {intakeMode === 'quick'
                    ? lang === 'en'
                      ? 'Please complete the fields marked in red to send your request.'
                      : 'Vui lòng hoàn thiện các mục đánh dấu đỏ để gửi yêu cầu.'
                    : t.formCard.validationBanner}
                </div>
              )}

              <AnimatePresence mode="wait">
                {submittedRecord ? (
                  <m.div
                    key="thank-you"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <Suspense
                      fallback={
                        <div className="flex min-h-[280px] items-center justify-center">
                          <Loader2 className="h-5 w-5 animate-spin text-[#0B192C]" />
                        </div>
                      }
                    >
                      <ThankYouView
                        record={submittedRecord}
                        cooldownRemainingMs={cooldownRemainingMs}
                        cooldownHours={cooldownHours}
                        sketchState={sketchState}
                        onSketchThemeChange={(nextThemeId) => {
                          setSketchState((prev) =>
                            prev.status === 'ready' ? { ...prev, themeId: nextThemeId } : prev
                          );
                        }}
                        onOpenSketchRoute={(token) => {
                          setSketchRoute({ token, embed: false });
                          try {
                            window.history.pushState({}, '', `/phac-thao/${encodeURIComponent(token)}`);
                          } catch {
                            // ignore
                          }
                          window.scrollTo({ top: 0 });
                        }}
                        onCreateNew={handleCreateNew}
                        onOpenPlaybook={() => setIsPlaybookOpen(true)}
                        onOpenClientPortal={(token) => {
                          setActiveClientPortalToken(token);
                          syncUrlParams({ client: token });
                          window.scrollTo({ top: 0 });
                        }}
                      />
                    </Suspense>
                  </m.div>
                ) : intakeMode === 'quick' ? (
                  <m.div
                    key="quick-intake"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    {...behaviorTracker.bindContainerProps}
                  >
                    <QuickIntakeForm
                      data={formData}
                      errors={errors}
                      isSubmitting={isSubmitting}
                      submitError={submitError}
                      cooldownRemainingMs={cooldownRemainingMs}
                      cooldownHours={cooldownHours}
                      honeypotValue={honeypotValue}
                      onHoneypotChange={setHoneypotValue}
                      onTurnstileToken={setTurnstileToken}
                      onChange={handleFieldChange}
                      onSwitchToFull={() => {
                        setErrors({});
                        setSubmitError(null);
                        setIntakeMode('full');
                      }}
                      onSubmit={() => void handleSubmit({ mode: 'quick' })}
                    />
                  </m.div>
                ) : (
                  <m.div
                    key={`step-${currentStep}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    {...behaviorTracker.bindContainerProps}
                  >
                    {currentStep === 1 && (
                      <Step1BasicInfo
                        data={formData}
                        errors={errors}
                        onChange={handleFieldChange}
                        onApplyPreset={handleApplyQuickPreset}
                        onPreviewDemo={(sid) => setModalDemoStyle(sid)}
                        onAiAutofill={handleApplyAiAutofill}
                        onUndoAiAutofill={handleUndoAiAutofill}
                        canUndoAiAutofill={Boolean(aiUndoSnapshot)}
                        onSubmitPartial={(step) => void handleSubmit({ mode: 'partial', lastStep: step })}
                        isSubmitting={isSubmitting}
                        submitError={submitError}
                        cooldownRemainingMs={cooldownRemainingMs}
                        cooldownHours={cooldownHours}
                        honeypotValue={honeypotValue}
                        onHoneypotChange={setHoneypotValue}
                        onTurnstileToken={setTurnstileToken}
                      />
                    )}
                    {currentStep === 2 && (
                      <Suspense
                        fallback={
                          <div className="flex min-h-[360px] items-center justify-center">
                            <Loader2 className="h-5 w-5 animate-spin text-[#0B192C]" />
                          </div>
                        }
                      >
                        <Step2ExtendedInfo
                          data={formData}
                          errors={errors}
                          onChange={handleFieldChange}
                          onPreviewDemo={(sid) => setModalDemoStyle(sid)}
                          onNotify={showToast}
                          onSubmitPartial={(step) => void handleSubmit({ mode: 'partial', lastStep: step })}
                          isSubmitting={isSubmitting}
                          submitError={submitError}
                          cooldownRemainingMs={cooldownRemainingMs}
                          cooldownHours={cooldownHours}
                          honeypotValue={honeypotValue}
                          onHoneypotChange={setHoneypotValue}
                          onTurnstileToken={setTurnstileToken}
                        />
                      </Suspense>
                    )}
                    {currentStep === 3 && (
                      <Suspense
                        fallback={
                          <div className="flex min-h-[360px] items-center justify-center">
                            <Loader2 className="h-5 w-5 animate-spin text-[#0B192C]" />
                          </div>
                        }
                      >
                        <Step3ReviewConfirm
                          data={formData}
                          errors={errors}
                          isSubmitting={isSubmitting}
                          submitError={submitError}
                          cooldownRemainingMs={cooldownRemainingMs}
                          cooldownHours={cooldownHours}
                          honeypotValue={honeypotValue}
                          onHoneypotChange={setHoneypotValue}
                          onTurnstileToken={setTurnstileToken}
                          onChange={handleFieldChange}
                          onJumpToStep={(step) => {
                            setErrors({});
                            setSubmitError(null);
                            setCurrentStep(step);
                            scrollToFormTop();
                          }}
                          onSubmit={() => void handleSubmit({ mode: 'full', lastStep: 3 })}
                        />
                      </Suspense>
                    )}
                  </m.div>
                )}
              </AnimatePresence>

              {/* Step Navigation Footer (Desktop / Tablet inline — only in Detailed 'full' mode) */}
              {!submittedRecord && intakeMode === 'full' && (
                <div className="mt-8 hidden md:flex items-center justify-between gap-4 border-t border-slate-200 pt-6">
                  {currentStep > 1 ? (
                    <button
                      type="button"
                      data-testid="desktop-step-prev"
                      onClick={handlePrevStep}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>{t.formCard.backBtn}</span>
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {t.formCard.stepProgress}
                    </span>
                  )}

                  {currentStep < 3 && (
                    <button
                      type="button"
                      data-testid="desktop-step-next"
                      onClick={handleNextStep}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C8102E] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#A50D26] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>
                        {currentStep === 1 ? t.formCard.nextStep1 : t.formCard.nextStep2}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
          )}

        {/* Reference Pricing Guide (Self-hides when unconfigured in CMS) */}
        {siteSettings.frontendCms?.sectionVisibility?.showPricing !== false && (
          <ViewportDeferredSection minHeight={0} anchorIds={['bang-gia']}>
            <Suspense fallback={null}>
              <PricingGuide
                onSelectPricingTier={(websiteType, tierName) => {
                  markBehaviorExploredPricing();
                  handleSelectPricingTier(websiteType, tierName);
                }}
              />
            </Suspense>
          </ViewportDeferredSection>
        )}

        {/* Real Client Testimonials (Self-hides when unconfigured in CMS) */}
        {siteSettings.frontendCms?.sectionVisibility?.showTestimonials !== false && (
          <ViewportDeferredSection minHeight={0} anchorIds={['khach-hang-noi-gi']}>
            <Suspense fallback={null}>
              <TestimonialsSection />
            </Suspense>
          </ViewportDeferredSection>
        )}

        {/* Before / After Comparison Slider */}
        {siteSettings.frontendCms?.sectionVisibility?.showCompletedProjects !== false && (
          <ViewportDeferredSection minHeight={520} anchorIds={['so-sanh-nang-cap']}>
            <Suspense fallback={<div style={{ minHeight: '520px' }} aria-hidden="true" />}>
              <BeforeAfterSlider
                onActionClick={() => handleSelectSolutionNeed('upgrade_existing')}
              />
            </Suspense>
          </ViewportDeferredSection>
        )}

        {/* Quantitative Strip, Demo Gallery & 6-Stage Process */}
        <ViewportDeferredSection
          minHeight={960}
          anchorIds={['thong-ke', 'kho-mau', 'quy-trinh']}
        >
          <Suspense fallback={<div style={{ minHeight: '960px' }} aria-hidden="true" />}>
            <MetricStripAndProcess
              onOpenTemplate={(templateId) => {
                setStandaloneDemoStyle(templateId);
                syncUrlParams({ demo: templateId });
                window.scrollTo({ top: 0 });
              }}
              onSelectTemplateForBrief={handleSelectTemplateForBrief}
              onCopyTemplateLink={(templateId) => void handleCopyTemplateLink(templateId)}
              onStartForm={scrollToFormTop}
              onSelectSolutionNeed={handleSelectSolutionNeed}
            />
          </Suspense>
        </ViewportDeferredSection>

        {/* Collapsed-by-default Iceberg Architecture */}
        {siteSettings.frontendCms?.sectionVisibility?.showIceberg !== false && (
          <ViewportDeferredSection minHeight={260} anchorIds={['tang-bang-kien-truc', 'tang-bang-3-7']}>
            <Suspense fallback={<div style={{ minHeight: '260px' }} aria-hidden="true" />}>
              <IcebergArchitectureSection onStartForm={scrollToFormTop} />
            </Suspense>
          </ViewportDeferredSection>
        )}

        {/* Transparent FAQ Accordion + FAQPage JSON-LD (Self-hides when no answered items) */}
        {siteSettings.frontendCms?.sectionVisibility?.showFaq !== false && (
          <ViewportDeferredSection minHeight={0} anchorIds={['ho-tro']}>
            <Suspense fallback={null}>
              <FaqSection />
            </Suspense>
          </ViewportDeferredSection>
        )}

        {siteSettings.frontendCms?.sectionVisibility?.showPublicCaseStudies !== false && (
          <ViewportDeferredSection minHeight={440} anchorIds={['case-study', 'du-an-thuc-te']}>
            <Suspense fallback={<div style={{ minHeight: '440px' }} aria-hidden="true" />}>
              <PublicCaseStudiesStrip />
            </Suspense>
          </ViewportDeferredSection>
        )}

        <FrontendCustomBlocks placement="before_footer" onFallbackAction={scrollToFormTop} />
      </main>

      <Footer
        isAdminView={isAdminView}
        onToggleAdminView={handleOpenAdminView}
        onOpenKnowledgeHub={() => handleOpenArticleRoute(null)}
      />

      {/* Quick-Preview Interactive Demo Modal (Lazy Loaded on demand) */}
      {modalDemoStyle && (
        <Suspense fallback={null}>
          <DemoShowcaseModal
            isOpen={Boolean(modalDemoStyle)}
            initialStyleId={modalDemoStyle}
            onClose={() => setModalDemoStyle(null)}
            onApplyStyle={handleApplyStyleFromDemo}
            onOpenStandalone={(sid) => {
              setModalDemoStyle(null);
              setStandaloneDemoStyle(sid);
              syncUrlParams({ demo: sid });
              window.scrollTo({ top: 0 });
            }}
          />
        </Suspense>
      )}

      {/* Contextual Step Playbook Drawer (Lazy Loaded when opened) */}
      {isPlaybookOpen && (
        <Suspense fallback={null}>
          <PlaybookDrawer
            isOpen={isPlaybookOpen}
            mode="frontend"
            guide={publicPlaybook.pages[activePlaybookKey]}
            onClose={() => setIsPlaybookOpen(false)}
            onOpenDemo={(sid) => setModalDemoStyle(sid)}
          />
        </Suspense>
      )}

      {/* Smartphone Thumb-Zone Sticky Action Bar (Context-aware CTA outside form, step navigation inside form) */}
      {!submittedRecord && (
        <div
          data-testid="mobile-sticky-bar"
          className="no-print pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md shadow-[0_-8px_24px_-12px_rgba(11,25,44,0.14)] md:hidden"
          role="region"
          aria-label={
            isFormInView
              ? lang === 'en'
                ? 'Form step actions'
                : 'Điều hướng bước biểu mẫu'
              : lang === 'en'
                ? 'Get free demo shortcut'
                : 'Lối tắt nhận Demo 0đ'
          }
        >
          <div className="mx-auto grid max-w-4xl px-3 py-2">
            {/* Outside Form State: Free Demo CTA */}
            <div
              data-testid="sticky-outside-state"
              aria-hidden={isFormInView}
              className={`col-start-1 row-start-1 flex min-h-[44px] items-center justify-between gap-2 transition-opacity duration-150 ${
                isFormInView ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100'
              }`}
            >
              <span className="pl-1 text-xs font-semibold text-slate-600 whitespace-nowrap">
                {lang === 'en' ? 'Free · Demo in 24–48h' : '0đ · Demo 24–48h'}
              </span>

              <button
                type="button"
                data-testid="sticky-cta-demo"
                tabIndex={isFormInView ? -1 : 0}
                onClick={scrollToFormTop}
                className="inline-flex min-h-[44px] flex-1 max-w-[210px] items-center justify-center gap-1.5 rounded-xl bg-[#C8102E] px-3.5 text-[13px] font-bold text-white shadow-sm active:bg-[#A50D26] whitespace-nowrap"
              >
                <span className="truncate">
                  {lang === 'en' ? 'Get free demo' : 'Nhận Demo 0đ'}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>

            {/* Inside Form State: Quick Submit OR Step Navigation */}
            <div
              data-testid="sticky-inside-state"
              aria-hidden={!isFormInView}
              className={`col-start-1 row-start-1 flex min-h-[44px] items-center justify-between gap-2 transition-opacity duration-150 ${
                isFormInView ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
              }`}
            >
              {intakeMode === 'quick' ? (
                <button
                  type="button"
                  data-testid="sticky-quick-submit"
                  tabIndex={isFormInView ? 0 : -1}
                  disabled={
                    isSubmitting || (!isAdmin && cooldownHours > 0 && cooldownRemainingMs > 0)
                  }
                  onClick={() => void handleSubmit({ mode: 'quick' })}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#C8102E] px-4 text-[13px] font-bold text-white shadow-sm active:bg-[#A50D26] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {lang === 'en' ? 'Sending...' : 'Đang gửi...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {lang === 'en' ? 'Send & Get Demo' : 'Gửi & Nhận Demo'}
                      </span>
                    </>
                  )}
                </button>
              ) : (
                <>
                  {currentStep > 1 ? (
                    <button
                      type="button"
                      data-testid="sticky-step-prev"
                      tabIndex={isFormInView ? 0 : -1}
                      onClick={handlePrevStep}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-[13px] font-semibold text-[#0B192C] active:bg-slate-100 whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t.formCard.backBtn}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 pl-1 shrink-0">
                      <div className="flex items-center gap-1" aria-hidden="true">
                        {[1, 2, 3].map((dot) => (
                          <span
                            key={dot}
                            className={`h-1.5 rounded-full transition-all ${
                              dot === currentStep ? 'w-4 bg-[#C8102E]' : 'w-1.5 bg-slate-300'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-[11px] font-bold text-slate-600 tabular-nums whitespace-nowrap">
                        {currentStep}/3
                      </span>
                    </div>
                  )}

                  {currentStep < 3 ? (
                    <button
                      type="button"
                      data-testid="sticky-step-next"
                      tabIndex={isFormInView ? 0 : -1}
                      onClick={handleNextStep}
                      className="inline-flex min-h-[44px] flex-1 max-w-[220px] items-center justify-center gap-1.5 rounded-xl bg-[#C8102E] px-3.5 text-[13px] font-bold text-white shadow-sm active:bg-[#A50D26] whitespace-nowrap"
                    >
                      <span className="truncate">
                        {lang === 'en'
                          ? currentStep === 1
                            ? 'Next: Details'
                            : 'Next: Confirm'
                          : currentStep === 1
                            ? 'Bước 2 · Mở rộng'
                            : 'Bước 3 · Xác nhận'}
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="sticky-step-submit"
                      tabIndex={isFormInView ? 0 : -1}
                      disabled={
                        isSubmitting || (!isAdmin && cooldownHours > 0 && cooldownRemainingMs > 0)
                      }
                      onClick={() => void handleSubmit({ mode: 'full', lastStep: 3 })}
                      className="inline-flex min-h-[44px] flex-1 max-w-[230px] items-center justify-center gap-1.5 rounded-xl bg-[#C8102E] px-3.5 text-[13px] font-bold text-white shadow-sm active:bg-[#A50D26] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {lang === 'en' ? 'Sending...' : 'Đang gửi...'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {lang === 'en' ? 'Send & Get Demo' : 'Gửi & Nhận Demo'}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compact, Refined 4-Season Switcher Control (Admin-only, lazy loaded) */}
      {isAdmin && (
        <Suspense fallback={null}>
          <SeasonalThemeControl hasMobileBottomBar={!submittedRecord} />
        </Suspense>
      )}

      {/* Floating Zalo / Call Contact Buttons (hidden while DemoShowcaseModal or PlaybookDrawer is open) */}
      {!modalDemoStyle && !isPlaybookOpen && (
        <FloatingContactButtons
          hasMobileBottomBar={!submittedRecord}
          isFormInView={isFormInView}
          lang={lang}
        />
      )}

      {/* Non-overlapping Responsive Toast Notification (Full-width balanced on Mobile, Top-Right on Desktop) */}
      <AnimatePresence>
        {toastMessage && (
          <m.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="no-print fixed top-16 inset-x-3.5 sm:inset-x-auto sm:right-4 z-[65] sm:max-w-sm rounded-xl bg-[#0B192C] px-4 py-3 text-xs font-medium leading-relaxed text-white shadow-xl"
          >
            {toastMessage}
          </m.div>
        )}
      </AnimatePresence>
    </div>
    </SeasonThemeProvider>
  );
}
