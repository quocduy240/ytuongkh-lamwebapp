import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { User } from 'firebase/auth';
import {
  DEFAULT_AGENCY_COMMERCE_CONFIG,
  mergeAgencyCommerceConfig,
} from '../data/agencyDefaults';
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_CATALOG,
  DEFAULT_PUBLIC_PLAYBOOK,
  DEFAULT_SITE_SETTINGS,
  mergeCatalog,
  mergePublicPlaybook,
  mergeSiteSettings,
} from '../data/defaultConfig';
import { getUiCopy } from '../i18n/translations';
import {
  getFirebase,
  isAdminUser,
  onFirebaseLoaded,
  shouldBootFirebaseAuthOnLoad,
} from '../lib/firebase';
import { fetchEdgeHealth } from '../services/edgeApiService';
import {
  configureAnalytics,
  loadLocalAnalyticsEvents,
  subscribeAnalyticsEvents,
} from '../services/analyticsService';
import {
  createCfSubmission,
  fetchCfAdminBootstrap,
  fetchCfPublicBootstrap,
  saveCfConfig,
  subscribeCfDataEvents,
  upsertCfRecord,
} from '../services/cloudflareDataService';
import {
  AgencyClientRecord,
  AgencyCommerceConfig,
  AgencyContractRecord,
  AgencyInvoiceRecord,
  AgencyReferralRecord,
  ClientPortalSnapshot,
  PaymentRailUsed,
} from '../types/agency';
import {
  AdminIntegrationsSettings,
  AiRunRecord,
  AnalyticsEventRecord,
  APP_DOMAIN,
  CatalogConfig,
  DemoFeedbackRecord,
  DemoSiteRecord,
  DemoStyleId,
  EdgeRuntimeStatus,
  Language,
  PublicPlaybookConfig,
  PublicSiteSettings,
  StudioMasterPack,
  SubmissionStatus,
  SubmissionWorkflowMeta,
  SubmittedRecord,
} from '../types/ideaForm';
import { buildClientPortalSnapshot } from '../utils/agencyHelpers';

const LANG_STORAGE_KEY = 'ytuongkh_duyvo_win_lang_v2';

function detectInitialLanguage(): Language {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get('lang');
    if (paramLang === 'en' || paramLang === 'vi') return paramLang;
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'vi') return saved;
  } catch {
    // Ignore
  }
  return 'vi';
}

interface AppContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  t: ReturnType<typeof getUiCopy>;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  ensureAuthInitialized: () => Promise<void>;
  siteSettings: PublicSiteSettings;
  catalog: CatalogConfig;
  publicPlaybook: PublicPlaybookConfig;
  adminSettings: AdminIntegrationsSettings;
  submissions: SubmittedRecord[];
  aiRuns: AiRunRecord[];
  demoSites: DemoSiteRecord[];
  demoFeedbacks: DemoFeedbackRecord[];
  // Agency Commerce, CRM, Billing & Referrals
  agencyCommerce: AgencyCommerceConfig;
  agencyClients: AgencyClientRecord[];
  agencyContracts: AgencyContractRecord[];
  agencyInvoices: AgencyInvoiceRecord[];
  agencyReferrals: AgencyReferralRecord[];
  saveAgencyCommerce: (next: AgencyCommerceConfig) => Promise<void>;
  saveAgencyClient: (client: AgencyClientRecord) => Promise<void>;
  deleteAgencyClient: (clientId: string) => Promise<void>;
  saveAgencyContract: (contract: AgencyContractRecord) => Promise<void>;
  deleteAgencyContract: (contractId: string) => Promise<void>;
  saveAgencyInvoice: (invoice: AgencyInvoiceRecord) => Promise<void>;
  deleteAgencyInvoice: (invoiceId: string) => Promise<void>;
  saveAgencyReferral: (referral: AgencyReferralRecord) => Promise<void>;
  deleteAgencyReferral: (referralId: string) => Promise<void>;
  findClientPortalInMemory: (portalToken: string) => ClientPortalSnapshot | null;
  applyClientPortalLocalAcceptance: (portalToken: string, signerName: string) => void;
  applyClientPortalLocalUpgradeNote: (portalToken: string, note: string) => void;
  applyClientPortalLocalPayment: (
    portalToken: string,
    payment: {
      invoiceId: string;
      invoiceNumber: string;
      amountVnd: number;
      amountUsd: number;
      rail: PaymentRailUsed;
      referenceId?: string;
      splitMode?: 'full' | 'deposit_50';
    }
  ) => void;

  liveSubmissionsCount: number;
  analyticsEvents: AnalyticsEventRecord[];
  liveAnalyticsCount: number;
  isMockModeActive: boolean;
  edgeStatus: EdgeRuntimeStatus;
  refreshEdgeStatus: () => Promise<void>;
  cloudflareDataMeta: {
    dbMode: string;
    kvBound: boolean;
    cacheStatus: string;
    lastSyncedAt: string;
    stats: {
      configsCount: number;
      submissionsCount: number;
      recordsByCollection: Record<string, number>;
    };
  };
  refreshFromCloudflare: () => Promise<void>;
  syncAllCurrentDataToCloudflare: () => Promise<{ ok: boolean; syncedCount: number; error?: string }>;
  updateMockSubmission: (
    id: string,
    patch: {
      status?: SubmissionStatus;
      adminNotes?: string;
      deliveredDemoUrl?: string;
      aiTriageSummary?: string;
      workflowMeta?: SubmissionWorkflowMeta;
      studioPack?: StudioMasterPack;
    }
  ) => void;
  deleteMockSubmission: (id: string) => void;
  addMockAiRun: (run: AiRunRecord) => void;
  deleteMockAiRun: (id: string) => void;
  saveMockDemoSite: (site: DemoSiteRecord) => void;
  deleteMockDemoSite: (demoId: string) => void;
  addMockDemoFeedback: (feedback: DemoFeedbackRecord) => void;
  deleteMockDemoFeedback: (id: string) => void;
  findDemoSiteInMemory: (demoId: string) => DemoSiteRecord | undefined;
  resetMockData: () => void;
  buildShareableDemoUrl: (styleId: DemoStyleId, targetLang?: Language) => string;
}

const DEFAULT_EDGE_STATUS: EdgeRuntimeStatus = {
  online: false,
  runtime: 'offline',
  encryptionKeyConfigured: false,
  geminiKeyConfigured: false,
  turnstileSecretConfigured: false,
  webhookSecretConfigured: false,
  resendKeyConfigured: false,
  githubTokenConfigured: false,
  antiScraperActive: false,
};

