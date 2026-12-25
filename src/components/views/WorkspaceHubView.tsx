import React, { useMemo } from 'react';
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
  GitBranch,
  HardDrive,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  MapPin,
  Moon,
  Network,
  Package,
  Palette,
  Sparkles,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAccessStore } from '../../store/useAccessStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { NavPage, PaletteId, WorkspaceHubId } from '../../types/cinecore';
import { computeProjectAnalytics } from '../../utils/analytics';
import { formatMoney } from '../../utils/id';
import { canAccessHub, canAccessPage } from '../../utils/rbac';
import { formatEighths } from '../../utils/screenplay';
import { Badge, Button, Card } from '../common/ui';

interface HubTile {
  id: NavPage;
  label: string;
  desc: string;
  meta: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const STUDIO_PALETTES: Array<{
  id: PaletteId;
  name: string;
  desc: string;
  gradient: string;
  swatches: [string, string, string];
}> = [
  { id: 'sunset', name: 'Malabar Sunset', desc: 'Coral · Tangerine · Magenta', swatches: ['#ff8a00', '#f04e37', '#e11d74'], gradient: 'linear-gradient(135deg, #ff8a00 0%, #f04e37 48%, #e11d74 100%)' },
  { id: 'ocean', name: 'Pacific Glass', desc: 'Electric Blue · Indigo · Cyan', swatches: ['#0071e3', '#5856d6', '#00a8c6'], gradient: 'linear-gradient(135deg, #0071e3 0%, #5856d6 52%, #00a8c6 100%)' },
  { id: 'aurora', name: 'Northern Aurora', desc: 'Emerald · Blue · Orchid', swatches: ['#00b894', '#0984e3', '#9b59b6'], gradient: 'linear-gradient(135deg, #00b894 0%, #0984e3 52%, #9b59b6 100%)' },
  { id: 'royal', name: 'Velvet Premiere', desc: 'Violet · Fuchsia · Gold', swatches: ['#7c3aed', '#ec4899', '#f59e0b'], gradient: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 58%, #f59e0b 100%)' },
  { id: 'ember', name: 'Kodak Chrome', desc: 'Crimson · Amber · Teal', swatches: ['#e63946', '#f4a261', '#2a9d8f'], gradient: 'linear-gradient(135deg, #e63946 0%, #f4a261 52%, #2a9d8f 100%)' },
  { id: 'cyber', name: 'Neon Noir', desc: 'Cyan · Violet · Hot Pink', swatches: ['#00d2ff', '#8b5cf6', '#ff2e93'], gradient: 'linear-gradient(135deg, #00d2ff 0%, #8b5cf6 50%, #ff2e93 100%)' },
];

export function WorkspaceHubView() {
  const project = useActiveProject();
  const {
    activeHubWorkspace,
    openWorkspaceHub,
    setActivePage,
    theme,
    palette,
    setPalette,
    toggleTheme,
  } = useCineCoreStore();
  const activeRole = useAccessStore((s) => s.activeRole);
  const activePermissions = useAccessStore((s) => s.activePermissions);
  const analytics = useMemo(() => computeProjectAnalytics(project), [project]);

  const hubs = useMemo<
    Record<
      WorkspaceHubId,
      {
        title: string;
        eyebrow: string;
        subtitle: string;
        accent: string;
        gradient: string;
        tiles: HubTile[];
      }
    >
  >(
    () => ({
      write: {
        title: 'Write',
        eyebrow: 'Story & Script Stage',
        subtitle: 'Every writing tool in one calm launchpad — pick what to work on without disturbing your other drafts.',
        accent: '#ff8a00',
        gradient: 'linear-gradient(135deg, #ff8a00 0%, #f04e37 100%)',
        tiles: [
          { id: 'desk', label: 'Pipeline Hub', desc: 'Full 5-stage StudioBinder matrix & readiness', meta: `${analytics.readinessScore}%`, color: '#ff8a00', icon: LayoutDashboard },
          { id: 'screenplay', label: 'Screenplays', desc: 'Acts, color-coded drafts, Tab-first editor & analytics', meta: `${formatEighths(analytics.totalEighths)} pgs`, color: '#f04e37', icon: Clapperboard },
          { id: 'writer', label: 'Documents', desc: 'Rich docs, versions & CineCore Studio Google Drive sync', meta: `${project.documents.length} docs`, color: '#0071e3', icon: FileText },
          { id: 'flow', label: 'Story Flow', desc: 'Setting, Want, Conflict, Side Quest, Fight & highs/lows wave', meta: `${(project.storyFlow || []).length || 7} stages`, color: '#8b5cf6', icon: GitBranch },
          { id: 'av_scripts', label: 'AV Scripts', desc: 'Two-column audio/visual scripts for ads & reels', meta: `${(project.avScripts || []).length} cuts`, color: '#ff9500', icon: Film },
          { id: 'story', label: 'Story Beats & Prose', desc: 'Save the Cat beats, logline, treatment & world notes', meta: `${project.beats.length} beats`, color: '#d97706', icon: BookOpen },
          { id: 'characters', label: 'Characters', desc: 'Deep character dossiers, traits & relationships', meta: `${project.characters.length} cast`, color: '#0ea5a4', icon: Users },
          { id: 'arcs', label: 'Character Arcs', desc: 'Track emotional shifts & truth curves across scenes', meta: `${project.characters.reduce((s, c) => s + c.arc.points.length, 0)} pts`, color: '#7c3aed', icon: Activity },
          { id: 'links', label: 'Dynamic Links', desc: 'Connect characters, Act 1–3, scenes & love (red) lines', meta: `${(project.customLinks || []).length} links`, color: '#ef4444', icon: Link2, badge: 'NEW' },
          { id: 'ai', label: 'AI Studio', desc: 'Script Doctor, Dialogue Polish & Story Flow AI', meta: 'AI', color: '#06b6d4', icon: Sparkles, badge: 'AI' },
        ],
      },
      chars: {
        title: 'Breakdown',
        eyebrow: 'Pre-Production Stage',
        subtitle: 'Everything inside Breakdown lives here — choose a scene breakdown, stripboard, DOOD report, sides, elements, or AI tagging.',
        accent: '#0071e3',
        gradient: 'linear-gradient(135deg, #0071e3 0%, #0ea5e9 100%)',
        tiles: [
          { id: 'breakdown', label: 'Script Breakdowns', desc: 'Color-coded element tags synced with screenplay', meta: `${project.scenes.length} sc`, color: '#0071e3', icon: Layers },
          { id: 'schedule', label: 'Stripboards', desc: 'Drag & order scenes across shoot days by INT/EXT', meta: `${project.shootDays.length} days`, color: '#0284c7', icon: CalendarDays },
          { id: 'reports', label: 'Reports & DOOD', desc: 'Day Out of Days, cast/prop summaries & CSV exports', meta: '5 reports', color: '#0ea5a4', icon: ClipboardList },
          { id: 'sides', label: 'Actor Sides', desc: 'Clean printable audition & call-day scene packets', meta: `${project.characters.length} roles`, color: '#2563eb', icon: FileCheck2 },
          { id: 'props', label: 'Elements & Props', desc: 'Props, wardrobe, vehicles, SFX, VFX & custody log', meta: `${project.props.length} items`, color: '#5856d6', icon: Package },
          { id: 'vault', label: 'Continuity & Tasks', desc: 'Scene-to-scene wardrobe, prop & lighting tracking', meta: `${project.continuity.length} notes`, color: '#14b8a6', icon: HardDrive },
          { id: 'ai', label: 'AI Auto-Breakdown', desc: 'Extract tags, stunts, extras & mood automatically', meta: 'AI', color: '#06b6d4', icon: Sparkles, badge: 'AI' },
        ],
      },
      insights: {
        title: 'Visualize',
        eyebrow: 'Visual Story & Intelligence Stage',
        subtitle: 'Build shot lists, sketch storyboards, craft lookbooks, map relationships, analyze pacing, and switch your studio color palette.',
        accent: '#7c3aed',
        gradient: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
        tiles: [
          { id: 'shots', label: 'Shot Lists', desc: 'Framing, lenses, angles, camera movement & duration', meta: `${project.shots.length} shots`, color: '#7c3aed', icon: Camera },
          { id: 'storyboards', label: 'Storyboards', desc: 'Draw frames or upload art to Cloud Library', meta: `${project.shots.length} frames`, color: '#a855f7', icon: LayoutGrid },
          { id: 'lookbooks', label: 'Lookbooks', desc: 'Color palettes, visual tone bibles & pitch presentations', meta: `${(project.lookbooks || []).length} boards`, color: '#ec4899', icon: ImageIcon },
          { id: 'links', label: 'Dynamic Links Board', desc: 'Draggable graph: Love (red), Rivalry, Act 1–3 & Scenes', meta: `${(project.customLinks || []).length} links`, color: '#ef4444', icon: Link2, badge: 'NEW' },
          { id: 'nexus', label: 'Nexus Graph & Filter', desc: 'Auto concentric web & universal database filter/CSV', meta: `${project.scenes.length + project.characters.length + project.props.length + project.locations.length} nodes`, color: '#6366f1', icon: Network },
          { id: 'analytics', label: 'Pacing & Analytics', desc: 'Dialogue ratio, tension curve, day/night & act balance', meta: `${analytics.dialogueRatio}% dlg`, color: '#0091b2', icon: BarChart3 },
          { id: 'flow', label: 'Story Flow Wave', desc: 'Visual highs, lows & emotional stakes trajectory', meta: `${(project.storyFlow || []).length || 7} turns`, color: '#8b5cf6', icon: GitBranch },
        ],
      },
      produce: {
        title: 'Plan',
        eyebrow: 'People, Dates & Media Stage',
        subtitle: 'Keep contacts, calendars, cast availability, crew departments, and project media files organized side by side.',
        accent: '#e11d74',
        gradient: 'linear-gradient(135deg, #e11d74 0%, #f43f8e 100%)',
        tiles: [
          { id: 'contacts', label: 'Project Contacts', desc: 'Unified directory of vendors, safety, press & talent', meta: `${project.actors.length + project.crew.length + (project.contacts || []).length} people`, color: '#e11d74', icon: Contact },
          { id: 'portfolio', label: 'Artist Portfolio', desc: 'Headshots, reels, songs, dubbing, mimicry & credits', meta: 'Showreel', color: '#ec4899', icon: UserCheck, badge: 'NEW' },
          { id: 'opportunities', label: 'Opportunities Board', desc: 'Search casting calls, auditions & apply with portfolio', meta: 'Live', color: '#f59e0b', icon: Briefcase, badge: 'NEW' },
          { id: 'calendars', label: 'Production Calendars', desc: 'Prep dates, scouts, permits, shoots & festival deadlines', meta: `${project.shootDays.length + (project.calendarEvents || []).length} events`, color: '#f43f8e', icon: CalendarDays },
          { id: 'media', label: 'Media Library', desc: 'Private cloud library for photos & storyboards', meta: 'Cloud', color: '#db2777', icon: HardDrive },
          { id: 'cast', label: 'Cast & Actors', desc: 'Auditions, holds, conflicts, rates & linked characters', meta: `${project.actors.length} cast`, color: '#ff2d55', icon: UserCheck },
          { id: 'crew', label: 'Crew & Departments', desc: 'Department heads, walkie roles, gear & day rates', meta: `${project.crew.length} crew`, color: '#be185d', icon: Briefcase },
          { id: 'writer', label: 'Episodes & Guides', desc: 'Web series episode planner & production memos', meta: `${(project.episodes || []).length} eps`, color: '#0071e3', icon: FileText },
        ],
      },
      shoot: {
        title: 'Shoot',
        eyebrow: 'On-Set Execution Stage',
        subtitle: 'Call sheets, scouting permits, daily stripboards, live budget totals, tasks, and revision backups ready for set.',
        accent: '#10b981',
        gradient: 'linear-gradient(135deg, #10b981 0%, #0ea5a4 100%)',
        tiles: [
          { id: 'schedule', label: 'Call Sheets & Days', desc: 'Call times, sunrise/sunset, basecamp & printable sheets', meta: `${project.shootDays.length} days`, color: '#10b981', icon: FileCheck2 },
          { id: 'locations', label: 'Locations & Permits', desc: 'Scouting notes, risks, contacts & permit status', meta: `${project.locations.length} sites`, color: '#059669', icon: MapPin },
          { id: 'budget', label: 'Live Budget', desc: 'Auto-aggregated cast, crew, locations, tax & contingency', meta: formatMoney(analytics.budget.grandTotalEst, project.meta.currency), color: '#0d9488', icon: DollarSign },
          { id: 'vault', label: 'Tasks & Vault Backups', desc: 'Action items, continuity log, color-coded drafts & JSON', meta: `${project.tasks.filter((t) => t.status !== 'done').length} open`, color: '#14b8a6', icon: HardDrive },
          { id: 'sides', label: 'Daily Sides Packets', desc: 'Instant printable scene pages per cast member', meta: `${project.scenes.length} sc`, color: '#0284c7', icon: Clapperboard },
          { id: 'reports', label: 'Wrap & Cost Reports', desc: 'Exportable DOOD, element checklists & schedules', meta: '5 exports', color: '#0ea5a4', icon: ClipboardList },
        ],
      },
    }),
    [project, analytics]
  );

  const cur = hubs[activeHubWorkspace] || hubs.write;
  const visibleTiles = useMemo(
    () => cur.tiles.filter((tile) => canAccessPage(tile.id, activeRole, activePermissions)),
    [cur.tiles, activeRole, activePermissions]
  );
  const visibleStageTabs = useMemo(
    () =>
      (
        [
          ['write', 'Write'],
          ['chars', 'Breakdown'],
          ['insights', 'Visualize'],
          ['produce', 'Plan'],
          ['shoot', 'Shoot'],
        ] as const
      ).filter(([id]) => canAccessHub(id, activeRole, activePermissions)),
    [activeRole, activePermissions]
  );

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 space-y-6 animate-enter">
      {/* Stage Header */}
      <section
        className="rounded-2xl border border-[var(--border-subtle)] apple-glass p-6 relative overflow-hidden"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        <div
          className="absolute -right-20 -top-20 w-72 h-72 rounded-full pointer-events-none opacity-35 blur-2xl"
          style={{ background: cur.gradient }}
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2">
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-mono-ui font-bold uppercase tracking-[0.16em] text-white"
                style={{ background: cur.gradient }}
              >
                {cur.eyebrow}
              </span>
              <span className="font-mono-ui text-[10.5px] text-[var(--ink-muted)]">
                {visibleTiles.length} dedicated tools
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl text-[var(--ink-primary)]">
              {cur.title} Workspace
            </h1>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
              {cur.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {visibleStageTabs.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => openWorkspaceHub(id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                  activeHubWorkspace === id
                    ? 'bg-[var(--ink-primary)] text-[var(--ink-inverse)] shadow-xs'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Subdivision Cards Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {visibleTiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Card
              key={`${tile.id}_${tile.label}`}
              onClick={() => setActivePage(tile.id)}
              className="p-5 flex flex-col gap-3 group cursor-pointer hover:border-[var(--border-strong)] transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className="w-11 h-11 rounded-[13px] flex items-center justify-center text-white shadow-sm transition-transform duration-200 group-hover:scale-110"
                  style={{
                    background: `linear-gradient(135deg, ${tile.color}, color-mix(in srgb, ${tile.color} 72%, #111827))`,
                  }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  {tile.badge && (
                    <Badge tone={tile.badge === 'AI' ? 'teal' : 'primary'}>{tile.badge}</Badge>
                  )}
                  <span className="font-mono-ui text-[10.5px] font-semibold text-[var(--ink-muted)]">
                    {tile.meta}
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm font-bold text-[var(--ink-primary)]">{tile.label}</div>
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{tile.desc}</p>
              </div>
            </Card>
          );
        })}
      </section>

      {/* In Visualize mode, surface the full 12-Theme Color Palette Studio directly! */}
      {activeHubWorkspace === 'insights' && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-violet)] flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" /> Visual Story Studio Themes (12)
              </div>
              <h2 className="font-display text-2xl text-[var(--ink-primary)] mt-0.5">
                Color Palette &amp; Atmosphere
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Switch the entire studio&apos;s gradient, orbs, accents, and surface polarity instantly.
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={toggleTheme}>
              {theme === 'daylight' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {theme === 'daylight' ? 'Switch to Darkroom' : 'Switch to Daylight'}
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {STUDIO_PALETTES.map((pl) => {
              const active = palette === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => setPalette(pl.id)}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div
                    className="w-12 h-9 rounded-lg shrink-0 shadow-xs"
                    style={{ background: pl.gradient }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
                      {pl.name}
                      {active && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)]" />}
                    </div>
                    <div className="text-[10.5px] text-[var(--ink-muted)] truncate">{pl.desc}</div>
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
        </Card>
      )}
    </div>
  );
}
