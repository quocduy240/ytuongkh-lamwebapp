import type { Unsubscribe } from 'firebase/firestore';
import {
  getFirebase,
  getLoadedFirebase,
  handleFirestoreError,
  onFirebaseLoaded,
  OperationType,
} from '../lib/firebase';
import { deleteCfRecord, postCfPublicAnalyticsEvent } from './cloudflareDataService';
import {
  AnalyticsEventMeta,
  AnalyticsEventRecord,
  AnalyticsEventType,
  AnalyticsSource,
  AnalyticsViewport,
  CatalogConfig,
  DemoStyleId,
  Language,
  PublicAnalyticsConfig,
} from '../types/ideaForm';
import { isDemoThemeId, mapDemoThemeToBaseStyle, type DemoThemeId } from '../types/demoEngine';

const LOCAL_EVENTS_KEY = 'ytuongkh_analytics_events_v1';
const SESSION_HASH_KEY = 'ytuongkh_analytics_session_v1';
const MAX_LOCAL_EVENTS = 200;

const VALID_EVENT_TYPES: readonly AnalyticsEventType[] = [
  'page_view',
  'demo_modal_open',
  'demo_style_view',
  'demo_style_apply',
  'demo_viewport_switch',
  'demo_link_copy',
  'demo_open_standalone',
  'form_view',
  'form_start',
  'form_step_complete',
  'form_validation_error',
  'form_submit_attempt',
  'form_submit_success',
  'form_submit_error',
  'contact_zalo_click',
  'hero_cta_click',
  'demo_interaction',
  'sketch_view',
  'sketch_theme_change',
  'sketch_share',
  'instant_sandbox_created',
  'instant_sandbox_convert_click',
  'xray_audit_completed',
  'xray_to_sandbox_click',
];

export const TRACKED_DEMO_STYLE_IDS: readonly DemoStyleId[] = [
  'minimal_modern',
  'luxury_premium',
  'nail_spa_beauty',
  'tech_dark',
  'friendly_creative',
  'corporate_pro',
];

const VALID_VIEWPORTS: readonly AnalyticsViewport[] = ['', 'desktop', 'tablet', 'mobile'];
const VALID_SOURCES: readonly AnalyticsSource[] = ['modal', 'standalone', 'portal', 'app'];
const GA4_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/i;
const HOSTNAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    plausible?: (eventName: string, options?: { props?: Record<string, string> }) => void;
  }
}

let activeConfig: PublicAnalyticsConfig = {
  enabled: true,
  respectDnt: true,
  provider: 'privacy_first',
  ga4MeasurementId: '',
  plausibleDomain: '',
};

let loadedGa4Id = '';
let loadedPlausibleDomain = '';

interface QueuedFirestoreAnalyticsEvent {
  eventId: string;
  payload: {
    eventType: AnalyticsEventType;
    pagePath: string;
    styleId: '' | DemoStyleId;
    viewport: AnalyticsViewport;
    language: Language;
    source: AnalyticsSource;
    sessionHash: string;
    meta?: AnalyticsEventMeta;
  };
}

const MAX_PENDING_FIRESTORE_ANALYTICS = 40;
const pendingFirestoreAnalyticsQueue: QueuedFirestoreAnalyticsEvent[] = [];
let analyticsFlushScheduled = false;
let analyticsLoadedHookBound = false;

function scheduleIdleAnalyticsFlush(): void {
  if (analyticsFlushScheduled || pendingFirestoreAnalyticsQueue.length === 0) return;
  if (!getLoadedFirebase()) return;
  analyticsFlushScheduled = true;

  const runFlush = () => {
    analyticsFlushScheduled = false;
    const loaded = getLoadedFirebase();
    if (!loaded || pendingFirestoreAnalyticsQueue.length === 0) return;

    const batch = pendingFirestoreAnalyticsQueue.splice(0, pendingFirestoreAnalyticsQueue.length);
    void import('firebase/firestore')
      .then((fsMod) =>
        Promise.all(
          batch.map((item) =>
            fsMod
              .setDoc(fsMod.doc(loaded.db, 'analytics_events', item.eventId), {
                ...item.payload,
                createdAt: fsMod.serverTimestamp(),
              })
              .catch(() => {
                // Non-fatal mirror write
              })
          )
        )
      )
      .catch(() => {
        // Non-fatal
      });
  };

  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    (
      window as Window & {
        requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback(runFlush, { timeout: 3000 });
  } else {
    setTimeout(runFlush, 1000);
  }
}

function enqueueFirestoreAnalyticsEvent(item: QueuedFirestoreAnalyticsEvent): void {
  pendingFirestoreAnalyticsQueue.push(item);
  if (pendingFirestoreAnalyticsQueue.length > MAX_PENDING_FIRESTORE_ANALYTICS) {
    pendingFirestoreAnalyticsQueue.shift();
  }

  if (getLoadedFirebase()) {
    scheduleIdleAnalyticsFlush();
    return;
  }

  // Only flush to Firestore AFTER Firebase is loaded by another user flow (Step 3 / Admin / Auth).
  // Anonymous homepage visitors make ZERO Firestore SDK requests.
  if (!analyticsLoadedHookBound) {
    analyticsLoadedHookBound = true;
    onFirebaseLoaded(() => {
      scheduleIdleAnalyticsFlush();
    });
  }
}

function isDntActive(): boolean {
  try {
    const dnt =
      navigator.doNotTrack ||
      (window as unknown as { doNotTrack?: string }).doNotTrack ||
      (navigator as unknown as { msDoNotTrack?: string }).msDoNotTrack;
    return dnt === '1' || dnt === 'yes';
  } catch {
    return false;
  }
}

function getEphemeralSessionHash(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_HASH_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,32}$/.test(existing)) {
      return existing;
    }
    const rand = Math.random().toString(36).slice(2, 10);
    const ts = Date.now().toString(36).slice(-6);
    const generated = `ses_${ts}_${rand}`.slice(0, 24);
    sessionStorage.setItem(SESSION_HASH_KEY, generated);
    return generated;
  } catch {
    return `ses_${Date.now().toString(36).slice(-8)}`;
  }
}

