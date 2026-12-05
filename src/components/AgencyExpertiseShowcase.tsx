import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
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
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

const IMG_DEMO_ZERO_RISK = '/src/assets/images/agency_slide_demo_zero_risk_1796447346467.jpg';
const IMG_FULLSTACK_DEVOPS = '/src/assets/images/agency_slide_fullstack_devops_1796447348201.jpg';
const IMG_CARE_MAINTENANCE = '/src/assets/images/agency_slide_care_maintenance_1796447349469.jpg';
const IMG_MOBILE_UX_SPEC = '/src/assets/images/article_mobile_ux_spec_1796447349646.jpg';
const IMG_STUDIO_HERO = '/src/assets/images/hero_bright_studio_1796446308611.jpg';
const IMG_PROCESS_DESK = '/src/assets/images/process_workshop_desk_1795335952586.jpg';

interface AgencyExpertiseShowcaseProps {
  onStartForm?: () => void;
}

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
    disciplineVi: 'Tiếp nhận & Phân tích Fullstack',
    disciplineEn: 'Fullstack Discovery',
    shortTitleVi: 'Tiếp nhận',
    shortTitleEn: 'Intake',
    titleVi: 'Tiếp nhận yêu cầu & Thiết kế luồng giải pháp',
    titleEn: 'Requirement Intake & Solution Blueprint',
    timingVi: 'Trong ngày (2–4 giờ)',
    timingEn: 'Same day (2–4h)',
    costVi: '0đ — Hoàn toàn miễn phí',
    costEn: '$0 — Completely free',
    mindsetVi: 'Tư duy kiến trúc trước khi vẽ giao diện',
    mindsetEn: 'Architecture-first product thinking',
    summaryVi:
      'Ngay khi tiếp nhận phiếu 2 phút của bạn, kỹ sư chuyên trách phân tích mô hình kinh doanh, phác thảo hành trình khách hàng (Userflow) và luồng lưu trữ dữ liệu (Dataflow) tối ưu chuyển đổi.',
    summaryEn:
      'Immediately after your 2-minute brief, our lead engineer maps your business model, customer Userflow, and clean Dataflow architecture for conversion.',
    deliverablesVi: [
      'Cấu trúc cây thư mục trang (Sitemap) rõ ràng theo mục tiêu bán hàng/thương hiệu',
      'Đề xuất bộ tính năng thực dụng, bỏ bớt chi tiết rườm rà gây nặng web',
      'Chốt tông màu nhận diện và bố cục ưu tiên hiển thị trên smartphone',
    ],
    deliverablesEn: [
      'Conversion-focused sitemap tailored to your business model',
      'Practical feature scope without bloated, slow plugins',
      'Brand color palette and smartphone-first layout direction',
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
    titleVi: 'Bàn giao bản Demo chạy thật trong 24–48 giờ',
    titleEn: 'Tappable Interactive Demo in 24–48 Hours',
    timingVi: '24 – 48 giờ làm việc',
    timingEn: '24 – 48 hours',
    costVi: '0đ đến khi xem bản Demo',
    costEn: '$0 until Demo review',
    mindsetVi: 'Trải nghiệm thật thay cho lời hứa trên giấy',
    mindsetEn: 'Real interaction over static slide decks',
    summaryVi:
      'Bạn nhận đường link Demo trực tiếp qua Zalo để tự tay bấm lướt trên điện thoại và máy tính. Không đặt cọc, không áp lực — chỉ khi hài lòng với chất lượng thực tế mới quyết định triển khai.',
    summaryEn:
      'Receive a live preview URL via Zalo to tap through on your own phone and desktop. Zero deposit, zero obligation — move forward only when genuinely satisfied.',
    deliverablesVi: [
      'Link bản Demo trực tuyến chạy mượt trên iOS, Android và trình duyệt máy tính',
      'Hiển thị đúng tên thương hiệu, màu sắc và nội dung mô phỏng sát ngành nghề',
      'Báo giá minh bạch một lần, cam kết không phát sinh chi phí ẩn',
    ],
    deliverablesEn: [
      'Live responsive Demo tested on iOS, Android, and desktop browsers',
      'Styled with your actual brand name, palette, and industry structure',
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
    titleVi: 'Tương tác 2 chiều & Tinh chỉnh sát ý khách hàng',
    titleEn: 'Two-Way Interactive Refinement & Build',
    timingVi: 'Cập nhật liên tục từng phiên',
    timingEn: 'Continuous live iterations',
    costVi: 'Theo phạm vi đã thống nhất',
    costEn: 'Per agreed milestone',
    mindsetVi: 'Đồng kiến tạo — phản hồi nhanh, không đứt gãy thông tin',
    mindsetEn: 'Collaborative sprints with instant visual feedback',
    summaryVi:
      'Thay vì làm kín rồi giao bất ngờ, khách hàng đồng hành trực tiếp cùng đội ngũ: góp ý từng nút bấm, bố cục, nội dung qua Zalo hoặc link duyệt mẫu, thấy bản cập nhật mới ngay trong ngày.',
    summaryEn:
      'No black-box surprises. You collaborate directly with the engineering lead, reviewing every visual and functional tweak on live staging links with rapid turnaround.',
    deliverablesVi: [
      'Môi trường thử nghiệm (Staging) cập nhật liên tục theo từng đợt góp ý',
      'Xây dựng đầy đủ Backend dữ liệu, giỏ hàng, form liên hệ & trang quản trị dễ dùng',
      'Kiểm thử chéo trên nhiều kích cỡ màn hình điện thoại, máy tính bảng và laptop',
    ],
    deliverablesEn: [
      'Live staging environment reflecting every feedback cycle quickly',
      'Complete Backend data wiring, forms, commerce, and intuitive admin controls',
      'Cross-device QA across compact smartphones, tablets, and desktop screens',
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
    mindsetVi: 'Tốc độ tải nhanh là lợi thế kinh doanh trực tiếp',
    mindsetEn: 'Speed and security as commercial advantages',
    summaryVi:
      'Trước khi chính thức vận hành, hệ thống đi qua quy trình kiểm định kỹ thuật toàn diện: nén ảnh tối ưu, điểm tốc độ cao, cấu hình SSL/HTTPS tự động, tường lửa biên và chuẩn hoá SEO On-page.',
    summaryEn:
      'Before going live, every site completes our full engineering audit: image optimization, sub-1.5s load tuning, automatic SSL/HTTPS, edge firewall headers, and technical SEO.',
    deliverablesVi: [
      'Gắn tên miền chính chủ, chứng chỉ bảo mật SSL và cấu hình DNS chuẩn xác',
      'Tối ưu Core Web Vitals, thẻ chia sẻ Zalo/Facebook (OpenGraph) và Sitemap Google',
      'Bàn giao tài khoản quản trị & video/tài liệu hướng dẫn tự cập nhật nội dung',
    ],
    deliverablesEn: [
      'Official custom domain binding, SSL certificate, and clean DNS routing',
      'Core Web Vitals tuning, OpenGraph social preview cards, and Google Sitemap',
      'Full admin handover with clear self-management documentation',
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
    mindsetVi: 'Triển khai CI/CD chuẩn mực — nâng cấp không làm sập web',
    mindsetEn: 'Zero-downtime CI/CD delivery and resilient backups',
    summaryVi:
      'Website không bị "bỏ mặc" sau khi bàn giao. Hệ thống vận hành theo quy chuẩn DevOps hiện đại: sao lưu dữ liệu định kỳ, vá lỗi bảo mật sớm và dễ dàng mở rộng tính năng mới theo đà tăng trưởng.',
    summaryEn:
      'Your site is never abandoned after launch. Modern DevOps practices deliver scheduled backups, proactive security updates, and seamless zero-downtime feature expansion.',
    deliverablesVi: [
      'Sao lưu dữ liệu định kỳ & cơ chế khôi phục nhanh khi cần thiết',
      'Quy trình triển khai tự động (CI/CD) giúp cập nhật tính năng mượt, không gián đoạn khách truy cập',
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
      'Bạn làm việc trực tiếp với người hiểu rõ kiến trúc website của mình — không phải qua tổng đài vòng vo. Khi cần thêm chiến dịch khuyến mãi, tối ưu chuyển đổi hay mở rộng quy mô, đội ngũ luôn sẵn sàng.',
    summaryEn:
      'Speak directly with the engineers who built your architecture — no ticket queues or hand-offs. Whenever you launch a new campaign or expand product lines, we move with you.',
    deliverablesVi: [
      'Hỗ trợ xử lý sự cố kỹ thuật nhanh gọn, trách nhiệm đến cùng',
      'Tư vấn miễn phí phương án mở rộng tính năng mới khi doanh thu tăng trưởng',
      'Chính sách ưu đãi đặc biệt cho khách hàng cũ khi nâng cấp phiên bản hoặc làm dự án tiếp theo',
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
      'Phần lớn chủ doanh nghiệp e ngại đặt cọc làm web nhưng nhận về giao diện không đúng ý. Quy trình tại ytuongkh.duyvo.win đảo ngược rủi ro đó: chúng tôi dựng bản Demo sống trong 24–48 giờ để bạn trải nghiệm trước trên điện thoại, ưng ý mới triển khai.',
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
    tagVi: 'Tư duy Fullstack · Thiết kế đi đôi kỹ thuật',
    tagEn: 'Fullstack Thinking · Design Meets Engineering',
    titleVi: 'Đẹp tinh tế ở mặt tiền, mạch lạc và vững chắc ở tầng dữ liệu.',
    titleEn: 'Refined craft on the surface, rock-solid engineering underneath.',
    italicLeadVi: 'Thiết kế để bán hàng và vận hành mượt suốt nhiều năm.',
    italicLeadEn: 'Engineered for both visual distinction and daily business speed.',
    bodyVi:
      'Không dùng theme lắp ghép nặng nề dễ lỗi vặt. Mỗi website được kiến trúc đồng bộ từ giao diện chuẩn tỷ lệ, bố cục tối ưu cho ngón cái trên smartphone, đến hệ cơ sở dữ liệu sạch sẽ giúp quản trị đơn hàng, bài viết và khách hàng cực kỳ nhẹ nhàng.',
    bodyEn:
      'Zero bloated themes or fragile templates. Every project is architected end-to-end — pairing crisp responsive typography with structured databases and effortless content management.',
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
        labelVi: 'Luồng dữ liệu chuẩn',
        labelEn: 'Data Architecture',
        valueVi: 'Đồng bộ & Bảo mật',
        valueEn: 'Clean & Encrypted',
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
      'Chúng tôi áp dụng tư duy DevOps bài bản vào từng website doanh nghiệp: triển khai phân tán trên mạng lưới máy chủ biên toàn cầu, tự động cấp chứng chỉ SSL, chống spam biểu mẫu và sao lưu dữ liệu định kỳ để website luôn vững vàng khi chạy quảng cáo lớn.',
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
      'Chủ doanh nghiệp cần một đội kỹ thuật đủ uy tín để yên tâm tập trung kinh doanh. Chúng tôi duy trì lịch bảo dưỡng định kỳ, hỗ trợ kỹ thuật trực tiếp 1:1 và sẵn sàng nâng cấp thêm tính năng mới nhanh gọn bất cứ khi nào mô hình của bạn mở rộng.',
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
}

const EXPERT_ARTICLES: ExpertArticle[] = [
  {
    id: 'article-demo-first',
    categoryVi: 'Đặc tả Quy trình',
    categoryEn: 'Process Specification',
    readTimeVi: '4 phút đọc',
    readTimeEn: '4 min read',
    titleVi: 'Vì sao chủ doanh nghiệp nên bấm thử bản Demo thật trước khi đặt cọc làm web?',
    titleEn: 'Why testing a working Demo before paying a deposit saves months of rework',
    excerptVi:
      'So sánh sự khác biệt giữa việc xem bản vẽ tĩnh trên giấy với trải nghiệm một bản Demo chạy thực tế ngay trên smartphone trong 24–48 giờ.',
    excerptEn:
      'Comparing static wireframe proposals against tapping through a real responsive Demo on your own phone within 48 hours.',
    image: IMG_MOBILE_UX_SPEC,
    imageAltVi: 'Điện thoại hiển thị website hiện đại bên cạnh bảng màu và sổ phác thảo bố cục',
    imageAltEn: 'Smartphone showing crisp business website beside color swatches and sketchpad',
    leadQuoteVi:
      'Một bản Demo chạy thật trong 48 giờ nói rõ chất lượng tay nghề hơn mọi bản báo giá dài 20 trang.',
    leadQuoteEn:
      'A working 48-hour Demo reveals true craftsmanship better than any 20-page proposal.',
    sectionsVi: [
      {
        heading: '1. Loại bỏ rủi ro "làm xong mới thấy không hợp gu"',
        body: 'Nhiều dự án website kéo dài hàng tháng vì khách hàng chỉ xem bản mô tả chữ hoặc ảnh tĩnh, đến khi lập trình xong mới phát hiện bố cục trên điện thoại khó bấm hoặc màu sắc chưa đúng khí chất thương hiệu. Khi xem bản Demo tương tác từ đầu với chi phí 0đ, cả hai bên nhìn chung một sản phẩm sống ngay trong 2 ngày đầu.',
      },
      {
        heading: '2. Kiểm chứng ngay trải nghiệm khách hàng trên điện thoại',
        body: 'Hơn 78% khách hàng tại Việt Nam mở link website từ Zalo, Facebook hoặc Google trên smartphone. Bản Demo chạy thật cho phép bạn tự kiểm tra cỡ chữ, nút gọi điện, tốc độ vuốt và cảm giác tin cậy ngay trong tay trước khi quyết định đầu tư.',
      },
      {
        heading: '3. Báo giá minh bạch, khóa phạm vi chuẩn xác',
        body: 'Từ bản Demo đã bấm thử, danh sách tính năng cần phát triển trở nên cực kỳ rõ ràng. Nhờ đó thời gian hoàn thiện nhanh gọn hơn và hoàn toàn không xảy ra tình trạng phát sinh chi phí mập mờ giữa chừng.',
      },
    ],
    sectionsEn: [
      {
        heading: '1. Eliminate the mismatch between proposal and reality',
        body: 'Traditional web projects stall when clients sign off on text specs only to discover weeks later that mobile navigation feels cramped. Starting with a $0 live Demo aligns taste, layout, and user flow within the first 48 hours.',
      },
      {
        heading: '2. Validate real smartphone ergonomics immediately',
        body: 'Over 78% of inbound clicks arrive on mobile devices from chat apps and search. Testing a live URL lets you verify tap targets, typography legibility, and conversion buttons in your own hand.',
      },
      {
        heading: '3. Lock scope and pricing with total clarity',
        body: 'Once the interactive Demo feels right, technical deliverables and timelines are unambiguous — keeping build speed fast and eliminating unexpected mid-project cost creep.',
      },
    ],
    checklistVi: [
      '0đ chi phí tư vấn và dựng bản Demo tương tác ban đầu',
      'Kiểm tra thực tế trên cả điện thoại iOS/Android và máy tính',
      'Thống nhất chi phí trọn gói minh bạch trước khi ký triển khai',
    ],
    checklistEn: [
      '$0 upfront cost for initial consultation and interactive Demo',
      'Hands-on check across iOS, Android, and desktop browsers',
      'Clear fixed scope approved before full engineering begins',
    ],
  },
  {
    id: 'article-fullstack-devops',
    categoryVi: 'Kiến trúc Kỹ thuật',
    categoryEn: 'Engineering Spec',
    readTimeVi: '5 phút đọc',
    readTimeEn: '5 min read',
    titleVi: 'Tiêu chuẩn Fullstack & DevOps giúp website tải dưới 1,5 giây và giữ chân khách hàng',
    titleEn: 'Fullstack & DevOps standards for sub-1.5s load speed and enterprise security',
    excerptVi:
      'Giải mã 4 yếu tố kỹ thuật cốt lõi tạo nên một website nhẹ, bền, chuẩn SEO và không bị quá tải khi doanh nghiệp chạy chiến dịch quảng cáo.',
    excerptEn:
      'Four foundational engineering disciplines behind websites that load instantly, rank cleanly, and stay online under ad spikes.',
    image: IMG_FULLSTACK_DEVOPS,
    imageAltVi: 'Màn hình làm việc Fullstack hiển thị cấu trúc giao diện và kiến trúc hệ thống',
    imageAltEn: 'Fullstack workstation displaying modular interface grids and architecture',
    leadQuoteVi:
      'Mỗi giây chậm trễ trên di động có thể làm rơi rớt 20% khách hàng tiềm năng đang có nhu cầu mua ngay.',
    leadQuoteEn:
      'Every extra second of mobile load time costs measurable conversions from ready-to-buy visitors.',
    sectionsVi: [
      {
        heading: '1. Tách lớp sạch giữa giao diện, API và dữ liệu',
        body: 'Áp dụng kiến trúc Fullstack hiện đại giúp mã nguồn gọn nhẹ, tải trước những thành phần quan trọng nhất trên màn hình đầu tiên và chỉ nạp các phân hệ phụ khi người dùng thực sự cần đến.',
      },
      {
        heading: '2. Hạ tầng Cloud Edge phân tán & Tối ưu hình ảnh',
        body: 'Thay vì phụ thuộc vào một máy chủ cũ dễ nghẽn cổ chai, tài nguyên tĩnh và hình ảnh được phân phối qua mạng biên (Edge CDN) gần người dùng nhất, giúp khách mở link từ mọi vùng miền đều đạt tốc độ phản hồi tức thì.',
      },
      {
        heading: '3. Bảo mật chủ động ngay từ tầng biên',
        body: 'Tích hợp sẵn chứng chỉ SSL/HTTPS, bộ tiêu đề bảo mật trình duyệt (CSP, HSTS), cơ chế chống spam biểu mẫu và mã hoá dữ liệu liên hệ khách hàng theo chuẩn công nghiệp.',
      },
    ],
    sectionsEn: [
      {
        heading: '1. Clean separation of UI, API, and storage layers',
        body: 'Modern modular Fullstack architecture keeps initial payloads lean, prioritizing above-the-fold clarity while lazy-loading secondary panels only on demand.',
      },
      {
        heading: '2. Global Edge CDN & disciplined media optimization',
        body: 'Rather than relying on a single slow shared server, assets and pages are served from edge nodes closest to your visitors for consistent instant loading.',
      },
      {
        heading: '3. Defense-in-depth security by default',
        body: 'Automatic HTTPS/SSL, strict browser security headers (CSP, HSTS), server-verified anti-spam checks, and encrypted customer contact records protect your brand reputation.',
      },
    ],
    checklistVi: [
      'Tốc độ mở trang mục tiêu dưới 1,5 giây trên kết nối 4G di động',
      'Cấu trúc HTML ngữ nghĩa, Meta & OpenGraph chuẩn Google và Zalo',
      'Kiến trúc sạch giúp dễ bảo trì và nâng cấp tính năng về sau',
    ],
    checklistEn: [
      'Target load time under 1.5 seconds on standard 4G mobile networks',
      'Semantic HTML, structured metadata, and clean social share previews',
      'Maintainable TypeScript codebase engineered for future growth',
    ],
  },
  {
    id: 'article-care-aftermarket',
    categoryVi: 'Vận hành & Hậu mãi',
    categoryEn: 'Operations & Care',
    readTimeVi: '4 phút đọc',
    readTimeEn: '4 min read',
    titleVi: 'Bảo trì, nâng cấp & Hậu mãi: Giữ website sinh lời bền vững sau 3–5 năm vận hành',
    titleEn: 'Maintenance, upgrades & aftercare: keeping your website profitable for years',
    excerptVi:
      'Một website tốt không kết thúc ở ngày khai trương. Tìm hiểu quy trình bảo dưỡng, sao lưu và mở rộng linh hoạt giúp doanh nghiệp an tâm tuyệt đối.',
    excerptEn:
      'A high-performing website does not end on launch day. Discover how routine DevOps care and modular upgrades protect your investment.',
    image: IMG_PROCESS_DESK,
    imageAltVi: 'Bàn làm việc hoạch định lộ trình phát triển và bảo trì website chuyên nghiệp',
    imageAltEn: 'Studio planning desk with brand materials and website lifecycle roadmap',
    leadQuoteVi:
      'Uy tín của một đơn vị làm web thể hiện rõ nhất sau 6 tháng và 2 năm kể từ ngày bàn giao.',
    leadQuoteEn:
      'The true measure of a web studio shows 6 months and 2 years after launch day.',
    sectionsVi: [
      {
        heading: '1. Bảo dưỡng định kỳ để phòng lỗi trước khi khách gặp phải',
        body: 'Chúng tôi kiểm tra định kỳ tốc độ tải, tính khả dụng của biểu mẫu đặt hàng, hạn sử dụng tên miền/SSL và tạo bản sao lưu an toàn. Mọi cập nhật nhỏ đều được kiểm thử trước khi áp dụng lên bản chính thức.',
      },
      {
        heading: '2. Nâng cấp theo từng nấc tăng trưởng của doanh nghiệp',
        body: 'Bạn có thể khởi đầu gọn nhẹ với một trang giới thiệu dịch vụ hoặc Landing Page chạy quảng cáo, sau đó nâng cấp dần thêm giỏ hàng, thanh toán QR, đặt lịch hẹn hay cổng khách hàng mà không phải đập đi làm lại từ đầu.',
      },
      {
        heading: '3. Hỗ trợ trực tiếp 1:1 với tinh thần trách nhiệm cao',
        body: 'Khi bạn cần cập nhật chương trình ưu đãi gấp hoặc gặp thắc mắc vận hành, đội ngũ kỹ thuật phản hồi trực tiếp qua Zalo, xử lý gọn gàng và minh bạch mọi thao tác.',
      },
    ],
    sectionsEn: [
      {
        heading: '1. Preventive maintenance before issues reach customers',
        body: 'Routine checks verify form delivery, load speed, domain/SSL expirations, and automated backups — ensuring every update is verified before hitting production.',
      },
      {
        heading: '2. Grow incrementally without rebuilding from scratch',
        body: 'Start lean with a crisp service website or campaign page, then add e-commerce checkout, appointment booking, or a client portal cleanly as demand scales.',
      },
      {
        heading: '3. Accountable 1:1 engineering support',
        body: 'Whenever you need seasonal campaign updates or technical guidance, reach your engineer directly without bureaucratic delays.',
      },
    ],
    checklistVi: [
      'Sao lưu dữ liệu định kỳ & theo dõi trạng thái vận hành liên tục',
      'Nâng cấp module mới không gián đoạn khách đang truy cập',
      'Bàn giao trọn quyền tên miền, mã nguồn sạch và đồng hành 1:1 lâu dài',
    ],
    checklistEn: [
      'Scheduled backups and continuous uptime monitoring',
      'Zero-downtime modular upgrades as your needs evolve',
      'Full domain ownership and accountable long-term support',
    ],
  },
];

export function AgencyExpertiseShowcase({ onStartForm }: AgencyExpertiseShowcaseProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';

  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [openArticle, setOpenArticle] = useState<ExpertArticle | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const activeStage = WORKFLOW_STAGES[activeStageIdx];
  const activeSlide = AGENCY_SLIDES[activeSlideIdx];
  const ActiveStageIcon = activeStage.icon;

  useEffect(() => {
    if (!openArticle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenArticle(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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

  const handleCtaJump = () => {
    setOpenArticle(null);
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
          MODULE 1: INTERACTIVE 6-STAGE FULLSTACK & DEVOPS WORKFLOW GRAPHIC
         ===================================================================== */}
      <section
        id="quy-trinh"
        aria-label={
          isEn
            ? '6-Stage Fullstack & DevOps Workflow Architecture'
            : 'Sơ đồ luồng tư duy làm việc Fullstack & DevOps 6 giai đoạn'
        }
        className="mx-auto mt-20 max-w-6xl px-4 sm:px-6 lg:px-8 scroll-mt-20"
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
                From first brief to{' '}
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
                Từ tiếp nhận ý tưởng đến{' '}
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
              {/* Primary horizontal backbone */}
              <line
                x1="75"
                y1="28"
                x2="925"
                y2="28"
                stroke="#E2E8F0"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
              {/* Active progress line */}
              <line
                x1="75"
                y1="28"
                x2={75 + (activeStageIdx / 5) * 850}
                y2="28"
                stroke="#C8102E"
                strokeWidth="2.5"
              />
              {/* Two-way interactive loop arc between Stage 02 (Demo) <-> Stage 03 (2-Way Build) */}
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

              {/* Continuous DevOps Care Loop between Stage 05 <-> Stage 06 */}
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

              {/* 6 Node anchors */}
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
                    <li key={item} className="flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed text-slate-700">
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
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-[#0B192C] hover:border-[#0B192C] transition-colors"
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
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-[#0B192C] hover:border-[#0B192C] transition-colors"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCtaJump}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-bold text-[#C8102E] hover:text-[#A50D26] underline underline-offset-4 whitespace-nowrap shrink-0"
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
        className="mx-auto mt-20 max-w-6xl px-4 sm:px-6 lg:px-8 scroll-mt-20"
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

          {/* Slide Navigation Controls */}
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

        {/* Slide Selector Strip */}
        <div
          role="tablist"
          aria-label={isEn ? 'Select capability slide' : 'Chọn slide chuyên môn'}
          className="no-scrollbar mt-5 flex items-center gap-2 overflow-x-auto pb-1"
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
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#0B192C] bg-[#0B192C] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-[#0B192C]'
                }`}
              >
                <span className={`font-mono tabular-nums ${active ? 'text-[#FCA5A5]' : 'text-[#C8102E]'}`}>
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

        {/* Active Slide Split Presentation Card */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
            {/* Editorial Visual */}
            <div className="relative aspect-[16/10] bg-slate-100 lg:col-span-7 lg:aspect-auto lg:min-h-[400px]">
              {!brokenImages[activeSlide.id] ? (
                <img
                  key={activeSlide.image}
                  src={activeSlide.image}
                  alt={isEn ? activeSlide.imageAltEn : activeSlide.imageAltVi}
                  referrerPolicy="no-referrer"
                  onError={() => markBroken(activeSlide.id)}
                  className="h-full w-full object-cover object-center transition-opacity duration-200"
                />
              ) : (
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

            {/* Editorial Narrative & Concrete Specs */}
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
          MODULE 3: EXPERT SPECIFICATIONS & ARTICLES (3 READABLE GUIDES)
         ===================================================================== */}
      <section
        aria-label={
          isEn
            ? 'Expert Web Design Articles & Specifications'
            : 'Bài viết & Đặc tả chuyên sâu về thiết kế Website'
        }
        className="mx-auto mt-20 max-w-6xl px-4 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-5">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#C8102E]">
              {isEn ? 'Technical Specifications & Editorial Guides' : 'Góc Chuyên Gia · Đặc tả & Bài viết'}
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl text-balance">
              {isEn
                ? 'Practical engineering standards before you invest in a website.'
                : 'Hiểu đúng tiêu chuẩn kỹ thuật trước khi đầu tư website.'}
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            {isEn ? '3 concise guides · Click to read full spec' : '3 chuyên đề thực chiến · Bấm để đọc đầy đủ'}
          </p>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-3">
          {EXPERT_ARTICLES.map((article) => (
            <article
              key={article.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition-colors hover:border-[#0B192C]/35"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                {!brokenImages[article.id] ? (
                  <img
                    src={article.image}
                    alt={isEn ? article.imageAltEn : article.imageAltVi}
                    referrerPolicy="no-referrer"
                    onError={() => markBroken(article.id)}
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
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

                  <h3 className="mt-2 font-display text-base font-bold leading-snug text-[#0B192C] group-hover:text-[#C8102E] transition-colors">
                    {isEn ? article.titleEn : article.titleVi}
                  </h3>

                  <p className="mt-2 text-xs sm:text-[13px] leading-relaxed text-slate-600">
                    {isEn ? article.excerptEn : article.excerptVi}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenArticle(article)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-bold text-[#0B192C] hover:text-[#C8102E] transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
                    <span>{isEn ? 'Read full specification' : 'Đọc đặc tả chi tiết'}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* =====================================================================
          EXPERT ARTICLE FULL READER MODAL (ACCESSIBLE, CLEAN, SCROLLABLE)
         ===================================================================== */}
      {openArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/60 p-3 sm:p-6 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expert-article-modal-title"
          onClick={() => setOpenArticle(null)}
        >
          <div
            className="relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-7">
              <p className="text-xs text-slate-500">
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
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto px-5 py-6 sm:px-8 space-y-6">
              <div>
                <h3
                  id="expert-article-modal-title"
                  className="font-display text-xl sm:text-2xl font-extrabold leading-snug text-[#0B192C]"
                >
                  {isEn ? openArticle.titleEn : openArticle.titleVi}
                </h3>
                <p
                  className="mt-3 text-base italic leading-relaxed text-[#0B192C]/85"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  “{isEn ? openArticle.leadQuoteEn : openArticle.leadQuoteVi}”
                </p>
              </div>

              <div className="aspect-[16/9] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                <img
                  src={openArticle.image}
                  alt={isEn ? openArticle.imageAltEn : openArticle.imageAltVi}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="space-y-5">
                {(isEn ? openArticle.sectionsEn : openArticle.sectionsVi).map((sec) => (
                  <div key={sec.heading}>
                    <h4 className="font-display text-base font-bold text-[#0B192C]">
                      {sec.heading}
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{sec.body}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5">
                <p className="text-xs font-bold text-[#0B192C]">
                  {isEn ? 'Studio Standard Checklist' : 'Tiêu chuẩn áp dụng trực tiếp cho dự án của bạn'}
                </p>
                <ul className="mt-3 space-y-2">
                  {(isEn ? openArticle.checklistEn : openArticle.checklistVi).map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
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

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-[#F8FAFC] px-5 py-4 sm:px-7">
              <button
                type="button"
                onClick={() => setOpenArticle(null)}
                className="inline-flex min-h-[42px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
              >
                {isEn ? 'Close' : 'Đóng lại'}
              </button>

              <button
                type="button"
                onClick={handleCtaJump}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#C8102E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#A50D26]"
              >
                <span>{isEn ? 'Request Your Free Demo ($0)' : 'Gửi ý tưởng & Nhận Demo 0đ'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
