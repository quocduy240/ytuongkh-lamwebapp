import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Code2,
  Compass,
  Cpu,
  Database,
  Globe,
  HeartHandshake,
  Layers,
  Lock,
  MessagesSquare,
  MonitorSmartphone,
  RefreshCw,
  ServerCog,
  ShieldCheck,
  TerminalSquare,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { PUBLIC_IMAGE_ASSETS, resolveOptimizedImage } from '../utils/responsiveImages';
import type { SolutionNeedId } from './HeroSection';

const IMG_INFINITE_BUILD = PUBLIC_IMAGE_ASSETS.heroInfiniteBuild.src;
const IMG_UPGRADE_MODERN = PUBLIC_IMAGE_ASSETS.heroUpgradeModern.src;
const IMG_AI_CODING_STUDIO = PUBLIC_IMAGE_ASSETS.heroAiCodingStudio.src;
const IMG_LISTENING_CRAFT = PUBLIC_IMAGE_ASSETS.articleListeningCraft.src;
const IMG_DEMO_ZERO_RISK = PUBLIC_IMAGE_ASSETS.agencyDemoZeroRisk.src;
const IMG_FULLSTACK_DEVOPS = PUBLIC_IMAGE_ASSETS.agencyFullstackDevops.src;
const IMG_CARE_MAINTENANCE = PUBLIC_IMAGE_ASSETS.agencyCareMaintenance.src;
const IMG_MOBILE_UX_SPEC = PUBLIC_IMAGE_ASSETS.articleMobileUxSpec.src;
const IMG_STUDIO_HERO = PUBLIC_IMAGE_ASSETS.heroBrightStudio.src;

interface AgencyExpertiseShowcaseProps {
  onStartForm?: () => void;
  onSelectSolutionNeed?: (needId: SolutionNeedId) => void;
}

interface CoreSolutionPillar {
  id: SolutionNeedId;
  num: string;
  icon: LucideIcon;
  eyebrowVi: string;
  eyebrowEn: string;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  image: string;
  altVi: string;
  altEn: string;
  highlightsVi: string[];
  highlightsEn: string[];
  ctaVi: string;
  ctaEn: string;
}

const CORE_SOLUTIONS: CoreSolutionPillar[] = [
  {
    id: 'upgrade_existing',
    num: '01',
    icon: RefreshCw,
    eyebrowVi: 'Tái thiết · Tăng tốc · Bảo toàn SEO',
    eyebrowEn: 'Modernize · Accelerate · Keep SEO',
    titleVi: 'Nâng cấp & Tái thiết Website cũ toàn diện',
    titleEn: 'Complete Legacy Website Upgrade & Rebuild',
    subtitleVi:
      'Giải quyết triệt để website cũ tải chậm, vỡ giao diện smartphone hoặc khó quản trị. Chuyển sang kiến trúc Fullstack hiện đại, giữ nguyên đường dẫn SEO và dữ liệu lịch sử.',
    subtitleEn:
      'Transform slow, outdated websites into crisp sub-1.5s Fullstack experiences across all smartphones while preserving existing URLs, SEO authority, and content.',
    image: IMG_UPGRADE_MODERN,
    altVi: 'Website cũ được tái thiết hiện đại và tối ưu tốc độ trên cả laptop và điện thoại',
    altEn: 'Legacy website modernized with crisp layout on laptop and mobile',
    highlightsVi: [
      'Đo kiểm & giữ nguyên cấu trúc SEO, không làm rơi thứ hạng Google',
      'Thiết kế lại giao diện sáng rõ, thao tác 1 chạm mượt trên mọi smartphone',
      'Tích hợp thêm thanh toán QR, đặt lịch, Zalo hoặc cổng quản trị mới',
    ],
    highlightsEn: [
      'Preserves SEO URLs and search equity during transition',
      'Fresh daylight mobile-first layout engineered for thumb ergonomics',
      'Seamlessly add QR checkout, bookings, CRM, or modern CMS controls',
    ],
    ctaVi: 'Chọn nâng cấp Website cũ',
    ctaEn: 'Upgrade My Website',
  },
  {
    id: 'new_custom_webapp',
    num: '02',
    icon: Code2,
    eyebrowVi: 'Không giới hạn ý tưởng & tính năng',
    eyebrowEn: 'Zero Template or Feature Limits',
    titleVi: 'Thiết kế Webapp mới 100% theo bất cứ ý tưởng nào',
    titleEn: '100% Bespoke Webapp Built for Any Idea',
    subtitleVi:
      'Build Webapp nào cũng được, tích hợp tính năng nào cũng được — miễn là bạn chia sẻ rõ nhu cầu. Đội ngũ lắng nghe kỹ lưỡng để kiến tạo sản phẩm vượt ngoài mong đợi.',
    subtitleEn:
      'We can build any Webapp and integrate any feature — once we deeply understand your exact workflow. Engineered from scratch to deliver beyond your expectations.',
    image: IMG_INFINITE_BUILD,
    altVi: 'Kiến trúc Webapp mới hoàn toàn với bảng điều khiển và sơ đồ luồng dữ liệu thiết kế riêng',
    altEn: 'Bespoke multi-module Webapp platform with hand-drawn userflow blueprints',
    highlightsVi: [
      'Đáp ứng mọi mô hình: bán hàng, đặt lịch, giáo dục, CRM/POS, nền tảng nội bộ',
      'Tích hợp không giới hạn: VietQR, cổng thanh toán, Zalo, Email, API đối tác',
      'Nhận bản Demo tương tác chạy thật sau 24–48 giờ hoàn toàn 0đ',
    ],
    highlightsEn: [
      'Any domain: commerce, booking, SaaS, CRM/POS, or custom internal portals',
      'Unlimited integrations: payment gateways, webhooks, ERP, and partner APIs',
      'Test a clickable live Demo in 24–48 hours with $0 upfront fee',
    ],
    ctaVi: 'Xây dựng Webapp mới 100%',
    ctaEn: 'Build 100% New Webapp',
  },
  {
    id: 'ai_coding_workspace',
    num: '03',
    icon: TerminalSquare,
    eyebrowVi: 'Tự chủ sáng tạo bằng ngôn ngữ tự nhiên',
    eyebrowEn: 'Natural-Language Creation Studio',
    titleVi: 'Tạo Môi trường Tự Thiết kế Chuyên nghiệp cùng AI-Coding',
    titleEn: 'Pro Self-Design Workspace Powered by AI-Coding',
    subtitleVi:
      'Kiến tạo sẵn không gian làm việc chuẩn kỹ sư để khách hàng tự do thiết kế, tinh chỉnh và phát triển web bằng ngôn ngữ tự nhiên thông qua trợ lực AI-Coding thấu hiểu chính xác ý tưởng.',
    subtitleEn:
      'We set up a production-ready workspace so you can design, iterate, and extend your web product directly in plain natural language with professional AI-Coding assistance.',
    image: IMG_AI_CODING_STUDIO,
    altVi: 'Không gian tự thiết kế chuyên nghiệp chia đôi màn hình nơi ngôn ngữ tự nhiên điều khiển giao diện trực tiếp',
    altEn: 'Founder working in a split-screen natural-language AI-Coding web design workspace',
    highlightsVi: [
      'Thiết lập sẵn bộ khung kiến trúc sạch, quy chuẩn bảo mật & hệ thống triển khai',
      'Diễn đạt ý tưởng bằng tiếng Việt tự nhiên để tạo trang và tinh chỉnh tức thì',
      'Chuyên gia Fullstack đồng hành kiểm định chất lượng và hỗ trợ triển khai live',
    ],
    highlightsEn: [
      'Pre-wired Clean Architecture, security rules, and one-click cloud deploy',
      'Describe changes in plain natural language to iterate interfaces instantly',
      'Backed by senior Fullstack engineers for QA review and production launch',
    ],
    ctaVi: 'Thiết lập Môi trường Tự thiết kế',
    ctaEn: 'Set Up My AI-Coding Studio',
  },
];

interface WorkflowStage {
  num: string;
  key: string;
  icon: LucideIcon;
  disciplineVi: string;
  disciplineEn: string;
  shortTitleVi: string;
  shortTitleEn: string;
  titleVi: string;
  titleEn: string;
  timingVi: string;
  timingEn: string;
  costVi: string;
  costEn: string;
  mindsetVi: string;
  mindsetEn: string;
  summaryVi: string;
  summaryEn: string;
  deliverablesVi: string[];
  deliverablesEn: string[];
}

