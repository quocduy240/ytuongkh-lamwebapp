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
