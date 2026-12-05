import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardPaste,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  KeyRound,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import {
  AdminIntegrationsSettings,
  CatalogConfig,
  DemoSiteRecord,
  DomainAdvancedFeature,
  IdeaFormData,
  Language,
  ProjectIdentity,
  SubmittedRecord,
} from '../../types/ideaForm';
import {
  buildContextualDemoCredentials,
  buildDemoBlueprintFilename,
  CloudflareInfraConfig,
  DemoLoginContextMode,
  generateAiStudioCloudflareDemoMd,
  generateAiStudioQaAuditPrompts,
  generateCloudflareDeployCommands,
  generateCloudflareInfraInjectionPrompt,
  generateClientZaloDemoMessage,
  INIT_CF_PROJECT_BASH_SCRIPT,
  parseInitCfProjectOutput,
  sanitizeCloudflareProjectSlug,
  suggestCloudflareProjectSlug,
} from '../../utils/aiStudioDemoBlueprint';
import { normalizeZaloDirectUrl } from '../../utils/packageEstimator';
import { downloadTextFile } from '../../utils/promptGenerator';

interface AiStudioDemoBlueprintModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: SubmittedRecord;
  displayFormData: IdeaFormData;
  catalog: CatalogConfig;
  adminSettings: AdminIntegrationsSettings;
  lang: Language;
  identity?: ProjectIdentity | null;
  demoSite?: DemoSiteRecord;
  domainFeatures?: DomainAdvancedFeature[];
  adminReviewFeedback?: string;
  onSyncDemoUrlToWorkflow?: (demoUrl: string) => void;
  onNotify: (msg: string) => void;
}

type WorkbenchTab = 'blueprint' | 'cloudflare' | 'qa' | 'zalo';

const LOCAL_INFRA_CACHE_PREFIX = 'ytuongkh_cf_demo_infra_v1_';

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