const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    num: '01',
    key: 'intake',
    icon: Compass,
    disciplineVi: 'Lắng nghe & Thấu hiểu Ý tưởng',
    disciplineEn: 'Deep Discovery & Alignment',
    shortTitleVi: 'Tiếp nhận',
    shortTitleEn: 'Intake',
    titleVi: 'Lắng nghe sâu sắc & Đặc tả kiến trúc giải pháp (0đ)',
    titleEn: 'Attentive Listening & Fullstack Solution Blueprint ($0)',
    timingVi: 'Trong ngày (2–4 giờ)',
    timingEn: 'Same day (2–4h)',
    costVi: '0đ — Hoàn toàn miễn phí',
    costEn: '$0 — Completely free',
    mindsetVi: 'Hiểu đúng 100% điều khách cần thì sản phẩm nào cũng làm được',
    mindsetEn: 'True technical mastery begins with understanding the exact business vision',
    summaryVi:
      'Chúng tôi không vội báo giá rập khuôn. Kỹ sư chuyên trách đọc kỹ mô hình kinh doanh, lắng nghe từng nỗi đau và mong muốn riêng của bạn để phác thảo Userflow & Dataflow chính xác nhất.',
    summaryEn:
      'We never hand out cookie-cutter quotes. Our lead architect studies your exact goals and pain points to map a bespoke Userflow and Dataflow blueprint.',
    deliverablesVi: [
      'Bản đặc tả kiến trúc trang & luồng nghiệp vụ đo ni đóng giày theo ý tưởng của bạn',
      'Phương án tích hợp mọi tính năng đặc thù (QR, CRM, đặt lịch, cổng thành viên...)',
      'Đề xuất lộ trình phù hợp: Nâng cấp web cũ, Xây mới 100% hoặc Môi trường Tự thiết kế',
    ],
    deliverablesEn: [
      'Tailored sitemap and workflow blueprint aligned to your exact vision',
      'Integration map for any custom feature, payment, or third-party API',
      'Clear track recommendation: Legacy Upgrade, 100% New Build, or Self-Design Studio',
    ],
  },
  {
    num: '02',
    key: 'demo',
    icon: MonitorSmartphone,
    disciplineVi: 'Dựng mẫu thực chiến',
    disciplineEn: 'Live Prototyping',
    shortTitleVi: 'Bản Demo sống',
    shortTitleEn: 'Live Demo',
    titleVi: 'Bàn giao bản Demo chạy thật trong 24–48 giờ (0đ)',
    titleEn: 'Tappable Interactive Demo in 24–48 Hours ($0)',
    timingVi: '24 – 48 giờ làm việc',
    timingEn: '24 – 48 hours',
    costVi: '0đ đến khi xem bản Demo',
    costEn: '$0 until Demo review',
    mindsetVi: 'Chứng minh năng lực bằng sản phẩm bấm thử được trên tay',
    mindsetEn: 'Prove craftsmanship through a live interactive prototype first',
    summaryVi:
      'Bạn nhận đường link Demo trực tiếp qua Zalo hoặc email để tự tay bấm lướt trên điện thoại và máy tính. Không đặt cọc, không áp lực — chỉ khi hài lòng với chất lượng thực tế mới quyết định triển khai.',
    summaryEn:
      'Receive a live preview URL via Zalo or email to tap through on your own phone and desktop. Zero deposit, zero obligation — move forward only when genuinely satisfied.',
    deliverablesVi: [
      'Link bản Demo trực tuyến chạy mượt trên iOS, Android và trình duyệt máy tính',
      'Thể hiện đúng tinh thần thương hiệu, bố cục sáng tạo vượt mong đợi ban đầu',
      'Báo giá minh bạch một lần, cam kết không phát sinh chi phí ẩn',
    ],
    deliverablesEn: [
      'Live responsive Demo tested on iOS, Android, and desktop browsers',
      'Crafted with your actual brand identity and elevated visual direction',
      'Transparent single quote with zero hidden fees',
    ],
  },
  {
    num: '03',
    key: 'cocreate',
    icon: MessagesSquare,
    disciplineVi: 'Tương tác 2 chiều trực quan',
    disciplineEn: 'Two-Way Co-Creation',
    shortTitleVi: 'Tương tác 2 chiều',
    shortTitleEn: '2-Way Build',
    titleVi: 'Tương tác 2 chiều & Tinh chỉnh sát từng chi tiết',
    titleEn: 'Two-Way Interactive Refinement & Build',
    timingVi: 'Cập nhật liên tục từng phiên',
    timingEn: 'Continuous live iterations',
    costVi: 'Theo phạm vi đã thống nhất',
    costEn: 'Per agreed milestone',
    mindsetVi: 'Đồng kiến tạo — mọi góp ý đều được lắng nghe và phản hồi tức thì',
    mindsetEn: 'Collaborative sprints with rapid, transparent visual updates',
    summaryVi:
      'Khách hàng đồng hành trực tiếp cùng đội ngũ: góp ý từng nút bấm, màu sắc, tính năng qua Zalo hoặc link duyệt mẫu, thấy bản cập nhật mới ngay trên môi trường thử nghiệm.',
    summaryEn:
      'Collaborate directly with the build engineer, reviewing every visual and functional tweak on live staging links with fast turnaround.',
    deliverablesVi: [
      'Môi trường Staging cập nhật liên tục theo từng vòng góp ý 2 chiều',
      'Hoàn thiện toàn bộ Backend dữ liệu, tích hợp API & trang quản trị thân thiện',
      'Kiểm thử chéo trên nhiều kích cỡ màn hình smartphone, máy tính bảng và laptop',
    ],
    deliverablesEn: [
      'Live staging environment reflecting every feedback cycle quickly',
      'Complete Backend data wiring, custom integrations, and intuitive admin controls',
      'Cross-device QA across smartphones, tablets, and desktop screens',
    ],
  },
  {
    num: '04',
    key: 'production',
    icon: Layers,
    disciplineVi: 'Hoàn chỉnh Fullstack Production',
    disciplineEn: 'Fullstack Production',
    shortTitleVi: 'Bản hoàn chỉnh',
    shortTitleEn: 'Full Launch',
    titleVi: 'Chuẩn hoá hiệu năng, bảo mật & Đưa lên tên miền chính thức',
    titleEn: 'Performance, Security Hardening & Domain Launch',
    timingVi: 'Kiểm định 30 điểm trước Go-Live',
    timingEn: '30-point pre-launch QA',
    costVi: 'Nghiệm thu hài lòng mới tất toán',
    costEn: 'Final sign-off upon acceptance',
    mindsetVi: 'Hoàn thiện chỉn chu ngoài mong đợi ở cả thẩm mỹ lẫn kỹ thuật',
    mindsetEn: 'Ship beyond expectations in both visual polish and engineering rigor',
    summaryVi:
      'Trước khi chính thức vận hành, hệ thống đi qua quy trình kiểm định kỹ thuật toàn diện: nén ảnh tối ưu, tốc độ mở dưới 1,5 giây, SSL/HTTPS tự động, tường lửa biên và chuẩn SEO On-page.',
    summaryEn:
      'Before going live, every project passes our full engineering audit: image optimization, sub-1.5s load tuning, automatic SSL/HTTPS, edge firewall headers, and technical SEO.',
    deliverablesVi: [
      'Gắn tên miền chính chủ, chứng chỉ bảo mật SSL và cấu hình DNS chuẩn xác',
      'Tối ưu Core Web Vitals, thẻ chia sẻ Zalo/Facebook (OpenGraph) và Sitemap Google',
      'Bàn giao tài khoản quản trị & hướng dẫn tự vận hành hoặc tự thiết kế chủ động',
    ],
    deliverablesEn: [
      'Official custom domain binding, SSL certificate, and clean DNS routing',
      'Core Web Vitals tuning, OpenGraph social preview cards, and Google Sitemap',
      'Full ownership handover with clear self-management or studio guides',
    ],
  },
  {
    num: '05',
    key: 'devops',
    icon: ServerCog,
    disciplineVi: 'Vận hành DevOps & Nâng cấp',
    disciplineEn: 'DevOps & Upgrades',
    shortTitleVi: 'Bảo trì & Nâng cấp',
    shortTitleEn: 'DevOps & Care',
    titleVi: 'Bảo trì, bảo dưỡng định kỳ & Nâng cấp không gián đoạn',
    titleEn: 'Proactive Maintenance & Zero-Downtime Upgrades',
    timingVi: 'Giám sát tự động 24/7',
    timingEn: '24/7 automated monitoring',
    costVi: 'Gói duy trì linh hoạt, tiết kiệm',
    costEn: 'Lean transparent care plans',
    mindsetVi: 'Triển khai CI/CD chuẩn mực — mở rộng tính năng mượt mà không gián đoạn',
    mindsetEn: 'Zero-downtime CI/CD delivery and resilient backups',
    summaryVi:
      'Website không bị "bỏ mặc" sau khi bàn giao. Hệ thống vận hành theo quy chuẩn DevOps hiện đại: sao lưu dữ liệu định kỳ, vá lỗi bảo mật sớm và mở rộng tính năng nhanh gọn khi doanh nghiệp lớn mạnh.',
    summaryEn:
      'Your platform is never abandoned after launch. Modern DevOps practices deliver scheduled backups, proactive security updates, and seamless feature expansion.',
    deliverablesVi: [
      'Sao lưu dữ liệu định kỳ & cơ chế khôi phục nhanh khi cần thiết',
      'Quy trình triển khai tự động (CI/CD) giúp cập nhật tính năng mượt, không gián đoạn',
      'Theo dõi độ ổn định, cảnh báo sớm hết hạn tên miền và chứng chỉ SSL',
    ],
    deliverablesEn: [
      'Scheduled database & asset backups with rapid point-in-time recovery',
      'Automated CI/CD deployment pipeline for zero-downtime updates',
      'Continuous uptime checks plus proactive domain & SSL renewal alerts',
    ],
  },
  {
    num: '06',
    key: 'aftercare',
    icon: HeartHandshake,
    disciplineVi: 'Đồng hành & Hậu mãi 1:1',
    disciplineEn: 'Long-Term Aftercare',
    shortTitleVi: 'Hậu mãi 1:1',
    shortTitleEn: 'Aftercare',
    titleVi: 'Tinh thần trách nhiệm cao & Hậu mãi đồng hành lâu dài',
    titleEn: 'High-Accountability 1:1 Support & Growth Partnership',
    timingVi: 'Phản hồi kỹ thuật nhanh qua Zalo',
    timingEn: 'Direct 1:1 Zalo support',
    costVi: 'Bảo hành kỹ thuật tận tâm',
    costEn: 'Dedicated technical warranty',
    mindsetVi: 'Sự phát triển của khách hàng là thước đo uy tín của Studio',
    mindsetEn: 'Client longevity is our highest measure of craft',
    summaryVi:
      'Bạn làm việc trực tiếp với người hiểu rõ kiến trúc sản phẩm của mình — không qua tổng đài vòng vo. Khi cần chiến dịch mới, tối ưu chuyển đổi hay thêm tính năng, đội ngũ luôn sẵn sàng.',
    summaryEn:
      'Speak directly with the engineers who architected your system — no ticket queues or hand-offs. Whenever your business grows, we evolve with you.',
    deliverablesVi: [
      'Hỗ trợ xử lý sự cố kỹ thuật nhanh gọn, trách nhiệm đến cùng',
      'Tư vấn miễn phí phương án mở rộng tính năng mới theo đà doanh thu',
      'Chính sách ưu đãi đặc biệt cho khách hàng thân thiết khi nâng cấp phiên bản mới',
    ],
    deliverablesEn: [
      'Responsive, accountable troubleshooting directly with your build engineer',
      'Complimentary technical advisory as your product or store scales',
      'Priority loyalty terms for major version upgrades and new brand launches',
    ],
  },
];

