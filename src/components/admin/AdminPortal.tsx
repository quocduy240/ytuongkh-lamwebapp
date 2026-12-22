import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  FileArchive,
  FileCheck2,
  FileSpreadsheet,
  FolderKanban,
  Gift,
  Globe,
  Layers,
  Loader2,
  LogOut,
  Search,
  SearchCheck,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Sparkles,
  Tag,
  Zap,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { DEFAULT_ADMIN_SETTINGS } from '../../data/adminDefaultConfig';
import { ADMIN_EMAIL, signInAdminWithGoogle, signOutAdmin } from '../../lib/firebase';
import { fetchCrmProjects } from '../../services/projectCrmService';
import { fetchAdminRefinementOverview } from '../../services/refinementService';
import { APP_DOMAIN, BackendTabId, DemoStyleId, SubmissionStatus } from '../../types/ideaForm';
import type { ProjectCrmRecord, ProjectCrmSummary } from '../../types/projectCrm';
import type { RefinementBatch } from '../../types/refinement';
import { PlaybookDrawer } from '../PlaybookDrawer';
import { AdminAiAgentsTab } from './AdminAiAgentsTab';
import { AdminArchitectStudioTab } from './AdminArchitectStudioTab';
import { AdminCatalogTab } from './AdminCatalogTab';
import { AdminCommandPalette, AdminCommandTabItem } from './AdminCommandPalette';
import { AdminConfigTab } from './AdminConfigTab';
import { AdminContractsInvoicesTab } from './AdminContractsInvoicesTab';
import { AdminCoreHubTab } from './AdminCoreHubTab';
import { AdminCrmDevOpsTab } from './AdminCrmDevOpsTab';
import { AdminDemoSandboxTab } from './AdminDemoSandboxTab';
import { AdminPackagesPromoTab } from './AdminPackagesPromoTab';
import { AdminPlaybookTab } from './AdminPlaybookTab';
import { AdminPortfolioProjectsTab } from './AdminPortfolioProjectsTab';
import { AdminProjectCrmTab } from './AdminProjectCrmTab';
import { AdminReferralsCareTab } from './AdminReferralsCareTab';
import { AdminRefinementHubTab } from './AdminRefinementHubTab';
import { AdminSecurityEdgeTab } from './AdminSecurityEdgeTab';
import { AdminSeoStudioTab } from './AdminSeoStudioTab';
import { AdminSubmissionsTab } from './AdminSubmissionsTab';
import { lazyWithRetry } from '../../utils/lazyWithRetry';

const AdminStarterKitTab = lazyWithRetry(
  () => import('./AdminStarterKitTab').then((mod) => ({ default: mod.AdminStarterKitTab })),
  'AdminStarterKitTab'
);
const AdminAttributionGeoTab = lazyWithRetry(
  () => import('./AdminAttributionGeoTab').then((mod) => ({ default: mod.AdminAttributionGeoTab })),
  'AdminAttributionGeoTab'
);

interface AdminPortalProps {
  onBackToClient: () => void;
  onQuickTestMockData: () => void;
  onPreviewDemo: (styleId: DemoStyleId) => void;
  onPreviewCustomDemo?: (demoId: string) => void;
  onOpenClientPortal?: (portalToken: string) => void;
  onOpenCoreWorkspace?: (tab?: 'commerce' | 'cms' | 'orders' | 'modules') => void;
  onNotify: (msg: string) => void;
}

interface SidebarTabGroup {
  code: string;
  labelVi: string;
  labelEn: string;
  items: { id: BackendTabId; icon: typeof FileSpreadsheet; count?: number }[];
}

