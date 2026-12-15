/**
 * Pure 1-Sentence Natural Brief Parser (Zero LLM, < 2ms execution, Zero external dependencies)
 *
 * Extracts structured onboarding signals from a single Vietnamese/English sentence:
 *  - phone: Vietnamese mobile/landline number (`0[35789]\d{8}` or `+84...`)
 *  - city: matched against all 63 Vietnam provinces/cities + common aliases
 *  - industrySlug: deterministic keyword match via `matchPack.ts` (1 of 12 seed demo packs)
 *  - brandName: extracted via explicit keywords, business-type prefixes, or capitalized phrases
 */

import type { SeedDemoPackSlug } from '../data/demoPacks/index.ts';
import type { DemoIndustryPackSummary } from '../types/demoEngine.ts';
import { matchPack, normalizeVietnameseText } from '../demoEngine/matchPack.ts';

export interface ParsedNaturalBrief {
  rawText: string;
  brandName: string;
  phone: string;
  city: string;
  industrySlug: SeedDemoPackSlug;
  industryLabelVi: string;
  industryLabelEn: string;
  matchedKeywordsReason: string;
  confidence: number;
}

interface LightweightPackMeta {
  slug: SeedDemoPackSlug;
  vi: string;
  en: string;
  suggestedWebsiteType: DemoIndustryPackSummary['suggestedWebsiteType'];
}

