import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  Globe,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { Language } from '../types/ideaForm';
import {
  sanitizeExternalAffiliateUrl,
  type StarterKitAdminConfig,
  type StarterKitOrderStatus,
} from '../types/starterKit';

export interface StarterKitSuccessPageProps {
  token: string;
  sessionId?: string;
  provider?: string;
  lang: Language;
  onBackHome: () => void;
}

interface VerifiedOrderPayload {
  id: string;
  orderCode: string;
  brandName: string;
  industrySlug: string;
  themeId: string;
  paymentProvider: string;
  amountCents: number;
  currency: string;
  status: StarterKitOrderStatus;
  downloadCount: number;
  maxDownloads: number;
  remainingDownloads: number;
  expiresAt: string;
  isExpired: boolean;
  paidAt: string;
  zipFilename: string;
  creditCode: string;
  downloadUrl: string | null;
  affiliate: StarterKitAdminConfig['affiliate'];
  packagingSummary: {
    cfBindingsPreset: string;
    includeGmailGuide: boolean;
    includeAiStudioPrompt: boolean;
    includeGitHubActionsCi: boolean;
    includeCommercialLicense: boolean;
  };
}

export default function StarterKitSuccessPage({
  token,
  sessionId,
  provider,
  lang,
  onBackHome,
}: StarterKitSuccessPageProps) {
  const isEn = lang === 'en';
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<VerifiedOrderPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const verifyOrder = useCallback(async () => {
    if (!token) {
      setErrorMsg(
        isEn ? 'Missing download verification token.' : 'Thiếu mã xác thực đơn hàng (token).'
      );
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({ token });
      if (sessionId) qs.set('session_id', sessionId);
      if (provider) qs.set('provider', provider);

      const resp = await fetch(`/api/starter-kit/verify?${qs.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        order?: VerifiedOrderPayload;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.order) {
        setErrorMsg(
          data.error ||
            (isEn ? 'Order could not be found.' : 'Không tìm thấy đơn hàng Starter Kit.')
        );
        setOrder(null);
      } else {
        setOrder(data.order);
      }
    } catch {
      setErrorMsg(
        isEn
          ? 'Could not reach verification server. Please retry.'
          : 'Không thể kết nối máy chủ xác thực. Vui lòng bấm kiểm tra lại.'
      );
    } finally {
      setLoading(false);
    }
  }, [token, sessionId, provider, isEn]);

  useEffect(() => {
    void verifyOrder();
  }, [verifyOrder]);

  const handleCopyCredit = async () => {
    if (!order?.creditCode) return;
    try {
      await navigator.clipboard.writeText(order.creditCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore
    }
  };

  const safeCfRefUrl = sanitizeExternalAffiliateUrl(order?.affiliate?.cloudflarePartnerRefUrl);
  const safeRegistrarLinks = (order?.affiliate?.domainRegistrarLinks || []).filter((item) =>
    Boolean(sanitizeExternalAffiliateUrl(item.urlWithRefCode))
  );

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-[#0B192C]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Back to DemoWeb0đ' : 'Về trang chủ DemoWeb0đ'}</span>
          </button>
          <span className="font-mono text-xs font-semibold text-slate-500">
            Instant Starter Kit Delivery
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        {loading ? (
          <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-8">
            <Loader2 className="h-7 w-7 animate-spin text-[#C8102E]" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-700">
              {isEn ? 'Verifying your Starter Kit order...' : 'Đang xác thực thanh toán đơn Starter Kit...'}
            </p>
          </div>
        ) : errorMsg || !order ? (
          <div className="rounded-2xl border border-red-200 bg-white p-8 text-center">
            <ShieldAlert className="mx-auto h-10 w-10 text-[#C8102E]" aria-hidden="true" />
            <h1 className="mt-3 font-display text-xl font-extrabold">{errorMsg}</h1>
            <button
              type="button"
              onClick={() => void verifyOrder()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-bold text-white hover:bg-[#162C4A]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Try again' : 'Kiểm tra lại'}</span>
            </button>
          </div>
        ) : (
          <>
            {/* Main Delivery Card */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  {order.status === 'paid' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {isEn ? 'Payment Confirmed · Ready to Download' : 'Thanh toán thành công · Sẵn sàng tải ngay'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                      {isEn ? `Status: ${order.status.toUpperCase()}` : `Trạng thái: ${order.status.toUpperCase()}`}
                    </span>
                  )}

                  <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[#0B192C]">
                    {order.brandName} — Starter Kit
                  </h1>
                  <p className="mt-1 text-xs text-slate-600">
                    {isEn ? 'Order Code:' : 'Mã đơn:'}{' '}
                    <strong className="font-mono text-[#0B192C]">{order.orderCode}</strong> ·{' '}
                    {order.industrySlug} · {order.themeId}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void verifyOrder()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Refresh status' : 'Cập nhật trạng thái'}</span>
                </button>
              </div>

              {order.status === 'paid' && order.downloadUrl ? (
                <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
                      <FileArchive className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                      <span className="font-mono break-all">{order.zipFilename}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-emerald-800">
                      {isEn
                        ? `Downloads remaining: ${order.remainingDownloads} / ${order.maxDownloads} · Preset: ${order.packagingSummary.cfBindingsPreset}`
                        : `Lượt tải còn lại: ${order.remainingDownloads} / ${order.maxDownloads} · Hạ tầng: ${order.packagingSummary.cfBindingsPreset}`}
                    </p>
                  </div>

                  <a
                    href={order.downloadUrl}
                    download={order.zipFilename}
                    data-testid="starter-kit-download-zip-btn"
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#C8102E] px-5 py-2.5 text-xs font-bold text-white shadow hover:bg-[#a60d26] transition-colors"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>{isEn ? 'Download Source .ZIP' : 'Tải Bộ Source (.ZIP) Ngay'}</span>
                  </a>
                </div>
              ) : (
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950 space-y-2">
                  <p className="font-semibold">
                    {order.status === 'pending'
                      ? isEn
                        ? 'Waiting for payment confirmation from gateway...'
                        : 'Đang chờ hệ thống xác nhận giao dịch thanh toán...'
                      : isEn
                        ? 'This download link is currently unavailable or reached its limit.'
                        : 'Liên kết tải xuống đã hết lượt, hết hạn hoặc chưa thanh toán.'}
                  </p>
                  <p className="text-amber-800">
                    {isEn
                      ? 'If you just completed VietQR or card payment, wait 5 seconds and click "Refresh status" above.'
                      : 'Nếu bạn vừa chuyển khoản VietQR hoặc thanh toán thẻ, hãy đợi 5 giây rồi bấm "Cập nhật trạng thái" bên trên.'}
                  </p>
                </div>
              )}

              {order.creditCode && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-xs">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
                    <span>
                      {isEn
                        ? '100% Upgrade Credit Voucher:'
                        : 'Mã hoàn 100% phí khi nâng cấp lên bản Fullstack:'}{' '}
                      <strong className="font-mono text-[#0B192C]">{order.creditCode}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyCredit()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-[#0B192C]"
                  >
                    {copiedCode ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
            </section>

            {/* 4-Step 1-Gmail Quick Launch Guide */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
                {isEn
                  ? '4-Step Launch with 1 Single Gmail Account'
                  : 'Lộ trình 4 bước khởi chạy chỉ với 1 Tài khoản Gmail duy nhất'}
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                {isEn
                  ? 'Full detailed instructions are also inside README_START_HERE.md & CLOUDFLARE_DEPLOY.md in your .zip.'
                  : 'Hướng dẫn chi tiết kèm câu lệnh từng bước đã có sẵn trong file README_START_HERE.md và CLOUDFLARE_DEPLOY.md bên trong gói .zip.'}
              </p>

              <ol className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <li className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3.5">
                  <p className="font-bold text-[#C8102E]">01 · Google AI Studio (Gmail)</p>
                  <p className="mt-1 text-slate-600 leading-relaxed">
                    {isEn
                      ? 'Sign in at aistudio.google.com with Gmail, configure Secrets from .env.example, and paste AI_STUDIO_BUILD_PROMPT.md to customize freely.'
                      : 'Đăng nhập aistudio.google.com bằng Gmail, nạp biến từ .env.example vào mục Settings/Secrets và dán AI_STUDIO_BUILD_PROMPT.md để AI sửa web theo ý bạn.'}
                  </p>
                </li>
                <li className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3.5">
                  <p className="font-bold text-[#0B192C]">02 · GitHub (Continue with Google)</p>
                  <p className="mt-1 text-slate-600 leading-relaxed">
                    {isEn
                      ? 'Create a free private GitHub repository using the same Gmail account and push or save your source code.'
                      : 'Tạo tài khoản GitHub bằng chính Gmail đó -> tạo Repo Private lưu giữ 100% mã nguồn của riêng bạn.'}
                  </p>
                </li>
                <li className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3.5">
                  <p className="font-bold text-[#0B192C]">03 · Cloudflare Workers (Sign up with Google)</p>
                  <p className="mt-1 text-slate-600 leading-relaxed">
                    {isEn
                      ? 'Connect GitHub to Cloudflare Workers & Pages to publish your site globally with 0 VND hosting cost.'
                      : 'Đăng ký Cloudflare bằng Gmail -> Connect to Git -> Deploy tự động lên mạng biên toàn cầu, miễn phí lưu trữ.'}
                  </p>
                  {safeCfRefUrl && (
                    <a
                      href={safeCfRefUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-[#C8102E] hover:underline"
                    >
                      <span>{isEn ? 'Open Cloudflare Sign-Up' : 'Mở trang đăng ký Cloudflare'}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </li>
                <li className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3.5">
                  <p className="font-bold text-[#0B192C]">04 · Custom Domain & 1-Click SSL</p>
                  <p className="mt-1 text-slate-600 leading-relaxed">
                    {isEn
                      ? 'Point your brand domain directly in Cloudflare Workers Settings -> Domains & Routes for automatic HTTPS.'
                      : 'Mua tên miền riêng bên dưới và bấm Add Custom Domain trong Cloudflare Worker là có ngay ổ khóa HTTPS xanh.'}
                  </p>
                </li>
              </ol>
            </section>

            {/* Domain Registrar Reference-Code Recommendations */}
            {order.affiliate?.includeDomainAffiliateSection && safeRegistrarLinks.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2">
                  <Globe className="h-5 w-5 text-[#C8102E]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
                    {isEn
                      ? 'Recommended Domain Registrars (Partner Links)'
                      : 'Gợi ý Mua Domain Riêng Chuẩn Tốc Độ (Link Reference-Code)'}
                  </h2>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {safeRegistrarLinks.map((item, idx) => {
                    const href = sanitizeExternalAffiliateUrl(item.urlWithRefCode);
                    return (
                      <a
                        key={`${item.providerName}-${idx}`}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 hover:border-[#0B192C] transition-colors"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold text-[#0B192C]">
                              {item.providerName}
                            </span>
                            {item.recommended && (
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#C8102E]">
                                {isEn ? 'Top Pick' : 'Khuyên dùng'}
                              </span>
                            )}
                          </div>
                          {item.noteVi && (
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                              {item.noteVi}
                            </p>
                          )}
                        </div>
                        <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#0B192C] group-hover:text-[#C8102E]">
                          <span>{isEn ? 'Register Domain' : 'Kiểm tra tên miền'}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </span>
                      </a>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
