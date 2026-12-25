import React from 'react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('CineCore runtime boundary caught error:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen w-screen flex items-center justify-center p-6 cinema-canvas-bg text-[var(--ink-primary)] relative overflow-hidden">
        <div className="cinema-orbs-layer" aria-hidden="true">
          <div className="cinema-orb cinema-orb-1" />
          <div className="cinema-orb cinema-orb-2" />
        </div>
        <div className="relative z-10 max-w-md w-full rounded-3xl border border-[var(--border-strong)] apple-glass p-8 text-center space-y-5 shadow-2xl">
          <img
            src="/cinecore-mark.png"
            alt="CineCore"
            className="w-20 h-20 mx-auto object-contain cinecore-logo-float"
          />
          <div className="space-y-2">
            <h1 className="font-display text-3xl text-[var(--ink-primary)]">
              Something went sideways
            </h1>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              Your work is safely saved. Reload the studio to pick up right where you left off.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white accent-gradient-bg shadow-md hover:opacity-95 transition-opacity cursor-pointer"
            >
              Reload Studio
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/';
              }}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              Go Home
            </button>
          </div>
        </div>
      </div>
    );
  }
}
