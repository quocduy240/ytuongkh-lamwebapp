import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  Cloud,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FolderGit2,
  FolderInput,
  Globe,
  HardDrive,
  Loader2,
  Mail,
  Phone,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  createCrmProjectEvent,
  deleteCrmProject,
  deleteCrmProjectEvent,
  fetchCrmProjectDetail,
  fetchCrmProjects,
  patchCrmProject,
  patchCrmProjectEvent,
  upsertCrmProject,
} from '../../services/projectCrmService';
import type { SubmittedRecord } from '../../types/ideaForm';
import {
  PROJECT_LIFECYCLE_STAGES,
  type ProjectCrmQuickFilter,
  type ProjectCrmRecord,
  type ProjectCrmSummary,
  type ProjectCrmUpsertPayload,
  type ProjectEventCreatePayload,
  type ProjectEventPatchPayload,
  type ProjectLifecycleStage,
  type ProjectTimelineEvent,
} from '../../types/projectCrm';
import { computeInstantPackageEstimate } from '../../utils/packageEstimator';
import { downloadTextFile } from '../../utils/promptGenerator';
import { ProjectCrmEditModal } from './ProjectCrmEditModal';
import { ProjectTimelinePanel } from './ProjectTimelinePanel';

interface AdminProjectCrmTabProps {
  onNotify: (msg: string) => void;
  initialProjectId?: string | null;
  onSummaryChange?: (summary: ProjectCrmSummary) => void;
  onProjectsLoaded?: (projects: ProjectCrmRecord[]) => void;
}

function formatVndCompact(value: number): string {
  return `${Math.round(value || 0).toLocaleString('vi-VN')}đ`;
}

function todayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysYmd(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

function mapSubmissionStage(sub: SubmittedRecord): ProjectLifecycleStage {
  if (sub.status === 'completed') return 'warranty';
  if (sub.status === 'in_progress') return 'upgrading';
  if (sub.status === 'demo_sent') return 'demo';
  return 'intake';
}

export function AdminProjectCrmTab({
  onNotify,
  initialProjectId,
  onSummaryChange,
  onProjectsLoaded,
}: AdminProjectCrmTabProps) {
  const { lang, submissions, demoSites, user } = useAppContext();
  const isEn = lang === 'en';

  const [projects, setProjects] = useState<ProjectCrmRecord[]>([]);
  const [summary, setSummary] = useState<ProjectCrmSummary>({
    total: 0,
    byStage: { intake: 0, consulting: 0, demo: 0, deposit: 0, upgrading: 0, warranty: 0 },
    careDueCount: 0,
    openRevisionsTotal: 0,
    unpaidBalanceCount: 0,
    totalContractVnd: 0,
    totalPaidVnd: 0,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | ProjectLifecycleStage>('all');
  const [quickFilter, setQuickFilter] = useState<ProjectCrmQuickFilter>('all');

  const [selectedId, setSelectedId] = useState<string>(initialProjectId || '');
  const [activeProject, setActiveProject] = useState<ProjectCrmRecord | null>(null);
  const [activeEvents, setActiveEvents] = useState<ProjectTimelineEvent[]>([]);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectCrmRecord | null>(null);
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadList = useCallback(
    async (opts?: { q?: string; stage?: 'all' | ProjectLifecycleStage; quickFilter?: ProjectCrmQuickFilter }) => {
      setLoadingList(true);
      try {
        const res = await fetchCrmProjects({
          q: opts?.q !== undefined ? opts.q : searchQuery,
          stage: opts?.stage !== undefined ? opts.stage : stageFilter,
          quickFilter: opts?.quickFilter !== undefined ? opts.quickFilter : quickFilter,
        });
        setProjects(res.projects);
        setSummary(res.summary);
        onSummaryChange?.(res.summary);
        onProjectsLoaded?.(res.projects);
        setSelectedId((prev) => {
          if (initialProjectId && res.projects.some((p) => p.id === initialProjectId)) {
            return initialProjectId;
          }
          if (prev && res.projects.some((p) => p.id === prev)) return prev;
          return res.projects[0]?.id || '';
        });
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Không thể tải danh sách dự án CRM.');
      } finally {
        setLoadingList(false);
      }
    },
    [searchQuery, stageFilter, quickFilter, initialProjectId, onNotify, onSummaryChange, onProjectsLoaded]
  );

  // Sync external initialProjectId changes (e.g. from Briefs & Demos or Ctrl+K)
  useEffect(() => {
    if (initialProjectId) {
      setSelectedId(initialProjectId);
    }
  }, [initialProjectId]);

  // Debounced server-side search across BOTH project profile fields & timeline events
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadList();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadList]);

  const loadDetail = useCallback(
    async (projectId: string) => {
      if (!projectId) {
        setActiveProject(null);
        setActiveEvents([]);
        return;
      }
      setLoadingDetail(true);
      try {
        const detail = await fetchCrmProjectDetail(projectId);
        setActiveProject(detail.project);
        setActiveEvents(detail.events);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Không thể tải chi tiết dự án.');
      } finally {
        setLoadingDetail(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    void loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  const handleCopy = async (key: string, text: string, label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(isEn ? `Copied ${label}.` : `Đã sao chép ${label}.`);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      onNotify(isEn ? 'Unable to copy to clipboard.' : 'Không thể sao chép vào bộ nhớ tạm.');
    }
  };

  const handleSaveProject = async (payload: ProjectCrmUpsertPayload) => {
    setMutating(true);
    try {
      const res = await upsertCrmProject({
        ...payload,
        actorName: user?.email || payload.ownerName || 'Admin',
      });
      setEditModalOpen(false);
      setEditingProject(null);
      setSelectedId(res.project.id);
      setActiveProject(res.project);
      setActiveEvents(res.events);
      onNotify(
        res.created
          ? isEn
            ? `Created project ${res.project.brandName}.`
            : `Đã tạo hồ sơ dự án ${res.project.brandName}.`
          : isEn
            ? `Updated project ${res.project.brandName}.`
            : `Đã cập nhật hồ sơ dự án ${res.project.brandName}.`
      );
      await loadList();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi lưu hồ sơ dự án.');
    } finally {
      setMutating(false);
    }
  };

  const handleQuickStageChange = async (nextStage: ProjectLifecycleStage) => {
    if (!activeProject || activeProject.stage === nextStage) return;
    setMutating(true);
    try {
      const res = await patchCrmProject(activeProject.id, {
        stage: nextStage,
        actorName: user?.email || 'Admin',
      });
      setActiveProject(res.project);
      setActiveEvents(res.events);
      const stMeta = PROJECT_LIFECYCLE_STAGES.find((s) => s.id === nextStage);
      onNotify(
        isEn
          ? `Moved project to ${stMeta?.labelEn || nextStage}.`
          : `Đã chuyển dự án sang bước ${stMeta?.step} · ${stMeta?.labelVi}.`
      );
      await loadList();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể chuyển giai đoạn.');
    } finally {
      setMutating(false);
    }
  };

  const handleQuickCareReschedule = async (days: number) => {
    if (!activeProject) return;
    setMutating(true);
    try {
      const nextDate = addDaysYmd(days);
      const res = await patchCrmProject(activeProject.id, {
        nextCareDate: nextDate,
        actorName: user?.email || 'Admin',
      });
      setActiveProject(res.project);
      onNotify(
        isEn
          ? `Rescheduled next care reminder to ${nextDate}.`
          : `Đã đặt lịch nhắc chăm sóc tiếp theo vào ngày ${nextDate}.`
      );
      await loadList();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể cập nhật lịch chăm sóc.');
    } finally {
      setMutating(false);
    }
  };

  const handleAddEvent = async (payload: ProjectEventCreatePayload) => {
    if (!activeProject) return;
    setMutating(true);
    try {
      await createCrmProjectEvent(activeProject.id, {
        ...payload,
        actorName: user?.email || 'Admin',
      });
      await Promise.all([loadDetail(activeProject.id), loadList()]);
      onNotify(isEn ? 'Logged entry to timeline.' : 'Đã lưu mục mới vào Dòng thời gian.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể thêm mục dòng thời gian.');
    } finally {
      setMutating(false);
    }
  };

  const handlePatchEvent = async (eventId: string, payload: ProjectEventPatchPayload) => {
    if (!activeProject) return;
    setMutating(true);
    try {
      const res = await patchCrmProjectEvent(eventId, {
        ...payload,
        actorName: user?.email || 'Admin',
      });
      await Promise.all([loadDetail(activeProject.id), loadList()]);
      if (res.createdTechStep) {
        onNotify(
          isEn
            ? 'Marked revision done and logged Technical Step.'
            : 'Đã hoàn tất yêu cầu sửa và tự động ghi nhận Bước kỹ thuật!'
        );
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể cập nhật mục dòng thời gian.');
    } finally {
      setMutating(false);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!activeProject) return;
    setMutating(true);
    try {
      await deleteCrmProjectEvent(eventId);
      await Promise.all([loadDetail(activeProject.id), loadList()]);
      onNotify(isEn ? 'Deleted timeline entry.' : 'Đã xóa mục dòng thời gian.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa mục dòng thời gian.');
    } finally {
      setMutating(false);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    setMutating(true);
    try {
      await deleteCrmProject(projectId);
      setConfirmDeleteId(null);
      setActiveProject(null);
      setActiveEvents([]);
      onNotify(isEn ? 'Deleted project profile.' : 'Đã xóa hồ sơ dự án.');
      await loadList();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa dự án.');
    } finally {
      setMutating(false);
    }
  };

  const handleImportFromSubmission = async (sub: SubmittedRecord) => {
    setMutating(true);
    try {
      const linkedDemo = demoSites.find(
        (d) => d.submissionId === sub.id || d.requestCode === sub.requestCode
      );
      const est = computeInstantPackageEstimate(sub.formData, lang);
      const res = await upsertCrmProject({
        submissionId: sub.id,
        requestCode: sub.requestCode,
        clientName: sub.formData.fullName || sub.formData.brandName || 'Khách hàng mới',
        brandName: sub.formData.brandName || sub.formData.fullName || sub.requestCode,
        industry: sub.formData.industry || sub.formData.websiteType || '',
        phoneZalo: sub.formData.phoneZalo || '',
        email: sub.formData.email || '',
        contactChannel: sub.formData.contactChannel || 'Zalo',
        leadSource: 'Form Website',
        stage: mapSubmissionStage(sub),
        demoUrl: sub.deliveredDemoUrl || linkedDemo?.subdomainUrl || '',
        repoUrl: sub.workflowMeta?.gitBranchUrl || linkedDemo?.gitBranchUrl || '',
        domainName: sub.formData.existingDomain || '',
        packageScope: `${est.tierName} (${est.priceRangeLabel})`,
        contractValueVnd:
          est.tierKey === 'flagship' ? 18500000 : est.tierKey === 'growth' ? 11500000 : 6500000,
        nextAction: 'Liên hệ tư vấn chốt ý tưởng & dựng Demo',
        nextCareDate: addDaysYmd(1),
        clientVisionSummary: [
          sub.formData.businessSummary,
          sub.formData.primaryGoalDetail,
          sub.formData.freeformNotes,
        ]
          .filter(Boolean)
          .join('\n'),
        adminPrivateNotes: sub.adminNotes || '',
        initialIdeaNote: [
          sub.formData.businessSummary && `Mô tả: ${sub.formData.businessSummary}`,
          sub.formData.primaryGoalDetail && `Mục tiêu: ${sub.formData.primaryGoalDetail}`,
          sub.formData.freeformNotes && `Ghi chú khách: ${sub.formData.freeformNotes}`,
        ]
          .filter(Boolean)
          .join('\n'),
        actorName: user?.email || 'Admin',
      });
      setShowImportPanel(false);
      setSelectedId(res.project.id);
      setActiveProject(res.project);
      setActiveEvents(res.events);
      await loadList();
      onNotify(
        res.created
          ? isEn
            ? `Imported ${res.project.brandName} into 360° CRM.`
            : `Đã đồng bộ hồ sơ ${res.project.brandName} sang Quản lý Dự án 360°.`
          : isEn
            ? `Opened existing 360° CRM profile for ${res.project.brandName}.`
            : `Đã mở hồ sơ 360° hiện có của ${res.project.brandName}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi đồng bộ từ Hồ sơ Brief.');
    } finally {
      setMutating(false);
    }
  };

  const handleExportProjectSummaryMd = () => {
    if (!activeProject) return;
    const p = activeProject;
    const stageMeta = PROJECT_LIFECYCLE_STAGES.find((s) => s.id === p.stage);
    const remaining = Math.max(0, p.contractValueVnd - p.paidAmountVnd);
    const lines = [
      `# HỒ SƠ DỰ ÁN 360°: ${p.brandName} (${p.projectCode})`,
      `- Khách hàng: ${p.clientName} | SĐT/Zalo: ${p.phoneZalo || '—'} | Email: ${p.email || '—'}`,
      `- Ngành nghề: ${p.industry || '—'} | Giai đoạn: ${stageMeta?.step} · ${stageMeta?.labelVi}`,
      `- Tên miền: ${p.domainName || 'Chưa có'} (${p.domainStatus}) | Phiên bản: ${p.currentVersion}`,
      `- Link Demo: ${p.demoUrl || '—'}`,
      `- Link Live: ${p.liveUrl || '—'}`,
      `- Link GitHub: ${p.repoUrl || '—'}`,
      `- Hợp đồng: ${formatVndCompact(p.contractValueVnd)} | Đã thanh toán: ${formatVndCompact(p.paidAmountVnd)} | Còn lại: ${formatVndCompact(remaining)}`,
      `- Việc cần làm tiếp theo: ${p.nextAction || '—'} (Hạn chăm sóc: ${p.nextCareDate || '—'})`,
      '',
      '## Ý TƯỞNG & GU THẨM MỸ CỐT LÕI CỦA KHÁCH',
      p.clientVisionSummary || '(Chưa ghi chú)',
      '',
      `## DÒNG THỜI GIAN DỰ ÁN (${activeEvents.length} mục)`,
      ...activeEvents.map(
        (ev) =>
          `- [${ev.eventAt.slice(0, 10)}] [${ev.category.toUpperCase()}]${ev.isPinned ? ' [GHIM]' : ''} **${ev.title}**${ev.versionTag ? ` (${ev.versionTag})` : ''}${ev.content ? `\n  ${ev.content}` : ''}`
      ),
    ];
    downloadTextFile(`${p.projectCode}_360_summary.md`, lines.join('\n'));
    onNotify(isEn ? 'Downloaded executive project summary (.md).' : 'Đã tải bản tóm tắt tổng thể dự án (.md).');
  };

  const pinnedHighlights = useMemo(
    () => activeEvents.filter((e) => e.isPinned).slice(0, 4),
    [activeEvents]
  );

  const today = todayYmd();

  const paymentPct = useMemo(() => {
    if (!activeProject || activeProject.contractValueVnd <= 0) return 0;
    return Math.min(
      100,
      Math.round((activeProject.paidAmountVnd / activeProject.contractValueVnd) * 100)
    );
  }, [activeProject]);

  return (
    <div className="space-y-5">
      {/* Top Executive KPI & Action Bar (Flat Studio Surface) */}
      <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#C8102E]">
              WEB PROJECT CRM 360° · CLOUDFLARE D1
            </p>
            <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
              {isEn
                ? 'Clients & Web-Project Lifecycle Workspace'
                : 'Quản lý Khách hàng & Tiến trình Dự án Thiết kế Web'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowImportPanel((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
            >
              <FolderInput className="h-3.5 w-3.5 text-[#C8102E]" />
              <span>{isEn ? 'Sync from Briefs' : 'Đồng bộ từ Hồ sơ Brief'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingProject(null);
                setEditModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isEn ? 'New Project' : 'Thêm dự án mới'}</span>
            </button>
          </div>
        </div>

        {/* 4-Column Flat KPI Grid */}
        <div className="grid grid-cols-2 divide-x divide-y sm:divide-y-0 sm:grid-cols-4 divide-slate-200/70">
          <button
            type="button"
            onClick={() => {
              setStageFilter('all');
              setQuickFilter('all');
            }}
            className="px-4 py-3 text-left hover:bg-[#FAFBFD] transition-colors"
          >
            <p className="text-[11px] text-slate-500">
              {isEn ? 'Total Web Projects' : 'Tổng dự án đang theo dõi'}
            </p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-[#0B192C] tabular-nums">
              {summary.total}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setQuickFilter(quickFilter === 'care_due' ? 'all' : 'care_due')}
            className={`px-4 py-3 text-left transition-colors ${
              quickFilter === 'care_due' ? 'bg-[#C8102E]/5' : 'hover:bg-[#FAFBFD]'
            }`}
          >
            <p className="text-[11px] text-slate-500">
              {isEn ? 'Care Due / Overdue' : 'Cần chăm sóc hôm nay / Quá hạn'}
            </p>
            <p
              className={`mt-0.5 font-display text-xl font-extrabold tabular-nums ${
                summary.careDueCount > 0 ? 'text-[#C8102E]' : 'text-[#0B192C]'
              }`}
            >
              {summary.careDueCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              setQuickFilter(quickFilter === 'open_revisions' ? 'all' : 'open_revisions')
            }
            className={`px-4 py-3 text-left transition-colors ${
              quickFilter === 'open_revisions' ? 'bg-amber-50/70' : 'hover:bg-[#FAFBFD]'
            }`}
          >
            <p className="text-[11px] text-slate-500">
              {isEn ? 'Open Revision Requests' : 'Yêu cầu chỉnh sửa đang mở'}
            </p>
            <p
              className={`mt-0.5 font-display text-xl font-extrabold tabular-nums ${
                summary.openRevisionsTotal > 0 ? 'text-amber-700' : 'text-[#0B192C]'
              }`}
            >
              {summary.openRevisionsTotal}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setQuickFilter(quickFilter === 'unpaid' ? 'all' : 'unpaid')}
            className={`px-4 py-3 text-left transition-colors ${
              quickFilter === 'unpaid' ? 'bg-emerald-50/60' : 'hover:bg-[#FAFBFD]'
            }`}
          >
            <p className="text-[11px] text-slate-500">
              {isEn ? 'Collected / Contract Value' : 'Đã thu / Tổng giá trị hợp đồng'}
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold text-emerald-700 tabular-nums truncate">
              {formatVndCompact(summary.totalPaidVnd)}{' '}
              <span className="font-normal text-slate-400">
                / {formatVndCompact(summary.totalContractVnd)}
              </span>
            </p>
          </button>
        </div>

        {/* 6-Stage Pipeline Filter Ribbon */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-200/80 bg-[#FAFBFD] px-4 py-2">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              stageFilter === 'all'
                ? 'bg-[#0B192C] text-white'
                : 'text-slate-600 hover:bg-white hover:text-[#0B192C]'
            }`}
          >
            {isEn ? 'All 6 Stages' : 'Tất cả 6 bước'}{' '}
            <span className="ml-1 font-mono text-[11px] opacity-75 tabular-nums">
              {summary.total}
            </span>
          </button>

          {PROJECT_LIFECYCLE_STAGES.map((st) => {
            const active = stageFilter === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setStageFilter(st.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:bg-white hover:text-[#0B192C]'
                }`}
              >
                <span className="font-mono text-[10px] opacity-70 mr-1">{st.step}</span>
                <span>{isEn ? st.shortEn : st.shortVi}</span>
                <span className="ml-1.5 font-mono text-[11px] opacity-75 tabular-nums">
                  {summary.byStage[st.id] || 0}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Optional 1-Click Sync From Incoming Briefs Drawer */}
      {showImportPanel && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0B192C]">
                {isEn
                  ? '1-Click Import from Client Brief Submissions'
                  : 'Đồng bộ 1 chạm từ danh sách Hồ sơ yêu cầu (Briefs)'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Creates or opens the linked 360° project without re-typing client details.'
                  : 'Tự động lấy tên khách, thương hiệu, SĐT, ý tưởng ban đầu và link Demo vào CRM.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowImportPanel(false)}
              className="text-xs font-semibold text-slate-500 hover:text-[#0B192C]"
            >
              {isEn ? 'Close' : 'Đóng'}
            </button>
          </div>

          {submissions.length === 0 ? (
            <p className="py-3 text-xs text-slate-500">
              {isEn ? 'No submissions found yet.' : 'Chưa có hồ sơ khách hàng nào trong mục Hồ sơ & Demo.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-60 overflow-y-auto">
              {submissions.slice(0, 15).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  disabled={mutating}
                  onClick={() => void handleImportFromSubmission(sub)}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-left hover:border-[#0B192C] hover:bg-white transition-colors"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0B192C]">
                      {sub.formData.brandName || sub.formData.fullName}
                    </p>
                    <p className="truncate font-mono text-[11px] text-slate-500">
                      {sub.requestCode} · {sub.formData.fullName}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-[#C8102E] whitespace-nowrap">
                    {isEn ? 'Sync →' : 'Đồng bộ →'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Main Split Workspace: Left Fast-Search List + Right 360° Executive Profile & Timeline */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
        {/* LEFT COLUMN: Global Search & Scannable Project List */}
        <aside className="xl:col-span-4 rounded-xl border border-slate-200/80 bg-white overflow-hidden">
          <div className="border-b border-slate-200/80 bg-[#FAFBFD] p-3.5 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'Search client, domain, tags, OR timeline ideas...'
                    : 'Tìm tên, SĐT, tên miền, hoặc từ khóa trong ý tưởng/kỹ thuật...'
                }
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-8 text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2 text-[11px] font-semibold text-slate-400 hover:text-[#0B192C]"
                >
                  ×
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'all', vi: 'Tất cả', en: 'All' },
                    {
                      id: 'genuine_only',
                      vi: `Khách thật P1+P2${typeof summary.genuineLeadCount === 'number' ? ` (${summary.genuineLeadCount})` : ''}`,
                      en: `Genuine P1+P2${typeof summary.genuineLeadCount === 'number' ? ` (${summary.genuineLeadCount})` : ''}`,
                    },
                    {
                      id: 'hide_noise',
                      vi: `Ẩn rác P4${typeof summary.noiseLeadCount === 'number' && summary.noiseLeadCount > 0 ? ` (${summary.noiseLeadCount})` : ''}`,
                      en: `Hide P4${typeof summary.noiseLeadCount === 'number' && summary.noiseLeadCount > 0 ? ` (${summary.noiseLeadCount})` : ''}`,
                    },
                    { id: 'care_due', vi: 'Cần chăm sóc', en: 'Care Due' },
                    { id: 'open_revisions', vi: 'Có sửa mở', en: 'Open Rev' },
                    { id: 'unpaid', vi: 'Chưa tất toán', en: 'Unpaid' },
                  ] as const
                ).map((qf) => (
                  <button
                    key={qf.id}
                    type="button"
                    onClick={() => setQuickFilter(qf.id)}
                    className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                      quickFilter === qf.id
                        ? qf.id === 'genuine_only'
                          ? 'bg-[#C8102E] text-white'
                          : 'bg-[#0B192C] text-white'
                        : 'text-slate-600 hover:bg-white hover:text-[#0B192C]'
                    }`}
                  >
                    {isEn ? qf.en : qf.vi}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void loadList()}
                aria-label="Làm mới danh sách"
                className="rounded p-1 text-slate-400 hover:text-[#0B192C]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Project List Rows */}
          {loadingList && projects.length === 0 ? (
            <div className="divide-y divide-slate-100 p-3 space-y-2">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="animate-pulse py-3 space-y-2">
                  <div className="h-3.5 w-2/3 rounded bg-slate-200" />
                  <div className="h-3 w-1/2 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-3">
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'No web projects match this filter.'
                  : 'Không tìm thấy dự án nào khớp điều kiện lọc.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStageFilter('all');
                  setQuickFilter('all');
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
              >
                {isEn ? 'Reset Filters' : 'Đặt lại bộ lọc'}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 max-h-[760px] overflow-y-auto">
              {projects.map((p) => {
                const selected = p.id === selectedId;
                const stMeta = PROJECT_LIFECYCLE_STAGES.find((s) => s.id === p.stage);
                const isCareOverdue = Boolean(p.nextCareDate && p.nextCareDate < today);
                const isCareToday = Boolean(p.nextCareDate && p.nextCareDate === today);

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`w-full px-4 py-3.5 text-left transition-colors ${
                      selected
                        ? 'bg-[#0B192C]/[0.04] ring-1 ring-inset ring-[#0B192C]/15'
                        : 'bg-white hover:bg-[#FAFBFD]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-slate-500 truncate">
                        {p.projectCode}
                        {p.priority === 'vip' && (
                          <span className="ml-1.5 text-[#C8102E] font-bold">VIP</span>
                        )}
                      </span>
                      <span className="font-mono font-semibold text-[#0B192C] whitespace-nowrap">
                        {stMeta?.step} · {isEn ? stMeta?.shortEn : stMeta?.shortVi}
                      </span>
                    </div>

                    <p className="mt-1 font-display text-sm font-bold text-[#0B192C] truncate">
                      {p.brandName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {p.clientName}
                      {p.domainName ? ` · ${p.domainName}` : p.industry ? ` · ${p.industry}` : ''}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono tabular-nums">
                      {p.intentTier && (
                        <span
                          title={p.intentSummary || ''}
                          className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            p.intentTier === 'P1_URGENT'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : p.intentTier === 'P2_GENUINE'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : p.intentTier === 'P4_NOISE_TEST'
                                  ? 'bg-slate-100 text-slate-500 border border-slate-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {p.intentTier === 'P1_URGENT'
                            ? `P1 · ${p.intentScore ?? 85}đ`
                            : p.intentTier === 'P2_GENUINE'
                              ? `P2 · ${p.intentScore ?? 65}đ`
                              : p.intentTier === 'P4_NOISE_TEST'
                                ? `P4 · Noise`
                                : `P3 · ${p.intentScore ?? 45}đ`}
                        </span>
                      )}
                      {p.openRevisionsCount > 0 && (
                        <span className="font-semibold text-amber-700">
                          {p.openRevisionsCount} {isEn ? 'open rev' : 'sửa mở'}
                        </span>
                      )}
                      {isCareOverdue && (
                        <span className="font-semibold text-[#C8102E]">
                          {isEn ? 'Overdue' : 'Quá hạn'}: {p.nextCareDate}
                        </span>
                      )}
                      {isCareToday && (
                        <span className="font-semibold text-amber-700">
                          {isEn ? 'Care today' : 'Chăm sóc hôm nay'}
                        </span>
                      )}
                      {p.contractValueVnd > 0 && (
                        <span className="text-slate-500">
                          {Math.min(
                            100,
                            Math.round((p.paidAmountVnd / p.contractValueVnd) * 100)
                          )}
                          % {isEn ? 'paid' : 'thu'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* RIGHT COLUMN: 360° Executive Project Snapshot + Unified Timeline */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {loadingDetail && !activeProject ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 flex items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-[#0B192C]" />
            </div>
          ) : !activeProject ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
              <Sparkles className="mx-auto h-6 w-6 text-[#C8102E]" />
              <h3 className="font-display text-base font-bold text-[#0B192C]">
                {isEn ? 'Select or Create a Web Project' : 'Chọn một dự án hoặc Tạo mới Hồ sơ 360°'}
              </h3>
              <p className="mx-auto max-w-md text-xs text-slate-500">
                {isEn
                  ? 'Manage every client conversation, shared idea, upgrade revision, technical step, domain, and deposit in one unified place.'
                  : 'Quản lý tập trung toàn bộ liên hệ, link Demo/Live/Repo, tên miền, tiền cọc, ý tưởng khách chia sẻ và lịch sử các bước kỹ thuật đã làm.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingProject(null);
                  setEditModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? 'Create First Project' : 'Tạo hồ sơ dự án đầu tiên'}</span>
              </button>
            </div>
          ) : (
            <>
              {/* EXECUTIVE SNAPSHOT CARD (Flat Hairline Structure — ZERO Nested Cards) */}
              <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
                {/* Header Row */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-slate-500">
                      <span className="font-bold text-[#0B192C]">{activeProject.projectCode}</span>
                      {activeProject.requestCode && <span>· Brief {activeProject.requestCode}</span>}
                      <span>· {activeProject.currentVersion}</span>
                      {activeProject.priority === 'vip' && (
                        <span className="font-bold text-[#C8102E]">· VIP</span>
                      )}
                      {activeProject.intentTier && (
                        <span
                          title={activeProject.intentSummary || ''}
                          className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            activeProject.intentTier === 'P1_URGENT'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : activeProject.intentTier === 'P2_GENUINE'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : activeProject.intentTier === 'P4_NOISE_TEST'
                                  ? 'bg-slate-100 text-slate-500 border border-slate-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {activeProject.intentTier === 'P1_URGENT'
                            ? `P1 VIP · ${activeProject.intentScore ?? 85}đ`
                            : activeProject.intentTier === 'P2_GENUINE'
                              ? `P2 Khách thật · ${activeProject.intentScore ?? 65}đ`
                              : activeProject.intentTier === 'P4_NOISE_TEST'
                                ? `P4 Nhiễu/Test (${activeProject.intentScore ?? 15}đ)`
                                : `P3 Tham khảo · ${activeProject.intentScore ?? 45}đ`}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 font-display text-xl font-extrabold text-[#0B192C] truncate">
                      {activeProject.brandName}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {activeProject.clientName}
                      {activeProject.industry ? ` · ${activeProject.industry}` : ''}
                      {activeProject.ownerName ? ` · Phụ trách: ${activeProject.ownerName}` : ''}
                    </p>
                    {activeProject.intentSummary && (
                      <p className="mt-1 text-[11px] text-slate-500">
                        {isEn ? 'Behavior signal: ' : 'Tín hiệu hành vi: '}
                        <span className="text-slate-700">{activeProject.intentSummary}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProject(activeProject);
                        setEditModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132845] whitespace-nowrap"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Edit Full Profile' : 'Chỉnh sửa hồ sơ'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportProjectSummaryMd}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Export Summary' : 'Xuất tóm tắt'}</span>
                    </button>

                    {confirmDeleteId === activeProject.id ? (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8102E] bg-[#C8102E]/5 px-2.5 py-1 text-xs">
                        <button
                          type="button"
                          disabled={mutating}
                          onClick={() => void handleDeleteProject(activeProject.id)}
                          className="font-bold text-[#C8102E] hover:underline"
                        >
                          {isEn ? 'Confirm Delete' : 'Xác nhận xóa'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-slate-500 hover:text-[#0B192C]"
                        >
                          {isEn ? 'Cancel' : 'Hủy'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeProject.id)}
                        aria-label="Xóa dự án"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-[#C8102E] hover:text-[#C8102E]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Interactive 6-Stage Progress Stepper */}
                <div className="border-b border-slate-200/80 px-5 py-3.5 bg-white">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                      {isEn
                        ? '6-STAGE LIFECYCLE PIPELINE (CLICK TO ADVANCE)'
                        : 'TIẾN TRÌNH 6 GIAI ĐOẠN (BẤM ĐỂ CHUYỂN BƯỚC & TỰ GHI LỊCH SỬ)'}
                    </span>
                    {mutating && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
                    {PROJECT_LIFECYCLE_STAGES.map((st, idx) => {
                      const currentIdx = PROJECT_LIFECYCLE_STAGES.findIndex(
                        (s) => s.id === activeProject.stage
                      );
                      const isCurrent = st.id === activeProject.stage;
                      const isPassed = idx < currentIdx;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          disabled={mutating}
                          onClick={() => void handleQuickStageChange(st.id)}
                          className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                            isCurrent
                              ? 'border-[#C8102E] bg-[#C8102E] text-white'
                              : isPassed
                                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:border-emerald-400'
                                : 'border-slate-200 bg-[#FAFBFD] text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]'
                          }`}
                        >
                          <p
                            className={`font-mono text-[10px] font-bold ${
                              isCurrent
                                ? 'text-white/80'
                                : isPassed
                                  ? 'text-emerald-700'
                                  : 'text-slate-400'
                            }`}
                          >
                            {st.step}
                          </p>
                          <p className="mt-0.5 text-[11px] font-bold leading-tight truncate">
                            {isEn ? st.shortEn : st.shortVi}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 1-GLANCE EXECUTIVE SNAPSHOT: 4 Structured Flat Quadrants */}
                <div className="grid grid-cols-1 divide-y md:grid-cols-2 md:divide-y-0 md:divide-x divide-slate-200/80 border-b border-slate-200/80">
                  {/* Block 1: Contact & Identity */}
                  <div className="p-5 space-y-3 text-xs">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      01 · {isEn ? 'CONTACT & SOURCE' : 'LIÊN HỆ & PHÂN LOẠI'}
                    </p>
                    <dl className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="inline-flex items-center gap-1.5 text-slate-500">
                          <Phone className="h-3.5 w-3.5" />
                          <span>SĐT / Zalo</span>
                        </dt>
                        <dd className="flex items-center gap-1.5 font-mono font-semibold text-[#0B192C]">
                          <span>{activeProject.phoneZalo || '—'}</span>
                          {activeProject.phoneZalo && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy('phone', activeProject.phoneZalo, 'SĐT/Zalo')
                              }
                              className="text-slate-400 hover:text-[#0B192C]"
                            >
                              {copiedKey === 'phone' ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          )}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <dt className="inline-flex items-center gap-1.5 text-slate-500">
                          <Mail className="h-3.5 w-3.5" />
                          <span>Email</span>
                        </dt>
                        <dd className="flex items-center gap-1.5 font-mono text-[#0B192C] truncate">
                          <span className="truncate">{activeProject.email || '—'}</span>
                          {activeProject.email && (
                            <button
                              type="button"
                              onClick={() => void handleCopy('email', activeProject.email, 'Email')}
                              className="text-slate-400 hover:text-[#0B192C] shrink-0"
                            >
                              {copiedKey === 'email' ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          )}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-500">{isEn ? 'Channel / Source' : 'Kênh & Nguồn'}</dt>
                        <dd className="font-semibold text-[#0B192C]">
                          {activeProject.contactChannel} · {activeProject.leadSource}
                        </dd>
                      </div>

                      {activeProject.tags.length > 0 && (
                        <div className="pt-1 text-[11px] text-slate-500">
                          <span className="font-mono uppercase text-[10px] text-slate-400 mr-1.5">
                            TAGS:
                          </span>
                          <span className="font-medium text-[#0B192C]">
                            {activeProject.tags.join(' · ')}
                          </span>
                        </div>
                      )}
                    </dl>
                  </div>

                  {/* Block 2: Links, Domain & Infra (1-Click Open & Copy) */}
                  <div className="p-5 space-y-3 text-xs">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      02 · {isEn ? 'KEY LINKS & DOMAIN INFRA' : 'LIÊN KẾT QUAN TRỌNG & TÊN MIỀN'}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#0B192C]">
                        <Globe className="h-3.5 w-3.5 text-[#C8102E]" />
                        <span>{activeProject.domainName || (isEn ? 'No domain yet' : 'Chưa gắn tên miền')}</span>
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          activeProject.domainStatus === 'ssl_active'
                            ? 'text-emerald-700'
                            : activeProject.domainStatus === 'configuring_dns'
                              ? 'text-amber-700'
                              : 'text-slate-400'
                        }`}
                      >
                        {activeProject.domainStatus === 'ssl_active'
                          ? 'SSL ACTIVE'
                          : activeProject.domainStatus === 'configuring_dns'
                            ? 'DNS PENDING'
                            : 'CHƯA MUA'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: 'Demo Web', url: activeProject.demoUrl, icon: Sparkles },
                        { label: 'Website Live', url: activeProject.liveUrl, icon: Globe },
                        { label: 'GitHub Repo', url: activeProject.repoUrl, icon: FolderGit2 },
                        { label: 'Cloudflare', url: activeProject.cloudflareUrl, icon: Cloud },
                        { label: 'Deal Room', url: activeProject.dealRoomUrl, icon: ExternalLink },
                        { label: 'Drive Assets', url: activeProject.driveAssetsUrl, icon: HardDrive },
                      ].map((lnk) => {
                        const LIcon = lnk.icon;
                        return lnk.url ? (
                          <div
                            key={lnk.label}
                            className="flex items-center justify-between gap-1 rounded-md border border-slate-200 bg-[#FAFBFD] px-2.5 py-1.5"
                          >
                            <a
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 font-semibold text-[#0B192C] hover:text-[#C8102E] truncate"
                            >
                              <LIcon className="h-3 w-3 shrink-0 text-slate-500" />
                              <span className="truncate">{lnk.label}</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => void handleCopy(lnk.label, lnk.url, lnk.label)}
                              className="text-slate-400 hover:text-[#0B192C] shrink-0"
                            >
                              {copiedKey === lnk.label ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <div
                            key={lnk.label}
                            className="flex items-center gap-1.5 rounded-md border border-dashed border-slate-200 px-2.5 py-1.5 text-slate-400"
                          >
                            <LIcon className="h-3 w-3 shrink-0" />
                            <span className="truncate">{lnk.label}: —</span>
                          </div>
                        );
                      })}
                    </div>

                    <p className="text-[11px] text-slate-500">
                      {activeProject.infraProvider}
                      {activeProject.renewalDate && (
                        <span className="font-mono tabular-nums">
                          {' '}
                          · {isEn ? 'Renew' : 'Gia hạn'}: {activeProject.renewalDate}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Second Row of 1-Glance Snapshot: Financial & Care Rhythm */}
                <div className="grid grid-cols-1 divide-y md:grid-cols-2 md:divide-y-0 md:divide-x divide-slate-200/80">
                  {/* Block 3: Financials & Deposit */}
                  <div className="p-5 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        03 · {isEn ? 'CONTRACT & DEPOSIT' : 'TÀI CHÍNH & TIẾN ĐỘ CỌC'}
                      </p>
                      <span
                        className={`font-mono text-[11px] font-bold tabular-nums ${
                          paymentPct >= 100
                            ? 'text-emerald-700'
                            : paymentPct > 0
                              ? 'text-amber-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {paymentPct}%
                      </span>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full transition-all ${
                          paymentPct >= 100 ? 'bg-emerald-600' : 'bg-[#C8102E]'
                        }`}
                        style={{ width: `${paymentPct}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                      <div>
                        <p className="font-sans text-[11px] text-slate-500">
                          {isEn ? 'Contract' : 'Hợp đồng'}
                        </p>
                        <p className="font-bold text-[#0B192C]">
                          {formatVndCompact(activeProject.contractValueVnd)}
                        </p>
                      </div>
                      <div>
                        <p className="font-sans text-[11px] text-slate-500">
                          {isEn ? 'Paid' : 'Đã thu/Cọc'}
                        </p>
                        <p className="font-bold text-emerald-700">
                          {formatVndCompact(activeProject.paidAmountVnd)}
                        </p>
                      </div>
                      <div>
                        <p className="font-sans text-[11px] text-slate-500">
                          {isEn ? 'Remaining' : 'Còn lại'}
                        </p>
                        <p className="font-bold text-[#C8102E]">
                          {formatVndCompact(
                            Math.max(
                              0,
                              activeProject.contractValueVnd - activeProject.paidAmountVnd
                            )
                          )}
                        </p>
                      </div>
                    </div>

                    {activeProject.packageScope && (
                      <p className="text-[11px] text-slate-600">
                        <strong className="text-[#0B192C]">{isEn ? 'Scope' : 'Phạm vi'}:</strong>{' '}
                        {activeProject.packageScope}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-500 tabular-nums">
                      <span>
                        {isEn ? 'Closed' : 'Chốt'}: {activeProject.closedDate || '—'}
                      </span>
                      <span>
                        {isEn ? 'Target Launch' : 'Bàn giao'}:{' '}
                        {activeProject.targetLaunchDate || '—'}
                      </span>
                    </div>
                  </div>

                  {/* Block 4: Next Action, Care Rhythm & Pinned Executive Memory */}
                  <div className="p-5 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        04 · {isEn ? 'CARE RHYTHM & NEXT ACTION' : 'NHỊP CHĂM SÓC & VIỆC KẾ TIẾP'}
                      </p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={mutating}
                          onClick={() => void handleQuickCareReschedule(3)}
                          className="rounded border border-slate-200 bg-[#FAFBFD] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
                        >
                          +3d
                        </button>
                        <button
                          type="button"
                          disabled={mutating}
                          onClick={() => void handleQuickCareReschedule(7)}
                          className="rounded border border-slate-200 bg-[#FAFBFD] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
                        >
                          +7d
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums">
                        <CalendarClock
                          className={`h-3.5 w-3.5 ${
                            activeProject.nextCareDate && activeProject.nextCareDate <= today
                              ? 'text-[#C8102E]'
                              : 'text-slate-500'
                          }`}
                        />
                        <span
                          className={
                            activeProject.nextCareDate && activeProject.nextCareDate < today
                              ? 'text-[#C8102E]'
                              : activeProject.nextCareDate === today
                                ? 'text-amber-700'
                                : 'text-[#0B192C]'
                          }
                        >
                          {activeProject.nextCareDate || (isEn ? 'No reminder set' : 'Chưa đặt lịch hẹn')}
                        </span>
                      </span>

                      {activeProject.openRevisionsCount > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-700 tabular-nums">
                          <Wrench className="h-3 w-3" />
                          <span>
                            {activeProject.openRevisionsCount}{' '}
                            {isEn ? 'open revisions' : 'yêu cầu sửa đang mở'}
                          </span>
                        </span>
                      )}
                    </div>

                    <p className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs font-medium text-[#0B192C]">
                      {activeProject.nextAction || (
                        <span className="text-slate-400">
                          {isEn
                            ? 'No next action recorded yet.'
                            : 'Chưa ghi việc cần làm tiếp theo — bấm "Chỉnh sửa hồ sơ" để thêm.'}
                        </span>
                      )}
                    </p>

                    {activeProject.clientVisionSummary && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-slate-500">
                          {isEn ? 'Client Vision & Aesthetic Memory:' : 'Ý tưởng & Gu thẩm mỹ cốt lõi của khách:'}
                        </p>
                        <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                          {activeProject.clientVisionSummary}
                        </p>
                      </div>
                    )}

                    {activeProject.adminPrivateNotes && (
                      <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                        <strong className="text-slate-700">{isEn ? 'Admin note:' : 'Ghi chú nội bộ:'}</strong>{' '}
                        {activeProject.adminPrivateNotes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Pinned Timeline Highlights Strip (Instant Recall) */}
                {pinnedHighlights.length > 0 && (
                  <div className="border-t border-slate-200/80 bg-amber-50/40 px-5 py-3 space-y-2">
                    <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-amber-800">
                      <Pin className="h-3 w-3" />
                      <span>
                        {isEn
                          ? `PINNED CLIENT IDEAS & DECISIONS (${pinnedHighlights.length})`
                          : `ĐIỂM GHIM QUAN TRỌNG CỦA DỰ ÁN (${pinnedHighlights.length})`}
                      </span>
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {pinnedHighlights.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-lg border border-amber-200/80 bg-white px-3 py-2 text-xs"
                        >
                          <p className="font-bold text-[#0B192C] line-clamp-1">{item.title}</p>
                          {item.content && (
                            <p className="mt-0.5 text-[11px] text-slate-600 line-clamp-2">
                              {item.content}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeProject.nextCareDate && activeProject.nextCareDate < today && (
                  <div className="flex items-center justify-between gap-2 border-t border-[#C8102E]/20 bg-[#C8102E]/5 px-5 py-2 text-xs text-[#C8102E]">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {isEn
                          ? `Care follow-up overdue since ${activeProject.nextCareDate}.`
                          : `Lịch chăm sóc khách đã quá hạn từ ngày ${activeProject.nextCareDate}.`}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleQuickCareReschedule(2)}
                      className="font-bold underline hover:no-underline whitespace-nowrap"
                    >
                      {isEn ? 'Snooze +2d' : 'Dời +2 ngày'}
                    </button>
                  </div>
                )}
              </section>

              {/* UNIFIED PROJECT TIMELINE PANEL */}
              <ProjectTimelinePanel
                lang={lang}
                projectId={activeProject.id}
                currentVersion={activeProject.currentVersion}
                events={activeEvents}
                busy={mutating}
                onAddEvent={handleAddEvent}
                onPatchEvent={handlePatchEvent}
                onDeleteEvent={handleDeleteEvent}
              />
            </>
          )}
        </div>
      </div>

      {/* Create / Edit Full Project Profile Modal */}
      {editModalOpen && (
        <ProjectCrmEditModal
          lang={lang}
          initialProject={editingProject}
          saving={mutating}
          onClose={() => {
            setEditModalOpen(false);
            setEditingProject(null);
          }}
          onSubmit={handleSaveProject}
        />
      )}
    </div>
  );
}
