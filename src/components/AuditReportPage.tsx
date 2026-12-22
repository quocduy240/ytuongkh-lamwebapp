import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Gauge,
  Globe,
  Image as ImageIcon,
  Loader2,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Swords,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { Language } from '../types/ideaForm';
import type {
  WebsiteXrayComparisonReport,
  WebsiteXrayReport,
  XrayGrade,
  XrayPillarId,
} from '../edge/websiteXrayEngine';
import { trackXrayToSandboxClick } from '../services/analyticsService';

export interface AuditReportPageProps {
  auditId: string;
  initialReport?: WebsiteXrayReport | null;
  lang: Language;
  onBackHome: () => void;
  onOpenUpgradeSandbox: (report: WebsiteXrayReport) => void;
  onRequestCustomUpgrade: (report: WebsiteXrayReport) => void;
}

const PILLAR_ICONS: Record<XrayPillarId, typeof Gauge> = {
  speed: Gauge,
  mobile: Smartphone,
  images: ImageIcon,
  seo: Search,
  security: ShieldCheck,
};

const GRADE_STYLE_MAP: Record<
  XrayGrade,
  {
    badgeClass: string;
    ringColor: string;
    labelVi: string;
    labelEn: string;
    summaryVi: string;
    summaryEn: string;
  }
> = {
  good: {
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    ringColor: 'text-emerald-600 border-emerald-500 bg-emerald-50/70',
    labelVi: 'Nền tảng tốt',
    labelEn: 'Solid Baseline',
    summaryVi:
      'Website đạt nền tảng khá ổn định, nhưng vẫn có những điểm tối ưu giúp tăng tốc độ tải và tỷ lệ khách đặt lịch/mua hàng.',
    summaryEn:
      'Your website has a solid baseline, with focused opportunities to accelerate page speed and lift conversions.',
  },
  needs_upgrade: {
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    ringColor: 'text-amber-600 border-amber-500 bg-amber-50/70',
    labelVi: 'Cần nâng cấp',
    labelEn: 'Needs Upgrade',
    summaryVi:
      'Website đang bỏ lỡ khách hàng trên di động và Google/AI Search do tốc độ phản hồi, ảnh nặng hoặc thiếu cấu trúc chuẩn.',
    summaryEn:
      'Your site is leaking mobile visitors and search visibility due to latency, heavy images, or missing metadata.',
  },
  critical: {
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    ringColor: 'text-rose-600 border-rose-500 bg-rose-50/70',
    labelVi: 'Báo động — Cần làm mới ngay',
    labelEn: 'Critical — Upgrade Recommended',
    summaryVi:
      'Website gặp nhiều rào cản nghiêm trọng về tốc độ, hiển thị điện thoại hoặc bảo mật khiến khách thoát trang ngay từ giây đầu.',
    summaryEn:
      'Critical bottlenecks in speed, mobile layout, or security are causing visitors to bounce before reading your offer.',
  },
};

