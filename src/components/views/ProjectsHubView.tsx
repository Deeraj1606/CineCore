import React, { useEffect, useMemo, useState } from 'react';
import {
  Clapperboard,
  Copy,
  FileText,
  Film,
  FolderOpen,
  KeyRound,
  Megaphone,
  Moon,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Sun,
  Theater,
  Trash2,
  Tv,
  UserCircle2,
  Video,
} from 'lucide-react';
import { useAccessStore } from '../../store/useAccessStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useCineCoreStore } from '../../store/useCineCoreStore';
import { StudioRole } from '../../types/access';
import { CineCoreProject, ProjectFormat } from '../../types/cinecore';
import { ROLE_LIST, ROLE_META } from '../../utils/rbac';
import { formatEighths, getSceneEighths } from '../../utils/screenplay';
import { captureInviteCodeFromHash, consumePendingInviteCode } from '../../utils/uiSession';
import { NotificationBell } from '../common/NotificationBell';
import { Badge, Button, Card, Field, Input, Modal, Select, Textarea } from '../common/ui';

const FORMAT_OPTIONS: Array<{
  id: ProjectFormat;
  label: string;
  desc: string;
  gradient: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'Short Film', label: 'Short Film', desc: '1–40 mins · tight single arc', gradient: 'linear-gradient(135deg, #f04e37 0%, #ff8a00 100%)', icon: Film },
  { id: 'Feature Film', label: 'Feature Film', desc: '90–120+ mins · full 3-act cinema', gradient: 'linear-gradient(135deg, #e11d74 0%, #f04e37 100%)', icon: Clapperboard },
  { id: 'Web Series', label: 'Web Series', desc: 'Seasons & multi-episode bible', gradient: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)', icon: Tv },
  { id: 'General Writing', label: 'Normal Doc / Writer', desc: 'Google Docs-style writing hub', gradient: 'linear-gradient(135deg, #0071e3 0%, #00a8c6 100%)', icon: FileText },
  { id: 'Documentary', label: 'Documentary', desc: 'Research, AV script & interviews', gradient: 'linear-gradient(135deg, #00b894 0%, #0984e3 100%)', icon: Video },
  { id: 'Commercial', label: 'Commercial / Ad', desc: 'Short AV spots & client pitch', gradient: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', icon: Megaphone },
  { id: 'Stage Play', label: 'Stage Play', desc: 'Acts, scenes & dialogue script', gradient: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)', icon: Theater },
];

