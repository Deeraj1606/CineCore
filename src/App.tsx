import { ComponentType, Suspense, lazy, useEffect, useState } from 'react';
import { AuthGate } from './components/auth/AuthGate';
import { OnboardingModal } from './components/auth/OnboardingModal';
import { ProfileModal } from './components/auth/ProfileModal';
import { CinemaLoader } from './components/common/CinemaLoader';
import { NetworkStatusBanner } from './components/common/NetworkStatusBanner';
import { AppShell } from './components/layout/AppShell';
import { CommandPalette } from './components/layout/CommandPalette';
import { useAccessStore } from './store/useAccessStore';
import { useAuthStore } from './store/useAuthStore';
import { useCineCoreStore } from './store/useCineCoreStore';
import { useNotificationStore } from './store/useNotificationStore';
import { useTalentStore } from './store/useTalentStore';
import { NavPage } from './types/cinecore';
import { ROLE_META, canAccessPage } from './utils/rbac';
import {
  captureInviteCodeFromHash,
  getSavedScrollPosition,
  isValidHub,
  loadLastUiHint,
  parseRouteHash,
  recordScrollPosition,
} from './utils/uiSession';

const pageLoaders: Record<NavPage, () => Promise<{ default: ComponentType }>> = {
  projects: () => import('./components/views/ProjectsHubView').then((m) => ({ default: m.ProjectsHubView })),
  writer: () => import('./components/views/WriterHubView').then((m) => ({ default: m.WriterHubView })),
  screenplay: () => import('./components/editor/ScreenplayStudio').then((m) => ({ default: m.ScreenplayStudio })),
  av_scripts: () => import('./components/views/AVScriptsView').then((m) => ({ default: m.AVScriptsView })),
  analytics: () => import('./components/views/AnalyticsView').then((m) => ({ default: m.AnalyticsView })),
  breakdown: () => import('./components/views/BreakdownView').then((m) => ({ default: m.BreakdownView })),
  budget: () => import('./components/views/BudgetView').then((m) => ({ default: m.BudgetView })),
  calendars: () => import('./components/views/CalendarView').then((m) => ({ default: m.CalendarView })),
  cast: () => import('./components/views/CastView').then((m) => ({ default: m.CastView })),
  arcs: () => import('./components/views/CharacterArcsView').then((m) => ({ default: m.CharacterArcsView })),
  characters: () => import('./components/views/CharactersView').then((m) => ({ default: m.CharactersView })),
  contacts: () => import('./components/views/ContactsView').then((m) => ({ default: m.ContactsView })),
  crew: () => import('./components/views/CrewView').then((m) => ({ default: m.CrewView })),
  desk: () => import('./components/views/DeskView').then((m) => ({ default: m.DeskView })),
  locations: () => import('./components/views/LocationsView').then((m) => ({ default: m.LocationsView })),
  lookbooks: () => import('./components/views/LookbooksView').then((m) => ({ default: m.LookbooksView })),
  media: () => import('./components/views/MediaLibraryView').then((m) => ({ default: m.MediaLibraryView })),
  nexus: () => import('./components/views/NexusGraphView').then((m) => ({ default: m.NexusGraphView })),
  props: () => import('./components/views/PropsView').then((m) => ({ default: m.PropsView })),
  reports: () => import('./components/views/ReportsView').then((m) => ({ default: m.ReportsView })),
  schedule: () => import('./components/views/ScheduleView').then((m) => ({ default: m.ScheduleView })),
  shots: () => import('./components/views/ShotsView').then((m) => ({ default: m.ShotsView })),
  sides: () => import('./components/views/SidesView').then((m) => ({ default: m.SidesView })),
  story: () => import('./components/views/StoryStudioView').then((m) => ({ default: m.StoryStudioView })),
  flow: () => import('./components/views/StoryFlowView').then((m) => ({ default: m.StoryFlowView })),
  workspace_hub: () => import('./components/views/WorkspaceHubView').then((m) => ({ default: m.WorkspaceHubView })),
  links: () => import('./components/views/DynamicLinksView').then((m) => ({ default: m.DynamicLinksView })),
  ai: () => import('./components/views/AiStudioView').then((m) => ({ default: m.AiStudioView })),
  storyboards: () => import('./components/views/StoryboardsView').then((m) => ({ default: m.StoryboardsView })),
  vault: () => import('./components/views/VaultView').then((m) => ({ default: m.VaultView })),
  settings: () => import('./components/views/SettingsView').then((m) => ({ default: m.SettingsView })),
  access: () => import('./components/views/AccessControlView').then((m) => ({ default: m.AccessControlView })),
  portfolio: () => import('./components/views/ArtistPortfolioView').then((m) => ({ default: m.ArtistPortfolioView })),
  opportunities: () => import('./components/views/OpportunitiesView').then((m) => ({ default: m.OpportunitiesView })),
};

