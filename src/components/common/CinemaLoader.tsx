import { useEffect, useState } from 'react';

interface CinemaLoaderProps {
  label?: string;
  variant?: 'fullscreen' | 'inline';
  /** For fullscreen overlay: fades out smoothly when false instead of popping away. */
  active?: boolean;
  /** Delay before showing inline loader so fast cached transitions never flicker. */
  delayMs?: number;
}

function formatTimecode(frame: number): string {
  const fps = 24;
  const f = frame % fps;
  const totalSec = Math.floor(frame / fps);
  const s = totalSec % 60;
  const m = Math.floor(totalSec / 60) % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `00:${pad(m)}:${pad(s)}:${pad(f)}`;
}

export function CinemaLoader({
  label = 'Rolling…',
  variant = 'inline',
  active = true,
  delayMs = 0,
}: CinemaLoaderProps) {
  const [frame, setFrame] = useState(1);
  const [shown, setShown] = useState(delayMs <= 0);
  const [keepAlive, setKeepAlive] = useState(active);
  const mounted = active || keepAlive;

  // Keep overlay mounted briefly when fading out (no synchronous setState on active=true)
  useEffect(() => {
    if (active) return;
    const t = globalThis.setTimeout(() => setKeepAlive(false), 260);
    return () => globalThis.clearTimeout(t);
  }, [active]);

  useEffect(() => {
    if (delayMs <= 0) return;
    const t = globalThis.setTimeout(() => setShown(true), delayMs);
    return () => globalThis.clearTimeout(t);
  }, [delayMs]);

  useEffect(() => {
    if (!mounted || !active) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let raf = 0;
    let lastTick = performance.now();
    const stepMs = 1000 / 24;
    const tick = (now: number) => {
      if (now - lastTick >= stepMs) {
        const advance = Math.max(1, Math.floor((now - lastTick) / stepMs));
        lastTick = now;
        setFrame((prev) => (prev + advance) % (24 * 3600));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mounted, active]);

  if (variant === 'fullscreen') {
    if (!mounted) return null;
    return (
      <div
        className={`cinema-loader-overlay cinema-canvas-bg ${active ? 'is-active' : 'is-leaving'}`}
        role="status"
        aria-live="polite"
        aria-label={label}
        aria-hidden={!active}
      >
        {/* Atmospheric background orbs matching the active studio theme */}
        <div className="cinema-orbs-layer" aria-hidden="true">
          <div className="cinema-orb cinema-orb-1" />
          <div className="cinema-orb cinema-orb-2" />
          <div className="cinema-orb cinema-orb-3" />
        </div>

        {/* Full-viewport camera viewfinder perimeter marks (NO box!) */}
        <span className="cinema-edge-bracket cinema-edge-tl" aria-hidden="true" />
        <span className="cinema-edge-bracket cinema-edge-tr" aria-hidden="true" />
        <span className="cinema-edge-bracket cinema-edge-bl" aria-hidden="true" />
        <span className="cinema-edge-bracket cinema-edge-br" aria-hidden="true" />

        {/* Subtle full-screen HUD telemetry pinned to viewport edges */}
        <div className="cinema-hud-top" aria-hidden="true">
          <span className="inline-flex items-center gap-2 font-mono-ui text-[11px] font-bold tracking-[0.2em] uppercase text-[#ff453a]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff453a] cinema-rec-dot" />
            REC
          </span>
          <span className="font-mono-ui text-[10.5px] tracking-[0.22em] uppercase text-[var(--ink-muted)]">
            24 FPS · 2.39:1
          </span>
        </div>

        {/* Dead-center floating aperture + CineCore mark directly on open background */}
        <div className="relative z-10 flex flex-col items-center justify-center gap-6 select-none">
          <div className="relative flex items-center justify-center w-28 h-28">
            <svg
              viewBox="0 0 120 120"
              className="absolute inset-0 w-full h-full cinema-reel-spin"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="cinemaBootShutterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--accent-amber)" />
                  <stop offset="50%" stopColor="var(--accent-primary)" />
                  <stop offset="100%" stopColor="var(--accent-rose)" />
                </linearGradient>
              </defs>
              <circle
                cx="60"
                cy="60"
                r="55"
                fill="none"
                stroke="var(--border-strong)"
                strokeWidth="1"
                strokeDasharray="3 9"
                opacity="0.5"
              />
              <circle
                cx="60"
                cy="60"
                r="46"
                fill="none"
                stroke="url(#cinemaBootShutterGrad)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray="58 34 18 34"
              />
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <circle
                  key={deg}
                  cx={60 + 55 * Math.cos((deg * Math.PI) / 180)}
                  cy={60 + 55 * Math.sin((deg * Math.PI) / 180)}
                  r="1.9"
                  fill="var(--accent-amber)"
                  opacity="0.8"
                />
              ))}
            </svg>
            <img
              src="/cinecore-mark.png"
              alt="CineCore"
              className="w-16 h-16 object-contain cinema-gate-pulse"
            />
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <div className="font-mono-ui text-base font-semibold tracking-[0.22em] text-[var(--ink-primary)] tabular-nums">
              {formatTimecode(frame)}
            </div>
            <div className="text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--ink-muted)]">
              {label}
            </div>
          </div>
        </div>

        {/* Full-width bottom cinema filmstrip hairline progress track */}
        <div className="cinema-hud-bottom" aria-hidden="true">
          <div className="w-full max-w-xs h-[2px] rounded-full overflow-hidden bg-[var(--border-subtle)] relative">
            <div className="cinema-filmstrip-track" />
          </div>
          <span className="font-mono-ui text-[9.5px] tracking-[0.34em] uppercase text-[var(--ink-muted)]/80">
            cinecore studio
          </span>
        </div>
      </div>
    );
  }

  // Inline boxless loader directly on the page's own transparent background
  if (!shown) return null;
  return (
    <div
      className="min-h-[60vh] w-full flex flex-col items-center justify-center gap-4 select-none"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="relative flex items-center justify-center w-16 h-16">
        <svg
          viewBox="0 0 80 80"
          className="absolute inset-0 w-full h-full cinema-reel-spin"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="cinemaInlineShutterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--accent-amber)" />
              <stop offset="55%" stopColor="var(--accent-primary)" />
              <stop offset="100%" stopColor="var(--accent-rose)" />
            </linearGradient>
          </defs>
          <circle
            cx="40"
            cy="40"
            r="35"
            fill="none"
            stroke="url(#cinemaInlineShutterGrad)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="44 28 14 28"
          />
        </svg>
        <img
          src="/cinecore-mark.png"
          alt=""
          className="w-9 h-9 object-contain cinema-gate-pulse"
          aria-hidden="true"
        />
      </div>
      <div className="inline-flex items-center gap-2 font-mono-ui text-[10.5px] tracking-[0.2em] uppercase text-[var(--ink-muted)]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#ff453a] cinema-rec-dot" aria-hidden="true" />
        {label}
      </div>
    </div>
  );
}
