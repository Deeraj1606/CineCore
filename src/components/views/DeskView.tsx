import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Camera,
  Clapperboard,
  ClipboardList,
  Contact,
  DollarSign,
  FileCheck2,
  Film,
  GitBranch,
  HardDrive,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Link2,
  MapPin,
  Package,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAccessStore } from '../../store/useAccessStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { NavPage } from '../../types/cinecore';
import { computeProjectAnalytics } from '../../utils/analytics';
import { formatMoney, formatTimeAgo } from '../../utils/id';
import { canAccessPage, ROLE_META } from '../../utils/rbac';
import { formatEighths } from '../../utils/screenplay';
import { Badge, Button, Card, StatCard } from '../common/ui';

export function DeskView() {
  const project = useActiveProject();
  const { setActivePage, setSelectedSceneId, navigateToEntity } = useCineCoreStore();
  const activeRole = useAccessStore((s) => s.activeRole);
  const activePermissions = useAccessStore((s) => s.activePermissions);
  const analytics = useMemo(() => computeProjectAnalytics(project), [project]);
  const [deskTab, setDeskTab] = useState<'overview' | 'insights'>('overview');

  const canSeePage = (id: NavPage) => canAccessPage(id, activeRole, activePermissions);

  const urgentWarnings = analytics.warnings
    .filter((w) => w.severity !== 'info')
    .slice(0, 5);
  const doneTasks = project.tasks.filter((t) => t.status === 'done').length;

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-7 animate-enter">
      {/* Editorial Hero Banner */}
      <section className="rounded-2xl border border-[var(--border-subtle)] apple-glass p-6 sm:p-8 relative overflow-hidden" style={{ boxShadow: 'var(--card-shadow)' }}>
        <div
          className="absolute -right-24 -top-24 w-80 h-80 rounded-full pointer-events-none opacity-45 blur-2xl"
          style={{ background: 'var(--orb-1)' }}
        />
        <div
          className="absolute -left-24 -bottom-24 w-72 h-72 rounded-full pointer-events-none opacity-40 blur-2xl"
          style={{ background: 'var(--orb-2)' }}
        />
        <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">{project.meta.format}</Badge>
              <Badge tone="teal">{project.meta.genre}</Badge>
              <span className="font-mono-ui text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                {project.meta.aspectRatio} · {project.meta.draftName}
              </span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl tracking-tight leading-[1.02] text-[var(--ink-primary)]">
              {project.meta.title}
            </h1>
            {project.meta.subtitle && (
              <div className="font-display italic text-xl text-[var(--accent-primary)]">
                {project.meta.subtitle}
              </div>
            )}
            <p className="text-[13.5px] text-[var(--ink-secondary)] leading-relaxed pt-1">
              {canSeePage('story')
                ? project.meta.logline || 'Write your logline inside Story & Prose Studio to anchor every scene and pitch.'
                : `${ROLE_META[activeRole].label} view — schedule, cast, locations, and production details scoped for your department.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            {/* Apple-Style Radial Readiness Ring */}
            <div className="hidden sm:flex items-center gap-3 px-4 py-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70">
              <svg viewBox="0 0 64 64" className="w-12 h-12 -rotate-90">
                <defs>
                  <linearGradient id="cinecoreRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="var(--accent-amber)" />
                    <stop offset="50%" stopColor="var(--accent-primary)" />
                    <stop offset="100%" stopColor="var(--accent-sage)" />
                  </linearGradient>
                </defs>
                <circle cx="32" cy="32" r="25" fill="none" stroke="var(--border-strong)" strokeWidth="6" opacity="0.4" />
                <circle
                  cx="32"
                  cy="32"
                  r="25"
                  fill="none"
                  stroke="url(#cinecoreRingGrad)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={157.08}
                  strokeDashoffset={157.08 * (1 - analytics.readinessScore / 100)}
                  style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.32, 0.72, 0, 1)' }}
                />
              </svg>
              <div>
                <div className="font-mono-ui text-lg font-bold leading-none text-[var(--ink-primary)]">
                  {analytics.readinessScore}%
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mt-0.5">
                  Ready
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {canSeePage('screenplay') && (
                <Button variant="primary" size="lg" onClick={() => setActivePage('screenplay')}>
                  <Clapperboard className="w-4 h-4" /> Screenplay
                </Button>
              )}
              {canSeePage('writer') && (
                <Button variant="secondary" size="lg" onClick={() => setActivePage('writer')}>
                  <BookOpen className="w-4 h-4" /> Documents
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Calm Tiered Section Switcher (Priority #1 visible, details in their own tabs) */}
        <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-0.5">
            {(
              [
                ['overview', 'Your Stage Tools'],
                ['insights', `Analytics & Alerts${urgentWarnings.length > 0 ? ` (${urgentWarnings.length})` : ''}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDeskTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                  deskTab === id
                    ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4 text-xs text-[var(--ink-secondary)] shrink-0">
            <span>
              <strong className="font-mono-ui text-[var(--ink-primary)]">{project.shootDays.length}</strong> Shoot Days
            </span>
            <span>
              <strong className="font-mono-ui text-[var(--ink-primary)]">
                {doneTasks}/{project.tasks.length}
              </strong>{' '}
              Tasks
            </span>
            <span>
              <strong className="font-mono-ui text-[var(--ink-primary)]">{project.shots.length}</strong> Shots
            </span>
          </div>
        </div>
      </section>

      {/* Complete StudioBinder-style 5-Stage Pipeline Matrix (ALL 6–8 subdivisions visible immediately!) */}
      {deskTab === 'overview' && (
      <>
      <section className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
        {canSeePage('screenplay') && (
          <StatCard
            label="Pages"
            value={formatEighths(analytics.totalEighths)}
            sub={`~${analytics.estimatedMinutes} min · ${analytics.totalWords.toLocaleString()} words`}
            accent="#c84b31"
            icon={<Clapperboard className="w-4 h-4" />}
            onClick={() => setActivePage('screenplay')}
          />
        )}
        {canSeePage('breakdown') && (
          <StatCard
            label="Scenes"
            value={analytics.totalScenes}
            sub={`${analytics.intCount} INT · ${analytics.extCount} EXT · ${analytics.nightCount} NGT`}
            accent="#1e656d"
            icon={<Layers className="w-4 h-4" />}
            onClick={() => setActivePage('breakdown')}
          />
        )}
        {canSeePage('characters') && (
          <StatCard
            label="Characters"
            value={project.characters.length}
            sub={`${project.actors.filter((a) => a.status === 'confirmed').length} cast confirmed`}
            accent="#c98512"
            icon={<Users className="w-4 h-4" />}
            onClick={() => setActivePage('characters')}
          />
        )}
        {canSeePage('props') && (
          <StatCard
            label="Assets"
            value={project.props.length}
            sub={`${project.props.filter((p) => ['acquired', 'on_set', 'wrapped'].includes(p.status)).length} ready on set`}
            accent="#6b4e96"
            icon={<Package className="w-4 h-4" />}
            onClick={() => setActivePage('props')}
          />
        )}
        {canSeePage('locations') && (
          <StatCard
            label="Locations"
            value={project.locations.length}
            sub={`${project.locations.filter((l) => l.permitStatus === 'approved' || l.permitStatus === 'locked').length} permits locked`}
            accent="#2f7454"
            icon={<MapPin className="w-4 h-4" />}
            onClick={() => setActivePage('locations')}
          />
        )}
        {canSeePage('budget') && (
          <StatCard
            label="Est. Budget"
            value={formatMoney(analytics.budget.grandTotalEst, project.meta.currency)}
            sub={`Actual: ${formatMoney(analytics.budget.totalActual, project.meta.currency)}`}
            accent="#b83b5e"
            icon={<DollarSign className="w-4 h-4" />}
            onClick={() => setActivePage('budget')}
          />
        )}
      </section>

      {/* Complete 5-Stage Production Pipeline Matrix (Every Module 1-Click Away) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-2xl text-[var(--ink-primary)]">Production Pipeline</h2>
          <span className="font-mono-ui text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            5 Stages · Every Tool in Its Place
          </span>
        </div>

        <div className="space-y-2.5">
          {[
            {
              stage: 'Write',
              gradient: 'linear-gradient(135deg, #ff8a00 0%, #f04e37 100%)',
              accent: '#ff8a00',
              tools: [
                { id: 'screenplay', label: 'Screenplays', meta: `${formatEighths(analytics.totalEighths)} pgs`, icon: Clapperboard },
                { id: 'writer', label: 'Docs & GDocs', meta: `${project.documents.length} docs`, icon: BookOpen },
                { id: 'flow', label: 'Story Flow', meta: `${(project.storyFlow || []).length || 7} turns`, icon: GitBranch },
                { id: 'av_scripts', label: 'AV Scripts', meta: `${(project.avScripts || []).length} cuts`, icon: Film },
                { id: 'story', label: 'Beats & Prose', meta: `${project.beats.length} beats`, icon: BookOpen },
                { id: 'characters', label: 'Characters', meta: `${project.characters.length} cast`, icon: Users },
                { id: 'arcs', label: 'Char Arcs', meta: 'Curves', icon: Activity },
                { id: 'ai', label: 'AI Studio', meta: 'Assistant', icon: Sparkles },
              ],
            },
            {
              stage: 'Breakdown',
              gradient: 'linear-gradient(135deg, #0071e3 0%, #0ea5e9 100%)',
              accent: '#0071e3',
              tools: [
                { id: 'breakdown', label: 'Script Breakdowns', meta: `${project.scenes.length} sc`, icon: Layers },
                { id: 'schedule', label: 'Stripboards', meta: `${project.shootDays.length} days`, icon: CalendarDays },
                { id: 'reports', label: 'Reports & DOOD', meta: '5 reports', icon: ClipboardList },
                { id: 'sides', label: 'Sides', meta: 'Actor packets', icon: FileCheck2 },
                { id: 'props', label: 'Elements & Props', meta: `${project.props.length} items`, icon: Package },
                { id: 'vault', label: 'Continuity', meta: `${project.continuity.length} notes`, icon: HardDrive },
              ],
            },
            {
              stage: 'Visualize',
              gradient: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
              accent: '#7c3aed',
              tools: [
                { id: 'shots', label: 'Shot Lists', meta: `${project.shots.length} shots`, icon: Camera },
                { id: 'storyboards', label: 'Storyboards', meta: 'Sketch & frames', icon: LayoutGrid },
                { id: 'lookbooks', label: 'Lookbooks & Palettes', meta: `${(project.lookbooks || []).length} boards`, icon: ImageIcon },
                { id: 'links', label: 'Dynamic Links', meta: `${(project.customLinks || []).length} links`, icon: Link2 },
                { id: 'nexus', label: 'Nexus Graph', meta: 'Universal filter', icon: Activity },
                { id: 'analytics', label: 'Pacing Analytics', meta: `${analytics.dialogueRatio}% dlg`, icon: ClipboardList },
              ],
            },
            {
              stage: 'Plan',
              gradient: 'linear-gradient(135deg, #e11d74 0%, #f43f8e 100%)',
              accent: '#e11d74',
              tools: [
                { id: 'contacts', label: 'Project Contacts', meta: `${project.actors.length + project.crew.length + (project.contacts || []).length} people`, icon: Contact },
                { id: 'portfolio', label: 'Artist Portfolio', meta: 'Reels & audio', icon: UserCheck },
                { id: 'opportunities', label: 'Opportunities', meta: 'Casting board', icon: CalendarDays },
                { id: 'calendars', label: 'Calendars', meta: `${project.shootDays.length + (project.calendarEvents || []).length} events`, icon: CalendarDays },
                { id: 'media', label: 'Media Library', meta: 'Cloud library', icon: HardDrive },
                { id: 'cast', label: 'Cast & Actors', meta: `${project.actors.length} cast`, icon: UserCheck },
                { id: 'crew', label: 'Crew & Depts', meta: `${project.crew.length} crew`, icon: Users },
              ],
            },
            {
              stage: 'Shoot',
              gradient: 'linear-gradient(135deg, #10b981 0%, #0ea5a4 100%)',
              accent: '#10b981',
              tools: [
                { id: 'schedule', label: 'Call Sheets', meta: `${project.shootDays.length} days`, icon: FileCheck2 },
                { id: 'locations', label: 'Locations & Permits', meta: `${project.locations.length} sites`, icon: MapPin },
                { id: 'budget', label: 'Live Budget', meta: formatMoney(analytics.budget.grandTotalEst, project.meta.currency), icon: DollarSign },
                { id: 'vault', label: 'Tasks & Vault', meta: `${project.tasks.filter((t) => t.status !== 'done').length} open`, icon: HardDrive },
                { id: 'sides', label: 'Daily Sides', meta: `${project.scenes.length} sc`, icon: Clapperboard },
              ],
            },
          ].map((row) => ({
            ...row,
            tools: row.tools.filter((tool) => canSeePage(tool.id as NavPage)),
          })).filter((row) => row.tools.length > 0).map((row) => (
            <div
              key={row.stage}
              className="flex flex-col md:flex-row rounded-2xl overflow-hidden border border-[var(--border-subtle)] apple-glass"
              style={{ boxShadow: 'var(--card-shadow)' }}
            >
              {/* Colored Stage Spine */}
              <div
                className="md:w-32 shrink-0 px-4 py-3 flex md:flex-col items-center justify-between md:justify-center gap-1.5 text-white font-display text-sm tracking-wide"
                style={{ background: row.gradient }}
              >
                <span>{row.stage}</span>
                <span className="text-[10px] font-mono-ui opacity-80">{row.tools.length} tools</span>
              </div>

              {/* Tool Tiles */}
              <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2 p-2.5">
                {row.tools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={`${row.stage}_${tool.label}`}
                      onClick={() => setActivePage(tool.id as any)}
                      className="group flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border border-transparent hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/80 transition-all cursor-pointer sym-bounce-hover"
                    >
                      <div
                        className="w-9 h-9 rounded-[11px] flex items-center justify-center transition-transform duration-200 group-hover:scale-110"
                        style={{
                          backgroundColor: `${row.accent}20`,
                          color: row.accent,
                        }}
                      >
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                      <span className="text-xs font-semibold text-[var(--ink-primary)] text-center leading-tight">
                        {tool.label}
                      </span>
                      <span className="font-mono-ui text-[9.5px] text-[var(--ink-muted)]">
                        {tool.meta}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
      </>
      )}

      {/* Main Split Grid (own clean tab!) */}
      {deskTab === 'insights' && (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left 2 Columns: Mini Tension Curve + Scene Quick Jump + Studio Map */}
        <div className="lg:col-span-2 space-y-5">
          {/* Tension & Emotional Arc Preview */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-2xl text-[var(--ink-primary)]">
                  Dramatic Tension Pulse
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Live curve calculated across {analytics.totalScenes} screenplay scenes — click any node to jump into editor
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setActivePage('analytics')}>
                Full Analytics <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
            {analytics.pacingCurve.length > 0 ? (
              <div className="w-full overflow-x-auto">
                <svg viewBox="0 0 640 160" className="w-full h-40 overflow-visible">
                  <defs>
                    <linearGradient id="tensionStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="var(--accent-amber)" />
                      <stop offset="50%" stopColor="var(--accent-primary)" />
                      <stop offset="100%" stopColor="var(--accent-rose)" />
                    </linearGradient>
                    <linearGradient id="tensionFill" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  {[2, 4, 6, 8, 10].map((v) => {
                    const y = 136 - (v / 10) * 116;
                    return (
                      <g key={v}>
                        <line x1="28" x2="620" y1={y} y2={y} stroke="var(--border-subtle)" strokeDasharray="3 4" />
                        <text x="6" y={y + 3} fontSize="9" fill="var(--ink-muted)" fontFamily="JetBrains Mono">
                          {v}
                        </text>
                      </g>
                    );
                  })}
                  {(() => {
                    const pts = analytics.pacingCurve.map((p, i) => {
                      const x =
                        analytics.pacingCurve.length === 1
                          ? 320
                          : 40 + (i / (analytics.pacingCurve.length - 1)) * 570;
                      const y = 136 - (p.tension / 10) * 116;
                      return { ...p, x, y };
                    });
                    const dLine = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                    const dArea = `${dLine} L ${pts[pts.length - 1].x} 136 L ${pts[0].x} 136 Z`;
                    return (
                      <>
                        <path d={dArea} fill="url(#tensionFill)" />
                        <path d={dLine} fill="none" stroke="url(#tensionStroke)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 8px var(--accent-primary-soft))' }} />
                        {pts.map((p) => (
                          <g
                            key={p.sceneId}
                            className="cursor-pointer group"
                            onClick={() => {
                              setSelectedSceneId(p.sceneId);
                              setActivePage('screenplay');
                            }}
                          >
                            <circle cx={p.x} cy={p.y} r="6.5" fill="var(--bg-surface-solid)" stroke="var(--accent-primary)" strokeWidth="2.5" className="transition-all duration-150 hover:r-[8]" />
                            <text x={p.x} y="153" textAnchor="middle" fontSize="9.5" fill="var(--ink-secondary)" fontFamily="JetBrains Mono">
                              S{p.number}
                            </text>
                            <title>{`Scene ${p.number}: ${p.title} (Tension ${p.tension}/10)`}</title>
                          </g>
                        ))}
                      </>
                    );
                  })()}
                </svg>
              </div>
            ) : (
              <div className="text-xs text-[var(--ink-muted)] py-8 text-center">Add scenes to visualize pacing curve.</div>
            )}
          </Card>

          {/* Studio Launchpad Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {[
              { id: 'story', title: 'Story & Prose', desc: 'Logline, treatment, long-form chapters & beats', count: `${project.documents.length} docs`, icon: BookOpen, color: '#f04e37', color2: '#ff9500' },
              { id: 'characters', title: 'Characters', desc: 'Deep dossiers, psychology & relationship map', count: `${project.characters.length} cast`, icon: Users, color: '#0ea5a4', color2: '#22d3ee' },
              { id: 'arcs', title: 'Character Arcs', desc: 'Multi-character emotional & truth curves', count: `${project.characters.reduce((s, c) => s + c.arc.points.length, 0)} pts`, icon: Activity, color: '#7c3aed', color2: '#c084fc' },
              { id: 'props', title: 'Props & Assets', desc: 'Inventory, status, check-in/out & continuity', count: `${project.props.length} items`, icon: Package, color: '#f59e0b', color2: '#fbbf24' },
              { id: 'cast', title: 'Cast & Crew', desc: 'Actors, conflicts, departments & rates', count: `${project.actors.length + project.crew.length} people`, icon: UserCheck, color: '#10b981', color2: '#34d399' },
              { id: 'schedule', title: 'Stripboard & Calls', desc: 'Drag scenes by day & print call sheets', count: `${project.shootDays.length} days`, icon: CalendarDays, color: '#e11d74', color2: '#fb7185' },
            ].filter((tile) => canSeePage(tile.id as NavPage)).map((tile) => {
              const Icon = tile.icon;
              return (
                <Card
                  key={tile.id}
                  onClick={() => setActivePage(tile.id as any)}
                  className="p-4 flex flex-col gap-2.5 group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="w-10 h-10 rounded-[12px] flex items-center justify-center text-white shadow-md transition-transform duration-200 group-hover:scale-110 sym-bounce"
                      style={{
                        background: `linear-gradient(135deg, ${tile.color}, ${tile.color2})`,
                        boxShadow: `0 6px 18px -6px ${tile.color}88`,
                      }}
                    >
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                    <span className="font-mono-ui text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                      {tile.count}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[13.5px] text-[var(--ink-primary)]">
                      {tile.title}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--ink-muted)] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[var(--accent-primary)]" />
                  </div>
                  <div className="text-[11.5px] text-[var(--ink-muted)] leading-snug">
                    {tile.desc}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Right Column: Live Alerts + Recent Activity */}
        <div className="space-y-5">
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl flex items-center gap-2 text-[var(--ink-primary)]">
                <AlertTriangle className="w-4 h-4 text-[var(--accent-amber)]" />
                Live Radar
              </h3>
              <Badge tone={urgentWarnings.length > 0 ? 'amber' : 'sage'}>
                {urgentWarnings.length > 0 ? `${urgentWarnings.length} alerts` : 'All clear'}
              </Badge>
            </div>
            {urgentWarnings.length === 0 ? (
              <p className="text-xs text-[var(--ink-secondary)]">
                No critical scheduling, permit, or hero prop alerts detected.
              </p>
            ) : (
              <div className="space-y-2">
                {urgentWarnings.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => setActivePage(w.targetPage as any)}
                    className="w-full text-left p-2.5 rounded-lg border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer bg-[var(--bg-elevated)]"
                  >
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <Badge tone={w.severity === 'critical' ? 'danger' : 'amber'}>
                        {w.severity}
                      </Badge>
                      <span className="font-mono-ui text-[9px] uppercase text-[var(--ink-muted)]">
                        {w.area}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--ink-primary)] leading-snug mt-1">
                      {w.message}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="font-display text-2xl flex items-center gap-2 text-[var(--ink-primary)]">
              <Sparkles className="w-4 h-4 text-[var(--accent-teal)]" />
              Recent Activity
            </h3>
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {project.activity.slice(0, 8).map((ac) => (
                <div
                  key={ac.id}
                  onClick={() => {
                    if (ac.kind !== 'system') navigateToEntity(ac.kind, ac.targetId);
                  }}
                  className={`flex items-start gap-2.5 text-xs ${ac.kind !== 'system' ? 'cursor-pointer hover:text-[var(--accent-primary)]' : ''}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-teal)] mt-1.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[var(--ink-primary)] leading-snug">{ac.label}</div>
                    <div className="font-mono-ui text-[9px] text-[var(--ink-muted)]">
                      {formatTimeAgo(ac.timestamp)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
      )}
    </div>
  );
}