function formatKb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatAnalyzedTime(iso: string, lang: Language): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function AuditReportPage({
  auditId,
  initialReport,
  lang,
  onBackHome,
  onOpenUpgradeSandbox,
  onRequestCustomUpgrade,
}: AuditReportPageProps) {
  const isEn = lang === 'en';
  const [creatingSketch, setCreatingSketch] = useState(false);
  const [sketchError, setSketchError] = useState<string | null>(null);
  const [report, setReport] = useState<WebsiteXrayReport | null>(
    initialReport && initialReport.id === auditId ? initialReport : null
  );
  const [loading, setLoading] = useState<boolean>(
    !(initialReport && initialReport.id === auditId)
  );
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // X-Ray 2.0 Competitor Side-by-Side state
  const [comparison, setComparison] = useState<WebsiteXrayComparisonReport | null>(null);
  const [competitorUrl, setCompetitorUrl] = useState('');
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  useEffect(() => {
    if (initialReport && initialReport.id === auditId) {
      setReport(initialReport);
      setComparison(null);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/xray/report/${encodeURIComponent(auditId)}`, {
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          kind?: 'single' | 'comparison';
          report?: WebsiteXrayReport;
          comparison?: WebsiteXrayComparisonReport;
          error?: string;
        } | null;
        if (cancelled) return;
        if (!res.ok || !data?.ok || (!data.report && !data.comparison)) {
          setError(
            data?.error ||
              (isEn
                ? 'Audit report not found or expired (14-day retention).'
                : 'Không tìm thấy báo cáo X-Quang hoặc báo cáo đã hết hạn lưu trữ (14 ngày).')
          );
          setReport(null);
          setComparison(null);
          return;
        }
        if (data.comparison) {
          setComparison(data.comparison);
          setReport(data.comparison.primaryReport);
          setCompetitorUrl(data.comparison.competitorReport.domain);
        } else if (data.report) {
          setReport(data.report);
          setComparison(null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setError(
          isEn
            ? 'Could not load the audit report. Please try again.'
            : 'Không thể tải báo cáo X-Quang lúc này. Vui lòng thử lại.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [auditId, initialReport, isEn]);

  useEffect(() => {
    if (!report) return;
    if (comparison) {
      document.title = isEn
        ? `X-Ray Comparison: ${comparison.primaryReport.domain} vs ${comparison.competitorReport.domain} | DemoWeb0đ`
        : `So găng X-Quang: ${comparison.primaryReport.domain} vs ${comparison.competitorReport.domain} | DemoWeb0đ`;
      return;
    }
    document.title = isEn
      ? `Website X-Ray — ${report.domain} (${report.overallScore}/100) | DemoWeb0đ`
      : `Báo cáo X-Quang Website — ${report.domain} (${report.overallScore}/100) | DemoWeb0đ`;
  }, [report, comparison, isEn]);

  const handleCompareSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report) return;
    const trimmed = competitorUrl.trim();
    if (!trimmed) {
      setCompareError(
        isEn
          ? 'Please enter a competitor website URL (e.g. competitor.vn).'
          : 'Vui lòng nhập địa chỉ website đối thủ (VD: doithu.vn).'
      );
      return;
    }

    setComparing(true);
    setCompareError(null);
    try {
      const res = await fetch('/api/xray/compare', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          primaryAuditId: report.id,
          primaryUrl: report.finalUrl || report.requestedUrl,
          competitorUrl: trimmed,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        id?: string;
        comparison?: WebsiteXrayComparisonReport;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.comparison) {
        setCompareError(
          data?.error ||
            (isEn
              ? 'Could not scan competitor website. Please check the URL and try again.'
              : 'Không thể quét website đối thủ. Vui lòng kiểm tra lại đường dẫn.')
        );
        return;
      }

      setComparison(data.comparison);
      if (typeof window !== 'undefined' && data.id) {
        try {
          window.history.replaceState(null, '', `/audit/${encodeURIComponent(data.id)}`);
        } catch {
          // Non-fatal
        }
      }
    } catch {
      setCompareError(
        isEn
          ? 'Network error while comparing websites. Please try again.'
          : 'Lỗi kết nối khi so găng website. Vui lòng thử lại.'
      );
    } finally {
      setComparing(false);
    }
  };

  const handleCopyShareLink = async () => {
    const activeId = comparison?.id || auditId;
    const shareUrl =
      typeof window !== 'undefined' ? window.location.href : `/audit/${activeId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFBFD] px-4 text-[#0B192C]">
        <Loader2 className="h-8 w-8 animate-spin text-[#C8102E]" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold">
          {isEn ? 'Loading Website X-Ray report...' : 'Đang tải báo cáo X-Quang Website...'}
        </p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFBFD] px-4 text-center text-[#0B192C]">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold">
            {isEn ? 'Report Unavailable' : 'Không tìm thấy báo cáo X-Quang'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {error ||
              (isEn
                ? 'This report link may have expired after 14 days. You can run a fresh free scan in seconds.'
                : 'Đường dẫn báo cáo này có thể đã hết hạn sau 14 ngày. Bạn có thể quét lại miễn phí ngay tại trang chủ.')}
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0B192C] px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{isEn ? 'Back to Homepage & Rescan' : 'Về trang chủ & Quét website mới'}</span>
          </button>
        </div>
      </div>
    );
  }

  const gradeMeta = GRADE_STYLE_MAP[report.grade];
  const analyzedLabel = formatAnalyzedTime(report.analyzedAt, lang);
  const ttfbHealthy = report.metrics.ttfbMs <= 400;
  const imgUnoptPct = report.metrics.unoptimizedImagePct;

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-[#0B192C]">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{isEn ? 'Back to DemoWeb0đ' : 'Về trang chủ DemoWeb0đ'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="audit-copy-link-btn"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:bg-slate-50 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span className="text-emerald-700">
                    {isEn ? 'Link Copied' : 'Đã sao chép link'}
                  </span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Share Report' : 'Sao chép link báo cáo'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Summary Hero Card */}
        <section
          aria-label={isEn ? 'Website X-Ray Score Summary' : 'Tổng quan điểm X-Quang Website'}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
        >
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <Activity className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
                <span>{isEn ? 'Live Website X-Ray Report' : 'Báo cáo X-Quang Website Trực tiếp'}</span>
              </div>

              <h1
                data-testid="audit-report-domain"
                className="mt-3 break-all font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl"
              >
                {report.domain}
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
                {isEn ? gradeMeta.summaryEn : gradeMeta.summaryVi}
              </p>

              {/* Key Measured Telemetry Strip */}
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`inline-flex items-center rounded-lg border px-2.5 py-1 font-bold ${gradeMeta.badgeClass}`}
                >
                  {isEn ? gradeMeta.labelEn : gradeMeta.labelVi}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700">
                  <Gauge className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>TTFB: {report.metrics.ttfbMs}ms</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700">
                  <Globe className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>HTML: {formatKb(report.metrics.htmlBytes)}</span>
                </span>
                {analyzedLabel && (
                  <span className="text-[11px] text-slate-400">
                    {isEn ? `Scanned ${analyzedLabel}` : `Quét lúc ${analyzedLabel}`}
                  </span>
                )}
              </div>
            </div>

            {/* Score Circle */}
            <div className="flex shrink-0 flex-col items-center">
              <div
                data-testid="audit-overall-score"
                className={`flex h-28 w-28 flex-col items-center justify-center rounded-full border-4 ${gradeMeta.ringColor}`}
              >
                <span className="font-display text-4xl font-black leading-none">
                  {report.overallScore}
                </span>
                <span className="mt-0.5 text-xs font-bold opacity-80">/ 100</span>
              </div>
              <span className="mt-2 text-[11px] font-semibold text-slate-500">
                {isEn ? 'Overall Health Score' : 'Điểm sức khỏe tổng'}
              </span>
            </div>
          </div>

          {/* Primary Conversion CTAs Right Under Summary */}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#0B192C]">
                {report.industryMatched === false
                  ? isEn
                    ? 'Recommended Corporate Standard Layout (Minimal Mode)'
                    : 'Giao diện Đề xuất Chuẩn Doanh Nghiệp (Chế độ Tối giản)'
                  : isEn
                    ? 'Industry-Matched Upgrade Preview Ready'
                    : 'Giao diện Đề xuất Tương thích Ngành hàng'}
              </p>
              <span className="text-[11px] font-medium text-slate-500">
                {report.industryMatched === false
                  ? isEn
                    ? 'Universal B2B & corporate baseline'
                    : 'Bố cục chuẩn doanh nghiệp & tư vấn đa ngành'
                  : isEn
                    ? `Matched pack: ${report.suggestedPack}`
                    : `Mẫu phù hợp: ${report.suggestedPack}`}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <button
                type="button"
                data-testid="audit-cta-auto-sketch"
                disabled={creatingSketch}
                onClick={() => {
                  void (async () => {
                    setCreatingSketch(true);
                    setSketchError(null);
                    try {
                      trackXrayToSandboxClick(report.suggestedPack, lang);
                      const res = await fetch('/api/demo-sketch', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          sourceAuditId: comparison ? comparison.id : report.id,
                          slug: report.suggestedPack,
                          overrides: {
                            brandName: report.detectedBrandName,
                          },
                        }),
                      });
                      const json = (await res.json().catch(() => ({}))) as {
                        ok?: boolean;
                        url?: string;
                        token?: string;
                        error?: string;
                      };
                      if (res.ok && json.ok && (json.url || json.token)) {
                        window.location.assign(json.url || `/phac-thao/${json.token}`);
                        return;
                      }
                      setSketchError(
                        json.error ||
                          (isEn
                            ? 'Could not build instant upgrade sketch.'
                            : 'Không thể tạo bản phác thảo tự động lúc này.')
                      );
                    } catch {
                      onOpenUpgradeSandbox(report);
                    } finally {
                      setCreatingSketch(false);
                    }
                  })();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#a60d26] disabled:opacity-60 transition-colors"
              >
                {creatingSketch ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isEn
                    ? 'Build Auto-Demo Beating Gaps Now'
                    : 'Tạo ngay bản vượt đối thủ (Auto-Demo)'}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-testid="audit-cta-sandbox"
                onClick={() => {
                  trackXrayToSandboxClick(report.suggestedPack, lang);
                  onOpenUpgradeSandbox(report);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B192C] px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-slate-800 transition-colors"
              >
                <span>
                  {isEn
                    ? `Try 15s Sandbox for "${report.detectedBrandName}"`
                    : `Xem thử Sandbox "${report.detectedBrandName}"`}
                </span>
              </button>

              <button
                type="button"
                data-testid="audit-cta-custom"
                onClick={() => onRequestCustomUpgrade(report)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#0B192C] bg-white px-5 py-3.5 text-sm font-bold text-[#0B192C] hover:bg-slate-50 transition-colors"
              >
                <span>
                  {isEn
                    ? 'Free 24h Custom Demo ($0)'
                    : 'Nhận Demo riêng 0đ trong 24h'}
                </span>
              </button>
            </div>
            {sketchError && (
              <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
                {sketchError}
              </p>
            )}
          </div>
        </section>

        {/* X-Ray 2.0: Competitor Head-to-Head Bar & Side-by-Side Comparison */}
        <section
          aria-label={
            isEn ? 'Compare Against an Industry Competitor' : 'So găng với 1 Website Đối thủ cùng ngành'
          }
          className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B192C] text-white">
                <Swords className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#0B192C]">
                  {isEn
                    ? 'Compare Head-to-Head With 1 Industry Competitor'
                    : 'So găng với 1 Website Đối thủ cùng ngành'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  {isEn
                    ? 'Enter a competitor URL to see exact 5-pillar deltas, where they outpace you, and a shareable comparison link.'
                    : 'Nhập đường dẫn đối thủ để đo chênh lệch trực diện 5 trụ cột, phát hiện điểm họ đang hơn và nhận link báo cáo so sánh.'}
                </p>
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => void handleCompareSubmit(e)}
            className="mt-4 flex flex-col gap-2.5 sm:flex-row"
          >
            <div className="relative flex-1">
              <Globe
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                data-testid="audit-competitor-url-input"
                value={competitorUrl}
                onChange={(e) => {
                  setCompetitorUrl(e.target.value);
                  if (compareError) setCompareError(null);
                }}
                placeholder={
                  isEn
                    ? 'Enter competitor URL (e.g. top-competitor.vn)'
                    : 'Nhập URL website đối thủ (VD: doithu-cungnganh.vn)'
                }
                disabled={comparing}
                className="w-full rounded-xl border border-slate-300 bg-[#FAFBFD] py-2.5 pl-9 pr-3.5 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              data-testid="audit-compare-submit-btn"
              disabled={comparing}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0B192C] px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              {comparing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{isEn ? 'Scanning Competitor...' : 'Đang đo đối thủ...'}</span>
                </>
              ) : (
                <>
                  <Swords className="h-4 w-4" aria-hidden="true" />
                  <span>{isEn ? 'Measure & Compare Now' : 'Đo & So sánh ngay'}</span>
                </>
              )}
            </button>
          </form>

          {compareError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
            >
              {compareError}
            </p>
          )}

          {comparison && (
            <div data-testid="audit-comparison-board" className="mt-6 space-y-5 border-t border-slate-200 pt-5">
              {/* 2-Column Scoreboard Header */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {isEn ? 'Your Website' : 'Website của bạn'}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      TTFB {comparison.primaryReport.metrics.ttfbMs}ms
                    </span>
                  </div>
                  <p className="mt-1 truncate font-display text-base font-bold text-[#0B192C]">
                    {comparison.primaryReport.domain}
                  </p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="font-display text-3xl font-black text-[#0B192C]">
                      {comparison.primaryReport.overallScore}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">/ 100</span>
                    <span
                      className={`ml-auto rounded-md px-2 py-0.5 text-xs font-bold ${
                        comparison.deltas.overallDelta < 0
                          ? 'bg-rose-50 text-rose-700'
                          : comparison.deltas.overallDelta > 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {comparison.deltas.overallDelta > 0
                        ? `+${comparison.deltas.overallDelta}`
                        : comparison.deltas.overallDelta}{' '}
                      {isEn ? 'pts' : 'điểm'}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#C8102E]">
                      {isEn ? 'Competitor' : 'Website Đối thủ'}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      TTFB {comparison.competitorReport.metrics.ttfbMs}ms
                    </span>
                  </div>
                  <p className="mt-1 truncate font-display text-base font-bold text-[#0B192C]">
                    {comparison.competitorReport.domain}
                  </p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="font-display text-3xl font-black text-[#0B192C]">
                      {comparison.competitorReport.overallScore}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">/ 100</span>
                    {comparison.deltas.ttfbDeltaMs > 0 && (
                      <span className="ml-auto rounded-md bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
                        {isEn
                          ? `${comparison.deltas.ttfbDeltaMs}ms faster`
                          : `Nhanh hơn ${comparison.deltas.ttfbDeltaMs}ms`}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 5-Pillar 2-Column Progress Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="grid grid-cols-12 bg-slate-50 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <div className="col-span-4">{isEn ? 'Pillar' : 'Trụ cột'}</div>
                  <div className="col-span-3 text-center">{isEn ? 'Yours' : 'Web của bạn'}</div>
                  <div className="col-span-3 text-center">{isEn ? 'Competitor' : 'Đối thủ'}</div>
                  <div className="col-span-2 text-right">{isEn ? 'Delta' : 'Chênh lệch'}</div>
                </div>
                <div className="divide-y divide-slate-100">
                  {comparison.primaryReport.pillars.map((primaryPillar) => {
                    const compPillar = comparison.competitorReport.pillars.find(
                      (p) => p.id === primaryPillar.id
                    );
                    const compScore = compPillar ? compPillar.score : 0;
                    const delta = primaryPillar.score - compScore;
                    const primaryPct = Math.round((primaryPillar.score / primaryPillar.maxScore) * 100);
                    const compPct = Math.round((compScore / primaryPillar.maxScore) * 100);
                    const losing = delta < 0;

                    return (
                      <div
                        key={primaryPillar.id}
                        className={`grid grid-cols-12 items-center gap-2 px-4 py-3 text-xs ${
                          losing ? 'bg-rose-50/40' : 'bg-white'
                        }`}
                      >
                        <div className="col-span-4 font-bold text-[#0B192C]">
                          {isEn ? primaryPillar.titleEn : primaryPillar.titleVi}
                        </div>
                        <div className="col-span-3">
                          <div className="flex items-center justify-between text-[11px] font-semibold">
                            <span className={losing ? 'text-rose-700' : 'text-[#0B192C]'}>
                              {primaryPillar.score}/20
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${
                                losing ? 'bg-rose-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${primaryPct}%` }}
                            />
                          </div>
                        </div>
                        <div className="col-span-3">
                          <div className="flex items-center justify-between text-[11px] font-semibold">
                            <span className="text-slate-700">{compScore}/20</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-[#0B192C]"
                              style={{ width: `${compPct}%` }}
                            />
                          </div>
                        </div>
                        <div className="col-span-2 text-right font-bold">
                          <span
                            className={
                              delta < 0
                                ? 'text-rose-600'
                                : delta > 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-500'
                            }
                          >
                            {delta > 0 ? `+${delta}` : delta}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Insights & Winning Edge Roadmap */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4">
                  <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-rose-800">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'Where Your Competitor Leads'
                        : 'Điểm đối thủ đang làm tốt hơn / cần cải thiện'}
                    </span>
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-800">
                    {(isEn
                      ? comparison.competitorAdvantagesEn
                      : comparison.competitorAdvantagesVi
                    ).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4">
                  <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-emerald-900">
                    <Trophy className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'Winning Plan on Cloudflare Edge'
                        : 'Lộ trình vượt mặt đối thủ trên Cloudflare Edge'}
                    </span>
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-800">
                    {(isEn ? comparison.winningPlanEn : comparison.winningPlanVi).map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Comparison Conversion CTAs */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="audit-compare-cta-sandbox"
                  disabled={creatingSketch}
                  onClick={() => {
                    void (async () => {
                      setCreatingSketch(true);
                      try {
                        trackXrayToSandboxClick(report.suggestedPack, lang);
                        const res = await fetch('/api/demo-sketch', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            sourceAuditId: comparison.id,
                            slug: report.suggestedPack,
                            overrides: { brandName: report.detectedBrandName },
                          }),
                        });
                        const json = (await res.json().catch(() => ({}))) as {
                          ok?: boolean;
                          url?: string;
                          token?: string;
                        };
                        if (res.ok && json.ok && (json.url || json.token)) {
                          window.location.assign(json.url || `/phac-thao/${json.token}`);
                          return;
                        }
                        onOpenUpgradeSandbox(report);
                      } catch {
                        onOpenUpgradeSandbox(report);
                      } finally {
                        setCreatingSketch(false);
                      }
                    })();
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#a60d26] disabled:opacity-60 transition-colors"
                >
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Create Auto-Demo Outperforming Competitor Now'
                      : 'Tạo ngay bản vượt đối thủ'}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  data-testid="audit-compare-cta-custom"
                  onClick={() => onRequestCustomUpgrade(report)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#0B192C] bg-white px-5 py-3 text-sm font-bold text-[#0B192C] hover:bg-slate-50 transition-colors"
                >
                  <span>
                    {isEn
                      ? 'Request Free $0 Upgrade Blueprint (24h)'
                      : 'Nhận bản thiết kế nâng cấp 0đ'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 5 Pillars Grid */}
        <section
          aria-label={isEn ? '5 Diagnostic Pillars' : 'Chi tiết 5 trụ cột kiểm tra'}
          className="mt-8"
        >
          <div className="mb-4 flex items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0B192C]">
                {isEn ? '5-Pillar Live Diagnostic Breakdown' : 'Chẩn đoán chi tiết 5 trụ cột (100 điểm)'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {isEn
                  ? 'Every metric is measured directly from your live server response and HTML structure.'
                  : 'Mọi chỉ số đều đo trực tiếp từ phản hồi máy chủ và cấu trúc HTML thực tế của website.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {report.pillars.map((pillar) => {
              const Icon = PILLAR_ICONS[pillar.id];
              const pct = Math.round((pillar.score / pillar.maxScore) * 100);
              const barColor =
                pct >= 80 ? 'bg-emerald-500' : pct >= 55 ? 'bg-amber-500' : 'bg-rose-500';
              const scoreTextColor =
                pct >= 80 ? 'text-emerald-700' : pct >= 55 ? 'text-amber-700' : 'text-rose-700';

              return (
                <article
                  key={pillar.id}
                  data-testid={`audit-pillar-${pillar.id}`}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[#0B192C]">
                        <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                      </div>
                      <h3 className="font-display text-base font-bold text-[#0B192C]">
                        {isEn ? pillar.titleEn : pillar.titleVi}
                      </h3>
                    </div>
                    <span className={`font-display text-lg font-extrabold ${scoreTextColor}`}>
                      {pillar.score}/{pillar.maxScore}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Findings checklist */}
                  <ul className="mt-4 space-y-2.5">
                    {pillar.findings.map((finding, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed">
                        {finding.severity === 'pass' ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                        ) : finding.severity === 'warn' ? (
                          <AlertTriangle
                            className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle
                            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={
                            finding.passed ? 'text-slate-700' : 'font-medium text-[#0B192C]'
                          }
                        >
                          {isEn ? finding.labelEn : finding.labelVi}
                        </span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>

        {/* Before vs After Comparison Card */}
        <section
          aria-label={isEn ? 'Before vs After Comparison' : 'So sánh Trước và Sau nâng cấp'}
          className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="border-b border-slate-200 bg-[#0B192C] px-5 py-4 text-white sm:px-6">
            <h2 className="font-display text-lg font-bold">
              {isEn
                ? 'Before vs. After Upgrading to DemoWeb0đ Edge Architecture'
                : 'So sánh Thực tế: Website Hiện tại vs. Bản Nâng cấp DemoWeb0đ'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">
              {isEn
                ? 'Keep your domain, Google rankings (301 redirects), and content while upgrading to Cloudflare Edge.'
                : 'Giữ trọn tên miền, thứ hạng Google (chuyển hướng 301) và dữ liệu cũ — nâng cấp lên hạ tầng Cloudflare Edge.'}
            </p>
          </div>

          <div className="grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-2 md:divide-x md:divide-y-0">
            {/* Before */}
            <div className="p-5 sm:p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-rose-600">
                {isEn ? `Current Site (${report.domain})` : `Hiện tại (${report.domain})`}
              </p>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <span>{isEn ? 'Server Response (TTFB)' : 'Phản hồi máy chủ (TTFB)'}</span>
                  <strong className={ttfbHealthy ? 'text-emerald-700' : 'text-rose-600'}>
                    {report.metrics.ttfbMs}ms
                  </strong>
                </li>
                <li className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <span>{isEn ? 'Unoptimized Images' : 'Tỷ lệ ảnh chưa tối ưu'}</span>
                  <strong className={imgUnoptPct > 25 ? 'text-rose-600' : 'text-emerald-700'}>
                    {imgUnoptPct}%
                  </strong>
                </li>
                <li className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <span>{isEn ? 'AI Search & Schema JSON-LD' : 'Dữ liệu SEO & AI Search'}</span>
                  <strong className={report.metrics.hasJsonLd ? 'text-emerald-700' : 'text-amber-600'}>
                    {report.metrics.hasJsonLd
                      ? isEn
                        ? 'Present'
                        : 'Đã có cơ bản'
                      : isEn
                        ? 'Missing'
                        : 'Chưa có JSON-LD'}
                  </strong>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>{isEn ? 'Overall Health Score' : 'Điểm tổng thể'}</span>
                  <strong className="text-[#0B192C]">{report.overallScore}/100</strong>
                </li>
              </ul>
            </div>

            {/* After */}
            <div className="bg-emerald-50/30 p-5 sm:p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                {isEn ? 'After DemoWeb0đ Upgrade' : 'Sau nâng cấp cùng DemoWeb0đ'}
              </p>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-800">
                <li className="flex items-center justify-between gap-2 border-b border-emerald-100 pb-2">
                  <span>{isEn ? 'Cloudflare Edge TTFB' : 'Phản hồi Cloudflare Edge'}</span>
                  <strong className="text-emerald-700">&lt; 150ms</strong>
                </li>
                <li className="flex items-center justify-between gap-2 border-b border-emerald-100 pb-2">
                  <span>{isEn ? 'Modern WebP/AVIF + Lazy Load' : 'Ảnh WebP + Lazy Loading'}</span>
                  <strong className="text-emerald-700">100%</strong>
                </li>
                <li className="flex items-center justify-between gap-2 border-b border-emerald-100 pb-2">
                  <span>{isEn ? 'Edge SSR + JSON-LD + /llms.txt' : 'Edge SSR + JSON-LD + /llms.txt'}</span>
                  <strong className="text-emerald-700">
                    {isEn ? 'Built-in' : 'Tích hợp sẵn'}
                  </strong>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>{isEn ? 'Target Health Score' : 'Mục tiêu điểm sức khỏe'}</span>
                  <strong className="text-emerald-700">95–100/100</strong>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Repeat CTA */}
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:px-6">
            <p className="text-xs font-medium text-slate-600">
              {isEn
                ? 'Want to see how your brand looks on the upgraded layout right now?'
                : 'Muốn xem thương hiệu của bạn trông ra sao trên giao diện mới ngay lập tức?'}
            </p>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  trackXrayToSandboxClick(report.suggestedPack, lang);
                  onOpenUpgradeSandbox(report);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C8102E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#a60d26] transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Try 15s Live Upgrade Demo' : 'Xem Demo Nâng Cấp 15s'}</span>
              </button>
              <button
                type="button"
                onClick={() => onRequestCustomUpgrade(report)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-[#0B192C] hover:bg-slate-100 transition-colors"
              >
                {isEn ? 'Get Free 24h Custom Demo' : 'Nhận Demo Riêng 0đ (24h)'}
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
