import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CalendarPlus,
  Check,
  CheckCircle2,
  Cloud,
  Code2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FolderKanban,
  GitBranch,
  Globe,
  Layers,
  Loader2,
  Lock,
  LockOpen,
  Mail,
  MessageCircle,
  MessageSquare,
  QrCode,
  Rocket,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  XCircle,
  Zap,
} from 'lucide-react';
import { AdminConversionFunnelPanel } from './AdminConversionFunnelPanel';
import { AdminConversionRadarPanel } from './AdminConversionRadarPanel';
import {
  AiStudioDemoBlueprintModal,
  AiStudioWorkbenchTab,
} from './AiStudioDemoBlueprintModal';
import { DemoDeploymentPlaybookPanel } from './DemoDeploymentPlaybookPanel';
import { ProposalPrintModal } from './ProposalPrintModal';
import { upsertAdminDealRoom } from '../../services/dealRoomService';
import { upsertCrmProject } from '../../services/projectCrmService';
import { buildDealRoomUrl } from '../../utils/followUpCadence';
import {
  computeInstantPackageEstimate,
  normalizeZaloDirectUrl,
} from '../../utils/packageEstimator';
import { useAppContext } from '../../context/AppContext';
import {
  buildMockProjectIdentity,
  generateSimulatedAiRun,
  generateSimulatedCustomBlueprint,
  generateSimulatedLeadQualification,
  generateSimulatedRefinedStudioPack,
  generateSimulatedStudioPack,
} from '../../data/mockData';
import {
  buildCustomDemoAtEdge,
  buildStudioMasterPackAtEdge,
  decryptSubmissionPiiBatch,
  deployDemoWorkerToCloudflareAtEdge,
  executeAiAgentAtEdge,
  pushDemoBranchToGitHubAtEdge,
  refineStudioMasterPackAtEdge,
  sendFactoryEmailAtEdge,
} from '../../services/edgeApiService';
import {
  appendEdgeAuditSectionToRpd,
  buildEdgeAuditAdminZipUrl,
  syncCustomerBriefWithEdgeAudit,
} from '../../services/edgeAuditGmailBridge';
import {
  deleteDemoFeedbackFromFirestore,
  deleteSubmissionInFirestore,
  saveAiRunToFirestore,
  saveDemoSiteToFirestore,
  savePublicConfigDoc,
  updateDemoSiteLifecycleInFirestore,
  updateSubmissionWorkflowInFirestore,
} from '../../services/firestoreService';
import { sanitizeCompletedProjectsList } from '../../edge/portfolioScraperEngine';
import {
  buildWorkerEmbedSnippet,
  fetchAdminRefinementOverview,
  saveAdminRefinementProject,
} from '../../services/refinementService';
import type { DemoSketchAdminSummary } from '../../types/demoEngine';
import {
  AiAgentId,
  AiRunRecord,
  CompletedWebProject,
  DemoFeedbackRecord,
  DemoSiteRecord,
  DomainAdvancedFeature,
  IdeaFormData,
  IntakeMode,
  PrdLanguage,
  ProjectIdentity,
  SubmissionStatus,
  SubmissionWorkflowMeta,
  SubmittedRecord,
} from '../../types/ideaForm';
import type { RefinementProject } from '../../types/refinement';
import {
  downloadTextFile,
  generateAIStudioPrompt,
  resolveAiAutomationTaskLabels,
  resolveContactChannelLabel,
  resolveDesignBudgetLabel,
  resolveDomainSummary,
  resolveFeatureLabels,
  resolveMaintenanceBudgetLabel,
  resolvePrimaryGoalLabel,
  resolveTimelineLabel,
  resolveVisualStyleLabel,
  resolveWebsiteTypeLabel,
  slugifyVietnamese,
} from '../../utils/promptGenerator';
import { normalizeSafeHttpUrl } from '../../utils/validation';
import { WebhookMonitorWidget } from './WebhookMonitorWidget';

interface AdminSubmissionsTabProps {
  onNotify: (msg: string) => void;
  onPreviewCustomDemo?: (demoId: string) => void;
  initialSelectedId?: string | null;
  initialStatusFilter?: 'all' | SubmissionStatus | null;
  onOpenInRefinementHub?: (projectKey: string) => void;
  onOpenInProjectCrm?: (projectId: string) => void;
}

const STATUS_STYLES: Record<SubmissionStatus, string> = {
  new: 'text-[#C8102E] font-semibold',
  demo_sent: 'text-blue-700 font-semibold',
  in_progress: 'text-amber-700 font-semibold',
  completed: 'text-emerald-700 font-semibold',
};

