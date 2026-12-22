import { useCallback, useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, FileText, Loader2, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import type { FunnelAttributionSummary } from '../../edge/funnelAttributionDb';
import { getFirebase } from '../../lib/firebase';

interface AdminAttributionGeoTabProps {
  onNotify: (msg: string) => void;
}

function formatVnd(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount || 0)));
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;
}

const CHANNEL_LABELS: Record<string, string> = {
  seo_article: 'Bài viết SEO / GEO',
  xray_audit: 'X-Quang Website',
  compare_audit: 'So găng Đối thủ',
  demo_gallery: 'Thư viện 30 Mẫu Demo',
  snapshot_share: 'Chia sẻ Sếp (/snap)',
  starter_kit: 'Gói Starter Kit $10',
  direct: 'Truy cập trực tiếp',
};

export function AdminAttributionGeoTab({ onNotify }: AdminAttributionGeoTabProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<FunnelAttributionSummary | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fb = await getFirebase();
      const idToken = await fb?.auth?.currentUser?.getIdToken();
      if (!idToken) {
        setError('Cần đăng nhập Admin để xem báo cáo Attribution & GEO.');
        setLoading(false);
        return;
      }
      const res = await fetch('/api/project-crm/attribution-summary', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        summary?: FunnelAttributionSummary;
      } | null;
      if (!res.ok || !data?.ok || !data.summary) {
        setError(data?.error || 'Không thể tải báo cáo Attribution & GEO.');
        setLoading(false);
        return;
      }
      setSummary(data.summary);
    } catch {
      setError('Lỗi kết nối khi tải báo cáo Attribution & GEO.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  return (
    <div className="space-y-6" data-testid="admin-attribution-geo-tab">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[#C8102E]" />
            <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
              Phễu Attribution & Điểm GEO (v5)
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Đo lường doanh thu cọc & Starter Kit $10 theo kênh vào, ngành hàng, bài viết BOFU và chất lượng chuẩn AI Search (GEO &ge; 80).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadSummary();
            onNotify('Đã làm mới số liệu Attribution & GEO.');
          }}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-[#FAFBFD] px-3.5 py-2 text-xs font-bold text-[#0B192C] hover:border-[#0B192C] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {loading && !summary ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <Loader2 className="h-6 w-6 animate-spin text-[#0B192C]" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-medium text-rose-700">
          {error}
        </div>
      ) : summary ? (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Phiên phễu ghi nhận
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-[#0B192C] tabular-nums">
                {summary.totalSessions}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">{summary.totalEvents} bản ghi chuyển đổi</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Đơn Starter Kit $10
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-amber-600 tabular-nums">
                {summary.starterKitPaidCount}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">Tự động gắn nhãn VIP P1</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Doanh thu cọc theo phễu
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
                {formatVnd(summary.totalDepositVnd)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {summary.totalsByOutcome.deposit_paid || 0} đơn đã xác nhận cọc
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Điểm GEO trung bình
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-[#0B192C] tabular-nums">
                {summary.geoSummary.avgGeoScore}/100
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {summary.geoSummary.passedPosts}/{summary.geoSummary.totalPosts} bài đạt chuẩn &ge; 80
              </p>
            </div>
          </div>

          {/* Channel & Industry Tables */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#C8102E]" />
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  Hiệu suất theo Kênh vào
                </h3>
              </div>
              {summary.byChannel.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa có dữ liệu phễu. Dữ liệu sẽ tự ghi khi khách tạo phác thảo, chia sẻ hoặc chốt Deal.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                        <th className="py-2 pr-2">Kênh</th>
                        <th className="py-2 px-2 text-right">Phác thảo</th>
                        <th className="py-2 px-2 text-right">Kit $10</th>
                        <th className="py-2 px-2 text-right">Deal</th>
                        <th className="py-2 pl-2 text-right">Tiền cọc</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {summary.byChannel.map((row) => (
                        <tr key={row.channel}>
                          <td className="py-2 pr-2 font-semibold text-[#0B192C]">
                            {CHANNEL_LABELS[row.channel] || row.channel}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">{row.sketches}</td>
                          <td className="py-2 px-2 text-right tabular-nums">{row.starterKits}</td>
                          <td className="py-2 px-2 text-right tabular-nums">{row.dealsDrafted}</td>
                          <td className="py-2 pl-2 text-right font-semibold text-emerald-700 tabular-nums">
                            {formatVnd(row.depositVnd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  Top Ngành hàng & Bài viết BOFU
                </h3>
              </div>
              {summary.byIndustry.length === 0 && summary.byArticle.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa có bản ghi ngành hàng hoặc bài viết nào.</p>
              ) : (
                <div className="space-y-4">
                  {summary.byIndustry.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                            <th className="py-1.5 pr-2">Ngành hàng</th>
                            <th className="py-1.5 px-2 text-right">Lượt</th>
                            <th className="py-1.5 px-2 text-right">Deal</th>
                            <th className="py-1.5 pl-2 text-right">Tiền cọc</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {summary.byIndustry.slice(0, 8).map((row) => (
                            <tr key={row.industrySlug}>
                              <td className="py-1.5 pr-2 font-mono text-[11px] font-semibold text-[#0B192C]">
                                {row.industrySlug}
                              </td>
                              <td className="py-1.5 px-2 text-right tabular-nums">{row.events}</td>
                              <td className="py-1.5 px-2 text-right tabular-nums">{row.dealsDrafted}</td>
                              <td className="py-1.5 pl-2 text-right font-semibold text-emerald-700 tabular-nums">
                                {formatVnd(row.depositVnd)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {summary.byArticle.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Bài viết kéo về phác thảo / Deal
                      </p>
                      <div className="space-y-1.5">
                        {summary.byArticle.slice(0, 5).map((art) => (
                          <div
                            key={art.articleSlug}
                            className="flex items-center justify-between gap-2 rounded-lg bg-[#FAFBFD] px-3 py-2 text-xs"
                          >
                            <span className="truncate font-mono text-[11px] text-[#0B192C]">
                              /bai-viet/{art.articleSlug}
                            </span>
                            <span className="shrink-0 font-semibold text-slate-600 tabular-nums">
                              {art.sketches} sketch · {art.dealsDrafted} deal
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* GEO Scoreboard */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#0B192C]" />
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  Bảng điểm GEO Bài viết (Chuẩn trích dẫn AI &ge; 80/100)
                </h3>
              </div>
              <a
                href="/llms-full.txt"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-[#C8102E] hover:underline"
              >
                Xem /llms-full.txt &rarr;
              </a>
            </div>
            {summary.geoSummary.topPosts.length === 0 ? (
              <p className="text-xs text-slate-500">
                Chưa có bài viết CMS nào trong D1. Khi lưu bài viết mới, hệ thống tự chấm điểm GEO (H1, Answer-First 25-70 từ, Bảng, 3 FAQ, Link nội bộ & Alt ảnh).
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                      <th className="py-2 pr-2">Bài viết</th>
                      <th className="py-2 px-2">Tầng phễu</th>
                      <th className="py-2 px-2">Ngành</th>
                      <th className="py-2 pl-2 text-right">Điểm GEO</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.geoSummary.topPosts.map((post) => {
                      const passed = post.geoScore >= 80;
                      return (
                        <tr key={post.slug}>
                          <td className="py-2 pr-2">
                            <p className="font-semibold text-[#0B192C]">{post.title}</p>
                            <p className="font-mono text-[10px] text-slate-400">/bai-viet/{post.slug}</p>
                          </td>
                          <td className="py-2 px-2 uppercase text-[11px] font-semibold text-slate-600">
                            {post.funnelStage}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-slate-500">
                            {post.industrySlug || '—'}
                          </td>
                          <td className="py-2 pl-2 text-right">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                                passed
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {passed && <CheckCircle2 className="h-3 w-3" />}
                              {post.geoScore}/100
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
