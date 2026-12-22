/**
 * Zalo-First Deep-Link & Pre-filled Message Helper (Zero external dependencies)
 * Normalizes Vietnamese phone numbers to `https://zalo.me/<digits>` and formats
 * polite, concise messages containing request codes (`YTK-xxxx`) for 1-tap copy & send.
 */

const VND_FMT = new Intl.NumberFormat('vi-VN');

/**
 * Normalizes Vietnamese phone numbers (`09...`, `+84...`, `84...`) into a valid `https://zalo.me/<digits>` URL.
 * Returns empty string if input does not look like a valid phone number.
 */
export function buildZaloContactUrl(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return '';

  // Normalize international +84/84 Vietnamese mobile format to local 0-prefixed 10-digit format
  const normalized =
    digits.startsWith('84') && digits.length >= 10 && digits.length <= 11
      ? `0${digits.slice(2)}`
      : digits;

  return `https://zalo.me/${normalized}`;
}

export interface ZaloPrefillMessagePayload {
  requestCode?: string;
  brandName?: string;
  action: 'demo_request' | 'deal_approve' | 'deposit_confirm';
  amountVnd?: number;
  dealUrl?: string;
  selectedAddonTitles?: string[];
}

function cleanSingleLine(value: string | undefined, maxLen = 100): string {
  return String(value || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Generates a ready-to-paste Zalo message for 1-tap client follow-up.
 */
export function buildZaloPrefillMessage(payload: ZaloPrefillMessagePayload): string {
  const code = cleanSingleLine(payload.requestCode, 32) || 'YTK-DEMO';
  const brand = cleanSingleLine(payload.brandName, 80);
  const amountText =
    typeof payload.amountVnd === 'number' && Number.isFinite(payload.amountVnd) && payload.amountVnd > 0
      ? `${VND_FMT.format(Math.round(payload.amountVnd))} đ`
      : '';
  const dealUrl = cleanSingleLine(payload.dealUrl, 240);
  const addonsList = (payload.selectedAddonTitles || [])
    .map((t) => cleanSingleLine(t, 60))
    .filter(Boolean)
    .slice(0, 6);

  if (payload.action === 'deposit_confirm') {
    const lines = [
      `Chào Studio, mình vừa chuyển khoản cọc cho dự án [${code}]${brand ? ` — ${brand}` : ''}.`,
      ...(amountText ? [`• Số tiền cọc: ${amountText}`] : []),
      ...(addonsList.length > 0 ? [`• Module đã chọn thêm: ${addonsList.join(', ')}`] : []),
      ...(dealUrl ? [`• Link Deal Room: ${dealUrl}`] : []),
      'Mình gửi kèm ảnh biên lai chuyển khoản để Studio xác nhận và triển khai nhé!',
    ];
    return lines.join('\n');
  }

  if (payload.action === 'deal_approve') {
    const lines = [
      `Chào Studio, mình đã duyệt phương án & cấu hình dự án [${code}]${brand ? ` — ${brand}` : ''}.`,
      ...(amountText ? [`• Tổng giá trị cấu hình: ${amountText}`] : []),
      ...(addonsList.length > 0 ? [`• Module nâng cao: ${addonsList.join(', ')}`] : []),
      ...(dealUrl ? [`• Link Deal Room: ${dealUrl}`] : []),
      'Nhờ Studio xác nhận lịch triển khai giúp mình nhé!',
    ];
    return lines.join('\n');
  }

  // Default: demo_request
  const lines = [
    `Chào Studio DemoWeb0đ, mình vừa gửi yêu cầu làm Demo 0đ với mã [${code}]${brand ? ` cho thương hiệu ${brand}` : ''}.`,
    ...(dealUrl ? [`• Link theo dõi hồ sơ: ${dealUrl}`] : []),
    'Nhờ Studio kết nối trao đổi nhanh qua Zalo để dựng bản Demo sát ý nhất nhé!',
  ];
  return lines.join('\n');
}

export function buildZaloReferralShareMessage(params: {
  referralCode: string;
  brandName?: string;
  shareUrl: string;
}): string {
  const code = cleanSingleLine(params.referralCode, 40);
  const brand = cleanSingleLine(params.brandName, 80);
  const shareUrl = cleanSingleLine(params.shareUrl, 240);
  return [
    `Mình vừa làm xong website${brand ? ` cho ${brand}` : ''} tại DemoWeb0đ — họ dựng bản Demo chạy thật 0đ trước khi cọc, tốc độ rất nhanh.`,
    `Bạn bấm link giới thiệu riêng này để được ưu tiên xử lý & nhận ưu đãi nhé: ${shareUrl}`,
    code ? `Mã đối tác giới thiệu: ${code}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildZaloShareToBossMessage(params: {
  brandName?: string;
  industryLabel?: string;
  snapshotUrl: string;
  estimatedRangeText?: string;
  estimatedDays?: number;
}): string {
  const brand = cleanSingleLine(params.brandName, 80) || 'website mới';
  const industry = cleanSingleLine(params.industryLabel, 60);
  const url = cleanSingleLine(params.snapshotUrl, 240);
  const price = cleanSingleLine(params.estimatedRangeText, 60);
  const days =
    typeof params.estimatedDays === 'number' && params.estimatedDays > 0
      ? ` (~${params.estimatedDays} ngày)`
      : '';

  return [
    `Gửi Sếp/đội mình xem nhanh bản cấu hình Demo web cho ${brand}${industry ? ` (${industry})` : ''}:`,
    url,
    price ? `• Khung dự toán tham khảo: ${price}${days}` : '',
    '• Xem trực tiếp trên điện thoại, ưng cấu hình này bên DemoWeb0đ dựng bản chạy thật 0đ trước khi cọc.',
  ]
    .filter(Boolean)
    .join('\n');
}


