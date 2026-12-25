import { useState } from 'react';
import { Check, FolderOpen, KeyRound, Loader2, Sparkles } from 'lucide-react';
import {
  SUPPORTED_CURRENCIES,
  SUPPORTED_LANGUAGES,
  StudioRole,
} from '../../types/access';
import { useAccessStore } from '../../store/useAccessStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useCineCoreStore } from '../../store/useCineCoreStore';
import { ROLE_LIST, ROLE_META, needsGoogleDrivePrompt } from '../../utils/rbac';
import { consumePendingInviteCode, peekPendingInviteCode } from '../../utils/uiSession';
import { Button, Field, Input, Select } from '../common/ui';

export function OnboardingModal() {
  const user = useAuthStore((s) => s.user);
  const googleDriveConnected = useAuthStore((s) => s.googleDriveConnected);
  const connectGoogleDrive = useAuthStore((s) => s.connectGoogleDrive);
  const {
    profile,
    onboardingOpen,
    setOnboardingOpen,
    submitOnboarding,
    requestJoin,
  } = useAccessStore();
  const { showToast, setActivePage } = useCineCoreStore();

  const [step, setStep] = useState<'role' | 'details' | 'drive_or_join'>('role');
  const [displayName, setDisplayName] = useState(
    () => profile?.displayName || user?.displayName || user?.email?.split('@')[0] || ''
  );
  const [role, setRole] = useState<StudioRole>(() => profile?.role || 'director');
  const [specialty, setSpecialty] = useState(() => profile?.specialty || '');
  const [phone, setPhone] = useState(() => profile?.phone || '');
  const [city, setCity] = useState(() => profile?.city || '');
  const [studioName, setStudioName] = useState(() => profile?.studioName || '');
  const [preferredLanguage, setPreferredLanguage] = useState(() => profile?.preferredLanguage || 'en-IN');
  const [displayCurrency, setDisplayCurrency] = useState(() => profile?.displayCurrency || 'INR');
  const [driveBusy, setDriveBusy] = useState(false);
  const [joinCode, setJoinCode] = useState(() => peekPendingInviteCode() || '');
  const [joinMessage, setJoinMessage] = useState('');
  const [saving, setSaving] = useState(false);

  if (!user || !onboardingOpen) return null;

  const meta = ROLE_META[role];
  const askDrive = needsGoogleDrivePrompt(role);

  const handleFinish = async (mode: 'solo' | 'join') => {
    setSaving(true);
    try {
      await submitOnboarding({
        email: user.email || '',
        displayName: displayName.trim() || user.displayName || 'Filmmaker',
        photoURL: user.photoURL || null,
        role,
        specialty: specialty.trim(),
        phone: phone.trim(),
        city: city.trim(),
        bio: profile?.bio || '',
        studioName: studioName.trim(),
        preferredLanguage,
        displayCurrency,
        onboardingCompleted: true,
        drivePrompted: askDrive,
      });

      if (mode === 'join' && joinCode.trim()) {
        try {
          await requestJoin({
            secretCode: joinCode.trim(),
            requestedRole: role,
            specialty: specialty.trim(),
            message: joinMessage.trim(),
          });
          consumePendingInviteCode();
          showToast('Join request sent — waiting for Director/Producer approval.', 'success');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not submit join code.', 'warn');
        }
      } else {
        showToast(`Welcome, ${meta.label}! Studio configured for ${displayCurrency}.`, 'success');
        setActivePage(role === 'director' ? 'projects' : meta.defaultPage);
      }
      setOnboardingOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <div className="cinema-orbs-layer" aria-hidden="true">
        <div className="cinema-orb cinema-orb-1" />
        <div className="cinema-orb cinema-orb-2" />
        <div className="cinema-orb cinema-orb-3" />
      </div>

      <div
        className="relative z-10 w-full max-w-3xl rounded-3xl border border-[var(--border-strong)] apple-glass p-5 sm:p-8 space-y-6 my-auto animate-enter max-h-[94dvh] overflow-y-auto"
        style={{ boxShadow: '0 32px 90px -20px rgba(0,0,0,0.65)' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/cinecore-mark.png" alt="CineCore" className="w-10 h-10 object-contain cinecore-mark-icon shrink-0" />
            <div>
              <div className="font-mono-ui text-[10px] uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                Welcome to CineCore · Step {step === 'role' ? '1' : step === 'details' ? '2' : '3'} of 3
              </div>
              <h1 className="font-display text-2xl sm:text-3xl text-[var(--ink-primary)] leading-tight">
                {step === 'role'
                  ? 'Select Your Department & Position'
                  : step === 'details'
                  ? 'Your Filmmaker Profile & Contacts'
                  : askDrive
                  ? 'Connect Google Drive & Enter Film'
                  : 'Start Solo or Join a Film'}
              </h1>
            </div>
          </div>
          <span
            className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-[10.5px] font-bold text-white shrink-0"
            style={{ background: meta.gradient }}
          >
            {meta.shortLabel}
          </span>
        </div>

        {/* Step 1: Job Position */}
        {step === 'role' && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--ink-secondary)]">
              CineCore customizes your workspace, tools, and permissions automatically for your craft. You can always request a different role per film.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {ROLE_LIST.map((r) => {
                const m = ROLE_META[r];
                const active = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] shadow-xs'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className="text-[10px] font-mono-ui font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: m.accent }}
                      >
                        {m.shortLabel}
                      </span>
                      {active && <Check className="w-4 h-4 text-[var(--accent-primary)]" />}
                    </div>
                    <div className="text-xs font-bold text-[var(--ink-primary)]">{m.label}</div>
                    <div className="text-[10.5px] text-[var(--ink-muted)] mt-0.5 leading-snug">{m.summary}</div>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end pt-2">
              <Button variant="primary" size="lg" onClick={() => setStep('details')}>
                Continue as {meta.label}
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Profile & Contacts */}
        {step === 'details' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setStep('drive_or_join');
            }}
            className="space-y-4"
          >
            <p className="text-xs text-[var(--ink-secondary)]">
              Your details populate the protected <strong>Contacts directory</strong> (visible strictly to Director, Producer, and Actor roles).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Field label="Full Name">
                <Input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your name" />
              </Field>
              <Field label="Phone / WhatsApp">
                <Input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
              </Field>
              <Field label="Specialty / Task Focus (optional)">
                <Input value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="e.g., Action continuity, Hero props, Crowd AD" />
              </Field>
              <Field label="City / Base">
                <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Chennai, Mumbai, Los Angeles…" />
              </Field>
              <Field label="Production Banner / Studio">
                <Input value={studioName} onChange={(e) => setStudioName(e.target.value)} placeholder="Optional banner name" />
              </Field>
              <Field label="Email (from sign-in)">
                <Input value={user.email || ''} disabled />
              </Field>
              <Field label="Preferred Language">
                <Select className="w-full" value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)}>
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>{l.label} ({l.native})</option>
                  ))}
                </Select>
              </Field>
              <Field label="Display Currency (Live FX)">
                <Select className="w-full" value={displayCurrency} onChange={(e) => setDisplayCurrency(e.target.value)}>
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.code} ({c.symbol}) — {c.name}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="flex justify-between pt-2">
              <Button type="button" variant="ghost" onClick={() => setStep('role')}>← Back</Button>
              <Button type="submit" variant="primary" size="lg">Continue</Button>
            </div>
          </form>
        )}

        {/* Step 3: Conditional Google Drive (Director/Editor ONLY) + Join Code or Solo */}
        {step === 'drive_or_join' && (
          <div className="space-y-5">
            {askDrive && (
              <div className="rounded-2xl border border-[#0ea5e9]/40 bg-[#0ea5e9]/10 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-[200px]">
                  <div className="text-xs font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
                    <FolderOpen className="w-4 h-4 text-[#0ea5e9]" />
                    Google Drive &amp; Docs Access ({meta.label})
                  </div>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    As a <strong>{meta.label}</strong>, connecting Google Drive lets you sync scripts, notes, and edit docs right inside your dedicated CineCore Studio folder.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={googleDriveConnected ? 'secondary' : 'primary'}
                  disabled={driveBusy || googleDriveConnected}
                  onClick={async () => {
                    setDriveBusy(true);
                    try {
                      await connectGoogleDrive();
                      showToast('Google Drive connected!', 'success');
                    } catch {
                      showToast('You can connect Google Drive later inside Settings.', 'warn');
                    } finally {
                      setDriveBusy(false);
                    }
                  }}
                >
                  {driveBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : googleDriveConnected ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <FolderOpen className="w-3.5 h-3.5" />}
                  {googleDriveConnected ? 'Drive Connected' : 'Connect Google Drive'}
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Join Existing Production by Secret Code */}
              <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/80 p-4 space-y-3">
                <div className="text-xs font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[var(--accent-amber)]" />
                  Join a Film with Secret Code
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                  Enter the secret code shared by your Director or Producer. Film titles remain hidden until approved.
                </p>
                <Input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="CC-XXXX-XXXX"
                  className="font-mono-ui tracking-wider"
                />
                <Input
                  value={joinMessage}
                  onChange={(e) => setJoinMessage(e.target.value)}
                  placeholder="Short note (optional)"
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  disabled={saving || !joinCode.trim()}
                  onClick={() => void handleFinish('join')}
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Request Access to Film'}
                </Button>
              </div>

              {/* Start Independent / Solo */}
              <div className="rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary-soft)]/60 p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
                    Start Your Own Project
                  </div>
                  <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                    Begin immediately with <strong>100% pure solo control</strong>. Later, when you pitch a Producer or build your crew, share your rotatable secret code to invite departments with custom permissions.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={saving}
                  onClick={() => void handleFinish('solo')}
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Enter Studio'}
                </Button>
              </div>
            </div>

            <div className="flex justify-start">
              <Button type="button" variant="ghost" onClick={() => setStep('details')}>← Back</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
