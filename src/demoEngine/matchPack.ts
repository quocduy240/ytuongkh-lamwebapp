import {
  isDemoThemeId,
  type DemoIndustryPackSummary,
  type DemoThemeId,
} from '../types/demoEngine';

export interface MatchPackInput {
  websiteType?: string;
  industry?: string;
  businessSummary?: string;
  solutionNeed?: string;
  visualStyle?: string;
}

export interface MatchPackResult {
  slug: string;
  themeId: DemoThemeId;
  score: number;
  reason: string;
}

interface KeywordRule {
  term: string;
  weight: number;
}

/**
 * Strips Vietnamese diacritics (including đ/Đ -> d) and normalizes punctuation to spaces
 * so accented, accentless, and abbreviated inputs match deterministically.
 */
export function normalizeVietnameseText(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const PACK_KEYWORDS: Record<string, readonly KeywordRule[]> = {
  'nha-khoa': [
    { term: 'nha khoa', weight: 10 },
    { term: 'rang ham mat', weight: 10 },
    { term: 'nieng rang', weight: 9 },
    { term: 'boc rang su', weight: 9 },
    { term: 'rang su', weight: 8 },
    { term: 'trong rang', weight: 8 },
    { term: 'implant', weight: 8 },
    { term: 'tay trang rang', weight: 8 },
    { term: 'cao voi rang', weight: 8 },
    { term: 'nho rang', weight: 8 },
    { term: 'dental', weight: 9 },
    { term: 'dentist', weight: 8 },
    { term: 'orthodont', weight: 7 },
    { term: 'nha si', weight: 8 },
    { term: 'rang', weight: 6 },
    { term: 'rhm', weight: 6 },
  ],
  'cafe-fnb': [
    { term: 'ca phe', weight: 10 },
    { term: 'cafe', weight: 10 },
    { term: 'coffee', weight: 10 },
    { term: 'tra sua', weight: 9 },
    { term: 'tra chanh', weight: 8 },
    { term: 'nha hang', weight: 9 },
    { term: 'quan an', weight: 9 },
    { term: 'quan nuoc', weight: 8 },
    { term: 'tiem banh', weight: 8 },
    { term: 'bakery', weight: 8 },
    { term: 'bistro', weight: 8 },
    { term: 'f&b', weight: 9 },
    { term: 'fnb', weight: 9 },
    { term: 'menu qr', weight: 8 },
    { term: 'do uong', weight: 7 },
    { term: 'an uong', weight: 7 },
    { term: 'am thuc', weight: 7 },
    { term: 'pho', weight: 4 },
    { term: 'bun', weight: 4 },
    { term: 'banh mi', weight: 7 },
  ],
  'nail-spa': [
    { term: 'nail', weight: 10 },
    { term: 'lam mong', weight: 10 },
    { term: 'tiem nail', weight: 10 },
    { term: 'spa', weight: 9 },
    { term: 'tham my vien', weight: 9 },
    { term: 'tham my', weight: 8 },
    { term: 'cham soc da', weight: 8 },
    { term: 'skincare', weight: 8 },
    { term: 'noi mi', weight: 9 },
    { term: 'phun xam', weight: 9 },
    { term: 'massage', weight: 8 },
    { term: 'goi dau duong sinh', weight: 9 },
    { term: 'salon toc', weight: 8 },
    { term: 'lam dep', weight: 7 },
    { term: 'beauty', weight: 7 },
    { term: 'triet long', weight: 8 },
    { term: 'mi', weight: 3 },
  ],
  'gym-yoga': [
    { term: 'gym', weight: 10 },
    { term: 'yoga', weight: 10 },
    { term: 'pilates', weight: 10 },
    { term: 'fitness', weight: 9 },
    { term: 'phong tap', weight: 9 },
    { term: 'the hinh', weight: 9 },
    { term: 'hlv ca nhan', weight: 8 },
    { term: 'personal trainer', weight: 8 },
    { term: 'kickboxing', weight: 8 },
    { term: 'boxing', weight: 7 },
    { term: 'zumba', weight: 8 },
    { term: 'aerobic', weight: 8 },
    { term: 'tap luyen', weight: 6 },
    { term: 'the thao', weight: 6 },
    { term: 'pt gym', weight: 9 },
  ],
  'garage-oto': [
    { term: 'gara', weight: 10 },
    { term: 'garage', weight: 10 },
    { term: 'o to', weight: 9 },
    { term: 'oto', weight: 9 },
    { term: 'sua xe', weight: 9 },
    { term: 'bao duong xe', weight: 9 },
    { term: 'rua xe', weight: 9 },
    { term: 'cham soc xe', weight: 9 },
    { term: 'detailing', weight: 9 },
    { term: 'dan phim cach nhiet', weight: 8 },
    { term: 'phu ceramic', weight: 8 },
    { term: 'thay lop', weight: 8 },
    { term: 'thay nhot', weight: 8 },
    { term: 'cuu ho', weight: 7 },
    { term: 'phu tung', weight: 7 },
    { term: 'xe hoi', weight: 9 },
    { term: 'xe may', weight: 7 },
    { term: 'xe', weight: 4 },
  ],
  'ke-toan-luat': [
    { term: 'ke toan', weight: 10 },
    { term: 'kiem toan', weight: 9 },
    { term: 'bao cao thue', weight: 10 },
    { term: 'thue', weight: 7 },
    { term: 'luat su', weight: 10 },
    { term: 'van phong luat', weight: 10 },
    { term: 'cong ty luat', weight: 10 },
    { term: 'phap ly', weight: 9 },
    { term: 'tu van phap luat', weight: 9 },
    { term: 'thanh lap cong ty', weight: 9 },
    { term: 'thanh lap doanh nghiep', weight: 9 },
    { term: 'giay phep kinh doanh', weight: 8 },
    { term: 'luat', weight: 8 },
    { term: 'accounting', weight: 9 },
    { term: 'law firm', weight: 9 },
    { term: 'legal', weight: 8 },
    { term: 'tax', weight: 7 },
    { term: 'dich vu doanh nghiep', weight: 7 },
  ],
  'noi-that-xay-dung': [
    { term: 'noi that', weight: 10 },
    { term: 'xay dung', weight: 10 },
    { term: 'kien truc', weight: 9 },
    { term: 'thi cong', weight: 9 },
    { term: 'thiet ke nha', weight: 9 },
    { term: 'xay nha', weight: 9 },
    { term: 'sua nha', weight: 9 },
    { term: 'cai tao nha', weight: 9 },
    { term: 'nha pho', weight: 8 },
    { term: 'biet thu', weight: 8 },
    { term: 'chung cu', weight: 7 },
    { term: 'can ho', weight: 7 },
    { term: 'interior', weight: 9 },
    { term: 'construction', weight: 9 },
    { term: 'architect', weight: 8 },
    { term: 'vat lieu xay dung', weight: 8 },
    { term: 'xay', weight: 5 },
    { term: 'go noi that', weight: 8 },
  ],
  'nong-san-thuc-duong': [
    { term: 'nong san', weight: 10 },
    { term: 'thuc duong', weight: 10 },
    { term: 'dac san', weight: 9 },
    { term: 'gao lut', weight: 9 },
    { term: 'hat dinh duong', weight: 9 },
    { term: 'mat ong', weight: 8 },
    { term: 'tra thao moc', weight: 8 },
    { term: 'trai cay', weight: 8 },
    { term: 'rau cu', weight: 8 },
    { term: 'thuc pham sach', weight: 8 },
    { term: 'nong trai', weight: 8 },
    { term: 'farm', weight: 7 },
    { term: 'macrobiotic', weight: 9 },
    { term: 'ngu coc', weight: 8 },
  ],
  'tiec-cuoi-su-kien': [
    { term: 'tiec cuoi', weight: 10 },
    { term: 'nha hang tiec cuoi', weight: 10 },
    { term: 'to chuc su kien', weight: 10 },
    { term: 'su kien', weight: 9 },
    { term: 'dam cuoi', weight: 10 },
    { term: 'cuoi hoi', weight: 10 },
    { term: 'cuoi', weight: 8 },
    { term: 'wedding', weight: 10 },
    { term: 'event', weight: 8 },
    { term: 'hoi nghi', weight: 8 },
    { term: 'gala', weight: 8 },
    { term: 'trang tri tiec', weight: 9 },
    { term: 'chup anh cuoi', weight: 9 },
    { term: 'studio cuoi', weight: 9 },
    { term: 'ao cuoi', weight: 9 },
    { term: 'sanh tiec', weight: 9 },
  ],
  'medical-clinic': [
    { term: 'phong kham da khoa', weight: 10 },
    { term: 'da khoa', weight: 9 },
    { term: 'benh vien', weight: 9 },
    { term: 'y te', weight: 8 },
    { term: 'nhi khoa', weight: 9 },
    { term: 'san phu khoa', weight: 9 },
    { term: 'da lieu', weight: 8 },
    { term: 'xet nghiem', weight: 8 },
    { term: 'kham suc khoe', weight: 8 },
    { term: 'kham benh', weight: 8 },
    { term: 'bac si', weight: 7 },
    { term: 'phong kham', weight: 7 },
    { term: 'clinic', weight: 7 },
    { term: 'medical', weight: 8 },
    { term: 'healthcare', weight: 8 },
    { term: 'nha thuoc', weight: 7 },
    { term: 'dong y', weight: 7 },
    { term: 'vat ly tri lieu', weight: 8 },
  ],
  'edtech-academy': [
    { term: 'trung tam', weight: 8 },
    { term: 'anh ngu', weight: 10 },
    { term: 'tieng anh', weight: 10 },
    { term: 'ielts', weight: 10 },
    { term: 'toeic', weight: 10 },
    { term: 'ngoai ngu', weight: 9 },
    { term: 'luyen thi', weight: 9 },
    { term: 'gia su', weight: 9 },
    { term: 'khoa hoc', weight: 9 },
    { term: 'dao tao', weight: 8 },
    { term: 'hoc vien', weight: 8 },
    { term: 'giao duc', weight: 9 },
    { term: 'truong hoc', weight: 9 },
    { term: 'mam non', weight: 8 },
    { term: 'day hoc', weight: 9 },
    { term: 'hoc truc tuyen', weight: 9 },
    { term: 'elearning', weight: 9 },
    { term: 'edtech', weight: 10 },
    { term: 'academy', weight: 8 },
    { term: 'hoc', weight: 4 },
    { term: 'stem', weight: 8 },
    { term: 'lap trinh', weight: 7 },
  ],
  'organic-store': [
    { term: 'organic', weight: 10 },
    { term: 'huu co', weight: 10 },
    { term: 'cua hang sach', weight: 9 },
    { term: 'sieu thi mini', weight: 8 },
    { term: 'my pham thien nhien', weight: 9 },
    { term: 'tinh dau', weight: 8 },
    { term: 'thao duoc', weight: 7 },
    { term: 'cua hang ban le', weight: 7 },
    { term: 'shop online', weight: 6 },
    { term: 'ban le', weight: 5 },
    { term: 'san pham thien nhien', weight: 8 },
  ],
  'bat-dong-san': [
    { term: 'bat dong san', weight: 12 },
    { term: 'bds', weight: 10 },
    { term: 'real estate', weight: 11 },
    { term: 'mua ban nha dat', weight: 11 },
    { term: 'nha dat', weight: 10 },
    { term: 'moi gioi nha dat', weight: 11 },
    { term: 'can ho chung cu', weight: 10 },
    { term: 'du an can ho', weight: 10 },
    { term: 'shophouse', weight: 10 },
    { term: 'dat nen', weight: 10 },
    { term: 'cho thue can ho', weight: 9 },
    { term: 'san giao dich bds', weight: 11 },
    { term: 'so hong', weight: 8 },
    { term: 'property', weight: 8 },
  ],
  'khach-san-homestay': [
    { term: 'khach san', weight: 12 },
    { term: 'homestay', weight: 12 },
    { term: 'resort', weight: 11 },
    { term: 'villa nghi duong', weight: 11 },
    { term: 'nghi duong', weight: 9 },
    { term: 'dat phong', weight: 10 },
    { term: 'hotel', weight: 11 },
    { term: 'bungalow', weight: 10 },
    { term: 'luu tru', weight: 9 },
    { term: 'farmstay', weight: 10 },
    { term: 'nha nghi', weight: 9 },
    { term: 'boutique hotel', weight: 11 },
  ],
  'du-lich-tour': [
    { term: 'du lich', weight: 11 },
    { term: 'tour', weight: 11 },
    { term: 'lu hanh', weight: 11 },
    { term: 'dat tour', weight: 11 },
    { term: 'travel', weight: 10 },
    { term: 'lich khoi hanh', weight: 10 },
    { term: 've may bay', weight: 8 },
    { term: 'lam visa', weight: 9 },
    { term: 'tour nuoc ngoai', weight: 11 },
    { term: 'team building', weight: 9 },
    { term: 'cong ty du lich', weight: 12 },
  ],
  'thu-y-petshop': [
    { term: 'thu y', weight: 12 },
    { term: 'petshop', weight: 12 },
    { term: 'pet shop', weight: 12 },
    { term: 'thu cung', weight: 11 },
    { term: 'cho meo', weight: 11 },
    { term: 'grooming', weight: 11 },
    { term: 'benh vien thu y', weight: 12 },
    { term: 'phong kham thu y', weight: 12 },
    { term: 'spa thu cung', weight: 12 },
    { term: 'thuc an cho meo', weight: 11 },
    { term: 'veterinary', weight: 11 },
    { term: 'vet clinic', weight: 11 },
  ],
  'salon-toc-barber': [
    { term: 'barber', weight: 12 },
    { term: 'barbershop', weight: 12 },
    { term: 'salon toc', weight: 12 },
    { term: 'cat toc', weight: 11 },
    { term: 'uon toc', weight: 11 },
    { term: 'nhuom toc', weight: 11 },
    { term: 'hair salon', weight: 12 },
    { term: 'tiem toc', weight: 11 },
    { term: 'tao mau toc', weight: 11 },
    { term: 'stylist toc', weight: 10 },
    { term: 'balayage', weight: 10 },
  ],
  'thoi-trang-localbrand': [
    { term: 'thoi trang', weight: 11 },
    { term: 'local brand', weight: 12 },
    { term: 'localbrand', weight: 12 },
    { term: 'streetwear', weight: 12 },
    { term: 'quan ao', weight: 11 },
    { term: 'shop quan ao', weight: 12 },
    { term: 'ao thun', weight: 10 },
    { term: 'vay dam', weight: 10 },
    { term: 'fashion', weight: 10 },
    { term: 'apparel', weight: 10 },
    { term: 'giay dep', weight: 9 },
    { term: 'tui xach', weight: 9 },
  ],
  'my-pham-skincare': [
    { term: 'my pham', weight: 12 },
    { term: 'duoc my pham', weight: 12 },
    { term: 'shop my pham', weight: 12 },
    { term: 'cosmetics', weight: 11 },
    { term: 'serum', weight: 10 },
    { term: 'kem chong nang', weight: 11 },
    { term: 'son moi', weight: 10 },
    { term: 'nuoc hoa', weight: 10 },
    { term: 'skincare', weight: 10 },
    { term: 'routine da', weight: 10 },
    { term: 'sua rua mat', weight: 10 },
  ],
  'nha-thuoc-tpcn': [
    { term: 'nha thuoc', weight: 12 },
    { term: 'nha thuoc gpp', weight: 13 },
    { term: 'hieu thuoc', weight: 12 },
    { term: 'duoc si', weight: 11 },
    { term: 'thuc pham chuc nang', weight: 12 },
    { term: 'tpcn', weight: 11 },
    { term: 'pharmacy', weight: 12 },
    { term: 'vitamin', weight: 9 },
    { term: 'bo sung suc khoe', weight: 9 },
    { term: 'thiet bi y te', weight: 10 },
    { term: 'don thuoc', weight: 10 },
  ],
  'vat-lieu-xay-dung': [
    { term: 'vat lieu xay dung', weight: 13 },
    { term: 'vlxd', weight: 12 },
    { term: 'gach op lat', weight: 12 },
    { term: 'thiet bi ve sinh', weight: 12 },
    { term: 'son nuoc', weight: 11 },
    { term: 'xi mang', weight: 11 },
    { term: 'sat thep', weight: 11 },
    { term: 'tong kho gach', weight: 12 },
    { term: 'keo dan gach', weight: 11 },
    { term: 'building materials', weight: 11 },
    { term: 'sanitaryware', weight: 11 },
  ],
  'dien-lanh-sua-chua': [
    { term: 'dien lanh', weight: 12 },
    { term: 've sinh may lanh', weight: 13 },
    { term: 'sua may lanh', weight: 12 },
    { term: 'sua dieu hoa', weight: 12 },
    { term: 'may lanh', weight: 10 },
    { term: 'dieu hoa', weight: 10 },
    { term: 'sua tu lanh', weight: 12 },
    { term: 'sua may giat', weight: 12 },
    { term: 'bom gas', weight: 10 },
    { term: 'dien nuoc', weight: 10 },
    { term: 'hvac', weight: 11 },
    { term: 'sua chua tai nha', weight: 11 },
  ],
  'van-tai-logistics': [
    { term: 'van tai', weight: 12 },
    { term: 'logistics', weight: 12 },
    { term: 'van chuyen', weight: 11 },
    { term: 'chanh xe', weight: 12 },
    { term: 'chuyen nha tron goi', weight: 13 },
    { term: 'chuyen nha', weight: 11 },
    { term: 'chuyen van phong', weight: 11 },
    { term: 'xe tai', weight: 10 },
    { term: 'freight', weight: 11 },
    { term: 'kho van', weight: 10 },
    { term: 'giao nhan hang', weight: 10 },
  ],
  'in-an-bao-bi': [
    { term: 'in an', weight: 12 },
    { term: 'xuong in', weight: 13 },
    { term: 'bao bi', weight: 12 },
    { term: 'in hop giay', weight: 12 },
    { term: 'in tem nhan', weight: 12 },
    { term: 'in decal', weight: 11 },
    { term: 'in offset', weight: 12 },
    { term: 'tui giay', weight: 10 },
    { term: 'printing', weight: 11 },
    { term: 'packaging', weight: 11 },
    { term: 'bang hieu quang cao', weight: 10 },
  ],
  'studio-chup-anh': [
    { term: 'studio chup anh', weight: 13 },
    { term: 'chup anh', weight: 11 },
    { term: 'chup hinh', weight: 11 },
    { term: 'quay phim', weight: 10 },
    { term: 'photography', weight: 11 },
    { term: 'lookbook', weight: 10 },
    { term: 'chup chan dung', weight: 11 },
    { term: 'chup anh san pham', weight: 12 },
    { term: 'phim truong', weight: 10 },
    { term: 'pre wedding', weight: 11 },
  ],
  'hoa-tuoi-qua-tang': [
    { term: 'hoa tuoi', weight: 12 },
    { term: 'shop hoa', weight: 12 },
    { term: 'tiem hoa', weight: 12 },
    { term: 'dien hoa', weight: 12 },
    { term: 'hoa khai truong', weight: 12 },
    { term: 'bo hoa', weight: 10 },
    { term: 'gio qua', weight: 11 },
    { term: 'qua tang', weight: 10 },
    { term: 'lan ho diep', weight: 11 },
    { term: 'florist', weight: 12 },
  ],
  'nha-hang-lau-nuong': [
    { term: 'lau nuong', weight: 13 },
    { term: 'quan nuong', weight: 12 },
    { term: 'quan lau', weight: 12 },
    { term: 'nha hang lau', weight: 12 },
    { term: 'nha hang nuong', weight: 12 },
    { term: 'bbq', weight: 11 },
    { term: 'buffet', weight: 11 },
    { term: 'hotpot', weight: 11 },
    { term: 'hai san', weight: 10 },
    { term: 'dat ban nha hang', weight: 11 },
    { term: 'nuong than hoa', weight: 12 },
  ],
  'tiem-banh-kem': [
    { term: 'banh kem', weight: 13 },
    { term: 'tiem banh kem', weight: 13 },
    { term: 'banh sinh nhat', weight: 13 },
    { term: 'banh ngot', weight: 11 },
    { term: 'pastry', weight: 11 },
    { term: 'bento cake', weight: 12 },
    { term: 'banh mousse', weight: 11 },
    { term: 'tiramisu', weight: 11 },
    { term: 'bakery', weight: 10 },
    { term: 'tiem banh', weight: 10 },
  ],
  'trung-tam-ngoai-ngu': [
    { term: 'trung tam ngoai ngu', weight: 13 },
    { term: 'trung tam anh ngu', weight: 13 },
    { term: 'trung tam tieng anh', weight: 13 },
    { term: 'luyen thi ielts', weight: 12 },
    { term: 'luyen thi toeic', weight: 12 },
    { term: 'ngoai ngu', weight: 11 },
    { term: 'tieng nhat', weight: 11 },
    { term: 'tieng han', weight: 11 },
    { term: 'tieng trung', weight: 11 },
    { term: 'language center', weight: 12 },
    { term: 'giao tiep tieng anh', weight: 12 },
  ],
  'cong-ty-phan-mem-saas': [
    { term: 'cong ty phan mem', weight: 13 },
    { term: 'phan mem', weight: 12 },
    { term: 'saas', weight: 12 },
    { term: 'software', weight: 11 },
    { term: 'erp', weight: 11 },
    { term: 'crm', weight: 11 },
    { term: 'cong ty cong nghe', weight: 12 },
    { term: 'chuyen doi so', weight: 11 },
    { term: 'cloud platform', weight: 11 },
    { term: 'it agency', weight: 11 },
    { term: 'tu dong hoa', weight: 10 },
  ],
};

const DEFAULT_SLUG_BY_WEBSITE_TYPE: Record<string, string> = {
  company_profile: 'ke-toan-luat',
  ecommerce: 'nong-san-thuc-duong',
  booking_service: 'nha-khoa',
  nail_spa: 'nail-spa',
  custom_webapp: 'edtech-academy',
  landing_page: 'noi-that-xay-dung',
  unsure: 'cafe-fnb',
};

function containsWholeTerm(paddedText: string, normalizedTerm: string): boolean {
  if (!paddedText || !normalizedTerm) return false;
  if (normalizedTerm.length <= 3 && !normalizedTerm.includes('&')) {
    return paddedText.includes(` ${normalizedTerm} `);
  }
  return paddedText.includes(` ${normalizedTerm} `) || paddedText.includes(normalizedTerm);
}

function resolveThemeId(
  pack: DemoIndustryPackSummary | undefined,
  visualStyle?: string
): DemoThemeId {
  if (visualStyle && isDemoThemeId(visualStyle)) {
    return visualStyle;
  }
  if (pack && pack.recommendedThemes.length > 0 && isDemoThemeId(pack.recommendedThemes[0])) {
    return pack.recommendedThemes[0];
  }
  return 'minimal_modern';
}

/**
 * Pure deterministic industry-pack matcher.
 * Priority:
 *  1. Keyword match on industry + businessSummary + solutionNeed (Vietnamese accented & accentless)
 *  2. Exact match on pack.suggestedWebsiteType === websiteType
 *  3. Default fallback by websiteType -> first available pack
 */
export function matchPack(
  input: MatchPackInput,
  packs: readonly DemoIndustryPackSummary[]
): MatchPackResult {
  if (!packs || packs.length === 0) {
    return {
      slug: 'nail-spa',
      themeId: resolveThemeId(undefined, input.visualStyle),
      score: 0,
      reason: 'fallback_empty_catalog',
    };
  }

  const normIndustry = normalizeVietnameseText(input.industry || '');
  const normSummary = normalizeVietnameseText(input.businessSummary || '');
  const normNeed = normalizeVietnameseText(input.solutionNeed || '');

  const paddedIndustry = normIndustry ? ` ${normIndustry} ` : '';
  const paddedSummary = normSummary ? ` ${normSummary} ` : '';
  const paddedNeed = normNeed ? ` ${normNeed} ` : '';
  const hasKeywordInput = Boolean(normIndustry || normSummary || normNeed);

  let bestPack: DemoIndustryPackSummary | null = null;
  let bestScore = 0;
  let bestMatchedTerms: string[] = [];

  if (hasKeywordInput) {
    for (const pack of packs) {
      let score = 0;
      const matchedTerms: string[] = [];
      const rules = PACK_KEYWORDS[pack.slug] || [];

      for (const rule of rules) {
        const term = normalizeVietnameseText(rule.term);
        if (!term) continue;
        let hit = false;
        if (paddedIndustry && containsWholeTerm(paddedIndustry, term)) {
          score += rule.weight * 2;
          hit = true;
        }
        if (paddedSummary && containsWholeTerm(paddedSummary, term)) {
          score += rule.weight * 1.5;
          hit = true;
        }
        if (paddedNeed && containsWholeTerm(paddedNeed, term)) {
          score += rule.weight;
          hit = true;
        }
        if (hit) {
          matchedTerms.push(rule.term);
        }
      }

      // Dynamic matching against pack's own industry name & slug (supports Admin-added packs)
      const dynamicTokens = [
        normalizeVietnameseText(pack.industry.vi),
        normalizeVietnameseText(pack.industry.en || ''),
        normalizeVietnameseText(pack.slug.replace(/-/g, ' ')),
      ].filter((t) => t.length >= 3);

      for (const dyn of dynamicTokens) {
        if (paddedIndustry && containsWholeTerm(paddedIndustry, dyn)) {
          score += 12;
          matchedTerms.push(dyn);
        } else if (paddedSummary && containsWholeTerm(paddedSummary, dyn)) {
          score += 9;
          matchedTerms.push(dyn);
        }
      }

      // Small tie-breaker bonus if suggestedWebsiteType also aligns
      if (score > 0 && input.websiteType && pack.suggestedWebsiteType === input.websiteType) {
        score += 2;
      }

      if (score > bestScore) {
        bestScore = score;
        bestPack = pack;
        bestMatchedTerms = matchedTerms;
      }
    }
  }

  if (bestPack && bestScore > 0) {
    return {
      slug: bestPack.slug,
      themeId: resolveThemeId(bestPack, input.visualStyle),
      score: Math.round(bestScore * 10) / 10,
      reason: `keyword_match:${bestMatchedTerms.slice(0, 3).join(',')}`,
    };
  }

  // Priority 2: Suggested website type match
  const rawType = (input.websiteType || '').trim().toLowerCase();
  if (rawType) {
    const preferredDefaultSlug = DEFAULT_SLUG_BY_WEBSITE_TYPE[rawType];
    if (preferredDefaultSlug) {
      const preferred = packs.find((p) => p.slug === preferredDefaultSlug);
      if (preferred) {
        return {
          slug: preferred.slug,
          themeId: resolveThemeId(preferred, input.visualStyle),
          score: 5,
          reason: `website_type_default:${rawType}`,
        };
      }
    }

    const bySuggested = packs.find((p) => p.suggestedWebsiteType === rawType);
    if (bySuggested) {
      return {
        slug: bySuggested.slug,
        themeId: resolveThemeId(bySuggested, input.visualStyle),
        score: 4,
        reason: `suggested_website_type:${rawType}`,
      };
    }
  }

  // Priority 3: Safe fallback to first pack
  const fallbackPack = packs[0];
  return {
    slug: fallbackPack.slug,
    themeId: resolveThemeId(fallbackPack, input.visualStyle),
    score: 1,
    reason: 'default_fallback',
  };
}
