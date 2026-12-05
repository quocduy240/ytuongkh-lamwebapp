import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CornerDownLeft,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FolderKanban,
  Search,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type { BackendTabId, Language, SubmittedRecord } from '../../types/ideaForm';
import type { ProjectCrmRecord } from '../../types/projectCrm';

export interface AdminCommandTabItem {
  id: BackendTabId;
  label: string;
  groupLabel: string;
  count?: number;
}

interface AdminCommandPaletteProps {
  isOpen: boolean;
  lang: Language;
  tabs: AdminCommandTabItem[];
  submissions: SubmittedRecord[];
  crmProjects?: ProjectCrmRecord[];
  refinementReadyCount: number;
  onClose: () => void;
  onSelectTab: (tabId: BackendTabId) => void;
  onSelectSubmission: (submissionId: string) => void;
  onSelectCrmProject?: (projectId: string) => void;
  onQuickTestMockData: () => void;
  onBackToClient: () => void;
}

interface PaletteEntry {
  key: string;
  kind: 'action' | 'tab' | 'submission' | 'crm_project';
  title: string;
  subtitle: string;
  meta?: string;
  run: () => void;
}

export function AdminCommandPalette({
  isOpen,
  lang,
  tabs,
  submissions,
  crmProjects = [],
  refinementReadyCount,
  onClose,
  onSelectTab,
  onSelectSubmission,
  onSelectCrmProject,
  onQuickTestMockData,
  onBackToClient,
}: AdminCommandPaletteProps) {
  const isEn = lang === 'en';
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();

    const quickActions: PaletteEntry[] = [
      {
        key: 'act-launchpad',
        kind: 'action',
        title: isEn
          ? 'Open Smart Refinement Launchpad'
          : 'Mở Trung tâm Tinh chỉnh Thông minh (Launchpad)',
        subtitle:
          refinementReadyCount > 0
            ? isEn
              ? `${refinementReadyCount} batch(es) ready for 1-click AI prompt & workspace launch`
              : `${refinementReadyCount} đợt góp ý đã chín chờ bấm 1-Click làm việc thông minh`
            : isEn
              ? 'Manage visual Demo feedback pins & 1-click AI prompt compiler'
              : 'Quản lý điểm ghim góp ý trên Demo & biên dịch Prompt AI Studio',
        meta: isEn ? 'Action' : 'Nhanh',
        run: () => {
          onSelectTab('refinement_hub');
          onClose();
        },
      },
      {
        key: 'act-mock',
        kind: 'action',
        title: isEn ? 'Populate Test Brief on Frontend' : 'Điền nhanh dữ liệu mẫu kiểm thử Frontend',
        subtitle: isEn
          ? 'Switch to client intake pre-filled with sample data'
          : 'Mở form khách hàng với dữ liệu mẫu 3 bước đầy đủ',
        meta: isEn ? 'Test' : 'Kiểm thử',
        run: () => {
          onClose();
          onQuickTestMockData();
        },
      },
      {
        key: 'act-frontend',
        kind: 'action',
        title: isEn ? 'Return to Client Intake View' : 'Quay lại Giao diện Khách hàng',
        subtitle: isEn ? 'Inspect the live public experience' : 'Xem lại trải nghiệm điền ý tưởng thực tế',
        meta: isEn ? 'View' : 'Xem',
        run: () => {
          onClose();
          onBackToClient();
        },
      },
    ];

    const tabEntries: PaletteEntry[] = tabs.map((tab) => ({
      key: `tab-${tab.id}`,
      kind: 'tab',
      title: tab.label,
      subtitle: tab.groupLabel,
      meta: typeof tab.count === 'number' ? String(tab.count) : undefined,
      run: () => {
        onSelectTab(tab.id);
        onClose();
      },
    }));

    const crmProjectEntries: PaletteEntry[] = crmProjects.slice(0, 40).map((prj) => ({
      key: `crm-${prj.id}`,
      kind: 'crm_project',
      title: `${prj.brandName} · ${prj.projectCode}`,
      subtitle: `${prj.clientName}${prj.domainName ? ` · ${prj.domainName}` : ''}${prj.phoneZalo ? ` · ${prj.phoneZalo}` : ''}`,
      meta: prj.stage.toUpperCase(),
      run: () => {
        if (onSelectCrmProject) {
          onSelectCrmProject(prj.id);
        } else {
          onSelectTab('project_crm');
        }
        onClose();
      },
    }));

    const submissionEntries: PaletteEntry[] = submissions.slice(0, 30).map((sub) => ({
      key: `sub-${sub.id}`,
      kind: 'submission',
      title: `${sub.formData.brandName || sub.formData.fullName} · ${sub.requestCode}`,
      subtitle: `${sub.formData.fullName} · ${sub.formData.industry || sub.formData.websiteType}`,
      meta: sub.status.toUpperCase(),
      run: () => {
        onSelectSubmission(sub.id);
        onClose();
      },
    }));

    const combined = [...quickActions, ...crmProjectEntries, ...tabEntries, ...submissionEntries];
    if (!q) {
      return [
        ...quickActions,
        ...crmProjectEntries.slice(0, 4),
        ...tabEntries.slice(0, 6),
        ...submissionEntries.slice(0, 4),
      ];
    }

    return combined
      .filter((item) => {
        const haystack = `${item.title} ${item.subtitle} ${item.meta || ''}`.toLowerCase();
        return haystack.includes(q);
      })
      .slice(0, 14);
  }, [
    query,
    tabs,
    submissions,
    crmProjects,
    refinementReadyCount,
    isEn,
    onSelectTab,
    onSelectSubmission,
    onSelectCrmProject,
    onQuickTestMockData,
    onBackToClient,
    onClose,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (entries.length === 0 ? 0 : (prev + 1) % entries.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          entries.length === 0 ? 0 : (prev - 1 + entries.length) % entries.length
        );
      } else if (e.key === 'Enter' && entries[activeIndex]) {
        e.preventDefault();
        entries[activeIndex].run();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, entries, activeIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Admin Quick Command Palette' : 'Thanh lệnh nhanh Quản trị'}
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0B192C]/35 px-4 pt-[12vh] backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-[#0B192C]/15"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-slate-200/80 px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isEn
                ? 'Jump to any workspace tab, client brief, or quick action...'
                : 'Nhảy tới bất kỳ mục quản trị, mã hồ sơ khách hoặc thao tác nhanh...'
            }
            className="w-full bg-transparent text-sm text-[#0B192C] placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close palette' : 'Đóng'}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[58vh] overflow-y-auto divide-y divide-slate-100 py-1">
          {entries.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-slate-500">
              {isEn
                ? 'No matching workspace tab or client brief found.'
                : 'Không tìm thấy mục quản trị hoặc hồ sơ khách phù hợp.'}
            </div>
          ) : (
            entries.map((entry, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={entry.key}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={entry.run}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                    selected ? 'bg-[#0B192C]/[0.04]' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                        selected
                          ? 'border-[#0B192C] bg-[#0B192C] text-white'
                          : 'border-slate-200 bg-[#FAFBFD] text-slate-500'
                      }`}
                    >
                      {entry.kind === 'action' ? (
                        entry.key === 'act-launchpad' ? (
                          <Zap className="h-3.5 w-3.5" />
                        ) : entry.key === 'act-mock' ? (
                          <Database className="h-3.5 w-3.5" />
                        ) : (
                          <ExternalLink className="h-3.5 w-3.5" />
                        )
                      ) : entry.kind === 'crm_project' ? (
                        <FolderKanban className="h-3.5 w-3.5" />
                      ) : entry.kind === 'submission' ? (
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#0B192C]">{entry.title}</p>
                      <p className="truncate text-[11px] text-slate-500">{entry.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {entry.meta && (
                      <span className="font-mono text-[10px] font-medium text-slate-400 tabular-nums">
                        {entry.meta}
                      </span>
                    )}
                    {selected && (
                      <ArrowRight className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Keyboard Hints */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 bg-[#FAFBFD] px-4 py-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 font-mono">
              <span>↑↓</span>
              <span className="font-sans">{isEn ? 'Navigate' : 'Di chuyển'}</span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono">
              <CornerDownLeft className="h-3 w-3" />
              <span className="font-sans">{isEn ? 'Open' : 'Mở ngay'}</span>
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">ESC</span>
        </div>
      </div>
    </div>
  );
}
