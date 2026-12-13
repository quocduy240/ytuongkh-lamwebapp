import { FormStep, ValidationErrors } from '../types/ideaForm';

type ValidationErrorKey = keyof ValidationErrors;

const STEP_FIELD_ORDER: Record<FormStep, ValidationErrorKey[]> = {
  1: ['brandName', 'websiteType', 'templateReferenceUrl', 'industry'],
  2: ['referenceLinks', 'existingDomain'],
  3: ['fullName', 'phoneZalo', 'email'],
};

const ALL_FIELD_ORDER: ValidationErrorKey[] = [
  'brandName',
  'websiteType',
  'templateReferenceUrl',
  'industry',
  'referenceLinks',
  'existingDomain',
  'fullName',
  'phoneZalo',
  'email',
];

function hasErrorForKey(errors: ValidationErrors, key: ValidationErrorKey): boolean {
  const val = errors[key];
  if (!val) return false;
  if (typeof val === 'object') {
    return Object.keys(val).length > 0;
  }
  return Boolean(val);
}

export function resolveFirstErrorKey(errors: ValidationErrors, step?: FormStep): ValidationErrorKey | null {
  const orderedKeys = step ? [...STEP_FIELD_ORDER[step], ...ALL_FIELD_ORDER] : ALL_FIELD_ORDER;
  const seen = new Set<ValidationErrorKey>();
  for (const key of orderedKeys) {
    if (seen.has(key)) continue;
    seen.add(key);
    if (hasErrorForKey(errors, key)) {
      return key;
    }
  }
  return null;
}

function isFocusableInput(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLSelectElement
  );
}

export function scrollToFirstError(
  errors: ValidationErrors,
  step?: FormStep,
  fallbackScroll?: () => void
): void {
  const firstKey = resolveFirstErrorKey(errors, step);
  if (!firstKey) {
    fallbackScroll?.();
    return;
  }

  window.setTimeout(() => {
    let targetEl: HTMLElement | null = document.querySelector<HTMLElement>(
      `[data-field="${firstKey}"]`
    );
    if (!targetEl) {
      targetEl = document.getElementById(firstKey);
    }

    if (!targetEl) {
      fallbackScroll?.();
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scrollBehavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

    const rect = targetEl.getBoundingClientRect();
    if (rect.height > window.innerHeight * 0.6) {
      const headerEl = document.querySelector<HTMLElement>('header');
      const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 64;
      const top = Math.max(0, window.scrollY + rect.top - headerHeight - 12);
      window.scrollTo({ top, behavior: scrollBehavior });
    } else {
      targetEl.scrollIntoView({ behavior: scrollBehavior, block: 'center' });
    }

    if (firstKey === 'referenceLinks' && errors.referenceLinks) {
      const firstBrokenLinkId = Object.keys(errors.referenceLinks)[0];
      if (firstBrokenLinkId) {
        const linkInput = document.getElementById(`ref-url-${firstBrokenLinkId}`);
        if (isFocusableInput(linkInput)) {
          linkInput.focus({ preventScroll: true });
          return;
        }
      }
    }

    if (isFocusableInput(targetEl)) {
      targetEl.focus({ preventScroll: true });
      return;
    }

    const nestedInput = targetEl.querySelector(
      'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])'
    );
    if (isFocusableInput(nestedInput)) {
      nestedInput.focus({ preventScroll: true });
    }
  }, 60);
}
