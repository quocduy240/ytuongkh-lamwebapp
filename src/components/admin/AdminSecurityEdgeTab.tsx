import { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Database,
  GitBranch,
  Image as ImageIcon,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  Send,
  Shield,
  Webhook,
} from 'lucide-react';
import { isSandboxWebhookUrl, submitToWebhook } from '../../config/webhook';
import { WebhookMonitorWidget } from './WebhookMonitorWidget';
import { useAppContext } from '../../context/AppContext';
import { DEFAULT_ADMIN_SETTINGS } from '../../data/adminDefaultConfig';
import { DEFAULT_SITE_SETTINGS } from '../../data/defaultConfig';
import { getMockIdeaFormData } from '../../data/mockData';
import { sendFactoryEmailAtEdge } from '../../services/edgeApiService';
import { saveAdminSettingsDoc, savePublicConfigDoc } from '../../services/firestoreService';
import {
  AdminSecurityEdgeConfig,
  ApprovalMode,
  DemoFactoryConfig,
  EmailProviderMode,
  ImageCompressionConfig,
  PublicSecurityConfig,
  WebhookDeliveryMode,
} from '../../types/ideaForm';
import { generateAIStudioPrompt } from '../../utils/promptGenerator';

interface AdminSecurityEdgeTabProps {
  onNotify: (msg: string) => void;
}

