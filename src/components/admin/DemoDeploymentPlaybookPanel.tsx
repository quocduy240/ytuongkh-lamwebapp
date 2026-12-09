import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FolderKanban,
  Globe,
  Layers,
  LockOpen,
  MessageCircle,
  MessageSquarePlus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import {
  AdminIntegrationsSettings,
  CatalogConfig,
  DemoFeedbackRecord,
  DemoSiteRecord,
  DomainAdvancedFeature,
  IdeaFormData,
  Language,
  ProjectIdentity,
  SubmittedRecord,
} from '../../types/ideaForm';
import {
  buildAdminVisualBriefRationale,
  buildContextualDemoCredentials,
  buildDemoBlueprintFilename,
  DEFAULT_GEMINI_UPGRADE_TASK_URL,
  generateAiStudioCloudflareDemoMd,
  generateGeminiDemoAnalysisPrompt,
  suggestCloudflareProjectSlug,
} from '../../utils/aiStudioDemoBlueprint';
import { normalizeZaloDirectUrl } from '../../utils/packageEstimator';
import { downloadTextFile } from '../../utils/promptGenerator';
import {
  AiStudioWorkbenchTab,
  SavedUpgradeLoopState,
  UPGRADE_LOOP_STORAGE_PREFIX,
} from './AiStudioDemoBlueprintModal';

interface DemoDeploymentPlaybookPanelProps {
  record: SubmittedRecord;
  displayFormData: IdeaFormData;
  catalog: CatalogConfig;
  adminSettings: AdminIntegrationsSettings;
  lang: Language;
  isPiiLocked: boolean;
  identity?: ProjectIdentity | null;
  demoSite?: DemoSiteRecord;
  demoFeedbacks?: DemoFeedbackRecord[];
  liveRefinementCount?: number;
  domainFeatures?: DomainAdvancedFeature[];
  adminReviewFeedback?: string;
  onDecryptPii?: () => void;
  onOpenCrm360?: () => void;
  onOpenBlueprintWorkbench: (tab: AiStudioWorkbenchTab) => void;
  onPreviewLiveDemo?: () => void;
  onNotify: (msg: string) => void;
}

type SopStepId =
  | 'step1_rationale'
  | 'step2_blueprint'
  | 'step3_infra'
  | 'step4_qa_deploy'
  | 'step5_scan_zalo'
  | 'step6_refine'
  | 'step7_upgrade_loop';

const SOP_STEP_IDS: SopStepId[] = [
  'step1_rationale',
  'step2_blueprint',
  'step3_infra',
  'step4_qa_deploy',
  'step5_scan_zalo',
  'step6_refine',
  'step7_upgrade_loop',
];

const SOP_STORAGE_PREFIX = 'ytuongkh_demo_sop_v2_';
const SOP_COLLAPSED_PREF_KEY = 'ytuongkh_demo_sop_collapsed_pref_v2';

interface SavedSopState {
  completed: Partial<Record<SopStepId, boolean>>;
  updatedAt?: string;
}

