import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  FileCheck2,
  Layers,
  Loader2,
  MessageSquare,
  Monitor,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  fetchCustomDemoFromEdge,
  notifyClientDemoActionAtEdge,
} from '../../services/edgeApiService';
import {
  createDemoFeedbackInFirestore,
  getDemoSiteByIdFromFirestore,
} from '../../services/firestoreService';
import { DemoFeedbackActionType, DemoSiteRecord } from '../../types/ideaForm';
import { DemoFeedbackPinOverlay } from './DemoFeedbackPinOverlay';
import { EmbeddedEdgeAuditClientReport } from './EmbeddedEdgeAuditClientReport';

interface ClientCustomDemoPageProps {
  demoId: string;
  onExitToPortal?: () => void;
}

type CompanionTab = 'rationale' | 'roadmap' | 'next_step';
type NextStepMode = 'proposal' | 'revision' | 'extend';

function isSafeHexColor(val: string | undefined, fallback: string): string {
  if (!val) return fallback;
  return /^#[0-9A-Fa-f]{6}$/.test(val.trim()) ? val.trim() : fallback;
}

export function ClientCustomDemoPage({ demoId, onExitToPortal }: ClientCustomDemoPageProps) {
  const {
    lang,
    findDemoSiteInMemory,
    addMockDemoFeedback,
    adminSettings,
    isAdmin,
    submissions,
  } = useAppContext();

  const [site, setSite] = useState<DemoSiteRecord | null>(() => findDemoSiteInMemory(demoId) || null);
  const [loading, setLoading] = useState<boolean>(() => !findDemoSiteInMemory(demoId));
  const [viewportMode, setViewportMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  // Interactive prototype widget state (demonstrating live software craft)
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [sampleDate, setSampleDate] = useState<string>('');
  const [sampleNote, setSampleNote] = useState<string>('');
  const [widgetSubmitted, setWidgetSubmitted] = useState<boolean>(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Quiet collapsible Studio Companion Drawer
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [companionTab, setCompanionTab] = useState<CompanionTab>('rationale');
  const [nextStepMode, setNextStepMode] = useState<NextStepMode>('proposal');

  // Low-friction client conversion / revision form
  const [contactChannel, setContactChannel] = useState<string>('Zalo');
  const [preferredTime, setPreferredTime] = useState<string>('');
  const [selectedPackage, setSelectedPackage] = useState<string>('');
  const [clientMessage, setClientMessage] = useState<string>('');
  const [submittingAction, setSubmittingAction] = useState<boolean>(false);
  const [actionSuccess, setActionSuccess] = useState<DemoFeedbackActionType | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const inMemory = findDemoSiteInMemory(demoId);
    if (inMemory) {
      setSite(inMemory);
      setLoading(false);
    }

    const loadFromEdgeOrDb = async () => {
      try {
        // 1. Cloudflare Edge KV -> D1 first (zero Firestore dependency for public visitors)
        const edgeSite = await fetchCustomDemoFromEdge(demoId);
        if (!active) return;
        if (edgeSite) {
          setSite(edgeSite);
          return;
        }
        // 2. Fallback to Firestore only when Edge cache/D1 has no matching record
        const remote = await getDemoSiteByIdFromFirestore(demoId);
        if (!active) return;
        if (remote) {
          setSite(remote);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadFromEdgeOrDb();
    return () => {
      active = false;
    };
  }, [demoId, findDemoSiteInMemory]);

  useEffect(() => {
    if (site?.blueprint?.interactiveWidget?.options?.length && !selectedOption) {
      setSelectedOption(site.blueprint.interactiveWidget.options[0]);
    }
    if (site?.blueprint?.pricingReference?.estimatedRange && !selectedPackage) {
      setSelectedPackage(site.blueprint.pricingReference.estimatedRange);
    }
  }, [site, selectedOption, selectedPackage]);

  const effectiveLang = site?.blueprint?.language || lang;
  const isEn = effectiveLang === 'en';

  const resolvedClientGmail = useMemo(() => {
    if (site?.clientEmail && site.clientEmail.includes('@')) {
      return site.clientEmail.trim().toLowerCase();
    }
    try {
      const qGmail = new URLSearchParams(window.location.search).get('clientGmail')?.trim();
      if (qGmail && qGmail.includes('@')) return qGmail.toLowerCase();
    } catch {
      // Ignore
    }
    if (site?.submissionId || site?.requestCode) {
      const matched = submissions.find(
        (s) => s.id === site.submissionId || s.requestCode === site.requestCode
      );
      if (matched?.formData?.email && matched.formData.email.includes('@')) {
        return matched.formData.email.trim().toLowerCase();
      }
    }
    return 'ceo.legacyretail@gmail.com';
  }, [site?.clientEmail, site?.submissionId, site?.requestCode, submissions]);

  const resolvedTargetUrl = useMemo(() => {
    if (site?.submissionId || site?.requestCode) {
      const matched = submissions.find(
        (s) => s.id === site.submissionId || s.requestCode === site.requestCode
      );
      if (matched?.formData?.existingDomain) return matched.formData.existingDomain;
      if (matched?.formData?.templateReferenceUrl) return matched.formData.templateReferenceUrl;
    }
    return undefined;
  }, [site?.submissionId, site?.requestCode, submissions]);

  const isExpiredOrRevoked = useMemo(() => {
    if (!site) return false;
    if (site.status === 'expired' || site.status === 'revoked') return true;
    if (site.expiresAt) {
      const exp = Date.parse(site.expiresAt);
      if (!Number.isNaN(exp) && exp < Date.now()) return true;
    }
    return false;
  }, [site]);

  const formattedExpiry = useMemo(() => {
    if (!site?.expiresAt) return '';
    try {
      return new Date(site.expiresAt).toLocaleDateString(isEn ? 'en-US' : 'vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return site.expiresAt.slice(0, 10);
    }
  }, [site?.expiresAt, isEn]);

  const handleCopyShareLink = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Fallback ignored
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2200);
  };

  const handleSubmitClientAction = async (actionType: DemoFeedbackActionType) => {
    if (!site || submittingAction) return;
    setSubmittingAction(true);

    const payload = {
      demoId: site.demoId,
      requestCode: site.requestCode,
      brandName: site.brandName,
      actionType,
      contactChannel: contactChannel.trim() || 'Zalo',
      preferredTime:
        preferredTime.trim() || (isEn ? 'Flexible working hours' : 'Linh hoạt trong giờ làm việc'),
      selectedPackage:
        selectedPackage.trim() || site.blueprint.pricingReference?.estimatedRange || 'Standard',
      message:
        clientMessage.trim() ||
        (actionType === 'request_extend'
          ? isEn
            ? 'Please extend complimentary hosting for 7 more days so our team can review.'
            : 'Vui lòng gia hạn thêm 7 ngày miễn phí để đội ngũ mình xem thêm nhé.'
          : isEn
            ? 'The direction looks solid. Please send the detailed roadmap & quotation.'
            : 'Bản Demo đúng hướng mình mong muốn. Gửi giúp mình lộ trình và báo giá chi tiết nhé.'),
    };

    try {
      if (site.source === 'firestore') {
        await createDemoFeedbackInFirestore(payload);
      } else {
        addMockDemoFeedback({
          id: `mock_fb_${Date.now()}`,
          ...payload,
          createdAt: new Date().toISOString(),
          source: 'mock',
        });
      }
    } catch {
      addMockDemoFeedback({
        id: `local_fb_${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
        source: 'mock',
      });
    }

    // Fire immediate VIP Email alert to SuperAdmin
    void notifyClientDemoActionAtEdge({
      ...payload,
      superAdminEmail: adminSettings.demoFactory.superAdminEmail,
      emailProvider: adminSettings.demoFactory.emailProvider,
      senderEmail: adminSettings.demoFactory.senderEmail,
    });

    setSubmittingAction(false);
    setActionSuccess(actionType);
    setClientMessage('');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-[#0B192C]">
        <Loader2 className="h-6 w-6 animate-spin text-[#0B192C]" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          {lang === 'en'
            ? 'Preparing your private interactive Demo...'
            : 'Đang mở bản Demo tương tác riêng cho bạn...'}
        </p>
      </div>
    );
  }

  if (!site || !site.blueprint) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-center text-[#0B192C]">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <Compass className="mx-auto h-9 w-9 text-[#0B192C]" />
          <h1 className="mt-4 font-display text-xl font-bold">
            {lang === 'en' ? 'Demo prototype not found' : 'Chưa tìm thấy bản Demo này'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {lang === 'en'
              ? `The address "${demoId}" may still be in review or archived. If you submitted a brief recently, please reach out via Zalo with your Request Code.`
              : `Đường dẫn "${demoId}" có thể đang được đội ngũ hoàn thiện hoặc đã chuyển vào kho lưu trữ. Nếu bạn vừa gửi hồ sơ, hãy nhắn Mã hồ sơ qua Zalo để chúng tôi mở lại ngay nhé.`}
          </p>
          {onExitToPortal && (
            <button
              type="button"
              onClick={onExitToPortal}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#132845]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{lang === 'en' ? 'Back to Idea Portal' : 'Về trang gửi Ý tưởng'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const bp = site.blueprint;
  const primary = isSafeHexColor(bp.primaryColor, '#0B192C');
  const accent = isSafeHexColor(bp.accentColor, '#C8102E');
  const isDark = bp.surfaceTone === 'dark';
  const isWarm = bp.surfaceTone === 'warm';

  // Graceful Archival View when expired/revoked (zero pushy sales pressure, polite free extension)
  if (isExpiredOrRevoked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12 text-[#0B192C]">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-[#0B192C]">
            <Clock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight">
            {isEn
              ? `The preview window for ${bp.brandName} has been archived`
              : `Bản Demo cho ${bp.brandName} đã tạm chuyển sang lưu trữ`}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {isEn
              ? 'To keep cloud resources clean, complimentary prototypes remain live for 7 days. Your design blueprint is safely archived—tap below and we will reactivate it for free within minutes.'
              : 'Để tối ưu hạ tầng, các bản Demo miễn phí được lưu trực tuyến trong 7 ngày. Hồ sơ thiết kế của bạn vẫn được giữ nguyên vẹn — bấm nút bên dưới để chúng tôi mở lại miễn phí thêm 7 ngày nhé.'}
          </p>

          {actionSuccess === 'request_extend' ? (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              <p className="font-semibold">
                {isEn ? 'Extension request received!' : 'Đã ghi nhận yêu cầu gia hạn miễn phí!'}
              </p>
              <p className="mt-1 text-xs">
                {isEn
                  ? 'We will reactivate your link and message you shortly.'
                  : 'Đội ngũ sẽ mở lại đường dẫn này miễn phí và báo lại qua Zalo/Email trong ít phút.'}
              </p>
            </div>
          ) : (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={submittingAction}
                onClick={() => void handleSubmitClientAction('request_extend')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#132845] disabled:opacity-60"
              >
                {submittingAction && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {isEn ? 'Reactivate Free (+7 Days)' : 'Yêu cầu mở lại miễn phí (+7 ngày)'}
                </span>
              </button>
              {onExitToPortal && (
                <button
                  type="button"
                  onClick={onExitToPortal}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-[#0B192C]"
                >
                  {isEn ? 'Portal Home' : 'Trang chủ'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const pageSurfaceClass = isDark
    ? 'bg-[#090E17] text-slate-100'
    : isWarm
      ? 'bg-[#FAF8F5] text-[#1C1917]'
      : 'bg-white text-[#0B192C]';

  const cardSurfaceClass = isDark
    ? 'border-slate-800 bg-[#111827]'
    : isWarm
      ? 'border-stone-200 bg-white'
      : 'border-slate-200 bg-white';

  const mutedTextClass = isDark ? 'text-slate-400' : isWarm ? 'text-stone-600' : 'text-slate-600';

  return (
    <div
      className={`min-h-[100dvh] overflow-x-clip ${
        viewportMode !== 'desktop' ? 'bg-slate-200 px-4 py-6' : ''
      }`}
    >
      {/* Full-bleed Custom Client Website Canvas (95% pure product showcase) + Live Pin Feedback */}
      <DemoFeedbackPinOverlay
        projectKey={site.demoId || site.requestCode}
        projectTitle={`${bp.brandName} · ${site.requestCode}`}
        clientName={bp.brandName}
        clientEmail={resolvedClientGmail}
        viewport={viewportMode}
        lang={effectiveLang}
      >
        <div
          className={`${pageSurfaceClass} ${
            viewportMode === 'mobile'
              ? 'mx-auto max-w-[390px] overflow-hidden rounded-[28px] border-[6px] border-[#0B192C] shadow-2xl'
              : viewportMode === 'tablet'
                ? 'mx-auto max-w-[768px] overflow-hidden rounded-[22px] border-4 border-[#0B192C]/85 shadow-2xl'
                : 'min-h-[100dvh] overflow-x-clip'
          } transition-all`}
        >
        {/* Brand Navigation Bar */}
        <header
          className={`sticky top-0 z-30 border-b backdrop-blur-md ${
            isDark
              ? 'border-slate-800/80 bg-[#090E17]/90'
              : isWarm
                ? 'border-stone-200/80 bg-[#FAF8F5]/90'
                : 'border-slate-200/80 bg-white/90'
          }`}
        >
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white"
                style={{ backgroundColor: primary }}
              >
                {bp.brandName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-extrabold tracking-tight truncate">
                  {bp.brandName}
                </p>
                <p className={`text-[11px] truncate ${mutedTextClass}`}>{bp.industry}</p>
              </div>
            </div>

            <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
              <a href="#demo-services" className="hover:opacity-75 transition-opacity">
                {isEn ? 'Solutions' : 'Dịch vụ'}
              </a>
              <a href="#demo-interactive" className="hover:opacity-75 transition-opacity">
                {isEn ? 'Experience' : 'Trải nghiệm'}
              </a>
              <a href="#demo-faq" className="hover:opacity-75 transition-opacity">
                {isEn ? 'FAQ' : 'Hỏi đáp'}
              </a>
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href="#demo-interactive"
                className="rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{ backgroundColor: accent }}
              >
                {bp.hero.primaryCta}
              </a>
            </div>
          </div>
        </header>

        {/* Full-Bleed Editorial Hero */}
        <section className="relative overflow-hidden border-b border-current/10">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-12 lg:py-20">
            <div className="lg:col-span-7">
              <p
                className="font-mono text-xs font-semibold tracking-wider uppercase"
                style={{ color: isDark ? '#38BDF8' : accent }}
              >
                {bp.hero.eyebrow}
              </p>
              <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight leading-[1.12] sm:text-5xl text-balance">
                {bp.hero.headline}
              </h1>
              <p className={`mt-5 max-w-2xl text-base leading-relaxed sm:text-lg ${mutedTextClass}`}>
                {bp.hero.subheadline}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#demo-interactive"
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90"
                  style={{ backgroundColor: accent }}
                >
                  <span>{bp.hero.primaryCta}</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#demo-services"
                  className={`inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition-colors ${
                    isDark
                      ? 'border-slate-700 text-slate-200 hover:border-slate-500'
                      : 'border-slate-300 text-current hover:border-current'
                  }`}
                >
                  <span>{bp.hero.secondaryCta}</span>
                </a>
              </div>

              {/* Clean Metric Strip */}
              <div className="mt-10 grid grid-cols-3 gap-4 border-t border-current/10 pt-6">
                {(bp.hero.trustMetrics || []).slice(0, 3).map((m, idx) => (
                  <div key={idx}>
                    <p className="font-display text-xl font-extrabold tabular-nums sm:text-2xl">
                      {m.value}
                    </p>
                    <p className={`mt-1 text-xs leading-snug ${mutedTextClass}`}>{m.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Bespoke Architectural Preview Visual (Zero broken images, matches exact brand palette) */}
            <div className="lg:col-span-5">
              <div
                className="relative overflow-hidden rounded-2xl p-6 text-white shadow-xl"
                style={{
                  background: `linear-gradient(145deg, ${primary} 0%, #091322 100%)`,
                }}
              >
                <div
                  className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full opacity-25 blur-2xl"
                  style={{ backgroundColor: accent }}
                />
                <div className="relative space-y-5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="font-mono">{site.subdomainUrl.replace('https://', '')}</span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>HTTPS Edge</span>
                    </span>
                  </div>
                  <div className="rounded-xl border border-white/15 bg-white/[0.06] p-4 backdrop-blur-sm">
                    <p className="text-xs font-medium text-slate-300">{bp.industry}</p>
                    <p className="mt-1.5 font-display text-lg font-bold text-white">
                      {bp.tagline}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(bp.services || []).slice(0, 2).map((srv) => (
                      <div
                        key={srv.id}
                        className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5"
                      >
                        <p className="text-[11px] font-medium text-slate-300">{srv.priceHint}</p>
                        <p className="mt-1 text-xs font-semibold text-white line-clamp-2">
                          {srv.title}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-300">
                    <span>{isEn ? 'Tailored for mobile & desktop' : 'Tối ưu di động & máy tính'}</span>
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Services / Packages Grid */}
        <section id="demo-services" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="max-w-2xl">
            <p
              className="font-mono text-xs font-semibold uppercase tracking-wider"
              style={{ color: isDark ? '#38BDF8' : accent }}
            >
              {isEn ? 'CORE OFFERINGS' : 'CẤU TRÚC DỊCH VỤ & GIẢI PHÁP'}
            </p>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {isEn
                ? `How ${bp.brandName} creates clear value`
                : `Cách ${bp.brandName} chinh phục niềm tin khách hàng`}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {(bp.services || []).map((srv) => (
              <div
                key={srv.id}
                className={`flex flex-col justify-between rounded-2xl border p-6 transition-shadow hover:shadow-md ${cardSurfaceClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-mono text-xs font-semibold"
                      style={{ color: isDark ? '#38BDF8' : accent }}
                    >
                      {srv.priceHint}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold">{srv.title}</h3>
                  <p className={`mt-2 text-sm leading-relaxed ${mutedTextClass}`}>
                    {srv.subtitle}
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-current/10 pt-4 text-sm">
                    {(srv.highlights || []).map((h, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0"
                          style={{ color: isDark ? '#38BDF8' : accent }}
                        />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href="#demo-interactive"
                  onClick={() => setSelectedOption(srv.title)}
                  className={`mt-6 inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors ${
                    isDark
                      ? 'border-slate-700 hover:bg-slate-800'
                      : 'border-slate-300 hover:border-current'
                  }`}
                >
                  <span>{isEn ? 'Try with this option' : 'Thử chọn hạng mục này'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* Live Interactive Client Workflow Preview */}
        <section
          id="demo-interactive"
          className={`border-y border-current/10 ${
            isDark ? 'bg-[#0F172A]/60' : isWarm ? 'bg-stone-100/70' : 'bg-[#F8FAFC]'
          }`}
        >
          <div className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
            <div className={`rounded-2xl border p-6 sm:p-8 shadow-sm ${cardSurfaceClass}`}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p
                    className="font-mono text-xs font-semibold uppercase tracking-wider"
                    style={{ color: isDark ? '#38BDF8' : accent }}
                  >
                    {isEn ? 'INTERACTIVE SIMULATION' : 'TRẢI NGHIỆM TƯƠNG TÁC THẬT'}
                  </p>
                  <h2 className="mt-1.5 font-display text-xl font-extrabold sm:text-2xl">
                    {bp.interactiveWidget.title}
                  </h2>
                  <p className={`mt-2 text-sm leading-relaxed ${mutedTextClass}`}>
                    {bp.interactiveWidget.subtitle}
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider opacity-75">
                    {bp.interactiveWidget.primaryOptionLabel}
                  </label>
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {(bp.interactiveWidget.options || []).map((opt) => {
                      const active = selectedOption === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setSelectedOption(opt);
                            setWidgetSubmitted(false);
                          }}
                          className={`rounded-xl border px-3.5 py-3 text-left text-sm font-medium transition-all ${
                            active
                              ? 'text-white shadow-sm'
                              : isDark
                                ? 'border-slate-700 bg-slate-900/60 hover:border-slate-500'
                                : 'border-slate-200 bg-transparent hover:border-slate-400'
                          }`}
                          style={
                            active
                              ? { backgroundColor: primary, borderColor: primary }
                              : undefined
                          }
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold opacity-80">
                      {isEn ? 'Preferred Date (Sample)' : 'Ngày dự kiến (Thử nghiệm)'}
                    </label>
                    <div className="relative mt-1.5">
                      <Calendar className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 opacity-50" />
                      <input
                        type="date"
                        value={sampleDate}
                        onChange={(e) => {
                          setSampleDate(e.target.value);
                          setWidgetSubmitted(false);
                        }}
                        className={`w-full rounded-xl border py-2 pl-9 pr-3 text-sm focus:outline-none ${
                          isDark
                            ? 'border-slate-700 bg-slate-900 text-white'
                            : 'border-slate-300 bg-white text-[#0B192C]'
                        }`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold opacity-80">
                      {isEn ? 'Quick Note (Optional)' : 'Ghi chú ngắn (Thử nghiệm)'}
                    </label>
                    <input
                      type="text"
                      value={sampleNote}
                      onChange={(e) => {
                        setSampleNote(e.target.value);
                        setWidgetSubmitted(false);
                      }}
                      placeholder={
                        isEn ? 'e.g., 4 guests, weekend slot...' : 'VD: Tư vấn thêm về bảng giá...'
                      }
                      className={`mt-1.5 w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                        isDark
                          ? 'border-slate-700 bg-slate-900 text-white placeholder:text-slate-500'
                          : 'border-slate-300 bg-white text-[#0B192C] placeholder:text-slate-400'
                      }`}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setWidgetSubmitted(true)}
                    className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: accent }}
                  >
                    <span>{bp.interactiveWidget.submitLabel}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                {widgetSubmitted && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                    <div>
                      <p className="font-semibold">
                        {selectedOption || bp.interactiveWidget.options[0]}
                        {sampleDate ? ` · ${sampleDate}` : ''}
                      </p>
                      <p className="mt-0.5 text-xs opacity-90">
                        {bp.interactiveWidget.confirmationNote}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Clean FAQ Section */}
        <section id="demo-faq" className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">
            {isEn ? 'Frequently Asked Questions' : 'Câu hỏi thường gặp'}
          </h2>
          <div className="mt-6 divide-y divide-current/10 border-y border-current/10">
            {(bp.faqs || []).map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left font-display text-sm font-bold sm:text-base"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className={`mt-2.5 text-sm leading-relaxed ${mutedTextClass}`}>
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Embedded EdgeAudit 0% Source-Code Before/After ROI Report */}
        <div className="mx-auto max-w-6xl px-5 pb-12 sm:px-8">
          <EmbeddedEdgeAuditClientReport
            clientGmail={resolvedClientGmail}
            brandName={bp.brandName}
            targetUrl={resolvedTargetUrl}
            lang={effectiveLang}
            onRequestUpgrade={() => {
              setCompanionTab('next_step');
              setNextStepMode('proposal');
              setDrawerOpen(true);
            }}
          />
        </div>

        {/* Clean Client Footer */}
        <footer className="border-t border-current/10 pb-24 pt-10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 text-xs sm:px-8">
            <div>
              <p className="font-display font-bold">{bp.brandName}</p>
              <p className={`mt-1 ${mutedTextClass}`}>{bp.tagline}</p>
            </div>
            <p className={mutedTextClass}>
              {isEn
                ? `Complimentary Prototype · Ref ${site.requestCode}`
                : `Bản Demo tương tác miễn phí · Hồ sơ ${site.requestCode}`}
            </p>
          </div>
        </footer>
        </div>
      </DemoFeedbackPinOverlay>

      {/* ===================================================================== */}
      {/* QUIET COLLAPSIBLE STUDIO COMPANION DOCK (Zero FOMO, <=12% height)     */}
      {/* ===================================================================== */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2">
        {/* Desktop / Tablet / Mobile preview toggle (visible on wider screens) */}
        <div className="hidden items-center rounded-xl border border-slate-300 bg-white/95 p-1 shadow-lg backdrop-blur-md md:inline-flex">
          <button
            type="button"
            onClick={() => setViewportMode('desktop')}
            aria-label="Desktop preview"
            title="Desktop"
            className={`rounded-lg p-1.5 transition-colors ${
              viewportMode === 'desktop'
                ? 'bg-[#0B192C] text-white'
                : 'text-slate-500 hover:text-[#0B192C]'
            }`}
          >
            <Monitor className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewportMode('tablet')}
            aria-label="Tablet preview"
            title="Tablet (768px)"
            className={`rounded-lg p-1.5 transition-colors ${
              viewportMode === 'tablet'
                ? 'bg-[#0B192C] text-white'
                : 'text-slate-500 hover:text-[#0B192C]'
            }`}
          >
            <Tablet className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewportMode('mobile')}
            aria-label="Mobile preview"
            title="Mobile (390px)"
            className={`rounded-lg p-1.5 transition-colors ${
              viewportMode === 'mobile'
                ? 'bg-[#0B192C] text-white'
                : 'text-slate-500 hover:text-[#0B192C]'
            }`}
          >
            <Smartphone className="h-4 w-4" />
          </button>
        </div>

        {/* Share link quick icon */}
        <button
          type="button"
          onClick={() => void handleCopyShareLink()}
          title={isEn ? 'Share Demo link with your team' : 'Chia sẻ link cho đối tác / đội ngũ'}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white/95 px-3 text-xs font-semibold text-[#0B192C] shadow-lg backdrop-blur-md hover:border-[#0B192C] transition-colors"
        >
          {copiedUrl ? <Check className="h-4 w-4 text-emerald-600" /> : <Share2 className="h-4 w-4" />}
          <span className="hidden sm:inline">
            {copiedUrl
              ? isEn
                ? 'Link copied'
                : 'Đã copy link'
              : isEn
                ? 'Share'
                : 'Chia sẻ'}
          </span>
        </button>

        {/* Primary Quiet Companion Trigger */}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0B192C] px-4 text-xs font-semibold text-white shadow-xl hover:bg-[#132845] transition-colors"
        >
          <FileCheck2 className="h-4 w-4 text-[#C8102E]" />
          <span>
            {isEn ? 'Design Brief & Next Steps' : 'Hồ sơ Thiết kế & Bước tiếp theo'}
          </span>
        </button>
      </div>

      {/* Subtle top-left Admin exit chip ONLY when Admin is signed in */}
      {isAdmin && onExitToPortal && (
        <button
          type="button"
          onClick={onExitToPortal}
          className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white/95 px-3 py-2 text-xs font-semibold text-[#0B192C] shadow-lg backdrop-blur-md hover:border-[#0B192C]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{isEn ? 'Back to Portal' : 'Về Portal'}</span>
        </button>
      )}

      {/* ===================================================================== */}
      {/* TRUST & CONSULTATIVE CONVERSION DRAWER                                */}
      {/* ===================================================================== */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0B192C]/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Design Brief & Next Steps' : 'Hồ sơ Thiết kế & Bước tiếp theo'}
        >
          <div className="flex h-full w-full max-w-lg flex-col bg-white text-[#0B192C] shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-5">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {site.requestCode} · {site.demoId}
                </p>
                <h2 className="mt-1 font-display text-lg font-extrabold text-[#0B192C]">
                  {isEn ? 'Design Brief & Next Steps' : 'Hồ sơ Thiết kế & Bước tiếp theo'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {isEn
                    ? 'Complimentary prototype — inspect the thinking behind it at your own pace.'
                    : 'Bản Demo miễn phí — mời bạn xem lý do thiết kế và chọn bước tiếp theo theo nhịp độ của mình.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close drawer"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0B192C]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 3 Calm Navigation Tabs */}
            <div className="grid grid-cols-3 border-b border-slate-200 bg-[#F8FAFC] px-4 pt-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setCompanionTab('rationale')}
                className={`border-b-2 pb-2.5 pt-2 transition-colors ${
                  companionTab === 'rationale'
                    ? 'border-[#0B192C] text-[#0B192C]'
                    : 'border-transparent text-slate-500 hover:text-[#0B192C]'
                }`}
              >
                {isEn ? 'Why This Design' : 'Vì sao thiết kế vậy'}
              </button>
              <button
                type="button"
                onClick={() => setCompanionTab('roadmap')}
                className={`border-b-2 pb-2.5 pt-2 transition-colors ${
                  companionTab === 'roadmap'
                    ? 'border-[#0B192C] text-[#0B192C]'
                    : 'border-transparent text-slate-500 hover:text-[#0B192C]'
                }`}
              >
                {isEn ? 'Roadmap & Ownership' : 'Lộ trình & Minh bạch'}
              </button>
              <button
                type="button"
                onClick={() => setCompanionTab('next_step')}
                className={`border-b-2 pb-2.5 pt-2 transition-colors ${
                  companionTab === 'next_step'
                    ? 'border-[#C8102E] text-[#C8102E]'
                    : 'border-transparent text-slate-500 hover:text-[#0B192C]'
                }`}
              >
                {isEn ? 'Next Steps' : 'Bước tiếp theo'}
              </button>
            </div>

            {/* Drawer Scroll Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* TAB 1: WHY THIS DESIGN (Empathy & Engineering Proof) */}
              {companionTab === 'rationale' && (
                <div className="space-y-4">
                  <p className="text-xs leading-relaxed text-slate-600">
                    {isEn
                      ? `Every layout choice in this interactive prototype for ${bp.brandName} maps directly to the priorities you shared:`
                      : `Mỗi chi tiết trên bản Demo của ${bp.brandName} đều được cân nhắc trực tiếp từ nhu cầu bạn chia sẻ:`}
                  </p>

                  {(bp.designRationale || []).map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#0B192C] font-mono text-xs font-bold text-white">
                          0{idx + 1}
                        </span>
                        <h3 className="font-display text-sm font-bold text-[#0B192C]">
                          {item.title}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500">
                        <strong className="text-slate-700">
                          {isEn ? 'Your priority: ' : 'Nhu cầu bạn nêu: '}
                        </strong>
                        {item.clientNeed}
                      </p>
                      <p className="text-xs leading-relaxed text-slate-700">
                        <strong className="text-[#0B192C]">
                          {isEn ? 'Design decision: ' : 'Giải pháp áp dụng: '}
                        </strong>
                        {item.designDecision}
                      </p>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => setCompanionTab('roadmap')}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    <span>
                      {isEn
                        ? 'View Transparent Roadmap & Ownership'
                        : 'Xem Lộ trình Triển khai & Quyền sở hữu'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* TAB 2: TRANSPARENT ROADMAP & ZERO-LOCK-IN OWNERSHIP */}
              {companionTab === 'roadmap' && (
                <div className="space-y-5">
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {isEn ? 'Estimated Investment Range' : 'Khoảng đầu tư tham khảo theo hồ sơ'}
                    </p>
                    <p className="mt-1 font-display text-lg font-extrabold text-[#0B192C] tabular-nums">
                      {bp.pricingReference?.estimatedRange}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {bp.pricingReference?.maintenanceHint}
                    </p>
                  </div>

                  <div>
                    <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#0B192C]">
                      <Layers className="h-4 w-4 text-[#C8102E]" />
                      <span>{isEn ? '4-Step Implementation Roadmap' : 'Lộ trình triển khai 4 bước'}</span>
                    </h3>
                    <ol className="mt-3 space-y-2.5">
                      {(bp.roadmap || []).map((step, idx) => (
                        <li
                          key={idx}
                          className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-[#0B192C]">
                              {step.phase}
                            </span>
                            <span className="font-mono text-[11px] font-medium text-slate-500 tabular-nums">
                              {step.duration}
                            </span>
                          </div>
                          <p className="mt-1 leading-relaxed text-slate-600">{step.deliverables}</p>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-emerald-900">
                      <ShieldCheck className="h-4 w-4 text-emerald-700" />
                      <span>
                        {isEn ? 'Clear Ownership & Zero-Pressure Commitment' : 'Cam kết Minh bạch & Quyền sở hữu'}
                      </span>
                    </h3>
                    <ul className="mt-2.5 space-y-2 text-xs text-emerald-900">
                      {(bp.pricingReference?.ownershipGuarantees || []).map((g, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          <span>{g}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* TAB 3: CALM NEXT STEPS AT CLIENT'S OWN PACE */}
              {companionTab === 'next_step' && (
                <div className="space-y-4">
                  {/* Option Selector Cards */}
                  <div className="grid grid-cols-1 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setNextStepMode('proposal');
                        setActionSuccess(null);
                      }}
                      className={`rounded-xl border p-3.5 text-left transition-all ${
                        nextStepMode === 'proposal'
                          ? 'border-[#0B192C] bg-[#0B192C] text-white'
                          : 'border-slate-200 bg-white hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Sparkles
                          className={`h-4 w-4 ${
                            nextStepMode === 'proposal' ? 'text-[#FCA5A5]' : 'text-[#C8102E]'
                          }`}
                        />
                        <span className="font-display text-sm font-bold">
                          {isEn
                            ? 'Direction feels right — Receive Roadmap & Quote'
                            : 'Bản Demo đúng hướng — Nhận lộ trình & Báo giá chi tiết'}
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-xs ${
                          nextStepMode === 'proposal' ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {isEn
                          ? 'Complimentary consultation · No billing or obligation triggered here.'
                          : 'Trao đổi 15 phút qua Zalo hoặc nhận file báo giá rõ ràng · Chưa phát sinh chi phí ngay.'}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setNextStepMode('revision');
                        setActionSuccess(null);
                      }}
                      className={`rounded-xl border p-3.5 text-left transition-all ${
                        nextStepMode === 'revision'
                          ? 'border-[#0B192C] bg-[#0B192C] text-white'
                          : 'border-slate-200 bg-white hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4" />
                        <span className="font-display text-sm font-bold">
                          {isEn
                            ? 'Suggest 1–2 tweaks before deciding'
                            : 'Góp ý 1–2 điểm muốn điều chỉnh thêm'}
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-xs ${
                          nextStepMode === 'revision' ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {isEn
                          ? 'Tell us what colors, sections, or wording you want refined.'
                          : 'Chia sẻ màu sắc, bố cục hoặc mục nào bạn muốn chỉnh sát ý hơn.'}
                      </p>
                    </button>
                  </div>

                  {actionSuccess ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                      <div className="flex items-center gap-2 font-display font-bold">
                        <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                        <span>
                          {actionSuccess === 'request_proposal'
                            ? isEn
                              ? 'Request sent — our studio lead will follow up shortly!'
                              : 'Đã gửi yêu cầu lộ trình & báo giá thành công!'
                            : actionSuccess === 'request_revision'
                              ? isEn
                                ? 'Feedback saved — thank you for shaping this together!'
                                : 'Đã ghi nhận góp ý điều chỉnh của bạn!'
                              : isEn
                                ? 'Complimentary +7 day extension requested!'
                                : 'Đã ghi nhận yêu cầu gia hạn miễn phí +7 ngày!'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-emerald-800">
                        {isEn
                          ? 'We have received your note and will respond via your chosen channel without any pressure.'
                          : 'Chúng tôi đã nhận được thông báo ngay lập tức và sẽ phản hồi qua kênh bạn chọn trong thời gian sớm nhất.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                      {nextStepMode === 'proposal' && (
                        <>
                          <div>
                            <label className="block text-xs font-semibold text-[#0B192C]">
                              {isEn ? 'Preferred contact channel' : 'Bạn muốn nhận trao đổi qua kênh nào?'}
                            </label>
                            <div className="mt-1.5 grid grid-cols-3 gap-2">
                              {['Zalo', 'Email', isEn ? '15m Call' : 'Gọi 15p'].map((ch) => (
                                <button
                                  key={ch}
                                  type="button"
                                  onClick={() => setContactChannel(ch)}
                                  className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                                    contactChannel === ch
                                      ? 'border-[#0B192C] bg-[#0B192C] text-white'
                                      : 'border-slate-300 bg-white text-slate-700'
                                  }`}
                                >
                                  {ch}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#0B192C]">
                              {isEn ? 'Convenient time (Optional)' : 'Khung giờ thuận tiện (Không bắt buộc)'}
                            </label>
                            <input
                              type="text"
                              value={preferredTime}
                              onChange={(e) => setPreferredTime(e.target.value)}
                              placeholder={
                                isEn
                                  ? 'e.g., Tomorrow afternoon 2–5 PM'
                                  : 'VD: Chiều nay 15h–17h hoặc gửi file trước'
                              }
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                            />
                          </div>
                        </>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-[#0B192C]">
                          {nextStepMode === 'revision'
                            ? isEn
                              ? 'What 1–2 things would you like adjusted?'
                              : 'Bạn muốn chỉnh sửa 1–2 điểm nào trên bản Demo?'
                            : isEn
                              ? 'Additional questions or priorities (Optional)'
                              : 'Câu hỏi hoặc hạng mục muốn làm rõ thêm (Không bắt buộc)'}
                        </label>
                        <textarea
                          rows={3}
                          value={clientMessage}
                          onChange={(e) => setClientMessage(e.target.value)}
                          placeholder={
                            nextStepMode === 'revision'
                              ? isEn
                                ? 'e.g., Make the hero tone warmer, add a pricing comparison table...'
                                : 'VD: Muốn thêm mục hình ảnh dự án thực tế và đổi nút bấm sang xanh ngọc...'
                              : isEn
                                ? 'e.g., Want to connect our existing domain and finish before next month.'
                                : 'VD: Muốn hỏi thêm về tiến độ hoàn thiện và gắn tên miền hiện có.'
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={submittingAction}
                        onClick={() =>
                          void handleSubmitClientAction(
                            nextStepMode === 'revision' ? 'request_revision' : 'request_proposal'
                          )
                        }
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 transition-colors"
                      >
                        {submittingAction && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>
                          {nextStepMode === 'revision'
                            ? isEn
                              ? 'Send Revision Notes'
                              : 'Gửi góp ý điều chỉnh'
                            : isEn
                              ? 'Request Roadmap & Quote (Zero Obligation)'
                              : 'Nhận Lộ trình & Báo giá chi tiết (Miễn phí)'}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Option C: Share with partner/team */}
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>
                      {copiedUrl
                        ? isEn
                          ? 'Demo link copied to clipboard'
                          : 'Đã sao chép link bản Demo'
                        : isEn
                          ? 'Copy link to review with partners / team'
                          : 'Sao chép link gửi đối tác / đội ngũ cùng xem'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Graceful Technical Archival Footer (Zero FOMO red ticking clock!) */}
            <div className="border-t border-slate-200 bg-[#F8FAFC] px-6 py-3.5 text-[11px] text-slate-600">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {isEn
                    ? `Complimentary preview hosted until ${formattedExpiry || '7 days'}`
                    : `Bản Demo lưu trữ miễn phí đến ${formattedExpiry || '7 ngày'}`}
                </span>
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={() => {
                    setCompanionTab('next_step');
                    void handleSubmitClientAction('request_extend');
                  }}
                  className="font-semibold text-[#0B192C] underline decoration-slate-400 underline-offset-2 hover:text-[#C8102E]"
                >
                  {isEn ? 'Need more time? Extend free' : 'Cần thêm thời gian? Gia hạn miễn phí'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
