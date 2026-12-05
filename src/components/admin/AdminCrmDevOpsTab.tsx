import { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  GitBranch,
  HeartHandshake,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  AgencyClientRecord,
  ClientLifecycleStage,
  DnsStatus,
  SourceHandoverMode,
  SourceHandoverStatus,
} from '../../types/agency';
import {
  buildCareMessageTemplate,
  buildDefaultCareTouchpoints,
  formatVnd,
  generateClientCode,
  generatePortalToken,
  generateReferralCode,
  generateWarrantyCertCode,
  getPortalUrl,
  getStageLabel,
} from '../../utils/agencyHelpers';

interface AdminCrmDevOpsTabProps {
  onNotify: (msg: string) => void;
  onOpenClientPortal?: (portalToken: string) => void;
}

const STAGES: ClientLifecycleStage[] = ['lead', 'demo_viewed', 'purchased', 'expansion'];

export function AdminCrmDevOpsTab({ onNotify, onOpenClientPortal }: AdminCrmDevOpsTabProps) {
  const {
    lang,
    submissions,
    agencyClients,
    agencyInvoices,
    agencyCommerce,
    saveAgencyClient,
    deleteAgencyClient,
    isAdmin,
  } = useAppContext();
  const isEn = lang === 'en';

  const [stageFilter, setStageFilter] = useState<'all' | ClientLifecycleStage>('all');
  const [searchText, setSearchText] = useState('');
  const [selectedId, setSelectedId] = useState<string>(() => agencyClients[0]?.id || '');
  const [detailSubTab, setDetailSubTab] = useState<'profile' | 'devops' | 'quota' | 'care'>(
    'profile'
  );
  const [showImportModal, setShowImportModal] = useState(false);
  const [showNewClientForm, setShowNewClientForm] = useState(false);

  // New client quick form state
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newIndustry, setNewIndustry] = useState('');
  const [newCurrency, setNewCurrency] = useState<'VND' | 'USD'>('VND');

  // New changelog & quota entry states
  const [chgVersion, setChgVersion] = useState('');
  const [chgTitle, setChgTitle] = useState('');
  const [chgTag, setChgTag] = useState('');
  const [chgType, setChgType] = useState<
    'initial_build' | 'enhancement' | 'new_feature' | 'security_patch'
  >('enhancement');

  const [quotaTitle, setQuotaTitle] = useState('');
  const [quotaCategory, setQuotaCategory] = useState<'enhancement' | 'new_feature'>('enhancement');
  const [quotaGitTag, setQuotaGitTag] = useState('');

  const filteredClients = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return agencyClients.filter((c) => {
      if (stageFilter !== 'all' && c.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        c.brandName.toLowerCase().includes(q) ||
        c.fullName.toLowerCase().includes(q) ||
        c.clientCode.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.devOps.productionDomain.toLowerCase().includes(q) ||
        c.devOps.githubRepo.toLowerCase().includes(q)
      );
    });
  }, [agencyClients, stageFilter, searchText]);

  const activeClient = useMemo(
    () =>
      agencyClients.find((c) => c.id === selectedId) ||
      filteredClients[0] ||
      agencyClients[0] ||
      null,
    [agencyClients, filteredClients, selectedId]
  );

  // KPI metrics
  const kpis = useMemo(() => {
    const byStage = {
      lead: agencyClients.filter((c) => c.stage === 'lead').length,
      demo_viewed: agencyClients.filter((c) => c.stage === 'demo_viewed').length,
      purchased: agencyClients.filter((c) => c.stage === 'purchased').length,
      expansion: agencyClients.filter((c) => c.stage === 'expansion').length,
    };
    const collectedVnd = agencyInvoices
      .filter((i) => i.status === 'paid' || i.status === 'deposit_paid')
      .reduce((acc, i) => acc + (i.paidAmountVnd || 0), 0);
    const pendingCare = agencyClients.reduce(
      (acc, c) => acc + c.careTouchpoints.filter((tp) => tp.status === 'pending').length,
      0
    );
    return { byStage, collectedVnd, pendingCare };
  }, [agencyClients, agencyInvoices]);

  const handleSaveClient = async (next: AgencyClientRecord, message?: string) => {
    await saveAgencyClient(next);
    if (message) onNotify(message);
  };

  const handleCreateManualClient = async () => {
    if (!newName.trim() || !newBrand.trim()) {
      onNotify(
        isEn ? 'Please enter both client name and brand name.' : 'Vui lòng nhập Tên khách hàng và Tên thương hiệu.'
      );
      return;
    }
    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);
    const nextYear = new Date(Date.now() + 365 * 86400 * 1000).toISOString().slice(0, 10);
    const id = `cli_${Date.now()}`;
    const record: AgencyClientRecord = {
      id,
      clientCode: generateClientCode(agencyClients.length),
      fullName: newName.trim(),
      brandName: newBrand.trim(),
      email: newEmail.trim(),
      phoneZalo: newPhone.trim(),
      industry: newIndustry.trim() || 'Dịch vụ / Doanh nghiệp',
      preferredLanguage: newCurrency === 'USD' ? 'en' : 'vi',
      preferredCurrency: newCurrency,
      stage: 'lead',
      selectedTierId: 'pkg_personal_pro',
      activeCarePlanIds: ['care_lifetime_warranty'],
      portalToken: generatePortalToken(newBrand),
      referralCode: generateReferralCode(newBrand),
      referralCreditVnd: 0,
      referralFreeMonthsEarned: 0,
      referralBonusRequestsEarned: 0,
      devOps: {
        aiStudioProjectName: `${newBrand.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}-app`,
        aiStudioSpecVersion: 'Spec v1.0',
        githubOwner: 'duyvo-studio',
        githubRepo: `client-${newBrand.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
        githubBranch: 'main',
        githubReleaseTag: 'v0.1.0',
        cloudflareWorkerName: '',
        cloudflarePagesProject: '',
        productionDomain: '',
        demoSubdomainUrl: '',
        dnsStatus: 'demo_subdomain',
        firebaseProjectId: 'gen-lang-client-0128606853',
        firebaseDatabaseId: '',
        envKeysChecklist: ['VITE_FIREBASE_API_KEY', 'RESEND_API_KEY'],
        sourceHandoverMode: 'managed_escrow',
        sourceHandoverStatus: 'not_started',
        upgradeChangelog: [],
      },
      upgradeQuota: {
        enabled: false,
        planName: isEn ? 'Annual Upgrade Retainer' : 'Gói Nâng cấp Web Trọn gói Năm',
        startsAt: today,
        expiresAt: nextYear,
        maxRequestsPerYear: 6,
        maxFeaturesPerYear: 2,
        usedRequests: 0,
        usedFeatures: 0,
        entries: [],
      },
      lifetimeWarranty: {
        active: true,
        certificateCode: generateWarrantyCertCode(newBrand),
        hostedOnStudioInfra: true,
        thirdPartyCodeUntouched: true,
        notes: '',
      },
      careTouchpoints: buildDefaultCareTouchpoints(),
      internalNotes: '',
      createdAt: nowIso,
      updatedAt: nowIso,
      source: isAdmin ? 'firestore' : 'mock',
    };

    await saveAgencyClient(record);
    setSelectedId(id);
    setShowNewClientForm(false);
    setNewName('');
    setNewBrand('');
    setNewEmail('');
    setNewPhone('');
    setNewIndustry('');
    onNotify(isEn ? 'Client added to CRM.' : 'Đã thêm khách hàng mới vào CRM.');
  };

  const handleImportFromSubmission = async (subId: string) => {
    const sub = submissions.find((s) => s.id === subId);
    if (!sub) return;
    const existing = agencyClients.find(
      (c) => c.submissionId === sub.id || (sub.requestCode && c.requestCode === sub.requestCode)
    );
    if (existing) {
      setSelectedId(existing.id);
      setShowImportModal(false);
      onNotify(
        isEn
          ? 'This brief is already in CRM — opened existing record.'
          : 'Hồ sơ này đã có trong CRM — đã mở hồ sơ tương ứng.'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);
    const nextYear = new Date(Date.now() + 365 * 86400 * 1000).toISOString().slice(0, 10);
    const demoUrl =
      sub.workflowMeta?.projectIdentity?.subdomainUrl || sub.deliveredDemoUrl || '';
    const isDemoLive = Boolean(demoUrl || sub.status === 'demo_sent');
    const offerExpires = new Date(
      Date.now() + (agencyCommerce.fastAction48h.windowHours || 48) * 3600 * 1000
    ).toISOString();

    const id = `cli_${sub.requestCode.replace(/[^a-zA-Z0-9_-]/g, '')}_${Date.now()}`;
    const record: AgencyClientRecord = {
      id,
      clientCode: generateClientCode(agencyClients.length),
      submissionId: sub.id,
      requestCode: sub.requestCode,
      fullName: sub.formData.fullName,
      brandName: sub.formData.brandName,
      email: sub.formData.email,
      phoneZalo: sub.formData.phoneZalo,
      industry: sub.formData.industry,
      preferredLanguage: sub.submittedLanguage,
      preferredCurrency: sub.submittedLanguage === 'en' ? 'USD' : 'VND',
      stage: isDemoLive ? 'demo_viewed' : 'lead',
      selectedTierId: 'pkg_personal_pro',
      activeCarePlanIds: ['care_lifetime_warranty'],
      demoLiveAt: isDemoLive ? nowIso : undefined,
      fastActionOfferExpiresAt: isDemoLive ? offerExpires : undefined,
      portalToken: generatePortalToken(sub.formData.brandName),
      referralCode: generateReferralCode(sub.formData.brandName),
      referredByCode: sub.formData.referralCode || undefined,
      referralCreditVnd: 0,
      referralFreeMonthsEarned: 0,
      referralBonusRequestsEarned: 0,
      devOps: {
        aiStudioProjectName:
          sub.workflowMeta?.projectIdentity?.demoId ||
          `project-${sub.requestCode.toLowerCase()}`,
        aiStudioSpecVersion: 'AI Studio Master Spec v1.0',
        githubOwner: 'duyvo-studio',
        githubRepo: 'client-demos',
        githubBranch: sub.workflowMeta?.projectIdentity?.gitBranchName || 'main',
        githubReleaseTag: 'v0.9-demo',
        cloudflareWorkerName: sub.workflowMeta?.projectIdentity?.demoId || '',
        cloudflarePagesProject: '',
        productionDomain: sub.formData.existingDomain || '',
        demoSubdomainUrl: demoUrl,
        dnsStatus: 'demo_subdomain',
        firebaseProjectId: 'gen-lang-client-0128606853',
        firebaseDatabaseId: '',
        envKeysChecklist: ['VITE_FIREBASE_API_KEY', 'RESEND_API_KEY'],
        sourceHandoverMode: 'managed_escrow',
        sourceHandoverStatus: 'not_started',
        upgradeChangelog: demoUrl
          ? [
              {
                id: `chg_${Date.now()}`,
                version: 'v0.9-demo',
                date: today,
                title: `Demo live tại ${demoUrl}`,
                type: 'initial_build',
                gitCommitOrTag: sub.workflowMeta?.projectIdentity?.gitBranchName || 'demo',
                notes: `Nhập tự động từ phiếu ${sub.requestCode}`,
              },
            ]
          : [],
      },
      upgradeQuota: {
        enabled: false,
        planName: isEn ? 'Annual Upgrade Retainer' : 'Gói Nâng cấp Web Trọn gói Năm',
        startsAt: today,
        expiresAt: nextYear,
        maxRequestsPerYear: 6,
        maxFeaturesPerYear: 2,
        usedRequests: 0,
        usedFeatures: 0,
        entries: [],
      },
      lifetimeWarranty: {
        active: true,
        certificateCode: generateWarrantyCertCode(sub.formData.brandName),
        hostedOnStudioInfra: true,
        thirdPartyCodeUntouched: true,
        notes: '',
      },
      careTouchpoints: buildDefaultCareTouchpoints(),
      internalNotes: sub.adminNotes || sub.aiTriageSummary || '',
      createdAt: nowIso,
      updatedAt: nowIso,
      source: isAdmin ? 'firestore' : 'mock',
    };

    await saveAgencyClient(record);
    setSelectedId(id);
    setShowImportModal(false);
    onNotify(
      isEn
        ? `Imported ${sub.formData.brandName} into CRM with Client Portal & Referral Code.`
        : `Đã chuyển ${sub.formData.brandName} vào CRM kèm Cổng Khách Hàng & Mã Giới thiệu.`
    );
  };

  const handleCopyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      onNotify(label);
    } catch {
      onNotify(val);
    }
  };

  const handleAddChangelog = async () => {
    if (!activeClient || !chgTitle.trim()) return;
    const entry = {
      id: `chg_${Date.now()}`,
      version: chgVersion.trim() || 'v1.1.0',
      date: new Date().toISOString().slice(0, 10),
      title: chgTitle.trim(),
      type: chgType,
      gitCommitOrTag: chgTag.trim() || chgVersion.trim() || 'main',
      notes: '',
    };
    await handleSaveClient(
      {
        ...activeClient,
        devOps: {
          ...activeClient.devOps,
          githubReleaseTag: entry.version,
          upgradeChangelog: [entry, ...(activeClient.devOps.upgradeChangelog || [])],
        },
      },
      isEn ? 'Release entry logged to DevOps Registry.' : 'Đã ghi nhật ký phiên bản vào Sổ DevOps.'
    );
    setChgVersion('');
    setChgTitle('');
    setChgTag('');
  };

  const handleLogQuotaUsage = async () => {
    if (!activeClient || !quotaTitle.trim()) return;
    const q = activeClient.upgradeQuota;
    if (quotaCategory === 'enhancement' && q.usedRequests >= q.maxRequestsPerYear) {
      onNotify(
        isEn
          ? 'Annual enhancement request quota reached — consider upselling an expansion pack.'
          : 'Đã hết hạn mức lượt cải tiến năm — hãy đề xuất gói mở rộng cho khách.'
      );
      return;
    }
    if (quotaCategory === 'new_feature' && q.usedFeatures >= q.maxFeaturesPerYear) {
      onNotify(
        isEn
          ? 'Annual new feature quota reached — consider creating an expansion contract.'
          : 'Đã hết hạn mức tính năng mới năm — hãy lập phụ lục hợp đồng mở rộng.'
      );
      return;
    }
    const nextEntry = {
      id: `uq_${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      title: quotaTitle.trim(),
      category: quotaCategory,
      status: 'deployed' as const,
      gitTag: quotaGitTag.trim() || activeClient.devOps.githubReleaseTag,
    };
    await handleSaveClient(
      {
        ...activeClient,
        upgradeQuota: {
          ...q,
          enabled: true,
          usedRequests:
            quotaCategory === 'enhancement' ? q.usedRequests + 1 : q.usedRequests,
          usedFeatures:
            quotaCategory === 'new_feature' ? q.usedFeatures + 1 : q.usedFeatures,
          entries: [nextEntry, ...(q.entries || [])],
        },
      },
      isEn ? 'Upgrade quota entry recorded.' : 'Đã ghi nhận & trừ hạn mức nâng cấp năm.'
    );
    setQuotaTitle('');
    setQuotaGitTag('');
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{isEn ? 'Leads' : 'Tiềm năng'}</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-[#0B192C] tabular-nums">
            {kpis.byStage.lead}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{isEn ? 'Demo Viewed' : 'Đã xem Demo'}</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-amber-700 tabular-nums">
            {kpis.byStage.demo_viewed}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{isEn ? 'Purchased' : 'Đã mua dịch vụ'}</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-700 tabular-nums">
            {kpis.byStage.purchased}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{isEn ? 'Expansion' : 'Nhu cầu mở rộng'}</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-[#C8102E] tabular-nums">
            {kpis.byStage.expansion}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{isEn ? 'Collected Revenue' : 'Thực thu (VND)'}</p>
          <p className="mt-1 font-mono text-lg font-extrabold text-[#0B192C] tabular-nums truncate">
            {formatVnd(kpis.collectedVnd)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {kpis.pendingCare} {isEn ? 'care tasks due' : 'điểm chạm cần chăm sóc'}
          </p>
        </div>
      </div>

      {/* Action & Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-[#F8FAFC] p-1 text-xs">
            <button
              type="button"
              onClick={() => setStageFilter('all')}
              className={`rounded-md px-2.5 py-1.5 font-semibold whitespace-nowrap ${
                stageFilter === 'all' ? 'bg-[#0B192C] text-white' : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              {isEn ? 'All' : 'Tất cả'} ({agencyClients.length})
            </button>
            {STAGES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`rounded-md px-2.5 py-1.5 font-semibold whitespace-nowrap ${
                  stageFilter === st
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {getStageLabel(st, lang)} ({kpis.byStage[st]})
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={isEn ? 'Search brand, domain, repo...' : 'Tìm thương hiệu, tên miền, repo...'}
              className="w-56 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowImportModal((v) => !v);
              setShowNewClientForm(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>{isEn ? 'Import from Briefs' : 'Chuyển từ Yêu cầu'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowNewClientForm((v) => !v);
              setShowImportModal(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isEn ? 'New CRM Client' : 'Thêm Khách hàng'}</span>
          </button>
        </div>
      </div>

      {/* Import from Submissions Panel */}
      {showImportModal && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn
                ? 'Convert Client Brief into CRM + DevOps Record'
                : 'Chọn Yêu cầu khách hàng để chuyển sang CRM & cấp Cổng Khách Hàng'}
            </h3>
            <button
              type="button"
              onClick={() => setShowImportModal(false)}
              className="text-xs font-semibold text-slate-500 hover:text-[#0B192C]"
            >
              {isEn ? 'Close' : 'Đóng'}
            </button>
          </div>
          {submissions.length === 0 ? (
            <p className="text-xs text-slate-500">
              {isEn ? 'No submissions found yet.' : 'Chưa có yêu cầu nào để chuyển.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {submissions.slice(0, 10).map((sub) => (
                <div
                  key={sub.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#0B192C]">
                      {sub.formData.brandName} · <span className="font-normal text-slate-600">{sub.formData.fullName}</span>
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {sub.requestCode} · {sub.formData.industry}
                      {sub.formData.referralCode ? ` · Ref: ${sub.formData.referralCode}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleImportFromSubmission(sub.id)}
                    className="rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132845] whitespace-nowrap"
                  >
                    {isEn ? 'Import to CRM' : 'Đưa vào CRM'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Manual New Client Form */}
      {showNewClientForm && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-[#0B192C]">
            {isEn ? 'Create CRM Client & DevOps Profile' : 'Tạo mới Hồ sơ Khách hàng CRM'}
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={isEn ? 'Client Full Name *' : 'Họ tên khách hàng *'}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              type="text"
              value={newBrand}
              onChange={(e) => setNewBrand(e.target.value)}
              placeholder={isEn ? 'Brand / Project Name *' : 'Tên thương hiệu / Dự án *'}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              type="text"
              value={newIndustry}
              onChange={(e) => setNewIndustry(e.target.value)}
              placeholder={isEn ? 'Industry (e.g. Nail Spa)' : 'Ngành nghề (VD: Nail Spa)'}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Email"
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              type="text"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder={isEn ? 'Phone / Zalo / WhatsApp' : 'SĐT / Zalo / Messenger'}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <select
              value={newCurrency}
              onChange={(e) => setNewCurrency(e.target.value as 'VND' | 'USD')}
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="VND">VND (Khách Việt Nam)</option>
              <option value="USD">USD (International Client)</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewClientForm(false)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600"
            >
              {isEn ? 'Cancel' : 'Hủy'}
            </button>
            <button
              type="button"
              onClick={() => void handleCreateManualClient()}
              className="rounded-lg bg-[#C8102E] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#A50D26]"
            >
              {isEn ? 'Save Client' : 'Lưu vào CRM'}
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace: Client List (Left) + Detailed CRM/DevOps Inspector (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left List */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden">
          {filteredClients.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              {isEn ? 'No clients match this filter.' : 'Không có khách hàng nào khớp bộ lọc.'}
            </div>
          ) : (
            filteredClients.map((client) => {
              const selected = activeClient?.id === client.id;
              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => setSelectedId(client.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selected ? 'bg-[#0B192C] text-white' : 'bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display text-sm font-bold truncate">{client.brandName}</p>
                    <span
                      className={`font-mono text-[11px] shrink-0 ${
                        selected ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {client.clientCode}
                    </span>
                  </div>
                  <p className={`mt-1 text-xs truncate ${selected ? 'text-slate-300' : 'text-slate-600'}`}>
                    {client.fullName} · {getStageLabel(client.stage, lang)}
                  </p>
                  <div
                    className={`mt-2 flex items-center justify-between text-[11px] font-mono ${
                      selected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    <span className="truncate">
                      {client.devOps.productionDomain || client.devOps.githubRepo || 'pending-domain'}
                    </span>
                    <span className="shrink-0">{client.devOps.githubReleaseTag || 'v1.0'}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Workspace */}
        {activeClient ? (
          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
            {/* Client Header */}
            <div className="border-b border-slate-200 p-5 flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                  <span>{activeClient.clientCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeClient.referralCode}</span>
                  {activeClient.referredByCode && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 font-semibold">
                        Ref by {activeClient.referredByCode}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="mt-1 font-display text-lg font-extrabold text-[#0B192C]">
                  {activeClient.brandName}
                </h2>
                <p className="text-xs text-slate-600">
                  {activeClient.fullName} · {activeClient.email || '—'} · {activeClient.phoneZalo || '—'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(
                      getPortalUrl(activeClient.portalToken, activeClient.preferredLanguage),
                      isEn ? 'Client Portal link copied!' : 'Đã sao chép link Cổng Khách Hàng!'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Copy Portal Link' : 'Chép link Cổng KH'}</span>
                </button>
                {onOpenClientPortal && (
                  <button
                    type="button"
                    onClick={() => onOpenClientPortal(activeClient.portalToken)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132845] whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Open Client Portal' : 'Xem Cổng KH'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void deleteAgencyClient(activeClient.id);
                    onNotify(isEn ? 'Client removed.' : 'Đã xóa hồ sơ khách hàng.');
                  }}
                  aria-label="Delete client"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:border-[#C8102E] hover:text-[#C8102E]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Sub-Tab Selector */}
            <div className="flex overflow-x-auto border-b border-slate-200 bg-[#F8FAFC] px-4 pt-2 gap-1 text-xs">
              {[
                { id: 'profile', label: isEn ? 'CRM Stage & Warranty' : 'Giai đoạn CRM & Bảo hành' },
                { id: 'devops', label: isEn ? 'DevOps (AI Studio → GitHub → CF)' : 'Sổ DevOps (AI → Git → CF)' },
                { id: 'quota', label: isEn ? 'Annual Upgrade Quota' : 'Hạn mức Nâng cấp Năm' },
                { id: 'care', label: isEn ? '4-Step Customer Care' : 'Chăm sóc 4 Điểm chạm' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setDetailSubTab(st.id as typeof detailSubTab)}
                  className={`border-b-2 px-3 py-2 font-semibold whitespace-nowrap transition-colors ${
                    detailSubTab === st.id
                      ? 'border-[#C8102E] text-[#0B192C]'
                      : 'border-transparent text-slate-500 hover:text-[#0B192C]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Sub-Tab Body */}
            <div className="p-5 space-y-5 text-xs">
              {detailSubTab === 'profile' && (
                <div className="space-y-5">
                  {/* Pipeline Stage Selector */}
                  <div>
                    <p className="font-semibold text-[#0B192C] mb-2">
                      {isEn ? 'Client Pipeline Classification' : 'Phân loại Nhóm Khách hàng (4 Giai đoạn)'}
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {STAGES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            void handleSaveClient(
                              { ...activeClient, stage: st },
                              `${activeClient.brandName} → ${getStageLabel(st, lang)}`
                            )
                          }
                          className={`rounded-lg border px-3 py-2.5 text-left font-semibold transition-colors ${
                            activeClient.stage === st
                              ? 'border-[#0B192C] bg-[#0B192C] text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-[#0B192C]'
                          }`}
                        >
                          {getStageLabel(st, lang)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Lifetime Core Warranty & Source Handover Controls */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#0B192C]">
                          <ShieldCheck className="h-4 w-4 text-emerald-700" />
                          <span>{isEn ? 'Lifetime Core Warranty' : 'Bảo hành Lõi Trọn đời'}</span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {activeClient.lifetimeWarranty.certificateCode}
                        </span>
                      </div>

                      <label className="flex items-center gap-2 text-slate-700">
                        <input
                          type="checkbox"
                          checked={activeClient.lifetimeWarranty.hostedOnStudioInfra}
                          onChange={(e) =>
                            void handleSaveClient({
                              ...activeClient,
                              lifetimeWarranty: {
                                ...activeClient.lifetimeWarranty,
                                hostedOnStudioInfra: e.target.checked,
                                active:
                                  e.target.checked &&
                                  activeClient.lifetimeWarranty.thirdPartyCodeUntouched,
                              },
                            })
                          }
                        />
                        <span>
                          {isEn
                            ? 'Running on Studio Cloudflare / Google infra'
                            : 'Đang chạy trên hạ tầng Cloudflare/Google của Studio'}
                        </span>
                      </label>

                      <label className="flex items-center gap-2 text-slate-700">
                        <input
                          type="checkbox"
                          checked={activeClient.lifetimeWarranty.thirdPartyCodeUntouched}
                          onChange={(e) =>
                            void handleSaveClient({
                              ...activeClient,
                              lifetimeWarranty: {
                                ...activeClient.lifetimeWarranty,
                                thirdPartyCodeUntouched: e.target.checked,
                                active:
                                  activeClient.lifetimeWarranty.hostedOnStudioInfra &&
                                  e.target.checked,
                              },
                            })
                          }
                        />
                        <span>
                          {isEn
                            ? 'Core source untouched by 3rd-party edits'
                            : 'Mã nguồn lõi chưa bị bên thứ 3 tự ý chỉnh sửa'}
                        </span>
                      </label>

                      <p
                        className={`font-semibold ${
                          activeClient.lifetimeWarranty.active
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {activeClient.lifetimeWarranty.active
                          ? isEn
                            ? 'Status: Active Lifetime Core Protection'
                            : 'Trạng thái: Đang kích hoạt Bảo hành Lõi Trọn đời'
                          : isEn
                            ? 'Status: Transitioned to Paid Support (Guardrail triggered)'
                            : 'Trạng thái: Chuyển sang Hỗ trợ tính phí (ngoài điều kiện bảo hành lõi)'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center gap-1.5 font-bold text-[#0B192C]">
                        <Code2 className="h-4 w-4 text-[#C8102E]" />
                        <span>{isEn ? 'Source Code Handover' : 'Bàn giao Mã nguồn GitHub'}</span>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">
                          {isEn ? 'Handover Policy' : 'Chế độ bàn giao'}
                        </label>
                        <select
                          value={activeClient.devOps.sourceHandoverMode}
                          onChange={(e) =>
                            void handleSaveClient({
                              ...activeClient,
                              devOps: {
                                ...activeClient.devOps,
                                sourceHandoverMode: e.target.value as SourceHandoverMode,
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="managed_escrow">
                            {isEn
                              ? 'Managed Hosting + GitHub Access on 100% Settlement'
                              : 'Studio vận hành + Bàn giao GitHub khi tất toán 100%'}
                          </option>
                          <option value="full_handover">
                            {isEn
                              ? 'Full Repo Ownership Transfer + Deploy Playbook'
                              : 'Bàn giao Toàn quyền Repo GitHub + Tài liệu Deploy'}
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">
                          {isEn ? 'Current Handover Status' : 'Tiến độ bàn giao mã nguồn'}
                        </label>
                        <select
                          value={activeClient.devOps.sourceHandoverStatus}
                          onChange={(e) =>
                            void handleSaveClient(
                              {
                                ...activeClient,
                                devOps: {
                                  ...activeClient.devOps,
                                  sourceHandoverStatus: e.target.value as SourceHandoverStatus,
                                  sourceHandoverDate:
                                    e.target.value === 'handed_over'
                                      ? new Date().toISOString().slice(0, 10)
                                      : activeClient.devOps.sourceHandoverDate,
                                },
                              },
                              isEn ? 'Source handover status updated.' : 'Đã cập nhật trạng thái bàn giao mã nguồn.'
                            )
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="not_started">{isEn ? 'Not started' : 'Chưa bắt đầu'}</option>
                          <option value="in_development">{isEn ? 'In development' : 'Đang lập trình'}</option>
                          <option value="ready_on_settlement">
                            {isEn ? 'Ready on 100% Settlement' : 'Sẵn sàng bàn giao khi tất toán'}
                          </option>
                          <option value="handed_over">
                            {isEn ? 'Handed Over to Client' : 'Đã bàn giao mã nguồn'}
                          </option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Internal Admin Notes */}
                  <div>
                    <label className="block font-semibold text-[#0B192C] mb-1.5">
                      {isEn ? 'Internal Strategy & Upsell Notes' : 'Ghi chú nội bộ & Định hướng mở rộng'}
                    </label>
                    <textarea
                      rows={3}
                      value={activeClient.internalNotes}
                      onChange={(e) =>
                        void handleSaveClient({ ...activeClient, internalNotes: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 p-3 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {detailSubTab === 'devops' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        AI Studio Project Name
                      </label>
                      <input
                        type="text"
                        value={activeClient.devOps.aiStudioProjectName}
                        onChange={(e) =>
                          void handleSaveClient({
                            ...activeClient,
                            devOps: { ...activeClient.devOps, aiStudioProjectName: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        AI Studio Spec Version
                      </label>
                      <input
                        type="text"
                        value={activeClient.devOps.aiStudioSpecVersion}
                        onChange={(e) =>
                          void handleSaveClient({
                            ...activeClient,
                            devOps: { ...activeClient.devOps, aiStudioSpecVersion: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        GitHub Repo (owner/repo)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={activeClient.devOps.githubOwner}
                          onChange={(e) =>
                            void handleSaveClient({
                              ...activeClient,
                              devOps: { ...activeClient.devOps, githubOwner: e.target.value },
                            })
                          }
                          placeholder="owner"
                          className="w-1/3 rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                        />
                        <input
                          type="text"
                          value={activeClient.devOps.githubRepo}
                          onChange={(e) =>
                            void handleSaveClient({
                              ...activeClient,
                              devOps: { ...activeClient.devOps, githubRepo: e.target.value },
                            })
                          }
                          placeholder="repo-name"
                          className="w-2/3 rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                          Git Branch
                        </label>
                        <input
                          type="text"
                          value={activeClient.devOps.githubBranch}
                          onChange={(e) =>
                            void handleSaveClient({
                              ...activeClient,
                              devOps: { ...activeClient.devOps, githubBranch: e.target.value },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                          Release Tag
                        </label>
                        <input
                          type="text"
                          value={activeClient.devOps.githubReleaseTag}
                          onChange={(e) =>
                            void handleSaveClient({
                              ...activeClient,
                              devOps: { ...activeClient.devOps, githubReleaseTag: e.target.value },
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Cloudflare Worker / Pages Name
                      </label>
                      <input
                        type="text"
                        value={activeClient.devOps.cloudflareWorkerName}
                        onChange={(e) =>
                          void handleSaveClient({
                            ...activeClient,
                            devOps: { ...activeClient.devOps, cloudflareWorkerName: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Production Domain & DNS Status
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={activeClient.devOps.productionDomain}
                          onChange={(e) =>
                            void handleSaveClient({
                              ...activeClient,
                              devOps: { ...activeClient.devOps, productionDomain: e.target.value },
                            })
                          }
                          placeholder="brand.com"
                          className="flex-1 rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                        />
                        <select
                          value={activeClient.devOps.dnsStatus}
                          onChange={(e) =>
                            void handleSaveClient({
                              ...activeClient,
                              devOps: { ...activeClient.devOps, dnsStatus: e.target.value as DnsStatus },
                            })
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                        >
                          <option value="demo_subdomain">Demo Subdomain</option>
                          <option value="dns_pending">DNS Pending</option>
                          <option value="custom_domain_live">Custom Live</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Firebase Project / DB ID
                      </label>
                      <input
                        type="text"
                        value={activeClient.devOps.firebaseDatabaseId}
                        onChange={(e) =>
                          void handleSaveClient({
                            ...activeClient,
                            devOps: { ...activeClient.devOps, firebaseDatabaseId: e.target.value },
                          })
                        }
                        placeholder="firestore-db-id"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Demo Subdomain URL
                      </label>
                      <input
                        type="url"
                        value={activeClient.devOps.demoSubdomainUrl}
                        onChange={(e) =>
                          void handleSaveClient({
                            ...activeClient,
                            devOps: { ...activeClient.devOps, demoSubdomainUrl: e.target.value },
                          })
                        }
                        placeholder="https://demoweb-xxx.duyvo.win"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                      />
                    </div>
                  </div>

                  {/* Release & Upgrade Changelog */}
                  <div className="border-t border-slate-200 pt-4 space-y-3">
                    <div className="flex items-center gap-2 font-bold text-[#0B192C]">
                      <GitBranch className="h-4 w-4 text-[#C8102E]" />
                      <span>
                        {isEn
                          ? 'Upgrade Changelog (Fast Future Scaling)'
                          : 'Nhật ký Triển khai & Nâng cấp (Changelog)'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={chgVersion}
                        onChange={(e) => setChgVersion(e.target.value)}
                        placeholder="v1.3.0"
                        className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                      />
                      <select
                        value={chgType}
                        onChange={(e) => setChgType(e.target.value as typeof chgType)}
                        className="sm:col-span-3 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      >
                        <option value="enhancement">{isEn ? 'Enhancement' : 'Cải tiến'}</option>
                        <option value="new_feature">{isEn ? 'New Feature' : 'Tính năng mới'}</option>
                        <option value="security_patch">{isEn ? 'Security Patch' : 'Vá bảo mật'}</option>
                        <option value="initial_build">{isEn ? 'Initial Build' : 'Bản đầu tiên'}</option>
                      </select>
                      <input
                        type="text"
                        value={chgTitle}
                        onChange={(e) => setChgTitle(e.target.value)}
                        placeholder={isEn ? 'What changed / deployed...' : 'Mô tả hạng mục nâng cấp...'}
                        className="sm:col-span-5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleAddChangelog()}
                        className="sm:col-span-2 rounded-lg bg-[#0B192C] px-3 py-1.5 font-semibold text-white hover:bg-[#132845] whitespace-nowrap"
                      >
                        {isEn ? 'Log Release' : 'Ghi nhật ký'}
                      </button>
                    </div>

                    <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                      {(activeClient.devOps.upgradeChangelog || []).length === 0 ? (
                        <p className="p-4 text-slate-400">
                          {isEn ? 'No releases logged yet.' : 'Chưa có nhật ký phiên bản nào.'}
                        </p>
                      ) : (
                        activeClient.devOps.upgradeChangelog.map((entry) => (
                          <div key={entry.id} className="flex items-start justify-between gap-3 p-3">
                            <div>
                              <p className="font-semibold text-[#0B192C]">
                                <span className="font-mono text-[#C8102E] mr-2">{entry.version}</span>
                                {entry.title}
                              </p>
                              {entry.notes && <p className="mt-0.5 text-slate-500">{entry.notes}</p>}
                            </div>
                            <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                              {entry.date}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {detailSubTab === 'quota' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                    <div>
                      <p className="font-bold text-[#0B192C]">{activeClient.upgradeQuota.planName}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {activeClient.upgradeQuota.startsAt} → {activeClient.upgradeQuota.expiresAt}
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 font-semibold text-[#0B192C]">
                      <input
                        type="checkbox"
                        checked={activeClient.upgradeQuota.enabled}
                        onChange={(e) =>
                          void handleSaveClient({
                            ...activeClient,
                            upgradeQuota: { ...activeClient.upgradeQuota, enabled: e.target.checked },
                          })
                        }
                      />
                      <span>{isEn ? 'Active Annual Retainer' : 'Kích hoạt Gói Nâng cấp Năm'}</span>
                    </label>
                  </div>

                  {/* Quota Limit Settings + Visual Progress */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0B192C]">
                          {isEn ? 'Enhancement Requests / Year' : 'Yêu cầu Cải tiến / Năm'}
                        </span>
                        <span className="font-mono font-bold text-[#0B192C] tabular-nums">
                          {activeClient.upgradeQuota.usedRequests} /{' '}
                          {activeClient.upgradeQuota.maxRequestsPerYear}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-[#0B192C]"
                          style={{
                            width: `${Math.min(
                              100,
                              (activeClient.upgradeQuota.usedRequests /
                                Math.max(1, activeClient.upgradeQuota.maxRequestsPerYear)) *
                                100
                            )}%`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-slate-500">{isEn ? 'Max per year:' : 'Hạn mức tối đa:'}</span>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={activeClient.upgradeQuota.maxRequestsPerYear}
                          onChange={(e) =>
                            void handleSaveClient({
                              ...activeClient,
                              upgradeQuota: {
                                ...activeClient.upgradeQuota,
                                maxRequestsPerYear: Math.max(0, Number(e.target.value) || 0),
                              },
                            })
                          }
                          className="w-20 rounded-md border border-slate-300 px-2 py-1 text-right font-mono tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0B192C]">
                          {isEn ? 'New Feature Modules / Year' : 'Tính năng Mới / Năm'}
                        </span>
                        <span className="font-mono font-bold text-[#C8102E] tabular-nums">
                          {activeClient.upgradeQuota.usedFeatures} /{' '}
                          {activeClient.upgradeQuota.maxFeaturesPerYear}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-[#C8102E]"
                          style={{
                            width: `${Math.min(
                              100,
                              (activeClient.upgradeQuota.usedFeatures /
                                Math.max(1, activeClient.upgradeQuota.maxFeaturesPerYear)) *
                                100
                            )}%`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-slate-500">{isEn ? 'Max per year:' : 'Hạn mức tối đa:'}</span>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={activeClient.upgradeQuota.maxFeaturesPerYear}
                          onChange={(e) =>
                            void handleSaveClient({
                              ...activeClient,
                              upgradeQuota: {
                                ...activeClient.upgradeQuota,
                                maxFeaturesPerYear: Math.max(0, Number(e.target.value) || 0),
                              },
                            })
                          }
                          className="w-20 rounded-md border border-slate-300 px-2 py-1 text-right font-mono tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Log a Completed Upgrade against Quota */}
                  <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                    <p className="font-semibold text-[#0B192C]">
                      {isEn ? 'Record Upgrade Delivery (Deducts Quota)' : 'Ghi nhận Lượt Nâng cấp (Trừ Hạn mức)'}
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <select
                        value={quotaCategory}
                        onChange={(e) => setQuotaCategory(e.target.value as typeof quotaCategory)}
                        className="sm:col-span-3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="enhancement">{isEn ? 'Enhancement (1 req)' : 'Cải tiến (1 lượt)'}</option>
                        <option value="new_feature">{isEn ? 'New Feature (1 slot)' : 'Tính năng mới (1 suất)'}</option>
                      </select>
                      <input
                        type="text"
                        value={quotaTitle}
                        onChange={(e) => setQuotaTitle(e.target.value)}
                        placeholder={isEn ? 'Upgrade summary...' : 'Nội dung nâng cấp đã làm...'}
                        className="sm:col-span-5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={quotaGitTag}
                        onChange={(e) => setQuotaGitTag(e.target.value)}
                        placeholder="Git tag (v1.3)"
                        className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleLogQuotaUsage()}
                        className="sm:col-span-2 rounded-lg bg-[#C8102E] px-3 py-1.5 font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap"
                      >
                        {isEn ? 'Log Usage' : 'Trừ hạn mức'}
                      </button>
                    </div>
                  </div>

                  {/* Quota Ledger List */}
                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                    {(activeClient.upgradeQuota.entries || []).length === 0 ? (
                      <p className="p-4 text-slate-400">
                        {isEn ? 'No upgrade quota entries recorded yet.' : 'Chưa sử dụng lượt nâng cấp nào.'}
                      </p>
                    ) : (
                      activeClient.upgradeQuota.entries.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-3 p-3.5">
                          <div>
                            <p className="font-semibold text-[#0B192C]">{item.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {item.category === 'new_feature'
                                ? isEn
                                  ? 'New Feature Module'
                                  : 'Tính năng mới'
                                : isEn
                                  ? 'Enhancement Request'
                                  : 'Yêu cầu cải tiến'}{' '}
                              · {item.gitTag || 'main'} · {item.status}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {item.date}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {detailSubTab === 'care' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-[#0B192C] font-bold">
                    <HeartHandshake className="h-4 w-4 text-[#C8102E]" />
                    <span>
                      {isEn
                        ? '4-Touchpoint Proactive Retention Playbook'
                        : 'Kịch bản Chăm sóc Chủ động 4 Điểm chạm'}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                    {activeClient.careTouchpoints.map((tp) => {
                      const isDone = tp.status === 'done';
                      return (
                        <div
                          key={tp.id}
                          className="flex flex-wrap items-center justify-between gap-3 p-4"
                        >
                          <div className="min-w-0 flex-1">
                            <p className={`font-semibold ${isDone ? 'text-slate-400 line-through' : 'text-[#0B192C]'}`}>
                              {tp.title[lang]}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                              {isEn ? 'Due:' : 'Lịch hẹn:'} {tp.dueDate} · {tp.channel.toUpperCase()}
                            </p>
                            {tp.note && <p className="mt-1 text-slate-600">{tp.note}</p>}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyText(
                                  buildCareMessageTemplate(activeClient, tp, agencyCommerce),
                                  isEn
                                    ? 'Personalized care message copied!'
                                    : 'Đã chép mẫu tin nhắn chăm sóc cá nhân hóa!'
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              <span>{isEn ? 'Copy Msg' : 'Chép tin nhắn'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextList = activeClient.careTouchpoints.map((x) =>
                                  x.id === tp.id
                                    ? {
                                        ...x,
                                        status: isDone ? ('pending' as const) : ('done' as const),
                                        completedAt: isDone ? undefined : new Date().toISOString(),
                                      }
                                    : x
                                );
                                void handleSaveClient(
                                  { ...activeClient, careTouchpoints: nextList },
                                  isDone
                                    ? isEn
                                      ? 'Reopened touchpoint.'
                                      : 'Đã mở lại điểm chạm.'
                                    : isEn
                                      ? 'Marked touchpoint complete.'
                                      : 'Đã hoàn tất điểm chạm chăm sóc.'
                                );
                              }}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold whitespace-nowrap ${
                                isDone
                                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'bg-[#0B192C] text-white hover:bg-[#132845]'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>{isDone ? (isEn ? 'Done' : 'Xong') : isEn ? 'Mark Done' : 'Hoàn tất'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
            <Server className="mx-auto h-8 w-8 text-slate-300 mb-3" />
            <p>{isEn ? 'Select or add a client to manage CRM & DevOps.' : 'Chọn hoặc thêm khách hàng để quản lý CRM & DevOps.'}</p>
          </div>
        )}
      </div>
    </div>
  );
}
