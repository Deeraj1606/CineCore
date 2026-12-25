import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarDays,
  Camera,
  Check,
  Clapperboard,
  ClipboardList,
  Contact,
  DollarSign,
  FileCheck2,
  FileText,
  Film,
  FolderOpen,
  GitBranch,
  HardDrive,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  MapPin,
  Megaphone,
  Mic,
  Moon,
  Network,
  Package,
  Palette,
  PanelLeft,
  Plus,
  Redo2,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Undo2,
  UserCheck,
  UserCircle2,
  Users,
} from 'lucide-react';
import { useAccessStore } from '../../store/useAccessStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { NavPage, PaletteId } from '../../types/cinecore';
import { computeProjectAnalytics } from '../../utils/analytics';
import { formatMoney } from '../../utils/id';
import { ROLE_META, canAccessHub, canAccessPage } from '../../utils/rbac';
import { formatEighths, getSceneEighths } from '../../utils/screenplay';
import { NotificationBell } from '../common/NotificationBell';
import { Button, Input, Modal, ProgressBar } from '../common/ui';

type WorkspaceId = 'write' | 'chars' | 'insights' | 'produce' | 'shoot';

interface SubTab {
  id: NavPage;
  label: string;
  desc: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface Workspace {
  id: WorkspaceId;
  label: string;
  short: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultPage: NavPage;
  tabs: SubTab[];
}

const WORKSPACES: Workspace[] = [
  {
    id: 'write',
    label: 'Write',
    short: 'Write',
    accent: '#ff8a00',
    icon: Clapperboard,
    defaultPage: 'desk',
    tabs: [
      { id: 'desk', label: 'Pipeline Hub', desc: 'Overview & stages', color: '#ff8a00', icon: LayoutDashboard },
      { id: 'writer', label: 'Documents', desc: 'Docs, versions & GDocs', color: '#0071e3', icon: FileText },
      { id: 'screenplay', label: 'Screenplay', desc: 'Acts, drafts & analytics', color: '#f04e37', icon: Clapperboard },
      { id: 'av_scripts', label: 'AV Scripts', desc: 'Two-column audio/vis', color: '#ff9500', icon: Film },
      { id: 'story', label: 'Docs & Beats', desc: 'Treatment & prose', color: '#d97706', icon: BookOpen },
      { id: 'flow', label: 'Story Flow', desc: 'Highs, lows & turns', color: '#8b5cf6', icon: GitBranch },
      { id: 'links', label: 'Dynamic Links', desc: 'Love, rivalry & acts', color: '#ef4444', icon: Link2 },
      { id: 'characters', label: 'Characters', desc: 'Profiles & relations', color: '#0ea5a4', icon: Users },
      { id: 'arcs', label: 'Character Arcs', desc: 'Emotional curves', color: '#7c3aed', icon: Activity },
      { id: 'ai', label: 'AI Studio', desc: 'Story & script assistant', color: '#06b6d4', icon: Sparkles },
    ],
  },
  {
    id: 'chars',
    label: 'Breakdown',
    short: 'Break',
    accent: '#0071e3',
    icon: Layers,
    defaultPage: 'breakdown',
    tabs: [
      { id: 'breakdown', label: 'Script Breakdowns', desc: 'Auto-tagged elements', color: '#0071e3', icon: Layers },
      { id: 'schedule', label: 'Stripboards', desc: 'Drag scenes by day', color: '#0284c7', icon: CalendarDays },
      { id: 'reports', label: 'Reports & DOOD', desc: 'DOOD & summaries', color: '#0ea5a4', icon: ClipboardList },
      { id: 'sides', label: 'Sides', desc: 'Printable actor pages', color: '#2563eb', icon: FileCheck2 },
      { id: 'props', label: 'Elements & Props', desc: 'Inventory & custody', color: '#5856d6', icon: Package },
      { id: 'vault', label: 'Continuity Log', desc: 'Scene-to-scene notes', color: '#14b8a6', icon: HardDrive },
      { id: 'ai', label: 'AI Breakdown', desc: 'Smart element tagging', color: '#06b6d4', icon: Sparkles },
    ],
  },
  {
    id: 'insights',
    label: 'Visualize',
    short: 'Visual',
    accent: '#7c3aed',
    icon: LayoutGrid,
    defaultPage: 'shots',
    tabs: [
      { id: 'shots', label: 'Shot Lists', desc: 'Camera & framing', color: '#7c3aed', icon: Camera },
      { id: 'storyboards', label: 'Storyboards', desc: 'Sketch & frame grid', color: '#a855f7', icon: LayoutGrid },
      { id: 'lookbooks', label: 'Lookbooks', desc: 'Moodboards & palettes', color: '#ec4899', icon: ImageIcon },
      { id: 'links', label: 'Dynamic Links', desc: 'Custom relation board', color: '#ef4444', icon: Link2 },
      { id: 'nexus', label: 'Nexus Graph', desc: 'Universal filter & web', color: '#6366f1', icon: Network },
      { id: 'analytics', label: 'Analytics', desc: 'Pacing & heatmaps', color: '#0091b2', icon: BarChart3 },
    ],
  },
  {
    id: 'produce',
    label: 'Plan',
    short: 'Plan',
    accent: '#e11d74',
    icon: CalendarDays,
    defaultPage: 'contacts',
    tabs: [
      { id: 'contacts', label: 'Project Contacts', desc: 'Unified directory', color: '#e11d74', icon: Contact },
      { id: 'portfolio', label: 'Artist Portfolio', desc: 'Photos, reels, audio & credits', color: '#ec4899', icon: UserCircle2 },
      { id: 'opportunities', label: 'Opportunities', desc: 'Casting & talent board', color: '#f59e0b', icon: Megaphone },
      { id: 'calendars', label: 'Calendars', desc: 'Timeline & milestones', color: '#f43f8e', icon: CalendarDays },
      { id: 'media', label: 'Media Library', desc: 'Cloud file library', color: '#db2777', icon: HardDrive },
      { id: 'cast', label: 'Cast & Actors', desc: 'Talent & conflicts', color: '#ff2d55', icon: UserCheck },
      { id: 'crew', label: 'Crew', desc: 'Departments & rates', color: '#be185d', icon: Briefcase },
    ],
  },
  {
    id: 'shoot',
    label: 'Shoot',
    short: 'Shoot',
    accent: '#10b981',
    icon: MapPin,
    defaultPage: 'locations',
    tabs: [
      { id: 'locations', label: 'Locations', desc: 'Scouting & permits', color: '#10b981', icon: MapPin },
      { id: 'budget', label: 'Budget', desc: 'Live aggregated cost', color: '#059669', icon: DollarSign },
      { id: 'vault', label: 'Tasks & Vault', desc: 'Continuity & backups', color: '#14b8a6', icon: HardDrive },
    ],
  },
];

const PALETTES: Array<{ id: PaletteId; name: string; desc: string; swatches: [string, string, string]; gradient: string }> = [
  { id: 'sunset', name: 'Malabar Sunset', desc: 'Coral · Tangerine · Magenta', swatches: ['#ff8a00', '#f04e37', '#e11d74'], gradient: 'linear-gradient(135deg, #ff8a00 0%, #f04e37 48%, #e11d74 100%)' },
  { id: 'ocean', name: 'Pacific Glass', desc: 'Electric Blue · Indigo · Cyan', swatches: ['#0071e3', '#5856d6', '#00a8c6'], gradient: 'linear-gradient(135deg, #0071e3 0%, #5856d6 52%, #00a8c6 100%)' },
  { id: 'aurora', name: 'Northern Aurora', desc: 'Emerald · Blue · Orchid', swatches: ['#00b894', '#0984e3', '#9b59b6'], gradient: 'linear-gradient(135deg, #00b894 0%, #0984e3 52%, #9b59b6 100%)' },
  { id: 'royal', name: 'Velvet Premiere', desc: 'Violet · Fuchsia · Gold', swatches: ['#7c3aed', '#ec4899', '#f59e0b'], gradient: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 58%, #f59e0b 100%)' },
  { id: 'ember', name: 'Kodak Chrome', desc: 'Crimson · Amber · Teal', swatches: ['#e63946', '#f4a261', '#2a9d8f'], gradient: 'linear-gradient(135deg, #e63946 0%, #f4a261 52%, #2a9d8f 100%)' },
  { id: 'cyber', name: 'Neon Noir', desc: 'Cyan · Violet · Hot Pink', swatches: ['#00d2ff', '#8b5cf6', '#ff2e93'], gradient: 'linear-gradient(135deg, #00d2ff 0%, #8b5cf6 50%, #ff2e93 100%)' },
];

function getWorkspaceForPage(page: NavPage): Workspace {
  return WORKSPACES.find((w) => w.tabs.some((t) => t.id === page)) || WORKSPACES[0];
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activePage,
    setActivePage,
    activeHubWorkspace,
    openWorkspaceHub,
    theme,
    palette,
    setPalette,
    toggleTheme,
    focusMode,
    toggleFocusMode,
    projects,
    activeProjectId,
    switchProject,
    createProject,
    selectedSceneId,
    setSelectedSceneId,
    selectedCharacterId,
    setSelectedCharacterId,
    addScene,
    addCharacter,
    saveStatus,
    cloudSyncStatus,
    setCommandPaletteOpen,
    setDictationOpen,
    dictationOpen,
    undo,
    redo,
    historyPast,
    historyFuture,
    toast,
    clearToast,
  } = useCineCoreStore();
  const project = useActiveProject();
  const analytics = useMemo(() => computeProjectAnalytics(project), [project]);
  const authProfile = useAuthStore((s) => s.profile);
  const authUser = useAuthStore((s) => s.user);
  const setProfileModalOpen = useAuthStore((s) => s.setProfileModalOpen);
  const accessProfile = useAccessStore((s) => s.profile);
  const activeRole = useAccessStore((s) => s.activeRole);
  const activePermissions = useAccessStore((s) => s.activePermissions);
  const setActiveProjectRole = useAccessStore((s) => s.setActiveProjectRole);
  const roleMeta = ROLE_META[activeRole];
  const isPreviewingRole =
    (accessProfile?.role || 'director') === 'director' &&
    project._isOwner !== false &&
    activeRole !== 'director';

  const [secondaryOpen, setSecondaryOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const onResize = () => {
      if (mq.matches) setSecondaryOpen(false);
    };
    mq.addEventListener('change', onResize);
    return () => mq.removeEventListener('change', onResize);
  }, []);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [newProjModal, setNewProjModal] = useState(false);
  const [newProjTitle, setNewProjTitle] = useState('');