const LIGHTWEIGHT_PACK_META: readonly LightweightPackMeta[] = [
  { slug: 'nha-khoa', vi: 'Phòng khám nha khoa', en: 'Dental Clinic', suggestedWebsiteType: 'booking_service' },
  { slug: 'nail-spa', vi: 'Tiệm Nail & Spa làm đẹp', en: 'Nail Salon & Spa', suggestedWebsiteType: 'nail_spa' },
  { slug: 'cafe-fnb', vi: 'Quán cà phê / F&B', en: 'Cafe / F&B', suggestedWebsiteType: 'ecommerce' },
  { slug: 'medical-clinic', vi: 'Phòng khám đa khoa / Y tế', en: 'Medical Clinic', suggestedWebsiteType: 'booking_service' },
  { slug: 'edtech-academy', vi: 'Trung tâm đào tạo / Học viện', en: 'Academy & Education', suggestedWebsiteType: 'custom_webapp' },
  { slug: 'gym-yoga', vi: 'Phòng tập Gym / Yoga', en: 'Gym & Yoga Studio', suggestedWebsiteType: 'booking_service' },
  { slug: 'garage-oto', vi: 'Garage / Bảo dưỡng ô tô', en: 'Auto Garage & Care', suggestedWebsiteType: 'booking_service' },
  { slug: 'noi-that-xay-dung', vi: 'Nội thất & Xây dựng', en: 'Interior & Construction', suggestedWebsiteType: 'landing_page' },
  { slug: 'ke-toan-luat', vi: 'Kế toán & Pháp lý', en: 'Accounting & Legal', suggestedWebsiteType: 'company_profile' },
  { slug: 'tiec-cuoi-su-kien', vi: 'Tiệc cưới & Sự kiện', en: 'Wedding & Events', suggestedWebsiteType: 'landing_page' },
  { slug: 'nong-san-thuc-duong', vi: 'Nông sản & Thực dưỡng', en: 'Organic & Macrobiotic Store', suggestedWebsiteType: 'ecommerce' },
  { slug: 'organic-store', vi: 'Cửa hàng thực phẩm sạch', en: 'Fresh Organic Market', suggestedWebsiteType: 'ecommerce' },
  { slug: 'bat-dong-san', vi: 'Bất động sản & Dự án', en: 'Real Estate & Developments', suggestedWebsiteType: 'company_profile' },
  { slug: 'khach-san-homestay', vi: 'Khách sạn & Homestay', en: 'Hotel & Boutique Homestay', suggestedWebsiteType: 'booking_service' },
  { slug: 'du-lich-tour', vi: 'Du lịch & Tour trọn gói', en: 'Travel Agency & Tours', suggestedWebsiteType: 'booking_service' },
  { slug: 'thu-y-petshop', vi: 'Thú y, Spa & Petshop', en: 'Vet Clinic & Pet Shop', suggestedWebsiteType: 'booking_service' },
  { slug: 'salon-toc-barber', vi: 'Salon Tóc & Barber Shop', en: 'Hair Salon & Barber', suggestedWebsiteType: 'nail_spa' },
  { slug: 'thoi-trang-localbrand', vi: 'Thời trang & Local Brand', en: 'Fashion & Local Brand', suggestedWebsiteType: 'ecommerce' },
  { slug: 'my-pham-skincare', vi: 'Mỹ phẩm & Skincare', en: 'Cosmetics & Skincare', suggestedWebsiteType: 'ecommerce' },
  { slug: 'nha-thuoc-tpcn', vi: 'Nhà thuốc & TPCN', en: 'Pharmacy & Supplements', suggestedWebsiteType: 'ecommerce' },
  { slug: 'vat-lieu-xay-dung', vi: 'Vật liệu xây dựng & Vệ sinh', en: 'Building Materials', suggestedWebsiteType: 'ecommerce' },
  { slug: 'dien-lanh-sua-chua', vi: 'Điện lạnh & Sửa chữa tại nhà', en: 'HVAC & Home Repair', suggestedWebsiteType: 'booking_service' },
  { slug: 'van-tai-logistics', vi: 'Vận tải & Logistics', en: 'Freight & Logistics', suggestedWebsiteType: 'company_profile' },
  { slug: 'in-an-bao-bi', vi: 'In ấn & Bao bì', en: 'Printing & Packaging', suggestedWebsiteType: 'company_profile' },
  { slug: 'studio-chup-anh', vi: 'Studio Chụp ảnh & Quay phim', en: 'Photography & Film Studio', suggestedWebsiteType: 'booking_service' },
  { slug: 'hoa-tuoi-qua-tang', vi: 'Hoa tươi & Quà tặng', en: 'Florist & Gift Shop', suggestedWebsiteType: 'ecommerce' },
  { slug: 'nha-hang-lau-nuong', vi: 'Nhà hàng Lẩu nướng & BBQ', en: 'Hotpot & BBQ Restaurant', suggestedWebsiteType: 'booking_service' },
  { slug: 'tiem-banh-kem', vi: 'Tiệm Bánh kem & Pastry', en: 'Artisan Cake Bakery', suggestedWebsiteType: 'ecommerce' },
  { slug: 'trung-tam-ngoai-ngu', vi: 'Trung tâm Ngoại ngữ & IELTS', en: 'Language Center & IELTS', suggestedWebsiteType: 'booking_service' },
  { slug: 'cong-ty-phan-mem-saas', vi: 'Công ty Phần mềm & SaaS', en: 'Software & SaaS Company', suggestedWebsiteType: 'custom_webapp' },
];

const LIGHTWEIGHT_PACK_SUMMARIES: readonly DemoIndustryPackSummary[] = LIGHTWEIGHT_PACK_META.map(
  (item) => ({
    slug: item.slug,
    brandName: item.vi,
    industry: { vi: item.vi, en: item.en },
    tagline: { vi: item.vi, en: item.en },
    recommendedThemes: ['minimal_modern'],
    suggestedWebsiteType: item.suggestedWebsiteType,
    features: [],
    status: 'published',
    source: 'seed',
    version: 1,
    blockCount: 6,
    updatedAt: '2026-01-01T00:00:00.000Z',
  })
);

interface CityEntry {
  canonical: string;
  aliases: readonly string[];
}

/**
 * All 63 Vietnam provinces/municipalities + widely used aliases (sorted longest-first at match time).
 */
