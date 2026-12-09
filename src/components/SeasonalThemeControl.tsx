import { useEffect, useRef, useState } from 'react';
import {
  ChevronUp,
  Flower2,
  Leaf,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Sun,
  Wind,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { SEASON_PALETTE_META, useSeasonTheme } from '../context/SeasonThemeContext';
import { SEASON_ORDER } from '../edge/seasonEngine';
import type { SeasonId } from '../types/ideaForm';

const SEASON_ICONS: Record<SeasonId, typeof Flower2> = {
  spring: Flower2,
  summer: Sun,
  autumn: Leaf,
  winter: Snowflake,
};

interface SeasonalThemeControlProps {
  /** Raises bottom offset on mobile when the slim bottom sticky form bar is visible */
  hasMobileBottomBar?: boolean;
}

export function SeasonalThemeControl({
  hasMobileBottomBar = false,
}: SeasonalThemeControlProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';
  const {
    enabled,
    activeSeason,
    config,
    isAutoPaused,
    isManualOverride,
    particlesEnabled,
    nextTransitionAtMs,
    intervalMs,
    selectSeason,
    cycleNextSeason,
    toggleAutoPause,
    resumeAutoSchedule,
    toggleParticles,
  } = useSeasonTheme();

  const [menuOpen, setMenuOpen] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    Math.max(0, Math.ceil((nextTransitionAtMs - Date.now()) / 1000))
  );
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Fix #1: Observe site footer so floating seasonal widget gently lifts clear of copyright text
  useEffect(() => {
    const footerEl = document.getElementById('site-footer') || document.querySelector('footer');
    if (!footerEl || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        setFooterVisible(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.08 }
    );
    observer.observe(footerEl);
    return () => observer.disconnect();
  }, []);

  // Isolated 1s countdown strictly inside this compact control (zero form re-renders)
  useEffect(() => {
    if (!enabled || isAutoPaused || config.mode === 'fixed') return;
    const syncTick = () => {
      setRemainingSec(Math.max(0, Math.ceil((nextTransitionAtMs - Date.now()) / 1000)));
    };
    syncTick();
    const id = window.setInterval(syncTick, 1000);
    return () => window.clearInterval(id);
  }, [enabled, isAutoPaused, config.mode, nextTransitionAtMs]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  if (!enabled || !config.allowManualSwitch) return null;

  const currentMeta = SEASON_PALETTE_META[activeSeason];
  const CurrentIcon = SEASON_ICONS[activeSeason];

  const totalSec = Math.max(1, Math.round(intervalMs / 1000));
  const progressRatio =
    isAutoPaused || config.mode === 'fixed'
      ? 1
      : Math.max(0, Math.min(1, 1 - remainingSec / totalSec));
  const ringRadius = 11;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);

  const scheduleSubtitle = (() => {
    if (isAutoPaused) return isEn ? 'Auto paused' : 'Đang tạm dừng';
    if (config.mode === 'fixed') return isEn ? 'Fixed theme' : 'Chủ đề cố định';
    if (config.mode === 'time_schedule') return isEn ? 'Time schedule' : 'Theo khung giờ';
    if (config.mode === 'calendar_schedule') return isEn ? 'Calendar season' : 'Theo mùa năm';
    const mins = config.intervalMinutes;
    return isEn
      ? `Auto every ${mins}m · ${remainingSec}s`
      : `Tự chuyển ${mins}p · ${remainingSec}s`;
  })();

  return (
    <div
      ref={containerRef}
      className={`no-print fixed left-3 sm:left-5 z-30 transition-all duration-300 ${
        footerVisible
          ? hasMobileBottomBar
            ? 'bottom-[82px] md:bottom-24 opacity-90'
            : 'bottom-20 md:bottom-24 opacity-90'
          : hasMobileBottomBar
            ? 'bottom-[74px] md:bottom-5'
            : 'bottom-4 md:bottom-5'
      }`}
    >
      {/* Compact Glass Popover for Direct 4-Season Pick & Auto-Cycle Control */}
      {menuOpen && (
        <div
          role="dialog"
          aria-label={isEn ? '4-Season Theme Selector' : 'Chọn chủ đề 4 mùa'}
          className="mb-2 w-[264px] rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-[0_18px_40px_-16px_rgba(11,25,44,0.22)] backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div>
              <p className="font-display text-xs font-bold text-[#0B192C]">
                {isEn ? 'Four-Season Mood' : 'Giao diện 4 mùa'}
              </p>
              <p className="text-[10.5px] text-slate-500 tabular-nums">{scheduleSubtitle}</p>
            </div>
            {isManualOverride && (
              <button
                type="button"
                onClick={resumeAutoSchedule}
                title={isEn ? 'Sync back to auto schedule' : 'Đồng bộ lại lịch tự động'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            {SEASON_ORDER.map((seasonId) => {
              const meta = SEASON_PALETTE_META[seasonId];
              const Icon = SEASON_ICONS[seasonId];
              const isActive = activeSeason === seasonId;
              const isEnabledInRotation = config.enabledSeasons.includes(seasonId);

              return (
                <button
                  key={seasonId}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => selectSeason(seasonId, false)}
                  className={`flex min-h-[42px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-all active:scale-[0.98] ${
                    isActive
                      ? 'border-[#0B192C] bg-[#0B192C] text-white'
                      : 'border-slate-200/80 bg-[#F8FAFC] text-[#0B192C] hover:border-slate-400 hover:bg-white'
                  } ${!isEnabledInRotation && !isActive ? 'opacity-65' : ''}`}
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: isActive ? 'rgba(255,255,255,0.14)' : `${meta.accentHex}15`,
                      color: isActive ? '#FFFFFF' : meta.accentHex,
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold leading-tight">
                      {meta.name[lang]}
                    </span>
                    <span
                      className={`block text-[10px] leading-snug whitespace-normal ${
                        isActive ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {meta.poeticTag[lang]}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Subtle Auto-Cycle & Ambient Effect Controls */}
          <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-100 pt-2">
            {config.mode !== 'fixed' && (
              <button
                type="button"
                onClick={toggleAutoPause}
                className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-[11px] font-semibold text-[#0B192C] hover:border-slate-400 transition-colors whitespace-nowrap"
              >
                {isAutoPaused ? (
                  <>
                    <Play className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                    <span>{isEn ? 'Auto' : 'Tự chạy'}</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3 w-3 text-slate-500" aria-hidden="true" />
                    <span>{isEn ? 'Pause' : 'Tạm dừng'}</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={toggleParticles}
              aria-pressed={particlesEnabled}
              className={`inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                particlesEnabled
                  ? 'border-slate-200 bg-[#F8FAFC] text-[#0B192C] hover:border-slate-400'
                  : 'border-slate-200 bg-white text-slate-400 hover:text-slate-600'
              }`}
            >
              <Wind className="h-3 w-3" aria-hidden="true" />
              <span>
                {particlesEnabled
                  ? isEn
                    ? 'Effects On'
                    : 'Hiệu ứng'
                  : isEn
                    ? 'Still'
                    : 'Tĩnh'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Refined Ultra-Compact Floating Trigger (1-Tap Season Cycle + Optional Menu Chevron) */}
      <div className="inline-flex items-center rounded-full border border-slate-200/90 bg-white/90 p-0.5 shadow-[0_8px_24px_-10px_rgba(11,25,44,0.2)] backdrop-blur-md">
        <button
          type="button"
          onClick={cycleNextSeason}
          title={
            isEn
              ? `Current: ${currentMeta.name.en} — click to switch season`
              : `Đang hiển thị: Mùa ${currentMeta.name.vi} — chạm để đổi mùa ngay`
          }
          aria-label={
            isEn
              ? `Switch seasonal theme (currently ${currentMeta.name.en})`
              : `Chuyển nhanh giao diện 4 mùa (hiện tại: ${currentMeta.name.vi})`
          }
          className="group inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-full pl-1.5 pr-2 sm:pr-2.5 text-xs font-semibold text-[#0B192C] hover:bg-slate-100/80 active:scale-[0.97] transition-all whitespace-nowrap"
        >
          {/* Delicate SVG Progress Ring + Seasonal Icon */}
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center">
            <svg className="absolute inset-0 h-7 w-7 -rotate-90" viewBox="0 0 28 28" aria-hidden="true">
              <circle
                cx="14"
                cy="14"
                r={ringRadius}
                fill="none"
                stroke="rgba(148,163,184,0.26)"
                strokeWidth="1.75"
              />
              <circle
                cx="14"
                cy="14"
                r={ringRadius}
                fill="none"
                stroke={currentMeta.accentHex}
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-[stroke-dashoffset] duration-700 ease-linear"
              />
            </svg>
            <CurrentIcon
              className="relative h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-12"
              style={{ color: currentMeta.accentHex }}
              aria-hidden="true"
            />
          </span>

          <span className="hidden sm:inline font-display text-[11.5px] font-bold tracking-tight text-[#0B192C]">
            {currentMeta.name[lang]}
          </span>
        </button>

        <span className="h-4 w-px bg-slate-200" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label={isEn ? 'Open 4-season options' : 'Mở bảng chọn 4 mùa'}
          className="inline-flex h-10 w-8 sm:h-9 sm:w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100/80 hover:text-[#0B192C] transition-colors"
        >
          <ChevronUp
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              menuOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
