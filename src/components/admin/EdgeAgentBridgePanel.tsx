import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import type { AgentSelfTestCaseResult } from '../../services/agent/agentClient';
import type {
  EdgeAgentExecuteResponse,
  EdgeAgentTaskId,
} from '../../services/agent/schemas';
import {
  type EdgeAgentTelemetryPayload,
  executeEdgeAgentAtEdge,
  fetchEdgeAgentTelemetryAtEdge,
  runEdgeAgentSelfTestAtEdge,
} from '../../services/edgeApiService';

interface EdgeAgentBridgePanelProps {
  onNotify: (msg: string) => void;
}

const SAMPLE_PROMPTS: Record<EdgeAgentTaskId, string> = {
  lead_triage:
    'Phòng khám nha khoa thẩm mỹ tại Quận 3 cần dựng website mới có đặt lịch khám trực tuyến, bảng giá dịch vụ minh bạch và form tư vấn Zalo, muốn ra mắt trong 3 tuần.',
  seo_copy_draft:
    'Thiết kế WebApp giáo dục & quản lý học vụ đa thiết bị trên hạ tầng Cloudflare Edge, tối ưu tốc độ tải trên smartphone.',
  pin_cluster_summary:
    '- Nút Bước 1/2/3 trên màn hình điện thoại bị hơi dài\n- Màu nút gửi đơn cần nổi bật hơn\n- Thêm bộ lọc giá trên trang sản phẩm',
  crm_care_draft:
    'Khách hàng Anh Minh (Nha khoa Tâm Đức) đã vận hành website được 30 ngày, đến lịch hỏi thăm hiệu quả đơn đặt lịch và gợi ý nâng cấp SEO.',
  agency_ops_copilot:
    'Rà soát nhanh tiến độ CRM dự án đang chạy, tình trạng Deal Room và điểm SEO Audit để đề xuất 3 hành động ưu tiên nhất hôm nay.',
};