interface AgencySlide {
  id: string;
  indexLabel: string;
  tagVi: string;
  tagEn: string;
  titleVi: string;
  titleEn: string;
  italicLeadVi: string;
  italicLeadEn: string;
  bodyVi: string;
  bodyEn: string;
  image: string;
  imageAltVi: string;
  imageAltEn: string;
  specs: Array<{
    icon: LucideIcon;
    labelVi: string;
    labelEn: string;
    valueVi: string;
    valueEn: string;
  }>;
}

const AGENCY_SLIDES: AgencySlide[] = [
  {
    id: 'slide-zero-risk',
    indexLabel: '01 / 04',
    tagVi: 'Cam kết dịch vụ · Minh bạch từ bước đầu',
    tagEn: 'Service Commitment · Zero-Risk Start',
    titleVi: 'Nhanh gọn — 0đ chi phí cho đến khi bạn cầm trên tay bản Demo chạy thật.',
    titleEn: 'Fast & transparent — $0 spent until you test your live Demo.',
    italicLeadVi: 'Xem tận mắt, bấm tận tay rồi mới quyết định.',
    italicLeadEn: 'Inspect the real interface before committing a single dollar.',
    bodyVi:
      'Phần lớn chủ doanh nghiệp e ngại đặt cọc làm web nhưng nhận về sản phẩm không đúng ý. Chúng tôi đảo ngược hoàn toàn rủi ro đó: lắng nghe kỹ ý tưởng và dựng bản Demo sống trong 24–48 giờ để bạn trải nghiệm thực tế trước khi triển khai.',
    bodyEn:
      'Most business owners hesitate to pay deposits for blind promises. Our model removes that risk completely: test a working mobile & desktop Demo in 24–48 hours before approving production.',
    image: IMG_DEMO_ZERO_RISK,
    imageAltVi: 'Chuyên gia trình bày bản mẫu website chạy trực tiếp trên laptop và điện thoại',
    imageAltEn: 'Lead web architect presenting a live interactive website Demo on laptop and phone',
    specs: [
      {
        icon: ShieldCheck,
        labelVi: 'Chi phí trước Demo',
        labelEn: 'Cost before Demo',
        valueVi: '0đ · Không cọc',
        valueEn: '$0 · No deposit',
      },
      {
        icon: Clock3,
        labelVi: 'Tốc độ bàn giao mẫu',
        labelEn: 'Demo turnaround',
        valueVi: '24 – 48 giờ',
        valueEn: '24 – 48 hours',
      },
      {
        icon: MessagesSquare,
        labelVi: 'Kênh trao đổi trực tiếp',
        labelEn: 'Direct feedback',
        valueVi: '1:1 qua Zalo',
        valueEn: '1:1 via Zalo / Phone',
      },
    ],
  },
  {
    id: 'slide-fullstack',
    indexLabel: '02 / 04',
    tagVi: 'Tư duy Fullstack · Build mọi Webapp & Tính năng',
    tagEn: 'Fullstack Mastery · Build Any Webapp',
    titleVi: 'Đẹp tinh tế ở mặt tiền, mạch lạc và vững chắc ở tầng dữ liệu.',
    titleEn: 'Refined craft on the surface, rock-solid engineering underneath.',
    italicLeadVi: 'Không bị bó hẹp bởi mẫu sẵn — mọi ý tưởng riêng đều triển khai được.',
    italicLeadEn: 'Zero template ceilings — every unique business workflow can be built.',
    bodyVi:
      'Mỗi sản phẩm được kiến trúc đồng bộ từ giao diện sáng tạo, chuẩn tỷ lệ ngón cái trên smartphone, đến hệ cơ sở dữ liệu sạch sẽ và khả năng tích hợp mọi cổng thanh toán, CRM, đặt lịch hay quy trình đặc thù.',
    bodyEn:
      'Every project is architected end-to-end — pairing crisp responsive typography with structured databases and custom integrations for payments, bookings, or internal tools.',
    image: IMG_FULLSTACK_DEVOPS,
    imageAltVi: 'Góc làm việc kỹ sư Fullstack với bản thiết kế giao diện và mã nguồn tinh gọn',
    imageAltEn: 'Clean architectural Fullstack engineering desk with UI wireframes and code',
    specs: [
      {
        icon: MonitorSmartphone,
        labelVi: 'Đa thiết bị Responsive',
        labelEn: 'Responsive UX',
        valueVi: 'iOS · Android · PC',
        valueEn: 'iOS · Android · PC',
      },
      {
        icon: Database,
        labelVi: 'Tích hợp tính năng',
        labelEn: 'Custom Integrations',
        valueVi: 'Mọi API & Nghiệp vụ',
        valueEn: 'Any API & Workflow',
      },
      {
        icon: Globe,
        labelVi: 'Chuẩn SEO kỹ thuật',
        labelEn: 'Technical SEO',
        valueVi: 'Semantic & Schema',
        valueEn: 'Semantic & Schema',
      },
    ],
  },
  {
    id: 'slide-devops',
    indexLabel: '03 / 04',
    tagVi: 'Chuẩn mực DevOps · Hạ tầng Cloud Edge',
    tagEn: 'DevOps Standards · Global Edge Infrastructure',
    titleVi: 'Tốc độ mở trang dưới 1,5 giây, tường lửa bảo vệ & vận hành ổn định 99,9%.',
    titleEn: 'Sub-1.5s page speed, multi-layer security, and 99.9% uptime.',
    italicLeadVi: 'Khách bấm link từ Zalo hay Facebook là mở ngay lập tức.',
    italicLeadEn: 'Instant opening from every social ad, search result, or chat link.',
    bodyVi:
      'Áp dụng tư duy DevOps bài bản vào từng website doanh nghiệp: triển khai phân tán trên mạng máy chủ biên toàn cầu, tự động cấp chứng chỉ SSL, chống spam biểu mẫu và sao lưu dữ liệu định kỳ.',
    bodyEn:
      'We bring production DevOps rigor to business websites: global edge delivery, automated SSL encryption, anti-spam protection, and resilient backups ready for high-traffic campaigns.',
    image: IMG_STUDIO_HERO,
    imageAltVi: 'Màn hình trình diễn website tốc độ cao trong không gian studio hiện đại',
    imageAltEn: 'High-speed modern web application showcase in daylight design studio',
    specs: [
      {
        icon: Cpu,
        labelVi: 'Tốc độ phản hồi',
        labelEn: 'Load performance',
        valueVi: '< 1.5 giây',
        valueEn: '< 1.5 seconds',
      },
      {
        icon: Lock,
        labelVi: 'Bảo mật đa lớp',
        labelEn: 'Security layers',
        valueVi: 'SSL · CSP · Edge WAF',
        valueEn: 'SSL · CSP · Edge WAF',
      },
      {
        icon: RefreshCw,
        labelVi: 'Triển khai cập nhật',
        labelEn: 'Release pipeline',
        valueVi: 'Zero-Downtime CI/CD',
        valueEn: 'Zero-Downtime CI/CD',
      },
    ],
  },
  {
    id: 'slide-care',
    indexLabel: '04 / 04',
    tagVi: 'Trách nhiệm & Hậu mãi · Đồng hành dài lâu',
    tagEn: 'Accountability & Aftercare · Long-Term Partner',
    titleVi: 'Bàn giao là điểm khởi đầu cho sự đồng hành, bảo trì và nâng cấp bền vững.',
    titleEn: 'Launch is only the beginning — backed by responsive maintenance & care.',
    italicLeadVi: 'Làm có tâm, bàn giao rõ ràng, hỗ trợ nhanh khi khách cần.',
    italicLeadEn: 'High-accountability engineering support whenever your business grows.',
    bodyVi:
      'Chủ doanh nghiệp cần một đội kỹ thuật đủ uy tín để yên tâm tập trung kinh doanh. Chúng tôi duy trì lịch bảo dưỡng định kỳ, hỗ trợ kỹ thuật trực tiếp 1:1 và sẵn sàng nâng cấp thêm tính năng mới bất cứ khi nào bạn cần.',
    bodyEn:
      'Business owners deserve a dependable technical partner. We handle routine maintenance, provide rapid 1:1 support, and evolve your platform smoothly whenever your operations grow.',
    image: IMG_CARE_MAINTENANCE,
    imageAltVi: 'Chuyên gia kỹ thuật kiểm tra hiệu năng website trên máy tính bảng và laptop',
    imageAltEn: 'Technical specialist reviewing live mobile and desktop website performance',
    specs: [
      {
        icon: ServerCog,
        labelVi: 'Bảo dưỡng định kỳ',
        labelEn: 'Routine care',
        valueVi: 'Backup & Kiểm tra tốc độ',
        valueEn: 'Backups & Audits',
      },
      {
        icon: HeartHandshake,
        labelVi: 'Hỗ trợ kỹ thuật 1:1',
        labelEn: 'Direct support',
        valueVi: 'Trực tiếp đội xây dựng',
        valueEn: 'Direct with engineers',
      },
      {
        icon: Layers,
        labelVi: 'Khả năng mở rộng',
        labelEn: 'Future upgrades',
        valueVi: 'Thêm module linh hoạt',
        valueEn: 'Modular expansion',
      },
    ],
  },
];

