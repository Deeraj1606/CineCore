import React, { useState } from 'react';
import {
  AlertCircle,
  Cloud,
  Film,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { isFirebaseConfigured } from '../../lib/firebase';
import { useAuthStore } from '../../store/useAuthStore';
import { Button, Input } from '../common/ui';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const {
    initialized,
    loading,
    user,
    error,
    signInGoogle,
    signInEmail,
    signUpEmail,
    clearError,
  } = useAuthStore();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  // Signed in — enter CineCore studio.
  if (user) return <>{children}</>;

  return (
    <div className="min-h-screen w-screen cinema-canvas-bg flex items-center justify-center p-5 relative overflow-hidden">
      <div className="cinema-orbs-layer" aria-hidden="true">
        <div className="cinema-orb cinema-orb-1" />
        <div className="cinema-orb cinema-orb-2" />
        <div className="cinema-orb cinema-orb-3" />
      </div>

      <div
        className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-[var(--border-strong)] apple-glass"
        style={{ boxShadow: '0 30px 90px -24px rgba(0,0,0,0.55)' }}
      >
        {/* Left Atmospheric Brand Panel */}
        <div
          className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-between text-white relative overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 20% 18%, rgba(255,138,0,0.2), transparent 52%), radial-gradient(circle at 86% 88%, rgba(225,29,116,0.22), transparent 54%), #0d0c11',
          }}
        >
          <div className="sprocket-edge absolute top-0 left-0 right-0 opacity-25" />
          <div className="sprocket-edge absolute bottom-0 left-0 right-0 opacity-25" />

          <div className="relative space-y-6 pt-2">
            <div className="flex flex-col items-start">
              <img
                src="/cinecore-wordmark.png"
                alt="CineCore"
                className="w-48 h-auto object-contain cinecore-logo-float select-none"
              />
            </div>

            <div className="space-y-3">
              <h1 className="font-display text-3xl sm:text-4xl leading-[1.08] text-white">
                From first spark to final call sheet.
              </h1>
              <p className="text-xs text-white/70 leading-relaxed">
                Write dynamically linked screenplays, map story flow and character arcs, organize storyboards and scouting photos, and manage cast, crew, stripboards, and budgets in one calm workspace.
              </p>
            </div>
          </div>

          <div className="relative space-y-2.5 pt-8">
            <div className="flex items-center gap-2.5 text-[11.5px] text-white/80">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Private, account-isolated workspaces</span>
            </div>
            <div className="flex items-center gap-2.5 text-[11.5px] text-white/80">
              <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Seamless cloud library &amp; Google Docs integration</span>
            </div>
            <div className="flex items-center gap-2.5 text-[11.5px] text-white/80">
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Encrypted transport &amp; signed media access</span>
            </div>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center space-y-6">
          {!initialized ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3 text-[var(--ink-muted)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
              <span className="text-xs font-mono-ui uppercase tracking-wider">Opening studio…</span>
            </div>
          ) : !isFirebaseConfigured ? (
            <div className="space-y-4 text-center py-8">
              <img
                src="/cinecore-mark.png"
                alt="CineCore"
                className="w-16 h-16 mx-auto object-contain cinecore-logo-float"
              />
              <h2 className="font-display text-2xl text-[var(--ink-primary)]">
                Studio sign-in is temporarily unavailable
              </h2>
              <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto leading-relaxed">
                We couldn&rsquo;t connect to authentication right now. Please refresh in a moment or check back shortly.
              </p>
              <div className="pt-2">
                <Button variant="secondary" onClick={() => window.location.reload()}>
                  Retry Connection
                </Button>
              </div>
              <div className="pt-4 flex items-center justify-center gap-3 text-[10.5px] text-[var(--ink-muted)]">
                <a href="/privacy.html" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--ink-primary)] hover:underline">
                  Privacy Policy
                </a>
                <span>·</span>
                <a href="/terms.html" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--ink-primary)] hover:underline">
                  Terms of Service
                </a>
                <span>·</span>
                <a href="/security.html" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--ink-primary)] hover:underline">
                  Security
                </a>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="space-y-1">
                <div className="font-mono-ui text-[10px] uppercase tracking-[0.18em] text-[var(--accent-primary)] flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5" /> Welcome to CineCore
                </div>
                <h2 className="font-display text-4xl text-[var(--ink-primary)]">
                  {mode === 'signin' ? 'Sign in to your Studio' : 'Create your Account'}
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Access your screenplays, drafts, storyboards, and documents from anywhere.
                </p>
              </div>

              {error && (
                <div
                  onClick={clearError}
                  className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-xs text-red-600 dark:text-red-400 flex items-start gap-2 cursor-pointer"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Primary Google Sign-In */}
              <button
                onClick={signInGoogle}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] text-sm font-semibold text-[var(--ink-primary)] transition-all cursor-pointer disabled:opacity-50 shadow-xs"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.29v3.1A12 12 0 0 0 12 24z" />
                  <path fill="#FBBC05" d="M5.3 14.29a7.18 7.18 0 0 1 0-4.58v-3.1H1.29a12 12 0 0 0 0 10.78l4.01-3.1z" />
                  <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4.01 3.1C6.24 6.86 8.88 4.75 12 4.75z" />
                </svg>
                {loading ? 'Connecting…' : 'Continue with Google'}
              </button>
              <p className="text-[10.5px] text-center text-[var(--ink-muted)] -mt-2 leading-snug">
                Connects with Google Drive &amp; Docs (CineCore files only) so your documents stay in sync automatically.
              </p>

              <div className="flex items-center gap-3 text-[10px] font-mono-ui uppercase tracking-wider text-[var(--ink-muted)]">
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                or email
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (mode === 'signin') signInEmail(email, password);
                  else signUpEmail(email, password, displayName);
                }}
                className="space-y-3"
              >
                {mode === 'signup' && (
                  <Input
                    required
                    placeholder="Your Name / Filmmaker Credit"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                )}
                <Input
                  required
                  type="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Input
                  required
                  type="password"
                  minLength={6}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : mode === 'signin' ? 'Sign In' : 'Create Account'}
                </Button>
              </form>

              <div className="text-center text-xs text-[var(--ink-secondary)]">
                {mode === 'signin' ? (
                  <>
                    New to CineCore?{' '}
                    <button onClick={() => setMode('signup')} className="font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer">
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button onClick={() => setMode('signin')} className="font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer">
                      Sign in
                    </button>
                  </>
                )}
              </div>

              <div className="pt-2 flex items-center justify-center gap-3 text-[10.5px] text-[var(--ink-muted)]">
                <a href="/privacy.html" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--ink-primary)] hover:underline">
                  Privacy Policy
                </a>
                <span>·</span>
                <a href="/terms.html" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--ink-primary)] hover:underline">
                  Terms of Service
                </a>
                <span>·</span>
                <a href="/security.html" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--ink-primary)] hover:underline">
                  Security
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
