import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Globe,
  KeyRound,
  Layers,
  Loader2,
  MessageCircle,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import {
  AdminIntegrationsSettings,
  CatalogConfig,
  CompletedWebProject,
  DemoFeedbackRecord,
  DemoSiteRecord,
  DomainAdvancedFeature,
  IdeaFormData,
  Language,
  ProjectIdentity,
  SubmittedRecord,
} from '../../types/ideaForm';
import type { RefinementBatch, RefinementProject } from '../../types/refinement';
import {
  provisionCloudflareDemoInfraAtEdge,
  ProvisionCloudflareDemoResponse,
  scrapeCompletedProjectByUrl,
} from '../../services/edgeApiService';
import {
  fetchAdminRefinementOverview,
  saveAdminRefinementProject,
  updateAdminRefinementBatchStatus,
} from '../../services/refinementService';
import {
  buildContextualDemoCredentials,
  buildDemoBlueprintFilename,
  buildProgressiveUpgradeFilename,
  buildRefinementBlueprintFilename,
  CloudflareAddonServiceId,
  CloudflareInfraConfig,
  DEFAULT_GEMINI_UPGRADE_TASK_URL,
  DemoLoginContextMode,
  generateAiStudioCloudflareDemoMd,
  generateAiStudioProgressiveUpgradeMd,
  generateAiStudioQaAuditPrompts,
  generateAiStudioRefinementMd,
  generateCloudflareDeployCommands,
  generateCloudflareInfraInjectionPrompt,
  generateClientZaloDemoMessage,
  generateClientZaloRefinementUpdateMessage,
  generateGeminiDemoAnalysisPrompt,
  generateGithubActionsCloudflareWorkflow,
  INIT_CF_PROJECT_BASH_SCRIPT,
  parseInitCfProjectOutput,
  ProgressiveUpgradeRoundRecord,
  resolveAdaptiveCloudflareStack,
  resolveDemoVsProductionUrls,
  sanitizeCloudflareProjectSlug,
  suggestCloudflareProjectSlug,
  UnifiedClientFeedbackItem,
} from '../../utils/aiStudioDemoBlueprint';
import { normalizeZaloDirectUrl } from '../../utils/packageEstimator';
import { downloadTextFile } from '../../utils/promptGenerator';
import { buildDomainFeaturesFromCatalog } from '../../data/demoFeatureCatalog';
import { AdminFeatureMatrixPanel } from './AdminFeatureMatrixPanel';

export type AiStudioWorkbenchTab =
  | 'blueprint'
  | 'cloudflare'
  | 'qa'
  | 'zalo'
  | 'refine'
  | 'upgrade';

interface AiStudioDemoBlueprintModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: SubmittedRecord;
  displayFormData: IdeaFormData;
  catalog: CatalogConfig;
  adminSettings: AdminIntegrationsSettings;
  lang: Language;
  initialTab?: AiStudioWorkbenchTab;
  identity?: ProjectIdentity | null;
  demoSite?: DemoSiteRecord;
  demoFeedbacks?: DemoFeedbackRecord[];
  domainFeatures?: DomainAdvancedFeature[];
  onChangeDomainFeatures?: (next: DomainAdvancedFeature[]) => void;
  adminReviewFeedback?: string;
  onSyncDemoUrlToWorkflow?: (demoUrl: string) => void;
  onSaveToPortfolioLibrary?: (project: CompletedWebProject) => Promise<void> | void;
  onNotify: (msg: string) => void;
}

const LOCAL_INFRA_CACHE_PREFIX = 'ytuongkh_cf_demo_infra_v1_';
export const UPGRADE_LOOP_STORAGE_PREFIX = 'ytuongkh_upgrade_loop_v1_';

interface SavedLocalInfraState {
  projectSlug?: string;
  d1Id?: string;
  kvId?: string;
  r2Bucket?: string;
  adminToken?: string;
  demoLiveUrl?: string;
  loginMode?: DemoLoginContextMode;
  customPassword?: string;
}

export interface SavedUpgradeLoopState {
  currentRound: number;
  geminiTaskUrl: string;
  focusGoal: string;
  geminiProposalMd: string;
  history: ProgressiveUpgradeRoundRecord[];
}

