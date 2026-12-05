import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  Webhook,
  XCircle,
} from 'lucide-react';
import { isSandboxWebhookUrl, submitToWebhook } from '../../config/webhook';
import { useAppContext } from '../../context/AppContext';
import { getMockIdeaFormData } from '../../data/mockData';
import {
  clearLocalWebhookDeliveryLogs,
  detectWebhookProvider,
  extractSafeHostname,
  fetchEdgeWebhookLogs,
  mergeWebhookDeliveryLogs,
  subscribeWebhookDeliveryLogs,
  type WebhookDeliveryLogEntry,
  type WebhookProviderKind,
} from '../../services/webhookMonitorService';
import { generateAIStudioPrompt } from '../../utils/promptGenerator';

export interface WebhookMonitorWidgetProps {
  onNotify?: (msg: string) => void;
  defaultExpanded?: boolean;
}

type StatusFilter = 'all' | 'success' | 'error';
type ProviderFilter = 'all' | 'google_apps_script' | 'make_com';

const PROVIDER_LABELS: Record<WebhookProviderKind, { vi: string; en: string }> = {
  google_apps_script: { vi: 'Google Apps Script', en: 'Google Apps Script' },
  make_com: { vi: 'Make.com', en: 'Make.com' },
  server_secret: { vi: 'Edge Secret Webhook', en: 'Edge Secret Webhook' },
  custom_webhook: { vi: 'Custom Webhook', en: 'Custom Webhook' },
};

