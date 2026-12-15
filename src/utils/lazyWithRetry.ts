import { type ComponentType, lazy, type LazyExoticComponent } from 'react';

const CHUNK_RELOAD_STORAGE_KEY = 'dvw_chunk_reload_ts';
const CHUNK_RELOAD_COOLDOWN_MS = 30_000;

const CHUNK_ERROR_PATTERNS = [
  'failed to fetch dynamically imported module',
  'importing a module script failed',
  'error loading dynamically imported module',
  'loading chunk',
  'chunkloaderror',
  'unable to preload css',
];

/**
 * Detects stale-chunk / dynamic ESM import errors across Chromium, Safari/WebKit, and Firefox
 * (typically triggered when an open tab tries to load a Vite chunk hash replaced by a newer deploy).
 */
export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message?: unknown }).message ?? '')
          : '';

  if (!message) return false;
  const lower = message.toLowerCase();
  return CHUNK_ERROR_PATTERNS.some((pattern) => lower.includes(pattern));
}

/**
 * Performs a single guarded page reload to pick up the newest index.html & Vite asset manifest.
 * Uses a 30s sessionStorage cooldown so offline users never hit an infinite reload loop.
 */
export function recoverFromStaleChunkOnce(_reason?: string): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const now = Date.now();
    const lastTs = Number(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || '0');
    if (Number.isFinite(lastTs) && lastTs > 0 && now - lastTs < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
  } catch {
    // sessionStorage unavailable (private browsing / strict WebView): still avoid loop via window flag
    const win = window as unknown as { __dvwChunkReloadTriggered?: boolean };
    if (win.__dvwChunkReloadTriggered) return false;
    win.__dvwChunkReloadTriggered = true;
  }

  window.location.reload();
  return true;
}

/**
 * Registers Vite's official `vite:preloadError` listener once at application startup
 * so any dynamic import failure (even in nested chunks) recovers cleanly without crashing the UI.
 */
export function installVitePreloadErrorGuard(): void {
  if (typeof window === 'undefined') return;
  const win = window as unknown as { __dvwPreloadGuardInstalled?: boolean };
  if (win.__dvwPreloadGuardInstalled) return;
  win.__dvwPreloadGuardInstalled = true;

  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    recoverFromStaleChunkOnce('vite:preloadError');
  });
}

/**
 * Drop-in replacement for `React.lazy` with:
 *  1. One silent retry after 350ms (recovers transient mobile / Zalo network drops without reload).
 *  2. Automatic one-time page reload on stale-deploy chunk 404/MIME mismatch.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  chunkName?: string
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      if (!isChunkLoadError(firstErr)) {
        throw firstErr;
      }

      // Brief retry handles transient connectivity blips before deciding it is a stale deploy
      await new Promise((resolve) => setTimeout(resolve, 350));

      try {
        return await importer();
      } catch (secondErr) {
        if (isChunkLoadError(secondErr) && recoverFromStaleChunkOnce(chunkName)) {
          // Hold suspense cleanly while the browser navigates to the fresh build
          return await new Promise<{ default: T }>(() => {});
        }
        throw secondErr;
      }
    }
  });
}