const VIETNAM_CITIES: readonly CityEntry[] = [
  { canonical: 'TP.HCM', aliases: ['tp ho chi minh', 'thanh pho ho chi minh', 'ho chi minh', 'tp hcm', 'tphcm', 'sai gon', 'saigon', 'hcm'] },
  { canonical: 'Hà Nội', aliases: ['ha noi', 'hanoi', 'thu do ha noi'] },
  { canonical: 'Đà Nẵng', aliases: ['da nang', 'danang'] },
  { canonical: 'Cần Thơ', aliases: ['can tho', 'cantho'] },
  { canonical: 'Hải Phòng', aliases: ['hai phong', 'haiphong'] },
  { canonical: 'An Giang', aliases: ['an giang', 'long xuyen', 'chau doc'] },
  { canonical: 'Bà Rịa - Vũng Tàu', aliases: ['ba ria vung tau', 'vung tau', 'ba ria'] },
  { canonical: 'Bắc Giang', aliases: ['bac giang'] },
  { canonical: 'Bắc Kạn', aliases: ['bac kan'] },
  { canonical: 'Bạc Liêu', aliases: ['bac lieu'] },
  { canonical: 'Bắc Ninh', aliases: ['bac ninh'] },
  { canonical: 'Bến Tre', aliases: ['ben tre'] },
  { canonical: 'Bình Định', aliases: ['binh dinh', 'quy nhon'] },
  { canonical: 'Bình Dương', aliases: ['binh duong', 'thu dau mot', 'di an', 'thuan an'] },
  { canonical: 'Bình Phước', aliases: ['binh phuoc', 'dong xoai'] },
  { canonical: 'Bình Thuận', aliases: ['binh thuan', 'phan thiet'] },
  { canonical: 'Cà Mau', aliases: ['ca mau'] },
  { canonical: 'Cao Bằng', aliases: ['cao bang'] },
  { canonical: 'Đắk Lắk', aliases: ['dak lak', 'dac lac', 'buon ma thuot'] },
  { canonical: 'Đắk Nông', aliases: ['dak nong', 'gia nghia'] },
  { canonical: 'Điện Biên', aliases: ['dien bien'] },
  { canonical: 'Đồng Nai', aliases: ['dong nai', 'bien hoa'] },
  { canonical: 'Đồng Tháp', aliases: ['dong thap', 'cao lanh', 'sa dec'] },
  { canonical: 'Gia Lai', aliases: ['gia lai', 'pleiku'] },
  { canonical: 'Hà Giang', aliases: ['ha giang'] },
  { canonical: 'Hà Nam', aliases: ['ha nam', 'phu ly'] },
  { canonical: 'Hà Tĩnh', aliases: ['ha tinh'] },
  { canonical: 'Hải Dương', aliases: ['hai duong'] },
  { canonical: 'Hậu Giang', aliases: ['hau giang', 'vi thanh'] },
  { canonical: 'Hòa Bình', aliases: ['hoa binh'] },
  { canonical: 'Hưng Yên', aliases: ['hung yen'] },
  { canonical: 'Khánh Hòa', aliases: ['khanh hoa', 'nha trang', 'cam ranh'] },
  { canonical: 'Kiên Giang', aliases: ['kien giang', 'phu quoc', 'rach gia'] },
  { canonical: 'Kon Tum', aliases: ['kon tum'] },
  { canonical: 'Lai Châu', aliases: ['lai chau'] },
  { canonical: 'Lâm Đồng', aliases: ['lam dong', 'da lat', 'bao loc'] },
  { canonical: 'Lạng Sơn', aliases: ['lang son'] },
  { canonical: 'Lào Cai', aliases: ['lao cai', 'sa pa', 'sapa'] },
  { canonical: 'Long An', aliases: ['long an', 'tan an'] },
  { canonical: 'Nam Định', aliases: ['nam dinh'] },
  { canonical: 'Nghệ An', aliases: ['nghe an', 'tp vinh', 'vinh'] },
  { canonical: 'Ninh Bình', aliases: ['ninh binh'] },
  { canonical: 'Ninh Thuận', aliases: ['ninh thuan', 'phan rang'] },
  { canonical: 'Phú Thọ', aliases: ['phu tho', 'viet tri'] },
  { canonical: 'Phú Yên', aliases: ['phu yen', 'tuy hoa'] },
  { canonical: 'Quảng Bình', aliases: ['quang binh', 'dong hoi'] },
  { canonical: 'Quảng Nam', aliases: ['quang nam', 'hoi an', 'tam ky'] },
  { canonical: 'Quảng Ngãi', aliases: ['quang ngai'] },
  { canonical: 'Quảng Ninh', aliases: ['quang ninh', 'ha long', 'mong cai'] },
  { canonical: 'Quảng Trị', aliases: ['quang tri', 'dong ha'] },
  { canonical: 'Sóc Trăng', aliases: ['soc trang'] },
  { canonical: 'Sơn La', aliases: ['son la'] },
  { canonical: 'Tây Ninh', aliases: ['tay ninh'] },
  { canonical: 'Thái Bình', aliases: ['thai binh'] },
  { canonical: 'Thái Nguyên', aliases: ['thai nguyen'] },
  { canonical: 'Thanh Hóa', aliases: ['thanh hoa'] },
  { canonical: 'Thừa Thiên Huế', aliases: ['thua thien hue', 'tp hue', 'hue'] },
  { canonical: 'Tiền Giang', aliases: ['tien giang', 'my tho'] },
  { canonical: 'Trà Vinh', aliases: ['tra vinh'] },
  { canonical: 'Tuyên Quang', aliases: ['tuyen quang'] },
  { canonical: 'Vĩnh Long', aliases: ['vinh long'] },
  { canonical: 'Vĩnh Phúc', aliases: ['vinh phuc', 'vinh yen'] },
  { canonical: 'Yên Bái', aliases: ['yen bai'] },
];