const pageComponents: Record<NavPage, ComponentType> = {
  projects: lazy(pageLoaders.projects),
  writer: lazy(pageLoaders.writer),
  screenplay: lazy(pageLoaders.screenplay),
  av_scripts: lazy(pageLoaders.av_scripts),
  analytics: lazy(pageLoaders.analytics),
  breakdown: lazy(pageLoaders.breakdown),
  budget: lazy(pageLoaders.budget),
  calendars: lazy(pageLoaders.calendars),
  cast: lazy(pageLoaders.cast),
  arcs: lazy(pageLoaders.arcs),
  characters: lazy(pageLoaders.characters),
  contacts: lazy(pageLoaders.contacts),
  crew: lazy(pageLoaders.crew),
  desk: lazy(pageLoaders.desk),
  locations: lazy(pageLoaders.locations),
  lookbooks: lazy(pageLoaders.lookbooks),
  media: lazy(pageLoaders.media),
  nexus: lazy(pageLoaders.nexus),
  props: lazy(pageLoaders.props),
  reports: lazy(pageLoaders.reports),
  schedule: lazy(pageLoaders.schedule),
  shots: lazy(pageLoaders.shots),
  sides: lazy(pageLoaders.sides),
  story: lazy(pageLoaders.story),
  flow: lazy(pageLoaders.flow),
  workspace_hub: lazy(pageLoaders.workspace_hub),
  links: lazy(pageLoaders.links),
  ai: lazy(pageLoaders.ai),
  storyboards: lazy(pageLoaders.storyboards),
  vault: lazy(pageLoaders.vault),
  settings: lazy(pageLoaders.settings),
  access: lazy(pageLoaders.access),
  portfolio: lazy(pageLoaders.portfolio),
  opportunities: lazy(pageLoaders.opportunities),
};

// Immediately warm the exact target page chunk in parallel with Auth on boot
const bootTargetPage: NavPage = parseRouteHash().page || loadLastUiHint()?.activePage || 'projects';
const bootChunkPromise: Promise<void> = pageLoaders[bootTargetPage]()
  .then(() => undefined)
  .catch(() => undefined);

function ViewFallback() {
  // Delayed & boxless so fast cached transitions show zero flicker
  return <CinemaLoader variant="inline" delayMs={150} label="Loading scene…" />;
}

