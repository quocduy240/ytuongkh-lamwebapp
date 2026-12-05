import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Command,
  ExternalLink,
  Heart,
  Layers,
  Loader2,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  Palette,
  Phone,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useCorePlatform } from '../../context/CorePlatformContext';
import { ALL_DEMO_TEMPLATE_IDS, DEMO_TEMPLATE_REGISTRY } from '../../data/demoTemplates';
import { requestQuickAiAssist } from '../../services/corePlatformService';
import type { DemoTemplateId, DemoThemeMode } from '../../types/demoSandbox';

export type ActiveHubContextScreen =
  | 'intake'
  | 'commerce'
  | 'cms'
  | 'orders'
  | 'modules'
  | 'sandbox';

interface RetentionUtilityHubProps {
  activeScreen: ActiveHubContextScreen;
  hasMobileBottomBar?: boolean;
  onNavigateCoreTab?: (tab: 'commerce' | 'cms' | 'orders' | 'modules') => void;
  onOpenCoreWorkspace?: (tab?: 'commerce' | 'cms' | 'orders' | 'modules') => void;
  onOpenDemoTemplate?: (templateId: DemoTemplateId) => void;
  onOpenIntakeForm?: () => void;
  onOpenAdminPortal?: () => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'error';
  text: string;
  actions?: Array<{ label: string; actionTarget: string }>;
}

const CONTEXTUAL_GUIDES: Record<
  ActiveHubContextScreen,
  {
    titleVi: string;
    titleEn: string;
    stepsVi: string[];
    stepsEn: string[];
  }
