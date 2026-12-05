import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Code2,
  Copy,
  ExternalLink,
  FileText,
  GitBranch,
  Loader2,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Send,
  Sliders,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import type {
  RefinementAdminOverview,
  RefinementBatch,
  RefinementBatchStatus,
  RefinementProject,
} from '../../types/refinement';
import {
  buildWorkerEmbedSnippet,
  compileAndLaunchSmartRefinement,
  fetchAdminRefinementOverview,
  saveAdminRefinementProject,
  saveAdminRefinementSettings,
  updateAdminRefinementBatchStatus,
} from '../../services/refinementService';

interface AdminRefinementHubTabProps {
  onNotify: (msg: string) => void;
  onReadyCountChange?: (count: number) => void;
  initialProjectKey?: string | null;
}

const STATUS_META: Record<
  RefinementBatchStatus,
  { vi: string; en: string; toneClass: string }
> = {
  collecting: {
    vi: 'Đang gom góp ý',
    en: 'Collecting Pins',
    toneClass: 'text-amber-700',
  },
  ready_for_admin: {
    vi: 'Sẵn sàng làm việc',
    en: 'Ready to Launch',
    toneClass: 'text-[#C8102E]',
  },
  in_progress: {
    vi: 'Đang tinh chỉnh',
    en: 'In Progress',
    toneClass: 'text-blue-700',
  },
  deployed_verify: {
    vi: 'Đã deploy · Chờ nghiệm thu',
    en: 'Deployed · Verify',
    toneClass: 'text-emerald-700',
  },
  resolved: {
    vi: 'Hoàn tất vòng',
    en: 'Resolved',
    toneClass: 'text-slate-500',
  },
};