export function AdminSecurityEdgeTab({ onNotify }: AdminSecurityEdgeTabProps) {
  const {
    lang,
    t,
    user,
    siteSettings,
    adminSettings,
    catalog,
    edgeStatus,
    refreshEdgeStatus,
    resetMockData,
  } = useAppContext();

  const isEn = lang === 'en';

  const [compressionDraft, setCompressionDraft] = useState<ImageCompressionConfig>(
    siteSettings.compression
  );
  const [publicSecDraft, setPublicSecDraft] = useState<PublicSecurityConfig>(
    siteSettings.security
  );
  const [adminSecDraft, setAdminSecDraft] = useState<AdminSecurityEdgeConfig>(
    adminSettings.securityEdge
  );
  const [demoFactoryDraft, setDemoFactoryDraft] = useState<DemoFactoryConfig>(
    adminSettings.demoFactory
  );
  const [webhookUrl, setWebhookUrl] = useState(adminSettings.webhookUrl);
  const [webhookMode, setWebhookMode] = useState<WebhookDeliveryMode>(
    adminSettings.webhookDeliveryMode
  );
  const [enableAutoWebhook, setEnableAutoWebhook] = useState(adminSettings.enableAutoWebhook);
  const [allowedHostsText, setAllowedHostsText] = useState(
    adminSettings.securityEdge.allowedWebhookHosts.join(', ')
  );

  const [saving, setSaving] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [copiedCli, setCopiedCli] = useState(false);

  useEffect(() => {
    setCompressionDraft(siteSettings.compression);
    setPublicSecDraft(siteSettings.security);
  }, [siteSettings]);

  useEffect(() => {
    setAdminSecDraft(adminSettings.securityEdge);
    setDemoFactoryDraft(adminSettings.demoFactory);
    setWebhookUrl(adminSettings.webhookUrl);
    setWebhookMode(adminSettings.webhookDeliveryMode);
    setEnableAutoWebhook(adminSettings.enableAutoWebhook);
    setAllowedHostsText(adminSettings.securityEdge.allowedWebhookHosts.join(', '));
  }, [adminSettings]);

  const handleSaveAll = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const parsedHosts = allowedHostsText
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean);

      const syncedPublicSecurity: PublicSecurityConfig = {
        ...publicSecDraft,
        enablePiiEncryption: adminSecDraft.enablePiiEncryption,
        enableAntiScraper: adminSecDraft.enableAntiScraper,
        enableEmailVerification: demoFactoryDraft.requireEmailVerification,
      };

      const syncedAdminSecurity: AdminSecurityEdgeConfig = {
        ...adminSecDraft,
        enableTurnstileVerification: publicSecDraft.enableTurnstile,
        allowedWebhookHosts: parsedHosts,
      };

      await Promise.all([
        savePublicConfigDoc(
          'site_settings',
          {
            ...siteSettings,
            compression: compressionDraft,
            security: syncedPublicSecurity,
          },
          user.uid
        ),
        saveAdminSettingsDoc(
          {
            ...adminSettings,
            webhookUrl,
            webhookDeliveryMode: webhookMode,
            enableAutoWebhook,
            securityEdge: syncedAdminSecurity,
            demoFactory: demoFactoryDraft,
          },
          user.uid
        ),
      ]);

      onNotify(
        isEn
          ? 'Demo Factory, Sandbox, Security, Compression & Webhook settings saved.'
          : 'Đã lưu toàn bộ cấu hình Demo Factory, Giả lập, Bảo mật, Nén ảnh & Webhook.'
      );
    } catch {
      onNotify(isEn ? 'Failed to save security settings.' : 'Lỗi khi lưu cấu hình bảo mật.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestWebhook = async () => {
    setTestingWebhook(true);
    try {
      const mock = getMockIdeaFormData(lang);
      const prd = generateAIStudioPrompt(mock, catalog, 'bilingual', 'YTK-TEST-0001');

      if (isSandboxWebhookUrl(webhookUrl) && adminSecDraft.simulateWebhookInMockMode) {
        await new Promise((resolve) => window.setTimeout(resolve, 800));
        onNotify(
          isEn
            ? 'Sandbox Webhook simulation succeeded (800ms) — replace the temporary URL with your real Google Apps Script Web App URL when ready.'
            : 'Mô phỏng gửi Webhook PRD2 thành công (800ms) — thay URL tạm bằng link Google Apps Script thật khi sẵn sàng.'
        );
        return;
      }

      if (isSandboxWebhookUrl(webhookUrl)) {
        onNotify(
          isEn
            ? 'Please replace the temporary sandbox URL with your live Google Apps Script Webhook URL first.'
            : 'Vui lòng thay URL tạm bằng URL Google Apps Script Webhook thật trước khi gửi trực tiếp.'
        );
        return;
      }

      const res = await submitToWebhook({
        formData: mock,
        catalog,
        submittedLanguage: lang,
        markdownPrd: prd,
        dynamicWebhookUrl: webhookUrl.trim(),
        deliveryMode: webhookMode,
        allowedHosts: allowedHostsText
          .split(',')
          .map((h) => h.trim())
          .filter(Boolean),
        enableAutoWebhook: true,
      });

      if (res.status === 'sent') {
        onNotify(
          isEn
            ? 'Test Webhook payload delivered successfully!'
            : 'Đã gửi thử JSON Payload chuẩn PRD2 thành công tới Webhook!'
        );
      } else {
        onNotify(
          res.errorMessage ||
            (isEn ? 'Webhook test failed.' : 'Gửi thử Webhook thất bại.')
        );
      }
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleTestEmail = async () => {
    const targetEmail = demoFactoryDraft.superAdminEmail.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      onNotify(
        isEn
          ? 'Please enter a valid SuperAdmin email address first.'
          : 'Vui lòng nhập địa chỉ Email SuperAdmin hợp lệ trước.'
      );
      return;
    }

    setTestingEmail(true);
    try {
      const hasLiveChannel =
        edgeStatus.resendKeyConfigured ||
        edgeStatus.webhookSecretConfigured ||
        !isSandboxWebhookUrl(webhookUrl);

      if (adminSecDraft.simulateAiInMockMode && !hasLiveChannel) {
        await new Promise((resolve) => window.setTimeout(resolve, 450));
        onNotify(
          isEn
            ? `Sandbox Email test succeeded for ${targetEmail} (attach RESEND_API_KEY or real Apps Script Webhook for live mail).`
            : `Mô phỏng gửi Email kiểm thử tới ${targetEmail} thành công (gắn RESEND_API_KEY hoặc Apps Script URL thật để gửi live).`
        );
        return;
      }

      const res = await sendFactoryEmailAtEdge({
        to: targetEmail,
        subject: isEn
          ? '[DuyVo Demo Factory] Dual Email Engine Connection Verified'
          : '[DuyVo Demo Factory] Kiểm tra kết nối Hệ thống Email Kép thành công',
        textBody: isEn
          ? `Hello SuperAdmin,\n\nYour Dual Email Notification Engine (${demoFactoryDraft.emailProvider}) on ytuongkh.duyvo.win is configured and ready to deliver client verification codes, new brief reports, and VIP proposal alerts.`
          : `Chào SuperAdmin,\n\nHệ thống Email Kép (${demoFactoryDraft.emailProvider}) trên ytuongkh.duyvo.win đã kết nối thành công và sẵn sàng gửi mã xác minh khách, báo cáo hồ sơ mới và thông báo chốt đơn từ demoweb-*.duyvo.win.`,
        provider: demoFactoryDraft.emailProvider,
        senderEmail: demoFactoryDraft.senderEmail,
        webhookUrl,
        allowedWebhookHosts: allowedHostsText
          .split(',')
          .map((h) => h.trim())
          .filter(Boolean),
      });

      if (res.delivered) {
        onNotify(
          isEn
            ? `Test email delivered to ${targetEmail} via ${res.channels.join(' + ')}.`
            : `Đã gửi Email kiểm thử thành công tới ${targetEmail} qua ${res.channels.join(' + ')}.`
        );
      } else {
        onNotify(
          res.errors[0] ||
            (isEn ? 'Email test delivery failed.' : 'Gửi Email kiểm thử thất bại.')
        );
      }
    } finally {
      setTestingEmail(false);
    }
  };

  const handleRestoreDefaults = () => {
    setCompressionDraft(DEFAULT_SITE_SETTINGS.compression);
    setPublicSecDraft(DEFAULT_SITE_SETTINGS.security);
    setAdminSecDraft(DEFAULT_ADMIN_SETTINGS.securityEdge);
    setDemoFactoryDraft(DEFAULT_ADMIN_SETTINGS.demoFactory);
    setWebhookUrl(DEFAULT_ADMIN_SETTINGS.webhookUrl);
    setWebhookMode(DEFAULT_ADMIN_SETTINGS.webhookDeliveryMode);
    setEnableAutoWebhook(DEFAULT_ADMIN_SETTINGS.enableAutoWebhook);
    setAllowedHostsText(DEFAULT_ADMIN_SETTINGS.securityEdge.allowedWebhookHosts.join(', '));
  };

  const cliSnippet = [
    `# Cloudflare Workers Deploy · ${adminSecDraft.cloudflareWorkerName || 'ytuongkh-duyvo-win'} (${adminSecDraft.productionDomain || 'ytuongkh.duyvo.win'})`,
    adminSecDraft.cloudflareAccountId.trim() &&
    !adminSecDraft.cloudflareAccountId.includes('cf-sandbox')
      ? `export CLOUDFLARE_ACCOUNT_ID="${adminSecDraft.cloudflareAccountId.trim()}"`
      : '# export CLOUDFLARE_ACCOUNT_ID="<your-real-cloudflare-account-id>"',
    `npx wrangler secret put ${adminSecDraft.geminiSecretVarName || 'GEMINI_API_KEY'}`,
    `npx wrangler secret put ${adminSecDraft.encryptionSecretVarName || 'ENCRYPTION_MASTER_KEY'}`,
    'npx wrangler secret put WEBHOOK_URL',
    'npx wrangler secret put RESEND_API_KEY',
    'npx wrangler secret put GITHUB_TOKEN',
    'npx wrangler secret put CLOUDFLARE_API_TOKEN',
    'npx wrangler secret put VERIFY_SIGNING_SECRET',
    `npx wrangler secret put ${adminSecDraft.turnstileSecretVarName || 'TURNSTILE_SECRET_KEY'}`,
    `npx wrangler secret put ${adminSecDraft.cronSecretVarName || 'CRON_SECRET'}`,
    'npm run cf:check',
    'npm run cf:deploy',
  ].join('\n');

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(cliSnippet);
      setCopiedCli(true);
      window.setTimeout(() => setCopiedCli(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
            {isEn
              ? 'Sandbox Mock Mode, Security Shields, PRD2 & Cloudflare Edge'
              : 'Chế độ Giả lập (Mock), Bảo mật Đa lớp, Nén ảnh PRD2 & Cloudflare Edge'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {isEn
              ? 'Run with realistic mock data first, configure all infrastructure parameters here, and flip to Live Production whenever ready.'
              : 'Chạy thử ngay với dữ liệu giả lập, điền sẵn mọi thông số cấu hình tại đây và tắt Mock để chuyển sang vận hành thực tế bất cứ lúc nào.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.admin.resetDefaults}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAll()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>{saving ? t.admin.saving : t.admin.saveChanges}</span>
          </button>
        </div>
      </div>

      {/* 0. Mock Data Sandbox & Deployment Parameters */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn
                ? '00. Mock Data Sandbox Mode & Cloudflare Deployment Parameters'
                : '00. Chế độ Dữ liệu Giả lập (Mock Data) & Ô nhập Thông số Hạ tầng'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              resetMockData();
              onNotify(
                isEn
                  ? 'Restored 4 sample briefs & 4 AI reports in Sandbox.'
                  : 'Đã khôi phục 4 hồ sơ mẫu và 4 báo cáo AI giả lập.'
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{isEn ? 'Reset Sample Mock Data' : 'Khôi phục dữ liệu mẫu'}</span>
          </button>
        </div>

        {/* Mock Mode Toggles */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={adminSecDraft.enableMockDataFallback}
              onChange={(e) =>
                setAdminSecDraft((prev) => ({
                  ...prev,
                  enableMockDataFallback: e.target.checked,
                }))
              }
              className="mt-0.5 h-4 w-4 accent-[#C8102E]"
            />
            <span>
              <strong className="text-[#0B192C]">
                {isEn
                  ? 'Use Mock Data for Demo & Testing'
                  : 'Hiển thị dữ liệu giả lập (Mock Data)'}
              </strong>
              <span className="mt-0.5 block text-slate-500">
                {isEn
                  ? 'Loads 4 sample client briefs & 4 AI ledger logs alongside live Firestore data.'
                  : 'Nạp sẵn 4 hồ sơ khách hàng & 4 nhật ký AI song song dữ liệu thật. Tắt đi khi chạy chính thức.'}
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={adminSecDraft.simulateAiInMockMode}
              onChange={(e) =>
                setAdminSecDraft((prev) => ({
                  ...prev,
                  simulateAiInMockMode: e.target.checked,
                }))
              }
              className="mt-0.5 h-4 w-4 accent-[#C8102E]"
            />
            <span>
              <strong className="text-[#0B192C]">
                {isEn
                  ? 'Simulate AI Agents (0 Real Tokens)'
                  : 'Mô phỏng AI Agent (Tốn 0 Token thật)'}
              </strong>
              <span className="mt-0.5 block text-slate-500">
                {isEn
                  ? 'Instantly preview AI Triage, Brief Analyzer & Cron Digest without spending Gemini quota.'
                  : 'Chạy thử tức thì các nút AI Phân tích / Cron Digest không tốn chi phí API. Tắt đi để gọi Gemini thật.'}
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={adminSecDraft.simulateWebhookInMockMode}
              onChange={(e) =>
                setAdminSecDraft((prev) => ({
                  ...prev,
                  simulateWebhookInMockMode: e.target.checked,
                }))
              }
              className="mt-0.5 h-4 w-4 accent-[#C8102E]"
            />
            <span>
              <strong className="text-[#0B192C]">
                {isEn
                  ? 'Simulate Webhook when URL is empty'
                  : 'Mô phỏng Webhook (800ms) khi chưa gắn URL'}
              </strong>
              <span className="mt-0.5 block text-slate-500">
                {isEn
                  ? 'Lets you test full submission & PRD2 test button smoothly before pasting Apps Script URL.'
                  : 'Cho phép test trơn tru luồng gửi yêu cầu & nút test Webhook trước khi dán link Apps Script thật.'}
              </span>
            </span>
          </label>
        </div>

        {/* Editable Deployment & Infrastructure Parameter Inputs */}
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {isEn
              ? 'Editable Cloudflare Workers & Domain Configuration'
              : 'Ô nhập cấu hình Tên miền, Cloudflare Workers & Dự án'}
          </p>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-xs font-medium text-slate-600">
                {isEn ? 'Production Domain' : 'Tên miền chính'}
              </label>
              <input
                type="text"
                value={adminSecDraft.productionDomain}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, productionDomain: e.target.value }))
                }
                placeholder="ytuongkh.duyvo.win"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                {isEn ? 'Cloudflare Worker Name' : 'Tên Cloudflare Worker'}
              </label>
              <input
                type="text"
                value={adminSecDraft.cloudflareWorkerName}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, cloudflareWorkerName: e.target.value }))
                }
                placeholder="ytuongkh-duyvo-win"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                Cloudflare Account ID
              </label>
              <input
                type="text"
                value={adminSecDraft.cloudflareAccountId}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, cloudflareAccountId: e.target.value }))
                }
                placeholder={isEn ? 'Paste Account ID...' : 'Nhập Account ID...'}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                Cloudflare Zone ID
              </label>
              <input
                type="text"
                value={adminSecDraft.cloudflareZoneId}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, cloudflareZoneId: e.target.value }))
                }
                placeholder={isEn ? 'Optional Zone ID...' : 'Tuỳ chọn Zone ID...'}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                Firebase Project ID
              </label>
              <input
                type="text"
                value={adminSecDraft.firebaseProjectIdRef}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, firebaseProjectIdRef: e.target.value }))
                }
                placeholder="gen-lang-client-..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
              />
            </div>
          </div>
        </div>

        {/* Editable Server Secret Environment Variable Names (Not Values!) */}
        <div className="space-y-2.5 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {isEn
                ? 'Server Secret Binding Names (Wrangler Env Mapping)'
                : 'Tên biến môi trường Secret phía Máy chủ (Tự sinh lệnh Wrangler)'}
            </p>
            <span className="text-[11px] text-slate-500">
              {isEn
                ? 'Security rule: Only variable names are stored here; actual secret values stay strictly in Cloudflare Secrets.'
                : 'Nguyên tắc bảo mật: Chỉ lưu tên biến tại đây, giá trị khóa bí mật luôn nạp qua Cloudflare Secrets.'}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                {isEn ? 'AI Key Env Name' : 'Tên biến Khóa AI'}
              </label>
              <input
                type="text"
                value={adminSecDraft.geminiSecretVarName}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, geminiSecretVarName: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-[#0B192C]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                {isEn ? 'AES-256 Key Env Name' : 'Tên biến Khóa mã hóa AES'}
              </label>
              <input
                type="text"
                value={adminSecDraft.encryptionSecretVarName}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, encryptionSecretVarName: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-[#0B192C]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                {isEn ? 'Turnstile Secret Env Name' : 'Tên biến Bí mật Turnstile'}
              </label>
              <input
                type="text"
                value={adminSecDraft.turnstileSecretVarName}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, turnstileSecretVarName: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-[#0B192C]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                {isEn ? 'Cron Auth Secret Env Name' : 'Tên biến Bí mật Cron'}
              </label>
              <input
                type="text"
                value={adminSecDraft.cronSecretVarName}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, cronSecretVarName: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-[#0B192C]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 1. Multi-Layer Security & AES-256-GCM Encryption */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <Lock className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn
                ? '01. Sensitive Data Encryption & Anti-Bot Shields'
                : '01. Mã hoá Dữ liệu Nhạy cảm & Lá chắn Chống Bot / Scraper'}
            </h3>
          </div>

          <div className="space-y-3">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={adminSecDraft.enablePiiEncryption}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, enablePiiEncryption: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 accent-[#0B192C]"
              />
              <span>
                <strong className="text-[#0B192C]">
                  {isEn
                    ? 'AES-256-GCM PII Field Encryption (Edge Web Crypto)'
                    : 'Mã hoá AES-256-GCM cho SĐT/Zalo & Email tại Edge'}
                </strong>
                <span className="block text-slate-500">
                  {isEn
                    ? 'Masks phone/email in Firestore storage and seals real values inside AES-256-GCM envelopes decrypted only for verified Admin.'
                    : 'Ẩn bớt SĐT/Email khi lưu Firestore, niêm phong giá trị thật bằng phong bì AES-256-GCM và chỉ giải mã cho Admin.'}
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={publicSecDraft.enableHoneypot}
                onChange={(e) =>
                  setPublicSecDraft((prev) => ({ ...prev, enableHoneypot: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 accent-[#0B192C]"
              />
              <span>
                <strong className="text-[#0B192C]">
                  {isEn ? 'Invisible Honeypot Trap' : 'Trường bẫy ẩn Honeypot'}
                </strong>
                <span className="block text-slate-500">
                  {isEn
                    ? 'Silently rejects spam bots filling hidden decoy inputs without affecting real humans.'
                    : 'Âm thầm chặn bot tự động điền form rác mà không làm phiền khách hàng thật.'}
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={publicSecDraft.enableTimeTrap}
                onChange={(e) =>
                  setPublicSecDraft((prev) => ({ ...prev, enableTimeTrap: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 accent-[#0B192C]"
              />
              <span>
                <strong className="text-[#0B192C]">
                  {isEn ? 'Time-Trap Speed Guard' : 'Kiểm tra tốc độ điền tự nhiên (Time-Trap)'}
                </strong>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={adminSecDraft.enableAntiScraper}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, enableAntiScraper: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 accent-[#0B192C]"
              />
              <span>
                <strong className="text-[#0B192C]">
                  {isEn
                    ? 'Anti-AI-Scraper Edge Filter & robots.txt'
                    : 'Chặn AI Bot & Scraper quét trang tại Cloudflare Edge'}
                </strong>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={adminSecDraft.enableEdgeRateLimit}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({ ...prev, enableEdgeRateLimit: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 accent-[#0B192C]"
              />
              <span>
                <strong className="text-[#0B192C]">
                  {isEn ? 'Edge Sliding-Window Rate Limiter' : 'Giới hạn tần suất gọi API theo IP'}
                </strong>
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-600">
                {isEn ? 'Min Form Seconds' : 'Số giây tối thiểu điền form'}
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={publicSecDraft.minFormSeconds}
                onChange={(e) =>
                  setPublicSecDraft((prev) => ({
                    ...prev,
                    minFormSeconds: Number(e.target.value) || 4,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-[#0B192C]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                {isEn ? 'Max API Req / Min / IP' : 'Request tối đa / phút / IP'}
              </label>
              <input
                type="number"
                min={5}
                max={200}
                value={adminSecDraft.rateLimitMaxRequestsPerMinute}
                onChange={(e) =>
                  setAdminSecDraft((prev) => ({
                    ...prev,
                    rateLimitMaxRequestsPerMinute: Number(e.target.value) || 20,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-[#0B192C]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                {isEn ? 'New Request Cooldown (Hours)' : 'Chờ giữa 2 lần gửi (Giờ)'}
              </label>
              <input
                type="number"
                min={0}
                max={168}
                value={publicSecDraft.submissionCooldownHours ?? 24}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setPublicSecDraft((prev) => ({
                    ...prev,
                    submissionCooldownHours: Number.isFinite(val)
                      ? Math.max(0, Math.min(168, Math.round(val)))
                      : 24,
                  }));
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-[#0B192C]"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {isEn
                  ? '0 = disabled · 2 layers (Browser + Edge IP/Email) · Admin exempt'
                  : '0 = tắt · Chặn 2 lớp (Trình duyệt + Edge IP/Email) · Miễn cho Admin'}
              </p>
            </div>
          </div>

          {/* Cloudflare Turnstile Toggle & Public Site Key */}
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0B192C]">
              <input
                type="checkbox"
                checked={publicSecDraft.enableTurnstile}
                onChange={(e) =>
                  setPublicSecDraft((prev) => ({ ...prev, enableTurnstile: e.target.checked }))
                }
                className="h-4 w-4 accent-[#0B192C]"
              />
              <Shield className="h-3.5 w-3.5 text-[#C8102E]" />
              <span>
                {isEn
                  ? 'Enable Cloudflare Turnstile Verification in Step 3'
                  : 'Bật xác thực Cloudflare Turnstile ở Bước 3'}
              </span>
            </label>
            <input
              type="text"
              value={publicSecDraft.turnstileSiteKey}
              onChange={(e) =>
                setPublicSecDraft((prev) => ({ ...prev, turnstileSiteKey: e.target.value }))
              }
              placeholder="0x4AAAAAAA... (Cloudflare Turnstile Public Site Key)"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#0B192C] placeholder:text-slate-400"
            />
            <p className="text-[11px] text-slate-500">
              {isEn
                ? 'Only the public Site Key is stored here. Set TURNSTILE_SECRET_KEY exclusively in Cloudflare/Server Secrets.'
                : 'Chỉ lưu Site Key công khai tại đây. Khóa bí mật TURNSTILE_SECRET_KEY luôn đặt trong Cloudflare Secrets.'}
            </p>
          </div>
        </section>

        {/* 2. PRD2 HTML5 Canvas Compression & Google Apps Script Webhook */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          {/* PRD2 Image Compression */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn
                    ? '02. PRD2 HTML5 Canvas Image Compression'
                    : '02. Nén ảnh HTML5 Canvas phía Khách hàng (PRD2)'}
                </h3>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0B192C]">
                <input
                  type="checkbox"
                  checked={compressionDraft.enabled}
                  onChange={(e) =>
                    setCompressionDraft((prev) => ({ ...prev, enabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#0B192C]"
                />
                <span>{compressionDraft.enabled ? 'ON' : 'OFF'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  {isEn ? 'Max Images' : 'Số ảnh tối đa'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={compressionDraft.maxFiles}
                  onChange={(e) =>
                    setCompressionDraft((prev) => ({
                      ...prev,
                      maxFiles: Math.max(1, Math.min(10, Number(e.target.value) || 5)),
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-[#0B192C]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600">
                  {isEn ? 'Max Edge (px)' : 'Cạnh tối đa (px)'}
                </label>
                <input
                  type="number"
                  min={480}
                  max={2560}
                  step={160}
                  value={compressionDraft.maxDimensionPx}
                  onChange={(e) =>
                    setCompressionDraft((prev) => ({
                      ...prev,
                      maxDimensionPx: Number(e.target.value) || 1280,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-[#0B192C]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600">
                  {isEn ? 'JPEG Quality (0.4–0.95)' : 'Chất lượng JPEG'}
                </label>
                <input
                  type="number"
                  min={0.4}
                  max={0.95}
                  step={0.05}
                  value={compressionDraft.jpegQuality}
                  onChange={(e) =>
                    setCompressionDraft((prev) => ({
                      ...prev,
                      jpegQuality: Number(e.target.value) || 0.75,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-[#0B192C]"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={compressionDraft.aiVisionOptimize !== false}
                onChange={(e) =>
                  setCompressionDraft((prev) => ({
                    ...prev,
                    aiVisionOptimize: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 accent-[#0B192C]"
              />
              <span>
                <strong className="text-[#0B192C]">
                  {isEn
                    ? 'AI Vision Auto-Resize (<=1024px) & 0-Token Dominant Color Extraction'
                    : 'Tự động resize chuẩn AI Vision (<=1024px) & trích xuất bảng màu 0 token'}
                </strong>
                <span className="mt-0.5 block text-[11px] text-slate-500">
                  {isEn
                    ? 'Automatically optimizes aspect ratio for AI style analysis and suggests brand colors on the client without spending AI tokens.'
                    : 'Tự cân chỉnh tỷ lệ ảnh để AI đọc phong cách nhanh và tự gợi ý màu thương hiệu ngay trên trình duyệt khách (tốn 0 token).'}
                </span>
              </span>
            </label>
          </div>

          {/* PRD2 Google Apps Script Webhook */}
          <div className="space-y-3.5 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Webhook className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn
                    ? '03. Google Apps Script Webhook Delivery (PRD2)'
                    : '03. Kết nối Google Apps Script Webhook (PRD2)'}
                </h3>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0B192C]">
                <input
                  type="checkbox"
                  checked={enableAutoWebhook}
                  onChange={(e) => setEnableAutoWebhook(e.target.checked)}
                  className="h-4 w-4 accent-[#0B192C]"
                />
                <span>{enableAutoWebhook ? 'ON' : 'OFF'}</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                {isEn
                  ? 'Webhook Endpoint URL (Admin-only Firestore)'
                  : 'URL Web App Google Apps Script'}
              </label>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] placeholder:text-slate-400"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  {isEn ? 'Delivery Mode' : 'Chế độ gửi Webhook'}
                </label>
                <select
                  value={webhookMode}
                  onChange={(e) => setWebhookMode(e.target.value as WebhookDeliveryMode)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B192C]"
                >
                  <option value="direct_gas">
                    {isEn
                      ? 'Direct GAS (text/plain CORS-free · PRD2)'
                      : 'Trực tiếp GAS (text/plain tránh CORS · PRD2)'}
                  </option>
                  <option value="edge_proxy">
                    {isEn
                      ? 'Cloudflare Edge Proxy (Hides URL + Host Guard)'
                      : 'Qua Cloudflare Edge Proxy (Giấu URL + Chặn đích lạ)'}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600">
                  {isEn
                    ? 'Allowed Proxy Hosts (comma-separated)'
                    : 'Tên miền đích cho phép (Edge Proxy)'}
                </label>
                <input
                  type="text"
                  value={allowedHostsText}
                  onChange={(e) => setAllowedHostsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={testingWebhook}
              onClick={() => void handleTestWebhook()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {testingWebhook ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>
                {isEn ? 'Send Test PRD2 Payload' : 'Gửi thử Payload PRD2 tới Webhook'}
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Real-Time Webhook Delivery Monitor (Google Apps Script / Make.com PRD Logs) */}
      <WebhookMonitorWidget onNotify={onNotify} defaultExpanded />

      {/* 04. Automated Demo Factory, Approval Mode, Dual Email Engine & GitHub Sync */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
          <div className="flex items-center gap-2">
            <Rocket className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn
                ? '04. Automated Demo Factory (Manual / Auto Build), Dual Email Engine & GitHub Sync'
                : '04. Nhà máy Demo Tự động (Manual / Auto Build), Email Kép & Đồng bộ GitHub'}
            </h3>
          </div>
          <span className="font-mono text-[11px] font-semibold text-[#0B192C]">
            demoweb-*.{demoFactoryDraft.wildcardBaseDomain || 'duyvo.win'}
          </span>
        </div>

        {/* Approval Mode + Anti-Spam 3-Layer Funnel */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-3.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
              {isEn
                ? 'Approval Mode & Anti-Spam Token Shield'
                : 'Chế độ Xét duyệt & Phễu 3 lớp Chống đốt Token'}
            </p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(
                [
                  {
                    id: 'manual' as ApprovalMode,
                    viTitle: 'Manual (SuperAdmin duyệt)',
                    viDesc: 'An toàn tối đa: đọc giải trình & bấm duyệt mới Build Demo.',
                    enTitle: 'Manual Approval',
                    enDesc: 'Review Strategic Rationale & approve before building Demo.',
                  },
                  {
                    id: 'auto' as ApprovalMode,
                    viTitle: 'Auto Build (Tự động)',
                    viDesc: 'Tự build khi khách xác minh Email + điểm nhu cầu đạt ngưỡng.',
                    enTitle: 'Auto Build',
                    enDesc: 'Auto-build once Email verified & Lead Score >= threshold.',
                  },
                ] as const
              ).map((opt) => {
                const active = demoFactoryDraft.approvalMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setDemoFactoryDraft((prev) => ({ ...prev, approvalMode: opt.id }))
                    }
                    className={`rounded-lg border p-3 text-left transition-all ${
                      active
                        ? 'border-[#0B192C] bg-white ring-1 ring-[#0B192C]'
                        : 'border-slate-200 bg-white/60 hover:border-slate-400'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#0B192C]">
                      {isEn ? opt.enTitle : opt.viTitle}
                    </p>
                    <p className="mt-1 text-[11px] leading-snug text-slate-500">
                      {isEn ? opt.enDesc : opt.viDesc}
                    </p>
                  </button>
                );
              })}
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700 pt-1">
              <input
                type="checkbox"
                checked={demoFactoryDraft.requireEmailVerification}
                onChange={(e) =>
                  setDemoFactoryDraft((prev) => ({
                    ...prev,
                    requireEmailVerification: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 accent-[#C8102E]"
              />
              <span>
                <strong className="text-[#0B192C]">
                  {isEn
                    ? 'Layer 1: Require 6-Digit Email OTP after brief submission'
                    : 'Lớp 1: Bắt buộc xác minh mã OTP 6 số qua Email sau khi gửi ý tưởng'}
                </strong>
                <span className="block text-slate-500">
                  {isEn
                    ? 'Stops bots & fake emails before spending any AI Studio generation tokens.'
                    : 'Chặn email ảo/spam ngay trên trang Cảm ơn trước khi hệ thống tiêu tốn token AI.'}
                </span>
              </span>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  {isEn ? 'Auto Build Min Score' : 'Điểm tối thiểu Auto'}
                </label>
                <input
                  type="number"
                  min={40}
                  max={99}
                  value={demoFactoryDraft.autoBuildMinScore}
                  onChange={(e) =>
                    setDemoFactoryDraft((prev) => ({
                      ...prev,
                      autoBuildMinScore: Math.max(40, Math.min(99, Number(e.target.value) || 70)),
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums text-[#0B192C]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  {isEn ? 'Free Demos / Contact' : 'Số Demo miễn phí / khách'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={demoFactoryDraft.maxFreeDemosPerContact}
                  onChange={(e) =>
                    setDemoFactoryDraft((prev) => ({
                      ...prev,
                      maxFreeDemosPerContact: Math.max(1, Math.min(5, Number(e.target.value) || 1)),
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums text-[#0B192C]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  {isEn ? 'Demo Lifecycle (Days)' : 'Thời hạn lưu Demo (Ngày)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={demoFactoryDraft.demoTtlDays}
                  onChange={(e) =>
                    setDemoFactoryDraft((prev) => ({
                      ...prev,
                      demoTtlDays: Math.max(1, Math.min(30, Number(e.target.value) || 7)),
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums text-[#0B192C]"
                />
              </div>
            </div>

            <div className="space-y-2.5 border-t border-slate-200 pt-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                {isEn
                  ? 'Silent AI Analysis & 3-App Pipeline'
                  : 'Phân tích AI ngầm & Luồng 3 ứng dụng'}
              </p>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={demoFactoryDraft.autoSilentAnalysisOnLoad !== false}
                  onChange={(e) =>
                    setDemoFactoryDraft((prev) => ({
                      ...prev,
                      autoSilentAnalysisOnLoad: e.target.checked,
                    }))
                  }
                  className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 accent-[#0B192C]"
                />
                <span>
                  {isEn
                    ? 'Auto-run silent AI resource allocation, full RPD & domain advanced features when opening a new brief'
                    : 'Tự động phân tích ngầm, phân bổ tài nguyên, lập RPD & tính năng ngành khi mở hồ sơ mới'}
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(demoFactoryDraft.cloudflareAutoDeployEnabled)}
                  onChange={(e) =>
                    setDemoFactoryDraft((prev) => ({
                      ...prev,
                      cloudflareAutoDeployEnabled: e.target.checked,
                    }))
                  }
                  className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 accent-[#C8102E]"
                />
                <span>
                  {isEn
                    ? 'Auto-deploy isolated Cloudflare Worker & custom subdomain when clicking "Thiết Kế Demo"'
                    : 'Tự động tạo Cloudflare Worker & gắn Subdomain riêng khi bấm "Thiết Kế Demo"'}
                </span>
              </label>

              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  {isEn
                    ? 'Google AI Studio Workspace Email (for 1-click ?authuser= handoff)'
                    : 'Email Google AI Studio chỉ định (chuyển giao RPD 1 chạm qua ?authuser=)'}
                </label>
                <input
                  type="email"
                  value={demoFactoryDraft.aiStudioWorkspaceEmail || ''}
                  onChange={(e) =>
                    setDemoFactoryDraft((prev) => ({
                      ...prev,
                      aiStudioWorkspaceEmail: e.target.value.trim(),
                    }))
                  }
                  placeholder="lamvideoduyvo@gmail.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-[#0B192C]"
                />
              </div>
            </div>
          </div>

          {/* Dual Email Engine & GitHub Branch Sync */}
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-[#C8102E]" />
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                    {isEn
                      ? 'Dual Email Engine (Resend + Apps Script)'
                      : 'Hệ thống Gửi Email Kép (Resend + Apps Script)'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={testingEmail}
                  onClick={() => void handleTestEmail()}
                  className="inline-flex items-center gap-1 rounded-md border border-[#0B192C] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white disabled:opacity-60 whitespace-nowrap"
                >
                  {testingEmail ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Send className="h-3 w-3" />
                  )}
                  <span>{isEn ? 'Test Email' : 'Gửi thử Email'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    {isEn ? 'Email Provider' : 'Kênh gửi Email'}
                  </label>
                  <select
                    value={demoFactoryDraft.emailProvider}
                    onChange={(e) =>
                      setDemoFactoryDraft((prev) => ({
                        ...prev,
                        emailProvider: e.target.value as EmailProviderMode,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0B192C]"
                  >
                    <option value="both">
                      {isEn ? 'Both (Resend + Apps Script)' : 'Cả hai (Resend + GAS)'}
                    </option>
                    <option value="resend">Resend API</option>
                    <option value="gas_webhook">Google Apps Script MailApp</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    {isEn ? 'SuperAdmin Report Email' : 'Email nhận báo cáo SuperAdmin'}
                  </label>
                  <input
                    type="email"
                    value={demoFactoryDraft.superAdminEmail}
                    onChange={(e) =>
                      setDemoFactoryDraft((prev) => ({
                        ...prev,
                        superAdminEmail: e.target.value,
                      }))
                    }
                    placeholder="duyvothucduong@gmail.com"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    {isEn ? 'Sender Address (Resend)' : 'Địa chỉ người gửi (Resend)'}
                  </label>
                  <input
                    type="email"
                    value={demoFactoryDraft.senderEmail}
                    onChange={(e) =>
                      setDemoFactoryDraft((prev) => ({
                        ...prev,
                        senderEmail: e.target.value,
                      }))
                    }
                    placeholder="noreply@duyvo.win"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GitBranch className="h-3.5 w-3.5 text-[#C8102E]" />
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                    {isEn
                      ? 'Wildcard Subdomain & GitHub Client Branch Sync'
                      : 'Tên miền Demo Wildcard & Đẩy nhánh GitHub'}
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#0B192C]">
                  <input
                    type="checkbox"
                    checked={demoFactoryDraft.githubEnabled}
                    onChange={(e) =>
                      setDemoFactoryDraft((prev) => ({
                        ...prev,
                        githubEnabled: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#0B192C]"
                  />
                  <span>{demoFactoryDraft.githubEnabled ? 'GitHub ON' : 'GitHub OFF'}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    {isEn ? 'Base Domain' : 'Tên miền gốc'}
                  </label>
                  <input
                    type="text"
                    value={demoFactoryDraft.wildcardBaseDomain}
                    onChange={(e) =>
                      setDemoFactoryDraft((prev) => ({
                        ...prev,
                        wildcardBaseDomain: e.target.value,
                      }))
                    }
                    placeholder="duyvo.win"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    GitHub Owner
                  </label>
                  <input
                    type="text"
                    value={demoFactoryDraft.githubOwner}
                    onChange={(e) =>
                      setDemoFactoryDraft((prev) => ({
                        ...prev,
                        githubOwner: e.target.value,
                      }))
                    }
                    placeholder="your-org"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    GitHub Repo
                  </label>
                  <input
                    type="text"
                    value={demoFactoryDraft.githubRepo}
                    onChange={(e) =>
                      setDemoFactoryDraft((prev) => ({
                        ...prev,
                        githubRepo: e.target.value,
                      }))
                    }
                    placeholder="client-demos"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    {isEn ? 'Base Branch' : 'Nhánh gốc'}
                  </label>
                  <input
                    type="text"
                    value={demoFactoryDraft.githubBaseBranch}
                    onChange={(e) =>
                      setDemoFactoryDraft((prev) => ({
                        ...prev,
                        githubBaseBranch: e.target.value,
                      }))
                    }
                    placeholder="main"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B192C]"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                {isEn
                  ? 'Security rule: Only repo coordinates are stored in Firestore. Always set GITHUB_TOKEN and RESEND_API_KEY via Cloudflare Secrets.'
                  : 'Nguyên tắc bảo mật: Chỉ lưu tên Owner/Repo tại đây. Luôn đặt GITHUB_TOKEN và RESEND_API_KEY trong Cloudflare Secrets.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 05. Cloudflare Workers Edge Deployment Readiness */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn
                ? '05. Cloudflare Workers Edge Infrastructure & Secrets Readiness'
                : '05. Sẵn sàng Triển khai Cloudflare Workers & Biến môi trường Bí mật'}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyCli()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
            >
              {copiedCli ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedCli ? (isEn ? 'Copied CLI' : 'Đã chép lệnh') : (isEn ? 'Copy Deploy CLI' : 'Chép lệnh Deploy')}</span>
            </button>
            <button
              type="button"
              onClick={() => void refreshEdgeStatus()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{isEn ? 'Re-check Edge' : 'Kiểm tra lại'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
            <p className="text-slate-500">Edge Gateway</p>
            <p className="mt-1 font-mono font-semibold text-[#0B192C]">
              {edgeStatus.online ? edgeStatus.runtime : 'offline'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
            <p className="text-slate-500">{adminSecDraft.encryptionSecretVarName || 'ENCRYPTION_MASTER_KEY'}</p>
            <p
              className={`mt-1 font-mono font-semibold ${
                edgeStatus.encryptionKeyConfigured ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {edgeStatus.encryptionKeyConfigured
                ? isEn
                  ? 'Configured (Secret)'
                  : 'Đã cấu hình Secret'
                : isEn
                  ? 'Preview Ephemeral Key'
                  : 'Khoá tạm Preview'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
            <p className="text-slate-500">{adminSecDraft.geminiSecretVarName || 'GEMINI_API_KEY'}</p>
            <p
              className={`mt-1 font-mono font-semibold ${
                edgeStatus.geminiKeyConfigured ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {edgeStatus.geminiKeyConfigured
                ? isEn
                  ? 'Configured (Server)'
                  : 'Sẵn sàng (Server)'
                : isEn
                  ? 'Not Set'
                  : 'Chưa gắn Secret'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
            <p className="text-slate-500">RESEND_API_KEY (Email)</p>
            <p
              className={`mt-1 font-mono font-semibold ${
                edgeStatus.resendKeyConfigured ? 'text-emerald-700' : 'text-slate-600'
              }`}
            >
              {edgeStatus.resendKeyConfigured
                ? isEn
                  ? 'Configured (Live)'
                  : 'Sẵn sàng (Live)'
                : isEn
                  ? 'Optional (Not Set)'
                  : 'Tuỳ chọn (Chưa đặt)'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
            <p className="text-slate-500">GITHUB_TOKEN (Branch Sync)</p>
            <p
              className={`mt-1 font-mono font-semibold ${
                edgeStatus.githubTokenConfigured ? 'text-emerald-700' : 'text-slate-600'
              }`}
            >
              {edgeStatus.githubTokenConfigured
                ? isEn
                  ? 'Configured (Live)'
                  : 'Sẵn sàng (Live)'
                : isEn
                  ? 'Optional (Not Set)'
                  : 'Tuỳ chọn (Chưa đặt)'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
            <p className="text-slate-500">CLOUDFLARE_API_TOKEN (Worker + Subdomain)</p>
            <p
              className={`mt-1 font-mono font-semibold ${
                edgeStatus.cloudflareTokenConfigured ? 'text-emerald-700' : 'text-slate-600'
              }`}
            >
              {edgeStatus.cloudflareTokenConfigured
                ? isEn
                  ? 'Configured (Live API v4)'
                  : 'Sẵn sàng (API v4 Live)'
                : isEn
                  ? 'Optional (Not Set)'
                  : 'Tuỳ chọn (Chưa đặt)'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
            <p className="text-slate-500">WEBHOOK_URL (Server / GAS)</p>
            <p
              className={`mt-1 font-mono font-semibold ${
                edgeStatus.webhookSecretConfigured ? 'text-emerald-700' : 'text-slate-600'
              }`}
            >
              {edgeStatus.webhookSecretConfigured
                ? isEn
                  ? 'Configured (Hidden)'
                  : 'Đã gắn Secret ẩn'
                : isEn
                  ? 'Optional (Not Set)'
                  : 'Tuỳ chọn (Chưa đặt)'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
            <p className="text-slate-500">{adminSecDraft.turnstileSecretVarName || 'TURNSTILE_SECRET_KEY'}</p>
            <p className="mt-1 font-mono font-semibold text-[#0B192C]">
              {edgeStatus.turnstileSecretConfigured
                ? isEn
                  ? 'Configured'
                  : 'Đã cấu hình'
                : isEn
                  ? 'Optional (Not Set)'
                  : 'Tuỳ chọn (Chưa đặt)'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
            <p className="text-slate-500">Wildcard Subdomain Route</p>
            <p className="mt-1 font-mono font-semibold text-[#0B192C]">
              demoweb-*.{demoFactoryDraft.wildcardBaseDomain || 'duyvo.win'}
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-slate-600 leading-relaxed">
          <strong className="text-[#0B192C]">
            {isEn ? 'Custom & Wildcard Domain Checklist:' : 'Lưu ý khi gắn tên miền ytuongkh.duyvo.win & demoweb-*.duyvo.win:'}
          </strong>{' '}
          {isEn
            ? 'wrangler.jsonc binds ytuongkh.duyvo.win directly. To serve live demos on demoweb-<id>.duyvo.win, add a proxied Wildcard DNS record (*.duyvo.win → 192.0.2.1 or AAAA 100::) and a Cloudflare Worker Route demoweb-*.duyvo.win/* pointing to this Worker. Until then, /preview/demoweb-<id> works out-of-the-box.'
            : 'wrangler.jsonc đã kích hoạt sẵn ytuongkh.duyvo.win. Để chạy tên miền phụ động demoweb-<id>.duyvo.win, hãy thêm 1 bản ghi DNS Wildcard (Proxied) và 1 Worker Route demoweb-*.duyvo.win/* trỏ về Worker này trên Cloudflare Dashboard. Trong lúc chưa cấu hình Wildcard DNS, link dự phòng /preview/demoweb-<id> luôn hoạt động ngay lập tức.'}
        </div>

        <pre className="rounded-lg bg-[#0B192C] p-4 font-mono text-xs leading-relaxed text-slate-200 overflow-x-auto whitespace-pre">
          {cliSnippet}
        </pre>
      </section>
    </div>
  );
}