> = {
  commerce: {
    titleVi: 'Hướng dẫn nhanh: Cửa hàng & Giỏ hàng Trượt',
    titleEn: 'Quick Guide: Storefront & Slide-Over Cart',
    stepsVi: [
      'Chọn danh mục hoặc gõ Ctrl+K để tìm nhanh gói/sản phẩm theo nhu cầu.',
      'Chọn biến thể ngay trên thẻ và bấm "Thêm vào giỏ" — giỏ hàng trượt cập nhật tức thì không tải lại trang.',
      'Đăng nhập Google 1 chạm để lưu danh sách Yêu thích và theo dõi mã đơn hàng trên mọi thiết bị.',
    ],
    stepsEn: [
      'Filter by category or press Ctrl+K to jump straight to any product or service.',
      'Pick a variant and tap Add to Cart — the slide-over cart updates live without leaving the page.',
      'Sign in with Google in 1 tap to sync your wishlist and track orders across devices.',
    ],
  },
  cms: {
    titleVi: 'Hướng dẫn nhanh: Thư viện Bài viết CMS',
    titleEn: 'Quick Guide: CMS Knowledge Library',
    stepsVi: [
      'Bài viết xuất bản được đọc qua lớp đệm Cloudflare Edge SWR giúp mở trang gần như tức thì.',
      'Bấm vào bài viết để mở trình đọc có thanh tiến độ đọc và lưu tự động vào lịch sử Đã xem.',
      'Quản trị viên có thể soạn thảo, chuyển Nháp/Xuất bản và đẩy cache Edge mới ngay trong Cổng Quản trị.',
    ],
    stepsEn: [
      'Published articles are served via Cloudflare Edge SWR cache for near-instant reads.',
      'Click any post to open the reader drawer with reading progress and recently-viewed history.',
      'Admins can draft, publish, and trigger instant Edge cache invalidation from the Admin Portal.',
    ],
  },
  orders: {
    titleVi: 'Hướng dẫn nhanh: Tra cứu & Theo dõi Đơn hàng',
    titleEn: 'Quick Guide: Order Tracking & Account',
    stepsVi: [
      'Thành viên đăng nhập Google sẽ tự động thấy toàn bộ đơn hàng gắn tài khoản và tiến trình xử lý.',
      'Khách vãng lai có thể tra cứu nhanh đơn vừa đặt trong phiên hoặc đăng nhập Google để lưu vĩnh viễn.',
      'Quản trị viên duyệt trạng thái đơn (Chờ → Xác nhận → Giao → Hoàn tất) ngay tại tab Lõi Core.',
    ],
    stepsEn: [
      'Signed-in Google Members automatically see their synced orders and live status timeline.',
      'Guests can view orders placed in this session or sign in with Google to save permanently.',
      'Admins progress orders across Pending, Confirmed, Shipping, and Completed in Core Admin.',
    ],
  },
  modules: {
    titleVi: 'Hướng dẫn nhanh: Kiến trúc Lõi Mô-đun Đa tầng',
    titleEn: 'Quick Guide: Modular Multi-Layer Core',
    stepsVi: [
      '3 phân hệ lõi (CMS, Bán hàng, Đơn hàng) đang vận hành thật trên cơ sở dữ liệu Cloudflare D1 + Cloudflare KV.',
      'Các khe mở rộng Kế toán Thu Chi, Khai báo Thuế VN và AI Agent được chuẩn hóa sẵn hợp đồng Plugin.',
      'Bấm nút Ctrl+K hoặc mở Demo Sandbox để kiểm thử toàn bộ luồng dữ liệu đầu-cuối.',
    ],
    stepsEn: [
      '3 core modules (CMS, Storefront, Orders) run live on Cloudflare D1 SQLite + Cloudflare KV Edge.',
      'Accounting, VN Tax Filing, and AI Agents follow the same standardized Plugin Contract.',
      'Use Ctrl+K or jump to the Demo Sandbox to test end-to-end workflows.',
    ],
  },
  intake: {
    titleVi: 'Hướng dẫn nhanh: Trải nghiệm Lõi Core & Demo',
    titleEn: 'Quick Guide: Core Workspace & Live Demos',
    stepsVi: [
      'Điền nhanh 3 bước mô tả dự án hoặc mở thẳng "Lõi Core Demo" để thử nghiệm CMS, Bán hàng và Đơn hàng thật.',
      'Dùng phím tắt Ctrl+K bất cứ lúc nào để tìm nhanh sản phẩm, bài viết hoặc 8 mẫu web demo ngành nghề.',
      'Đăng nhập Google 1 chạm để đồng bộ tài khoản thành viên và lưu toàn bộ tùy chỉnh của bạn.',
    ],
    stepsEn: [
      'Complete the 3-step brief or launch the Live Core Workspace to try real CMS, Storefront & Orders.',
      'Press Ctrl+K anytime to search products, CMS articles, or 8 interactive demo templates.',
      'Sign in with Google in 1 tap to unlock Member Cloud Workspace sync.',
    ],
  },
  sandbox: {
    titleVi: 'Hướng dẫn nhanh: Chỉnh sửa Demo Trực diện',
    titleEn: 'Quick Guide: Interactive Demo Sandbox',
    stepsVi: [
      'Chuyển đổi giữa 8 mẫu giao diện ngành nghề và 3 chế độ màu (Sáng / Tối / Thương hiệu).',
      'Mọi thay đổi được lưu nháp tức thì; đăng nhập Google hoặc điền thông tin liên hệ để lưu đám mây.',
      'Nhấn Ctrl+K để chuyển nhanh sang Cửa hàng Lõi, Thư viện CMS hoặc Phiếu gửi yêu cầu.',
    ],
    stepsEn: [
      'Switch across 8 industry templates and 3 theme modes (Light / Dark / Brand).',
      'All edits auto-save locally; sign in with Google or register to sync to the cloud.',
      'Press Ctrl+K to jump directly to the Core Storefront, CMS, or Brief Intake.',
    ],
  },
};

