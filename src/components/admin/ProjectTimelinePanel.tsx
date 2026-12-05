import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  CheckCircle2,
  Code2,
  ExternalLink,
  HeartHandshake,
  Lightbulb,
  Loader2,
  Milestone,
  Pin,
  Plus,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import type {
  ProjectEventCategory,
  ProjectEventCreatePayload,
  ProjectEventPatchPayload,
  ProjectPriority,
  ProjectTimelineEvent,
  RevisionItemStatus,
  RevisionScopeType,
} from '../../types/projectCrm';

interface ProjectTimelinePanelProps {
  lang: 'vi' | 'en';
  projectId: string;
  currentVersion: string;
  events: ProjectTimelineEvent[];
  busy: boolean;
  onAddEvent: (payload: ProjectEventCreatePayload) => Promise<void>;
  onPatchEvent: (eventId: string, payload: ProjectEventPatchPayload) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
}

type TimelineFilter = 'all' | ProjectEventCategory | 'pinned';

const CATEGORY_META: Record<
  ProjectEventCategory,
  {
    labelVi: string;
    labelEn: string;
    textClass: string;
    icon: typeof Lightbulb;
  }
> = {
  client_idea: {
    labelVi: 'Ý tưởng khách chia sẻ',
    labelEn: 'Client Idea',
    textClass: 'text-amber-700',
    icon: Lightbulb,
  },
  revision_request: {
    labelVi: 'Yêu cầu chỉnh sửa / Nâng cấp',
    labelEn: 'Revision / Upgrade',
    textClass: 'text-[#C8102E]',
    icon: Wrench,
  },
  tech_step: {
    labelVi: 'Bước kỹ thuật đã làm',
    labelEn: 'Technical Step',
    textClass: 'text-emerald-700',
    icon: Code2,
  },
  client_care: {
    labelVi: 'Trao đổi & Chăm sóc',
    labelEn: 'Client Care',
    textClass: 'text-blue-700',
    icon: HeartHandshake,
  },
  stage_change: {
    labelVi: 'Chuyển giai đoạn',
    labelEn: 'Stage Milestone',
    textClass: 'text-slate-600',
    icon: Milestone,
  },
};

