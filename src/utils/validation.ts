import { IdeaFormData, Language, ValidationErrors } from '../types/ideaForm';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[0-9\s.\-()]{7,18}$/;
const HANDLE_REGEX = /^[@a-zA-Z0-9._\-:/]{3,64}$/;

export function isValidUrlLoose(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return false;
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.hostname.includes('.')
    );
  } catch {
    return false;
  }
}

export function normalizeSafeHttpUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || !isValidUrlLoose(trimmed)) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function validateStep1(data: IdeaFormData, lang: Language = 'vi'): ValidationErrors {
  const errors: ValidationErrors = {};
  const isEn = lang === 'en';

  if (!data.websiteType) {
    errors.websiteType = isEn
      ? 'Please choose a category (or select "Not sure / Need advice").'
      : 'Vui lòng chọn 1 loại hình phù hợp (hoặc chọn "Chưa rõ / Nhờ tư vấn").';
  }

  if (data.templateReferenceUrl.trim() && !isValidUrlLoose(data.templateReferenceUrl)) {
    errors.templateReferenceUrl = isEn
      ? 'Please paste a valid website link (e.g., https://example.com).'
      : 'Đường link web mẫu chưa đúng định dạng (ví dụ: https://tenweb.com).';
  }

  return errors;
}

export function validateStep2(data: IdeaFormData, lang: Language = 'vi'): ValidationErrors {
  const errors: ValidationErrors = {};
  const isEn = lang === 'en';

  if (data.domainStatus === 'have_domain' && !data.existingDomain.trim()) {
    errors.existingDomain = isEn
      ? 'Please enter the domain name you already own (e.g., yourcompany.com).'
      : 'Vui lòng nhập tên miền bạn đang sở hữu (ví dụ: tencongty.vn).';
  }

  const linkErrors: Record<string, string> = {};
  data.referenceLinks.forEach((link) => {
    if (link.url.trim() && !isValidUrlLoose(link.url)) {
      linkErrors[link.id] = isEn
        ? 'Invalid website URL format (e.g., https://example.com).'
        : 'Đường link chưa đúng định dạng website (ví dụ: https://tenweb.com).';
    }
  });

  if (Object.keys(linkErrors).length > 0) {
    errors.referenceLinks = linkErrors;
  }

  return errors;
}

function validateRequiredContact(
  data: IdeaFormData,
  lang: Language = 'vi'
): Pick<ValidationErrors, 'fullName' | 'phoneZalo'> {
  const errors: Pick<ValidationErrors, 'fullName' | 'phoneZalo'> = {};
  const isEn = lang === 'en';

  if (!data.fullName.trim()) {
    errors.fullName = isEn
      ? 'Please enter your full name so we know how to address you.'
      : 'Vui lòng nhập họ và tên để chúng tôi tiện xưng hô.';
  } else if (data.fullName.trim().length < 2) {
    errors.fullName = isEn
      ? 'Full name must be at least 2 characters.'
      : 'Họ và tên cần tối thiểu 2 ký tự.';
  }

  const channel = data.contactChannel || 'zalo';
  const contactVal = data.phoneZalo.trim();
  const allowsHandle = channel === 'messenger' || channel === 'telegram';

  if (!contactVal) {
    errors.phoneZalo = isEn
      ? 'Please enter your contact number or handle so we can send your Demo link.'
      : 'Vui lòng nhập số điện thoại hoặc tài khoản liên hệ để nhận link bản Demo.';
  } else if (allowsHandle) {
    if (!HANDLE_REGEX.test(contactVal) && !PHONE_REGEX.test(contactVal)) {
      errors.phoneZalo = isEn
        ? 'Please enter a valid username/link (e.g., @yourhandle, m.me/name) or phone number.'
        : 'Vui lòng nhập đúng tên tài khoản (vd: @ten_telegram, m.me/ten) hoặc số điện thoại.';
    }
  } else if (!PHONE_REGEX.test(contactVal)) {
    errors.phoneZalo = isEn
      ? 'Please enter a valid phone number (e.g., 0908 456 789 or +84 908 456 789).'
      : 'Số điện thoại chưa đúng định dạng (ví dụ: 0908 123 456).';
  }

  return errors;
}

export function validateStep3(data: IdeaFormData, lang: Language = 'vi'): ValidationErrors {
  const errors: ValidationErrors = {
    ...validateRequiredContact(data, lang),
  };
  const isEn = lang === 'en';

  const trimmedEmail = data.email.trim();
  if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = isEn
      ? 'Please enter a valid email address (e.g., hello@company.com).'
      : 'Địa chỉ email chưa hợp lệ (ví dụ: ten@congty.vn).';
  }

  return errors;
}

export function validateQuickIntake(data: IdeaFormData, lang: Language = 'vi'): ValidationErrors {
  const errors: ValidationErrors = {};
  const isEn = lang === 'en';

  if (!data.websiteType) {
    errors.websiteType = isEn
      ? 'Please pick what you need (or choose "Not sure, advise me").'
      : 'Vui lòng chọn nhu cầu của bạn (hoặc chọn "Chưa rõ, nhờ tư vấn").';
  }

  Object.assign(errors, validateRequiredContact(data, lang));
  return errors;
}

export function validatePartialIntake(data: IdeaFormData, lang: Language = 'vi'): ValidationErrors {
  return {
    ...validateRequiredContact(data, lang),
  };
}

export function hasErrors(errors: ValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}
