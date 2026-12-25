import { useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, ExternalLink, FolderOpen, Loader2, LogOut, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { FILMMAKER_ROLES, FilmmakerRole, CineCoreUserProfile } from '../../services/userProfileService';
import { useAuthStore } from '../../store/useAuthStore';
import { useCineCoreStore } from '../../store/useCineCoreStore';
import { Badge, Button, Field, Input, Modal, Select, Textarea } from '../common/ui';

interface ProfileFormProps {
  user: User;
  profile: CineCoreUserProfile | null;
  firestoreUnavailable: boolean;
  profileError: string | null;
  loading: boolean;
  onRefreshProfile: () => Promise<void>;
  onSave: (patch: {
    displayName: string;
    role: FilmmakerRole;
    studioName: string;
    phone: string;
    location: string;
    bio: string;
    preferredLanguage: string;
    defaultCurrency: string;
    onboardingCompleted: boolean;
  }) => Promise<void>;
  onLogout: () => Promise<void>;
  onClose: () => void;
  showToast: (message: string, tone?: 'info' | 'success' | 'warn') => void;
}

function ProfileModalForm({
  user,
  profile,
  firestoreUnavailable,
  profileError,
  loading,
  onRefreshProfile,
  onSave,
  onLogout,
  onClose,
  showToast,
}: ProfileFormProps) {
  const [displayName, setDisplayName] = useState(
    () => profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Filmmaker'
  );
  const [role, setRole] = useState<FilmmakerRole>(() => profile?.role || 'Writer');
  const [studioName, setStudioName] = useState(() => profile?.studioName || '');
  const [phone, setPhone] = useState(() => profile?.phone || '');
  const [location, setLocation] = useState(() => profile?.location || '');
  const [bio, setBio] = useState(() => profile?.bio || '');
  const [preferredLanguage, setPreferredLanguage] = useState(() => profile?.preferredLanguage || 'en-US');
  const [defaultCurrency, setDefaultCurrency] = useState(() => profile?.defaultCurrency || 'USD');

  const fieldsDisabled = !profile || loading;

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!profile) {
          showToast('Cloud Firestore is not connected yet — scripts & media still sync to Supabase.', 'warn');
          return;
        }
        try {
          await onSave({
            displayName,
            role,
            studioName,
            phone,
            location,
            bio,
            preferredLanguage,
            defaultCurrency,
            onboardingCompleted: true,
          });
          showToast('Profile saved to Cloud Firestore', 'success');
          onClose();
        } catch {
          showToast('Failed to save profile — check Firestore rules & setup.', 'warn');
        }
      }}
      className="space-y-3.5"
    >
      {!profile && (
        <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 text-xs text-[var(--ink-secondary)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex-1 min-w-[200px]">
            <strong className="text-[var(--ink-primary)]">Optional Firestore Profile:</strong>{' '}
            {firestoreUnavailable
              ? `Cloud Firestore API is currently disabled on ${import.meta.env.VITE_FIREBASE_PROJECT_ID || 'your Firebase project'}.`
              : profileError || 'Extended profile fields sync once Cloud Firestore is enabled.'}{' '}
            Your authentication, Supabase storage, and Google Docs work independently.
          </div>
          <Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => onRefreshProfile()}>
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <Field label="Display Name">
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={120} disabled={fieldsDisabled} />
        </Field>
        <Field label="Primary Role">
          <Select className="w-full" value={role} onChange={(e) => setRole(e.target.value as FilmmakerRole)} disabled={fieldsDisabled}>
            {FILMMAKER_ROLES.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </Select>
        </Field>
        <Field label="Production Banner / Studio Name">
          <Input value={studioName} onChange={(e) => setStudioName(e.target.value)} maxLength={120} disabled={fieldsDisabled} />
        </Field>
        <Field label="Phone">
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} disabled={fieldsDisabled} />
        </Field>
        <Field label="City / Country">
          <Input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={120} disabled={fieldsDisabled} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Dictation Lang">
            <Input value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)} maxLength={20} disabled={fieldsDisabled} />
          </Field>
          <Field label="Currency">
            <Input value={defaultCurrency} onChange={(e) => setDefaultCurrency(e.target.value.toUpperCase())} maxLength={10} disabled={fieldsDisabled} />
          </Field>
        </div>
      </div>
      <Field label="Bio & Credits">
        <Textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={1000} placeholder="Write a short filmmaker bio…" disabled={fieldsDisabled} />
      </Field>

      <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
        <Button type="button" variant="danger" size="sm" onClick={onLogout}>
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={loading || !profile}>
            <Save className="w-3.5 h-3.5" /> Save to Firestore
          </Button>
        </div>
      </div>
    </form>
  );
}