function getFormatMeta(format: ProjectFormat) {
  return (
    FORMAT_OPTIONS.find((f) => f.id === format) ||
    (format === 'Pilot / Series' ? FORMAT_OPTIONS[2] : FORMAT_OPTIONS[1])
  );
}

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.round(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

export function ProjectsHubView() {
  const {
    projects,
    activeProjectId,
    switchProject,
    createProjectWithOptions,
    duplicateProject,
    deleteProject,
    setActivePage,
    theme,
    toggleTheme,
    cloudSyncStatus,
  } = useCineCoreStore();
  const authUser = useAuthStore((s) => s.user);
  const authProfile = useAuthStore((s) => s.profile);
  const setProfileModalOpen = useAuthStore((s) => s.setProfileModalOpen);
  const requestJoin = useAccessStore((s) => s.requestJoin);
  const activeRole = useAccessStore((s) => s.activeRole);
  const showToast = useCineCoreStore((s) => s.showToast);

  const [formatFilter, setFormatFilter] = useState<'all' | ProjectFormat>('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [initialInvite] = useState(() => captureInviteCodeFromHash() || consumePendingInviteCode() || '');
  const [joinOpen, setJoinOpen] = useState(() => Boolean(initialInvite));
  const [joinCode, setJoinCode] = useState(() => initialInvite);
  const [joinRole, setJoinRole] = useState<StudioRole>(activeRole === 'director' ? 'ad_chief' : activeRole);
  const [joinNote, setJoinNote] = useState('');
  const [joining, setJoining] = useState(false);
  const [openCardMenu, setOpenCardMenu] = useState<string | null>(null);

  useEffect(() => {
    if (!openCardMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenCardMenu(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openCardMenu]);

  useEffect(() => {
    const onOpenJoin = (e: Event) => {
      const detailCode = (e as CustomEvent<{ code?: string }>).detail?.code;
      const code = consumePendingInviteCode() || detailCode || captureInviteCodeFromHash();
      if (code) {
        setJoinCode(code);
        setJoinOpen(true);
      }
    };
    window.addEventListener('cinecore:open-join-modal', onOpenJoin);
    return () => window.removeEventListener('cinecore:open-join-modal', onOpenJoin);
  }, []);

  // Create Project Wizard State
  const [newFormat, setNewFormat] = useState<ProjectFormat>('Short Film');
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newGenre, setNewGenre] = useState('Drama');
  const [newLogline, setNewLogline] = useState('');
  const [newEpisodes, setNewEpisodes] = useState(6);
  const [starterMode, setStarterMode] = useState<'template' | 'blank'>('template');

  const [renderedAt] = useState(() => Date.now());

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (formatFilter !== 'all' && p.meta.format !== formatFilter) return false;
      if (!q) return true;
      return `${p.meta.title} ${p.meta.subtitle} ${p.meta.genre} ${p.meta.format} ${p.meta.logline}`.toLowerCase().includes(q);
    });
  }, [projects, formatFilter, search]);

  const formatCounts = useMemo(() => {
    const map = new Map<string, number>();
    projects.forEach((p) => map.set(p.meta.format, (map.get(p.meta.format) || 0) + 1));
    return map;
  }, [projects]);

  const openProject = (p: CineCoreProject, target: 'desk' | 'writer' | 'screenplay') => {
    if (p.id !== activeProjectId) switchProject(p.id);
    setActivePage(target);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createProjectWithOptions({
      title: newTitle.trim() || (newFormat === 'General Writing' ? 'Untitled Document' : `New ${newFormat}`),
      subtitle: newSubtitle.trim(),
      genre: newGenre.trim() || 'Drama',
      format: newFormat,
      logline: newLogline.trim(),
      episodeCount: newFormat === 'Web Series' ? newEpisodes : undefined,
      starterMode,
    });
    setCreateOpen(false);
    setNewTitle('');
    setNewSubtitle('');
    setNewLogline('');
  };

  const displayName = authProfile?.displayName || authUser?.displayName || authUser?.email?.split('@')[0] || 'Filmmaker';

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden cinema-canvas-bg text-[var(--ink-primary)] relative">
      {/* Ambient Orbs */}
      <div className="cinema-orbs-layer no-print" aria-hidden="true">
        <div className="cinema-orb cinema-orb-1" />
        <div className="cinema-orb cinema-orb-2" />
        <div className="cinema-orb cinema-orb-3" />
      </div>

      {/* Clean Launcher Top Bar */}
      <header className="relative z-20 shrink-0 h-15 px-3.5 sm:px-8 border-b border-[var(--border-subtle)] apple-glass flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <img
            src="/cinecore-mark.png"
            alt="CineCore"
            className="w-9 h-9 shrink-0 object-contain cinecore-mark-icon select-none"
          />
          <div className="min-w-0">
            <div className="font-display text-2xl leading-none tracking-wide">cinecore</div>
            <div className="font-mono-ui text-[8.5px] sm:text-[9px] uppercase tracking-[0.16em] sm:tracking-[0.22em] text-[var(--ink-muted)] whitespace-nowrap">
              <span className="hidden sm:inline">projects &amp; </span>writer studio
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActivePage('portfolio')}
            aria-label="Open Artist Portfolio"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer focus-ring"
          >
            <UserCircle2 className="w-4 h-4 text-[#ec4899]" />
            <span className="hidden md:inline">Portfolio</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePage('opportunities')}
            aria-label="Open Opportunities Board"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer focus-ring"
          >
            <Megaphone className="w-4 h-4 text-[#f59e0b]" />
            <span className="hidden md:inline">Opportunities</span>
          </button>
          {cloudSyncStatus === 'synced' && (
            <Badge tone="sage" className="hidden sm:inline-flex">
              Saved
            </Badge>
          )}
          <NotificationBell />
          <button
            type="button"
            onClick={() => setActivePage('settings')}
            aria-label="Open Settings"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer focus-ring"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'daylight' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer focus-ring"
          >
            {theme === 'daylight' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          {authUser && (
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              aria-label="Open account and cloud settings"
              className="flex items-center gap-2 p-1 sm:pl-1 sm:pr-3 sm:py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 hover:bg-[var(--bg-subtle)] cursor-pointer focus-ring"
            >
              <span className="w-7 h-7 rounded-full bg-[var(--accent-primary)] text-white text-xs font-bold flex items-center justify-center">
                {displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="text-xs font-semibold text-[var(--ink-primary)] hidden sm:inline max-w-[120px] truncate">
                {displayName}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Main Launcher Content */}
      <main data-scroll-key="projects" className="relative z-10 flex-1 overflow-y-auto px-5 sm:px-10 py-8 sm:py-10">
        <div className="max-w-7xl mx-auto space-y-8 animate-enter">
          {/* Calm, Minimal Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl tracking-tight text-[var(--ink-primary)] leading-tight">
                Your Projects
              </h1>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                {projects.length} project{projects.length === 1 ? '' : 's'} · Pick one to open, or create something new.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button variant="ghost" size="sm" className="sm:hidden" onClick={() => setActivePage('portfolio')}>
                <UserCircle2 className="w-4 h-4 text-[#ec4899]" /> Portfolio
              </Button>
              <Button variant="ghost" size="sm" className="sm:hidden" onClick={() => setActivePage('opportunities')}>
                <Megaphone className="w-4 h-4 text-[#f59e0b]" /> Calls
              </Button>
              <Button variant="secondary" size="md" onClick={() => setJoinOpen(true)}>
                <KeyRound className="w-4 h-4 text-[var(--accent-amber)]" /> Join with Code
              </Button>
              <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4" /> New Project
              </Button>
            </div>
          </div>

          {/* Search & Format Filter Pills (single swipeable row on phone!) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
              <button
                type="button"
                onClick={() => setFormatFilter('all')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                  formatFilter === 'all'
                    ? 'accent-gradient-bg text-white border-transparent shadow-xs'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                All ({projects.length})
              </button>
              {FORMAT_OPTIONS.map((f) => {
                const cnt = formatCounts.get(f.id) || 0;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormatFilter(f.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                      formatFilter === f.id
                        ? 'bg-[var(--accent-primary)] text-white border-transparent shadow-xs'
                        : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {f.label} {cnt > 0 ? `(${cnt})` : ''}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects…"
                aria-label="Search projects"
                className="w-full pl-9 pr-3 py-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-ring"
              />
            </div>
          </div>

          {/* Projects Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Quick Create Card */}
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="group rounded-2xl border-2 border-dashed border-[var(--border-strong)] hover:border-[var(--accent-primary)] bg-[var(--bg-surface)]/45 hover:bg-[var(--bg-surface)]/80 p-6 min-h-[250px] flex flex-col items-center justify-center text-center gap-3 transition-all cursor-pointer focus-ring"
            >
              <div className="w-14 h-14 rounded-2xl accent-gradient-bg flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform">
                <Plus className="w-7 h-7" />
              </div>
              <div>
                <div className="font-display text-2xl text-[var(--ink-primary)]">Create New Project</div>
                <div className="text-xs text-[var(--ink-muted)] mt-1 max-w-[230px]">
                  Short Film, Feature Film, Web Series, Commercial, or Normal Doc
                </div>
              </div>
            </button>

            {filtered.map((p) => {
              const fm = getFormatMeta(p.meta.format);
              const Icon = fm.icon;
              const eighths = p.scenes.reduce((s, sc) => s + getSceneEighths(sc), 0);
              const isCurrent = p.id === activeProjectId;
              const updatedLabel = p.updatedAt ? (renderedAt >= 0 ? relativeTime(p.updatedAt) : '') : '';
              return (
                <Card
                  key={p.id}
                  onClick={() => openProject(p, p.meta.format === 'General Writing' ? 'writer' : 'desk')}
                  className="overflow-visible flex flex-col min-h-[210px] relative"
                >
                  {/* Format-Themed Banner */}
                  <div
                    className="h-20 px-4 py-3 flex items-start justify-between relative text-white rounded-t-2xl"
                    style={{ background: fm.gradient }}
                  >
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/25 backdrop-blur-sm text-[10.5px] font-semibold">
                      <Icon className="w-3 h-3" />
                      {p.meta.format}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isCurrent && (
                        <span className="text-[9.5px] font-mono-ui font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/25 backdrop-blur-sm">
                          Active
                        </span>
                      )}
                      <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          aria-label={`More options for ${p.meta.title}`}
                          onClick={() => setOpenCardMenu(openCardMenu === p.id ? null : p.id)}
                          className="w-7 h-7 rounded-full bg-black/20 hover:bg-black/35 flex items-center justify-center cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4 text-white" />
                        </button>
                        {openCardMenu === p.id && (
                          <>
                            <div className="fixed inset-0 z-30" onClick={() => setOpenCardMenu(null)} />
                            <div
                              className="absolute right-0 mt-1.5 w-44 rounded-xl border border-[var(--border-strong)] p-1.5 z-40 animate-enter text-[var(--ink-primary)]"
                              style={{ background: 'var(--bg-surface-solid)', boxShadow: '0 18px 44px -12px rgba(0,0,0,0.45)' }}
                            >
                              <button
                                type="button"
                                onClick={() => { setOpenCardMenu(null); openProject(p, 'desk'); }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs hover:bg-[var(--bg-subtle)] cursor-pointer"
                              >
                                <FolderOpen className="w-3.5 h-3.5" /> Open Studio
                              </button>
                              <button
                                type="button"
                                onClick={() => { setOpenCardMenu(null); openProject(p, 'writer'); }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs hover:bg-[var(--bg-subtle)] cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" /> Open Documents
                              </button>
                              <button
                                type="button"
                                onClick={() => { setOpenCardMenu(null); duplicateProject(p.id); }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs hover:bg-[var(--bg-subtle)] cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" /> Duplicate
                              </button>
                              {projects.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenCardMenu(null);
                                    if (window.confirm(`Delete project "${p.meta.title}"?`)) deleteProject(p.id);
                                  }}
                                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-red-500 hover:bg-red-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Delete
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Serene Card Body */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl leading-tight text-[var(--ink-primary)] truncate">
                        {p.meta.title}
                      </h2>
                      <div className="text-xs text-[var(--ink-muted)] truncate mt-0.5">
                        {p.meta.subtitle || p.meta.genre}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2.5 border-t border-[var(--border-subtle)] text-[10.5px] font-mono-ui text-[var(--ink-muted)]">
                      <span>
                        {p.documents.length} docs
                        {p.meta.format !== 'General Writing' ? ` · ${p.scenes.length} sc · ${formatEighths(eighths)}p` : ''}
                        {(p.episodes || []).length > 0 ? ` · ${p.episodes!.length} ep` : ''}
                      </span>
                      <span>{updatedLabel}</span>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </main>

      {/* Create New Project Wizard Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Project"
        subtitle="Pick a format — CineCore automatically sets up the right writing editor, docs, and episode/production structure."
        width="max-w-3xl"
      >
        <form onSubmit={handleCreate} className="space-y-5">
          {/* Format Grid */}
          <div className="space-y-2">
            <span className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              1. Project Type
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {FORMAT_OPTIONS.map((f) => {
                const Icon = f.icon;
                const active = newFormat === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setNewFormat(f.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer focus-ring ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] shadow-xs'
                        : 'border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white mb-2"
                      style={{ background: f.gradient }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-bold text-[var(--ink-primary)] leading-tight">{f.label}</div>
                    <div className="text-[10px] text-[var(--ink-muted)] mt-0.5 leading-snug">{f.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Core Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="2. Project Title">
              <Input
                autoFocus
                required
                placeholder={newFormat === 'General Writing' ? 'e.g., My Novel Notes & Essays' : 'e.g., Midnight Signal'}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </Field>
            <Field label="Genre / Category">
              <Input
                placeholder="e.g., Thriller, Sci-Fi, Drama, Essay"
                value={newGenre}
                onChange={(e) => setNewGenre(e.target.value)}
              />
            </Field>
            <Field label="Tagline / Subtitle (optional)">
              <Input
                placeholder="Short subtitle or season label"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
              />
            </Field>
            {newFormat === 'Web Series' ? (
              <Field label="Season 1 Episode Count">
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={newEpisodes}
                  onChange={(e) => setNewEpisodes(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                />
              </Field>
            ) : (
              <Field label="Starting Template">
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['template', 'Starter'],
                      ['blank', 'Blank'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setStarterMode(id)}
                      className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                        starterMode === id
                          ? 'bg-[var(--accent-primary)] text-white border-transparent'
                          : 'border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Field>
            )}
          </div>

          <Field label="Logline / Summary (optional)">
            <Textarea
              rows={2}
              placeholder="One or two sentences describing what this project is about…"
              value={newLogline}
              onChange={(e) => setNewLogline(e.target.value)}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="lg">
              <Plus className="w-4 h-4" /> Create {getFormatMeta(newFormat).label}
            </Button>
          </div>
        </form>
      </Modal>
      {/* Join Film by Secret Code Modal (project title stays strictly hidden until approved!) */}
      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Join a Film with Secret Code"
        subtitle="Project titles remain hidden until the Director or Producer approves your request."
        width="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!joinCode.trim()) return;
            setJoining(true);
            try {
              await requestJoin({
                secretCode: joinCode.trim(),
                requestedRole: joinRole,
                specialty: '',
                message: joinNote.trim(),
              });
              showToast('Request sent — waiting for Director or Producer approval.', 'success');
              setJoinCode('');
              setJoinNote('');
              setJoinOpen(false);
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Invalid or paused secret code.', 'warn');
            } finally {
              setJoining(false);
            }
          }}
          className="space-y-3.5"
        >
          <Field label="Secret Project Code">
            <Input
              required
              autoFocus
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="CC-XXXX-XXXX"
              className="font-mono-ui tracking-widest"
            />
          </Field>
          <Field label="Requested Role">
            <Select className="w-full" value={joinRole} onChange={(e) => setJoinRole(e.target.value as StudioRole)}>
              {ROLE_LIST.filter((r) => r !== 'director').map((r) => (
                <option key={r} value={r}>{ROLE_META[r].label} — {ROLE_META[r].department}</option>
              ))}
            </Select>
          </Field>
          <Field label="Note for Director / Producer (optional)">
            <Textarea rows={2} value={joinNote} onChange={(e) => setJoinNote(e.target.value)} placeholder="Your task or availability…" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setJoinOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={joining || !joinCode.trim()}>
              {joining ? 'Sending…' : 'Request Access'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
