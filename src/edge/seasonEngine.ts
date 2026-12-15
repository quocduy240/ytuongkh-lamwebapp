/**
 * Pure Web Standard 4-Season Theme Engine (Xuân · Hạ · Thu · Đông)
 * Shared deterministically between:
 *  - Cloudflare Workers Edge SSR (HTMLRewriter zero-FOUC injection)
 *  - Cloudflare KV + Edge API (/api/edge/season-state & /api/edge/season-config)
 *  - Browser Client React Context (zero-disruption smooth theme transitions)
 *
 * Zero Node.js built-ins, zero DOM dependencies, < 1ms execution.
 */

import type {
  SeasonalThemeConfig,
  SeasonalThemeMode,
  SeasonId,
  SeasonTimeWindow,
} from '../types/ideaForm.ts';

export const SEASON_ORDER: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_KV_STORAGE_KEY = 'site:season_theme_config:v1';

export const DEFAULT_EDGE_SEASON_CONFIG: SeasonalThemeConfig = {
  enabled: true,
  mode: 'time_schedule',
  intervalMinutes: 1,
  enabledSeasons: ['spring', 'summer', 'autumn', 'winter'],
  fixedSeason: 'spring',
  timeWindows: [
    { season: 'spring', startTime: '05:00', endTime: '10:59' },
    { season: 'summer', startTime: '11:00', endTime: '15:59' },
    { season: 'autumn', startTime: '16:00', endTime: '20:59' },
    { season: 'winter', startTime: '21:00', endTime: '04:59' },
  ],
  timezone: 'Asia/Ho_Chi_Minh',
  allowManualSwitch: true,
  enableAmbientParticles: false,
  syncWithCloudflareEdge: true,
  cycleAnchorMs: 1735689600000,
};

export interface ResolvedSeasonState {
  season: SeasonId;
  nextSeason: SeasonId;
  remainingMs: number;
  intervalMs: number;
  serverNowMs: number;
  mode: SeasonalThemeMode;
  enabled: boolean;
  config: SeasonalThemeConfig;
  edgeColo?: string;
  edgeTimezone?: string;
  kvBacked?: boolean;
  runtime?: string;
}

const VALID_SEASON_SET = new Set<string>(SEASON_ORDER);
const VALID_MODE_SET = new Set<string>([
  'interval_cycle',
  'time_schedule',
  'calendar_schedule',
  'fixed',
]);
const TIME_HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidSeasonId(val: unknown): val is SeasonId {
  return typeof val === 'string' && VALID_SEASON_SET.has(val);
}

export function sanitizeSeasonalThemeConfig(
  raw?: Partial<SeasonalThemeConfig> | null
): SeasonalThemeConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_EDGE_SEASON_CONFIG };
  }

  const enabled = typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_EDGE_SEASON_CONFIG.enabled;
  const rawModeStr: string = typeof raw.mode === 'string' ? raw.mode : '';
  const normalizedMode = rawModeStr === 'time_windows' ? 'time_schedule' : rawModeStr;
  const mode: SeasonalThemeMode =
    normalizedMode && VALID_MODE_SET.has(normalizedMode)
      ? (normalizedMode as SeasonalThemeMode)
      : DEFAULT_EDGE_SEASON_CONFIG.mode;

  const numInterval = Number(raw.intervalMinutes);
  const intervalMinutes =
    Number.isFinite(numInterval) && numInterval >= 0.25 && numInterval <= 1440
      ? Math.round(numInterval * 100) / 100
      : DEFAULT_EDGE_SEASON_CONFIG.intervalMinutes;

  const dedupedSeasons: SeasonId[] = [];
  if (Array.isArray(raw.enabledSeasons)) {
    for (const s of raw.enabledSeasons) {
      if (isValidSeasonId(s) && !dedupedSeasons.includes(s)) {
        dedupedSeasons.push(s);
      }
    }
  }
  const enabledSeasons =
    dedupedSeasons.length > 0 ? dedupedSeasons : [...DEFAULT_EDGE_SEASON_CONFIG.enabledSeasons];

  const fixedSeason: SeasonId = isValidSeasonId(raw.fixedSeason)
    ? raw.fixedSeason
    : DEFAULT_EDGE_SEASON_CONFIG.fixedSeason;

  const cleanWindows: SeasonTimeWindow[] = [];
  if (Array.isArray(raw.timeWindows)) {
    for (const win of raw.timeWindows) {
      if (
        win &&
        typeof win === 'object' &&
        isValidSeasonId(win.season) &&
        typeof win.startTime === 'string' &&
        typeof win.endTime === 'string' &&
        TIME_HHMM_RE.test(win.startTime.trim()) &&
        TIME_HHMM_RE.test(win.endTime.trim())
      ) {
        cleanWindows.push({
          season: win.season,
          startTime: win.startTime.trim(),
          endTime: win.endTime.trim(),
        });
      }
    }
  }
  const timeWindows =
    cleanWindows.length > 0 ? cleanWindows : DEFAULT_EDGE_SEASON_CONFIG.timeWindows;

  const tzCandidate = typeof raw.timezone === 'string' ? raw.timezone.trim() : '';
  const timezone = isValidIanaTimezone(tzCandidate)
    ? tzCandidate
    : DEFAULT_EDGE_SEASON_CONFIG.timezone;

  const anchorNum = Number(raw.cycleAnchorMs);
  const cycleAnchorMs =
    Number.isFinite(anchorNum) && anchorNum > 0
      ? Math.floor(anchorNum)
      : DEFAULT_EDGE_SEASON_CONFIG.cycleAnchorMs;

  return {
    enabled,
    mode,
    intervalMinutes,
    enabledSeasons,
    fixedSeason,
    timeWindows,
    timezone,
    allowManualSwitch:
      typeof raw.allowManualSwitch === 'boolean'
        ? raw.allowManualSwitch
        : DEFAULT_EDGE_SEASON_CONFIG.allowManualSwitch,
    enableAmbientParticles:
      typeof raw.enableAmbientParticles === 'boolean'
        ? raw.enableAmbientParticles
        : DEFAULT_EDGE_SEASON_CONFIG.enableAmbientParticles,
    syncWithCloudflareEdge:
      typeof raw.syncWithCloudflareEdge === 'boolean'
        ? raw.syncWithCloudflareEdge
        : DEFAULT_EDGE_SEASON_CONFIG.syncWithCloudflareEdge,
    cycleAnchorMs,
  };
}

