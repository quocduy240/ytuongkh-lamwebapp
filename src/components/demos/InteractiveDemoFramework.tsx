import { FormEvent, MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Layers,
  Lock,
  Mail,
  MessageCircle,
  Moon,
  Palette,
  Phone,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings2,
  Share2,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import {
  ALL_DEMO_TEMPLATE_IDS,
  DEMO_MOCK_PACKS,
  DEMO_SANDBOX_HANDBOOK,
  DEMO_TEMPLATE_REGISTRY,
} from '../../data/demoTemplates';
import {
  extractYoutubeVideoId,
  loadDraftForTemplate,
  loadOrInitVisitorSession,
  recordSandboxInteraction,
  registerSandboxLead,
  resetDraftForTemplate,
  sanitizeExternalHttpsUrl,
  saveDraftForTemplate,
  syncSandboxSessionToEdge,
} from '../../services/demoSandboxService';
import type {
  DemoArticleItem,
  DemoDraftState,
  DemoSandboxMode,
  DemoTemplateId,
  DemoThemeMode,
  DemoVideoItem,
  EditableModuleKey,
  SandboxVisitorSession,
} from '../../types/demoSandbox';
import type { DemoStyleId, Language } from '../../types/ideaForm';

export interface InteractiveDemoFrameworkProps {
  templateId: DemoTemplateId;
  lang: Language;
  compact?: boolean;
  isStudioAdmin?: boolean;
  onSelectTemplate?: (templateId: DemoTemplateId) => void;
  onApplyToIntakeForm?: (styleId: DemoStyleId, customBrandName?: string, accentColor?: string) => void;
  onOpenStudioAdmin?: () => void;
}

interface ThemePalette {
  pageBg: string;
  pageText: string;
  mutedText: string;
  surfaceBg: string;
  surfaceAltBg: string;
  border: string;
  headerBg: string;
  heroBg: string;
  heroText: string;
  heroSubText: string;
  inputBg: string;
}

function getThemePalette(mode: DemoThemeMode): ThemePalette {
  if (mode === 'dark') {
    return {
      pageBg: 'bg-slate-950',
      pageText: 'text-slate-100',
      mutedText: 'text-slate-400',
      surfaceBg: 'bg-slate-900',
      surfaceAltBg: 'bg-slate-900/60',
      border: 'border-slate-800',
      headerBg: 'bg-slate-950/95',
      heroBg: 'bg-slate-900',
      heroText: 'text-white',
      heroSubText: 'text-slate-300',
      inputBg: 'bg-slate-950 border-slate-700 text-slate-100',
    };
  }
  if (mode === 'brand') {
    return {
      pageBg: 'bg-[#F8FAFC]',
      pageText: 'text-[#0B192C]',
      mutedText: 'text-slate-600',
      surfaceBg: 'bg-white',
      surfaceAltBg: 'bg-[#0B192C]/[0.03]',
      border: 'border-[#0B192C]/15',
      headerBg: 'bg-[#0B192C] text-white',
      heroBg: 'bg-[#0B192C]',
      heroText: 'text-white',
      heroSubText: 'text-slate-300',
      inputBg: 'bg-white border-slate-300 text-[#0B192C]',
    };
  }
  return {
    pageBg: 'bg-[#F8FAFC]',
    pageText: 'text-[#0B192C]',
    mutedText: 'text-slate-600',
    surfaceBg: 'bg-white',
    surfaceAltBg: 'bg-[#F8FAFC]',
    border: 'border-slate-200',
    headerBg: 'bg-white',
    heroBg: 'bg-white',
    heroText: 'text-[#0B192C]',
    heroSubText: 'text-slate-600',
    inputBg: 'bg-white border-slate-300 text-[#0B192C]',
  };
}

const ACCENT_PRESETS = ['#0B192C', '#C8102E', '#0F766E', '#0284C7', '#B45309', '#EA580C', '#38BDF8'];

export function InteractiveDemoFramework({
  templateId,
  lang,
  compact = false,
  isStudioAdmin = false,
  onSelectTemplate,
  onApplyToIntakeForm,
  onOpenStudioAdmin,
}: InteractiveDemoFrameworkProps) {
  const isEn = lang === 'en';

  const [draft, setDraft] = useState<DemoDraftState>(() =>
    loadDraftForTemplate(templateId, lang)
  );
  const [visitorSession, setVisitorSession] = useState<SandboxVisitorSession>(() =>
    loadOrInitVisitorSession(templateId, loadDraftForTemplate(templateId, lang))
  );
  const [mode, setMode] = useState<DemoSandboxMode>('view');
  const [activeContextModule, setActiveContextModule] = useState<EditableModuleKey | null>(null);
  const [contextHintPos, setContextHintPos] = useState<{ x: number; y: number } | null>(null);

  // Interactive page state (Articles, Videos, Quick Contact, Handbook, Pro Registration)
  const [articleCategory, setArticleCategory] = useState<string>('all');
  const [articleSearch, setArticleSearch] = useState('');
  const [readingArticle, setReadingArticle] = useState<DemoArticleItem | null>(null);
  const [playingVideo, setPlayingVideo] = useState<DemoVideoItem | null>(null);

  const [isHandbookOpen, setIsHandbookOpen] = useState(false);
  const [isMockMenuOpen, setIsMockMenuOpen] = useState(false);
  const [isProGateOpen, setIsProGateOpen] = useState(false);
  const [proGateReason, setProGateReason] = useState<string>('');
  const [pendingProAction, setPendingProAction] = useState<'export' | 'apply' | 'cloud' | null>(
    null
  );

  // New Article & New Video Quick Forms inside Edit Context Drawer
  const [newArticleTitle, setNewArticleTitle] = useState('');
  const [newArticleCat, setNewArticleCat] = useState('');
  const [newArticleSummary, setNewArticleSummary] = useState('');

  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newVideoCat, setNewVideoCat] = useState('');

  // Quick Contact micro-form
  const [quickCallbackName, setQuickCallbackName] = useState('');
  const [quickCallbackContact, setQuickCallbackContact] = useState('');
  const [quickCallbackSent, setQuickCallbackSent] = useState(false);

  // Value-Gated Lead Registration Form
  const [leadName, setLeadName] = useState(visitorSession.lead?.fullName || '');
  const [leadEmail, setLeadEmail] = useState(visitorSession.lead?.email || '');
  const [leadZalo, setLeadZalo] = useState(visitorSession.lead?.zalo || '');
  const [leadMessenger, setLeadMessenger] = useState(visitorSession.lead?.messenger || '');
  const [leadPhone, setLeadPhone] = useState(visitorSession.lead?.phone || '');
  const [leadError, setLeadError] = useState<string | null>(null);

  const [sandboxToast, setSandboxToast] = useState<string | null>(null);
  const [syncBadge, setSyncBadge] = useState<'local' | 'synced'>('local');
  const syncTimerRef = useRef<number | null>(null);

  const notify = (msg: string) => {
    setSandboxToast(msg);
    window.setTimeout(() => setSandboxToast((prev) => (prev === msg ? null : prev)), 2800);
  };

  // Reload draft cleanly whenever templateId or lang switches
  useEffect(() => {
    const loaded = loadDraftForTemplate(templateId, lang);
    setDraft(loaded);
    setArticleCategory('all');
    setArticleSearch('');
    setActiveContextModule(null);
    const updatedSession = loadOrInitVisitorSession(templateId, loaded);
    setVisitorSession(updatedSession);
    void syncSandboxSessionToEdge(updatedSession).then((ok) => {
      if (ok) setSyncBadge('synced');
    });
  }, [templateId, lang]);

  // Debounced lightweight sync to Edge Server on visitor interactions
  const scheduleEdgeSync = (session: SandboxVisitorSession) => {
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      void syncSandboxSessionToEdge(session).then((ok) => {
        if (ok) setSyncBadge('synced');
      });
    }, 800);
  };

  const commitDraftUpdate = (
    updater: (prev: DemoDraftState) => DemoDraftState,
    eventType: SandboxVisitorSession['eventsLog'][number]['type'],
    detail: string,
    incrementEdit = true
  ) => {
    setDraft((prev) => {
      const nextRaw = updater(prev);
      const next: DemoDraftState = {
        ...nextRaw,
        editCount: incrementEdit ? prev.editCount + 1 : nextRaw.editCount,
        updatedAt: new Date().toISOString(),
      };
      saveDraftForTemplate(next);
      setVisitorSession((prevSess) => {
        const updated = recordSandboxInteraction(prevSess, next, eventType, detail, incrementEdit);
        scheduleEdgeSync(updated);
        return updated;
      });
      return next;
    });
  };

  const palette = getThemePalette(draft.themeMode);
  const isRegistered = Boolean(visitorSession.lead?.fullName);

  const articleCategories = useMemo(() => {
    const cats = new Set<string>();
    for (const art of draft.articles) {
      if (art.category.trim()) cats.add(art.category.trim());
    }
    return ['all', ...Array.from(cats)];
  }, [draft.articles]);

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    return draft.articles.filter((a) => {
      if (articleCategory !== 'all' && a.category !== articleCategory) return false;
      if (q) {
        const text = `${a.title} ${a.summary} ${a.category}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [draft.articles, articleCategory, articleSearch]);

  const handleOpenContextEditor = (
    mod: EditableModuleKey,
    e?: MouseEvent<HTMLElement>
  ) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
      setContextHintPos({ x: e.clientX, y: e.clientY });
    } else {
      setContextHintPos(null);
    }
    if (mode !== 'edit') setMode('edit');
    setActiveContextModule(mod);
  };

  const handleSwitchTheme = (nextTheme: DemoThemeMode) => {
    commitDraftUpdate(
      (prev) => ({ ...prev, themeMode: nextTheme }),
      'switch_theme',
      `Theme -> ${nextTheme}`,
      false
    );
    notify(
      isEn
        ? `Switched theme to ${nextTheme.toUpperCase()} mode.`
        : `Đã chuyển giao diện sang chế độ ${
            nextTheme === 'light' ? 'Sáng' : nextTheme === 'dark' ? 'Tối' : 'Thương hiệu'
          }.`
    );
  };

  const handleApplyMockPack = (packId: string) => {
    const pack = DEMO_MOCK_PACKS.find((p) => p.id === packId);
    if (!pack) return;
    commitDraftUpdate(
      (prev) => pack.applyToDraft(prev, lang),
      'load_mock_pack',
      pack.name[lang],
      true
    );
    setIsMockMenuOpen(false);
    notify(
      isEn
        ? `Mock pack "${pack.name.en}" injected into your live draft!`
        : `Đã kích thành công "${pack.name.vi}" vào bản xem thử!`
    );
  };

  const handleResetTemplateDraft = () => {
    const fresh = resetDraftForTemplate(templateId, lang);
    setDraft(fresh);
    setActiveContextModule(null);
    notify(
      isEn ? 'Draft reset to clean template default.' : 'Đã khôi phục bản nháp về mặc định ban đầu.'
    );
  };

  const handleAddArticle = (e: FormEvent) => {
    e.preventDefault();
    if (!newArticleTitle.trim()) return;
    const item: DemoArticleItem = {
      id: `art_u_${Date.now()}`,
      title: newArticleTitle.trim().slice(0, 140),
      category: newArticleCat.trim().slice(0, 40) || (isEn ? 'Updates' : 'Tin mới'),
      summary:
        newArticleSummary.trim().slice(0, 260) ||
        (isEn
          ? 'Custom article created live inside the interactive demo workspace.'
          : 'Bài viết mới được tạo trực tiếp trong phiên trải nghiệm web mẫu.'),
      content:
        newArticleSummary.trim() ||
        (isEn
          ? 'Full article body saved in your session draft database.'
          : 'Nội dung chi tiết của bài viết đã được lưu trong cơ sở dữ liệu nháp của phiên làm việc.'),
      readTime: isEn ? '3 min' : '3 phút',
      publishedAt: new Date().toISOString().slice(0, 10),
    };
    commitDraftUpdate(
      (prev) => ({ ...prev, articles: [item, ...prev.articles] }),
      'add_article',
      item.title,
      true
    );
    setNewArticleTitle('');
    setNewArticleCat('');
    setNewArticleSummary('');
    notify(isEn ? 'Article added to library!' : 'Đã thêm bài viết mới vào thư viện!');
  };

  const handleAddVideo = (e: FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeExternalHttpsUrl(newVideoUrl);
    if (!newVideoTitle.trim() || !safeUrl) {
      notify(
        isEn
          ? 'Please enter a video title and valid https:// YouTube URL.'
          : 'Vui lòng nhập tiêu đề video và đường dẫn YouTube hợp lệ (https://...).'
      );
      return;
    }
    const item: DemoVideoItem = {
      id: `vid_u_${Date.now()}`,
      title: newVideoTitle.trim().slice(0, 140),
      channelName: draft.youtubeChannelName,
      youtubeUrl: safeUrl,
      duration: '03:00',
      category: newVideoCat.trim().slice(0, 40) || (isEn ? 'Featured' : 'Nổi bật'),
    };
    commitDraftUpdate(
      (prev) => ({ ...prev, videos: [item, ...prev.videos] }),
      'add_video',
      item.title,
      true
    );
    setNewVideoTitle('');
    setNewVideoUrl('');
    setNewVideoCat('');
    notify(isEn ? 'YouTube video linked!' : 'Đã liên kết video mới vào thư viện!');
  };

  const executeProAction = (action: 'export' | 'apply' | 'cloud') => {
    if (action === 'export') {
      const payload = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          visitorId: visitorSession.visitorId,
          lead: visitorSession.lead || null,
          draft,
        },
        null,
        2
      );
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `demo-draft-${draft.templateId}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify(
        isEn ? 'Draft database JSON exported!' : 'Đã xuất file JSON cấu hình bản thiết kế nháp!'
      );
      return;
    }
    if (action === 'apply') {
      const def = DEMO_TEMPLATE_REGISTRY[draft.templateId];
      onApplyToIntakeForm?.(def.baseStyleId, draft.brandName, draft.accentColor);
      return;
    }
    void syncSandboxSessionToEdge(visitorSession).then(() => {
      setSyncBadge('synced');
      notify(
        isEn
          ? 'Draft & profile synced to Studio Cloud Session!'
          : 'Đã lưu & đồng bộ bản tùy biến lên hệ thống Studio!'
      );
    });
  };

  const triggerProFeature = (action: 'export' | 'apply' | 'cloud', reason: string) => {
    if (isRegistered || isStudioAdmin) {
      executeProAction(action);
      return;
    }
    setPendingProAction(action);
    setProGateReason(reason);
    setIsProGateOpen(true);
  };

  const handleSubmitLeadRegistration = (e: FormEvent) => {
    e.preventDefault();
    setLeadError(null);

    if (leadName.trim().length < 2) {
      setLeadError(isEn ? 'Please enter your full name.' : 'Vui lòng nhập họ tên của bạn.');
      return;
    }

    const emailTrim = leadEmail.trim();
    if (emailTrim && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      setLeadError(isEn ? 'Please enter a valid email address.' : 'Địa chỉ email chưa đúng định dạng.');
      return;
    }

    const hasContactChannel = Boolean(
      emailTrim || leadZalo.trim() || leadMessenger.trim() || leadPhone.trim()
    );
    if (!hasContactChannel) {
      setLeadError(
        isEn
          ? 'Please provide at least one contact method (Email, Zalo, Messenger, or Phone).'
          : 'Vui lòng nhập ít nhất 1 kênh liên hệ hợp lệ (Email, Zalo, Messenger hoặc SĐT).'
      );
      return;
    }

    const updated = registerSandboxLead(visitorSession, draft, {
      fullName: leadName.trim(),
      email: emailTrim || undefined,
      zalo: leadZalo.trim() || undefined,
      messenger: leadMessenger.trim() || undefined,
      phone: leadPhone.trim() || undefined,
      brandGoal: draft.brandName,
    });
    setVisitorSession(updated);
    setSyncBadge('synced');
    setIsProGateOpen(false);
    notify(
      isEn
        ? `Welcome ${leadName.trim()}! Pro Sandbox unlocked & draft saved.`
        : `Chào ${leadName.trim()}! Đã mở khóa tính năng nâng cao & lưu bản nháp thành công.`
    );

    if (pendingProAction) {
      const act = pendingProAction;
      setPendingProAction(null);
      window.setTimeout(() => executeProAction(act), 150);
    }
  };

  const handleQuickCallbackSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!quickCallbackName.trim() || !quickCallbackContact.trim()) return;
    setQuickCallbackSent(true);
    const updated = registerSandboxLead(visitorSession, draft, {
      fullName: quickCallbackName.trim(),
      zalo: quickCallbackContact.trim(),
      phone: quickCallbackContact.trim(),
      brandGoal: `${draft.brandName} (Quick Contact Demo)`,
    });
    setVisitorSession(updated);
    setQuickCallbackName('');
    setQuickCallbackContact('');
    notify(
      isEn
        ? 'Quick contact request logged in sandbox session!'
        : 'Đã ghi nhận yêu cầu liên hệ nhanh vào phiên trải nghiệm!'
    );
    window.setTimeout(() => setQuickCallbackSent(false), 4000);
  };

  const editHighlightClass = (mod: EditableModuleKey) =>
    mode === 'edit'
      ? `relative cursor-pointer transition-all ring-1 ${
          activeContextModule === mod
            ? 'ring-2 ring-[#C8102E] ring-offset-2'
            : 'ring-dashed ring-[#0B192C]/35 hover:ring-[#C8102E]'
        }`
      : '';

  const renderEditActionBadge = (mod: EditableModuleKey, labelVi: string, labelEn: string) => {
    if (mode !== 'edit') return null;
    return (
      <button
        type="button"
        onClick={(e) => handleOpenContextEditor(mod, e)}
        className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-md bg-[#0B192C] px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm hover:bg-[#C8102E] transition-colors whitespace-nowrap"
      >
        <Edit3 className="h-3 w-3" aria-hidden="true" />
        <span>{isEn ? `Edit ${labelEn}` : `Sửa ${labelVi}`}</span>
      </button>
    );
  };

  const handbook = DEMO_SANDBOX_HANDBOOK[lang];

  return (
    <div className={`relative min-h-screen pb-24 transition-colors ${palette.pageBg} ${palette.pageText}`}>
      {/* Edit Mode Subtle Contextual Banner */}
      {mode === 'edit' && (
        <div className="border-b border-[#C8102E]/25 bg-[#0B192C] px-4 py-2.5 text-xs text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2">
              <Edit3 className="h-3.5 w-3.5 text-[#C8102E] shrink-0" aria-hidden="true" />
              <span>
                <strong>{isEn ? 'Direct Visual Edit Mode:' : 'Chế độ Chỉnh sửa Trực diện:'}</strong>{' '}
                {isEn
                  ? 'Click or right-click any section on the page to customize text, articles, YouTube videos, colors, or modules.'
                  : 'Nhấp hoặc bấm chuột phải lên bất kỳ khối nội dung nào trên trang để sửa chữ, bài viết, video YouTube, màu sắc hoặc ẩn/hiện module.'}
              </span>
            </p>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                {draft.editCount} {isEn ? 'edits saved' : 'chỉnh sửa đã lưu'}
              </span>
              <button
                type="button"
                onClick={() =>
                  triggerProFeature(
                    'cloud',
                    isEn
                      ? 'Sync your customized draft to the cloud and unlock advanced sharing.'
                      : 'Lưu bản nháp lên máy chủ để không mất dữ liệu và nhận link chia sẻ riêng.'
                  )
                }
                className="inline-flex items-center gap-1 rounded-md bg-[#C8102E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap"
              >
                <Save className="h-3 w-3" aria-hidden="true" />
                <span>{isEn ? 'Save to Cloud' : 'Lưu bản nháp Cloud'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. CLEAN 3-ZONE DEMO HEADER */}
      <header className={`border-b ${palette.border} ${palette.headerBg}`}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-4 sm:px-6">
          <span className="font-display text-base font-extrabold tracking-tight whitespace-nowrap shrink-0">
            {draft.brandName}
          </span>

          {!compact && (
            <nav className="hidden md:flex items-center gap-6 text-xs font-medium opacity-85">
              {draft.modules.services && (
                <a href="#demo-services" className="hover:opacity-100 whitespace-nowrap shrink-0">
                  {isEn ? 'Services' : 'Dịch vụ'}
                </a>
              )}
              {draft.modules.articles && (
                <a href="#demo-articles" className="hover:opacity-100 whitespace-nowrap shrink-0">
                  {isEn ? 'Articles' : 'Bài viết'}
                </a>
              )}
              {draft.modules.videos && (
                <a href="#demo-videos" className="hover:opacity-100 whitespace-nowrap shrink-0">
                  {isEn ? 'Videos' : 'Video YouTube'}
                </a>
              )}
              {draft.modules.quickContact && (
                <a href="#demo-contact" className="hover:opacity-100 whitespace-nowrap shrink-0">
                  {isEn ? 'Contact' : 'Liên hệ'}
                </a>
              )}
            </nav>
          )}

          <a
            href="#demo-contact"
            className="rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
            style={{ backgroundColor: draft.accentColor }}
          >
            {draft.primaryCtaLabel}
          </a>
        </div>
      </header>

      {/* MAIN INTERACTIVE DEMO PAGE BODY */}
      <div className={compact ? 'px-4 py-6 space-y-8' : 'mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-12'}>
        {/* 2. HERO SECTION */}
        {draft.modules.hero && (
          <section
            onContextMenu={(e) => mode === 'edit' && handleOpenContextEditor('hero', e)}
            onClick={(e) => mode === 'edit' && handleOpenContextEditor('hero', e)}
            className={`rounded-2xl border ${palette.border} ${palette.heroBg} ${palette.heroText} p-6 sm:p-10 ${editHighlightClass('hero')}`}
          >
            {renderEditActionBadge('hero', 'Khối Hero', 'Hero')}
            <div className="max-w-3xl space-y-4">
              <p className="text-xs font-semibold opacity-80">
                {draft.industryTag} · {draft.tagline}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold leading-tight text-balance">
                {draft.heroTitle}
              </h1>
              <p className={`text-sm sm:text-base leading-relaxed ${palette.heroSubText}`}>
                {draft.heroSubtitle}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="#demo-contact"
                  onClick={(e) => mode === 'edit' && e.preventDefault()}
                  className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs sm:text-sm font-bold text-white transition-opacity hover:opacity-90 whitespace-nowrap"
                  style={{ backgroundColor: draft.accentColor }}
                >
                  <span>{draft.primaryCtaLabel}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="#demo-services"
                  onClick={(e) => mode === 'edit' && e.preventDefault()}
                  className={`inline-flex items-center gap-2 rounded-lg border px-5 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                    draft.themeMode === 'light'
                      ? 'border-slate-300 text-[#0B192C] hover:border-[#0B192C]'
                      : 'border-white/25 text-white hover:border-white'
                  }`}
                >
                  <span>{draft.secondaryCtaLabel}</span>
                </a>
              </div>
            </div>
          </section>
        )}

        {/* 3. QUANTITATIVE PROOF METRICS STRIP */}
        {draft.modules.metrics && (
          <section
            onContextMenu={(e) => mode === 'edit' && handleOpenContextEditor('metrics', e)}
            onClick={(e) => mode === 'edit' && handleOpenContextEditor('metrics', e)}
            className={`grid grid-cols-1 divide-y sm:grid-cols-3 sm:divide-y-0 sm:divide-x rounded-xl border ${palette.border} ${palette.surfaceBg} ${
              draft.themeMode === 'dark' ? 'divide-slate-800' : 'divide-slate-200'
            } ${editHighlightClass('metrics')}`}
          >
            {renderEditActionBadge('metrics', 'Chỉ số', 'Metrics')}
            {draft.metrics.map((metric) => (
              <div key={metric.id} className="p-5 sm:p-6">
                <p
                  className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums"
                  style={{
                    color:
                      draft.themeMode === 'dark' && draft.accentColor === '#0B192C'
                        ? '#38BDF8'
                        : draft.accentColor,
                  }}
                >
                  {metric.value}
                </p>
                <p className={`mt-1 text-xs font-medium ${palette.mutedText}`}>{metric.label}</p>
              </div>
            ))}
          </section>
        )}

        {/* 4. SERVICES / PRODUCTS SHOWCASE */}
        {draft.modules.services && (
          <section
            id="demo-services"
            onContextMenu={(e) => mode === 'edit' && handleOpenContextEditor('services', e)}
            onClick={(e) => mode === 'edit' && handleOpenContextEditor('services', e)}
            className={`space-y-5 rounded-xl p-1 ${editHighlightClass('services')}`}
          >
            {renderEditActionBadge('services', 'Dịch vụ', 'Services')}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold">
                  {isEn ? 'Featured Services & Offerings' : 'Dịch vụ & Gói giải pháp Nổi bật'}
                </h2>
                <p className={`mt-1 text-xs sm:text-sm ${palette.mutedText}`}>
                  {isEn
                    ? 'Transparent pricing structure built to convert visitors into qualified inquiries.'
                    : 'Cấu trúc trình bày minh bạch giúp khách hàng dễ chọn gói và đặt lịch ngay.'}
                </p>
              </div>
            </div>

            <div className={`grid grid-cols-1 gap-5 ${compact ? '' : 'md:grid-cols-3'}`}>
              {draft.services.map((srv) => (
                <div
                  key={srv.id}
                  className={`flex flex-col justify-between rounded-xl border ${palette.border} ${palette.surfaceBg} p-5 space-y-4`}
                >
                  <div>
                    <p className={`text-[11px] font-semibold ${palette.mutedText}`}>
                      {srv.category} · {srv.highlight}
                    </p>
                    <h3 className="mt-1.5 font-display text-base font-bold">{srv.name}</h3>
                    <p className={`mt-2 text-xs leading-relaxed ${palette.mutedText}`}>
                      {srv.description}
                    </p>
                  </div>
                  <div className={`flex items-center justify-between gap-2 border-t pt-3.5 ${palette.border}`}>
                    <span className="font-mono text-sm font-extrabold tabular-nums">
                      {srv.priceLabel}
                    </span>
                    <a
                      href="#demo-contact"
                      onClick={(e) => mode === 'edit' && e.preventDefault()}
                      className="text-xs font-semibold underline-offset-4 hover:underline"
                      style={{
                        color:
                          draft.themeMode === 'dark' && draft.accentColor === '#0B192C'
                            ? '#38BDF8'
                            : draft.accentColor,
                      }}
                    >
                      {isEn ? 'Inquire →' : 'Chọn gói →'}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. ARTICLE ORGANIZATION LIBRARY (Thư viện tổ chức bài viết) */}
        {draft.modules.articles && (
          <section
            id="demo-articles"
            onContextMenu={(e) => mode === 'edit' && handleOpenContextEditor('articles', e)}
            className={`rounded-xl border ${palette.border} ${palette.surfaceBg} p-5 sm:p-7 space-y-5 ${editHighlightClass('articles')}`}
          >
            {renderEditActionBadge('articles', 'Thư viện Bài viết', 'Articles')}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold">
                  {isEn ? 'Editorial & Knowledge Library' : 'Thư viện Tổ chức Bài viết & Cẩm nang'}
                </h2>
                <p className={`mt-1 text-xs ${palette.mutedText}`}>
                  {isEn
                    ? `${draft.articles.length} structured articles organized by category with instant search.`
                    : `${draft.articles.length} bài viết phân loại theo chuyên mục, tối ưu SEO và tìm kiếm tức thì.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-52">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-45"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={articleSearch}
                    onChange={(e) => setArticleSearch(e.target.value)}
                    placeholder={isEn ? 'Search articles...' : 'Tìm bài viết...'}
                    className={`w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs focus:outline-none ${palette.inputBg}`}
                  />
                </div>
                {mode === 'edit' && (
                  <button
                    type="button"
                    onClick={() => handleOpenContextEditor('articles')}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Add Article' : 'Thêm bài'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              {articleCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setArticleCategory(cat)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    articleCategory === cat
                      ? 'text-white'
                      : `${palette.surfaceAltBg} ${palette.mutedText} hover:opacity-100`
                  }`}
                  style={articleCategory === cat ? { backgroundColor: draft.accentColor } : undefined}
                >
                  {cat === 'all' ? (isEn ? 'All Topics' : 'Tất cả chuyên mục') : cat}
                </button>
              ))}
            </div>

            {/* Articles List */}
            {filteredArticles.length === 0 ? (
              <p className={`py-6 text-center text-xs ${palette.mutedText}`}>
                {isEn ? 'No articles match your search.' : 'Chưa có bài viết phù hợp với từ khóa.'}
              </p>
            ) : (
              <div className={`grid grid-cols-1 gap-4 ${compact ? '' : 'md:grid-cols-2 lg:grid-cols-3'}`}>
                {filteredArticles.map((article) => (
                  <article
                    key={article.id}
                    className={`flex flex-col justify-between rounded-xl border ${palette.border} ${palette.surfaceAltBg} p-4 space-y-3`}
                  >
                    <div>
                      <p className={`text-[11px] font-medium ${palette.mutedText}`}>
                        {article.category} · {article.readTime} ·{' '}
                        <span className="font-mono tabular-nums">{article.publishedAt}</span>
                      </p>
                      <h3 className="mt-1.5 font-display text-sm font-bold leading-snug">
                        {article.title}
                      </h3>
                      <p className={`mt-1.5 text-xs leading-relaxed ${palette.mutedText}`}>
                        {article.summary}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <button
                        type="button"
                        onClick={() => setReadingArticle(article)}
                        className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                        style={{
                          color:
                            draft.themeMode === 'dark' && draft.accentColor === '#0B192C'
                              ? '#38BDF8'
                              : draft.accentColor,
                        }}
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? 'Read Article' : 'Đọc chi tiết'}</span>
                      </button>
                      {mode === 'edit' && (
                        <button
                          type="button"
                          onClick={() =>
                            commitDraftUpdate(
                              (prev) => ({
                                ...prev,
                                articles: prev.articles.filter((a) => a.id !== article.id),
                              }),
                              'edit_object',
                              `Deleted article ${article.title}`,
                              true
                            )
                          }
                          aria-label={isEn ? 'Remove article' : 'Xóa bài viết'}
                          className="text-slate-400 hover:text-[#C8102E]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 6. YOUTUBE & VIDEO LIBRARY (Thư viện Video liên kết kênh YouTube) */}
        {draft.modules.videos && (
          <section
            id="demo-videos"
            onContextMenu={(e) => mode === 'edit' && handleOpenContextEditor('videos', e)}
            className={`rounded-xl border ${palette.border} ${palette.surfaceBg} p-5 sm:p-7 space-y-5 ${editHighlightClass('videos')}`}
          >
            {renderEditActionBadge('videos', 'Thư viện Video', 'Videos')}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold">
                  {isEn ? 'YouTube Channel & Video Library' : 'Thư viện Video liên kết Kênh YouTube'}
                </h2>
                <p className={`mt-1 text-xs ${palette.mutedText}`}>
                  {isEn ? 'Synced channel:' : 'Kênh liên kết:'}{' '}
                  <strong className="font-semibold">{draft.youtubeChannelName}</strong> ·{' '}
                  <span className="font-mono tabular-nums">{draft.videos.length}</span> videos
                </p>
              </div>
              <div className="flex items-center gap-2">
                {sanitizeExternalHttpsUrl(draft.youtubeChannelUrl) && (
                  <a
                    href={sanitizeExternalHttpsUrl(draft.youtubeChannelUrl) || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap"
                  >
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Visit YouTube Channel' : 'Mở kênh YouTube'}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            <div className={`grid grid-cols-1 gap-4 ${compact ? '' : 'md:grid-cols-2'}`}>
              {draft.videos.map((vid) => {
                const ytId = extractYoutubeVideoId(vid.youtubeUrl);
                return (
                  <div
                    key={vid.id}
                    className={`rounded-xl border ${palette.border} ${palette.surfaceAltBg} p-4 flex flex-col justify-between gap-3`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => setPlayingVideo(vid)}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#0B192C] text-white hover:bg-[#C8102E] transition-colors"
                        aria-label={isEn ? `Play ${vid.title}` : `Xem video ${vid.title}`}
                      >
                        <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={`text-[11px] font-medium ${palette.mutedText}`}>
                          {vid.category} · {vid.channelName} ·{' '}
                          <span className="font-mono tabular-nums">{vid.duration}</span>
                        </p>
                        <h3 className="mt-1 font-display text-sm font-bold leading-snug">
                          {vid.title}
                        </h3>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                      <button
                        type="button"
                        onClick={() => setPlayingVideo(vid)}
                        className="font-semibold hover:underline"
                        style={{
                          color:
                            draft.themeMode === 'dark' && draft.accentColor === '#0B192C'
                              ? '#38BDF8'
                              : draft.accentColor,
                        }}
                      >
                        {ytId
                          ? isEn
                            ? 'Watch Embedded Preview →'
                            : 'Xem phát trực tiếp →'
                          : isEn
                            ? 'Open Video Link →'
                            : 'Mở đường dẫn Video →'}
                      </button>
                      {mode === 'edit' && (
                        <button
                          type="button"
                          onClick={() =>
                            commitDraftUpdate(
                              (prev) => ({
                                ...prev,
                                videos: prev.videos.filter((v) => v.id !== vid.id),
                              }),
                              'edit_object',
                              `Deleted video ${vid.title}`,
                              true
                            )
                          }
                          aria-label={isEn ? 'Remove video' : 'Xóa video'}
                          className="text-slate-400 hover:text-[#C8102E]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 7. SOCIAL CHANNELS + QUICK CONTACT SECTION */}
        {(draft.modules.social || draft.modules.quickContact) && (
          <section
            id="demo-contact"
            className={`grid grid-cols-1 gap-6 ${compact ? '' : 'lg:grid-cols-12'} items-stretch`}
          >
            {draft.modules.social && (
              <div
                onContextMenu={(e) => mode === 'edit' && handleOpenContextEditor('social', e)}
                onClick={(e) => mode === 'edit' && handleOpenContextEditor('social', e)}
                className={`${compact ? '' : 'lg:col-span-5'} rounded-xl border ${palette.border} ${palette.surfaceBg} p-5 sm:p-6 flex flex-col justify-between space-y-5 ${editHighlightClass('social')}`}
              >
                {renderEditActionBadge('social', 'Mạng xã hội', 'Social')}
                <div>
                  <h2 className="font-display text-lg font-extrabold">
                    {isEn ? 'Connected Social Channels' : 'Module Mạng Xã Hội Liên Kết'}
                  </h2>
                  <p className={`mt-1 text-xs ${palette.mutedText}`}>
                    {isEn
                      ? 'Direct verified links to your active community and customer care channels.'
                      : 'Kết nối đồng bộ khách truy cập tới hệ sinh thái Zalo, Facebook, YouTube và TikTok.'}
                  </p>
                  <div className="mt-4 divide-y divide-slate-200/20">
                    {draft.socialLinks
                      .filter((s) => s.enabled)
                      .map((soc) => {
                        const safeHref = sanitizeExternalHttpsUrl(soc.url) || '#';
                        return (
                          <a
                            key={soc.id}
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              if (mode === 'edit') {
                                e.preventDefault();
                                return;
                              }
                              setVisitorSession((prev) => {
                                const updated = recordSandboxInteraction(
                                  prev,
                                  draft,
                                  'click_contact',
                                  `Clicked ${soc.platform}: ${soc.label}`,
                                  false
                                );
                                scheduleEdgeSync(updated);
                                return updated;
                              });
                            }}
                            className="flex items-center justify-between gap-2 py-2.5 text-xs font-semibold hover:opacity-80"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Globe className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                              <span>{soc.label}</span>
                            </span>
                            <ExternalLink className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                          </a>
                        );
                      })}
                  </div>
                </div>
                <p className={`text-[11px] ${palette.mutedText}`}>{draft.contactAddress}</p>
              </div>
            )}

            {draft.modules.quickContact && (
              <div
                onContextMenu={(e) => mode === 'edit' && handleOpenContextEditor('quickContact', e)}
                className={`${compact ? '' : 'lg:col-span-7'} rounded-xl border ${palette.border} ${palette.surfaceBg} p-5 sm:p-6 space-y-4 ${editHighlightClass('quickContact')}`}
              >
                {renderEditActionBadge('quickContact', 'Liên hệ nhanh', 'Quick Contact')}
                <div>
                  <h2 className="font-display text-lg font-extrabold">
                    {isEn ? 'Quick Contact & Instant Callback' : 'Liên hệ Nhanh & Nhận Tư vấn Ngay'}
                  </h2>
                  <p className={`mt-1 text-xs ${palette.mutedText}`}>
                    {draft.contactPhone} · {draft.contactEmail}
                  </p>
                </div>

                {/* 1-Tap Direct Action Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  {sanitizeExternalHttpsUrl(draft.contactZalo) && (
                    <a
                      href={sanitizeExternalHttpsUrl(draft.contactZalo) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0068FF] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Zalo</span>
                    </a>
                  )}
                  {sanitizeExternalHttpsUrl(draft.contactMessenger) && (
                    <a
                      href={sanitizeExternalHttpsUrl(draft.contactMessenger) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1877F2] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Messenger</span>
                    </a>
                  )}
                  <a
                    href={`tel:${draft.contactPhone.replace(/[^0-9+]/g, '')}`}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
                      draft.themeMode === 'dark'
                        ? 'border-slate-700 text-slate-100'
                        : 'border-slate-300 text-[#0B192C]'
                    }`}
                  >
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{draft.contactPhone}</span>
                  </a>
                </div>

                {/* Instant Callback Micro-Form */}
                <form
                  onSubmit={handleQuickCallbackSubmit}
                  className={`grid grid-cols-1 gap-2.5 border-t pt-4 sm:grid-cols-3 ${palette.border}`}
                >
                  <input
                    type="text"
                    value={quickCallbackName}
                    onChange={(e) => setQuickCallbackName(e.target.value)}
                    placeholder={isEn ? 'Your Name' : 'Họ tên của bạn'}
                    className={`rounded-lg border px-3 py-2 text-xs focus:outline-none ${palette.inputBg}`}
                  />
                  <input
                    type="text"
                    value={quickCallbackContact}
                    onChange={(e) => setQuickCallbackContact(e.target.value)}
                    placeholder={isEn ? 'Phone / Zalo / Email' : 'SĐT / Zalo / Email'}
                    className={`rounded-lg border px-3 py-2 text-xs focus:outline-none ${palette.inputBg}`}
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 whitespace-nowrap"
                    style={{ backgroundColor: draft.accentColor }}
                  >
                    {quickCallbackSent ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? 'Sent!' : 'Đã gửi!'}</span>
                      </>
                    ) : (
                      <span>{isEn ? 'Request Callback' : 'Gửi yêu cầu gọi lại'}</span>
                    )}
                  </button>
                </form>
              </div>
            )}
          </section>
        )}
      </div>

      {/* ===================================================================== */}
      {/* FLOATING BOTTOM-LEFT MODE SWITCHER DOCK (Xem trang / Edit / Admin...) */}
      {/* ===================================================================== */}
      <div
        role="toolbar"
        aria-label={isEn ? 'Demo Sandbox Controls' : 'Thanh điều khiển Web Mẫu'}
        className="no-print fixed bottom-4 left-4 z-40 max-w-[calc(100vw-2rem)]"
      >
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0B192C] p-1.5 text-xs text-white shadow-2xl">
          {/* Primary 3 Mode Switches: Xem trang | Edit | Trang Admin */}
          <button
            type="button"
            onClick={() => {
              setMode('view');
              setActiveContextModule(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'view'
                ? 'bg-white text-[#0B192C]'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'View' : 'Xem trang'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'edit'
                ? 'bg-[#C8102E] text-white'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Edit' : 'Chỉnh sửa'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode((prev) => (prev === 'admin' ? 'view' : 'admin'));
              setVisitorSession((prev) => {
                const updated = recordSandboxInteraction(
                  prev,
                  draft,
                  'open_admin_sandbox',
                  'Opened Draft Admin Drawer',
                  false
                );
                scheduleEdgeSync(updated);
                return updated;
              });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'admin'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Draft Admin' : 'Trang Admin'}</span>
          </button>

          <span className="hidden sm:inline h-5 w-px bg-white/15 mx-0.5" aria-hidden="true" />

          {/* 3-Mode Theme Switcher (Light / Dark / Brand) */}
          <div className="inline-flex items-center rounded-lg bg-white/10 p-0.5">
            {(
              [
                { id: 'light', icon: Sun, titleVi: 'Sáng', titleEn: 'Light' },
                { id: 'dark', icon: Moon, titleVi: 'Tối', titleEn: 'Dark' },
                { id: 'brand', icon: Palette, titleVi: 'Thương hiệu', titleEn: 'Brand' },
              ] as const
            ).map((th) => {
              const Icon = th.icon;
              const active = draft.themeMode === th.id;
              return (
                <button
                  key={th.id}
                  type="button"
                  title={isEn ? th.titleEn : th.titleVi}
                  aria-label={isEn ? th.titleEn : th.titleVi}
                  onClick={() => handleSwitchTheme(th.id)}
                  className={`rounded-md p-1.5 transition-colors ${
                    active ? 'bg-white text-[#0B192C]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          {/* 1-Click Mock Data Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsMockMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-2 font-semibold text-amber-300 hover:bg-white/20 whitespace-nowrap shrink-0"
            >
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isEn ? 'Mock Data' : 'Kích Mock Data'}</span>
            </button>

            {isMockMenuOpen && (
              <div className="absolute bottom-12 left-0 w-72 rounded-xl border border-slate-200 bg-white p-3 text-[#0B192C] shadow-2xl space-y-2">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="font-display text-xs font-extrabold">
                    {isEn ? '1-Click Mock Data Packs' : 'Bộ Kích Mock Data Chạy Thử'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsMockMenuOpen(false)}
                    className="text-slate-400 hover:text-[#0B192C]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {DEMO_MOCK_PACKS.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => handleApplyMockPack(pack.id)}
                    className="block w-full rounded-lg border border-slate-200 bg-[#F8FAFC] p-2.5 text-left hover:border-[#C8102E] transition-colors"
                  >
                    <p className="font-semibold text-[#0B192C]">{pack.name[lang]}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{pack.description[lang]}</p>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    handleResetTemplateDraft();
                    setIsMockMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>{isEn ? 'Reset Default Template' : 'Khôi phục mẫu gốc'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Interactive Handbook Button */}
          <button
            type="button"
            onClick={() => {
              setIsHandbookOpen(true);
              setVisitorSession((prev) => {
                const updated = recordSandboxInteraction(
                  prev,
                  draft,
                  'open_guide',
                  'Opened Sandbox Handbook',
                  false
                );
                scheduleEdgeSync(updated);
                return updated;
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-2 font-semibold text-slate-100 hover:bg-white/20 whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">{isEn ? 'Guide' : 'Cẩm nang'}</span>
          </button>

          {/* Unlock / Registered Indicator */}
          <button
            type="button"
            onClick={() =>
              isRegistered
                ? triggerProFeature('cloud', '')
                : triggerProFeature(
                    'cloud',
                    isEn
                      ? 'Register your name & email/Zalo to save your draft permanently and unlock JSON export & Studio handoff.'
                      : 'Đăng ký nhanh Tên + Email/Zalo để lưu bản thiết kế nháp vĩnh viễn và mở khóa xuất cấu hình nâng cao.'
                  )
            }
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold whitespace-nowrap shrink-0 ${
              isRegistered
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-[#C8102E] text-white hover:bg-[#A50D26]'
            }`}
          >
            {isRegistered ? (
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden lg:inline">
              {isRegistered
                ? isEn
                  ? 'Pro Unlocked'
                  : 'Đã lưu tài khoản'
                : isEn
                  ? 'Unlock Pro'
                  : 'Mở khóa Pro'}
            </span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* CONTEXTUAL DIRECT-EDIT INSPECTOR DRAWER (Menu ngữ cảnh chỉnh sửa)     */}
      {/* ===================================================================== */}
      {mode === 'edit' && activeContextModule && (
        <aside
          aria-label={isEn ? 'Contextual Object Editor' : 'Menu ngữ cảnh chỉnh sửa đối tượng'}
          className="no-print fixed right-4 top-20 bottom-20 z-40 w-[min(92vw,380px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-[#0B192C] shadow-2xl space-y-4 text-xs"
        >
          <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <p className="font-mono text-[11px] font-bold text-[#C8102E]">
                {isEn ? 'CONTEXTUAL EDITOR' : 'MENU NGỮ CẢNH CHỈNH SỬA'}
              </p>
              <h3 className="mt-0.5 font-display text-sm font-extrabold text-[#0B192C]">
                {activeContextModule === 'hero'
                  ? isEn
                    ? 'Hero Banner & Brand Identity'
                    : 'Khối Hero & Nhận diện Thương hiệu'
                  : activeContextModule === 'metrics'
                    ? isEn
                      ? 'Trust & Proof Metrics'
                      : 'Chỉ số Chứng thực & Niềm tin'
                    : activeContextModule === 'services'
                      ? isEn
                        ? 'Services & Pricing Cards'
                        : 'Dịch vụ & Bảng giá'
                      : activeContextModule === 'articles'
                        ? isEn
                          ? 'Article Library Manager'
                          : 'Quản lý Thư viện Bài viết'
                        : activeContextModule === 'videos'
                          ? isEn
                            ? 'YouTube & Video Library'
                            : 'Thư viện Video & Kênh YouTube'
                          : activeContextModule === 'social'
                            ? isEn
                              ? 'Social Channels'
                              : 'Module Mạng Xã Hội'
                            : isEn
                              ? 'Quick Contact Settings'
                              : 'Cấu hình Liên hệ Nhanh'}
              </h3>
              {contextHintPos && (
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {isEn ? 'Auto-saved to local session draft' : 'Tự động lưu vào cơ sở dữ liệu nháp'}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActiveContextModule(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Module Visibility Toggle */}
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2">
            <span className="font-semibold text-[#0B192C]">
              {isEn ? 'Show this module on page' : 'Hiển thị module này trên trang'}
            </span>
            <input
              type="checkbox"
              checked={draft.modules[activeContextModule]}
              onChange={(e) =>
                commitDraftUpdate(
                  (prev) => ({
                    ...prev,
                    modules: { ...prev.modules, [activeContextModule]: e.target.checked },
                  }),
                  'toggle_module',
                  `${activeContextModule} -> ${e.target.checked ? 'on' : 'off'}`,
                  true
                )
              }
              className="h-4 w-4 accent-[#C8102E]"
            />
          </div>

          {/* HERO EDITOR */}
          {activeContextModule === 'hero' && (
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {isEn ? 'Brand Name' : 'Tên Thương hiệu'}
                </label>
                <input
                  type="text"
                  value={draft.brandName}
                  onChange={(e) =>
                    commitDraftUpdate(
                      (prev) => ({ ...prev, brandName: e.target.value }),
                      'edit_object',
                      `Brand -> ${e.target.value}`,
                      true
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {isEn ? 'Hero Headline' : 'Tiêu đề Chính (Hero)'}
                </label>
                <textarea
                  rows={3}
                  value={draft.heroTitle}
                  onChange={(e) =>
                    commitDraftUpdate(
                      (prev) => ({ ...prev, heroTitle: e.target.value }),
                      'edit_object',
                      'Updated Hero Headline',
                      true
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {isEn ? 'Subheadline' : 'Mô tả ngắn'}
                </label>
                <textarea
                  rows={3}
                  value={draft.heroSubtitle}
                  onChange={(e) =>
                    commitDraftUpdate(
                      (prev) => ({ ...prev, heroSubtitle: e.target.value }),
                      'edit_object',
                      'Updated Hero Subtitle',
                      true
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {isEn ? 'Primary CTA Button' : 'Nhãn nút Kêu gọi Hành động (CTA)'}
                </label>
                <input
                  type="text"
                  value={draft.primaryCtaLabel}
                  onChange={(e) =>
                    commitDraftUpdate(
                      (prev) => ({ ...prev, primaryCtaLabel: e.target.value }),
                      'edit_object',
                      `CTA -> ${e.target.value}`,
                      true
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  {isEn ? 'Accent Color' : 'Màu Nhấn Thương hiệu'}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        commitDraftUpdate(
                          (prev) => ({ ...prev, accentColor: hex }),
                          'edit_object',
                          `Accent -> ${hex}`,
                          true
                        )
                      }
                      aria-label={hex}
                      className={`h-7 w-7 rounded-full border-2 transition-transform ${
                        draft.accentColor === hex
                          ? 'border-[#0B192C] scale-110'
                          : 'border-white shadow-sm'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* METRICS EDITOR */}
          {activeContextModule === 'metrics' && (
            <div className="space-y-3">
              {draft.metrics.map((m, idx) => (
                <div key={m.id} className="rounded-lg border border-slate-200 p-3 space-y-2">
                  <p className="font-mono text-[11px] font-bold text-slate-500">
                    Metric #{idx + 1}
                  </p>
                  <input
                    type="text"
                    value={m.value}
                    onChange={(e) =>
                      commitDraftUpdate(
                        (prev) => ({
                          ...prev,
                          metrics: prev.metrics.map((item) =>
                            item.id === m.id ? { ...item, value: e.target.value } : item
                          ),
                        }),
                        'edit_object',
                        `Metric ${idx + 1} value`,
                        true
                      )
                    }
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={m.label}
                    onChange={(e) =>
                      commitDraftUpdate(
                        (prev) => ({
                          ...prev,
                          metrics: prev.metrics.map((item) =>
                            item.id === m.id ? { ...item, label: e.target.value } : item
                          ),
                        }),
                        'edit_object',
                        `Metric ${idx + 1} label`,
                        true
                      )
                    }
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          )}

          {/* SERVICES EDITOR */}
          {activeContextModule === 'services' && (
            <div className="space-y-3">
              {draft.services.map((srv, idx) => (
                <div key={srv.id} className="rounded-lg border border-slate-200 p-3 space-y-2">
                  <p className="font-mono text-[11px] font-bold text-slate-500">
                    {isEn ? `Service #${idx + 1}` : `Dịch vụ #${idx + 1}`}
                  </p>
                  <input
                    type="text"
                    value={srv.name}
                    onChange={(e) =>
                      commitDraftUpdate(
                        (prev) => ({
                          ...prev,
                          services: prev.services.map((item) =>
                            item.id === srv.id ? { ...item, name: e.target.value } : item
                          ),
                        }),
                        'edit_object',
                        `Service ${idx + 1} name`,
                        true
                      )
                    }
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={srv.priceLabel}
                    onChange={(e) =>
                      commitDraftUpdate(
                        (prev) => ({
                          ...prev,
                          services: prev.services.map((item) =>
                            item.id === srv.id ? { ...item, priceLabel: e.target.value } : item
                          ),
                        }),
                        'edit_object',
                        `Service ${idx + 1} price`,
                        true
                      )
                    }
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                  <textarea
                    rows={2}
                    value={srv.description}
                    onChange={(e) =>
                      commitDraftUpdate(
                        (prev) => ({
                          ...prev,
                          services: prev.services.map((item) =>
                            item.id === srv.id ? { ...item, description: e.target.value } : item
                          ),
                        }),
                        'edit_object',
                        `Service ${idx + 1} desc`,
                        true
                      )
                    }
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          )}

          {/* ARTICLES EDITOR */}
          {activeContextModule === 'articles' && (
            <form onSubmit={handleAddArticle} className="space-y-3">
              <p className="font-semibold text-[#0B192C]">
                {isEn ? 'Add New Article to Library' : 'Thêm Bài viết Mới vào Thư viện'}
              </p>
              <input
                type="text"
                required
                value={newArticleTitle}
                onChange={(e) => setNewArticleTitle(e.target.value)}
                placeholder={isEn ? 'Article title...' : 'Tiêu đề bài viết mới...'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newArticleCat}
                onChange={(e) => setNewArticleCat(e.target.value)}
                placeholder={isEn ? 'Category (e.g. Case Study)' : 'Chuyên mục (VD: Kinh nghiệm, Khuyến mãi)'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <textarea
                rows={3}
                value={newArticleSummary}
                onChange={(e) => setNewArticleSummary(e.target.value)}
                placeholder={isEn ? 'Short summary...' : 'Tóm tắt ngắn nội dung...'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 font-semibold text-white hover:bg-[#132845]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Publish to Draft Library' : 'Đăng vào Thư viện Nháp'}</span>
              </button>
            </form>
          )}

          {/* VIDEOS EDITOR */}
          {activeContextModule === 'videos' && (
            <div className="space-y-4">
              <div className="space-y-2 border-b border-slate-200 pb-3">
                <label className="block font-semibold text-slate-700">
                  {isEn ? 'Linked YouTube Channel Name' : 'Tên Kênh YouTube liên kết'}
                </label>
                <input
                  type="text"
                  value={draft.youtubeChannelName}
                  onChange={(e) =>
                    commitDraftUpdate(
                      (prev) => ({ ...prev, youtubeChannelName: e.target.value }),
                      'edit_object',
                      'Updated YouTube channel name',
                      true
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <label className="block font-semibold text-slate-700">
                  {isEn ? 'Channel URL (https://...)' : 'Link Kênh YouTube (https://...)'}
                </label>
                <input
                  type="url"
                  value={draft.youtubeChannelUrl}
                  onChange={(e) =>
                    commitDraftUpdate(
                      (prev) => ({ ...prev, youtubeChannelUrl: e.target.value }),
                      'edit_object',
                      'Updated YouTube channel URL',
                      true
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>

              <form onSubmit={handleAddVideo} className="space-y-2.5">
                <p className="font-semibold text-[#0B192C]">
                  {isEn ? 'Add YouTube / Video Link' : 'Thêm Video YouTube / Link mới'}
                </p>
                <input
                  type="text"
                  required
                  value={newVideoTitle}
                  onChange={(e) => setNewVideoTitle(e.target.value)}
                  placeholder={isEn ? 'Video title...' : 'Tiêu đề video...'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="url"
                  required
                  value={newVideoUrl}
                  onChange={(e) => setNewVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
                <input
                  type="text"
                  value={newVideoCat}
                  onChange={(e) => setNewVideoCat(e.target.value)}
                  placeholder={isEn ? 'Category (e.g. Tutorial)' : 'Nhóm video (VD: Hướng dẫn, Review)'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 font-semibold text-white hover:bg-[#A50D26]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Add Video to Library' : 'Gắn Video vào Thư viện'}</span>
                </button>
              </form>
            </div>
          )}

          {/* SOCIAL EDITOR */}
          {activeContextModule === 'social' && (
            <div className="space-y-3">
              {draft.socialLinks.map((soc) => (
                <div key={soc.id} className="rounded-lg border border-slate-200 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold uppercase text-[11px] text-[#0B192C]">
                      {soc.platform}
                    </span>
                    <input
                      type="checkbox"
                      checked={soc.enabled}
                      onChange={(e) =>
                        commitDraftUpdate(
                          (prev) => ({
                            ...prev,
                            socialLinks: prev.socialLinks.map((item) =>
                              item.id === soc.id ? { ...item, enabled: e.target.checked } : item
                            ),
                          }),
                          'edit_object',
                          `Social ${soc.platform} toggle`,
                          true
                        )
                      }
                      className="h-4 w-4 accent-[#C8102E]"
                    />
                  </div>
                  <input
                    type="text"
                    value={soc.label}
                    onChange={(e) =>
                      commitDraftUpdate(
                        (prev) => ({
                          ...prev,
                          socialLinks: prev.socialLinks.map((item) =>
                            item.id === soc.id ? { ...item, label: e.target.value } : item
                          ),
                        }),
                        'edit_object',
                        `Social ${soc.platform} label`,
                        true
                      )
                    }
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="url"
                    value={soc.url}
                    onChange={(e) =>
                      commitDraftUpdate(
                        (prev) => ({
                          ...prev,
                          socialLinks: prev.socialLinks.map((item) =>
                            item.id === soc.id ? { ...item, url: e.target.value } : item
                          ),
                        }),
                        'edit_object',
                        `Social ${soc.platform} url`,
                        true
                      )
                    }
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
              ))}
            </div>
          )}

          {/* QUICK CONTACT EDITOR */}
          {activeContextModule === 'quickContact' && (
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {isEn ? 'Hotline Phone' : 'Số điện thoại Hotline'}
                </label>
                <input
                  type="text"
                  value={draft.contactPhone}
                  onChange={(e) =>
                    commitDraftUpdate(
                      (prev) => ({ ...prev, contactPhone: e.target.value }),
                      'edit_object',
                      'Updated phone',
                      true
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Zalo Link</label>
                <input
                  type="url"
                  value={draft.contactZalo}
                  onChange={(e) =>
                    commitDraftUpdate(
                      (prev) => ({ ...prev, contactZalo: e.target.value }),
                      'edit_object',
                      'Updated Zalo',
                      true
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Messenger Link</label>
                <input
                  type="url"
                  value={draft.contactMessenger}
                  onChange={(e) =>
                    commitDraftUpdate(
                      (prev) => ({ ...prev, contactMessenger: e.target.value }),
                      'edit_object',
                      'Updated Messenger',
                      true
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={draft.contactEmail}
                  onChange={(e) =>
                    commitDraftUpdate(
                      (prev) => ({ ...prev, contactEmail: e.target.value }),
                      'edit_object',
                      'Updated Email',
                      true
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}
        </aside>
      )}

      {/* ===================================================================== */}
      {/* MINI-CMS / DRAFT ADMIN DRAWER (Mode: Trang Admin)                     */}
      {/* ===================================================================== */}
      {mode === 'admin' && (
        <aside
          aria-label={isEn ? 'Draft Database & Mini-CMS Admin' : 'Quản trị Nháp & Mini-CMS'}
          className="no-print fixed right-4 top-20 bottom-20 z-40 w-[min(94vw,430px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-[#0B192C] shadow-2xl space-y-5 text-xs"
        >
          <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <p className="font-mono text-[11px] font-bold text-emerald-700">
                {visitorSession.visitorId} ·{' '}
                {syncBadge === 'synced'
                  ? isEn
                    ? 'EDGE SYNCED'
                    : 'ĐÃ ĐỒNG BỘ SERVER'
                  : isEn
                    ? 'LOCAL DRAFT DB'
                    : 'CSDL NHÁP CỤC BỘ'}
              </p>
              <h3 className="mt-0.5 font-display text-base font-extrabold text-[#0B192C]">
                {isEn ? 'Demo Mini-CMS & Session Draft DB' : 'Quản trị Mini-CMS & CSDL Nháp'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setMode('view')}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Template Switcher inside Mini-CMS (All 8 Extensible Framework Templates) */}
          {onSelectTemplate && (
            <div className="space-y-2">
              <p className="font-semibold text-[#0B192C]">
                {isEn
                  ? `Switch Demo Template (${ALL_DEMO_TEMPLATE_IDS.length} Framework Demos)`
                  : `Chuyển đổi nhanh Mẫu Demo (${ALL_DEMO_TEMPLATE_IDS.length} mẫu trong Framework)`}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {ALL_DEMO_TEMPLATE_IDS.map((tid) => {
                  const def = DEMO_TEMPLATE_REGISTRY[tid];
                  const active = tid === draft.templateId;
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => onSelectTemplate(tid)}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        active
                          ? 'border-[#0B192C] bg-[#0B192C] text-white'
                          : 'border-slate-200 bg-[#F8FAFC] text-[#0B192C] hover:border-[#0B192C]'
                      }`}
                    >
                      <p className="font-semibold truncate">{def.name[lang]}</p>
                      <p className={`text-[10px] truncate ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                        {def.category[lang]}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Module Toggles */}
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <p className="font-semibold text-[#0B192C] flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
              <span>{isEn ? 'Page Modules On / Off' : 'Bật / Tắt từng Module trên trang'}</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { key: 'hero', vi: 'Khối Hero', en: 'Hero Banner' },
                  { key: 'metrics', vi: 'Chỉ số Niềm tin', en: 'Trust Metrics' },
                  { key: 'services', vi: 'Dịch vụ & Giá', en: 'Services' },
                  { key: 'articles', vi: 'Thư viện Bài viết', en: 'Articles' },
                  { key: 'videos', vi: 'Video YouTube', en: 'YouTube Videos' },
                  { key: 'social', vi: 'Mạng xã hội', en: 'Social Links' },
                  { key: 'quickContact', vi: 'Liên hệ nhanh', en: 'Quick Contact' },
                ] as const
              ).map((m) => (
                <label
                  key={m.key}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 cursor-pointer"
                >
                  <span className="truncate font-medium">{isEn ? m.en : m.vi}</span>
                  <input
                    type="checkbox"
                    checked={draft.modules[m.key]}
                    onChange={(e) =>
                      commitDraftUpdate(
                        (prev) => ({
                          ...prev,
                          modules: { ...prev.modules, [m.key]: e.target.checked },
                        }),
                        'toggle_module',
                        `${m.key} -> ${e.target.checked}`,
                        true
                      )
                    }
                    className="h-3.5 w-3.5 accent-[#C8102E]"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Visitor Status & Pro Actions */}
          <div className="space-y-2.5 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between text-[11px] text-slate-600">
              <span>{isEn ? 'Session Edits' : 'Số lần chỉnh sửa'}</span>
              <span className="font-mono font-bold text-[#0B192C] tabular-nums">
                {draft.editCount} · {draft.articles.length} {isEn ? 'art' : 'bài'} ·{' '}
                {draft.videos.length} vid
              </span>
            </div>

            {isRegistered && visitorSession.lead && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-[11px] text-emerald-950">
                <p className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  <span>
                    {isEn ? 'Registered Sandbox Member:' : 'Thành viên đã đăng ký:'}{' '}
                    {visitorSession.lead.fullName}
                  </span>
                </p>
                <p className="mt-1 text-emerald-800">
                  {[
                    visitorSession.lead.email,
                    visitorSession.lead.zalo,
                    visitorSession.lead.phone,
                    visitorSession.lead.messenger,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  triggerProFeature(
                    'apply',
                    isEn
                      ? 'Register your contact info to send this exact customized demo into your Studio Project Brief.'
                      : 'Điền thông tin liên hệ ngắn để chuyển nguyên bản web bạn vừa tùy biến sang Studio báo giá & dựng chạy thật.'
                  )
                }
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2.5 font-bold text-white hover:bg-[#A50D26]"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Send This Custom Design to Studio'
                    : 'Gửi bản tùy biến này sang Studio dựng thật'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  triggerProFeature(
                    'export',
                    isEn
                      ? 'Unlock JSON Draft Export by completing the quick registration form.'
                      : 'Đăng ký nhanh để mở khóa tính năng xuất file JSON cấu hình trang web.'
                  )
                }
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-[#0B192C] hover:border-[#0B192C]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Export Draft Database (JSON)' : 'Xuất CSDL Nháp (JSON)'}</span>
              </button>

              {isStudioAdmin && onOpenStudioAdmin && (
                <button
                  type="button"
                  onClick={onOpenStudioAdmin}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 font-semibold text-white hover:bg-[#132845]"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Open Full Studio Admin CRM' : 'Mở Cổng Quản trị Studio CRM'}</span>
                </button>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* ===================================================================== */}
      {/* ARTICLE READER MODAL                                                  */}
      {/* ===================================================================== */}
      {readingArticle && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setReadingArticle(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-[#0B192C] shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs text-slate-500">
                {readingArticle.category} · {readingArticle.readTime} ·{' '}
                <span className="font-mono tabular-nums">{readingArticle.publishedAt}</span>
              </p>
              <button
                type="button"
                onClick={() => setReadingArticle(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="font-display text-xl font-extrabold text-[#0B192C]">
              {readingArticle.title}
            </h3>
            <p className="text-sm font-medium text-slate-700 leading-relaxed">
              {readingArticle.summary}
            </p>
            <div className="border-t border-slate-200 pt-4 text-sm text-slate-600 leading-relaxed">
              {readingArticle.content}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* YOUTUBE VIDEO PLAYER MODAL (Safe youtube-nocookie.com Embed)          */}
      {/* ===================================================================== */}
      {playingVideo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setPlayingVideo(null)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-700 bg-[#0B192C] text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-[11px] text-slate-300">
                  {playingVideo.channelName} · {playingVideo.category}
                </p>
                <h3 className="font-display text-sm font-bold truncate">{playingVideo.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {extractYoutubeVideoId(playingVideo.youtubeUrl) ? (
              <div className="aspect-video w-full bg-black">
                <iframe
                  title={playingVideo.title}
                  src={`https://www.youtube-nocookie.com/embed/${extractYoutubeVideoId(playingVideo.youtubeUrl)}?rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            ) : (
              <div className="p-8 text-center space-y-3">
                <p className="text-xs text-slate-300">
                  {isEn
                    ? 'External video link configured:'
                    : 'Đường dẫn video bên ngoài đã cấu hình:'}
                </p>
                {sanitizeExternalHttpsUrl(playingVideo.youtubeUrl) && (
                  <a
                    href={sanitizeExternalHttpsUrl(playingVideo.youtubeUrl) || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <span>{isEn ? 'Open Video in New Tab' : 'Mở Video trong Tab mới'}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* INTERACTIVE USER HANDBOOK MODAL (Cẩm nang hướng dẫn cách dùng)        */}
      {/* ===================================================================== */}
      {isHandbookOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setIsHandbookOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-[#0B192C] shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#0B192C]">
                  {handbook.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500">{handbook.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsHandbookOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4">
              {handbook.steps.map((step) => (
                <div key={step.title} className="space-y-1">
                  <h4 className="font-display text-sm font-bold text-[#0B192C]">{step.title}</h4>
                  <p className="text-xs leading-relaxed text-slate-600">{step.desc}</p>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => {
                  setIsHandbookOpen(false);
                  setMode('edit');
                  setActiveContextModule('hero');
                }}
                className="rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-bold text-white hover:bg-[#A50D26]"
              >
                {isEn ? 'Try Edit Mode Now' : 'Bật chế độ Chỉnh sửa ngay'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PROGRESSIVE VALUE-GATED REGISTRATION MODAL                            */}
      {/* ===================================================================== */}
      {isProGateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setIsProGateOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-[#0B192C] shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] font-bold text-[#C8102E]">
                  {isEn ? 'UNLOCK FULL SANDBOX & CLOUD DRAFT' : 'MỞ KHÓA TÍNH NĂNG NÂNG CAO & LƯU NHÁP'}
                </p>
                <h3 className="mt-1 font-display text-lg font-extrabold text-[#0B192C]">
                  {isEn
                    ? 'Save Your Custom Website Draft'
                    : 'Lưu Bản Thiết Kế Nháp Của Riêng Bạn'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsProGateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-slate-600 leading-relaxed">
              {proGateReason ||
                (isEn
                  ? 'Enter your name and at least one contact channel (Email, Zalo, Messenger, or Phone) to preserve your customized draft database and unlock advanced sandbox tools.'
                  : 'Nhập họ tên và ít nhất 1 kênh liên hệ hợp lệ (Email, Zalo, Messenger hoặc SĐT) để lưu vĩnh viễn dữ liệu bạn vừa chỉnh sửa và trải nghiệm sâu hơn.')}
            </p>

            <form onSubmit={handleSubmitLeadRegistration} className="space-y-3">
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">
                  {isEn ? 'Full Name *' : 'Họ và tên *'}
                </label>
                <input
                  type="text"
                  required
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder={isEn ? 'e.g. Minh Nguyen' : 'VD: Nguyễn Minh Anh'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#0B192C] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <Mail className="h-3 w-3 text-slate-400" aria-hidden="true" />
                    <span>Email</span>
                  </label>
                  <input
                    type="email"
                    value={leadEmail}
                    onChange={(e) => setLeadEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#0B192C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <MessageCircle className="h-3 w-3 text-[#0068FF]" aria-hidden="true" />
                    <span>Zalo</span>
                  </label>
                  <input
                    type="text"
                    value={leadZalo}
                    onChange={(e) => setLeadZalo(e.target.value)}
                    placeholder="0909 xxx xxx"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#0B192C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Messenger</label>
                  <input
                    type="text"
                    value={leadMessenger}
                    onChange={(e) => setLeadMessenger(e.target.value)}
                    placeholder="fb.com/username"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#0B192C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {isEn ? 'Phone (Optional)' : 'SĐT liên hệ (Nếu có)'}
                  </label>
                  <input
                    type="tel"
                    value={leadPhone}
                    onChange={(e) => setLeadPhone(e.target.value)}
                    placeholder="09xx xxx xxx"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#0B192C] focus:outline-none"
                  />
                </div>
              </div>

              {leadError && (
                <p role="alert" className="text-xs font-semibold text-[#C8102E]">
                  {leadError}
                </p>
              )}

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#A50D26]"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Save Draft & Unlock Pro Features'
                    : 'Lưu CSDL Nháp & Mở Khóa Nâng Cao'}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Local Sandbox Toast */}
      {sandboxToast && (
        <div
          role="status"
          className="no-print fixed bottom-20 right-4 z-50 max-w-sm rounded-lg bg-[#0B192C] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {sandboxToast}
        </div>
      )}
    </div>
  );
}
