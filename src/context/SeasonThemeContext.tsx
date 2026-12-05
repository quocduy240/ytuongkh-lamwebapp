import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_EDGE_SEASON_CONFIG,
  getNextSeasonInOrder,
  isValidSeasonId,
  resolveActiveSeason,
  sanitizeSeasonalThemeConfig,
} from '../edge/seasonEngine';
import { fetchEdgeSeasonState } from '../services/edgeApiService';
import type { LocalizedText, SeasonalThemeConfig, SeasonId } from '../types/ideaForm';

export interface SeasonPaletteMeta {
  id: SeasonId;
  name: LocalizedText;
  poeticTag: LocalizedText;
  accentHex: string;
  secondaryHex: string;
  surfaceTintHex: string;
  themeColorMeta: string;
}

export const SEASON_PALETTE_META: Record<SeasonId, SeasonPaletteMeta> = {
  spring: {
    id: 'spring',
    name: { vi: 'Xuân', en: 'Spring' },
    poeticTag: { vi: 'Khởi sắc hoa đào', en: 'Blossom Renewal' },
    accentHex: '#BE185D',
    secondaryHex: '#059669',
    surfaceTintHex: '#FAFDF9',
    themeColorMeta: '#FAFDF9',
  },
  summer: {
    id: 'summer',
    name: { vi: 'Hạ', en: 'Summer' },
    poeticTag: { vi: 'Nắng sớm biển xanh', en: 'Sunlit Azure' },
    accentHex: '#0284C7',
    secondaryHex: '#D97706',
    surfaceTintHex: '#F7FBFE',
    themeColorMeta: '#F7FBFE',
  },
  autumn: {
    id: 'autumn',
    name: { vi: 'Thu', en: 'Autumn' },
    poeticTag: { vi: 'Lá phong hoàng hôn', en: 'Golden Maple' },
    accentHex: '#B45309',
    secondaryHex: '#C8102E',
    surfaceTintHex: '#FDFBF7',
    themeColorMeta: '#FDFBF7',
  },
  winter: {
    id: 'winter',
    name: { vi: 'Đông', en: 'Winter' },
    poeticTag: { vi: 'Sương mai tinh khiết', en: 'Alpine Frost' },
    accentHex: '#1D4ED8',
    secondaryHex: '#0284C7',
    surfaceTintHex: '#F5F8FC',
    themeColorMeta: '#F5F8FC',
  },
};

const PARTICLES_PREF_KEY = 'ytuongkh_season_particles_pref_v1';

interface SeasonThemeContextValue {
  enabled: boolean;
  activeSeason: SeasonId;
  nextSeason: SeasonId;
  config: SeasonalThemeConfig;
  isAutoPaused: boolean;
  isManualOverride: boolean;
  particlesEnabled: boolean;
  nextTransitionAtMs: number;
  intervalMs: number;
  edgeColo: string | null;
  selectSeason: (season: SeasonId, pauseAuto?: boolean) => void;
  cycleNextSeason: () => void;
  toggleAutoPause: () => void;
  resumeAutoSchedule: () => void;
  toggleParticles: () => void;
}

const SeasonThemeContext = createContext<SeasonThemeContextValue | null>(null);

function readInitialEdgeSeasonFromDom(): SeasonId | null {
  try {
    const attr = document.documentElement.dataset.season;
    if (isValidSeasonId(attr)) return attr;
    const meta = document.querySelector('meta[name="cf-season-edge"]');
    const content = meta?.getAttribute('content');
    if (isValidSeasonId(content)) return content;
  } catch {
    // Ignore SSR / non-DOM context
  }
  return null;
}

function isUserActivelyTyping(): boolean {
  try {
    const active = document.activeElement;
    if (!active) return false;
    const tag = active.tagName.toUpperCase();
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      (active as HTMLElement).isContentEditable === true
    );
  } catch {
    return false;
  }
}

function applySeasonToDocument(season: SeasonId | null, useViewTransition: boolean) {
  if (typeof document === 'undefined') return;
  const applyDomMutation = () => {
    if (!season) {
      delete document.documentElement.dataset.season;
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute('content', '#FFFFFF');
      return;
    }
    document.documentElement.dataset.season = season;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', SEASON_PALETTE_META[season].themeColorMeta);
    }
  };

  // Never invoke startViewTransition while customer is typing in a form field or prefers reduced motion
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const docWithVt = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };

  if (
    useViewTransition &&
    !prefersReduced &&
    !isUserActivelyTyping() &&
    typeof docWithVt.startViewTransition === 'function'
  ) {
    try {
      docWithVt.startViewTransition(() => {
        applyDomMutation();
      });
      return;
    } catch {
      // Fallback cleanly to instant CSS custom property transition
    }
  }

  applyDomMutation();
}