function ActivePageRouter() {
  const activePage = useCineCoreStore((s) => s.activePage);
  const setActivePage = useCineCoreStore((s) => s.setActivePage);
  const activeRole = useAccessStore((s) => s.activeRole);
  const activePermissions = useAccessStore((s) => s.activePermissions);
  const allowed = canAccessPage(activePage, activeRole, activePermissions);

  if (!allowed) {
    const meta = ROLE_META[activeRole];
    return (
      <div className="min-h-[65vh] flex items-center justify-center p-6 animate-enter">
        <div className="max-w-md w-full text-center rounded-3xl border border-[var(--border-strong)] apple-glass p-8 space-y-4">
          <div
            className="inline-flex px-3 py-1 rounded-full text-[10.5px] font-mono-ui font-bold uppercase tracking-wider text-white"
            style={{ backgroundColor: meta.accent }}
          >
            {meta.label} · Restricted
          </div>
          <h2 className="font-display text-2xl text-[var(--ink-primary)]">Department Access Only</h2>
          <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
            This section is restricted for your current role (<strong>{meta.label}</strong>). Ask the Director inside Access Control if your assignment requires access.
          </p>
          <div className="pt-2 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setActivePage(meta.defaultPage)}
              className="px-4 py-2 rounded-xl accent-gradient-bg text-white text-xs font-semibold cursor-pointer"
            >
              Go to {meta.shortLabel} Home
            </button>
            <button
              type="button"
              onClick={() => setActivePage('settings')}
              className="px-4 py-2 rounded-xl border border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
            >
              Settings
            </button>
          </div>
        </div>
      </div>
    );
  }

  const Page = pageComponents[activePage];
  return <Page />;
}

