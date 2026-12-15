import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Globe,
  Loader2,
  MailCheck,
  MessageCircle,
  Printer,
  RotateCcw,
  Send,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { trackContactZaloClick } from '../services/analyticsService';
import { sendVerificationCodeAtEdge, verifyEmailCodeAtEdge } from '../services/edgeApiService';
import { APP_DOMAIN, ProjectIdentity, SubmittedRecord } from '../types/ideaForm';
import {
  buildZaloFastTrackMessage,
  computeInstantPackageEstimate,
  isValidZaloNumber,
} from '../utils/packageEstimator';
import {
  buildZaloContactUrl,
  buildZaloPrefillMessage,
} from '../utils/zaloDeepLink';
import {
  downloadTextFile,
  generateClientSummaryText,
  resolveContactChannelLabel,
  resolveDesignBudgetLabel,
  resolveVisualStyleLabel,
  resolveWebsiteTypeLabel,
  slugifyVietnamese,
} from '../utils/promptGenerator';

import type { DemoThemeId } from '../types/demoEngine';
import type { ThankYouSketchState } from '../demoEngine/ThankYouSketchCard';

const ThankYouSketchCard = lazy(() => import('../demoEngine/ThankYouSketchCard'));

interface ThankYouViewProps {
  record: SubmittedRecord;
  cooldownRemainingMs?: number;
  cooldownHours?: number;
  sketchState?: ThankYouSketchState;
  onSketchThemeChange?: (themeId: DemoThemeId) => void;
  onOpenSketchRoute?: (token: string) => void;
  onCreateNew: () => void;
  onOpenPlaybook: () => void;
  onOpenClientPortal?: (token: string) => void;
}

function formatCooldownRemaining(ms: number, isEn: boolean): string {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (isEn) {
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  }
  return hours > 0 ? `${hours}g ${mins}p` : `${mins} phút`;
}