function isValidIanaTimezone(tz: string): boolean {
  if (!tz || tz.length > 64) return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function parseMinutesOfDay(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  return Number(hStr) * 60 + Number(mStr);
}

function getZonedTimeParts(nowMs: number, timezone: string): {
  month: number; // 1-12
  minutesOfDay: number; // 0-1439
  seconds: number;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      month: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date(nowMs));
    const month = Number(parts.find((p) => p.type === 'month')?.value || '1');
    const hour = Number(parts.find((p) => p.type === 'hour')?.value || '0') % 24;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value || '0');
    const seconds = Number(parts.find((p) => p.type === 'second')?.value || '0');
    return {
      month,
      minutesOfDay: hour * 60 + minute,
      seconds,
    };
  } catch {
    const fallback = new Date(nowMs + 7 * 3600 * 1000);
    return {
      month: fallback.getUTCMonth() + 1,
      minutesOfDay: fallback.getUTCHours() * 60 + fallback.getUTCMinutes(),
      seconds: fallback.getUTCSeconds(),
    };
  }
}

function resolveCalendarSeason(month: number): SeasonId {
  // Vietnamese & East Asian seasonal calendar:
  // Spring (Feb–Apr), Summer (May–Jul), Autumn (Aug–Oct), Winter (Nov–Jan)
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  if (month >= 8 && month <= 10) return 'autumn';
  return 'winter';
}

export function getNextSeasonInOrder(
  current: SeasonId,
  enabledSeasons: SeasonId[] = SEASON_ORDER
): SeasonId {
  const list = enabledSeasons.length > 0 ? enabledSeasons : SEASON_ORDER;
  const idx = list.indexOf(current);
  if (idx === -1) return list[0];
  return list[(idx + 1) % list.length];
}