const MINIMAL_ADMIN_SETTINGS_STUB: AdminIntegrationsSettings = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  webhookUrl: '',
  webhookDeliveryMode: 'direct_gas',
  enableAutoWebhook: false,
  defaultPrdLanguage: 'bilingual',
  securityEdge: {
    enablePiiEncryption: true,
    enableAntiScraper: true,
    enableEdgeRateLimit: true,
    rateLimitMaxRequestsPerMinute: 20,
    enableTurnstileVerification: false,
    allowedWebhookHosts: ['script.google.com', 'script.googleusercontent.com'],
    enableMockDataFallback: false,
    simulateAiInMockMode: false,
    simulateWebhookInMockMode: false,
    productionDomain: 'ytuongkh.duyvo.win',
    cloudflareWorkerName: 'ytuongkh-duyvo-win',
    cloudflareAccountId: '',
    cloudflareZoneId: '',
    firebaseProjectIdRef: '',
    geminiSecretVarName: 'GEMINI_API_KEY',
    encryptionSecretVarName: 'ENCRYPTION_MASTER_KEY',
    turnstileSecretVarName: 'TURNSTILE_SECRET_KEY',
    cronSecretVarName: 'CRON_SECRET',
  },
  demoFactory: {
    approvalMode: 'manual',
    requireEmailVerification: true,
    autoBuildMinScore: 70,
    maxFreeDemosPerContact: 1,
    demoTtlDays: 7,
    emailProvider: 'both',
    superAdminEmail: '',
    senderEmail: '',
    wildcardBaseDomain: 'duyvo.win',
    githubEnabled: false,
    githubOwner: '',
    githubRepo: '',
    githubBaseBranch: 'main',
    autoSilentAnalysisOnLoad: true,
    aiStudioWorkspaceEmail: '',
    cloudflareAutoDeployEnabled: false,
  },
  aiOrchestration: {
    masterEnabled: true,
    budget: {
      enabled: true,
      dailyTokenLimit: 120000,
      monthlyTokenLimit: 2500000,
      autoDowngradeThresholdPct: 80,
      pauseLowPriorityOnCap: true,
      enableHashCache: true,
      cacheTtlHours: 72,
      ecoModel: 'gemini-3.1-flash-lite',
      standardModel: 'gemini-4-hydrogen',
      deepModel: 'gemini-4-hydrogen',
    },
    cron: {
      enabled: true,
      cronExpression: '0 1 * * *',
      timezone: 'Asia/Ho_Chi_Minh',
      runDigestOnCron: true,
      runBackgroundTriageOnCron: true,
      maxItemsPerCycle: 10,
    },
    agents: [],
  },
  customConfigs: [],
  backendPlaybook: {} as AdminIntegrationsSettings['backendPlaybook'],
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => detectInitialLanguage());
  const [user, setUser] = useState<User | null>(null);
  const [authInitialized, setAuthInitialized] = useState<boolean>(() =>
    shouldBootFirebaseAuthOnLoad()
  );
  const [authReady, setAuthReady] = useState<boolean>(() => !shouldBootFirebaseAuthOnLoad());

  const [siteSettings, setSiteSettings] = useState<PublicSiteSettings>(DEFAULT_SITE_SETTINGS);
  const [catalog, setCatalog] = useState<CatalogConfig>(DEFAULT_CATALOG);
  const [publicPlaybook, setPublicPlaybook] = useState<PublicPlaybookConfig>(DEFAULT_PUBLIC_PLAYBOOK);
  const [adminSettings, setAdminSettings] = useState<AdminIntegrationsSettings>(
    MINIMAL_ADMIN_SETTINGS_STUB
  );
  const [agencyCommerce, setAgencyCommerce] = useState<AgencyCommerceConfig>(
    DEFAULT_AGENCY_COMMERCE_CONFIG
  );

  const [liveSubmissions, setLiveSubmissions] = useState<SubmittedRecord[]>([]);
  const [liveAiRuns, setLiveAiRuns] = useState<AiRunRecord[]>([]);
  const [liveDemoSites, setLiveDemoSites] = useState<DemoSiteRecord[]>([]);
  const [liveDemoFeedbacks, setLiveDemoFeedbacks] = useState<DemoFeedbackRecord[]>([]);
  const [liveAgencyClients, setLiveAgencyClients] = useState<AgencyClientRecord[]>([]);
  const [liveAgencyContracts, setLiveAgencyContracts] = useState<AgencyContractRecord[]>([]);
  const [liveAgencyInvoices, setLiveAgencyInvoices] = useState<AgencyInvoiceRecord[]>([]);
  const [liveAgencyReferrals, setLiveAgencyReferrals] = useState<AgencyReferralRecord[]>([]);
  const [liveAnalyticsEvents, setLiveAnalyticsEvents] = useState<AnalyticsEventRecord[]>([]);
  const [mockAnalyticsEvents, setMockAnalyticsEvents] = useState<AnalyticsEventRecord[]>([]);

  const [mockSubmissions, setMockSubmissions] = useState<SubmittedRecord[]>([]);
  const [mockAiRuns, setMockAiRuns] = useState<AiRunRecord[]>([]);
  const [mockDemoSites, setMockDemoSites] = useState<DemoSiteRecord[]>([]);
  const [mockDemoFeedbacks, setMockDemoFeedbacks] = useState<DemoFeedbackRecord[]>([]);

  const [mockAgencyClients, setMockAgencyClients] = useState<AgencyClientRecord[]>([]);
  const [mockAgencyContracts, setMockAgencyContracts] = useState<AgencyContractRecord[]>([]);
  const [mockAgencyInvoices, setMockAgencyInvoices] = useState<AgencyInvoiceRecord[]>([]);
  const [mockAgencyReferrals, setMockAgencyReferrals] = useState<AgencyReferralRecord[]>([]);
  const [mockHydrated, setMockHydrated] = useState(false);

  const [edgeStatus, setEdgeStatus] = useState<EdgeRuntimeStatus>(DEFAULT_EDGE_STATUS);
  const [cfSubmissions, setCfSubmissions] = useState<SubmittedRecord[]>([]);
  const [cfAiRuns, setCfAiRuns] = useState<AiRunRecord[]>([]);
  const [cfDemoSites, setCfDemoSites] = useState<DemoSiteRecord[]>([]);
  const [cfDemoFeedbacks, setCfDemoFeedbacks] = useState<DemoFeedbackRecord[]>([]);
  const [cfAgencyClients, setCfAgencyClients] = useState<AgencyClientRecord[]>([]);
  const [cfAgencyContracts, setCfAgencyContracts] = useState<AgencyContractRecord[]>([]);
  const [cfAgencyInvoices, setCfAgencyInvoices] = useState<AgencyInvoiceRecord[]>([]);
  const [cfAgencyReferrals, setCfAgencyReferrals] = useState<AgencyReferralRecord[]>([]);
  const [cfAnalyticsEvents, setCfAnalyticsEvents] = useState<AnalyticsEventRecord[]>([]);
  const [cfHasPublicConfigs, setCfHasPublicConfigs] = useState<Set<string>>(() => new Set());
  const [cloudflareDataMeta, setCloudflareDataMeta] = useState({
    dbMode: 'cloudflare-d1',
    kvBound: false,
    cacheStatus: 'D1-LIVE',
    lastSyncedAt: new Date().toISOString(),
    stats: {
      configsCount: 0,
      submissionsCount: 0,
      recordsByCollection: {} as Record<string, number>,
    },
  });

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
      const url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore
    }
  }, []);

  const refreshEdgeStatus = useCallback(async () => {
    const status = await fetchEdgeHealth();
    setEdgeStatus(status);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    void refreshEdgeStatus();
  }, [refreshEdgeStatus]);

  const ensureAuthInitialized = useCallback(async () => {
    setAuthInitialized(true);
    try {
      await getFirebase();
    } catch {
      setAuthReady(true);
    }
  }, []);

  // If any sign-in / Step 3 flow loads Firebase on demand, bind auth listener automatically
  useEffect(() => {
    return onFirebaseLoaded(() => {
      setAuthInitialized(true);
    });
  }, []);

  useEffect(() => {
    if (!authInitialized) {
      setAuthReady(true);
      return;
    }
    let cancelled = false;
    let unsub: (() => void) | null = null;

    void Promise.all([getFirebase(), import('firebase/auth')])
      .then(([{ auth }, authMod]) => {
        if (cancelled) return;
        unsub = authMod.onAuthStateChanged(auth, (nextUser) => {
          setUser(nextUser);
          setAuthReady(true);
        });
      })
      .catch(() => {
        if (!cancelled) setAuthReady(true);
      });

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [authInitialized]);

  const isAdmin = useMemo(() => isAdminUser(user), [user]);

  // Once an Admin signs in, re-fetch /api/health with Admin Bearer token to populate secret flags
  useEffect(() => {
    if (isAdmin) {
      void refreshEdgeStatus();
    }
  }, [isAdmin, refreshEdgeStatus]);

  const loadCfPublicState = useCallback(async () => {
    const boot = await fetchCfPublicBootstrap();
    if (!boot || !boot.ok) return;
    const loadedKeys = new Set<string>();
    if (boot.configs?.site_settings) {
      loadedKeys.add('site_settings');
      setSiteSettings(mergeSiteSettings(boot.configs.site_settings as Partial<PublicSiteSettings>));
    }
    if (boot.configs?.catalog) {
      loadedKeys.add('catalog');
      setCatalog(mergeCatalog(boot.configs.catalog as Partial<CatalogConfig>));
    }
    if (boot.configs?.playbook) {
      loadedKeys.add('playbook');
      setPublicPlaybook(mergePublicPlaybook(boot.configs.playbook as Partial<PublicPlaybookConfig>));
    }
    if (boot.configs?.agency_commerce) {
      loadedKeys.add('agency_commerce');
      setAgencyCommerce(
        mergeAgencyCommerceConfig(boot.configs.agency_commerce as Partial<AgencyCommerceConfig>)
      );
    }
    if (loadedKeys.size > 0) {
      setCfHasPublicConfigs((prev) => new Set([...prev, ...loadedKeys]));
    }
    setCloudflareDataMeta((prev) => ({
      ...prev,
      dbMode: boot.dbMode || prev.dbMode,
      kvBound: Boolean(boot.kvBound),
      cacheStatus: boot.cacheStatus || prev.cacheStatus,
      lastSyncedAt: new Date().toISOString(),
    }));
  }, []);

  const loadCfAdminState = useCallback(async () => {
    if (!authReady || !isAdmin) return;
    const boot = await fetchCfAdminBootstrap();
    if (!boot || !boot.ok) return;
    if (boot.adminSettings) {
      const { mergeAdminSettings } = await import('../data/adminDefaultConfig');
      setAdminSettings(mergeAdminSettings(boot.adminSettings as Partial<AdminIntegrationsSettings>));
    }
    if (Array.isArray(boot.submissions)) {
      setCfSubmissions(boot.submissions as unknown as SubmittedRecord[]);
    }
    if (Array.isArray(boot.aiRuns)) {
      setCfAiRuns(boot.aiRuns as unknown as AiRunRecord[]);
    }
    if (Array.isArray(boot.demoSites)) {
      setCfDemoSites(boot.demoSites as unknown as DemoSiteRecord[]);
    }
    if (Array.isArray(boot.demoFeedbacks)) {
      setCfDemoFeedbacks(boot.demoFeedbacks as unknown as DemoFeedbackRecord[]);
    }
    if (Array.isArray(boot.agencyClients)) {
      setCfAgencyClients(boot.agencyClients as unknown as AgencyClientRecord[]);
    }
    if (Array.isArray(boot.agencyContracts)) {
      setCfAgencyContracts(boot.agencyContracts as unknown as AgencyContractRecord[]);
    }
    if (Array.isArray(boot.agencyInvoices)) {
      setCfAgencyInvoices(boot.agencyInvoices as unknown as AgencyInvoiceRecord[]);
    }
    if (Array.isArray(boot.agencyReferrals)) {
      setCfAgencyReferrals(boot.agencyReferrals as unknown as AgencyReferralRecord[]);
    }
    if (Array.isArray(boot.analyticsEvents)) {
      setCfAnalyticsEvents(boot.analyticsEvents as unknown as AnalyticsEventRecord[]);
    }
    setCloudflareDataMeta((prev) => ({
      ...prev,
      dbMode: boot.dbMode || prev.dbMode,
      kvBound: Boolean(boot.kvBound),
      lastSyncedAt: new Date().toISOString(),
      stats: boot.stats || prev.stats,
    }));
  }, [authReady, isAdmin]);

  const refreshFromCloudflare = useCallback(async () => {
    await Promise.all([loadCfPublicState(), loadCfAdminState()]);
  }, [loadCfPublicState, loadCfAdminState]);

  useEffect(() => {
    void loadCfPublicState();
  }, [loadCfPublicState]);

  // Attach Firestore public-config fallback ONLY when Firebase Auth is initialized (admin / returning user),
  // keeping anonymous homepage visits at zero Firestore/IdentityToolkit requests (served via Cloudflare D1/KV).
  useEffect(() => {
    if (!authInitialized) return;
    let cancelled = false;
    let unsubPublic: (() => void) | null = null;
    let unsubCommerce: (() => void) | null = null;

    void Promise.all([
      import('../services/firestoreService'),
      import('../services/agencyFirestoreService'),
    ])
      .then(([fsSvc, agencySvc]) => {
        if (cancelled) return;
        unsubPublic = fsSvc.subscribePublicConfig(
          (nextSettings) => {
            if (!cfHasPublicConfigs.has('site_settings')) {
              setSiteSettings(nextSettings);
            }
          },
          (nextCatalog) => {
            if (!cfHasPublicConfigs.has('catalog')) {
              setCatalog(nextCatalog);
            }
          },
          (nextPlaybook) => {
            if (!cfHasPublicConfigs.has('playbook')) {
              setPublicPlaybook(nextPlaybook);
            }
          }
        );
        unsubCommerce = agencySvc.subscribeAgencyCommerceConfig((nextCommerce) => {
          if (!cfHasPublicConfigs.has('agency_commerce')) {
            setAgencyCommerce(nextCommerce);
          }
        });
      })
      .catch(() => {
        // Non-fatal fallback
      });

    return () => {
      cancelled = true;
      unsubPublic?.();
      unsubCommerce?.();
    };
  }, [authInitialized, cfHasPublicConfigs]);

  useEffect(() => {
    configureAnalytics(siteSettings.analytics);
  }, [siteSettings.analytics]);

  // Listen to immediate local Cloudflare service mutations so UI updates instantaneously
  useEffect(() => {
    return subscribeCfDataEvents((evt) => {
      if (evt.type === 'config' && evt.key && evt.payload) {
        if (evt.key === 'site_settings') {
          setCfHasPublicConfigs((prev) => new Set([...prev, 'site_settings']));
          setSiteSettings(mergeSiteSettings(evt.payload as Partial<PublicSiteSettings>));
        } else if (evt.key === 'catalog') {
          setCfHasPublicConfigs((prev) => new Set([...prev, 'catalog']));
          setCatalog(mergeCatalog(evt.payload as Partial<CatalogConfig>));
        } else if (evt.key === 'playbook') {
          setCfHasPublicConfigs((prev) => new Set([...prev, 'playbook']));
          setPublicPlaybook(mergePublicPlaybook(evt.payload as Partial<PublicPlaybookConfig>));
        } else if (evt.key === 'agency_commerce') {
          setCfHasPublicConfigs((prev) => new Set([...prev, 'agency_commerce']));
          setAgencyCommerce(mergeAgencyCommerceConfig(evt.payload as Partial<AgencyCommerceConfig>));
        } else if (evt.key === 'admin_settings') {
          void import('../data/adminDefaultConfig').then(({ mergeAdminSettings }) => {
            setAdminSettings(mergeAdminSettings(evt.payload as Partial<AdminIntegrationsSettings>));
          });
        }
      }
      if (authReady && isAdmin) {
        void loadCfAdminState();
      }
    });
  }, [authReady, isAdmin, loadCfAdminState]);

  useEffect(() => {
    if (!authReady || !isAdmin) {
      setAdminSettings(MINIMAL_ADMIN_SETTINGS_STUB);
      setLiveSubmissions([]);
      setLiveAiRuns([]);
      setLiveDemoSites([]);
      setLiveDemoFeedbacks([]);
      setLiveAgencyClients([]);
      setLiveAgencyContracts([]);
      setLiveAgencyInvoices([]);
      setLiveAgencyReferrals([]);
      setLiveAnalyticsEvents([]);
      setCfSubmissions([]);
      setCfAiRuns([]);
      setCfDemoSites([]);
      setCfDemoFeedbacks([]);
      setCfAgencyClients([]);
      setCfAgencyContracts([]);
      setCfAgencyInvoices([]);
      setCfAgencyReferrals([]);
      setCfAnalyticsEvents([]);
      return;
    }

    void loadCfAdminState();

    let cancelled = false;
    const unsubs: Array<() => void> = [];

    void Promise.all([
      import('../data/adminDefaultConfig'),
      import('../services/firestoreService'),
      import('../services/agencyFirestoreService'),
    ])
      .then(([adminCfg, fsSvc, agencySvc]) => {
        if (cancelled) return;
        setAdminSettings((prev) =>
          prev === MINIMAL_ADMIN_SETTINGS_STUB ? adminCfg.DEFAULT_ADMIN_SETTINGS : prev
        );
        unsubs.push(
          fsSvc.subscribeAdminSettings((next) => {
            setAdminSettings((prev) =>
              prev === MINIMAL_ADMIN_SETTINGS_STUB || prev === adminCfg.DEFAULT_ADMIN_SETTINGS
                ? next
                : prev
            );
          })
        );
        unsubs.push(fsSvc.subscribeSubmissions(catalog, setLiveSubmissions));
        unsubs.push(fsSvc.subscribeAiRuns(setLiveAiRuns));
        unsubs.push(fsSvc.subscribeDemoSites(setLiveDemoSites));
        unsubs.push(fsSvc.subscribeDemoFeedback(setLiveDemoFeedbacks));
        unsubs.push(agencySvc.subscribeAgencyClients(setLiveAgencyClients));
        unsubs.push(agencySvc.subscribeAgencyContracts(setLiveAgencyContracts));
        unsubs.push(agencySvc.subscribeAgencyInvoices(setLiveAgencyInvoices));
        unsubs.push(agencySvc.subscribeAgencyReferrals(setLiveAgencyReferrals));
        unsubs.push(subscribeAnalyticsEvents(setLiveAnalyticsEvents));
      })
      .catch((err) => {
        console.warn('Admin Firestore subscriptions skipped:', err);
      });

    return () => {
      cancelled = true;
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, isAdmin, catalog, loadCfAdminState]);

  const isMockModeActive = Boolean(adminSettings.securityEdge.enableMockDataFallback);

  // Lazy-load mock datasets only when Admin or Mock Mode actually needs them (saves ~90KB on homepage)
  useEffect(() => {
    if ((!isMockModeActive && !isAdmin) || mockHydrated) return;
    let cancelled = false;
    void Promise.all([
      import('../data/mockData'),
      import('../data/agencyDefaults'),
      import('../services/analyticsService'),
    ])
      .then(([mockMod, agencyMod, analyticsMod]) => {
        if (cancelled) return;
        setMockSubmissions(mockMod.getMockSubmissions(catalog));
        setMockAiRuns(mockMod.getMockAiRuns(lang));
        setMockDemoSites(mockMod.getMockDemoSites(catalog));
        setMockDemoFeedbacks(mockMod.getMockDemoFeedbacks(catalog));
        const freshAgency = agencyMod.getMockAgencyData();
        setMockAgencyClients(freshAgency.clients);
        setMockAgencyContracts(freshAgency.contracts);
        setMockAgencyInvoices(freshAgency.invoices);
        setMockAgencyReferrals(freshAgency.referrals);
        setMockAnalyticsEvents(analyticsMod.getMockAnalyticsEvents());
        setMockHydrated(true);
      })
      .catch(() => {
        // Non-fatal
      });
    return () => {
      cancelled = true;
    };
  }, [isMockModeActive, isAdmin, mockHydrated, catalog, lang]);

  const mergedSubmissions = useMemo<SubmittedRecord[]>(() => {
    const byId = new Map<string, SubmittedRecord>();
    for (const item of cfSubmissions) byId.set(item.id, item);
    for (const item of liveSubmissions) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return Array.from(byId.values()).sort((a, b) =>
      (b.submittedAt || '').localeCompare(a.submittedAt || '')
    );
  }, [cfSubmissions, liveSubmissions]);

  const submissions = useMemo<SubmittedRecord[]>(() => {
    if (!isMockModeActive) return mergedSubmissions;
    const seen = new Set(mergedSubmissions.map((s) => s.id));
    return [...mergedSubmissions, ...mockSubmissions.filter((m) => !seen.has(m.id))];
  }, [isMockModeActive, mergedSubmissions, mockSubmissions]);

  const mergedAiRuns = useMemo<AiRunRecord[]>(() => {
    const byId = new Map<string, AiRunRecord>();
    for (const item of cfAiRuns) byId.set(item.id, item);
    for (const item of liveAiRuns) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [cfAiRuns, liveAiRuns]);

  const aiRuns = useMemo<AiRunRecord[]>(() => {
    if (!isMockModeActive) return mergedAiRuns;
    const seen = new Set(mergedAiRuns.map((r) => r.id));
    return [...mergedAiRuns, ...mockAiRuns.filter((m) => !seen.has(m.id))];
  }, [isMockModeActive, mergedAiRuns, mockAiRuns]);

  const mergedDemoSites = useMemo<DemoSiteRecord[]>(() => {
    const byId = new Map<string, DemoSiteRecord>();
    for (const item of cfDemoSites) byId.set(item.demoId, item);
    for (const item of liveDemoSites) {
      if (!byId.has(item.demoId)) byId.set(item.demoId, item);
    }
    return Array.from(byId.values());
  }, [cfDemoSites, liveDemoSites]);

  const demoSites = useMemo<DemoSiteRecord[]>(() => {
    if (!isMockModeActive) return mergedDemoSites;
    const liveIds = new Set(mergedDemoSites.map((d) => d.demoId));
    return [...mergedDemoSites, ...mockDemoSites.filter((m) => !liveIds.has(m.demoId))];
  }, [isMockModeActive, mergedDemoSites, mockDemoSites]);

  const mergedDemoFeedbacks = useMemo<DemoFeedbackRecord[]>(() => {
    const byId = new Map<string, DemoFeedbackRecord>();
    for (const item of cfDemoFeedbacks) byId.set(item.id, item);
    for (const item of liveDemoFeedbacks) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [cfDemoFeedbacks, liveDemoFeedbacks]);

  const demoFeedbacks = useMemo<DemoFeedbackRecord[]>(() => {
    if (!isMockModeActive) return mergedDemoFeedbacks;
    const seen = new Set(mergedDemoFeedbacks.map((f) => f.id));
    return [...mergedDemoFeedbacks, ...mockDemoFeedbacks.filter((m) => !seen.has(m.id))];
  }, [isMockModeActive, mergedDemoFeedbacks, mockDemoFeedbacks]);

  const mergedAgencyClients = useMemo<AgencyClientRecord[]>(() => {
    const byId = new Map<string, AgencyClientRecord>();
    for (const item of cfAgencyClients) byId.set(item.id, item);
    for (const item of liveAgencyClients) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return Array.from(byId.values());
  }, [cfAgencyClients, liveAgencyClients]);

  const agencyClients = useMemo<AgencyClientRecord[]>(() => {
    if (!isMockModeActive) return mergedAgencyClients;
    const liveIds = new Set(mergedAgencyClients.map((c) => c.id));
    return [...mergedAgencyClients, ...mockAgencyClients.filter((m) => !liveIds.has(m.id))];
  }, [isMockModeActive, mergedAgencyClients, mockAgencyClients]);

  const mergedAgencyContracts = useMemo<AgencyContractRecord[]>(() => {
    const byId = new Map<string, AgencyContractRecord>();
    for (const item of cfAgencyContracts) byId.set(item.id, item);
    for (const item of liveAgencyContracts) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return Array.from(byId.values());
  }, [cfAgencyContracts, liveAgencyContracts]);

  const agencyContracts = useMemo<AgencyContractRecord[]>(() => {
    if (!isMockModeActive) return mergedAgencyContracts;
    const liveIds = new Set(mergedAgencyContracts.map((c) => c.id));
    return [...mergedAgencyContracts, ...mockAgencyContracts.filter((m) => !liveIds.has(m.id))];
  }, [isMockModeActive, mergedAgencyContracts, mockAgencyContracts]);

  const mergedAgencyInvoices = useMemo<AgencyInvoiceRecord[]>(() => {
    const byId = new Map<string, AgencyInvoiceRecord>();
    for (const item of cfAgencyInvoices) byId.set(item.id, item);
    for (const item of liveAgencyInvoices) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return Array.from(byId.values());
  }, [cfAgencyInvoices, liveAgencyInvoices]);

  const agencyInvoices = useMemo<AgencyInvoiceRecord[]>(() => {
    if (!isMockModeActive) return mergedAgencyInvoices;
    const liveIds = new Set(mergedAgencyInvoices.map((i) => i.id));
    return [...mergedAgencyInvoices, ...mockAgencyInvoices.filter((m) => !liveIds.has(m.id))];
  }, [isMockModeActive, mergedAgencyInvoices, mockAgencyInvoices]);

  const mergedAgencyReferrals = useMemo<AgencyReferralRecord[]>(() => {
    const byId = new Map<string, AgencyReferralRecord>();
    for (const item of cfAgencyReferrals) byId.set(item.id, item);
    for (const item of liveAgencyReferrals) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return Array.from(byId.values());
  }, [cfAgencyReferrals, liveAgencyReferrals]);

  const agencyReferrals = useMemo<AgencyReferralRecord[]>(() => {
    if (!isMockModeActive) return mergedAgencyReferrals;
    const liveIds = new Set(mergedAgencyReferrals.map((r) => r.id));
    return [...mergedAgencyReferrals, ...mockAgencyReferrals.filter((m) => !liveIds.has(m.id))];
  }, [isMockModeActive, mergedAgencyReferrals, mockAgencyReferrals]);

  const analyticsEvents = useMemo<AnalyticsEventRecord[]>(() => {
    const seen = new Set<string>();
    const combined: AnalyticsEventRecord[] = [];
    for (const evt of [...cfAnalyticsEvents, ...liveAnalyticsEvents]) {
      if (!seen.has(evt.id)) {
        seen.add(evt.id);
        combined.push(evt);
      }
    }
    const localFallback = loadLocalAnalyticsEvents();
    for (const evt of localFallback) {
      if (!seen.has(evt.id)) {
        seen.add(evt.id);
        combined.push(evt);
      }
    }
    if (isMockModeActive) {
      for (const evt of mockAnalyticsEvents) {
        if (!seen.has(evt.id)) {
          seen.add(evt.id);
          combined.push(evt);
        }
      }
    }
    return combined;
  }, [isMockModeActive, cfAnalyticsEvents, liveAnalyticsEvents, mockAnalyticsEvents]);

  const syncAllCurrentDataToCloudflare = useCallback(async () => {
    if (!user || !isAdmin) {
      return { ok: false, syncedCount: 0, error: 'Cần đăng nhập Admin để đồng bộ lên Cloudflare D1/KV.' };
    }
    try {
      let syncedCount = 0;
      await saveCfConfig('site_settings', siteSettings);
      syncedCount += 1;
      await saveCfConfig('catalog', catalog);
      syncedCount += 1;
      await saveCfConfig('playbook', publicPlaybook);
      syncedCount += 1;
      await saveCfConfig('agency_commerce', agencyCommerce);
      syncedCount += 1;
      await saveCfConfig('admin_settings', adminSettings);
      syncedCount += 1;

      for (const sub of liveSubmissions) {
        await createCfSubmission(sub as unknown as Record<string, unknown>).catch(() => {});
        syncedCount += 1;
      }
      for (const site of liveDemoSites) {
        await upsertCfRecord('demo_sites', site.demoId, site as unknown as Record<string, unknown>, site.demoId).catch(() => {});
        syncedCount += 1;
      }
      for (const client of liveAgencyClients) {
        await upsertCfRecord('agency_clients', client.id, client as unknown as Record<string, unknown>).catch(() => {});
        syncedCount += 1;
      }
      for (const ctr of liveAgencyContracts) {
        await upsertCfRecord('agency_contracts', ctr.id, ctr as unknown as Record<string, unknown>).catch(() => {});
        syncedCount += 1;
      }
      for (const inv of liveAgencyInvoices) {
        await upsertCfRecord('agency_invoices', inv.id, inv as unknown as Record<string, unknown>).catch(() => {});
        syncedCount += 1;
      }
      for (const ref of liveAgencyReferrals) {
        await upsertCfRecord('agency_referrals', ref.id, ref as unknown as Record<string, unknown>).catch(() => {});
        syncedCount += 1;
      }

      await refreshFromCloudflare();
      return { ok: true, syncedCount };
    } catch (err) {
      return {
        ok: false,
        syncedCount: 0,
        error: err instanceof Error ? err.message : 'Đồng bộ Cloudflare D1 thất bại',
      };
    }
  }, [
    user,
    isAdmin,
    siteSettings,
    catalog,
    publicPlaybook,
    agencyCommerce,
    adminSettings,
    liveSubmissions,
    liveDemoSites,
    liveAgencyClients,
    liveAgencyContracts,
    liveAgencyInvoices,
    liveAgencyReferrals,
    refreshFromCloudflare,
  ]);

  const syncPortalForClient = useCallback(
    async (
      client: AgencyClientRecord,
      contractsList: AgencyContractRecord[],
      invoicesList: AgencyInvoiceRecord[],
      referralsList: AgencyReferralRecord[]
    ) => {
      if (!user || !isAdmin || client.source === 'mock') return;
      const snapshot = buildClientPortalSnapshot(
        client,
        contractsList,
        invoicesList,
        referralsList
      );
      const { syncClientPortalSnapshotToFirestore } = await import(
        '../services/agencyFirestoreService'
      );
      await syncClientPortalSnapshotToFirestore(snapshot, user.uid);
    },
    [user, isAdmin]
  );

  const saveAgencyCommerce = useCallback(
    async (next: AgencyCommerceConfig) => {
      setAgencyCommerce(next);
      if (user && isAdmin) {
        const { saveAgencyCommerceConfigDoc } = await import('../services/agencyFirestoreService');
        await saveAgencyCommerceConfigDoc(next, user.uid);
      }
    },
    [user, isAdmin]
  );

  const saveAgencyClient = useCallback(
    async (client: AgencyClientRecord) => {
      const updated = { ...client, updatedAt: new Date().toISOString() };
      if (updated.source === 'mock' || !user || !isAdmin) {
        setMockAgencyClients((prev) => {
          const exists = prev.some((c) => c.id === updated.id);
          return exists ? prev.map((c) => (c.id === updated.id ? updated : c)) : [updated, ...prev];
        });
        return;
      }
      const { saveAgencyClientToFirestore } = await import('../services/agencyFirestoreService');
      await saveAgencyClientToFirestore(updated, user.uid);
      await syncPortalForClient(updated, agencyContracts, agencyInvoices, agencyReferrals);
    },
    [user, isAdmin, agencyContracts, agencyInvoices, agencyReferrals, syncPortalForClient]
  );

  const deleteAgencyClient = useCallback(
    async (clientId: string) => {
      const target = agencyClients.find((c) => c.id === clientId);
      if (!target || target.source === 'mock' || !user || !isAdmin) {
        setMockAgencyClients((prev) => prev.filter((c) => c.id !== clientId));
        return;
      }
      const { deleteAgencyClientFromFirestore } = await import(
        '../services/agencyFirestoreService'
      );
      await deleteAgencyClientFromFirestore(clientId);
    },
    [agencyClients, user, isAdmin]
  );

  const saveAgencyContract = useCallback(
    async (contract: AgencyContractRecord) => {
      const updated = { ...contract, updatedAt: new Date().toISOString() };
      const nextContracts = agencyContracts.some((c) => c.id === updated.id)
        ? agencyContracts.map((c) => (c.id === updated.id ? updated : c))
        : [updated, ...agencyContracts];

      if (updated.source === 'mock' || !user || !isAdmin) {
        setMockAgencyContracts((prev) => {
          const exists = prev.some((c) => c.id === updated.id);
          return exists ? prev.map((c) => (c.id === updated.id ? updated : c)) : [updated, ...prev];
        });
        return;
      }
      const { saveAgencyContractToFirestore } = await import(
        '../services/agencyFirestoreService'
      );
      await saveAgencyContractToFirestore(updated, user.uid);
      const ownerClient = agencyClients.find((c) => c.id === updated.clientId);
      if (ownerClient) {
        await syncPortalForClient(ownerClient, nextContracts, agencyInvoices, agencyReferrals);
      }
    },
    [user, isAdmin, agencyContracts, agencyClients, agencyInvoices, agencyReferrals, syncPortalForClient]
  );

  const deleteAgencyContract = useCallback(
    async (contractId: string) => {
      const target = agencyContracts.find((c) => c.id === contractId);
      if (!target || target.source === 'mock' || !user || !isAdmin) {
        setMockAgencyContracts((prev) => prev.filter((c) => c.id !== contractId));
        return;
      }
      const { deleteAgencyContractFromFirestore } = await import(
        '../services/agencyFirestoreService'
      );
      await deleteAgencyContractFromFirestore(contractId);
    },
    [agencyContracts, user, isAdmin]
  );

  const saveAgencyInvoice = useCallback(
    async (invoice: AgencyInvoiceRecord) => {
      const updated = { ...invoice, updatedAt: new Date().toISOString() };
      const nextInvoices = agencyInvoices.some((i) => i.id === updated.id)
        ? agencyInvoices.map((i) => (i.id === updated.id ? updated : i))
        : [updated, ...agencyInvoices];

      if (updated.source === 'mock' || !user || !isAdmin) {
        setMockAgencyInvoices((prev) => {
          const exists = prev.some((i) => i.id === updated.id);
          return exists ? prev.map((i) => (i.id === updated.id ? updated : i)) : [updated, ...prev];
        });
        return;
      }
      const { saveAgencyInvoiceToFirestore } = await import('../services/agencyFirestoreService');
      await saveAgencyInvoiceToFirestore(updated, user.uid);
      const ownerClient = agencyClients.find((c) => c.id === updated.clientId);
      if (ownerClient) {
        await syncPortalForClient(ownerClient, agencyContracts, nextInvoices, agencyReferrals);
      }
    },
    [user, isAdmin, agencyInvoices, agencyClients, agencyContracts, agencyReferrals, syncPortalForClient]
  );

  const deleteAgencyInvoice = useCallback(
    async (invoiceId: string) => {
      const target = agencyInvoices.find((i) => i.id === invoiceId);
      if (!target || target.source === 'mock' || !user || !isAdmin) {
        setMockAgencyInvoices((prev) => prev.filter((i) => i.id !== invoiceId));
        return;
      }
      const { deleteAgencyInvoiceFromFirestore } = await import(
        '../services/agencyFirestoreService'
      );
      await deleteAgencyInvoiceFromFirestore(invoiceId);
    },
    [agencyInvoices, user, isAdmin]
  );

  const saveAgencyReferral = useCallback(
    async (referral: AgencyReferralRecord) => {
      const updated = { ...referral, updatedAt: new Date().toISOString() };
      const nextReferrals = agencyReferrals.some((r) => r.id === updated.id)
        ? agencyReferrals.map((r) => (r.id === updated.id ? updated : r))
        : [updated, ...agencyReferrals];

      if (updated.source === 'mock' || !user || !isAdmin) {
        setMockAgencyReferrals((prev) => {
          const exists = prev.some((r) => r.id === updated.id);
          return exists ? prev.map((r) => (r.id === updated.id ? updated : r)) : [updated, ...prev];
        });
        return;
      }
      const { saveAgencyReferralToFirestore } = await import(
        '../services/agencyFirestoreService'
      );
      await saveAgencyReferralToFirestore(updated, user.uid);
      const ownerClient = agencyClients.find((c) => c.id === updated.referrerClientId);
      if (ownerClient) {
        await syncPortalForClient(ownerClient, agencyContracts, agencyInvoices, nextReferrals);
      }
    },
    [user, isAdmin, agencyReferrals, agencyClients, agencyContracts, agencyInvoices, syncPortalForClient]
  );

  const deleteAgencyReferral = useCallback(
    async (referralId: string) => {
      const target = agencyReferrals.find((r) => r.id === referralId);
      if (!target || target.source === 'mock' || !user || !isAdmin) {
        setMockAgencyReferrals((prev) => prev.filter((r) => r.id !== referralId));
        return;
      }
      const { deleteAgencyReferralFromFirestore } = await import(
        '../services/agencyFirestoreService'
      );
      await deleteAgencyReferralFromFirestore(referralId);
    },
    [agencyReferrals, user, isAdmin]
  );

  const findClientPortalInMemory = useCallback(
    (portalToken: string): ClientPortalSnapshot | null => {
      const normalized = portalToken.trim();
      const matched =
        agencyClients.find((c) => c.portalToken === normalized) ||
        mockAgencyClients.find((c) => c.portalToken === normalized);
      if (!matched) return null;
      const allContracts = [...liveAgencyContracts, ...mockAgencyContracts];
      const allInvoices = [...liveAgencyInvoices, ...mockAgencyInvoices];
      const allReferrals = [...liveAgencyReferrals, ...mockAgencyReferrals];
      return buildClientPortalSnapshot(matched, allContracts, allInvoices, allReferrals);
    },
    [
      agencyClients,
      mockAgencyClients,
      liveAgencyContracts,
      mockAgencyContracts,
      liveAgencyInvoices,
      mockAgencyInvoices,
      liveAgencyReferrals,
      mockAgencyReferrals,
    ]
  );

  const applyClientPortalLocalAcceptance = useCallback(
    (portalToken: string, signerName: string) => {
      const nowIso = new Date().toISOString();
      const matched = mockAgencyClients.find((c) => c.portalToken === portalToken);
      if (!matched) return;
      setMockAgencyContracts((prev) =>
        prev.map((ctr) =>
          ctr.clientId === matched.id && ctr.status !== 'cancelled'
            ? {
                ...ctr,
                status: ctr.status === 'completed' ? 'completed' : 'accepted',
                clientAcceptedAt: nowIso,
                clientAcceptedName: signerName,
                updatedAt: nowIso,
              }
            : ctr
        )
      );
    },
    [mockAgencyClients]
  );

  const applyClientPortalLocalUpgradeNote = useCallback(
    (portalToken: string, note: string) => {
      const nowDate = new Date().toISOString().slice(0, 10);
      setMockAgencyClients((prev) =>
        prev.map((cli) =>
          cli.portalToken === portalToken
            ? {
                ...cli,
                upgradeQuota: {
                  ...cli.upgradeQuota,
                  entries: [
                    {
                      id: `uq_cli_${Date.now()}`,
                      date: nowDate,
                      title: note.slice(0, 140),
                      category: 'enhancement',
                      status: 'requested',
                      notes: 'Submitted via Client Portal',
                    },
                    ...cli.upgradeQuota.entries,
                  ],
                },
                updatedAt: new Date().toISOString(),
              }
            : cli
        )
      );
    },
    []
  );

  const applyClientPortalLocalPayment = useCallback(
    (
      portalToken: string,
      payment: {
        invoiceId: string;
        invoiceNumber: string;
        amountVnd: number;
        amountUsd: number;
        rail: PaymentRailUsed;
        referenceId?: string;
        splitMode?: 'full' | 'deposit_50';
      }
    ) => {
      const nowIso = new Date().toISOString();
      const matched = mockAgencyClients.find((c) => c.portalToken === portalToken);
      if (!matched) return;

      setMockAgencyInvoices((prev) =>
        prev.map((inv) => {
          const isMatch =
            inv.id === payment.invoiceId ||
            (inv.clientId === matched.id && inv.invoiceNumber === payment.invoiceNumber);
          if (!isMatch) return inv;

          const nextPaidVnd = Math.min(inv.totalVnd, (inv.paidAmountVnd || 0) + payment.amountVnd);
          const nextPaidUsd = Math.min(
            inv.totalUsd,
            Math.round(((inv.paidAmountUsd || 0) + payment.amountUsd) * 100) / 100
          );
          const fullySettled =
            (inv.totalVnd > 0 && nextPaidVnd >= inv.totalVnd) ||
            (inv.totalUsd > 0 && nextPaidUsd >= inv.totalUsd) ||
            payment.splitMode !== 'deposit_50';

          return {
            ...inv,
            paidAmountVnd: fullySettled ? inv.totalVnd : nextPaidVnd,
            paidAmountUsd: fullySettled ? inv.totalUsd : nextPaidUsd,
            status: fullySettled ? 'paid' : 'deposit_paid',
            paymentRailUsed: payment.rail,
            paymentReference: payment.referenceId || inv.paymentReference,
            paidAt: nowIso,
            updatedAt: nowIso,
          };
        })
      );

      setMockAgencyContracts((prev) =>
        prev.map((ctr) => {
          if (ctr.clientId !== matched.id || ctr.status === 'cancelled') return ctr;
          let markedOne = false;
          const nextMilestones = ctr.milestones.map((m) => {
            if (!m.paid && !markedOne) {
              markedOne = true;
              return { ...m, paid: true };
            }
            return m;
          });
          const allPaid = nextMilestones.length > 0 && nextMilestones.every((m) => m.paid);
          return {
            ...ctr,
            milestones: nextMilestones,
            status: allPaid ? 'completed' : ctr.status === 'draft' || ctr.status === 'sent' ? 'accepted' : ctr.status,
            updatedAt: nowIso,
          };
        })
      );

      setMockAgencyClients((prev) =>
        prev.map((cli) =>
          cli.id === matched.id
            ? {
                ...cli,
                stage: cli.stage === 'expansion' ? 'expansion' : 'purchased',
                updatedAt: nowIso,
              }
            : cli
        )
      );
    },
    [mockAgencyClients]
  );

  const updateMockSubmission = useCallback(
    (
      id: string,
      patch: {
        status?: SubmissionStatus;
        adminNotes?: string;
        deliveredDemoUrl?: string;
        aiTriageSummary?: string;
        workflowMeta?: SubmissionWorkflowMeta;
        studioPack?: StudioMasterPack;
      }
    ) => {
      setMockSubmissions((prev) =>
        prev.map((rec) =>
          rec.id === id
            ? {
                ...rec,
                ...(patch.status !== undefined ? { status: patch.status } : {}),
                ...(patch.adminNotes !== undefined ? { adminNotes: patch.adminNotes } : {}),
                ...(patch.deliveredDemoUrl !== undefined
                  ? { deliveredDemoUrl: patch.deliveredDemoUrl }
                  : {}),
                ...(patch.aiTriageSummary !== undefined
                  ? { aiTriageSummary: patch.aiTriageSummary }
                  : {}),
                ...(patch.workflowMeta !== undefined ? { workflowMeta: patch.workflowMeta } : {}),
                ...(patch.studioPack !== undefined ? { studioPack: patch.studioPack } : {}),
                updatedAt: new Date().toISOString(),
              }
            : rec
        )
      );
    },
    []
  );

  const deleteMockSubmission = useCallback((id: string) => {
    setMockSubmissions((prev) => prev.filter((rec) => rec.id !== id));
  }, []);

  const addMockAiRun = useCallback((run: AiRunRecord) => {
    setMockAiRuns((prev) => [run, ...prev]);
  }, []);

  const deleteMockAiRun = useCallback((id: string) => {
    setMockAiRuns((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const saveMockDemoSite = useCallback((site: DemoSiteRecord) => {
    setMockDemoSites((prev) => {
      const exists = prev.some((d) => d.demoId === site.demoId);
      if (exists) {
        return prev.map((d) => (d.demoId === site.demoId ? site : d));
      }
      return [site, ...prev];
    });
  }, []);

  const deleteMockDemoSite = useCallback((demoId: string) => {
    setMockDemoSites((prev) => prev.filter((d) => d.demoId !== demoId));
  }, []);

  const addMockDemoFeedback = useCallback((feedback: DemoFeedbackRecord) => {
    setMockDemoFeedbacks((prev) => [feedback, ...prev]);
  }, []);

  const deleteMockDemoFeedback = useCallback((id: string) => {
    setMockDemoFeedbacks((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const findDemoSiteInMemory = useCallback(
    (demoId: string) => {
      const normalized = demoId.trim().toLowerCase();
      return demoSites.find((s) => s.demoId.toLowerCase() === normalized);
    },
    [demoSites]
  );

  const resetMockData = useCallback(() => {
    void Promise.all([
      import('../data/mockData'),
      import('../data/agencyDefaults'),
      import('../services/analyticsService'),
    ]).then(([mockMod, agencyMod, analyticsMod]) => {
      setMockSubmissions(mockMod.getMockSubmissions(catalog));
      setMockAiRuns(mockMod.getMockAiRuns(lang));
      setMockDemoSites(mockMod.getMockDemoSites(catalog));
      setMockDemoFeedbacks(mockMod.getMockDemoFeedbacks(catalog));
      const freshAgency = agencyMod.getMockAgencyData();
      setMockAgencyClients(freshAgency.clients);
      setMockAgencyContracts(freshAgency.contracts);
      setMockAgencyInvoices(freshAgency.invoices);
      setMockAgencyReferrals(freshAgency.referrals);
      setMockAnalyticsEvents(analyticsMod.getMockAnalyticsEvents());
      setMockHydrated(true);
    });
  }, [catalog, lang]);

  const buildShareableDemoUrl = useCallback(
    (styleId: DemoStyleId, targetLang?: Language) => {
      const effectiveLang = targetLang || lang;
      const host = window.location.hostname;
      const configuredDomain = adminSettings.securityEdge.productionDomain?.trim() || APP_DOMAIN;
      const base =
        host === configuredDomain || host === `www.${configuredDomain}`
          ? window.location.origin
          : `https://${configuredDomain}`;
      return `${base}/?demo=${encodeURIComponent(styleId)}&lang=${effectiveLang}`;
    },
    [lang, adminSettings.securityEdge.productionDomain]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      lang,
      setLang,
      t: getUiCopy(lang),
      user,
      authReady,
      isAdmin,
      ensureAuthInitialized,
      siteSettings,
      catalog,
      publicPlaybook,
      adminSettings,
      submissions,
      aiRuns,
      demoSites,
      demoFeedbacks,
      agencyCommerce,
      agencyClients,
      agencyContracts,
      agencyInvoices,
      agencyReferrals,
      saveAgencyCommerce,
      saveAgencyClient,
      deleteAgencyClient,
      saveAgencyContract,
      deleteAgencyContract,
      saveAgencyInvoice,
      deleteAgencyInvoice,
      saveAgencyReferral,
      deleteAgencyReferral,
      findClientPortalInMemory,
      applyClientPortalLocalAcceptance,
      applyClientPortalLocalUpgradeNote,
      applyClientPortalLocalPayment,
      liveSubmissionsCount: mergedSubmissions.length,
      analyticsEvents,
      liveAnalyticsCount: cfAnalyticsEvents.length + liveAnalyticsEvents.length,
      isMockModeActive,
      edgeStatus,
      refreshEdgeStatus,
      cloudflareDataMeta,
      refreshFromCloudflare,
      syncAllCurrentDataToCloudflare,
      updateMockSubmission,
      deleteMockSubmission,
      addMockAiRun,
      deleteMockAiRun,
      saveMockDemoSite,
      deleteMockDemoSite,
      addMockDemoFeedback,
      deleteMockDemoFeedback,
      findDemoSiteInMemory,
      resetMockData,
      buildShareableDemoUrl,
    }),
    [
      lang,
      setLang,
      user,
      authReady,
      isAdmin,
      ensureAuthInitialized,
      siteSettings,
      catalog,
      publicPlaybook,
      adminSettings,
      submissions,
      aiRuns,
      demoSites,
      demoFeedbacks,
      agencyCommerce,
      agencyClients,
      agencyContracts,
      agencyInvoices,
      agencyReferrals,
      saveAgencyCommerce,
      saveAgencyClient,
      deleteAgencyClient,
      saveAgencyContract,
      deleteAgencyContract,
      saveAgencyInvoice,
      deleteAgencyInvoice,
      saveAgencyReferral,
      deleteAgencyReferral,
      findClientPortalInMemory,
      applyClientPortalLocalAcceptance,
      applyClientPortalLocalUpgradeNote,
      applyClientPortalLocalPayment,
      mergedSubmissions.length,
      analyticsEvents,
      cfAnalyticsEvents.length,
      liveAnalyticsEvents.length,
      isMockModeActive,
      edgeStatus,
      refreshEdgeStatus,
      cloudflareDataMeta,
      refreshFromCloudflare,
      syncAllCurrentDataToCloudflare,
      updateMockSubmission,
      deleteMockSubmission,
      addMockAiRun,
      deleteMockAiRun,
      saveMockDemoSite,
      deleteMockDemoSite,
      addMockDemoFeedback,
      deleteMockDemoFeedback,
      findDemoSiteInMemory,
      resetMockData,
      buildShareableDemoUrl,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
