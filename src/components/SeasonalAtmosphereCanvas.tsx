import { useEffect, useRef } from 'react';
import { useSeasonTheme } from '../context/SeasonThemeContext';
import type { SeasonId } from '../types/ideaForm';

interface Particle {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  phase: number;
  alpha: number;
  toneIdx: number;
}

const SEASON_PARTICLE_COLORS: Record<SeasonId, string[]> = {
  spring: ['#F472B6', '#FB7185', '#FDA4AF', '#6EE7B7'],
  summer: ['#38BDF8', '#FBBF24', '#7DD3FC', '#FDE68A'],
  autumn: ['#D97706', '#EA580C', '#C8102E', '#F59E0B'],
  winter: ['#93C5FD', '#60A5FA', '#CBD5E1', '#38BDF8'],
};

function createParticles(width: number, height: number, season: SeasonId): Particle[] {
  const isMobile = width < 640;
  const count = isMobile ? 10 : 16;
  const items: Particle[] = [];

  for (let i = 0; i < count; i++) {
    const isSummer = season === 'summer';
    items.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size:
        season === 'summer'
          ? 7 + Math.random() * 14
          : season === 'winter'
            ? 3.2 + Math.random() * 4.5
            : 4.5 + Math.random() * 6,
      vx:
        season === 'autumn'
          ? 0.25 + Math.random() * 0.45
          : season === 'spring'
            ? 0.18 + Math.random() * 0.35
            : (Math.random() - 0.5) * 0.22,
      vy: isSummer
        ? -(0.14 + Math.random() * 0.28)
        : season === 'winter'
          ? 0.28 + Math.random() * 0.42
          : 0.32 + Math.random() * 0.48,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.014,
      phase: Math.random() * Math.PI * 2,
      alpha:
        season === 'summer'
          ? 0.12 + Math.random() * 0.14
          : season === 'winter'
            ? 0.26 + Math.random() * 0.22
            : 0.18 + Math.random() * 0.18,
      toneIdx: i % 4,
    });
  }
  return items;
}

function drawSeasonalParticle(
  ctx: CanvasRenderingContext2D,
  p: Particle,
  season: SeasonId,
  color: string
) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;

  if (season === 'spring') {
    // Delicate cherry blossom petal silhouette
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -p.size);
    ctx.bezierCurveTo(p.size * 0.85, -p.size * 0.55, p.size * 0.7, p.size * 0.65, 0, p.size);
    ctx.bezierCurveTo(-p.size * 0.7, p.size * 0.65, -p.size * 0.85, -p.size * 0.55, 0, -p.size);
    ctx.fill();
  } else if (season === 'summer') {
    // Soft translucent sunlit bokeh refraction orb
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, p.size, 0, Math.PI * 2);
    ctx.fill();
  } else if (season === 'autumn') {
    // Minimalist tapered autumn leaf
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -p.size * 1.15);
    ctx.quadraticCurveTo(p.size * 0.9, -p.size * 0.15, 0, p.size * 1.05);
    ctx.quadraticCurveTo(-p.size * 0.9, -p.size * 0.15, 0, -p.size * 1.15);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -p.size * 0.75);
    ctx.lineTo(0, p.size * 0.85);
    ctx.stroke();
  } else {
    // Crisp winter 6-point frost crystal
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-p.size, 0);
      ctx.lineTo(p.size, 0);
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, p.size * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function SeasonalAtmosphereCanvas() {
  const { enabled, activeSeason, particlesEnabled } = useSeasonTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled || !particlesEnabled) return;
    if (typeof window === 'undefined') return;

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (prefersReduced) return;

    // Disable background canvas particles on low-core mobile/entry devices (<= 4 logical cores)
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined;
    if (typeof cores === 'number' && cores > 0 && cores <= 4) {
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let idleId: number | null = null;
    let fallbackTimer: number | null = null;
    let cleanupRunning: (() => void) | null = null;

    const startParticles = () => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let width = window.innerWidth;
      let height = window.innerHeight;
      const particles = createParticles(width, height, activeSeason);

      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      resize();
      window.addEventListener('resize', resize, { passive: true });

      let tick = 0;
      const palette = SEASON_PARTICLE_COLORS[activeSeason];

      const renderFrame = () => {
        if (cancelled) return;
        if (!document.hidden) {
          tick += 0.012;
          ctx.clearRect(0, 0, width, height);

          for (const p of particles) {
            p.x += p.vx + Math.sin(tick + p.phase) * 0.28;
            p.y += p.vy;
            p.rot += p.vRot;

            // Wrap smoothly around viewport edges
            if (p.y > height + 24) {
              p.y = -20;
              p.x = Math.random() * width;
            } else if (p.y < -24) {
              p.y = height + 20;
              p.x = Math.random() * width;
            }
            if (p.x > width + 24) p.x = -20;
            if (p.x < -24) p.x = width + 20;

            drawSeasonalParticle(ctx, p, activeSeason, palette[p.toneIdx]);
          }
        }
        rafId = window.requestAnimationFrame(renderFrame);
      };

      rafId = window.requestAnimationFrame(renderFrame);

      cleanupRunning = () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
        ctx.clearRect(0, 0, width, height);
      };
    };

    // Start particle animation only after browser is idle so LCP & first paint stay unblocked
    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof winWithIdle.requestIdleCallback === 'function') {
      idleId = winWithIdle.requestIdleCallback(startParticles, { timeout: 2500 });
    } else {
      fallbackTimer = window.setTimeout(startParticles, 1200);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof winWithIdle.cancelIdleCallback === 'function') {
        winWithIdle.cancelIdleCallback(idleId);
      }
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
      }
      cleanupRunning?.();
    };
  }, [enabled, activeSeason, particlesEnabled]);

  if (!enabled) return null;

  return (
    <>
      {/* Subtle 2px top atmospheric hairline */}
      <div
        aria-hidden="true"
        className="season-top-ribbon no-print pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px]"
      />
      {/* Gentle radial seasonal ambient wash behind page content */}
      <div
        aria-hidden="true"
        className="season-aura-wash no-print pointer-events-none fixed inset-0 z-0"
      />
      {/* Ultra-light GPU-composited seasonal particles */}
      {particlesEnabled && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="no-print pointer-events-none fixed inset-0 z-[1]"
        />
      )}
    </>
  );
}