export function resolveActiveSeason(
  rawConfig?: Partial<SeasonalThemeConfig> | null,
  nowMs: number = Date.now(),
  overrideTimezone?: string
): ResolvedSeasonState {
  const config = sanitizeSeasonalThemeConfig(rawConfig);
  const activeTz =
    overrideTimezone && isValidIanaTimezone(overrideTimezone)
      ? overrideTimezone
      : config.timezone;
  const intervalMs = Math.max(15_000, Math.round(config.intervalMinutes * 60 * 1000));

  if (!config.enabled) {
    return {
      season: config.fixedSeason,
      nextSeason: config.fixedSeason,
      remainingMs: intervalMs,
      intervalMs,
      serverNowMs: nowMs,
      mode: config.mode,
      enabled: false,
      config,
      edgeTimezone: activeTz,
    };
  }

  if (config.mode === 'fixed') {
    return {
      season: config.fixedSeason,
      nextSeason: config.fixedSeason,
      remainingMs: intervalMs,
      intervalMs,
      serverNowMs: nowMs,
      mode: 'fixed',
      enabled: true,
      config,
      edgeTimezone: activeTz,
    };
  }

  if (config.mode === 'calendar_schedule') {
    const { month } = getZonedTimeParts(nowMs, activeTz);
    const naturalSeason = resolveCalendarSeason(month);
    const season = config.enabledSeasons.includes(naturalSeason)
      ? naturalSeason
      : config.enabledSeasons[0];
    return {
      season,
      nextSeason: getNextSeasonInOrder(season, config.enabledSeasons),
      remainingMs: 3600_000,
      intervalMs: 3600_000,
      serverNowMs: nowMs,
      mode: 'calendar_schedule',
      enabled: true,
      config,
      edgeTimezone: activeTz,
    };
  }

  if (config.mode === 'time_schedule') {
    const { minutesOfDay, seconds } = getZonedTimeParts(nowMs, activeTz);
    let matchedWindow: SeasonTimeWindow | null = null;
    for (const win of config.timeWindows) {
      if (!config.enabledSeasons.includes(win.season)) continue;
      const start = parseMinutesOfDay(win.startTime);
      const end = parseMinutesOfDay(win.endTime);
      const inRange =
        start <= end
          ? minutesOfDay >= start && minutesOfDay <= end
          : minutesOfDay >= start || minutesOfDay <= end;
      if (inRange) {
        matchedWindow = win;
        break;
      }
    }

    const season = matchedWindow ? matchedWindow.season : config.enabledSeasons[0];
    let remainingMs = 60_000;
    if (matchedWindow) {
      const endMin = parseMinutesOfDay(matchedWindow.endTime);
      const minsUntilEnd =
        endMin >= minutesOfDay ? endMin - minutesOfDay + 1 : 1440 - minutesOfDay + endMin + 1;
      remainingMs = Math.max(5_000, minsUntilEnd * 60_000 - seconds * 1000);
    }

    return {
      season,
      nextSeason: getNextSeasonInOrder(season, config.enabledSeasons),
      remainingMs,
      intervalMs: remainingMs,
      serverNowMs: nowMs,
      mode: 'time_schedule',
      enabled: true,
      config,
      edgeTimezone: activeTz,
    };
  }

  // Default: deterministic 'interval_cycle' synchronized with Edge Clock
  const list = config.enabledSeasons;
  const elapsed = Math.max(0, nowMs - config.cycleAnchorMs);
  const stepIndex = Math.floor(elapsed / intervalMs);
  const currentIdx = stepIndex % list.length;
  const season = list[currentIdx];
  const nextSeason = list[(currentIdx + 1) % list.length];
  const elapsedInCurrentStep = elapsed % intervalMs;
  const remainingMs = Math.max(1000, intervalMs - elapsedInCurrentStep);

  return {
    season,
    nextSeason,
    remainingMs,
    intervalMs,
    serverNowMs: nowMs,
    mode: 'interval_cycle',
    enabled: true,
    config,
    edgeTimezone: activeTz,
  };
}

// In-isolate Edge memory cache (mirrored with Cloudflare KV when CORE_CACHE_KV / KV is bound)
let edgeMemorySeasonConfig: SeasonalThemeConfig | null = null;

interface KvBindingLike {
  get: (key: string) => Promise<string | null>;
  put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
}

export async function loadSeasonConfigAtEdge(kv?: KvBindingLike): Promise<{
  config: SeasonalThemeConfig;
  kvBacked: boolean;
}> {
  if (kv) {
    try {
      const raw = await kv.get(SEASON_KV_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SeasonalThemeConfig>;
        const sanitized = sanitizeSeasonalThemeConfig(parsed);
        edgeMemorySeasonConfig = sanitized;
        return { config: sanitized, kvBacked: true };
      }
    } catch {
      // Fallback to in-memory / default config cleanly
    }
  }
  return {
    config: edgeMemorySeasonConfig || DEFAULT_EDGE_SEASON_CONFIG,
    kvBacked: Boolean(kv),
  };
}

export async function saveSeasonConfigAtEdge(
  nextRaw: Partial<SeasonalThemeConfig>,
  kv?: KvBindingLike
): Promise<{
  config: SeasonalThemeConfig;
  kvBacked: boolean;
}> {
  const sanitized = sanitizeSeasonalThemeConfig(nextRaw);
  edgeMemorySeasonConfig = sanitized;
  let kvSaved = false;
  if (kv) {
    try {
      await kv.put(SEASON_KV_STORAGE_KEY, JSON.stringify(sanitized));
      kvSaved = true;
    } catch {
      kvSaved = false;
    }
  }
  return {
    config: sanitized,
    kvBacked: kvSaved,
  };
}
