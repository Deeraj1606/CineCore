import { Suspense, lazy, useEffect } from 'react';
import { AuthGate } from './components/auth/AuthGate';
import { ProfileModal } from './components/auth/ProfileModal';
import { AppShell } from './components/layout/AppShell';
import { CommandPalette } from './components/layout/CommandPalette';
import { useAuthStore } from './store/useAuthStore';
import { useCineCoreStore } from './store/useCineCoreStore';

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
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6" role="status" aria-live="polite">
      <div className="apple-glass border border-[var(--border-subtle)] rounded-2xl px-6 py-5 flex items-center gap-3.5 shadow-sm">
        <span
          className="w-5 h-5 rounded-full border-2 border-[var(--border-strong)] border-t-[var(--accent-primary)] animate-spin shrink-0"
          aria-hidden="true"
        />
        <span className="font-mono-ui text-xs tracking-wide text-[var(--ink-muted)]">
          Loading workspace…
        </span>
      </div>
    </div>
  );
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