export function DemoDeploymentPlaybookPanel({
  record,
  displayFormData,
  catalog,
  adminSettings,
  lang,
  isPiiLocked,
  identity,
  demoSite,
  demoFeedbacks = [],
  liveRefinementCount = 0,
  domainFeatures = [],
  adminReviewFeedback = '',
  onDecryptPii,
  onOpenCrm360,
  onOpenBlueprintWorkbench,
  onPreviewLiveDemo,
  onNotify,
}: DemoDeploymentPlaybookPanelProps) {
  const isEn = lang === 'en';
  const baseDomain = adminSettings.demoFactory.wildcardBaseDomain || 'duyvo.win';
  const aiStudioEmail = adminSettings.demoFactory.aiStudioWorkspaceEmail || 'quocduy240@gmail.com';
  const aiStudioAppsUrl = `https://aistudio.google.com/apps?authuser=${encodeURIComponent(aiStudioEmail)}`;
  const storageKey = `${SOP_STORAGE_PREFIX}${record.requestCode}`;

  const rawSuggestedSlug = useMemo(
    () => suggestCloudflareProjectSlug(displayFormData, record.requestCode),
    [displayFormData, record.requestCode]
  );

  const rationale = useMemo(
    () =>
      buildAdminVisualBriefRationale({
        record,
        formData: displayFormData,
        catalog,
        projectSlug: rawSuggestedSlug,
        baseDomain,
        explicitDemoUrl: record.deliveredDemoUrl || demoSite?.subdomainUrl,
        isPiiLocked,
      }),
    [
      record,
      displayFormData,
      catalog,
      rawSuggestedSlug,
      baseDomain,
      demoSite?.subdomainUrl,
      isPiiLocked,
    ]
  );

  const demoSlug = rationale.urlMap.demoSlug;
  const cliCommand = `init-cf-project.sh ${demoSlug}`;
  const blueprintFilename = buildDemoBlueprintFilename(demoSlug);

  const credentials = useMemo(
    () =>
      buildContextualDemoCredentials({
        formData: displayFormData,
        projectSlug: demoSlug,
        requestCode: record.requestCode,
        mode: 'auto',
      }),
    [displayFormData, demoSlug, record.requestCode]
  );

  const zaloDirectUrl = useMemo(
    () => normalizeZaloDirectUrl(displayFormData.phoneZalo || ''),
    [displayFormData.phoneZalo]
  );

  const totalFeedbackSignals = demoFeedbacks.length + liveRefinementCount;

  const [expanded, setExpanded] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOP_COLLAPSED_PREF_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [showRationaleCard, setShowRationaleCard] = useState<boolean>(true);
  const [completedMap, setCompletedMap] = useState<Partial<Record<SopStepId, boolean>>>({});
  const [copiedCli, setCopiedCli] = useState(false);
  const [upgradeLoopState, setUpgradeLoopState] = useState<SavedUpgradeLoopState>({
    currentRound: 1,
    geminiTaskUrl: DEFAULT_GEMINI_UPGRADE_TASK_URL,
    focusGoal: '',
    geminiProposalMd: '',
    history: [],
  });

  // Sync Progressive Upgrade Loop round/history from localStorage
  useEffect(() => {
    const readUpgradeState = () => {
      try {
        const raw = localStorage.getItem(`${UPGRADE_LOOP_STORAGE_PREFIX}${record.requestCode}`);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<SavedUpgradeLoopState>;
          setUpgradeLoopState({
            currentRound:
              typeof parsed.currentRound === 'number' && parsed.currentRound >= 1
                ? Math.floor(parsed.currentRound)
                : 1,
            geminiTaskUrl: parsed.geminiTaskUrl?.trim() || DEFAULT_GEMINI_UPGRADE_TASK_URL,
            focusGoal: parsed.focusGoal || '',
            geminiProposalMd: parsed.geminiProposalMd || '',
            history: Array.isArray(parsed.history) ? parsed.history : [],
          });
          return;
        }
      } catch {
        // Ignore parse errors
      }
      setUpgradeLoopState({
        currentRound: 1,
        geminiTaskUrl: DEFAULT_GEMINI_UPGRADE_TASK_URL,
        focusGoal: '',
        geminiProposalMd: '',
        history: [],
      });
    };

    readUpgradeState();
    window.addEventListener('ytuongkh:upgrade-loop-updated', readUpgradeState);
    return () => {
      window.removeEventListener('ytuongkh:upgrade-loop-updated', readUpgradeState);
    };
  }, [record.requestCode]);

  // Hydrate per-submission checklist progress from localStorage
  useEffect(() => {
    let parsed: SavedSopState | null = null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) parsed = JSON.parse(raw) as SavedSopState;
    } catch {
      parsed = null;
    }
    const base: Partial<Record<SopStepId, boolean>> = { ...(parsed?.completed || {}) };
    if (record.status === 'demo_sent' || record.deliveredDemoUrl) {
      base.step5_scan_zalo = base.step5_scan_zalo ?? true;
    }
    setCompletedMap(base);
  }, [storageKey, record.status, record.deliveredDemoUrl]);

  const persistProgress = (next: Partial<Record<SopStepId, boolean>>) => {
    setCompletedMap(next);
    try {
      const payload: SavedSopState = {
        completed: next,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  };

  const toggleStep = (stepId: SopStepId) => {
    persistProgress({
      ...completedMap,
      [stepId]: !completedMap[stepId],
    });
  };

  const markStepDone = (stepId: SopStepId) => {
    if (completedMap[stepId]) return;
    persistProgress({
      ...completedMap,
      [stepId]: true,
    });
  };

  const handleResetChecklist = () => {
    persistProgress({});
    onNotify(
      isEn
        ? `Reset 6-step Demo pipeline progress for ${record.requestCode}.`
        : `Đã đặt lại tiến độ 6 bước triển khai Demo cho hồ sơ ${record.requestCode}.`
    );
  };

  const handleToggleExpanded = () => {
    const next = !expanded;
    setExpanded(next);
    try {
      localStorage.setItem(SOP_COLLAPSED_PREF_KEY, next ? '0' : '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleQuickDownloadMd = () => {
    const hubOrigin =
      typeof window !== 'undefined' && window.location.origin.startsWith('https://')
        ? window.location.origin
        : 'https://ytuongkh.duyvo.win';

    const markdown = generateAiStudioCloudflareDemoMd({
      record,
      formData: displayFormData,
      catalog,
      projectSlug: demoSlug,
      baseDomain,
      infra: {
        projectSlug: demoSlug,
        d1Name: `${demoSlug}-db`,
        d1Id: '',
        kvTitle: `${demoSlug}-kv`,
        kvId: '',
        r2Bucket: `${demoSlug}-r2`,
        adminToken: '',
        demoLiveUrl: rationale.urlMap.demoUrl,
      },
      refinementHub: {
        projectKey: identity?.demoId || demoSlug,
        hubOrigin,
      },
      credentials,
      identity,
      domainFeatures,
      adminReviewFeedback,
      includeZeroLlmRule: true,
      includeQaChecklist: true,
    });

    downloadTextFile(markdown, blueprintFilename, 'text/markdown;charset=utf-8');
    markStepDone('step2_blueprint');
    onNotify(
      isEn
        ? `Downloaded ${blueprintFilename} (Workers+D1+KV+R2 + Auto CF Services + /gop-y) — drop into AI Studio.`
        : `Đã tải nhanh ${blueprintFilename} (đủ Workers+D1+KV+R2 + Dịch vụ CF tự động + /gop-y) — thả thẳng vào AI Studio!`
    );
  };

  const handleQuickCopyMdAndOpen = async () => {
    const hubOrigin =
      typeof window !== 'undefined' && window.location.origin.startsWith('https://')
        ? window.location.origin
        : 'https://ytuongkh.duyvo.win';

    const markdown = generateAiStudioCloudflareDemoMd({
      record,
      formData: displayFormData,
      catalog,
      projectSlug: demoSlug,
      baseDomain,
      infra: {
        projectSlug: demoSlug,
        d1Name: `${demoSlug}-db`,
        d1Id: '',
        kvTitle: `${demoSlug}-kv`,
        kvId: '',
        r2Bucket: `${demoSlug}-r2`,
        adminToken: '',
        demoLiveUrl: rationale.urlMap.demoUrl,
      },
      refinementHub: {
        projectKey: identity?.demoId || demoSlug,
        hubOrigin,
      },
      credentials,
      identity,
      domainFeatures,
      adminReviewFeedback,
      includeZeroLlmRule: true,
      includeQaChecklist: true,
    });

    try {
      await navigator.clipboard.writeText(markdown);
      markStepDone('step2_blueprint');
      onNotify(
        isEn
          ? `Copied ${blueprintFilename} — paste into AI Studio, then Push GitHub → Cloudflare!`
          : `Đã chép trọn bộ ${blueprintFilename} (${rationale.adaptiveStack.stackSummaryLine}) — dán ngay vào AI Studio rồi Push GitHub → Cloudflare!`
      );
    } catch {
      onNotify(isEn ? 'Could not access clipboard.' : 'Không thể truy cập bộ nhớ tạm.');
    }
  };

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(cliCommand);
      setCopiedCli(true);
      window.setTimeout(() => setCopiedCli(false), 1800);
      onNotify(
        isEn
          ? `Copied "${cliCommand}" — run in Terminal while AI Studio builds code.`
          : `Đã chép lệnh "${cliCommand}" — chạy song song trên Terminal trong lúc AI Studio đang build.`
      );
    } catch {
      onNotify(isEn ? 'Could not access clipboard.' : 'Không thể truy cập bộ nhớ tạm.');
    }
  };

  const handleQuickCopyGeminiAuditAndOpen = async () => {
    const promptText = generateGeminiDemoAnalysisPrompt({
      record,
      formData: displayFormData,
      projectSlug: demoSlug,
      demoLiveUrl: rationale.urlMap.demoUrl,
      productionUrl: rationale.urlMap.productionUrl,
      roundNumber: upgradeLoopState.currentRound,
      stackSummaryLine: rationale.adaptiveStack.stackSummaryLine,
      focusGoal: upgradeLoopState.focusGoal,
      previousRounds: upgradeLoopState.history,
    });
    try {
      await navigator.clipboard.writeText(promptText);
      onNotify(
        isEn
          ? `Copied Live Demo URL + Upgrade #${upgradeLoopState.currentRound} audit prompt — paste into Gemini!`
          : `Đã chép Link Demo (${rationale.urlMap.demoUrl}) + Prompt phân tích Nâng cấp #${upgradeLoopState.currentRound} & mở Task Gemini!`
      );
    } catch {
      onNotify(isEn ? 'Could not access clipboard.' : 'Không thể truy cập bộ nhớ tạm.');
    }
  };

  const completedCount = SOP_STEP_IDS.filter((id) => Boolean(completedMap[id])).length;
  const progressPercent = Math.round((completedCount / SOP_STEP_IDS.length) * 100);
  const currentNextStepId = SOP_STEP_IDS.find((id) => !completedMap[id]) || null;

  const compactLabels: Record<SopStepId, { num: string; vi: string; en: string }> = {
    step1_rationale: { num: '01', vi: 'Giải trình Brief', en: 'Brief Rationale' },
    step2_blueprint: { num: '02', vi: '1-Click CF & .md', en: '1-Click CF & .md' },
    step3_infra: { num: '03', vi: 'GitHub → CF Live', en: 'GitHub → CF Live' },
    step4_qa_deploy: { num: '04', vi: 'QA 6 Trụ cột', en: '6-Pillar QA' },
    step5_scan_zalo: { num: '05', vi: 'Quét Live & Zalo', en: 'Scan & Zalo' },
    step6_refine: { num: '06', vi: 'Góp ý → .md Sửa', en: 'Refine .md' },
    step7_upgrade_loop: {
      num: '07',
      vi: `Nâng cấp #${upgradeLoopState.currentRound}`,
      en: `Upgrade #${upgradeLoopState.currentRound}`,
    },
  };

  return (
    <section
      aria-label={
        isEn
          ? 'Visual 7-Step Demo Production, Gemini Upgrade Loop & Client Refinement Pipeline'
          : 'Quy trình 7 Bước Tạo Demo AI Studio + Cloudflare, Vòng Nâng cấp Gemini & Tinh chỉnh Khách'
      }
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Top Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#FAFBFD] px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#C8102E] shrink-0" aria-hidden="true" />
            <h3 className="font-display text-sm font-extrabold tracking-tight text-[#0B192C]">
              {isEn
                ? '7-Step Demo Pipeline — AI Studio ↔ Cloudflare ↔ Gemini Upgrade Loop'
                : 'Quy trình 7 Bước Tạo Demo, Vòng Nâng cấp Gemini & Tinh chỉnh'}
            </h3>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="font-semibold text-[#0B192C] truncate max-w-[200px]">
              {rationale.brandName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{record.requestCode}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-medium text-slate-700">
              {completedCount}/{SOP_STEP_IDS.length} {isEn ? 'done' : 'bước xong'}
            </span>
            {totalFeedbackSignals > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#C8102E] tabular-nums">
                  {totalFeedbackSignals} {isEn ? 'client comments pending' : 'góp ý khách chờ sửa'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:flex items-center gap-2">
            <div
              className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200"
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`h-full transition-all duration-200 ${
                  completedCount === SOP_STEP_IDS.length ? 'bg-emerald-600' : 'bg-[#0B192C]'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
              {progressPercent}%
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowRationaleCard((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap shrink-0"
          >
            <Layers className="h-3.5 w-3.5 text-[#C8102E]" />
            <span>{showRationaleCard ? 'Ẩn Giải trình' : 'Xem Giải trình'}</span>
          </button>

          {completedCount > 0 && (
            <button
              type="button"
              onClick={handleResetChecklist}
              title={isEn ? 'Reset step progress' : 'Đặt lại tiến độ các bước'}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleExpanded}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap shrink-0"
          >
            <span>{expanded ? (isEn ? 'Collapse' : 'Thu gọn') : isEn ? 'Open 7 Steps' : 'Mở 7 Bước'}</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Visual Admin Executive Rationale Panel ("Giải trình trực quan cho Admin") */}
      {showRationaleCard && (
        <div className="border-b border-slate-200/80 bg-white px-4 py-4 sm:px-5 space-y-4">
          {/* Row 1: 4 Scannable Executive Facts */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3">
              <p className="text-[11px] text-slate-500">Loại hình & Ngành</p>
              <p className="mt-0.5 font-display font-bold text-[#0B192C] truncate">
                {rationale.websiteTypeLabel}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600 truncate">{rationale.industryLabel}</p>
            </div>
            <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3">
              <p className="text-[11px] text-slate-500">Mức độ & Tiến độ</p>
              <p className="mt-0.5 font-display font-bold text-[#0B192C] truncate">
                {isEn ? rationale.complexityTierEn : rationale.complexityTierVi}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600 truncate">
                Mong muốn: {rationale.timelineLabel}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3">
              <p className="text-[11px] text-slate-500">Gói đề xuất & Ngân sách</p>
              <p className="mt-0.5 font-display font-bold text-[#0B192C] truncate">
                {rationale.estimatedPriceRangeVi}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600 truncate">
                Khách chọn: {rationale.budgetLabel}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3">
              <p className="text-[11px] text-slate-500">Độ ưu tiên & Tài khoản Demo</p>
              <p className="mt-0.5 font-mono font-bold text-[#0B192C] tabular-nums truncate">
                {rationale.leadScore !== null
                  ? `${rationale.leadScore}/100${rationale.leadTier ? ` · Tier ${rationale.leadTier}` : ''}`
                  : 'Hồ sơ tiêu chuẩn'}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-600 truncate">
                {credentials.loginIdentifier}
              </p>
            </div>
          </div>

          {/* Row 2: Express 4-Hop Flow + Adaptive Cloudflare Stack */}
          <div className="rounded-lg border border-slate-200 bg-[#0B192C] px-3.5 py-3 text-white space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FCA5A5]">
                  TỐC HÀNH 4 CHẠM
                </span>
                <span className="font-semibold">1-Click CF (D1+KV+R2) → Copy .md</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span className="font-semibold">AI Studio (Clean Arch)</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span className="font-semibold">GitHub Actions</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span className="font-semibold text-emerald-300">Cloudflare → Demo WebApp</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenBlueprintWorkbench('blueprint')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                >
                  <Cloud className="h-3 w-3 text-emerald-300" />
                  <span>Tạo CF &amp; Xem .md</span>
                </button>
                <a
                  href={aiStudioAppsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleQuickCopyMdAndOpen()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#C8102E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#A50D26] whitespace-nowrap"
                >
                  <Copy className="h-3 w-3" />
                  <span>Copy .md &amp; Mở AI Studio</span>
                </a>
              </div>
            </div>
            <p className="font-mono text-[11px] text-slate-300 leading-relaxed">
              Hạ tầng tự chọn cho dự án:{' '}
              <strong className="text-white">{rationale.adaptiveStack.stackSummaryLine}</strong> · Kèm sẵn{' '}
              <code>.github/workflows/deploy-cloudflare.yml</code>
            </p>
          </div>

          {/* Row 2B: Demo URL vs Production URL (Leading "demo" convention) */}
          <div className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-3.5 py-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-[#C8102E]">
                  LINK DEMO (Có chữ &ldquo;demo&rdquo; đầu):
                </span>{' '}
                <code className="font-mono font-bold text-[#0B192C] break-all">
                  {rationale.urlMap.demoUrl}
                </code>
              </div>
              <ArrowRight className="hidden sm:block h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-emerald-700">
                  LINK TRANG THẬT (Sau chốt đơn):
                </span>{' '}
                <code className="font-mono font-bold text-[#0B192C] break-all">
                  {rationale.urlMap.productionUrl}
                </code>
              </div>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{rationale.urlMap.differenceRuleVi}</p>
          </div>

          {/* Row 3: 3/10 Frontend vs 7/10 Cloudflare Architecture & Risk Checks */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3 text-xs">
            <div className="space-y-1.5">
              <p className="font-display font-bold text-[#0B192C]">
                3/10 Phần nổi (Giao diện + Góp ý khách)
              </p>
              <ul className="space-y-1 text-slate-600 list-disc pl-4 leading-relaxed">
                {rationale.frontendHighlightsVi.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-1.5">
              <p className="font-display font-bold text-[#0B192C]">
                7/10 Phần chìm (Cloudflare Code Thuần)
              </p>
              <ul className="space-y-1 text-slate-600 list-disc pl-4 leading-relaxed">
                {rationale.backendHighlightsVi.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-1.5">
              <p className="font-display font-bold text-[#0B192C]">
                Kiểm tra rủi ro trước khi dựng Demo
              </p>
              <ul className="space-y-1.5">
                {rationale.riskChecks.map((chk, idx) => (
                  <li key={idx} className="flex items-start gap-1.5 leading-relaxed">
                    {chk.level === 'warn' ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 text-amber-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    )}
                    <span className={chk.level === 'warn' ? 'text-amber-900' : 'text-slate-600'}>
                      {isEn ? chk.textEn : chk.textVi}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Compact 7-Step Progress Strip (Always visible) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 border-b border-slate-200/80 bg-white">
        {SOP_STEP_IDS.map((stepId) => {
          const done = Boolean(completedMap[stepId]);
          const isNext = currentNextStepId === stepId;
          const meta = compactLabels[stepId];
          const hasCommentsBadge = stepId === 'step6_refine' && totalFeedbackSignals > 0;
          return (
            <button
              key={stepId}
              type="button"
              onClick={() => {
                if (!expanded) setExpanded(true);
                if (stepId === 'step2_blueprint') onOpenBlueprintWorkbench('blueprint');
                else if (stepId === 'step3_infra') onOpenBlueprintWorkbench('cloudflare');
                else if (stepId === 'step4_qa_deploy') onOpenBlueprintWorkbench('qa');
                else if (stepId === 'step5_scan_zalo') onOpenBlueprintWorkbench('zalo');
                else if (stepId === 'step6_refine') onOpenBlueprintWorkbench('refine');
                else if (stepId === 'step7_upgrade_loop') onOpenBlueprintWorkbench('upgrade');
              }}
              className={`flex items-center justify-between gap-1.5 px-3 py-2.5 text-left transition-colors ${
                done
                  ? 'bg-emerald-50/40 text-emerald-800 hover:bg-emerald-50'
                  : hasCommentsBadge
                    ? 'bg-rose-50/50 text-[#C8102E] hover:bg-rose-50'
                    : isNext
                      ? 'bg-[#FAFBFD] text-[#0B192C] hover:bg-slate-100/70'
                      : 'text-slate-600 hover:bg-[#FAFBFD]'
              }`}
            >
              <span className="flex items-center gap-1 min-w-0">
                <span
                  className={`font-mono text-[11px] font-bold tabular-nums shrink-0 ${
                    done
                      ? 'text-emerald-700'
                      : isNext || hasCommentsBadge
                        ? 'text-[#C8102E]'
                        : 'text-slate-400'
                  }`}
                >
                  {meta.num}.
                </span>
                <span className="text-xs font-semibold truncate">
                  {isEn ? meta.en : meta.vi}
                </span>
              </span>
              {done ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Circle
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isNext || hasCommentsBadge ? 'text-[#C8102E]' : 'text-slate-300'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Expanded 6-Step Executable Pipeline */}
      {expanded && (
        <ol className="divide-y divide-slate-200/80">
          {/* STEP 01: Brief Verification & CRM Sync */}
          <li
            className={`px-4 py-3.5 sm:px-5 transition-colors ${
              completedMap.step1_rationale
                ? 'bg-emerald-50/20'
                : currentNextStepId === 'step1_rationale'
                  ? 'bg-[#FAFBFD]/80'
                  : 'bg-white'
            }`}
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleStep('step1_rationale')}
                  aria-label="Đánh dấu xong Bước 01"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white hover:border-[#0B192C]"
                >
                  {completedMap.step1_rationale && (
                    <Check className="h-4 w-4 text-emerald-600" strokeWidth={2.5} />
                  )}
                </button>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-xs font-bold text-[#C8102E] tabular-nums">01.</span>
                    <h4 className="font-display text-sm font-bold text-[#0B192C]">
                      Chốt Giải trình & Rà soát Thông tin Khách hàng
                    </h4>
                    <span className="text-xs text-slate-500">· ~1 phút</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {isPiiLocked
                      ? 'Hồ sơ đang mã hóa PII (AES-256-GCM). Bấm giải mã để hệ thống tự lấy đúng SĐT/Email tạo tài khoản Backend Demo & tin nhắn Zalo.'
                      : `Đã sẵn sàng cho ${rationale.brandName} · Liên hệ: ${displayFormData.phoneZalo || displayFormData.email || 'Chưa có SĐT/Email'} · Quy hoạch: ${rationale.urlMap.demoUrl} → ${rationale.urlMap.productionUrl}.`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-9 lg:pl-0 shrink-0">
                {isPiiLocked && onDecryptPii && (
                  <button
                    type="button"
                    onClick={() => {
                      onDecryptPii();
                      markStepDone('step1_rationale');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap shrink-0"
                  >
                    <LockOpen className="h-3.5 w-3.5" />
                    <span>Giải mã Brief ngay</span>
                  </button>
                )}
                {onOpenCrm360 && (
                  <button
                    type="button"
                    onClick={() => {
                      markStepDone('step1_rationale');
                      onOpenCrm360();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                  >
                    <FolderKanban className="h-3.5 w-3.5 text-slate-500" />
                    <span>Đồng bộ CRM 360°</span>
                  </button>
                )}
                {!completedMap.step1_rationale && !isPiiLocked && (
                  <button
                    type="button"
                    onClick={() => markStepDone('step1_rationale')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132845] whitespace-nowrap shrink-0"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Xác nhận đủ Brief</span>
                  </button>
                )}
              </div>
            </div>
          </li>

          {/* STEP 02: Export Hardened Blueprint .md (with embedded Comment + /gop-y) */}
          <li
            className={`px-4 py-3.5 sm:px-5 transition-colors ${
              completedMap.step2_blueprint
                ? 'bg-emerald-50/20'
                : currentNextStepId === 'step2_blueprint'
                  ? 'bg-[#FAFBFD]/80'
                  : 'bg-white'
            }`}
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleStep('step2_blueprint')}
                  aria-label="Đánh dấu xong Bước 02"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white hover:border-[#0B192C]"
                >
                  {completedMap.step2_blueprint && (
                    <Check className="h-4 w-4 text-emerald-600" strokeWidth={2.5} />
                  )}
                </button>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-xs font-bold text-[#C8102E] tabular-nums">02.</span>
                    <h4 className="font-display text-sm font-bold text-[#0B192C]">
                      1-Click Tạo CF (D1+KV+R2) → Bật Dịch vụ &amp; Token Góp ý → Xuất .md 1-Shot
                    </h4>
                    <span className="text-xs text-slate-500">· Thay init-cf-project.sh</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Bấm tạo ngay <strong>D1 + KV + R2</strong> qua Cloudflare API (hoặc tải nhanh .md), bật Token góp ý trực tiếp (<strong>Comment ghim điểm &amp; /gop-y</strong>) và xuất file <code>{blueprintFilename}</code> đầy đủ Clean Architecture 3 lớp ({rationale.adaptiveStack.stackSummaryLine}) + <code>.github/workflows/deploy-cloudflare.yml</code>.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-9 lg:pl-0 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    markStepDone('step2_blueprint');
                    onOpenBlueprintWorkbench('blueprint');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap shrink-0"
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>Tạo CF 1-Click &amp; Xuất .md</span>
                </button>
                <button
                  type="button"
                  onClick={handleQuickDownloadMd}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5 text-slate-500" />
                  <span>Tải nhanh .md</span>
                </button>
                <a
                  href={aiStudioAppsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleQuickCopyMdAndOpen()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                  <span>Copy .md &amp; Mở AI Studio</span>
                </a>
              </div>
            </div>
          </li>

          {/* STEP 03: Push GitHub -> Cloudflare Workers Builds (+ optional init-cf-project.sh) */}
          <li
            className={`px-4 py-3.5 sm:px-5 transition-colors ${
              completedMap.step3_infra
                ? 'bg-emerald-50/20'
                : currentNextStepId === 'step3_infra'
                  ? 'bg-[#FAFBFD]/80'
                  : 'bg-white'
            }`}
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleStep('step3_infra')}
                  aria-label="Đánh dấu xong Bước 03"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white hover:border-[#0B192C]"
                >
                  {completedMap.step3_infra && (
                    <Check className="h-4 w-4 text-emerald-600" strokeWidth={2.5} />
                  )}
                </button>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-xs font-bold text-[#C8102E] tabular-nums">03.</span>
                    <h4 className="font-display text-sm font-bold text-[#0B192C]">
                      AI Studio → Push GitHub → Cloudflare Auto-Deploy (GitHub Actions / Workers Builds)
                    </h4>
                    <span className="text-xs text-slate-500">· Không cần mở Terminal</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Dán file <code>.md</code> 1 lần vào AI Studio → bấm <strong>Push to GitHub</strong> → nối <strong>Cloudflare Workers Builds</strong> (<code>npm run build</code> · <code>npx wrangler deploy</code>) hoặc thêm 2 GitHub Secrets (<code>CLOUDFLARE_API_TOKEN</code>, <code>CLOUDFLARE_ACCOUNT_ID</code>) để tự chạy migration &amp; deploy. <em>Dự phòng CLI nếu chưa nạp Token API:</em>
                  </p>
                  <div className="inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-[#0B192C] px-3 py-1.5 font-mono text-xs text-slate-100">
                    <Terminal className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    <code className="truncate">{cliCommand}</code>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-9 lg:pl-0 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    markStepDone('step3_infra');
                    onOpenBlueprintWorkbench('cloudflare');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132845] whitespace-nowrap shrink-0"
                >
                  <Cloud className="h-3.5 w-3.5 text-emerald-300" />
                  <span>CI/CD &amp; Dự phòng CLI</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCli()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                >
                  {copiedCli ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-slate-500" />}
                  <span>{copiedCli ? 'Đã chép lệnh' : 'Copy CLI dự phòng'}</span>
                </button>
              </div>
            </div>
          </li>

          {/* STEP 04: 6-Pillar QA Audit & Deploy Live */}
          <li
            className={`px-4 py-3.5 sm:px-5 transition-colors ${
              completedMap.step4_qa_deploy
                ? 'bg-emerald-50/20'
                : currentNextStepId === 'step4_qa_deploy'
                  ? 'bg-[#FAFBFD]/80'
                  : 'bg-white'
            }`}
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleStep('step4_qa_deploy')}
                  aria-label="Đánh dấu xong Bước 04"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white hover:border-[#0B192C]"
                >
                  {completedMap.step4_qa_deploy && (
                    <Check className="h-4 w-4 text-emerald-600" strokeWidth={2.5} />
                  )}
                </button>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-xs font-bold text-[#C8102E] tabular-nums">04.</span>
                    <h4 className="font-display text-sm font-bold text-[#0B192C]">
                      Kiểm định QA 6 Trụ Cột (Temp 0.1–0.2) &amp; Kiểm tra Bản Live
                    </h4>
                    <span className="text-xs text-slate-500">· ~3 phút</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Chạy QA 6 Trụ cột rà soát OWASP, Zero-LLM, Mobile 375px và Clean Architecture. Xác nhận <code>migrations/0001_init.sql</code> (hoặc <code>ensureD1Schema()</code>) đã chạy, secret <code>ADMIN_TOKEN</code> đã đồng bộ, đăng nhập Backend Demo &amp; gửi thử góp ý <code>/gop-y</code> thành công.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-9 lg:pl-0 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    markStepDone('step4_qa_deploy');
                    onOpenBlueprintWorkbench('qa');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Prompt QA 6 Trụ cột</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markStepDone('step4_qa_deploy');
                    onOpenBlueprintWorkbench('cloudflare');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                >
                  <Terminal className="h-3.5 w-3.5 text-slate-500" />
                  <span>Xem Lệnh &amp; Secrets</span>
                </button>
              </div>
            </div>
          </li>

          {/* STEP 05: Auto-Scan Live Demo into Portfolio Library + Send Zalo */}
          <li
            className={`px-4 py-3.5 sm:px-5 transition-colors ${
              completedMap.step5_scan_zalo
                ? 'bg-emerald-50/20'
                : currentNextStepId === 'step5_scan_zalo'
                  ? 'bg-[#FAFBFD]/80'
                  : 'bg-white'
            }`}
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleStep('step5_scan_zalo')}
                  aria-label="Đánh dấu xong Bước 05"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white hover:border-[#0B192C]"
                >
                  {completedMap.step5_scan_zalo && (
                    <Check className="h-4 w-4 text-emerald-600" strokeWidth={2.5} />
                  )}
                </button>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-xs font-bold text-[#C8102E] tabular-nums">05.</span>
                    <h4 className="font-display text-sm font-bold text-[#0B192C]">
                      Tự Quét Link Demo Live → Lưu Thư viện Dự án & Gửi Zalo Khách
                    </h4>
                    <span className="text-xs text-slate-500">· Đồng bộ thông tin khách</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Quét tự động (100% code thuần) trang Demo vừa live để lưu vào Thư viện kèm Mã khách & Link Trang thật tương ứng, đồng thời gửi tin Zalo kèm tài khoản Backend ({credentials.loginIdentifier}) và hướng dẫn góp ý.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-9 lg:pl-0 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    markStepDone('step5_scan_zalo');
                    onOpenBlueprintWorkbench('zalo');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132845] whitespace-nowrap shrink-0"
                >
                  <Globe className="h-3.5 w-3.5 text-emerald-300" />
                  <span>Quét Live & Gửi Zalo</span>
                </button>
                {zaloDirectUrl && (
                  <a
                    href={zaloDirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => markStepDone('step5_scan_zalo')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Mở Zalo khách</span>
                  </a>
                )}
                {demoSite && onPreviewLiveDemo && (
                  <button
                    type="button"
                    onClick={onPreviewLiveDemo}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                  >
                    <Eye className="h-3.5 w-3.5 text-slate-500" />
                    <span>Xem Demo</span>
                  </button>
                )}
              </div>
            </div>
          </li>

          {/* STEP 06: Receive Client Comments -> Instant AI Studio Refinement .md */}
          <li
            className={`px-4 py-3.5 sm:px-5 transition-colors ${
              completedMap.step6_refine
                ? 'bg-emerald-50/20'
                : totalFeedbackSignals > 0
                  ? 'bg-rose-50/30'
                  : currentNextStepId === 'step6_refine'
                    ? 'bg-[#FAFBFD]/80'
                    : 'bg-white'
            }`}
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleStep('step6_refine')}
                  aria-label="Đánh dấu xong Bước 06"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white hover:border-[#0B192C]"
                >
                  {completedMap.step6_refine && (
                    <Check className="h-4 w-4 text-emerald-600" strokeWidth={2.5} />
                  )}
                </button>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-xs font-bold text-[#C8102E] tabular-nums">06.</span>
                    <h4 className="font-display text-sm font-bold text-[#0B192C]">
                      Tổng hợp Góp ý Khách hàng → Xuất .md Tinh chỉnh Tức thì (Trước Chốt đơn)
                    </h4>
                    <span className="text-xs text-slate-500">
                      · {totalFeedbackSignals > 0 ? `${totalFeedbackSignals} góp ý đã ghi nhận` : 'Vòng lặp cấp tiến'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Tự gom comment ghim điểm trên Demo, góp ý từ trang <code>/gop-y</code> và ghi chú Zalo của khách thành file <code>refine-demo-...-v2-aistudio.md</code> → dán AI Studio → Push GitHub (tự deploy lại Cloudflare) → gửi tin Zalo v2 → chốt đơn chuyển sang link thật (<code>{rationale.urlMap.productionUrl}</code>).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-9 lg:pl-0 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenBlueprintWorkbench('refine')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                    totalFeedbackSignals > 0
                      ? 'bg-[#C8102E] text-white hover:bg-[#A50D26]'
                      : 'bg-[#0B192C] text-white hover:bg-[#132845]'
                  }`}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span>
                    {totalFeedbackSignals > 0
                      ? `Mở ${totalFeedbackSignals} Góp ý & Xuất .md Sửa`
                      : 'Góp ý & Xuất .md Tinh chỉnh'}
                  </span>
                </button>
              </div>
            </div>
          </li>

          {/* STEP 07: Progressive Upgrade Loop (Gemini Audit -> .md -> AI Studio -> Deploy -> Round 1, 2, 3...) */}
          <li
            className={`px-4 py-3.5 sm:px-5 transition-colors ${
              completedMap.step7_upgrade_loop
                ? 'bg-emerald-50/20'
                : currentNextStepId === 'step7_upgrade_loop'
                  ? 'bg-[#FAFBFD]/80'
                  : 'bg-white'
            }`}
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleStep('step7_upgrade_loop')}
                  aria-label="Đánh dấu xong Bước 07"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white hover:border-[#0B192C]"
                >
                  {completedMap.step7_upgrade_loop && (
                    <Check className="h-4 w-4 text-emerald-600" strokeWidth={2.5} />
                  )}
                </button>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-xs font-bold text-[#C8102E] tabular-nums">07.</span>
                    <h4 className="font-display text-sm font-bold text-[#0B192C]">
                      Vòng lặp Nâng cấp dần (Nâng cấp #{upgradeLoopState.currentRound}: Gemini Phân tích → .md → AI Studio → Deploy)
                    </h4>
                    <span className="text-xs text-slate-500">
                      ·{' '}
                      {upgradeLoopState.history.length > 0
                        ? `Đã hoàn tất ${upgradeLoopState.history.length} vòng · Tiến bộ liên tục`
                        : 'Lặp lại Nâng cấp 1 → 2 → 3...'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Chép link Demo đang chạy (<code>{rationale.urlMap.demoUrl}</code>) gửi Task Gemini phân tích → xuất file <code>.md</code> đề xuất nâng cấp → dán vào Tab 06 để đóng gói chuẩn Anti-Regression cho AI Studio nâng cấp &amp; Deploy → lặp tiếp <strong>Nâng cấp #{upgradeLoopState.currentRound + 1}</strong> hoàn thiện dần.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-9 lg:pl-0 shrink-0">
                <a
                  href={upgradeLoopState.geminiTaskUrl || DEFAULT_GEMINI_UPGRADE_TASK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleQuickCopyGeminiAuditAndOpen()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Copy Link Demo &amp; Mở Gemini</span>
                </a>
                <button
                  type="button"
                  onClick={() => onOpenBlueprintWorkbench('upgrade')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132845] whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                  <span>Mở Vòng Nâng cấp #{upgradeLoopState.currentRound}</span>
                </button>
              </div>
            </div>
          </li>
        </ol>
      )}
    </section>
  );
}
