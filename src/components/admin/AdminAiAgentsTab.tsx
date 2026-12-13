import { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Clock,
  Cpu,
  Loader2,
  Play,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { DEFAULT_ADMIN_SETTINGS } from '../../data/adminDefaultConfig';
import { generateSimulatedAiRun } from '../../data/mockData';
import { executeCronDigestAtEdge } from '../../services/edgeApiService';
import {
  deleteAiRunFromFirestore,
  saveAdminSettingsDoc,
  saveAiRunToFirestore,
} from '../../services/firestoreService';
import {
  AiAgentId,
  AiOrchestrationConfig,
  AiRunRecord,
  AiTaskPriority,
  AiTier,
} from '../../types/ideaForm';
import { EdgeAgentBridgePanel } from './EdgeAgentBridgePanel';

interface AdminAiAgentsTabProps {
  onNotify: (msg: string) => void;
}

const VALID_MODEL_OPTIONS = [
  { value: 'gemini-3.1-flash-lite', label: 'gemini-3.1-flash-lite (Eco / Lowest cost)' },
  { value: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen (Balanced / Standard)' },
  { value: 'gemini-4-neon', label: 'gemini-4-neon (Deep Reasoning · Paid API Key)' },
];

export function AdminAiAgentsTab({ onNotify }: AdminAiAgentsTabProps) {
  const {
    lang,
    t,
    user,
    adminSettings,
    submissions,
    aiRuns,
    edgeStatus,
    addMockAiRun,
    deleteMockAiRun,
  } = useAppContext();

  const [aiDraft, setAiDraft] = useState<AiOrchestrationConfig>(adminSettings.aiOrchestration);
  const [saving, setSaving] = useState(false);
  const [runningCron, setRunningCron] = useState(false);
  const [selectedRun, setSelectedRun] = useState<AiRunRecord | null>(null);

  useEffect(() => {
    setAiDraft(adminSettings.aiOrchestration);
  }, [adminSettings.aiOrchestration]);

  // Compute live token budget usage from Firestore ai_runs ledger
  const usageMetrics = useMemo(() => {
    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const monthKey = now.toISOString().slice(0, 7);

    let dailyTokens = 0;
    let monthlyTokens = 0;
    let cacheHits = 0;

    for (const run of aiRuns) {
      const dateStr = (run.createdAt || '').slice(0, 10);
      if (dateStr === todayKey) {
        dailyTokens += run.totalTokens || 0;
      }
      if (dateStr.startsWith(monthKey)) {
        monthlyTokens += run.totalTokens || 0;
      }
      if (run.cacheHit) {
        cacheHits += 1;
      }
    }

    const dailyLimit = Math.max(5000, aiDraft.budget.dailyTokenLimit || 120000);
    const monthlyLimit = Math.max(50000, aiDraft.budget.monthlyTokenLimit || 2500000);

    return {
      dailyTokens,
      monthlyTokens,
      cacheHits,
      dailyPct: Math.min(100, Math.round((dailyTokens / dailyLimit) * 100)),
      monthlyPct: Math.min(100, Math.round((monthlyTokens / monthlyLimit) * 100)),
    };
  }, [aiRuns, aiDraft.budget.dailyTokenLimit, aiDraft.budget.monthlyTokenLimit]);

  const updateAgent = (
    agentId: AiAgentId,
    patch: Partial<{ enabled: boolean; tier: AiTier; priority: AiTaskPriority; backgroundEligible: boolean }>
  ) => {
    setAiDraft((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => (a.id === agentId ? { ...a, ...patch } : a)),
    }));
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await saveAdminSettingsDoc(
        {
          ...adminSettings,
          aiOrchestration: aiDraft,
        },
        user.uid
      );
      onNotify(
        lang === 'en'
          ? 'AI Agent & Token Budget configuration saved.'
          : 'Đã lưu cấu hình AI Agents, ngân sách Token và lịch Cron.'
      );
    } catch {
      onNotify(lang === 'en' ? 'Failed to save AI settings.' : 'Lỗi khi lưu cấu hình AI.');
    } finally {
      setSaving(false);
    }
  };

  const handleRunCronDigestNow = async () => {
    if (!user) return;
    setRunningCron(true);
    try {
      const maxItems = Math.max(1, Math.min(30, aiDraft.cron.maxItemsPerCycle || 10));
      const summaryLines = submissions.slice(0, maxItems).map((rec, i) => {
        return `${i + 1}. [${rec.requestCode}] ${rec.formData.brandName} (${rec.formData.industry}) · Status: ${rec.status} · Budget: ${rec.formData.designBudget} · Notes: ${(rec.formData.businessSummary || rec.formData.freeformNotes || '').slice(0, 140)}`;
      });

      const digestPayload =
        summaryLines.length > 0
          ? `Total records analyzed: ${summaryLines.length}\n${summaryLines.join('\n')}`
          : 'No client submissions yet. Provide a concise readiness checklist for launching ytuongkh.duyvo.win lead generation.';

      const useMockAi =
        adminSettings.securityEdge.simulateAiInMockMode || !edgeStatus.geminiKeyConfigured;

      if (useMockAi) {
        await new Promise((resolve) => window.setTimeout(resolve, 450));
        const simulatedRun = generateSimulatedAiRun({
          agentId: 'executive_digest',
          lang,
          requestCode: 'CRON-DIGEST',
          payloadSummary: digestPayload,
          config: aiDraft,
        });
        addMockAiRun(simulatedRun);
        setSelectedRun(simulatedRun);
        onNotify(
          lang === 'en'
            ? 'Mock Cron Digest completed (0 real tokens · Sandbox Mode).'
            : 'Đã chạy mô phỏng báo cáo Cron (0 token thật · Chế độ Sandbox).'
        );
        return;
      }

      const run = await executeCronDigestAtEdge({
        lang,
        digestSummary: digestPayload,
        config: aiDraft,
        dailyTokensUsed: usageMetrics.dailyTokens,
        monthlyTokensUsed: usageMetrics.monthlyTokens,
      });

      await saveAiRunToFirestore(run, user.uid);
      setSelectedRun(run);
      onNotify(
        run.cacheHit
          ? lang === 'en'
            ? 'Hash Cache hit — returned digest at 0 tokens!'
            : 'Trúng Hash Cache — trả báo cáo tức thì tốn 0 token!'
          : lang === 'en'
            ? `Scheduled Digest completed (${run.totalTokens} tokens via ${run.modelUsed}).`
            : `Đã chạy chu kỳ báo cáo (${run.totalTokens} tokens qua ${run.modelUsed}).`
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Unable to run scheduled AI digest.'
            : 'Không thể chạy chu kỳ báo cáo AI.'
      );
    } finally {
      setRunningCron(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
            {lang === 'en'
              ? 'Modular AI Agents, 3-Tier Router & Token Budget'
              : 'Điều phối AI Agents, Định tuyến 3 Tầng & Ngân sách Token'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {lang === 'en'
              ? 'Toggle agents individually, cap daily/monthly token spend, auto-downgrade models under load, and schedule background Cron digests.'
              : 'Bật/tắt từng module AI Agent, giới hạn ngân sách Token ngày/tháng, tự động hạ tầng model tiết kiệm chi phí và lập lịch Cron chạy ngầm.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAiDraft(DEFAULT_ADMIN_SETTINGS.aiOrchestration)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.admin.resetDefaults}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>{saving ? t.admin.saving : t.admin.saveChanges}</span>
          </button>
        </div>
      </div>

      {/* Real-time Token Budget KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">
            {lang === 'en' ? 'Daily Token Usage' : 'Token tiêu thụ hôm nay'}
          </p>
          <p className="mt-1 font-mono text-xl font-bold text-[#0B192C] tabular-nums">
            {usageMetrics.dailyTokens.toLocaleString()}{' '}
            <span className="text-xs font-normal text-slate-400">
              / {aiDraft.budget.dailyTokenLimit.toLocaleString()}
            </span>
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full transition-all ${
                usageMetrics.dailyPct >= aiDraft.budget.autoDowngradeThresholdPct
                  ? 'bg-[#C8102E]'
                  : 'bg-[#0B192C]'
              }`}
              style={{ width: `${usageMetrics.dailyPct}%` }}
            />
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
            {usageMetrics.dailyPct}% {lang === 'en' ? 'of daily cap' : 'hạn mức ngày'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">
            {lang === 'en' ? 'Monthly Token Usage' : 'Token tiêu thụ tháng này'}
          </p>
          <p className="mt-1 font-mono text-xl font-bold text-[#0B192C] tabular-nums">
            {usageMetrics.monthlyTokens.toLocaleString()}{' '}
            <span className="text-xs font-normal text-slate-400">
              / {aiDraft.budget.monthlyTokenLimit.toLocaleString()}
            </span>
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-[#0B192C] transition-all"
              style={{ width: `${usageMetrics.monthlyPct}%` }}
            />
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
            {usageMetrics.monthlyPct}% {lang === 'en' ? 'of monthly cap' : 'hạn mức tháng'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">
            {lang === 'en' ? 'Zero-Token Hash Cache Hits' : 'Số lần tái sử dụng Hash Cache'}
          </p>
          <p className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
            {usageMetrics.cacheHits}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {lang === 'en'
              ? `Saved API calls (TTL ${aiDraft.budget.cacheTtlHours}h)`
              : `Tiết kiệm chi phí lặp lại (TTL ${aiDraft.budget.cacheTtlHours} giờ)`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">
            {lang === 'en' ? 'Server AI Runtime' : 'Trạng thái Máy chủ AI'}
          </p>
          <p className="mt-1 font-display text-base font-bold text-[#0B192C]">
            {edgeStatus.geminiKeyConfigured
              ? lang === 'en'
                ? 'Ready (Server Secret)'
                : 'Sẵn sàng (Server Secret)'
              : lang === 'en'
                ? 'Awaiting Server Secret'
                : 'Chưa gắn Secret phía máy chủ'}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {lang === 'en'
              ? 'Master Switch: '
              : 'Công tắc tổng AI: '}
            <strong className={aiDraft.masterEnabled ? 'text-emerald-700' : 'text-slate-500'}>
              {aiDraft.masterEnabled ? 'ON' : 'OFF'}
            </strong>
          </p>
        </div>
      </div>

      {/* Section 1: Master Switch & Modular Agent Registry */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {lang === 'en'
                ? '01. Modular AI Agent Registry (Plug-and-Play Controls)'
                : '01. Danh sách Module AI Agent (Bật/Tắt & Phân tầng độc lập)'}
            </h3>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0B192C]">
            <input
              type="checkbox"
              checked={aiDraft.masterEnabled}
              onChange={(e) =>
                setAiDraft((prev) => ({ ...prev, masterEnabled: e.target.checked }))
              }
              className="h-4 w-4 accent-[#0B192C]"
            />
            <span>{lang === 'en' ? 'Master AI System Enabled' : 'Bật toàn bộ hệ thống AI'}</span>
          </label>
        </div>

        <div className="divide-y divide-slate-200">
          {aiDraft.agents.map((agent) => (
            <div
              key={agent.id}
              className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={agent.enabled}
                    onChange={(e) => updateAgent(agent.id, { enabled: e.target.checked })}
                    className="h-4 w-4 accent-[#0B192C]"
                    aria-label={agent.name[lang]}
                  />
                  <span className="font-display text-sm font-bold text-[#0B192C]">
                    {agent.name[lang]}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">{agent.id}</span>
                </div>
                <p className="mt-1 pl-6 text-xs leading-relaxed text-slate-600">
                  {agent.description[lang]}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pl-6 lg:pl-0 shrink-0">
                <select
                  value={agent.tier}
                  onChange={(e) => updateAgent(agent.id, { tier: e.target.value as AiTier })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0B192C]"
                  aria-label="Tier"
                >
                  <option value="eco">Tier 1 · Eco (Flash-Lite)</option>
                  <option value="standard">Tier 2 · Standard (Hydrogen)</option>
                  <option value="deep">Tier 3 · Deep Reasoning</option>
                </select>

                <select
                  value={agent.priority}
                  onChange={(e) =>
                    updateAgent(agent.id, { priority: e.target.value as AiTaskPriority })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0B192C]"
                  aria-label="Priority"
                >
                  <option value="low">{lang === 'en' ? 'Low (Background)' : 'Thấp (Chạy nền)'}</option>
                  <option value="normal">{lang === 'en' ? 'Normal' : 'Trung bình'}</option>
                  <option value="high">{lang === 'en' ? 'High (Critical)' : 'Cao (Ưu tiên)'}</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: 3-Tier Model Routing, Token Caps & Hash Cache */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <Cpu className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {lang === 'en'
                ? '02. Token Budget & 3-Tier Smart Model Routing'
                : '02. Hạn mức Token & Định tuyến Model 3 tầng'}
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600">
                {lang === 'en' ? 'Daily Token Cap' : 'Giới hạn Token / ngày'}
              </label>
              <input
                type="number"
                min={5000}
                step={5000}
                value={aiDraft.budget.dailyTokenLimit}
                onChange={(e) =>
                  setAiDraft((prev) => ({
                    ...prev,
                    budget: { ...prev.budget, dailyTokenLimit: Number(e.target.value) || 50000 },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-[#0B192C]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                {lang === 'en' ? 'Monthly Token Cap' : 'Giới hạn Token / tháng'}
              </label>
              <input
                type="number"
                min={50000}
                step={50000}
                value={aiDraft.budget.monthlyTokenLimit}
                onChange={(e) =>
                  setAiDraft((prev) => ({
                    ...prev,
                    budget: { ...prev.budget, monthlyTokenLimit: Number(e.target.value) || 500000 },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-[#0B192C]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                {lang === 'en' ? 'Auto-Downgrade Threshold (%)' : 'Ngưỡng tự hạ cấp model (%)'}
              </label>
              <input
                type="number"
                min={40}
                max={99}
                value={aiDraft.budget.autoDowngradeThresholdPct}
                onChange={(e) =>
                  setAiDraft((prev) => ({
                    ...prev,
                    budget: {
                      ...prev.budget,
                      autoDowngradeThresholdPct: Number(e.target.value) || 80,
                    },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-[#0B192C]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                {lang === 'en' ? 'Hash Cache TTL (hours)' : 'Thời gian lưu Hash Cache (giờ)'}
              </label>
              <input
                type="number"
                min={1}
                max={720}
                value={aiDraft.budget.cacheTtlHours}
                onChange={(e) =>
                  setAiDraft((prev) => ({
                    ...prev,
                    budget: { ...prev.budget, cacheTtlHours: Number(e.target.value) || 72 },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-[#0B192C]"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            {(
              [
                ['ecoModel', lang === 'en' ? 'Tier 1 (Eco / Background)' : 'Tầng 1 (Tiết kiệm / Nền)'],
                ['standardModel', lang === 'en' ? 'Tier 2 (Standard Analysis)' : 'Tầng 2 (Phân tích chuẩn)'],
                ['deepModel', lang === 'en' ? 'Tier 3 (Deep Architecture)' : 'Tầng 3 (Kiến trúc chuyên sâu)'],
              ] as const
            ).map(([field, label]) => (
              <div key={field}>
                <label className="block text-xs font-medium text-slate-600">{label}</label>
                <select
                  value={aiDraft.budget[field]}
                  onChange={(e) =>
                    setAiDraft((prev) => ({
                      ...prev,
                      budget: { ...prev.budget, [field]: e.target.value },
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#0B192C]"
                >
                  {VALID_MODEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-2">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={aiDraft.budget.enabled}
                onChange={(e) =>
                  setAiDraft((prev) => ({
                    ...prev,
                    budget: { ...prev.budget, enabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#0B192C]"
              />
              <span>
                {lang === 'en'
                  ? 'Enforce token caps & auto-downgrade policy'
                  : 'Bật tự động hạ tầng model khi sắp chạm trần Token'}
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={aiDraft.budget.pauseLowPriorityOnCap}
                onChange={(e) =>
                  setAiDraft((prev) => ({
                    ...prev,
                    budget: { ...prev.budget, pauseLowPriorityOnCap: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#0B192C]"
              />
              <span>
                {lang === 'en'
                  ? 'Pause low-priority background tasks at 100% cap'
                  : 'Tự tạm dừng tác vụ nền ưu tiên thấp khi đạt 100% ngân sách'}
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={aiDraft.budget.enableHashCache}
                onChange={(e) =>
                  setAiDraft((prev) => ({
                    ...prev,
                    budget: { ...prev.budget, enableHashCache: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#0B192C]"
              />
              <span>
                {lang === 'en'
                  ? 'Enable SHA-256 Hash Deduplication Cache (0-token repeat hits)'
                  : 'Bật Hash Cache tránh gọi AI lặp lại trên dữ liệu giống nhau'}
              </span>
            </label>
          </div>
        </section>

        {/* Section 3: Cloudflare Cron Background Scheduler */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  {lang === 'en'
                    ? '03. Background Cron Schedule (Cloudflare Triggers)'
                    : '03. Quản lý Lịch chạy ngầm (Cloudflare Cron)'}
                </h3>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0B192C]">
                <input
                  type="checkbox"
                  checked={aiDraft.cron.enabled}
                  onChange={(e) =>
                    setAiDraft((prev) => ({
                      ...prev,
                      cron: { ...prev.cron, enabled: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-[#0B192C]"
                />
                <span>{aiDraft.cron.enabled ? 'ON' : 'OFF'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  {lang === 'en' ? 'Cron Expression (UTC)' : 'Biểu thức Cron (UTC)'}
                </label>
                <input
                  type="text"
                  value={aiDraft.cron.cronExpression}
                  onChange={(e) =>
                    setAiDraft((prev) => ({
                      ...prev,
                      cron: { ...prev.cron, cronExpression: e.target.value },
                    }))
                  }
                  placeholder="0 1 * * *"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600">
                  {lang === 'en' ? 'Max Submissions / Cycle' : 'Số hồ sơ tối đa / chu kỳ'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={aiDraft.cron.maxItemsPerCycle}
                  onChange={(e) =>
                    setAiDraft((prev) => ({
                      ...prev,
                      cron: { ...prev.cron, maxItemsPerCycle: Number(e.target.value) || 10 },
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-[#0B192C]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={aiDraft.cron.runDigestOnCron}
                  onChange={(e) =>
                    setAiDraft((prev) => ({
                      ...prev,
                      cron: { ...prev.cron, runDigestOnCron: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-[#0B192C]"
                />
                <span>
                  {lang === 'en'
                    ? 'Generate periodic Executive Digest report on Cron trigger'
                    : 'Tự động tổng hợp Báo cáo xu hướng khách hàng theo lịch'}
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={aiDraft.cron.runBackgroundTriageOnCron}
                  onChange={(e) =>
                    setAiDraft((prev) => ({
                      ...prev,
                      cron: { ...prev.cron, runBackgroundTriageOnCron: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-[#0B192C]"
                />
                <span>
                  {lang === 'en'
                    ? 'Run eco-tier background lead triage on unreviewed briefs'
                    : 'Chạy phân loại lead tự động (Eco tier) cho hồ sơ mới chưa xem'}
                </span>
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
            <p className="text-xs leading-relaxed text-slate-600">
              {lang === 'en'
                ? 'Test the scheduled background digest cycle right now against your current Firestore submissions (respecting your active token budget and hash cache).'
                : 'Chạy thử chu kỳ tổng hợp báo cáo ngay lúc này trên danh sách hồ sơ Firestore hiện có (tuân thủ đầy đủ hạn mức Token & Hash Cache).'}
            </p>
            <button
              type="button"
              disabled={runningCron || !aiDraft.masterEnabled}
              onClick={() => void handleRunCronDigestNow()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {runningCron ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>
                {runningCron
                  ? lang === 'en'
                    ? 'Running AI Digest...'
                    : 'Đang chạy báo cáo AI...'
                  : lang === 'en'
                    ? 'Run Scheduled Digest Now'
                    : 'Chạy thử chu kỳ báo cáo ngay'}
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Section 4: AI Execution & Token Usage Ledger */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h3 className="font-display text-sm font-bold text-[#0B192C]">
            {lang === 'en'
              ? `04. AI Execution Ledger & Reports (${aiRuns.length})`
              : `04. Nhật ký chạy AI & Báo cáo đã lưu (${aiRuns.length})`}
          </h3>
        </div>

        {aiRuns.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            {lang === 'en'
              ? 'No AI agent runs logged yet. Click "Run Scheduled Digest Now" above or analyze a brief from the Client Briefs tab.'
              : 'Chưa có lượt chạy AI nào. Hãy bấm "Chạy thử chu kỳ báo cáo ngay" phía trên hoặc chạy phân tích ngay trong Tab Hồ sơ khách hàng.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 divide-y divide-slate-200 max-h-[420px] overflow-y-auto border border-slate-200 rounded-lg">
              {aiRuns.map((run) => {
                const isSelected = selectedRun?.id === run.id;
                return (
                  <div
                    key={run.id}
                    onClick={() => setSelectedRun(run)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedRun(run);
                    }}
                    className={`cursor-pointer p-3.5 transition-colors ${
                      isSelected ? 'bg-[#0B192C]/[0.05]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#0B192C]">
                        {run.agentId} · {run.targetRequestCode}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {run.cacheHit ? 'CACHE (0 tok)' : `${run.totalTokens.toLocaleString()} tok`}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{run.summary}</p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                      <span>
                        {run.modelUsed}
                        {run.downgraded ? ' · downgraded' : ''}
                      </span>
                      <span>{new Date(run.createdAt).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 flex flex-col">
              {selectedRun ? (
                <>
                  <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#0B192C]">
                        {selectedRun.agentId} · {selectedRun.targetRequestCode}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                        Model: {selectedRun.modelUsed} · Tier: {selectedRun.effectiveTier} · Tokens:{' '}
                        {selectedRun.totalTokens.toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (selectedRun.id.startsWith('mock_')) {
                          deleteMockAiRun(selectedRun.id);
                          setSelectedRun(null);
                          onNotify(
                            lang === 'en'
                              ? 'Mock log removed from Sandbox.'
                              : 'Đã xóa nhật ký mẫu khỏi Sandbox.'
                          );
                          return;
                        }
                        await deleteAiRunFromFirestore(selectedRun.id);
                        setSelectedRun(null);
                        onNotify(lang === 'en' ? 'Log removed.' : 'Đã xóa nhật ký AI.');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-[#C8102E] hover:text-[#C8102E]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <pre className="mt-3 max-h-[340px] overflow-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#0B192C]">
                    {selectedRun.outputMarkdown || selectedRun.summary}
                  </pre>
                </>
              ) : (
                <p className="my-auto text-center text-xs text-slate-500">
                  {lang === 'en'
                    ? 'Select a run on the left to inspect its full AI report and token telemetry.'
                    : 'Chọn một lượt chạy bên trái để xem chi tiết báo cáo AI và thông số Token.'}
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Section 5: Isolated Edge AI Agent Bridge, Timeout Guard (3000ms), Fallback & D1 Telemetry */}
      <EdgeAgentBridgePanel onNotify={onNotify} />
    </div>
  );
}
