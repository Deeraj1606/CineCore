import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clapperboard,
  Cloud,
  Database,
  Loader2,
  Lock,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { isFirebaseConfigured } from '../../lib/firebase';
import { isSupabaseConfigured, supabaseUrl } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';
import { Badge, Button, Input } from '../common/ui';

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

  // Signed in! Enter CineCore studio.
  if (user) return <>{children}</>;

  return (
    <div className="min-h-screen w-screen cinema-canvas-bg flex items-center justify-center p-5 relative overflow-hidden">
      <div className="cinema-orbs-layer" aria-hidden="true">
        <div className="cinema-orb cinema-orb-1" />
        <div className="cinema-orb cinema-orb-2" />
        <div className="cinema-orb cinema-orb-3" />
      </div>
      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-[var(--border-strong)] apple-glass" style={{ boxShadow: '0 30px 90px -24px rgba(0,0,0,0.55)' }}>
        {/* Left Apple Graphite Brand Panel */}
        <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-between text-white relative overflow-hidden" style={{ background: '#111113' }}>
          <div className="sprocket-edge absolute top-0 left-0 right-0 opacity-30" />
          <div className="sprocket-edge absolute bottom-0 left-0 right-0 opacity-30" />
          <div
            className="absolute -right-24 -bottom-24 w-80 h-80 rounded-full pointer-events-none opacity-55"
            style={{ background: 'radial-gradient(circle, #f04e37 0%, #e11d74 42%, transparent 72%)' }}
          />
          <div
            className="absolute -left-16 -top-16 w-56 h-56 rounded-full pointer-events-none opacity-35"
            style={{ background: 'radial-gradient(circle, #ff8a00 0%, #7c3aed 55%, transparent 75%)' }}
          />

          <div className="relative space-y-6 pt-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl accent-gradient-bg flex items-center justify-center shadow-lg">
                <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
              <div>
                <div className="font-display text-3xl leading-none tracking-wide">cinecore</div>
                <div className="font-mono-ui text-[9px] uppercase tracking-[0.24em] text-white/50">
                  cinema studio
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h1 className="font-display text-4xl leading-[1.06] text-white">
                From first spark to final call sheet.
              </h1>
              <p className="text-xs text-white/65 leading-relaxed">
                Write dynamically linked screenplays, map character arcs, upload storyboard frames &amp; scouting photos, and manage cast, crew, stripboards, and budgets in one cloud-synced studio.
              </p>
            </div>
          </div>

          <div className="relative space-y-2.5 pt-8">
            <div className="flex items-center gap-2.5 text-[11px] text-white/80">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Google Sign-In &amp; profiles via <strong>Firebase Auth + Firestore</strong></span>
            </div>
            <div className="flex items-center gap-2.5 text-[11px] text-white/80">
              <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Scripts, photos &amp; storyboards in <strong>Supabase Storage</strong></span>
            </div>
            <div className="flex items-center gap-2.5 text-[11px] text-white/80">
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Owner-scoped Row-Level Security &amp; private media buckets</span>
            </div>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center space-y-6">
          {!initialized ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3 text-[var(--ink-muted)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
              <span className="text-xs font-mono-ui uppercase tracking-wider">Restoring studio session…</span>
            </div>
          ) : !isFirebaseConfigured ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge tone="amber">Firebase Setup Required</Badge>
                {isSupabaseConfigured && (
                  <Badge tone="sage">
                    <CheckCircle2 className="w-3 h-3" /> Supabase Ready
                  </Badge>
                )}
              </div>

              <div>
                <h2 className="font-display text-3xl text-[var(--ink-primary)]">
                  Connect your Firebase Project
                </h2>
                <p className="text-xs text-[var(--ink-secondary)] mt-1 leading-relaxed">
                  Supabase is already provisioned and ready. Link your Firebase project to activate Google Sign-In and Cloud Firestore user profiles — the sign-in gate unlocks automatically once keys are in <code className="font-mono-ui bg-[var(--bg-subtle)] px-1 rounded">.env.local</code>.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-2.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
                  <Database className="w-4 h-4 text-[var(--accent-teal)]" />
                  Live Supabase Project Connected
                </div>
                <div className="font-mono-ui text-[10.5px] text-[var(--ink-secondary)] break-all">
                  {supabaseUrl}
                </div>
                <div className="text-[11px] text-[var(--ink-muted)]">
                  Tables: <code>cinecore_projects</code>, <code>cinecore_media</code>, <code>cinecore_project_snapshots</code> · Private Bucket: <code>cinecore-media</code>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary-soft)] p-4 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
                  <Terminal className="w-4 h-4 text-[var(--accent-primary)]" />
                  3-Step Activation
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-[11.5px] text-[var(--ink-secondary)]">
                  <li>
                    Sign in to Firebase CLI: <code className="font-mono-ui bg-[var(--bg-surface)] px-1.5 py-0.5 rounded">npx -y firebase-tools@latest login</code>
                  </li>
                  <li>
                    Create/select a Firebase project &amp; copy its Web SDK config into <code className="font-mono-ui bg-[var(--bg-surface)] px-1.5 py-0.5 rounded">.env.local</code>, then deploy <code className="font-mono-ui bg-[var(--bg-surface)] px-1.5 py-0.5 rounded">firestore.rules</code> &amp; Google Auth.
                  </li>
                  <li>
                    Add your Firebase Project ID inside <strong>Supabase Dashboard → Authentication → Third-Party Auth → Firebase</strong>.
                  </li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="space-y-1">
                <div className="font-mono-ui text-[10px] uppercase tracking-[0.18em] text-[var(--accent-primary)] flex items-center gap-1.5">
                  <Clapperboard className="w-3.5 h-3.5" /> Welcome to CineCore
                </div>
                <h2 className="font-display text-4xl text-[var(--ink-primary)]">
                  {mode === 'signin' ? 'Sign in to your Studio' : 'Create your Studio Account'}
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Your scripts, scouting photos, and storyboards sync securely to Supabase; your profile lives in Cloud Firestore.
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
                Signs in via Firebase and requests <strong>Google Drive &amp; Docs</strong> (app files only) so new documents connect directly to Drive while Supabase stores your studio data.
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
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