export function AdminPortal({
  onBackToClient,
  onQuickTestMockData,
  onPreviewDemo,
  onPreviewCustomDemo,
  onOpenClientPortal,
  onOpenCoreWorkspace,
  onNotify,
}: AdminPortalProps) {
  const {
    lang,
    setLang,
    t,
    user,
    authReady,
    isAdmin,
    siteSettings,
    adminSettings,
    submissions,
    demoSites,
    demoFeedbacks,
    aiRuns,
    agencyClients,
    agencyContracts,
    agencyInvoices,
    agencyReferrals,
    isMockModeActive,
    liveSubmissionsCount,
  } = useAppContext();
  const isEn = lang === 'en';
  const [activeTab, setActiveTab] = useState<BackendTabId>('submissions');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isPlaybookOpen, setIsPlaybookOpen] = useState(false);
  const [refinementReadyCount, setRefinementReadyCount] = useState(0);
  const [readyBatchesPreview, setReadyBatchesPreview] = useState<RefinementBatch[]>([]);
  const [bellOpen, setBellOpen] = useState(false);

  // Productivity enhancements: Ctrl+K palette, Today's Focus Strip & Cross-Tab Focus Handoff
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [focusStripExpanded, setFocusStripExpanded] = useState(true);
  const [focusedSubmissionId, setFocusedSubmissionId] = useState<string | null>(null);
  const [submissionFilterOverride, setSubmissionFilterOverride] = useState<
    'all' | SubmissionStatus | null
  >(null);
  const [focusedRefinementProjectKey, setFocusedRefinementProjectKey] = useState<string | null>(
    null
  );
  const [focusedCrmProjectId, setFocusedCrmProjectId] = useState<string | null>(null);
  const [crmProjectsPreview, setCrmProjectsPreview] = useState<ProjectCrmRecord[]>([]);
  const [crmSummary, setCrmSummary] = useState<ProjectCrmSummary>({
    total: 0,
    byStage: { intake: 0, consulting: 0, demo: 0, deposit: 0, upgrading: 0, warranty: 0 },
    careDueCount: 0,
    openRevisionsTotal: 0,
    unpaidBalanceCount: 0,
    totalContractVnd: 0,
    totalPaidVnd: 0,
  });

  const pollRefinementAlerts = useCallback(async () => {
    if (!user || !isAdmin) return;
    try {
      const [refData, crmData] = await Promise.all([
        fetchAdminRefinementOverview().catch(() => null),
        fetchCrmProjects().catch(() => null),
      ]);
      if (refData) {
        setRefinementReadyCount(refData.readyCount);
        setReadyBatchesPreview(
          refData.batches.filter((b) => b.status === 'ready_for_admin').slice(0, 5)
        );
      }
      if (crmData) {
        setCrmProjectsPreview(crmData.projects);
        setCrmSummary(crmData.summary);
      }
    } catch {
      // Ignore silent polling errors
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    void pollRefinementAlerts();
    const timer = window.setInterval(() => {
      void pollRefinementAlerts();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [user, isAdmin, pollRefinementAlerts]);

  // Global Ctrl+K / Cmd+K Command Palette Shortcut
  useEffect(() => {
    if (!user || !isAdmin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, isAdmin]);

  const handleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const host = window.location.hostname;
        setAuthError(
          isEn
            ? `Domain "${host}" is not yet authorized in Firebase Authentication. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`
            : `Tên miền "${host}" chưa được thêm vào danh sách Authorized Domains của Firebase Authentication. Hãy vào Firebase Console → Authentication → Settings → Authorized domains và thêm "${host}".`
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError(
          isEn
            ? 'Google Sign-In window was closed before completing.'
            : 'Cửa sổ đăng nhập Google đã được đóng trước khi hoàn tất.'
        );
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to complete Google Sign-In.'
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    onNotify(isEn ? 'Signed out of Admin Portal.' : 'Đã đăng xuất khỏi Cổng Quản trị.');
  };

  // Reorganized 3-Group Airy Studio Sidebar Navigation
  const tabGroups: SidebarTabGroup[] = useMemo(
    () => [
      {
        code: '01',
        labelVi: 'Chốt đơn & Triển khai',
        labelEn: 'Sales & Delivery',
        items: [
          { id: 'submissions', icon: FileSpreadsheet, count: submissions.length },
          { id: 'project_crm', icon: FolderKanban, count: crmSummary.total },
          { id: 'refinement_hub', icon: Zap, count: refinementReadyCount },
          { id: 'architect_studio', icon: Cpu },
          { id: 'demo_sandbox', icon: Sparkles },
          {
            id: 'portfolio_projects',
            icon: Globe,
            count: (siteSettings.completedProjects || []).length,
          },
          { id: 'core_hub', icon: ShoppingBag },
        ],
      },
      {
        code: '02',
        labelVi: 'Khách hàng & Tài chính',
        labelEn: 'Clients & Billing',
        items: [
          { id: 'crm_devops', icon: Briefcase, count: agencyClients.length },
          {
            id: 'contracts_invoices',
            icon: FileCheck2,
            count: agencyContracts.length + agencyInvoices.length,
          },
          { id: 'packages_promo', icon: Tag },
          { id: 'starter_kit', icon: FileArchive },
          { id: 'referrals_care', icon: Gift, count: agencyReferrals.length },
        ],
      },
      {
        code: '03',
        labelVi: 'AI & Hệ thống',
        labelEn: 'AI & Platform',
        items: [
          { id: 'ai_agents', icon: Bot, count: aiRuns.length },
          { id: 'seo_studio', icon: SearchCheck },
          { id: 'attribution_geo', icon: BarChart3 },
          { id: 'security_edge', icon: Shield },
          { id: 'config', icon: Sliders },
          { id: 'catalog', icon: Layers },
          { id: 'playbook', icon: BookOpen },
        ],
      },
    ],
    [
      submissions.length,
      crmSummary.total,
      refinementReadyCount,
      siteSettings.completedProjects?.length,
      agencyClients.length,
      agencyContracts.length,
      agencyInvoices.length,
      agencyReferrals.length,
      aiRuns.length,
    ]
  );

  const flatCommandTabs: AdminCommandTabItem[] = useMemo(
    () =>
      tabGroups.flatMap((group) =>
        group.items.map((item) => ({
          id: item.id,
          label: t.admin.tabs[item.id],
          groupLabel: `${group.code} · ${isEn ? group.labelEn : group.labelVi}`,
          count: item.count,
        }))
      ),
    [tabGroups, t.admin.tabs, isEn]
  );

  // Today's Priority Focus Metrics
  const focusMetrics = useMemo(() => {
    const newSubmissions = submissions.filter((s) => s.status === 'new');
    const hotLeads = submissions.filter(
      (s) =>
        s.status === 'new' &&
        (s.workflowMeta?.leadQualification?.tier === 'A' ||
          (s.workflowMeta?.leadQualification?.score || 0) >= 75)
    );
    const activeDemos = demoSites.filter((d) => d.status === 'active');
    return {
      newCount: newSubmissions.length,
      hotCount: hotLeads.length,
      activeDemosCount: activeDemos.length,
      clientSignalsCount: demoFeedbacks.length,
      firstNewId: hotLeads[0]?.id || newSubmissions[0]?.id || null,
    };
  }, [submissions, demoSites, demoFeedbacks]);

  const handleOpenProjectInRefinementHub = useCallback((projectKey: string) => {
    setFocusedRefinementProjectKey(projectKey);
    setActiveTab('refinement_hub');
  }, []);

  const handleJumpToSubmission = useCallback((submissionId: string) => {
    setSubmissionFilterOverride('all');
    setFocusedSubmissionId(submissionId);
    setActiveTab('submissions');
  }, []);

  const handleOpenProjectInCrm = useCallback((projectId: string) => {
    setFocusedCrmProjectId(projectId);
    setActiveTab('project_crm');
  }, []);

  // Auth loading state
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFBFD]">
        <Loader2 className="h-6 w-6 animate-spin text-[#0B192C]" />
      </div>
    );
  }

  // Unauthenticated or Unauthorized Gate
  if (!user || !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFBFD] p-4 sm:p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm font-extrabold text-[#0B192C]">{APP_DOMAIN}</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-[#FAFBFD] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLang('vi')}
                className={`rounded px-2 py-1 font-semibold ${
                  lang === 'vi' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded px-2 py-1 font-semibold ${
                  lang === 'en' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          <div className="mt-6">
            <div
              className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${
                user && !isAdmin
                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                  : 'border-slate-200 bg-[#0B192C] text-white'
              }`}
            >
              {user && !isAdmin ? (
                <ShieldAlert className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>

            <h1 className="mt-4 font-display text-xl font-extrabold text-[#0B192C]">
              {user && !isAdmin ? t.admin.unauthorizedTitle : t.admin.loginTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {user && !isAdmin ? t.admin.unauthorizedDesc : t.admin.loginDesc}
            </p>

            {user && !isAdmin && (
              <p className="mt-3 rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 font-mono text-xs text-slate-600">
                {user.email} ≠ {ADMIN_EMAIL}
              </p>
            )}

            {authError && (
              <p role="alert" className="mt-3 text-xs font-medium text-[#C8102E]">
                {authError}
              </p>
            )}
          </div>

          <div className="mt-6 space-y-2.5">
            {user && !isAdmin ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#132845]"
              >
                <LogOut className="h-4 w-4" />
                <span>{t.admin.signOutBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void handleLogin()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#C8102E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60"
              >
                {authLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.admin.loginBtn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackToClient}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B192C] hover:border-[#0B192C]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t.admin.backToFrontendBtn}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-[#0B192C] flex flex-col lg:flex-row">
      {/* Left Sidebar (Desktop 264px — 3 Airy Studio Groups) */}
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200/80 bg-white flex flex-col justify-between">
        <div>
          <div className="border-b border-slate-200/80 px-5 py-4">
            <p className="font-display text-base font-extrabold tracking-tight text-[#0B192C]">
              {APP_DOMAIN}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{t.admin.portalTitle}</p>
          </div>

          <nav
            className="flex lg:flex-col gap-3 overflow-x-auto p-3.5 lg:space-y-4"
            aria-label="Backend Tabs"
          >
            {tabGroups.map((group) => (
              <div key={group.code} className="flex lg:flex-col gap-1 shrink-0">
                <p className="hidden lg:flex items-center gap-1.5 px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  <span className="font-mono text-[#C8102E]">{group.code}</span>
                  <span>{isEn ? group.labelEn : group.labelVi}</span>
                </p>

                {group.items.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  const isAlertCount = tab.id === 'refinement_hub' && (tab.count || 0) > 0;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#0B192C] text-white'
                          : 'text-slate-600 hover:bg-[#FAFBFD] hover:text-[#0B192C]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active
                              ? 'text-white'
                              : isAlertCount
                                ? 'text-[#C8102E]'
                                : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{t.admin.tabs[tab.id]}</span>
                      </span>
                      {typeof tab.count === 'number' && (
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            active
                              ? 'text-slate-300'
                              : isAlertCount
                                ? 'font-bold text-[#C8102E]'
                                : 'text-slate-400'
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="hidden lg:block border-t border-slate-200/80 p-4 space-y-2.5">
          <p className="truncate font-mono text-[11px] text-slate-500">{user.email}</p>
          <button
            type="button"
            onClick={onQuickTestMockData}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors"
          >
            <Database className="h-3.5 w-3.5 text-[#C8102E]" />
            <span>{t.admin.testMockBtn}</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToClient}
              className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0B192C] transition-colors"
            >
              {t.admin.backToFrontendBtn}
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label={t.admin.signOutBtn}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-[#C8102E] hover:text-[#C8102E] transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Backend Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Studio Breadcrumb & Quick Command Bar */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <p className="text-xs text-slate-500 truncate">
              <span>{t.admin.portalTitle}</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#0B192C]">{t.admin.tabs[activeTab]}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Ctrl+K Quick Command Trigger */}
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-1.5 text-xs text-slate-500 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isEn ? 'Quick jump...' : 'Tìm nhanh hồ sơ, mục...'}
              </span>
              <kbd className="font-mono text-[10px] font-semibold text-slate-400">Ctrl+K</kbd>
            </button>

            {/* Live Refinement Batch Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setBellOpen((prev) => !prev);
                  void pollRefinementAlerts();
                }}
                aria-label={isEn ? 'Refinement notifications' : 'Thông báo đợt tinh chỉnh'}
                className={`relative inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  refinementReadyCount > 0
                    ? 'border-[#C8102E] bg-[#C8102E] text-white hover:bg-[#A50D26]'
                    : 'border-slate-200 bg-[#FAFBFD] text-[#0B192C] hover:border-[#0B192C]'
                }`}
              >
                <Bell className="h-3.5 w-3.5" />
                <span>{refinementReadyCount}</span>
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl z-40">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <span className="font-display text-xs font-bold text-[#0B192C]">
                      {isEn ? 'Ready Refinement Batches' : 'Đợt góp ý sẵn sàng nâng cấp'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setBellOpen(false);
                        setActiveTab('refinement_hub');
                      }}
                      className="text-[11px] font-semibold text-[#C8102E] hover:underline"
                    >
                      {isEn ? 'Open Launchpad' : 'Mở Launchpad'}
                    </button>
                  </div>
                  {readyBatchesPreview.length === 0 ? (
                    <p className="py-3 text-xs text-slate-500">
                      {isEn
                        ? 'No pending client refinement batches right now.'
                        : 'Hiện chưa có đợt góp ý mới nào chờ xử lý.'}
                    </p>
                  ) : (
                    <div className="mt-2 divide-y divide-slate-100">
                      {readyBatchesPreview.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setBellOpen(false);
                            handleOpenProjectInRefinementHub(b.projectKey);
                          }}
                          className="w-full py-2 text-left hover:bg-[#FAFBFD] rounded px-1"
                        >
                          <p className="text-xs font-bold text-[#0B192C] truncate">
                            {b.projectKey} · #{b.roundNumber}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {b.itemCount} {isEn ? 'pins ready' : 'điểm ghim sẵn sàng'}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Synchronized VI / EN Switcher */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-[#FAFBFD] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLang('vi')}
                className={`rounded px-2.5 py-1 font-semibold ${
                  lang === 'vi' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded px-2.5 py-1 font-semibold ${
                  lang === 'en' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                EN
              </button>
            </div>

            {/* Contextual Backend Playbook Button */}
            <button
              type="button"
              onClick={() => setIsPlaybookOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{t.admin.opsGuideBtn}</span>
            </button>

            <button
              type="button"
              onClick={onBackToClient}
              className="lg:hidden inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t.admin.backToFrontendBtn}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full space-y-6">
          {/* Today's Focus Strip (Flat Editorial Hairline Bar — Collapsible) */}
          <section
            aria-label={isEn ? "Today's Priority Focus" : 'Ưu tiên hôm nay'}
            className="rounded-xl border border-slate-200/80 bg-white overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#FAFBFD] border-b border-slate-200/70">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <span className="font-mono text-[#C8102E]">TODAY</span>
                <span>{isEn ? 'Priority Action Queue' : 'Dải Ưu Tiên Hôm Nay'}</span>
              </div>
              <button
                type="button"
                onClick={() => setFocusStripExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[#0B192C]"
              >
                <span>
                  {focusStripExpanded
                    ? isEn
                      ? 'Hide'
                      : 'Thu gọn'
                    : isEn
                      ? 'Expand'
                      : 'Mở rộng'}
                </span>
                {focusStripExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {focusStripExpanded && (
              <div className="grid grid-cols-1 divide-y divide-slate-200/70 sm:grid-cols-2 lg:grid-cols-4 sm:divide-y-0 sm:divide-x">
                <button
                  type="button"
                  onClick={() => {
                    setSubmissionFilterOverride('new');
                    if (focusMetrics.firstNewId) setFocusedSubmissionId(focusMetrics.firstNewId);
                    setActiveTab('submissions');
                  }}
                  className="group flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#FAFBFD] transition-colors"
                >
                  <div>
                    <p className="text-[11px] text-slate-500">
                      {isEn ? 'New Briefs / Hot Leads' : 'Hồ sơ mới & Lead nóng'}
                    </p>
                    <p className="mt-0.5 font-display text-lg font-extrabold text-[#0B192C] tabular-nums">
                      {focusMetrics.newCount}
                      {focusMetrics.hotCount > 0 && (
                        <span className="ml-2 font-sans text-xs font-semibold text-[#C8102E]">
                          ({focusMetrics.hotCount} Tier A)
                        </span>
                      )}
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-[#C8102E] transition-colors shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('project_crm')}
                  className="group flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#FAFBFD] transition-colors"
                >
                  <div>
                    <p className="text-[11px] text-slate-500">
                      {isEn ? 'CRM Care Due & Open Revisions' : 'Chăm sóc & Sửa mở (CRM 360°)'}
                    </p>
                    <p
                      className={`mt-0.5 font-display text-lg font-extrabold tabular-nums ${
                        crmSummary.careDueCount > 0 ? 'text-[#C8102E]' : 'text-[#0B192C]'
                      }`}
                    >
                      {crmSummary.careDueCount}
                      <span className="ml-2 font-sans text-xs font-medium text-slate-500">
                        · {crmSummary.openRevisionsTotal}{' '}
                        {isEn ? 'open rev' : 'yêu cầu sửa'}
                      </span>
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-[#C8102E] transition-colors shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('refinement_hub')}
                  className="group flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#FAFBFD] transition-colors"
                >
                  <div>
                    <p className="text-[11px] text-slate-500">
                      {isEn ? 'Matured Refinement Batches' : 'Đợt góp ý chờ Launchpad'}
                    </p>
                    <p
                      className={`mt-0.5 font-display text-lg font-extrabold tabular-nums ${
                        refinementReadyCount > 0 ? 'text-[#C8102E]' : 'text-[#0B192C]'
                      }`}
                    >
                      {refinementReadyCount}
                      <span className="ml-2 font-sans text-xs font-medium text-slate-500">
                        {refinementReadyCount > 0
                          ? isEn
                            ? 'Ready 1-Click'
                            : 'Sẵn sàng 1-Click'
                          : isEn
                            ? 'All caught up'
                            : 'Đã xử lý gọn'}
                      </span>
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-[#C8102E] transition-colors shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSubmissionFilterOverride('demo_sent');
                    setActiveTab('submissions');
                  }}
                  className="group flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#FAFBFD] transition-colors"
                >
                  <div>
                    <p className="text-[11px] text-slate-500">
                      {isEn ? 'Live Demos & Client Signals' : 'Demo đang chạy & Phản hồi'}
                    </p>
                    <p className="mt-0.5 font-display text-lg font-extrabold text-[#0B192C] tabular-nums">
                      {focusMetrics.activeDemosCount}
                      <span className="ml-2 font-sans text-xs font-medium text-slate-500">
                        · {focusMetrics.clientSignalsCount} {isEn ? 'signals' : 'tín hiệu'}
                      </span>
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-[#C8102E] transition-colors shrink-0" />
                </button>
              </div>
            )}
          </section>

          {isMockModeActive && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-[#0B192C]">
              <p className="leading-relaxed">
                <strong className="font-semibold text-amber-900">
                  {isEn
                    ? 'Sandbox Mock Data Active'
                    : 'Đang chạy chế độ Dữ liệu Giả lập (Mock Data)'}
                </strong>{' '}
                —{' '}
                {isEn
                  ? `Showing ${liveSubmissionsCount} live Firestore brief(s) + sample mock records for immediate testing.`
                  : `Đang hiển thị ${liveSubmissionsCount} hồ sơ thật từ Firestore kèm dữ liệu mẫu để bạn trải nghiệm ngay.`}
              </p>
              {activeTab !== 'security_edge' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('security_edge')}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                >
                  {isEn ? 'Configure / Switch to Live' : 'Cấu hình thông số / Tắt Mock'}
                </button>
              )}
            </div>
          )}

          {activeTab === 'submissions' && (
            <AdminSubmissionsTab
              onNotify={onNotify}
              onPreviewCustomDemo={onPreviewCustomDemo}
              initialSelectedId={focusedSubmissionId}
              initialStatusFilter={submissionFilterOverride}
              onOpenInRefinementHub={handleOpenProjectInRefinementHub}
              onOpenInProjectCrm={handleOpenProjectInCrm}
            />
          )}
          {activeTab === 'project_crm' && (
            <AdminProjectCrmTab
              onNotify={onNotify}
              initialProjectId={focusedCrmProjectId}
              onSummaryChange={setCrmSummary}
              onProjectsLoaded={setCrmProjectsPreview}
            />
          )}
          {activeTab === 'refinement_hub' && (
            <AdminRefinementHubTab
              onNotify={onNotify}
              onReadyCountChange={setRefinementReadyCount}
              initialProjectKey={focusedRefinementProjectKey}
            />
          )}
          {activeTab === 'architect_studio' && (
            <AdminArchitectStudioTab onNotify={onNotify} />
          )}
          {activeTab === 'demo_sandbox' && (
            <AdminDemoSandboxTab
              onPreviewDemo={onPreviewDemo}
              onNotify={onNotify}
            />
          )}
          {activeTab === 'portfolio_projects' && (
            <AdminPortfolioProjectsTab onNotify={onNotify} />
          )}
          {activeTab === 'core_hub' && (
            <AdminCoreHubTab
              onOpenCoreWorkspace={onOpenCoreWorkspace}
              onNotify={onNotify}
            />
          )}
          {activeTab === 'crm_devops' && (
            <AdminCrmDevOpsTab
              onNotify={onNotify}
              onOpenClientPortal={onOpenClientPortal}
            />
          )}
          {activeTab === 'contracts_invoices' && (
            <AdminContractsInvoicesTab onNotify={onNotify} />
          )}
          {activeTab === 'packages_promo' && (
            <AdminPackagesPromoTab onNotify={onNotify} />
          )}
          {activeTab === 'starter_kit' && (
            <Suspense
              fallback={
                <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
                  <Loader2 className="h-5 w-5 animate-spin text-[#0B192C]" />
                </div>
              }
            >
              <AdminStarterKitTab onNotify={onNotify} />
            </Suspense>
          )}
          {activeTab === 'referrals_care' && (
            <AdminReferralsCareTab onNotify={onNotify} />
          )}
          {activeTab === 'ai_agents' && <AdminAiAgentsTab onNotify={onNotify} />}
          {activeTab === 'seo_studio' && <AdminSeoStudioTab onNotify={onNotify} />}
          {activeTab === 'attribution_geo' && (
            <Suspense
              fallback={
                <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
                  <Loader2 className="h-5 w-5 animate-spin text-[#0B192C]" />
                </div>
              }
            >
              <AdminAttributionGeoTab onNotify={onNotify} />
            </Suspense>
          )}
          {activeTab === 'security_edge' && <AdminSecurityEdgeTab onNotify={onNotify} />}
          {activeTab === 'config' && <AdminConfigTab onNotify={onNotify} />}
          {activeTab === 'catalog' && (
            <AdminCatalogTab onPreviewDemo={onPreviewDemo} onNotify={onNotify} />
          )}
          {activeTab === 'playbook' && <AdminPlaybookTab onNotify={onNotify} />}
        </main>
      </div>

      {/* Ctrl+K Quick Command Palette */}
      <AdminCommandPalette
        isOpen={commandPaletteOpen}
        lang={lang}
        tabs={flatCommandTabs}
        submissions={submissions}
        crmProjects={crmProjectsPreview}
        refinementReadyCount={refinementReadyCount}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectTab={(tabId) => setActiveTab(tabId)}
        onSelectSubmission={handleJumpToSubmission}
        onSelectCrmProject={handleOpenProjectInCrm}
        onQuickTestMockData={onQuickTestMockData}
        onBackToClient={onBackToClient}
      />

      {/* Contextual Backend Playbook Drawer adapting to activeTab */}
      <PlaybookDrawer
        isOpen={isPlaybookOpen}
        mode="backend"
        guide={
          adminSettings.backendPlaybook[activeTab] ??
          DEFAULT_ADMIN_SETTINGS.backendPlaybook[activeTab]
        }
        onClose={() => setIsPlaybookOpen(false)}
      />
    </div>
  );
}
