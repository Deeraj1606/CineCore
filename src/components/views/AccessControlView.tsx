import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  KeyRound,
  Link2,
  Lock,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserMinus,
  X,
} from 'lucide-react';
import { useAccessStore } from '../../store/useAccessStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { LIFECYCLE_STAGES, RolePermissions, StudioRole } from '../../types/access';
import { PRODUCER_80_PERMISSIONS, ROLE_LIST, ROLE_META } from '../../utils/rbac';
import { Badge, Button, Card, PageHeader, Select } from '../common/ui';

const PERM_LABELS: Array<{ key: keyof RolePermissions; label: string }> = [
  { key: 'storyAccess', label: 'Story' },
  { key: 'scriptRead', label: 'Script Read' },
  { key: 'scriptComment', label: 'Comment' },
  { key: 'scriptEdit', label: 'Script Edit' },
  { key: 'docsEdit', label: 'Docs' },
  { key: 'breakdownEdit', label: 'Breakdown' },
  { key: 'propsEdit', label: 'Props' },
  { key: 'locationsEdit', label: 'Locations' },
  { key: 'castCrewEdit', label: 'Cast/Crew' },
  { key: 'scheduleEdit', label: 'Schedule' },
  { key: 'visualEdit', label: 'Visual' },
  { key: 'budgetAccess', label: 'Budget' },
  { key: 'contactsAccess', label: 'Contacts' },
  { key: 'postReleaseEdit', label: 'Post/Release' },
];