interface FlatCityMatcher {
  alias: string;
  canonical: string;
}

const FLAT_CITY_MATCHERS: readonly FlatCityMatcher[] = VIETNAM_CITIES.flatMap((entry) =>
  entry.aliases.map((alias) => ({ alias, canonical: entry.canonical }))
).sort((a, b) => b.alias.length - a.alias.length);

const VIETNAMESE_PHONE_REGEX =
  /(?:\+?84[\s.-]?|0)(?:[35789](?:[\s.-]?\d){8}|2\d(?:[\s.-]?\d){8,9})\b/;

export function extractVietnamesePhone(rawText: string): string {
  const match = rawText.match(VIETNAMESE_PHONE_REGEX);
  if (!match) return '';
  const digits = match[0].replace(/\D/g, '');
  if (digits.startsWith('84') && (digits.length === 11 || digits.length === 12)) {
    return `0${digits.slice(2)}`;
  }
  if (/^0[35789]\d{8}$/.test(digits) || /^02\d{8,9}$/.test(digits)) {
    return digits;
  }
  return '';
}

export function extractVietnameseCity(rawText: string): { city: string; matchedAlias: string } {
  const normalized = normalizeVietnameseText(rawText);
  if (!normalized) return { city: '', matchedAlias: '' };
  const padded = ` ${normalized} `;

  for (const matcher of FLAT_CITY_MATCHERS) {
    // Guard short 3-4 letter aliases (e.g., "hcm", "hue", "vinh") to require word boundary
    if (padded.includes(` ${matcher.alias} `)) {
      return { city: matcher.canonical, matchedAlias: matcher.alias };
    }
  }
  return { city: '', matchedAlias: '' };
}

const TRAILING_CLAUSE_CUT_REGEX =
  /\s+(?:ở|o|tại|tai|khu\s+vực|khu\s+vuc|số\s+điện\s+thoại|số|sdt|sđt|hotline|zalo|liên\s+hệ|lien\s+he|cần|can|muốn|muon|để|de|có|co|với|voi|chuyên|chuyen|làm|lam|bán|ban)\b/i;