interface ExpertArticle {
  id: string;
  categoryVi: string;
  categoryEn: string;
  readTimeVi: string;
  readTimeEn: string;
  titleVi: string;
  titleEn: string;
  excerptVi: string;
  excerptEn: string;
  image: string;
  imageAltVi: string;
  imageAltEn: string;
  leadQuoteVi: string;
  leadQuoteEn: string;
  sectionsVi: Array<{ heading: string; body: string }>;
  sectionsEn: Array<{ heading: string; body: string }>;
  checklistVi: string[];
  checklistEn: string[];
  recommendedNeed?: SolutionNeedId;
}

const EXPERT_ARTICLES: ExpertArticle[] = [
  {
    id: 'article-listening-beyond',
    categoryVi: 'Triết lý Sáng tạo',
    categoryEn: 'Design Philosophy',
    readTimeVi: '4 phút đọc',
    readTimeEn: '4 min read',
    titleVi: 'Lắng nghe & Thấu hiểu ý tưởng: Chìa khoá để build bất kỳ Webapp nào vượt ngoài mong đợi',
    titleEn: 'Deep listening & clarity: how we build any Webapp beyond client expectations',
    excerptVi:
      'Công nghệ đủ mạnh để lập trình mọi tính năng — điều tạo nên một sản phẩm thực sự xuất sắc chính là khả năng lắng nghe, giải mã đúng bài toán kinh doanh và sáng tạo thêm những điểm chạm tinh tế.',
    excerptEn:
      'Modern Fullstack engineering can build virtually any feature — what turns code into an extraordinary product is listening deeply and anticipating user delight.',
    image: IMG_LISTENING_CRAFT,
    imageAltVi: 'Chuyên gia thiết kế lắng nghe và trao đổi trực tiếp cùng khách hàng bên bản mẫu thực tế',
    imageAltEn: 'Lead web architect and business founder smiling over brand swatches and live tablet prototype',
    leadQuoteVi:
      'Khi bạn chia sẻ chính xác điều mình trăn trở, chúng tôi không chỉ làm đúng — mà luôn tìm cách hoàn thiện vượt mong đợi của bạn.',
    leadQuoteEn:
      'When we understand your exact vision, we do not merely check boxes — we craft details that delight you and your customers.',
    sectionsVi: [
      {
        heading: '1. Không ép ý tưởng của bạn vào một khuôn mẫu có sẵn',
        body: 'Mỗi doanh nghiệp có cách bán hàng, cách chốt đơn và nhóm khách hàng khác biệt. Thay vì hỏi "bạn chọn mẫu số mấy", chúng tôi bắt đầu bằng việc lắng nghe hành trình khách hàng thực tế của bạn để thiết kế luồng thao tác tự nhiên nhất.',
      },
      {
        heading: '2. Tích hợp mọi tính năng bạn cần — miễn là mang lại giá trị thực',
        body: 'Từ giỏ hàng chuyển khoản VietQR tự động, lịch hẹn chọn chuyên viên, cổng khách hàng theo dõi tiến độ cho tới đồng bộ dữ liệu sang Google Sheets/CRM nội bộ — đội ngũ Fullstack thiết kế trọn vẹn trong một kiến trúc thống nhất, mượt mà.',
      },
      {
        heading: '3. Chủ động đề xuất những chi tiết tinh tế vượt kỳ vọng',
        body: 'Khách hàng thường chỉ mô tả nhu cầu cốt lõi, còn chúng tôi chăm chút thêm độ mượt trên smartphone, nút chạm vừa tay, câu chữ rõ ràng và tốc độ mở trang tức thì để người dùng cảm nhận ngay sự chuyên nghiệp của thương hiệu.',
      },
    ],
    sectionsEn: [
      {
        heading: '1. Never forcing your vision into a rigid template',
        body: 'Every business sells and serves differently. Rather than squeezing your workflow into a generic theme, we listen closely to your customer journey and architect screens that feel natural.',
      },
      {
        heading: '2. Integrating any feature that moves the needle',
        body: 'Whether you need instant QR checkout, multi-specialist booking calendars, private client portals, or internal CRM syncs, our Fullstack architecture unites every moving part cleanly.',
      },
      {
        heading: '3. Elevating the details you did not even have to ask for',
        body: 'Beyond fulfilling the brief, we refine thumb-zone mobile ergonomics, typographic poise, and instant load responsiveness so your product feels unmistakably premium.',
      },
    ],
    checklistVi: [
      'Lắng nghe & phản hồi 1:1 trực tiếp với kiến trúc sư giải pháp',
      'Thiết kế sáng tạo độc bản, không sao chép rập khuôn',
      'Kiểm chứng trực tiếp bằng bản Demo sống sau 24–48 giờ (0đ)',
    ],
    checklistEn: [
      'Direct 1:1 discovery with the architect building your product',
      'Original visual craft tailored to your brand personality',
      'Validated via a clickable live Demo within 24–48 hours ($0)',
    ],
    recommendedNeed: 'new_custom_webapp',
  },
  {
    id: 'article-upgrade-vs-new',
    categoryVi: 'Kiến trúc Fullstack',
    categoryEn: 'Fullstack Strategy',
    readTimeVi: '5 phút đọc',
    readTimeEn: '5 min read',
    titleVi: 'Nâng cấp Website cũ hay Xây mới 100%? Lộ trình giữ trọn SEO & tăng tốc vượt trội',
    titleEn: 'Upgrade your legacy website or build 100% new? Keeping SEO while multiplying speed',
    excerptVi:
      'Phân tích dấu hiệu website cũ đang làm mất khách trên di động và cách tái thiết chuẩn DevOps giúp chuyển đổi êm mượt, không đứt gãy dữ liệu.',
    excerptEn:
      'Diagnosing when an older website silently loses mobile leads — and how to modernize cleanly with zero SEO drop or downtime.',
    image: IMG_UPGRADE_MODERN,
    imageAltVi: 'Website doanh nghiệp sau khi nâng cấp hiển thị sáng rõ trên laptop và điện thoại',
    imageAltEn: 'Refreshed modern website running crisply on laptop and smartphone',
    leadQuoteVi:
      'Nâng cấp đúng kỹ thuật giúp bạn vừa giữ nguyên tài sản SEO tích luỹ nhiều năm, vừa sở hữu tốc độ và diện mạo của thế hệ mới.',
    leadQuoteEn:
      'Smart modernization protects years of SEO equity while giving your brand next-generation speed and clarity.',
    sectionsVi: [
      {
        heading: '1. 4 dấu hiệu website cũ cần được nâng cấp ngay',
        body: 'Mở trên điện thoại phải phóng to mới đọc được chữ; mất hơn 4 giây để hiện nội dung khi khách bấm link từ Zalo/Facebook; giao diện tối mờ thiếu tin cậy; hoặc mỗi lần muốn thêm nút đặt lịch, khuyến mãi lại phải sửa rất khó khăn.',
      },
      {
        heading: '2. Kỹ thuật chuyển đổi không làm mất thứ hạng tìm kiếm',
        body: 'Trước khi nâng cấp, chúng tôi lập bản đồ toàn bộ đường dẫn cũ (URL mapping), thiết lập chuyển hướng chuẩn 301, giữ nguyên cấu trúc thẻ tiêu đề chủ lực và nâng tốc độ Core Web Vitals lên mức xanh — giúp Google đánh giá cao hơn ngay sau khi ra mắt.',
      },
      {
        heading: '3. Khi nào nên xây Webapp mới 100%?',
        body: 'Khi bạn mở rộng sang mô hình kinh doanh mới, cần quản trị đơn hàng/đặt lịch/khách hàng chuyên sâu hoặc muốn trải nghiệm tương tác đặc thù mà nền tảng cũ không đáp ứng nổi — xây mới 100% chuẩn Fullstack sẽ tiết kiệm chi phí bảo trì về lâu dài.',
      },
    ],
    sectionsEn: [
      {
        heading: '1. Four signs your legacy site is costing you customers',
        body: 'Pinch-to-zoom mobile layouts, 4+ second load times from social links, outdated aesthetics, and fragile admin panels that break whenever you add a new campaign.',
      },
      {
        heading: '2. Zero-loss SEO migration discipline',
        body: 'We audit every indexed URL, configure clean 301 mappings, preserve core semantic headings, and elevate Core Web Vitals so search rankings strengthen after relaunch.',
      },
      {
        heading: '3. When a 100% new Webapp pays off fastest',
        body: 'Whenever you are launching a fresh business model or need integrated bookings, portals, or custom operations, a clean Fullstack foundation avoids compounding legacy debt.',
      },
    ],
    checklistVi: [
      'Bảo toàn trọn vẹn URL SEO & dữ liệu khách hàng cũ',
      'Tốc độ tải mục tiêu dưới 1,5 giây trên mạng 4G di động',
      'Chuyển đổi lên tên miền chính thức không gây gián đoạn truy cập',
    ],
    checklistEn: [
      'Full SEO URL mapping and historical data preservation',
      'Target sub-1.5s mobile load performance on 4G',
      'Zero-downtime cutover to your production domain',
    ],
    recommendedNeed: 'upgrade_existing',
  },
  {
    id: 'article-ai-coding-workspace',
    categoryVi: 'Môi trường Tự thiết kế',
    categoryEn: 'AI-Coding Workspace',
    readTimeVi: '4 phút đọc',
    readTimeEn: '4 min read',
    titleVi: 'Tự thiết kế sản phẩm bằng ngôn ngữ tự nhiên trong Môi trường AI-Coding chuyên nghiệp',
    titleEn: 'Design and evolve your web app in natural language with a pro AI-Coding workspace',
    excerptVi:
      'Giải pháp dành cho chủ doanh nghiệp và đội ngũ sáng tạo muốn chủ động tùy biến giao diện, thêm tính năng mỗi ngày bằng tiếng Việt tự nhiên trên nền kiến trúc kỹ thuật chuẩn.',
    excerptEn:
      'Built for founders and creative teams who want to iterate layouts and launch new features directly in plain natural language atop clean engineering guardrails.',
    image: IMG_AI_CODING_STUDIO,
    imageAltVi: 'Chủ doanh nghiệp sử dụng ngôn ngữ tự nhiên trong môi trường AI-Coding chuyên nghiệp để dựng giao diện',
    imageAltEn: 'Entrepreneur using natural language in a split-screen professional AI-Coding studio',
    leadQuoteVi:
      'Bạn không cần học lập trình phức tạp — chỉ cần diễn đạt ý tưởng rõ ràng bằng ngôn ngữ tự nhiên trong một môi trường đã được kỹ sư thiết lập chuẩn mực.',
    leadQuoteEn:
      'You do not need to memorize syntax — express clear ideas in plain language inside an architecture engineered for safety.',
    sectionsVi: [
      {
        heading: '1. Vì sao tự làm từ con số 0 thường dễ rối, còn có môi trường chuẩn lại cực mượt?',
        body: 'Khi chưa có khung kiến trúc sạch, quy chuẩn bảo mật và cấu trúc dữ liệu bài bản, việc tự chỉnh sửa rất dễ gây lỗi vỡ giao diện hoặc hỏng luồng lưu dữ liệu. Chúng tôi xây dựng sẵn nền móng chuẩn Fullstack + DevOps và bộ quy tắc thiết kế để AI-Coding luôn hiểu đúng ngữ cảnh dự án của bạn.',
      },
      {
        heading: '2. Trải nghiệm sáng tạo bằng ngôn ngữ tự nhiên thấu hiểu ý tưởng',
        body: 'Bạn chỉ cần gõ yêu cầu tự nhiên như "Thêm mục bảng giá 3 gói mới cho chiến dịch tháng này" hay "Đổi tông màu chủ đạo theo bộ ảnh sản phẩm mới" — môi trường AI-Coding thực thi chính xác theo chuẩn giao diện sẵn có và hiển thị bản xem trước ngay lập tức.',
      },
      {
        heading: '3. Chủ động mỗi ngày, luôn có chuyên gia hậu thuẫn phía sau',
        body: 'Bạn làm chủ tốc độ sáng tạo hàng ngày, còn những phần chuyên sâu như bảo mật dữ liệu, kết nối cổng thanh toán, tối ưu hạ tầng Cloud và sao lưu định kỳ luôn có đội kỹ sư của chúng tôi kiểm định và đồng hành.',
      },
    ],
    sectionsEn: [
      {
        heading: '1. Why pre-engineered guardrails make AI-Coding effortless',
        body: 'Starting without clean architecture or security rules leads to fragile results. We pre-build your modular codebase, design tokens, and deployment pipeline so AI-Coding always understands your project context.',
      },
      {
        heading: '2. Natural language that truly understands your intent',
        body: 'Simply describe what you want in everyday language — new campaign sections, pricing adjustments, or workflow tweaks — and preview refined changes immediately.',
      },
      {
        heading: '3. Daily creative autonomy with senior engineering backup',
        body: 'Move at the speed of your own ideas every day while our Fullstack & DevOps specialists safeguard security, payments, cloud scaling, and backups.',
      },
    ],
    checklistVi: [
      'Thiết lập trọn bộ môi trường thiết kế & triển khai Cloud sẵn sàng',
      'Bộ quy chuẩn thiết kế & kiến trúc giúp AI-Coding thấu hiểu chính xác ý tưởng',
      'Kèm cặp chuyển giao trực tiếp 1:1 đến khi bạn tự tin sáng tạo chủ động',
    ],
    checklistEn: [
      'Turnkey design-and-deploy workspace configured for your brand',
      'Architectural & design guardrails for accurate natural-language edits',
      'Direct 1:1 onboarding plus ongoing senior engineering support',
    ],
    recommendedNeed: 'ai_coding_workspace',
  },
  {
    id: 'article-demo-zero-care',
    categoryVi: 'Cam kết & Hậu mãi',
    categoryEn: 'Guarantee & Care',
    readTimeVi: '4 phút đọc',
    readTimeEn: '4 min read',
    titleVi: '0đ đến khi có bản Demo sống & Chế độ bảo trì hậu mãi giúp doanh nghiệp an tâm 100%',
    titleEn: 'Why $0 until live Demo plus proactive DevOps care gives founders complete peace of mind',
    excerptVi:
      'Tìm hiểu cách quy trình trải nghiệm trước — chốt sau kết hợp bảo dưỡng định kỳ 24/7 giúp bạn tối ưu chi phí đầu tư và yên tâm vận hành lâu dài.',
    excerptEn:
      'How our test-first $0 Demo model and ongoing DevOps maintenance eliminate upfront risk and protect your digital asset for years.',
    image: IMG_MOBILE_UX_SPEC,
    imageAltVi: 'Điện thoại hiển thị website hiện đại cùng bảng màu và sổ đặc tả chi tiết',
    imageAltEn: 'Smartphone showing crisp business website beside color swatches and spec pad',
    leadQuoteVi:
      'Uy tín thật không nằm ở lời quảng cáo — mà nằm ở bản Demo bạn tự tay bấm thử và cách chúng tôi chăm sóc hệ thống sau ngày bàn giao.',
    leadQuoteEn:
      'Real credibility is proven twice: in the live Demo you test risk-free, and in how attentively we care for your platform after launch.',
    sectionsVi: [
      {
        heading: '1. Xoá bỏ hoàn toàn rào cản lo ngại khi bắt đầu dự án web',
        body: 'Chỉ với 2 phút điền biểu mẫu, bạn nhận bản Demo chạy thật trong 24–48 giờ mà không tốn bất kỳ khoản phí hay tiền cọc nào. Điều này buộc đội ngũ phải thực sự thấu hiểu và đầu tư chất lượng ngay từ bước đầu tiên.',
      },
      {
        heading: '2. Kiểm định chặt chẽ tốc độ, bảo mật và trải nghiệm smartphone',
        body: 'Mọi sản phẩm bàn giao đều đạt chuẩn tải nhanh, bảo mật HTTPS/SSL tự động, bảo vệ thông tin liên hệ khách hàng và hiển thị sắc nét trên mọi dòng điện thoại từ nhỏ gọn đến màn hình lớn.',
      },
      {
        heading: '3. Bảo trì, nâng cấp và đồng hành lâu dài với tinh thần trách nhiệm cao',
        body: 'Sao lưu định kỳ, giám sát ổn định 24/7 và kênh hỗ trợ trực tiếp 1:1 qua Zalo giúp bạn không bao giờ phải lo lắng mỗi khi website cần cập nhật hay mở rộng theo quy mô kinh doanh mới.',
      },
    ],
    sectionsEn: [
      {
        heading: '1. Zero friction and zero financial risk to begin',
        body: 'A 2-minute brief unlocks a live interactive Demo within 24–48 hours for $0 — aligning incentives so our craftsmanship earns your trust upfront.',
      },
      {
        heading: '2. Rigorous speed, security, and smartphone verification',
        body: 'Every release ships with automatic SSL, encrypted lead handling, fast loading, and crisp touch ergonomics across every mobile screen size.',
      },
      {
        heading: '3. Proactive maintenance, upgrades, and accountable 1:1 care',
        body: 'Scheduled backups, uptime checks, and direct engineering support ensure your website stays fast, secure, and ready to grow year after year.',
      },
    ],
    checklistVi: [
      '0đ hoàn toàn cho đến khi bạn hài lòng với bản Demo chạy thật',
      'Giám sát uptime, sao lưu định kỳ và bảo mật đa lớp chuẩn DevOps',
      'Hỗ trợ kỹ thuật 1:1 nhanh gọn và nâng cấp linh hoạt theo nhu cầu',
    ],
    checklistEn: [
      '$0 upfront until you test and approve your working Demo',
      'Proactive DevOps backups, uptime checks, and security hardening',
      'Direct 1:1 engineering care and flexible modular upgrades',
    ],
  },
];

