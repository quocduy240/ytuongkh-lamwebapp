# KẾ HOẠCH NÂNG CẤP & ĐỒNG BỘ HỆ SINH THÁI KHÉP KÍN: YTUONGKH.DUYVO.WIN ⇄ PHANTICHWEBSITE.DUYVO.WIN

> **Tài liệu Chỉ đạo Triển khai (Implementation Plan & Master Prompt) dành cho Google AI Studio đang quản lý trực tiếp source code dự án `https://ytuongkh.duyvo.win/` (`https://github.com/quocduy240/YtuongKH-LamWebapp.git`)**
> - **Chuẩn kết nối**: `EdgeAudit-Gmail-DataBridge-v1` & `EdgeAudit-x-YtuongKH-Synergy-v1`
> - **Khóa định danh xuyên suốt (Unified SSO & Data Key)**: Địa chỉ Gmail khách hàng (`formData.email` / `clientEmail` ⇄ `customerGmail`) và tài khoản SuperAdmin (`quocduy240@gmail.com`)
> - **Cam kết bảo vệ chất xám (IP Protection)**: Toàn bộ báo cáo hiển thị cho khách hàng trên Frontend & Trang Demo cam kết **0% lộ mã nguồn kỹ thuật (`containsSourceCode: false`)**.

---

## PHẦN 1. PROMPT CHỈ ĐẠO TRỰC TIẾP CHO GOOGLE AI STUDIO (COPY & PASTE VÀO AI STUDIO CỦA YTUONGKH)

Bạn đang quản lý mã nguồn của ứng dụng **`https://ytuongkh.duyvo.win/`** (Repo: `https://github.com/quocduy240/YtuongKH-LamWebapp.git`) — Cổng thu thập ý tưởng thiết kế Website/Webapp trong 3 bước (`frontend_step1`, `frontend_step2`, `frontend_step3`, `frontend_thankyou`) và Nhà máy tạo Demo tự động (`AdminPortal`, `ClientCustomDemoPage`, `/api/factory/build-pack`, `/api/factory/refine-pack`, `/api/factory/build-demo`, `/api/factory/deploy-cloudflare`, `/api/factory/push-github`).

Hiện tại, dịch vụ thứ hai trong hệ sinh thái là **EdgeAudit Studio (`https://phantichwebsite.duyvo.win/`)** đã hoàn tất cổng **Cầu nối Dữ liệu & Chuẩn Nhúng Bên Thứ 3 qua Nhận diện Gmail (`/api/bridge/customer`, `/api/bridge/bind`, `/api/bridge/ytuongkh-synergy`, `/?embed=1&clientGmail=...`)**.

**Hãy thực hiện nâng cấp và đồng bộ `ytuongkh.duyvo.win` theo đúng 5 hạng mục dưới đây để hợp nhất cả 2 dịch vụ vào một quy trình khép kín tự động 100%.**

---

## PHẦN 2. MỐI LIÊN QUAN & SƠ ĐỒ QUY TRÌNH KHÉP KÍN 4 BƯỚC (CLOSED-LOOP PIPELINE)

### 2.1. Bảng Đối Chiếu Mối Liên Quan Giữa 2 Dự Án

