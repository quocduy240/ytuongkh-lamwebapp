import {
  AiAgentId,
  AiOrchestrationConfig,
  AiRunRecord,
  CatalogConfig,
  CustomDemoBlueprint,
  DemoFeedbackRecord,
  DemoSiteRecord,
  DemoStyleId,
  DomainAdvancedFeature,
  IdeaFormData,
  Language,
  LeadQualification,
  ProjectIdentity,
  StudioMasterPack,
  SubmissionWorkflowMeta,
  SubmittedRecord,
} from '../types/ideaForm';
import { generateAIStudioPrompt } from '../utils/promptGenerator';

export function getMockIdeaFormData(lang: Language): IdeaFormData {
  if (lang === 'en') {
    return {
      fullName: 'Alex Minh Nguyen',
      contactChannel: 'zalo',
      phoneZalo: '0908 456 789',
      email: 'alex.nguyen@anphuretreat.com',
      brandName: 'An Phu Boutique Travel & Retreat',
      websiteType: 'booking_service',
      templateReferenceUrl: 'https://www.aman.com',
      industry: 'Travel & Hospitality',
      primaryGoal: 'grow_leads',
      primaryGoalDetail: '',
      businessSummary:
        'Curated private family retreats in Phu Quoc, Da Lat, and Quy Nhon for groups of 6–20 guests. We need a visual itinerary showcase, transparent package pricing, and instant date reservation via mobile.',
      timeline: 'standard_3_4w',
      features: ['contact_booking', 'cms', 'zalo_messenger', 'basic_seo', 'multilingual', 'ai_web_automation'],
      aiAutomationTasks: ['ai_auto_blog', 'ai_auto_seo'],
      otherFeature: 'Interactive retreat filter by destination, duration, and guest count',
      visualStyle: 'luxury_premium',
      brandColors: ['#0B192C', '#C8102E'],
      referenceLinks: [
        {
          id: 'mock-ref-1',
          url: 'https://www.aman.com',
          note: 'Love the spacious editorial photography, crisp serif typography, and calm luxury rhythm.',
        },
        {
          id: 'mock-ref-2',
          url: 'https://www.airbnb.com',
          note: 'Clean date & destination bar right below the hero makes browsing effortless on mobile.',
        },
      ],
      uploadedAssets: [],
      domainStatus: 'have_domain',
      existingDomain: 'anphuretreat.com',
      designBudget: '10_20m',
      maintenanceBudget: 'standard_2_5m',
      freeformNotes:
        'Our current website loads slowly when clients open links from Zalo on mobile. Please prioritize fast loading, bilingual EN/VI switching, and a prominent booking CTA.',
    };
  }

  return {
    fullName: 'Nguyễn Minh Hoàng',
    contactChannel: 'zalo',
    phoneZalo: '0908 456 789',
    email: 'hoang.nguyen@anphuhome.vn',
    brandName: 'An Phú Boutique Travel & Retreat',
    websiteType: 'booking_service',
    templateReferenceUrl: 'https://www.aman.com',
    industry: 'Du lịch & Nghỉ dưỡng',
    primaryGoal: 'grow_leads',
    primaryGoalDetail: '',
    businessSummary:
      'Chuyên tổ chức các hành trình nghỉ dưỡng cao cấp tại Phú Quốc, Đà Lạt và Quy Nhơn cho gia đình và nhóm doanh nghiệp nhỏ (6–20 người). Cần website giới thiệu lịch trình trực quan, bảng giá minh bạch và cho phép khách chọn ngày khởi hành để gửi yêu cầu giữ chỗ ngay.',
    timeline: 'standard_3_4w',
    features: ['contact_booking', 'cms', 'zalo_messenger', 'basic_seo', 'multilingual', 'ai_web_automation'],
    aiAutomationTasks: ['ai_auto_blog', 'ai_auto_seo'],
    otherFeature: 'Bộ lọc tìm tour theo điểm đến, số ngày đi và mức ngân sách dự kiến',
    visualStyle: 'luxury_premium',
    brandColors: ['#0B192C', '#C8102E'],
    referenceLinks: [
      {
        id: 'mock-ref-1',
        url: 'https://www.aman.com',
        note: 'Thích cách trình bày ảnh rộng tràn viền, chữ rất sạch và thoáng, tạo cảm giác đẳng cấp.',
      },
      {
        id: 'mock-ref-2',
        url: 'https://www.airbnb.com',
        note: 'Thích thanh tìm kiếm điểm đến và chọn ngày đi gọn gàng ngay dưới phần đầu trang.',
      },
    ],
    uploadedAssets: [],
    domainStatus: 'have_domain',
    existingDomain: 'anphutravel.vn',
    designBudget: '10_20m',
    maintenanceBudget: 'standard_2_5m',
    freeformNotes:
      'Website cũ hiện tại bị chậm trên điện thoại và khách mở từ link Zalo rất khó bấm nút đặt tour. Mong bản mới tải thật nhanh trên mobile, có chuyển đổi song ngữ Anh/Việt và nút bấm gọi/nhắn Zalo luôn dễ thấy.',
  };
}

