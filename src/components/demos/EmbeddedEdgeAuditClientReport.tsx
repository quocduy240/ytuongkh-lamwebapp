import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Gauge,
  Layers,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Users,
} from 'lucide-react';
import {
  buildEdgeAuditEmbedUrl,
  EDGE_AUDIT_BASE_URL,
  EdgeAuditBridgeSummary,
  EdgeAuditCatalogItem,
  fetchEdgeAuditCatalog,
  syncCustomerBriefWithEdgeAudit,
} from '../../services/edgeAuditGmailBridge';

interface EmbeddedEdgeAuditClientReportProps {
  clientGmail: string;
  brandName?: string;
  targetUrl?: string;
  lang?: 'vi' | 'en';
  onRequestUpgrade?: () => void;
}

type ReportTab = 'overview' | 'personas' | 'roadmap' | 'iframe';

export function EmbeddedEdgeAuditClientReport({
  clientGmail,
  brandName,
  targetUrl,
  lang = 'vi',
  onRequestUpgrade,
}: EmbeddedEdgeAuditClientReportProps) {
  const isEn = lang === 'en';
  const cleanGmail = (clientGmail || 'ceo.legacyretail@gmail.com').trim().toLowerCase();

  const [activeTab, setActiveTab] = useState<ReportTab>('overview');
  const [compareMode, setCompareMode] = useState<'before' | 'after'>('after');
  const [summary, setSummary] = useState<EdgeAuditBridgeSummary | null>(null);
  const [catalog, setCatalog] = useState<EdgeAuditCatalogItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [liveIframeScore, setLiveIframeScore] = useState<{ score: number; grade: string } | null>(
    null
  );

  // Interactive 4-Persona selector
  const [activePersonaIdx, setActivePersonaIdx] = useState<number>(0);

  // Interactive 4G Speed Race simulator
  const [raceRunning, setRaceRunning] = useState<boolean>(false);
  const [edgeProgress, setEdgeProgress] = useState<number>(0);
  const [legacyProgress, setLegacyProgress] = useState<number>(0);
  const [raceElapsedMs, setRaceElapsedMs] = useState<number>(0);
  const raceRafRef = useRef<number | null>(null);

  // Interactive ROI Impact estimator
  const [monthlyVisitors, setMonthlyVisitors] = useState<number>(15000);
  const [avgOrderVnd, setAvgOrderVnd] = useState<number>(1200000);

  // Load real live EdgeAudit report via CORS-free same-origin proxy
  useEffect(() => {
    let active = true;
    setLoading(true);

    const loadAll = async () => {
      const [auditRes, catalogRes] = await Promise.all([
        syncCustomerBriefWithEdgeAudit({
          clientGmail: cleanGmail,
          brandName,
          existingDomain: targetUrl,
          projectId: selectedProjectId || undefined,
          timeoutMs: 8500,
        }),
        catalog.length === 0 ? fetchEdgeAuditCatalog() : Promise.resolve(catalog),
      ]);
      if (!active) return;
      if (auditRes) {
        setSummary(auditRes);
        setActivePersonaIdx(0);
      }
      if (catalogRes.length > 0 && catalog.length === 0) {
        setCatalog(catalogRes);
      }
      setLoading(false);
    };

    void loadAll();
    return () => {
      active = false;
    };
  }, [cleanGmail, brandName, targetUrl, selectedProjectId]);

  // Listen to EDGEAUDIT_GMAIL_BRIDGE_V1 postMessage with strict origin verification
  useEffect(() => {
    const handleBridgeMessage = (event: MessageEvent) => {
      if (event.origin !== EDGE_AUDIT_BASE_URL) return;
      const payload = event.data as {
        channel?: string;
        data?: {
          projectMetrics?: {
            overallScore?: unknown;
            grade?: unknown;
          };
        };
      } | null;

      if (payload?.channel === 'EDGEAUDIT_GMAIL_BRIDGE_V1' && payload?.data?.projectMetrics) {
        const rawScore = Number(payload.data.projectMetrics.overallScore);
        const rawGrade = payload.data.projectMetrics.grade;
        if (!Number.isNaN(rawScore) && typeof rawGrade === 'string') {
          setLiveIframeScore({
            score: Math.max(0, Math.min(100, Math.round(rawScore))),
            grade: rawGrade.slice(0, 4),
          });
        }
      }
    };

    window.addEventListener('message', handleBridgeMessage);
    return () => window.removeEventListener('message', handleBridgeMessage);
  }, []);

  // Cleanup animation frame on unmount
  useEffect(() => {
    return () => {
      if (raceRafRef.current !== null) {
        cancelAnimationFrame(raceRafRef.current);
      }
    };
  }, []);

  const legacyTotalDurationMs = useMemo(() => {
    const raw = summary?.totalTimeMs || (summary?.ttfbMs ? summary.ttfbMs * 2.2 : 1850);
    return Math.max(1200, Math.min(4800, raw));
  }, [summary?.totalTimeMs, summary?.ttfbMs]);

  const edgeTotalDurationMs = 320;

  const startSpeedRace = () => {
    if (raceRafRef.current !== null) {
      cancelAnimationFrame(raceRafRef.current);
    }
    setRaceRunning(true);
    setEdgeProgress(0);
    setLegacyProgress(0);
    setRaceElapsedMs(0);

    const startedAt = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startedAt;
      setRaceElapsedMs(Math.round(elapsed));
      const nextEdge = Math.min(100, (elapsed / edgeTotalDurationMs) * 100);
      const nextLegacy = Math.min(100, (elapsed / legacyTotalDurationMs) * 100);
      setEdgeProgress(nextEdge);
      setLegacyProgress(nextLegacy);

      if (elapsed < legacyTotalDurationMs) {
        raceRafRef.current = requestAnimationFrame(tick);
      } else {
        setRaceRunning(false);
        raceRafRef.current = null;
      }
    };
    raceRafRef.current = requestAnimationFrame(tick);
  };

  const resetSpeedRace = () => {
    if (raceRafRef.current !== null) {
      cancelAnimationFrame(raceRafRef.current);
      raceRafRef.current = null;
    }
    setRaceRunning(false);
    setEdgeProgress(0);
    setLegacyProgress(0);
    setRaceElapsedMs(0);
  };

  // Quantified ROI impact based on real diagnosed friction drop
  const roiProjection = useMemo(() => {
    const legacyFriction = summary?.frictionIndex ?? 82;
    const edgeFriction = 8;
    const frictionReductionRatio = Math.max(0.15, (legacyFriction - edgeFriction) / 100);
    // Conservative mobile retention lift: 8% to 22% of monthly traffic rescued from bounce
    const rescuedVisitors = Math.round(monthlyVisitors * (0.08 + frictionReductionRatio * 0.16));
    // Conservative 2.4% lead/order conversion on rescued high-intent visitors
    const extraOrdersPerMonth = Math.max(1, Math.round(rescuedVisitors * 0.024));
    const monthlyUpliftVnd = extraOrdersPerMonth * avgOrderVnd;
    return {
      rescuedVisitors,
      extraOrdersPerMonth,
      monthlyUpliftVnd,
    };
  }, [monthlyVisitors, avgOrderVnd, summary?.frictionIndex]);

  const iframeUrl = buildEdgeAuditEmbedUrl(cleanGmail);
  const activePersona = summary?.personas?.[activePersonaIdx] || null;
  const displayScore = liveIframeScore?.score ?? summary?.overallScore ?? 42;
  const displayGrade = liveIframeScore?.grade ?? summary?.grade ?? 'D';

  const formatVnd = (amount: number) => {
    if (amount >= 1_000_000_000) {
      return `${(amount / 1_000_000_000).toFixed(1)} tỷ đ`;
    }
    return `${Math.round(amount / 1_000_000).toLocaleString('vi-VN')} triệu đ`;
  };

  return (
    <section
      aria-label={
        isEn
          ? 'EdgeAudit Interactive Diagnosis & Upgrade Proposal'
          : 'Chẩn Đoán Kỹ Thuật Trực Quan & Đề Xuất Nâng Cấp Website'
      }
      className="no-print mt-8 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden"
    >
      {/* Top Editorial Header */}
      <div className="border-b border-slate-200 bg-[#F8FAFC] px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#C8102E]">
              {isEn
                ? 'EdgeAudit Studio · Live Technical Diagnosis'
                : 'EdgeAudit Studio · Chẩn Đoán Kỹ Thuật Thực Tế'}
            </p>
            <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-[#0B192C] text-balance">
              {isEn
                ? `Before & After Upgrade Blueprint for ${brandName || cleanGmail}`
                : `So Sánh Trước & Sau Nâng Cấp Cho ${brandName || cleanGmail}`}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>
                {isEn ? 'Gmail Identity:' : 'Định danh Gmail:'}{' '}
                <strong className="font-medium text-[#0B192C]">{cleanGmail}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {isEn ? '0% Source Code Exposed' : 'Cam kết 0% lộ mã nguồn'}
              </span>
              {summary?.hostname && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-600">{summary.hostname}</span>
                </>
              )}
            </div>
          </div>

          {/* Right side: Sample Benchmark Switcher + Fullscreen link */}
          <div className="flex flex-wrap items-center gap-2">
            {catalog.length > 1 && (
              <label className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="sr-only">
                  {isEn ? 'Select analyzed website' : 'Chọn hồ sơ website đã quét'}
                </span>
                <select
                  value={selectedProjectId || summary?.projectId || ''}
                  onChange={(e) => {
                    resetSpeedRace();
                    setSelectedProjectId(e.target.value);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                >
                  {catalog.map((item) => (
                    <option key={item.projectId} value={item.projectId}>
                      {item.hostname} ({item.overallScore}/100 · {item.grade})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <a
              href={iframeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{isEn ? 'Open EdgeAudit' : 'Mở EdgeAudit'}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Interactive Mode Segmented Tabs */}
        <div
          role="tablist"
          aria-label={isEn ? 'Diagnostic views' : 'Các góc nhìn chẩn đoán'}
          className="mt-4 flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1"
        >
          {(
            [
              {
                id: 'overview' as const,
                icon: Gauge,
                label: isEn ? 'Speed Race & Vitals' : 'So Sánh & Đua Tốc Độ 4G',
              },
              {
                id: 'personas' as const,
                icon: Users,
                label: isEn ? '4 Customer Personas' : 'Trải Nghiệm 4 Nhóm Khách',
              },
              {
                id: 'roadmap' as const,
                icon: Sliders,
                label: isEn ? '4D Architecture & ROI' : 'Kiến Trúc 4D & Ước Tính ROI',
              },
              {
                id: 'iframe' as const,
                icon: Layers,
                label: isEn ? 'Live EdgeAudit View' : 'Nhúng Báo Cáo Gốc',
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#0B192C] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Body Content */}
      <div className="p-5 sm:p-6">
        {loading && !summary ? (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#C8102E]" aria-hidden="true" />
            <p className="text-sm font-medium text-[#0B192C]">
              {isEn
                ? 'Syncing live diagnostic telemetry from EdgeAudit Studio...'
                : 'Đang đồng bộ số liệu chẩn đoán trực tiếp từ EdgeAudit Studio...'}
            </p>
          </div>
        ) : activeTab === 'overview' ? (
          <div className="space-y-6">
            {/* Before / After Interactive Flip Control */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {isEn ? 'Interactive Comparison Mode' : 'Chế độ xem đối chiếu trực quan'}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#0B192C]">
                  {compareMode === 'after'
                    ? isEn
                      ? 'Projected New Demo on Cloudflare Workers Edge (Grade A+)'
                      : 'Trạng thái Bản Demo Mới trên Cloudflare Edge (Chuẩn A+)'
                    : isEn
                      ? `Diagnosed Baseline: ${summary?.hostname || 'Current Website'} (Grade ${displayGrade})`
                      : `Hiện trạng đo thực tế: ${summary?.hostname || 'Web hiện tại'} (Hạng ${displayGrade})`}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-200/80 p-1">
                <button
                  type="button"
                  onClick={() => setCompareMode('before')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    compareMode === 'before'
                      ? 'bg-[#C8102E] text-white shadow-sm'
                      : 'text-slate-700 hover:text-[#0B192C]'
                  }`}
                >
                  {isEn ? 'Before (Legacy)' : 'Trước (Web cũ)'}
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode('after')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    compareMode === 'after'
                      ? 'bg-[#0B192C] text-white shadow-sm'
                      : 'text-slate-700 hover:text-[#0B192C]'
                  }`}
                >
                  {isEn ? 'After (New Demo)' : 'Sau (Demo mới)'}
                </button>
              </div>
            </div>

            {/* 4-Column Tabular KPI Strip */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                {
                  label: isEn ? 'System Health Score' : 'Điểm Sức Khỏe Tổng Thể',
                  before: `${displayScore}/100 (${displayGrade})`,
                  after: '98/100 (A+)',
                  delta: `+${Math.max(10, 98 - displayScore)} điểm`,
                },
                {
                  label: isEn ? 'Server Response (TTFB)' : 'Độ Trễ Phản Hồi (TTFB)',
                  before: `${summary?.ttfbMs || 845} ms`,
                  after: '28 ms',
                  delta:
                    summary?.ttfbMs && summary.ttfbMs > 60
                      ? `Nhanh hơn ${Math.max(2, Math.round(summary.ttfbMs / 28))}x`
                      : 'Siêu tốc Edge',
                },
                {
                  label: isEn ? 'OWASP Security Shield' : 'An Toàn Bảo Mật OWASP',
                  before: `${summary?.securityScore ?? 26}/100`,
                  after: '99/100',
                  delta: `${summary?.confirmedVulnerabilities ?? 8} lỗi được vá triệt để`,
                },
                {
                  label: isEn ? 'Mobile UX Friction' : 'Độ Ma Sát Trên Di Động',
                  before: `${summary?.frictionIndex ?? 92}%`,
                  after: '< 8%',
                  delta: isEn ? 'Smooth 4G checkout' : 'Mượt trên 4G & Zalo',
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-xl border border-slate-200 bg-white p-4 transition-colors"
                >
                  <p className="text-xs text-slate-500">{kpi.label}</p>
                  <p
                    className={`mt-1.5 font-display text-2xl font-extrabold tabular-nums ${
                      compareMode === 'after' ? 'text-[#0B192C]' : 'text-[#C8102E]'
                    }`}
                  >
                    {compareMode === 'after' ? kpi.after : kpi.before}
                  </p>
                  <p className="mt-1 text-xs font-medium text-emerald-700 tabular-nums">
                    {compareMode === 'after'
                      ? kpi.delta
                      : `${isEn ? 'Target:' : 'Mục tiêu:'} ${kpi.after}`}
                  </p>
                </div>
              ))}
            </div>

            {/* Interactive 4G Speed Race Simulator */}
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn
                      ? 'Interactive 4G Mobile Load Speed Simulator'
                      : 'Mô Phỏng Tốc Độ Tải Trang Thực Tế Trên Mạng 4G'}
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {isEn
                      ? 'Click play to visually feel the load time difference between legacy origin hosting and the new Cloudflare Edge Demo.'
                      : 'Bấm chạy thử để cảm nhận trực quan độ chênh lệch thời gian mở trang giữa máy chủ cũ và bản Demo mới.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={startSpeedRace}
                    disabled={raceRunning}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {raceRunning
                        ? isEn
                          ? `Racing ${raceElapsedMs}ms...`
                          : `Đang đo ${raceElapsedMs}ms...`
                        : isEn
                          ? 'Run 4G Speed Race'
                          : 'Chạy Thử Tốc Độ 4G'}
                    </span>
                  </button>
                  {(edgeProgress > 0 || legacyProgress > 0) && !raceRunning && (
                    <button
                      type="button"
                      onClick={resetSpeedRace}
                      aria-label={isEn ? 'Reset speed race' : 'Đặt lại mô phỏng'}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 space-y-3.5">
                {/* Track 1: New Demo */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0B192C]">
                      {isEn
                        ? `New ${brandName || 'Brand'} Demo (Cloudflare Edge HTTP/3)`
                        : `Bản Demo Mới ${brandName || ''} (Cloudflare Edge HTTP/3)`}
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {edgeProgress >= 100
                        ? `${edgeTotalDurationMs} ms · ${isEn ? 'Ready to convert!' : 'Sẵn sàng chốt đơn!'}`
                        : `TTFB 28 ms · Target ${edgeTotalDurationMs} ms`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-[width] duration-75"
                      style={{ width: `${edgeProgress || 100}%`, opacity: edgeProgress === 0 ? 0.25 : 1 }}
                    />
                  </div>
                </div>

                {/* Track 2: Legacy Baseline */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600">
                      {summary?.hostname || (isEn ? 'Legacy Website' : 'Website hiện tại')} (
                      {summary?.protocol || 'HTTP/1.1'} · {summary?.detectedServer || 'Origin'})
                    </span>
                    <span className="font-mono font-semibold text-[#C8102E] tabular-nums">
                      {legacyProgress >= 100
                        ? `${legacyTotalDurationMs} ms · ${isEn ? 'Slow load' : 'Khách dễ thoát trang'}`
                        : `TTFB ${summary?.ttfbMs || 845} ms · Total ${legacyTotalDurationMs} ms`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[#C8102E] transition-[width] duration-75"
                      style={{
                        width: `${legacyProgress || 100}%`,
                        opacity: legacyProgress === 0 ? 0.25 : 1,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Core Web Vitals & Sanitized Top Issues (2-Column Balanced Split) */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Core Web Vitals */}
              {summary?.coreWebVitals && summary.coreWebVitals.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h4 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn ? 'Measured Core Web Vitals' : 'Chỉ Số Core Web Vitals Thực Tế'}
                  </h4>
                  <div className="mt-3 divide-y divide-slate-100">
                    {summary.coreWebVitals.map((vital) => (
                      <div key={vital.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-[#0B192C]">{vital.label}</span>
                          <span className="font-mono text-xs font-bold tabular-nums text-[#C8102E]">
                            {vital.valueDisplay}{' '}
                            <span className="font-normal text-slate-400">
                              / {vital.targetThreshold}
                            </span>
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{vital.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ROI Benchmarks Table */}
              {summary?.roiComparisons && summary.roiComparisons.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h4 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn ? 'Before / After Upgrade Commitments' : 'Cam Kết Đối Chiếu Trước & Sau'}
                  </h4>
                  <div className="mt-3 divide-y divide-slate-100">
                    {summary.roiComparisons.slice(0, 4).map((row, idx) => (
                      <div key={idx} className="py-2.5 first:pt-0 last:pb-0">
                        <p className="text-xs font-semibold text-[#0B192C]">{row.metricLabel}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                          <span className="text-slate-500 line-through">{row.currentValue}</span>
                          <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" aria-hidden="true" />
                          <span className="font-semibold text-emerald-700">
                            {row.projectedEdgeValue}
                          </span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-medium text-[#0B192C]">{row.improvementDelta}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : activeTab === 'personas' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-base font-bold text-[#0B192C]">
                  {isEn
                    ? 'How 4 Real Customer Groups Experience Your Website'
                    : 'Mô Phỏng Hành Trình Của 4 Nhóm Khách Hàng Thực Tế'}
                </h4>
                <p className="mt-0.5 text-xs text-slate-600">
                  {isEn
                    ? 'Select each customer archetype to see where legacy sites lose trust and how the new Demo fixes it.'
                    : 'Chọn từng chân dung khách hàng để thấy rõ điểm rơi bỏ trang ở web cũ và cách bản Demo mới giữ chân họ.'}
                </p>
              </div>
            </div>

            {summary?.personas && summary.personas.length > 0 ? (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {summary.personas.map((persona, idx) => {
                    const active = idx === activePersonaIdx;
                    return (
                      <button
                        key={persona.id}
                        type="button"
                        onClick={() => setActivePersonaIdx(idx)}
                        className={`rounded-xl border p-3.5 text-left transition-colors ${
                          active
                            ? 'border-[#0B192C] bg-[#0B192C] text-white'
                            : 'border-slate-200 bg-[#F8FAFC] text-[#0B192C] hover:border-slate-400'
                        }`}
                      >
                        <p className="text-xs font-bold truncate">{persona.name}</p>
                        <p
                          className={`mt-1 text-[11px] truncate ${
                            active ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {persona.deviceProfile}
                        </p>
                        <p
                          className={`mt-2 text-xs font-semibold tabular-nums ${
                            active ? 'text-amber-300' : 'text-[#C8102E]'
                          }`}
                        >
                          {isEn ? 'Legacy friction:' : 'Ma sát web cũ:'} {persona.frictionScore}%
                        </p>
                      </button>
                    );
                  })}
                </div>

                {activePersona && (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {/* Left: Legacy Pain Point */}
                    <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#C8102E]">
                          {isEn ? 'Current Experience (Friction Detected)' : 'Trải Nghiệm Web Cũ (Gặp Điểm Nghẽn)'}
                        </span>
                        <span className="font-mono font-semibold text-slate-600 tabular-nums">
                          {activePersona.frictionScore}% friction
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#0B192C]">
                        {activePersona.overallVerdict}
                      </p>
                      <div className="space-y-2.5 pt-1">
                        {activePersona.steps.map((step) => (
                          <div
                            key={step.stepNumber}
                            className="rounded-lg border border-slate-200 bg-white p-3"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-[#0B192C]">
                                {step.stepNumber}. {step.actionName}
                              </span>
                              <span className="font-mono text-slate-500 tabular-nums">
                                {step.durationSec}
                              </span>
                            </div>
                            {step.personaQuote && (
                              <p className="mt-1.5 text-xs italic text-slate-700">
                                {step.personaQuote}
                              </p>
                            )}
                            <p className="mt-1 text-[11px] text-[#C8102E]">{step.frictionNote}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Right: New Demo Resolution */}
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-emerald-800">
                          {isEn
                            ? 'Upgraded Experience on Your New Demo'
                            : 'Trải Nghiệm Mượt Mà Trên Bản Demo Mới'}
                        </span>
                        <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                          &lt; 8% friction
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#0B192C]">
                        {isEn
                          ? `${activePersona.name} completes their goal effortlessly in under 1.2 seconds with zero layout shifts.`
                          : `${activePersona.name} hoàn tất mục tiêu truy cập mượt mà dưới 1.2 giây, không giật khung hình và an tâm tuyệt đối.`}
                      </p>
                      <ul className="space-y-2.5 pt-1 text-xs text-slate-700">
                        <li className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                          <span>
                            {isEn
                              ? 'Cloudflare Edge HTTP/3 + AVIF media drops first-byte latency below 35ms on 4G networks & Zalo In-App Browser.'
                              : 'Hạ tầng Cloudflare Edge HTTP/3 + tối ưu ảnh AVIF giảm thời gian tải xuống dưới 35ms ngay cả trên 4G và trình duyệt Zalo.'}
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                          <span>
                            {isEn
                              ? 'WCAG 2.1 AA semantic landmarks, contrast ratios >= 4.5:1, and fixed media dimensions eliminate CLS jumping.'
                              : 'Chuẩn ngữ nghĩa WCAG 2.1 AA, tương phản cao >= 4.5:1 và khung ảnh cố định triệt tiêu hoàn toàn lỗi bấm trượt.'}
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                          <span>
                            {isEn
                              ? 'Zero-Trust HSTS Preload + CSP + HttpOnly Cookies give security-conscious buyers full confidence to inquire & pay.'
                              : 'Khiên bảo mật HSTS Preload + CSP + Cookie chuẩn ngân hàng giúp khách hàng yên tâm để lại thông tin & thanh toán.'}
                          </span>
                        </li>
                      </ul>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-600">
                {isEn
                  ? 'Persona simulation data is syncing for this domain.'
                  : 'Dữ liệu hành trình Persona đang được đồng bộ cho tên miền này.'}
              </p>
            )}
          </div>
        ) : activeTab === 'roadmap' ? (
          <div className="space-y-6">
            {/* Interactive ROI Impact Calculator */}
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn
                      ? 'Interactive Business ROI Estimator'
                      : 'Công Cụ Ước Tính Hiệu Quả Kinh Doanh Khi Nâng Cấp'}
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {isEn
                      ? 'Adjust your monthly traffic and average order value to estimate rescued conversions from cutting mobile friction.'
                      : 'Kéo thanh trượt theo lượng khách hàng tháng để ước tính doanh thu giữ lại nhờ triệt tiêu tỷ lệ thoát trang.'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">
                    {isEn ? 'Estimated Monthly Revenue Uplift' : 'Doanh thu giữ lại ước tính / tháng'}
                  </p>
                  <p className="font-display text-2xl font-extrabold text-[#C8102E] tabular-nums">
                    +{formatVnd(roiProjection.monthlyUpliftVnd)}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="roiVisitorsSlider" className="font-medium text-[#0B192C]">
                      {isEn ? 'Monthly Website Visitors' : 'Lượt khách truy cập / tháng'}
                    </label>
                    <span className="font-mono font-bold text-[#0B192C] tabular-nums">
                      {monthlyVisitors.toLocaleString('vi-VN')}
                    </span>
                  </div>
                  <input
                    id="roiVisitorsSlider"
                    type="range"
                    min={2000}
                    max={100000}
                    step={1000}
                    value={monthlyVisitors}
                    onChange={(e) => setMonthlyVisitors(Number(e.target.value))}
                    className="mt-2 w-full accent-[#0B192C]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="roiAovSlider" className="font-medium text-[#0B192C]">
                      {isEn ? 'Avg. Order / Contract Value' : 'Giá trị trung bình mỗi đơn / hợp đồng'}
                    </label>
                    <span className="font-mono font-bold text-[#0B192C] tabular-nums">
                      {avgOrderVnd.toLocaleString('vi-VN')} đ
                    </span>
                  </div>
                  <input
                    id="roiAovSlider"
                    type="range"
                    min={300000}
                    max={15000000}
                    step={100000}
                    value={avgOrderVnd}
                    onChange={(e) => setAvgOrderVnd(Number(e.target.value))}
                    className="mt-2 w-full accent-[#C8102E]"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 pt-3 text-xs text-slate-600 tabular-nums">
                <span>
                  {isEn ? 'Rescued mobile visitors:' : 'Khách di động giữ lại:'}{' '}
                  <strong className="text-[#0B192C]">
                    +{roiProjection.rescuedVisitors.toLocaleString('vi-VN')}/tháng
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isEn ? 'Projected extra inquiries/orders:' : 'Đơn hàng / liên hệ tăng thêm:'}{' '}
                  <strong className="text-emerald-700">
                    +{roiProjection.extraOrdersPerMonth.toLocaleString('vi-VN')}/tháng
                  </strong>
                </span>
              </div>
            </div>

            {/* 4D Architect Genesis Upgrade Bars */}
            {summary?.architectDimensions && summary.architectDimensions.length > 0 && (
              <div>
                <h4 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn
                    ? '4-Dimensional Architecture Upgrade (Architect Genesis)'
                    : 'Nâng Cấp Kiến Trúc 4 Chiều — Chống Suy Thoái & Dễ Mở Rộng'}
                </h4>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {summary.architectDimensions.map((dim) => (
                    <div key={dim.id} className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0B192C]">{dim.label}</span>
                        <span className="font-mono font-bold tabular-nums">
                          <span className="text-[#C8102E]">{dim.currentScore}</span>
                          <span className="mx-1 text-slate-400">→</span>
                          <span className="text-emerald-700">{dim.targetEdgeScore}/100</span>
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#0B192C]"
                          style={{ width: `${dim.targetEdgeScore}%` }}
                        />
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">{dim.diagnosis}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4-Phase Migration Roadmap */}
            {summary?.migrationPhases && summary.migrationPhases.length > 0 && (
              <div>
                <h4 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn ? 'Structured 4-Phase Rollout Roadmap' : 'Lộ Trình Triển Khai 4 Giai Đoạn Minh Bạch'}
                </h4>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {summary.migrationPhases.map((phase) => (
                    <div
                      key={phase.phaseNumber}
                      className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#C8102E]">{phase.phaseNumber}</span>
                        <span className="font-mono text-slate-500">{phase.duration}</span>
                      </div>
                      <p className="text-sm font-bold text-[#0B192C]">{phase.title}</p>
                      <p className="text-xs leading-relaxed text-slate-600">{phase.deliverable}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                {isEn
                  ? 'Live Embedded Bridge (EDGEAUDIT_GMAIL_BRIDGE_V1 · Strict Origin Verification)'
                  : 'Cầu nối nhúng trực tiếp EdgeAudit Studio (EDGEAUDIT_GMAIL_BRIDGE_V1 · Xác thực nguồn nghiêm ngặt)'}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="inline-flex items-center gap-1 font-semibold text-[#0B192C] hover:text-[#C8102E]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Back to Interactive Summary' : 'Quay lại bản tương tác gọn'}</span>
              </button>
            </div>
            <iframe
              src={iframeUrl}
              className="h-[640px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] sm:h-[740px]"
              allow="clipboard-write"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              title={
                isEn
                  ? `Website diagnostic report for ${cleanGmail}`
                  : `Báo cáo phân tích website cho ${cleanGmail}`
              }
            />
          </div>
        )}
      </div>

      {/* Bottom Action Bar (Single Clear Conversion Action) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-[#F8FAFC] px-5 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <Activity className="h-4 w-4 text-[#C8102E] shrink-0" aria-hidden="true" />
          <span>
            {summary
              ? isEn
                ? `Synced from EdgeAudit (${summary.discoveredDirectoriesCount} directories · ${summary.discoveredFilesCount} files analyzed · 0% code exposed)`
                : `Đồng bộ trực tiếp từ EdgeAudit (${summary.discoveredDirectoriesCount} thư mục · ${summary.discoveredFilesCount} tài nguyên đã quét · 0% lộ mã nguồn)`
              : isEn
                ? 'Zero-code client proposal verified'
                : 'Báo cáo khách hàng chuẩn 0% lộ mã nguồn'}
          </span>
        </div>

        {onRequestUpgrade && (
          <button
            type="button"
            onClick={onRequestUpgrade}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162C4A] transition-colors whitespace-nowrap shrink-0"
          >
            <span>
              {isEn ? 'Approve Demo & Request Upgrade Plan' : 'Duyệt Bản Demo & Nhận Lộ Trình Nâng Cấp'}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