| Chiều kích tích hợp | Vai trò của `ytuongkh.duyvo.win` (`YtuongKH-LamWebapp`) | Vai trò của `phantichwebsite.duyvo.win` (`EdgeAudit Studio`) | Giá trị Hợp lực Khép kín (Synergy Outcome) |
| :--- | :--- | :--- | :--- |
| **1. Chuỗi giá trị thiết kế Web** | **Đầu vào Kinh doanh (Inbound Brief & Demo Factory)**: Thu thập ý tưởng khách hàng qua 3 bước (`brandName`, `existingDomain`, `templateReferenceUrl`, `visualStyle`, `features`) và dựng bản Demo giao diện. | **Động cơ Chẩn đoán & Tái cấu trúc Kỹ thuật**: Quét sâu HTTP/3, OWASP, Đồ thị REA, Danh sách URL Thư mục chứa file, UserFlow 4 Persona và đóng gói `.ZIP` Cloudflare Worker. | Biến quy trình *"Khách điền form cảm tính"* thành *"Tự động bắt bệnh web cũ + Đề xuất tính năng có số liệu chứng minh + Sinh đặc tả RPD chính xác 100% để build web cực nhanh"*. |
| **2. Định danh khách hàng & Admin** | Xác thực khách hàng qua `formData.email` / `clientEmail` (`/api/factory/verify-email`) và SuperAdmin `quocduy240@gmail.com` (`aiStudioWorkspaceEmail`). | Cầu nối dữ liệu `EdgeAudit-Gmail-DataBridge-v1` nhận diện đúng `customerGmail` để trả báo cáo 0% Code và yêu cầu `quocduy240@gmail.com` để kích hoạt Phân Tích Toàn Diện. | Dùng chính **địa chỉ Gmail của khách** làm khóa liên kết duy nhất (Single Sign-On Data Key): Khách vừa nhập Gmail + link web ở YtuongKH là tự động nhận được hồ sơ chẩn đoán từ EdgeAudit. |
| **3. Đầu ra cho Google AI Studio** | Endpoint `/api/factory/build-pack` và `/api/factory/refine-pack` sinh `RPD_AI_STUDIO_MASTER_SPEC.md`, `demo-blueprint.json`, `wrangler.jsonc`. | Sinh gói `.ZIP` 11 files (`AISTUDIO_REBUILD_PROMPT.md`, `IMPLEMENTATION_PLAN.md`, `serena-digest.json` nén >85% token, `file-directories.json`, `0001_schema.sql`). | Hợp nhất thành **"Super AI Studio Build Pack"**: Vừa có thẩm mỹ, màu sắc, tính năng kinh doanh từ YtuongKH, vừa có sơ đồ thư mục file, schema D1 và bản vá bảo mật từ EdgeAudit. |
| **4. Chốt Hợp đồng & Bảo vệ IP** | Trang `ClientCustomDemoPage` (`/demo/:demoId`) cho khách xem bản Demo giao diện kèm chế độ `sourceHandoverMode: "managed_escrow"` và thanh toán Stripe/PayPal/Wise. | Báo cáo Đề xuất Nâng cấp Gửi Khách (`ClientProposalSection` & `/api/bridge/customer`) cam kết `containsSourceCode: false` (0% lộ code Worker/D1). | Nhúng trực tiếp Widget/Iframe **So sánh Trước/Sau (Điểm F -> A+, TTFB giảm 90%, ROI chuyển đổi)** ngay cạnh bản Demo trên YtuongKH để khách tin tưởng bấm chấp thuận & thanh toán hợp đồng ngay. |

### 2.2. Lưu Đồ Quy Trình Khép Kín 4 Bước

```text
[BƯỚC 1: KHÁCH NHẬP Ý TƯỞNG & GMAIL TẠI YTUONGKH.DUYVO.WIN]
  Khách điền Bước 1 (email Gmail, brandName, existingDomain / templateReferenceUrl)
         │
         ▼ (Tự động gọi POST /api/bridge/bind & GET /api/bridge/customer?gmail=...)
[BƯỚC 2: EDGEAUDIT CHẨN ĐOÁN NGẦM & TRẢ HỒ SƠ 0% CODE THEO GMAIL]
  EdgeAudit (phantichwebsite.duyvo.win) quét HTTP/3, OWASP, Đồ thị REA, Thư mục File & UserFlow
  -> Hiển thị thẻ "Chẩn Đoán Nhanh Web Cũ/Web Mẫu" ngay ở Bước 1 & Tự động gợi ý Tính năng ở Bước 2
         │
         ▼ (SuperAdmin quocduy240@gmail.com bấm Tạo AI Studio Master Pack trong AdminPortal)
[BƯỚC 3: HỢP NHẤT RPD MASTER SPEC + SERENA DIGEST + GÓI .ZIP 11 FILES]
  /api/factory/build-pack ghép RPD_AI_STUDIO_MASTER_SPEC.md của YtuongKH với
  Mục 7 (Chẩn đoán kỹ thuật, Thư mục tài nguyên, Bản vá bảo mật) từ EdgeAudit (Tiết kiệm 85% Token AI)
         │
         ▼ (Xuất bản Demo lên Subdomain Cloudflare Worker & Gửi link /demo/:demoId cho khách)
[BƯỚC 4: TRANG DEMO TÍCH HỢP BÁO CÁO ĐỐI CHIẾU ROI (0% LỘ CODE) -> CHỐT HỢP ĐỒNG]
  ClientCustomDemoPage nhúng Widget/Iframe Báo cáo So sánh Trước/Sau từ EdgeAudit qua clientEmail.
  Khách vừa xem Demo giao diện mới, vừa thấy bảng tăng trưởng Điểm F -> A+ để bấm Duyệt & Thanh toán.
```

