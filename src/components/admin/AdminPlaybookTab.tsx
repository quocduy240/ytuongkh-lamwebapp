import { useEffect, useState } from 'react';
import { Loader2, RefreshCw, RotateCcw, Save } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { DEFAULT_ADMIN_SETTINGS } from '../../data/adminDefaultConfig';
import { DEFAULT_PUBLIC_PLAYBOOK } from '../../data/defaultConfig';
import { saveAdminSettingsDoc, savePublicConfigDoc } from '../../services/firestoreService';
import {
  AdminIntegrationsSettings,
  BackendTabId,
  FrontendPlaybookKey,
  PublicPlaybookConfig,
} from '../../types/ideaForm';

interface AdminPlaybookTabProps {
  onNotify: (msg: string) => void;
}

type EditorScope = 'frontend_pages' | 'tooltips' | 'backend_pages';

export function AdminPlaybookTab({ onNotify }: AdminPlaybookTabProps) {
  const { lang, t, user, publicPlaybook, adminSettings } = useAppContext();
  const isEn = lang === 'en';

  const [scope, setScope] = useState<EditorScope>('frontend_pages');
  const [draftPublic, setDraftPublic] = useState<PublicPlaybookConfig>(publicPlaybook);
  const [draftAdmin, setDraftAdmin] = useState<AdminIntegrationsSettings>(adminSettings);
  const [selectedFePage, setSelectedFePage] = useState<FrontendPlaybookKey>('frontend_step1');
  const [selectedBePage, setSelectedBePage] = useState<BackendTabId>('submissions');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraftPublic(publicPlaybook);
  }, [publicPlaybook]);

  useEffect(() => {
    setDraftAdmin(adminSettings);
  }, [adminSettings]);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      if (scope === 'backend_pages') {
        await saveAdminSettingsDoc(draftAdmin, user.uid);
      } else {
        await savePublicConfigDoc('playbook', draftPublic, user.uid);
      }
      onNotify(t.admin.savedSuccess);
    } catch {
      onNotify(isEn ? 'Failed to save playbook.' : 'Lỗi khi lưu cẩm nang.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (scope === 'backend_pages') {
      setDraftAdmin((prev) => ({
        ...prev,
        backendPlaybook: DEFAULT_ADMIN_SETTINGS.backendPlaybook,
      }));
    } else {
      setDraftPublic(DEFAULT_PUBLIC_PLAYBOOK);
    }
  };

  const handleSyncLatestBackendPlaybookAndSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const nextAdmin: AdminIntegrationsSettings = {
        ...draftAdmin,
        backendPlaybook: DEFAULT_ADMIN_SETTINGS.backendPlaybook,
      };
      setDraftAdmin(nextAdmin);
      await saveAdminSettingsDoc(nextAdmin, user.uid);
      onNotify(
        isEn
          ? 'Synced and saved the latest 6-Stage Backend Workflow Playbook to Firestore.'
          : 'Đã đồng bộ và lưu Cẩm nang Quy trình 6 Giai đoạn mới nhất lên Firestore.'
      );
    } catch {
      onNotify(isEn ? 'Failed to sync latest playbook.' : 'Lỗi khi đồng bộ cẩm nang mới nhất.');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncSingleBackendTab = () => {
    const latestGuide = DEFAULT_ADMIN_SETTINGS.backendPlaybook[selectedBePage];
    if (!latestGuide) return;
    setDraftAdmin((prev) => ({
      ...prev,
      backendPlaybook: {
        ...prev.backendPlaybook,
        [selectedBePage]: latestGuide,
      },
    }));
    onNotify(
      isEn
        ? `Loaded latest workflow template for "${t.admin.tabs[selectedBePage]}". Click Save to publish.`
        : `Đã nạp bản Cẩm nang mới nhất cho tab "${t.admin.tabs[selectedBePage]}". Bấm Lưu để áp dụng.`
    );
  };

  const activeFeGuide = draftPublic.pages[selectedFePage];
  const activeBeGuide =
    draftAdmin.backendPlaybook[selectedBePage] ??
    DEFAULT_ADMIN_SETTINGS.backendPlaybook[selectedBePage];
  const latestBeGuide = DEFAULT_ADMIN_SETTINGS.backendPlaybook[selectedBePage];
  const hasNewerBackendTemplate =
    JSON.stringify(activeBeGuide) !== JSON.stringify(latestBeGuide);

  return (
    <div className="space-y-6">
      {/* Scope Switcher + Save */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'frontend_pages', vi: 'Cẩm nang từng Bước (Frontend)', en: 'Frontend Step Guides' },
              { id: 'tooltips', vi: 'Giải thích thuật ngữ (?)', en: 'Technical Tooltips (?)' },
              { id: 'backend_pages', vi: 'Cẩm nang Vận hành (Backend)', en: 'Backend Tab Playbooks' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScope(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                scope === item.id
                  ? 'bg-[#0B192C] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-400'
              }`}
            >
              {isEn ? item.en : item.vi}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {scope === 'backend_pages' && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSyncLatestBackendPlaybookAndSave()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-emerald-300" />
              )}
              <span>
                {isEn
                  ? 'Sync Latest Workflow & Save'
                  : 'Đồng bộ Workflow mới nhất & Lưu'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:border-[#0B192C] whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.admin.resetDefaults}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>{saving ? t.admin.saving : t.admin.saveChanges}</span>
          </button>
        </div>
      </div>

      {/* SCOPE 1: Frontend Step Guides */}
      {scope === 'frontend_pages' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'frontend_step1', vi: 'Bước 1', en: 'Step 1' },
                { key: 'frontend_step2', vi: 'Bước 2', en: 'Step 2' },
                { key: 'frontend_step3', vi: 'Bước 3', en: 'Step 3' },
                { key: 'frontend_thankyou', vi: 'Màn hình Cảm ơn', en: 'Thank You' },
              ] as const
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setSelectedFePage(p.key)}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                  selectedFePage === p.key
                    ? 'border-[#C8102E] bg-[#C8102E]/10 text-[#C8102E]'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {isEn ? p.en : p.vi}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#0B192C]">Tiêu đề Cẩm nang (VI)</label>
                <input
                  type="text"
                  value={activeFeGuide.pageTitle.vi}
                  onChange={(e) =>
                    setDraftPublic((prev) => ({
                      ...prev,
                      pages: {
                        ...prev.pages,
                        [selectedFePage]: {
                          ...prev.pages[selectedFePage],
                          pageTitle: { ...prev.pages[selectedFePage].pageTitle, vi: e.target.value },
                        },
                      },
                    }))
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B192C]">Playbook Title (EN)</label>
                <input
                  type="text"
                  value={activeFeGuide.pageTitle.en}
                  onChange={(e) =>
                    setDraftPublic((prev) => ({
                      ...prev,
                      pages: {
                        ...prev.pages,
                        [selectedFePage]: {
                          ...prev.pages[selectedFePage],
                          pageTitle: { ...prev.pages[selectedFePage].pageTitle, en: e.target.value },
                        },
                      },
                    }))
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500">Đoạn mở đầu (VI)</label>
                <textarea
                  rows={2}
                  value={activeFeGuide.intro.vi}
                  onChange={(e) =>
                    setDraftPublic((prev) => ({
                      ...prev,
                      pages: {
                        ...prev.pages,
                        [selectedFePage]: {
                          ...prev.pages[selectedFePage],
                          intro: { ...prev.pages[selectedFePage].intro, vi: e.target.value },
                        },
                      },
                    }))
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500">Intro Paragraph (EN)</label>
                <textarea
                  rows={2}
                  value={activeFeGuide.intro.en}
                  onChange={(e) =>
                    setDraftPublic((prev) => ({
                      ...prev,
                      pages: {
                        ...prev.pages,
                        [selectedFePage]: {
                          ...prev.pages[selectedFePage],
                          intro: { ...prev.pages[selectedFePage].intro, en: e.target.value },
                        },
                      },
                    }))
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700"
                />
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-200 pt-4">
              {activeFeGuide.entries.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                >
                  <p className="font-mono text-xs font-semibold text-slate-500">
                    Entry #{idx + 1} · {entry.id}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={entry.title.vi}
                      onChange={(e) => {
                        const nextEntries = activeFeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, title: { ...item.title, vi: e.target.value } }
                            : item
                        );
                        setDraftPublic((prev) => ({
                          ...prev,
                          pages: {
                            ...prev.pages,
                            [selectedFePage]: { ...activeFeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="Tiêu đề (VI)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C]"
                    />
                    <input
                      type="text"
                      value={entry.title.en}
                      onChange={(e) => {
                        const nextEntries = activeFeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, title: { ...item.title, en: e.target.value } }
                            : item
                        );
                        setDraftPublic((prev) => ({
                          ...prev,
                          pages: {
                            ...prev.pages,
                            [selectedFePage]: { ...activeFeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="Title (EN)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C]"
                    />
                    <textarea
                      rows={2}
                      value={entry.quickSummary.vi}
                      onChange={(e) => {
                        const nextEntries = activeFeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, quickSummary: { ...item.quickSummary, vi: e.target.value } }
                            : item
                        );
                        setDraftPublic((prev) => ({
                          ...prev,
                          pages: {
                            ...prev.pages,
                            [selectedFePage]: { ...activeFeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="Giải thích 1 câu (VI)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
                    />
                    <textarea
                      rows={2}
                      value={entry.quickSummary.en}
                      onChange={(e) => {
                        const nextEntries = activeFeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, quickSummary: { ...item.quickSummary, en: e.target.value } }
                            : item
                        );
                        setDraftPublic((prev) => ({
                          ...prev,
                          pages: {
                            ...prev.pages,
                            [selectedFePage]: { ...activeFeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="1-sentence explanation (EN)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SCOPE 2: Technical Tooltips (?) */}
      {scope === 'tooltips' && (
        <div className="space-y-4">
          {Object.entries(draftPublic.tooltips).map(([key, tip]) => (
            <div key={key} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <p className="font-mono text-xs font-semibold text-[#C8102E]">Tooltip Key: {key}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={tip.title.vi}
                  onChange={(e) =>
                    setDraftPublic((prev) => ({
                      ...prev,
                      tooltips: {
                        ...prev.tooltips,
                        [key]: { ...tip, title: { ...tip.title, vi: e.target.value } },
                      },
                    }))
                  }
                  placeholder="Tiêu đề (VI)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0B192C]"
                />
                <input
                  type="text"
                  value={tip.title.en}
                  onChange={(e) =>
                    setDraftPublic((prev) => ({
                      ...prev,
                      tooltips: {
                        ...prev.tooltips,
                        [key]: { ...tip, title: { ...tip.title, en: e.target.value } },
                      },
                    }))
                  }
                  placeholder="Title (EN)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0B192C]"
                />
                <textarea
                  rows={2}
                  value={tip.explanation.vi}
                  onChange={(e) =>
                    setDraftPublic((prev) => ({
                      ...prev,
                      tooltips: {
                        ...prev.tooltips,
                        [key]: { ...tip, explanation: { ...tip.explanation, vi: e.target.value } },
                      },
                    }))
                  }
                  placeholder="Giải thích (VI)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700"
                />
                <textarea
                  rows={2}
                  value={tip.explanation.en}
                  onChange={(e) =>
                    setDraftPublic((prev) => ({
                      ...prev,
                      tooltips: {
                        ...prev.tooltips,
                        [key]: { ...tip, explanation: { ...tip.explanation, en: e.target.value } },
                      },
                    }))
                  }
                  placeholder="Explanation (EN)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SCOPE 3: Backend Operational Playbook */}
      {scope === 'backend_pages' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                'submissions',
                'project_crm',
                'refinement_hub',
                'architect_studio',
                'demo_sandbox',
                'portfolio_projects',
                'core_hub',
                'crm_devops',
                'contracts_invoices',
                'packages_promo',
                'referrals_care',
                'config',
                'catalog',
                'playbook',
                'ai_agents',
                'seo_studio',
                'security_edge',
              ] as BackendTabId[]
            ).map((tabId) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setSelectedBePage(tabId)}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                  selectedBePage === tabId
                    ? 'border-[#C8102E] bg-[#C8102E]/10 text-[#C8102E]'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {t.admin.tabs[tabId]}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            {hasNewerBackendTemplate && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950">
                <span>
                  {isEn
                    ? `This tab's saved Firestore playbook differs from the latest built-in workflow template (${latestBeGuide.entries.length} entries).`
                    : `Cẩm nang đang lưu trên Firestore cho tab này khác bản Workflow mới nhất (${latestBeGuide.entries.length} mục hướng dẫn chi tiết).`}
                </span>
                <button
                  type="button"
                  onClick={handleSyncSingleBackendTab}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{isEn ? 'Load Latest for This Tab' : 'Nạp bản mới nhất cho tab này'}</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#0B192C]">
                  Tiêu đề Cẩm nang Tab (VI)
                </label>
                <input
                  type="text"
                  value={activeBeGuide.pageTitle.vi}
                  onChange={(e) =>
                    setDraftAdmin((prev) => ({
                      ...prev,
                      backendPlaybook: {
                        ...prev.backendPlaybook,
                        [selectedBePage]: {
                          ...activeBeGuide,
                          pageTitle: { ...activeBeGuide.pageTitle, vi: e.target.value },
                        },
                      },
                    }))
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B192C]">
                  Tab Playbook Title (EN)
                </label>
                <input
                  type="text"
                  value={activeBeGuide.pageTitle.en}
                  onChange={(e) =>
                    setDraftAdmin((prev) => ({
                      ...prev,
                      backendPlaybook: {
                        ...prev.backendPlaybook,
                        [selectedBePage]: {
                          ...activeBeGuide,
                          pageTitle: { ...activeBeGuide.pageTitle, en: e.target.value },
                        },
                      },
                    }))
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500">Giới thiệu (VI)</label>
                <textarea
                  rows={2}
                  value={activeBeGuide.intro.vi}
                  onChange={(e) =>
                    setDraftAdmin((prev) => ({
                      ...prev,
                      backendPlaybook: {
                        ...prev.backendPlaybook,
                        [selectedBePage]: {
                          ...activeBeGuide,
                          intro: { ...activeBeGuide.intro, vi: e.target.value },
                        },
                      },
                    }))
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500">Intro (EN)</label>
                <textarea
                  rows={2}
                  value={activeBeGuide.intro.en}
                  onChange={(e) =>
                    setDraftAdmin((prev) => ({
                      ...prev,
                      backendPlaybook: {
                        ...prev.backendPlaybook,
                        [selectedBePage]: {
                          ...activeBeGuide,
                          intro: { ...activeBeGuide.intro, en: e.target.value },
                        },
                      },
                    }))
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700"
                />
              </div>
            </div>

            {/* Detailed Operational Entries Editor */}
            <div className="space-y-4 border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  {isEn
                    ? `Step-by-step Entries (${activeBeGuide.entries.length})`
                    : `Chi tiết các mục hướng dẫn (${activeBeGuide.entries.length} mục)`}
                </p>
              </div>
              {activeBeGuide.entries.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                >
                  <p className="font-mono text-xs font-semibold text-slate-500">
                    {String(idx + 1).padStart(2, '0')} · {entry.id}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={entry.title.vi}
                      onChange={(e) => {
                        const nextEntries = activeBeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, title: { ...item.title, vi: e.target.value } }
                            : item
                        );
                        setDraftAdmin((prev) => ({
                          ...prev,
                          backendPlaybook: {
                            ...prev.backendPlaybook,
                            [selectedBePage]: { ...activeBeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="Tiêu đề mục (VI)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C]"
                    />
                    <input
                      type="text"
                      value={entry.title.en}
                      onChange={(e) => {
                        const nextEntries = activeBeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, title: { ...item.title, en: e.target.value } }
                            : item
                        );
                        setDraftAdmin((prev) => ({
                          ...prev,
                          backendPlaybook: {
                            ...prev.backendPlaybook,
                            [selectedBePage]: { ...activeBeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="Entry title (EN)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C]"
                    />
                    <textarea
                      rows={3}
                      value={entry.quickSummary.vi}
                      onChange={(e) => {
                        const nextEntries = activeBeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, quickSummary: { ...item.quickSummary, vi: e.target.value } }
                            : item
                        );
                        setDraftAdmin((prev) => ({
                          ...prev,
                          backendPlaybook: {
                            ...prev.backendPlaybook,
                            [selectedBePage]: { ...activeBeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="Hướng dẫn thao tác (VI)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
                    />
                    <textarea
                      rows={3}
                      value={entry.quickSummary.en}
                      onChange={(e) => {
                        const nextEntries = activeBeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, quickSummary: { ...item.quickSummary, en: e.target.value } }
                            : item
                        );
                        setDraftAdmin((prev) => ({
                          ...prev,
                          backendPlaybook: {
                            ...prev.backendPlaybook,
                            [selectedBePage]: { ...activeBeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="Step summary (EN)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
                    />
                    <textarea
                      rows={2}
                      value={entry.example.vi}
                      onChange={(e) => {
                        const nextEntries = activeBeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, example: { ...item.example, vi: e.target.value } }
                            : item
                        );
                        setDraftAdmin((prev) => ({
                          ...prev,
                          backendPlaybook: {
                            ...prev.backendPlaybook,
                            [selectedBePage]: { ...activeBeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="Ví dụ thực tế / Lệnh (VI)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
                    />
                    <textarea
                      rows={2}
                      value={entry.example.en}
                      onChange={(e) => {
                        const nextEntries = activeBeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, example: { ...item.example, en: e.target.value } }
                            : item
                        );
                        setDraftAdmin((prev) => ({
                          ...prev,
                          backendPlaybook: {
                            ...prev.backendPlaybook,
                            [selectedBePage]: { ...activeBeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="Real example / command (EN)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
                    />
                    <textarea
                      rows={2}
                      value={entry.tip.vi}
                      onChange={(e) => {
                        const nextEntries = activeBeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, tip: { ...item.tip, vi: e.target.value } }
                            : item
                        );
                        setDraftAdmin((prev) => ({
                          ...prev,
                          backendPlaybook: {
                            ...prev.backendPlaybook,
                            [selectedBePage]: { ...activeBeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="Mẹo / Lưu ý an toàn (VI)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
                    />
                    <textarea
                      rows={2}
                      value={entry.tip.en}
                      onChange={(e) => {
                        const nextEntries = activeBeGuide.entries.map((item) =>
                          item.id === entry.id
                            ? { ...item, tip: { ...item.tip, en: e.target.value } }
                            : item
                        );
                        setDraftAdmin((prev) => ({
                          ...prev,
                          backendPlaybook: {
                            ...prev.backendPlaybook,
                            [selectedBePage]: { ...activeBeGuide, entries: nextEntries },
                          },
                        }));
                      }}
                      placeholder="Tip / Safety note (EN)"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