export function ProfileModal() {
  const {
    profileModalOpen,
    setProfileModalOpen,
    user,
    profile,
    firestoreUnavailable,
    profileError,
    refreshProfile,
    updateUserProfile,
    connectGoogleDrive,
    googleDriveConnected,
    logout,
    loading,
  } = useAuthStore();
  const {
    showToast,
    cloudSyncStatus,
    driveSyncStatus,
    projects,
    activeProjectId,
  } = useCineCoreStore();
  const activeProj = projects.find((p) => p.id === activeProjectId);

  if (!user) return null;

  const shownName = profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Filmmaker';
  const shownPhoto = profile?.photoURL || user.photoURL || '';
  const formKey = `${user.uid}:${profile ? 'fs' : 'fallback'}`;

  return (
    <Modal
      open={profileModalOpen}
      onClose={() => setProfileModalOpen(false)}
      title="Account & Connected Services"
      subtitle="Firebase (Auth) · Supabase (Primary Storage & DB) · Google Drive/Docs (Live Documents)."
      width="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Account Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[var(--bg-subtle)]/70">
          <div className="flex items-center gap-3">
            {shownPhoto ? (
              <img src={shownPhoto} alt={shownName} className="w-12 h-12 rounded-full object-cover border border-[var(--border-strong)]" />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[var(--accent-primary)] text-white flex items-center justify-center font-display text-2xl">
                {(shownName || user.email || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <div className="font-semibold text-sm text-[var(--ink-primary)]">{shownName}</div>
              <div className="text-xs text-[var(--ink-muted)]">{user.email}</div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(user.uid);
                  showToast('Copied Firebase UID (Supabase owner_id)', 'info');
                }}
                className="font-mono-ui text-[10px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer mt-0.5 block"
                title="Click to copy — matches Supabase owner_id and storage folder"
              >
                UID: {user.uid}
              </button>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <Badge tone="sage">
                  <ShieldCheck className="w-3 h-3" /> Firebase Auth
                </Badge>
                <Badge tone={cloudSyncStatus === 'synced' ? 'teal' : cloudSyncStatus === 'error' ? 'danger' : 'amber'}>
                  Supabase Storage: {cloudSyncStatus}
                </Badge>
                <Badge tone={googleDriveConnected ? 'sage' : driveSyncStatus === 'error' ? 'danger' : 'neutral'}>
                  Google Docs: {driveSyncStatus === 'syncing' ? 'syncing' : googleDriveConnected ? 'live' : 'connect'}
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!googleDriveConnected && (
              <Button
                size="sm"
                variant="secondary"
                disabled={driveSyncStatus === 'syncing'}
                onClick={() => void connectGoogleDrive()}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                Connect Drive
              </Button>
            )}
            {activeProj?.googleDriveFolderUrl && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => window.open(activeProj.googleDriveFolderUrl!, '_blank', 'noopener,noreferrer')}
              >
                <ExternalLink className="w-3.5 h-3.5" /> Drive Folder
              </Button>
            )}
          </div>
        </div>

        {/* Automatic Sync Status Rows (no manual push/pull buttons) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <div className="min-w-0">
              <div className="font-semibold text-[var(--ink-primary)] leading-tight">Firebase Auth</div>
              <div className="text-[10.5px] text-[var(--ink-muted)] truncate">Identity active</div>
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 flex items-center gap-2.5">
            {cloudSyncStatus === 'syncing' ? (
              <Loader2 className="w-4 h-4 text-[var(--accent-teal)] animate-spin shrink-0" />
            ) : (
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ml-0.5 ${
                  cloudSyncStatus === 'synced'
                    ? 'bg-emerald-500'
                    : cloudSyncStatus === 'error'
                    ? 'bg-red-500'
                    : 'bg-amber-400'
                }`}
              />
            )}
            <div className="min-w-0">
              <div className="font-semibold text-[var(--ink-primary)] leading-tight">Supabase Storage</div>
              <div className="text-[10.5px] text-[var(--ink-muted)] truncate">
                {cloudSyncStatus === 'syncing'
                  ? 'Auto-syncing…'
                  : cloudSyncStatus === 'synced'
                  ? 'Auto-synced'
                  : cloudSyncStatus === 'error'
                  ? 'Retrying automatically'
                  : 'Standby'}
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 flex items-center gap-2.5">
            {driveSyncStatus === 'syncing' ? (
              <Loader2 className="w-4 h-4 text-[#0ea5e9] animate-spin shrink-0" />
            ) : (
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ml-0.5 ${
                  googleDriveConnected ? 'bg-emerald-500' : 'bg-[var(--ink-muted)]/50'
                }`}
              />
            )}
            <div className="min-w-0">
              <div className="font-semibold text-[var(--ink-primary)] leading-tight">Google Drive</div>
              <div className="text-[10.5px] text-[var(--ink-muted)] truncate">
                {googleDriveConnected ? 'Auto-syncing in folder' : 'Connect to enable'}
              </div>
            </div>
          </div>
        </div>

        {profileModalOpen && (
          <ProfileModalForm
            key={formKey}
            user={user}
            profile={profile}
            firestoreUnavailable={firestoreUnavailable}
            profileError={profileError}
            loading={loading}
            onRefreshProfile={refreshProfile}
            onSave={updateUserProfile}
            onLogout={logout}
            onClose={() => setProfileModalOpen(false)}
            showToast={showToast}
          />
        )}
      </div>
    </Modal>
  );
}