---

## PHẦN 3. CHI TIẾT 5 HẠNG MỤC CODE CẦN TRIỂN KHAI TRONG `YtuongKH-LamWebapp`

### Hạng mục 1: Tạo Module Cầu Nối Dữ Liệu Qua Gmail (`src/services/edgeAuditGmailBridge.ts`)

Tạo file mới `src/services/edgeAuditGmailBridge.ts` trong source code của `ytuongkh.duyvo.win`:

```typescript
// src/services/edgeAuditGmailBridge.ts
// Cầu nối dữ liệu thời gian thực giữa ytuongkh.duyvo.win và phantichwebsite.duyvo.win qua nhận diện Gmail

export interface EdgeAuditRoiComparison {
  metricLabel: string;
  currentValue: string;
  projectedEdgeValue: string;
  improvementDelta: string;
  businessBenefit: string;
}

export interface EdgeAuditSolutionPillar {
  id: string;
  title: string;
  subtitle: string;
  technicalApproach: string;
  clientOutcome: string;
  kpiTarget: string;
}

export interface EdgeAuditBridgeSummary {
  tenantBridgeId: string;
  gmailAddress: string;
  projectId: string;
  targetUrl: string;
  hostname: string;
  overallScore: number;
  grade: string;
  ttfbMs: number;
  securityScore: number;
  uxAccessibilityScore: number;
  discoveredDirectoriesCount: number;
  discoveredFilesCount: number;
  executiveHeadline: string;
  executiveNarrative: string;
  roiComparisons: EdgeAuditRoiComparison[];
  solutionPillars: EdgeAuditSolutionPillar[];
  embedIframeUrl: string;
  enrichedRpdSectionMarkdown: string;
}

export const EDGE_AUDIT_BASE_URL = 'https://phantichwebsite.duyvo.win';

/**
 * 1. Gắn kết (Bind) địa chỉ Gmail khách hàng và tên miền hiện có / web mẫu ở Bước 1,
 *    sau đó trả về hồ sơ chẩn đoán 0% Source Code từ phantichwebsite.duyvo.win
 */
export async function syncCustomerBriefWithEdgeAudit(params: {
  clientGmail: string;
  brandName?: string;
  existingDomain?: string;
  templateReferenceUrl?: string;
}): Promise<EdgeAuditBridgeSummary | null> {
  const cleanGmail = (params.clientGmail || '').trim().toLowerCase();
  if (!cleanGmail || !cleanGmail.includes('@')) {
    return null;
  }

  const targetWebUrl = (params.existingDomain || params.templateReferenceUrl || '').trim();

  try {
    // Bước 1a: Đăng ký / cập nhật liên kết Cầu nối Gmail trên phantichwebsite.duyvo.win
    await fetch(`${EDGE_AUDIT_BASE_URL}/api/bridge/bind`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-EdgeAudit-Gmail-Identity': cleanGmail,
      },
      body: JSON.stringify({
        customerGmail: cleanGmail,
        customerName: params.brandName?.trim() || `Khách hàng YtuongKH (${cleanGmail})`,
        partnerAppName: 'ytuongkh.duyvo.win — Cổng Thu Thập Ý Tưởng & Demo Factory',
        allowedOrigin: 'https://ytuongkh.duyvo.win',
        targetUrl: targetWebUrl || undefined,
      }),
    }).catch(() => null);

    // Bước 1b: Truy xuất hợp đồng dữ liệu chẩn đoán theo đúng địa chỉ Gmail
    const queryUrl = new URL(`${EDGE_AUDIT_BASE_URL}/api/bridge/customer`);
    queryUrl.searchParams.set('gmail', cleanGmail);
    queryUrl.searchParams.set('origin', 'https://ytuongkh.duyvo.win');

    const response = await fetch(queryUrl.toString(), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-EdgeAudit-Gmail-Identity': cleanGmail,
      },
    });

    if (!response.ok) return null;
    const contract = await response.json();

    const pillars: EdgeAuditSolutionPillar[] =
      contract.clientProposalPayload?.solutionPillars || [];

    const enrichedRpdSectionMarkdown = [
      `## 7. EdgeAudit Studio — Chẩn Đoán Kỹ Thuật Web Cũ / Web Mẫu (${contract.projectMetrics.hostname})`,
      `- **Mã Cầu Nối Gmail (Gmail Bridge ID):** \`${contract.identity.tenantBridgeId}\` (\`${contract.identity.gmailAddress}\`)`,
      `- **Điểm Kiến Trúc & Bảo Mật Hiện Tại:** **${contract.projectMetrics.overallScore}/100 (Hạng ${contract.projectMetrics.grade})** → Mục tiêu bản Demo mới trên Cloudflare Worker: **98/100 (Hạng A+)**`,
      `- **Độ Trễ Phản Hồi TTFB:** \`${contract.projectMetrics.ttfbMs}ms\` → Hạ xuống \`< 35ms\` trên mạng biên Cloudflare Edge (HTTP/3 + Cache)`,
      `- **Cấu Trúc Thư Mục Tài Nguyên Phát Hiện Tự Động:** **${contract.projectMetrics.discoveredDirectoriesCount} thư mục** (${contract.projectMetrics.discoveredFilesCount} files)`,
      `- **4 Trụ Cột Giải Pháp Bắt Buộc Tích Hợp Vào Bản Build Mới:**`,
      ...pillars.map(
        (p) => `  - **${p.title}** (${p.kpiTarget}): ${p.technicalApproach} -> *${p.clientOutcome}*`
      ),
    ].join('\n');

    return {
      tenantBridgeId: contract.identity.tenantBridgeId,
      gmailAddress: contract.identity.gmailAddress,
      projectId: contract.projectMetrics.projectId,
      targetUrl: contract.projectMetrics.targetUrl,
      hostname: contract.projectMetrics.hostname,
      overallScore: contract.projectMetrics.overallScore,
      grade: contract.projectMetrics.grade,
      ttfbMs: contract.projectMetrics.ttfbMs,
      securityScore: contract.projectMetrics.securityScore,
      uxAccessibilityScore: contract.projectMetrics.uxAccessibilityScore,
      discoveredDirectoriesCount: contract.projectMetrics.discoveredDirectoriesCount,
      discoveredFilesCount: contract.projectMetrics.discoveredFilesCount,
      executiveHeadline: contract.clientProposalPayload.executiveHeadline,
      executiveNarrative: contract.clientProposalPayload.executiveNarrative,
      roiComparisons: contract.clientProposalPayload.roiComparisons || [],
      solutionPillars: pillars,
      embedIframeUrl: contract.embedContext.embedIframeUrl,
      enrichedRpdSectionMarkdown,
    };
  } catch {
    return null;
  }
}
```

---

### Hạng mục 2: Nâng cấp Giao diện Bước 1 (`frontend_step1`) — Thẻ "Bắt Bệnh Nhanh Website Hiện Tại / Web Mẫu"

Trong form Bước 1 của `ytuongkh.duyvo.win` (nơi khách nhập `email`, `brandName`, `existingDomain`, `templateReferenceUrl`):
1. Thêm state `edgeAuditSummary: EdgeAuditBridgeSummary | null` và nút **"Phân Tích Nhanh Web Hiện Tại / Web Mẫu (Qua Cầu Nối EdgeAudit)"** (hoặc tự động gọi debounce khi khách điền xong `email` + `existingDomain`).
2. Khi có kết quả `edgeAuditSummary`, hiển thị thẻ chẩn đoán ngay trong Bước 1:
   - **Điểm sức khỏe hiện tại**: `{edgeAuditSummary.overallScore}/100 (Hạng {edgeAuditSummary.grade})` → **Mục tiêu bản Demo mới**: `98/100 (Hạng A+)`.
   - **Tốc độ phản hồi TTFB**: `{edgeAuditSummary.ttfbMs}ms` → `< 35ms (Cloudflare Edge)`.
   - **Số thư mục chứa file đã quét**: `{edgeAuditSummary.discoveredDirectoriesCount} thư mục ({edgeAuditSummary.discoveredFilesCount} files)`.
   - Điều này giúp khách hàng cảm nhận ngay năng lực kỹ thuật vượt trội ngay từ giây thứ 30 khi điền form.

---

### Hạng mục 3: Nâng cấp Giao diện Bước 2 (`frontend_step2`) — Tự động Đề xuất Tính năng Khắc phục Điểm nghẽn

Trong Bước 2 (Chọn Tính năng `features`, `aiAutomationTasks`, `visualStyle`):
1. Dựa vào `edgeAuditSummary.solutionPillars`, hiển thị hộp **"Gợi Ý Tính Năng Theo Chẩn Đoán Kỹ Thuật Web Củ̉a Bạn"**.
2. Thêm nút **"Tự Động Tích Chọn Các Tính Năng Khắc Phục Điểm Nghẽn"** để tự động bật các tính năng thiết yếu (Tối ưu hiển thị Zalo In-App Browser, Bảo mật Zero-Trust HSTS/CSP, Đóng gói CDN ảnh R2/AVIF, Chuẩn hóa SEO Schema JSON-LD).

---

### Hạng mục 4: Nâng cấp Trang Demo Khách Hàng (`ClientCustomDemoPage` & `frontend_thankyou`) — Nhúng Widget Báo Cáo 0% Code

Trong file `ClientCustomDemoPage` (`/demo/:demoId`) và màn hình hoàn tất Bước 3 (`frontend_thankyou`):
1. Bổ sung khu vực **"Báo Cáo Chẩn Đoán Kỹ Thuật & Đề Xuất Giải Pháp Nâng Cấp Website (0% Lộ Code)"** ngay bên dưới hoặc trong tab cạnh bản xem trước giao diện Demo.
2. Nhúng trực tiếp Widget Iframe từ `https://phantichwebsite.duyvo.win/?embed=1&clientGmail={clientEmail}` và lắng nghe sự kiện `postMessage` trên kênh `EDGEAUDIT_GMAIL_BRIDGE_V1`:

