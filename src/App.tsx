import { Suspense, lazy, useEffect } from 'react';
import { AuthGate } from './components/auth/AuthGate';
import { ProfileModal } from './components/auth/ProfileModal';
import { CinemaLoader } from './components/common/CinemaLoader';
import { AppShell } from './components/layout/AppShell';
import { CommandPalette } from './components/layout/CommandPalette';
import { useAuthStore } from './store/useAuthStore';
import { useCineCoreStore } from './store/useCineCoreStore';
import {
  getSavedScrollPosition,
  isValidHub,
  parseRouteHash,
  recordScrollPosition,
} from './utils/uiSession';

const ProjectsHubView = lazy(() =>
  import('./components/views/ProjectsHubView').then((m) => ({ default: m.ProjectsHubView }))
);
const WriterHubView = lazy(() =>
  import('./components/views/WriterHubView').then((m) => ({ default: m.WriterHubView }))
);
const ScreenplayStudio = lazy(() =>
  import('./components/editor/ScreenplayStudio').then((m) => ({ default: m.ScreenplayStudio }))
);
const AVScriptsView = lazy(() =>
  import('./components/views/AVScriptsView').then((m) => ({ default: m.AVScriptsView }))
);
const AnalyticsView = lazy(() =>
  import('./components/views/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);
const BreakdownView = lazy(() =>
  import('./components/views/BreakdownView').then((m) => ({ default: m.BreakdownView }))
);
const BudgetView = lazy(() =>
  import('./components/views/BudgetView').then((m) => ({ default: m.BudgetView }))
);
const CalendarView = lazy(() =>
  import('./components/views/CalendarView').then((m) => ({ default: m.CalendarView }))
);
const CastView = lazy(() =>
  import('./components/views/CastView').then((m) => ({ default: m.CastView }))
);
const CharacterArcsView = lazy(() =>
  import('./components/views/CharacterArcsView').then((m) => ({ default: m.CharacterArcsView }))
);
const CharactersView = lazy(() =>
  import('./components/views/CharactersView').then((m) => ({ default: m.CharactersView }))
);
const ContactsView = lazy(() =>
  import('./components/views/ContactsView').then((m) => ({ default: m.ContactsView }))
);
const CrewView = lazy(() =>
  import('./components/views/CrewView').then((m) => ({ default: m.CrewView }))
);
const DeskView = lazy(() =>
  import('./components/views/DeskView').then((m) => ({ default: m.DeskView }))
);
const LocationsView = lazy(() =>
  import('./components/views/LocationsView').then((m) => ({ default: m.LocationsView }))
);
const LookbooksView = lazy(() =>
  import('./components/views/LookbooksView').then((m) => ({ default: m.LookbooksView }))
);
const MediaLibraryView = lazy(() =>
  import('./components/views/MediaLibraryView').then((m) => ({ default: m.MediaLibraryView }))
);
const NexusGraphView = lazy(() =>
  import('./components/views/NexusGraphView').then((m) => ({ default: m.NexusGraphView }))
);
const PropsView = lazy(() =>
  import('./components/views/PropsView').then((m) => ({ default: m.PropsView }))
);
const ReportsView = lazy(() =>
  import('./components/views/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const ScheduleView = lazy(() =>
  import('./components/views/ScheduleView').then((m) => ({ default: m.ScheduleView }))
);
const ShotsView = lazy(() =>
  import('./components/views/ShotsView').then((m) => ({ default: m.ShotsView }))
);
const SidesView = lazy(() =>
  import('./components/views/SidesView').then((m) => ({ default: m.SidesView }))
);
const StoryStudioView = lazy(() =>
  import('./components/views/StoryStudioView').then((m) => ({ default: m.StoryStudioView }))
);
const StoryFlowView = lazy(() =>
  import('./components/views/StoryFlowView').then((m) => ({ default: m.StoryFlowView }))
);
const WorkspaceHubView = lazy(() =>
  import('./components/views/WorkspaceHubView').then((m) => ({ default: m.WorkspaceHubView }))
);
const DynamicLinksView = lazy(() =>
  import('./components/views/DynamicLinksView').then((m) => ({ default: m.DynamicLinksView }))
);
const AiStudioView = lazy(() =>
  import('./components/views/AiStudioView').then((m) => ({ default: m.AiStudioView }))
);
const StoryboardsView = lazy(() =>
  import('./components/views/StoryboardsView').then((m) => ({ default: m.StoryboardsView }))
);
const VaultView = lazy(() =>
  import('./components/views/VaultView').then((m) => ({ default: m.VaultView }))
);

function ViewFallback() {
  return <CinemaLoader variant="inline" label="Loading scene…" />;
}

function ActivePageRouter() {
  const activePage = useCineCoreStore((s) => s.activePage);
  switch (activePage) {
    case 'projects':
      return <ProjectsHubView />;
    case 'workspace_hub':
      return <WorkspaceHubView />;
    case 'links':
      return <DynamicLinksView />;
    case 'ai':
      return <AiStudioView />;
    case 'writer':
      return <WriterHubView />;
    case 'desk':
      return <DeskView />;
    case 'screenplay':
      return <ScreenplayStudio />;
    case 'av_scripts':
      return <AVScriptsView />;
    case 'story':
      return <StoryStudioView />;
    case 'flow':
      return <StoryFlowView />;
    case 'characters':
      return <CharactersView />;
    case 'arcs':
      return <CharacterArcsView />;
    case 'nexus':
      return <NexusGraphView />;
    case 'analytics':
      return <AnalyticsView />;
    case 'breakdown':
      return <BreakdownView />;
    case 'reports':
      return <ReportsView />;
    case 'sides':
      return <SidesView />;
    case 'props':
      return <PropsView />;
    case 'locations':
      return <LocationsView />;
    case 'cast':
      return <CastView />;
    case 'crew':
      return <CrewView />;
    case 'shots':
      return <ShotsView />;
    case 'storyboards':
      return <StoryboardsView />;
    case 'lookbooks':
      return <LookbooksView />;
    case 'contacts':
      return <ContactsView />;
    case 'calendars':
      return <CalendarView />;
    case 'media':
      return <MediaLibraryView />;
    case 'schedule':
      return <ScheduleView />;
    case 'budget':
      return <BudgetView />;
    case 'vault':
      return <VaultView />;
  }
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
    const timer = window.setTimeout(applyRestore, 140);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
      window.removeEventListener('wheel', cancelIfUserScrolls);
      window.removeEventListener('touchstart', cancelIfUserScrolls);
    };
  }, [hydrated, activeOwnerUid, activePage, selectedSceneId, selectedDocId]);

  // Idle-warm the two primary editors so switching feels instantaneous
  useEffect(() => {
    if (!hydrated) return;
    const warm = () => {
      void import('./components/editor/ScreenplayStudio');
      void import('./components/views/WriterHubView');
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

  if (!hydrated) {
    return <CinemaLoader variant="fullscreen" label="Restoring your cut…" />;
  }

  if (activePage === 'projects') {
    return (
      <>
        <Suspense fallback={<ViewFallback />}>
          <ProjectsHubView />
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
  const undo = useCineCoreStore((s) => s.undo);
  const redo = useCineCoreStore((s) => s.redo);
  const initAuthListener = useAuthStore((s) => s.initAuthListener);

  useEffect(() => {
    hydrate();
    const unsub = initAuthListener(
      (user) => {
        hydrateForUser(user.uid);
      },
      () => {
        resetForSignOut();
      }
    );
    return () => unsub();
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

  return (
    <AuthGate>
      <AppContent />
    </AuthGate>
  );
}