export function AiStudioDemoBlueprintModal({
  isOpen,
  onClose,
  record,
  displayFormData,
  catalog,
  adminSettings,
  lang,
  identity,
  demoSite,
  domainFeatures = [],
  adminReviewFeedback = '',
  onSyncDemoUrlToWorkflow,
  onNotify,
}: AiStudioDemoBlueprintModalProps) {
  const isEn = lang === 'en';
  const baseDomain = adminSettings.demoFactory.wildcardBaseDomain || 'duyvo.win';
  const storageKey = `${LOCAL_INFRA_CACHE_PREFIX}${record.requestCode}`;

  const defaultSlug = useMemo(
    () => suggestCloudflareProjectSlug(displayFormData, record.requestCode),
    [displayFormData, record.requestCode]
  );

  const [activeTab, setActiveTab] = useState<WorkbenchTab>('blueprint');
  const [projectSlug, setProjectSlug] = useState<string>(defaultSlug);
  const [d1Id, setD1Id] = useState<string>('');
  const [kvId, setKvId] = useState<string>('');
  const [r2Bucket, setR2Bucket] = useState<string>(`${defaultSlug}-r2`);
  const [adminToken, setAdminToken] = useState<string>('');
  const [demoLiveUrl, setDemoLiveUrl] = useState<string>(
    record.deliveredDemoUrl || demoSite?.subdomainUrl || `https://${defaultSlug}.${baseDomain}`
  );
  const [loginMode, setLoginMode] = useState<DemoLoginContextMode>('auto');
  const [customPassword, setCustomPassword] = useState<string>('');
  const [includeZeroLlmRule, setIncludeZeroLlmRule] = useState<boolean>(true);
  const [includeQaChecklist, setIncludeQaChecklist] = useState<boolean>(true);
  const [rawCliPaste, setRawCliPaste] = useState<string>('');
  const [parseFeedback, setParseFeedback] = useState<string | null>(null);
  const [showBashScript, setShowBashScript] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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
      : defaultSlug;
    setProjectSlug(nextSlug);
    setD1Id(loaded?.d1Id || '');
    setKvId(loaded?.kvId || '');
    setR2Bucket(loaded?.r2Bucket || `${nextSlug}-r2`);
    setAdminToken(loaded?.adminToken || '');
    setDemoLiveUrl(
      loaded?.demoLiveUrl ||
        record.deliveredDemoUrl ||
        demoSite?.subdomainUrl ||
        `https://${nextSlug}.${baseDomain}`
    );
    setLoginMode(loaded?.loginMode || 'auto');
    setCustomPassword(loaded?.customPassword || '');
    setParseFeedback(null);
    setRawCliPaste('');
  }, [isOpen, storageKey, defaultSlug, record.deliveredDemoUrl, demoSite?.subdomainUrl, baseDomain]);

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
  const filename = useMemo(() => buildDemoBlueprintFilename(cleanSlug), [cleanSlug]);
  const brandName = (displayFormData.brandName || displayFormData.fullName || cleanSlug).trim();

  const infraConfig: CloudflareInfraConfig = useMemo(
    () => ({
      projectSlug: cleanSlug,
      d1Name: `${cleanSlug}-db`,
      d1Id: d1Id.trim(),
      kvTitle: `${cleanSlug}-kv`,
      kvId: kvId.trim(),
      r2Bucket: r2Bucket.trim() || `${cleanSlug}-r2`,
      adminToken: adminToken.trim(),
      demoLiveUrl: demoLiveUrl.trim() || `https://${cleanSlug}.${baseDomain}`,
    }),
    [cleanSlug, d1Id, kvId, r2Bucket, adminToken, demoLiveUrl, baseDomain]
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

  const markdownBlueprint = useMemo(
    () =>
      generateAiStudioCloudflareDemoMd({
        record,
        formData: displayFormData,
        catalog,
        projectSlug: cleanSlug,
        identity,
        domainFeatures,
        adminNotes: record.adminNotes,
        adminReviewFeedback,
        credentials,
        infra: infraConfig,
        includeZeroLlmRule,
        includeQaChecklist,
        baseDomain,
      }),
    [
      record,
      displayFormData,
      catalog,
      cleanSlug,
      identity,
      domainFeatures,
      adminReviewFeedback,
      credentials,
      infraConfig,
      includeZeroLlmRule,
      includeQaChecklist,
      baseDomain,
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

  if (!isOpen) return null;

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
          ? 'Paste your init-cf-project terminal output or CLOUDFLARE_BLUEPRINT.md first.'
          : 'Hãy dán kết quả từ Terminal (init-cf-project) hoặc nội dung CLOUDFLARE_BLUEPRINT.md vào ô trên.'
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
              <code className="text-emerald-300">init-cf-project {cleanSlug}</code>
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
                    `init-cf-project ${cleanSlug}`,
                    `Đã chép lệnh: init-cf-project ${cleanSlug}`
                  )
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
              >
                {copiedKey === 'init-cmd' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Terminal className="h-3.5 w-3.5 text-[#C8102E]" />
                )}
                <span>init-cf-project {cleanSlug}</span>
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
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
            aria-label="Quy trình Build Demo AI Studio"
          >
            {(
              [
                {
                  id: 'blueprint',
                  num: '01',
                  label: isEn ? 'Blueprint .md' : 'File Blueprint .md',
                  sub: `${markdownBlueprint.split('\n').length} dòng`,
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
                  label: isEn ? '6-Pillar QA Audit' : 'Kiểm tra 6 Trụ Cột',
                  sub: 'OWASP · Perf · UX',
                },
                {
                  id: 'zalo',
                  num: '04',
                  label: isEn ? 'Client Zalo Handoff' : 'Gửi Zalo & Login',
                  sub: credentials.modeUsed === 'email' ? 'Theo Email' : credentials.modeUsed === 'phone' ? 'Theo SĐT' : 'Token',
                },
              ] as Array<{ id: WorkbenchTab; num: string; label: string; sub: string }>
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
                      className={`font-mono text-[10px] ${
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

          {/* TAB 2: PARALLEL CLOUDFLARE INFRASTRUCTURE (init-cf-project + D1/KV/R2 INJECTION) */}
          {activeTab === 'cloudflare' && (
            <div className="space-y-5">
              {/* Step 2A: Run CLI in parallel */}
              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#C8102E]">
                      SONG SONG TRONG LÚC AI STUDIO ĐANG BUILD CODE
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
                  <code>init-cf-project {cleanSlug}</code>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        'cli-init-2',
                        `init-cf-project ${cleanSlug}`,
                        `Đã chép lệnh init-cf-project ${cleanSlug}`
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
                        Lưu thành <code>/usr/local/bin/init-cf-project</code> và chạy{' '}
                        <code>chmod +x /usr/local/bin/init-cf-project</code>:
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
                  placeholder='Dán kết quả từ lệnh init-cf-project vào đây (vd: ✅ D1 ID: ... / ✅ KV ID: ... / 🔑 ADMIN_TOKEN: ...)'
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
                      placeholder="32 ký tự hex từ init-cf-project..."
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

          {/* TAB 4: CONTEXTUAL CREDENTIALS & CLIENT ZALO HANDOFF MESSAGE */}
          {activeTab === 'zalo' && (
            <div className="space-y-4">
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
                      placeholder={`https://${cleanSlug}.${baseDomain}`}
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
                      Tin nhắn Zalo mời khách trải nghiệm Frontend & Đăng nhập Backend
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          'zalo-handoff',
                          zaloMessage,
                          'Đã chép trọn bộ tin nhắn Zalo kèm link Demo & thông tin đăng nhập Backend!'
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
        </div>
      </div>
    </div>
  );
}