interface SeasonThemeProviderProps {
  rawConfig?: Partial<SeasonalThemeConfig> | null;
  /** Disable visual season overlays cleanly on Admin Portal or Standalone Demos */
  activeOnPage?: boolean;
  children: ReactNode;
}

export function SeasonThemeProvider({
  rawConfig,
  activeOnPage = true,
  children,
}: SeasonThemeProviderProps) {
  const config = useMemo(
    () => sanitizeSeasonalThemeConfig(rawConfig || DEFAULT_EDGE_SEASON_CONFIG),
    [rawConfig]
  );

  // Server-to-client clock offset synced from Cloudflare Edge /api/edge/season-state
  const clockOffsetRef = useRef<number>(0);
  const [edgeColo, setEdgeColo] = useState<string | null>(null);

  const initialResolved = useMemo(() => {
    const domSeason = readInitialEdgeSeasonFromDom();
    const calc = resolveActiveSeason(config, Date.now());
    if (domSeason && config.enabledSeasons.includes(domSeason)) {
      return { ...calc, season: domSeason };
    }
    return calc;
  }, [config]);

  const [activeSeason, setActiveSeason] = useState<SeasonId>(initialResolved.season);
  const [isAutoPaused, setIsAutoPaused] = useState<boolean>(false);
  const [isManualOverride, setIsManualOverride] = useState<boolean>(false);
  const [nextTransitionAtMs, setNextTransitionAtMs] = useState<number>(
    () => Date.now() + initialResolved.remainingMs
  );
  const [intervalMs, setIntervalMs] = useState<number>(initialResolved.intervalMs);

  const [particlesEnabled, setParticlesEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(PARTICLES_PREF_KEY);
      if (saved === 'false') return false;
      if (saved === 'true') return true;
    } catch {
      // Ignore storage restrictions
    }
    return config.enableAmbientParticles;
  });

  // Sync particles preference when admin changes global default (unless user explicitly toggled)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(PARTICLES_PREF_KEY);
      if (saved === null) {
        setParticlesEnabled(config.enableAmbientParticles);
      }
    } catch {
      setParticlesEnabled(config.enableAmbientParticles);
    }
  }, [config.enableAmbientParticles]);

  // Sync deterministic clock & Edge colo from Cloudflare Workers (/api/edge/season-state)
  useEffect(() => {
    if (!config.enabled || !config.syncWithCloudflareEdge || !activeOnPage) return;
    let cancelled = false;

    const syncFromEdge = async () => {
      const t0 = Date.now();
      const edgeState = await fetchEdgeSeasonState();
      if (cancelled || !edgeState) return;
      const t1 = Date.now();
      const estimatedRttHalf = Math.round((t1 - t0) / 2);
      clockOffsetRef.current = edgeState.serverNowMs + estimatedRttHalf - t1;
      if (edgeState.edgeColo) {
        setEdgeColo(edgeState.edgeColo);
      }
      if (!isManualOverride && !isAutoPaused && edgeState.enabled) {
        setActiveSeason(edgeState.season);
        setIntervalMs(edgeState.intervalMs);
        setNextTransitionAtMs(Date.now() + edgeState.remainingMs);
      }
    };

    void syncFromEdge();
    return () => {
      cancelled = true;
    };
  }, [config.enabled, config.syncWithCloudflareEdge, activeOnPage, isManualOverride, isAutoPaused]);

  // Apply data-season attribute to <html> cleanly without touching form inputs
  useEffect(() => {
    if (!activeOnPage || !config.enabled) {
      applySeasonToDocument(null, false);
      return;
    }
    // Automatic background updates ALWAYS use smooth CSS transitions (never startViewTransition)
    applySeasonToDocument(activeSeason, false);
  }, [activeSeason, activeOnPage, config.enabled]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      applySeasonToDocument(null, false);
    };
  }, []);

  // Re-evaluate immediately when backend config changes (mode, intervalMinutes, enabledSeasons, fixedSeason)
  useEffect(() => {
    if (!config.enabled || !activeOnPage) return;
    if (isManualOverride && isAutoPaused) return;

    const nowSynced = Date.now() + clockOffsetRef.current;
    const resolved = resolveActiveSeason(config, nowSynced);
    if (!isManualOverride) {
      setActiveSeason(resolved.season);
    }
    setIntervalMs(resolved.intervalMs);
    setNextTransitionAtMs(Date.now() + resolved.remainingMs);
  }, [config, activeOnPage, isManualOverride, isAutoPaused]);

  // Precision zero-drift auto-rotation timer (default 1 minute; never interrupts form typing!)
  useEffect(() => {
    if (!activeOnPage || !config.enabled || isAutoPaused) return;
    if (config.mode === 'fixed') return;

    const ms = Math.max(15_000, Math.round(config.intervalMinutes * 60 * 1000));

    if (isManualOverride && config.mode === 'interval_cycle') {
      // Visitor clicked a season manually without pausing: continue cycling smoothly from their chosen season every intervalMinutes
      const delayMs = Math.max(1000, nextTransitionAtMs - Date.now());
      const timer = window.setTimeout(() => {
        setActiveSeason((prev) => getNextSeasonInOrder(prev, config.enabledSeasons));
        setIntervalMs(ms);
        setNextTransitionAtMs(Date.now() + ms);
      }, delayMs);
      return () => window.clearTimeout(timer);
    }

    const nowSynced = Date.now() + clockOffsetRef.current;
    const resolved = resolveActiveSeason(config, nowSynced);
    const delayMs = Math.max(1000, Math.min(resolved.remainingMs, 3600_000));

    const timer = window.setTimeout(() => {
      const nextSynced = Date.now() + clockOffsetRef.current;
      const nextResolved = resolveActiveSeason(config, nextSynced);
      setActiveSeason(nextResolved.season);
      setIntervalMs(nextResolved.intervalMs);
      setNextTransitionAtMs(Date.now() + nextResolved.remainingMs);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    activeOnPage,
    config,
    isAutoPaused,
    isManualOverride,
    activeSeason,
    nextTransitionAtMs,
  ]);

  const selectSeason = useCallback(
    (season: SeasonId, pauseAuto = false) => {
      if (!isValidSeasonId(season)) return;
      const ms = Math.max(15_000, Math.round(config.intervalMinutes * 60 * 1000));
      setIsManualOverride(true);
      if (pauseAuto) {
        setIsAutoPaused(true);
      }
      setActiveSeason(season);
      setIntervalMs(ms);
      setNextTransitionAtMs(Date.now() + ms);
      applySeasonToDocument(season, true);
    },
    [config.intervalMinutes]
  );

  const cycleNextSeason = useCallback(() => {
    const next = getNextSeasonInOrder(activeSeason, config.enabledSeasons);
    selectSeason(next, false);
  }, [activeSeason, config.enabledSeasons, selectSeason]);

  const toggleAutoPause = useCallback(() => {
    setIsAutoPaused((prev) => {
      const nextPaused = !prev;
      if (!nextPaused) {
        const ms = Math.max(15_000, Math.round(config.intervalMinutes * 60 * 1000));
        setIntervalMs(ms);
        setNextTransitionAtMs(Date.now() + ms);
      }
      return nextPaused;
    });
  }, [config.intervalMinutes]);

  const resumeAutoSchedule = useCallback(() => {
    setIsAutoPaused(false);
    setIsManualOverride(false);
    const nowSynced = Date.now() + clockOffsetRef.current;
    const resolved = resolveActiveSeason(config, nowSynced);
    setActiveSeason(resolved.season);
    setIntervalMs(resolved.intervalMs);
    setNextTransitionAtMs(Date.now() + resolved.remainingMs);
    applySeasonToDocument(resolved.season, true);
  }, [config]);

  const toggleParticles = useCallback(() => {
    setParticlesEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PARTICLES_PREF_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const nextSeason = useMemo(
    () => getNextSeasonInOrder(activeSeason, config.enabledSeasons),
    [activeSeason, config.enabledSeasons]
  );

  const value = useMemo<SeasonThemeContextValue>(
    () => ({
      enabled: activeOnPage && config.enabled,
      activeSeason,
      nextSeason,
      config,
      isAutoPaused,
      isManualOverride,
      particlesEnabled: activeOnPage && config.enabled && particlesEnabled,
      nextTransitionAtMs,
      intervalMs,
      edgeColo,
      selectSeason,
      cycleNextSeason,
      toggleAutoPause,
      resumeAutoSchedule,
      toggleParticles,
    }),
    [
      activeOnPage,
      config,
      activeSeason,
      nextSeason,
      isAutoPaused,
      isManualOverride,
      particlesEnabled,
      nextTransitionAtMs,
      intervalMs,
      edgeColo,
      selectSeason,
      cycleNextSeason,
      toggleAutoPause,
      resumeAutoSchedule,
      toggleParticles,
    ]
  );

  return <SeasonThemeContext.Provider value={value}>{children}</SeasonThemeContext.Provider>;
}

export function useSeasonTheme(): SeasonThemeContextValue {
  const ctx = useContext(SeasonThemeContext);
  if (!ctx) {
    throw new Error('useSeasonTheme must be used inside SeasonThemeProvider');
  }
  return ctx;
}