```tsx
// Component nhúng trong ClientCustomDemoPage của ytuongkh.duyvo.win
import React, { useEffect, useState } from 'react';
import { EDGE_AUDIT_BASE_URL } from '../services/edgeAuditGmailBridge';

export const EmbeddedEdgeAuditClientReport: React.FC<{
  clientGmail: string;
  brandName?: string;
}> = ({ clientGmail, brandName }) => {
  const [liveScore, setLiveScore] = useState<{ score: number; grade: string } | null>(null);
  const cleanGmail = (clientGmail || 'ceo.legacyretail@gmail.com').trim().toLowerCase();

  useEffect(() => {
    const handleBridgeMessage = (event: MessageEvent) => {
      if (event.origin !== EDGE_AUDIT_BASE_URL) return;
      if (event.data?.channel === 'EDGEAUDIT_GMAIL_BRIDGE_V1' && event.data?.data) {
        const metrics = event.data.data.projectMetrics;
        if (metrics) {
          setLiveScore({ score: metrics.overallScore, grade: metrics.grade });
        }
      }
    };
    window.addEventListener('message', handleBridgeMessage);
    return () => window.removeEventListener('message', handleBridgeMessage);
  }, []);

  const iframeUrl = `${EDGE_AUDIT_BASE_URL}/?embed=1&clientGmail=${encodeURIComponent(
    cleanGmail
  )}&origin=${encodeURIComponent('https://ytuongkh.duyvo.win')}`;

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#C8102E]">
            Cầu Nối Chẩn Đoán Kỹ Thuật · EdgeAudit Studio
          </span>
          <h3 className="text-lg font-bold text-[#0B192C]">
            Hồ Sơ Đề Xuất Nâng Cấp & Đối Chiếu ROI Cho {brandName || cleanGmail}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {liveScore && (
            <span className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-bold text-white">
              Web hiện tại: {liveScore.score}/100 (Hạng {liveScore.grade}) → Demo mới: 98/100 (A+)
            </span>
          )}
          <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
            0% Mã Nguồn Bị Lộ · Nhận diện Gmail: {cleanGmail}
          </span>
        </div>
      </div>

      <iframe
        src={iframeUrl}
        className="w-full h-[780px] rounded-xl border border-slate-200 bg-slate-50"
        allow="clipboard-write"
        title={`Báo cáo phân tích website cho ${cleanGmail}`}
      />
    </section>
  );
};
```