function sanitizePagePath(rawPath: string): string {
  const cleaned = String(rawPath || '/')
    .trim()
    .replace(/^https?:\/\/[^/]+/i, '')
    // Redact high-entropy client portal & sketch tokens so private tokens never enter analytics logs
    .replace(/\/client\/[a-zA-Z0-9_-]{8,}/gi, '/client/:token')
    .replace(/\/phac-thao\/[a-zA-Z0-9_-]{8,}/gi, '/phac-thao/:token')
    .replace(/[?#].*$/, '');
  const normalized = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
  return normalized.slice(0, 120) || '/';
}

function sanitizeStyleId(styleId?: string): '' | DemoStyleId {
  if (!styleId) return '';
  if (TRACKED_DEMO_STYLE_IDS.includes(styleId as DemoStyleId)) {
    return styleId as DemoStyleId;
  }
  if (isDemoThemeId(styleId)) {
    return mapDemoThemeToBaseStyle(styleId);
  }
  return '';
}

function sanitizeViewport(viewport?: string): AnalyticsViewport {
  if (!viewport) return '';
  return VALID_VIEWPORTS.includes(viewport as AnalyticsViewport)
    ? (viewport as AnalyticsViewport)
    : '';
}

function sanitizeSource(source?: string): AnalyticsSource {
  if (source && VALID_SOURCES.includes(source as AnalyticsSource)) {
    return source as AnalyticsSource;
  }
  return 'app';
}

const SAFE_FIELD_KEY_PATTERN = /^[a-zA-Z]{1,40}$/;

function sanitizeAnalyticsMeta(raw?: AnalyticsEventMeta | Record<string, unknown> | null): AnalyticsEventMeta | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: AnalyticsEventMeta = {};

  const rawStep = (raw as { step?: unknown }).step;
  if (rawStep === 1 || rawStep === 2 || rawStep === 3) {
    out.step = rawStep;
  }

  const rawField = (raw as { field?: unknown }).field;
  if (typeof rawField === 'string') {
    const trimmedField = rawField.trim();
    if (SAFE_FIELD_KEY_PATTERN.test(trimmedField)) {
      out.field = trimmedField;
    }
  }

  const rawReason = (raw as { reason?: unknown }).reason;
  if (typeof rawReason === 'string') {
    const cleanedReason = rawReason.trim().replace(/[\r\n\t]+/g, ' ').slice(0, 60);
    if (cleanedReason.length > 0) {
      out.reason = cleanedReason;
    }
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

function detectCurrentViewport(): AnalyticsViewport {
  if (typeof window === 'undefined') return 'desktop';
  if (window.innerWidth < 640) return 'mobile';
  if (window.innerWidth < 1024) return 'tablet';
  return 'desktop';
}

function ensureGa4Script(measurementId: string): void {
  const trimmed = measurementId.trim().toUpperCase();
  if (!GA4_ID_PATTERN.test(trimmed) || loadedGa4Id === trimmed) return;
  if (typeof document === 'undefined') return;

  loadedGa4Id = trimmed;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', trimmed, {
    send_page_view: false,
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const existingScript = document.querySelector(`script[data-analytics-ga4="${trimmed}"]`);
  if (!existingScript) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(trimmed)}`;
    script.setAttribute('data-analytics-ga4', trimmed);
    document.head.appendChild(script);
  }
}

function ensurePlausibleScript(domain: string): void {
  const trimmed = domain.trim().toLowerCase();
  if (!HOSTNAME_PATTERN.test(trimmed) || loadedPlausibleDomain === trimmed) return;
  if (typeof document === 'undefined') return;

  loadedPlausibleDomain = trimmed;
  const existingScript = document.querySelector(`script[data-analytics-plausible="${trimmed}"]`);
  if (!existingScript) {
    const script = document.createElement('script');
    script.defer = true;
    script.src = 'https://plausible.io/js/script.js';
    script.setAttribute('data-domain', trimmed);
    script.setAttribute('data-analytics-plausible', trimmed);
    document.head.appendChild(script);
  }
}

export function configureAnalytics(config?: Partial<PublicAnalyticsConfig> | null): void {
  if (!config) return;
  activeConfig = {
    enabled: config.enabled !== false,
    respectDnt: config.respectDnt !== false,
    provider: config.provider || 'privacy_first',
    ga4MeasurementId: String(config.ga4MeasurementId || '').trim(),
    plausibleDomain: String(config.plausibleDomain || '').trim(),
  };

  if (!activeConfig.enabled) return;
  if (activeConfig.respectDnt && isDntActive()) return;

  if (
    (activeConfig.provider === 'ga4' || activeConfig.provider === 'hybrid') &&
    activeConfig.ga4MeasurementId
  ) {
    ensureGa4Script(activeConfig.ga4MeasurementId);
  }

  if (
    (activeConfig.provider === 'plausible' || activeConfig.provider === 'hybrid') &&
    activeConfig.plausibleDomain
  ) {
    ensurePlausibleScript(activeConfig.plausibleDomain);
  }
}

function appendLocalAnalyticsEvent(event: AnalyticsEventRecord): void {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    const list: AnalyticsEventRecord[] = raw ? (JSON.parse(raw) as AnalyticsEventRecord[]) : [];
    const next = [event, ...list].slice(0, MAX_LOCAL_EVENTS);
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota/incognito errors
  }
}

export function loadLocalAnalyticsEvents(): AnalyticsEventRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AnalyticsEventRecord[]) : [];
  } catch {
    return [];
  }
}

export interface TrackEventInput {
  eventType: AnalyticsEventType;
  pagePath?: string;
  styleId?: DemoThemeId | DemoStyleId | '';
  viewport?: AnalyticsViewport;
  language: Language;
  source?: AnalyticsSource;
  meta?: AnalyticsEventMeta;
}

export function trackEvent(input: TrackEventInput): void {
  if (!activeConfig.enabled) return;
  if (activeConfig.respectDnt && isDntActive()) return;
  if (!VALID_EVENT_TYPES.includes(input.eventType)) return;

  const eventId = `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const pagePath = sanitizePagePath(
    input.pagePath || (typeof window !== 'undefined' ? window.location.pathname : '/')
  );
  const styleId = sanitizeStyleId(input.styleId);
  const viewport =
    input.viewport !== undefined ? sanitizeViewport(input.viewport) : detectCurrentViewport();
  const language: Language = input.language === 'en' ? 'en' : 'vi';
  const source = sanitizeSource(input.source);
  const sessionHash = getEphemeralSessionHash();
  const sanitizedMeta = sanitizeAnalyticsMeta(input.meta);

  const localRecord: AnalyticsEventRecord = {
    id: eventId,
    eventType: input.eventType,
    pagePath,
    styleId,
    viewport,
    language,
    source,
    sessionHash,
    createdAt: new Date().toISOString(),
    ...(sanitizedMeta ? { meta: sanitizedMeta } : {}),
    origin: 'local',
  };

  // Forward to Google Analytics 4 if configured
  if (
    (activeConfig.provider === 'ga4' || activeConfig.provider === 'hybrid') &&
    loadedGa4Id &&
    typeof window !== 'undefined' &&
    typeof window.gtag === 'function'
  ) {
    if (input.eventType === 'page_view') {
      window.gtag('event', 'page_view', {
        page_path: pagePath,
        language,
        design_style: styleId || undefined,
      });
    } else {
      window.gtag('event', input.eventType, {
        event_category: input.eventType.startsWith('demo_') ? 'demo_showcase' : 'intake_funnel',
        design_style: styleId || undefined,
        viewport: viewport || undefined,
        source,
        language,
        ...(sanitizedMeta?.step ? { form_step: sanitizedMeta.step } : {}),
        ...(sanitizedMeta?.field ? { field_key: sanitizedMeta.field } : {}),
        ...(sanitizedMeta?.reason ? { reason_code: sanitizedMeta.reason } : {}),
      });
    }
  }

  // Forward to Plausible Analytics if configured
  if (
    (activeConfig.provider === 'plausible' || activeConfig.provider === 'hybrid') &&
    loadedPlausibleDomain &&
    typeof window !== 'undefined' &&
    typeof window.plausible === 'function'
  ) {
    window.plausible(input.eventType, {
      props: {
        path: pagePath,
        ...(styleId ? { style: styleId } : {}),
        ...(viewport ? { viewport } : {}),
        source,
        lang: language,
        ...(sanitizedMeta?.step ? { step: String(sanitizedMeta.step) } : {}),
        ...(sanitizedMeta?.field ? { field: sanitizedMeta.field } : {}),
        ...(sanitizedMeta?.reason ? { reason: sanitizedMeta.reason } : {}),
      },
    });
  }

  // Mirror locally for instant fallback visibility
  appendLocalAnalyticsEvent(localRecord);

  // Persist to Cloudflare D1 first-party analytics (non-blocking)
  void postCfPublicAnalyticsEvent({
    id: eventId,
    eventType: input.eventType,
    pagePath,
    styleId,
    viewport,
    language,
    source,
    sessionHash,
    createdAt: localRecord.createdAt,
    ...(sanitizedMeta ? { meta: sanitizedMeta } : {}),
    origin: 'firestore',
  });

  // Queue privacy-first Firestore mirror write; flushes via requestIdleCallback ONLY once Firebase is loaded
  enqueueFirestoreAnalyticsEvent({
    eventId,
    payload: {
      eventType: input.eventType,
      pagePath,
      styleId,
      viewport,
      language,
      source,
      sessionHash,
      ...(sanitizedMeta ? { meta: sanitizedMeta } : {}),
    },
  });
}

export function trackPageView(
  pagePath: string,
  language: Language,
  meta?: { styleId?: DemoStyleId; source?: AnalyticsSource }
): void {
  trackEvent({
    eventType: 'page_view',
    pagePath,
    styleId: meta?.styleId || '',
    viewport:
      typeof window !== 'undefined'
        ? window.innerWidth < 640
          ? 'mobile'
          : window.innerWidth < 1024
            ? 'tablet'
            : 'desktop'
        : 'desktop',
    language,
    source: meta?.source || 'app',
  });
}

export function trackDemoModalOpen(styleId: DemoStyleId, language: Language): void {
  trackEvent({
    eventType: 'demo_modal_open',
    pagePath: `/demo-modal/${styleId}`,
    styleId,
    viewport: 'desktop',
    language,
    source: 'modal',
  });
}

export function trackDemoStyleView(
  styleId: DemoStyleId,
  language: Language,
  source: 'modal' | 'standalone' = 'modal',
  viewport: AnalyticsViewport = 'desktop'
): void {
  trackEvent({
    eventType: 'demo_style_view',
    pagePath: source === 'modal' ? `/demo-modal/${styleId}` : `/demo/${styleId}`,
    styleId,
    viewport,
    language,
    source,
  });
}

export function trackDemoStyleApply(
  styleId: DemoStyleId,
  language: Language,
  source: 'modal' | 'standalone' = 'modal'
): void {
  trackEvent({
    eventType: 'demo_style_apply',
    pagePath: source === 'modal' ? `/demo-modal/${styleId}` : `/demo/${styleId}`,
    styleId,
    viewport: '',
    language,
    source,
  });
}

export function trackDemoViewportSwitch(
  styleId: DemoStyleId,
  viewport: 'desktop' | 'tablet' | 'mobile',
  language: Language,
  source: 'modal' | 'standalone' = 'modal'
): void {
  trackEvent({
    eventType: 'demo_viewport_switch',
    pagePath: source === 'modal' ? `/demo-modal/${styleId}` : `/demo/${styleId}`,
    styleId,
    viewport,
    language,
    source,
  });
}

export function trackDemoLinkCopy(
  styleId: DemoStyleId,
  language: Language,
  source: 'modal' | 'standalone' = 'modal'
): void {
  trackEvent({
    eventType: 'demo_link_copy',
    pagePath: source === 'modal' ? `/demo-modal/${styleId}` : `/demo/${styleId}`,
    styleId,
    viewport: '',
    language,
    source,
  });
}

export function trackDemoOpenStandalone(styleId: DemoStyleId, language: Language): void {
  trackEvent({
    eventType: 'demo_open_standalone',
    pagePath: `/demo/${styleId}`,
    styleId,
    viewport: '',
    language,
    source: 'modal',
  });
}

export function trackFormView(language: Language = 'vi'): void {
  trackEvent({
    eventType: 'form_view',
    pagePath: '/#bieu-mau',
    styleId: '',
    language,
    source: 'app',
  });
}

export function trackFormStart(language: Language = 'vi'): void {
  trackEvent({
    eventType: 'form_start',
    pagePath: '/step-1',
    styleId: '',
    language,
    source: 'app',
    meta: { step: 1 },
  });
}

export function trackFormStepComplete(step: 1 | 2 | 3, language: Language = 'vi'): void {
  trackEvent({
    eventType: 'form_step_complete',
    pagePath: `/step-${step}`,
    styleId: '',
    language,
    source: 'app',
    meta: { step },
  });
}

export function trackFormValidationError(
  step: 1 | 2 | 3,
  field: string,
  language: Language = 'vi'
): void {
  trackEvent({
    eventType: 'form_validation_error',
    pagePath: `/step-${step}`,
    styleId: '',
    language,
    source: 'app',
    meta: { step, field },
  });
}

export function trackFormSubmitAttempt(language: Language = 'vi'): void {
  trackEvent({
    eventType: 'form_submit_attempt',
    pagePath: '/step-3',
    styleId: '',
    language,
    source: 'app',
    meta: { step: 3 },
  });
}

export function trackFormSubmitSuccess(
  language: Language = 'vi',
  mode: 'quick' | 'partial' | 'full' = 'full'
): void {
  trackEvent({
    eventType: 'form_submit_success',
    pagePath: '/thank-you',
    styleId: '',
    language,
    source: 'app',
    meta: { step: 3, reason: mode },
  });
}

export function trackFormSubmitError(reason: string, language: Language = 'vi'): void {
  trackEvent({
    eventType: 'form_submit_error',
    pagePath: '/step-3',
    styleId: '',
    language,
    source: 'app',
    meta: { step: 3, reason },
  });
}

export function trackContactZaloClick(source: string, language: Language = 'vi'): void {
  trackEvent({
    eventType: 'contact_zalo_click',
    pagePath: '/contact/zalo',
    styleId: '',
    language,
    source: 'app',
    meta: { reason: source },
  });
}

export function trackHeroCtaClick(ctaId: string, language: Language = 'vi'): void {
  trackEvent({
    eventType: 'hero_cta_click',
    pagePath: '/',
    styleId: '',
    language,
    source: 'app',
    meta: { reason: ctaId },
  });
}

/**
 * Tracks PII-free interactions inside interactive demo blocks (/mau/:slug).
 * Encodes strictly `<slug>:<blockType>:<action>` (<= 60 chars) in meta.reason.
 */
export function trackDemoInteraction(
  slug: string,
  blockType: string,
  action: string,
  styleId: DemoThemeId | '' = '',
  language: Language = 'vi',
  viewport?: AnalyticsViewport
): void {
  const safeSlug = String(slug || 'demo')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 26);
  const safeBlock = String(blockType || 'block')
    .replace(/[^a-zA-Z0-9_]/g, '')
    .slice(0, 16);
  const safeAction = String(action || 'click')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 16);
  const reason = `${safeSlug}:${safeBlock}:${safeAction}`.slice(0, 60);

  trackEvent({
    eventType: 'demo_interaction',
    pagePath: `/mau/${safeSlug || 'demo'}`,
    styleId,
    viewport,
    language,
    source: 'standalone',
    meta: { reason },
  });
}