export function AdminSubmissionsTab({
  onNotify,
  onPreviewCustomDemo,
  initialSelectedId,
  initialStatusFilter,
  onOpenInRefinementHub,
  onOpenInProjectCrm,
}: AdminSubmissionsTabProps) {
  const {
    lang,
    t,
    user,
    catalog,
    siteSettings,
    adminSettings,
    agencyCommerce,
    submissions,
    aiRuns,
    demoSites,
    demoFeedbacks,
    edgeStatus,
    updateMockSubmission,
    deleteMockSubmission,
    addMockAiRun,
    saveMockDemoSite,
    deleteMockDemoFeedback,
  } = useAppContext();
  const isEn = lang === 'en';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SubmissionStatus>(
    initialStatusFilter || 'all'
  );
  const [intakeModeFilter, setIntakeModeFilter] = useState<'all' | IntakeMode>('all');
  const [intentFilter, setIntentFilter] = useState<'all' | 'genuine_only' | 'hide_noise'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId || null);
  const [prdLang, setPrdLang] = useState<PrdLanguage>(
    adminSettings.defaultPrdLanguage || 'bilingual'
  );

  const [editStatus, setEditStatus] = useState<SubmissionStatus>('new');
  const [editAdminNotes, setEditAdminNotes] = useState('');
  const [editDemoUrl, setEditDemoUrl] = useState('');
  const [savingWorkflow, setSavingWorkflow] = useState(false);
  const [copiedPrd, setCopiedPrd] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [aiStudioBlueprintOpen, setAiStudioBlueprintOpen] = useState(false);
  const [aiStudioBlueprintTab, setAiStudioBlueprintTab] =
    useState<AiStudioWorkbenchTab>('blueprint');
  const openBlueprintAtTab = (tab: AiStudioWorkbenchTab = 'blueprint') => {
    setAiStudioBlueprintTab(tab);
    setAiStudioBlueprintOpen(true);
  };
  const [creatingDealRoom, setCreatingDealRoom] = useState(false);
  const [syncingCrm360, setSyncingCrm360] = useState(false);
  const [radarRefreshTick, setRadarRefreshTick] = useState(0);

  // Demo Factory action states
  const [factoryBusy, setFactoryBusy] = useState<
    null | 'pack' | 'refine' | 'demo' | 'github' | 'cloudflare' | 'email' | 'lifecycle' | 'launchpad'
  >(null);
  const [syncedRefinementMap, setSyncedRefinementMap] = useState<
    Record<string, RefinementProject>
  >({});
  const [refinementPinCountsByKey, setRefinementPinCountsByKey] = useState<Record<string, number>>(
    {}
  );
  const [copiedWorkerSnippet, setCopiedWorkerSnippet] = useState(false);
  const [packTab, setPackTab] = useState<'rationale' | 'spec'>('rationale');
  const [copiedPackTab, setCopiedPackTab] = useState(false);
  const [copiedDemoUrl, setCopiedDemoUrl] = useState(false);
  const [adminReviewFeedback, setAdminReviewFeedback] = useState('');
  const [domainFeaturesDraft, setDomainFeaturesDraft] = useState<DomainAdvancedFeature[]>([]);
  const [pipelineStageText, setPipelineStageText] = useState('');
  const silentAnalyzedIdsRef = useRef<Set<string>>(new Set());

  // AES-256-GCM decrypted contact info keyed by submission ID
  const [decryptedMap, setDecryptedMap] = useState<
    Record<string, { phoneZalo: string; email: string }>
  >({});
  const attemptedDecryptIdsRef = useRef<Set<string>>(new Set());

  // Inline AI Agent runner state
  const [runningAgentId, setRunningAgentId] = useState<AiAgentId | null>(null);
  const [latestInlineRun, setLatestInlineRun] = useState<AiRunRecord | null>(null);
  const [sketchByRequestCode, setSketchByRequestCode] = useState<
    Record<string, DemoSketchAdminSummary>
  >({});

  useEffect(() => {
    setPrdLang(adminSettings.defaultPrdLanguage || 'bilingual');
  }, [adminSettings.defaultPrdLanguage]);

  // Honor external focus triggers from AdminPortal (Ctrl+K or Today's Focus Strip)
  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
    }
  }, [initialStatusFilter]);

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId]);

  // Silently load existing Cloudflare D1 Refinement Projects so we know which briefs are already synced
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void fetchAdminRefinementOverview()
      .then((overview) => {
        if (cancelled) return;
        const map: Record<string, RefinementProject> = {};
        for (const p of overview.projects) {
          map[p.projectKey] = p;
        }
        const pinCounts: Record<string, number> = {};
        for (const b of overview.batches) {
          if (b.status !== 'resolved') {
            const k = b.projectKey.toLowerCase();
            pinCounts[k] = (pinCounts[k] || 0) + (b.itemCount || b.items?.length || 0);
          }
        }
        setSyncedRefinementMap(map);
        setRefinementPinCountsByKey(pinCounts);
      })
      .catch(() => {
        // Ignore if refinement backend unavailable
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Silently load instant Demo Sketch links & view counts from Cloudflare D1 for Admin
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/admin/demo-sketches', {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          items?: DemoSketchAdminSummary[];
        };
        if (cancelled || !data.ok || !Array.isArray(data.items)) return;
        const map: Record<string, DemoSketchAdminSummary> = {};
        for (const item of data.items) {
          if (item.requestCode && !map[item.requestCode]) {
            map[item.requestCode] = item;
          }
        }
        setSketchByRequestCode(map);
      } catch {
        // Ignore if Edge API unavailable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Automatically decrypt AES-256-GCM PII envelopes for verified Admin
  useEffect(() => {
    if (!user) return;
    const pendingItems = submissions
      .filter(
        (rec) =>
          rec.piiEncrypted &&
          rec.encryptedPii &&
          (rec.encryptedPii.phoneZalo || rec.encryptedPii.email) &&
          !attemptedDecryptIdsRef.current.has(rec.id)
      )
      .map((rec) => ({
        id: rec.id,
        phoneZalo: rec.encryptedPii?.phoneZalo,
        email: rec.encryptedPii?.email,
      }));

    if (pendingItems.length === 0) return;

    pendingItems.forEach((item) => attemptedDecryptIdsRef.current.add(item.id));
    let cancelled = false;

    void decryptSubmissionPiiBatch(pendingItems)
      .then((result) => {
        if (cancelled) return;
        if (Object.keys(result).length > 0) {
          setDecryptedMap((prev) => ({ ...prev, ...result }));
        }
      })
      .catch(() => {
        // Keep masked fallback if Edge API is offline
      });

    return () => {
      cancelled = true;
    };
  }, [submissions, user]);

  const resolveDisplayFormData = (rec: SubmittedRecord): IdeaFormData => {
    const dec = decryptedMap[rec.id];
    if (!dec) return rec.formData;
    return {
      ...rec.formData,
      phoneZalo: dec.phoneZalo || rec.formData.phoneZalo,
      email: dec.email || rec.formData.email,
    };
  };

  const findDemoSiteForSubmission = (rec: SubmittedRecord): DemoSiteRecord | undefined => {
    const targetDemoId = rec.workflowMeta?.demoId || rec.workflowMeta?.projectIdentity?.demoId;
    return demoSites.find(
      (s) =>
        (targetDemoId && s.demoId === targetDemoId) ||
        s.requestCode === rec.requestCode ||
        s.submissionId === rec.id
    );
  };

  const findFeedbacksForSubmission = (rec: SubmittedRecord): DemoFeedbackRecord[] => {
    const targetDemoId = rec.workflowMeta?.demoId || rec.workflowMeta?.projectIdentity?.demoId;
    return demoFeedbacks.filter(
      (fb) =>
        (targetDemoId && fb.demoId === targetDemoId) || fb.requestCode === rec.requestCode
    );
  };

  const intakeModeCounts = useMemo(() => {
    const counts = { all: submissions.length, quick: 0, partial: 0, full: 0 };
    for (const rec of submissions) {
      const m: IntakeMode = rec.intakeMode || 'full';
      counts[m] += 1;
    }
    return counts;
  }, [submissions]);

  const intentCounts = useMemo(() => {
    let genuine = 0;
    let noise = 0;
    for (const rec of submissions) {
      if (rec.intentTier === 'P1_URGENT' || rec.intentTier === 'P2_GENUINE') genuine += 1;
      if (rec.intentTier === 'P4_NOISE_TEST') noise += 1;
    }
    return { genuine, noise };
  }, [submissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = submissions.filter((rec) => {
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      const recMode: IntakeMode = rec.intakeMode || 'full';
      if (intakeModeFilter !== 'all' && recMode !== intakeModeFilter) return false;
      if (
        intentFilter === 'genuine_only' &&
        rec.intentTier !== 'P1_URGENT' &&
        rec.intentTier !== 'P2_GENUINE'
      ) {
        return false;
      }
      if (intentFilter === 'hide_noise' && rec.intentTier === 'P4_NOISE_TEST') {
        return false;
      }
      if (!q) return true;
      const dec = decryptedMap[rec.id];
      const phone = dec?.phoneZalo || rec.formData.phoneZalo;
      return (
        rec.requestCode.toLowerCase().includes(q) ||
        rec.formData.fullName.toLowerCase().includes(q) ||
        rec.formData.brandName.toLowerCase().includes(q) ||
        phone.toLowerCase().includes(q) ||
        rec.formData.industry.toLowerCase().includes(q) ||
        (rec.intentSummary || '').toLowerCase().includes(q) ||
        (rec.workflowMeta?.projectIdentity?.demoId || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const scoreA = typeof a.intentScore === 'number' ? a.intentScore : 50;
      const scoreB = typeof b.intentScore === 'number' ? b.intentScore : 50;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return Date.parse(b.submittedAt || '') - Date.parse(a.submittedAt || '');
    });
  }, [submissions, search, statusFilter, intakeModeFilter, intentFilter, decryptedMap]);

  const renderIntentTierBadge = (rec: SubmittedRecord) => {
    if (!rec.intentTier) return null;
    const score = typeof rec.intentScore === 'number' ? rec.intentScore : 50;
    if (rec.intentTier === 'P1_URGENT') {
      return (
        <span
          title={rec.intentSummary || ''}
          className="inline-flex items-center rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-700 whitespace-nowrap"
        >
          P1 · {score}đ
        </span>
      );
    }
    if (rec.intentTier === 'P2_GENUINE') {
      return (
        <span
          title={rec.intentSummary || ''}
          className="inline-flex items-center rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 whitespace-nowrap"
        >
          P2 · {score}đ
        </span>
      );
    }
    if (rec.intentTier === 'P4_NOISE_TEST') {
      return (
        <span
          title={rec.intentSummary || ''}
          className="inline-flex items-center rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 whitespace-nowrap"
        >
          P4 · Noise
        </span>
      );
    }
    return (
      <span
        title={rec.intentSummary || ''}
        className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-700 whitespace-nowrap"
      >
        P3 · {score}đ
      </span>
    );
  };

  const renderIntakeModeBadge = (rec: SubmittedRecord) => {
    const mode: IntakeMode = rec.intakeMode || 'full';
    if (mode === 'quick') {
      return (
        <span className="inline-flex items-center rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-sky-800 whitespace-nowrap">
          {isEn ? 'Quick' : 'Nhanh'}
        </span>
      );
    }
    if (mode === 'partial') {
      const stepLabel = rec.lastStep ? (isEn ? `Step ${rec.lastStep}` : `Bước ${rec.lastStep}`) : '';
      return (
        <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-amber-800 whitespace-nowrap">
          {isEn
            ? `Partial${stepLabel ? ` (${stepLabel})` : ''}`
            : `Dở dang${stepLabel ? ` (${stepLabel})` : ''}`}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-slate-600 whitespace-nowrap">
        {isEn ? 'Full' : 'Đầy đủ'}
      </span>
    );
  };

  const selectedRecord: SubmittedRecord | null = useMemo(() => {
    if (filtered.length === 0) return null;
    const found = filtered.find((r) => r.id === selectedId);
    return found || filtered[0];
  }, [filtered, selectedId]);

  const selectedDisplayFormData: IdeaFormData | null = useMemo(() => {
    if (!selectedRecord) return null;
    return resolveDisplayFormData(selectedRecord);
  }, [selectedRecord, decryptedMap]);

  const selectedDemoSite: DemoSiteRecord | undefined = useMemo(() => {
    if (!selectedRecord) return undefined;
    return findDemoSiteForSubmission(selectedRecord);
  }, [selectedRecord, demoSites]);

  const selectedFeedbacks: DemoFeedbackRecord[] = useMemo(() => {
    if (!selectedRecord) return [];
    return findFeedbacksForSubmission(selectedRecord);
  }, [selectedRecord, demoFeedbacks]);

  const selectedIdentity = useMemo(() => {
    if (!selectedRecord || !selectedDisplayFormData) return null;
    if (selectedRecord.workflowMeta?.projectIdentity) {
      return selectedRecord.workflowMeta.projectIdentity;
    }
    return buildMockProjectIdentity(
      selectedDisplayFormData.brandName || selectedDisplayFormData.fullName,
      selectedDisplayFormData.email,
      selectedDisplayFormData.phoneZalo,
      selectedRecord.requestCode,
      adminSettings.demoFactory.wildcardBaseDomain || 'duyvo.win'
    );
  }, [selectedRecord, selectedDisplayFormData, adminSettings.demoFactory.wildcardBaseDomain]);

  // Quota check: how many submissions with the same contactHash already have a live demo
  const contactDemoUsageCount = useMemo(() => {
    if (!selectedIdentity) return 0;
    const hash = selectedIdentity.contactHash;
    if (!hash) return 0;
    return submissions.filter(
      (s) =>
        s.workflowMeta?.projectIdentity?.contactHash === hash &&
        Boolean(s.workflowMeta?.demoId)
    ).length;
  }, [selectedIdentity, submissions]);

  useEffect(() => {
    if (!selectedRecord) return;
    setEditStatus(selectedRecord.status);
    setEditAdminNotes(selectedRecord.adminNotes || '');
    setEditDemoUrl(selectedRecord.deliveredDemoUrl || '');
    setConfirmDeleteId(null);
    setLatestInlineRun(null);
    setAdminReviewFeedback(selectedRecord.studioPack?.lastAdminFeedback || '');
    setDomainFeaturesDraft(selectedRecord.studioPack?.domainAdvancedFeatures || []);
    setPipelineStageText('');
  }, [selectedRecord?.id]);

  useEffect(() => {
    if (selectedRecord?.studioPack?.domainAdvancedFeatures) {
      setDomainFeaturesDraft(selectedRecord.studioPack.domainAdvancedFeatures);
    }
  }, [selectedRecord?.studioPack?.generatedAt]);

  const selectedRecordAiRuns = useMemo(() => {
    if (!selectedRecord) return [];
    return aiRuns.filter((run) => run.targetRequestCode === selectedRecord.requestCode);
  }, [aiRuns, selectedRecord?.requestCode]);

  const displayedAiRun = latestInlineRun || selectedRecordAiRuns[0] || null;

  const tokenUsageStats = useMemo(() => {
    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const monthKey = now.toISOString().slice(0, 7);
    let daily = 0;
    let monthly = 0;
    for (const run of aiRuns) {
      const iso = run.createdAt || '';
      if (iso.startsWith(todayKey)) daily += run.totalTokens || 0;
      if (iso.startsWith(monthKey)) monthly += run.totalTokens || 0;
    }
    return { daily, monthly };
  }, [aiRuns]);

  const liveMarkdownPrd = useMemo(() => {
    if (!selectedRecord || !selectedDisplayFormData) return '';
    return generateAIStudioPrompt(
      selectedDisplayFormData,
      catalog,
      prdLang,
      selectedRecord.requestCode,
      selectedRecord.uploadedAssetsMeta,
      adminSettings.customConfigs
    );
  }, [selectedRecord, selectedDisplayFormData, catalog, prdLang, adminSettings.customConfigs]);

  const persistSubmissionPatch = async (
    rec: SubmittedRecord,
    patch: {
      status?: SubmissionStatus;
      adminNotes?: string;
      deliveredDemoUrl?: string;
      aiTriageSummary?: string;
      workflowMeta?: SubmissionWorkflowMeta;
      studioPack?: SubmittedRecord['studioPack'];
    }
  ) => {
    if (rec.source === 'mock') {
      updateMockSubmission(rec.id, patch);
      return;
    }
    await updateSubmissionWorkflowInFirestore(rec.id, {
      status: patch.status ?? rec.status,
      adminNotes: patch.adminNotes ?? rec.adminNotes ?? '',
      deliveredDemoUrl: patch.deliveredDemoUrl ?? rec.deliveredDemoUrl ?? '',
      aiTriageSummary: patch.aiTriageSummary,
      workflowMeta: patch.workflowMeta,
      studioPack: patch.studioPack,
    });
  };

  const handleSaveWorkflow = async () => {
    if (!selectedRecord) return;
    setSavingWorkflow(true);
    try {
      await persistSubmissionPatch(selectedRecord, {
        status: editStatus,
        adminNotes: editAdminNotes,
        deliveredDemoUrl: editDemoUrl,
      });
      onNotify(
        selectedRecord.source === 'mock'
          ? isEn
            ? 'Mock submission updated in Sandbox.'
            : 'Đã cập nhật hồ sơ giả lập (Mock Sandbox).'
          : isEn
            ? 'Submission updated.'
            : 'Đã cập nhật trạng thái hồ sơ.'
      );
    } catch {
      onNotify(isEn ? 'Failed to update submission.' : 'Lỗi khi cập nhật hồ sơ.');
    } finally {
      setSavingWorkflow(false);
    }
  };

  // =========================================================================
  // DEMO FACTORY ACTIONS (Silent AI Analysis, Deepening Loop & 1-Click Pipeline)
  // =========================================================================

  const runStudioPackAnalysis = async (
    record: SubmittedRecord,
    displayFormData: IdeaFormData,
    baseIdentity: ProjectIdentity,
    silent = false
  ) => {
    if (!user) return;
    setFactoryBusy('pack');
    try {
      const baseDomain = adminSettings.demoFactory.wildcardBaseDomain || 'duyvo.win';
      const useMockAi =
        adminSettings.securityEdge.simulateAiInMockMode || !edgeStatus.geminiKeyConfigured;

      let identity = baseIdentity;
      let leadQualification = record.workflowMeta?.leadQualification;
      let studioPack = record.studioPack;

      if (useMockAi) {
        await new Promise((resolve) => window.setTimeout(resolve, silent ? 280 : 450));
        identity = buildMockProjectIdentity(
          displayFormData.brandName || displayFormData.fullName,
          displayFormData.email,
          displayFormData.phoneZalo,
          record.requestCode,
          baseDomain
        );
        leadQualification = generateSimulatedLeadQualification(
          displayFormData,
          record.submittedLanguage
        );
        studioPack = generateSimulatedStudioPack({
          formData: displayFormData,
          requestCode: record.requestCode,
          identity,
          leadQualification,
          lang: record.submittedLanguage,
        });
      } else {
        const res = await buildStudioMasterPackAtEdge({
          requestCode: record.requestCode,
          formData: displayFormData,
          lang: record.submittedLanguage,
          baseDomain,
        });
        identity = res.projectIdentity;
        leadQualification = res.leadQualification;
        studioPack = res.studioPack;
      }

      // Synergy Item 5: Merge Section 7 EdgeAudit Technical Diagnosis into RPD Master Spec (covers Sandbox & Live)
      if (studioPack && displayFormData.email) {
        const edgeAudit = await syncCustomerBriefWithEdgeAudit({
          clientGmail: displayFormData.email,
          brandName: displayFormData.brandName,
          existingDomain: displayFormData.existingDomain,
          templateReferenceUrl: displayFormData.templateReferenceUrl,
          timeoutMs: 6500,
        }).catch(() => null);
        if (edgeAudit?.enrichedRpdSectionMarkdown) {
          studioPack = {
            ...studioPack,
            aiStudioMasterSpecMd: appendEdgeAuditSectionToRpd(
              studioPack.aiStudioMasterSpecMd,
              edgeAudit.enrichedRpdSectionMarkdown
            ),
          };
        }
      }

      const existingDemo = findDemoSiteForSubmission(record);
      const nextWorkflow: SubmissionWorkflowMeta = {
        ...record.workflowMeta,
        approvalStage: existingDemo
          ? record.workflowMeta?.approvalStage || 'demo_live'
          : 'pending_approval',
        emailVerified: record.workflowMeta?.emailVerified ?? true,
        projectIdentity: identity,
        leadQualification,
      };

      await persistSubmissionPatch(record, {
        workflowMeta: nextWorkflow,
        studioPack,
        aiTriageSummary: `${leadQualification.score}/100 (Tier ${leadQualification.tier}) · ${leadQualification.reasons[0] || ''}`.slice(
          0,
          280
        ),
      });

      setDomainFeaturesDraft(studioPack.domainAdvancedFeatures || []);

      if (!silent) {
        const meetsAutoThreshold =
          adminSettings.demoFactory.approvalMode === 'auto' &&
          leadQualification.score >= adminSettings.demoFactory.autoBuildMinScore;

        onNotify(
          useMockAi
            ? isEn
              ? `Studio Master RPD, Resource Allocation & Domain Features (${leadQualification.score}/100) generated in Sandbox.`
              : `Đã phân tích phân bổ tài nguyên, tính năng chuyên ngành & bản RPD (${leadQualification.score}/100 · Sandbox).`
            : meetsAutoThreshold
              ? isEn
                ? `Lead qualified (${leadQualification.score}/100) & full RPD saved — ready for Demo Design.`
                : `Hồ sơ đạt chuẩn (${leadQualification.score}/100) — đã lưu RPD & phân bổ tài nguyên.`
              : isEn
                ? `Lead scored (${leadQualification.score}/100) & full RPD Master Pack saved.`
                : `Đã chấm điểm (${leadQualification.score}/100), đề xuất tính năng chuyên ngành & lưu RPD.`
        );
      }
    } catch (err) {
      if (!silent) {
        onNotify(
          err instanceof Error
            ? err.message
            : isEn
              ? 'Unable to build AI Studio Master RPD Pack.'
              : 'Không thể tạo Bộ Quy chuẩn RPD AI Studio.'
        );
      }
    } finally {
      setFactoryBusy(null);
    }
  };

  // Silent background AI analysis & resource allocation when opening a brief without an RPD yet
  useEffect(() => {
    if (!user || !selectedRecord || !selectedDisplayFormData || !selectedIdentity) return;
    if (adminSettings.demoFactory.autoSilentAnalysisOnLoad === false) return;
    if (selectedRecord.studioPack?.aiStudioMasterSpecMd) return;
    if (factoryBusy !== null) return;
    if (silentAnalyzedIdsRef.current.has(selectedRecord.id)) return;

    silentAnalyzedIdsRef.current.add(selectedRecord.id);
    void runStudioPackAnalysis(selectedRecord, selectedDisplayFormData, selectedIdentity, true);
  }, [
    user,
    selectedRecord?.id,
    selectedRecord?.studioPack?.aiStudioMasterSpecMd,
    adminSettings.demoFactory.autoSilentAnalysisOnLoad,
  ]);

  const handleBuildStudioPack = async () => {
    if (!selectedRecord || !selectedDisplayFormData || !selectedIdentity || !user) return;
    await runStudioPackAnalysis(selectedRecord, selectedDisplayFormData, selectedIdentity, false);
  };

  const handleToggleDomainFeature = (featureId: string) => {
    setDomainFeaturesDraft((prev) =>
      prev.map((feat) => (feat.id === featureId ? { ...feat, selected: !feat.selected } : feat))
    );
  };

  const handleRefineStudioPack = async () => {
    if (!selectedRecord || !selectedDisplayFormData || !selectedIdentity || !user) return;
    if (!selectedRecord.studioPack) {
      await handleBuildStudioPack();
      return;
    }

    setFactoryBusy('refine');
    try {
      const baseDomain = adminSettings.demoFactory.wildcardBaseDomain || 'duyvo.win';
      const useMockAi =
        adminSettings.securityEdge.simulateAiInMockMode || !edgeStatus.geminiKeyConfigured;

      const currentFeatures =
        domainFeaturesDraft.length > 0
          ? domainFeaturesDraft
          : selectedRecord.studioPack.domainAdvancedFeatures || [];

      let refinedPack;
      if (useMockAi) {
        await new Promise((resolve) => window.setTimeout(resolve, 480));
        refinedPack = generateSimulatedRefinedStudioPack({
          existingPack: selectedRecord.studioPack,
          adminFeedback: adminReviewFeedback,
          domainAdvancedFeatures: currentFeatures,
          lang: selectedRecord.submittedLanguage,
        });
      } else {
        const res = await refineStudioMasterPackAtEdge({
          requestCode: selectedRecord.requestCode,
          formData: selectedDisplayFormData,
          existingPack: selectedRecord.studioPack,
          adminFeedback: adminReviewFeedback,
          domainAdvancedFeatures: currentFeatures,
          lang: selectedRecord.submittedLanguage,
          baseDomain,
        });
        refinedPack = res.studioPack;
      }

      // Synergy Item 5: Preserve & refresh Section 7 EdgeAudit Technical Diagnosis on every refine
      if (refinedPack && selectedDisplayFormData.email) {
        const edgeAudit = await syncCustomerBriefWithEdgeAudit({
          clientGmail: selectedDisplayFormData.email,
          brandName: selectedDisplayFormData.brandName,
          existingDomain: selectedDisplayFormData.existingDomain,
          templateReferenceUrl: selectedDisplayFormData.templateReferenceUrl,
          timeoutMs: 6500,
        }).catch(() => null);
        if (edgeAudit?.enrichedRpdSectionMarkdown) {
          refinedPack = {
            ...refinedPack,
            aiStudioMasterSpecMd: appendEdgeAuditSectionToRpd(
              refinedPack.aiStudioMasterSpecMd,
              edgeAudit.enrichedRpdSectionMarkdown
            ),
          };
        }
      }

      await persistSubmissionPatch(selectedRecord, {
        studioPack: refinedPack,
      });

      setDomainFeaturesDraft(refinedPack.domainAdvancedFeatures || currentFeatures);
      onNotify(
        isEn
          ? `AI deepened & integrated your review into RPD v${refinedPack.revisionCount || 2}.`
          : `AI đã phân tích sâu và tích hợp ý kiến chỉ đạo vào bản RPD v${refinedPack.revisionCount || 2}.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to deepen RPD specification.'
            : 'Không thể nhờ AI phân tích chuyên sâu thêm.'
      );
    } finally {
      setFactoryBusy(null);
    }
  };

  const handleApproveAndBuildDemo = async () => {
    if (!selectedRecord || !selectedDisplayFormData || !user) return;
    setFactoryBusy('demo');
    setPipelineStageText(
      isEn
        ? '1/3 Generating cross-browser responsive Demo from RPD...'
        : '1/3 Đang khởi tạo bản Demo chuẩn đa thiết bị từ file RPD...'
    );
    try {
      const dfCfg = adminSettings.demoFactory;
      const secCfg = adminSettings.securityEdge;
      const baseDomain = dfCfg.wildcardBaseDomain || 'duyvo.win';
      const useMockAi = secCfg.simulateAiInMockMode || !edgeStatus.geminiKeyConfigured;

      let identity = selectedIdentity!;
      let leadQualification = selectedRecord.workflowMeta?.leadQualification;
      let studioPack = selectedRecord.studioPack;

      if (!leadQualification || !studioPack) {
        leadQualification = generateSimulatedLeadQualification(
          selectedDisplayFormData,
          selectedRecord.submittedLanguage
        );
        studioPack = generateSimulatedStudioPack({
          formData: selectedDisplayFormData,
          requestCode: selectedRecord.requestCode,
          identity,
          leadQualification,
          lang: selectedRecord.submittedLanguage,
        });
      }

      const activeFeatures =
        domainFeaturesDraft.length > 0
          ? domainFeaturesDraft
          : studioPack.domainAdvancedFeatures || [];

      let blueprint;
      let gitBranchUrl = selectedRecord.workflowMeta?.gitBranchUrl || '';
      let gitPushedAt = selectedRecord.workflowMeta?.gitPushedAt;
      let cloudflareDeployment = studioPack.cloudflareDeployment;
      let cfNote = '';

      if (useMockAi) {
        await new Promise((resolve) => window.setTimeout(resolve, 420));
        blueprint = generateSimulatedCustomBlueprint(
          selectedDisplayFormData,
          selectedRecord.submittedLanguage
        );
        if (dfCfg.githubEnabled && dfCfg.githubOwner && dfCfg.githubRepo) {
          setPipelineStageText(
            isEn
              ? '2/3 Syncing RPD + responsive scaffold to GitHub branch (Sandbox)...'
              : '2/3 Đồng bộ RPD & mã nguồn lên nhánh GitHub (Sandbox)...'
          );
          await new Promise((resolve) => window.setTimeout(resolve, 260));
          gitBranchUrl = `https://github.com/${dfCfg.githubOwner}/${dfCfg.githubRepo}/tree/${identity.gitBranchName}`;
          gitPushedAt = new Date().toISOString();
        }
        if (dfCfg.cloudflareAutoDeployEnabled) {
          setPipelineStageText(
            isEn
              ? `3/3 Provisioning Cloudflare Worker ${identity.demoId} & subdomain (Sandbox)...`
              : `3/3 Khởi tạo Cloudflare Worker ${identity.demoId} & gắn subdomain (Sandbox)...`
          );
          await new Promise((resolve) => window.setTimeout(resolve, 260));
          cloudflareDeployment = {
            workerName: identity.demoId,
            subdomainUrl: identity.subdomainUrl,
            customDomainBound: true,
            deployedAt: new Date().toISOString(),
            mode: 'simulated',
            note: isEn
              ? 'Simulated Worker deploy (attach CLOUDFLARE_API_TOKEN for live edge deploy).'
              : 'Mô phỏng triển khai Worker (gắn CLOUDFLARE_API_TOKEN để chạy Cloudflare thật).',
          };
        }
      } else {
        if (dfCfg.githubEnabled) {
          setPipelineStageText(
            isEn
              ? '2/3 Generating Blueprint, syncing GitHub & provisioning Cloudflare Worker...'
              : '2/3 Đang dựng Demo, đẩy nhánh GitHub & triển khai Cloudflare Worker...'
          );
        }
        const res = await buildCustomDemoAtEdge({
          requestCode: selectedRecord.requestCode,
          formData: selectedDisplayFormData,
          lang: selectedRecord.submittedLanguage,
          baseDomain,
          aiStudioMasterSpecMd: studioPack.aiStudioMasterSpecMd,
          superAdminRationaleMd: studioPack.superAdminRationaleMd,
          domainAdvancedFeatures: activeFeatures,
          adminFeedback: adminReviewFeedback,
          githubConfig:
            dfCfg.githubEnabled && dfCfg.githubOwner && dfCfg.githubRepo
              ? {
                  enabled: true,
                  owner: dfCfg.githubOwner,
                  repo: dfCfg.githubRepo,
                  baseBranch: dfCfg.githubBaseBranch || 'main',
                }
              : undefined,
          cloudflareConfig: dfCfg.cloudflareAutoDeployEnabled
            ? {
                enabled: true,
                accountId: secCfg.cloudflareAccountId,
                zoneId: secCfg.cloudflareZoneId,
              }
            : undefined,
        });
        identity = res.projectIdentity;
        blueprint = res.blueprint;
        if (res.githubResult?.ok && res.githubResult.branchUrl) {
          gitBranchUrl = res.githubResult.branchUrl;
          gitPushedAt = new Date().toISOString();
        }
        if (res.cloudflareResult?.ok && res.cloudflareResult.deployment) {
          cloudflareDeployment = res.cloudflareResult.deployment;
        } else if (res.cloudflareResult && !res.cloudflareResult.ok) {
          cfNote = res.cloudflareResult.message;
        }
      }

      const ttlDays = Math.max(1, Math.min(30, dfCfg.demoTtlDays || 7));
      const expiresAt = new Date(Date.now() + ttlDays * 86400 * 1000).toISOString();

      const demoSitePayload: Omit<DemoSiteRecord, 'id' | 'createdAt' | 'source'> = {
        demoId: identity.demoId,
        submissionId: selectedRecord.id,
        requestCode: selectedRecord.requestCode,
        brandName: selectedDisplayFormData.brandName || selectedDisplayFormData.fullName,
        clientEmail: (selectedDisplayFormData.email || '').trim().toLowerCase() || undefined,
        subdomainUrl: identity.subdomainUrl,
        fallbackPreviewUrl: identity.fallbackPreviewUrl,
        gitBranchName: identity.gitBranchName,
        gitBranchUrl,
        status: 'active',
        expiresAt,
        blueprint,
      };

      if (selectedRecord.source === 'mock') {
        saveMockDemoSite({
          ...demoSitePayload,
          id: identity.demoId,
          createdAt: new Date().toISOString(),
          source: 'mock',
        });
      } else {
        await saveDemoSiteToFirestore(demoSitePayload, user.uid);
      }

      const nextWorkflow: SubmissionWorkflowMeta = {
        ...selectedRecord.workflowMeta,
        approvalStage: 'demo_live',
        emailVerified: selectedRecord.workflowMeta?.emailVerified ?? true,
        projectIdentity: identity,
        leadQualification,
        demoId: identity.demoId,
        demoExpiresAt: expiresAt,
        gitBranchUrl: gitBranchUrl || undefined,
        gitPushedAt,
      };

      const updatedPack = {
        ...studioPack,
        domainAdvancedFeatures: activeFeatures,
        lastAdminFeedback: adminReviewFeedback.trim() || studioPack.lastAdminFeedback,
        ...(cloudflareDeployment ? { cloudflareDeployment } : {}),
      };

      await persistSubmissionPatch(selectedRecord, {
        status: 'demo_sent',
        deliveredDemoUrl: identity.subdomainUrl,
        workflowMeta: nextWorkflow,
        studioPack: updatedPack,
      });

      setEditStatus('demo_sent');
      setEditDemoUrl(identity.subdomainUrl);

      // Auto-sync newly created Demo into Cloudflare D1 Refinement Launchpad (fail-safe)
      void saveAdminRefinementProject({
        projectKey: identity.demoId,
        title: `${selectedDisplayFormData.brandName || selectedDisplayFormData.fullName} (${selectedRecord.requestCode})`,
        clientName: selectedDisplayFormData.fullName,
        clientEmail: selectedDisplayFormData.email,
        demoUrl: `${window.location.origin}${identity.fallbackPreviewUrl}`,
        githubRepoUrl: gitBranchUrl || undefined,
        cloudflareWorkerUrl: cloudflareDeployment?.subdomainUrl || identity.subdomainUrl,
        aistudioProjectUrl: `https://aistudio.google.com/apps?authuser=${encodeURIComponent(
          dfCfg.aiStudioWorkspaceEmail || 'quocduy240@gmail.com'
        )}`,
      })
        .then((res) => {
          setSyncedRefinementMap((prev) => ({
            ...prev,
            [res.project.projectKey]: res.project,
          }));
        })
        .catch(() => {
          // Non-blocking auto-sync
        });

      onNotify(
        cfNote
          ? isEn
            ? `Demo published at ${identity.demoId}. Cloudflare note: ${cfNote}`
            : `Đã xuất bản Demo tại ${identity.demoId}. Lưu ý Cloudflare: ${cfNote}`
          : useMockAi
            ? isEn
              ? `Live Responsive Demo published at ${identity.demoId} (${ttlDays}d · Sandbox). Click "Preview Demo" to inspect.`
              : `Đã thiết kế & xuất bản Demo chuẩn đa thiết bị tại ${identity.demoId} (hạn ${ttlDays} ngày · Sandbox).`
            : isEn
              ? `Demo published on ${identity.subdomainUrl} (${ttlDays}d)${cloudflareDeployment?.customDomainBound ? ' + Cloudflare Worker & Subdomain bound' : ''}.`
              : `Đã thiết kế & xuất bản Demo tại ${identity.subdomainUrl}${cloudflareDeployment?.customDomainBound ? ' + đã gắn Cloudflare Worker & Subdomain' : ''}.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to build live client demo.'
            : 'Lỗi khi tạo bản Demo Live cho khách.'
      );
    } finally {
      setFactoryBusy(null);
      setPipelineStageText('');
    }
  };

  const handleDeployCloudflareWorker = async () => {
    if (!selectedRecord || !selectedIdentity || !selectedDemoSite) {
      onNotify(
        isEn
          ? 'Click "Design Demo" first before deploying the dedicated Cloudflare Worker.'
          : 'Hãy bấm "Thiết Kế Demo" trước khi triển khai Cloudflare Worker & Subdomain.'
      );
      return;
    }

    setFactoryBusy('cloudflare');
    try {
      const baseDomain = adminSettings.demoFactory.wildcardBaseDomain || 'duyvo.win';
      const secCfg = adminSettings.securityEdge;
      const useMockCf =
        secCfg.simulateAiInMockMode && !edgeStatus.cloudflareTokenConfigured;

      if (useMockCf) {
        await new Promise((resolve) => window.setTimeout(resolve, 420));
        const simulatedDeploy = {
          workerName: selectedIdentity.demoId,
          subdomainUrl: selectedIdentity.subdomainUrl,
          customDomainBound: true,
          deployedAt: new Date().toISOString(),
          mode: 'simulated' as const,
          note: isEn
            ? 'Sandbox simulation — set CLOUDFLARE_API_TOKEN + real 32-char Account/Zone IDs for live deployment.'
            : 'Mô phỏng Sandbox — gắn CLOUDFLARE_API_TOKEN và Account/Zone ID thật để tạo Worker live trên Cloudflare.',
        };
        if (selectedRecord.studioPack) {
          await persistSubmissionPatch(selectedRecord, {
            studioPack: {
              ...selectedRecord.studioPack,
              cloudflareDeployment: simulatedDeploy,
            },
          });
        }
        onNotify(
          isEn
            ? `Simulated Cloudflare Worker "${selectedIdentity.demoId}" + subdomain ${selectedIdentity.subdomainUrl}.`
            : `Mô phỏng tạo Cloudflare Worker "${selectedIdentity.demoId}" + gắn ${selectedIdentity.subdomainUrl} thành công.`
        );
        return;
      }

      const res = await deployDemoWorkerToCloudflareAtEdge({
        workerName: selectedIdentity.demoId,
        baseDomain,
        requestCode: selectedRecord.requestCode,
        accountId: secCfg.cloudflareAccountId,
        zoneId: secCfg.cloudflareZoneId,
        blueprint: selectedDemoSite.blueprint,
      });

      if (res.ok && res.deployment && selectedRecord.studioPack) {
        await persistSubmissionPatch(selectedRecord, {
          studioPack: {
            ...selectedRecord.studioPack,
            cloudflareDeployment: res.deployment,
          },
        });
      }
      onNotify(res.message);
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Cloudflare Worker deployment failed.'
            : 'Triển khai Cloudflare Worker thất bại.'
      );
    } finally {
      setFactoryBusy(null);
    }
  };

  const handleCopySpecForAiStudio = async () => {
    const specText = selectedRecord?.studioPack?.aiStudioMasterSpecMd;
    if (!specText) return;
    try {
      await navigator.clipboard.writeText(specText);
      onNotify(
        isEn
          ? `Copied full RPD (${selectedIdentity?.demoId}) — paste directly in Google AI Studio (${adminSettings.demoFactory.aiStudioWorkspaceEmail || 'quocduy240@gmail.com'}).`
          : `Đã chép trọn bộ file RPD (${selectedIdentity?.demoId}) — dán trực tiếp vào Google AI Studio (${adminSettings.demoFactory.aiStudioWorkspaceEmail || 'quocduy240@gmail.com'}).`
      );
    } catch {
      // Ignore clipboard failure
    }
  };

  // 1-Click Automated Sync & Handoff to Cloudflare D1 Refinement Launchpad
  const handleSyncToRefinementLaunchpad = async (openAfterSync = true) => {
    if (!selectedRecord || !selectedDisplayFormData || !selectedIdentity) return;
    setFactoryBusy('launchpad');
    try {
      const dfCfg = adminSettings.demoFactory;
      const brandLabel = selectedDisplayFormData.brandName || selectedDisplayFormData.fullName;
      const fallbackUrl = `${window.location.origin}${selectedIdentity.fallbackPreviewUrl}`;
      const workerUrl =
        selectedRecord.studioPack?.cloudflareDeployment?.subdomainUrl ||
        selectedDemoSite?.subdomainUrl ||
        selectedRecord.deliveredDemoUrl ||
        selectedIdentity.subdomainUrl;
      const githubUrl =
        selectedRecord.workflowMeta?.gitBranchUrl || selectedDemoSite?.gitBranchUrl || '';
      const aiStudioUrl = `https://aistudio.google.com/apps?authuser=${encodeURIComponent(
        dfCfg.aiStudioWorkspaceEmail || 'quocduy240@gmail.com'
      )}`;

      const res = await saveAdminRefinementProject({
        projectKey: selectedIdentity.demoId,
        title: `${brandLabel} (${selectedRecord.requestCode})`,
        clientName: selectedDisplayFormData.fullName,
        clientEmail: selectedDisplayFormData.email,
        demoUrl: fallbackUrl,
        githubRepoUrl: githubUrl,
        cloudflareWorkerUrl: workerUrl,
        aistudioProjectUrl: aiStudioUrl,
      });

      setSyncedRefinementMap((prev) => ({
        ...prev,
        [res.project.projectKey]: res.project,
      }));

      if (openAfterSync && onOpenInRefinementHub) {
        onNotify(
          isEn
            ? `Synced "${brandLabel}" to Refinement Launchpad with embed token ready.`
            : `Đã đồng bộ "${brandLabel}" sang Refinement Launchpad kèm mã nhúng góp ý!`
        );
        onOpenInRefinementHub(res.project.projectKey);
      } else {
        const snippet = buildWorkerEmbedSnippet(res.project);
        await navigator.clipboard.writeText(snippet).catch(() => {});
        setCopiedWorkerSnippet(true);
        window.setTimeout(() => setCopiedWorkerSnippet(false), 2800);
        onNotify(
          isEn
            ? 'Synced to Launchpad & copied 1-line Worker feedback script!'
            : 'Đã đồng bộ sang D1 & sao chép sẵn 1 dòng Script nhúng góp ý Worker!'
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not sync project to Refinement Launchpad.'
            : 'Không thể đồng bộ hồ sơ sang Refinement Launchpad.'
      );
    } finally {
      setFactoryBusy(null);
    }
  };

  const handlePushGitHub = async () => {
    if (!selectedRecord || !selectedDisplayFormData || !selectedIdentity) return;
    const dfCfg = adminSettings.demoFactory;
    if (!selectedDemoSite) {
      onNotify(
        isEn
          ? 'Build the Live Demo first before pushing the client branch to GitHub.'
          : 'Hãy bấm "Duyệt & Build Demo Live" trước khi đẩy nhánh sang GitHub.'
      );
      return;
    }

    const owner = dfCfg.githubOwner.trim();
    const repo = dfCfg.githubRepo.trim();
    const baseBranch = dfCfg.githubBaseBranch.trim() || 'main';
    const studioPack =
      selectedRecord.studioPack ||
      generateSimulatedStudioPack({
        formData: selectedDisplayFormData,
        requestCode: selectedRecord.requestCode,
        identity: selectedIdentity,
        leadQualification:
          selectedRecord.workflowMeta?.leadQualification ||
          generateSimulatedLeadQualification(
            selectedDisplayFormData,
            selectedRecord.submittedLanguage
          ),
        lang: selectedRecord.submittedLanguage,
      });

    setFactoryBusy('github');
    try {
      const simulateGit =
        adminSettings.securityEdge.simulateAiInMockMode &&
        (!edgeStatus.githubTokenConfigured || !owner || !repo);

      if (simulateGit) {
        await new Promise((resolve) => window.setTimeout(resolve, 400));
        const mockBranchUrl = `https://github.com/${owner || 'duyvo-studio'}/${repo || 'client-demos'}/tree/${selectedIdentity.gitBranchName}`;
        const pushedIso = new Date().toISOString();

        if (selectedRecord.source === 'mock') {
          saveMockDemoSite({ ...selectedDemoSite, gitBranchUrl: mockBranchUrl });
        } else {
          await updateDemoSiteLifecycleInFirestore(selectedDemoSite.demoId, {
            status: selectedDemoSite.status,
            expiresAt: selectedDemoSite.expiresAt,
            gitBranchUrl: mockBranchUrl,
          });
        }
        await persistSubmissionPatch(selectedRecord, {
          workflowMeta: {
            ...selectedRecord.workflowMeta,
            approvalStage: selectedRecord.workflowMeta?.approvalStage || 'demo_live',
            emailVerified: selectedRecord.workflowMeta?.emailVerified ?? true,
            projectIdentity: selectedIdentity,
            demoId: selectedDemoSite.demoId,
            gitBranchUrl: mockBranchUrl,
            gitPushedAt: pushedIso,
          },
        });
        onNotify(
          isEn
            ? `Sandbox GitHub sync simulated for branch ${selectedIdentity.gitBranchName}.`
            : `Đã mô phỏng đẩy nhánh ${selectedIdentity.gitBranchName} lên GitHub (Sandbox).`
        );
        return;
      }

      if (!owner || !repo) {
        onNotify(
          isEn
            ? 'Configure GitHub Owner & Repo in Tab 6 (Security & Demo Factory) first.'
            : 'Vui lòng nhập GitHub Owner & Repo ở Tab 6 (Bảo mật & Demo Factory) trước.'
        );
        return;
      }

      const res = await pushDemoBranchToGitHubAtEdge({
        owner,
        repo,
        baseBranch,
        targetBranch: selectedIdentity.gitBranchName,
        demoId: selectedDemoSite.demoId,
        requestCode: selectedRecord.requestCode,
        blueprint: selectedDemoSite.blueprint,
        aiStudioMasterSpecMd: studioPack.aiStudioMasterSpecMd,
        superAdminRationaleMd: studioPack.superAdminRationaleMd,
      });

      if (!res.ok) {
        onNotify(res.message);
        return;
      }

      const branchUrl =
        res.branchUrl ||
        `https://github.com/${owner}/${repo}/tree/${selectedIdentity.gitBranchName}`;
      const pushedIso = new Date().toISOString();

      if (selectedRecord.source === 'mock') {
        saveMockDemoSite({ ...selectedDemoSite, gitBranchUrl: branchUrl });
      } else {
        await updateDemoSiteLifecycleInFirestore(selectedDemoSite.demoId, {
          status: selectedDemoSite.status,
          expiresAt: selectedDemoSite.expiresAt,
          gitBranchUrl: branchUrl,
        });
      }

      await persistSubmissionPatch(selectedRecord, {
        workflowMeta: {
          ...selectedRecord.workflowMeta,
          approvalStage: selectedRecord.workflowMeta?.approvalStage || 'demo_live',
          emailVerified: selectedRecord.workflowMeta?.emailVerified ?? true,
          projectIdentity: selectedIdentity,
          demoId: selectedDemoSite.demoId,
          gitBranchUrl: branchUrl,
          gitPushedAt: pushedIso,
        },
      });

      onNotify(
        isEn
          ? `Pushed Demo Blueprint & AI Studio Spec to GitHub branch ${selectedIdentity.gitBranchName}.`
          : `Đã đẩy code Blueprint & Quy chuẩn AI Studio lên nhánh GitHub ${selectedIdentity.gitBranchName}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'GitHub push error.');
    } finally {
      setFactoryBusy(null);
    }
  };

  const handleSendClientDemoEmail = async () => {
    if (!selectedRecord || !selectedDisplayFormData || !selectedIdentity) return;
    const clientEmail = selectedDisplayFormData.email?.trim() || '';
    if (!clientEmail || !clientEmail.includes('@')) {
      onNotify(
        isEn
          ? 'This client brief does not have a valid email address.'
          : 'Hồ sơ này chưa có địa chỉ Email hợp lệ để gửi thư.'
      );
      return;
    }

    setFactoryBusy('email');
    try {
      const dfCfg = adminSettings.demoFactory;
      const demoUrl = selectedDemoSite?.subdomainUrl || selectedIdentity.subdomainUrl;
      const fallbackUrl = `${window.location.origin}${selectedIdentity.fallbackPreviewUrl}`;
      const brand = selectedDisplayFormData.brandName || selectedDisplayFormData.fullName;
      const clientLang = selectedRecord.submittedLanguage;

      const subject =
        clientLang === 'en'
          ? `[${brand}] Your bespoke interactive web demo is ready to explore`
          : `[${brand}] Mời anh/chị trải nghiệm bản Demo website dựng riêng`;

      const textBody =
        clientLang === 'en'
          ? `Hello ${selectedDisplayFormData.fullName},\n\nBased on your brief (${selectedRecord.requestCode}), our team has crafted an interactive Demo website tailored specifically for ${brand}.\n\nExplore your live Demo here:\n${demoUrl}\n(Alternative direct link: ${fallbackUrl})\n\nInside the bottom-right "Design Dossier & Next Steps" companion button, you can:\n- See why each layout & conversion decision was made for ${brand}\n- Review our 4-step transparent roadmap & 100% ownership policy\n- Request a detailed itemized proposal or suggest 1–2 quick tweaks (no obligation)\n\nThis complimentary Demo stays live for ${dfCfg.demoTtlDays || 7} days and can be extended for free anytime.\n\nWarm regards,\nDuyVo Studio`
          : `Chào anh/chị ${selectedDisplayFormData.fullName},\n\nTừ bản mô tả ý tưởng (${selectedRecord.requestCode}), đội ngũ đã dựng sẵn một bản Demo website tương tác dành riêng cho thương hiệu ${brand}.\n\nAnh/chị có thể bấm trải nghiệm trực tiếp trên điện thoại hoặc máy tính tại:\n${demoUrl}\n(Link dự phòng mở trực tiếp: ${fallbackUrl})\n\nỞ góc phải dưới trang Demo có nút "Hồ sơ Thiết kế & Bước tiếp theo" gọn nhẹ giúp anh/chị:\n- Xem giải thích vì sao bố cục và tính năng được thiết kế riêng cho ${brand}\n- Xem lộ trình 4 bước minh bạch & cam kết bàn giao 100% mã nguồn, tên miền\n- Chủ động yêu cầu báo giá chi tiết hoặc góp ý chỉnh sửa 1–2 điểm (hoàn toàn không ràng buộc)\n\nBản Demo miễn phí này được lưu giữ ${dfCfg.demoTtlDays || 7} ngày và có thể gia hạn miễn phí bất cứ lúc nào.\n\nTrân trọng,\nDuyVo Studio`;

      const hasLiveEmailChannel =
        edgeStatus.resendKeyConfigured ||
        edgeStatus.webhookSecretConfigured ||
        (adminSettings.webhookUrl.trim().length > 0 &&
          !adminSettings.webhookUrl.includes('sandbox'));

      if (adminSettings.securityEdge.simulateAiInMockMode && !hasLiveEmailChannel) {
        await new Promise((resolve) => window.setTimeout(resolve, 400));
        await persistSubmissionPatch(selectedRecord, {
          workflowMeta: {
            ...selectedRecord.workflowMeta,
            approvalStage: selectedRecord.workflowMeta?.approvalStage || 'demo_live',
            emailVerified: selectedRecord.workflowMeta?.emailVerified ?? true,
            projectIdentity: selectedIdentity,
            lastEmailSentAt: new Date().toISOString(),
          },
        });
        onNotify(
          isEn
            ? `Sandbox Email preview dispatched to ${clientEmail} (configure RESEND_API_KEY or Apps Script URL for live delivery).`
            : `Đã mô phỏng gửi Email mời xem Demo tới ${clientEmail} (gắn RESEND_API_KEY hoặc GAS URL để gửi thật).`
        );
        return;
      }

      const res = await sendFactoryEmailAtEdge({
        to: clientEmail,
        subject,
        textBody,
        provider: dfCfg.emailProvider || 'both',
        senderEmail: dfCfg.senderEmail,
        webhookUrl: adminSettings.webhookUrl,
        allowedWebhookHosts: adminSettings.securityEdge.allowedWebhookHosts,
      });

      if (res.delivered) {
        await persistSubmissionPatch(selectedRecord, {
          workflowMeta: {
            ...selectedRecord.workflowMeta,
            approvalStage: selectedRecord.workflowMeta?.approvalStage || 'demo_live',
            emailVerified: selectedRecord.workflowMeta?.emailVerified ?? true,
            projectIdentity: selectedIdentity,
            lastEmailSentAt: new Date().toISOString(),
          },
        });
        onNotify(
          isEn
            ? `Demo invitation email sent to ${clientEmail} via ${res.channels.join(' + ')}.`
            : `Đã gửi Email mời xem Demo tới ${clientEmail} qua ${res.channels.join(' + ')}.`
        );
      } else {
        onNotify(
          res.errors[0] ||
            (isEn
              ? 'Email delivery failed — check Resend API key or Apps Script Webhook in Tab 6.'
              : 'Gửi Email thất bại — kiểm tra RESEND_API_KEY hoặc Apps Script Webhook ở Tab 6.')
        );
      }
    } finally {
      setFactoryBusy(null);
    }
  };

  const handleLifecycleChange = async (mode: 'extend' | 'revoke') => {
    if (!selectedRecord || !selectedDemoSite) return;
    setFactoryBusy('lifecycle');
    try {
      const ttlDays = Math.max(1, Math.min(30, adminSettings.demoFactory.demoTtlDays || 7));
      const nextExpiresAt =
        mode === 'extend'
          ? new Date(Date.now() + ttlDays * 86400 * 1000).toISOString()
          : selectedDemoSite.expiresAt;
      const nextStatus: DemoSiteRecord['status'] = mode === 'extend' ? 'active' : 'revoked';

      if (selectedDemoSite.source === 'mock') {
        saveMockDemoSite({
          ...selectedDemoSite,
          status: nextStatus,
          expiresAt: nextExpiresAt,
        });
      } else {
        await updateDemoSiteLifecycleInFirestore(selectedDemoSite.demoId, {
          status: nextStatus,
          expiresAt: nextExpiresAt,
        });
      }

      await persistSubmissionPatch(selectedRecord, {
        workflowMeta: {
          ...selectedRecord.workflowMeta,
          approvalStage: mode === 'extend' ? 'demo_live' : 'rejected',
          emailVerified: selectedRecord.workflowMeta?.emailVerified ?? true,
          projectIdentity: selectedIdentity || undefined,
          demoId: selectedDemoSite.demoId,
          demoExpiresAt: nextExpiresAt,
        },
      });

      onNotify(
        mode === 'extend'
          ? isEn
            ? `Extended ${selectedDemoSite.demoId} by +${ttlDays} days.`
            : `Đã gia hạn bản Demo ${selectedDemoSite.demoId} thêm +${ttlDays} ngày.`
          : isEn
            ? `Revoked public access for ${selectedDemoSite.demoId}.`
            : `Đã tạm thu hồi bản Demo ${selectedDemoSite.demoId}.`
      );
    } catch {
      onNotify(
        isEn ? 'Failed to update demo lifecycle.' : 'Không thể cập nhật thời hạn bản Demo.'
      );
    } finally {
      setFactoryBusy(null);
    }
  };

  const handleDeleteFeedback = async (fb: DemoFeedbackRecord) => {
    try {
      if (fb.source === 'mock') {
        deleteMockDemoFeedback(fb.id);
      } else {
        await deleteDemoFeedbackFromFirestore(fb.id);
      }
      onNotify(isEn ? 'Feedback item marked resolved.' : 'Đã đánh dấu xử lý phản hồi khách hàng.');
    } catch {
      onNotify(isEn ? 'Unable to remove feedback item.' : 'Không thể xóa mục phản hồi.');
    }
  };

  const handleRunInlineAgent = async (agentId: AiAgentId) => {
    if (!selectedRecord || !selectedDisplayFormData || !user) return;
    const orchestration = adminSettings.aiOrchestration;

    if (!orchestration.masterEnabled) {
      onNotify(
        isEn
          ? 'AI Orchestrator is currently paused. Enable it in the AI Agents tab.'
          : 'Hệ thống AI Agent đang tạm tắt. Hãy bật lại trong tab AI Agents & Token.'
      );
      return;
    }

    const agentCfg = orchestration.agents.find((a) => a.id === agentId);
    if (!agentCfg?.enabled) {
      onNotify(
        isEn
          ? 'This AI Agent is disabled in Backend settings.'
          : 'Agent này đang bị tắt trong cấu hình Backend.'
      );
      return;
    }

    setRunningAgentId(agentId);
    try {
      const summaryInput = [
        `Request Code: ${selectedRecord.requestCode}`,
        `Brand: ${selectedDisplayFormData.brandName} (${selectedDisplayFormData.industry})`,
        `Client: ${selectedDisplayFormData.fullName}`,
        `Website Type: ${resolveWebsiteTypeLabel(catalog, selectedDisplayFormData.websiteType, lang)}`,
        `Visual Style: ${resolveVisualStyleLabel(catalog, selectedDisplayFormData.visualStyle, lang)}`,
        `Goal: ${selectedDisplayFormData.primaryGoal}`,
        `Summary: ${selectedDisplayFormData.businessSummary}`,
        `Features: ${resolveFeatureLabels(catalog, selectedDisplayFormData.features, lang).join(', ')} ${selectedDisplayFormData.otherFeature || ''}`,
        `Design Budget: ${resolveDesignBudgetLabel(catalog, selectedDisplayFormData.designBudget, lang)}`,
        `Maintenance Budget: ${resolveMaintenanceBudgetLabel(catalog, selectedDisplayFormData.maintenanceBudget, lang)}`,
        `Domain: ${resolveDomainSummary(catalog, selectedDisplayFormData, lang)}`,
        `Notes: ${selectedDisplayFormData.freeformNotes || 'None'}`,
      ].join('\n');

      const useMockAi =
        adminSettings.securityEdge.simulateAiInMockMode || !edgeStatus.geminiKeyConfigured;

      if (useMockAi) {
        await new Promise((resolve) => window.setTimeout(resolve, 450));
        const simulatedRun = generateSimulatedAiRun({
          agentId,
          lang,
          requestCode: selectedRecord.requestCode,
          payloadSummary: summaryInput,
          config: orchestration,
        });
        setLatestInlineRun(simulatedRun);
        addMockAiRun(simulatedRun);

        if (selectedRecord.source === 'mock') {
          updateMockSubmission(selectedRecord.id, { aiTriageSummary: simulatedRun.summary });
        }

        onNotify(
          isEn
            ? 'Mock AI Agent completed (0 real tokens · Sandbox Mode).'
            : 'Đã chạy mô phỏng AI Agent (0 token thật · Chế độ Sandbox).'
        );
        return;
      }

      const run = await executeAiAgentAtEdge({
        agentId,
        lang,
        requestCode: selectedRecord.requestCode,
        payloadSummary: summaryInput,
        config: orchestration,
        dailyTokensUsed: tokenUsageStats.daily,
        monthlyTokensUsed: tokenUsageStats.monthly,
      });

      setLatestInlineRun(run);
      await saveAiRunToFirestore(run, user.uid);

      if (run.summary) {
        await persistSubmissionPatch(selectedRecord, {
          status: editStatus,
          adminNotes: editAdminNotes,
          deliveredDemoUrl: editDemoUrl,
          aiTriageSummary: run.summary,
        });
      }

      onNotify(
        run.cacheHit
          ? isEn
            ? 'Loaded from Hash Cache (0 tokens used).'
            : 'Đã nạp kết quả từ Hash Cache (0 token tiêu thụ).'
          : isEn
            ? `AI Agent completed (${run.totalTokens} tokens · ${run.modelUsed}).`
            : `AI Agent hoàn tất (${run.totalTokens} tokens · ${run.modelUsed}).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI Agent error';
      onNotify(msg);
    } finally {
      setRunningAgentId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    const target = submissions.find((r) => r.id === id);
    if (target?.source === 'mock') {
      deleteMockSubmission(id);
      setConfirmDeleteId(null);
      setSelectedId(null);
      onNotify(
        isEn ? 'Mock record removed from Sandbox.' : 'Đã xóa hồ sơ mẫu khỏi Sandbox.'
      );
      return;
    }
    try {
      await deleteSubmissionInFirestore(id);
      setConfirmDeleteId(null);
      setSelectedId(null);
      onNotify(isEn ? 'Submission deleted.' : 'Đã xóa hồ sơ khỏi Firestore.');
    } catch {
      onNotify(isEn ? 'Failed to delete submission.' : 'Không thể xóa hồ sơ.');
    }
  };

  const handleCopyPrd = async () => {
    try {
      await navigator.clipboard.writeText(liveMarkdownPrd);
      setCopiedPrd(true);
      window.setTimeout(() => setCopiedPrd(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleDownloadPrd = () => {
    if (!selectedRecord || !selectedDisplayFormData) return;
    const slug = slugifyVietnamese(
      selectedDisplayFormData.brandName || selectedDisplayFormData.fullName
    );
    downloadTextFile(
      liveMarkdownPrd,
      `prd-${slug}-${prdLang}-${selectedRecord.requestCode.toLowerCase()}.md`,
      'text/markdown;charset=utf-8'
    );
  };

  const activePackMarkdown = useMemo(() => {
    if (!selectedRecord?.studioPack) return '';
    return packTab === 'rationale'
      ? selectedRecord.studioPack.superAdminRationaleMd
      : selectedRecord.studioPack.aiStudioMasterSpecMd;
  }, [selectedRecord?.studioPack, packTab]);

  const handleCopyPack = async () => {
    if (!activePackMarkdown) return;
    try {
      await navigator.clipboard.writeText(activePackMarkdown);
      setCopiedPackTab(true);
      window.setTimeout(() => setCopiedPackTab(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleDownloadPack = () => {
    if (!selectedRecord || !activePackMarkdown) return;
    const demoId = selectedIdentity?.demoId || selectedRecord.requestCode.toLowerCase();
    const filePrefix = packTab === 'rationale' ? 'SUPERADMIN_RATIONALE' : 'AI_STUDIO_MASTER_SPEC';
    downloadTextFile(
      activePackMarkdown,
      `${filePrefix}_${demoId}.md`,
      'text/markdown;charset=utf-8'
    );
  };

  const handleCopyDemoUrl = async () => {
    const urlToCopy = selectedDemoSite?.subdomainUrl || selectedIdentity?.subdomainUrl;
    if (!urlToCopy) return;
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedDemoUrl(true);
      window.setTimeout(() => setCopiedDemoUrl(false), 2000);
    } catch {
      // Ignore
    }
  };

  const feedbackActionLabel = (action: DemoFeedbackRecord['actionType']) => {
    if (action === 'request_proposal') {
      return isEn ? 'Proposal Requested' : 'Yêu cầu Báo giá & Lộ trình';
    }
    if (action === 'request_revision') {
      return isEn ? 'Revision Notes' : 'Góp ý chỉnh sửa Demo';
    }
    return isEn ? 'Free Extension Request' : 'Xin gia hạn Demo +7 ngày';
  };

  const quotaLimit = Math.max(1, adminSettings.demoFactory.maxFreeDemosPerContact || 1);
  const quotaExceeded = !selectedDemoSite && contactDemoUsageCount >= quotaLimit;

  const handleCreate1LinkDealRoom = async () => {
    if (!selectedRecord || !selectedDisplayFormData) return;
    setCreatingDealRoom(true);
    try {
      const estimate = computeInstantPackageEstimate(selectedDisplayFormData, lang);
      const matches = estimate.priceRangeLabel.match(/(\d+(?:\.\d+)?)/g);
      const firstMillion =
        matches && matches.length > 0 && !estimate.priceRangeLabel.includes('$')
          ? Number(matches[0])
          : estimate.tierKey === 'flagship'
            ? 14
            : estimate.tierKey === 'growth'
              ? 9.5
              : 6;
      const totalVnd = Math.round((Number.isFinite(firstMillion) ? firstMillion : 9.5) * 1_000_000);
      const demoUrl =
        editDemoUrl.trim() ||
        selectedDemoSite?.subdomainUrl ||
        selectedIdentity?.subdomainUrl ||
        '';
      const oldSiteUrl =
        selectedDisplayFormData.templateReferenceUrl.trim() ||
        selectedDisplayFormData.referenceLinks.find((l) => l.url.trim())?.url.trim() ||
        '';

      const gw = agencyCommerce?.paymentGateways;
      const res = await upsertAdminDealRoom({
        requestCode: selectedRecord.requestCode,
        brandName: selectedDisplayFormData.brandName || selectedDisplayFormData.fullName,
        clientName: selectedDisplayFormData.fullName,
        industry: selectedDisplayFormData.industry,
        tierName: estimate.tierName,
        totalVnd,
        depositPct: 40,
        bankCode: gw?.vietQrBankBin || 'MB',
        accountNumber: gw?.vietQrAccountNumber || '0987654321',
        accountName: gw?.vietQrAccountName || 'VO THUC DUONG',
        demoUrl,
        oldSiteUrl,
        launchEtaLabel: estimate.launchEtaLabel,
        offerHours: 48,
        runBeforeAfterQa: Boolean(demoUrl && demoUrl.startsWith('https://')),
      });

      const fullUrl = buildDealRoomUrl(res.dealRoom.dealToken);
      await navigator.clipboard.writeText(fullUrl).catch(() => {});
      setRadarRefreshTick((n) => n + 1);
      onNotify(
        isEn
          ? `1-Link Deal Room created & copied: ${fullUrl}`
          : `Đã tạo & sao chép Link Phòng Chốt Deal (kèm QA Trước–Sau & VietQR 48h): ${fullUrl}`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi tạo Phòng Chốt Deal.');
    } finally {
      setCreatingDealRoom(false);
    }
  };

  const handleOpenIn360Crm = async () => {
    if (!selectedRecord || !selectedDisplayFormData) return;
    setSyncingCrm360(true);
    try {
      const est = computeInstantPackageEstimate(selectedDisplayFormData, lang);
      const stage =
        selectedRecord.status === 'completed'
          ? 'warranty'
          : selectedRecord.status === 'in_progress'
            ? 'upgrading'
            : selectedRecord.status === 'demo_sent'
              ? 'demo'
              : 'intake';
      const demoUrl =
        editDemoUrl.trim() ||
        selectedDemoSite?.subdomainUrl ||
        selectedIdentity?.subdomainUrl ||
        '';
      const nextCareDate = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

      const res = await upsertCrmProject({
        submissionId: selectedRecord.id,
        requestCode: selectedRecord.requestCode,
        clientName:
          selectedDisplayFormData.fullName ||
          selectedDisplayFormData.brandName ||
          'Khách hàng mới',
        brandName:
          selectedDisplayFormData.brandName ||
          selectedDisplayFormData.fullName ||
          selectedRecord.requestCode,
        industry:
          selectedDisplayFormData.industry || selectedDisplayFormData.websiteType || '',
        phoneZalo: selectedDisplayFormData.phoneZalo || '',
        email: selectedDisplayFormData.email || '',
        contactChannel: selectedDisplayFormData.contactChannel || 'Zalo',
        leadSource: 'Form Website',
        stage,
        demoUrl,
        repoUrl: selectedRecord.workflowMeta?.gitBranchUrl || selectedDemoSite?.gitBranchUrl || '',
        domainName: selectedDisplayFormData.existingDomain || '',
        packageScope: `${est.tierName} (${est.priceRangeLabel})`,
        contractValueVnd:
          est.tierKey === 'flagship' ? 18500000 : est.tierKey === 'growth' ? 11500000 : 6500000,
        nextAction: 'Trao đổi chốt ý tưởng & theo dõi phản hồi Demo',
        nextCareDate,
        clientVisionSummary: [
          selectedDisplayFormData.businessSummary,
          selectedDisplayFormData.primaryGoalDetail,
          selectedDisplayFormData.freeformNotes,
        ]
          .filter(Boolean)
          .join('\n'),
        adminPrivateNotes: selectedRecord.adminNotes || '',
        initialIdeaNote: [
          selectedDisplayFormData.businessSummary &&
            `Mô tả kinh doanh: ${selectedDisplayFormData.businessSummary}`,
          selectedDisplayFormData.primaryGoalDetail &&
            `Mục tiêu chính: ${selectedDisplayFormData.primaryGoalDetail}`,
          selectedDisplayFormData.freeformNotes &&
            `Ghi chú khách gửi: ${selectedDisplayFormData.freeformNotes}`,
        ]
          .filter(Boolean)
          .join('\n'),
      });
      onNotify(
        res.created
          ? isEn
            ? `Synced ${res.project.brandName} into 360° Project CRM.`
            : `Đã tạo & mở Hồ sơ Dự án 360° cho ${res.project.brandName}.`
          : isEn
            ? `Opened 360° Project CRM & Timeline for ${res.project.brandName}.`
            : `Đã mở Hồ sơ Dự án 360° & Dòng thời gian của ${res.project.brandName}.`
      );
      onOpenInProjectCrm?.(res.project.id);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể đồng bộ sang Hồ sơ Dự án 360°.'
      );
    } finally {
      setSyncingCrm360(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Conversion OS: Golden Moment Live Views + Zero-Leak D+0/D+1/D+3/D+7 Follow-Up Radar */}
      <AdminConversionRadarPanel
        onSelectSubmission={(id) => {
          setStatusFilter('all');
          setSelectedId(id);
        }}
        onNotify={onNotify}
        refreshSignal={radarRefreshTick}
      />

      {/* Idea Form 6-Stage Funnel & Drop-Off Diagnostics */}
      <AdminConversionFunnelPanel />

      {/* Real-Time Webhook Delivery Monitor for PRD Tasks (GAS / Make.com) */}
      <WebhookMonitorWidget onNotify={onNotify} defaultExpanded={false} />

      {/* Top Filter Bar */}
      <div className="space-y-2.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.admin.searchSubmissionsPh}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'new', 'demo_sent', 'in_progress', 'completed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-[#0B192C] text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                }`}
              >
                {st === 'all' ? t.admin.allStatuses : t.admin.statusLabels[st]}
              </button>
            ))}
          </div>
        </div>

        {/* Intake Mode Filter Row (Quick / Partial / Full) */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="mr-1 text-[11px] font-semibold text-slate-500">
            {isEn ? 'Intake mode:' : 'Loại phiếu:'}
          </span>
          {(
            [
              { id: 'all', labelVi: 'Tất cả', labelEn: 'All' },
              { id: 'quick', labelVi: 'Nhanh', labelEn: 'Quick' },
              { id: 'partial', labelVi: 'Dở dang', labelEn: 'Partial' },
              { id: 'full', labelVi: 'Đầy đủ', labelEn: 'Full' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setIntakeModeFilter(opt.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                intakeModeFilter === opt.id
                  ? 'bg-[#0068FF] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-400'
              }`}
            >
              {isEn ? opt.labelEn : opt.labelVi} ({intakeModeCounts[opt.id]})
            </button>
          ))}
          <span className="mx-1.5 hidden sm:inline text-slate-300">|</span>
          <span className="mr-1 text-[11px] font-semibold text-slate-500">
            {isEn ? 'Intent queue:' : 'Lọc hành vi:'}
          </span>
          {(
            [
              {
                id: 'all',
                labelVi: 'Tất cả mức',
                labelEn: 'All Tiers',
              },
              {
                id: 'genuine_only',
                labelVi: `Chỉ xem Khách thật (P1+P2 · ${intentCounts.genuine})`,
                labelEn: `Genuine Only (P1+P2 · ${intentCounts.genuine})`,
              },
              {
                id: 'hide_noise',
                labelVi: `Ẩn điền thử/rác (P4 · ${intentCounts.noise})`,
                labelEn: `Hide Noise/Test (P4 · ${intentCounts.noise})`,
              },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setIntentFilter(opt.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                intentFilter === opt.id
                  ? opt.id === 'genuine_only'
                    ? 'bg-[#C8102E] text-white'
                    : 'bg-[#0B192C] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-400'
              }`}
            >
              {isEn ? opt.labelEn : opt.labelVi}
            </button>
          ))}
        </div>
      </div>

      {/* Main Master-Detail Layout */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-600">{t.admin.noSubmissions}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Master List */}
          <div className="lg:col-span-4 space-y-2 max-h-[960px] overflow-y-auto pr-1">
            {filtered.map((rec) => {
              const active = selectedRecord?.id === rec.id;
              const displayData = resolveDisplayFormData(rec);
              const isUnlocked = Boolean(rec.piiEncrypted && decryptedMap[rec.id]);
              const recDemo = findDemoSiteForSubmission(rec);
              const recFeedbacks = findFeedbacksForSubmission(rec);
              const score = rec.workflowMeta?.leadQualification?.score;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => setSelectedId(rec.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-all ${
                    active
                      ? 'border-[#0B192C] bg-white ring-1 ring-[#0B192C]'
                      : 'border-slate-200 bg-white hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#0B192C] tabular-nums">
                      <span>{rec.requestCode}</span>
                      {rec.source === 'mock' && (
                        <span className="text-[10px] font-bold uppercase text-amber-700">
                          MOCK
                        </span>
                      )}
                      {rec.piiEncrypted &&
                        (isUnlocked || rec.source === 'mock' ? (
                          <LockOpen
                            className="h-3 w-3 text-emerald-600"
                            aria-label="AES-256-GCM Decrypted"
                          />
                        ) : (
                          <Lock
                            className="h-3 w-3 text-amber-600"
                            aria-label="AES-256-GCM Encrypted"
                          />
                        ))}
                    </span>
                    <span className={STATUS_STYLES[rec.status]}>
                      {t.admin.statusLabels[rec.status]}
                    </span>
                  </div>
                  <p className="mt-1.5 font-display text-sm font-bold text-[#0B192C] truncate">
                    {displayData.brandName || displayData.fullName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 truncate">
                    {displayData.fullName} · {displayData.phoneZalo}
                  </p>

                  {/* Demo Factory & Conversion Signal Line */}
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tabular-nums">
                    {renderIntentTierBadge(rec)}
                    {renderIntakeModeBadge(rec)}
                    {rec.autoDemoUrl && rec.intentTier !== 'P4_NOISE_TEST' && (
                      <span className="font-semibold text-emerald-700">AUTO-DEMO</span>
                    )}
                    {typeof score === 'number' && (
                      <span
                        className={
                          score >= adminSettings.demoFactory.autoBuildMinScore
                            ? 'font-semibold text-emerald-700'
                            : 'font-semibold text-amber-700'
                        }
                      >
                        {score}/100
                      </span>
                    )}
                    {recDemo && (
                      <span
                        className={
                          recDemo.status === 'active'
                            ? 'font-semibold text-blue-700'
                            : 'text-slate-400'
                        }
                      >
                        {recDemo.status === 'active' ? 'DEMO LIVE' : recDemo.status.toUpperCase()}
                      </span>
                    )}
                    {recFeedbacks.length > 0 && (
                      <span className="font-semibold text-[#C8102E]">
                        {recFeedbacks.length}{' '}
                        {isEn ? 'Client Action' : 'Phản hồi Khách'}
                      </span>
                    )}
                    {sketchByRequestCode[rec.requestCode] && (
                      <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                        <Eye className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {isEn
                            ? `Sketch (${sketchByRequestCode[rec.requestCode].views})`
                            : `Phác thảo (${sketchByRequestCode[rec.requestCode].views})`}
                        </span>
                      </span>
                    )}
                  </div>

                  <p className="mt-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                    {new Date(rec.submittedAt).toLocaleString(isEn ? 'en-US' : 'vi-VN')} ·{' '}
                    {rec.submittedLanguage.toUpperCase()}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Detail + Demo Factory Workbench + AI Agent Panel + Flexible PRD Generator */}
          {selectedRecord && selectedDisplayFormData && selectedIdentity && (
            <div className="lg:col-span-8 space-y-6">
              {/* Prominent Quick / Partial Lead Zalo Follow-Up Banner */}
              {(selectedRecord.intakeMode === 'quick' || selectedRecord.intakeMode === 'partial') && (() => {
                const isSelectedPiiLocked = Boolean(
                  selectedRecord.piiEncrypted &&
                    selectedRecord.source !== 'mock' &&
                    !decryptedMap[selectedRecord.id]
                );
                const clientPhone = selectedDisplayFormData.phoneZalo || '';
                const clientZaloUrl = !isSelectedPiiLocked && clientPhone.replace(/\D/g, '').length >= 8
                  ? normalizeZaloDirectUrl(clientPhone)
                  : '';
                return (
                  <div className="rounded-xl border border-[#0068FF]/30 bg-[#0068FF]/[0.05] p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {renderIntakeModeBadge(selectedRecord)}
                          <span className="font-display text-sm font-extrabold text-[#0B192C]">
                            {selectedRecord.intakeMode === 'quick'
                              ? isEn
                                ? 'Quick 30s Lead — Message on Zalo to confirm brief'
                                : 'Khách Gửi nhanh 30s — Nhắn Zalo trao đổi nhanh'
                              : isEn
                                ? `Partial Lead (Step ${selectedRecord.lastStep || 1}) — Reach out on Zalo`
                                : `Lead dở dang (Bước ${selectedRecord.lastStep || 1}) — Chủ động nhắn Zalo tư vấn`}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          <strong className="text-[#0B192C]">{selectedDisplayFormData.fullName}</strong>
                          {' · '}
                          <span className="font-mono tabular-nums text-[#0B192C]">
                            {resolveContactChannelLabel(selectedDisplayFormData.contactChannel, lang)}:{' '}
                            {clientPhone || '—'}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isSelectedPiiLocked && selectedRecord.encryptedPii && (
                          <button
                            type="button"
                            onClick={() => {
                              void decryptSubmissionPiiBatch([
                                {
                                  id: selectedRecord.id,
                                  phoneZalo: selectedRecord.encryptedPii?.phoneZalo,
                                  email: selectedRecord.encryptedPii?.email,
                                },
                              ]).then((result) => {
                                if (Object.keys(result).length > 0) {
                                  setDecryptedMap((prev) => ({ ...prev, ...result }));
                                  onNotify(
                                    isEn
                                      ? 'Decrypted client contact info.'
                                      : 'Đã giải mã SĐT/Zalo của khách.'
                                  );
                                }
                              });
                            }}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 whitespace-nowrap"
                          >
                            <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isEn ? 'Unlock Phone' : 'Giải mã SĐT'}</span>
                          </button>
                        )}
                        {clientZaloUrl ? (
                          <a
                            href={clientZaloUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0068FF] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#0057D9] transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{isEn ? 'Message on Zalo' : 'Nhắn Zalo'}</span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (clientPhone) {
                                void navigator.clipboard.writeText(clientPhone).catch(() => {});
                                onNotify(
                                  isEn
                                    ? `Copied contact: ${clientPhone}`
                                    : `Đã sao chép liên hệ: ${clientPhone}`
                                );
                              }
                            }}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0068FF] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#0057D9] transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{isEn ? 'Copy Contact & Chat Zalo' : 'Chép SĐT · Nhắn Zalo'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Instant Draft Sketch Link & View Count (Bước 10) */}
              {sketchByRequestCode[selectedRecord.requestCode] && (() => {
                const sketchInfo = sketchByRequestCode[selectedRecord.requestCode];
                return (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-display text-xs font-extrabold text-indigo-950">
                        <Sparkles className="h-3.5 w-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                        <span>
                          {isEn ? 'Instant Draft Sketch' : 'Bản phác thảo tự động'}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-indigo-700">
                          · {sketchInfo.slug}
                        </span>
                      </p>
                      <p className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-600 tabular-nums">
                        <span className="inline-flex items-center gap-1 font-semibold text-indigo-800">
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          {sketchInfo.views} {isEn ? 'views' : 'lượt xem'}
                        </span>
                        <span>·</span>
                        <span>Theme: {sketchInfo.themeId}</span>
                      </p>
                    </div>
                    <a
                      href={`/phac-thao/${encodeURIComponent(sketchInfo.token)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#162a47] transition-colors whitespace-nowrap"
                    >
                      <span>{isEn ? 'View Draft Sketch' : 'Xem bản phác thảo'}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                );
              })()}

              {/* VIP Client Conversion & Feedback Feed (if any client actions exist on demoweb-<id>) */}
              {selectedFeedbacks.length > 0 && (
                <div className="rounded-xl border border-[#C8102E]/30 bg-white p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                      <h4 className="font-display text-sm font-extrabold text-[#0B192C]">
                        {isEn
                          ? `Client Conversion Signals from ${selectedIdentity.demoId} (${selectedFeedbacks.length})`
                          : `Tín hiệu Chốt đơn & Phản hồi từ ${selectedIdentity.demoId} (${selectedFeedbacks.length})`}
                      </h4>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[#C8102E] tabular-nums">
                      VIP PRIORITY
                    </span>
                  </div>

                  <div className="space-y-3">
                    {selectedFeedbacks.map((fb) => (
                      <div
                        key={fb.id}
                        className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#C8102E]">
                            {feedbackActionLabel(fb.actionType)}
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                              {new Date(fb.createdAt).toLocaleString(isEn ? 'en-US' : 'vi-VN')}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleDeleteFeedback(fb)}
                              className="text-[11px] font-semibold text-slate-500 hover:text-[#0B192C]"
                            >
                              {isEn ? 'Resolve' : 'Đánh dấu xong'}
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-700 sm:grid-cols-3">
                          <p>
                            <span className="text-slate-500">{isEn ? 'Channel:' : 'Kênh:'}</span>{' '}
                            <strong className="text-[#0B192C]">{fb.contactChannel || '—'}</strong>
                          </p>
                          <p>
                            <span className="text-slate-500">{isEn ? 'Time:' : 'Giờ liên hệ:'}</span>{' '}
                            <strong className="text-[#0B192C]">{fb.preferredTime || '—'}</strong>
                          </p>
                          <p>
                            <span className="text-slate-500">{isEn ? 'Scope:' : 'Gói quan tâm:'}</span>{' '}
                            <strong className="text-[#0B192C]">{fb.selectedPackage || '—'}</strong>
                          </p>
                        </div>
                        {fb.message && (
                          <p className="text-xs leading-relaxed text-[#0B192C] border-t border-slate-200 pt-2">
                            {fb.message}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive 5-Step Demo Deployment Playbook ("Xem là tiến hành ngay") */}
              <DemoDeploymentPlaybookPanel
                record={selectedRecord}
                displayFormData={selectedDisplayFormData}
                catalog={catalog}
                adminSettings={adminSettings}
                lang={lang}
                isPiiLocked={Boolean(
                  selectedRecord.piiEncrypted &&
                    selectedRecord.source !== 'mock' &&
                    !decryptedMap[selectedRecord.id]
                )}
                identity={selectedIdentity}
                demoSite={selectedDemoSite}
                demoFeedbacks={selectedFeedbacks}
                liveRefinementCount={
                  refinementPinCountsByKey[(selectedIdentity?.demoId || '').toLowerCase()] ||
                  refinementPinCountsByKey[
                    `demo-${(selectedDisplayFormData.brandName || selectedRecord.requestCode)
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-+|-+$/g, '')}`
                  ] ||
                  0
                }
                domainFeatures={domainFeaturesDraft}
                adminReviewFeedback={adminReviewFeedback}
                onDecryptPii={
                  selectedRecord.encryptedPii
                    ? () => {
                        void decryptSubmissionPiiBatch([
                          {
                            id: selectedRecord.id,
                            phoneZalo: selectedRecord.encryptedPii?.phoneZalo,
                            email: selectedRecord.encryptedPii?.email,
                          },
                        ])
                          .then((result) => {
                            if (Object.keys(result).length > 0) {
                              setDecryptedMap((prev) => ({ ...prev, ...result }));
                              onNotify(
                                isEn
                                  ? 'Decrypted client contact info successfully.'
                                  : 'Đã giải mã thành công SĐT/Email của khách hàng.'
                              );
                            } else {
                              onNotify(
                                isEn
                                  ? 'Edge decryption unavailable right now. Check PII_ENCRYPTION_KEY in Cloudflare.'
                                  : 'Chưa thể giải mã từ Edge lúc này. Kiểm tra PII_ENCRYPTION_KEY trên Cloudflare.'
                              );
                            }
                          })
                          .catch(() => {
                            onNotify(
                              isEn
                                ? 'Could not reach Edge decryption endpoint.'
                                : 'Không kết nối được API giải mã Edge.'
                            );
                          });
                      }
                    : undefined
                }
                onOpenCrm360={() => void handleOpenIn360Crm()}
                onOpenBlueprintWorkbench={openBlueprintAtTab}
                onPreviewLiveDemo={
                  selectedDemoSite && onPreviewCustomDemo
                    ? () => onPreviewCustomDemo(selectedDemoSite.demoId)
                    : undefined
                }
                onNotify={onNotify}
              />

              {/* Demo Factory & AI Studio Master Pack Workbench */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Rocket className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                      <span className="font-bold uppercase tracking-wider text-[#0B192C]">
                        {isEn
                          ? 'Automated Demo Factory & Approval Pipeline'
                          : 'Nhà máy Demo Tự động & Phê duyệt Kế hoạch'}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        ·{' '}
                        {adminSettings.demoFactory.approvalMode === 'auto'
                          ? isEn
                            ? `AUTO BUILD (>=${adminSettings.demoFactory.autoBuildMinScore} pts)`
                            : `AUTO BUILD (>=${adminSettings.demoFactory.autoBuildMinScore} điểm)`
                          : isEn
                            ? 'MANUAL APPROVAL'
                            : 'DUYỆT THỦ CÔNG (MANUAL)'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {isEn
                        ? 'Privacy-safe hashed identity, Eco lead scoring, SuperAdmin rationale, AI Studio Master Spec, live demoweb subdomain, and GitHub branch sync.'
                        : 'Định danh băm ẩn danh an toàn, chấm điểm nhu cầu thật, giải trình cho SuperAdmin, bộ quy chuẩn AI Studio, xuất bản demoweb và đẩy nhánh GitHub.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={syncingCrm360}
                      onClick={() => void handleOpenIn360Crm()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {syncingCrm360 ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FolderKanban className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {isEn ? '360° Project CRM & Timeline' : 'Mở Hồ sơ Dự án 360° & Timeline'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openBlueprintAtTab('blueprint')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B192C] bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132845] whitespace-nowrap shrink-0"
                    >
                      <FileCode2 className="h-3.5 w-3.5 text-[#FCA5A5]" />
                      <span>Build Demo Aistudio .md</span>
                    </button>

                    {selectedDemoSite && onPreviewCustomDemo && (
                      <button
                        type="button"
                        onClick={() => onPreviewCustomDemo(selectedDemoSite.demoId)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{isEn ? 'Preview Live Demo' : 'Mở xem Demo Live'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Safe Project Identity & Anti-Spam Funnel Metrics */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
                    <p className="text-[11px] text-slate-500">
                      {isEn ? 'Safe Subdomain ID' : 'Tên miền Demo ẩn danh'}
                    </p>
                    <p className="mt-1 font-mono font-semibold text-[#0B192C] truncate">
                      {selectedIdentity.demoId}.{adminSettings.demoFactory.wildcardBaseDomain || 'duyvo.win'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleCopyDemoUrl()}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#C8102E] hover:underline"
                    >
                      {copiedDemoUrl ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedDemoUrl ? (isEn ? 'Copied' : 'Đã chép') : (isEn ? 'Copy URL' : 'Chép link')}</span>
                    </button>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
                    <p className="text-[11px] text-slate-500">
                      {isEn ? 'Privacy-Safe Git Branch' : 'Nhánh GitHub an toàn'}
                    </p>
                    <p className="mt-1 font-mono font-semibold text-[#0B192C] truncate">
                      {selectedIdentity.gitBranchName}
                    </p>
                    {selectedRecord.workflowMeta?.gitBranchUrl ? (
                      <a
                        href={selectedRecord.workflowMeta.gitBranchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                      >
                        <span>{isEn ? 'Open GitHub' : 'Xem nhánh Git'}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <p className="mt-1 text-[11px] text-slate-400">
                        {isEn ? 'Not pushed yet' : 'Chưa đẩy lên GitHub'}
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
                    <p className="text-[11px] text-slate-500">
                      {isEn ? 'Anti-Spam & Lead Score' : 'Xác minh & Điểm Nhu cầu'}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 font-mono font-semibold tabular-nums">
                      <ShieldCheck
                        className={`h-3.5 w-3.5 ${
                          selectedRecord.workflowMeta?.emailVerified
                            ? 'text-emerald-600'
                            : 'text-amber-600'
                        }`}
                      />
                      <span className="text-[#0B192C]">
                        {selectedRecord.workflowMeta?.leadQualification
                          ? `${selectedRecord.workflowMeta.leadQualification.score}/100 · Tier ${selectedRecord.workflowMeta.leadQualification.tier}`
                          : isEn
                            ? 'Not scored'
                            : 'Chưa chấm điểm'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {selectedRecord.workflowMeta?.emailVerified
                        ? isEn
                          ? 'Email verified'
                          : 'Email đã xác minh'
                        : isEn
                          ? 'Pending email OTP'
                          : 'Chưa xác minh OTP'}
                      {' · '}
                      {isEn ? `Quota ${contactDemoUsageCount}/${quotaLimit}` : `Hạn mức ${contactDemoUsageCount}/${quotaLimit}`}
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
                    <p className="text-[11px] text-slate-500">
                      {isEn ? 'Demo Lifecycle' : 'Trạng thái & Thời hạn Demo'}
                    </p>
                    {selectedDemoSite ? (
                      <>
                        <p
                          className={`mt-1 font-mono font-semibold ${
                            selectedDemoSite.status === 'active'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {selectedDemoSite.status === 'active'
                            ? isEn
                              ? 'LIVE & ACTIVE'
                              : 'ĐANG HOẠT ĐỘNG'
                            : selectedDemoSite.status.toUpperCase()}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                          {isEn ? 'Until ' : 'Hạn '}
                          {new Date(selectedDemoSite.expiresAt).toLocaleDateString(
                            isEn ? 'en-US' : 'vi-VN'
                          )}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="mt-1 font-mono font-semibold text-slate-600">
                          {isEn ? 'AWAITING BUILD' : 'CHỜ DUYỆT BUILD'}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {isEn
                            ? `${adminSettings.demoFactory.demoTtlDays || 7}-day TTL upon build`
                            : `Hạn ${adminSettings.demoFactory.demoTtlDays || 7} ngày khi xuất bản`}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {quotaExceeded && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                    {isEn
                      ? `Token Guard Notice: This contact hash already has ${contactDemoUsageCount} active free demo(s) (limit: ${quotaLimit}). SuperAdmin can still override manually if needed.`
                      : `Cảnh báo chống đốt Token: Khách hàng này đã nhận ${contactDemoUsageCount}/${quotaLimit} bản Demo miễn phí. SuperAdmin vẫn có thể duyệt thủ công nếu xác nhận nhu cầu thật.`}
                  </div>
                )}

                {/* Pipeline Live Status Line */}
                {(factoryBusy === 'pack' || pipelineStageText) && (
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#0B192C]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C8102E] shrink-0" />
                    <span className="font-medium">
                      {pipelineStageText ||
                        (isEn
                          ? 'AI is silently analyzing brief, allocating resources & drafting full RPD + industry features...'
                          : 'AI đang phân tích ngầm hồ sơ, phân bổ tài nguyên, đề xuất tính năng chuyên ngành & lập RPD...')}
                    </span>
                  </div>
                )}

                {/* 1-Click Factory Action Bar */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={factoryBusy !== null}
                    onClick={() => void handleBuildStudioPack()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {factoryBusy === 'pack' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-[#C8102E]" />
                    )}
                    <span>
                      {selectedRecord.studioPack
                        ? isEn
                          ? '1. Re-Analyze & Refresh RPD'
                          : '1. Phân tích lại RPD & Tài nguyên'
                        : isEn
                          ? '1. AI Analyze & Draft Full RPD'
                          : '1. AI Phân tích & Lập RPD đầy đủ'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={factoryBusy !== null}
                    onClick={() => void handleApproveAndBuildDemo()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {factoryBusy === 'demo' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Rocket className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {selectedDemoSite
                        ? isEn
                          ? 'Design & Rebuild Demo (GitHub + CF)'
                          : 'Thiết Kế Lại Demo (GitHub + CF)'
                        : isEn
                          ? 'Design Demo (AI -> GitHub -> CF)'
                          : 'Thiết Kế Demo (AI → GitHub → CF)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openBlueprintAtTab('blueprint')}
                    className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#0B192C] bg-[#FAFBFD] px-3.5 py-2 text-xs font-bold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap"
                  >
                    <FileCode2 className="h-3.5 w-3.5 text-[#C8102E]" />
                    <span>Build Demo Aistudio .md</span>
                  </button>

                  <button
                    type="button"
                    disabled={factoryBusy !== null || !selectedDemoSite}
                    onClick={() => void handlePushGitHub()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] hover:bg-white disabled:opacity-50 whitespace-nowrap"
                  >
                    {factoryBusy === 'github' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <GitBranch className="h-3.5 w-3.5 text-[#0B192C]" />
                    )}
                    <span>{isEn ? 'Sync GitHub Repo' : 'Đồng bộ nhánh GitHub'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={factoryBusy !== null || !selectedDemoSite}
                    onClick={() => void handleDeployCloudflareWorker()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] hover:bg-white disabled:opacity-50 whitespace-nowrap"
                  >
                    {factoryBusy === 'cloudflare' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Cloud className="h-3.5 w-3.5 text-[#C8102E]" />
                    )}
                    <span>
                      {isEn ? 'Deploy CF Worker + Subdomain' : 'Deploy Worker & Subdomain'}
                    </span>
                  </button>

                  {selectedRecord.studioPack && (
                    <a
                      href={`https://aistudio.google.com/apps?authuser=${encodeURIComponent(
                        adminSettings.demoFactory.aiStudioWorkspaceEmail || 'quocduy240@gmail.com'
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void handleCopySpecForAiStudio()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#0B192C]" />
                      <span>
                        {isEn ? 'Open AI Studio + Copy RPD' : 'Mở AI Studio + Chép RPD'}
                      </span>
                    </a>
                  )}

                  <a
                    href={buildEdgeAuditAdminZipUrl(selectedDisplayFormData.email || '')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#C8102E] hover:bg-white whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 text-[#C8102E]" />
                    <span>
                      {isEn
                        ? 'Open EdgeAudit & Download 11-File .ZIP'
                        : 'Mở EdgeAudit & Tải Gói .ZIP 11 Files'}
                    </span>
                  </a>

                  <button
                    type="button"
                    disabled={factoryBusy !== null || !selectedDemoSite}
                    onClick={() => void handleSendClientDemoEmail()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] hover:bg-white disabled:opacity-50 whitespace-nowrap"
                  >
                    {factoryBusy === 'email' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Mail className="h-3.5 w-3.5 text-[#C8102E]" />
                    )}
                    <span>{isEn ? 'Email Client Demo Invite' : 'Gửi Email mời xem Demo'}</span>
                  </button>

                  {/* 1-Click Automated Handoff to Cloudflare D1 Refinement Launchpad */}
                  {(() => {
                    const syncedProject = syncedRefinementMap[selectedIdentity.demoId];
                    return (
                      <>
                        <button
                          type="button"
                          disabled={factoryBusy !== null}
                          onClick={() => void handleSyncToRefinementLaunchpad(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B192C] bg-[#0B192C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-50 whitespace-nowrap"
                        >
                          {factoryBusy === 'launchpad' ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Zap className="h-3.5 w-3.5 text-[#C8102E]" />
                          )}
                          <span>
                            {syncedProject
                              ? isEn
                                ? 'Open in Refinement Launchpad'
                                : 'Mở trong Launchpad (Đã nối)'
                              : isEn
                                ? '1-Click Push to Launchpad'
                                : 'Đẩy 1-Click sang Launchpad'}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={factoryBusy !== null}
                          onClick={() => void handleSyncToRefinementLaunchpad(false)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] disabled:opacity-50 whitespace-nowrap"
                        >
                          {copiedWorkerSnippet ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Code2 className="h-3.5 w-3.5 text-[#C8102E]" />
                          )}
                          <span>
                            {copiedWorkerSnippet
                              ? isEn
                                ? 'Copied Worker Script!'
                                : 'Đã chép Script nhúng!'
                              : isEn
                                ? 'Sync & Copy Worker Script'
                                : 'Sinh & Chép Script nhúng'}
                          </span>
                        </button>
                      </>
                    );
                  })()}

                  {selectedDemoSite && (
                    <>
                      <button
                        type="button"
                        disabled={factoryBusy !== null}
                        onClick={() => void handleLifecycleChange('extend')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:border-emerald-600 disabled:opacity-50 whitespace-nowrap"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        <span>
                          {isEn
                            ? `+${adminSettings.demoFactory.demoTtlDays || 7}d`
                            : `Gia hạn +${adminSettings.demoFactory.demoTtlDays || 7} ngày`}
                        </span>
                      </button>

                      {selectedDemoSite.status === 'active' && (
                        <button
                          type="button"
                          disabled={factoryBusy !== null}
                          onClick={() => void handleLifecycleChange('revoke')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-500 hover:border-[#C8102E] hover:text-[#C8102E] disabled:opacity-50 whitespace-nowrap"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>{isEn ? 'Revoke' : 'Thu hồi'}</span>
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Cloudflare Worker Deployment Status (if deployed) */}
                {selectedRecord.studioPack?.cloudflareDeployment && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-950">
                    <div className="flex items-center gap-2 min-w-0">
                      <Cloud className="h-4 w-4 text-emerald-700 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold">
                          Cloudflare Worker:{' '}
                          <span className="font-mono">
                            {selectedRecord.studioPack.cloudflareDeployment.workerName}
                          </span>{' '}
                          ({selectedRecord.studioPack.cloudflareDeployment.mode.toUpperCase()})
                        </p>
                        {selectedRecord.studioPack.cloudflareDeployment.note && (
                          <p className="text-[11px] text-emerald-800">
                            {selectedRecord.studioPack.cloudflareDeployment.note}
                          </p>
                        )}
                      </div>
                    </div>
                    <a
                      href={selectedRecord.studioPack.cloudflareDeployment.subdomainUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-emerald-800 hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>{selectedRecord.studioPack.cloudflareDeployment.subdomainUrl}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}

                {/* AI Auto-Allocated Resource Plan + Domain-Specialized Advanced Features + SuperAdmin Deepening Loop */}
                {selectedRecord.studioPack && (
                  <div className="space-y-4">
                    {/* Resource Allocation Metrics Strip */}
                    {selectedRecord.studioPack.resourceAllocationPlan && (
                      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                            <Layers className="h-3.5 w-3.5 text-[#C8102E]" />
                            <span>
                              {isEn
                                ? 'AI Auto-Allocated Resources & Architecture Plan'
                                : 'AI Tự Phân bổ Tài nguyên & Kiến trúc Triển khai'}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                            RPD v{selectedRecord.studioPack.revisionCount || 1} ·{' '}
                            {selectedRecord.studioPack.resourceAllocationPlan.complexityTier.toUpperCase()}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <p className="text-[11px] text-slate-500">
                              {isEn ? 'Estimated Engineering Effort' : 'Định mức Kỹ thuật'}
                            </p>
                            <p className="mt-1 font-mono text-sm font-bold text-[#0B192C] tabular-nums">
                              {selectedRecord.studioPack.resourceAllocationPlan.estimatedBuildHours}h
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {selectedRecord.studioPack.resourceAllocationPlan.recommendedTimeline}
                            </p>
                          </div>

                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <p className="text-[11px] text-slate-500">
                              {isEn ? 'Allocated Team Roles' : 'Nhân sự Phân bổ'}
                            </p>
                            <p className="mt-1 text-xs font-semibold text-[#0B192C] leading-snug">
                              {selectedRecord.studioPack.resourceAllocationPlan.teamRoles.join(' · ')}
                            </p>
                          </div>

                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <p className="text-[11px] text-slate-500">
                              {isEn ? 'Infrastructure Bundle' : 'Hạ tầng Edge & Cloud'}
                            </p>
                            <p className="mt-1 text-xs font-semibold text-[#0B192C] leading-snug">
                              {selectedRecord.studioPack.resourceAllocationPlan.infraBundle}
                            </p>
                          </div>

                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <p className="text-[11px] text-slate-500">
                              {isEn ? 'Cross-Browser & Stack' : 'Công nghệ & Đa trình duyệt'}
                            </p>
                            <p className="mt-1 text-xs font-semibold text-[#0B192C] leading-snug">
                              {selectedRecord.studioPack.resourceAllocationPlan.recommendedStack
                                .slice(0, 2)
                                .join(' · ')}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Domain-Specialized Advanced Features Proposed by AI */}
                    {domainFeaturesDraft.length > 0 && (
                      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                              {isEn
                                ? `Domain-Specialized Advanced Features (${selectedDisplayFormData?.industry || 'Industry'})`
                                : `Tính năng Nâng cao Chuyên sâu AI đề xuất cho lĩnh vực (${selectedDisplayFormData?.industry || 'Khách hàng'})`}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {isEn
                                ? 'Toggle which advanced features to bake into the RPD and interactive Client Demo.'
                                : 'Quản trị viên tick chọn các tính năng nâng cao muốn tích hợp vào file RPD và bản Demo.'}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-[#0B192C] tabular-nums">
                            {domainFeaturesDraft.filter((f) => f.selected).length}/
                            {domainFeaturesDraft.length} {isEn ? 'selected' : 'đã chọn'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                          {domainFeaturesDraft.map((feat) => (
                            <label
                              key={feat.id}
                              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs transition-colors ${
                                feat.selected
                                  ? 'border-[#0B192C] bg-[#F8FAFC]'
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={feat.selected}
                                onChange={() => handleToggleDomainFeature(feat.id)}
                                className="mt-0.5 h-4 w-4 accent-[#C8102E] shrink-0"
                              />
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span className="font-bold text-[#0B192C]">{feat.title}</span>
                                  <span className="font-mono text-[10px] uppercase text-slate-500">
                                    · {feat.category} ({feat.priority})
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-700 leading-snug">
                                  {feat.businessImpact}
                                </p>
                                <p className="font-mono text-[10px] text-slate-500">
                                  {feat.implementationHint}
                                </p>
                              </div>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* SuperAdmin Manual Review & AI Deepening Box */}
                    <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="admin-rpd-feedback"
                          className="text-xs font-bold uppercase tracking-wider text-[#0B192C]"
                        >
                          {isEn
                            ? 'SuperAdmin Review Notes & AI Deep Integration Loop'
                            : 'Ý kiến Xét duyệt của Quản trị viên & Nhờ AI Phân tích Chuyên sâu hơn'}
                        </label>
                        {selectedRecord.studioPack.adminFeedbackHistory &&
                          selectedRecord.studioPack.adminFeedbackHistory.length > 0 && (
                            <span className="font-mono text-[11px] text-emerald-700 font-semibold tabular-nums">
                              {isEn
                                ? `${selectedRecord.studioPack.adminFeedbackHistory.length} refinement(s) integrated`
                                : `Đã nâng cấp ${selectedRecord.studioPack.adminFeedbackHistory.length} lần`}
                            </span>
                          )}
                      </div>

                      <textarea
                        id="admin-rpd-feedback"
                        rows={3}
                        value={adminReviewFeedback}
                        onChange={(e) => setAdminReviewFeedback(e.target.value)}
                        placeholder={
                          isEn
                            ? 'Add your architectural notes, pricing strategy, extra domain requirements, or UX adjustments — then click "Ask AI to Deepen & Integrate"...'
                            : 'Nhập ý kiến bổ sung, yêu cầu chỉnh sửa bố cục, tính năng đặc thù hoặc chiến lược chốt đơn — sau đó bấm "Nhờ AI phân tích tích hợp & chuyên sâu hơn"...'
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] placeholder:text-slate-400"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] text-slate-500">
                          {isEn
                            ? 'After refining, click "Design Demo" above to build responsive demo + sync GitHub + deploy Cloudflare Worker.'
                            : 'Sau khi duyệt xong bản RPD, bấm "Thiết Kế Demo" ở trên để dựng Demo đa thiết bị + đồng bộ GitHub + triển khai Cloudflare Worker.'}
                        </p>
                        <button
                          type="button"
                          disabled={factoryBusy !== null}
                          onClick={() => void handleRefineStudioPack()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132845] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                        >
                          {factoryBusy === 'refine' ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Wand2 className="h-3.5 w-3.5 text-[#C8102E]" />
                          )}
                          <span>
                            {isEn
                              ? 'Ask AI to Deepen & Integrate'
                              : 'Nhờ AI phân tích tích hợp & chuyên sâu hơn'}
                          </span>
                        </button>
                      </div>

                      {selectedRecord.studioPack.adminFeedbackHistory &&
                        selectedRecord.studioPack.adminFeedbackHistory.length > 0 && (
                          <div className="border-t border-slate-200 pt-2.5 space-y-1.5">
                            {selectedRecord.studioPack.adminFeedbackHistory.map((rev) => (
                              <div
                                key={`${rev.version}-${rev.appliedAt}`}
                                className="flex flex-wrap items-baseline gap-x-2 text-[11px] text-slate-600"
                              >
                                <span className="font-mono font-bold text-[#0B192C]">
                                  v{rev.version}
                                </span>
                                <span>{rev.summary}</span>
                              </div>
                            ))}
                          </div>
                        )}
                    </div>

                    {/* SuperAdmin Strategic Rationale & AI Studio Master Spec Tabbed Viewer */}
                    <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPackTab('rationale')}
                            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              packTab === 'rationale'
                                ? 'bg-[#0B192C] text-white'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {isEn
                              ? 'SuperAdmin Strategic Rationale'
                              : 'Giải trình cho SuperAdmin'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPackTab('spec')}
                            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              packTab === 'spec'
                                ? 'bg-[#0B192C] text-white'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {isEn
                              ? `AI Studio Master RPD (v${selectedRecord.studioPack.revisionCount || 1})`
                              : `Bản thiết kế mẫu RPD (v${selectedRecord.studioPack.revisionCount || 1})`}
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="hidden sm:inline font-mono text-[11px] text-slate-400">
                            {selectedRecord.studioPack.modelUsed}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyPack()}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
                          >
                            {copiedPackTab ? (
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>
                              {copiedPackTab ? (isEn ? 'Copied' : 'Đã chép') : isEn ? 'Copy' : 'Chép'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={handleDownloadPack}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
                          >
                            <Download className="h-3 w-3" />
                            <span>.md</span>
                          </button>
                        </div>
                      </div>

                      <pre className="max-h-80 overflow-auto p-4 font-sans text-xs leading-relaxed text-[#0B192C] whitespace-pre-wrap">
                        {activePackMarkdown}
                      </pre>
                    </div>
                  </div>
                )}
              </div>

              {/* Client Brief Details Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-xs text-slate-500 tabular-nums">
                        {selectedRecord.requestCode} ·{' '}
                        {new Date(selectedRecord.submittedAt).toLocaleString(
                          isEn ? 'en-US' : 'vi-VN'
                        )}
                      </p>
                      {selectedRecord.source === 'mock' && (
                        <span className="font-mono text-[11px] font-semibold text-amber-700">
                          MOCK SANDBOX
                        </span>
                      )}
                      {selectedRecord.piiEncrypted && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700">
                          {decryptedMap[selectedRecord.id] || selectedRecord.source === 'mock' ? (
                            <>
                              <LockOpen className="h-3 w-3" />
                              <span>
                                {isEn ? 'AES-256 Unlocked' : 'Đã giải mã AES-256'}
                              </span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-3 w-3 text-amber-600" />
                              <span className="text-amber-700">
                                {isEn ? 'Encrypted (Masked)' : 'Đang ẩn mã hóa'}
                              </span>
                            </>
                          )}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 font-display text-xl font-extrabold text-[#0B192C]">
                      {selectedDisplayFormData.brandName}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDelete(selectedRecord.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      confirmDeleteId === selectedRecord.id
                        ? 'border-[#C8102E] bg-[#C8102E] text-white'
                        : 'border-slate-200 text-slate-500 hover:border-[#C8102E] hover:text-[#C8102E]'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {confirmDeleteId === selectedRecord.id
                        ? t.admin.confirmDelete
                        : t.admin.deleteSubmissionBtn}
                    </span>
                  </button>
                </div>

                <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-slate-500">{t.step3.clientLabel}</dt>
                    <dd className="mt-0.5 font-medium text-[#0B192C]">
                      {selectedDisplayFormData.fullName} ·{' '}
                      <span className="text-slate-600">
                        {resolveContactChannelLabel(selectedDisplayFormData.contactChannel, lang)}:
                      </span>{' '}
                      <span className="tabular-nums">{selectedDisplayFormData.phoneZalo}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Email</dt>
                    <dd className="mt-0.5 font-medium text-[#0B192C]">
                      {selectedDisplayFormData.email || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.step3.typeLabel}</dt>
                    <dd className="mt-0.5 font-medium text-[#0B192C]">
                      {resolveWebsiteTypeLabel(
                        catalog,
                        selectedDisplayFormData.websiteType,
                        lang
                      )}
                      {(() => {
                        const safeRef = normalizeSafeHttpUrl(
                          selectedDisplayFormData.templateReferenceUrl || ''
                        );
                        if (!safeRef) return null;
                        return (
                          <div className="mt-1">
                            <a
                              href={safeRef}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#C8102E] hover:underline break-all"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{safeRef}</span>
                            </a>
                          </div>
                        );
                      })()}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.step3.styleLabel}</dt>
                    <dd className="mt-0.5 font-medium text-[#0B192C]">
                      {resolveVisualStyleLabel(
                        catalog,
                        selectedDisplayFormData.visualStyle,
                        lang
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">
                      {isEn ? 'Primary Goal & Timeline' : 'Mục tiêu & Tiến độ'}
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#0B192C]">
                      {resolvePrimaryGoalLabel(
                        catalog,
                        selectedDisplayFormData.primaryGoal,
                        lang
                      )}{' '}
                      ·{' '}
                      {resolveTimelineLabel(
                        catalog,
                        selectedDisplayFormData.timeline,
                        lang
                      )}
                      {selectedDisplayFormData.primaryGoal === 'goal_other' &&
                        selectedDisplayFormData.primaryGoalDetail?.trim() && (
                          <p className="mt-1 text-xs font-normal text-slate-600">
                            {selectedDisplayFormData.primaryGoalDetail.trim()}
                          </p>
                        )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.step3.domainAssetsLabel}</dt>
                    <dd className="mt-0.5 font-medium text-[#0B192C]">
                      {resolveDomainSummary(catalog, selectedDisplayFormData, lang)}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500">{t.step3.budgetLabel}</dt>
                    <dd className="mt-0.5 font-medium text-[#0B192C] tabular-nums">
                      {resolveDesignBudgetLabel(
                        catalog,
                        selectedDisplayFormData.designBudget,
                        lang
                      )}{' '}
                      ·{' '}
                      {resolveMaintenanceBudgetLabel(
                        catalog,
                        selectedDisplayFormData.maintenanceBudget,
                        lang
                      )}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500">{t.step3.featuresLabel}</dt>
                    <dd className="mt-0.5 font-medium text-[#0B192C]">
                      {resolveFeatureLabels(
                        catalog,
                        selectedDisplayFormData.features,
                        lang
                      ).join(' · ') || '—'}
                      {selectedDisplayFormData.otherFeature
                        ? ` · ${selectedDisplayFormData.otherFeature}`
                        : ''}
                    </dd>
                    {selectedDisplayFormData.features.includes('ai_web_automation') &&
                      selectedDisplayFormData.aiAutomationTasks &&
                      selectedDisplayFormData.aiAutomationTasks.length > 0 && (
                        <p className="mt-1.5 text-xs text-slate-600">
                          <span className="font-semibold text-[#0B192C]">
                            AI Auto-Pilot:
                          </span>{' '}
                          {resolveAiAutomationTaskLabels(
                            selectedDisplayFormData.aiAutomationTasks,
                            lang
                          ).join(' · ')}
                        </p>
                      )}
                  </div>
                  {selectedRecord.uploadedAssetsMeta.length > 0 && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-slate-500">
                        {isEn
                          ? 'AI Vision Optimized Image Metadata'
                          : 'Metadata ảnh tối ưu AI Vision (Đã nén)'}
                      </dt>
                      <dd className="mt-1.5 flex flex-wrap gap-2 text-xs text-slate-700">
                        {selectedRecord.uploadedAssetsMeta.map((asset, i) => (
                          <div
                            key={`${asset.name}-${i}`}
                            className="inline-flex items-center gap-2 rounded border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 font-mono tabular-nums"
                          >
                            <span>
                              {asset.name} ({asset.sizeKB || Math.max(1, Math.round(asset.size / 1024))} KB
                              {asset.width && asset.height
                                ? ` · ${asset.width}x${asset.height}${asset.aspectRatio ? ` ${asset.aspectRatio}` : ''}`
                                : ''}
                              )
                            </span>
                            {asset.extractedColors && asset.extractedColors.length > 0 && (
                              <span className="inline-flex items-center gap-1 pl-1 border-l border-slate-200">
                                {asset.extractedColors.slice(0, 4).map((hex) => (
                                  <span
                                    key={hex}
                                    title={hex}
                                    className="inline-block h-3 w-3 rounded-sm border border-slate-300"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </span>
                            )}
                          </div>
                        ))}
                      </dd>
                    </div>
                  )}
                </dl>

                {/* Inline AI Agent Workbench */}
                <div className="border-t border-slate-200 pt-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Bot className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                      <span className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                        {isEn ? 'Modular AI Agent Assistant' : 'Trợ lý AI Agent theo hồ sơ'}
                      </span>
                    </div>
                    {!edgeStatus.geminiKeyConfigured && (
                      <span className="font-mono text-[11px] text-amber-700">
                        {isEn
                          ? 'Configure GEMINI_API_KEY in server secrets to run live'
                          : 'Cần GEMINI_API_KEY ở Server/Cloudflare Secrets để chạy thật'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        {
                          id: 'triage_spam' as AiAgentId,
                          vi: 'Lọc Spam & Chấm điểm (Eco)',
                          en: 'Spam & Lead Triage (Eco)',
                        },
                        {
                          id: 'brief_analyzer' as AiAgentId,
                          vi: 'Phân tích & Đề xuất (Standard)',
                          en: 'Brief Proposal (Standard)',
                        },
                        {
                          id: 'architecture_advisor' as AiAgentId,
                          vi: 'Tư vấn Kiến trúc (Deep)',
                          en: 'Architecture Advice (Deep)',
                        },
                      ] as const
                    ).map((btn) => {
                      const isBusy = runningAgentId === btn.id;
                      const agentEnabled =
                        adminSettings.aiOrchestration.masterEnabled &&
                        Boolean(
                          adminSettings.aiOrchestration.agents.find((a) => a.id === btn.id)
                            ?.enabled
                        );
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          disabled={runningAgentId !== null || !agentEnabled}
                          onClick={() => void handleRunInlineAgent(btn.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] hover:bg-white disabled:opacity-50 whitespace-nowrap"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C8102E]" />
                          ) : btn.id === 'architecture_advisor' ? (
                            <Cpu className="h-3.5 w-3.5 text-[#C8102E]" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5 text-[#C8102E]" />
                          )}
                          <span>{isEn ? btn.en : btn.vi}</span>
                        </button>
                      );
                    })}
                  </div>

                  {displayedAiRun && (
                    <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2 text-[11px] font-mono text-slate-600 tabular-nums">
                        <span className="font-semibold text-[#0B192C]">
                          {displayedAiRun.agentId} · {displayedAiRun.modelUsed} ({displayedAiRun.effectiveTier.toUpperCase()})
                        </span>
                        <span>
                          {displayedAiRun.cacheHit
                            ? 'CACHE HIT · 0 tokens'
                            : `${displayedAiRun.totalTokens.toLocaleString()} tokens`}
                          {displayedAiRun.downgraded ? ' · AUTO-DOWNGRADED' : ''}
                        </span>
                      </div>
                      <pre className="max-h-60 overflow-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#0B192C]">
                        {displayedAiRun.outputMarkdown}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Admin Workflow Update Form */}
                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B192C]">
                        {isEn ? 'Workflow Status' : 'Trạng thái xử lý'}
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as SubmissionStatus)}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B192C]"
                      >
                        {(
                          ['new', 'demo_sent', 'in_progress', 'completed'] as SubmissionStatus[]
                        ).map((st) => (
                          <option key={st} value={st}>
                            {t.admin.statusLabels[st]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0B192C]">
                        {isEn ? 'Delivered Demo URL' : 'Link bản Demo đã gửi khách'}
                      </label>
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          type="url"
                          value={editDemoUrl}
                          onChange={(e) => setEditDemoUrl(e.target.value)}
                          placeholder="https://demoweb-....duyvo.win"
                          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B192C]"
                        />
                        {editDemoUrl.trim() && (
                          <a
                            href={editDemoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:text-[#0B192C]"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C]">
                      {isEn ? 'Internal Admin Notes' : 'Ghi chú nội bộ Admin'}
                    </label>
                    <textarea
                      rows={2}
                      value={editAdminNotes}
                      onChange={(e) => setEditAdminNotes(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Pricing quoted, Zalo follow-up date, key client remarks...'
                          : 'Đã gửi báo giá, lịch hẹn gọi Zalo, lưu ý kỹ thuật...'
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B192C]"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingWorkflow}
                      onClick={() => void handleSaveWorkflow()}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60 whitespace-nowrap"
                    >
                      {savingWorkflow ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      <span>{t.admin.saveChanges}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Flexible VI / EN / Bilingual Markdown PRD Exporter */}
              <div className="rounded-xl border border-[#0B192C]/25 bg-[#0B192C] p-5 text-white sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                      <FileCode2 className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                      <span>Google AI Studio Build Mode · Markdown PRD</span>
                    </p>
                    <h4 className="mt-1 font-display text-base font-bold text-white">
                      {isEn
                        ? 'Flexible PRD Compiler (VI / EN / Bilingual)'
                        : 'Biên dịch PRD linh hoạt (Tiếng Việt / Tiếng Anh / Song ngữ)'}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg bg-white/10 p-0.5 text-xs">
                      {(['vi', 'en', 'bilingual'] as PrdLanguage[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPrdLang(mode)}
                          className={`rounded-md px-2.5 py-1 font-semibold transition-colors whitespace-nowrap ${
                            prdLang === mode
                              ? 'bg-white text-[#0B192C]'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {t.admin.prdLangLabels[mode]}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyPrd()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:bg-slate-100 whitespace-nowrap"
                    >
                      {copiedPrd ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>{t.admin.copiedPrdBtn}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>{t.admin.copyPrdBtn}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={creatingDealRoom}
                      onClick={() => void handleCreate1LinkDealRoom()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-60 whitespace-nowrap"
                    >
                      {creatingDealRoom ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>{isEn ? '1-Link Deal Room' : 'Tạo Link Phòng Chốt Deal'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setProposalModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      <span>{isEn ? 'A4 Proposal & VietQR' : 'Báo giá A4 & VietQR'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadPrd}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t.admin.downloadPrdBtn}</span>
                    </button>
                  </div>
                </div>

                <pre className="mt-4 max-h-[380px] overflow-auto rounded-lg border border-white/15 bg-[#07111F] p-4 font-mono text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
                  {liveMarkdownPrd}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}

      {proposalModalOpen && selectedRecord && (
        <ProposalPrintModal
          record={selectedRecord}
          demoUrl={
            editDemoUrl.trim() ||
            selectedDemoSite?.subdomainUrl ||
            selectedIdentity?.subdomainUrl ||
            ''
          }
          onClose={() => setProposalModalOpen(false)}
          onNotify={onNotify}
        />
      )}

      {aiStudioBlueprintOpen && selectedRecord && selectedDisplayFormData && (
        <AiStudioDemoBlueprintModal
          isOpen={aiStudioBlueprintOpen}
          onClose={() => setAiStudioBlueprintOpen(false)}
          record={selectedRecord}
          displayFormData={selectedDisplayFormData}
          catalog={catalog}
          adminSettings={adminSettings}
          lang={lang}
          initialTab={aiStudioBlueprintTab}
          identity={selectedIdentity}
          demoSite={selectedDemoSite}
          demoFeedbacks={selectedFeedbacks}
          domainFeatures={domainFeaturesDraft}
          adminReviewFeedback={adminReviewFeedback}
          onSyncDemoUrlToWorkflow={(url) => {
            setEditDemoUrl(url);
            void persistSubmissionPatch(selectedRecord, {
              deliveredDemoUrl: url,
              status: selectedRecord.status === 'new' ? 'demo_sent' : selectedRecord.status,
            });
          }}
          onSaveToPortfolioLibrary={async (newProject: CompletedWebProject) => {
            if (!user) return;
            const currentList = sanitizeCompletedProjectsList(siteSettings.completedProjects);
            const existingIdx = currentList.findIndex(
              (p) =>
                p.id === newProject.id ||
                p.url.replace(/\/+$/, '') === newProject.url.replace(/\/+$/, '') ||
                (newProject.clientRequestCode &&
                  p.clientRequestCode === newProject.clientRequestCode)
            );
            const nextList =
              existingIdx >= 0
                ? currentList.map((p, i) =>
                    i === existingIdx ? { ...newProject, displayOrder: p.displayOrder } : p
                  )
                : [{ ...newProject, displayOrder: 1 }, ...currentList.map((p, i) => ({ ...p, displayOrder: i + 2 }))];
            const cleaned = sanitizeCompletedProjectsList(nextList);
            await savePublicConfigDoc(
              'site_settings',
              { ...siteSettings, completedProjects: cleaned },
              user.uid
            );
          }}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}