export function AccessControlView() {
  const project = useActiveProject();
  const { updateMeta, showToast } = useCineCoreStore();
  const {
    profile,
    activeRole,
    setActiveProjectRole,
    inviteInfo,
    members,
    joinRequests,
    loadAccessPanelData,
    generateOrRotateCode,
    setInviteActive,
    reviewRequest,
    updateMember,
    removeMember,
    error,
  } = useAccessStore();

  const [roleChoices, setRoleChoices] = useState<Record<string, StudioRole>>({});
  const [revealedCode, setRevealedCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isDirector = (profile?.role || 'director') === 'director';
  const curStage = project.meta.lifecycleStage || 'development';

  useEffect(() => {
    void loadAccessPanelData(project.id);
  }, [project.id, loadAccessPanelData]);

  const pendingReqs = joinRequests.filter((r) => r.status === 'pending');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-6 animate-enter">
      <PageHeader
        eyebrow={isDirector ? 'Director · 100% Master Control' : 'Production Access'}
        title="Access Control & Team"
        subtitle="Control secret join codes (titles stay hidden until approved), approve department requests, protect Story & Main Draft locks, and track your film from blank page to premiere."
        actions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void loadAccessPanelData(project.id)}
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
        }
      />

      {error && (
        <div className="p-3 rounded-xl border border-amber-500/35 bg-amber-500/10 text-xs text-amber-300">
          {error}
        </div>
      )}

      {/* Secret Join Code Card */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-bold text-[var(--ink-primary)] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[var(--accent-amber)]" />
              Fixed Project Code &amp; Invite Link
              <Badge tone={!inviteInfo ? 'amber' : inviteInfo.active === false ? 'amber' : 'sage'}>
                {!inviteInfo ? 'Syncing' : inviteInfo.active === false ? 'Paused' : 'Active'}
              </Badge>
            </div>
            <p className="text-xs text-[var(--ink-muted)] max-w-xl">
              Every project automatically gets a permanent fixed code stored on the server. Share the code or direct invite link privately — your movie title and script stay <strong>completely hidden</strong> until you accept their request.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await generateOrRotateCode(project.id);
                  if (res?.secretCode) {
                    setRevealedCode(res.secretCode);
                    navigator.clipboard?.writeText(res.secretCode);
                    showToast('Generated & copied new fixed code (old code revoked)', 'success');
                  }
                } finally {
                  setBusy(false);
                }
              }}
              title="Replace fixed code only if compromised"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Rotate Code
            </Button>
            {inviteInfo && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void setInviteActive(project.id, !inviteInfo.active)}
              >
                {inviteInfo.active ? 'Pause Joins' : 'Resume Joins'}
              </Button>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="font-mono-ui text-lg font-bold tracking-[0.2em] text-[var(--ink-primary)]">
            {revealedCode || inviteInfo?.secretCode || inviteInfo?.codeHint || 'Auto-generating fixed code…'}
          </div>
          {(revealedCode || inviteInfo?.secretCode) && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  const code = revealedCode || inviteInfo?.secretCode || '';
                  navigator.clipboard?.writeText(code);
                  showToast('Copied fixed code', 'success');
                }}
              >
                <Copy className="w-3.5 h-3.5" /> Copy Code
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const code = revealedCode || inviteInfo?.secretCode || '';
                  const url = `${window.location.origin}/#/join?code=${encodeURIComponent(code)}`;
                  navigator.clipboard?.writeText(url);
                  showToast('Copied direct invite link!', 'success');
                }}
              >
                <Link2 className="w-3.5 h-3.5" /> Copy Invite Link
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Main Draft Lock + Solo→Producer 80% + Lifecycle Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl flex items-center gap-2 text-[var(--ink-primary)]">
              <Lock className="w-4 h-4 text-[var(--accent-primary)]" /> Main Draft Lock
            </h2>
            <Badge tone={project.meta.mainDraftLocked !== false ? 'primary' : 'amber'}>
              {project.meta.mainDraftLocked !== false ? 'Director Only' : 'Unlocked'}
            </Badge>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            When locked, <strong>only the main Director</strong> can edit the Main Draft. Writers edit working drafts and ADs leave script comments without altering locked dialogue.
          </p>
          {isDirector && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const next = !(project.meta.mainDraftLocked !== false);
                updateMeta({ mainDraftLocked: next });
                showToast(next ? 'Main Draft locked to Director' : 'Main Draft unlocked', 'info');
              }}
            >
              {project.meta.mainDraftLocked !== false ? 'Unlock Main Draft' : 'Lock Main Draft (Director Only)'}
            </Button>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl flex items-center gap-2 text-[var(--ink-primary)]">
              <Eye className="w-4 h-4 text-[var(--accent-teal)]" /> Role View Preview
            </h2>
            <Badge tone="teal">{ROLE_META[activeRole].label}</Badge>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            Preview exactly how CineCore looks and restricts tabs for each department (e.g., Producer sees zero Story tabs, AD sees comment-only script).
          </p>
          <div className="flex items-center gap-2">
            <Select
              value={activeRole}
              onChange={(e) => {
                const next = e.target.value as StudioRole;
                setActiveProjectRole(next);
                showToast(`Viewing studio as ${ROLE_META[next].label}`, 'info');
              }}
              className="text-xs"
            >
              {ROLE_LIST.map((r) => (
                <option key={r} value={r}>{ROLE_META[r].label}</option>
              ))}
            </Select>
            {activeRole !== 'director' && isDirector && (
              <Button size="sm" variant="primary" onClick={() => setActiveProjectRole('director')}>
                Back to Director
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Film Lifecycle Stage (Solo Idea -> Pitch -> Release -> Promo Event) */}
      <Card className="p-5 space-y-3">
        <div>
          <h2 className="font-display text-xl text-[var(--ink-primary)]">Production Lifecycle Stage</h2>
          <p className="text-xs text-[var(--ink-muted)]">Guides your film from solo writing through pitching a Producer, shooting, release, and promotional events.</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {LIFECYCLE_STAGES.map((st) => {
            const active = curStage === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  updateMeta({ lifecycleStage: st.id });
                  showToast(`Stage updated: ${st.label}`, 'success');
                }}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  active ? 'text-white border-transparent shadow-sm' : 'border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]'
                }`}
                style={active ? { backgroundColor: st.color } : undefined}
              >
                <div className="text-[11px] font-bold leading-tight">{st.label}</div>
                <div className={`text-[9.5px] mt-1 leading-snug ${active ? 'text-white/85' : 'text-[var(--ink-muted)]'}`}>
                  {st.desc}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Pending Join Requests */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl flex items-center gap-2 text-[var(--ink-primary)]">
            <UserCheck className="w-4 h-4 text-[var(--accent-amber)]" />
            Pending Join Requests ({pendingReqs.length})
          </h2>
        </div>
        {pendingReqs.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">No pending requests right now.</p>
        ) : (
          <div className="space-y-2.5">
            {pendingReqs.map((r) => {
              const assigned = roleChoices[r.id] || r.requestedRole;
              return (
                <div key={r.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-bold text-[var(--ink-primary)]">{r.requesterName}</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {r.requesterEmail}{r.requesterPhone ? ` · ${r.requesterPhone}` : ''}
                    </div>
                    {r.message && <div className="text-xs text-[var(--ink-secondary)] italic">“{r.message}”</div>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={assigned}
                      onChange={(e) => setRoleChoices((p) => ({ ...p, [r.id]: e.target.value as StudioRole }))}
                      className="text-xs py-1 h-8"
                    >
                      {ROLE_LIST.filter((rl) => rl !== 'director').map((rl) => (
                        <option key={rl} value={rl}>{ROLE_META[rl].label}</option>
                      ))}
                    </Select>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => void reviewRequest(project.id, r.id, 'approved', assigned, r.specialty)}
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void reviewRequest(project.id, r.id, 'rejected')}
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Active Team Roster & Fine-Grained Permission Matrix */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl flex items-center gap-2 text-[var(--ink-primary)]">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Active Team ({members.length})
          </h2>
        </div>
        {members.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">You’re currently working solo with 100% control. Share your secret join code above when ready to bring in crew or a Producer.</p>
        ) : (
          <div className="space-y-3">
            {members.map((m) => (
              <div key={m.userId} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[var(--ink-primary)] flex items-center gap-2">
                      {m.displayName || 'Member'}
                      <Badge tone={m.status === 'active' ? 'sage' : 'danger'}>{m.status}</Badge>
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {m.email}{m.phone ? ` · ${m.phone}` : ''}{m.specialty ? ` · ${m.specialty}` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={m.role}
                      onChange={(e) => {
                        const nr = e.target.value as StudioRole;
                        void updateMember(project.id, m.userId, nr, m.specialty, {});
                      }}
                      className="text-xs h-8 py-1"
                    >
                      {ROLE_LIST.filter((rl) => rl !== 'director').map((rl) => (
                        <option key={rl} value={rl}>{ROLE_META[rl].label}</option>
                      ))}
                    </Select>
                    {isDirector && m.role !== 'producer' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void updateMember(project.id, m.userId, 'producer', m.specialty, PRODUCER_80_PERMISSIONS)}
                      >
                        Grant Producer 80%
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void removeMember(project.id, m.userId)}
                      title="Remove member"
                    >
                      <UserMinus className="w-3.5 h-3.5 text-red-400" />
                    </Button>
                  </div>
                </div>

                {/* Permission Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {PERM_LABELS.map(({ key, label }) => {
                    const lockedOut = key === 'storyAccess' && m.role === 'producer';
                    const enabled = Boolean(m.permissions[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={lockedOut}
                        onClick={() => {
                          void updateMember(project.id, m.userId, m.role, m.specialty, {
                            ...m.permissions,
                            [key]: !enabled,
                          });
                        }}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                          enabled
                            ? 'bg-[var(--accent-primary)] text-white border-transparent'
                            : 'border-[var(--border-subtle)] text-[var(--ink-muted)]'
                        }`}
                        title={lockedOut ? 'Story is permanently locked from Producer' : `Toggle ${label}`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