export function AdminRefinementHubTab({
  onNotify,
  onReadyCountChange,
  initialProjectKey,
}: AdminRefinementHubTabProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';

  const [overview, setOverview] = useState<RefinementAdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | RefinementBatchStatus>('all');
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [selectedProjectKey, setSelectedProjectKey] = useState<string>(initialProjectKey || '');
  const [docViewTab, setDocViewTab] = useState<'prompt' | 'consolidated'>('prompt');

  // Settings panel toggle & fields
  const [showSettings, setShowSettings] = useState(false);
  const [windowMinutes, setWindowMinutes] = useState(15);
  const [autoTriggerCount, setAutoTriggerCount] = useState(6);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [defaultAiStudioUrl, setDefaultAiStudioUrl] = useState('https://aistudio.google.com/apps');
  const [autoCopyPrompt, setAutoCopyPrompt] = useState(true);
  const [openTabsOnLaunch, setOpenTabsOnLaunch] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // New external Worker project registration drawer
  const [showNewProjectForm, setShowNewProjectForm] = useState(false);
  const [newProjKey, setNewProjKey] = useState('');
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjWorkerUrl, setNewProjWorkerUrl] = useState('');
  const [newProjGithubUrl, setNewProjGithubUrl] = useState('');
  const [newProjAiStudioUrl, setNewProjAiStudioUrl] = useState('https://aistudio.google.com/apps');

  // Editable workspace URLs for active project
  const [editGithub, setEditGithub] = useState('');
  const [editWorker, setEditWorker] = useState('');
  const [editAiStudio, setEditAiStudio] = useState('');
  const [savingLinks, setSavingLinks] = useState(false);

  // Smart Launchpad state
  const [extraAdminNote, setExtraAdminNote] = useState('');
  const [launching, setLaunching] = useState(false);
  const [compiledPromptDraft, setCompiledPromptDraft] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [blockedTabs, setBlockedTabs] = useState<
    Array<{ key: string; label: string; url: string }>
  >([]);

  const loadOverview = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setErrorMsg(null);
      try {
        const data = await fetchAdminRefinementOverview();
        setOverview(data);
        onReadyCountChange?.(data.readyCount);

        setWindowMinutes(data.settings.defaultBatchWindowMinutes);
        setAutoTriggerCount(data.settings.autoTriggerItemCount);
        setWebhookUrl(data.settings.webhookUrl);
        setDefaultAiStudioUrl(data.settings.defaultAiStudioUrl);
        setAutoCopyPrompt(data.settings.autoCopyPrompt);
        setOpenTabsOnLaunch(data.settings.openTabsOnLaunch);

        if (initialProjectKey) {
          const targetProject = data.projects.find((p) => p.projectKey === initialProjectKey);
          if (targetProject) {
            setSelectedProjectKey(targetProject.projectKey);
            const matchingBatch = data.batches.find(
              (b) => b.projectKey === targetProject.projectKey
            );
            setSelectedBatchId(matchingBatch?.id || '');
            return;
          }
        }

        if (!selectedBatchId && data.batches.length > 0) {
          const priorityBatch =
            data.batches.find((b) => b.status === 'ready_for_admin') || data.batches[0];
          setSelectedBatchId(priorityBatch.id);
          setSelectedProjectKey(priorityBatch.projectKey);
        } else if (!selectedProjectKey && data.projects.length > 0) {
          setSelectedProjectKey(data.projects[0].projectKey);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Không thể tải trung tâm tinh chỉnh.'
        );
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [onReadyCountChange, selectedBatchId, selectedProjectKey, initialProjectKey]
  );

  useEffect(() => {
    void loadOverview(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!initialProjectKey || !overview) return;
    setSelectedProjectKey(initialProjectKey);
    const matchingBatch = overview.batches.find((b) => b.projectKey === initialProjectKey);
    setSelectedBatchId(matchingBatch?.id || '');
  }, [initialProjectKey, overview]);

  const filteredBatches = useMemo(() => {
    const all = overview?.batches || [];
    if (statusFilter === 'all') return all;
    return all.filter((b) => b.status === statusFilter);
  }, [overview?.batches, statusFilter]);

  const activeBatch: RefinementBatch | null = useMemo(() => {
    const all = overview?.batches || [];
    if (selectedBatchId) {
      return all.find((b) => b.id === selectedBatchId) || null;
    }
    if (selectedProjectKey) {
      return all.find((b) => b.projectKey === selectedProjectKey) || null;
    }
    return filteredBatches[0] || null;
  }, [overview?.batches, selectedBatchId, selectedProjectKey, filteredBatches]);

  const activeProject: RefinementProject | null = useMemo(() => {
    const projects = overview?.projects || [];
    const targetKey = selectedProjectKey || activeBatch?.projectKey;
    return projects.find((p) => p.projectKey === targetKey) || projects[0] || null;
  }, [overview?.projects, activeBatch?.projectKey, selectedProjectKey]);

  useEffect(() => {
    if (activeProject) {
      setEditGithub(activeProject.githubRepoUrl || '');
      setEditWorker(activeProject.cloudflareWorkerUrl || activeProject.demoUrl || '');
      setEditAiStudio(activeProject.aistudioProjectUrl || defaultAiStudioUrl);
    }
  }, [activeProject?.projectKey, activeProject?.updatedAt, defaultAiStudioUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setCompiledPromptDraft(activeBatch?.compiledAiPrompt || '');
    setBlockedTabs([]);
  }, [activeBatch?.id, activeBatch?.compiledAiPrompt]);

  const handleSaveProjectLinks = async () => {
    if (!activeProject || savingLinks) return;
    setSavingLinks(true);
    try {
      await saveAdminRefinementProject({
        projectKey: activeProject.projectKey,
        githubRepoUrl: editGithub.trim(),
        cloudflareWorkerUrl: editWorker.trim(),
        aistudioProjectUrl: editAiStudio.trim(),
      });
      await loadOverview(true);
      onNotify(
        isEn
          ? 'Saved AI Studio, GitHub & Cloudflare Worker links.'
          : 'Đã lưu bộ 3 đường dẫn AI Studio, GitHub & Cloudflare Worker.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi lưu đường dẫn dự án.');
    } finally {
      setSavingLinks(false);
    }
  };

  const handleCreateExternalProject = async () => {
    if (!newProjKey.trim() || !newProjTitle.trim()) {
      onNotify(
        isEn
          ? 'Please enter a project key and title.'
          : 'Vui lòng nhập mã dự án và tên bản demo.'
      );
      return;
    }
    try {
      const res = await saveAdminRefinementProject({
        projectKey: newProjKey.trim(),
        title: newProjTitle.trim(),
        cloudflareWorkerUrl: newProjWorkerUrl.trim(),
        githubRepoUrl: newProjGithubUrl.trim(),
        aistudioProjectUrl: newProjAiStudioUrl.trim() || defaultAiStudioUrl,
      });
      setSelectedProjectKey(res.project.projectKey);
      setShowNewProjectForm(false);
      setNewProjKey('');
      setNewProjTitle('');
      setNewProjWorkerUrl('');
      setNewProjGithubUrl('');
      await loadOverview(true);
      onNotify(
        isEn
          ? `Registered "${res.project.title}" — copy the 1-line Worker script to enable live feedback.`
          : `Đã tạo dự án "${res.project.title}" — sao chép 1 dòng Script để nhúng lên Cloudflare Worker ngay!`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể tạo dự án mới.');
    }
  };

  const handleSaveSettings = async (testWebhook = false) => {
    setSavingSettings(true);
    try {
      const res = await saveAdminRefinementSettings({
        defaultBatchWindowMinutes: windowMinutes,
        autoTriggerItemCount: autoTriggerCount,
        webhookUrl: webhookUrl.trim(),
        defaultAiStudioUrl: defaultAiStudioUrl.trim(),
        autoCopyPrompt,
        openTabsOnLaunch,
        testWebhook,
      });
      await loadOverview(true);
      if (testWebhook) {
        onNotify(
          res.testResult?.ok
            ? isEn
              ? `Webhook test succeeded (HTTP ${res.testResult.httpStatus}).`
              : `Gửi thử Webhook thành công (HTTP ${res.testResult.httpStatus}).`
            : res.testResult?.error || 'Không gửi được tín hiệu Webhook thử nghiệm.'
        );
      } else {
        onNotify(
          isEn
            ? 'Refinement timer & notification settings saved.'
            : 'Đã lưu cấu hình thời gian gom đợt và thông báo Webhook.'
        );
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi lưu cấu hình.');
    } finally {
      setSavingSettings(false);
    }
  };

  /**
   * 1-Click Smart Launchpad Workflow:
   * 1. Synchronously within the user click gesture, opens configured workspace tabs
   *    (AI Studio Project, GitHub Repo Demo, Cloudflare Worker Live) so browsers allow popups.
   * 2. Saves any unsaved workspace URLs and invokes server-side Gemini 4 Hydrogen to compile
   *    all client feedback pins into an AI-Studio-ready Master Upgrade Prompt.
   * 3. Automatically copies the compiled prompt into the clipboard for instant Ctrl+V paste.
   */
  const handleOneClickSmartLaunch = async () => {
    if (!activeBatch || !activeProject || launching) return;

    const tabsToOpen: Array<{ key: string; label: string; url: string }> = [];
    const targetAiStudio = editAiStudio.trim() || defaultAiStudioUrl;
    if (targetAiStudio) {
      tabsToOpen.push({ key: 'aistudio', label: 'Google AI Studio', url: targetAiStudio });
    }
    if (editGithub.trim()) {
      tabsToOpen.push({ key: 'github', label: 'GitHub Repo Demo', url: editGithub.trim() });
    }
    if (editWorker.trim()) {
      tabsToOpen.push({
        key: 'cloudflare',
        label: 'Cloudflare Worker Live',
        url: editWorker.trim(),
      });
    }

    // Step 1: Open workspace tabs synchronously in the click event to respect browser popup policy
    const blocked: Array<{ key: string; label: string; url: string }> = [];
    if (openTabsOnLaunch && tabsToOpen.length > 0) {
      for (const tab of tabsToOpen) {
        try {
          const opened = window.open(tab.url, '_blank', 'noopener,noreferrer');
          if (!opened) blocked.push(tab);
        } catch {
          blocked.push(tab);
        }
      }
    }
    setBlockedTabs(blocked);

    // Step 2: Persist any modified project links + run server AI Prompt Compiler
    setLaunching(true);
    setDocViewTab('prompt');
    try {
      const linksChanged =
        editGithub.trim() !== (activeProject.githubRepoUrl || '') ||
        editWorker.trim() !== (activeProject.cloudflareWorkerUrl || '') ||
        editAiStudio.trim() !== (activeProject.aistudioProjectUrl || '');

      if (linksChanged) {
        await saveAdminRefinementProject({
          projectKey: activeProject.projectKey,
          githubRepoUrl: editGithub.trim(),
          cloudflareWorkerUrl: editWorker.trim(),
          aistudioProjectUrl: editAiStudio.trim(),
        });
      }

      const result = await compileAndLaunchSmartRefinement({
        batchId: activeBatch.id,
        extraAdminNote: extraAdminNote.trim() || undefined,
        lang,
      });

      setCompiledPromptDraft(result.compiledAiPrompt);

      // Step 3: Auto-Copy compiled AI Studio prompt to clipboard
      let autoCopied = false;
      if (autoCopyPrompt && result.compiledAiPrompt) {
        try {
          await navigator.clipboard.writeText(result.compiledAiPrompt);
          autoCopied = true;
          setCopiedPrompt(true);
          window.setTimeout(() => setCopiedPrompt(false), 3500);
        } catch {
          autoCopied = false;
        }
      }

      await loadOverview(true);

      onNotify(
        autoCopied
          ? isEn
            ? `Smart Workspace launched! Master AI Studio Prompt copied to clipboard — paste (Ctrl+V) in AI Studio now.`
            : `Đã kích hoạt Làm việc thông minh & tự động sao chép Prompt kỹ thuật — chỉ cần chuyển sang tab AI Studio và dán (Ctrl+V)!`
          : isEn
            ? `Master AI Studio Prompt compiled (${result.modelUsed}). Click Copy Prompt to paste into AI Studio.`
            : `Đã biên dịch xong Prompt chuẩn AI Studio. Bấm "Sao chép Prompt" để dán vào AI Studio.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi biên dịch Prompt AI.');
    } finally {
      setLaunching(false);
    }
  };

  const handleCopyPrompt = async () => {
    if (!compiledPromptDraft.trim()) return;
    try {
      await navigator.clipboard.writeText(compiledPromptDraft);
      setCopiedPrompt(true);
      onNotify(
        isEn
          ? 'AI Studio Master Prompt copied — ready to paste (Ctrl+V).'
          : 'Đã sao chép Prompt chuẩn AI Studio vào bộ nhớ tạm — sẵn sàng dán (Ctrl+V).'
      );
      window.setTimeout(() => setCopiedPrompt(false), 2600);
    } catch {
      onNotify('Trình duyệt chặn clipboard tự động — hãy bôi đen và copy thủ công.');
    }
  };

  const handleCopyWorkerScript = async () => {
    if (!activeProject) return;
    const snippet = buildWorkerEmbedSnippet(activeProject);
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedSnippet(true);
      onNotify(
        isEn
          ? 'Copied 1-line Cloudflare Worker feedback script!'
          : 'Đã sao chép 1 dòng Script nhúng góp ý cho Cloudflare Worker!'
      );
      window.setTimeout(() => setCopiedSnippet(false), 2600);
    } catch {
      onNotify(snippet);
    }
  };

  const handleTransitionStatus = async (
    nextStatus: RefinementBatchStatus,
    notifyWebhook = false
  ) => {
    if (!activeBatch) return;
    try {
      await updateAdminRefinementBatchStatus({
        batchId: activeBatch.id,
        status: nextStatus,
        notifyWebhook,
      });
      await loadOverview(true);
      onNotify(
        nextStatus === 'deployed_verify'
          ? isEn
            ? 'Marked as Deployed — client review notification dispatched.'
            : 'Đã đánh dấu Deploy bản mới & phát tín hiệu mời khách nghiệm thu.'
          : isEn
            ? 'Round status updated.'
            : 'Đã cập nhật trạng thái vòng tinh chỉnh.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái.');
    }
  };

  if (loading && !overview) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0B192C]" />
        <span>{isEn ? 'Loading Smart Refinement Launchpad...' : 'Đang tải Trung tâm Tinh chỉnh Thông minh...'}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Action & KPI Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-xl font-extrabold text-[#0B192C]">
            {isEn ? 'Smart Refinement Launchpad' : 'Tinh Chỉnh Demo & Làm Việc Thông Minh'}
          </h1>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            <span>
              {overview?.projects.length || 0} {isEn ? 'tracked demos' : 'dự án demo'}
            </span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span className="font-semibold text-[#C8102E]">
              {overview?.readyCount || 0} {isEn ? 'batches ready to launch' : 'đợt sẵn sàng nâng cấp'}
            </span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>
              {isEn ? `Auto-batch window: ${windowMinutes}m` : `Chu kỳ gom tự động: ${windowMinutes} phút`}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNewProjectForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 text-[#C8102E]" />
            <span>{isEn ? 'Register Worker Demo' : 'Gắn Demo Worker mới'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
              showSettings
                ? 'border-[#0B192C] bg-[#0B192C] text-white'
                : 'border-slate-300 bg-white text-[#0B192C] hover:border-[#0B192C]'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>{isEn ? 'Timer & Webhook' : 'Cài đặt Gom đợt & Báo tin'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadOverview(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isEn ? 'Sync' : 'Đồng bộ'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#C8102E]">
          {errorMsg}
        </div>
      )}

      {/* Configurable Batch Timer & Webhook Panel */}
      {showSettings && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn
                ? 'Batch Aggregation Timer & Admin Alert Settings'
                : 'Cấu hình Chu kỳ Gom Tài Liệu Hợp Nhất & Thông Báo Webhook'}
            </h2>
            <span className="text-xs text-slate-500">Cloudflare D1 Persistent</span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#0B192C]">
                {isEn ? 'Wait window after last pin (minutes)' : 'Thời gian gom sau góp ý cuối (phút)'}
              </label>
              <div className="mt-1.5 flex items-center gap-1.5">
                {[5, 15, 30, 60, 120].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setWindowMinutes(m)}
                    className={`rounded-md border px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums ${
                      windowMinutes === m
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    {m}p
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B192C]">
                {isEn ? 'Auto-trigger when pins reach' : 'Tự báo ngay khi đủ số ghim'}
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={autoTriggerCount}
                onChange={(e) => setAutoTriggerCount(Math.max(1, Number(e.target.value) || 6))}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#0B192C] tabular-nums focus:border-[#0B192C] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B192C]">
                {isEn ? 'Default AI Studio URL' : 'Link Google AI Studio mặc định'}
              </label>
              <input
                type="url"
                value={defaultAiStudioUrl}
                onChange={(e) => setDefaultAiStudioUrl(e.target.value)}
                placeholder="https://aistudio.google.com/apps"
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0B192C]">
                {isEn
                  ? 'Admin Alert Webhook URL (Telegram / Zalo / Make / Slack / GAS)'
                  : 'Webhook nhận tin báo khi gom xong đợt (Zalo / Telegram / Make / GAS)'}
              </label>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hook.eu2.make.com/... hoặc URL Webhook của bạn"
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              />
            </div>

            <div className="flex flex-col justify-center gap-2 pt-3">
              <label className="inline-flex items-center gap-2 text-xs text-[#0B192C]">
                <input
                  type="checkbox"
                  checked={autoCopyPrompt}
                  onChange={(e) => setAutoCopyPrompt(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#0B192C]"
                />
                <span>{isEn ? 'Auto-copy AI Prompt on launch' : 'Tự động Copy Prompt vào Clipboard'}</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#0B192C]">
                <input
                  type="checkbox"
                  checked={openTabsOnLaunch}
                  onChange={(e) => setOpenTabsOnLaunch(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#0B192C]"
                />
                <span>
                  {isEn
                    ? 'Open AI Studio + GitHub + Worker tabs simultaneously'
                    : 'Mở đồng loạt 3 tab làm việc khi bấm'}
                </span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={savingSettings || !webhookUrl.trim()}
              onClick={() => void handleSaveSettings(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{isEn ? 'Save & Test Webhook' : 'Lưu & Gửi thử Webhook'}</span>
            </button>
            <button
              type="button"
              disabled={savingSettings}
              onClick={() => void handleSaveSettings(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{isEn ? 'Save Settings' : 'Lưu cấu hình'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Register New External Worker Demo Project */}
      {showNewProjectForm && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-[#0B192C]">
            {isEn
              ? 'Register External Cloudflare Worker Demo (Generate 1-Line Feedback Script)'
              : 'Đăng ký Dự án Demo Cloudflare Worker mới (Tạo mã nhúng góp ý 1 dòng)'}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input
              type="text"
              value={newProjKey}
              onChange={(e) => setNewProjKey(e.target.value)}
              placeholder="Mã dự án (VD: coral-bay-resort)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <input
              type="text"
              value={newProjTitle}
              onChange={(e) => setNewProjTitle(e.target.value)}
              placeholder="Tên hiển thị dự án"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <input
              type="url"
              value={newProjWorkerUrl}
              onChange={(e) => setNewProjWorkerUrl(e.target.value)}
              placeholder="Link Cloudflare Worker (https://...workers.dev)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <input
              type="url"
              value={newProjGithubUrl}
              onChange={(e) => setNewProjGithubUrl(e.target.value)}
              placeholder="Link GitHub Repo bản demo"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <input
              type="url"
              value={newProjAiStudioUrl}
              onChange={(e) => setNewProjAiStudioUrl(e.target.value)}
              placeholder="Link AI Studio quản lý dự án"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <button
              type="button"
              onClick={() => void handleCreateExternalProject()}
              className="rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26]"
            >
              {isEn ? 'Create & Generate Script' : 'Tạo dự án & Lấy mã Script'}
            </button>
          </div>
        </section>
      )}

      {/* Main 2-Column Smart Refinement Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Filterable Queue of Refinement Batches & Projects */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-200/70 p-1 text-xs">
            {(
              [
                ['all', isEn ? 'All' : 'Tất cả'],
                ['ready_for_admin', isEn ? 'Ready' : 'Sẵn sàng'],
                ['collecting', isEn ? 'Collecting' : 'Đang gom'],
                ['in_progress', isEn ? 'Active' : 'Đang sửa'],
                ['resolved', isEn ? 'Done' : 'Xong'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`flex-1 rounded-md px-2 py-1.5 font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === val ? 'bg-white text-[#0B192C] shadow-sm' : 'text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredBatches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
                <Bell className="mx-auto h-6 w-6 text-slate-400" />
                <p className="mt-2 text-sm font-bold text-[#0B192C]">
                  {isEn ? 'No refinement batches yet' : 'Chưa có đợt góp ý nào'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {isEn
                    ? 'Open any live Demo, drop feedback pins, or embed the 1-line Worker script to see consolidated rounds here.'
                    : 'Mở bất kỳ bản Demo nào và bấm "Góp ý trực tiếp" để thả ghim, hoặc nhúng 1 dòng Script vào Cloudflare Worker để nhận đợt góp ý tại đây.'}
                </p>
              </div>
            ) : (
              filteredBatches.map((batch) => {
                const proj = overview?.projects.find((p) => p.projectKey === batch.projectKey);
                const active = activeBatch?.id === batch.id;
                const st = STATUS_META[batch.status];
                return (
                  <button
                    key={batch.id}
                    type="button"
                    onClick={() => {
                      setSelectedBatchId(batch.id);
                      setSelectedProjectKey(batch.projectKey);
                    }}
                    className={`w-full text-left rounded-xl border p-3.5 transition-colors ${
                      active
                        ? 'border-[#0B192C] bg-white ring-1 ring-[#0B192C]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-semibold ${st.toneClass}`}>
                        {isEn ? st.en : st.vi}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {isEn ? 'Round' : 'Đợt'} #{batch.roundNumber} · {batch.itemCount}{' '}
                        {isEn ? 'pins' : 'ghim'}
                      </span>
                    </div>
                    <p className="mt-1 truncate font-display text-sm font-bold text-[#0B192C]">
                      {proj?.title || batch.projectKey}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {batch.items[0]?.comment || batch.projectKey}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          {/* Registered Projects Quick Selector (even if 0 batches yet) */}
          {(overview?.projects.length || 0) > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold text-[#0B192C]">
                {isEn ? 'Tracked Demo Projects' : 'Danh sách Dự án Demo đã gắn'}
              </p>
              <div className="mt-2.5 divide-y divide-slate-100">
                {overview!.projects.map((p) => (
                  <button
                    key={p.projectKey}
                    type="button"
                    onClick={() => {
                      setSelectedProjectKey(p.projectKey);
                      const matchingBatch = overview!.batches.find(
                        (b) => b.projectKey === p.projectKey
                      );
                      setSelectedBatchId(matchingBatch?.id || '');
                    }}
                    className={`flex w-full items-center justify-between gap-2 py-2 text-left text-xs ${
                      activeProject?.projectKey === p.projectKey
                        ? 'font-bold text-[#C8102E]'
                        : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    <span className="truncate">{p.title}</span>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0">
                      {p.projectKey}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Workspace Links + 1-Click Smart Launchpad + AI Studio Prompt */}
        <div className="lg:col-span-8 space-y-5">
          {activeProject ? (
            <>
              {/* 1. Workspace Deployment Links (AI Studio + GitHub + Cloudflare Worker + Embed Script) */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0B192C]">
                      {activeProject.title}
                    </h2>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {activeProject.projectKey}
                      {activeProject.clientEmail ? ` · ${activeProject.clientEmail}` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyWorkerScript()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                  >
                    {copiedSnippet ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Code2 className="h-3.5 w-3.5 text-[#C8102E]" />
                    )}
                    <span>
                      {copiedSnippet
                        ? isEn
                          ? 'Copied Script!'
                          : 'Đã chép 1 dòng Script!'
                        : isEn
                          ? 'Copy Worker Embed Script'
                          : 'Sao chép Script nhúng Worker'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-[#0B192C]">
                      <Sparkles className="h-3.5 w-3.5 text-[#C8102E]" />
                      <span>AI Studio Project URL</span>
                    </label>
                    <input
                      type="url"
                      value={editAiStudio}
                      onChange={(e) => setEditAiStudio(e.target.value)}
                      placeholder="https://aistudio.google.com/apps/..."
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-[#0B192C]">
                      <GitBranch className="h-3.5 w-3.5 text-[#0B192C]" />
                      <span>GitHub Repo (Bản Demo)</span>
                    </label>
                    <input
                      type="url"
                      value={editGithub}
                      onChange={(e) => setEditGithub(e.target.value)}
                      placeholder="https://github.com/org/demo-repo"
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-[#0B192C]">
                      <Cloud className="h-3.5 w-3.5 text-[#0B192C]" />
                      <span>Cloudflare Worker Live</span>
                    </label>
                    <input
                      type="url"
                      value={editWorker}
                      onChange={(e) => setEditWorker(e.target.value)}
                      placeholder="https://demo.duyvo.workers.dev"
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {editAiStudio && (
                      <a
                        href={editAiStudio}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-[#0B192C]"
                      >
                        <span>AI Studio</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {editGithub && (
                      <a
                        href={editGithub}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-[#0B192C]"
                      >
                        <span>GitHub</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {editWorker && (
                      <a
                        href={editWorker}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-[#0B192C]"
                      >
                        <span>Cloudflare Worker</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={savingLinks}
                    onClick={() => void handleSaveProjectLinks()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] disabled:opacity-60 whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Save Workspace Links' : 'Lưu 3 đường dẫn'}</span>
                  </button>
                </div>
              </section>

              {/* 2. Dominant 1-Click "Khởi động Làm việc thông minh" Launchpad */}
              {activeBatch ? (
                <section className="rounded-xl border border-[#0B192C]/20 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                        <span className={`font-bold ${STATUS_META[activeBatch.status].toneClass}`}>
                          {STATUS_META[activeBatch.status][lang]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isEn ? 'Round' : 'Vòng tinh chỉnh'} #{activeBatch.roundNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {activeBatch.itemCount} {isEn ? 'client pins' : 'điểm ghim khách hàng'}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-extrabold text-[#0B192C]">
                        {isEn
                          ? '1-Click Smart Refinement Workflow'
                          : 'Kích Hoạt Quy Trình "Làm Việc Thông Minh" 1-Click'}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {isEn
                          ? 'Simultaneously opens AI Studio, GitHub Repo & Cloudflare Worker, translates all client feedback pins into an AI-Studio-ready Web Architecture Prompt, and copies it to your clipboard.'
                          : 'Bấm 1 nút duy nhất: mở đồng loạt 3 tab (AI Studio, GitHub Repo, Cloudflare Worker), dùng AI biên dịch toàn bộ góp ý khách sang Prompt Kỹ thuật chuẩn thiết kế web và tự động sao chép sẵn để bạn dán (Ctrl+V) vào AI Studio.'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="extraAdminNote"
                      className="block text-xs font-semibold text-[#0B192C]"
                    >
                      {isEn
                        ? 'Optional Architect Directive (merged into AI Studio Prompt)'
                        : 'Chỉ đạo bổ sung của Admin (tùy chọn — AI tự lồng ghép vào Prompt)'}
                    </label>
                    <input
                      id="extraAdminNote"
                      type="text"
                      value={extraAdminNote}
                      onChange={(e) => setExtraAdminNote(e.target.value)}
                      placeholder={
                        isEn
                          ? 'e.g. Prioritize mobile speed and keep existing header links intact...'
                          : 'VD: Ưu tiên tối ưu tốc độ mobile, giữ nguyên cấu trúc bảng giá cũ, nâng độ tương phản nút CTA...'
                      }
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={launching || activeBatch.itemCount === 0}
                      onClick={() => void handleOneClickSmartLaunch()}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#A50D26] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      {launching ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Zap className="h-4 w-4" />
                      )}
                      <span>
                        {launching
                          ? isEn
                            ? 'Compiling AI Studio Prompt & Launching...'
                            : 'Đang biên dịch Prompt AI & Mở không gian...'
                          : isEn
                            ? 'Start Smart Workflow (AI Prompt + Copy + 3 Tabs)'
                            : 'Khởi động Làm việc thông minh (AI Prompt + Copy + Mở 3 Tab)'}
                      </span>
                    </button>

                    {compiledPromptDraft && (
                      <button
                        type="button"
                        onClick={() => void handleCopyPrompt()}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#0B192C] bg-white px-4 py-2 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        {copiedPrompt ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {copiedPrompt
                            ? isEn
                              ? 'Copied! Paste in AI Studio'
                              : 'Đã sao chép — Dán Ctrl+V ngay!'
                            : isEn
                              ? 'Copy AI Studio Prompt'
                              : 'Sao chép lại Prompt'}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Pop-up blocker recovery bar (if browser blocked multi-tab open) */}
                  {blockedTabs.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-[#0B192C]">
                      <p className="font-semibold text-amber-900">
                        {isEn
                          ? 'Browser blocked automatic multi-tab popups — open directly here:'
                          : 'Trình duyệt đang chặn mở nhiều tab cùng lúc — bấm mở nhanh các tab tại đây (hoặc cho phép Pop-up cho domain này 1 lần):'}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {blockedTabs.map((tab) => (
                          <a
                            key={tab.key}
                            href={tab.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                          >
                            <span>{tab.label}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Dual-Tab Inspector: Compiled AI Studio Prompt vs Consolidated Client Feedback */}
                  <div className="border-t border-slate-100 pt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setDocViewTab('prompt')}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold ${
                            docViewTab === 'prompt'
                              ? 'bg-white text-[#0B192C] shadow-sm'
                              : 'text-slate-600'
                          }`}
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[#C8102E]" />
                          <span>
                            {isEn ? 'AI Studio Master Prompt' : 'Prompt Kỹ Thuật cho AI Studio'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDocViewTab('consolidated')}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold ${
                            docViewTab === 'consolidated'
                              ? 'bg-white text-[#0B192C] shadow-sm'
                              : 'text-slate-600'
                          }`}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>
                            {isEn
                              ? `Consolidated Client Pins (${activeBatch.itemCount})`
                              : `Tài liệu Góp ý Hợp nhất (${activeBatch.itemCount})`}
                          </span>
                        </button>
                      </div>

                      {/* Round Deployment Completion Controls */}
                      <div className="flex flex-wrap items-center gap-2">
                        {activeBatch.status !== 'deployed_verify' &&
                          activeBatch.status !== 'resolved' && (
                            <button
                              type="button"
                              onClick={() => void handleTransitionStatus('deployed_verify', true)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-600 hover:text-white transition-colors whitespace-nowrap"
                            >
                              <Rocket className="h-3.5 w-3.5" />
                              <span>
                                {isEn
                                  ? 'Deployed — Notify Client'
                                  : 'Đã Deploy bản mới · Báo khách'}
                              </span>
                            </button>
                          )}
                        {activeBatch.status !== 'resolved' && (
                          <button
                            type="button"
                            onClick={() => void handleTransitionStatus('resolved', false)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0B192C] hover:text-[#0B192C] whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{isEn ? 'Close Round' : 'Chốt hoàn tất'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {docViewTab === 'prompt' ? (
                      compiledPromptDraft ? (
                        <textarea
                          rows={16}
                          value={compiledPromptDraft}
                          onChange={(e) => setCompiledPromptDraft(e.target.value)}
                          className="block w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 font-mono text-xs leading-relaxed text-[#0B192C] focus:border-[#0B192C] focus:bg-white focus:outline-none"
                        />
                      ) : (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-8 text-center">
                          <Sparkles className="mx-auto h-6 w-6 text-[#C8102E]" />
                          <p className="mt-2 text-sm font-bold text-[#0B192C]">
                            {isEn
                              ? 'Prompt not compiled yet for this round'
                              : 'Chưa biên dịch Prompt AI cho đợt góp ý này'}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {isEn
                              ? 'Click "Start Smart Workflow" above to let Gemini translate all client pins into an AI-Studio-ready technical prompt.'
                              : 'Bấm nút "Khởi động Làm việc thông minh" ở trên để AI diễn giải toàn bộ ghim góp ý thành Prompt chuẩn AI Studio và tự sao chép.'}
                          </p>
                        </div>
                      )
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {activeBatch.items.map((pin) => (
                            <div
                              key={pin.id}
                              className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                                <span className="font-mono font-bold text-[#C8102E]">
                                  #{String(pin.pinNumber).padStart(2, '0')} ·{' '}
                                  {pin.viewportType.toUpperCase()}
                                </span>
                                <span className="font-mono text-[11px] text-slate-500">
                                  X:{pin.coordXPct.toFixed(1)}% Y:{pin.coordYPct.toFixed(1)}%
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] font-semibold text-slate-600 truncate">
                                {pin.sectionLabel} · {pin.authorName}
                              </p>
                              <p className="mt-1.5 text-xs leading-relaxed text-[#0B192C] whitespace-pre-wrap">
                                {pin.comment}
                              </p>
                              {pin.screenshotDataUrl && (
                                <img
                                  src={pin.screenshotDataUrl}
                                  alt={`Pin ${pin.pinNumber}`}
                                  className="mt-2 max-h-28 rounded border border-slate-200 object-cover"
                                />
                              )}
                            </div>
                          ))}
                        </div>

                        <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-4 font-mono text-[11px] leading-relaxed text-slate-700">
                          {activeBatch.consolidatedMarkdown}
                        </pre>
                      </div>
                    )}
                  </div>
                </section>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <Clock className="mx-auto h-7 w-7 text-slate-400" />
                  <p className="mt-2 text-sm font-bold text-[#0B192C]">
                    {isEn
                      ? 'Waiting for client feedback pins on this project'
                      : 'Dự án này chưa có điểm góp ý nào từ khách hàng'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {isEn
                      ? 'Copy the 1-line Worker Embed Script above and paste it before </body> in your Cloudflare Worker demo.'
                      : 'Sao chép 1 dòng Script nhúng ở trên và dán trước thẻ </body> trên bản demo Cloudflare Worker, hoặc khách góp ý trực tiếp trên Demo Sandbox.'}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Zap className="mx-auto h-7 w-7 text-[#C8102E]" />
              <p className="mt-2 text-sm font-bold text-[#0B192C]">
                {isEn ? 'Smart Refinement Hub Ready' : 'Trung tâm Tinh chỉnh Thông minh sẵn sàng'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {isEn
                  ? 'Register a Cloudflare Worker demo or let clients pin feedback on any live demo to launch 1-click AI refinements.'
                  : 'Hãy bấm "Gắn Demo Worker mới" hoặc mở bất kỳ bản Demo nào và thả ghim góp ý để trải nghiệm quy trình 1-Click Làm việc thông minh.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