  useEffect(() => {
    if (!paletteOpen && !projectMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPaletteOpen(false);
        setProjectMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paletteOpen, projectMenuOpen]);

  const visibleWorkspaces = useMemo(
    () =>
      WORKSPACES.filter((w) => canAccessHub(w.id, activeRole, activePermissions)).map((w) => ({
        ...w,
        tabs: w.tabs.filter((t) => canAccessPage(t.id, activeRole, activePermissions)),
      })),
    [activeRole, activePermissions]
  );

  const activeWorkspace =
    (activePage === 'workspace_hub'
      ? visibleWorkspaces.find((w) => w.id === activeHubWorkspace)
      : visibleWorkspaces.find((w) => w.tabs.some((t) => t.id === activePage))) ||
    visibleWorkspaces[0] || {
      ...getWorkspaceForPage(activePage),
      tabs: [],
    };
  const criticalCount = analytics.warnings.filter((w) => w.severity === 'critical').length;
  const warningCount = analytics.warnings.filter((w) => w.severity === 'warning').length;

  const getTabMeta = (id: NavPage): string => {
    switch (id) {
      case 'projects':
        return `${projects.length}`;
      case 'workspace_hub':
        return `${activeWorkspace.tabs.length}`;
      case 'links':
        return `${(project.customLinks || []).length}`;
      case 'ai':
        return 'AI';
      case 'writer':
        return `${project.documents.length}d`;
      case 'desk':
        return `${analytics.readinessScore}%`;
      case 'screenplay':
        return `${formatEighths(analytics.totalEighths)}p`;
      case 'av_scripts':
        return `${(project.avScripts || []).length}`;
      case 'story':
        return `${project.documents.length}`;
      case 'flow':
        return `${(project.storyFlow || []).length || 7}`;
      case 'characters':
        return `${project.characters.length}`;
      case 'arcs':
        return `${project.characters.reduce((s, c) => s + c.arc.points.length, 0)}`;
      case 'nexus':
        return `${project.scenes.length + project.characters.length + project.props.length + project.locations.length}`;
      case 'analytics':
        return `${analytics.dialogueRatio}%`;
      case 'breakdown':
        return `${project.scenes.length}`;
      case 'reports':
        return '5';
      case 'sides':
        return `${project.characters.length}`;
      case 'props':
        return `${project.props.length}`;
      case 'locations':
        return `${project.locations.length}`;
      case 'cast':
        return `${project.actors.length}`;
      case 'crew':
        return `${project.crew.length}`;
      case 'shots':
        return `${project.shots.length}`;
      case 'storyboards':
        return `${project.shots.length}`;
      case 'lookbooks':
        return `${(project.lookbooks || []).length}`;
      case 'contacts':
        return `${project.actors.length + project.crew.length + (project.contacts || []).length}`;
      case 'portfolio':
        return 'Reel';
      case 'opportunities':
        return 'Open';
      case 'calendars':
        return `${project.shootDays.length + (project.calendarEvents || []).length}`;
      case 'media':
        return 'Cloud';
      case 'schedule':
        return `${project.shootDays.length}d`;
      case 'budget':
        return formatMoney(analytics.budget.grandTotalEst, project.meta.currency);
      case 'vault':
        return `${project.tasks.filter((t) => t.status !== 'done').length}`;
      case 'settings':
        return 'Prefs';
      case 'access':
        return roleMeta.shortLabel;
    }
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col md:flex-row overflow-hidden cinema-canvas-bg text-[var(--ink-primary)] p-0 md:p-2 md:gap-2 relative">
      {/* Live Atmospheric Luminous Orbs (Full-App Signature Feel!) */}
      <div className="cinema-orbs-layer no-print" aria-hidden="true">
        <div className="cinema-orb cinema-orb-1" />
        <div className="cinema-orb cinema-orb-2" />
        <div className="cinema-orb cinema-orb-3" />
      </div>

      {/* Split Rail 1: Slim Primary Workspace Icon Dock (Tablet & Desktop only — Phone uses bottom bar!) */}
      {!focusMode && (
        <aside
          className="no-print hidden md:flex shrink-0 w-[62px] h-full flex-col items-center justify-between py-3 px-1.5 rounded-2xl border border-[var(--border-subtle)] apple-glass apple-panel-shadow z-30 select-none relative"
        >
          <div className="flex flex-col items-center gap-3 w-full">
            {/* Brand Badge → Projects Hub */}
            <button
              onClick={() => setActivePage('projects')}
              className="w-10 h-10 rounded-[12px] flex items-center justify-center cursor-pointer cinecore-mark-icon"
              title="All Projects & Create New"
              aria-label="Open Projects Hub"
            >
              <img src="/cinecore-mark.png" alt="CineCore" className="w-9 h-9 object-contain select-none" />
            </button>

            <div className="w-6 h-px bg-[var(--border-strong)]" />

            {/* 5 Workspace Mode Icons (strictly filtered by active Role!) */}
            <nav className="flex flex-col items-center gap-1.5 w-full">
              {visibleWorkspaces.map((ws) => {
                const Icon = ws.icon;
                const active = ws.id === activeWorkspace.id;
                const hasAlert = ws.id === 'shoot' && criticalCount > 0;
                return (
                  <button
                    key={ws.id}
                    onClick={() => {
                      if (ws.id === activeWorkspace.id && activePage === 'workspace_hub') {
                        setSecondaryOpen((v) => !v);
                      } else {
                        openWorkspaceHub(ws.id);
                        setSecondaryOpen(true);
                      }
                    }}
                    title={ws.label}
                    className={`group relative w-full py-2 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all duration-200 cursor-pointer sym-bounce-hover hover:scale-[1.04] active:scale-[0.95] ${
                      active
                        ? 'text-white shadow-sm'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: ws.accent,
                            boxShadow: `0 4px 12px -2px ${ws.accent}66`,
                          }
                        : undefined
                    }
                  >
                    <Icon className="w-[17px] h-[17px]" />
                    <span className="text-[9.5px] font-semibold tracking-tight leading-none">
                      {ws.short}
                    </span>
                    {hasAlert && (
                      <span className="absolute top-1 right-1.5 w-2 h-2 rounded-full bg-[#ff3b30] ring-2 ring-[var(--bg-surface)]" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Dock Utilities */}
          <div className="flex flex-col items-center gap-1.5 w-full relative">
            <button
              onClick={() => setPaletteOpen((v) => !v)}
              className="w-10 h-9 rounded-xl flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer relative sym-rotate-hover"
              title="Color Scheme Palettes"
            >
              <Palette className="w-4 h-4" />
              <span
                className="absolute bottom-1 right-1 w-2 h-2 rounded-full accent-gradient-bg ring-1 ring-[var(--bg-surface)]"
              />
            </button>

            {paletteOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setPaletteOpen(false)} />
                <div
                  className="fixed bottom-16 left-20 w-76 rounded-2xl border border-[var(--border-strong)] p-3 z-50 animate-enter space-y-2.5"
                  style={{ background: 'var(--bg-surface-solid)', boxShadow: '0 24px 64px -14px rgba(0,0,0,0.48)' }}
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                      Studio Themes (12)
                    </span>
                    <button
                      onClick={toggleTheme}
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-primary)] cursor-pointer"
                    >
                      {theme === 'daylight' ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
                      {theme === 'daylight' ? 'Dark' : 'Light'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {PALETTES.map((pl) => {
                      const active = pl.id === palette;
                      return (
                        <button
                          key={pl.id}
                          onClick={() => setPalette(pl.id)}
                          className={`w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                              : 'border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]'
                          }`}
                        >
                          <div
                            className="w-10 h-7 rounded-lg shrink-0 shadow-xs"
                            style={{ background: pl.gradient }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
                              {pl.name}
                              {active && <Check className="w-3 h-3 text-[var(--accent-primary)]" />}
                            </div>
                            <div className="text-[10px] text-[var(--ink-muted)] truncate">
                              {pl.desc}
                            </div>
                          </div>
                          <div className="flex -space-x-1 shrink-0">
                            {pl.swatches.map((hex) => (
                              <span
                                key={hex}
                                className="w-3 h-3 rounded-full ring-1 ring-[var(--bg-surface)]"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <button
              onClick={() => setCommandPaletteOpen(true)}
              className="w-10 h-9 rounded-xl flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
              title="Spotlight Search (⌘K)"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              onClick={() => setActivePage('portfolio')}
              className={`w-10 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                activePage === 'portfolio'
                  ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
              }`}
              title="Artist Portfolio (Photos, Videos, Songs, Mimicry & Credits)"
              aria-label="Artist Portfolio"
            >
              <UserCircle2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setActivePage('opportunities')}
              className={`w-10 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                activePage === 'opportunities'
                  ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
              }`}
              title="Opportunities & Casting Board"
              aria-label="Opportunities"
            >
              <Megaphone className="w-4 h-4" />
            </button>
            {(activePermissions.accessControl || activePermissions.inviteCodeManage) && (
              <button
                onClick={() => setActivePage('access')}
                className={`w-10 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                  activePage === 'access'
                    ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                }`}
                title="Access Control & Join Codes"
                aria-label="Access Control"
              >
                <ShieldCheck className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setActivePage('settings')}
              className={`w-10 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                activePage === 'settings'
                  ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
              }`}
              title="Settings (Currency, Language, Profile)"
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={toggleTheme}
              className="w-10 h-9 rounded-xl flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
              title={theme === 'daylight' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {theme === 'daylight' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            {authUser && (
              <button
                onClick={() => setProfileModalOpen(true)}
                className="relative mt-1 rounded-full cursor-pointer hover:scale-105 transition-transform"
                title="Account"
              >
                {authProfile?.photoURL ? (
                  <img
                    src={authProfile.photoURL}
                    alt={authProfile.displayName}
                    className="w-9 h-9 rounded-full object-cover border-2 border-[var(--border-strong)]"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[var(--accent-primary)] text-white flex items-center justify-center text-xs font-bold shadow-sm">
                    {(authProfile?.displayName || authUser.email || 'U').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <span
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-[var(--bg-surface)] ${
                    cloudSyncStatus === 'synced'
                      ? 'bg-[#30d158]'
                      : cloudSyncStatus === 'syncing'
                      ? 'bg-[#ff9f0a]'
                      : cloudSyncStatus === 'error'
                      ? 'bg-[#ff3b30]'
                      : 'bg-[#8e8e93]'
                  }`}
                />
              </button>
            )}
          </div>
        </aside>
      )}

      {/* Split Rail 2: Contextual Rich Secondary Sidebar (Docked on Desktop lg+, overlay drawer on Tablet md–lg) */}
      {!focusMode && secondaryOpen && (
        <>
          <div
            className="no-print hidden md:block lg:hidden fixed inset-0 z-30 modal-backdrop"
            onClick={() => setSecondaryOpen(false)}
          />
          <aside className="no-print hidden md:flex shrink-0 w-[224px] lg:w-[212px] h-[calc(100dvh-16px)] lg:h-full flex-col rounded-2xl border border-[var(--border-subtle)] apple-glass apple-panel-shadow overflow-hidden z-40 lg:z-20 animate-enter fixed md:top-2 md:left-[74px] lg:static">
          {/* Active Workspace Header (click to open full StudioBinder-style hub for this stage) */}
          <div className="px-4 pt-3.5 pb-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => openWorkspaceHub(activeWorkspace.id)}
              className="text-left cursor-pointer hover:opacity-80 transition-opacity"
              title={`Open all tools in ${activeWorkspace.label}`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: activeWorkspace.accent }}
                />
                <span className="font-display text-[15px] text-[var(--ink-primary)] leading-none">
                  {activeWorkspace.label}
                </span>
              </div>
              <div className="text-[10.5px] text-[var(--ink-muted)] mt-1">
                {activeWorkspace.tabs.length} studio views · Overview
              </div>
            </button>
            <button
              onClick={() => setSecondaryOpen(false)}
              className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
              title="Collapse panel"
            >
              <PanelLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Sub-Page Navigation Cards */}
          <div className="p-2.5 space-y-1">
            {activeWorkspace.tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActivePage(tab.id)}
                  className={`group nav-glide w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-subtle)] shadow-xs border border-[var(--border-subtle)]'
                      : 'border border-transparent hover:bg-[var(--bg-subtle)]/65 hover:border-[var(--border-subtle)]'
                  }`}
                >
                  <div
                    className="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 transition-all duration-200 group-hover:scale-108 sym-bounce"
                    style={{
                      background: active ? `linear-gradient(135deg, ${tab.color}, color-mix(in srgb, ${tab.color} 68%, #ffffff))` : `${tab.color}20`,
                      color: active ? '#fff' : tab.color,
                      boxShadow: active ? `0 4px 14px -4px ${tab.color}80` : undefined,
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-semibold text-[var(--ink-primary)] truncate leading-tight">
                      {tab.label}
                    </div>
                    <div className="text-[10.5px] text-[var(--ink-muted)] truncate">
                      {tab.desc}
                    </div>
                  </div>
                  <span className="font-mono-ui text-[10px] font-semibold text-[var(--ink-muted)] shrink-0">
                    {getTabMeta(tab.id)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mx-3 h-px bg-[var(--border-subtle)]" />

          {/* Dynamic Contextual Live Section */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
            {activeWorkspace.id === 'write' && (
              <>
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                    Scene Outline ({project.scenes.length})
                  </span>
                  <button
                    onClick={() => {
                      addScene();
                      setActivePage('screenplay');
                    }}
                    className="p-0.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--accent-primary)] cursor-pointer"
                    title="New Scene"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1">
                  {project.scenes.map((sc) => {
                    const isSel = sc.id === selectedSceneId && activePage === 'screenplay';
                    return (
                      <button
                        key={sc.id}
                        onClick={() => {
                          setSelectedSceneId(sc.id);
                          setActivePage('screenplay');
                        }}
                        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] font-semibold'
                            : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: sc.color }}
                        />
                        <span className="font-mono-ui text-[10px] font-bold shrink-0">
                          {sc.number}
                        </span>
                        <span className="truncate flex-1">{sc.title}</span>
                        <span className="font-mono-ui text-[9.5px] opacity-65">
                          {formatEighths(getSceneEighths(sc))}p
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {activeWorkspace.id === 'chars' && (
              <>
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                    Cast Roster ({project.characters.length})
                  </span>
                  <button
                    onClick={() => {
                      addCharacter();
                      setActivePage('characters');
                    }}
                    className="p-0.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--accent-primary)] cursor-pointer"
                    title="New Character"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1">
                  {project.characters.map((ch) => {
                    const cs = analytics.characterStats.find((x) => x.characterId === ch.id);
                    const sel = ch.id === selectedCharacterId;
                    return (
                      <button
                        key={ch.id}
                        onClick={() => setSelectedCharacterId(ch.id)}
                        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                          sel
                            ? 'bg-[var(--accent-primary-soft)] text-[var(--ink-primary)] font-semibold'
                            : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <span
                          className="w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: ch.color }}
                        >
                          {ch.name.slice(0, 1)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate">{ch.name}</div>
                          <div className="text-[9.5px] text-[var(--ink-muted)]">
                            {cs?.sceneCount || 0} sc · {cs?.sharePercent || 0}% dlg
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {activeWorkspace.id === 'insights' && (
              <div className="space-y-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] px-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[var(--accent-violet)]" /> Live Diagnostics
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-xl bg-[var(--accent-rose-soft)]">
                    <div className="font-mono-ui text-lg font-bold text-[var(--accent-rose)]">{criticalCount}</div>
                    <div className="text-[10px] text-[var(--ink-secondary)]">Critical</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[var(--accent-amber-soft)]">
                    <div className="font-mono-ui text-lg font-bold text-[var(--accent-amber)]">{warningCount}</div>
                    <div className="text-[10px] text-[var(--ink-secondary)]">Warnings</div>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/70 space-y-2">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[var(--ink-secondary)]">Dialogue Ratio</span>
                    <span className="font-mono-ui font-bold">{analytics.dialogueRatio}%</span>
                  </div>
                  <ProgressBar value={analytics.dialogueRatio} color="#5856d6" />
                  <div className="flex justify-between text-[11px] pt-1">
                    <span className="text-[var(--ink-secondary)]">Avg Tension</span>
                    <span className="font-mono-ui font-bold">{analytics.avgTension}/10</span>
                  </div>
                  <ProgressBar value={analytics.avgTension * 10} color="#0091b2" />
                </div>
              </div>
            )}

            {activeWorkspace.id === 'produce' && (
              <div className="space-y-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] px-1">
                  Department Readiness
                </div>
                {[
                  {
                    label: 'Permits Locked',
                    done: project.locations.filter((l) => l.permitStatus === 'approved' || l.permitStatus === 'locked').length,
                    total: Math.max(project.locations.length, 1),
                    color: '#24a148',
                  },
                  {
                    label: 'Assets Ready',
                    done: project.props.filter((p) => ['acquired', 'on_set', 'wrapped'].includes(p.status)).length,
                    total: Math.max(project.props.length, 1),
                    color: '#5856d6',
                  },
                  {
                    label: 'Cast Confirmed',
                    done: project.actors.filter((a) => a.status === 'confirmed').length,
                    total: Math.max(project.actors.length, 1),
                    color: '#ff2d55',
                  },
                ].map((m) => (
                  <div key={m.label} className="p-2.5 rounded-xl bg-[var(--bg-subtle)]/65 space-y-1.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-medium text-[var(--ink-primary)]">{m.label}</span>
                      <span className="font-mono-ui font-bold text-[var(--ink-secondary)]">
                        {m.done}/{m.total}
                      </span>
                    </div>
                    <ProgressBar value={m.done} max={m.total} color={m.color} />
                  </div>
                ))}
              </div>
            )}

            {activeWorkspace.id === 'shoot' && (
              <div className="space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] px-1">
                  Shoot Days ({project.shootDays.length})
                </div>
                {project.shootDays.map((day) => {
                  const eighths = day.sceneIds.reduce((sum, id) => {
                    const s = project.scenes.find((x) => x.id === id);
                    return sum + (s ? getSceneEighths(s) : 0);
                  }, 0);
                  return (
                    <button
                      key={day.id}
                      onClick={() => setActivePage('schedule')}
                      className="w-full text-left p-2.5 rounded-xl bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[var(--ink-primary)]">Day {day.dayNumber}</span>
                        <span className="font-mono-ui text-[10px] text-[var(--accent-primary)] font-bold">
                          {formatEighths(eighths)}p
                        </span>
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)] truncate mt-0.5">
                        {day.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
        </>
      )}

      {/* Main Content Shell (translucent so luminous theme orbs glow behind everything!) */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden md:rounded-2xl border-0 md:border border-[var(--border-subtle)] bg-[var(--glass-bg)]/40 apple-panel-shadow relative z-10">
        {/* Compact Frosted Top Command Bar */}
        {!focusMode && (
          <header className="no-print h-13 shrink-0 px-2.5 sm:px-4 border-b border-[var(--border-subtle)] apple-glass flex items-center justify-between gap-2 sm:gap-3 z-20">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 relative">
              {/* Phone Brand Emblem → Projects Hub */}
              <button
                type="button"
                onClick={() => setActivePage('projects')}
                className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center shrink-0 cursor-pointer cinecore-mark-icon"
                aria-label="Open Projects Hub"
              >
                <img src="/cinecore-mark.png" alt="CineCore" className="w-7 h-7 object-contain select-none" />
              </button>

              <button
                onClick={() => setSecondaryOpen((v) => !v)}
                className={`hidden md:flex p-1.5 rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer ${
                  secondaryOpen ? 'lg:hidden' : ''
                }`}
                title="Toggle tools panel"
                aria-label="Toggle tools panel"
              >
                <PanelLeft className="w-4 h-4" />
              </button>

              <button
                onClick={() => setProjectMenuOpen((v) => !v)}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer min-w-0"
              >
                <FolderOpen className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                <div className="text-left min-w-0">
                  <div className="text-[12.5px] font-bold tracking-tight text-[var(--ink-primary)] truncate max-w-[115px] sm:max-w-[200px] lg:max-w-[260px]">
                    {project.meta.title}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)] truncate hidden sm:block">
                    {project.meta.format} · {formatEighths(analytics.totalEighths)} pgs · {analytics.totalScenes} sc
                  </div>
                </div>
              </button>

              {projectMenuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setProjectMenuOpen(false)} />
                  <div
                    className="absolute top-12 left-0 w-72 rounded-2xl border border-[var(--border-strong)] p-2 z-40 animate-enter"
                    style={{ background: 'var(--bg-surface-solid)', boxShadow: '0 24px 64px -14px rgba(0,0,0,0.45)' }}
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] px-2.5 py-1.5">
                      Projects ({projects.length})
                    </div>
                    <div className="max-h-56 overflow-y-auto space-y-0.5">
                      {projects.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => {
                            switchProject(p.id);
                            setProjectMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs cursor-pointer ${
                            p.id === activeProjectId
                              ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] font-semibold'
                              : 'hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                          }`}
                        >
                          <div className="truncate">
                            <div className="truncate font-semibold">{p.meta.title}</div>
                            <div className="text-[10.5px] text-[var(--ink-muted)] font-normal">
                              {p.scenes.length} scenes · {p.characters.length} characters
                            </div>
                          </div>
                          {p.id === activeProjectId && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      ))}
                    </div>
                    <div className="border-t border-[var(--border-subtle)] mt-2 pt-2 space-y-0.5">
                      <button
                        onClick={() => {
                          setProjectMenuOpen(false);
                          setActivePage('projects');
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)] cursor-pointer"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        All Projects &amp; Creator
                      </button>
                      <button
                        onClick={() => {
                          setProjectMenuOpen(false);
                          setNewProjModal(true);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                        New Blank Screenplay
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Center: Spotlight Search Bar (md+ only; smaller viewports use the Search icon button) */}
            <button
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden md:flex items-center justify-between gap-3 flex-1 max-w-xs px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 hover:border-[var(--border-strong)] text-xs text-[var(--ink-muted)] transition-colors cursor-pointer min-w-0"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Search script, props, cast…</span>
              </span>
              <kbd className="font-mono-ui text-[9.5px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                ⌘K
              </kbd>
            </button>

            {/* Right: Controls */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {isPreviewingRole ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveProjectRole('director');
                    setActivePage('access');
                  }}
                  className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-mono-ui font-bold uppercase tracking-wider text-white cursor-pointer hover:opacity-90 whitespace-nowrap"
                  style={{ backgroundColor: roleMeta.accent }}
                  title="Exit role preview and return to Director 100%"
                >
                  <span>{roleMeta.shortLabel}</span>
                  <span className="opacity-85">· Exit</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setActivePage(
                      activePermissions.accessControl || activePermissions.inviteCodeManage ? 'access' : 'settings'
                    )
                  }
                  className="inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-mono-ui font-bold uppercase tracking-wider text-white cursor-pointer hover:opacity-90 whitespace-nowrap"
                  style={{ backgroundColor: roleMeta.accent }}
                  title="Current role — click to manage Access Control or Settings"
                >
                  {roleMeta.shortLabel}
                </button>
              )}
              <span
                className="hidden xl:inline-flex items-center gap-1.5 font-mono-ui text-[10px] px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                title="Local auto-save"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    saveStatus === 'saved' ? 'bg-[#24a148]' : 'bg-[#ff9500]'
                  }`}
                />
                {saveStatus === 'saved' ? 'Saved' : 'Saving'}
              </span>
              <NotificationBell
                onBeforeOpen={() => {
                  setProjectMenuOpen(false);
                  setPaletteOpen(false);
                }}
              />
              <button
                onClick={undo}
                disabled={historyPast.length === 0}
                className="hidden sm:inline-flex p-2 rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer"
                title="Undo (Ctrl+Z)"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={redo}
                disabled={historyFuture.length === 0}
                className="hidden sm:inline-flex p-2 rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer"
                title="Redo (Ctrl+Shift+Z)"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <Button
                size="sm"
                variant={dictationOpen ? 'primary' : 'secondary'}
                className="rounded-full px-2.5 sm:px-3"
                onClick={() => {
                  if (activePage !== 'screenplay' && activePage !== 'story') {
                    setActivePage('screenplay');
                  }
                  setDictationOpen(!dictationOpen);
                }}
              >
                <Mic className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Dictate</span>
              </Button>
              {/* Phone-only Quick Utilities */}
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                className="md:hidden p-2 rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                aria-label="Search"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
              {authUser && (
                <button
                  type="button"
                  onClick={() => setActivePage('settings')}
                  className="md:hidden p-2 rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  aria-label="Settings"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              )}
              {authUser && (
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  className="md:hidden w-7 h-7 rounded-full bg-[var(--accent-primary)] text-white text-[11px] font-bold flex items-center justify-center shrink-0 cursor-pointer overflow-hidden"
                  aria-label="Account"
                >
                  {authProfile?.photoURL ? (
                    <img src={authProfile.photoURL} alt="" className="w-full h-full object-cover" />
                  ) : (
                    (authProfile?.displayName || authUser.email || 'U').slice(0, 1).toUpperCase()
                  )}
                </button>
              )}
            </div>
          </header>
        )}

        {/* Mobile sub-tabs strip (swipeable horizontal pills with hidden scrollbar) */}
        {!focusMode && (
          <div className="no-print md:hidden px-2.5 py-2 border-b border-[var(--border-subtle)] flex items-center gap-1.5 overflow-x-auto no-scrollbar apple-glass shrink-0">
            {activeWorkspace.tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActivePage(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Exit Focus pill */}
        {focusMode && (
          <div className="no-print fixed top-3 left-4 z-50">
            <Button size="sm" variant="secondary" className="rounded-full shadow-md apple-glass" onClick={() => toggleFocusMode(false)}>
              Exit Focus
            </Button>
          </div>
        )}

        {/* Scrollable Workspace Content */}
        <main data-scroll-key={`main:${activePage}`} className="flex-1 min-h-0 overflow-auto relative">{children}</main>

        {/* Phone Bottom Navigation Dock (role-filtered stage bar < 768px) */}
        {!focusMode && (
          <nav
            aria-label="Studio stages"
            className="no-print md:hidden shrink-0 border-t border-[var(--border-subtle)] apple-glass flex items-center justify-around gap-1 px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] z-30"
          >
            {visibleWorkspaces.map((ws) => {
              const Icon = ws.icon;
              const active = ws.id === activeWorkspace.id;
              const hasAlert = ws.id === 'shoot' && criticalCount > 0;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => openWorkspaceHub(ws.id)}
                  className={`relative flex-1 min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-all cursor-pointer ${
                    active ? 'text-white shadow-sm' : 'text-[var(--ink-secondary)]'
                  }`}
                  style={active ? { backgroundColor: ws.accent } : undefined}
                >
                  <Icon className="w-4 h-4" />
                  <span className="leading-none">{ws.short}</span>
                  {hasAlert && (
                    <span className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-[#ff3b30] ring-2 ring-[var(--bg-surface)]" />
                  )}
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Apple Floating Toast */}
      {toast && (
        <div
          onClick={clearToast}
          className="no-print fixed bottom-[76px] md:bottom-5 left-3 right-3 md:left-auto md:right-5 z-50 px-4 py-2.5 rounded-full border border-[var(--border-strong)] bg-[var(--ink-primary)] text-[var(--ink-inverse)] text-xs font-medium shadow-xl cursor-pointer animate-enter flex items-center justify-center md:justify-start gap-2"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              toast.tone === 'success'
                ? 'bg-[#30d158]'
                : toast.tone === 'warn'
                ? 'bg-[#ff9f0a]'
                : 'bg-[#0a84ff]'
            }`}
          />
          {toast.message}
        </div>
      )}

      {/* New Project Modal */}
      <Modal
        open={newProjModal}
        onClose={() => setNewProjModal(false)}
        title="New CineCore Project"
        subtitle="Creates a fresh screenplay + full linked production workspace."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createProject(newProjTitle.trim() || 'UNTITLED SCREENPLAY', 'blank');
            setNewProjTitle('');
            setNewProjModal(false);
          }}
          className="space-y-4"
        >
          <Input
            autoFocus
            placeholder="Film or Series Title (e.g., MIDNIGHT HARBOR)"
            value={newProjTitle}
            onChange={(e) => setNewProjTitle(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setNewProjModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Project
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