export function getMockSubmissions(catalog: CatalogConfig): SubmittedRecord[] {
  const now = Date.now();
  const hour = 3600 * 1000;

  const rawItems: Array<{
    id: string;
    requestCode: string;
    submittedLanguage: Language;
    status: SubmittedRecord['status'];
    hoursAgo: number;
    adminNotes: string;
    deliveredDemoUrl: string;
    aiTriageSummary: string;
    uploadedAssetsMeta: SubmittedRecord['uploadedAssetsMeta'];
    formData: IdeaFormData;
  }> = [
    {
      id: 'mock_sub_1001',
      requestCode: 'YTK-DEMO-1001',
      submittedLanguage: 'vi',
      status: 'new',
      hoursAgo: 2,
      adminNotes: 'Hồ sơ mẫu (Mock) — khách ưu tiên giao diện sang trọng, tải nhanh trên Zalo mobile.',
      deliveredDemoUrl: '',
      aiTriageSummary: 'Lead chất lượng cao (92/100) · Du lịch cao cấp · Ngân sách 10–20 triệu rõ ràng.',
      uploadedAssetsMeta: [
        { name: 'logo-anphu-retreat.jpg', size: 84000, sizeKB: 82, type: 'image/jpeg', isOversized: false, compressed: true, width: 1024, height: 682, aspectRatio: '3:2', extractedColors: ['#0B192C', '#C8102E'] },
        { name: 'resort-phuquoc-hero.jpg', size: 198000, sizeKB: 193, type: 'image/jpeg', isOversized: false, compressed: true, width: 1024, height: 576, aspectRatio: '16:9', extractedColors: ['#1E3A5F', '#D97706'] },
      ],
      formData: getMockIdeaFormData('vi'),
    },
    {
      id: 'mock_sub_1002',
      requestCode: 'YTK-DEMO-1002',
      submittedLanguage: 'vi',
      status: 'demo_sent',
      hoursAgo: 18,
      adminNotes: 'Đã gửi link Demo giao diện Minimalist qua Zalo lúc 10:15, khách hẹn phản hồi tối nay.',
      deliveredDemoUrl: 'https://ytuongkh.duyvo.win/?demo=minimal_modern&lang=vi',
      aiTriageSummary: 'Lead nóng (88/100) · Nha khoa thẩm mỹ · Cần đặt lịch bác sĩ + bảng giá minh bạch.',
      uploadedAssetsMeta: [
        { name: 'lumina-clinic-logo.jpg', size: 65000, sizeKB: 63, type: 'image/jpeg', isOversized: false, compressed: true, width: 800, height: 800, aspectRatio: '1:1', extractedColors: ['#0F766E', '#0B192C'] },
        { name: 'phong-kham-noi-that.jpg', size: 215000, sizeKB: 210, type: 'image/jpeg', isOversized: false, compressed: true, width: 1024, height: 682, aspectRatio: '3:2' },
      ],
      formData: {
        fullName: 'BS. Trần Thảo Vy',
        contactChannel: 'zalo',
        phoneZalo: '0912 889 340',
        email: 'vy.tran@luminadental.vn',
        brandName: 'Lumina Dental & Implant Clinic',
        websiteType: 'booking_service',
        templateReferenceUrl: 'https://www.onemedical.com',
        industry: 'Y tế / Nha khoa thẩm mỹ',
        primaryGoal: 'grow_leads',
        primaryGoalDetail: '',
        businessSummary:
          'Phòng khám chuyên sâu cấy ghép Implant và niềng răng trong suốt tại TP.HCM. Cần website tạo cảm giác tin cậy y khoa, có trang hồ sơ bác sĩ, thư viện ca điều trị thực tế (Trước/Sau) và form đặt lịch khám theo khung giờ.',
        timeline: 'asap',
        features: ['contact_booking', 'cms', 'zalo_messenger', 'basic_seo'],
        aiAutomationTasks: [],
        otherFeature: 'Thanh kéo so sánh ảnh Trước / Sau điều trị nha khoa',
        visualStyle: 'minimal_modern',
        brandColors: ['#0B192C', '#0F766E'],
        referenceLinks: [
          {
            id: 'mock-lumina-1',
            url: 'https://www.onemedical.com',
            note: 'Bố cục rõ ràng, sạch sẽ, nhìn rất hiện đại và tạo độ tin cậy cao cho bệnh nhân.',
          },
        ],
        uploadedAssets: [],
        domainStatus: 'have_domain',
        existingDomain: 'luminadental.vn',
        designBudget: '5_10m',
        maintenanceBudget: 'saving_under_2m',
        freeformNotes:
          'Cần nút Đặt lịch khám cố định ở thanh dưới điện thoại để khách bấm gọi hoặc nhắn Zalo ngay.',
      },
    },
    {
      id: 'mock_sub_1003',
      requestCode: 'YTK-DEMO-1003',
      submittedLanguage: 'en',
      status: 'in_progress',
      hoursAgo: 44,
      adminNotes: 'Signed Phase 1 proposal. Building Tech Dark Mode landing + interactive ROI calculator.',
      deliveredDemoUrl: 'https://ytuongkh.duyvo.win/?demo=tech_dark&lang=en',
      aiTriageSummary: 'Enterprise B2B Lead (95/100) · High budget (>20M) · Recommended Deep Architecture Agent.',
      uploadedAssetsMeta: [
        { name: 'novaquant-dashboard-preview.jpg', size: 242000, sizeKB: 236, type: 'image/jpeg', isOversized: false, compressed: true },
      ],
      formData: {
        fullName: 'Daniel K. Pham',
        contactChannel: 'telegram',
        phoneZalo: '@daniel_novaquant',
        email: 'daniel@novaquant.io',
        brandName: 'NovaQuant Supply Chain AI',
        websiteType: 'custom_webapp',
        templateReferenceUrl: 'https://linear.app',
        industry: 'B2B SaaS / Logistics Tech',
        primaryGoal: 'goal_other',
        primaryGoalDetail: 'Interactive CSV demand forecasting sandbox for enterprise supply chain directors',
        businessSummary:
          'Predictive demand forecasting SaaS for regional distributors. Need a high-conversion dark-mode product site plus an interactive demo portal where prospects upload sample CSV inventory sheets.',
        timeline: 'flexible_1_2m',
        features: ['contact_booking', 'cms', 'basic_seo', 'multilingual', 'ai_chatbot', 'ai_web_automation'],
        aiAutomationTasks: ['ai_auto_seo', 'ai_auto_content_report'],
        otherFeature: 'Interactive pricing tier calculator + API documentation preview',
        visualStyle: 'tech_dark',
        brandColors: ['#0F172A', '#38BDF8'],
        referenceLinks: [
          {
            id: 'mock-nq-1',
            url: 'https://linear.app',
            note: 'Sharp dark contrast, crisp tabular data, fast micro-interactions.',
          },
        ],
        uploadedAssets: [],
        domainStatus: 'have_domain',
        existingDomain: 'novaquant.io',
        designBudget: 'over_20m',
        maintenanceBudget: 'standard_2_5m',
        freeformNotes:
          'Must deploy smoothly on Cloudflare Workers with strict security headers and zero bloated third-party scripts.',
      },
    },
    {
      id: 'mock_sub_1004',
      requestCode: 'YTK-DEMO-1004',
      submittedLanguage: 'vi',
      status: 'completed',
      hoursAgo: 96,
      adminNotes: 'Đã bàn giao website hoàn chỉnh + hướng dẫn tự cập nhật sản phẩm qua CMS.',
      deliveredDemoUrl: 'https://ytuongkh.duyvo.win/?demo=friendly_creative&lang=vi',
      aiTriageSummary: 'Dự án F&B hoàn tất · Tối ưu chuyển đổi giỏ hàng Zalo & VietQR.',
      uploadedAssetsMeta: [
        { name: 'mocnhien-packaging.jpg', size: 175000, sizeKB: 171, type: 'image/jpeg', isOversized: false, compressed: true, width: 1024, height: 768, aspectRatio: '4:3', extractedColors: ['#9A3412', '#F59E0B'] },
      ],
      formData: {
        fullName: 'Lê Ngọc Anh',
        contactChannel: 'messenger',
        phoneZalo: 'm.me/mocnhienroastery',
        email: 'anh.le@mocnhienroastery.vn',
        brandName: 'Mộc Nhiên Roastery & Tea House',
        websiteType: 'ecommerce',
        templateReferenceUrl: '',
        industry: 'F&B / Cà phê rang xay & Trà đặc sản',
        primaryGoal: 'grow_leads',
        primaryGoalDetail: '',
        businessSummary:
          'Bán lẻ cà phê đặc sản Đà Lạt, trà shan tuyết và hộp quà Tết doanh nghiệp. Muốn website ấm áp, có giỏ hàng chọn mức rang / xay hạt và đặt đơn nhanh không cần tạo tài khoản.',
        timeline: 'standard_3_4w',
        features: ['cart_payment', 'cms', 'zalo_messenger', 'basic_seo'],
        aiAutomationTasks: [],
        otherFeature: 'Tùy chọn mức rang (Light/Medium/Dark) và cỡ xay ngay trên trang sản phẩm',
        visualStyle: 'friendly_creative',
        brandColors: ['#9A3412', '#FEF3C7'],
        referenceLinks: [],
        uploadedAssets: [],
        domainStatus: 'need_advice',
        existingDomain: '',
        designBudget: '5_10m',
        maintenanceBudget: 'saving_under_2m',
        freeformNotes: 'Ưu tiên hình ảnh hạt cà phê rõ nét, tông màu nâu đất ấm áp và dễ đặt quà biếu.',
      },
    },
  ];

  return rawItems.map((item, idx) => {
    const submittedIso = new Date(now - item.hoursAgo * hour).toISOString();
    const identity = buildMockProjectIdentity(
      item.formData.brandName || item.formData.fullName,
      item.formData.email,
      item.formData.phoneZalo,
      item.requestCode
    );
    const score = idx === 0 ? 92 : idx === 1 ? 88 : idx === 2 ? 95 : 85;
    const leadQualification: LeadQualification = {
      score,
      tier: 'A',
      spamRisk: 'low',
      reasons:
        item.submittedLanguage === 'en'
          ? [
              'Verified business email & active domain intent',
              'Clear budget bracket and concrete mobile UX pain point',
              'Well-scoped feature list aligned with target launch timeline',
            ]
          : [
              'Thông tin doanh nghiệp và tên miền cụ thể, minh bạch',
              'Ngân sách và thời gian triển khai rõ ràng, có nhu cầu thực tế cao',
              'Nêu rõ vấn đề trải nghiệm di động cần giải quyết ngay trong bản Demo',
            ],
      evaluatedAt: submittedIso,
    };

    const approvalStage: SubmissionWorkflowMeta['approvalStage'] =
      idx === 0
        ? 'pending_approval'
        : idx === 1
          ? 'proposal_requested'
          : idx === 2
            ? 'demo_live'
            : 'demo_live';

    const workflowMeta: SubmissionWorkflowMeta = {
      approvalStage,
      emailVerified: true,
      emailVerifiedAt: submittedIso,
      projectIdentity: identity,
      leadQualification,
      demoId: idx === 0 ? undefined : identity.demoId,
      demoExpiresAt:
        idx === 0
          ? undefined
          : new Date(now + 6 * 24 * hour).toISOString(),
      gitBranchUrl:
        idx === 0
          ? undefined
          : `https://github.com/duyvo-studio/client-demos/tree/${identity.gitBranchName}`,
      gitPushedAt: idx === 0 ? undefined : submittedIso,
      lastEmailSentAt: submittedIso,
    };

    const studioPack = generateSimulatedStudioPack({
      formData: item.formData,
      requestCode: item.requestCode,
      identity,
      leadQualification,
      lang: item.submittedLanguage,
    });

    return {
      id: item.id,
      requestCode: item.requestCode,
      submittedLanguage: item.submittedLanguage,
      status: item.status,
      submittedAt: submittedIso,
      updatedAt: submittedIso,
      formData: item.formData,
      uploadedAssetsMeta: item.uploadedAssetsMeta,
      adminNotes: item.adminNotes,
      deliveredDemoUrl:
        idx === 0 ? '' : identity.fallbackPreviewUrl,
      markdownPrd: generateAIStudioPrompt(
        item.formData,
        catalog,
        'bilingual',
        item.requestCode,
        item.uploadedAssetsMeta
      ),
      webhookStatus: 'sent',
      source: 'mock',
      piiEncrypted: true,
      aiTriageSummary: item.aiTriageSummary,
      workflowMeta,
      studioPack,
    };
  });
}