function sanitizeSketchSlugForAnalytics(slug: string): string {
  return String(slug || 'demo')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 40);
}

/**
 * Sketch analytics helpers — NEVER accept or store the sketch token.
 * Always logs fixed redacted pagePath `/phac-thao/:token`.
 */
export function trackSketchView(
  slug: string,
  styleId: DemoThemeId,
  language: Language,
  source: AnalyticsSource = 'standalone'
): void {
  trackEvent({
    eventType: 'sketch_view',
    pagePath: '/phac-thao/:token',
    styleId,
    language,
    source,
    meta: { reason: sanitizeSketchSlugForAnalytics(slug) },
  });
}

export function trackSketchThemeChange(
  slug: string,
  styleId: DemoThemeId,
  language: Language,
  source: AnalyticsSource = 'standalone'
): void {
  trackEvent({
    eventType: 'sketch_theme_change',
    pagePath: '/phac-thao/:token',
    styleId,
    language,
    source,
    meta: { reason: sanitizeSketchSlugForAnalytics(slug) },
  });
}

export function trackSketchShare(
  slug: string,
  styleId: DemoThemeId,
  language: Language,
  source: AnalyticsSource = 'standalone'
): void {
  trackEvent({
    eventType: 'sketch_share',
    pagePath: '/phac-thao/:token',
    styleId,
    language,
    source,
    meta: { reason: sanitizeSketchSlugForAnalytics(slug) },
  });
}

