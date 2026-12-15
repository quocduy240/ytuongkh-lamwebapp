/**
 * Privacy-Preserving Form Behavior Telemetry Tracker
 *
 * Strictly records aggregate interaction counters & durations ONLY
 * (NEVER stores individual keystrokes, typed text, or clipboard contents).
 */

import { useCallback, useEffect, useRef } from 'react';
import type { FocusEvent, KeyboardEvent, ClipboardEvent } from 'react';

export interface FormBehaviorTelemetry {
  totalFormMs: number;
  activeFocusMs: number;
  keystrokeCount: number;
  backspaceCount: number;
  pasteCount: number;
  fieldTouchCount: number;
  exploredPricing: boolean;
  exploredDemo: boolean;
  intakeMode: 'quick' | 'full';
}

const EXPLORED_PRICING_KEY = 'ytk_beh_explored_pricing';
const EXPLORED_DEMO_KEY = 'ytk_beh_explored_demo';

let memExploredPricing = false;
let memExploredDemo = false;

export function markBehaviorExploredPricing(): void {
  memExploredPricing = true;
  try {
    sessionStorage.setItem(EXPLORED_PRICING_KEY, '1');
  } catch {
    // Ignore storage restriction
  }
}

export function markBehaviorExploredDemo(): void {
  memExploredDemo = true;
  try {
    sessionStorage.setItem(EXPLORED_DEMO_KEY, '1');
  } catch {
    // Ignore storage restriction
  }
}

function readExploredPricing(): boolean {
  if (memExploredPricing) return true;
  try {
    return sessionStorage.getItem(EXPLORED_PRICING_KEY) === '1';
  } catch {
    return false;
  }
}

function readExploredDemo(): boolean {
  if (memExploredDemo) return true;
  try {
    return sessionStorage.getItem(EXPLORED_DEMO_KEY) === '1';
  } catch {
    return false;
  }
}

export interface FormBehaviorTrackerBinding {
  onFocusCapture: (e: FocusEvent<HTMLElement>) => void;
  onBlurCapture: (e: FocusEvent<HTMLElement>) => void;
  onKeyDownCapture: (e: KeyboardEvent<HTMLElement>) => void;
  onPasteCapture: (e: ClipboardEvent<HTMLElement>) => void;
}

export interface UseFormBehaviorTrackerResult {
  bindContainerProps: FormBehaviorTrackerBinding;
  markExploredPricing: () => void;
  markExploredDemo: () => void;
  getSnapshot: (intakeMode: 'quick' | 'full') => FormBehaviorTelemetry;
  reset: () => void;
}

function isTrackableField(target: EventTarget | null): target is HTMLElement {
  if (!target || typeof (target as HTMLElement).tagName !== 'string') return false;
  const tag = (target as HTMLElement).tagName.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function resolveFieldKey(el: HTMLElement): string {
  const id = el.getAttribute('id');
  if (id) return `id:${id}`;
  const name = el.getAttribute('name');
  if (name) return `name:${name}`;
  const testId = el.getAttribute('data-testid');
  if (testId) return `tid:${testId}`;
  return `tag:${el.tagName}`;
}

export function useFormBehaviorTracker(): UseFormBehaviorTrackerResult {
  const startedAtRef = useRef<number>(Date.now());
  const firstTouchAtRef = useRef<number | null>(null);
  const activeFocusStartRef = useRef<number | null>(null);
  const accumulatedFocusMsRef = useRef<number>(0);
  const keystrokeCountRef = useRef<number>(0);
  const backspaceCountRef = useRef<number>(0);
  const pasteCountRef = useRef<number>(0);
  const touchedFieldsRef = useRef<Set<string>>(new Set());

  const flushFocusInterval = useCallback(() => {
    if (activeFocusStartRef.current !== null) {
      const delta = Math.max(0, Date.now() - activeFocusStartRef.current);
      // Cap single focus interval at 5 minutes so idle background tabs don't inflate score
      accumulatedFocusMsRef.current += Math.min(delta, 300_000);
      activeFocusStartRef.current = null;
    }
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushFocusInterval();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [flushFocusInterval]);

  const onFocusCapture = useCallback((e: FocusEvent<HTMLElement>) => {
    if (!isTrackableField(e.target)) return;
    const now = Date.now();
    if (firstTouchAtRef.current === null) {
      firstTouchAtRef.current = now;
    }
    touchedFieldsRef.current.add(resolveFieldKey(e.target));
    if (activeFocusStartRef.current === null) {
      activeFocusStartRef.current = now;
    }
  }, []);

  const onBlurCapture = useCallback(
    (e: FocusEvent<HTMLElement>) => {
      if (!isTrackableField(e.target)) return;
      flushFocusInterval();
    },
    [flushFocusInterval]
  );

  const onKeyDownCapture = useCallback((e: KeyboardEvent<HTMLElement>) => {
    if (!isTrackableField(e.target)) return;
    if (firstTouchAtRef.current === null) {
      firstTouchAtRef.current = Date.now();
    }
    if (e.key === 'Backspace' || e.key === 'Delete') {
      backspaceCountRef.current += 1;
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      keystrokeCountRef.current += 1;
    }
  }, []);

  const onPasteCapture = useCallback((e: ClipboardEvent<HTMLElement>) => {
    if (!isTrackableField(e.target)) return;
    if (firstTouchAtRef.current === null) {
      firstTouchAtRef.current = Date.now();
    }
    pasteCountRef.current += 1;
  }, []);

  const getSnapshot = useCallback(
    (intakeMode: 'quick' | 'full'): FormBehaviorTelemetry => {
      const now = Date.now();
      let liveFocusMs = accumulatedFocusMsRef.current;
      if (activeFocusStartRef.current !== null) {
        liveFocusMs += Math.min(Math.max(0, now - activeFocusStartRef.current), 300_000);
      }
      const originTs = firstTouchAtRef.current ?? startedAtRef.current;
      const totalFormMs = Math.max(0, Math.min(3_600_000, now - originTs));

      return {
        totalFormMs: Math.round(totalFormMs),
        activeFocusMs: Math.round(Math.min(3_600_000, liveFocusMs)),
        keystrokeCount: Math.min(50_000, keystrokeCountRef.current),
        backspaceCount: Math.min(10_000, backspaceCountRef.current),
        pasteCount: Math.min(500, pasteCountRef.current),
        fieldTouchCount: Math.min(50, touchedFieldsRef.current.size),
        exploredPricing: readExploredPricing(),
        exploredDemo: readExploredDemo(),
        intakeMode,
      };
    },
    []
  );

  const reset = useCallback(() => {
    startedAtRef.current = Date.now();
    firstTouchAtRef.current = null;
    activeFocusStartRef.current = null;
    accumulatedFocusMsRef.current = 0;
    keystrokeCountRef.current = 0;
    backspaceCountRef.current = 0;
    pasteCountRef.current = 0;
    touchedFieldsRef.current.clear();
  }, []);

  return {
    bindContainerProps: {
      onFocusCapture,
      onBlurCapture,
      onKeyDownCapture,
      onPasteCapture,
    },
    markExploredPricing: markBehaviorExploredPricing,
    markExploredDemo: markBehaviorExploredDemo,
    getSnapshot,
    reset,
  };
}