export function getMockAiRuns(lang: Language): AiRunRecord[] {
  const now = Date.now();
  const min = 60 * 1000;
  const isEn = lang === 'en';

  return [
    {
      id: 'mock_airun_1',
      agentId: 'brief_analyzer',
      targetRequestCode: 'YTK-DEMO-1001',
      priority: 'normal',
      requestedTier: 'standard',
      effectiveTier: 'standard',
      modelUsed: 'gemini-4-hydrogen',
      downgraded: false,
      cacheHit: false,
      inputHash: 'mock_sha256_anphu_1001',
      promptTokens: 890,
      outputTokens: 950,
      totalTokens: 1840,
      summary: isEn
        ? 'High-intent boutique travel brief (92/100). Proposed Luxury Premium demo + 3-step itinerary booking.'
        : 'Hồ sơ du lịch cao cấp tiềm năng cao (92/100). Đề xuất mẫu Luxury Premium + bộ lọc lịch trình 3 bước.',
      outputMarkdown: isEn
        ? `### Brief Analysis · YTK-DEMO-1001 (Mock Sandbox)\n\n- **Lead Score:** 92/100 — Clear domain (\`anphutravel.vn\`), realistic 10–20M VND budget, and well-defined pain point (slow Zalo mobile load).\n- **Recommended Sitemap:** Hero with Destination Bar -> Signature Retreats -> Transparent Package Pricing -> Instant Mobile Reservation -> Bilingual EN/VI Switch.\n- **Suggested Zalo Follow-up:** Send \`https://ytuongkh.duyvo.win/?demo=luxury_premium&lang=en\` along with 2 clarifying questions on payment deposit policy.`
        : `### Phân tích Hồ sơ · YTK-DEMO-1001 (Dữ liệu Giả lập)\n\n- **Đánh giá tiềm năng:** 92/100 — Đã có sẵn tên miền (\`anphutravel.vn\`), ngân sách 10–20 triệu phù hợp và nêu rõ vấn đề web cũ (chậm khi mở trên Zalo mobile).\n- **Cấu trúc trang đề xuất:** Hero kèm thanh tìm tour -> Bộ sưu tập hành trình nổi bật -> Bảng giá gói minh bạch -> Form giữ chỗ nhanh -> Chuyển đổi song ngữ VI/EN.\n- **Kịch bản nhắn Zalo đề xuất:** Gửi ngay link mẫu \`https://ytuongkh.duyvo.win/?demo=luxury_premium&lang=vi\` kèm 2 câu hỏi xác nhận hình thức đặt cọc giữ chỗ.`,
      status: 'completed',
      createdAt: new Date(now - 25 * min).toISOString(),
    },
    {
      id: 'mock_airun_2',
      agentId: 'triage_spam',
      targetRequestCode: 'YTK-DEMO-1002',
      priority: 'low',
      requestedTier: 'eco',
      effectiveTier: 'eco',
      modelUsed: 'gemini-3.1-flash-lite',
      downgraded: false,
      cacheHit: false,
      inputHash: 'mock_sha256_lumina_1002',
      promptTokens: 240,
      outputTokens: 180,
      totalTokens: 420,
      summary: isEn
        ? 'Verified real lead (Spam Risk: 2%). Medical/Dental clinic with urgent 2-week timeline.'
        : 'Khách hàng thật (Rủi ro spam: 2%). Phòng khám nha khoa cần gấp trong 2 tuần.',
      outputMarkdown: isEn
        ? `### Eco-Tier Spam & Intent Triage · YTK-DEMO-1002\n\n- **Spam Probability:** 2% (Legitimate clinic domain & structured requirements)\n- **Urgency:** High (2-week launch target)\n- **Recommended Action:** Prioritize Demo delivery using **Minimalist Modern** template.`
        : `### Lọc Spam & Chấm điểm Tự động (Eco Tier) · YTK-DEMO-1002\n\n- **Xác suất Spam:** 2% (Tên miền phòng khám hợp lệ, nhu cầu rõ ràng)\n- **Mức độ gấp:** Cao (mục tiêu ra mắt trong 2 tuần)\n- **Hành động ưu tiên:** Gửi sớm mẫu giao diện **Tối giản & Hiện đại** để chốt lịch họp Zalo.`,
      status: 'completed',
      createdAt: new Date(now - 95 * min).toISOString(),
    },
    {
      id: 'mock_airun_3',
      agentId: 'executive_digest',
      targetRequestCode: 'CRON-DIGEST',
      priority: 'low',
      requestedTier: 'standard',
      effectiveTier: 'standard',
      modelUsed: 'gemini-4-hydrogen',
      downgraded: false,
      cacheHit: true,
      inputHash: 'mock_sha256_cron_digest_today',
      promptTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      summary: isEn
        ? 'Hash Cache Hit (0 tokens) — 4 active briefs analyzed; Hospitality & B2B SaaS lead budget share.'
        : 'Trúng Hash Cache (0 token) — Đã tổng hợp 4 hồ sơ; nhóm Du lịch & B2B SaaS chiếm ngân sách cao nhất.',
      outputMarkdown: isEn
        ? `### Scheduled Executive Digest (Hash Cache · 0 Tokens)\n\n- **Active Pipeline:** 4 briefs (1 New, 1 Demo Sent, 1 In Progress, 1 Completed).\n- **Top Demand Features:** Mobile Booking Form (75%), Bilingual EN/VI (50%), Fast Zalo Mobile Loading (75%).\n- **Priority Next Step:** Follow up with \`YTK-DEMO-1001\` (An Phu Travel) within 4 hours.`
        : `### Báo cáo Tổng hợp Định kỳ (Hash Cache · Tốn 0 Token)\n\n- **Tổng quan phễu hồ sơ:** 4 dự án (1 Mới, 1 Đã gửi Demo, 1 Đang triển khai, 1 Hoàn tất).\n- **Tính năng được yêu cầu nhiều nhất:** Form đặt lịch trên di động (75%), Song ngữ Việt/Anh (50%), Tốc độ tải nhanh từ link Zalo (75%).\n- **Ưu tiên xử lý hôm nay:** Gửi bản Demo đầu tiên cho \`YTK-DEMO-1001\` (An Phú Travel).`,
      status: 'completed',
      createdAt: new Date(now - 180 * min).toISOString(),
    },
    {
      id: 'mock_airun_4',
      agentId: 'architecture_advisor',
      targetRequestCode: 'YTK-DEMO-1003',
      priority: 'high',
      requestedTier: 'deep',
      effectiveTier: 'deep',
      modelUsed: 'gemini-4-hydrogen',
      downgraded: false,
      cacheHit: false,
      inputHash: 'mock_sha256_novaquant_1003',
      promptTokens: 1320,
      outputTokens: 1640,
      totalTokens: 2960,
      summary: isEn
        ? 'Cloudflare Workers + Edge CSV streaming architecture proposed for NovaQuant B2B Portal.'
        : 'Đề xuất kiến trúc Cloudflare Workers + xử lý CSV tại Edge cho NovaQuant B2B Portal.',
      outputMarkdown: isEn
        ? `### Deep Technical Architecture · YTK-DEMO-1003\n\n1. **Frontend:** React + Vite SPA served via Cloudflare Static Assets with lazy-loaded interactive ROI calculator.\n2. **Edge API:** Worker route validating CSV schema (<2MB) in-memory without exposing internal keys.\n3. **Sprint Plan:** Week 1 (Dark Mode Marketing + Pricing Calculator) -> Week 2 (Interactive Demo Sandbox & Lead Capture).`
        : `### Tư vấn Kiến trúc Chuyên sâu · YTK-DEMO-1003\n\n1. **Frontend:** React + Vite SPA triển khai trên Cloudflare Static Assets, tách lazy-chunk cho công cụ tính ROI tương tác.\n2. **Edge API:** Worker kiểm tra cấu trúc file CSV (<2MB) trực tiếp trên bộ nhớ Edge, giữ khóa bí mật hoàn toàn ở phía máy chủ.\n3. **Lộ trình 2 Sprint:** Tuần 1 (Landing Dark Mode + Bảng tính giá) -> Tuần 2 (Sandbox upload CSV mẫu & thu thập lead).`,
      status: 'completed',
      createdAt: new Date(now - 300 * min).toISOString(),
    },
  ];
}

