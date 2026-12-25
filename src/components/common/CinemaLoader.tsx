import { useEffect, useState } from 'react';

interface CinemaLoaderProps {
  label?: string;
  variant?: 'fullscreen' | 'inline';
  showLogo?: boolean;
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
  label = 'Rolling scene…',
  variant = 'inline',
  showLogo = true,
}: CinemaLoaderProps) {
  const [frame, setFrame] = useState(1);

  useEffect(() => {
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
  }, []);

  const viewfinder = (
    <div
      className={`relative flex flex-col items-center justify-center gap-4 ${
        variant === 'fullscreen' ? 'w-[300px] sm:w-[340px] px-8 py-9' : 'w-[248px] px-6 py-6'
      }`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      {/* Anamorphic Viewfinder Corner Brackets */}
      <span className="cinema-vf-corner cinema-vf-tl" aria-hidden="true" />
      <span className="cinema-vf-corner cinema-vf-tr" aria-hidden="true" />
      <span className="cinema-vf-corner cinema-vf-bl" aria-hidden="true" />
      <span className="cinema-vf-corner cinema-vf-br" aria-hidden="true" />

      {/* Top Camera HUD: REC badge + Format Telemetry */}
      <div className="w-full flex items-center justify-between text-[10px] font-mono-ui tracking-[0.16em] uppercase">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#ff453a]">
          <span className="w-2 h-2 rounded-full bg-[#ff453a] cinema-rec-dot" aria-hidden="true" />
          REC
        </span>
        <span className="text-[var(--ink-muted)]">24 FPS · 2.39:1</span>
      </div>

      {/* Center Spinning Film Reel / Shutter Aperture */}
      <div className="relative flex items-center justify-center w-20 h-20">
        {/* Outer rotating shutter ring */}
        <svg
          viewBox="0 0 96 96"
          className="absolute inset-0 w-full h-full cinema-reel-spin"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="cinemaShutterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--accent-amber)" />
              <stop offset="52%" stopColor="var(--accent-primary)" />
              <stop offset="100%" stopColor="var(--accent-rose)" />
            </linearGradient>
          </defs>
          <circle
            cx="48"
            cy="48"
            r="43"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
            strokeDasharray="6 6"
            opacity="0.65"
          />
          <circle
            cx="48"
            cy="48"
            r="35"
            fill="none"
            stroke="url(#cinemaShutterGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="42 26 14 26"
          />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <circle
              key={deg}
              cx={48 + 43 * Math.cos((deg * Math.PI) / 180)}
              cy={48 + 43 * Math.sin((deg * Math.PI) / 180)}
              r="2.2"
              fill="var(--accent-amber)"
              opacity="0.85"
            />
          ))}
        </svg>

        {/* Center Crosshair + Floating Emblem */}
        {showLogo ? (
          <img
            src="/cinecore-mark.png"
            alt=""
            className="w-11 h-11 object-contain cinema-gate-pulse select-none"
            aria-hidden="true"
          />
        ) : (
          <div className="w-3 h-3 rounded-full bg-[var(--accent-primary)] cinema-rec-dot" />
        )}
      </div>

      {/* Live Timecode + Status */}
      <div className="flex flex-col items-center gap-1">
        <div className="font-mono-ui text-sm font-semibold tracking-[0.14em] text-[var(--ink-primary)] tabular-nums">
          {formatTimecode(frame)}
        </div>
        <div className="text-[11px] font-medium tracking-wide text-[var(--ink-muted)]">
          {label}
        </div>
      </div>

      {/* Gliding Sprocket Filmstrip Progress Track */}
      <div className="w-full h-2.5 rounded-full overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-subtle)] relative">
        <div className="cinema-filmstrip-track" aria-hidden="true" />
      </div>
    </div>
  );

  if (variant === 'fullscreen') {
    return (
      <div className="fixed inset-0 z-50 cinema-canvas-bg flex flex-col items-center justify-center p-6 overflow-hidden">
        <div className="cinema-orbs-layer" aria-hidden="true">
          <div className="cinema-orb cinema-orb-1" />
          <div className="cinema-orb cinema-orb-2" />
          <div className="cinema-orb cinema-orb-3" />
        </div>
        <div className="relative z-10 flex flex-col items-center gap-5 animate-enter">
          <div className="rounded-3xl border border-[var(--border-strong)] apple-glass shadow-2xl">
            {viewfinder}
          </div>
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.3em] text-[var(--ink-muted)]">
            cinecore studio
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[58vh] w-full flex items-center justify-center p-6 animate-enter">
      <div className="rounded-2xl border border-[var(--border-subtle)] apple-glass shadow-lg">
        {viewfinder}
      </div>
    </div>
  );
}
