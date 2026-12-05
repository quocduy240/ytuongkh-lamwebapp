import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Flame,
  Loader2,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { fetchAdminDealRooms, runAdminBeforeAfterQa } from '../../services/dealRoomService';
import type { DealRoomRecord, DealTelemetryEventRecord } from '../../types/dealRoom';
import {
  buildDealRoomUrl,
  computeZeroLeakFollowUpQueue,
  getFollowUpScript,
} from '../../utils/followUpCadence';

interface AdminConversionRadarPanelProps {
  onSelectSubmission: (submissionId: string) => void;
  onNotify: (msg: string) => void;
  refreshSignal?: number;
}

export function AdminConversionRadarPanel({
  onSelectSubmission,
  onNotify,
  refreshSignal = 0,
}: AdminConversionRadarPanelProps) {
  const { lang, submissions } = useAppContext();
  const isEn = lang === 'en';

  const [expanded, setExpanded] = useState(true);
  const [loading, setLoading] = useState(false);
  const [dealRooms, setDealRooms] = useState<DealRoomRecord[]>([]);
  const [telemetry, setTelemetry] = useState<DealTelemetryEventRecord[]>([]);
  const [copiedTaskId, setCopiedTaskId] = useState<string | null>(null);
  const [comparingToken, setComparingToken] = useState<string | null>(null);

  const loadRadar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminDealRooms();
      setDealRooms(res.dealRooms);
      setTelemetry(res.recentTelemetry);
    } catch {
      // Non-blocking in case auth is still initializing
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRadar();
  }, [loadRadar, refreshSignal]);

  const followUpTasks = useMemo(
    () => computeZeroLeakFollowUpQueue(submissions, dealRooms),
    [submissions, dealRooms]
  );

  const handleCopyScript = async (taskId: string, script: string) => {
    try {
      await navigator.clipboard.writeText(script);
      setCopiedTaskId(taskId);
      window.setTimeout(() => setCopiedTaskId((prev) => (prev === taskId ? null : prev)), 2000);
      onNotify(
        isEn
          ? 'Copied personalized Zalo follow-up script.'
          : 'Đã sao chép kịch bản Zalo chăm sóc cá nhân hóa.'
      );
    } catch {
      onNotify(isEn ? 'Could not access clipboard.' : 'Không thể sao chép clipboard.');
    }
  };

  const handleCompareQa = async (room: DealRoomRecord) => {
    if (!room.demoUrl) {
      onNotify(
        isEn
          ? 'This Deal Room needs an HTTPS Demo URL to run Before/After QA.'
          : 'Phòng Chốt Deal này cần có Link Demo HTTPS để chạy đối chiếu QA.'
      );
      return;
    }
    setComparingToken(room.dealToken);
    try {
      await runAdminBeforeAfterQa({
        dealToken: room.dealToken,
        oldSiteUrl: room.oldSiteUrl || undefined,
        demoUrl: room.demoUrl,
      });
      await loadRadar();
      onNotify(
        isEn
          ? `Updated Before/After QA benchmark for ${room.brandName}.`
          : `Đã cập nhật bảng đối chiếu tốc độ & điểm QA cho ${room.brandName}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi chạy đối chiếu QA.');
    } finally {
      setComparingToken(null);
    }
  };

  const hotViewsCount = useMemo(() => {
    const cutoff = Date.now() - 12 * 3_600_000;
    return dealRooms.filter(
      (r) => r.lastViewedAt && new Date(r.lastViewedAt).getTime() >= cutoff
    ).length;
  }, [dealRooms]);

  const approvedCount = useMemo(
    () => dealRooms.filter((r) => r.status === 'approved' || r.status === 'deposit_reported').length,
    [dealRooms]
  );

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-[#FAFBFD] px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <Flame className="h-4 w-4 text-[#C8102E] shrink-0" />
          <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#0B192C]">
            {isEn
              ? 'Conversion Radar · Golden Moments & Zero-Leak Follow-Up (D+0/D+1/D+3/D+7)'
              : 'Radar Chốt Đơn · Thời Điểm Vàng & Nhắc Chăm Sóc Tự Động (D+0/D+1/D+3/D+7)'}
          </h3>
          <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
            · {dealRooms.length} Deal Room · {hotViewsCount} nóng 12h · {approvedCount} đã duyệt ·{' '}
            {followUpTasks.length} cần chạm
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadRadar()}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            <span>{isEn ? 'Sync' : 'Cập nhật'}</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#0B192C]"
          >
            <span>{expanded ? (isEn ? 'Hide' : 'Thu gọn') : (isEn ? 'Expand' : 'Mở rộng')}</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="grid grid-cols-1 divide-y divide-slate-200/80 xl:grid-cols-12 xl:divide-y-0 xl:divide-x">
          {/* LEFT (7 cols): Zero-Leak Follow-Up Queue */}
          <div className="xl:col-span-7 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {isEn ? 'PRIORITY FOLLOW-UP QUEUE (0-TOKEN)' : 'HÀNG ĐỢI CHĂM SÓC KHÔNG RƠI RỚT (0-TOKEN)'}
              </p>
              <span className="text-[11px] text-slate-400">
                {isEn ? '1-click copy Zalo closing script' : 'Bấm 1 lần để copy kịch bản Zalo'}
              </span>
            </div>

            {followUpTasks.length === 0 ? (
              <p className="rounded-lg border border-slate-200/70 bg-[#FAFBFD] px-4 py-4 text-xs text-slate-500">
                {isEn
                  ? 'All briefs are freshly followed up! Create a 1-Link Deal Room inside any brief to track live client views.'
                  : 'Tuyệt vời — chưa có hồ sơ nào bị quá hạn chăm sóc. Hãy tạo "Link Phòng Chốt Deal" trong từng hồ sơ để theo dõi thời điểm vàng khách mở Demo.'}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {followUpTasks.map((task) => {
                  const script = getFollowUpScript(task, lang);
                  const isGolden = task.urgency === 'golden_now';
                  return (
                    <div
                      key={task.id}
                      className={`rounded-lg border p-3.5 space-y-2 ${
                        isGolden
                          ? 'border-[#C8102E]/40 bg-rose-50/40'
                          : 'border-slate-200/80 bg-[#FAFBFD]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span
                            className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
                              isGolden ? 'text-[#C8102E]' : 'text-[#0B192C]'
                            }`}
                          >
                            {isEn ? task.badgeLabelEn : task.badgeLabelVi}
                          </span>
                          <p className="text-xs font-bold text-[#0B192C] truncate">
                            {task.brandName}{' '}
                            <span className="font-mono font-normal text-slate-500">
                              ({task.requestCode})
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onSelectSubmission(task.submissionId)}
                            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
                          >
                            {isEn ? 'Open Brief' : 'Mở hồ sơ'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopyScript(task.id, script)}
                            className="inline-flex items-center gap-1 rounded bg-[#0B192C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#132845]"
                          >
                            {copiedTaskId === task.id ? (
                              <Check className="h-3 w-3 text-emerald-300" />
                            ) : (
                              <MessageSquare className="h-3 w-3" />
                            )}
                            <span>
                              {copiedTaskId === task.id
                                ? isEn
                                  ? 'Copied'
                                  : 'Đã chép'
                                : isEn
                                  ? 'Copy Zalo'
                                  : 'Copy Zalo'}
                            </span>
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        {isEn ? task.reasonEn : task.reasonVi}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT (5 cols): Active 1-Link Deal Rooms & Live Telemetry */}
          <div className="xl:col-span-5 p-4 sm:p-5 space-y-3">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {isEn ? 'ACTIVE 1-LINK DEAL ROOMS & LIVE VIEWS' : 'PHÒNG CHỐT DEAL 1-LINK & LƯỢT XEM THỰC TẾ'}
            </p>

            {dealRooms.length === 0 ? (
              <p className="rounded-lg border border-slate-200/70 bg-[#FAFBFD] px-4 py-4 text-xs text-slate-500">
                {isEn
                  ? 'No Deal Rooms created yet. Open any brief below and click "Create 1-Link Deal Room".'
                  : 'Chưa có Phòng Chốt Deal nào. Chọn 1 hồ sơ bên dưới và bấm "Tạo Link Phòng Chốt Deal" để gửi cho khách.'}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {dealRooms.slice(0, 6).map((room) => {
                  const link = buildDealRoomUrl(room.dealToken);
                  return (
                    <div
                      key={room.id}
                      className="rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-3 space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-[#0B192C] truncate">{room.brandName}</p>
                          <p className="font-mono text-[10px] text-slate-500 tabular-nums">
                            {room.requestCode} · {room.viewCount} lượt xem ·{' '}
                            <span
                              className={
                                room.status === 'deposit_reported' || room.status === 'approved'
                                  ? 'font-bold text-emerald-700'
                                  : 'text-slate-600'
                              }
                            >
                              {room.status.toUpperCase()}
                            </span>
                            {room.qaComparison?.demoScore
                              ? ` · QA ${room.qaComparison.demoScore}/100`
                              : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={comparingToken === room.dealToken}
                            onClick={() => void handleCompareQa(room)}
                            title={isEn ? 'Run Before/After QA' : 'Chạy đối chiếu QA Trước–Sau'}
                            className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
                          >
                            {comparingToken === room.dealToken ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <ShieldCheck className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(link).catch(() => {});
                              onNotify(
                                isEn
                                  ? `Copied 1-Link Deal Room for ${room.brandName}.`
                                  : `Đã sao chép Link Phòng Chốt Deal cho ${room.brandName}.`
                              );
                            }}
                            title={isEn ? 'Copy Deal Room link' : 'Sao chép Link Phòng Chốt Deal'}
                            className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <a
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={isEn ? 'Open Deal Room' : 'Mở Phòng Chốt Deal'}
                            className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {telemetry.length > 0 && (
                  <p className="pt-1 font-mono text-[10px] text-slate-400 truncate">
                    Tín hiệu gần nhất: {telemetry[0].brandName} ({telemetry[0].eventType}) ·{' '}
                    {new Date(telemetry[0].createdAt).toLocaleTimeString(isEn ? 'en-US' : 'vi-VN')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