export function AgencyExpertiseShowcase({
  onStartForm,
  onSelectSolutionNeed,
}: AgencyExpertiseShowcaseProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';

  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [openArticle, setOpenArticle] = useState<ExpertArticle | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const slideTouchStartXRef = useRef<number | null>(null);
  const slideTouchStartYRef = useRef<number | null>(null);

  const activeStage = WORKFLOW_STAGES[activeStageIdx];
  const activeSlide = AGENCY_SLIDES[activeSlideIdx];
  const ActiveStageIcon = activeStage.icon;

  useEffect(() => {
    if (!openArticle) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenArticle(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openArticle]);

  const markBroken = (key: string) => {
    setBrokenImages((prev) => ({ ...prev, [key]: true }));
  };

  const handlePrevSlide = () => {
    setActiveSlideIdx((prev) => (prev === 0 ? AGENCY_SLIDES.length - 1 : prev - 1));
  };

  const handleNextSlide = () => {
    setActiveSlideIdx((prev) => (prev === AGENCY_SLIDES.length - 1 ? 0 : prev + 1));
  };

  const handleSelectNeed = (needId?: SolutionNeedId) => {
    setOpenArticle(null);
    if (needId && onSelectSolutionNeed) {
      onSelectSolutionNeed(needId);
      return;
    }
    if (onStartForm) {
      onStartForm();
      return;
    }
    const el = document.getElementById('bieu-mau');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="no-print">
      {/* =====================================================================
          MODULE 0: BOUNDLESS CAPABILITY & 3 CORE CLIENT SOLUTIONS (#giai-phap)
         ===================================================================== */}
      <section
        id="giai-phap"
        aria-label={
          isEn
            ? '3 Core Web & Webapp Solutions'
            : 'Năng lực không giới hạn & 3 Giải pháp trọng tâm'
        }
        className="mx-auto mt-14 sm:mt-20 max-w-6xl px-3.5 sm:px-6 lg:px-8 scroll-mt-16 sm:scroll-mt-20"
      >
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-slate-200/80 pb-6">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-wide text-[#C8102E]">
              {isEn
                ? 'Boundless Fullstack Engineering · 3 Core Solutions'
                : 'Năng lực Thực thi Không giới hạn · 3 Nhu cầu Trọng tâm'}
            </p>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl lg:text-[2.15rem] leading-[1.18] text-balance">
              {isEn ? (
                <>
                  We can build{' '}
                  <span
                    className="font-semibold italic text-[#C8102E]"
                    style={{ fontFamily: 'var(--font-editorial)' }}
                  >
                    any Webapp & any feature
                  </span>{' '}
                  — starting from truly understanding your exact idea.
                </>
              ) : (
                <>
                  Build{' '}
                  <span
                    className="font-semibold italic text-[#C8102E]"
                    style={{ fontFamily: 'var(--font-editorial)' }}
                  >
                    Webapp nào cũng được, tính năng nào cũng được
                  </span>{' '}
                  — miễn là thấu hiểu chính xác điều bạn cần.
                </>
              )}
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-slate-600">
              {isEn
                ? 'Choose the exact path that matches your goal today. Click any solution to pre-fill your brief and receive a $0 live Demo within 24–48 hours.'
                : 'Dù bạn muốn nâng cấp website cũ, xây mới hoàn toàn một ý tưởng đột phá hay sở hữu môi trường tự thiết kế bằng ngôn ngữ tự nhiên — chọn đúng nhu cầu bên dưới để bắt đầu ngay.'}
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {CORE_SOLUTIONS.map((sol) => {
            const Icon = sol.icon;
            return (
              <article
                key={sol.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-colors hover:border-[#0B192C]/40"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                  {!brokenImages[sol.id] ? (() => {
                    const img = resolveOptimizedImage(sol.image);
                    return (
                      <img
                        src={img.src}
                        srcSet={img.srcSet}
                        sizes="(max-width: 1024px) 100vw, 33vw"
                        width={img.width}
                        height={img.height}
                        loading="lazy"
                        decoding="async"
                        alt={isEn ? sol.altEn : sol.altVi}
                        referrerPolicy="no-referrer"
                        onError={() => markBroken(sol.id)}
                        className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    );
                  })() : (
                    <div className="flex h-full w-full items-center justify-center bg-slate-100 p-6">
                      <Icon className="h-8 w-8 text-slate-400" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B192C]/75 via-[#0B192C]/25 to-transparent px-4 py-3 text-white">
                    <p className="font-mono text-[11px] font-semibold text-white/90 tabular-nums">
                      {sol.num} · {isEn ? sol.eyebrowEn : sol.eyebrowVi}
                    </p>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                  <div>
                    <div className="flex items-center gap-2 text-[#0B192C]">
                      <Icon className="h-4 w-4 shrink-0 text-[#C8102E]" aria-hidden="true" />
                      <h3 className="font-display text-base sm:text-lg font-extrabold leading-snug">
                        {isEn ? sol.titleEn : sol.titleVi}
                      </h3>
                    </div>

                    <p className="mt-2.5 text-xs sm:text-[13.5px] leading-relaxed text-slate-600">
                      {isEn ? sol.subtitleEn : sol.subtitleVi}
                    </p>

                    <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                      {(isEn ? sol.highlightsEn : sol.highlightsVi).map((pt) => (
                        <li
                          key={pt}
                          className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
                            aria-hidden="true"
                          />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 sm:mt-6 pt-2">
                    <button
                      type="button"
                      onClick={() => handleSelectNeed(sol.id)}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#0B192C] bg-white px-3.5 sm:px-4 py-2.5 text-center text-xs sm:text-sm font-semibold text-[#0B192C] transition-colors hover:bg-[#0B192C] hover:text-white active:scale-[0.99] sm:whitespace-nowrap"
                    >
                      <span>{isEn ? sol.ctaEn : sol.ctaVi}</span>
                      <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          MODULE 1: INTERACTIVE 6-STAGE FULLSTACK & DEVOPS WORKFLOW GRAPHIC
         ===================================================================== */}
      <section
        id="quy-trinh"
        aria-label={
          isEn
            ? '6-Stage Fullstack & DevOps Workflow Architecture'
            : 'Sơ đồ luồng tư duy làm việc Fullstack & DevOps 6 giai đoạn'
        }
        className="mx-auto mt-14 sm:mt-20 max-w-6xl px-3.5 sm:px-6 lg:px-8 scroll-mt-16 sm:scroll-mt-20"
      >
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-wide text-[#C8102E]">
            {isEn
              ? 'Fullstack & DevOps Architecture · 6-Stage Thinking'
              : 'Đồ hoạ Luồng Tư Duy Fullstack & DevOps · 6 Giai Đoạn Khép Kín'}
          </p>
          <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl lg:text-[2.15rem] leading-[1.18] text-balance">
            {isEn ? (
              <>
                From listening deeply to{' '}
                <span
                  className="font-semibold italic text-[#C8102E]"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  $0 live Demo, two-way build
                </span>
                , and lifelong care.
              </>
            ) : (
              <>
                Từ lắng nghe thấu hiểu đến{' '}
                <span
                  className="font-semibold italic text-[#C8102E]"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  bản Demo 0đ, tương tác 2 chiều
                </span>{' '}
                & hậu mãi trọn đời.
              </>
            )}
          </h2>
          <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-slate-600">
            {isEn
              ? 'Click any stage in the engineering flow below to inspect our exact deliverables, turnaround time, and zero-upfront-risk guarantee.'
              : 'Chọn từng mắt xích trong sơ đồ bên dưới để xem rõ cách chúng tôi tư duy kiến trúc, bàn giao đầu ra thực tế và cam kết trách nhiệm ở mỗi giai đoạn.'}
          </p>
        </div>

        {/* Interactive Graphic Flow Container */}
        <div className="mt-8 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-7 lg:p-8 shadow-sm">
          {/* Desktop Architectural SVG Flow Connector Rail */}
          <div className="hidden lg:block mb-3 px-4" aria-hidden="true">
            <svg viewBox="0 0 1000 54" className="w-full h-12 overflow-visible">
              <line
                x1="75"
                y1="28"
                x2="925"
                y2="28"
                stroke="#E2E8F0"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
              <line
                x1="75"
                y1="28"
                x2={75 + (activeStageIdx / 5) * 850}
                y2="28"
                stroke="#C8102E"
                strokeWidth="2.5"
              />
              <path
                d="M 245 24 Q 330 2 415 24"
                fill="none"
                stroke="#0B192C"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                opacity="0.55"
              />
              <text
                x="330"
                y="11"
                textAnchor="middle"
                fill="#0B192C"
                fontSize="10"
                fontWeight="600"
                fontFamily="var(--font-sans)"
              >
                {isEn ? '↔ Two-Way Iteration Loop' : '↔ Vòng lặp Tương tác 2 Chiều'}
              </text>

              <path
                d="M 755 24 Q 840 2 925 24"
                fill="none"
                stroke="#047857"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                opacity="0.65"
              />
              <text
                x="840"
                y="11"
                textAnchor="middle"
                fill="#047857"
                fontSize="10"
                fontWeight="600"
                fontFamily="var(--font-sans)"
              >
                {isEn ? '↻ Continuous DevOps Care' : '↻ Bảo trì · Nâng cấp · Hậu mãi'}
              </text>

              {[0, 1, 2, 3, 4, 5].map((i) => {
                const cx = 75 + i * 170;
                const isDone = i <= activeStageIdx;
                const isCurrent = i === activeStageIdx;
                return (
                  <g key={i}>
                    <circle
                      cx={cx}
                      cy="28"
                      r={isCurrent ? 7.5 : 5.5}
                      fill={isCurrent ? '#C8102E' : isDone ? '#0B192C' : '#FFFFFF'}
                      stroke={isDone ? (isCurrent ? '#C8102E' : '#0B192C') : '#CBD5E1'}
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* 6 Interactive Stage Nodes */}
          <div
            role="tablist"
            aria-label={isEn ? 'Project lifecycle stages' : 'Các giai đoạn thực hiện dự án'}
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6"
          >
            {WORKFLOW_STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isSelected = idx === activeStageIdx;
              const isZeroCostStage = idx === 0 || idx === 1;
              return (
                <button
                  key={stage.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveStageIdx(idx)}
                  className={`group flex min-h-[86px] flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                    isSelected
                      ? 'border-[#0B192C] bg-[#0B192C] text-white shadow-sm'
                      : 'border-slate-200/90 bg-[#F8FAFC] text-[#0B192C] hover:border-[#0B192C]/40 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        isSelected ? 'text-[#FCA5A5]' : 'text-[#C8102E]'
                      }`}
                    >
                      {stage.num}
                    </span>
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isSelected ? 'text-white' : 'text-slate-500 group-hover:text-[#0B192C]'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-2.5">
                    <p className="font-display text-xs font-bold leading-snug">
                      {isEn ? stage.shortTitleEn : stage.shortTitleVi}
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] truncate ${
                        isSelected
                          ? 'text-slate-300'
                          : isZeroCostStage
                            ? 'font-semibold text-[#C8102E]'
                            : 'text-slate-500'
                      }`}
                    >
                      {isZeroCostStage
                        ? isEn
                          ? '$0 · Free Demo'
                          : '0đ · Miễn phí'
                        : isEn
                          ? stage.disciplineEn
                          : stage.disciplineVi}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Stage Engineering Specification Inspector */}
          <div
            role="tabpanel"
            className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-200/90 pt-6 lg:grid-cols-12 lg:gap-8"
          >
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <ActiveStageIcon className="h-4 w-4 text-[#C8102E] shrink-0" aria-hidden="true" />
                <span className="font-mono font-semibold text-[#C8102E] tabular-nums">
                  {isEn ? `Stage ${activeStage.num} / 06` : `Giai đoạn ${activeStage.num} / 06`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-700">
                  {isEn ? activeStage.disciplineEn : activeStage.disciplineVi}
                </span>
              </div>

              <h3 className="mt-2 font-display text-lg sm:text-xl font-extrabold text-[#0B192C]">
                {isEn ? activeStage.titleEn : activeStage.titleVi}
              </h3>

              <p
                className="mt-1.5 text-sm italic text-slate-600"
                style={{ fontFamily: 'var(--font-editorial)' }}
              >
                “{isEn ? activeStage.mindsetEn : activeStage.mindsetVi}”
              </p>

              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {isEn ? activeStage.summaryEn : activeStage.summaryVi}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 pt-4 text-xs">
                <div>
                  <span className="text-slate-400">
                    {isEn ? 'Timeline: ' : 'Thời gian: '}
                  </span>
                  <strong className="font-semibold text-[#0B192C] tabular-nums">
                    {isEn ? activeStage.timingEn : activeStage.timingVi}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">
                    {isEn ? 'Cost commitment: ' : 'Cam kết chi phí: '}
                  </span>
                  <strong className="font-semibold text-[#C8102E] tabular-nums">
                    {isEn ? activeStage.costEn : activeStage.costVi}
                  </strong>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between border-t border-slate-200/80 pt-5 lg:col-span-5 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
              <div>
                <p className="text-xs font-bold text-[#0B192C]">
                  {isEn ? 'Concrete Client Deliverables' : 'Đầu ra bàn giao cụ thể cho bạn'}
                </p>
                <ul className="mt-3 space-y-2.5">
                  {(isEn ? activeStage.deliverablesEn : activeStage.deliverablesVi).map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed text-slate-700"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveStageIdx((prev) =>
                        prev === 0 ? WORKFLOW_STAGES.length - 1 : prev - 1
                      )
                    }
                    aria-label={isEn ? 'Previous stage' : 'Giai đoạn trước'}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-[#0B192C] active:bg-slate-100 hover:border-[#0B192C] transition-colors"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveStageIdx((prev) =>
                        prev === WORKFLOW_STAGES.length - 1 ? 0 : prev + 1
                      )
                    }
                    aria-label={isEn ? 'Next stage' : 'Giai đoạn tiếp theo'}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-[#0B192C] active:bg-slate-100 hover:border-[#0B192C] transition-colors"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectNeed()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-[#C8102E] hover:text-[#A50D26] underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  <span>{isEn ? 'Start at Stage 01 ($0)' : 'Bắt đầu ngay từ Bước 01 (0đ)'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          MODULE 2: INTERACTIVE EXPERT AGENCY SLIDE DECK (4 SLIDES)
         ===================================================================== */}
      <section
        id="chuyen-mon"
        aria-label={
          isEn
            ? 'Studio Capabilities & Service Commitment Slides'
            : 'Slide Chuyên Gia — Cam kết & Tiêu chuẩn Thiết kế Web'
        }
        className="mx-auto mt-14 sm:mt-20 max-w-6xl px-3.5 sm:px-6 lg:px-8 scroll-mt-16 sm:scroll-mt-20"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#C8102E]">
              {isEn
                ? 'Executive Service Deck · 4 Core Pillars'
                : 'Hồ sơ Năng lực Trực quan · 4 Trụ cột Chuyên môn'}
            </p>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl text-balance">
              {isEn ? (
                <>
                  Built like a{' '}
                  <span
                    className="font-semibold italic text-[#C8102E]"
                    style={{ fontFamily: 'var(--font-editorial)' }}
                  >
                    dedicated product team
                  </span>{' '}
                  — fast, accountable, and built to last.
                </>
              ) : (
                <>
                  Tiêu chuẩn thiết kế website của{' '}
                  <span
                    className="font-semibold italic text-[#C8102E]"
                    style={{ fontFamily: 'var(--font-editorial)' }}
                  >
                    chuyên gia Fullstack & DevOps
                  </span>
                  .
                </>
              )}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="mr-1 font-mono text-xs font-semibold text-slate-500 tabular-nums">
              {activeSlide.indexLabel}
            </span>
            <button
              type="button"
              onClick={handlePrevSlide}
              aria-label={isEn ? 'Previous slide' : 'Slide trước'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-[#0B192C] hover:border-[#0B192C] transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNextSlide}
              aria-label={isEn ? 'Next slide' : 'Slide tiếp theo'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-[#0B192C] hover:border-[#0B192C] transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={isEn ? 'Select capability slide' : 'Chọn slide chuyên môn'}
          className="no-scrollbar mt-5 flex snap-x snap-mandatory items-center gap-2 overflow-x-auto pb-1"
        >
          {AGENCY_SLIDES.map((s, idx) => {
            const active = idx === activeSlideIdx;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSlideIdx(idx)}
                className={`inline-flex min-h-[44px] sm:min-h-[40px] snap-start items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#0B192C] bg-[#0B192C] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-[#0B192C]'
                }`}
              >
                <span
                  className={`font-mono tabular-nums ${
                    active ? 'text-[#FCA5A5]' : 'text-[#C8102E]'
                  }`}
                >
                  0{idx + 1}
                </span>
                <span>
                  {idx === 0
                    ? isEn
                      ? '$0 Until Demo'
                      : '0đ đến khi có Demo'
                    : idx === 1
                      ? isEn
                        ? 'Fullstack Craft'
                        : 'Kiến trúc Fullstack'
                      : idx === 2
                        ? isEn
                          ? 'DevOps & Speed'
                          : 'Tốc độ & DevOps'
                        : isEn
                          ? 'Care & Aftersales'
                          : 'Bảo trì & Hậu mãi'}
                </span>
              </button>
            );
          })}
        </div>

        <div
          onTouchStart={(e) => {
            slideTouchStartXRef.current = e.touches[0]?.clientX ?? null;
            slideTouchStartYRef.current = e.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(e) => {
            const sx = slideTouchStartXRef.current;
            const sy = slideTouchStartYRef.current;
            const ex = e.changedTouches[0]?.clientX ?? null;
            const ey = e.changedTouches[0]?.clientY ?? null;
            slideTouchStartXRef.current = null;
            slideTouchStartYRef.current = null;
            if (sx === null || sy === null || ex === null || ey === null) return;
            const dx = sx - ex;
            const dy = Math.abs(sy - ey);
            if (Math.abs(dx) > 48 && Math.abs(dx) > dy * 1.25) {
              if (dx > 0) handleNextSlide();
              else handlePrevSlide();
            }
          }}
          className="mt-4 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm touch-pan-y"
        >
          <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
            <div className="relative aspect-[16/10] bg-slate-100 lg:col-span-7 lg:aspect-auto lg:min-h-[400px]">
              {!brokenImages[activeSlide.id] ? (() => {
                const img = resolveOptimizedImage(activeSlide.image);
                return (
                  <img
                    key={img.src}
                    src={img.src}
                    srcSet={img.srcSet}
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    width={img.width}
                    height={img.height}
                    loading="lazy"
                    decoding="async"
                    alt={isEn ? activeSlide.imageAltEn : activeSlide.imageAltVi}
                    referrerPolicy="no-referrer"
                    onError={() => markBroken(activeSlide.id)}
                    className="h-full w-full object-cover object-center transition-opacity duration-200"
                  />
                );
              })() : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 p-8 text-center">
                  <p className="font-display text-base font-bold text-[#0B192C]">
                    {isEn ? activeSlide.tagEn : activeSlide.tagVi}
                  </p>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B192C]/80 via-[#0B192C]/30 to-transparent px-5 py-4 text-white">
                <p
                  className="text-sm sm:text-base italic text-white"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  “{isEn ? activeSlide.italicLeadEn : activeSlide.italicLeadVi}”
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between p-5 sm:p-8 lg:col-span-5">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {isEn ? activeSlide.tagEn : activeSlide.tagVi}
                </p>
                <h3 className="mt-2 font-display text-xl font-extrabold leading-snug text-[#0B192C]">
                  {isEn ? activeSlide.titleEn : activeSlide.titleVi}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {isEn ? activeSlide.bodyEn : activeSlide.bodyVi}
                </p>
              </div>

              <div className="mt-6 space-y-3 border-t border-slate-200/80 pt-5">
                {activeSlide.specs.map((sp) => {
                  const SpecIcon = sp.icon;
                  return (
                    <div
                      key={sp.labelVi}
                      className="flex items-center justify-between gap-3 text-xs sm:text-[13px]"
                    >
                      <span className="inline-flex items-center gap-2 text-slate-600">
                        <SpecIcon className="h-4 w-4 shrink-0 text-[#C8102E]" aria-hidden="true" />
                        <span>{isEn ? sp.labelEn : sp.labelVi}</span>
                      </span>
                      <strong className="font-semibold text-[#0B192C] tabular-nums text-right">
                        {isEn ? sp.valueEn : sp.valueVi}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          MODULE 3: 4 EXPERT SPECIFICATIONS & EDITORIAL ARTICLES
         ===================================================================== */}
      <section
        aria-label={
          isEn
            ? 'Expert Web Design Articles & Specifications'
            : 'Bài viết & Đặc tả chuyên sâu về thiết kế Website'
        }
        className="mx-auto mt-14 sm:mt-20 max-w-6xl px-3.5 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-5">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#C8102E]">
              {isEn
                ? 'Listening · Craftsmanship · Technical Specifications'
                : 'Góc Chuyên Gia · Sáng tạo, Lắng nghe & Đặc tả Kỹ thuật'}
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl text-balance">
              {isEn
                ? 'How thoughtful listening turns every idea into software beyond expectation.'
                : 'Lắng nghe thấu hiểu để hoàn thành sản phẩm vượt ngoài mong đợi.'}
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            {isEn
              ? '4 editorial guides · Click to read full spec'
              : '4 chuyên đề thực chiến · Bấm để đọc đầy đủ'}
          </p>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2">
          {EXPERT_ARTICLES.map((article) => (
            <article
              key={article.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition-colors hover:border-[#0B192C]/35 sm:flex-row"
            >
              <div className="relative aspect-[4/3] sm:aspect-auto sm:w-44 md:w-48 lg:w-52 shrink-0 overflow-hidden bg-slate-100">
                {!brokenImages[article.id] ? (() => {
                  const img = resolveOptimizedImage(article.image);
                  return (
                    <img
                      src={img.src}
                      srcSet={img.srcSet}
                      sizes="(max-width: 640px) 100vw, 220px"
                      width={img.width}
                      height={img.height}
                      loading="lazy"
                      decoding="async"
                      alt={isEn ? article.imageAltEn : article.imageAltVi}
                      referrerPolicy="no-referrer"
                      onError={() => markBroken(article.id)}
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  );
                })() : (
                  <div className="flex h-full w-full items-center justify-center bg-slate-100 p-6 text-center">
                    <BookOpen className="h-7 w-7 text-slate-400" />
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <p className="text-xs text-slate-500">
                    <span className="font-semibold text-[#C8102E]">
                      {isEn ? article.categoryEn : article.categoryVi}
                    </span>
                    <span className="mx-1.5 text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span>{isEn ? article.readTimeEn : article.readTimeVi}</span>
                  </p>

                  <h3 className="mt-2 font-display text-[15px] sm:text-base font-bold leading-snug text-[#0B192C] group-hover:text-[#C8102E] transition-colors">
                    {isEn ? article.titleEn : article.titleVi}
                  </h3>

                  <p className="mt-2 text-xs sm:text-[13px] leading-relaxed text-slate-600 line-clamp-3">
                    {isEn ? article.excerptEn : article.excerptVi}
                  </p>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setOpenArticle(article)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-[#0B192C] hover:text-[#C8102E] transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
                    <span>{isEn ? 'Read full article' : 'Đọc bài viết chi tiết'}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* =====================================================================
          EXPERT ARTICLE FULL READER MODAL (BOTTOM SHEET ON MOBILE, CENTERED ON DESKTOP)
         ===================================================================== */}
      {openArticle && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B192C]/60 p-0 sm:items-center sm:p-6 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expert-article-modal-title"
          onClick={() => setOpenArticle(null)}
        >
          <div
            className="relative flex max-h-[92dvh] sm:max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Bottom Sheet Grab Handle */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
              <span className="h-1.5 w-10 rounded-full bg-slate-300" />
            </div>

            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-7 sm:py-4">
              <p className="text-xs text-slate-500 truncate">
                <span className="font-semibold text-[#C8102E]">
                  {isEn ? openArticle.categoryEn : openArticle.categoryVi}
                </span>
                <span className="mx-1.5 text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span>{isEn ? openArticle.readTimeEn : openArticle.readTimeVi}</span>
              </p>

              <button
                type="button"
                onClick={() => setOpenArticle(null)}
                aria-label={isEn ? 'Close article' : 'Đóng bài viết'}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 active:bg-slate-100 hover:border-[#0B192C] hover:text-[#0B192C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto overscroll-contain px-4 py-5 sm:px-8 sm:py-6 space-y-5 sm:space-y-6">
              <div>
                <h3
                  id="expert-article-modal-title"
                  className="font-display text-lg sm:text-2xl font-extrabold leading-snug text-[#0B192C]"
                >
                  {isEn ? openArticle.titleEn : openArticle.titleVi}
                </h3>
                <p
                  className="mt-2.5 sm:mt-3 text-sm sm:text-base italic leading-relaxed text-[#0B192C]/85"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  “{isEn ? openArticle.leadQuoteEn : openArticle.leadQuoteVi}”
                </p>
              </div>

              <div className="aspect-[16/9] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                {(() => {
                  const img = resolveOptimizedImage(openArticle.image);
                  return (
                    <img
                      src={img.src}
                      srcSet={img.srcSet}
                      sizes="(max-width: 768px) 100vw, 640px"
                      width={img.width}
                      height={img.height}
                      loading="lazy"
                      decoding="async"
                      alt={isEn ? openArticle.imageAltEn : openArticle.imageAltVi}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  );
                })()}
              </div>

              <div className="space-y-4 sm:space-y-5">
                {(isEn ? openArticle.sectionsEn : openArticle.sectionsVi).map((sec) => (
                  <div key={sec.heading}>
                    <h4 className="font-display text-[15px] sm:text-base font-bold text-[#0B192C]">
                      {sec.heading}
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{sec.body}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5">
                <p className="text-xs font-bold text-[#0B192C]">
                  {isEn
                    ? 'Studio Standard Checklist'
                    : 'Tiêu chuẩn áp dụng trực tiếp cho dự án của bạn'}
                </p>
                <ul className="mt-3 space-y-2">
                  {(isEn ? openArticle.checklistEn : openArticle.checklistVi).map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pb-safe flex flex-col-reverse gap-2.5 border-t border-slate-200 bg-[#F8FAFC] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-4">
              <button
                type="button"
                onClick={() => setOpenArticle(null)}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
              >
                {isEn ? 'Close' : 'Đóng lại'}
              </button>

              <button
                type="button"
                onClick={() => handleSelectNeed(openArticle.recommendedNeed)}
                className="inline-flex min-h-[48px] sm:min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#A50D26]"
              >
                <span>
                  {isEn ? 'Start With This Solution ($0 Demo)' : 'Chia sẻ ý tưởng & Nhận Demo 0đ'}
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
