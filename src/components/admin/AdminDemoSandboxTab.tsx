import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { DEMO_TEMPLATE_REGISTRY, SEGMENT_SALES_PLAYBOOK } from '../../data/demoTemplates';
import {
  fetchEdgeSandboxSessions,
  loadLocalVisitorDirectory,
  mergeSandboxSessions,
} from '../../services/demoSandboxService';
import type { SandboxVisitorSession, VisitorSegment } from '../../types/demoSandbox';
import type { DemoStyleId } from '../../types/ideaForm';

const AdminDemoPackEditor = lazy(() =>
  import('./AdminDemoPackEditor').then((mod) => ({ default: mod.AdminDemoPackEditor }))
);

interface AdminDemoSandboxTabProps {
  onPreviewDemo: (styleId: DemoStyleId) => void;
  onNotify: (msg: string) => void;
}

type SegmentFilter = 'all' | VisitorSegment;

function formatRelativeTime(iso: string, isEn: boolean): string {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return isEn ? 'Just now' : 'Vừa xong';
  if (mins < 60) return isEn ? `${mins}m ago` : `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return isEn ? `${hrs}h ago` : `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  return isEn ? `${days}d ago` : `${days} ngày trước`;
}

export function AdminDemoSandboxTab({ onPreviewDemo, onNotify }: AdminDemoSandboxTabProps) {
  const { lang, user, isMockModeActive } = useAppContext();
  const isEn = lang === 'en';

  const [sessions, setSessions] = useState<SandboxVisitorSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [segmentFilter, setSegmentFilter] = useState<SegmentFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    const localSessions = loadLocalVisitorDirectory();
    let edgeSessions: SandboxVisitorSession[] = [];
    if (user) {
      try {
        const token = await user.getIdToken();
        edgeSessions = await fetchEdgeSandboxSessions(token);
      } catch {
        edgeSessions = [];
      }
    }
    setSessions(mergeSandboxSessions(edgeSessions, localSessions, isMockModeActive));
    setLoading(false);
  }, [user, isMockModeActive]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const counts = useMemo(() => {
    const map: Record<VisitorSegment, number> = {
      anonymous: 0,
      potential: 0,
      returning: 0,
      registered: 0,
    };
    for (const s of sessions) {
      map[s.segment] = (map[s.segment] || 0) + 1;
    }
    return map;
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (segmentFilter !== 'all' && s.segment !== segmentFilter) return false;
      if (q) {
        const hay = [
          s.visitorId,
          s.customBrandPreview,
          s.activeTemplateId,
          s.lead?.fullName || '',
          s.lead?.email || '',
          s.lead?.zalo || '',
          s.lead?.phone || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sessions, segmentFilter, searchQuery]);

  const activePlaybookSegment: VisitorSegment =
    segmentFilter === 'all' ? 'registered' : segmentFilter;
  const activePolicy = SEGMENT_SALES_PLAYBOOK[activePlaybookSegment];

  const handleCopyFollowUp = async (session: SandboxVisitorSession) => {
    const policy = SEGMENT_SALES_PLAYBOOK[session.segment];
    const text = isEn
      ? policy.scriptEn(session.customBrandPreview || session.activeTemplateId, session.totalEdits)
      : policy.scriptVi(session.customBrandPreview || session.activeTemplateId, session.totalEdits);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(session.visitorId);
      onNotify(
        isEn
          ? 'Tailored sales follow-up script copied!'
          : 'Đã sao chép kịch bản chăm sóc cá nhân hóa cho khách!'
      );
      window.setTimeout(() => setCopiedId((prev) => (prev === session.visitorId ? null : prev)), 1800);
    } catch {
      onNotify(text);
    }
  };

  const segmentStyles: Record<VisitorSegment, { text: string; icon: typeof Users }> = {
    anonymous: { text: 'text-slate-600', icon: Users },
    potential: { text: 'text-amber-700', icon: Sparkles },
    returning: { text: 'text-[#0B192C]', icon: UserPlus },
    registered: { text: 'text-emerald-700', icon: UserCheck },
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Data-Driven Demo Engine Pack Manager (Bước 8) */}
      <Suspense
        fallback={
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-8">
            <Loader2 className="h-5 w-5 animate-spin text-[#0B192C]" />
          </div>
        }
      >
        <AdminDemoPackEditor onNotify={onNotify} />
      </Suspense>

      {/* Header & 4-Segment CRM Strip */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
              {isEn
                ? 'Interactive Demo Visitors & Lead Intelligence CRM'
                : 'Phân loại Khách Trải Nghiệm Web Mẫu & Chăm Sóc Tự Động'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {isEn
                ? 'Tracks every draft edit, theme choice, and registration across all 8 interactive demo templates.'
                : 'Ghi nhận từng chỉnh sửa trực quan, sở thích giao diện và thông tin đăng ký trên toàn bộ 8 mẫu web demo.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadSessions()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isEn ? 'Sync Sessions' : 'Đồng bộ phiên'}</span>
          </button>
        </div>

        {/* 4 Clickable Segment KPIs */}
        <div className="grid grid-cols-2 divide-y divide-slate-200 sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
          {(['anonymous', 'potential', 'returning', 'registered'] as VisitorSegment[]).map((seg) => {
            const meta = SEGMENT_SALES_PLAYBOOK[seg];
            const style = segmentStyles[seg];
            const Icon = style.icon;
            const active = segmentFilter === seg;
            return (
              <button
                key={seg}
                type="button"
                onClick={() => setSegmentFilter((prev) => (prev === seg ? 'all' : seg))}
                className={`p-5 text-left transition-colors ${
                  active ? 'bg-[#0B192C]/[0.05]' : 'bg-white hover:bg-[#F8FAFC]'
                }`}
              >
                <div className={`inline-flex items-center gap-1.5 font-semibold ${style.text}`}>
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? meta.labelEn : meta.labelVi}</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-extrabold text-[#0B192C] tabular-nums">
                  {counts[seg]}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 line-clamp-1">
                  {isEn ? meta.psychologyEn : meta.psychologyVi}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Actionable Sales Psychology & Care Policy Playbook Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-extrabold text-[#0B192C]">
            {isEn ? 'Sales & Care Policy for:' : 'Chính sách Thúc đẩy Mua hàng & Chăm sóc cho nhóm:'}{' '}
            <span className="text-[#C8102E]">
              {isEn ? activePolicy.labelEn : activePolicy.labelVi}
            </span>
          </h3>
          <span className="text-[11px] text-slate-500">
            {isEn ? 'Select any KPI above to switch playbook' : 'Bấm vào từng nhóm ở trên để đổi kịch bản'}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-slate-100 pt-3">
          <div>
            <p className="font-semibold text-[#0B192C]">
              {isEn ? 'Customer Psychology' : 'Phân tích Tâm lý Khách hàng'}
            </p>
            <p className="mt-1 text-slate-600 leading-relaxed">
              {isEn ? activePolicy.psychologyEn : activePolicy.psychologyVi}
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#0B192C]">
              {isEn ? 'Recommended Action & Offer' : 'Chính sách & Đòn bẩy Chốt đơn'}
            </p>
            <p className="mt-1 text-slate-600 leading-relaxed">
              {isEn ? activePolicy.policyEn : activePolicy.policyVi}
            </p>
          </div>
        </div>
      </section>

      {/* Visitor & Customization Ledger Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] p-1">
            {(
              [
                { id: 'all', label: `${isEn ? 'All' : 'Tất cả'} (${sessions.length})` },
                { id: 'registered', label: `${isEn ? 'Registered' : 'Đã đăng ký'} (${counts.registered})` },
                { id: 'returning', label: `${isEn ? 'Returning' : 'Quay lại'} (${counts.returning})` },
                { id: 'potential', label: `${isEn ? 'Potential' : 'Tiềm năng'} (${counts.potential})` },
                { id: 'anonymous', label: `${isEn ? 'Anonymous' : 'Vãng lai'} (${counts.anonymous})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSegmentFilter(f.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  segmentFilter === f.id
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-60">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isEn ? 'Search visitor, brand, Zalo...' : 'Tìm khách, thương hiệu, Zalo...'}
              className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs focus:border-[#0B192C] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            {isEn
              ? 'No demo visitor sessions match this filter.'
              : 'Chưa có phiên trải nghiệm web mẫu nào phù hợp với bộ lọc.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                  <th className="px-5 py-3 sm:px-6 whitespace-nowrap">
                    {isEn ? 'Visitor / Lead Contact' : 'Khách hàng / Liên hệ'}
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    {isEn ? 'Segment' : 'Phân nhóm CRM'}
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    {isEn ? 'Customized Draft' : 'Bản Nháp Đã Tùy Biến'}
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    {isEn ? 'Engagement' : 'Tương tác'}
                  </th>
                  <th className="px-5 py-3 sm:px-6 text-right whitespace-nowrap">
                    {isEn ? 'Actions' : 'Thao tác'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredSessions.map((s) => {
                  const meta = SEGMENT_SALES_PLAYBOOK[s.segment];
                  const style = segmentStyles[s.segment];
                  const SegIcon = style.icon;
                  const tplDef = DEMO_TEMPLATE_REGISTRY[s.activeTemplateId];
                  const isExpanded = expandedId === s.visitorId;

                  return (
                    <tr key={s.visitorId} className="bg-white hover:bg-[#F8FAFC] align-top">
                      <td className="px-5 py-3.5 sm:px-6">
                        <p className="font-semibold text-[#0B192C]">
                          {s.lead?.fullName || s.visitorId}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {s.lead
                            ? [s.lead.zalo, s.lead.email, s.lead.phone, s.lead.messenger]
                                .filter(Boolean)
                                .join(' · ')
                            : `${s.visitorId} · ${formatRelativeTime(s.lastActiveAt, isEn)}`}
                        </p>
                        {isExpanded && s.eventsLog.length > 0 && (
                          <div className="mt-3 space-y-1 border-t border-slate-200 pt-2 text-[11px] text-slate-600">
                            <p className="font-semibold text-[#0B192C]">
                              {isEn ? 'Recent Sandbox Activity:' : 'Nhật ký tương tác gần nhất:'}
                            </p>
                            {s.eventsLog.slice(0, 4).map((ev) => (
                              <p key={ev.id} className="truncate max-w-sm">
                                <span className="font-mono text-slate-400">
                                  {ev.timestamp.slice(11, 16)}
                                </span>{' '}
                                · {ev.detail}
                              </p>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className={`inline-flex items-center gap-1.5 font-semibold ${style.text}`}>
                          <SegIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isEn ? meta.labelEn : meta.labelVi}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {formatRelativeTime(s.lastActiveAt, isEn)}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#0B192C]">
                          {s.customBrandPreview || tplDef?.name[lang] || s.activeTemplateId}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {tplDef?.name[lang] || s.activeTemplateId} · {s.themeModeUsed} ·{' '}
                          {s.demosExplored.length} {isEn ? 'demos' : 'mẫu'}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <p className="font-bold text-[#0B192C]">
                          {s.totalEdits} {isEn ? 'edits' : 'sửa'}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {s.visitCount} {isEn ? 'visits' : 'lượt'} · {s.articlesCount} art ·{' '}
                          {s.videosCount} vid
                        </p>
                      </td>

                      <td className="px-5 py-3.5 sm:px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyFollowUp(s)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0B192C] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#132845]"
                          >
                            {copiedId === s.visitorId ? (
                              <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>{isEn ? 'Copy Script' : 'Chép kịch bản'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId((prev) => (prev === s.visitorId ? null : s.visitorId))
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>{isExpanded ? (isEn ? 'Hide' : 'Ẩn') : isEn ? 'Log' : 'Chi tiết'}</span>
                          </button>
                          {tplDef && (
                            <button
                              type="button"
                              onClick={() => onPreviewDemo(tplDef.baseStyleId)}
                              className="rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-[#C8102E] hover:text-[#C8102E]"
                            >
                              Demo
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