export function EdgeAgentBridgePanel({ onNotify }: EdgeAgentBridgePanelProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';

  const [telemetryData, setTelemetryData] = useState<EdgeAgentTelemetryPayload | null>(null);
  const [loadingTelemetry, setLoadingTelemetry] = useState(false);

  const [taskId, setTaskId] = useState<EdgeAgentTaskId>('agency_ops_copilot');
  const [promptInput, setPromptInput] = useState<string>(SAMPLE_PROMPTS.agency_ops_copilot);
  const [simulateTimeout, setSimulateTimeout] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [lastResult, setLastResult] = useState<EdgeAgentExecuteResponse | null>(null);

  const [runningSelfTest, setRunningSelfTest] = useState(false);
  const [selfTestReport, setSelfTestReport] = useState<{
    ok: boolean;
    ranAt: string;
    cases: AgentSelfTestCaseResult[];
  } | null>(null);

  const loadTelemetry = useCallback(async () => {
    setLoadingTelemetry(true);
    try {
      const res = await fetchEdgeAgentTelemetryAtEdge();
      setTelemetryData(res);
    } catch {
      // Ignore silent load errors when offline
    } finally {
      setLoadingTelemetry(false);
    }
  }, []);

  useEffect(() => {
    void loadTelemetry();
  }, [loadTelemetry]);

  const handleTaskChange = (nextTask: EdgeAgentTaskId) => {
    setTaskId(nextTask);
    setPromptInput(SAMPLE_PROMPTS[nextTask]);
  };

  const handleExecuteAgent = async () => {
    if (!promptInput.trim()) return;
    setExecuting(true);
    try {
      const res = await executeEdgeAgentAtEdge({
        taskId,
        prompt: promptInput,
        lang,
        bypassCache: simulateTimeout,
        simulateFailure: simulateTimeout ? 'timeout' : null,
      });
      setLastResult(res);
      void loadTelemetry();
      onNotify(
        res.blockedReason
          ? isEn
            ? `Guardrail blocked unsafe input (${res.blockedReason}).`
            : `Guardrail đã chặn đầu vào nguy hại (${res.blockedReason}).`
          : res.degradedMode
            ? isEn
              ? `Graceful fallback completed in ${res.latencyMs}ms (degradedMode: true).`
              : `Đã chuyển về Code Thuần dự phòng trong ${res.latencyMs}ms (không gián đoạn luồng).`
            : isEn
              ? `Edge Agent returned validated JSON in ${res.latencyMs}ms.`
              : `Edge Agent trả về JSON hợp lệ trong ${res.latencyMs}ms.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Edge Agent failed.');
    } finally {
      setExecuting(false);
    }
  };

  const handleRunSelfTest = async () => {
    setRunningSelfTest(true);
    try {
      const report = await runEdgeAgentSelfTestAtEdge();
      setSelfTestReport(report);
      void loadTelemetry();
      onNotify(
        report.ok
          ? isEn
            ? 'All 3 Edge Agent security & fallback self-tests passed.'
            : 'Cả 3 Test Case (Schema · Timeout Fallback · Chặn Prompt Injection) đều ĐẠT.'
          : isEn
            ? 'Some Edge Agent self-test cases reported warnings.'
            : 'Có test case chưa đạt — xem chi tiết kết quả bên dưới.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Self-test failed.');
    } finally {
      setRunningSelfTest(false);
    }
  };

  const matrix = telemetryData?.matrix;
  const telemetry = telemetryData?.telemetry;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Cpu className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
            <h3 className="font-display text-sm font-extrabold text-[#0B192C]">
              {isEn
                ? '05. Isolated Edge AI Agent Bridge, Timeout Guard (3000ms) & D1 Telemetry'
                : '05. Cầu nối Edge AI Agent (Timeout Guard 3000ms), Fallback & Giám sát D1'}
            </h3>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            {isEn
              ? 'Balanced Architecture: 22 Group A Pure-Code capabilities · 4 Group B Single-Call JSON · 1 Group C Multi-Step Tool Agent (18.5% AI ratio). Zero Node.js dependencies.'
              : 'Kiến trúc Cân bằng: 22 tính năng Nhóm A (100% Code thuần) · 4 Nhóm B (Single-Call JSON) · 1 Nhóm C (Tool Calling Agent) — tỷ lệ AI 18.5%, tự lùi Code thuần khi vượt 3000ms.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loadingTelemetry}
            onClick={() => void loadTelemetry()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingTelemetry ? 'animate-spin' : ''}`} />
            <span>{isEn ? 'Refresh D1' : 'Làm mới D1'}</span>
          </button>

          <button
            type="button"
            disabled={runningSelfTest}
            onClick={() => void handleRunSelfTest()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#162C4B] disabled:opacity-60"
          >
            {runningSelfTest ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            )}
            <span>{isEn ? 'Run 3 Self-Test Cases' : 'Chạy 3 Test Case Bảo mật'}</span>
          </button>
        </div>
      </div>

      {/* Balanced Matrix + Telemetry KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3.5">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'Balanced AI Ratio' : 'Tỷ lệ Code Thuần / AI'}
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-[#0B192C] tabular-nums">
            {matrix ? `${matrix.aiRatioPercent}% AI` : '18.5% AI'}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700 font-medium tabular-nums">
            {matrix
              ? `${matrix.groupACount}A · ${matrix.groupBCount}B · ${matrix.groupCCount}C`
              : '22A · 4B · 1C'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3.5">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'p95 Latency / Guard' : 'Độ trễ p95 / Ngưỡng'}
          </p>
          <p
            className={`mt-1 font-display text-lg font-extrabold tabular-nums ${
              telemetry?.p95Warning ? 'text-[#C8102E]' : 'text-[#0B192C]'
            }`}
          >
            {telemetry ? `${telemetry.p95LatencyMs}ms` : '0ms'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            Guard: 3000ms
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3.5">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'Graceful Fallbacks' : 'Fallback Code thuần'}
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-[#0B192C] tabular-nums">
            {telemetry ? `${telemetry.fallbackCount} (${telemetry.fallbackRatePct}%)` : '0 (0%)'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">degradedMode safe</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3.5">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'KV Cache / Tokens Today' : 'Cache / Token Hôm nay'}
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-[#0B192C] tabular-nums">
            {telemetry ? telemetry.totalTokensToday.toLocaleString() : '0'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {telemetry ? `${telemetry.cacheHitCount} hits (${telemetry.cacheHitRatePct}%)` : '0 hits'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3.5 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'Injections Blocked' : 'Chặn Prompt Injection'}
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-emerald-700 tabular-nums">
            {telemetry ? telemetry.blockedInjectionCount : 0}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 font-mono">
            {telemetryData?.bindings.d1Active ? telemetryData.bindings.d1Mode : 'local-ready'}
          </p>
        </div>
      </div>

      {/* Self-Test Suite Verification Output */}
      {selfTestReport && (
        <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B192C]">
              <Activity className="h-3.5 w-3.5 text-[#C8102E]" />
              {isEn ? 'Step-05 Automated Verification Suite' : 'Kết quả Kiểm chứng 3 Kịch bản Bước 05'}
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              {new Date(selfTestReport.ranAt).toLocaleTimeString()}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {selfTestReport.cases.map((tc) => (
              <div
                key={tc.id}
                className={`rounded-lg border p-3 text-xs ${
                  tc.passed
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                    : 'border-rose-200 bg-rose-50/70 text-rose-950'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 font-semibold">
                  <span className="inline-flex items-center gap-1">
                    {tc.passed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                    )}
                    <span>{tc.passed ? 'PASS' : 'FAIL'}</span>
                  </span>
                  <span className="font-mono text-[10px] tabular-nums">{tc.latencyMs}ms</span>
                </div>
                <p className="mt-1 font-semibold">{tc.titleVi}</p>
                <p className="mt-0.5 text-[11px] opacity-85 break-words">{tc.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Edge Agent Execution Playground */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1">
              {isEn ? 'Select Group B / C Agent Task' : 'Chọn tác vụ Nhóm B (1-Shot) / Nhóm C (Tool Agent)'}
            </label>
            <select
              value={taskId}
              onChange={(e) => handleTaskChange(e.target.value as EdgeAgentTaskId)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C]"
            >
              <option value="agency_ops_copilot">
                [Nhóm C · Tool Agent] Điều phối Dự án Agency Đa bước
              </option>
              <option value="lead_triage">
                [Nhóm B · 1-Shot JSON] Phân loại Lead & Chuẩn hóa Brief
              </option>
              <option value="seo_copy_draft">
                [Nhóm B · 1-Shot JSON] Soạn thảo SEO Meta & FAQPage VI/EN
              </option>
              <option value="pin_cluster_summary">
                [Nhóm B · 1-Shot JSON] Gom nhóm Ghim Phản hồi thành Task Dev
              </option>
              <option value="crm_care_draft">
                [Nhóm B · 1-Shot JSON] Soạn kịch bản Chăm sóc CRM 360°
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B192C] mb-1">
              {isEn ? 'Input Payload (Sanitized & Injection-Guarded)' : 'Nội dung đầu vào (Tự lọc & chống Prompt Injection)'}
            </label>
            <textarea
              rows={4}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={simulateTimeout}
                onChange={(e) => setSimulateTimeout(e.target.checked)}
                className="h-4 w-4 accent-[#C8102E]"
              />
              <span>
                {isEn ? 'Simulate >3000ms timeout (test fallback)' : 'Giả lập Timeout >3000ms (Test Fallback)'}
              </span>
            </label>

            <button
              type="button"
              disabled={executing}
              onClick={() => void handleExecuteAgent()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-bold text-white hover:bg-[#A50D26] disabled:opacity-60"
            >
              {executing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isEn ? 'Run /api/agent/execute' : 'Chạy /api/agent/execute'}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 flex flex-col">
          {lastResult ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 font-mono">
                  <span className="font-bold text-[#0B192C]">{lastResult.modelUsed}</span>
                  <span className="text-slate-400">·</span>
                  <span className="tabular-nums text-slate-600">{lastResult.latencyMs}ms</span>
                  {lastResult.cacheHit && <span className="font-semibold text-emerald-700">CACHE HIT</span>}
                  {lastResult.degradedMode && (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                      <AlertTriangle className="h-3 w-3" />
                      degradedMode
                    </span>
                  )}
                </div>
                {lastResult.toolsUsed.length > 0 && (
                  <span className="font-mono text-[11px] text-slate-500">
                    Tools: {lastResult.toolsUsed.join(', ')}
                  </span>
                )}
              </div>
              {lastResult.fallbackReason && (
                <p className="mt-2 text-[11px] font-mono text-amber-800">
                  Fallback Reason: {lastResult.fallbackReason}
                </p>
              )}
              {lastResult.blockedReason && (
                <p className="mt-2 text-[11px] font-mono font-bold text-rose-700">
                  Blocked: {lastResult.blockedReason}
                </p>
              )}
              <pre className="mt-2.5 max-h-[260px] overflow-auto rounded-lg border border-slate-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-[#0B192C]">
                {JSON.stringify(lastResult.data, null, 2)}
              </pre>
            </>
          ) : (
            <div className="my-auto py-8 text-center text-xs text-slate-500 space-y-1">
              <p className="font-semibold text-[#0B192C]">
                {isEn
                  ? 'POST /api/agent/execute ready (JSON & SSE TransformStream)'
                  : 'Cổng POST /api/agent/execute đã sẵn sàng (Hỗ trợ JSON & SSE Streaming)'}
              </p>
              <p>
                {isEn
                  ? 'Select a task on the left or run the 3 automated verification test cases above.'
                  : 'Chọn tác vụ bên trái để chạy thử hoặc bấm "Chạy 3 Test Case Bảo mật" ở góc trên.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