/**
 * Bước 3 Conversion Funnel Analytics — strictly PII-free (never transmits phone, email, or raw brand text).
 */
export function trackInstantSandboxCreated(
  industrySlug: string,
  hasPhone: boolean,
  language: Language = 'vi'
): void {
  const safeSlug = sanitizeSketchSlugForAnalytics(industrySlug);
  trackEvent({
    eventType: 'instant_sandbox_created',
    pagePath: `/mau/${safeSlug}`,
    styleId: '',
    language,
    source: 'app',
    meta: { reason: `${safeSlug}:phone_${hasPhone ? 'yes' : 'no'}`.slice(0, 60) },
  });
}

export function trackInstantSandboxConvertClick(
  industrySlug: string,
  themeId: string,
  language: Language = 'vi'
): void {
  const safeSlug = sanitizeSketchSlugForAnalytics(industrySlug);
  const safeTheme = sanitizeStyleId(themeId);
  trackEvent({
    eventType: 'instant_sandbox_convert_click',
    pagePath: `/mau/${safeSlug}`,
    styleId: safeTheme,
    language,
    source: 'standalone',
    meta: { reason: `${safeSlug}:${safeTheme || 'custom'}`.slice(0, 60) },
  });
}

export function trackXrayAuditCompleted(
  score: number,
  suggestedPack: string,
  language: Language = 'vi'
): void {
  const clampedScore = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const safeSlug = sanitizeSketchSlugForAnalytics(suggestedPack);
  trackEvent({
    eventType: 'xray_audit_completed',
    pagePath: '/audit/:id',
    styleId: '',
    language,
    source: 'app',
    meta: { reason: `s${clampedScore}:${safeSlug}`.slice(0, 60) },
  });
}

