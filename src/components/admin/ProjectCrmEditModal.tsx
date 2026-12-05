import { useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import {
  PROJECT_LIFECYCLE_STAGES,
  type ProjectCrmRecord,
  type ProjectCrmUpsertPayload,
  type ProjectDomainStatus,
  type ProjectLifecycleStage,
  type ProjectPaymentStatus,
  type ProjectPriority,
} from '../../types/projectCrm';

interface ProjectCrmEditModalProps {
  lang: 'vi' | 'en';
  initialProject?: ProjectCrmRecord | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: ProjectCrmUpsertPayload) => Promise<void>;
}

export function ProjectCrmEditModal({
  lang,
  initialProject,
  saving,
  onClose,
  onSubmit,
}: ProjectCrmEditModalProps) {
  const isEn = lang === 'en';
  const isEdit = Boolean(initialProject);

  const [clientName, setClientName] = useState(initialProject?.clientName || '');
  const [brandName, setBrandName] = useState(initialProject?.brandName || '');
  const [industry, setIndustry] = useState(initialProject?.industry || '');
  const [phoneZalo, setPhoneZalo] = useState(initialProject?.phoneZalo || '');
  const [email, setEmail] = useState(initialProject?.email || '');
  const [contactChannel, setContactChannel] = useState(initialProject?.contactChannel || 'Zalo');
  const [leadSource, setLeadSource] = useState(initialProject?.leadSource || 'Form Website');
  const [priority, setPriority] = useState<ProjectPriority>(initialProject?.priority || 'standard');
  const [ownerName, setOwnerName] = useState(initialProject?.ownerName || 'Duy Võ');
  const [tagsText, setTagsText] = useState((initialProject?.tags || []).join(', '));
  const [stage, setStage] = useState<ProjectLifecycleStage>(initialProject?.stage || 'intake');

  const [demoUrl, setDemoUrl] = useState(initialProject?.demoUrl || '');
  const [liveUrl, setLiveUrl] = useState(initialProject?.liveUrl || '');
  const [repoUrl, setRepoUrl] = useState(initialProject?.repoUrl || '');
  const [cloudflareUrl, setCloudflareUrl] = useState(initialProject?.cloudflareUrl || '');
  const [dealRoomUrl, setDealRoomUrl] = useState(initialProject?.dealRoomUrl || '');
  const [driveAssetsUrl, setDriveAssetsUrl] = useState(initialProject?.driveAssetsUrl || '');
  const [domainName, setDomainName] = useState(initialProject?.domainName || '');
  const [domainStatus, setDomainStatus] = useState<ProjectDomainStatus>(
    initialProject?.domainStatus || 'not_purchased'
  );
  const [infraProvider, setInfraProvider] = useState(
    initialProject?.infraProvider || 'Cloudflare Workers + D1'
  );
  const [renewalDate, setRenewalDate] = useState(initialProject?.renewalDate || '');
  const [currentVersion, setCurrentVersion] = useState(initialProject?.currentVersion || 'v0.1');
  const [techStackSummary, setTechStackSummary] = useState(
    initialProject?.techStackSummary || 'React + Vite + Tailwind + Cloudflare Edge'
  );

  const [packageScope, setPackageScope] = useState(initialProject?.packageScope || '');
  const [contractValueVnd, setContractValueVnd] = useState(
    String(initialProject?.contractValueVnd || 0)
  );
  const [paidAmountVnd, setPaidAmountVnd] = useState(String(initialProject?.paidAmountVnd || 0));
  const [paymentStatus, setPaymentStatus] = useState<ProjectPaymentStatus>(
    initialProject?.paymentStatus || 'unpaid'
  );
  const [closedDate, setClosedDate] = useState(initialProject?.closedDate || '');
  const [targetLaunchDate, setTargetLaunchDate] = useState(initialProject?.targetLaunchDate || '');

  const [nextAction, setNextAction] = useState(initialProject?.nextAction || '');
  const [nextCareDate, setNextCareDate] = useState(initialProject?.nextCareDate || '');
  const [clientVisionSummary, setClientVisionSummary] = useState(
    initialProject?.clientVisionSummary || ''
  );
  const [adminPrivateNotes, setAdminPrivateNotes] = useState(
    initialProject?.adminPrivateNotes || ''
  );
  const [initialIdeaNote, setInitialIdeaNote] = useState('');
  const [formError, setFormError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim() && !clientName.trim()) {
      setFormError(
        isEn
          ? 'Please enter at least a Brand Name or Client Name.'
          : 'Vui lòng nhập ít nhất Tên thương hiệu hoặc Họ tên khách hàng.'
      );
      return;
    }
    setFormError('');
    const parsedTags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    await onSubmit({
      id: initialProject?.id,
      submissionId: initialProject?.submissionId,
      requestCode: initialProject?.requestCode,
      dealToken: initialProject?.dealToken,
      clientName: clientName.trim() || brandName.trim(),
      brandName: brandName.trim() || clientName.trim(),
      industry: industry.trim(),
      phoneZalo: phoneZalo.trim(),
      email: email.trim(),
      contactChannel: contactChannel.trim() || 'Zalo',
      leadSource: leadSource.trim() || 'Form Website',
      priority,
      ownerName: ownerName.trim() || 'Admin',
      tags: parsedTags,
      stage,
      demoUrl: demoUrl.trim(),
      liveUrl: liveUrl.trim(),
      repoUrl: repoUrl.trim(),
      cloudflareUrl: cloudflareUrl.trim(),
      dealRoomUrl: dealRoomUrl.trim(),
      driveAssetsUrl: driveAssetsUrl.trim(),
      domainName: domainName.trim(),
      domainStatus,
      infraProvider: infraProvider.trim(),
      renewalDate,
      currentVersion: currentVersion.trim() || 'v0.1',
      techStackSummary: techStackSummary.trim(),
      packageScope: packageScope.trim(),
      contractValueVnd: Math.max(0, Number(contractValueVnd.replace(/[^0-9]/g, '')) || 0),
      paidAmountVnd: Math.max(0, Number(paidAmountVnd.replace(/[^0-9]/g, '')) || 0),
      paymentStatus,
      closedDate,
      targetLaunchDate,
      nextAction: nextAction.trim(),
      nextCareDate,
      clientVisionSummary: clientVisionSummary.trim(),
      adminPrivateNotes: adminPrivateNotes.trim(),
      initialIdeaNote: !isEdit ? initialIdeaNote.trim() : undefined,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Chỉnh sửa hồ sơ dự án' : 'Tạo mới hồ sơ khách hàng & dự án'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/45 p-3 sm:p-6 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSave(e)}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-[#FAFBFD] px-5 py-4">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C8102E]">
              {isEdit ? initialProject?.projectCode : 'NEW PROJECT 360°'}
            </p>
            <h3 className="font-display text-base font-extrabold text-[#0B192C]">
              {isEdit
                ? isEn
                  ? 'Edit Client & Web-Project Profile'
                  : 'Cập nhật Hồ sơ Khách hàng & Dự án Web'
                : isEn
                  ? 'Create Client & Web-Project Profile'
                  : 'Tạo Hồ sơ Khách hàng & Dự án Web mới'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-[#0B192C] hover:text-[#0B192C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-200 px-5 py-4 space-y-6">
          {formError && (
            <div className="rounded-lg border border-[#C8102E]/30 bg-[#C8102E]/5 px-3.5 py-2.5 text-xs font-semibold text-[#C8102E]">
              {formError}
            </div>
          )}

          {/* Section 01: Identity & Contact */}
          <section className="space-y-3">
            <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
              01 · {isEn ? 'Client Identity & Contact' : 'Thông tin Khách hàng & Liên hệ'}
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Brand / Project Name *' : 'Tên thương hiệu / Dự án *'}
                </span>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="VD: Nội thất An Gia Studio"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Client Full Name *' : 'Họ tên khách hàng *'}
                </span>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="VD: Anh Nguyễn Minh Quân"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Industry' : 'Ngành nghề'}
                </span>
                <input
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="VD: Nha khoa / Nội thất / F&B"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Phone / Zalo' : 'SĐT / Zalo'}
                </span>
                <input
                  type="text"
                  value={phoneZalo}
                  onChange={(e) => setPhoneZalo(e.target.value)}
                  placeholder="09xx xxx xxx"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="khach@thuonghieu.vn"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Preferred Channel' : 'Kênh liên lạc ưu tiên'}
                </span>
                <select
                  value={contactChannel}
                  onChange={(e) => setContactChannel(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                >
                  <option value="Zalo">Zalo</option>
                  <option value="Điện thoại">Điện thoại</option>
                  <option value="Email">Email</option>
                  <option value="Messenger">Messenger</option>
                  <option value="Telegram / WhatsApp">Telegram / WhatsApp</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Lead Source' : 'Nguồn khách'}
                </span>
                <input
                  type="text"
                  value={leadSource}
                  onChange={(e) => setLeadSource(e.target.value)}
                  placeholder="Form Website / Giới thiệu / Zalo"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Priority Level' : 'Mức độ ưu tiên'}
                </span>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ProjectPriority)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                >
                  <option value="standard">{isEn ? 'Standard' : 'Chuẩn'}</option>
                  <option value="high">{isEn ? 'High Priority' : 'Ưu tiên cao'}</option>
                  <option value="vip">VIP</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Owner / Assignee' : 'Người phụ trách'}
                </span>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Duy Võ"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs sm:col-span-2 lg:col-span-3">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Tags (comma-separated)' : 'Thẻ phân loại (cách nhau bằng dấu phẩy)'}
                </span>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="VD: Nội thất, Cloudflare Edge, Đa ngôn ngữ, Đặt lịch"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* Section 02: 6-Stage Lifecycle, Key Links & Infrastructure */}
          <section className="pt-5 space-y-3">
            <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
              02 · {isEn ? 'Lifecycle Stage, Links & Infrastructure' : 'Giai đoạn, Liên kết & Hạ tầng Tên miền'}
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Current Stage (6 steps)' : 'Giai đoạn tiến trình (6 bước)'}
                </span>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value as ProjectLifecycleStage)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                >
                  {PROJECT_LIFECYCLE_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.step} · {isEn ? st.labelEn : st.labelVi}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Primary Domain' : 'Tên miền chính'}
                </span>
                <input
                  type="text"
                  value={domainName}
                  onChange={(e) => setDomainName(e.target.value)}
                  placeholder="thuonghieu.vn"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Domain / DNS / SSL Status' : 'Trạng thái DNS / SSL'}
                </span>
                <select
                  value={domainStatus}
                  onChange={(e) => setDomainStatus(e.target.value as ProjectDomainStatus)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                >
                  <option value="not_purchased">{isEn ? 'Not purchased' : 'Chưa mua tên miền'}</option>
                  <option value="configuring_dns">{isEn ? 'Configuring DNS' : 'Đang trỏ DNS'}</option>
                  <option value="ssl_active">{isEn ? 'SSL Active (Live)' : 'Đã kích hoạt SSL'}</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">Link Demo</span>
                <input
                  type="text"
                  value={demoUrl}
                  onChange={(e) => setDemoUrl(e.target.value)}
                  placeholder="https://demoweb-....duyvo.win"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">Link Website Live</span>
                <input
                  type="text"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder="https://thuonghieu.vn"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">Link GitHub Repo</span>
                <input
                  type="text"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">Link Cloudflare / Hosting</span>
                <input
                  type="text"
                  value={cloudflareUrl}
                  onChange={(e) => setCloudflareUrl(e.target.value)}
                  placeholder="https://dash.cloudflare.com/..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">Link Deal Room</span>
                <input
                  type="text"
                  value={dealRoomUrl}
                  onChange={(e) => setDealRoomUrl(e.target.value)}
                  placeholder="https://...?deal=..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Assets / Drive Folder' : 'Link Drive Tài nguyên / Ảnh'}
                </span>
                <input
                  type="text"
                  value={driveAssetsUrl}
                  onChange={(e) => setDriveAssetsUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Infrastructure Provider' : 'Hạ tầng triển khai'}
                </span>
                <input
                  type="text"
                  value={infraProvider}
                  onChange={(e) => setInfraProvider(e.target.value)}
                  placeholder="Cloudflare Workers + D1 + R2"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Current Version' : 'Phiên bản hiện tại'}
                </span>
                <input
                  type="text"
                  value={currentVersion}
                  onChange={(e) => setCurrentVersion(e.target.value)}
                  placeholder="v1.0"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Domain/Hosting Renewal' : 'Hạn gia hạn Tên miền/Hosting'}
                </span>
                <input
                  type="date"
                  value={renewalDate}
                  onChange={(e) => setRenewalDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs sm:col-span-2 lg:col-span-3">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Tech Stack Summary' : 'Tóm tắt công nghệ & cấu trúc'}
                </span>
                <input
                  type="text"
                  value={techStackSummary}
                  onChange={(e) => setTechStackSummary(e.target.value)}
                  placeholder="React 19 + Tailwind + Cloudflare D1 + Google Calendar"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* Section 03: Financial & Delivery */}
          <section className="pt-5 space-y-3">
            <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
              03 · {isEn ? 'Contract, Deposit & Delivery Schedule' : 'Tài chính, Cọc & Mốc Bàn giao'}
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-xs sm:col-span-2 lg:col-span-3">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Package & Scope' : 'Gói dịch vụ & Phạm vi đã chốt'}
                </span>
                <input
                  type="text"
                  value={packageScope}
                  onChange={(e) => setPackageScope(e.target.value)}
                  placeholder="VD: Website Doanh nghiệp + CMS + Form báo giá tự động"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Contract Value (VND)' : 'Giá trị hợp đồng (VND)'}
                </span>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={contractValueVnd}
                  onChange={(e) => setContractValueVnd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs tabular-nums text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Deposit / Paid Amount (VND)' : 'Đã cọc / Đã thanh toán (VND)'}
                </span>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={paidAmountVnd}
                  onChange={(e) => setPaidAmountVnd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs tabular-nums text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Payment Status' : 'Trạng thái thanh toán'}
                </span>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as ProjectPaymentStatus)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                >
                  <option value="unpaid">{isEn ? 'Unpaid' : 'Chưa cọc'}</option>
                  <option value="deposit_paid">{isEn ? 'Deposit Paid' : 'Đã đặt cọc'}</option>
                  <option value="partial">{isEn ? 'Partial Payment' : 'Thanh toán theo đợt'}</option>
                  <option value="paid_full">{isEn ? 'Paid in Full' : 'Đã tất toán 100%'}</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Deal Closed Date' : 'Ngày chốt đơn'}
                </span>
                <input
                  type="date"
                  value={closedDate}
                  onChange={(e) => setClosedDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Target Launch / Handover' : 'Hạn bàn giao dự kiến'}
                </span>
                <input
                  type="date"
                  value={targetLaunchDate}
                  onChange={(e) => setTargetLaunchDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* Section 04: Care Rhythm & Client Vision Memory */}
          <section className="pt-5 space-y-3">
            <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
              04 · {isEn ? 'Client Care & Project Memory' : 'Chăm sóc Khách & Trí nhớ Ý tưởng Dự án'}
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs sm:col-span-2">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Next Action' : 'Việc cần làm tiếp theo'}
                </span>
                <input
                  type="text"
                  value={nextAction}
                  onChange={(e) => setNextAction(e.target.value)}
                  placeholder="VD: Gửi bản Demo v1.1 qua Zalo và gọi thống nhất phần bảng giá"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Next Care Reminder' : 'Ngày hẹn chăm sóc tiếp theo'}
                </span>
                <input
                  type="date"
                  value={nextCareDate}
                  onChange={(e) => setNextCareDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs sm:col-span-3">
                <span className="font-semibold text-[#0B192C]">
                  {isEn
                    ? 'Core Client Vision & Preferences (Always visible in Executive Snapshot)'
                    : 'Tóm tắt Ý tưởng, Gu thẩm mỹ & Điều khách lưu ý (Luôn ghim trên Tổng quan nhanh)'}
                </span>
                <textarea
                  rows={3}
                  value={clientVisionSummary}
                  onChange={(e) => setClientVisionSummary(e.target.value)}
                  placeholder="Ghi ngắn gọn phong cách khách thích, mục tiêu kinh doanh chính, điểm cần tránh..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs leading-relaxed text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              <label className="block text-xs sm:col-span-3">
                <span className="font-semibold text-[#0B192C]">
                  {isEn ? 'Internal Admin Notes' : 'Ghi chú nội bộ Admin (tính cách khách, cơ hội nâng cấp)'}
                </span>
                <textarea
                  rows={2}
                  value={adminPrivateNotes}
                  onChange={(e) => setAdminPrivateNotes(e.target.value)}
                  placeholder="Thông tin nội bộ hỗ trợ chăm sóc lâu dài và đề xuất nâng cấp giai đoạn 2..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs leading-relaxed text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </label>

              {!isEdit && (
                <label className="block text-xs sm:col-span-3">
                  <span className="font-semibold text-[#0B192C]">
                    {isEn
                      ? 'Initial Client Idea to Log on Timeline (Optional)'
                      : 'Ghi nhanh ý tưởng đầu tiên của khách lên Dòng thời gian (Tùy chọn)'}
                  </span>
                  <textarea
                    rows={2}
                    value={initialIdeaNote}
                    onChange={(e) => setInitialIdeaNote(e.target.value)}
                    placeholder="VD: Khách muốn có bảng tính giá nhanh và nút đặt lịch hẹn Zalo..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs leading-relaxed text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                  />
                </label>
              )}
            </div>
          </section>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-[#FAFBFD] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
          >
            {isEn ? 'Cancel' : 'Hủy'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>
              {isEdit
                ? isEn
                  ? 'Save Changes'
                  : 'Lưu cập nhật'
                : isEn
                  ? 'Create Project'
                  : 'Tạo Hồ sơ Dự án'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