export function generateSimulatedAiRun(params: {
  agentId: AiAgentId;
  lang: Language;
  requestCode: string;
  payloadSummary: string;
  config: AiOrchestrationConfig;
}): AiRunRecord {
  const { agentId, lang, requestCode, payloadSummary, config } = params;
  const isEn = lang === 'en';
  const agentCfg = config.agents.find((a) => a.id === agentId);
  const tier = agentCfg?.tier || 'standard';
  const modelMap = {
    eco: config.budget.ecoModel || 'gemini-3.1-flash-lite',
    standard: config.budget.standardModel || 'gemini-4-hydrogen',
    deep: config.budget.deepModel || 'gemini-4-hydrogen',
  };
  const modelUsed = modelMap[tier];
  const firstLine = payloadSummary.split('\n').slice(0, 3).join(' · ').slice(0, 160);

  const outputByAgent: Record<AiAgentId, { summary: string; markdown: string }> = {
    triage_spam: {
      summary: isEn
        ? `[Simulated Eco] Valid lead for ${requestCode} · Low spam risk (3%).`
        : `[Mô phỏng Eco] Hồ sơ ${requestCode} hợp lệ · Rủi ro spam thấp (3%).`,
      markdown: isEn
        ? `### Simulated Eco Triage · ${requestCode}\n\n- **Mode:** Mock Sandbox Simulation (0 real API cost)\n- **Input Snapshot:** ${firstLine}\n- **Lead Validity:** High — Structured business goals & valid contact pattern.\n- **Recommended Next Step:** Run Standard Brief Analyzer or send a live UI style link via Zalo.`
        : `### Kết quả Lọc Spam & Chấm điểm (Mô phỏng Sandbox) · ${requestCode}\n\n- **Chế độ:** Mô phỏng không tốn Token API thật\n- **Tóm tắt đầu vào:** ${firstLine}\n- **Độ tin cậy hồ sơ:** Cao — Nhu cầu kinh doanh rõ ràng, không có dấu hiệu spam.\n- **Gợi ý bước tiếp theo:** Chạy tiếp Agent Phân tích Hồ sơ hoặc gửi ngay link Demo phong cách qua Zalo.`,
    },
    brief_analyzer: {
      summary: isEn
        ? `[Simulated Standard] Actionable sitemap & Zalo follow-up ready for ${requestCode}.`
        : `[Mô phỏng Standard] Đã tạo cấu trúc trang & kịch bản chốt Zalo cho ${requestCode}.`,
      markdown: isEn
        ? `### Simulated Brief Analysis & Proposal · ${requestCode}\n\n- **Mode:** Mock Sandbox Simulation (switch off "Simulate AI in Mock Mode" in Tab 6 to invoke live Gemini API)\n- **Key Focus:** ${firstLine}\n- **Suggested Structure:**\n  1. High-trust Hero + Primary CTA\n  2. Core Value Proposition & Visual Showcase\n  3. Interactive Feature Demo / Pricing\n  4. Mobile-first Zalo & Consultation Footer\n- **Clarifying Questions:** Confirm logo assets, domain ownership timeline, and top 3 priority sections for Phase 1.`
        : `### Phân tích Hồ sơ & Đề xuất Giải pháp (Mô phỏng Sandbox) · ${requestCode}\n\n- **Chế độ:** Mô phỏng chạy thử (tắt mục "Mô phỏng AI khi chạy thử" ở Tab 6 để gọi Gemini API thật)\n- **Trọng tâm dự án:** ${firstLine}\n- **Cấu trúc trang đề xuất:**\n  1. Phần đầu trang (Hero) nêu rõ giá trị & nút kêu gọi hành động\n  2. Khối giới thiệu dịch vụ / sản phẩm trực quan\n  3. Quy trình làm việc & bằng chứng tin cậy\n  4. Chân trang tối ưu nút gọi/Zalo cho di động\n- **Câu hỏi làm rõ khi nhắn Zalo:** Xác nhận khách đã có bộ ảnh sản phẩm gốc và thời gian dự kiến khai trương.`,
    },
    executive_digest: {
      summary: isEn
        ? `[Simulated Cron Digest] Portfolio summary generated in Sandbox Mode (0 real tokens).`
        : `[Mô phỏng Báo cáo Cron] Đã tổng hợp toàn bộ hồ sơ ở chế độ Sandbox (0 token thật).`,
      markdown: isEn
        ? `### Simulated Scheduled Executive Digest (Sandbox)\n\n- **Analyzed Scope:** ${firstLine}\n- **Key Operational Insights:**\n  - Mobile conversion & fast Zalo link loading remain the #1 requested criteria.\n  - Bilingual EN/VI capability increases average project ticket size.\n- **Recommended Studio Action:** Review all \`new\` briefs and dispatch interactive demo links from \`ytuongkh.duyvo.win\`.`
        : `### Báo cáo Tổng hợp Định kỳ (Mô phỏng Sandbox)\n\n- **Phạm vi tổng hợp:** ${firstLine}\n- **Điểm nổi bật rút ra:**\n  - Tốc độ mở nhanh từ link Zalo trên điện thoại là ưu tiên hàng đầu của khách hàng.\n  - Các dự án yêu cầu song ngữ Việt/Anh có ngân sách trung bình cao hơn.\n- **Hành động đề xuất:** Ưu tiên gửi link Demo tương tác từ tên miền \`ytuongkh.duyvo.win\` cho các hồ sơ trạng thái Mới.`,
    },
    architecture_advisor: {
      summary: isEn
        ? `[Simulated Deep] Cloudflare Workers + Firestore modular architecture blueprint for ${requestCode}.`
        : `[Mô phỏng Deep] Đã đề xuất kiến trúc Cloudflare Workers + Firestore cho ${requestCode}.`,
      markdown: isEn
        ? `### Simulated Deep Architecture Blueprint · ${requestCode}\n\n- **Target Stack:** React SPA + Tailwind CSS + Cloudflare Workers Edge API + Firestore\n- **Security & Performance:** AES-256-GCM PII sealing at Edge, lazy-loaded admin/demo routes, and zero client-side API secrets.\n- **Delivery Roadmap:**\n  - **Sprint 1 (Days 1–4):** Interactive visual prototype & bilingual copy approval.\n  - **Sprint 2 (Days 5–10):** Core workflows, webhook integration, and Cloudflare Workers production launch.`
        : `### Tư vấn Kiến trúc & Lộ trình Kỹ thuật (Mô phỏng Sandbox) · ${requestCode}\n\n- **Kiến trúc đề xuất:** React SPA + Tailwind CSS + Cloudflare Workers Edge API + Firestore\n- **Bảo mật & Tốc độ:** Mã hoá AES-256-GCM cho thông tin liên hệ tại Edge, tách lazy-chunk tối ưu tốc độ tải trang.\n- **Lộ trình triển khai 2 Sprint:**\n  - **Sprint 1 (Ngày 1–4):** Dựng bản Demo giao diện tương tác & chốt nội dung song ngữ.\n  - **Sprint 2 (Ngày 5–10):** Kết nối form/Webhook, kiểm thử bảo mật và triển khai lên Cloudflare Workers.`,
    },
  };

  return {
    id: `mock_run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    agentId,
    targetRequestCode: requestCode || 'PORTFOLIO',
    priority: agentCfg?.priority || 'normal',
    requestedTier: tier,
    effectiveTier: tier,
    modelUsed: `${modelUsed} (mock)`,
    downgraded: false,
    cacheHit: false,
    inputHash: `sim_${Date.now().toString(16)}`,
    promptTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    summary: outputByAgent[agentId].summary,
    outputMarkdown: outputByAgent[agentId].markdown,
    status: 'completed',
    createdAt: new Date().toISOString(),
  };
}

function quickStableHash6(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 6);
}

function slugifyBrand(input: string): string {
  return (input || 'client')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 18) || 'client';
}

export function buildMockProjectIdentity(
  brandOrName: string,
  email: string,
  phone: string,
  requestCode: string,
  baseDomain = 'duyvo.win'
): ProjectIdentity {
  const cleanCode = (requestCode || 'YTK1001').toLowerCase().replace(/[^a-z0-9]/g, '');
  const shortId = cleanCode.slice(-7) || 'ytk1001';
  const slug = slugifyBrand(brandOrName);
  const hash6 = quickStableHash6(`${email.toLowerCase()}|${phone}|${brandOrName}|${requestCode}`);
  const contactHash = quickStableHash6(`${email.toLowerCase()}|${phone.replace(/\D/g, '')}`);
  const demoId = `demoweb-${shortId}`;
  return {
    demoId,
    subdomainUrl: `https://${demoId}.${baseDomain}`,
    fallbackPreviewUrl: `/preview/${demoId}`,
    gitBranchName: `client/${slug}-${hash6}-${shortId}`,
    contactHash: `ch_${contactHash}`,
  };
}

export function generateSimulatedLeadQualification(
  formData: IdeaFormData,
  lang: Language
): LeadQualification {
  let score = 58;
  const reasons: string[] = [];
  if (formData.email && formData.email.includes('@')) {
    score += 10;
    reasons.push(
      lang === 'en'
        ? 'Valid email contact provided for verification'
        : 'Có địa chỉ email hợp lệ để xác minh chính chủ'
    );
  }
  if ((formData.businessSummary || '').trim().length >= 50) {
    score += 12;
    reasons.push(
      lang === 'en'
        ? 'Detailed business model & target customer description'
        : 'Mô tả mô hình kinh doanh và mục tiêu chuyển đổi cụ thể'
    );
  }
  if (formData.designBudget && formData.designBudget !== 'budget_unsure') {
    score += 8;
    reasons.push(
      lang === 'en'
        ? `Clear budget alignment (${formData.designBudget})`
        : `Ngân sách dự kiến rõ ràng (${formData.designBudget})`
    );
  }
  if (formData.features.length >= 2) {
    score += 7;
    reasons.push(
      lang === 'en'
        ? `${formData.features.length} core features prioritized`
        : `Đã chọn ${formData.features.length} nhóm tính năng trọng tâm`
    );
  }
  const finalScore = Math.min(97, score);
  return {
    score: finalScore,
    tier: finalScore >= 80 ? 'A' : finalScore >= 65 ? 'B' : 'C',
    spamRisk: finalScore >= 65 ? 'low' : 'medium',
    reasons,
    evaluatedAt: new Date().toISOString(),
  };
}

