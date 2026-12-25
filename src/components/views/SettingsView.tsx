import { useState } from 'react';
import {
  Check,
  Download,
  FolderOpen,
  Globe,
  IndianRupee,
  LogOut,
  Moon,
  Palette,
  RefreshCw,
  Save,
  ShieldAlert,
  Sun,
  Trash2,
} from 'lucide-react';
import { deleteAllAccountData } from '../../services/supabaseStorageService';
import { convertCurrency } from '../../services/currencyService';
import { useAccessStore } from '../../store/useAccessStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import {
  SUPPORTED_CURRENCIES,
  SUPPORTED_LANGUAGES,
  StudioRole,
} from '../../types/access';
import { PaletteId } from '../../types/cinecore';
import { downloadTextFile } from '../../utils/storage';
import { ROLE_LIST, ROLE_META, needsGoogleDrivePrompt } from '../../utils/rbac';
import { Badge, Button, Card, Field, Input, PageHeader, Select, Textarea } from '../common/ui';

const STUDIO_PALETTES: Array<{ id: PaletteId; name: string; gradient: string }> = [
  { id: 'sunset', name: 'Malabar Sunset', gradient: 'linear-gradient(135deg, #ff8a00 0%, #f04e37 48%, #e11d74 100%)' },
  { id: 'ocean', name: 'Pacific Glass', gradient: 'linear-gradient(135deg, #0071e3 0%, #5856d6 52%, #00a8c6 100%)' },
  { id: 'aurora', name: 'Northern Aurora', gradient: 'linear-gradient(135deg, #00b894 0%, #0984e3 52%, #9b59b6 100%)' },
  { id: 'royal', name: 'Velvet Premiere', gradient: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 58%, #f59e0b 100%)' },
  { id: 'ember', name: 'Kodak Chrome', gradient: 'linear-gradient(135deg, #e63946 0%, #f4a261 52%, #2a9d8f 100%)' },
  { id: 'cyber', name: 'Neon Noir', gradient: 'linear-gradient(135deg, #00d2ff 0%, #8b5cf6 50%, #ff2e93 100%)' },
];

export function SettingsView() {
  const user = useAuthStore((s) => s.user);
  const googleDriveConnected = useAuthStore((s) => s.googleDriveConnected);
  const connectGoogleDrive = useAuthStore((s) => s.connectGoogleDrive);
  const logout = useAuthStore((s) => s.logout);
  const project = useActiveProject();
  const { theme, toggleTheme, palette, setPalette, showToast, updateMeta } = useCineCoreStore();
  const {
    profile,
    submitOnboarding,
    displayCurrency,
    setDisplayCurrency,
    preferredLanguage,
    setPreferredLanguage,
    fxRates,
    refreshFxRates,
    setActiveProjectRole,
  } = useAccessStore();

  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [role, setRole] = useState<StudioRole>(profile?.role || 'director');
  const [specialty, setSpecialty] = useState(profile?.specialty || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [city, setCity] = useState(profile?.city || '');
  const [studioName, setStudioName] = useState(profile?.studioName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [fxBusy, setFxBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);

  const sampleInr = 10_00_000;
  const convertedSample = convertCurrency(sampleInr, 'INR', displayCurrency, fxRates);
  const showDrive = needsGoogleDrivePrompt(role);

  const handleSaveProfile = async () => {
    if (!user) return;
    await submitOnboarding({
      email: user.email || '',
      displayName: displayName.trim() || 'Filmmaker',
      photoURL: user.photoURL || null,
      role,
      specialty: specialty.trim(),
      phone: phone.trim(),
      city: city.trim(),
      bio: bio.trim(),
      studioName: studioName.trim(),
      preferredLanguage,
      displayCurrency,
      onboardingCompleted: true,
      drivePrompted: profile?.drivePrompted || showDrive,
    });
    setActiveProjectRole(role);
    showToast('Settings saved', 'success');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Personalize Your Studio"
        title="Settings"
        subtitle="Manage your profile, role, language, live currency conversion (INR default), themes, and account security."
        actions={
          <Button variant="primary" onClick={() => void handleSaveProfile()}>
            <Save className="w-4 h-4" /> Save Changes
          </Button>
        }
      />

      {/* Profile & Craft Role */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl text-[var(--ink-primary)]">Profile &amp; Department</h2>
            <p className="text-xs text-[var(--ink-muted)]">Visible inside the Contacts directory (Director, Producer &amp; Actor access only).</p>
          </div>
          <Badge tone="primary">{ROLE_META[role].label}</Badge>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Full Name">
            <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </Field>
          <Field label="Primary Job Position">
            <Select className="w-full" value={role} onChange={(e) => setRole(e.target.value as StudioRole)}>
              {ROLE_LIST.map((r) => (
                <option key={r} value={r}>{ROLE_META[r].label} — {ROLE_META[r].department}</option>
              ))}
            </Select>
          </Field>
          <Field label="Specialty / Task">
            <Input value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="e.g., Crowd AD, Continuity, Hero Props" />
          </Field>
          <Field label="Phone / WhatsApp">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
          </Field>
          <Field label="City / Base">
            <Input value={city} onChange={(e) => setCity(e.target.value)} />
          </Field>
          <Field label="Production Banner / Studio">
            <Input value={studioName} onChange={(e) => setStudioName(e.target.value)} />
          </Field>
        </div>
        <Field label="Bio & Credits">
          <Textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Short filmmaker bio & credits…" />
        </Field>
      </Card>

      {/* Currency & Live FX Market Rates */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-[var(--accent-primary)]" />
            <div>
              <h2 className="font-display text-xl text-[var(--ink-primary)]">Currency &amp; Live Exchange Rates</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Indian Rupees (INR ₹) is the default. View any project’s budgets &amp; rates live in your preferred currency without altering the project’s canonical numbers.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled={fxBusy}
            onClick={async () => {
              setFxBusy(true);
              await refreshFxRates(true);
              setFxBusy(false);
              showToast('Updated live currency rates', 'success');
            }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${fxBusy ? 'animate-spin' : ''}`} /> Refresh Rates
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Your Personal Display Currency">
            <Select className="w-full" value={displayCurrency} onChange={(e) => setDisplayCurrency(e.target.value)}>
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>{c.code} ({c.symbol}) — {c.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Active Project Base Currency">
            <Select
              className="w-full"
              value={project.meta.currency || 'INR'}
              onChange={(e) => {
                updateMeta({ currency: e.target.value });
                showToast(`Project base currency set to ${e.target.value}`, 'info');
              }}
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>{c.code} ({c.symbol}) — {c.name}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>
            FX Sample: <strong className="font-mono-ui">₹10,00,000</strong> →{' '}
            <strong className="font-mono-ui text-[var(--accent-primary)]">
              {new Intl.NumberFormat(displayCurrency === 'INR' ? 'en-IN' : 'en-US', {
                style: 'currency',
                currency: displayCurrency,
                maximumFractionDigits: displayCurrency === 'USD' ? 2 : 0,
              }).format(convertedSample)}
            </strong>
          </span>
          <Badge tone={fxRates.source === 'live' ? 'sage' : 'amber'}>
            {fxRates.source === 'live' ? 'Live Market Rate' : 'Offline Fallback'} · Updated {new Date(fxRates.fetchedAt).toLocaleTimeString()}
          </Badge>
        </div>
      </Card>

      {/* Language & Themes */}
      <div className="grid grid-cols-1 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[var(--accent-teal)]" />
            <h2 className="font-display text-xl text-[var(--ink-primary)]">Language &amp; Region</h2>
          </div>
          <Field label="Interface & Dictation Language">
            <Select className="w-full max-w-md" value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)}>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label} ({l.native})</option>
              ))}
            </Select>
          </Field>
          {showDrive && (
            <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-medium">
                <FolderOpen className="w-3.5 h-3.5 text-[#0ea5e9]" />
                Google Drive ({ROLE_META[role].shortLabel})
              </span>
              <Button size="sm" variant={googleDriveConnected ? 'secondary' : 'primary'} onClick={() => void connectGoogleDrive()}>
                {googleDriveConnected ? 'Connected' : 'Connect'}
              </Button>
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-[var(--accent-violet)]" />
              <h2 className="font-display text-xl text-[var(--ink-primary)]">Appearance (12 Themes)</h2>
            </div>
            <Button size="sm" variant="secondary" onClick={toggleTheme}>
              {theme === 'daylight' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {theme === 'daylight' ? 'Dark' : 'Light'}
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {STUDIO_PALETTES.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => setPalette(pl.id)}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left text-xs cursor-pointer transition-colors ${
                  palette === pl.id ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]' : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span className="w-7 h-7 rounded-lg shrink-0 shadow-xs" style={{ background: pl.gradient }} />
                <span className="font-semibold flex-1 whitespace-nowrap">{pl.name}</span>
                {palette === pl.id && <Check className="w-3.5 h-3.5 shrink-0 text-[var(--accent-primary)]" />}
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* Data, Privacy & Account */}
      <Card className="p-5 sm:p-6 space-y-4 border-red-500/20">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-red-400" />
          <h2 className="font-display text-xl text-[var(--ink-primary)]">Data, Privacy &amp; Account</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              downloadTextFile(`${project.meta.title.toLowerCase().replace(/\s+/g, '_')}.json`, JSON.stringify(project, null, 2), 'application/json');
              showToast('Exported full JSON backup', 'success');
            }}
          >
            <Download className="w-3.5 h-3.5" /> Export Project Backup
          </Button>
          <Button size="sm" variant="secondary" onClick={() => window.open('/privacy.html', '_blank', 'noopener,noreferrer')}>
            Privacy Policy
          </Button>
          <Button size="sm" variant="secondary" onClick={() => window.open('/security.html', '_blank', 'noopener,noreferrer')}>
            Security Standards
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void logout()}>
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </Button>
        </div>

        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
          <p className="text-xs text-[var(--ink-muted)]">
            Type <code className="font-mono-ui text-red-400">DELETE</code> to permanently wipe all your cloud projects, snapshots, doc links, and media files.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="Type DELETE to confirm"
              className="max-w-[200px] text-xs"
            />
            <Button
              size="sm"
              variant="danger"
              disabled={deleteConfirm !== 'DELETE' || deleting}
              onClick={async () => {
                setDeleting(true);
                try {
                  await deleteAllAccountData(user?.uid);
                  showToast('Cloud data deleted', 'info');
                  await logout();
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Account deletion requires updated backend.', 'warn');
                } finally {
                  setDeleting(false);
                }
              }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete All Cloud Data
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
