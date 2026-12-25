import { useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  MessageSquare,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useAccessStore } from '../../store/useAccessStore';
import { useCineCoreStore } from '../../store/useCineCoreStore';
import { useNotificationStore } from '../../store/useNotificationStore';
import { NavPage } from '../../types/cinecore';
import { StudioRole } from '../../types/access';
import { StudioNotification } from '../../types/notifications';
import { formatTimeAgo } from '../../utils/id';
import { Button } from './ui';

export function NotificationBell({
  onBeforeOpen,
}: {
  onBeforeOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const markOneRead = useNotificationStore((s) => s.markOneRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const clearRead = useNotificationStore((s) => s.clearRead);
  const refreshNow = useNotificationStore((s) => s.refreshNow);

  const reviewRequest = useAccessStore((s) => s.reviewRequest);
  const { setActivePage, switchProject, showToast } = useCineCoreStore();

  const toggleOpen = () => {
    if (!open) {
      onBeforeOpen?.();
      void refreshNow();
    }
    setOpen((v) => !v);
  };

  const handleOpenNotif = (n: StudioNotification) => {
    if (!n.isRead) void markOneRead(n.id);
    if (n.projectId) {
      switchProject(n.projectId);
    }
    if (n.targetPage) {
      setActivePage(n.targetPage as NavPage);
    }
    setOpen(false);
  };

  const handleJoinDecision = async (n: StudioNotification, decision: 'approved' | 'rejected') => {
    const reqId = typeof n.metadata?.requestId === 'string' ? n.metadata.requestId : '';
    const projectId = n.projectId || '';
    const requestedRole = (typeof n.metadata?.requestedRole === 'string'
      ? n.metadata.requestedRole
      : 'crew') as StudioRole;
    const specialty = typeof n.metadata?.specialty === 'string' ? n.metadata.specialty : '';
    if (!reqId || !projectId) {
      handleOpenNotif(n);
      return;
    }
    setBusyId(n.id);
    try {
      await reviewRequest(projectId, reqId, decision, requestedRole, specialty);
      await markOneRead(n.id);
      showToast(
        decision === 'approved' ? `Approved ${n.actorName || 'member'}` : 'Request declined',
        decision === 'approved' ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update request.', 'warn');
    } finally {
      setBusyId(null);
    }
  };

  const renderIcon = (kind: StudioNotification['kind']) => {
    switch (kind) {
      case 'join_request':
        return <UserPlus className="w-4 h-4 text-[#ff8a00]" />;
      case 'join_decision':
        return <UserCheck className="w-4 h-4 text-emerald-400" />;
      case 'script_comment':
        return <MessageSquare className="w-4 h-4 text-[#0ea5e9]" />;
      case 'opportunity_application':
      case 'application_status':
        return <Sparkles className="w-4 h-4 text-[#ec4899]" />;
      default:
        return <Bell className="w-4 h-4 text-[var(--accent-primary)]" />;
    }
  };

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        title="Notifications"
        className={`relative p-2 rounded-full transition-colors cursor-pointer focus-ring ${
          open
            ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
            : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
        }`}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#ff3b30] text-white font-mono-ui text-[9.5px] font-bold leading-none flex items-center justify-center ring-2 ring-[var(--bg-surface-solid)] shadow-sm"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="fixed md:absolute left-3 right-3 sm:left-auto sm:right-3 md:right-0 top-14 md:top-11 sm:w-[370px] max-w-[calc(100vw-24px)] rounded-2xl border border-[var(--border-strong)] z-50 overflow-hidden animate-enter flex flex-col max-h-[75dvh]"
            style={{
              background: 'var(--bg-surface-solid)',
              boxShadow: '0 24px 64px -14px rgba(0,0,0,0.55)',
            }}
          >
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display text-base text-[var(--ink-primary)]">Notifications</span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#ff3b30]/15 text-[#ff3b30] font-mono-ui text-[10px] font-bold">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllRead()}
                    className="p-1.5 rounded-lg text-[11px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer inline-flex items-center gap-1"
                    title="Mark all as read"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Read all</span>
                  </button>
                )}
                {notifications.some((n) => n.isRead) && (
                  <button
                    type="button"
                    onClick={() => void clearRead()}
                    className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-red-400 hover:bg-[var(--bg-subtle)] cursor-pointer"
                    title="Clear read notifications"
                    aria-label="Clear read notifications"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                  aria-label="Close notifications"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]/60">
              {notifications.length === 0 ? (
                <div className="px-5 py-10 text-center space-y-1.5">
                  <Bell className="w-6 h-6 mx-auto text-[var(--ink-muted)] opacity-60" />
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">All caught up</div>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Join requests, script comments, and casting applications appear here live.
                  </p>
                </div>
              ) : (
                notifications.map((n) => {
                  const isJoinReq = n.kind === 'join_request' && !n.isRead && Boolean(n.metadata?.requestId);
                  return (
                    <div
                      key={n.id}
                      className={`p-3.5 transition-colors ${
                        n.isRead ? 'opacity-75' : 'bg-[var(--accent-primary-soft)]/35'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenNotif(n)}
                        className="w-full text-left flex items-start gap-2.5 cursor-pointer"
                      >
                        <div className="w-8 h-8 rounded-xl bg-[var(--bg-subtle)] flex items-center justify-center shrink-0 mt-0.5">
                          {renderIcon(n.kind)}
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--ink-primary)] truncate">
                              {n.title}
                            </span>
                            <span className="font-mono-ui text-[9.5px] text-[var(--ink-muted)] shrink-0">
                              {formatTimeAgo(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-[var(--ink-secondary)] leading-snug">
                            {n.body}
                          </p>
                        </div>
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#ff3b30] shrink-0 mt-1.5" />
                        )}
                      </button>

                      {isJoinReq && (
                        <div className="mt-2.5 pl-10 flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={busyId === n.id}
                            onClick={() => void handleJoinDecision(n, 'approved')}
                          >
                            <Check className="w-3 h-3" /> Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busyId === n.id}
                            onClick={() => void handleJoinDecision(n, 'rejected')}
                          >
                            <X className="w-3 h-3" /> Decline
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