export function buildDomainAdvancedFeaturesForIndustry(
  formData: IdeaFormData,
  lang: Language
): NonNullable<StudioMasterPack['domainAdvancedFeatures']> {
  const isEn = lang === 'en';
  const raw = `${formData.industry || ''} ${formData.businessSummary || ''} ${formData.websiteType || ''} ${formData.visualStyle || ''}`.toLowerCase();

  if (raw.includes('nail') || raw.includes('spa') || raw.includes('salon') || raw.includes('beauty') || raw.includes('làm đẹp')) {
    return [
      {
        id: 'adv_nail_tech_booking',
        title: isEn ? 'Technician & Chair Time-Slot Booking' : 'Đặt lịch chọn Kỹ thuật viên & Khung giờ Ghế',
        category: isEn ? 'Operations' : 'Vận hành tiệm',
        businessImpact: isEn ? '+42% repeat bookings and zero double-booked chairs' : 'Tăng +42% khách quay lại, hết trùng ghế giờ cao điểm',
        implementationHint: isEn ? 'Service duration matrix + technician availability calendar + SMS/Zalo reminder' : 'Ma trận thời lượng làm móng + lịch trống từng thợ + nhắc lịch Zalo',
        priority: 'essential',
        selected: true,
      },
      {
        id: 'adv_nail_art_lookbook',
        title: isEn ? 'Interactive Nail Art Lookbook & Instant Quote' : 'Thư viện Mẫu Nail tương tác & Báo giá nhanh',
        category: isEn ? 'Conversion' : 'Tăng chốt đơn',
        businessImpact: isEn ? 'Higher average ticket via add-on charms, ombré & builder gel' : 'Tăng giá trị đơn trung bình nhờ chọn thêm đính đá, vẽ nghệ thuật',
        implementationHint: isEn ? 'Filterable lookbook by shape/color with 1-tap "Book this design"' : 'Lọc mẫu theo dáng móng/màu sắc kèm nút "Đặt làm mẫu này"',
        priority: 'essential',
        selected: true,
      },
      {
        id: 'adv_nail_membership_card',
        title: isEn ? 'VIP Refill Cycle & Digital Stamp Card' : 'Thẻ thành viên VIP & Tự nhắc lịch Refill 21 ngày',
        category: isEn ? 'Retention' : 'Giữ chân khách',
        businessImpact: isEn ? 'Turns one-off walk-ins into predictable monthly revenue' : 'Chuyển khách vãng lai thành khách quen quay lại đều mỗi 3 tuần',
        implementationHint: isEn ? 'Digital visit counter + birthday voucher + automated refill nudge' : 'Tích điểm theo SĐT + ưu đãi sinh nhật + nhắc lịch sơn gel mới',
        priority: 'recommended',
        selected: true,
      },
      {
        id: 'adv_nail_group_gift',
        title: isEn ? 'Bridal / Group Party & E-Gift Voucher Checkout' : 'Đặt lịch Nhóm / Tiệc & Bán E-Voucher Quà tặng',
        category: isEn ? 'Revenue Expansion' : 'Mở rộng doanh thu',
        businessImpact: isEn ? 'Captures high-margin gift cards and multi-guest bookings' : 'Khai thác thêm doanh thu thẻ quà tặng & đặt nhóm bạn thân',
        implementationHint: isEn ? 'Instant PDF/QR voucher code redeemable at front desk' : 'Xuất mã E-Voucher QR gửi qua Zalo/Email, đối soát tại quầy',
        priority: 'stretch',
        selected: false,
      },
    ];
  }

  if (raw.includes('nha khoa') || raw.includes('dental') || raw.includes('clinic') || raw.includes('y tế') || raw.includes('phòng khám')) {
    return [
      {
        id: 'adv_clinic_triage',
        title: isEn ? 'Symptom Pre-Check & Doctor Matching' : 'Sàng lọc Triệu chứng & Ghép Bác sĩ Chuyên khoa',
        category: isEn ? 'Patient UX' : 'Trải nghiệm bệnh nhân',
        businessImpact: isEn ? 'Reduces reception call load by 50% and boosts show-up rate' : 'Giảm 50% tải tổng đài lễ tân và tăng tỷ lệ đến khám đúng hẹn',
        implementationHint: isEn ? '3-step guided intake form routed to doctor specialty slots' : 'Form sàng lọc 3 bước gắn lịch trống theo chuyên khoa bác sĩ',
        priority: 'essential',
        selected: true,
      },
      {
        id: 'adv_clinic_before_after',
        title: isEn ? 'Verified Before/After Clinical Case Explorer' : 'Kho Ca lâm sàng Trước / Sau có kiểm chứng',
        category: isEn ? 'Trust' : 'Tăng độ tin cậy',
        businessImpact: isEn ? 'Builds immediate medical credibility for high-ticket treatments' : 'Tạo niềm tin tức thì cho các dịch vụ giá trị cao',
        implementationHint: isEn ? 'Interactive slider comparison grouped by treatment type & duration' : 'Thanh kéo so sánh trực quan phân theo phác đồ và thời gian điều trị',
        priority: 'essential',
        selected: true,
      },
      {
        id: 'adv_clinic_installment',
        title: isEn ? '0% Installment & Treatment Cost Estimator' : 'Bảng dự toán Chi phí & Trả góp 0% trực tuyến',
        category: isEn ? 'Conversion' : 'Chốt tư vấn',
        businessImpact: isEn ? 'Eliminates price hesitation before first consultation' : 'Xóa bỏ rào cản tâm lý về giá trước khi khách đặt lịch khám',
        implementationHint: isEn ? 'Interactive cost calculator with 6/12-month installment breakdown' : 'Bộ tính dự toán phác đồ kèm chia mốc trả góp 6–12 tháng',
        priority: 'recommended',
        selected: true,
      },
      {
        id: 'adv_clinic_followup',
        title: isEn ? 'Automated Post-Visit Care & Re-Exam Reminders' : 'Tự động Gửi Hướng dẫn Hậu phẫu & Nhắc tái khám',
        category: isEn ? 'Retention' : 'Chăm sóc sau khám',
        businessImpact: isEn ? 'Increases 5-star Google Maps reviews and referrals' : 'Tăng đánh giá 5 sao Google Maps và khách giới thiệu người thân',
        implementationHint: isEn ? 'Scheduled Zalo/Email care sheet + 6-month checkup prompt' : 'Nhắc lịch tái khám định kỳ 6 tháng + gửi hướng dẫn chăm sóc',
        priority: 'stretch',
        selected: false,
      },
    ];
  }

  if (raw.includes('bán hàng') || raw.includes('ecommerce') || raw.includes('shop') || raw.includes('cửa hàng') || raw.includes('thời trang') || raw.includes('f&b')) {
    return [
      {
        id: 'adv_ecom_bundle',
        title: isEn ? 'Smart Bundle Builder & Tiered Volume Discount' : 'Tự phối Combo Tiết kiệm & Chiết khấu theo Số lượng',
        category: isEn ? 'AOV Growth' : 'Tăng giá trị đơn',
        businessImpact: isEn ? '+25–35% average order value with zero extra ad spend' : 'Tăng +25–35% giá trị giỏ hàng trung bình mà không tốn thêm quảng cáo',
        implementationHint: isEn ? 'Dynamic cart progress bar unlocking free-ship or combo tier' : 'Thanh tiến độ giỏ hàng mở khóa freeship / giảm giá theo mốc',
        priority: 'essential',
        selected: true,
      },
      {
        id: 'adv_ecom_quick_checkout',
        title: isEn ? '1-Page Mobile Checkout (VietQR + COD + Apple/Google Pay)' : 'Thanh toán 1 Trang trên Mobile (VietQR + COD + Ví)',
        category: isEn ? 'Conversion' : 'Giảm rớt giỏ hàng',
        businessImpact: isEn ? 'Cuts mobile checkout abandonment by up to 40%' : 'Giảm tới 40% tỷ lệ bỏ giỏ hàng khi mở từ Zalo/Facebook/TikTok',
        implementationHint: isEn ? 'Zero-login express checkout with auto-generated VietQR & shipping calc' : 'Đặt nhanh không cần tạo tài khoản, sinh VietQR tự động theo đơn',
        priority: 'essential',
        selected: true,
      },
      {
        id: 'adv_ecom_seo_ai',
        title: isEn ? 'AI Product Copy & Schema SEO Auto-Publisher' : 'AI Tự động Chuẩn hóa Mô tả Sản phẩm & Schema SEO',
        category: isEn ? 'AI Automation' : 'Tự động hóa AI',
        businessImpact: isEn ? 'Ranks product pages on Google Shopping & organic search faster' : 'Đẩy trang sản phẩm lên Google nhanh, tiết kiệm nhân sự nhập liệu',
        implementationHint: isEn ? 'Structured JSON-LD Product schema + automated SEO meta generator' : 'Tự sinh JSON-LD Product + tiêu đề chuẩn SEO khi thêm sản phẩm',
        priority: 'recommended',
        selected: true,
      },
      {
        id: 'adv_ecom_loyalty',
        title: isEn ? 'Order Tracking Portal & Referral Cashback Loop' : 'Trang Tra cứu Vận đơn & Tích điểm Giới thiệu Bạn bè',
        category: isEn ? 'Retention' : 'Khách mua lại',
        businessImpact: isEn ? 'Drives organic repeat purchases and lowers CAC' : 'Tăng tỷ lệ mua lại tự nhiên và giảm chi phí tìm khách mới',
        implementationHint: isEn ? 'Phone-number order lookup + shareable referral voucher link' : 'Tra cứu đơn bằng SĐT + mã giảm giá chia sẻ cho bạn bè',
        priority: 'stretch',
        selected: false,
      },
    ];
  }

  return [
    {
      id: 'adv_gen_smart_estimator',
      title: isEn ? 'Interactive Service Scope & Instant Estimate Calculator' : 'Công cụ Tính nhanh Phạm vi & Báo giá Sơ bộ',
      category: isEn ? 'Lead Conversion' : 'Tăng chốt Lead',
      businessImpact: isEn ? 'Captures 2.3x more qualified inquiries with clear expectations' : 'Tăng gấp 2.3 lần số khách để lại thông tin đúng nhu cầu thực tế',
      implementationHint: isEn ? 'Multi-choice scope wizard generating itemized estimate + Zalo handoff' : 'Bộ chọn nhu cầu 3 bước trả về khoảng giá minh bạch và gửi thẳng về Admin',
      priority: 'essential',
      selected: true,
    },
    {
      id: 'adv_gen_booking_sync',
      title: isEn ? '1-Tap Consultation Scheduler & Instant Zalo/Email Alerts' : 'Đặt lịch Tư vấn 1 Chạm & Cảnh báo Tức thì Zalo/Email',
      category: isEn ? 'Speed to Lead' : 'Phản hồi nhanh',
      businessImpact: isEn ? 'Sub-5-minute response rate doubles deal closing probability' : 'Phản hồi khách dưới 5 phút giúp tăng gấp đôi xác suất chốt hợp đồng',
      implementationHint: isEn ? 'Time-slot picker + Edge Webhook + automatic calendar confirmation' : 'Chọn khung giờ trực tuyến + tự động báo qua Email/Apps Script',
      priority: 'essential',
      selected: true,
    },
    {
      id: 'adv_gen_ai_seo',
      title: isEn ? 'AI Auto-Pilot Content & Technical SEO Pipeline' : 'Tự động hóa Viết bài Chuẩn SEO & Tối ưu Google bằng AI',
      category: isEn ? 'AI Automation' : 'Tự động hóa AI',
      businessImpact: isEn ? 'Builds compounding organic traffic without full-time content staff' : 'Xây dựng lượng truy cập tự nhiên bền vững mà không tốn nhân sự viết bài',
      implementationHint: isEn ? 'Scheduled AI article drafter + Schema.org JSON-LD + Core Web Vitals guard' : 'Lên lịch AI soạn bài theo từ khóa ngành + tự gắn Schema.org chuẩn Google',
      priority: 'recommended',
      selected: true,
    },
    {
      id: 'adv_gen_client_portal',
      title: isEn ? 'Self-Service Client Status & Referral Hub' : 'Cổng Khách hàng Tra cứu Tiến độ & Link Giới thiệu',
      category: isEn ? 'Retention & Growth' : 'Chăm sóc & Lan tỏa',
      businessImpact: isEn ? 'Elevates brand perception and turns happy clients into referrers' : 'Nâng tầm chuyên nghiệp và kích hoạt khách cũ giới thiệu khách mới',
      implementationHint: isEn ? 'Tokenized client view with deliverables, invoices & referral rewards' : 'Link riêng bảo mật xem tiến độ, hóa đơn và nhận thưởng giới thiệu',
      priority: 'stretch',
      selected: false,
    },
  ];
}