const LEADING_PRONOUN_STRIP_REGEX =
  /^(?:mình|tôi|em|anh|chị|chúng\s+tôi|bên\s+mình|bên\s+em|bên\s+anh|bên\s+chị|hiện\s+tại|đang)\s+(?:đang\s+)?(?:mở|có|làm|kinh\s+doanh|muốn\s+làm\s+web\s+cho|cần\s+làm\s+web\s+cho|quản\s+lý|chủ\s+của|là\s+chủ)?\s*/i;

const ENTITY_PREFIX_REGEX =
  /\b(tiệm\s+nail|tiệm\s+bánh\s+kem|tiệm\s+bánh|tiệm\s+hoa|tiệm\s+tóc|tiệm|phòng\s+khám\s+nha\s+khoa|phòng\s+khám\s+đa\s+khoa|phòng\s+khám\s+thú\s+y|phòng\s+khám|bệnh\s+viện\s+thú\s+y|nha\s+khoa|nhà\s+thuốc|quán\s+cà\s+phê|quán\s+cafe|quán\s+trà\s+sữa|quán\s+lẩu\s+nướng|quán\s+nướng|quán\s+lẩu|quán\s+ăn|quán|nhà\s+hàng\s+tiệc\s+cưới|nhà\s+hàng\s+lẩu\s+nướng|nhà\s+hàng|khách\s+sạn|homestay|resort|cửa\s+hàng|tổng\s+kho|xưởng\s+in|trung\s+tâm\s+ngoại\s+ngữ|trung\s+tâm\s+anh\s+ngữ|trung\s+tâm|học\s+viện|công\s+ty\s+phần\s+mềm|công\s+ty\s+luật|công\s+ty\s+du\s+lịch|công\s+ty\s+vận\s+tải|công\s+ty|văn\s+phòng\s+luật|văn\s+phòng|điện\s+lạnh|sàn\s+bất\s+động\s+sản|bất\s+động\s+sản|garage|gara|studio|spa|salon\s+tóc|salon|barber|petshop|phòng\s+tập|shop\s+hoa|shop\s+thời\s+trang|shop\s+mỹ\s+phẩm|shop)\s+([^\d,.;!?]{2,55})/i;

const EXPLICIT_NAME_REGEX =
  /\b(?:tên\s+là|tên|thương\s+hiệu|hiệu)\s+([^\d,.;!?]{2,55})/i;

const SENTENCE_START_STOPWORDS = new Set([
  'minh',
  'toi',
  'em',
  'anh',
  'chi',
  'chung',
  'ben',
  'can',
  'muon',
  'lam',
  'web',
  'website',
  'mo',
  'cho',
  'de',
  'so',
  'sdt',
  'zalo',
]);