export function RetentionUtilityHub({
  activeScreen,
  hasMobileBottomBar = false,
  onNavigateCoreTab,
  onOpenCoreWorkspace,
  onOpenDemoTemplate,
  onOpenIntakeForm,
  onOpenAdminPortal,
}: RetentionUtilityHubProps) {
  const { lang, user, siteSettings } = useAppContext();
  const {
    userRole,
    signInGoogleMember,
    signOutGoogle,
    cmsPosts,
    products,
    wishlistIds,
    preferredTheme,
    setPreferredTheme,
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
  } = useCorePlatform();

  const isEn = lang === 'en';
  const [hubOpen, setHubOpen] = useState(false);
  const [hubTab, setHubTab] = useState<'chat' | 'guide' | 'account'>('chat');
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cmdQuery, setCmdQuery] = useState('');

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: isEn
        ? 'Hi! Ask me about the CMS, Storefront packages, Order flow, Cloudflare Edge caching, or press Ctrl+K to jump anywhere.'
        : 'Chào bạn! Mình là trợ lý ngữ cảnh AI. Bạn có thể hỏi nhanh về gói sản phẩm, bài viết CMS, quy trình đơn hàng hoặc cách mở rộng Kế toán & Thuế.',
      actions: [
        { label: isEn ? 'Open Storefront' : 'Xem Cửa hàng', actionTarget: 'commerce' },
        { label: isEn ? 'Read CMS Guides' : 'Đọc Thư viện CMS', actionTarget: 'cms' },
      ],
    },
  ]);

  const activeGuide = CONTEXTUAL_GUIDES[activeScreen] || CONTEXTUAL_GUIDES.intake;

  const triggerActionTarget = (target: string) => {
    setHubOpen(false);
    setIsCommandPaletteOpen(false);
    if (target === 'commerce' || target === 'cms' || target === 'orders' || target === 'modules') {
      if (onNavigateCoreTab) onNavigateCoreTab(target);
      else if (onOpenCoreWorkspace) onOpenCoreWorkspace(target);
      return;
    }
    if (target === 'sandbox' && onOpenDemoTemplate) {
      onOpenDemoTemplate('minimal_modern');
      return;
    }
    if (target === 'intake' && onOpenIntakeForm) {
      onOpenIntakeForm();
      return;
    }
    if (target === 'google_signin') {
      void handleGoogleSignIn();
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInGoogleMember();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to complete Google Sign-In.'
            : 'Không thể đăng nhập Google lúc này.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    const q = chatInput.trim();
    if (!q || chatLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    const contextSummary = [
      `Products (${products.length}): ${products
        .slice(0, 5)
        .map((p) => `${p.name} (${p.priceVnd.toLocaleString('vi-VN')}đ)`)
        .join('; ')}`,
      `CMS Posts (${cmsPosts.length}): ${cmsPosts
        .slice(0, 4)
        .map((p) => p.title)
        .join('; ')}`,
    ].join(' | ');

    const res = await requestQuickAiAssist({
      question: q,
      lang,
      activePage: activeScreen,
      userRole,
      contextSummary,
    });

    if (res.ok && res.reply) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: res.reply || '',
          actions: res.suggestedActions,
        },
      ]);
    } else {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'error',
          text:
            res.error ||
            (isEn
              ? 'Quick Assistant is temporarily busy. Please try again in a moment or reach us directly via Zalo.'
              : 'Trợ lý nhanh đang bận trong giây lát. Bạn vui lòng thử lại hoặc nhắn trực tiếp qua Zalo để được hỗ trợ ngay.'),
        },
      ]);
    }
    setChatLoading(false);
  };

  const commandResults = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    const productMatches = products
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
      )
      .slice(0, 5);
    const postMatches = cmsPosts
      .filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.excerpt.toLowerCase().includes(q)
      )
      .slice(0, 4);
    const demoMatches = ALL_DEMO_TEMPLATE_IDS.map((id) => DEMO_TEMPLATE_REGISTRY[id])
      .filter(
        (tpl) =>
          !q ||
          tpl.name[lang].toLowerCase().includes(q) ||
          tpl.category[lang].toLowerCase().includes(q)
      )
      .slice(0, 4);
    return { productMatches, postMatches, demoMatches };
  }, [cmdQuery, products, cmsPosts, lang]);

  const zaloClean = (siteSettings.contactZalo || '').replace(/[^0-9]/g, '');
  const hubBottomClass = hasMobileBottomBar ? 'bottom-20 md:bottom-5' : 'bottom-5';

  return (
    <>
      {/* UNIFIED CORNER UTILITY HUB (Single non-overlapping right-corner anchor, z-[45]) */}
      <div className={`fixed right-4 ${hubBottomClass} z-[45] flex flex-col items-end`}>
        {hubOpen && (
          <div
            className="mb-3 w-[calc(100vw-2rem)] sm:w-[372px] max-h-[72vh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            role="dialog"
            aria-label={isEn ? 'Unified Utility Hub' : 'Trung tâm Tiện ích Nhanh'}
          >
            {/* Mobile Drag Handle Affordance */}
            <div className="sm:hidden pt-2 pb-0.5 bg-[#0B192C]">
              <div className="mx-auto h-1 w-10 rounded-full bg-white/30" />
            </div>

            {/* Hub Header */}
            <div className="flex items-center justify-between gap-2 bg-[#0B192C] px-4 py-3 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-4 w-4 text-[#C8102E] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {isEn ? 'Quick Utility Hub' : 'Hub Tiện ích Thông minh'}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">
                    {userRole === 'admin'
                      ? 'Admin · Full Core'
                      : userRole === 'member'
                        ? isEn
                          ? 'Google Member · Synced'
                          : 'Thành viên Google · Đã đồng bộ'
                        : isEn
                          ? 'Guest · Local Draft Active'
                          : 'Khách · Lưu nháp cục bộ'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setHubOpen(false);
                    setIsCommandPaletteOpen(true);
                  }}
                  title="Command Palette (Ctrl+K)"
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-white/10 px-2 text-[11px] font-semibold text-white hover:bg-white/20"
                >
                  <Command className="h-3 w-3" />
                  <span>K</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHubOpen(false)}
                  aria-label="Close hub"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 3 Hub Tabs */}
            <div className="grid grid-cols-3 border-b border-slate-200 bg-[#F8FAFC] p-1 text-xs">
              <button
                type="button"
                onClick={() => setHubTab('chat')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition-colors ${
                  hubTab === 'chat'
                    ? 'bg-white text-[#0B192C] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>{isEn ? 'AI Chat' : 'Chat nhanh'}</span>
              </button>
              <button
                type="button"
                onClick={() => setHubTab('guide')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition-colors ${
                  hubTab === 'guide'
                    ? 'bg-white text-[#0B192C] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>{isEn ? 'Guide' : 'Cẩm nang'}</span>
              </button>
              <button
                type="button"
                onClick={() => setHubTab('account')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition-colors ${
                  hubTab === 'account'
                    ? 'bg-white text-[#0B192C] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>{isEn ? 'Account' : 'Tài khoản'}</span>
              </button>
            </div>

            {/* TAB 1: CONTEXTUAL AI QUICK CHAT + INSTANT CHANNELS */}
            {hubTab === 'chat' && (
              <div className="flex flex-1 flex-col min-h-0">
                <div className="flex-1 overflow-y-auto p-3.5 space-y-3 max-h-[310px]">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${
                        m.sender === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          m.sender === 'user'
                            ? 'bg-[#0B192C] text-white'
                            : m.sender === 'error'
                              ? 'border border-amber-200 bg-amber-50 text-amber-900'
                              : 'border border-slate-200 bg-[#F8FAFC] text-[#0B192C]'
                        }`}
                      >
                        {m.text}
                      </div>
                      {m.actions && m.actions.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {m.actions.map((act, idx) => (
                            <button
                              key={`${m.id}-act-${idx}`}
                              type="button"
                              onClick={() => triggerActionTarget(act.actionTarget)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B192C] hover:border-[#C8102E] hover:text-[#C8102E]"
                            >
                              <span>{act.label}</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {chatLoading && (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-600">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C8102E]" />
                      <span>{isEn ? 'Thinking with context...' : 'Đang phân tích ngữ cảnh...'}</span>
                    </div>
                  )}
                </div>

                {/* Quick Direct Contact Bar */}
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-[#F8FAFC] px-3.5 py-2 text-[11px]">
                  <span className="text-slate-500 font-medium">
                    {isEn ? 'Direct channel:' : 'Liên hệ trực tiếp:'}
                  </span>
                  <div className="flex items-center gap-2">
                    {zaloClean && (
                      <a
                        href={`https://zalo.me/${zaloClean}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#0B192C] hover:text-[#C8102E]"
                      >
                        <span>Zalo</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {zaloClean && (
                      <a
                        href={`tel:${zaloClean}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#0B192C] hover:text-[#C8102E]"
                      >
                        <Phone className="h-3 w-3" />
                        <span>{siteSettings.contactZalo}</span>
                      </a>
                    )}
                    {!zaloClean && siteSettings.contactEmail && (
                      <a
                        href={`mailto:${siteSettings.contactEmail}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#0B192C] hover:text-[#C8102E]"
                      >
                        <span>{siteSettings.contactEmail}</span>
                      </a>
                    )}
                  </div>
                </div>

                <form
                  onSubmit={handleSendChat}
                  className="flex items-center gap-2 border-t border-slate-200 bg-white p-2.5"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={
                      isEn ? 'Ask about products, CMS, orders...' : 'Hỏi nhanh sản phẩm, CMS, đơn hàng...'
                    }
                    className="flex-1 rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={chatLoading || chatInput.trim().length < 2}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C8102E] text-white hover:bg-[#A50D26] disabled:opacity-40"
                    aria-label="Send"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            )}

            {/* TAB 2: CONTEXTUAL PLAYBOOK */}
            {hubTab === 'guide' && (
              <div className="overflow-y-auto p-4 space-y-3.5 max-h-[380px]">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C8102E]">
                    {isEn ? 'Contextual Playbook' : 'Cẩm nang Ngữ cảnh'}
                  </p>
                  <h4 className="mt-1 text-sm font-bold text-[#0B192C]">
                    {isEn ? activeGuide.titleEn : activeGuide.titleVi}
                  </h4>
                </div>
                <ol className="space-y-2.5">
                  {(isEn ? activeGuide.stepsEn : activeGuide.stepsVi).map((step, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-700 leading-relaxed"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#0B192C] text-[11px] font-bold text-white tabular-nums">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => triggerActionTarget('commerce')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Storefront' : 'Cửa hàng'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerActionTarget('modules')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Core Modules' : 'Mô-đun Core'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: 3-ROLE GOOGLE AUTH, THEME & SHORTCUTS */}
            {hubTab === 'account' && (
              <div className="overflow-y-auto p-4 space-y-4 max-h-[380px]">
                {/* Role & Google Auth Card */}
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0B192C]">
                      {user ? user.displayName || user.email : isEn ? 'Guest Visitor' : 'Khách trải nghiệm'}
                    </span>
                    <span className="text-[11px] font-semibold text-[#C8102E]">
                      {userRole === 'admin'
                        ? 'Admin'
                        : userRole === 'member'
                          ? isEn
                            ? 'Google Member'
                            : 'Thành viên Google'
                          : isEn
                            ? 'Guest'
                            : 'Khách'}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                    {user
                      ? isEn
                        ? `Signed in as ${user.email}. Wishlist (${wishlistIds.length}) & orders sync automatically.`
                        : `Đang đăng nhập (${user.email}). Mục yêu thích (${wishlistIds.length}) & đơn hàng tự động đồng bộ đám mây.`
                      : isEn
                        ? 'Sign in with Google in 1 tap to unlock Member cloud sync for your wishlist, drafts, and orders.'
                        : 'Đăng nhập Google 1 chạm để nâng cấp Thành viên, lưu vĩnh viễn yêu thích, đơn hàng và bản nháp demo.'}
                  </p>
                  {authError && (
                    <p className="mt-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
                      {authError}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {!user ? (
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={authLoading}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B192C] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#162a47] disabled:opacity-50"
                      >
                        {authLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <LogIn className="h-3.5 w-3.5" />
                        )}
                        <span>{isEn ? 'Sign in with Google' : 'Đăng nhập Google 1 chạm'}</span>
                      </button>
                    ) : (
                      <>
                        {userRole === 'admin' && onOpenAdminPortal && (
                          <button
                            type="button"
                            onClick={() => {
                              setHubOpen(false);
                              onOpenAdminPortal();
                            }}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C8102E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#A50D26]"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>{isEn ? 'Admin Core' : 'Quản trị Core'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void signOutGoogle()}
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>{isEn ? 'Sign out' : 'Đăng xuất'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* 3-Mode Theme Preference */}
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {isEn ? 'Visual Mode (3 Modes)' : 'Chế độ giao diện (3 chế độ)'}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'light', label: isEn ? 'Light' : 'Sáng', icon: Sun },
                        { id: 'dark', label: isEn ? 'Dark' : 'Tối', icon: Moon },
                        { id: 'brand', label: isEn ? 'Brand' : 'Thương hiệu', icon: Palette },
                      ] as { id: DemoThemeMode; label: string; icon: typeof Sun }[]
                    ).map((item) => {
                      const Icon = item.icon;
                      const active = preferredTheme === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setPreferredTheme(item.id)}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold ${
                            active
                              ? 'border-[#0B192C] bg-[#0B192C] text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Wishlist & Core Shortcuts */}
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <Heart className="h-3.5 w-3.5 text-[#C8102E]" />
                    <span>{isEn ? 'Saved wishlist items' : 'Sản phẩm đã lưu'}</span>
                  </span>
                  <span className="font-bold text-[#0B192C] tabular-nums">{wishlistIds.length}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Single Floating Hub Trigger Button (48x48px touch target, zero overlap) */}
        <button
          type="button"
          onClick={() => setHubOpen((prev) => !prev)}
          aria-label={isEn ? 'Toggle Utility Hub' : 'Mở Hub Tiện ích Nhanh'}
          className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0B192C] text-white shadow-xl ring-2 ring-white/90 transition-transform hover:scale-105 active:scale-95"
        >
          {hubOpen ? <X className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
          {!hubOpen && (
            <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#C8102E]" />
          )}
        </button>
      </div>

      {/* GLOBAL COMMAND PALETTE (Ctrl+K / Cmd+K, z-[60]) */}
      {isCommandPaletteOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-[#0B192C]/60 p-4 pt-16 sm:pt-24 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
          onClick={() => setIsCommandPaletteOpen(false)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'Search products, CMS articles, 8 demo templates, or actions...'
                    : 'Tìm nhanh sản phẩm, bài viết CMS, 8 mẫu demo hoặc lệnh...'
                }
                className="flex-1 bg-transparent text-sm text-[#0B192C] placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(false)}
                className="rounded-md border border-slate-200 px-2 py-0.5 font-mono text-[11px] text-slate-500 hover:text-[#0B192C]"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
              {/* Quick Navigation Actions */}
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {isEn ? 'Core Navigation' : 'Điều hướng Lõi Core'}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => triggerActionTarget('commerce')}
                    className="flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[#0B192C] hover:bg-[#F8FAFC]"
                  >
                    <span>{isEn ? 'Storefront & Cart' : 'Cửa hàng & Giỏ hàng'}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerActionTarget('cms')}
                    className="flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[#0B192C] hover:bg-[#F8FAFC]"
                  >
                    <span>{isEn ? 'CMS Library' : 'Thư viện Bài viết CMS'}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerActionTarget('orders')}
                    className="flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[#0B192C] hover:bg-[#F8FAFC]"
                  >
                    <span>{isEn ? 'Order Tracking' : 'Tra cứu Đơn hàng'}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerActionTarget('modules')}
                    className="flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[#0B192C] hover:bg-[#F8FAFC]"
                  >
                    <span>{isEn ? 'Modular Plugins' : 'Kiến trúc Mô-đun Core'}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                </div>
              </div>

              {/* Products */}
              {commandResults.productMatches.length > 0 && (
                <div>
                  <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {isEn ? 'Products & Packages' : 'Sản phẩm & Gói dịch vụ'}
                  </p>
                  <div className="space-y-1">
                    {commandResults.productMatches.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => triggerActionTarget('commerce')}
                        className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#F8FAFC]"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0B192C] truncate">
                            {prod.name}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">{prod.category}</p>
                        </div>
                        <span className="shrink-0 text-xs font-bold text-[#C8102E] tabular-nums">
                          {prod.priceVnd.toLocaleString('vi-VN')}đ
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* CMS Posts */}
              {commandResults.postMatches.length > 0 && (
                <div>
                  <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {isEn ? 'CMS Articles' : 'Bài viết CMS'}
                  </p>
                  <div className="space-y-1">
                    {commandResults.postMatches.map((post) => (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => triggerActionTarget('cms')}
                        className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#F8FAFC]"
                      >
                        <p className="text-xs font-semibold text-[#0B192C] truncate">{post.title}</p>
                        <span className="shrink-0 text-[11px] text-slate-500">
                          {post.readMinutes} {isEn ? 'min' : 'phút'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 8 Interactive Demo Templates */}
              {onOpenDemoTemplate && commandResults.demoMatches.length > 0 && (
                <div>
                  <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {isEn ? 'Interactive Demo Sandboxes' : 'Mẫu Web Demo Tương tác'}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {commandResults.demoMatches.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setIsCommandPaletteOpen(false);
                          onOpenDemoTemplate(tpl.id);
                        }}
                        className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-left text-xs hover:border-[#0B192C] hover:bg-[#F8FAFC]"
                      >
                        <span className="font-semibold text-[#0B192C] truncate">
                          {tpl.name[lang]}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