function formatTimeShort(iso: string, isEn: boolean): string {
  try {
    const dt = new Date(iso);
    return dt.toLocaleString(isEn ? 'en-US' : 'vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function WebhookMonitorWidget({
  onNotify,
  defaultExpanded = true,
}: WebhookMonitorWidgetProps) {
  const { lang, catalog, adminSettings, submissions, edgeStatus } = useAppContext();
  const isEn = lang === 'en';

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [livePolling, setLivePolling] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [testing, setTesting] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [providerFilter, setProviderFilter] = useState<ProviderFilter>('all');
  const [localLogs, setLocalLogs] = useState<WebhookDeliveryLogEntry[]>([]);
  const [serverLogs, setServerLogs] = useState<WebhookDeliveryLogEntry[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  // Subscribe to real-time client & cross-tab webhook delivery events
  useEffect(() => {
    return subscribeWebhookDeliveryLogs((logs) => {
      setLocalLogs(logs);
    });
  }, []);

  const syncServerLogs = useCallback(async (silent = false) => {
    if (!silent) setSyncing(true);
    try {
      const res = await fetchEdgeWebhookLogs();
      if (res.ok) {
        setServerLogs(res.logs);
      }
      setLastSyncedAt(new Date().toISOString());
    } finally {
      if (!silent) setSyncing(false);
    }
  }, []);

  // Initial sync + real-time 8-second polling when active
  useEffect(() => {
    void syncServerLogs(true);
    if (!livePolling) return;
    const timer = window.setInterval(() => {
      void syncServerLogs(true);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [livePolling, syncServerLogs]);

  const allLogs = useMemo(
    () =>
      mergeWebhookDeliveryLogs({
        localLogs,
        serverLogs,
        submissions,
        configuredWebhookUrl: adminSettings.webhookUrl,
        configuredDeliveryMode: adminSettings.webhookDeliveryMode,
        serverSecretConfigured: edgeStatus.webhookSecretConfigured,
      }),
    [
      localLogs,
      serverLogs,
      submissions,
      adminSettings.webhookUrl,
      adminSettings.webhookDeliveryMode,
      edgeStatus.webhookSecretConfigured,
    ]
  );

  const filteredLogs = useMemo(() => {
    return allLogs.filter((entry) => {
      if (statusFilter === 'success' && entry.status !== 'success' && entry.status !== 'simulated') {
        return false;
      }
      if (statusFilter === 'error' && entry.status !== 'error') {
        return false;
      }
      if (providerFilter !== 'all' && entry.provider !== providerFilter) {
        return false;
      }
      return true;
    });
  }, [allLogs, statusFilter, providerFilter]);

  const metrics = useMemo(() => {
    const total = allLogs.length;
    const succeeded = allLogs.filter(
      (l) => l.status === 'success' || l.status === 'simulated'
    ).length;
    const failed = allLogs.filter((l) => l.status === 'error').length;
    const latencies = allLogs
      .map((l) => l.latencyMs)
      .filter((ms): ms is number => typeof ms === 'number' && ms > 0);
    const avgLatencyMs =
      latencies.length > 0
        ? Math.round(latencies.reduce((sum, ms) => sum + ms, 0) / latencies.length)
        : 0;
    const successRate = total > 0 ? Math.round((succeeded / total) * 100) : 100;
    return { total, succeeded, failed, avgLatencyMs, successRate };
  }, [allLogs]);

  const activeProvider = detectWebhookProvider(
    adminSettings.webhookUrl,
    edgeStatus.webhookSecretConfigured
  );
  const activeHost =
    edgeStatus.webhookSecretConfigured && isSandboxWebhookUrl(adminSettings.webhookUrl)
      ? 'server-secret'
      : extractSafeHostname(adminSettings.webhookUrl);

  const handleDispatchTestPrdWebhook = async () => {
    setTesting(true);
    try {
      const sample = getMockIdeaFormData(lang);
      const prd = generateAIStudioPrompt(sample, catalog, lang);
      const testCode = `PRD-TEST-${String(Date.now()).slice(-4)}`;
      const res = await submitToWebhook({
        formData: sample,
        catalog,
        submittedLanguage: lang,
        markdownPrd: prd,
        dynamicWebhookUrl: adminSettings.webhookUrl,
        useServerWebhook: edgeStatus.webhookSecretConfigured,
        deliveryMode: adminSettings.webhookDeliveryMode,
        allowedHosts: adminSettings.securityEdge.allowedWebhookHosts,
        enableAutoWebhook: true,
        requestCode: testCode,
        taskType: 'prd_test_ping',
      });
      await syncServerLogs(true);

      if (res.status === 'sent') {
        onNotify?.(
          isEn
            ? `Test PRD webhook (${testCode}) delivered successfully.`
            : `Đã gửi thử Webhook PRD (${testCode}) thành công.`
        );
      } else if (res.status === 'not_configured') {
        onNotify?.(
          isEn
            ? 'No Webhook URL configured. Add a Google Apps Script or Make.com URL in Security & Edge.'
            : 'Chưa cấu hình URL Webhook. Hãy thêm link Google Apps Script hoặc Make.com ở mục Bảo mật & Edge.'
        );
      } else {
        onNotify?.(
          res.errorMessage ||
            (isEn ? 'Test PRD webhook delivery failed.' : 'Gửi thử Webhook PRD thất bại.')
        );
      }
    } finally {
      setTesting(false);
    }
  };

  const handleRetryDelivery = async (entry: WebhookDeliveryLogEntry) => {
    const matchedSubmission = submissions.find((s) => s.requestCode === entry.requestCode);
    if (!matchedSubmission) {
      onNotify?.(
        isEn
          ? `Original submission ${entry.requestCode} is not loaded in memory.`
          : `Không tìm thấy hồ sơ gốc ${entry.requestCode} trong bộ nhớ.`
      );
      return;
    }

    setRetryingId(entry.id);
    try {
      const res = await submitToWebhook({
        formData: matchedSubmission.formData,
        catalog,
        submittedLanguage: matchedSubmission.submittedLanguage || lang,
        markdownPrd: matchedSubmission.markdownPrd,
        dynamicWebhookUrl: adminSettings.webhookUrl,
        useServerWebhook: edgeStatus.webhookSecretConfigured,
        deliveryMode: adminSettings.webhookDeliveryMode,
        allowedHosts: adminSettings.securityEdge.allowedWebhookHosts,
        enableAutoWebhook: true,
        requestCode: matchedSubmission.requestCode,
        taskType: 'prd_generation',
      });
      await syncServerLogs(true);
      onNotify?.(
        res.status === 'sent'
          ? isEn
            ? `Retried PRD webhook for ${matchedSubmission.requestCode} — delivered!`
            : `Đã gửi lại Webhook PRD cho ${matchedSubmission.requestCode} thành công!`
          : res.errorMessage ||
              (isEn ? 'Retry delivery failed.' : 'Gửi lại Webhook thất bại.')
      );
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <section
      aria-label={
        isEn
          ? 'Real-Time Webhook Delivery Monitor'
          : 'Bảng giám sát gửi Webhook theo thời gian thực'
      }
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B192C] text-white">
            <Webhook className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm font-extrabold text-[#0B192C]">
                {isEn
                  ? 'Webhook Delivery Monitor · GAS / Make.com'
                  : 'Giám sát Webhook Thời gian thực · GAS / Make.com'}
              </h2>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-600">
                <Activity
                  className={`h-3 w-3 ${livePolling ? 'text-emerald-600' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>{PROVIDER_LABELS[activeProvider][lang]}</span>
                <span className="text-slate-400">({activeHost})</span>
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEn
                ? 'Live delivery status, latency, and success/error logs for automated PRD generation webhooks.'
                : 'Theo dõi trạng thái gửi, độ trễ và nhật ký thành công/lỗi cho các tác vụ xuất bản PRD tự động.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setLivePolling((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              livePolling
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-slate-200 bg-white text-slate-600 hover:border-[#0B192C]'
            }`}
          >
            {livePolling ? (
              <Pause className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Play className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{livePolling ? (isEn ? 'Live 8s' : 'Live 8s') : isEn ? 'Paused' : 'Tạm dừng'}</span>
          </button>

          <button
            type="button"
            disabled={syncing}
            onClick={() => void syncServerLogs(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isEn ? 'Refresh' : 'Làm mới'}</span>
          </button>

          <button
            type="button"
            disabled={testing}
            onClick={() => void handleDispatchTestPrdWebhook()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 whitespace-nowrap"
          >
            {testing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isEn ? 'Test PRD Ping' : 'Gửi thử PRD'}</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-label={expanded ? 'Collapse webhook monitor' : 'Expand webhook monitor'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Summary KPI Strip (Always visible even when collapsed) */}
      <div className="grid grid-cols-2 gap-px bg-slate-200 sm:grid-cols-4 text-xs">
        <div className="bg-[#F8FAFC] px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'Total PRD Deliveries' : 'Tổng lượt gửi PRD'}
          </p>
          <p className="mt-0.5 font-mono text-lg font-extrabold text-[#0B192C] tabular-nums">
            {metrics.total}
          </p>
        </div>
        <div className="bg-[#F8FAFC] px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'Delivery Success Rate' : 'Tỷ lệ Thành công'}
          </p>
          <p className="mt-0.5 font-mono text-lg font-extrabold text-emerald-700 tabular-nums">
            {metrics.successRate}%
          </p>
        </div>
        <div className="bg-[#F8FAFC] px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'Failed Deliveries' : 'Lượt lỗi / Thất bại'}
          </p>
          <p
            className={`mt-0.5 font-mono text-lg font-extrabold tabular-nums ${
              metrics.failed > 0 ? 'text-[#C8102E]' : 'text-[#0B192C]'
            }`}
          >
            {metrics.failed}
          </p>
        </div>
        <div className="bg-[#F8FAFC] px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">
            {isEn ? 'Avg Response Latency' : 'Độ trễ trung bình'}
          </p>
          <p className="mt-0.5 font-mono text-lg font-extrabold text-[#0B192C] tabular-nums">
            {metrics.avgLatencyMs > 0 ? `${metrics.avgLatencyMs}ms` : '—'}
          </p>
        </div>
      </div>

      {expanded && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: isEn ? 'All Logs' : 'Tất cả' },
                  { id: 'success', label: isEn ? 'Success' : 'Thành công' },
                  { id: 'error', label: isEn ? 'Errors' : 'Lỗi' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                    statusFilter === item.id
                      ? 'bg-[#0B192C] text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C]'
                  }`}
                >
                  {item.label}
                </button>
              ))}

              <span className="mx-1 text-slate-300" aria-hidden="true">
                |
              </span>

              {(
                [
                  { id: 'all', label: isEn ? 'All Targets' : 'Mọi đích' },
                  { id: 'google_apps_script', label: 'Google Apps Script' },
                  { id: 'make_com', label: 'Make.com' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setProviderFilter(item.id)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                    providerFilter === item.id
                      ? 'bg-[#C8102E] text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              {lastSyncedAt && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  <span>{formatTimeShort(lastSyncedAt, isEn)}</span>
                </span>
              )}
              {localLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearLocalWebhookDeliveryLogs();
                    onNotify?.(
                      isEn ? 'Cleared local webhook logs.' : 'Đã xóa nhật ký Webhook cục bộ.'
                    );
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-[#C8102E]"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>{isEn ? 'Clear Local' : 'Xóa log cục bộ'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Delivery Log List */}
          {filteredLogs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
              {isEn
                ? 'No webhook delivery logs match the current filter. Click "Test PRD Ping" to verify your Google Apps Script or Make.com endpoint.'
                : 'Chưa có nhật ký gửi Webhook phù hợp bộ lọc. Nhấn "Gửi thử PRD" để kiểm tra kết nối Google Apps Script hoặc Make.com.'}
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-200 rounded-lg border border-slate-200">
              {filteredLogs.map((entry) => {
                const isSuccess = entry.status === 'success' || entry.status === 'simulated';
                const isError = entry.status === 'error';
                const isDelivering = entry.status === 'delivering';
                const canRetry =
                  isError && submissions.some((s) => s.requestCode === entry.requestCode);

                return (
                  <div
                    key={entry.id}
                    className={`px-4 py-3 text-xs transition-colors ${
                      isError ? 'bg-rose-50/40' : 'bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div className="mt-0.5 shrink-0">
                          {isDelivering ? (
                            <Loader2
                              className="h-4 w-4 animate-spin text-[#0B192C]"
                              aria-hidden="true"
                            />
                          ) : isSuccess ? (
                            <CheckCircle2
                              className="h-4 w-4 text-emerald-600"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#0B192C]">
                              {entry.requestCode}
                            </span>
                            <span className="font-semibold text-slate-800 truncate">
                              {entry.brandName}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                              <FileText className="h-2.5 w-2.5" aria-hidden="true" />
                              <span>
                                {entry.taskType === 'prd_test_ping'
                                  ? isEn
                                    ? 'PRD Test'
                                    : 'Kiểm thử PRD'
                                  : 'PRD Task'}
                              </span>
                              {typeof entry.prdChars === 'number' && entry.prdChars > 0 && (
                                <span className="tabular-nums">· {entry.prdChars}c</span>
                              )}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                            <span className="font-medium text-slate-700">
                              {PROVIDER_LABELS[entry.provider][lang]}
                            </span>
                            <span className="font-mono text-slate-500">{entry.targetHost}</span>
                            <span className="font-mono uppercase text-[10px] text-slate-400">
                              {entry.deliveryMode === 'edge_proxy' ||
                              entry.deliveryMode === 'edge_secret'
                                ? 'Edge Proxy'
                                : entry.deliveryMode === 'sandbox'
                                  ? 'Sandbox'
                                  : 'Direct'}
                            </span>
                          </div>

                          {isError && entry.errorMessage && (
                            <p className="mt-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 font-mono text-[11px] text-[#8B0A1F]">
                              {entry.errorMessage}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right font-mono text-[11px] tabular-nums">
                          <div className="flex items-center justify-end gap-1.5">
                            {entry.httpStatus && (
                              <span
                                className={`font-bold ${
                                  isSuccess ? 'text-emerald-700' : 'text-[#C8102E]'
                                }`}
                              >
                                HTTP {entry.httpStatus}
                              </span>
                            )}
                            {entry.status === 'simulated' && (
                              <span className="text-amber-700 font-semibold">
                                {isEn ? 'Simulated' : 'Mô phỏng'}
                              </span>
                            )}
                            {typeof entry.latencyMs === 'number' && (
                              <span className="text-slate-500">{entry.latencyMs}ms</span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400">
                            {formatTimeShort(entry.timestamp, isEn)}
                          </p>
                        </div>

                        {canRetry && (
                          <button
                            type="button"
                            disabled={retryingId === entry.id}
                            onClick={() => void handleRetryDelivery(entry)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#C8102E] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#C8102E] hover:bg-[#C8102E] hover:text-white disabled:opacity-60 whitespace-nowrap"
                          >
                            {retryingId === entry.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                            ) : (
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>{isEn ? 'Retry' : 'Gửi lại'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