function cleanBrandCandidate(raw: string, detectedCity: string): string {
  let cleaned = raw
    .replace(VIETNAMESE_PHONE_REGEX, ' ')
    .replace(/[<>"'`\u0000-\u001F\u007F]/g, '')
    .trim();

  // Cut at natural Vietnamese boundary clauses (location/phone/intent)
  const clauseMatch = cleaned.match(TRAILING_CLAUSE_CUT_REGEX);
  if (clauseMatch && typeof clauseMatch.index === 'number' && clauseMatch.index >= 2) {
    cleaned = cleaned.slice(0, clauseMatch.index);
  }

  // Strip trailing city token if still present
  if (detectedCity) {
    const escapedCity = detectedCity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`(?:\\s+(?:ở|tại|tp\\.?))?\\s+${escapedCity}$`, 'i'), '');
  }

  cleaned = cleaned
    .replace(/[,.;:!?()\-–—]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length < 2) return '';
  if (cleaned.length > 60) {
    cleaned = cleaned.slice(0, 60).trim();
  }

  // Capitalize first character nicely when user typed lowercase entity prefix (e.g. "phòng khám nha khoa An Tâm")
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function extractBrandNameFromBrief(rawText: string, detectedCity: string): string {
  const withoutPhone = rawText.replace(VIETNAMESE_PHONE_REGEX, ' ').replace(/\s+/g, ' ').trim();

  // Priority 1: Explicit name marker ("tên là ...", "thương hiệu ...")
  const explicitMatch = withoutPhone.match(EXPLICIT_NAME_REGEX);
  if (explicitMatch?.[1]) {
    const candidate = cleanBrandCandidate(explicitMatch[1], detectedCity);
    if (candidate.length >= 2) return candidate;
  }

  // Priority 2: Business entity prefix + Brand Name ("Tiệm Nail Hoa Sen", "phòng khám nha khoa An Tâm")
  const entityMatch = withoutPhone.match(ENTITY_PREFIX_REGEX);
  if (entityMatch?.[0]) {
    const candidate = cleanBrandCandidate(entityMatch[0], detectedCity);
    if (candidate.length >= 3) return candidate;
  }

  // Priority 3: Consecutive Title-Cased words (e.g. "An Tâm Dental", "Mộc Bakery")
  const strippedIntro = withoutPhone.replace(LEADING_PRONOUN_STRIP_REGEX, '').trim();
  const normalizedCity = normalizeVietnameseText(detectedCity);
  const titleMatches = strippedIntro.match(
    /(?:[A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴÝỶỸ][^\s,.;!?]*)(?:\s+[A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴÝỶỸ0-9&][^\s,.;!?]*){0,4}/g
  );

  if (titleMatches) {
    for (const phrase of titleMatches) {
      const candidate = cleanBrandCandidate(phrase, detectedCity);
      const norm = normalizeVietnameseText(candidate);
      if (!norm || norm === normalizedCity) continue;
      const tokens = norm.split(' ').filter(Boolean);
      if (tokens.length === 1 && SENTENCE_START_STOPWORDS.has(tokens[0])) continue;
      if (candidate.length >= 2) return candidate;
    }
  }

  // Priority 4: Fallback first short segment before comma/clause
  const firstChunk = cleanBrandCandidate(strippedIntro.split(/[,.;!?]/)[0] || '', detectedCity);
  if (firstChunk.length >= 2 && firstChunk.length <= 48) {
    return firstChunk;
  }

  return '';
}

/**
 * Parses a single natural Vietnamese/English sentence into structured demo sandbox params (< 2ms).
 */
export function parseNaturalBrief(rawInput: string): ParsedNaturalBrief {
  const rawText = String(rawInput || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 400);

  const phone = extractVietnamesePhone(rawText);
  const { city } = extractVietnameseCity(rawText);
  const brandName = extractBrandNameFromBrief(rawText, city);

  const packMatch = matchPack(
    {
      industry: rawText,
      businessSummary: rawText,
      solutionNeed: rawText,
    },
    LIGHTWEIGHT_PACK_SUMMARIES
  );

  const matchedSlug = (
    LIGHTWEIGHT_PACK_META.some((m) => m.slug === packMatch.slug)
      ? packMatch.slug
      : 'ke-toan-luat'
  ) as SeedDemoPackSlug;

  const meta =
    LIGHTWEIGHT_PACK_META.find((m) => m.slug === matchedSlug) || LIGHTWEIGHT_PACK_META[0];

  let confidence = 0;
  if (packMatch.score >= 8) confidence += 40;
  else if (packMatch.score > 1) confidence += 20;
  if (brandName) confidence += 30;
  if (city) confidence += 15;
  if (phone) confidence += 15;

  return {
    rawText,
    brandName,
    phone,
    city,
    industrySlug: matchedSlug,
    industryLabelVi: meta.vi,
    industryLabelEn: meta.en,
    matchedKeywordsReason: packMatch.reason,
    confidence: Math.min(100, confidence),
  };
}