export function ThankYouView({
  record,
  cooldownRemainingMs = 0,
  cooldownHours = 24,
  sketchState,
  onSketchThemeChange,
  onOpenSketchRoute,
  onCreateNew,
  onOpenPlaybook,
  onOpenClientPortal,
}: ThankYouViewProps) {
  const { lang, t, catalog, isAdmin, siteSettings, adminSettings } = useAppContext();
  const { formData, requestCode, submittedAt } = record;
  const isEn = lang === 'en';
  const isCreateNewLocked = !isAdmin && cooldownHours > 0 && cooldownRemainingMs > 0;

  const hasEmail = Boolean(formData.email && formData.email.includes('@'));
  const showVerificationCard = Boolean(siteSettings.security?.enableEmailVerification && hasEmail);

  const [challengeToken, setChallengeToken] = useState<string>('');
  const [sandboxCodeHint, setSandboxCodeHint] = useState<string>('');
  const [codeInput, setCodeInput] = useState<string>('');
  const [sendingCode, setSendingCode] = useState<boolean>(false);
  const [verifyingCode, setVerifyingCode] = useState<boolean>(false);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifiedIdentity, setVerifiedIdentity] = useState<ProjectIdentity | null>(null);
  const [emailDeliveredLive, setEmailDeliveredLive] = useState<boolean>(false);
  const [copiedZaloMsg, setCopiedZaloMsg] = useState<boolean>(false);
  const [copiedTrackingLink, setCopiedTrackingLink] = useState<boolean>(false);
  const [copiedAutoDemoLink, setCopiedAutoDemoLink] = useState<boolean>(false);

  const liveCloudflareDemoUrl = useMemo(() => {
    const raw = (record.autoDemoUrl || '').trim();
    if (!raw) return '';
    return raw;
  }, [record.autoDemoUrl]);

  const handleCopyAutoDemoUrl = async () => {
    if (!liveCloudflareDemoUrl) return;
    try {
      await navigator.clipboard.writeText(liveCloudflareDemoUrl);
      setCopiedAutoDemoLink(true);
      window.setTimeout(() => setCopiedAutoDemoLink(false), 3000);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const publicTrackingUrl = useMemo(() => {
    if (!record.portalAccessToken) return '';
    try {
      return `${window.location.origin}/client/${encodeURIComponent(record.portalAccessToken)}`;
    } catch {
      return `https://${APP_DOMAIN}/client/${encodeURIComponent(record.portalAccessToken)}`;
    }
  }, [record.portalAccessToken]);

  const handleCopyTrackingUrl = async () => {
    if (!publicTrackingUrl) return;
    try {
      await navigator.clipboard.writeText(publicTrackingUrl);
      setCopiedTrackingLink(true);
      window.setTimeout(() => setCopiedTrackingLink(false), 3000);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const estimate = useMemo(
    () => computeInstantPackageEstimate(formData, lang),
    [formData, lang]
  );
  const hasValidZalo = useMemo(
    () => isValidZaloNumber(siteSettings.contactZalo),
    [siteSettings.contactZalo]
  );
  const zaloDirectUrl = useMemo(
    () => (hasValidZalo ? buildZaloContactUrl(siteSettings.contactZalo) : ''),
    [hasValidZalo, siteSettings.contactZalo]
  );
  const zaloFastTrackText = useMemo(
    () =>
      buildZaloFastTrackMessage(record, estimate, lang) ||
      buildZaloPrefillMessage({
        requestCode,
        brandName: formData.brandName,
        action: 'demo_request',
        dealUrl: publicTrackingUrl || undefined,
      }),
    [record, estimate, lang, requestCode, formData.brandName, publicTrackingUrl]
  );

  const handleCopyZaloMessage = async () => {
    try {
      await navigator.clipboard.writeText(zaloFastTrackText);
      setCopiedZaloMsg(true);
      window.setTimeout(() => setCopiedZaloMsg(false), 3200);
    } catch {
      // Ignore clipboard restriction
    }
  };

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleSendCode = async () => {
    if (!hasEmail || sendingCode || resendCooldown > 0) return;
    setSendingCode(true);
    setVerifyError(null);
    try {
      const res = await sendVerificationCodeAtEdge({
        requestCode,
        email: formData.email,
        fullName: formData.fullName,
        brandName: formData.brandName,
        lang,
        emailProvider: adminSettings.demoFactory.emailProvider,
        senderEmail: adminSettings.demoFactory.senderEmail,
        simulateSandbox: false,
      });
      setChallengeToken(res.challengeToken);
      setEmailDeliveredLive(res.delivered);
      setSandboxCodeHint(res.sandboxPreviewCode || '');
      setResendCooldown(60);
    } catch (err) {
      setVerifyError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not send verification code. Please try again.'
            : 'Chưa thể gửi mã xác minh. Vui lòng thử lại sau ít phút.'
      );
    } finally {
      setSendingCode(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!challengeToken || codeInput.replace(/\D/g, '').length !== 6) {
      setVerifyError(
        isEn
          ? 'Please enter the full 6-digit verification code.'
          : 'Vui lòng nhập đủ 6 chữ số xác nhận.'
      );
      return;
    }
    setVerifyingCode(true);
    setVerifyError(null);
    try {
      const res = await verifyEmailCodeAtEdge({
        challengeToken,
        code: codeInput,
        requestCode,
        email: formData.email,
        phoneZalo: formData.phoneZalo,
        fullName: formData.fullName,
        brandName: formData.brandName,
        formData,
        lang,
        superAdminEmail: adminSettings.demoFactory.superAdminEmail,
        emailProvider: adminSettings.demoFactory.emailProvider,
        senderEmail: adminSettings.demoFactory.senderEmail,
        baseDomain: adminSettings.demoFactory.wildcardBaseDomain || 'duyvo.win',
      });
      setVerifiedIdentity(res.projectIdentity);
    } catch (err) {
      setVerifyError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Verification code is invalid or expired.'
            : 'Mã xác minh chưa đúng hoặc đã hết hạn.'
      );
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleDownloadClientTxt = () => {
    const content = generateClientSummaryText(formData, catalog, lang, requestCode);
    const slug = slugifyVietnamese(formData.brandName || formData.fullName);
    const prefix = lang === 'en' ? 'brief-summary' : 'tom-tat-yeu-cau';
    downloadTextFile(content, `${prefix}-${slug}.txt`, 'text/plain;charset=utf-8');
  };

  return (
    <div data-testid="thank-you-view" className="space-y-8">
      {/* Strictly Client-Facing Studio Confirmation Header */}
      <div className="text-center sm:text-left">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>

        <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl text-balance">
          {t.thankYou.titlePrefix} {formData.fullName.trim() || (isEn ? 'friend' : 'bạn')}{' '}
          {t.thankYou.titleSuffix}
        </h2>

        <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
          {t.thankYou.messagePrefix}{' '}
          <strong className="font-semibold text-[#0B192C] tabular-nums">
            {resolveContactChannelLabel(formData.contactChannel, lang)}: {formData.phoneZalo}
          </strong>{' '}
          {t.thankYou.messageSuffix}
        </p>

        <p className="mt-3 text-xs text-slate-500 tabular-nums">
          <span>{t.thankYou.requestCode}: </span>
          <span className="font-mono font-semibold text-[#0B192C]">{requestCode}</span>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          <span>
            {t.thankYou.submittedAt}{' '}
            {new Date(submittedAt).toLocaleString(isEn ? 'en-US' : 'vi-VN')}
          </span>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          <span>{APP_DOMAIN}</span>
        </p>
      </div>

      {/* Instant Live Cloudflare Auto-Demo Card (P1–P3 provisioned) or quiet static showcase (P4) */}
      {liveCloudflareDemoUrl && record.intentTier !== 'P4_NOISE_TEST' ? (
        <section
          data-testid="instant-cloudflare-demo-card"
          className="no-print overflow-hidden rounded-xl border border-[#C8102E]/25 bg-gradient-to-br from-[#FFF9F9] via-white to-[#F8FAFC] p-5 sm:p-6 shadow-sm"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C8102E]">
                <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'INSTANT LIVE CLOUDFLARE EDGE DEMO'
                    : 'BẢN DEMO SỐNG CLOUDFLARE EDGE ĐÃ SẴN SÀNG'}
                </span>
              </div>
              <h3 className="font-display text-lg font-extrabold tracking-tight text-[#0B192C]">
                {isEn
                  ? `Live interactive demo created for ${formData.brandName || formData.fullName}`
                  : `Bản Demo tương tác riêng cho ${formData.brandName || formData.fullName} đã khởi chạy!`}
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 max-w-2xl">
                {isEn
                  ? 'Your live preview is already running on Cloudflare Edge so you can inspect the layout on mobile/desktop right away and share it with your team.'
                  : 'Hệ thống đã tự động dựng sẵn bản Demo mang tên thương hiệu & cấu trúc ngành của bạn trên Cloudflare Edge. Bạn có thể bấm xem ngay trên điện thoại hoặc gửi link cho đồng đội góp ý.'}
              </p>
              <p
                className="pt-0.5 truncate font-mono text-xs font-medium text-[#0B192C]"
                title={liveCloudflareDemoUrl}
              >
                {liveCloudflareDemoUrl}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <a
              href={liveCloudflareDemoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#A50D26] transition-colors whitespace-nowrap"
            >
              <span>{isEn ? 'Open Live Demo Now' : 'Mở xem Demo ngay'}</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={() => void handleCopyAutoDemoUrl()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap"
            >
              {copiedAutoDemoLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>{isEn ? 'Demo Link Copied!' : 'Đã chép link Demo!'}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{isEn ? 'Copy Link for Team' : 'Copy link gửi đồng đội'}</span>
                </>
              )}
            </button>

            {hasValidZalo && (
              <a
                href={zaloDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackContactZaloClick('thank_you', lang);
                  try {
                    const msgWithDemo = `${zaloFastTrackText}\nLink Demo: ${liveCloudflareDemoUrl}`;
                    void navigator.clipboard.writeText(msgWithDemo);
                    setCopiedZaloMsg(true);
                    window.setTimeout(() => setCopiedZaloMsg(false), 3200);
                  } catch {
                    void handleCopyZaloMessage();
                  }
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0068FF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0057D9] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isEn ? 'Send Code & Chat on Zalo' : 'Gửi mã & trao đổi qua Zalo'}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            )}

            {record.dealRoomUrl && (
              <a
                href={record.dealRoomUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap"
              >
                <span>{isEn ? 'Open Proposal Room' : 'Xem phòng duyệt & báo giá'}</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            )}
          </div>
        </section>
      ) : record.intentTier === 'P4_NOISE_TEST' ? (
        <section className="no-print rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                {isEn ? 'INTERACTIVE SHOWCASE GALLERY' : 'THƯ VIỆN MẪU TƯƠNG TÁC THAM KHẢO'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isEn
                  ? 'While our team reviews your request, feel free to explore our ready-to-click showcase templates.'
                  : 'Trong lúc chờ trao đổi thêm thông tin chi tiết, bạn có thể bấm trải nghiệm trước kho mẫu giao diện tương tác của Studio.'}
              </p>
            </div>
            <a
              href="/mau/minimal_modern"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{isEn ? 'Browse Sample Demos' : 'Xem kho mẫu giao diện'}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </section>
      ) : null}

      {/* Instant Personalized Demo Sketch Preview (Lazy-loaded, hidden silently on error) */}
      {sketchState && sketchState.status !== 'idle' && sketchState.status !== 'error' && (
        <Suspense fallback={null}>
          <ThankYouSketchCard
            sketchState={sketchState}
            lang={lang}
            onThemeChanged={onSketchThemeChange}
            onOpenFullScreen={onOpenSketchRoute}
          />
        </Suspense>
      )}

      {/* Optional Brief Enrichment Card for Quick / Partial Submissions */}
      {/* TODO(intake-enrichment): Add token-scoped PATCH endpoint to append optional brief fields onto an existing quick/partial submission without overwriting unauthenticated records. */}
      {(record.intakeMode === 'quick' || record.intakeMode === 'partial') && (
        <section className="no-print rounded-xl border border-sky-200 bg-sky-50/70 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-800">
                {isEn ? 'OPTIONAL DETAIL BOOST' : 'TÙY CHỌN MỞ RỘNG'}
              </p>
              <h3 className="mt-1 font-display text-sm sm:text-base font-bold text-[#0B192C]">
                {isEn
                  ? 'Add more details for a closer Demo (optional)'
                  : 'Bổ sung chi tiết để Demo sát ý hơn (không bắt buộc)'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isEn
                  ? `Want to send your logo, reference websites, or preferred colors? Drop them on Zalo with code ${requestCode} and our designer will attach them right into your Demo.`
                  : `Nếu có sẵn logo, link web mẫu yêu thích hoặc màu thương hiệu, bạn có thể gửi nhanh qua Zalo kèm mã ${requestCode} để thiết kế dựng Demo sát ý ngay lần đầu.`}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <a
                href={zaloDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackContactZaloClick('thank_you', lang);
                  void handleCopyZaloMessage();
                }}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#0068FF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0057D9] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Send extras via Zalo' : 'Bổ sung qua Zalo'}</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Phase 2.3: Live 24–48h Demo Progress Tracking Link Card */}
      {record.portalAccessToken && publicTrackingUrl && (
        <section className="no-print rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-800">
                {isEn ? 'LIVE 24–48H DEMO TRACKER' : 'LINK THEO DÕI TIẾN ĐỘ BẢN DEMO 24–48H'}
              </p>
              <h3 className="mt-1 font-display text-sm sm:text-base font-bold text-[#0B192C]">
                {isEn
                  ? 'Bookmark your private progress tracker — no login required'
                  : 'Lưu đường link riêng để xem tiến độ dựng Demo theo thời gian thực'}
              </h3>
              <p className="mt-1 truncate font-mono text-xs text-slate-700" title={publicTrackingUrl}>
                {publicTrackingUrl}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyTrackingUrl()}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap"
              >
                {copiedTrackingLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>{isEn ? 'Copied Link' : 'Đã sao chép link'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Copy Tracker Link' : 'Chép link theo dõi'}</span>
                  </>
                )}
              </button>

              {onOpenClientPortal ? (
                <button
                  type="button"
                  onClick={() => onOpenClientPortal(record.portalAccessToken!)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132845] transition-colors whitespace-nowrap"
                >
                  <span>{isEn ? 'Open Progress Tracker' : 'Xem tiến độ ngay'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <a
                  href={publicTrackingUrl}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132845] transition-colors whitespace-nowrap"
                >
                  <span>{isEn ? 'Open Progress Tracker' : 'Xem tiến độ ngay'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {/* High-Conversion Studio Fast-Track Zalo Card */}
      {hasValidZalo && (
        <section className="no-print overflow-hidden rounded-xl border border-[#0B192C]/15 bg-[#0B192C] text-white">
          <div className="grid grid-cols-1 divide-y divide-white/10 md:grid-cols-12 md:divide-y-0 md:divide-x">
            <div className="p-5 sm:p-6 md:col-span-7 space-y-2.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
                {isEn ? 'PRIORITY STUDIO FAST-TRACK' : 'CHỐT LỊCH ƯU TIÊN TRỰC TIẾP'}
              </p>
              <h3 className="font-display text-lg font-bold tracking-tight text-white">
                {isEn
                  ? 'Want your complimentary Demo even faster?'
                  : 'Nhận bản Demo tương tác sớm hơn qua Zalo Studio'}
              </h3>
              <p className="text-xs leading-relaxed text-slate-300">
                {isEn
                  ? 'Click below to auto-copy your formatted brief code and open Zalo directly with our lead architect — zero need to re-explain your requirements.'
                  : 'Bấm nút bên cạnh để tự động sao chép mã hồ sơ & tóm tắt gói dự kiến, sau đó mở thẳng Zalo trao đổi 1-1 với người thiết kế chính — không cần trình bày lại từ đầu.'}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-slate-300 tabular-nums">
                <span>
                  {isEn ? 'Estimated tier:' : 'Gói dự kiến:'}{' '}
                  <strong className="font-semibold text-white">{estimate.tierName}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isEn ? 'Demo ETA:' : 'Mốc Demo:'}{' '}
                  <strong className="font-semibold text-white">{estimate.demoEtaLabel}</strong>
                </span>
              </div>
            </div>

            <div className="p-5 sm:p-6 md:col-span-5 flex flex-col justify-center gap-2.5 bg-white/[0.03]">
              <a
                href={zaloDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackContactZaloClick('thank_you', lang);
                  void handleCopyZaloMessage();
                }}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#A50D26] active:scale-[0.99] whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isEn ? 'Fast-Track via Zalo Now' : 'Nhắn Zalo ưu tiên ngay'}
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={() => void handleCopyZaloMessage()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
              >
                {copiedZaloMsg ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span className="truncate">
                      {isEn
                        ? 'Copied brief summary — paste into Zalo!'
                        : 'Đã chép mã hồ sơ — chỉ cần dán vào Zalo!'}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {isEn
                        ? `Copy brief summary (${requestCode})`
                        : `Sao chép tóm tắt gửi Zalo (${requestCode})`}
                    </span>
                  </>
                )}
              </button>

              <p className="text-center text-[11px] text-slate-400 tabular-nums">
                Zalo Studio: <strong className="text-slate-200">{siteSettings.contactZalo}</strong>
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Layer 1 Anti-Spam & Priority Verification Card */}
      {showVerificationCard && (
        <div className="no-print rounded-xl border border-slate-200/90 bg-[#FAFBFD] p-5">
          {verifiedIdentity ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-emerald-700">
                <MailCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold">
                  {isEn
                    ? 'Email verified — your complimentary Demo is now prioritized'
                    : 'Đã xác nhận Email chính chủ — hồ sơ được ưu tiên dựng Demo riêng'}
                </h3>
              </div>
              <p className="text-sm leading-relaxed text-slate-600">
                {isEn
                  ? 'Our studio lead has been notified immediately. Once your tailored interactive prototype is reviewed and published, we will send the private preview link directly to your Email and Zalo.'
                  : 'Hệ thống đã gửi thông báo ưu tiên đến đội ngũ thiết kế. Ngay khi bản Demo tương tác riêng cho thương hiệu của bạn sẵn sàng, link xem thử sẽ được gửi tới Email và Zalo của bạn.'}
              </p>
              <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-600">
                <span className="font-medium text-[#0B192C]">
                  {isEn ? 'Reserved private Demo address: ' : 'Địa chỉ xem Demo dự kiến của bạn: '}
                </span>
                <span className="font-mono text-[#0B192C]">{verifiedIdentity.subdomainUrl}</span>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn
                      ? 'Confirm your email to prioritize your complimentary interactive Demo'
                      : 'Xác nhận Email trong 15 giây để ưu tiên dựng bản Demo riêng miễn phí'}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {isEn
                      ? `Quick verification prevents automated spam and ensures we send your custom Demo link directly to ${formData.email}. Zero payment or obligation.`
                      : `Bước xác minh nhỏ giúp tránh spam tự động và đảm bảo chúng tôi gửi link bản Demo riêng tới đúng hộp thư ${formData.email}. Hoàn toàn miễn phí, không ràng buộc.`}
                  </p>
                </div>
                {!challengeToken && (
                  <button
                    type="button"
                    disabled={sendingCode}
                    onClick={() => void handleSendCode()}
                    className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    {sendingCode ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isEn ? 'Send 6-digit code' : 'Gửi mã 6 số tới Email'}
                    </span>
                  </button>
                )}
              </div>

              {challengeToken && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder={isEn ? 'Enter 6-digit code' : 'Nhập mã 6 chữ số'}
                      className="min-h-[44px] w-full sm:w-44 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-base sm:text-sm tracking-widest text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={verifyingCode || codeInput.length !== 6}
                      onClick={() => void handleVerifyCode()}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132845] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      {verifyingCode && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>{isEn ? 'Confirm Email' : 'Xác nhận ngay'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={sendingCode || resendCooldown > 0}
                      onClick={() => void handleSendCode()}
                      className="min-h-[40px] text-xs font-medium text-slate-500 hover:text-[#0B192C] disabled:opacity-50 tabular-nums"
                    >
                      {resendCooldown > 0
                        ? isEn
                          ? `Resend in ${resendCooldown}s`
                          : `Gửi lại sau ${resendCooldown}s`
                        : isEn
                          ? 'Resend code'
                          : 'Gửi lại mã'}
                    </button>
                  </div>

                  {emailDeliveredLive ? (
                    <p className="text-xs text-emerald-700">
                      {isEn
                        ? `We sent a 6-digit code to ${formData.email}. Please check your inbox or spam folder.`
                        : `Đã gửi mã 6 số tới ${formData.email}. Bạn vui lòng kiểm tra hộp thư đến (hoặc mục Spam).`}
                    </p>
                  ) : isAdmin && sandboxCodeHint ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-600">
                      <span>
                        {isEn ? 'Verification code: ' : 'Mã xác nhận: '}
                        <strong className="font-mono text-[#0B192C]">{sandboxCodeHint}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setCodeInput(sandboxCodeHint)}
                        className="font-semibold text-[#C8102E] hover:underline"
                      >
                        {isEn ? 'Auto-fill' : 'Điền nhanh'}
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600">
                      {isEn
                        ? `Please check your inbox at ${formData.email} or reach us directly via Zalo for instant confirmation.`
                        : `Vui lòng kiểm tra hộp thư ${formData.email} hoặc nhắn trực tiếp qua Zalo để được xác nhận ngay.`}
                    </p>
                  )}
                </div>
              )}

              {verifyError && (
                <p role="alert" className="text-xs font-medium text-[#C8102E]">
                  {verifyError}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Concise Client Summary */}
      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5">
        <h3 className="font-display text-sm font-bold text-[#0B192C]">{t.thankYou.summaryTitle}</h3>
        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">{t.step3.brandLabel}</dt>
            <dd className="mt-0.5 font-medium text-[#0B192C]">{formData.brandName}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{t.step3.typeLabel}</dt>
            <dd className="mt-0.5 font-medium text-[#0B192C]">
              {resolveWebsiteTypeLabel(catalog, formData.websiteType, lang)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{t.step3.styleLabel}</dt>
            <dd className="mt-0.5 font-medium text-[#0B192C]">
              {resolveVisualStyleLabel(catalog, formData.visualStyle, lang)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{t.step3.budgetLabel}</dt>
            <dd className="mt-0.5 font-medium text-[#0B192C] tabular-nums">
              {resolveDesignBudgetLabel(catalog, formData.designBudget, lang)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Client Actions */}
      <div className="no-print grid grid-cols-1 gap-2.5 border-t border-slate-200 pt-6 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <button
          type="button"
          onClick={handleDownloadClientTxt}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#132845] transition-colors whitespace-nowrap shrink-0"
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span>{t.thankYou.downloadTxtBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap shrink-0"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>{t.thankYou.printBtn}</span>
        </button>

        <button
          type="button"
          onClick={onOpenPlaybook}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap shrink-0"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>{t.thankYou.openGuideBtn}</span>
        </button>

        <button
          type="button"
          disabled={isCreateNewLocked}
          onClick={onCreateNew}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 sm:ml-auto ${
            isCreateNewLocked
              ? 'border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed'
              : 'border-slate-300 bg-white text-slate-700 hover:border-[#0B192C] hover:text-[#0B192C]'
          }`}
        >
          {isCreateNewLocked ? (
            <>
              <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span className="tabular-nums">
                {isEn
                  ? `New request in ${formatCooldownRemaining(cooldownRemainingMs, true)}`
                  : `Gửi yêu cầu mới sau ${formatCooldownRemaining(cooldownRemainingMs, false)}`}
              </span>
            </>
          ) : (
            <>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{t.thankYou.createNewBtn}</span>
            </>
          )}
        </button>
      </div>

      {isCreateNewLocked && (
        <p className="no-print text-xs leading-relaxed text-slate-500">
          {isEn ? (
            <>
              To prevent spam and ensure quality demo builds, each client can submit one new brief
              every <span className="font-mono tabular-nums">{cooldownHours}h</span>. Need to add
              details to <span className="font-mono font-medium text-[#0B192C]">{requestCode}</span>
              ? Message us directly via Zalo{' '}
              <span className="font-medium text-[#0B192C] tabular-nums">
                {siteSettings.contactZalo}
              </span>
              .
            </>
          ) : (
            <>
              Để tránh spam và đảm bảo chất lượng bản Demo riêng cho từng khách hàng, mỗi khách cần
              chờ <span className="font-mono tabular-nums">{cooldownHours} giờ</span> trước khi tạo
              yêu cầu mới. Nếu cần bổ sung gấp cho hồ sơ{' '}
              <span className="font-mono font-medium text-[#0B192C]">{requestCode}</span>, bạn cứ
              nhắn trực tiếp qua Zalo{' '}
              <span className="font-medium text-[#0B192C] tabular-nums">
                {siteSettings.contactZalo}
              </span>
              .
            </>
          )}
        </p>
      )}

    </div>
  );
}
