/**
 * Pure-Code Behavioral Lead Intent & Priority Scorer (< 5ms, 0 LLM tokens, 100% Web Standards)
 *
 * Classifies incoming submissions into 4 actionable tiers:
 *  - P1_URGENT (80..100)     -> CRM 'vip', auto-demo + instant admin alert + optional VIP AI enrichment
 *  - P2_GENUINE (55..79)     -> CRM 'high', auto-demo + instant admin alert
 *  - P3_EXPLORING (30..54)   -> CRM 'standard', auto-demo only (no noisy alert)
 *  - P4_NOISE_TEST (0..29)   -> CRM 'standard' + noise flag (blocks KV/D1 auto-demo & alerts)
 */

import type { FormBehaviorTelemetry } from '../utils/formBehaviorTracker.ts';

export type LeadIntentTier = 'P1_URGENT' | 'P2_GENUINE' | 'P3_EXPLORING' | 'P4_NOISE_TEST';

export interface LeadIntentAssessment {
  score: number;
  tier: LeadIntentTier;
  crmPriority: 'vip' | 'high' | 'standard';
  vipTag?: 'P1_HOT_VIP';
  autoProvisionAllowed: boolean;
  shouldAlertAdmin: boolean;
  flags: string[];
  summaryReasonVi: string;
}

export interface LeadIntentInput {
  phoneZalo?: string;
  email?: string;
  fullName?: string;
  brandName?: string;
  industry?: string;
  websiteType?: string;
  packageScope?: string;
  contractValueVnd?: number;
  clientVisionSummary?: string;
  existingDomain?: string;
  timeline?: string;
  referralCode?: string;
  elapsedSeconds?: number;
  behaviorTelemetry?: Partial<FormBehaviorTelemetry> | null;
  // v5 Funnel & BOFU signals
  sourceAuditId?: string;
  bofuReadPct?: number;
  stakeholderViews?: number;
  starterKitPaid?: boolean;
}

const NOISE_EXACT_REGEX =
  /^(test|test\d+|thu|thử|demo|demo\d+|abc|abcd|abcdef|xyz|asdf|asdfg|qwer|qwerty|123|1234|12345|123456|aaa+|ok|okay|khong|không|none|null|n\/a|test\s+thu|thử\s+thôi|diền\s+thử|điền\s+thử|test\s+web|test\s+form)$/i;

const REPEATED_CHAR_REGEX = /(.)\1{4,}/;

const KEYBOARD_MASH_REGEX = /^(asdf|qwer|zxcv|hjkl|uiop|12345|09876)/i;

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
  'throwawaymail.com',
  'test.com',
  'example.com',
  'abc.com',
]);

const FAKE_PHONE_PATTERNS = new Set([
  '0900000000',
  '0911111111',
  '0987654321',
  '0123456789',
  '0912345678',
  '0901234567',
  '0888888888',
  '0999999999',
  '0333333333',
  '0777777777',
  '0000000000',
  '1111111111',
  '1234567890',
]);

const STRICT_FAKE_PHONES = new Set([
  '0900000000',
  '0987654321',
  '0123456789',
  '0000000000',
  '1111111111',
  '1234567890',
]);

function clampInt(val: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function normalizeVnPhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('84') && digits.length === 11) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function inspectVietnamesePhone(rawPhone: string): {
  status: 'valid' | 'fake' | 'invalid';
  normalized: string;
} {
  const normalized = normalizeVnPhoneDigits(rawPhone || '');
  if (!normalized) return { status: 'invalid', normalized: '' };

  if (STRICT_FAKE_PHONES.has(normalized)) {
    return { status: 'fake', normalized };
  }

  // >= 6 identical consecutive digits (e.g., 0900000012, 0988888888)
  if (/(\d)\1{5,}/.test(normalized)) {
    return { status: 'fake', normalized };
  }

  // Sequential ascending/descending 8+ digit runs (e.g., 0123456789, 0987654321)
  if (normalized.length >= 9 && ('0123456789'.includes(normalized) || '9876543210'.includes(normalized))) {
    return { status: 'fake', normalized };
  }

  // Standard Vietnamese mobile prefixes: 03x, 05x, 07x, 08x, 09x (10 digits)
  if (/^0[35789]\d{8}$/.test(normalized)) {
    if (FAKE_PHONE_PATTERNS.has(normalized)) {
      return { status: 'fake', normalized };
    }
    return { status: 'valid', normalized };
  }

  // Valid landline (02x, 10-11 digits) or international phone (10-15 digits)
  if (/^02\d{8,9}$/.test(normalized)) {
    return { status: 'valid', normalized };
  }

  return { status: 'invalid', normalized };
}

