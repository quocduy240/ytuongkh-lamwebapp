/**
 * Standardized CMS R2 Media Resolver & 34-Image Verified Manifest (Articles 01–10)
 * Pure Web Standard TypeScript (0 Node/DOM/LLM dependencies) — shared across Edge Worker & React UI.
 * Ensures every Cover & inline [img:r2] URL automatically appends `?v=${version_ts}` for instant cache busting.
 */

import type { CoreCmsMediaItem, CoreCmsMediaRole } from '../types/corePlatform';

export interface CmsMediaMeta {
  r2_key: string;
  width: number;
  height: number;
  alt_text: string;
  caption: string;
  version_ts: number;
}

export interface MediaManifestEntry {
  id: string;
  r2_key: string;
  post_slug: string;
  phase: number;
  role: CoreCmsMediaRole;
  sha256_hash: string;
  mime_type: string;
  width: number;
  height: number;
  size_bytes: number;
  alt_text: string;
  caption: string;
  version_ts: number;
}

export const FIRST10_34_MEDIA_VERSION_TS = 1796820360;

export const FIRST10_34_MEDIA_MANIFEST: ReadonlyArray<MediaManifestEntry> = [
  {
    id: 'med-p1-01',
    r2_key: 'cms/p1/tai-sao-web-tai-cham-mat-khach/cover.webp',
    post_slug: 'tai-sao-web-tai-cham-mat-khach',
    phase: 1,
    role: 'cover',
    sha256_hash: '6ca87ccae79fedb49477d5868bfaf6d9d2a1a598709824853d20e59447e19b63',
    mime_type: 'image/webp',
    width: 1200,
    height: 630,
    size_bytes: 51470,
    alt_text: 'So sánh tốc độ tải website cũ 5.4s và bản Fullstack Edge 0.7s trên điện thoại - DemoWeb0đ',
    caption: 'Chênh lệch trải nghiệm giữa website cũ tải 5.4s và bản Fullstack Edge 0.7s LCP.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-02',
    r2_key: 'cms/p1/tai-sao-web-tai-cham-mat-khach/fig-01.webp',
    post_slug: 'tai-sao-web-tai-cham-mat-khach',
    phase: 1,
    role: 'inline_1',
    sha256_hash: '80849a188426c80d1e8ef173d38811a9b49410ec50d48456189e1c64e3362c19',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 33336,
    alt_text: 'Biểu đồ tỷ lệ thoát trang tăng mạnh theo từng giây tải trang trên thiết bị di động',
    caption: 'Tỷ lệ khách rời bỏ trang tăng vọt khi thời gian hiển thị vượt mốc 3 giây.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-03',
    r2_key: 'cms/p1/tai-sao-web-tai-cham-mat-khach/fig-02.webp',
    post_slug: 'tai-sao-web-tai-cham-mat-khach',
    phase: 1,
    role: 'inline_2',
    sha256_hash: 'a5ab41639bb88932722e1571a7514ee5ead0fe2eb5487836d5cf01406a63a861',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 57402,
    alt_text: 'Bóc tách 4 nguyên nhân kỹ thuật khiến website cũ tải chậm trên hosting truyền thống',
    caption: '4 nút thắt phổ biến khiến website cũ mất hơn 5 giây mới hiển thị xong nội dung chính.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-04',
    r2_key: 'cms/p1/tai-sao-web-tai-cham-mat-khach/fig-03.webp',
    post_slug: 'tai-sao-web-tai-cham-mat-khach',
    phase: 1,
    role: 'inline_3',
    sha256_hash: '153f10b965dae7b622eef8f334d345e017af1fe2ae21714714788d88b610755a',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 42488,
    alt_text: 'Bảng chỉ số Core Web Vitals đạt chuẩn xanh 98/100 trên Mobile của nền tảng DemoWeb0đ',
    caption: 'Chỉ số Core Web Vitals đạt mức xanh 98/100 sau khi chuyển đổi kiến trúc Edge.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-05',
    r2_key: 'cms/p1/cloudflare-edge-nhanh-hon-hosting/cover.webp',
    post_slug: 'cloudflare-edge-nhanh-hon-hosting',
    phase: 1,
    role: 'cover',
    sha256_hash: 'e750293a3a6aaac5858760886046e8019161f132b3f15aa8c1e9042bc7b729ba',
    mime_type: 'image/webp',
    width: 1200,
    height: 630,
    size_bytes: 49940,
    alt_text: 'Mạng lưới Cloudflare Edge toàn cầu đưa website đến sát người dùng - DemoWeb0đ',
    caption: 'Hạ tầng Cloudflare Edge phân phối website tại hàng trăm điểm gần người dùng nhất.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-06',
    r2_key: 'cms/p1/cloudflare-edge-nhanh-hon-hosting/fig-01.webp',
    post_slug: 'cloudflare-edge-nhanh-hon-hosting',
    phase: 1,
    role: 'inline_1',
    sha256_hash: '8f0995b2c70af48809f27894ffd5078805fde90ab858200fd620a656a18f8a10',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 45958,
    alt_text: 'Sơ đồ so sánh đường đi yêu cầu giữa Hosting đơn lẻ và Cloudflare Workers Edge',
    caption: 'Hosting truyền thống phải đi đường dài về một máy chủ, còn Edge xử lý ngay tại điểm gần nhất.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-07',
    r2_key: 'cms/p1/cloudflare-edge-nhanh-hon-hosting/fig-02.webp',
    post_slug: 'cloudflare-edge-nhanh-hon-hosting',
    phase: 1,
    role: 'inline_2',
    sha256_hash: '6844b6dc69b6768a88fa516fc5556e92bcaf89069ec8e3a9f54cc5abf8da8dad',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 36088,
    alt_text: 'Minh họa độ trễ TTFB dưới 50ms tại Việt Nam và quốc tế trên Cloudflare Edge',
    caption: 'Thời gian phản hồi byte đầu tiên (TTFB) ổn định mức cực thấp ở cả Việt Nam và quốc tế.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-08',
    r2_key: 'cms/p1/web-vo-khung-mobile-sai-lam/cover.webp',
    post_slug: 'web-vo-khung-mobile-sai-lam',
    phase: 1,
    role: 'cover',
    sha256_hash: '219cd6057d6490f0024f6aeca514c5fe244a88091a12828d76bf23567d0e7b1f',
    mime_type: 'image/webp',
    width: 1200,
    height: 630,
    size_bytes: 59978,
    alt_text: 'So sánh giao diện mobile bị vỡ khung tràn chữ và giao diện chuẩn 98/100 Mobile - DemoWeb0đ',
    caption: 'Trải nghiệm di động gọn gàng giúp giữ chân khách hàng ngay từ màn hình đầu tiên.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-09',
    r2_key: 'cms/p1/web-vo-khung-mobile-sai-lam/fig-01.webp',
    post_slug: 'web-vo-khung-mobile-sai-lam',
    phase: 1,
    role: 'inline_1',
    sha256_hash: '34bb2ddf68a5ddfcc9650718293cbfb4ce4e2a0565efdbaef7f317ee68ce7a47',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 47162,
    alt_text: 'Checklist 5 lỗi vỡ layout phổ biến trên màn hình điện thoại 390px',
    caption: '5 lỗi hiển thị thường gặp khiến người dùng phải phóng to thu nhỏ khó chịu trên điện thoại.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-10',
    r2_key: 'cms/p1/web-vo-khung-mobile-sai-lam/fig-02.webp',
    post_slug: 'web-vo-khung-mobile-sai-lam',
    phase: 1,
    role: 'inline_2',
    sha256_hash: 'fa0648d8e941003da5dc3b6b6d2c8355019c33f5938ee7d3ee0b520945a9e3dc',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 44812,
    alt_text: 'Sơ đồ vùng thao tác ngón tay cái Thumb Zone tối ưu vị trí nút gọi hành động CTA',
    caption: 'Đặt nút CTA trong vùng ngón tay cái giúp tăng mạnh tỷ lệ bấm gửi yêu cầu trên di động.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-11',
    r2_key: 'cms/p1/web-vo-khung-mobile-sai-lam/fig-03.webp',
    post_slug: 'web-vo-khung-mobile-sai-lam',
    phase: 1,
    role: 'inline_3',
    sha256_hash: '081d2670028181b19ff4f887707cfa531910999a89b6be408961cc2ea4c0b1b2',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 39212,
    alt_text: 'Khung kiểm thử hiển thị đa thiết bị Desktop Tablet Mobile trực tiếp trên trình duyệt',
    caption: 'Mọi bản Demo đều được kiểm thử đồng thời trên 3 kích thước Desktop, Tablet và Mobile.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-12',
    r2_key: 'cms/p1/chi-phi-an-website-gia-re/cover.webp',
    post_slug: 'chi-phi-an-website-gia-re',
    phase: 1,
    role: 'cover',
    sha256_hash: 'd826603ee6cbf14eac5c49ed43537cf206b5d4cf8d41ebb4f9014718d067f26b',
    mime_type: 'image/webp',
    width: 1200,
    height: 630,
    size_bytes: 54588,
    alt_text: 'Tảng băng chi phí ẩn của website giá rẻ so với tổng chi phí sở hữu 24 tháng - DemoWeb0đ',
    caption: 'Giá làm ban đầu chỉ là phần nổi; chi phí vận hành và cơ hội mất đơn mới là con số thực.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-13',
    r2_key: 'cms/p1/chi-phi-an-website-gia-re/fig-01.webp',
    post_slug: 'chi-phi-an-website-gia-re',
    phase: 1,
    role: 'inline_1',
    sha256_hash: '7149f152a97e98b5a9a3016f6c395edd5ceb0c141fad557b8edb0f5c761a92fb',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 42126,
    alt_text: 'Biểu đồ so sánh tổng chi phí sở hữu TCO 24 tháng giữa web giá rẻ và web Clean Architecture',
    caption: 'Sau 12–24 tháng, website kiến trúc sạch thường có tổng chi phí thấp hơn hẳn web giá rẻ.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-14',
    r2_key: 'cms/p1/chi-phi-an-website-gia-re/fig-02.webp',
    post_slug: 'chi-phi-an-website-gia-re',
    phase: 1,
    role: 'inline_2',
    sha256_hash: 'c00bf43ad27e90082423107ad4c87c1d13e11ba5d4256a1cd98a3e3d7e751cab',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 59862,
    alt_text: 'Infographic 4 rủi ro lớn khi doanh nghiệp không nắm quyền quản trị mã nguồn và hạ tầng',
    caption: '4 rủi ro điển hình khi chọn gói web giá rẻ khóa mã nguồn hoặc dùng mẫu lậu.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-15',
    r2_key: 'cms/p1/nguyen-ly-tang-bang-3-7-thiet-ke-web/cover.webp',
    post_slug: 'nguyen-ly-tang-bang-3-7-thiet-ke-web',
    phase: 1,
    role: 'cover',
    sha256_hash: 'e925e5eeaa90c597bec7e1420ccbd2b6e56d3747ecfa6762fdffbd34b2aba568',
    mime_type: 'image/webp',
    width: 1200,
    height: 630,
    size_bytes: 53318,
    alt_text: 'Mô hình Tảng băng 3/10 Phần nổi giao diện và 7/10 Phần chìm hạ tầng kỹ thuật - DemoWeb0đ',
    caption: 'Một website bền vững cần sự cân bằng giữa 3/10 thẩm mỹ bề mặt và 7/10 nền tảng kỹ thuật chìm.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-16',
    r2_key: 'cms/p1/nguyen-ly-tang-bang-3-7-thiet-ke-web/fig-01.webp',
    post_slug: 'nguyen-ly-tang-bang-3-7-thiet-ke-web',
    phase: 1,
    role: 'inline_1',
    sha256_hash: '5a77094dfe5d5174c99890dafe8889362573f4c4a3803a73ed1f30c5eb2dbfef',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 51478,
    alt_text: 'Phân rã 3 yếu tố phần nổi tạo cảm xúc và giữ chân khách hàng trên website',
    caption: '3/10 Phần nổi quyết định ấn tượng đầu tiên và cảm xúc tin cậy của khách truy cập.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-17',
    r2_key: 'cms/p1/nguyen-ly-tang-bang-3-7-thiet-ke-web/fig-02.webp',
    post_slug: 'nguyen-ly-tang-bang-3-7-thiet-ke-web',
    phase: 1,
    role: 'inline_2',
    sha256_hash: '6cebaed7c8a5470ce0d0f5b506feb9df0a962a0fe820b7d08608878266d01dad',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 57006,
    alt_text: 'Phân rã 7 trụ cột phần chìm đảm bảo tốc độ, bảo mật, SEO và khả năng mở rộng',
    caption: '7/10 Phần chìm là động cơ giúp website chạy ổn định, lên top Google và dễ nâng cấp.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-18',
    r2_key: 'cms/p1/nguyen-ly-tang-bang-3-7-thiet-ke-web/fig-03.webp',
    post_slug: 'nguyen-ly-tang-bang-3-7-thiet-ke-web',
    phase: 1,
    role: 'inline_3',
    sha256_hash: '71e891f577e87bc8d20cab371c39cd00071259e60faa9bd32c11b61cb591fd4b',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 54818,
    alt_text: 'So sánh trực quan giữa website chỉ làm phần nổi và website xây chuẩn Tảng băng 3/7',
    caption: 'Sự khác biệt về độ bền vận hành giữa web làm bề mặt và web xây đúng chuẩn 3/7.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-19',
    r2_key: 'cms/p1/clean-architecture-web-doanh-nghiep/cover.webp',
    post_slug: 'clean-architecture-web-doanh-nghiep',
    phase: 1,
    role: 'cover',
    sha256_hash: 'b66fa5d23683b6263624777330c010249f3f99f630e40de8399fbb0a536026c8',
    mime_type: 'image/webp',
    width: 1200,
    height: 630,
    size_bytes: 60748,
    alt_text: 'Kiến trúc Clean Architecture dạng module lắp ghép sạch sẽ cho web doanh nghiệp - DemoWeb0đ',
    caption: 'Clean Architecture chia hệ thống thành các tầng độc lập, dễ mở rộng và bảo trì lâu dài.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-20',
    r2_key: 'cms/p1/clean-architecture-web-doanh-nghiep/fig-01.webp',
    post_slug: 'clean-architecture-web-doanh-nghiep',
    phase: 1,
    role: 'inline_1',
    sha256_hash: 'ddbb70fcac4813255440a3b1fca1eb69c1a552f642bc6646490d43e0dbafde6d',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 52774,
    alt_text: 'Sơ đồ 4 tầng tách biệt UI, Domain, Edge API và Database trong Clean Architecture',
    caption: '4 lớp độc lập giúp việc sửa giao diện không bao giờ làm hỏng logic dữ liệu cốt lõi.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-21',
    r2_key: 'cms/p1/clean-architecture-web-doanh-nghiep/fig-02.webp',
    post_slug: 'clean-architecture-web-doanh-nghiep',
    phase: 1,
    role: 'inline_2',
    sha256_hash: '196d1e348bb4372dcb6d9cc9b48bd3e37145da925b865376e7640386c03635e3',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 49316,
    alt_text: 'Minh họa quy trình đổi giao diện mới mà vẫn giữ nguyên 100% dữ liệu D1 và CRM',
    caption: 'Doanh nghiệp có thể làm mới giao diện hoặc thêm phân hệ POS/CRM mà không gián đoạn dữ liệu.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-22',
    r2_key: 'cms/p1/phan-tach-code-thuan-va-ai-webapp/cover.webp',
    post_slug: 'phan-tach-code-thuan-va-ai-webapp',
    phase: 1,
    role: 'cover',
    sha256_hash: '375eb00e525517899e3b030d57b5286c565b8a9201f89ecb0ec832b9c211b7e5',
    mime_type: 'image/webp',
    width: 1200,
    height: 630,
    size_bytes: 50018,
    alt_text: 'Cán cân phân tách giữa Code Thuần chính xác và lớp AI có kiểm soát trong Webapp - DemoWeb0đ',
    caption: 'Kết hợp sức mạnh sáng tạo của AI với sự chính xác tuyệt đối của Code Thuần.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-23',
    r2_key: 'cms/p1/phan-tach-code-thuan-va-ai-webapp/fig-01.webp',
    post_slug: 'phan-tach-code-thuan-va-ai-webapp',
    phase: 1,
    role: 'inline_1',
    sha256_hash: 'c5561718a2ad718e4afdfadd40f961aa20adbc9bb4b687750b37c714416c70a2',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 65042,
    alt_text: 'Bảng phân quyền rõ ràng hạng mục dùng 100% Code Thuần và hạng mục dùng AI có kiểm soát',
    caption: 'Mọi nghiệp vụ tài chính, bảo mật, tồn kho và SEO kỹ thuật đều khóa chặt bằng Code Thuần.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-24',
    r2_key: 'cms/p1/phan-tach-code-thuan-va-ai-webapp/fig-02.webp',
    post_slug: 'phan-tach-code-thuan-va-ai-webapp',
    phase: 1,
    role: 'inline_2',
    sha256_hash: '3e295aa18c4e1bf2dd786728fabcbce0ab3cf7d4d94fc5fc886cafb06e65c6ea',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 42290,
    alt_text: 'Sơ đồ cơ chế phòng vệ AI Timeout 3000ms Guardrails và Graceful Fallback',
    caption: 'Khi AI phản hồi chậm hoặc quá tải, hệ thống tự động chuyển mượt sang Code Thuần trong 3 giây.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-25',
    r2_key: 'cms/p1/kien-truc-dual-store-d1-kv-r2/cover.webp',
    post_slug: 'kien-truc-dual-store-d1-kv-r2',
    phase: 1,
    role: 'cover',
    sha256_hash: '42ad7ca5bf14beba8a038a79211da78ad4bbc3afd102aa09a892174e209c2ee0',
    mime_type: 'image/webp',
    width: 1200,
    height: 630,
    size_bytes: 55208,
    alt_text: '4 kho lưu trữ Cloudflare D1, KV, R2 và Cloud Firestore kết nối vào lõi Worker - DemoWeb0đ',
    caption: 'Phân bổ đúng loại dữ liệu vào đúng kho lưu trữ giúp tối ưu cả tốc độ lẫn chi phí.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-26',
    r2_key: 'cms/p1/kien-truc-dual-store-d1-kv-r2/fig-01.webp',
    post_slug: 'kien-truc-dual-store-d1-kv-r2',
    phase: 1,
    role: 'inline_1',
    sha256_hash: 'c971c03a6ad125b50dd6ba173dd5d1a451fa05cce9f117315c70fbbd77adb0ff',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 57368,
    alt_text: 'Bảng phân vai 4 lớp lưu trữ D1 quan hệ, KV cache siêu nhanh, R2 ảnh WebP, Firestore realtime',
    caption: 'Mỗi lớp lưu trữ đảm nhiệm đúng thế mạnh kỹ thuật của mình.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-27',
    r2_key: 'cms/p1/kien-truc-dual-store-d1-kv-r2/fig-02.webp',
    post_slug: 'kien-truc-dual-store-d1-kv-r2',
    phase: 1,
    role: 'inline_2',
    sha256_hash: '3602c40fb5128d142f38038043ea76909686027d64b387e979e5ea66e6e10b03',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 41550,
    alt_text: 'Luồng dữ liệu đồng bộ từ lúc Admin cập nhật đến khi hiển thị tức thì ra trang khách',
    caption: 'Khi Admin sửa dữ liệu, cache KV tự làm mới để khách thấy thông tin mới ngay lập tức.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-28',
    r2_key: 'cms/p1/seo-first-byte-htmlrewriter-react/cover.webp',
    post_slug: 'seo-first-byte-htmlrewriter-react',
    phase: 1,
    role: 'cover',
    sha256_hash: '2642b195a976a53a4620f1fa627e2f5dceb5aaea7493fa7c115edee605353a99',
    mime_type: 'image/webp',
    width: 1200,
    height: 630,
    size_bytes: 49992,
    alt_text: 'Googlebot đọc trọn bộ thẻ Meta, OpenGraph và JSON-LD ngay từ byte đầu tiên nhờ HTMLRewriter - DemoWeb0đ',
    caption: 'SEO First-Byte giúp cả Googlebot lẫn Zalo/Facebook đọc chuẩn nội dung ngay khi vừa kết nối.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-29',
    r2_key: 'cms/p1/seo-first-byte-htmlrewriter-react/fig-01.webp',
    post_slug: 'seo-first-byte-htmlrewriter-react',
    phase: 1,
    role: 'inline_1',
    sha256_hash: '58b3b06812ab06371640c1510fca1696f6e28f53350a90c6f5b6c7d892b0036d',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 49516,
    alt_text: 'So sánh mã nguồn HTML SPA rỗng thông thường và HTML đã bơm sẵn SEO tại Edge',
    caption: 'Sự khác biệt giữa React SPA truyền thống (trống nội dung) và React kết hợp HTMLRewriter.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-30',
    r2_key: 'cms/p1/seo-first-byte-htmlrewriter-react/fig-02.webp',
    post_slug: 'seo-first-byte-htmlrewriter-react',
    phase: 1,
    role: 'inline_2',
    sha256_hash: '43c9719587ae36b7ce2df65e8c73ddbd5b1f159d2c33b645ddab92e3542685c1',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 57664,
    alt_text: 'Cấu trúc chuẩn hóa thẻ Canonical, Hreflang song ngữ VI/EN và ảnh chia sẻ OpenGraph',
    caption: 'Đầy đủ thẻ Canonical, Hreflang song ngữ và ảnh đại diện 16:9 chuẩn mạng xã hội.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-31',
    r2_key: 'cms/p1/seo-first-byte-htmlrewriter-react/fig-03.webp',
    post_slug: 'seo-first-byte-htmlrewriter-react',
    phase: 1,
    role: 'inline_3',
    sha256_hash: 'fa9bd8300b9e5dd644b951b532a1e3972d47b626b55b46c5abf99439019a5bb3',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 40412,
    alt_text: 'Giao diện chấm điểm kiểm định SEO kỹ thuật đạt 100/100 trên Edge SEO Studio',
    caption: 'Bộ kiểm định SEO tự động chấm điểm kỹ thuật ngay trong trang quản trị.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-32',
    r2_key: 'cms/p1/bao-ve-du-lieu-aes-256-chong-spam/cover.webp',
    post_slug: 'bao-ve-du-lieu-aes-256-chong-spam',
    phase: 1,
    role: 'cover',
    sha256_hash: '13b9e7fefa14fd924f1f787aee64073d6cbc3678031d79cddd19578ec64c143d',
    mime_type: 'image/webp',
    width: 1200,
    height: 630,
    size_bytes: 42870,
    alt_text: 'Ổ khóa mã hóa AES-256-GCM bảo vệ thông tin liên hệ khách hàng trên website - DemoWeb0đ',
    caption: 'Dữ liệu cá nhân của khách hàng được mã hóa chuẩn quân sự AES-256-GCM trước khi lưu trữ.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-33',
    r2_key: 'cms/p1/bao-ve-du-lieu-aes-256-chong-spam/fig-01.webp',
    post_slug: 'bao-ve-du-lieu-aes-256-chong-spam',
    phase: 1,
    role: 'inline_1',
    sha256_hash: '8ffdee065dec776667b407ca6c891b66b48b1904d68dfa16e952abc9eb3eb857',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 47982,
    alt_text: '4 lớp khiên chống bot spam form gồm Turnstile, Honeypot, Time-Trap và Rate Limit',
    caption: '4 lớp lọc spam tự động hoạt động ngầm mà không làm phiền khách hàng thật.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
  {
    id: 'med-p1-34',
    r2_key: 'cms/p1/bao-ve-du-lieu-aes-256-chong-spam/fig-02.webp',
    post_slug: 'bao-ve-du-lieu-aes-256-chong-spam',
    phase: 1,
    role: 'inline_2',
    sha256_hash: '96fe1d2a3ecc4c1ce9e82d67da467e52ac6b6aa18d9c8e72c0188e0189e61aa1',
    mime_type: 'image/webp',
    width: 1280,
    height: 720,
    size_bytes: 44354,
    alt_text: 'Luồng mã hóa PII tại Edge và giải mã 1-Click chỉ dành cho tài khoản Admin xác thực',
    caption: 'Chỉ quản trị viên đã xác thực Google RS256 mới có quyền giải mã thông tin liên hệ.',
    version_ts: FIRST10_34_MEDIA_VERSION_TS,
  },
];

export const FIRST10_34_MEDIA_MAP: Record<string, CmsMediaMeta> = Object.fromEntries(
  FIRST10_34_MEDIA_MANIFEST.map((m) => [
    m.r2_key,
    {
      r2_key: m.r2_key,
      width: m.width,
      height: m.height,
      alt_text: m.alt_text,
      caption: m.caption,
      version_ts: m.version_ts,
    },
  ]),
);

function escapeHtmlAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeR2Key(rawKey: string): string {
  const trimmed = String(rawKey || '').trim().replace(/^\/+/, '');
  if (!trimmed || trimmed.includes('..') || trimmed.includes('\0') || /^[a-z]+:/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

export function buildCmsMediaMapFromItems(
  items: ReadonlyArray<CoreCmsMediaItem>,
): Record<string, CmsMediaMeta> {
  const map: Record<string, CmsMediaMeta> = {};
  for (const item of items) {
    if (!item?.r2Key) continue;
    map[item.r2Key] = {
      r2_key: item.r2Key,
      width: item.width || (item.role === 'cover' ? 1200 : 1280),
      height: item.height || (item.role === 'cover' ? 630 : 720),
      alt_text: item.altText || 'DemoWeb0đ',
      caption: item.caption || '',
      version_ts: Math.max(0, Math.round(Number(item.versionTs) || 0)),
    };
  }
  return map;
}

export function buildR2ImageUrl(
  r2Key: string,
  mediaMap?: Record<string, CmsMediaMeta>,
  explicitVersionTs?: number,
): string {
  const safeKey = sanitizeR2Key(r2Key);
  if (!safeKey) return '';
  const meta = mediaMap?.[safeKey] || FIRST10_34_MEDIA_MAP[safeKey];
  const versionTs =
    typeof explicitVersionTs === 'number' && explicitVersionTs > 0
      ? Math.round(explicitVersionTs)
      : meta?.version_ts && meta.version_ts > 0
        ? Math.round(meta.version_ts)
        : 0;
  const v = versionTs > 0 ? `?v=${versionTs}` : '';
  return `/api/files/${safeKey}${v}`;
}

export function renderR2FigureShortcode(
  contentMd: string,
  mediaMap: Record<string, CmsMediaMeta>,
): string {
  return contentMd.replace(
    /\[img:r2\s+key="([^"]+)"(?:\s+alt="([^"]*)")?(?:\s+caption="([^"]*)")?\]/g,
    (_m, key: string, altAttr?: string, capAttr?: string) => {
      const safeKey = sanitizeR2Key(key);
      if (!safeKey) return '';
      const meta = mediaMap[safeKey] || FIRST10_34_MEDIA_MAP[safeKey];
      const src = escapeHtmlAttr(buildR2ImageUrl(safeKey, mediaMap));
      const alt = escapeHtmlAttr(altAttr || meta?.alt_text || 'DemoWeb0đ');
      const cap = escapeHtmlAttr(capAttr || meta?.caption || '');
      const w = Math.max(1, Math.round(meta?.width || 1280));
      const h = Math.max(1, Math.round(meta?.height || 720));
      return `<figure class="my-8 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-sm">
  <img src="${src}" alt="${alt}" width="${w}" height="${h}" loading="lazy" decoding="async" class="w-full h-auto block" />
  ${cap ? `<figcaption class="px-4 py-3 text-sm text-slate-600 text-center">${cap}</figcaption>` : ''}
</figure>`;
    },
  );
}