---

### Hạng mục 5: Nâng cấp `AdminPortal` & `/api/factory/build-pack` — Hợp nhất `RPD_AI_STUDIO_MASTER_SPEC.md`

Trong `AdminPortal` (dành cho SuperAdmin `quocduy240@gmail.com`) và luồng tạo `studioPack` (`/api/factory/build-pack` & `/api/factory/refine-pack`):
1. Khi SuperAdmin bấm **"Tạo AI Studio Master Pack"** hoặc **"Nhờ AI phân tích tích hợp & chuyên sâu hơn"**, tự động gọi `syncCustomerBriefWithEdgeAudit({ clientGmail: submission.formData.email, ... })`.
2. Nối trực tiếp `enrichedRpdSectionMarkdown` vào cuối `studioPack.aiStudioMasterSpecMd` (`RPD_AI_STUDIO_MASTER_SPEC.md`).
3. Thêm nút **"Mở EdgeAudit & Tải Gói .ZIP 11 Files"** trong trang chi tiết từng `submission` của `AdminPortal`, dẫn tới:
   `https://phantichwebsite.duyvo.win/?clientGmail=${encodeURIComponent(submission.formData.email)}`
   để SuperAdmin tải gói `.ZIP` (gồm `README.md`, `AISTUDIO_REBUILD_PROMPT.md`, `IMPLEMENTATION_PLAN.md`, `wrangler.toml`, `worker/index.ts`, `0001_schema.sql`, `file-directories.json`) và đẩy thẳng lên Google AI Studio + GitHub + Cloudflare Worker.