export function buildResourceAllocationForBrief(
  formData: IdeaFormData,
  leadQualification: LeadQualification,
  lang: Language
): NonNullable<StudioMasterPack['resourceAllocationPlan']> {
  const isEn = lang === 'en';
  const featureCount = (formData.features?.length || 0) + (formData.aiAutomationTasks?.length || 0);
  const isEnterprise =
    featureCount >= 7 ||
    formData.designBudget === 'budget_over_30m' ||
    formData.websiteType === 'webapp';
  const isGrowth =
    !isEnterprise &&
    (featureCount >= 4 ||
      formData.websiteType === 'ecommerce' ||
      formData.websiteType === 'booking' ||
      leadQualification.score >= 78);

  const complexityTier = isEnterprise ? 'enterprise' : isGrowth ? 'growth' : 'starter';
  const estimatedBuildHours = isEnterprise ? 72 : isGrowth ? 42 : 24;
  const recommendedTimeline =
    complexityTier === 'enterprise'
      ? isEn
        ? '3 – 5 weeks (phased rollout)'
        : '3 – 5 tuần (bàn giao theo giai đoạn)'
      : complexityTier === 'growth'
        ? isEn
          ? '10 – 14 business days'
          : '10 – 14 ngày làm việc'
        : isEn
          ? '5 – 7 business days'
          : '5 – 7 ngày làm việc';

  return {
    complexityTier,
    estimatedBuildHours,
    recommendedTimeline,
    recommendedStack: [
      'React 19 + TypeScript + Tailwind CSS v4 (Full Responsive)',
      'Cloudflare Workers Edge + Custom Subdomain SSL',
      'Firebase Firestore (Realtime CRM & Zero-Downtime Hosting)',
      ...(formData.aiAutomationTasks?.length
        ? ['Gemini AI Auto-Pilot (Content & Technical SEO)']
        : []),
    ],
    recommendedAiModelTier: complexityTier === 'enterprise' ? 'deep' : 'standard',
    infraBundle:
      complexityTier === 'enterprise'
        ? 'Cloudflare Workers Paid + Firestore + Dedicated GitHub CI/CD'
        : 'Cloudflare Workers Edge + Firestore Free/Blaze + GitHub Branch Sync',
    teamRoles:
      complexityTier === 'enterprise'
        ? isEn
          ? ['Solution Architect', 'UI/UX Designer', 'Full-Stack Engineer', 'QA Cross-Browser']
          : ['Kiến trúc sư Giải pháp', 'Thiết kế UI/UX', 'Kỹ sư Full-Stack', 'QA Đa trình duyệt']
        : isEn
          ? ['UI/UX & Brand Lead', 'Full-Stack Edge Engineer', 'QA Responsive']
          : ['Thiết kế UI/UX', 'Kỹ sư Full-Stack Edge', 'Kiểm thử Đa thiết bị'],
  };
}

export function generateSimulatedStudioPack(params: {
  formData: IdeaFormData;
  requestCode: string;
  identity: ProjectIdentity;
  leadQualification: LeadQualification;
  lang: Language;
}): StudioMasterPack {
  const { formData, requestCode, identity, leadQualification, lang } = params;
  const brand = formData.brandName || formData.fullName || 'Client Brand';
  const primaryColor = formData.brandColors[0] || '#0B192C';
  const accentColor = formData.brandColors[1] || '#C8102E';
  const resourceAllocationPlan = buildResourceAllocationForBrief(formData, leadQualification, lang);
  const domainAdvancedFeatures = buildDomainAdvancedFeaturesForIndustry(formData, lang);
  const selectedFeatureTitles = domainAdvancedFeatures
    .filter((f) => f.selected)
    .map((f) => `- **${f.title}** (${f.category}): ${f.businessImpact}`)
    .join('\n');

  const superAdminRationaleMd =
    lang === 'en'
      ? `## SuperAdmin Strategic Rationale · ${requestCode}

### 1. Lead Signal & Resource Allocation (${leadQualification.score}/100 · Tier ${leadQualification.tier})
- **Brand & Industry:** ${brand} (${formData.industry || 'General Service'})
- **Safe Project Identity:** \`${identity.demoId}\` → Branch \`${identity.gitBranchName}\` (zero raw PII exposed)
- **Allocated Complexity:** \`${resourceAllocationPlan.complexityTier.toUpperCase()}\` · **${resourceAllocationPlan.estimatedBuildHours}h** · Timeline: ${resourceAllocationPlan.recommendedTimeline}
- **Infrastructure Bundle:** ${resourceAllocationPlan.infraBundle}

### 2. Engineering & Cross-Browser UX Decisions
1. **Cross-Browser & Multi-Device Guarantee:** Responsive fluid grid verified across Safari iOS, Chrome Android, Firefox, and Edge (320px → 1440px+, zero horizontal overflow, \`100dvh\` safe-area layout).
2. **Instant Brand Recognition:** Apply \`${formData.visualStyle || 'corporate_pro'}\` aesthetic with brand colors \`${primaryColor}\` & \`${accentColor}\` so the client recognizes their identity within 3 seconds.
3. **Domain-Specialized Upsell Features Included in RPD:**
${selectedFeatureTitles}

### 3. Recommended SuperAdmin Next Action
- Review & toggle domain features below, optionally add Admin remarks and click **Ask AI to Deepen & Integrate**, or click **Design Demo (Thiết Kế Demo)** to build + push GitHub + deploy Cloudflare Worker.`
      : `## Giải trình Chiến lược & Phân bổ Tài nguyên cho SuperAdmin · ${requestCode}

### 1. Tín hiệu Khách hàng & Phân bổ Tài nguyên (${leadQualification.score}/100 · Hạng ${leadQualification.tier})
- **Thương hiệu & Ngành:** ${brand} (${formData.industry || 'Dịch vụ doanh nghiệp'})
- **Định danh Dự án An toàn:** \`${identity.demoId}\` → Nhánh Git \`${identity.gitBranchName}\` (ẩn danh 100% SĐT/Email)
- **Phân bổ Tài nguyên:** Cấp độ \`${resourceAllocationPlan.complexityTier.toUpperCase()}\` · **${resourceAllocationPlan.estimatedBuildHours} giờ kỹ thuật** · Dự kiến: ${resourceAllocationPlan.recommendedTimeline}
- **Gói Hạ tầng Đề xuất:** ${resourceAllocationPlan.infraBundle}

### 2. Kiến trúc Đa trình duyệt & Tính năng Chuyên sâu theo Lĩnh vực
1. **Chuẩn Đa trình duyệt & Đa thiết bị (Full Responsive):** Thiết kế mượt trên Safari (iPhone/iPad), Chrome (Android/Desktop), Firefox, Edge và trình duyệt nhúng Zalo — không vỡ chữ, không tràn ngang ở mọi độ phân giải (320px–1920px).
2. **Nhận diện Thương hiệu tức thì (3 giây đầu):** Dựng giao diện theo phong cách \`${formData.visualStyle || 'corporate_pro'}\` kết hợp cặp màu \`${primaryColor}\` / \`${accentColor}\` đúng brief.
3. **Tính năng Nâng cao Chuyên ngành AI đề xuất sẵn:**
${selectedFeatureTitles}

### 3. Quy trình Xét duyệt SuperAdmin
- Chọn/bỏ chọn các tính năng chuyên sâu bên dưới, ghi thêm ý kiến chỉ đạo rồi bấm **Nhờ AI phân tích tích hợp & chuyên sâu hơn** — hoặc bấm ngay **Thiết Kế Demo** để xuất bản tự động lên GitHub & Cloudflare Worker.`;

  const aiStudioMasterSpecMd = `# AI STUDIO MASTER RPD SPECIFICATION · ${requestCode} (v1)

## 1. Safe Project Identity & Automated Deployment Target
- **Project / Worker Name:** \`${identity.demoId}\`
- **Target Live Subdomain:** \`${identity.subdomainUrl}\` (Fallback: \`${identity.fallbackPreviewUrl}\`)
- **GitHub Sync Branch:** \`${identity.gitBranchName}\`
- **Target Brand:** ${brand}
- **Industry / Domain:** ${formData.industry || 'Business Services'}
- **Language:** ${lang === 'en' ? 'English' : 'Vietnamese (VI)'}

## 2. Resource Allocation & Technical Stack
- **Complexity Tier:** ${resourceAllocationPlan.complexityTier} (${resourceAllocationPlan.estimatedBuildHours}h · ${resourceAllocationPlan.recommendedTimeline})
- **Stack:** ${resourceAllocationPlan.recommendedStack.join(' · ')}
- **Infrastructure:** ${resourceAllocationPlan.infraBundle}

## 3. Cross-Browser & Multi-Device Full Responsive Requirements (Mandatory)
- **Supported Browsers:** Safari (iOS 15+ / macOS), Chrome (Android / Desktop), Firefox, Microsoft Edge, Zalo & Facebook In-App Browsers.
- **Responsive Breakpoints:** Mobile (\`320px–639px\`), Tablet (\`640px–1023px\`), Desktop (\`1024px+\`). Zero horizontal scroll (\`overflow-x: clip\`), \`min-height: 100dvh\`, touch targets \`>= 44px\`, WCAG AA contrast.

## 4. Visual System & Client Requirements
- **Style Preset:** \`${formData.visualStyle || 'corporate_pro'}\`
- **Primary / Accent Palette:** \`${primaryColor}\` / \`${accentColor}\`
- **Website Type & Primary Goal:** ${formData.websiteType || 'corporate'} · ${formData.primaryGoal || 'grow_leads'}
- **Business Summary:** ${formData.businessSummary || 'Custom web presence tailored to client operations.'}
- **Client Selected Features:** ${formData.features.length > 0 ? formData.features.join(', ') : 'Core inquiry & mobile-first conversion'}
${formData.aiAutomationTasks?.length ? `- **AI Automation Tasks:** ${formData.aiAutomationTasks.join(', ')}` : ''}
${formData.templateReferenceUrl ? `- **Reference Website URL:** ${formData.templateReferenceUrl}` : ''}
${formData.otherFeature ? `- **Custom Feature Request:** ${formData.otherFeature}` : ''}
${formData.freeformNotes ? `- **Client Freeform Notes:** ${formData.freeformNotes}` : ''}

## 5. Domain-Specialized Advanced Features (AI Curated)
${selectedFeatureTitles}

## 6. Deployment Pipeline (AI Studio -> GitHub -> Cloudflare Worker + Subdomain)
1. **Build Full-Responsive Demo:** Render complete interactive layout with Hero, Trust Metrics, Services, Interactive Prototype Widget, FAQ, and Studio Companion Dock.
2. **Export & Sync GitHub:** Commit \`RPD_AI_STUDIO_MASTER_SPEC.md\`, \`wrangler.jsonc\`, \`demo-blueprint.json\`, and standalone responsive \`index.html\` to branch \`${identity.gitBranchName}\`.
3. **Cloudflare Worker Provisioning:** Deploy dedicated worker \`${identity.demoId}\` and bind custom subdomain \`${identity.subdomainUrl}\`.`;

  return {
    superAdminRationaleMd,
    aiStudioMasterSpecMd,
    generatedAt: new Date().toISOString(),
    modelUsed: 'gemini-4-hydrogen (sandbox)',
    revisionCount: 1,
    resourceAllocationPlan,
    domainAdvancedFeatures,
    adminFeedbackHistory: [],
  };
}

