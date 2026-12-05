import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  DEFAULT_AGENCY_COMMERCE_CONFIG,
  getMockAgencyData,
} from '../data/agencyDefaults';
import {
  DEFAULT_ADMIN_SETTINGS,
  DEFAULT_CATALOG,
  DEFAULT_PUBLIC_PLAYBOOK,
  DEFAULT_SITE_SETTINGS,
} from '../data/defaultConfig';
import {
  getMockAiRuns,
  getMockDemoFeedbacks,
  getMockDemoSites,
  getMockSubmissions,
} from '../data/mockData';
import { getUiCopy } from '../i18n/translations';
import { auth, isAdminUser } from '../lib/firebase';
import {
  deleteAgencyClientFromFirestore,
  deleteAgencyContractFromFirestore,
  deleteAgencyInvoiceFromFirestore,
  deleteAgencyReferralFromFirestore,
  saveAgencyClientToFirestore,
  saveAgencyCommerceConfigDoc,
  saveAgencyContractToFirestore,
  saveAgencyInvoiceToFirestore,
  saveAgencyReferralToFirestore,
  subscribeAgencyClients,
  subscribeAgencyCommerceConfig,
  subscribeAgencyContracts,
  subscribeAgencyInvoices,
  subscribeAgencyReferrals,
  syncClientPortalSnapshotToFirestore,
} from '../services/agencyFirestoreService';
import { fetchEdgeHealth } from '../services/edgeApiService';
import {
  configureAnalytics,
  getMockAnalyticsEvents,
  loadLocalAnalyticsEvents,
  subscribeAnalyticsEvents,
} from '../services/analyticsService';
import {
  subscribeAdminSettings,
  subscribeAiRuns,
  subscribeDemoFeedback,
  subscribeDemoSites,
  subscribePublicConfig,
  subscribeSubmissions,
} from '../services/firestoreService';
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

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => detectInitialLanguage());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [siteSettings, setSiteSettings] = useState<PublicSiteSettings>(DEFAULT_SITE_SETTINGS);
  const [catalog, setCatalog] = useState<CatalogConfig>(DEFAULT_CATALOG);
  const [publicPlaybook, setPublicPlaybook] = useState<PublicPlaybookConfig>(DEFAULT_PUBLIC_PLAYBOOK);
  const [adminSettings, setAdminSettings] = useState<AdminIntegrationsSettings>(DEFAULT_ADMIN_SETTINGS);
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
  const [mockAnalyticsEvents] = useState<AnalyticsEventRecord[]>(() => getMockAnalyticsEvents());

  const [mockSubmissions, setMockSubmissions] = useState<SubmittedRecord[]>(() =>
    getMockSubmissions(DEFAULT_CATALOG)
  );
  const [mockAiRuns, setMockAiRuns] = useState<AiRunRecord[]>(() =>
    getMockAiRuns(detectInitialLanguage())
  );
  const [mockDemoSites, setMockDemoSites] = useState<DemoSiteRecord[]>(() =>
    getMockDemoSites(DEFAULT_CATALOG)
  );
  const [mockDemoFeedbacks, setMockDemoFeedbacks] = useState<DemoFeedbackRecord[]>(() =>
    getMockDemoFeedbacks(DEFAULT_CATALOG)
  );

  const initialMockAgency = useMemo(() => getMockAgencyData(), []);
  const [mockAgencyClients, setMockAgencyClients] = useState<AgencyClientRecord[]>(
    initialMockAgency.clients
  );
  const [mockAgencyContracts, setMockAgencyContracts] = useState<AgencyContractRecord[]>(
    initialMockAgency.contracts
  );
  const [mockAgencyInvoices, setMockAgencyInvoices] = useState<AgencyInvoiceRecord[]>(
    initialMockAgency.invoices
  );
  const [mockAgencyReferrals, setMockAgencyReferrals] = useState<AgencyReferralRecord[]>(
    initialMockAgency.referrals
  );

  const [edgeStatus, setEdgeStatus] = useState<EdgeRuntimeStatus>(DEFAULT_EDGE_STATUS);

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

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsubPublic = subscribePublicConfig(setSiteSettings, setCatalog, setPublicPlaybook);
    const unsubCommerce = subscribeAgencyCommerceConfig(setAgencyCommerce);
    return () => {
      unsubPublic();
      unsubCommerce();
    };
  }, []);

  useEffect(() => {
    configureAnalytics(siteSettings.analytics);
  }, [siteSettings.analytics]);

  const isAdmin = useMemo(() => isAdminUser(user), [user]);

  useEffect(() => {
    if (!authReady || !isAdmin) {
      setAdminSettings(DEFAULT_ADMIN_SETTINGS);
      setLiveSubmissions([]);
      setLiveAiRuns([]);
      setLiveDemoSites([]);
      setLiveDemoFeedbacks([]);
      setLiveAgencyClients([]);
      setLiveAgencyContracts([]);
      setLiveAgencyInvoices([]);
      setLiveAgencyReferrals([]);
      setLiveAnalyticsEvents([]);
      return;
    }

    const unsubAdminCfg = subscribeAdminSettings(setAdminSettings);
    const unsubSubs = subscribeSubmissions(catalog, setLiveSubmissions);
    const unsubAi = subscribeAiRuns(setLiveAiRuns);
    const unsubDemos = subscribeDemoSites(setLiveDemoSites);
    const unsubFeedback = subscribeDemoFeedback(setLiveDemoFeedbacks);
    const unsubClients = subscribeAgencyClients(setLiveAgencyClients);
    const unsubContracts = subscribeAgencyContracts(setLiveAgencyContracts);
    const unsubInvoices = subscribeAgencyInvoices(setLiveAgencyInvoices);
    const unsubReferrals = subscribeAgencyReferrals(setLiveAgencyReferrals);
    const unsubAnalytics = subscribeAnalyticsEvents(setLiveAnalyticsEvents);

    return () => {
      unsubAdminCfg();
      unsubSubs();
      unsubAi();
      unsubDemos();
      unsubFeedback();
      unsubClients();
      unsubContracts();
      unsubInvoices();
      unsubReferrals();
      unsubAnalytics();
    };
  }, [authReady, isAdmin, catalog]);

  const isMockModeActive = Boolean(adminSettings.securityEdge.enableMockDataFallback);

  const submissions = useMemo<SubmittedRecord[]>(() => {
    if (!isMockModeActive) return liveSubmissions;
    return [...liveSubmissions, ...mockSubmissions];
  }, [isMockModeActive, liveSubmissions, mockSubmissions]);

  const aiRuns = useMemo<AiRunRecord[]>(() => {
    if (!isMockModeActive) return liveAiRuns;
    return [...liveAiRuns, ...mockAiRuns];
  }, [isMockModeActive, liveAiRuns, mockAiRuns]);

  const demoSites = useMemo<DemoSiteRecord[]>(() => {
    if (!isMockModeActive) return liveDemoSites;
    const liveIds = new Set(liveDemoSites.map((d) => d.demoId));
    return [...liveDemoSites, ...mockDemoSites.filter((m) => !liveIds.has(m.demoId))];
  }, [isMockModeActive, liveDemoSites, mockDemoSites]);

  const demoFeedbacks = useMemo<DemoFeedbackRecord[]>(() => {
    if (!isMockModeActive) return liveDemoFeedbacks;
    return [...liveDemoFeedbacks, ...mockDemoFeedbacks];
  }, [isMockModeActive, liveDemoFeedbacks, mockDemoFeedbacks]);

  const agencyClients = useMemo<AgencyClientRecord[]>(() => {
    if (!isMockModeActive) return liveAgencyClients;
    const liveIds = new Set(liveAgencyClients.map((c) => c.id));
    return [...liveAgencyClients, ...mockAgencyClients.filter((m) => !liveIds.has(m.id))];
  }, [isMockModeActive, liveAgencyClients, mockAgencyClients]);

  const agencyContracts = useMemo<AgencyContractRecord[]>(() => {
    if (!isMockModeActive) return liveAgencyContracts;
    const liveIds = new Set(liveAgencyContracts.map((c) => c.id));
    return [...liveAgencyContracts, ...mockAgencyContracts.filter((m) => !liveIds.has(m.id))];
  }, [isMockModeActive, liveAgencyContracts, mockAgencyContracts]);

  const agencyInvoices = useMemo<AgencyInvoiceRecord[]>(() => {
    if (!isMockModeActive) return liveAgencyInvoices;
    const liveIds = new Set(liveAgencyInvoices.map((i) => i.id));
    return [...liveAgencyInvoices, ...mockAgencyInvoices.filter((m) => !liveIds.has(m.id))];
  }, [isMockModeActive, liveAgencyInvoices, mockAgencyInvoices]);

  const agencyReferrals = useMemo<AgencyReferralRecord[]>(() => {
    if (!isMockModeActive) return liveAgencyReferrals;
    const liveIds = new Set(liveAgencyReferrals.map((r) => r.id));
    return [...liveAgencyReferrals, ...mockAgencyReferrals.filter((m) => !liveIds.has(m.id))];
  }, [isMockModeActive, liveAgencyReferrals, mockAgencyReferrals]);

  const analyticsEvents = useMemo<AnalyticsEventRecord[]>(() => {
    const seen = new Set<string>();
    const combined: AnalyticsEventRecord[] = [];
    for (const evt of liveAnalyticsEvents) {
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
  }, [isMockModeActive, liveAnalyticsEvents, mockAnalyticsEvents]);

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
      await syncClientPortalSnapshotToFirestore(snapshot, user.uid);
    },
    [user, isAdmin]
  );

  const saveAgencyCommerce = useCallback(
    async (next: AgencyCommerceConfig) => {
      setAgencyCommerce(next);
      if (user && isAdmin) {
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
    setMockSubmissions(getMockSubmissions(catalog));
    setMockAiRuns(getMockAiRuns(lang));
    setMockDemoSites(getMockDemoSites(catalog));
    setMockDemoFeedbacks(getMockDemoFeedbacks(catalog));
    const freshAgency = getMockAgencyData();
    setMockAgencyClients(freshAgency.clients);
    setMockAgencyContracts(freshAgency.contracts);
    setMockAgencyInvoices(freshAgency.invoices);
    setMockAgencyReferrals(freshAgency.referrals);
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
      liveSubmissionsCount: liveSubmissions.length,
      analyticsEvents,
      liveAnalyticsCount: liveAnalyticsEvents.length,
      isMockModeActive,
      edgeStatus,
      refreshEdgeStatus,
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
      liveSubmissions.length,
      analyticsEvents,
      liveAnalyticsEvents.length,
      isMockModeActive,
      edgeStatus,
      refreshEdgeStatus,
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