---

## PHẦN 4. DANH SÁCH KIỂM TRA NGHIỆM THU (ACCEPTANCE CHECKLIST)

- [ ] **1. Tương thích giao diện 100%**: Giữ nguyên bảng màu thương hiệu của `ytuongkh.duyvo.win` (`#0B192C`, `#C8102E`, `#F8FAFC`) và cấu trúc 3 bước thu thập ý tưởng.
- [ ] **2. Đồng bộ tự động qua Gmail**: Mọi truy vấn sang `https://phantichwebsite.duyvo.win/api/bridge/customer?gmail=...` đều dùng địa chỉ Gmail của khách hàng làm khóa định danh.
- [ ] **3. Bảo vệ tuyệt đối mã nguồn (0% Source Code Exposure)**: Báo cáo hiển thị cho khách ở Bước 1, Bước 3 và trang `/demo/:demoId` tuyệt đối không chứa mã nguồn kỹ thuật (`containsSourceCode: false`).
- [ ] **4. Bảo toàn quyền SuperAdmin `quocduy240@gmail.com`**: Chỉ tài khoản `quocduy240@gmail.com` mới có quyền kích hoạt Phân Tích Toàn Diện trên `phantichwebsite.duyvo.win` và quản trị `AdminPortal` trên `ytuongkh.duyvo.win`.
- [ ] **5. Quy trình khép kín build web nhanh**: Từ lúc khách gửi form ở `ytuongkh.duyvo.win` -> Tự động có báo cáo chẩn đoán từ `phantichwebsite.duyvo.win` -> Hợp nhất `RPD_AI_STUDIO_MASTER_SPEC.md` + Gói `.ZIP` -> Build và deploy bản Demo lên Subdomain Cloudflare Worker trong < 30 phút.