export function trackXrayToSandboxClick(
  suggestedPack: string,
  language: Language = 'vi'
): void {
  const safeSlug = sanitizeSketchSlugForAnalytics(suggestedPack);
  trackEvent({
    eventType: 'xray_to_sandbox_click',
    pagePath: '/audit/:id',
    styleId: '',
    language,
    source: 'standalone',
    meta: { reason: safeSlug },
  });
}

function timestampToIso(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function subscribeAnalyticsEvents(
  onEvents: (events: AnalyticsEventRecord[]) => void
): Unsubscribe {
  const path = 'analytics_events';
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void Promise.all([getFirebase(), import('firebase/firestore')])
    .then(([{ db }, fsMod]) => {
      if (cancelled) return;
      const q = fsMod.query(
        fsMod.collection(db, path),
        fsMod.orderBy('createdAt', 'desc'),
        fsMod.limit(500)
      );
      innerUnsub = fsMod.onSnapshot(
        q,
        (snapshot) => {
          const list: AnalyticsEventRecord[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            const meta = sanitizeAnalyticsMeta(d.meta as Record<string, unknown> | undefined);
            return {
              id: docSnap.id,
              eventType: VALID_EVENT_TYPES.includes(d.eventType as AnalyticsEventType)
                ? (d.eventType as AnalyticsEventType)
                : 'page_view',
              pagePath: String(d.pagePath || '/'),
              styleId: sanitizeStyleId(typeof d.styleId === 'string' ? d.styleId : ''),
              viewport: sanitizeViewport(typeof d.viewport === 'string' ? d.viewport : ''),
              language: d.language === 'en' ? 'en' : 'vi',
              source: sanitizeSource(typeof d.source === 'string' ? d.source : 'app'),
              sessionHash: String(d.sessionHash || 'anon'),
              createdAt: timestampToIso(d.createdAt),
              ...(meta ? { meta } : {}),
              origin: 'firestore',
            };
          });
          onEvents(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    })
    .catch((error) => {
      if (!cancelled) {
        console.warn('Analytics subscription skipped:', error);
      }
    });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export async function deleteAnalyticsEventFromFirestore(eventId: string): Promise<void> {
  const path = `analytics_events/${eventId}`;
  let cfDeleted = false;
  try {
    await deleteCfRecord('analytics_events', eventId);
    cfDeleted = true;
  } catch {
    // Fallback
  }
  try {
    const [{ db }, fsMod] = await Promise.all([getFirebase(), import('firebase/firestore')]);
    await fsMod.deleteDoc(fsMod.doc(db, 'analytics_events', eventId));
  } catch (error) {
    if (!cfDeleted) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export function getMockAnalyticsEvents(): AnalyticsEventRecord[] {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const mockSeed: Array<Omit<AnalyticsEventRecord, 'id' | 'origin'>> = [
    // Nail & Spa Beauty — trending strong
    { eventType: 'demo_modal_open', pagePath: '/demo-modal/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m01', createdAt: hoursAgo(2) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m01', createdAt: hoursAgo(2) },
    { eventType: 'demo_viewport_switch', pagePath: '/demo-modal/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: 'mobile', language: 'vi', source: 'modal', sessionHash: 'ses_m01', createdAt: hoursAgo(2) },
    { eventType: 'demo_style_apply', pagePath: '/demo-modal/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: '', language: 'vi', source: 'modal', sessionHash: 'ses_m01', createdAt: hoursAgo(2) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: 'mobile', language: 'vi', source: 'modal', sessionHash: 'ses_m02', createdAt: hoursAgo(5) },
    { eventType: 'demo_link_copy', pagePath: '/demo-modal/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: '', language: 'vi', source: 'modal', sessionHash: 'ses_m02', createdAt: hoursAgo(5) },
    { eventType: 'demo_style_apply', pagePath: '/demo-modal/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: '', language: 'vi', source: 'modal', sessionHash: 'ses_m02', createdAt: hoursAgo(5) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: 'tablet', language: 'en', source: 'modal', sessionHash: 'ses_m03', createdAt: hoursAgo(14) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m04', createdAt: hoursAgo(22) },
    { eventType: 'demo_style_apply', pagePath: '/demo-modal/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: '', language: 'vi', source: 'modal', sessionHash: 'ses_m04', createdAt: hoursAgo(22) },
    { eventType: 'demo_style_view', pagePath: '/demo/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: 'mobile', language: 'vi', source: 'standalone', sessionHash: 'ses_m05', createdAt: hoursAgo(30) },

    // Minimal Modern — highest overall views
    { eventType: 'demo_modal_open', pagePath: '/demo-modal/minimal_modern', styleId: 'minimal_modern', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m06', createdAt: hoursAgo(3) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/minimal_modern', styleId: 'minimal_modern', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m06', createdAt: hoursAgo(3) },
    { eventType: 'demo_style_apply', pagePath: '/demo-modal/minimal_modern', styleId: 'minimal_modern', viewport: '', language: 'vi', source: 'modal', sessionHash: 'ses_m06', createdAt: hoursAgo(3) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/minimal_modern', styleId: 'minimal_modern', viewport: 'desktop', language: 'en', source: 'modal', sessionHash: 'ses_m07', createdAt: hoursAgo(7) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/minimal_modern', styleId: 'minimal_modern', viewport: 'mobile', language: 'vi', source: 'modal', sessionHash: 'ses_m08', createdAt: hoursAgo(12) },
    { eventType: 'demo_link_copy', pagePath: '/demo-modal/minimal_modern', styleId: 'minimal_modern', viewport: '', language: 'vi', source: 'modal', sessionHash: 'ses_m08', createdAt: hoursAgo(12) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/minimal_modern', styleId: 'minimal_modern', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m09', createdAt: hoursAgo(19) },
    { eventType: 'demo_style_apply', pagePath: '/demo-modal/minimal_modern', styleId: 'minimal_modern', viewport: '', language: 'vi', source: 'modal', sessionHash: 'ses_m09', createdAt: hoursAgo(19) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/minimal_modern', styleId: 'minimal_modern', viewport: 'tablet', language: 'en', source: 'modal', sessionHash: 'ses_m10', createdAt: hoursAgo(27) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/minimal_modern', styleId: 'minimal_modern', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m11', createdAt: hoursAgo(40) },

    // Luxury Premium
    { eventType: 'demo_modal_open', pagePath: '/demo-modal/luxury_premium', styleId: 'luxury_premium', viewport: 'desktop', language: 'en', source: 'modal', sessionHash: 'ses_m12', createdAt: hoursAgo(6) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/luxury_premium', styleId: 'luxury_premium', viewport: 'desktop', language: 'en', source: 'modal', sessionHash: 'ses_m12', createdAt: hoursAgo(6) },
    { eventType: 'demo_style_apply', pagePath: '/demo-modal/luxury_premium', styleId: 'luxury_premium', viewport: '', language: 'en', source: 'modal', sessionHash: 'ses_m12', createdAt: hoursAgo(6) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/luxury_premium', styleId: 'luxury_premium', viewport: 'mobile', language: 'vi', source: 'modal', sessionHash: 'ses_m13', createdAt: hoursAgo(16) },
    { eventType: 'demo_open_standalone', pagePath: '/demo/luxury_premium', styleId: 'luxury_premium', viewport: '', language: 'vi', source: 'modal', sessionHash: 'ses_m13', createdAt: hoursAgo(16) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/luxury_premium', styleId: 'luxury_premium', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m14', createdAt: hoursAgo(32) },
    { eventType: 'demo_style_apply', pagePath: '/demo-modal/luxury_premium', styleId: 'luxury_premium', viewport: '', language: 'vi', source: 'modal', sessionHash: 'ses_m14', createdAt: hoursAgo(32) },

    // Tech Dark
    { eventType: 'demo_style_view', pagePath: '/demo-modal/tech_dark', styleId: 'tech_dark', viewport: 'desktop', language: 'en', source: 'modal', sessionHash: 'ses_m15', createdAt: hoursAgo(9) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/tech_dark', styleId: 'tech_dark', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m16', createdAt: hoursAgo(24) },
    { eventType: 'demo_style_apply', pagePath: '/demo-modal/tech_dark', styleId: 'tech_dark', viewport: '', language: 'vi', source: 'modal', sessionHash: 'ses_m16', createdAt: hoursAgo(24) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/tech_dark', styleId: 'tech_dark', viewport: 'mobile', language: 'en', source: 'modal', sessionHash: 'ses_m17', createdAt: hoursAgo(48) },

    // Corporate Pro
    { eventType: 'demo_style_view', pagePath: '/demo-modal/corporate_pro', styleId: 'corporate_pro', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m18', createdAt: hoursAgo(11) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/corporate_pro', styleId: 'corporate_pro', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m19', createdAt: hoursAgo(38) },
    { eventType: 'demo_style_apply', pagePath: '/demo-modal/corporate_pro', styleId: 'corporate_pro', viewport: '', language: 'vi', source: 'modal', sessionHash: 'ses_m19', createdAt: hoursAgo(38) },

    // Friendly Creative
    { eventType: 'demo_style_view', pagePath: '/demo-modal/friendly_creative', styleId: 'friendly_creative', viewport: 'mobile', language: 'vi', source: 'modal', sessionHash: 'ses_m20', createdAt: hoursAgo(18) },
    { eventType: 'demo_style_view', pagePath: '/demo-modal/friendly_creative', styleId: 'friendly_creative', viewport: 'desktop', language: 'vi', source: 'modal', sessionHash: 'ses_m21', createdAt: hoursAgo(52) },

    // Page Views
    { eventType: 'page_view', pagePath: '/', styleId: '', viewport: 'desktop', language: 'vi', source: 'app', sessionHash: 'ses_m01', createdAt: hoursAgo(2) },
    { eventType: 'page_view', pagePath: '/step-2', styleId: '', viewport: 'mobile', language: 'vi', source: 'app', sessionHash: 'ses_m02', createdAt: hoursAgo(5) },
    { eventType: 'page_view', pagePath: '/', styleId: '', viewport: 'desktop', language: 'en', source: 'app', sessionHash: 'ses_m06', createdAt: hoursAgo(3) },
    { eventType: 'page_view', pagePath: '/step-2', styleId: '', viewport: 'desktop', language: 'vi', source: 'app', sessionHash: 'ses_m08', createdAt: hoursAgo(12) },
    { eventType: 'page_view', pagePath: '/step-3', styleId: '', viewport: 'desktop', language: 'vi', source: 'app', sessionHash: 'ses_m09', createdAt: hoursAgo(19) },
    { eventType: 'page_view', pagePath: '/demo/nail_spa_beauty', styleId: 'nail_spa_beauty', viewport: 'mobile', language: 'vi', source: 'standalone', sessionHash: 'ses_m05', createdAt: hoursAgo(30) },
  ];

  return mockSeed.map((item, idx) => ({
    ...item,
    id: `mock_evt_${idx + 1}`,
    origin: 'mock',
  }));
}

export interface StylePopularityStat {
  styleId: DemoStyleId;
  labelVi: string;
  labelEn: string;
  swatches: string[];
  views: number;
  modalOpens: number;
  applies: number;
  linkCopies: number;
  standaloneOpens: number;
  conversionRatePct: number;
  shareOfViewsPct: number;
  viewports: {
    desktop: number;
    tablet: number;
    mobile: number;
  };
}

export interface AnalyticsSummaryReport {
  totalEvents: number;
  totalPageViews: number;
  totalStyleViews: number;
  totalModalOpens: number;
  totalStyleApplies: number;
  uniqueSessions: number;
  overallApplyRatePct: number;
  topStyle: StylePopularityStat | null;
  styles: StylePopularityStat[];
  topPages: Array<{ path: string; count: number }>;
}

export function computeDesignStylePopularity(
  events: AnalyticsEventRecord[],
  catalog: CatalogConfig,
  rangeDays: 7 | 30 | 0 = 30
): AnalyticsSummaryReport {
  const cutoffMs = rangeDays > 0 ? Date.now() - rangeDays * 24 * 3600 * 1000 : 0;
  const filtered = cutoffMs > 0
    ? events.filter((e) => {
        const ts = Date.parse(e.createdAt);
        return Number.isNaN(ts) || ts >= cutoffMs;
      })
    : events;

  const sessionSet = new Set<string>();
  const pageCountMap = new Map<string, number>();

  const styleMap = new Map<DemoStyleId, StylePopularityStat>();
  for (const styleId of TRACKED_DEMO_STYLE_IDS) {
    const meta = catalog.visualStyles.find((s) => s.id === styleId);
    styleMap.set(styleId, {
      styleId,
      labelVi: meta?.label.vi || styleId,
      labelEn: meta?.label.en || styleId,
      swatches: meta?.swatches || ['#0B192C', '#C8102E'],
      views: 0,
      modalOpens: 0,
      applies: 0,
      linkCopies: 0,
      standaloneOpens: 0,
      conversionRatePct: 0,
      shareOfViewsPct: 0,
      viewports: { desktop: 0, tablet: 0, mobile: 0 },
    });
  }

  let totalPageViews = 0;
  let totalStyleViews = 0;
  let totalModalOpens = 0;
  let totalStyleApplies = 0;

  for (const evt of filtered) {
    if (evt.sessionHash) sessionSet.add(evt.sessionHash);

    if (evt.eventType === 'page_view') {
      totalPageViews += 1;
      pageCountMap.set(evt.pagePath, (pageCountMap.get(evt.pagePath) || 0) + 1);
    }

    if (evt.styleId && styleMap.has(evt.styleId)) {
      const stat = styleMap.get(evt.styleId)!;
      if (evt.eventType === 'demo_style_view') {
        stat.views += 1;
        totalStyleViews += 1;
        if (evt.viewport === 'mobile') stat.viewports.mobile += 1;
        else if (evt.viewport === 'tablet') stat.viewports.tablet += 1;
        else stat.viewports.desktop += 1;
      } else if (evt.eventType === 'demo_modal_open') {
        stat.modalOpens += 1;
        totalModalOpens += 1;
      } else if (evt.eventType === 'demo_style_apply') {
        stat.applies += 1;
        totalStyleApplies += 1;
      } else if (evt.eventType === 'demo_link_copy') {
        stat.linkCopies += 1;
      } else if (evt.eventType === 'demo_open_standalone') {
        stat.standaloneOpens += 1;
      } else if (evt.eventType === 'demo_viewport_switch') {
        if (evt.viewport === 'mobile') stat.viewports.mobile += 1;
        else if (evt.viewport === 'tablet') stat.viewports.tablet += 1;
        else if (evt.viewport === 'desktop') stat.viewports.desktop += 1;
      }
    }
  }

  const styles = Array.from(styleMap.values())
    .map((stat) => {
      const denom = Math.max(stat.views, stat.modalOpens);
      return {
        ...stat,
        conversionRatePct: denom > 0 ? Math.round((stat.applies / denom) * 100) : 0,
        shareOfViewsPct:
          totalStyleViews > 0 ? Math.round((stat.views / totalStyleViews) * 100) : 0,
      };
    })
    .sort((a, b) => {
      if (b.views !== a.views) return b.views - a.views;
      if (b.applies !== a.applies) return b.applies - a.applies;
      return b.modalOpens - a.modalOpens;
    });

  const topPages = Array.from(pageCountMap.entries())
    .map(([path, count]) => ({ path, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    totalEvents: filtered.length,
    totalPageViews,
    totalStyleViews,
    totalModalOpens,
    totalStyleApplies,
    uniqueSessions: sessionSet.size,
    overallApplyRatePct:
      totalStyleViews > 0 ? Math.round((totalStyleApplies / totalStyleViews) * 100) : 0,
    topStyle: styles[0] && styles[0].views > 0 ? styles[0] : null,
    styles,
    topPages,
  };
}