export function generateSimulatedRefinedStudioPack(params: {
  existingPack: StudioMasterPack;
  adminFeedback: string;
  domainAdvancedFeatures: DomainAdvancedFeature[];
  lang: Language;
}): StudioMasterPack {
  const { existingPack, adminFeedback, domainAdvancedFeatures, lang } = params;
  const isEn = lang === 'en';
  const nextVersion = (existingPack.revisionCount || 1) + 1;
  const nowIso = new Date().toISOString();
  const cleanNote = adminFeedback.trim();
  const activeFeatures = domainAdvancedFeatures.filter((f) => f.selected);

  const featureBlock = activeFeatures
    .map((f) => `- **${f.title}** [${f.priority}]: ${f.businessImpact} — *Tech:* ${f.implementationHint}`)
    .join('\n');

  const revisionHeading = isEn
    ? `\n\n### Revision v${nextVersion} — SuperAdmin Directives Integrated (${nowIso.slice(0, 10)})\n- **Admin Review Notes:** ${cleanNote || 'Approved selected advanced domain features.'}\n- **Active Specialized Features (${activeFeatures.length}):**\n${featureBlock}\n- **Architecture Adjustment:** Elevated responsive layout QA, conversion funnel instrumentation, and Cloudflare Worker edge caching aligned with Admin directives.`
    : `\n\n### Bản nâng cấp RPD v${nextVersion} — Đã tích hợp Chỉ đạo SuperAdmin (${nowIso.slice(0, 10)})\n- **Ý kiến bổ sung của Quản trị viên:** ${cleanNote || 'Chốt danh sách tính năng nâng cao chuyên ngành đã chọn.'}\n- **Danh mục Tính năng Nâng cao chốt đưa vào Demo (${activeFeatures.length}):**\n${featureBlock}\n- **Điều chỉnh Chuyên sâu:** Chuẩn hóa thêm luồng trải nghiệm đa trình duyệt (Safari/Chrome/Firefox/Edge/Zalo), tối ưu chuyển đổi và đóng gói sẵn cấu hình Cloudflare Worker + Subdomain.`;

  const history = [
    ...(existingPack.adminFeedbackHistory || []),
    {
      version: nextVersion,
      adminNote: cleanNote || (isEn ? 'Feature selection updated' : 'Cập nhật danh mục tính năng nâng cao'),
      appliedAt: nowIso,
      summary: isEn
        ? `Integrated ${activeFeatures.length} domain features & Admin review into RPD v${nextVersion}.`
        : `Đã tích hợp ${activeFeatures.length} tính năng chuyên sâu và ý kiến Admin vào RPD v${nextVersion}.`,
    },
  ];

  return {
    ...existingPack,
    revisionCount: nextVersion,
    domainAdvancedFeatures,
    lastAdminFeedback: cleanNote,
    adminFeedbackHistory: history,
    generatedAt: nowIso,
    modelUsed: 'gemini-4-hydrogen (sandbox refined)',
    superAdminRationaleMd: `${existingPack.superAdminRationaleMd}${revisionHeading}`,
    aiStudioMasterSpecMd: `${existingPack.aiStudioMasterSpecMd}${revisionHeading}`,
  };
}