function isNoiseOrGibberish(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (NOISE_EXACT_REGEX.test(trimmed)) return true;
  if (REPEATED_CHAR_REGEX.test(trimmed)) return true;
  if (trimmed.length <= 8 && KEYBOARD_MASH_REGEX.test(trimmed)) return true;
  return false;
}

function countDistinctMeaningfulWords(text: string): number {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2);
  return new Set(words).size;
}

function isValidRealEmail(rawEmail: string): boolean {
  const clean = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) return false;
  const domain = clean.split('@')[1] || '';
  if (!domain || DISPOSABLE_EMAIL_DOMAINS.has(domain)) return false;
  return true;
}

function isValidDomainLike(rawDomain: string): boolean {
  const clean = rawDomain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0];
  if (!clean || clean.length < 4) return false;
  if (clean === 'localhost' || clean.includes('example.com') || clean.includes('test.com')) {
    return false;
  }
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(clean);
}

/**
 * Pure deterministic Behavioral Intent Scorer (0..100).
 * Always executes in < 5ms with zero network or LLM calls.
 */
export function evaluateLeadIntent(input: LeadIntentInput): LeadIntentAssessment {
  const flags: string[] = [];
  const reasons: string[] = [];

  const phone = String(input.phoneZalo || '').trim();
  const email = String(input.email || '').trim();
  const fullName = String(input.fullName || '').trim();
  const brandName = String(input.brandName || '').trim();
  const summary = String(input.clientVisionSummary || '').trim();
  const existingDomain = String(input.existingDomain || '').trim();
  const packageScope = String(input.packageScope || '').trim();
  const timeline = String(input.timeline || '').trim();
  const referralCode = String(input.referralCode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 40);
  const contractValueVnd = clampInt(input.contractValueVnd, 0, 5_000_000_000, 0);

  const rawTelemetry = input.behaviorTelemetry || null;
  const hasTelemetry = Boolean(rawTelemetry && typeof rawTelemetry === 'object');
  const activeFocusMs = hasTelemetry
    ? clampInt(rawTelemetry?.activeFocusMs, 0, 3_600_000, 0)
    : clampInt((input.elapsedSeconds || 0) * 1000, 0, 3_600_000, 0);
  const totalFormMs = hasTelemetry
    ? clampInt(rawTelemetry?.totalFormMs, 0, 3_600_000, activeFocusMs)
    : activeFocusMs;
  const keystrokeCount = clampInt(rawTelemetry?.keystrokeCount, 0, 50_000, 0);
  const backspaceCount = clampInt(rawTelemetry?.backspaceCount, 0, 10_000, 0);
  const pasteCount = clampInt(rawTelemetry?.pasteCount, 0, 500, 0);
  const fieldTouchCount = clampInt(rawTelemetry?.fieldTouchCount, 0, 50, 0);
  const exploredPricing = Boolean(rawTelemetry?.exploredPricing);
  const exploredDemo = Boolean(rawTelemetry?.exploredDemo);
  const intakeMode: 'quick' | 'full' = rawTelemetry?.intakeMode === 'full' ? 'full' : 'quick';

  let score = 0;

  // =========================================================================
  // GROUP A — Real Human Typing & Interaction Behavior (Max 35 pts)
  // =========================================================================
  const totalTypedChars = fullName.length + brandName.length + summary.length + phone.length;
  if (activeFocusMs >= 25_000) {
    score += 15;
    flags.push('deep_focus_time');
  } else if (activeFocusMs >= 8_000) {
    score += 8;
    flags.push('moderate_focus_time');
  } else if (hasTelemetry && activeFocusMs < 2_000 && totalTypedChars >= 20) {
    score -= 10;
    flags.push('rushed_or_autofill_burst');
  } else if (totalFormMs > 0 && totalFormMs < 3_500 && hasTelemetry) {
    score -= 5;
    flags.push('very_fast_submit');
  }

  if (backspaceCount >= 2 && keystrokeCount >= 15) {
    score += 10;
    flags.push('thoughtful_typing');
    reasons.push('gõ & chỉnh sửa tự nhiên');
  } else if (keystrokeCount >= 12) {
    score += 5;
    flags.push('manual_keystrokes');
  }

  if (hasTelemetry) {
    if (pasteCount === 0) {
      score += 5;
      flags.push('zero_paste');
    } else if (pasteCount <= 1 && keystrokeCount >= 10) {
      score += 3;
      flags.push('low_paste_ratio');
    } else if (pasteCount >= 3 && keystrokeCount < 10) {
      score -= 8;
      flags.push('heavy_paste_spam');
    }
  }

  if (fieldTouchCount >= 4) {
    score += 5;
    flags.push('multi_field_engagement');
  } else if (fieldTouchCount >= 3) {
    score += 3;
  }

  // =========================================================================
  // GROUP B — Data Quality & Noise / Test Detection (Max 40 pts)
  // =========================================================================
  const phoneCheck = inspectVietnamesePhone(phone);
  if (phoneCheck.status === 'valid') {
    score += 15;
    flags.push('valid_vn_phone');
    reasons.push('SĐT VN hợp lệ');
  } else if (phoneCheck.status === 'fake') {
    score -= 30;
    flags.push('fake_phone');
    reasons.push('SĐT giả/lặp số');
  } else if (phone.length > 0) {
    flags.push('unverified_phone_format');
  }

  const brandNoise = isNoiseOrGibberish(brandName);
  const nameNoise = isNoiseOrGibberish(fullName);
  const summaryNoise = isNoiseOrGibberish(summary);

  if (brandNoise || nameNoise) {
    score -= 35;
    flags.push('gibberish_or_test');
    reasons.push('tên/thương hiệu có dấu hiệu điền thử');
  } else {
    const brandWords = countDistinctMeaningfulWords(brandName || fullName);
    if (brandWords >= 2 && (brandName || fullName).length >= 5) {
      score += 10;
      flags.push('clear_brand_identity');
      reasons.push('tên thương hiệu rõ ràng');
    } else if ((brandName || fullName).length >= 3) {
      score += 4;
    }
  }

  if (summaryNoise) {
    score -= 10;
    flags.push('noise_summary');
  } else {
    const distinctSummaryWords = countDistinctMeaningfulWords(summary);
    if (summary.length >= 90 && distinctSummaryWords >= 14) {
      score += 15;
      flags.push('detailed_brief');
      reasons.push('mô tả nhu cầu chi tiết');
    } else if (summary.length >= 20 && distinctSummaryWords >= 4) {
      score += 8;
      flags.push('brief_summary');
    }
  }

  // =========================================================================
  // GROUP C — Commercial Readiness & Urgency Signals (Max 25 pts)
  // =========================================================================
  if (intakeMode === 'full') {
    score += 8;
    flags.push('full_3step_intake');
    reasons.push('điền đủ 3 bước');
  }

  const hasValidDomain = isValidDomainLike(existingDomain);
  const hasRealEmail = isValidRealEmail(email);
  if (hasValidDomain || hasRealEmail) {
    score += 7;
    if (hasValidDomain) {
      flags.push('has_domain');
      reasons.push('có tên miền hiện tại');
    }
    if (hasRealEmail) {
      flags.push('valid_email');
    }
  }

  if (exploredPricing || exploredDemo) {
    score += 5;
    if (exploredPricing) {
      flags.push('explored_pricing');
      reasons.push('đã xem bảng giá');
    }
    if (exploredDemo) {
      flags.push('explored_demo');
      reasons.push('đã xem mẫu ngành');
    }
  }

  const hasBudgetOrTimeline =
    contractValueVnd > 0 ||
    (packageScope.length >= 4 && !/chưa rõ|unsure/i.test(packageScope)) ||
    (timeline.length >= 2 && !/chưa rõ|unsure|flexible/i.test(timeline));
  if (hasBudgetOrTimeline) {
    score += 5;
    flags.push('clear_budget_or_timeline');
  }

  // Client referral trust bonus (+10 pts): referred clients convert significantly higher than cold traffic
  if (/^[A-Z0-9_-]{4,40}$/.test(referralCode)) {
    score += 10;
    flags.push('client_referral');
    reasons.push('khách được đối tác giới thiệu');
  }

  // v5 Funnel & BOFU high-intent signals
  const sourceAuditId = String(input.sourceAuditId || '').trim();
  if (/^(?:xray|xcmp)-[a-z0-9]{6,20}$/i.test(sourceAuditId)) {
    score += 12;
    flags.push('from_xray_audit');
    reasons.push('đi từ báo cáo X-Quang / So găng đối thủ');
  }

  const bofuReadPct = clampInt(input.bofuReadPct, 0, 100, 0);
  if (bofuReadPct >= 60) {
    score += 10;
    flags.push('bofu_article_engaged');
    reasons.push(`đọc sâu bài BOFU (${bofuReadPct}%)`);
  }

  const stakeholderViews = clampInt(input.stakeholderViews, 0, 100, 0);
  if (stakeholderViews >= 2) {
    score += 15;
    flags.push('multi_stakeholder_review');
    reasons.push(`có ${stakeholderViews} thiết bị/sếp cùng xem`);
  }

  const starterKitPaid = input.starterKitPaid === true;

  // Clamp final score to [0, 100]
  let finalScore = Math.max(0, Math.min(100, Math.round(score)));
  let vipTag: 'P1_HOT_VIP' | undefined;

  if (starterKitPaid) {
    finalScore = Math.max(finalScore, 92);
    vipTag = 'P1_HOT_VIP';
    flags.push('starter_kit_paid_vip');
    reasons.unshift('đã mua gói Starter Kit $10 (VIP)');
  }

  let tier: LeadIntentTier;
  let crmPriority: 'vip' | 'high' | 'standard';
  let autoProvisionAllowed: boolean;
  let shouldAlertAdmin: boolean;

  if (finalScore >= 80 || starterKitPaid) {
    tier = 'P1_URGENT';
    crmPriority = 'vip';
    autoProvisionAllowed = true;
    shouldAlertAdmin = true;
  } else if (finalScore >= 55) {
    tier = 'P2_GENUINE';
    crmPriority = 'high';
    autoProvisionAllowed = true;
    shouldAlertAdmin = true;
  } else if (finalScore >= 30) {
    tier = 'P3_EXPLORING';
    crmPriority = 'standard';
    autoProvisionAllowed = true;
    shouldAlertAdmin = false;
  } else {
    tier = 'P4_NOISE_TEST';
    crmPriority = 'standard';
    autoProvisionAllowed = false;
    shouldAlertAdmin = false;
  }

  const tierPrefix: Record<LeadIntentTier, string> = {
    P1_URGENT: 'Khách cần gấp (VIP)',
    P2_GENUINE: 'Khách có nhu cầu thật',
    P3_EXPLORING: 'Khách đang tham khảo',
    P4_NOISE_TEST: 'Nghi ngờ điền thử / dữ liệu nhiễu',
  };

  const summaryReasonVi =
    reasons.length > 0
      ? `${tierPrefix[tier]} (${finalScore}/100): ${reasons.slice(0, 4).join(', ')}.`
      : `${tierPrefix[tier]} (${finalScore}/100).`;

  return {
    score: finalScore,
    tier,
    crmPriority,
    ...(vipTag ? { vipTag } : {}),
    autoProvisionAllowed,
    shouldAlertAdmin,
    flags,
    summaryReasonVi,
  };
}