export function ProjectTimelinePanel({
  lang,
  currentVersion,
  events,
  busy,
  onAddEvent,
  onPatchEvent,
  onDeleteEvent,
}: ProjectTimelinePanelProps) {
  const isEn = lang === 'en';
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [innerSearch, setInnerSearch] = useState('');
  const [chronologicalAsc, setChronologicalAsc] = useState(false);

  // Quick-log composer state
  const [category, setCategory] = useState<ProjectEventCategory>('client_idea');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<ProjectPriority>('standard');
  const [scopeType, setScopeType] = useState<RevisionScopeType>('in_scope');
  const [versionTag, setVersionTag] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [nextCareDate, setNextCareDate] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [showAdvancedFields, setShowAdvancedFields] = useState(false);

  // Inline conversion prompt state (Revision -> Completed Tech Step)
  const [convertingEventId, setConvertingEventId] = useState<string | null>(null);
  const [techStepNote, setTechStepNote] = useState('');
  const [techStepVersion, setTechStepVersion] = useState('');

  const counts = useMemo(() => {
    const map: Record<TimelineFilter, number> = {
      all: events.length,
      client_idea: 0,
      revision_request: 0,
      tech_step: 0,
      client_care: 0,
      stage_change: 0,
      pinned: 0,
    };
    for (const ev of events) {
      map[ev.category] = (map[ev.category] || 0) + 1;
      if (ev.isPinned) map.pinned += 1;
    }
    return map;
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = innerSearch.trim().toLowerCase();
    const list = events.filter((ev) => {
      if (filter === 'pinned' && !ev.isPinned) return false;
      if (filter !== 'all' && filter !== 'pinned' && ev.category !== filter) return false;
      if (!q) return true;
      return `${ev.title} ${ev.content} ${ev.versionTag} ${ev.actorName}`
        .toLowerCase()
        .includes(q);
    });
    return chronologicalAsc ? [...list].reverse() : list;
  }, [events, filter, innerSearch, chronologicalAsc]);

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    await onAddEvent({
      category,
      title: title.trim(),
      content: content.trim(),
      status: category === 'revision_request' ? 'pending' : 'done',
      priority,
      scopeType,
      versionTag: versionTag.trim(),
      referenceUrl: referenceUrl.trim(),
      isPinned,
      updateNextCareDate: nextCareDate || undefined,
      updateNextAction: nextAction.trim() || undefined,
      updateCurrentVersion: category === 'tech_step' && versionTag.trim() ? versionTag.trim() : undefined,
    });

    setTitle('');
    setContent('');
    setVersionTag('');
    setReferenceUrl('');
    setIsPinned(false);
    setNextCareDate('');
    setNextAction('');
  };

  const handleConfirmConvert = async (ev: ProjectTimelineEvent) => {
    await onPatchEvent(ev.id, {
      convertToTechStep: true,
      techStepSummary: techStepNote.trim(),
      versionTag: techStepVersion.trim() || ev.versionTag || currentVersion,
    });
    setConvertingEventId(null);
    setTechStepNote('');
    setTechStepVersion('');
  };

  const filterButtons: { id: TimelineFilter; labelVi: string; labelEn: string }[] = [
    { id: 'all', labelVi: 'Tất cả', labelEn: 'All' },
    { id: 'client_idea', labelVi: 'Ý tưởng khách', labelEn: 'Client Ideas' },
    { id: 'revision_request', labelVi: 'Yêu cầu sửa', labelEn: 'Revisions' },
    { id: 'tech_step', labelVi: 'Kỹ thuật đã làm', labelEn: 'Tech Steps' },
    { id: 'client_care', labelVi: 'Chăm sóc', labelEn: 'Client Care' },
    { id: 'pinned', labelVi: 'Đã ghim', labelEn: 'Pinned' },
  ];

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
      {/* Timeline Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-3.5">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            UNIFIED PROJECT TIMELINE
          </p>
          <h3 className="font-display text-sm font-extrabold text-[#0B192C]">
            {isEn
              ? 'Chronological Log: Ideas, Revisions, Technical Steps & Client Care'
              : 'Dòng thời gian Hợp nhất: Ý tưởng · Yêu cầu sửa · Bước kỹ thuật · Chăm sóc'}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={innerSearch}
              onChange={(e) => setInnerSearch(e.target.value)}
              placeholder={isEn ? 'Search inside timeline...' : 'Tìm trong dòng thời gian...'}
              className="w-48 sm:w-56 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setChronologicalAsc((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C] whitespace-nowrap"
          >
            <ArrowDownUp className="h-3.5 w-3.5" />
            <span>
              {chronologicalAsc
                ? isEn
                  ? 'Oldest first'
                  : 'Cũ → Mới'
                : isEn
                  ? 'Newest first'
                  : 'Mới nhất trước'}
            </span>
          </button>
        </div>
      </div>

      {/* Inline Quick-Log Composer */}
      <form
        onSubmit={(e) => void handleSubmitNew(e)}
        className="border-b border-slate-200/80 bg-white px-5 py-4 space-y-3"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {(['client_idea', 'revision_request', 'tech_step', 'client_care'] as ProjectEventCategory[]).map(
            (cat) => {
              const meta = CATEGORY_META[cat];
              const Icon = meta.icon;
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#0B192C] bg-[#0B192C] text-white'
                      : 'border-slate-200 bg-[#FAFBFD] text-slate-600 hover:border-slate-300 hover:text-[#0B192C]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{isEn ? meta.labelEn : meta.labelVi}</span>
                </button>
              );
            }
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              category === 'client_idea'
                ? 'VD: Khách muốn thêm thanh trượt so sánh Trước/Sau trên trang dịch vụ...'
                : category === 'revision_request'
                  ? 'VD: Đổi bảng giá 3 gói hiển thị rõ ưu đãi trả góp 0%...'
                  : category === 'tech_step'
                    ? 'VD: Đã triển khai v1.2 lên Cloudflare Workers + nén ảnh WebP R2...'
                    : 'VD: Đã gọi Zalo xác nhận bản Demo, khách hẹn chốt cọc thứ 5...'
            }
            className="sm:col-span-9 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
          />

          <button
            type="submit"
            disabled={busy || !title.trim()}
            className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-50 whitespace-nowrap"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{isEn ? 'Log to Timeline' : 'Ghi vào Dòng thời gian'}</span>
          </button>
        </div>

        <textarea
          rows={2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={
            isEn
              ? 'Details, exact client wording, technical implementation notes, or links...'
              : 'Chi tiết nội dung trao đổi, mô tả yêu cầu hoặc các bước kỹ thuật cụ thể (tùy chọn)...'
          }
          className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs leading-relaxed text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:bg-white focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="rounded border-slate-300 text-[#C8102E] focus:ring-[#C8102E]"
              />
              <Pin className="h-3 w-3 text-[#C8102E]" />
              <span className="font-medium">
                {isEn ? 'Pin to Executive Snapshot' : 'Ghim lên Tổng quan nhanh'}
              </span>
            </label>

            <button
              type="button"
              onClick={() => setShowAdvancedFields((prev) => !prev)}
              className="font-semibold text-slate-500 hover:text-[#0B192C] underline underline-offset-2"
            >
              {showAdvancedFields
                ? isEn
                  ? 'Hide metadata options'
                  : 'Ẩn tùy chọn nâng cao'
                : isEn
                  ? '+ Version, Scope, Link & Next Care Date'
                  : '+ Phiên bản, Phạm vi, Link & Hẹn chăm sóc'}
            </button>
          </div>
        </div>

        {showAdvancedFields && (
          <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-500">
                {isEn ? 'Version Tag' : 'Mã phiên bản'}
              </span>
              <input
                type="text"
                value={versionTag}
                onChange={(e) => setVersionTag(e.target.value)}
                placeholder={currentVersion || 'v1.2'}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-semibold text-slate-500">
                {isEn ? 'Priority & Scope' : 'Ưu tiên / Phạm vi'}
              </span>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ProjectPriority)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-[#0B192C]"
                >
                  <option value="standard">Chuẩn</option>
                  <option value="high">Cao</option>
                  <option value="vip">Gấp / VIP</option>
                </select>
                <select
                  value={scopeType}
                  onChange={(e) => setScopeType(e.target.value as RevisionScopeType)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-[#0B192C]"
                >
                  <option value="in_scope">Trong gói</option>
                  <option value="upgrade_addon">Nâng cấp thêm</option>
                </select>
              </div>
            </label>

            <label className="block">
              <span className="text-[11px] font-semibold text-slate-500">
                {isEn ? 'Reference / Preview URL' : 'Link tham khảo / Commit / Preview'}
              </span>
              <input
                type="text"
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-semibold text-slate-500">
                {isEn ? 'Update Next Care Date' : 'Cập nhật ngày chăm sóc tới'}
              </span>
              <input
                type="date"
                value={nextCareDate}
                onChange={(e) => setNextCareDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
              />
            </label>

            <label className="block sm:col-span-2 lg:col-span-4">
              <span className="text-[11px] font-semibold text-slate-500">
                {isEn ? 'Also update Project Next Action' : 'Đồng thời cập nhật "Việc cần làm tiếp theo" của dự án'}
              </span>
              <input
                type="text"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="VD: Gửi khách nghiệm thu bản v1.2 vào sáng mai"
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-[#0B192C]"
              />
            </label>
          </div>
        )}
      </form>

      {/* Segmented Filter Bar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-2.5">
        {filterButtons.map((btn) => {
          const active = filter === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0B192C] text-white'
                  : 'text-slate-600 hover:bg-white hover:text-[#0B192C]'
              }`}
            >
              <span>{isEn ? btn.labelEn : btn.labelVi}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active ? 'text-slate-300' : 'text-slate-400'
                }`}
              >
                {counts[btn.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Chronological Timeline Entries */}
      {filteredEvents.length === 0 ? (
        <div className="px-6 py-10 text-center text-xs text-slate-500">
          {isEn
            ? 'No timeline entries match the current filter. Use the quick-log form above to record the first idea, revision, or technical step.'
            : 'Chưa có mục dòng thời gian nào khớp bộ lọc. Hãy dùng khung ghi nhanh phía trên để lưu ý tưởng khách, yêu cầu chỉnh sửa hoặc bước kỹ thuật đầu tiên.'}
        </div>
      ) : (
        <div className="divide-y divide-slate-200/70">
          {filteredEvents.map((ev) => {
            const meta = CATEGORY_META[ev.category] || CATEGORY_META.client_care;
            const Icon = meta.icon;
            const isConverting = convertingEventId === ev.id;

            return (
              <article
                key={ev.id}
                className={`px-5 py-4 transition-colors ${
                  ev.isPinned ? 'bg-amber-50/35' : 'bg-white hover:bg-[#FAFBFD]/70'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {/* Metadata Header Line (Zero Pill Badges — Clean Typographic Hairline Metadata) */}
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
                      <span className={`inline-flex items-center gap-1 font-bold ${meta.textClass}`}>
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{isEn ? meta.labelEn : meta.labelVi}</span>
                      </span>

                      <span className="font-mono text-slate-400 tabular-nums">
                        · {new Date(ev.eventAt).toLocaleString(isEn ? 'en-US' : 'vi-VN')}
                      </span>

                      {ev.versionTag && (
                        <span className="font-mono font-semibold text-[#0B192C]">
                          · {ev.versionTag}
                        </span>
                      )}

                      {ev.scopeType === 'upgrade_addon' && (
                        <span className="font-semibold text-purple-700">
                          · {isEn ? 'Upgrade Add-on' : 'Nâng cấp mở rộng'}
                        </span>
                      )}

                      {ev.priority === 'vip' && (
                        <span className="font-mono font-bold text-[#C8102E]">· VIP/GẤP</span>
                      )}
                      {ev.priority === 'high' && (
                        <span className="font-mono font-semibold text-amber-700">· ƯU TIÊN CAO</span>
                      )}

                      {ev.isPinned && (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
                          · <Pin className="h-3 w-3" /> {isEn ? 'Pinned' : 'Đã ghim'}
                        </span>
                      )}
                    </div>

                    <h4 className="font-display text-sm font-bold text-[#0B192C]">{ev.title}</h4>

                    {ev.content && (
                      <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                        {ev.content}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] text-slate-500">
                      <span>
                        {isEn ? 'Logged by' : 'Ghi bởi'}:{' '}
                        <strong className="font-semibold text-slate-700">{ev.actorName}</strong>
                      </span>
                      {ev.referenceUrl && (
                        <a
                          href={ev.referenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 hover:underline"
                        >
                          <span>{isEn ? 'Open link' : 'Mở liên kết đính kèm'}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {ev.category === 'revision_request' && (
                      <>
                        <select
                          aria-label="Trạng thái yêu cầu chỉnh sửa"
                          value={ev.status}
                          disabled={busy}
                          onChange={(e) =>
                            void onPatchEvent(ev.id, {
                              status: e.target.value as RevisionItemStatus,
                            })
                          }
                          className={`rounded-md border px-2 py-1 text-[11px] font-semibold focus:outline-none ${
                            ev.status === 'done'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : ev.status === 'in_progress'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-[#C8102E]/30 bg-[#C8102E]/5 text-[#C8102E]'
                          }`}
                        >
                          <option value="pending">{isEn ? 'Pending' : 'Chờ xử lý'}</option>
                          <option value="in_progress">{isEn ? 'In Progress' : 'Đang làm'}</option>
                          <option value="done">{isEn ? 'Done' : 'Đã xong'}</option>
                        </select>

                        {ev.status !== 'done' && (
                          <button
                            type="button"
                            onClick={() => {
                              setConvertingEventId(isConverting ? null : ev.id);
                              setTechStepVersion(ev.versionTag || currentVersion);
                              setTechStepNote('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50 whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>{isEn ? 'Done + Tech Step' : 'Xong & Ghi kỹ thuật'}</span>
                          </button>
                        )}
                      </>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onPatchEvent(ev.id, { isPinned: !ev.isPinned })}
                      title={ev.isPinned ? 'Bỏ ghim' : 'Ghim lên Tổng quan nhanh'}
                      className={`rounded-md border p-1.5 transition-colors ${
                        ev.isPinned
                          ? 'border-amber-300 bg-amber-50 text-amber-700'
                          : 'border-slate-200 bg-white text-slate-400 hover:border-[#0B192C] hover:text-[#0B192C]'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onDeleteEvent(ev.id)}
                      title="Xóa mục này"
                      className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-[#C8102E] hover:text-[#C8102E]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Convert Revision -> Tech Step Drawer */}
                {isConverting && (
                  <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 space-y-2.5 text-xs">
                    <p className="font-semibold text-emerald-900">
                      {isEn
                        ? 'Mark revision done & automatically log the Technical Step:'
                        : 'Đánh dấu yêu cầu đã xong & tự động ghi nhận Bước kỹ thuật đã làm:'}
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <input
                        type="text"
                        value={techStepNote}
                        onChange={(e) => setTechStepNote(e.target.value)}
                        placeholder="Mô tả bước kỹ thuật đã triển khai (VD: Đã cập nhật UI + đẩy bản build Cloudflare)..."
                        className="sm:col-span-3 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs text-[#0B192C]"
                      />
                      <input
                        type="text"
                        value={techStepVersion}
                        onChange={(e) => setTechStepVersion(e.target.value)}
                        placeholder="Phiên bản (v1.2)"
                        className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConvertingEventId(null)}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                      >
                        {isEn ? 'Cancel' : 'Hủy'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleConfirmConvert(ev)}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{isEn ? 'Confirm & Log Tech Step' : 'Xác nhận Hoàn tất & Ghi kỹ thuật'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