export function generateSimulatedCustomBlueprint(
  formData: IdeaFormData,
  lang: Language
): CustomDemoBlueprint {
  const isEn = lang === 'en';
  const brand = formData.brandName || formData.fullName || 'Your Brand Studio';
  const style = (formData.visualStyle || 'corporate_pro') as DemoStyleId;
  const primaryColor = formData.brandColors[0] || (style === 'tech_dark' ? '#0F172A' : '#0B192C');
  const accentColor =
    formData.brandColors[1] ||
    (style === 'nail_spa_beauty'
      ? '#8C5E58'
      : style === 'luxury_premium'
        ? '#B45309'
        : style === 'tech_dark'
          ? '#0284C7'
          : style === 'friendly_creative'
            ? '#0D9488'
            : '#C8102E');

  const surfaceTone: CustomDemoBlueprint['surfaceTone'] =
    style === 'tech_dark'
      ? 'dark'
      : style === 'luxury_premium' || style === 'friendly_creative' || style === 'nail_spa_beauty'
        ? 'warm'
        : 'light';

  const isEcommerce = formData.websiteType === 'ecommerce';
  const isBooking =
    formData.websiteType === 'booking_service' || formData.websiteType === 'nail_spa';

  const budgetMap: Record<string, string> = {
    under_5m: isEn ? '3.5M – 5M VND (Lean Launch)' : '3,5 – 5 triệu VNĐ (Gói Tinh gọn)',
    '5_10m': isEn ? '6M – 10M VND (Growth Standard)' : '6 – 10 triệu VNĐ (Gói Tiêu chuẩn)',
    '10_20m': isEn ? '12M – 18M VND (Bespoke Pro)' : '12 – 18 triệu VNĐ (Gói Chuyên nghiệp)',
    over_20m: isEn ? '20M – 35M VND (Custom Webapp)' : '20 – 35 triệu VNĐ (Hệ thống Chuyên sâu)',
    budget_unsure: isEn ? 'Flexible 6M – 15M VND (Phased)' : 'Linh hoạt 6 – 15 triệu VNĐ (Chia theo giai đoạn)',
  };

  return {
    brandName: brand,
    tagline: isEn
      ? `${formData.industry || 'Signature Experience'} — Crafted for Speed, Clarity & Trust`
      : `${formData.industry || 'Giải pháp Chuyên biệt'} — Chuẩn mực, Nhanh mượt & Minh bạch`,
    industry: formData.industry || (isEn ? 'Professional Services' : 'Dịch vụ Chuyên nghiệp'),
    visualStyle: style,
    language: lang,
    primaryColor,
    accentColor,
    surfaceTone,
    hero: {
      eyebrow: isEn
        ? `INTERACTIVE PROTOTYPE · ${brand.toUpperCase()}`
        : `BẢN DEMO TƯƠNG TÁC RIÊNG · ${brand.toUpperCase()}`,
      headline: isEn
        ? `Elevate ${brand} with a Fast, Conversion-Ready Digital Flagship`
        : `Nâng tầm trải nghiệm ${brand} ngay từ lần chạm đầu tiên trên di động`,
      subheadline:
        formData.businessSummary?.trim() ||
        (isEn
          ? 'Designed specifically from your brief to communicate brand authority clearly, load instantaneously from chat links, and guide visitors smoothly to inquire.'
          : 'Được dựng trực tiếp từ ý tưởng bạn chia sẻ — tập trung vào tốc độ tải siêu nhanh khi mở từ Zalo, bố cục thoáng rõ và luồng đặt lịch/nhận tư vấn chỉ trong 30 giây.'),
      primaryCta: isEcommerce
        ? isEn
          ? 'Explore Packages & Quick Order'
          : 'Xem sản phẩm & Đặt thử ngay'
        : isBooking
          ? isEn
            ? 'Check Availability & Reserve'
            : 'Chọn lịch hẹn trực tuyến'
          : isEn
            ? 'Request Tailored Consultation'
            : 'Nhận tư vấn giải pháp',
      secondaryCta: isEn ? 'Explore Capabilities' : 'Xem cấu trúc dịch vụ',
      trustMetrics: isEn
        ? [
            { value: '< 1.2s', label: 'Mobile Load Target' },
            { value: '100%', label: 'Responsive Zalo / iOS / Android' },
            { value: '24/7', label: 'Automated Lead Capture' },
          ]
        : [
            { value: '< 1.2s', label: 'Tốc độ mở trên 4G / Zalo' },
            { value: '100%', label: 'Chuẩn hiển thị Mọi màn hình' },
            { value: '24/7', label: 'Tiếp nhận khách tự động' },
          ],
    },
    services: isEn
      ? [
          {
            id: 'srv-1',
            title: 'Signature Core Offering',
            subtitle: `Flagship solution tailored for ${brand} primary audience.`,
            priceHint: 'Popular Choice',
            highlights: ['Clear value presentation', 'Instant mobile inquiry CTA', 'SEO-ready structure'],
          },
          {
            id: 'srv-2',
            title: 'Premium Bespoke Package',
            subtitle: 'Designed for higher-ticket clients seeking complete guidance.',
            priceHint: 'Recommended',
            highlights: ['Dedicated comparison cards', 'Trust proof & case visuals', 'Priority Zalo/Email routing'],
          },
          {
            id: 'srv-3',
            title: 'Ongoing Care & Experience',
            subtitle: 'Seamless post-inquiry experience that builds long-term loyalty.',
            priceHint: 'Flexible',
            highlights: ['Self-editable CMS updates', 'Bilingual ready', 'Analytics & speed monitoring'],
          },
        ]
      : [
          {
            id: 'srv-1',
            title: 'Dịch vụ Trọng tâm Chủ lực',
            subtitle: `Trình bày trực quan giá trị cốt lõi của ${brand} giúp khách hiểu trong 10 giây.`,
            priceHint: 'Được quan tâm nhất',
            highlights: ['Bố cục dễ đọc trên điện thoại', 'Nút đặt lịch / hỏi giá rõ ràng', 'Tối ưu chuẩn tìm kiếm Google'],
          },
          {
            id: 'srv-2',
            title: 'Gói Trải nghiệm Cao cấp',
            subtitle: 'Nhấn mạnh chất lượng dịch vụ, hình ảnh thực tế và cam kết uy tín thương hiệu.',
            priceHint: 'Khuyên dùng',
            highlights: ['So sánh quyền lợi minh bạch', 'Hiển thị đánh giá & quy trình', 'Chuyển thẳng yêu cầu về Zalo/Email'],
          },
          {
            id: 'srv-3',
            title: 'Giải pháp Linh hoạt Theo yêu cầu',
            subtitle: 'Dễ dàng mở rộng thêm tính năng hoặc tự cập nhật bảng giá khi kinh doanh tăng trưởng.',
            priceHint: 'Tùy chỉnh linh hoạt',
            highlights: ['Tự cập nhật bài viết không cần code', 'Sẵn sàng mở rộng song ngữ', 'Hạ tầng Edge siêu ổn định'],
          },
        ],
    interactiveWidget: {
      type: isEcommerce ? 'order' : isBooking ? 'booking' : 'quote',
      title: isEcommerce
        ? isEn
          ? 'Interactive Quick-Order Preview'
          : 'Trải nghiệm Chọn gói & Đặt nhanh'
        : isBooking
          ? isEn
            ? 'Interactive Reservation Preview'
            : 'Trải nghiệm Đặt lịch Hẹn trực tiếp'
          : isEn
            ? 'Interactive Inquiry & Estimate Preview'
            : 'Trải nghiệm Gửi yêu cầu Tư vấn nhanh',
      subtitle: isEn
        ? 'Try selecting an option below to preview how effortlessly your future customers will interact.'
        : 'Bạn hãy thử bấm chọn trực tiếp bên dưới để cảm nhận sự mượt mà khi khách hàng thao tác trên web thật.',
      primaryOptionLabel: isEn ? 'Select Service / Focus' : 'Chọn hạng mục quan tâm',
      options: isEn
        ? ['Flagship Package', 'Bespoke Consultation', 'Group / Corporate Inquiry']
        : ['Gói dịch vụ tiêu chuẩn', 'Thiết kế / Tư vấn chuyên sâu', 'Đặt lịch cho nhóm / Doanh nghiệp'],
      submitLabel: isEn ? 'Preview Instant Confirmation' : 'Thử gửi yêu cầu mẫu',
      confirmationNote: isEn
        ? 'Preview successful! In the live site, this instantly notifies your Zalo/Email and saves to your sheet.'
        : 'Thao tác thử thành công! Trên website chính thức, thông tin này sẽ báo tức thì về Zalo/Email và bảng quản lý của bạn.',
    },
    designRationale: isEn
      ? [
          {
            title: 'Instant Brand Recognition',
            clientNeed: `Visual direction "${formData.visualStyle || 'corporate_pro'}" with palette ${primaryColor} / ${accentColor}.`,
            designDecision: 'Applied high-contrast typography and disciplined spacing so your brand feels established immediately.',
          },
          {
            title: 'Frictionless Mobile Conversion',
            clientNeed: formData.freeformNotes?.slice(0, 120) || 'Fast mobile viewing from chat links.',
            designDecision: 'Placed key trust metrics and interactive action block within 1 scroll on phones without intrusive popups.',
          },
          {
            title: 'Built for Long-Term Ownership',
            clientNeed: `Scalable architecture aligned with "${formData.primaryGoal || 'business growth'}".`,
            designDecision: 'Clean React + Edge architecture guarantees sub-second speed and easy content updates without vendor lock-in.',
          },
        ]
      : [
          {
            title: 'Đúng khí chất thương hiệu ngay 3 giây đầu',
            clientNeed: `Phong cách "${formData.visualStyle || 'corporate_pro'}" và bộ màu ${primaryColor} / ${accentColor} bạn đã chọn.`,
            designDecision: 'Phối tỷ lệ khoảng trắng, cỡ chữ rõ ràng và điểm nhấn có tiết chế giúp tạo độ tin cậy cao thay vì rối mắt.',
          },
          {
            title: 'Tối ưu trải nghiệm bấm trên điện thoại & Zalo',
            clientNeed: formData.freeformNotes?.slice(0, 120) || 'Khách xem nhanh trên điện thoại và dễ dàng để lại thông tin.',
            designDecision: 'Đưa chỉ số uy tín và khối tương tác lên vị trí dễ thấy chỉ sau 1 lần cuộn, bỏ hoàn toàn popup gây phiền.',
          },
          {
            title: 'Kiến trúc gọn nhẹ, dễ nâng cấp & làm chủ hoàn toàn',
            clientNeed: `Phục vụ mục tiêu "${formData.primaryGoal || 'tăng trưởng khách hàng'}" ổn định lâu dài.`,
            designDecision: 'Xây dựng trên nền tảng hiện đại (React + Cloudflare Edge) cho tốc độ tải dưới 1.2 giây và tối ưu chi phí vận hành.',
          },
        ],
    roadmap: isEn
      ? [
          { phase: 'Phase 1 · Alignment', duration: 'Days 1–2', deliverables: 'Finalize sitemap, copywriting & exact feature scope' },
          { phase: 'Phase 2 · Craft & Build', duration: 'Days 3–8', deliverables: 'Full responsive UI, real photography & interactive workflows' },
          { phase: 'Phase 3 · Testing & SEO', duration: 'Days 9–11', deliverables: 'Mobile speed tuning, Zalo/Email alerts & Google SEO tags' },
          { phase: 'Phase 4 · Handover', duration: 'Day 12', deliverables: 'Connect your domain, full code ownership & video walkthrough' },
        ]
      : [
          { phase: 'Bước 1 · Thống nhất chi tiết', duration: 'Ngày 1–2', deliverables: 'Chốt cấu trúc trang, nội dung thực tế & phạm vi tính năng' },
          { phase: 'Bước 2 · Thiết kế & Lập trình', duration: 'Ngày 3–8', deliverables: 'Hoàn thiện giao diện thật, hình ảnh thương hiệu & form kết nối' },
          { phase: 'Bước 3 · Kiểm thử & Tối ưu SEO', duration: 'Ngày 9–11', deliverables: 'Kiểm tra tốc độ mobile, gắn báo Zalo/Email & chuẩn SEO Google' },
          { phase: 'Bước 4 · Bàn giao chính chủ', duration: 'Ngày 12', deliverables: 'Gắn tên miền riêng, bàn giao 100% mã nguồn & hướng dẫn tự dùng' },
        ],
    pricingReference: {
      estimatedRange: budgetMap[formData.designBudget] || budgetMap.budget_unsure,
      maintenanceHint: isEn
        ? 'Optional annual domain & edge hosting care from 1.5M – 3M VND/year (or self-host free).'
        : 'Chi phí duy trì tên miền & hạ tầng chỉ từ 1,5 – 3 triệu/năm (hoặc bạn tự quản lý hoàn toàn miễn phí).',
      ownershipGuarantees: isEn
        ? [
            'This interactive Demo is 100% complimentary — zero auto-billing or obligation.',
            'If we proceed, you own 100% of your domain, source code, and customer data.',
            'Clear milestone-based schedule with upfront written quote before any work begins.',
          ]
        : [
            'Bản Demo này hoàn toàn miễn phí — không tự động tính phí, không ràng buộc.',
            'Khi triển khai chính thức, bạn sở hữu 100% tên miền, mã nguồn và dữ liệu khách hàng.',
            'Báo giá trọn gói minh bạch từng hạng mục trước khi ký — không phát sinh chi phí ẩn.',
          ],
    },
    faqs: isEn
      ? [
          {
            question: 'Can we customize the sections, images, and wording shown in this Demo?',
            answer: 'Absolutely. This Demo illustrates the layout craft and conversion flow; every photo, headline, and feature is refined with your real brand assets during Phase 1.',
          },
          {
            question: 'Will I be able to update prices or blog posts myself later?',
            answer: 'Yes. We include a clean management view and a short walkthrough video so your team can edit content without touching code.',
          },
        ]
      : [
          {
            question: 'Tôi có thể thay đổi hình ảnh, câu chữ hoặc thêm mục mới từ bản Demo này không?',
            answer: 'Hoàn toàn được. Bản Demo giúp bạn nhìn thấy bố cục và trải nghiệm vận hành thực tế; mọi hình ảnh thật, bảng giá và nội dung chi tiết sẽ được tinh chỉnh 100% theo ý bạn ở Bước 1.',
          },
          {
            question: 'Sau khi hoàn thiện, tôi có tự sửa nội dung hoặc bảng giá được không?',
            answer: 'Có. Hệ thống đi kèm trang quản trị gọn nhẹ và hướng dẫn chi tiết để bạn chủ động cập nhật bất cứ lúc nào mà không cần phụ thuộc kỹ thuật.',
          },
        ],
  };
}

export function getMockDemoSites(catalog: CatalogConfig): DemoSiteRecord[] {
  const subs = getMockSubmissions(catalog);
  const now = Date.now();
  const day = 24 * 3600 * 1000;

  return subs.slice(0, 3).map((sub, idx) => {
    const identity =
      sub.workflowMeta?.projectIdentity ||
      buildMockProjectIdentity(
        sub.formData.brandName,
        sub.formData.email,
        sub.formData.phoneZalo,
        sub.requestCode
      );
    return {
      id: identity.demoId,
      demoId: identity.demoId,
      submissionId: sub.id,
      requestCode: sub.requestCode,
      brandName: sub.formData.brandName,
      subdomainUrl: identity.subdomainUrl,
      fallbackPreviewUrl: identity.fallbackPreviewUrl,
      gitBranchName: identity.gitBranchName,
      gitBranchUrl: `https://github.com/duyvo-studio/client-demos/tree/${identity.gitBranchName}`,
      status: 'active',
      createdAt: new Date(now - (idx + 1) * 12 * 3600 * 1000).toISOString(),
      expiresAt: new Date(now + (7 - idx) * day).toISOString(),
      blueprint: generateSimulatedCustomBlueprint(sub.formData, sub.submittedLanguage),
      source: 'mock',
    };
  });
}

export function getMockDemoFeedbacks(catalog: CatalogConfig): DemoFeedbackRecord[] {
  const sites = getMockDemoSites(catalog);
  const lumina = sites[1];
  if (!lumina) return [];
  return [
    {
      id: 'mock_fb_1002',
      demoId: lumina.demoId,
      requestCode: lumina.requestCode,
      brandName: lumina.brandName,
      actionType: 'request_proposal',
      contactChannel: 'Zalo (0912 889 340)',
      preferredTime: 'Chiều nay 15:00 – 17:00',
      selectedPackage: 'Gói Tiêu chuẩn (6 – 10 triệu VNĐ)',
      message:
        'Bản Demo rất sạch và đúng phong cách phòng khám y khoa mình cần. Mình muốn nhận lộ trình chi tiết kèm mục Trước/Sau điều trị Implant nhé.',
      createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      source: 'mock',
    },
  ];
}