export function AiStudioDemoBlueprintModal({
  isOpen,
  onClose,
  record,
  displayFormData,
  catalog,
  adminSettings,
  lang,
  initialTab = 'blueprint',
  identity,
  demoSite,
  demoFeedbacks = [],
  domainFeatures = [],
  onChangeDomainFeatures,
  adminReviewFeedback = '',
  onSyncDemoUrlToWorkflow,
  onSaveToPortfolioLibrary,
  onNotify,
}: AiStudioDemoBlueprintModalProps) {
  const isEn = lang === 'en';
  const baseDomain = adminSettings.demoFactory.wildcardBaseDomain || 'duyvo.win';
  const storageKey = `${LOCAL_INFRA_CACHE_PREFIX}${record.requestCode}`;

  const defaultSlug = useMemo(
    () => suggestCloudflareProjectSlug(displayFormData, record.requestCode),
    [displayFormData, record.requestCode]
  );

  const initialUrlMap = useMemo(
    () =>
      resolveDemoVsProductionUrls({
        formData: displayFormData,
        projectSlug: defaultSlug,
        baseDomain,
        explicitDemoUrl: record.deliveredDemoUrl || demoSite?.subdomainUrl,
      }),
    [displayFormData, defaultSlug, baseDomain, record.deliveredDemoUrl, demoSite?.subdomainUrl]
  );

  const [activeTab, setActiveTab] = useState<AiStudioWorkbenchTab>(initialTab);
  const [projectSlug, setProjectSlug] = useState<string>(initialUrlMap.demoSlug);
  const [d1Id, setD1Id] = useState<string>('');
  const [kvId, setKvId] = useState<string>('');
  const [r2Bucket, setR2Bucket] = useState<string>(`${initialUrlMap.demoSlug}-r2`);
  const [adminToken, setAdminToken] = useState<string>('');
  const [demoLiveUrl, setDemoLiveUrl] = useState<string>(initialUrlMap.demoUrl);
  const [loginMode, setLoginMode] = useState<DemoLoginContextMode>('auto');
  const [customPassword, setCustomPassword] = useState<string>('');
  const [includeZeroLlmRule, setIncludeZeroLlmRule] = useState<boolean>(true);
  const [includeQaChecklist, setIncludeQaChecklist] = useState<boolean>(true);
  const [includeGithubActionsWorkflow, setIncludeGithubActionsWorkflow] = useState<boolean>(true);
  const [rawCliPaste, setRawCliPaste] = useState<string>('');
  const [parseFeedback, setParseFeedback] = useState<string | null>(null);
  const [showBashScript, setShowBashScript] = useState<boolean>(false);
  const [provisioningCfInfra, setProvisioningCfInfra] = useState<boolean>(false);
  const [cfProvisionResult, setCfProvisionResult] = useState<ProvisionCloudflareDemoResponse | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // D1 Refinement Hub live sync + Auto-Scan Portfolio + Client Feedback -> .md state
  const [refinementProject, setRefinementProject] = useState<RefinementProject | null>(null);
  const [refinementBatches, setRefinementBatches] = useState<RefinementBatch[]>([]);
  const [loadingRefinement, setLoadingRefinement] = useState(false);
  const [provisioningToken, setProvisioningToken] = useState(false);
  const [scanningPortfolio, setScanningPortfolio] = useState(false);
  const [portfolioPublishMode, setPortfolioPublishMode] = useState<'hidden' | 'published'>('hidden');
  const [lastScannedProject, setLastScannedProject] = useState<CompletedWebProject | null>(null);
  const [manualFeedbackInput, setManualFeedbackInput] = useState('');
  const [manualFeedbackPriority, setManualFeedbackPriority] = useState<'high' | 'medium' | 'low'>('high');
  const [manualFeedbackNotes, setManualFeedbackNotes] = useState<UnifiedClientFeedbackItem[]>([]);
  const [excludedFeedbackIds, setExcludedFeedbackIds] = useState<Record<string, boolean>>({});
  const [adminDirective, setAdminDirective] = useState('');
  const [refinementRound, setRefinementRound] = useState<number>(2);
  const [markingBatchDone, setMarkingBatchDone] = useState(false);
  const [customAddonIds, setCustomAddonIds] = useState<CloudflareAddonServiceId[] | null>(null);
  const [localDomainFeatures, setLocalDomainFeatures] = useState<DomainAdvancedFeature[]>(() =>
    domainFeatures.length > 0
      ? domainFeatures
      : buildDomainFeaturesFromCatalog({
          industry: displayFormData.industry,
          businessSummary: displayFormData.businessSummary,
          websiteType: displayFormData.websiteType,
          visualStyle: displayFormData.visualStyle,
          selectedDemoFeatureIds: displayFormData.selectedDemoFeatureIds,
          lang,
        })
  );

  // Progressive Upgrade Loop (Gemini Audit -> .md -> AI Studio -> Deploy -> Round N+1)
  const upgradeLoopStorageKey = `${UPGRADE_LOOP_STORAGE_PREFIX}${record.requestCode}`;
  const [upgradeRound, setUpgradeRound] = useState<number>(1);
  const [geminiTaskUrl, setGeminiTaskUrl] = useState<string>(DEFAULT_GEMINI_UPGRADE_TASK_URL);
  const [upgradeFocusGoal, setUpgradeFocusGoal] = useState<string>('');
  const [geminiProposalMd, setGeminiProposalMd] = useState<string>('');
  const [upgradeHistory, setUpgradeHistory] = useState<ProgressiveUpgradeRoundRecord[]>([]);
  const [showGeminiPromptPreview, setShowGeminiPromptPreview] = useState<boolean>(false);

  // Reset manual Cloudflare addon overrides & provision result when switching to another client brief
  useEffect(() => {
    setCustomAddonIds(null);
    setCfProvisionResult(null);
  }, [record.requestCode]);

  // Sync local feature matrix whenever parent domainFeatures or record changes
  useEffect(() => {
    if (domainFeatures.length > 0) {
      setLocalDomainFeatures(domainFeatures);
      return;
    }
    setLocalDomainFeatures(
      buildDomainFeaturesFromCatalog({
        industry: displayFormData.industry,
        businessSummary: displayFormData.businessSummary,
        websiteType: displayFormData.websiteType,
        visualStyle: displayFormData.visualStyle,
        selectedDemoFeatureIds: displayFormData.selectedDemoFeatureIds,
        lang,
      })
    );
  }, [
    record.requestCode,
    domainFeatures,
    displayFormData.industry,
    displayFormData.businessSummary,
    displayFormData.websiteType,
    displayFormData.visualStyle,
    displayFormData.selectedDemoFeatureIds,
    lang,
  ]);

  const handleUpdateDomainFeatures = (next: DomainAdvancedFeature[]) => {
    setLocalDomainFeatures(next);
    if (onChangeDomainFeatures) {
      onChangeDomainFeatures(next);
    }
  };

  // Hydrate per-project Progressive Upgrade Loop state
  useEffect(() => {
    if (!isOpen) return;
    try {
      const raw = localStorage.getItem(upgradeLoopStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedUpgradeLoopState>;
        setUpgradeRound(
          typeof parsed.currentRound === 'number' && parsed.currentRound >= 1
            ? Math.floor(parsed.currentRound)
            : 1
        );
        setGeminiTaskUrl(parsed.geminiTaskUrl?.trim() || DEFAULT_GEMINI_UPGRADE_TASK_URL);
        setUpgradeFocusGoal(parsed.focusGoal || '');
        setGeminiProposalMd(parsed.geminiProposalMd || '');
        setUpgradeHistory(Array.isArray(parsed.history) ? parsed.history : []);
        return;
      }
    } catch {
      // Ignore parse errors
    }
    setUpgradeRound(1);
    setGeminiTaskUrl(DEFAULT_GEMINI_UPGRADE_TASK_URL);
    setUpgradeFocusGoal('');
    setGeminiProposalMd('');
    setUpgradeHistory([]);
  }, [isOpen, upgradeLoopStorageKey]);

  // Persist per-project Progressive Upgrade Loop state
  useEffect(() => {
    if (!isOpen) return;
    try {
      const payload: SavedUpgradeLoopState = {
        currentRound: upgradeRound,
        geminiTaskUrl: geminiTaskUrl.trim() || DEFAULT_GEMINI_UPGRADE_TASK_URL,
        focusGoal: upgradeFocusGoal,
        geminiProposalMd,
        history: upgradeHistory,
      };
      localStorage.setItem(upgradeLoopStorageKey, JSON.stringify(payload));
      window.dispatchEvent(new Event('ytuongkh:upgrade-loop-updated'));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    isOpen,
    upgradeLoopStorageKey,
    upgradeRound,
    geminiTaskUrl,
    upgradeFocusGoal,
    geminiProposalMd,
    upgradeHistory,
  ]);

  // Sync active tab when opened directly from a specific Handbook step
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Hydrate per-requestCode local dev infra state (never saved to public Firestore)
  useEffect(() => {
    if (!isOpen) return;
    let loaded: SavedLocalInfraState | null = null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) loaded = JSON.parse(raw) as SavedLocalInfraState;
    } catch {
      loaded = null;
    }

    const nextSlug = loaded?.projectSlug
      ? sanitizeCloudflareProjectSlug(loaded.projectSlug)
      : initialUrlMap.demoSlug;
    const resolvedMap = resolveDemoVsProductionUrls({
      formData: displayFormData,
      projectSlug: nextSlug,
      baseDomain,
      explicitDemoUrl: loaded?.demoLiveUrl || record.deliveredDemoUrl || demoSite?.subdomainUrl,
    });
    setProjectSlug(nextSlug);
    setD1Id(loaded?.d1Id || '');
    setKvId(loaded?.kvId || '');
    setR2Bucket(loaded?.r2Bucket || `${nextSlug}-r2`);
    setAdminToken(loaded?.adminToken || '');
    setDemoLiveUrl(resolvedMap.demoUrl);
    setLoginMode(loaded?.loginMode || 'auto');
    setCustomPassword(loaded?.customPassword || '');
    setParseFeedback(null);
    setRawCliPaste('');
  }, [
    isOpen,
    storageKey,
    initialUrlMap.demoSlug,
    displayFormData,
    record.deliveredDemoUrl,
    demoSite?.subdomainUrl,
    baseDomain,
  ]);

  // Persist local dev workbench edits to localStorage
  useEffect(() => {
    if (!isOpen) return;
    try {
      const payload: SavedLocalInfraState = {
        projectSlug,
        d1Id,
        kvId,
        r2Bucket,
        adminToken,
        demoLiveUrl,
        loginMode,
        customPassword,
      };
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    isOpen,
    storageKey,
    projectSlug,
    d1Id,
    kvId,
    r2Bucket,
    adminToken,
    demoLiveUrl,
    loginMode,
    customPassword,
  ]);

  const cleanSlug = useMemo(() => sanitizeCloudflareProjectSlug(projectSlug), [projectSlug]);
  const urlMap = useMemo(
    () =>
      resolveDemoVsProductionUrls({
        formData: displayFormData,
        projectSlug: cleanSlug,
        baseDomain,
        explicitDemoUrl: demoLiveUrl,
      }),
    [displayFormData, cleanSlug, baseDomain, demoLiveUrl]
  );
  const filename = useMemo(() => buildDemoBlueprintFilename(cleanSlug), [cleanSlug]);
  const brandName = (displayFormData.brandName || displayFormData.fullName || cleanSlug).trim();
  const refinementProjectKey = refinementProject?.projectKey || identity?.demoId || urlMap.demoSlug;

  // Fetch matching D1 Refinement Hub project & client comment batches when modal opens
  const loadRefinementData = async () => {
    setLoadingRefinement(true);
    try {
      const overview = await fetchAdminRefinementOverview();
      const candidateKeys = new Set(
        [
          identity?.demoId,
          urlMap.demoSlug,
          urlMap.baseSlug,
          cleanSlug,
          record.requestCode.toLowerCase(),
        ]
          .filter(Boolean)
          .map((s) => String(s).toLowerCase())
      );

      const matchedProject =
        overview.projects.find((p) => candidateKeys.has(p.projectKey.toLowerCase())) ||
        overview.projects.find((p) =>
          p.title.toLowerCase().includes(record.requestCode.toLowerCase())
        ) ||
        null;

      setRefinementProject(matchedProject);

      const matchedBatches = overview.batches.filter((b) => {
        if (matchedProject && b.projectKey === matchedProject.projectKey) return true;
        return candidateKeys.has(b.projectKey.toLowerCase());
      });
      setRefinementBatches(matchedBatches);
      if (matchedProject && matchedProject.currentRound >= 1) {
        setRefinementRound(Math.max(2, matchedProject.currentRound + 1));
      }
    } catch {
      // Fail-safe when local D1 is not active
    } finally {
      setLoadingRefinement(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    void loadRefinementData();
  }, [isOpen, record.requestCode]);

  const infraConfig: CloudflareInfraConfig = useMemo(
    () => ({
      projectSlug: cleanSlug,
      d1Name: `${cleanSlug}-db`,
      d1Id: d1Id.trim(),
      kvTitle: `${cleanSlug}-kv`,
      kvId: kvId.trim(),
      r2Bucket: r2Bucket.trim() || `${cleanSlug}-r2`,
      adminToken: adminToken.trim(),
      demoLiveUrl: urlMap.demoUrl,
    }),
    [cleanSlug, d1Id, kvId, r2Bucket, adminToken, urlMap.demoUrl]
  );

  const credentials = useMemo(
    () =>
      buildContextualDemoCredentials({
        formData: displayFormData,
        projectSlug: cleanSlug,
        requestCode: record.requestCode,
        mode: loginMode,
        customPassword,
        adminToken: infraConfig.adminToken,
      }),
    [displayFormData, cleanSlug, record.requestCode, loginMode, customPassword, infraConfig.adminToken]
  );

  const hubOrigin =
    typeof window !== 'undefined' && window.location.origin.startsWith('https://')
      ? window.location.origin
      : 'https://ytuongkh.duyvo.win';

  const adaptiveStack = useMemo(
    () =>
      resolveAdaptiveCloudflareStack({
        formData: displayFormData,
        projectSlug: cleanSlug,
        infra: infraConfig,
        domainFeatures: localDomainFeatures,
        baseDomain,
        refinementHub: {
          projectKey: refinementProjectKey,
          widgetToken: refinementProject?.widgetToken || '',
          hubOrigin,
        },
        overrideAddonIds: customAddonIds ?? undefined,
      }),
    [
      displayFormData,
      cleanSlug,
      infraConfig,
      localDomainFeatures,
      baseDomain,
      refinementProjectKey,
      refinementProject?.widgetToken,
      hubOrigin,
      customAddonIds,
    ]
  );

  const handleToggleCloudflareAddon = (addonId: CloudflareAddonServiceId) => {
    const currentEnabledIds = adaptiveStack.activeAddons.map((a) => a.id);
    const exists = currentEnabledIds.includes(addonId);
    const nextIds = exists
      ? currentEnabledIds.filter((id) => id !== addonId)
      : [...currentEnabledIds, addonId];
    setCustomAddonIds(nextIds);
  };

  const markdownBlueprint = useMemo(
    () =>
      generateAiStudioCloudflareDemoMd({
        record,
        formData: displayFormData,
        catalog,
        projectSlug: cleanSlug,
        identity,
        domainFeatures: localDomainFeatures,
        adminNotes: record.adminNotes,
        adminReviewFeedback,
        credentials,
        infra: infraConfig,
        refinementHub: {
          projectKey: refinementProjectKey,
          widgetToken: refinementProject?.widgetToken || '',
          hubOrigin,
        },
        selectedCloudflareAddons: customAddonIds ?? undefined,
        includeZeroLlmRule,
        includeQaChecklist,
        includeGithubActionsWorkflow,
        baseDomain,
      }),
    [
      record,
      displayFormData,
      catalog,
      cleanSlug,
      identity,
      localDomainFeatures,
      adminReviewFeedback,
      credentials,
      infraConfig,
      refinementProjectKey,
      refinementProject?.widgetToken,
      hubOrigin,
      customAddonIds,
      includeZeroLlmRule,
      includeQaChecklist,
      includeGithubActionsWorkflow,
      baseDomain,
    ]
  );

  const githubActionsYaml = useMemo(
    () =>
      generateGithubActionsCloudflareWorkflow({
        projectSlug: cleanSlug,
        d1Name: infraConfig.d1Name,
      }),
    [cleanSlug, infraConfig.d1Name]
  );

  // Unified client feedback feed: D1 Pin-to-Comment + /gop-y + Firestore demoFeedbacks + Admin Zalo notes
  const unifiedFeedbackItems: UnifiedClientFeedbackItem[] = useMemo(() => {
    const items: UnifiedClientFeedbackItem[] = [];

    refinementBatches.forEach((batch) => {
      (batch.items || []).forEach((pin) => {
        items.push({
          id: `d1_${pin.id}`,
          source: 'd1_pin',
          authorName: pin.authorName || displayFormData.fullName || 'Khách hàng',
          category: pin.category || 'ui',
          priority:
            pin.priority === 'high' || pin.priority === 'low' ? pin.priority : 'medium',
          pagePath: pin.pagePath,
          sectionLabel: pin.sectionLabel,
          coordXPct: pin.coordXPct,
          coordYPct: pin.coordYPct,
          viewportType: pin.viewportType,
          comment: pin.comment,
          createdAt: pin.createdAt,
          roundNumber: batch.roundNumber,
        });
      });
    });

    demoFeedbacks.forEach((fb) => {
      if (!fb.message && !fb.actionType) return;
      items.push({
        id: `fs_${fb.id}`,
        source: 'firestore_demo',
        authorName: displayFormData.fullName || 'Khách hàng',
        category: fb.actionType || 'feedback',
        priority: fb.actionType === 'request_revision' ? 'high' : 'medium',
        comment:
          fb.message ||
          `Khách chọn hành động: ${fb.actionType} (${fb.selectedPackage || 'chưa chọn gói'})`,
        createdAt: fb.createdAt,
      });
    });

    manualFeedbackNotes.forEach((m) => items.push(m));
    return items;
  }, [refinementBatches, demoFeedbacks, manualFeedbackNotes, displayFormData.fullName]);

  const activeSelectedFeedbacks = useMemo(
    () => unifiedFeedbackItems.filter((item) => !excludedFeedbackIds[item.id]),
    [unifiedFeedbackItems, excludedFeedbackIds]
  );

  const refinementFilename = useMemo(
    () => buildRefinementBlueprintFilename(cleanSlug, refinementRound),
    [cleanSlug, refinementRound]
  );

  const refinementMarkdown = useMemo(
    () =>
      generateAiStudioRefinementMd({
        record,
        formData: displayFormData,
        projectSlug: cleanSlug,
        demoLiveUrl: urlMap.demoUrl,
        productionUrl: urlMap.productionUrl,
        roundNumber: refinementRound,
        feedbackItems: activeSelectedFeedbacks,
        adminDirective,
      }),
    [
      record,
      displayFormData,
      cleanSlug,
      urlMap.demoUrl,
      urlMap.productionUrl,
      refinementRound,
      activeSelectedFeedbacks,
      adminDirective,
    ]
  );

  const refinementZaloMessage = useMemo(
    () =>
      generateClientZaloRefinementUpdateMessage({
        formData: displayFormData,
        demoLiveUrl: urlMap.demoUrl,
        roundNumber: refinementRound,
        feedbackCount: activeSelectedFeedbacks.length,
        highlightNotes: activeSelectedFeedbacks.map((f) => f.comment.slice(0, 90)),
        lang: record.submittedLanguage || 'vi',
      }),
    [
      displayFormData,
      urlMap.demoUrl,
      refinementRound,
      activeSelectedFeedbacks,
      record.submittedLanguage,
    ]
  );

  const infraInjectionPrompt = useMemo(
    () =>
      generateCloudflareInfraInjectionPrompt({
        infra: infraConfig,
        credentials,
        brandName,
      }),
    [infraConfig, credentials, brandName]
  );

  const deployCliCommands = useMemo(
    () => generateCloudflareDeployCommands({ infra: infraConfig, credentials }),
    [infraConfig, credentials]
  );

  const qaPrompts = useMemo(
    () => generateAiStudioQaAuditPrompts(cleanSlug, brandName),
    [cleanSlug, brandName]
  );

  const zaloMessage = useMemo(
    () =>
      generateClientZaloDemoMessage({
        record,
        formData: displayFormData,
        infra: infraConfig,
        credentials,
        lang: record.submittedLanguage || 'vi',
        ttlDays: adminSettings.demoFactory.demoTtlDays || 7,
      }),
    [record, displayFormData, infraConfig, credentials, adminSettings.demoFactory.demoTtlDays]
  );

  const upgradeFilename = useMemo(
    () => buildProgressiveUpgradeFilename(cleanSlug, upgradeRound),
    [cleanSlug, upgradeRound]
  );

  const geminiAnalysisPrompt = useMemo(
    () =>
      generateGeminiDemoAnalysisPrompt({
        record,
        formData: displayFormData,
        projectSlug: cleanSlug,
        demoLiveUrl: urlMap.demoUrl,
        productionUrl: urlMap.productionUrl,
        roundNumber: upgradeRound,
        stackSummaryLine: adaptiveStack.stackSummaryLine,
        focusGoal: upgradeFocusGoal,
        previousRounds: upgradeHistory,
      }),
    [
      record,
      displayFormData,
      cleanSlug,
      urlMap.demoUrl,
      urlMap.productionUrl,
      upgradeRound,
      adaptiveStack.stackSummaryLine,
      upgradeFocusGoal,
      upgradeHistory,
    ]
  );

  const progressiveUpgradeMarkdown = useMemo(
    () =>
      generateAiStudioProgressiveUpgradeMd({
        record,
        formData: displayFormData,
        projectSlug: cleanSlug,
        demoLiveUrl: urlMap.demoUrl,
        productionUrl: urlMap.productionUrl,
        roundNumber: upgradeRound,
        geminiProposalMd,
        focusGoal: upgradeFocusGoal,
        previousRounds: upgradeHistory,
      }),
    [
      record,
      displayFormData,
      cleanSlug,
      urlMap.demoUrl,
      urlMap.productionUrl,
      upgradeRound,
      geminiProposalMd,
      upgradeFocusGoal,
      upgradeHistory,
    ]
  );

  if (!isOpen) return null;

  const handlePasteGeminiProposal = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        onNotify('Bộ nhớ tạm đang trống — hãy copy đề xuất .md từ Gemini trước.');
        return;
      }
      setGeminiProposalMd(clip);
      onNotify(`Đã dán đề xuất nâng cấp Vòng #${upgradeRound} từ Gemini (${clip.split('\n').length} dòng)!`);
    } catch {
      onNotify('Trình duyệt chặn đọc Clipboard tự động — vui lòng bấm vào ô văn bản và nhấn Ctrl/Cmd + V.');
    }
  };

  const handleCompleteUpgradeRoundAndAdvance = () => {
    const firstMeaningfulLine =
      geminiProposalMd
        .split('\n')
        .map((l) => l.replace(/^[#>*\-\s]+/, '').trim())
        .find((l) => l.length >= 12) ||
      upgradeFocusGoal.trim() ||
      `Hoàn tất nâng cấp Vòng #${upgradeRound} theo phân tích Gemini`;

    const summary =
      firstMeaningfulLine.length > 140
        ? `${firstMeaningfulLine.slice(0, 137)}...`
        : firstMeaningfulLine;

    const completedRecord: ProgressiveUpgradeRoundRecord = {
      roundNumber: upgradeRound,
      demoUrl: urlMap.demoUrl,
      focusGoal: upgradeFocusGoal.trim() || undefined,
      proposalSummary: summary,
      completedAt: new Date().toISOString(),
    };

    const nextRound = upgradeRound + 1;
    setUpgradeHistory((prev) => [
      ...prev.filter((r) => r.roundNumber !== upgradeRound),
      completedRecord,
    ]);
    setUpgradeRound(nextRound);
    setGeminiProposalMd('');
    setUpgradeFocusGoal('');
    onNotify(
      `Đã chốt Deploy Nâng cấp #${upgradeRound}! Hệ thống sẵn sàng cho Vòng Nâng cấp #${nextRound}.`
    );
  };

  const handleProvisionCloudflareDirect = async () => {
    setProvisioningCfInfra(true);
    try {
      const res = await provisionCloudflareDemoInfraAtEdge({
        projectSlug: cleanSlug,
        accountId: adminSettings.securityEdge?.cloudflareAccountId?.trim() || undefined,
        includeQueue: adaptiveStack.needsQueueHandler,
      });
      setCfProvisionResult(res);
      if (res.d1Id) setD1Id(res.d1Id);
      if (res.kvId) setKvId(res.kvId);
      if (res.r2Bucket) setR2Bucket(res.r2Bucket);
      if (res.adminToken && !adminToken.trim()) setAdminToken(res.adminToken);

      if (res.ok) {
        onNotify(
          `Đã khởi tạo thật D1 + KV + R2 cho "${res.projectSlug}" trên Cloudflare và tự điền ID vào file .md!`
        );
      } else if (res.mode === 'missing_credentials') {
        onNotify(
          'Chưa gắn CLOUDFLARE_API_TOKEN trên Server — đã sinh sẵn ADMIN_TOKEN, bạn có thể dùng lệnh init-cf-project.sh ở Bước 02.'
        );
      } else {
        onNotify(res.error || 'Khởi tạo Cloudflare chưa hoàn tất đủ 3 tài nguyên — xem chi tiết bên dưới.');
      }
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối API khởi tạo Cloudflare lúc này.'
      );
    } finally {
      setProvisioningCfInfra(false);
    }
  };

  const handleProvisionRefinementToken = async () => {
    setProvisioningToken(true);
    try {
      const res = await saveAdminRefinementProject({
        projectKey: refinementProjectKey,
        title: `${brandName} (${record.requestCode})`,
        clientName: displayFormData.fullName || brandName,
        clientEmail: displayFormData.email || '',
        demoUrl: urlMap.demoUrl,
        cloudflareWorkerUrl: urlMap.demoUrl,
        aistudioProjectUrl: `https://aistudio.google.com/apps?authuser=${encodeURIComponent(
          adminSettings.demoFactory.aiStudioWorkspaceEmail || 'quocduy240@gmail.com'
        )}`,
      });
      setRefinementProject(res.project);
      onNotify(
        `Đã kích hoạt Token nhận góp ý trực tiếp cho "${res.project.projectKey}" và tự động nhúng vào file .md!`
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối D1 Refinement Hub lúc này — file .md vẫn giữ nguyên bảng demo_feedbacks cục bộ.'
      );
    } finally {
      setProvisioningToken(false);
    }
  };

  const handleScanLiveDemoToLibrary = async () => {
    const targetUrl = urlMap.demoUrl.trim();
    if (!targetUrl.startsWith('https://')) {
      onNotify('Vui lòng nhập đường dẫn Demo Live bắt đầu bằng https:// trước khi quét.');
      return;
    }

    setScanningPortfolio(true);
    try {
      const scraped = await scrapeCompletedProjectByUrl(targetUrl);
      let finalProject: CompletedWebProject;

      if (scraped.ok) {
        finalProject = {
          ...scraped.project,
          id: `demo-${urlMap.baseSlug}-${record.requestCode.toLowerCase().replace(/[^a-z0-9]/g, '').slice(-6)}`,
          url: targetUrl,
          suggestedWebsiteType: displayFormData.websiteType || scraped.project.suggestedWebsiteType,
          status: portfolioPublishMode,
          isDemoProject: true,
          productionUrl: urlMap.productionUrl,
          clientRequestCode: record.requestCode,
          clientName: displayFormData.fullName || brandName,
          title: {
            vi: scraped.project.title.vi || `${brandName} (Bản Demo)`,
            en: scraped.project.title.en || `${brandName} (Live Demo)`,
          },
        };
      } else {
        // Graceful fallback if DNS is still propagating or offline during local dev
        const domainHost = targetUrl.replace(/^https?:\/\//, '').split('/')[0];
        finalProject = {
          id: `demo-${urlMap.baseSlug}-${record.requestCode.toLowerCase().replace(/[^a-z0-9]/g, '').slice(-6)}`,
          url: targetUrl,
          domain: domainHost,
          title: { vi: `${brandName} (Demo)`, en: `${brandName} (Demo)` },
          tagline: {
            vi: `Bản Demo thiết kế riêng cho ${brandName} (${displayFormData.industry || 'Doanh nghiệp'})`,
            en: `Custom interactive demo built for ${brandName}`,
          },
          summary: {
            vi: `Bản Demo Full-Stack Cloudflare triển khai từ hồ sơ ${record.requestCode}. Link trang thật dự kiến: ${urlMap.productionUrl}.`,
            en: `Full-Stack Cloudflare Demo built from brief ${record.requestCode}. Target production: ${urlMap.productionUrl}.`,
          },
          category: { vi: 'Bản Demo Khách hàng', en: 'Client Live Demo' },
          suggestedWebsiteType: displayFormData.websiteType || 'company_profile',
          thumbnailUrl: '/og-cover.jpg',
          themeColor: '#0B192C',
          techBadges: ['Cloudflare Workers', 'D1 + KV + R2', 'Zero-LLM'],
          features: [
            {
              id: 'f-1',
              areaTag: 'Giao diện & UX',
              title: { vi: 'Thiết kế Responsive theo thương hiệu', en: 'Brand-tailored Responsive UI' },
              description: {
                vi: `Tối ưu hiển thị điện thoại 375px và luồng chuyển đổi cho ${brandName}.`,
                en: `Mobile-first 375px layout and conversion flow for ${brandName}.`,
              },
            },
            {
              id: 'f-2',
              areaTag: 'Backend + Góp ý',
              title: { vi: 'Quản trị D1/R2 & Góp ý trực tiếp /gop-y', en: 'D1/R2 Admin & Direct /gop-y Feedback' },
              description: {
                vi: 'Tích hợp sẵn trang quản trị và công cụ ghim comment tinh chỉnh trực tiếp.',
                en: 'Built-in Admin panel and live Pin-to-Comment refinement tool.',
              },
            },
          ],
          embedAllowed: true,
          status: portfolioPublishMode,
          displayOrder: 1,
          scrapedAt: new Date().toISOString(),
          isDemoProject: true,
          productionUrl: urlMap.productionUrl,
          clientRequestCode: record.requestCode,
          clientName: displayFormData.fullName || brandName,
        };
      }

      if (onSaveToPortfolioLibrary) {
        await onSaveToPortfolioLibrary(finalProject);
      }
      if (onSyncDemoUrlToWorkflow) {
        onSyncDemoUrlToWorkflow(targetUrl);
      }
      void saveAdminRefinementProject({
        projectKey: refinementProjectKey,
        title: `${brandName} (${record.requestCode})`,
        clientName: displayFormData.fullName || brandName,
        clientEmail: displayFormData.email || '',
        demoUrl: targetUrl,
        cloudflareWorkerUrl: targetUrl,
      })
        .then((res) => setRefinementProject(res.project))
        .catch(() => {});

      setLastScannedProject(finalProject);
      onNotify(
        scraped.ok
          ? `Đã quét live ${targetUrl} (code thuần 100%) & lưu vào Thư viện Dự án kèm thông tin khách ${brandName}!`
          : `Link chưa phản hồi HTML công khai — đã tự tạo & lưu hồ sơ Demo ${brandName} vào Thư viện Dự án!`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Lỗi khi quét link Demo và lưu vào Thư viện.'
      );
    } finally {
      setScanningPortfolio(false);
    }
  };

  const handleAddManualFeedbackNote = () => {
    const text = manualFeedbackInput.trim();
    if (text.length < 3) return;
    setManualFeedbackNotes((prev) => [
      ...prev,
      {
        id: `adm_${Date.now()}`,
        source: 'admin_note',
        authorName: displayFormData.fullName || 'Khách (qua Zalo)',
        category: 'tinh_chinh',
        priority: manualFeedbackPriority,
        comment: text,
        createdAt: new Date().toISOString(),
      },
    ]);
    setManualFeedbackInput('');
  };

  const handleMarkActiveBatchesApplied = async () => {
    const activeBatches = refinementBatches.filter(
      (b) => b.status === 'collecting' || b.status === 'ready_for_admin' || b.status === 'in_progress'
    );
    if (activeBatches.length === 0) {
      onNotify('Không có đợt góp ý D1 nào đang chờ đánh dấu hoàn tất.');
      return;
    }
    setMarkingBatchDone(true);
    try {
      await Promise.all(
        activeBatches.map((b) =>
          updateAdminRefinementBatchStatus({
            batchId: b.id,
            status: 'resolved',
            notifyWebhook: false,
          })
        )
      );
      await loadRefinementData();
      onNotify(`Đã chốt hoàn tất ${activeBatches.length} đợt góp ý trên D1 — sẵn sàng nhận góp ý đợt mới!`);
    } catch {
      onNotify('Chưa cập nhật được trạng thái đợt góp ý trên D1.');
    } finally {
      setMarkingBatchDone(false);
    }
  };

  const copyText = async (key: string, text: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(successMsg);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2500);
    } catch {
      onNotify(isEn ? 'Clipboard access blocked.' : 'Trình duyệt chặn quyền sao chép.');
    }
  };

  const handleDownloadMd = () => {
    downloadTextFile(markdownBlueprint, filename, 'text/markdown;charset=utf-8');
    onNotify(
      isEn ? `Downloaded ${filename}` : `Đã tải xuống file thiết kế ${filename}`
    );
  };

  const handleParseRawCli = () => {
    if (!rawCliPaste.trim()) {
      setParseFeedback(
        isEn
          ? 'Paste your init-cf-project.sh terminal output or CLOUDFLARE_BLUEPRINT.md first.'
          : 'Hãy dán kết quả từ Terminal (init-cf-project.sh) hoặc nội dung CLOUDFLARE_BLUEPRINT.md vào ô trên.'
      );
      return;
    }
    const parsed = parseInitCfProjectOutput(rawCliPaste);
    if (parsed.matchedFields.length === 0) {
      setParseFeedback(
        isEn
          ? 'No D1_ID / KV_ID / R2_BUCKET / ADMIN_TOKEN detected. Check pasted text.'
          : 'Chưa nhận diện được D1_ID, KV_ID, R2_BUCKET hoặc ADMIN_TOKEN trong đoạn vừa dán.'
      );
      return;
    }
    if (parsed.projectSlug) {
      setProjectSlug(parsed.projectSlug);
      if (!parsed.r2Bucket) setR2Bucket(`${parsed.projectSlug}-r2`);
    }
    if (parsed.d1Id) setD1Id(parsed.d1Id);
    if (parsed.kvId) setKvId(parsed.kvId);
    if (parsed.r2Bucket) setR2Bucket(parsed.r2Bucket);
    if (parsed.adminToken) setAdminToken(parsed.adminToken);
    setParseFeedback(
      isEn
        ? `Auto-extracted: ${parsed.matchedFields.join(', ')}`
        : `Đã tự bóc tách chính xác (100% Regex): ${parsed.matchedFields.join(' · ')}`
    );
    onNotify(
      isEn
        ? `Bound ${parsed.matchedFields.length} Cloudflare resource fields.`
        : `Đã tự động điền ${parsed.matchedFields.length} thông số hạ tầng Cloudflare!`
    );
  };

  const handleSlugChange = (val: string) => {
    setProjectSlug(val);
    const nextClean = sanitizeCloudflareProjectSlug(val);
    setR2Bucket(`${nextClean}-r2`);
    if (demoLiveUrl.includes(`.${baseDomain}`) || !demoLiveUrl.trim()) {
      setDemoLiveUrl(`https://${nextClean}.${baseDomain}`);
    }
  };

  const clientZaloUrl = normalizeZaloDirectUrl(displayFormData.phoneZalo || '');
  const aiStudioWorkspaceUrl = `https://aistudio.google.com/apps?authuser=${encodeURIComponent(
    adminSettings.demoFactory.aiStudioWorkspaceEmail || 'quocduy240@gmail.com'
  )}`;
  const infraReadyCount = [infraConfig.d1Id, infraConfig.kvId, infraConfig.r2Bucket, infraConfig.adminToken].filter(
    Boolean
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/70 p-2 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Build Demo AI Studio Cloudflare Blueprint Workbench"
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-[#0B192C] px-4 py-4 sm:px-6 text-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <FileCode2 className="h-4 w-4 text-[#FCA5A5] shrink-0" aria-hidden="true" />
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#FCA5A5]">
                100% CODE THUẦN · ZERO-LLM · CLOUDFLARE FULL-STACK
              </span>
            </div>
            <h2 className="mt-1 font-display text-base sm:text-lg font-extrabold tracking-tight truncate">
              Build Demo AI Studio .md — {brandName} ({record.requestCode})
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-slate-300 truncate">
              File: <strong className="text-white">{filename}</strong> · CLI:{' '}
              <code className="text-emerald-300">init-cf-project.sh {cleanSlug}</code>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadMd}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#A50D26] transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Download .md' : 'Tải file .md'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Project Slug Strip + 4-Step Parallel Tabs */}
        <div className="border-b border-slate-200 bg-[#F8FAFC] px-4 py-3 sm:px-6 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="cf-project-slug-input"
                className="text-xs font-bold text-[#0B192C] whitespace-nowrap"
              >
                {isEn ? 'Proposed Project Slug:' : 'Tên dự án đề xuất (Slug):'}
              </label>
              <input
                id="cf-project-slug-input"
                type="text"
                value={projectSlug}
                onChange={(e) => handleSlugChange(e.target.value)}
                className="min-h-[36px] w-48 sm:w-56 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    'init-cmd',
                    `init-cf-project.sh ${cleanSlug}`,
                    `Đã chép lệnh: init-cf-project.sh ${cleanSlug}`
                  )
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
              >
                {copiedKey === 'init-cmd' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Terminal className="h-3.5 w-3.5 text-[#C8102E]" />
                )}
                <span>init-cf-project.sh {cleanSlug}</span>
              </button>
            </div>

            <a
              href={aiStudioWorkspaceUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                void copyText(
                  'md-open',
                  markdownBlueprint,
                  `Đã chép trọn bộ ${filename} — dán trực tiếp (Cmd/Ctrl+V) vào Google AI Studio!`
                )
              }
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Copy .md & Open AI Studio' : 'Chép .md & Mở AI Studio'}</span>
            </a>
          </div>

          <nav
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6"
            aria-label="Quy trình Build Demo AI Studio"
          >
            {(
              [
                {
                  id: 'blueprint',
                  num: '01',
                  label: isEn ? 'Blueprint .md' : 'File .md + Góp ý',
                  sub: refinementProject?.widgetToken ? 'Đã gắn Token' : `${markdownBlueprint.split('\n').length} dòng`,
                },
                {
                  id: 'cloudflare',
                  num: '02',
                  label: isEn ? 'Parallel CF Infra' : 'Hạ tầng D1+KV+R2',
                  sub: `${infraReadyCount}/4 thông số`,
                },
                {
                  id: 'qa',
                  num: '03',
                  label: isEn ? '6-Pillar QA Audit' : 'QA 6 Trụ Cột',
                  sub: 'Temp 0.1–0.2',
                },
                {
                  id: 'zalo',
                  num: '04',
                  label: isEn ? 'Scan Live & Zalo' : 'Quét Live & Zalo',
                  sub: lastScannedProject ? 'Đã lưu TV' : 'demo → thật',
                },
                {
                  id: 'refine',
                  num: '05',
                  label: isEn ? 'Feedback → .md' : 'Góp ý → .md Sửa',
                  sub: `${unifiedFeedbackItems.length} góp ý`,
                },
                {
                  id: 'upgrade',
                  num: '06',
                  label: isEn ? 'Upgrade Loop' : 'Vòng Nâng cấp',
                  sub: `Nâng cấp #${upgradeRound}`,
                },
              ] as Array<{ id: AiStudioWorkbenchTab; num: string; label: string; sub: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col rounded-xl border px-3 py-2 text-left transition-all ${
                    active
                      ? 'border-[#0B192C] bg-[#0B192C] text-white'
                      : 'border-slate-200 bg-white text-[#0B192C] hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        active ? 'text-[#FCA5A5]' : 'text-[#C8102E]'
                      }`}
                    >
                      BƯỚC {tab.num}
                    </span>
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        active ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {tab.sub}
                    </span>
                  </div>
                  <span className="mt-0.5 truncate font-display text-xs font-bold">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* TAB 1: FULL BLUEPRINT .MD REVIEW & DOWNLOAD */}
          {activeTab === 'blueprint' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#FAFBFD] px-4 py-3">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#0B192C]">
                    <input
                      type="checkbox"
                      checked={includeZeroLlmRule}
                      onChange={(e) => setIncludeZeroLlmRule(e.target.checked)}
                      className="h-4 w-4 accent-[#C8102E]"
                    />
                    <span>Khóa Rule 100% Code Thuần (Zero-LLM)</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#0B192C]">
                    <input
                      type="checkbox"
                      checked={includeQaChecklist}
                      onChange={(e) => setIncludeQaChecklist(e.target.checked)}
                      className="h-4 w-4 accent-[#C8102E]"
                    />
                    <span>Nhúng Checklist QA 6 Trụ Cột</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#0B192C]">
                    <input
                      type="checkbox"
                      checked={includeGithubActionsWorkflow}
                      onChange={(e) => setIncludeGithubActionsWorkflow(e.target.checked)}
                      className="h-4 w-4 accent-[#C8102E]"
                    />
                    <span>Nhúng GitHub Actions CI/CD</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        'blueprint-md',
                        markdownBlueprint,
                        `Đã sao chép toàn bộ nội dung ${filename}!`
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    {copiedKey === 'blueprint-md' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKey === 'blueprint-md' ? 'Đã sao chép' : 'Sao chép nội dung .md'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMd}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#132845]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Tải {filename}</span>
                  </button>
                </div>
              </div>

              {/* Express 4-Hop Flow Strip: Copy .md -> AI Studio -> GitHub -> Cloudflare -> Demo WebApp */}
              <div className="rounded-xl border border-slate-200 bg-[#0B192C] px-4 py-3 text-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FCA5A5]">
                      LUỒNG TỐC HÀNH 1 LƯỢT
                    </span>
                    <span className="font-semibold text-white">1. Tạo D1+KV+R2 (1-Click)</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span className="font-semibold text-white">2. Copy .md (đủ ID thật)</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span className="font-semibold text-white">3. AI Studio → Push GitHub</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span className="font-semibold text-emerald-300">4. Cloudflare Auto-Deploy</span>
                  </div>
                  <button
                    type="button"
                    disabled={provisioningCfInfra}
                    onClick={() => void handleProvisionCloudflareDirect()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#A50D26] disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {provisioningCfInfra ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Cloud className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {provisioningCfInfra
                        ? 'Đang tạo D1 + KV + R2...'
                        : infraConfig.d1Id && infraConfig.kvId
                          ? 'Đã có ID thật · Kiểm tra lại CF'
                          : 'Tạo ngay D1 + KV + R2 (Thay init-cf-project.sh)'}
                    </span>
                  </button>
                </div>

                {cfProvisionResult && (
                  <div
                    className={`mt-2.5 rounded-lg border px-3 py-2 text-[11px] ${
                      cfProvisionResult.ok
                        ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
                        : 'border-amber-400/40 bg-amber-950/50 text-amber-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                      <span>
                        D1 ({cfProvisionResult.d1Name}):{' '}
                        <strong>
                          {cfProvisionResult.resources.d1.state === 'created'
                            ? 'Tạo mới'
                            : cfProvisionResult.resources.d1.state === 'reused'
                              ? 'Tái dùng'
                              : cfProvisionResult.resources.d1.state}
                        </strong>
                        {cfProvisionResult.d1Id ? ` · ${cfProvisionResult.d1Id.slice(0, 8)}…` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        KV ({cfProvisionResult.kvTitle}):{' '}
                        <strong>
                          {cfProvisionResult.resources.kv.state === 'created'
                            ? 'Tạo mới'
                            : cfProvisionResult.resources.kv.state === 'reused'
                              ? 'Tái dùng'
                              : cfProvisionResult.resources.kv.state}
                        </strong>
                        {cfProvisionResult.kvId ? ` · ${cfProvisionResult.kvId.slice(0, 8)}…` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        R2 ({cfProvisionResult.r2Bucket}):{' '}
                        <strong>
                          {cfProvisionResult.resources.r2.state === 'created'
                            ? 'Tạo mới'
                            : cfProvisionResult.resources.r2.state === 'reused'
                              ? 'Tái dùng'
                              : cfProvisionResult.resources.r2.state}
                        </strong>
                      </span>
                    </div>
                    {cfProvisionResult.error && (
                      <p className="mt-1 text-amber-200">
                        {cfProvisionResult.error}{' '}
                        {cfProvisionResult.hintVi ? `— ${cfProvisionResult.hintVi}` : ''}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Adaptive Cloudflare Services Auto-Selector (Core 4 + Profile-Driven Add-ons) */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Layers className="h-4 w-4 text-[#C8102E] shrink-0" aria-hidden="true" />
                      <h3 className="font-display text-xs sm:text-sm font-bold text-[#0B192C]">
                        Hạ tầng Cloudflare Tự cấu hình theo Hồ sơ Dự án (nhúng sẵn trong <code>wrangler.jsonc</code>)
                      </h3>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      <strong className="text-[#0B192C]">
                        Lõi đang bật ({adaptiveStack.coreServices.length}):
                      </strong>{' '}
                      {adaptiveStack.coreServices.map((c, idx) => (
                        <span key={c.bindingKey}>
                          {idx > 0 ? ' · ' : ''}
                          {c.bindingKey} (<code>{c.resourceName}</code>)
                        </span>
                      ))}
                    </p>
                  </div>
                  {customAddonIds !== null && (
                    <button
                      type="button"
                      onClick={() => setCustomAddonIds(null)}
                      className="text-[11px] font-semibold text-[#C8102E] hover:underline whitespace-nowrap shrink-0"
                    >
                      Khôi phục tự động đề xuất
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {adaptiveStack.addonServices.map((svc) => (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => handleToggleCloudflareAddon(svc.id)}
                      aria-pressed={svc.enabled}
                      className={`flex flex-col rounded-lg border px-3 py-2 text-left transition-colors ${
                        svc.enabled
                          ? 'border-[#0B192C] bg-[#FAFBFD] text-[#0B192C]'
                          : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold truncate">
                          {svc.shortLabel}
                        </span>
                        <span className="flex items-center gap-1 text-[10px] font-mono shrink-0">
                          {svc.recommended && (
                            <span className="font-semibold text-[#C8102E]">Đề xuất</span>
                          )}
                          <span
                            className={`flex h-4 w-4 items-center justify-center rounded border ${
                              svc.enabled
                                ? 'border-[#0B192C] bg-[#0B192C] text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {svc.enabled && <Check className="h-3 w-3" strokeWidth={3} />}
                          </span>
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-600">
                        {svc.reasonVi}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Feature Matrix & Clean Architecture / SQL / Bindings Live Compiler */}
              <AdminFeatureMatrixPanel
                compact
                features={localDomainFeatures}
                onChange={handleUpdateDomainFeatures}
                clientRequestedFeatureIds={displayFormData.selectedDemoFeatureIds}
                industryLabel={displayFormData.industry}
                lang={lang}
              />

              {/* Embedded Comment + /gop-y Feedback & Demo-vs-Production Rule Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold text-[#0B192C]">
                    Đã nhúng cứng: Widget Comment ghim điểm + Trang góp ý <code>/gop-y</code> + Bảng D1 <code>demo_feedbacks</code>
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Link Demo: <code className="font-mono font-semibold text-[#C8102E]">{urlMap.demoUrl}</code> · Link Trang thật:{' '}
                    <code className="font-mono font-semibold text-emerald-700">{urlMap.productionUrl}</code>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={provisioningToken}
                  onClick={() => void handleProvisionRefinementToken()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#FAFBFD] px-3 py-1.5 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {provisioningToken ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <MessageSquarePlus className="h-3.5 w-3.5 text-[#C8102E]" />
                  )}
                  <span>
                    {refinementProject?.widgetToken
                      ? `Đã gắn Token Góp ý (${refinementProject.projectKey})`
                      : 'Kích hoạt Token nhận góp ý trực tiếp'}
                  </span>
                </button>
              </div>

              {/* Contextual Login Preview Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-950">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>
                    Tài khoản Backend Demo nhúng sẵn trong file:{' '}
                    <strong className="font-mono">{credentials.loginIdentifier}</strong> · Mật khẩu:{' '}
                    <strong className="font-mono">{credentials.demoPassword}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('zalo')}
                  className="font-semibold text-emerald-800 underline hover:text-[#0B192C]"
                >
                  Đổi ngữ cảnh Email/SĐT
                </button>
              </div>

              {/* Detailed Markdown Review Frame */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#0B192C]">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-[11px] font-mono text-slate-300">
                  <span>REVIEW: {filename}</span>
                  <span>
                    {markdownBlueprint.length.toLocaleString('vi-VN')} ký tự ·{' '}
                    {markdownBlueprint.split('\n').length} dòng
                  </span>
                </div>
                <pre className="max-h-[46vh] overflow-auto p-4 font-mono text-[11.5px] leading-relaxed text-slate-100 whitespace-pre-wrap">
                  {markdownBlueprint}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 2: CLOUDFLARE INFRASTRUCTURE (1-CLICK API PROVISION + FALLBACK init-cf-project.sh + GITHUB ACTIONS) */}
          {activeTab === 'cloudflare' && (
            <div className="space-y-5">
              {/* Step 2A-Primary: 1-Click Server-Side Cloudflare API Provisioning */}
              <div className="rounded-xl border border-slate-200 bg-[#0B192C] p-4 text-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FCA5A5]">
                      CÁCH NHANH NHẤT · 0 CẦN MỞ TERMINAL
                    </p>
                    <h3 className="mt-0.5 font-display text-sm font-bold text-white">
                      Khởi tạo 1-Click D1 + KV + R2 trực tiếp qua Cloudflare API (Server-Side Token)
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-300">
                      Tự tạo hoặc tái dùng <code>{infraConfig.d1Name}</code>, <code>{infraConfig.kvTitle}</code>,{' '}
                      <code>{infraConfig.r2Bucket}</code> và bơm thẳng ID thật vào <code>wrangler.jsonc</code> trong file <code>.md</code>.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={provisioningCfInfra}
                    onClick={() => void handleProvisionCloudflareDirect()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-bold text-white hover:bg-[#A50D26] disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {provisioningCfInfra ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Cloud className="h-4 w-4" />
                    )}
                    <span>
                      {provisioningCfInfra ? 'Đang khởi tạo trên Cloudflare...' : 'Khởi tạo ngay D1 + KV + R2'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Step 2A-Fallback: Run CLI in parallel */}
              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      PHƯƠNG ÁN DỰ PHÒNG TERMINAL (KHI CHƯA GẮN CLOUDFLARE_API_TOKEN)
                    </p>
                    <h3 className="mt-0.5 font-display text-sm font-bold text-[#0B192C]">
                      Bước 2A · Chạy lệnh khởi tạo D1 + KV + R2 trên Terminal Dev
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBashScript((prev) => !prev)}
                    className="text-xs font-semibold text-[#0B192C] underline hover:text-[#C8102E]"
                  >
                    {showBashScript ? 'Ẩn script init-cf-project.sh' : 'Xem/Tải script init-cf-project.sh'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0B192C] px-3.5 py-2.5 font-mono text-xs text-emerald-300">
                  <code>init-cf-project.sh {cleanSlug}</code>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        'cli-init-2',
                        `init-cf-project.sh ${cleanSlug}`,
                        `Đã chép lệnh init-cf-project.sh ${cleanSlug}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                  >
                    {copiedKey === 'cli-init-2' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>Copy lệnh</span>
                  </button>
                </div>

                {showBashScript && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-600">
                        Lưu thành <code>/usr/local/bin/init-cf-project.sh</code> và chạy{' '}
                        <code>chmod +x /usr/local/bin/init-cf-project.sh</code>:
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            INIT_CF_PROJECT_BASH_SCRIPT,
                            'init-cf-project.sh',
                            'text/x-shellscript;charset=utf-8'
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#C8102E] hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Tải init-cf-project.sh</span>
                      </button>
                    </div>
                    <pre className="max-h-44 overflow-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-200">
                      {INIT_CF_PROJECT_BASH_SCRIPT}
                    </pre>
                  </div>
                )}
              </div>

              {/* Step 2A-CI: Ready-to-copy GitHub Actions Auto-Deploy Workflow */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#0B192C]">
                      CI/CD Tự động: <code>.github/workflows/deploy-cloudflare.yml</code> (đã nhúng sẵn trong file .md)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Mỗi khi Push code lên <code>main</code>, GitHub tự build, migrate D1, nạp Secrets và deploy Cloudflare (đọc từ GitHub Secrets, 0 lộ khóa trong repo).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        'gh-actions-yaml',
                        githubActionsYaml,
                        'Đã sao chép .github/workflows/deploy-cloudflare.yml!'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    {copiedKey === 'gh-actions-yaml' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKey === 'gh-actions-yaml' ? 'Đã chép YAML' : 'Copy Workflow YAML'}</span>
                  </button>
                </div>
                <pre className="max-h-44 overflow-auto rounded-lg bg-[#0B192C] p-3 font-mono text-[11px] leading-relaxed text-slate-200">
                  {githubActionsYaml}
                </pre>
              </div>

              {/* Step 2B: Smart 1-Paste Auto Parser */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#0B192C]">
                      Bước 2B · Dán kết quả Terminal để tự tách D1_ID + KV_ID + R2 + ADMIN_TOKEN
                    </h3>
                    <p className="text-xs text-slate-500">
                      Dán nguyên đoạn log Terminal hoặc nội dung <code>CLOUDFLARE_BLUEPRINT.md</code> — Regex thuần tự bóc tách 100%, không tốn token.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleParseRawCli}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#A50D26]"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>Tự động bóc tách ID</span>
                  </button>
                </div>

                <textarea
                  rows={3}
                  value={rawCliPaste}
                  onChange={(e) => setRawCliPaste(e.target.value)}
                  placeholder='Dán kết quả từ lệnh init-cf-project.sh vào đây (vd: ✅ D1 ID: ... / ✅ KV ID: ... / 🔑 ADMIN_TOKEN: ...)'
                  className="w-full rounded-lg border border-slate-300 bg-[#FAFBFD] p-2.5 font-mono text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
                />

                {parseFeedback && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{parseFeedback}</span>
                  </p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      D1 Database ID ({infraConfig.d1Name})
                    </label>
                    <input
                      type="text"
                      value={d1Id}
                      onChange={(e) => setD1Id(e.target.value)}
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      KV Namespace ID ({infraConfig.kvTitle})
                    </label>
                    <input
                      type="text"
                      value={kvId}
                      onChange={(e) => setKvId(e.target.value)}
                      placeholder="32 ký tự hex..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      R2 Bucket Name
                    </label>
                    <input
                      type="text"
                      value={r2Bucket}
                      onChange={(e) => setR2Bucket(e.target.value)}
                      placeholder={`${cleanSlug}-r2`}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      ADMIN_TOKEN (Chỉ lưu local trình duyệt Dev)
                    </label>
                    <input
                      type="text"
                      value={adminToken}
                      onChange={(e) => setAdminToken(e.target.value)}
                      placeholder="32 ký tự hex từ init-cf-project.sh..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2C: Prompt #2 to paste into AI Studio + Deploy CLI */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B192C]">
                      <Cloud className="h-4 w-4 text-[#C8102E]" />
                      <span>Prompt #2: Dán vào AI Studio để gắn D1 + KV + R2 thật</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          'infra-prompt',
                          infraInjectionPrompt,
                          'Đã chép Prompt #2 — dán tiếp vào phiên AI Studio đang build!'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0B192C] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#132845]"
                    >
                      {copiedKey === 'infra-prompt' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>Copy Prompt #2</span>
                    </button>
                  </div>
                  <pre className="max-h-60 overflow-auto rounded-lg bg-slate-50 border border-slate-200 p-3 font-mono text-[11px] leading-relaxed text-[#0B192C] whitespace-pre-wrap">
                    {infraInjectionPrompt}
                  </pre>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B192C]">
                      <Terminal className="h-4 w-4 text-emerald-700" />
                      <span>Lệnh Deploy & Gắn Secret lên Cloudflare Production</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          'deploy-cli',
                          deployCliCommands,
                          'Đã chép trọn bộ lệnh Deploy & nạp Secret Cloudflare!'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
                    >
                      {copiedKey === 'deploy-cli' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      <span>Copy lệnh Deploy</span>
                    </button>
                  </div>
                  <pre className="max-h-60 overflow-auto rounded-lg bg-[#0B192C] p-3 font-mono text-[11px] leading-relaxed text-emerald-300 whitespace-pre-wrap">
                    {deployCliCommands}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: 6-PILLAR QA AUDIT PROMPTS */}
          {activeTab === 'qa' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-[#0B192C]">
                  <ShieldCheck className="h-4 w-4 text-[#C8102E] shrink-0" />
                  <span>
                    Khuyến nghị đặt <strong>Temperature = 0.1 – 0.2</strong> trên Google AI Studio trước khi chạy 3 lệnh kiểm định bên dưới.
                  </span>
                </div>
              </div>

              {(
                [
                  {
                    key: 'qa-sys',
                    title: '0. System Instructions (Senior QA & Solutions Architect)',
                    text: qaPrompts.systemInstructions,
                  },
                  {
                    key: 'qa-full',
                    title: '1. Lệnh Kiểm tra Toàn diện 6 Trụ Cột (Full Audit + Zero-LLM Check)',
                    text: qaPrompts.fullAuditPrompt,
                  },
                  {
                    key: 'qa-pre',
                    title: '2. Lệnh Kiểm tra Bảo mật & Hiệu năng Trước khi Deploy Production',
                    text: qaPrompts.preReleasePrompt,
                  },
                  {
                    key: 'qa-tc',
                    title: '3. Lệnh Sinh Bảng Test Cases + Script Playwright E2E',
                    text: qaPrompts.testCasesPrompt,
                  },
                ] as const
              ).map((item) => (
                <div
                  key={item.key}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-xs sm:text-sm font-bold text-[#0B192C]">
                      {item.title}
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(item.key, item.text, `Đã chép: ${item.title}`)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                    >
                      {copiedKey === item.key ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedKey === item.key ? 'Đã chép' : 'Sao chép Prompt'}</span>
                    </button>
                  </div>
                  <p className="rounded-lg bg-slate-50 border border-slate-200/80 p-3 text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                    {item.text}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* TAB 4: SCAN LIVE DEMO -> PORTFOLIO LIBRARY & CLIENT ZALO HANDOFF */}
          {activeTab === 'zalo' && (
            <div className="space-y-4">
              {/* Demo vs Production URL Map + 1-Click Auto-Scan to Portfolio Library */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#0B192C]">
                      Tự quét Link Demo Live → Lưu Thư viện Dự án & Gắn Thông tin Khách
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {urlMap.differenceRuleVi}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={portfolioPublishMode}
                      onChange={(e) => setPortfolioPublishMode(e.target.value as 'hidden' | 'published')}
                      aria-label="Chế độ hiển thị trên Thư viện"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B192C]"
                    >
                      <option value="hidden">Lưu Thư viện (Nội bộ Admin)</option>
                      <option value="published">Hiển thị công khai Trang chủ</option>
                    </select>
                    <button
                      type="button"
                      disabled={scanningPortfolio}
                      onClick={() => void handleScanLiveDemoToLibrary()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60 whitespace-nowrap"
                    >
                      {scanningPortfolio ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Globe className="h-3.5 w-3.5 text-emerald-300" />
                      )}
                      <span>
                        {scanningPortfolio
                          ? 'Đang quét URL (code thuần)...'
                          : 'Quét Demo Live & Lưu Thư viện'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Clear side-by-side Demo vs Production Domain Strip */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 rounded-lg border border-slate-200 bg-[#FAFBFD] p-3 text-xs">
                  <div>
                    <p className="text-[11px] font-semibold text-[#C8102E]">
                      LINK DEMO (Có chữ &ldquo;demo&rdquo; đầu)
                    </p>
                    <p className="mt-0.5 font-mono font-bold text-[#0B192C] break-all">
                      {urlMap.demoUrl}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-emerald-700">
                      LINK TRANG THẬT (Sau chốt đơn — bỏ chữ &ldquo;demo&rdquo;)
                    </p>
                    <p className="mt-0.5 font-mono font-bold text-[#0B192C] break-all">
                      {urlMap.productionUrl}
                    </p>
                  </div>
                </div>

                {lastScannedProject && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs text-emerald-900">
                    <span>
                      Đã lưu vào Thư viện Dự án: <strong>{lastScannedProject.title.vi}</strong> · Mã khách:{' '}
                      <code className="font-mono">{lastScannedProject.clientRequestCode}</code> · Trạng thái:{' '}
                      <strong>{lastScannedProject.status === 'published' ? 'Công khai' : 'Nội bộ Admin'}</strong>
                    </span>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#0B192C]">
                    Cấu hình Link Demo Live & Tài khoản Đăng nhập Backend theo ngữ cảnh khách
                  </h3>
                  {onSyncDemoUrlToWorkflow && (
                    <button
                      type="button"
                      onClick={() => {
                        onSyncDemoUrlToWorkflow(infraConfig.demoLiveUrl);
                        onNotify(`Đã đồng bộ Link Demo (${infraConfig.demoLiveUrl}) vào hồ sơ quản trị!`);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8102E] hover:underline"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Lưu Link Demo này vào Hồ sơ</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600">
                      Đường dẫn Demo Live sau khi Deploy Cloudflare
                    </label>
                    <input
                      type="url"
                      value={demoLiveUrl}
                      onChange={(e) => setDemoLiveUrl(e.target.value)}
                      placeholder={urlMap.demoUrl}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      Ngữ cảnh tài khoản đăng nhập
                    </label>
                    <select
                      value={loginMode}
                      onChange={(e) => setLoginMode(e.target.value as DemoLoginContextMode)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C]"
                    >
                      <option value="auto">Tự động (Ưu tiên Email → SĐT)</option>
                      <option value="email">Theo Email khách ({displayFormData.email || 'Trống'})</option>
                      <option value="phone">Theo SĐT/Zalo ({displayFormData.phoneZalo || 'Trống'})</option>
                      <option value="token_only">Chỉ dùng ADMIN_TOKEN</option>
                    </select>
                  </div>
                </div>

                {credentials.modeUsed !== 'token_only' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600">
                        {credentials.loginLabelVi} (Tự lấy từ hồ sơ khách)
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={credentials.loginIdentifier}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 font-mono text-xs font-semibold text-[#0B192C]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600">
                        Mật khẩu trải nghiệm Backend (Tùy chỉnh nếu cần)
                      </label>
                      <input
                        type="text"
                        value={customPassword}
                        onChange={(e) => setCustomPassword(e.target.value)}
                        placeholder={credentials.demoPassword}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#0B192C]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Copy-Paste Zalo Message Box */}
              <div className="rounded-xl border border-emerald-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="h-4 w-4 text-emerald-700" />
                    <h4 className="font-display text-sm font-bold text-[#0B192C]">
                      Tin nhắn Zalo mời khách trải nghiệm Frontend, Backend & Góp ý trực tiếp
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          'zalo-handoff',
                          zaloMessage,
                          'Đã chép trọn bộ tin nhắn Zalo kèm link Demo, tài khoản Backend & hướng dẫn góp ý!'
                        )
                      }
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#A50D26]"
                    >
                      {copiedKey === 'zalo-handoff' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedKey === 'zalo-handoff' ? 'Đã chép tin nhắn!' : 'Sao chép gửi Zalo'}
                      </span>
                    </button>

                    {displayFormData.phoneZalo && (
                      <a
                        href={clientZaloUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          void copyText(
                            'zalo-open',
                            zaloMessage,
                            'Đã chép tin nhắn & mở Zalo khách — chỉ cần Ctrl/Cmd + V để gửi!'
                          )
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#132845]"
                      >
                        <span>Mở Zalo khách</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                <pre className="max-h-72 overflow-auto rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 font-sans text-xs leading-relaxed text-[#0B192C] whitespace-pre-wrap">
                  {zaloMessage}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 5: PROGRESSIVE CLIENT FEEDBACK -> AI STUDIO REFINEMENT .MD */}
          {activeTab === 'refine' && (
            <div className="space-y-4">
              {/* Refinement Hub Connection Banner */}
              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <MessageSquarePlus className="h-4 w-4 text-[#C8102E]" />
                    <span className="font-display font-bold text-[#0B192C]">
                      Luồng Góp ý Khách hàng (Comment ghim điểm + Trang /gop-y) → Xuất .md Tinh chỉnh
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Project Key: <code className="font-mono font-semibold text-[#0B192C]">{refinementProjectKey}</code> ·{' '}
                    {refinementProject?.widgetToken
                      ? 'Đã kích hoạt đồng bộ trực tiếp về Backend'
                      : 'Chưa kích hoạt Token đồng bộ (bấm nút bên phải để kích hoạt & nhúng vào .md)'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={loadingRefinement}
                    onClick={() => void loadRefinementData()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingRefinement ? 'animate-spin' : ''}`} />
                    <span>Tải góp ý mới nhất</span>
                  </button>
                  <button
                    type="button"
                    disabled={provisioningToken}
                    onClick={() => void handleProvisionRefinementToken()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60"
                  >
                    {provisioningToken ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <KeyRound className="h-3.5 w-3.5 text-emerald-300" />
                    )}
                    <span>
                      {refinementProject?.widgetToken ? 'Cập nhật Token Góp ý' : 'Kích hoạt Token Góp ý'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Aggregated Client Feedback List + Quick Add Manual Note */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-xs font-bold text-[#0B192C]">
                      Danh sách Góp ý của khách ({activeSelectedFeedbacks.length}/{unifiedFeedbackItems.length} được chọn)
                    </h4>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-slate-500">Đợt:</span>
                      <input
                        type="number"
                        min={2}
                        max={20}
                        value={refinementRound}
                        onChange={(e) => setRefinementRound(Math.max(2, Number(e.target.value) || 2))}
                        className="w-14 rounded border border-slate-300 px-2 py-0.5 font-mono text-xs font-bold text-[#0B192C]"
                      />
                    </div>
                  </div>

                  {/* Quick-add verbal/Zalo client comment */}
                  <div className="space-y-2 border-b border-slate-200 pb-3">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={manualFeedbackInput}
                        onChange={(e) => setManualFeedbackInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddManualFeedbackNote();
                          }
                        }}
                        placeholder="Thêm nhanh góp ý khách nhắn Zalo / gọi điện..."
                        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-[#0B192C] placeholder:text-slate-400"
                      />
                      <select
                        value={manualFeedbackPriority}
                        onChange={(e) =>
                          setManualFeedbackPriority(e.target.value as 'high' | 'medium' | 'low')
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-[#0B192C]"
                      >
                        <option value="high">Gấp</option>
                        <option value="medium">Cần sửa</option>
                        <option value="low">Gợi ý</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleAddManualFeedbackNote}
                        className="inline-flex items-center justify-center rounded-lg bg-[#0B192C] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#132845]"
                        aria-label="Thêm góp ý"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {unifiedFeedbackItems.length === 0 ? (
                    <p className="py-4 text-xs leading-relaxed text-slate-500">
                      Chưa có comment nào từ bản Demo Live. Khi khách ghim góp ý trực tiếp trên trang Demo (hoặc gửi từ trang <code>/gop-y</code>), danh sách sẽ hiện tức thì ở đây — hoặc bạn nhập nhanh góp ý Zalo ở ô phía trên.
                    </p>
                  ) : (
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 pr-1">
                      {unifiedFeedbackItems.map((item) => {
                        const checked = !excludedFeedbackIds[item.id];
                        return (
                          <label
                            key={item.id}
                            className="flex items-start gap-2.5 py-2.5 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setExcludedFeedbackIds((prev) => ({
                                  ...prev,
                                  [item.id]: checked,
                                }))
                              }
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0B192C]"
                            />
                            <div className="min-w-0 flex-1 text-xs">
                              <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500">
                                <span
                                  className={
                                    item.priority === 'high'
                                      ? 'font-bold text-[#C8102E]'
                                      : 'font-semibold text-[#0B192C]'
                                  }
                                >
                                  {item.priority === 'high' ? 'P0 Gấp' : item.priority === 'medium' ? 'P1 Sửa' : 'P2 Gợi ý'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{item.authorName}</span>
                                {item.pagePath && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <code className="font-mono text-[10px]">{item.pagePath}</code>
                                  </>
                                )}
                              </div>
                              <p className="mt-0.5 text-slate-800 leading-relaxed">{item.comment}</p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200">
                    <label className="block text-[11px] font-bold text-slate-600">
                      Chỉ đạo kỹ thuật bổ sung của Admin (tùy chọn)
                    </label>
                    <textarea
                      rows={2}
                      value={adminDirective}
                      onChange={(e) => setAdminDirective(e.target.value)}
                      placeholder="VD: Giữ nguyên font hiện tại, tăng kích thước nút gọi Zalo trên mobile..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-[#0B192C]"
                    />
                  </div>
                </div>

                {/* Generated Refinement .md + Instant Copy to AI Studio */}
                <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display text-xs sm:text-sm font-bold text-[#0B192C]">
                        File .md Tinh chỉnh cho AI Studio: <code className="font-mono text-[#C8102E]">{refinementFilename}</code>
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Copy dán thẳng vào phiên AI Studio đang build Demo để cập nhật tức thì theo đúng ý khách.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          downloadTextFile(
                            refinementMarkdown,
                            refinementFilename,
                            'text/markdown;charset=utf-8'
                          );
                          onNotify(`Đã tải file ${refinementFilename}!`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Tải .md</span>
                      </button>
                      <a
                        href={aiStudioWorkspaceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          void copyText(
                            'refine-md',
                            refinementMarkdown,
                            `Đã chép ${refinementFilename} & mở AI Studio — chỉ cần dán (Ctrl/Cmd+V) để tinh chỉnh ngay!`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#A50D26]"
                      >
                        {copiedKey === 'refine-md' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>Copy .md & Mở AI Studio</span>
                      </a>
                    </div>
                  </div>

                  <pre className="max-h-64 overflow-auto rounded-lg border border-slate-200 bg-[#FAFBFD] p-3 font-mono text-[11px] leading-relaxed text-[#0B192C] whitespace-pre-wrap">
                    {refinementMarkdown}
                  </pre>

                  {/* Post-Refinement Zalo Notification + Mark D1 Batch Done */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            'zalo-refine-done',
                            refinementZaloMessage,
                            `Đã chép tin nhắn Zalo báo khách hoàn tất tinh chỉnh đợt v${refinementRound}!`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132845]"
                      >
                        {copiedKey === 'zalo-refine-done' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <MessageCircle className="h-3.5 w-3.5" />
                        )}
                        <span>Copy tin Zalo báo đã sửa v{refinementRound}</span>
                      </button>
                      {refinementBatches.some((b) => b.status !== 'resolved') && (
                        <button
                          type="button"
                          disabled={markingBatchDone}
                          onClick={() => void handleMarkActiveBatchesApplied()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                        >
                          {markingBatchDone ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>Đánh dấu đã cập nhật xong</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: PROGRESSIVE UPGRADE LOOP (GEMINI AUDIT -> .MD -> AI STUDIO -> DEPLOY -> REPEAT) */}
          {activeTab === 'upgrade' && (
            <div className="space-y-4">
              {/* Top Loop Banner + Round Counter */}
              <div className="rounded-xl border border-slate-200 bg-[#0B192C] p-4 text-white space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#FCA5A5] shrink-0" />
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#FCA5A5]">
                        VÒNG LẶP NÂNG CẤP DẦN · KAIZEN LOOP
                      </span>
                    </div>
                    <h3 className="font-display text-sm sm:text-base font-extrabold">
                      Nâng cấp #{upgradeRound} — Phân tích Gemini → Xuất .md → AI Studio → Deploy → Lặp lại
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Tiếp bước ngay sau khi bản Demo chạy live: chép Link Demo cho Task Gemini phân tích, dán đề xuất <code>.md</code> vào đây để đóng gói chuẩn Anti-Regression + Cloudflare cho AI Studio nâng cấp, deploy xong chuyển ngay sang <strong>Nâng cấp #{upgradeRound + 1}</strong> để trang web hoàn thiện dần.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white">
                      <span>Vòng nâng cấp #</span>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={upgradeRound}
                        onChange={(e) =>
                          setUpgradeRound(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-12 rounded bg-white px-1.5 py-0.5 text-center font-mono text-xs font-bold text-[#0B192C]"
                      />
                    </label>
                  </div>
                </div>

                {/* 4-Step Visual Loop Flow */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/15 pt-2.5 text-[11px] font-semibold text-slate-200">
                  <span className="text-emerald-300">A. Copy Link Demo → Gemini</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <span>B. Dán Đề xuất .md</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <span>C. Copy .md → AI Studio</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <span>D. Push GitHub / Deploy → Sang Nâng cấp #{upgradeRound + 1}</span>
                </div>
              </div>

              {/* Completed Rounds History Timeline (when >= 1 round done) */}
              {upgradeHistory.length > 0 && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-2">
                  <p className="font-display text-xs font-bold text-emerald-900">
                    Lịch sử tiến hóa đã deploy ({upgradeHistory.length} vòng hoàn tất — tự động gắn ngữ cảnh để Vòng #{upgradeRound} không lặp lại)
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {upgradeHistory.map((item) => (
                      <div
                        key={item.roundNumber}
                        className="rounded-lg border border-emerald-200/80 bg-white px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-emerald-700">
                            Nâng cấp #{item.roundNumber} ✓
                          </span>
                          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                            {new Date(item.completedAt).toLocaleDateString('vi-VN')}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-700 leading-relaxed line-clamp-2">
                          {item.proposalSummary}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* STEP A: Copy Live Demo URL + Prompt & Open Gemini Analysis Task */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="font-display text-xs sm:text-sm font-bold text-[#0B192C]">
                      Bước A · Chép Link Demo Live &amp; Gửi Task Gemini Phân tích (Vòng #{upgradeRound})
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Bấm nút đỏ để tự copy sẵn Link Demo + Prompt phân tích Vòng #{upgradeRound} (kèm lịch sử các vòng trước) và mở thẳng Task Gemini.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          'upgrade-demo-url-only',
                          urlMap.demoUrl,
                          `Đã chép Link Demo: ${urlMap.demoUrl}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                    >
                      {copiedKey === 'upgrade-demo-url-only' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-slate-500" />
                      )}
                      <span>Chỉ Copy Link Demo</span>
                    </button>
                    <a
                      href={geminiTaskUrl.trim() || DEFAULT_GEMINI_UPGRADE_TASK_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        void copyText(
                          'upgrade-gemini-prompt',
                          geminiAnalysisPrompt,
                          `Đã chép Link Demo + Prompt phân tích Nâng cấp #${upgradeRound} & mở Task Gemini — chỉ cần dán (Ctrl/Cmd+V)!`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#A50D26] whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Copy Link + Prompt &amp; Mở Gemini</span>
                    </a>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      Link Demo đang chạy (Live URL gửi Gemini phân tích)
                    </label>
                    <input
                      type="url"
                      value={demoLiveUrl}
                      onChange={(e) => setDemoLiveUrl(e.target.value)}
                      placeholder={`https://demo-${cleanSlug}.${baseDomain}`}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600">
                      Link Task Gemini Phân tích
                    </label>
                    <input
                      type="url"
                      value={geminiTaskUrl}
                      onChange={(e) => setGeminiTaskUrl(e.target.value)}
                      placeholder={DEFAULT_GEMINI_UPGRADE_TASK_URL}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-[#0B192C]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Mục tiêu trọng tâm riêng cho Vòng Nâng cấp #{upgradeRound} (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={upgradeFocusGoal}
                    onChange={(e) => setUpgradeFocusGoal(e.target.value)}
                    placeholder={
                      upgradeRound === 1
                        ? 'VD: Làm sắc nét Hero 5 giây đầu, tối ưu UX đặt lịch Mobile 375px và độ mượt Backend...'
                        : 'VD: Đẩy sâu 7/10 vận hành, tối ưu tốc độ cache KV, SEO OpenGraph và độ tin cậy chốt đơn...'
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-[#0B192C]"
                  />
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowGeminiPromptPreview((prev) => !prev)}
                    className="text-xs font-semibold text-[#0B192C] underline-offset-2 hover:underline"
                  >
                    {showGeminiPromptPreview
                      ? 'Ẩn nội dung Prompt gửi Gemini'
                      : 'Xem trước nội dung Prompt gửi Task Gemini'}
                  </button>
                  {showGeminiPromptPreview && (
                    <pre className="mt-2 max-h-52 overflow-auto rounded-lg border border-slate-200 bg-[#FAFBFD] p-3 font-mono text-[11px] leading-relaxed text-[#0B192C] whitespace-pre-wrap">
                      {geminiAnalysisPrompt}
                    </pre>
                  )}
                </div>
              </div>

              {/* STEP B + STEP C: Paste Gemini .md Proposal -> Hardened AI Studio Upgrade .md */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Step B */}
                <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-xs sm:text-sm font-bold text-[#0B192C]">
                      Bước B · Dán Đề xuất Nâng cấp .md từ Gemini
                    </h4>
                    <button
                      type="button"
                      onClick={() => void handlePasteGeminiProposal()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-[#FAFBFD] px-2.5 py-1 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5 text-[#C8102E]" />
                      <span>Dán từ Clipboard</span>
                    </button>
                  </div>

                  <textarea
                    rows={12}
                    value={geminiProposalMd}
                    onChange={(e) => setGeminiProposalMd(e.target.value)}
                    placeholder={`Dán toàn bộ file .md đề xuất nâng cấp Vòng #${upgradeRound} do Gemini xuất ra vào đây...\n\nHệ thống sẽ tự bọc thêm Luật Anti-Regression, 100% Code Thuần (0-LLM), Clean Architecture và giữ nguyên hạ tầng Cloudflare D1/KV/R2 trước khi gửi AI Studio.`}
                    className="w-full rounded-lg border border-slate-300 bg-[#FAFBFD] p-3 font-mono text-xs leading-relaxed text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
                  />

                  <p className="text-[11px] text-slate-500">
                    {geminiProposalMd.trim()
                      ? `Đã nạp ${geminiProposalMd.trim().split('\n').length} dòng đề xuất từ Gemini — file .md bên phải đã tự cập nhật sẵn sàng gửi AI Studio.`
                      : 'Mẹo: Sau khi Gemini trả lời xong, bấm nút Copy trên Gemini rồi bấm "Dán từ Clipboard" ở trên.'}
                  </p>
                </div>

                {/* Step C + Step D */}
                <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-display text-xs sm:text-sm font-bold text-[#0B192C] truncate">
                        Bước C · File .md cho AI Studio:{' '}
                        <code className="font-mono text-[#C8102E]">{upgradeFilename}</code>
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Đã khóa Anti-Regression + giữ nguyên D1/KV/R2, CI/CD &amp; /gop-y — copy dán 1 phát vào AI Studio.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          downloadTextFile(
                            progressiveUpgradeMarkdown,
                            upgradeFilename,
                            'text/markdown;charset=utf-8'
                          );
                          onNotify(`Đã tải file ${upgradeFilename}!`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Tải .md</span>
                      </button>
                      <a
                        href={aiStudioWorkspaceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          void copyText(
                            'upgrade-aistudio-md',
                            progressiveUpgradeMarkdown,
                            `Đã chép ${upgradeFilename} & mở AI Studio — dán (Ctrl/Cmd+V) để AI Studio nâng cấp Vòng #${upgradeRound}!`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#A50D26]"
                      >
                        {copiedKey === 'upgrade-aistudio-md' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>Copy .md Vòng #{upgradeRound} &amp; Mở AI Studio</span>
                      </a>
                    </div>
                  </div>

                  <pre className="max-h-60 overflow-auto rounded-lg border border-slate-200 bg-[#FAFBFD] p-3 font-mono text-[11px] leading-relaxed text-[#0B192C] whitespace-pre-wrap">
                    {progressiveUpgradeMarkdown}
                  </pre>

                  {/* Step D: Deploy & Advance to Next Upgrade Round */}
                  <div className="rounded-lg border border-slate-200 bg-[#FAFBFD] p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display text-xs font-bold text-[#0B192C]">
                          Bước D · Deploy bản Nâng cấp #{upgradeRound} &amp; Mở tiếp Vòng #{upgradeRound + 1}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Sau khi AI Studio sửa xong → <strong>Push GitHub</strong> (tự deploy Cloudflare) hoặc chạy <code>npm run build &amp;&amp; npx wrangler deploy</code>, bấm chốt vòng bên dưới để lặp tiếp <strong>Nâng cấp #{upgradeRound + 1}</strong>.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCompleteUpgradeRoundAndAdvance}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#132845] whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                        <span>
                          Hoàn tất Deploy Nâng cấp #{upgradeRound} → Sang Vòng #{upgradeRound + 1}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('zalo')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                      >
                        <Globe className="h-3.5 w-3.5 text-slate-500" />
                        <span>Quét lại Demo Live vào Thư viện</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