function AppContent() {
  const activePage = useCineCoreStore((s) => s.activePage);
  const selectedSceneId = useCineCoreStore((s) => s.selectedSceneId);
  const selectedDocId = useCineCoreStore((s) => s.selectedDocId);
  const hydrated = useCineCoreStore((s) => s.hydrated);
  const activeOwnerUid = useCineCoreStore((s) => s.activeOwnerUid);
  const openWorkspaceHub = useCineCoreStore((s) => s.openWorkspaceHub);
  const setActivePage = useCineCoreStore((s) => s.setActivePage);

  // Sync browser hash changes (Back/Forward or direct #/page navigation)
  useEffect(() => {
    const onHashChange = () => {
      const inviteCode = captureInviteCodeFromHash();
      if (inviteCode) {
        setActivePage('projects');
        window.dispatchEvent(new CustomEvent('cinecore:open-join-modal', { detail: { code: inviteCode } }));
        return;
      }
      const parsed = parseRouteHash();
      if (!parsed.page) return;
      if (parsed.page === 'workspace_hub' && isValidHub(parsed.hub)) {
        openWorkspaceHub(parsed.hub);
      } else {
        setActivePage(parsed.page);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [openWorkspaceHub, setActivePage]);

  // Passive delegated scroll-position recorder for all [data-scroll-key] containers
  useEffect(() => {
    const onScroll = (e: Event) => {
      const uid = useCineCoreStore.getState().activeOwnerUid;
      if (!uid) return;
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const key = target.getAttribute('data-scroll-key');
      if (key) {
        recordScrollPosition(uid, key, target.scrollTop);
      }
    };
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => document.removeEventListener('scroll', onScroll, true);
  }, []);

  // Restore exact scroll offset smoothly whenever page/scene/doc mounts or finishes hydrating
  useEffect(() => {
    if (!hydrated || !activeOwnerUid) return;
    let cancelled = false;
    const applyRestore = () => {
      if (cancelled) return;
      document.querySelectorAll<HTMLElement>('[data-scroll-key]').forEach((el) => {
        const key = el.getAttribute('data-scroll-key');
        if (!key) return;
        const targetTop = getSavedScrollPosition(activeOwnerUid, key);
        if (targetTop > 0 && Math.abs(el.scrollTop - targetTop) > 2) {
          el.scrollTop = targetTop;
        }
      });
    };
    const cancelIfUserScrolls = () => {
      cancelled = true;
    };
    window.addEventListener('wheel', cancelIfUserScrolls, { passive: true, once: true });
    window.addEventListener('touchstart', cancelIfUserScrolls, { passive: true, once: true });
    const raf1 = requestAnimationFrame(() => requestAnimationFrame(applyRestore));
    const timer = globalThis.setTimeout(applyRestore, 140);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      globalThis.clearTimeout(timer);
      window.removeEventListener('wheel', cancelIfUserScrolls);
      window.removeEventListener('touchstart', cancelIfUserScrolls);
    };
  }, [hydrated, activeOwnerUid, activePage, selectedSceneId, selectedDocId]);

  // Idle-warm the two primary editors so switching feels instantaneous
  useEffect(() => {
    if (!hydrated) return;
    const warm = () => {
      void pageLoaders.screenplay();
      void pageLoaders.writer();
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm);
      return () => {
        window.cancelIdleCallback?.(id);
      };
    }
    const t = globalThis.setTimeout(warm, 600);
    return () => globalThis.clearTimeout(t);
  }, [hydrated]);

  // Do not mount the shell or homepage before the user's exact cached workspace is ready
  if (!hydrated || !activeOwnerUid) return null;

  if (activePage === 'projects') {
    const ProjectsHub = pageComponents.projects;
    return (
      <>
        <Suspense fallback={<ViewFallback />}>
          <ProjectsHub />
        </Suspense>
        <CommandPalette />
        <ProfileModal />
      </>
    );
  }
  return (
    <AppShell>
      <Suspense fallback={<ViewFallback />}>
        <ActivePageRouter />
      </Suspense>
      <CommandPalette />
      <ProfileModal />
    </AppShell>
  );
}

export default function App() {
  const hydrate = useCineCoreStore((s) => s.hydrate);
  const hydrateForUser = useCineCoreStore((s) => s.hydrateForUser);
  const resetForSignOut = useCineCoreStore((s) => s.resetForSignOut);
  const hydrated = useCineCoreStore((s) => s.hydrated);
  const activeOwnerUid = useCineCoreStore((s) => s.activeOwnerUid);
  const undo = useCineCoreStore((s) => s.undo);
  const redo = useCineCoreStore((s) => s.redo);
  const initAuthListener = useAuthStore((s) => s.initAuthListener);
  const authInitialized = useAuthStore((s) => s.initialized);
  const user = useAuthStore((s) => s.user);
  const [bootChunkReady, setBootChunkReady] = useState(false);

  useEffect(() => {
    let active = true;
    void bootChunkPromise.then(() => {
      if (active) setBootChunkReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    captureInviteCodeFromHash();
    hydrate();
    const unsub = initAuthListener(
      (signedInUser) => {
        hydrateForUser(signedInUser.uid);
        void useAccessStore.getState().hydrateAccessForUser(
          signedInUser.uid,
          signedInUser.email || '',
          signedInUser.displayName || '',
          signedInUser.photoURL || null
        );
        void useTalentStore.getState().hydrateTalentForUser(
          signedInUser.uid,
          signedInUser.displayName || '',
          ''
        );
        useNotificationStore.getState().startPollingForUser(signedInUser.uid);
      },
      () => {
        resetForSignOut({ explicit: false });
        useAccessStore.getState().resetAccessOnSignOut();
        useTalentStore.getState().resetTalentOnSignOut();
        useNotificationStore.getState().stopPolling();
      }
    );
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void useNotificationStore.getState().refreshNow();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      unsub();
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [hydrate, initAuthListener, hydrateForUser, resetForSignOut]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (!isEditingText && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  // ONE single persistent fullscreen cinema viewfinder locked dead-center on the canvas
  // until auth, cached workspace, AND the exact target page chunk are ALL ready.
  const waitingForSession = !authInitialized;
  const waitingForWorkspace = Boolean(user) && (!hydrated || activeOwnerUid !== user!.uid);
  const waitingForBootChunk = Boolean(user) && !bootChunkReady;
  const bootLoading = waitingForSession || waitingForWorkspace || waitingForBootChunk;

  return (
    <>
      <AuthGate>
        <AppContent />
        <OnboardingModal />
      </AuthGate>
      <CinemaLoader
        variant="fullscreen"
        active={bootLoading}
        label={waitingForSession ? 'Opening studio…' : 'Restoring your spot…'}
      />
      <NetworkStatusBanner />
    </>
  );
}
