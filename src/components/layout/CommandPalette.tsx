import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarDays,
  Camera,
  Clapperboard,
  DollarSign,
  Film,
  HardDrive,
  Layers,
  MapPin,
  Mic,
  Network,
  Package,
  Plus,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { EntityKind, NavPage } from '../../types/cinecore';

interface ResultItem {
  id: string;
  label: string;
  sub: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActivePage,
    navigateToEntity,
    addScene,
    addCharacter,
    addProp,
    addLocation,
    setDictationOpen,
  } = useCineCoreStore();
  const project = useActiveProject();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  const items = useMemo<ResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: ResultItem[] = [];

    const close = (fn: () => void) => () => {
      setCommandPaletteOpen(false);
      setQuery('');
      setActiveIndex(0);
      fn();
    };

    const actions: Array<{ label: string; sub: string; icon: React.ComponentType<{ className?: string }>; fn: () => void }> = [
      { label: 'All Projects / Create New', sub: 'Open Projects Hub launcher', icon: Film, fn: () => setActivePage('projects') },
      { label: 'New Normal Doc (Rich Text)', sub: 'Open Google Docs-style writer', icon: BookOpen, fn: () => setActivePage('writer') },
      { label: 'New Scene', sub: 'Add a scene to the screenplay', icon: Plus, fn: () => { addScene(); setActivePage('screenplay'); } },
      { label: 'New Character', sub: 'Create character dossier & arc', icon: Users, fn: () => { addCharacter(); setActivePage('characters'); } },
      { label: 'New Prop / Asset', sub: 'Add item to property inventory', icon: Package, fn: () => { addProp(); setActivePage('props'); } },
      { label: 'New Location', sub: 'Add scouting location record', icon: MapPin, fn: () => { addLocation(); setActivePage('locations'); } },
      { label: 'Toggle Voice Dictation', sub: 'Live voice-to-script studio', icon: Mic, fn: () => { setActivePage('screenplay'); setDictationOpen(true); } },
    ];
    for (const a of actions) {
      list.push({ id: `act_${a.label}`, label: a.label, sub: a.sub, group: 'Quick Actions', icon: a.icon, onSelect: close(a.fn) });
    }

    const pages: Array<{ id: NavPage; label: string; icon: React.ComponentType<{ className?: string }> }> = [
      { id: 'projects', label: 'Projects Hub (Select / Create)', icon: Film },
      { id: 'writer', label: 'Writer Hub (Normal Docs & Modes)', icon: BookOpen },
      { id: 'desk', label: 'Pipeline Hub Overview', icon: Film },
      { id: 'screenplay', label: 'Screenplays Editor', icon: Clapperboard },
      { id: 'av_scripts', label: 'AV Scripts (2-Column)', icon: Film },
      { id: 'story', label: 'Docs, Story & Prose', icon: BookOpen },
      { id: 'flow', label: 'Story Flow (Highs, Lows & Wave)', icon: Activity },
      { id: 'links', label: 'Dynamic Links Board (Love, Acts, Scenes)', icon: Network },
      { id: 'ai', label: 'AI Studio', icon: Clapperboard },
      { id: 'characters', label: 'Character Descriptions', icon: Users },
      { id: 'arcs', label: 'Character Arcs', icon: Activity },
      { id: 'nexus', label: 'Nexus Knowledge Graph & Filter', icon: Network },
      { id: 'analytics', label: 'Script & Production Analytics', icon: BarChart3 },
      { id: 'breakdown', label: 'Script Breakdowns', icon: Layers },
      { id: 'reports', label: 'Reports & Day Out of Days (DOOD)', icon: Layers },
      { id: 'sides', label: 'Printable Actor Sides', icon: Clapperboard },
      { id: 'props', label: 'Elements, Props & Assets', icon: Package },
      { id: 'locations', label: 'Locations & Permits', icon: MapPin },
      { id: 'cast', label: 'Cast & Actors', icon: UserCheck },
      { id: 'crew', label: 'Crew & Departments', icon: Briefcase },
      { id: 'shots', label: 'Shot Lists', icon: Camera },
      { id: 'storyboards', label: 'Storyboards (Canvas Sketch & Upload)', icon: Camera },
      { id: 'lookbooks', label: 'Lookbooks & Moodboards', icon: BookOpen },
      { id: 'contacts', label: 'Project Contacts Directory', icon: Users },
      { id: 'portfolio', label: 'Artist Portfolio (Photos, Reels, Songs & Mimicry)', icon: UserCheck },
      { id: 'opportunities', label: 'Opportunities & Casting Board', icon: Briefcase },
      { id: 'calendars', label: 'Production Calendars', icon: CalendarDays },
      { id: 'media', label: 'Media Library', icon: HardDrive },
      { id: 'schedule', label: 'Stripboards & Call Sheets', icon: CalendarDays },
      { id: 'budget', label: 'Live Production Budget', icon: DollarSign },
      { id: 'vault', label: 'Tasks, Continuity & Vault', icon: HardDrive },
      { id: 'access', label: 'Access Control & Join Codes', icon: UserCheck },
      { id: 'settings', label: 'Settings (Currency, Language, Profile)', icon: Clapperboard },
    ];
    for (const pg of pages) {
      list.push({ id: `pg_${pg.id}`, label: pg.label, sub: 'Go to page', group: 'Navigate', icon: pg.icon, onSelect: close(() => setActivePage(pg.id)) });
    }

    const pushEntity = (kind: EntityKind, id: string, label: string, sub: string, group: string, icon: React.ComponentType<{ className?: string }>) => {
      list.push({
        id: `${kind}_${id}`,
        label,
        sub,
        group,
        icon,
        onSelect: close(() => navigateToEntity(kind, id)),
      });
    };

    for (const sc of project.scenes) {
      const dlgMatch = q ? sc.blocks.find((b) => b.text.toLowerCase().includes(q)) : undefined;
      pushEntity(
        'scene',
        sc.id,
        `Scene ${sc.number}: ${sc.title}`,
        dlgMatch && !sc.title.toLowerCase().includes(q)
          ? `"${dlgMatch.text.slice(0, 72)}"`
          : `${sc.intExt} ${sc.subLocation} — ${sc.timeOfDay}`,
        'Scenes',
        Clapperboard
      );
    }
    for (const c of project.characters) {
      pushEntity('character', c.id, c.name, `${c.roleTier} · ${c.occupation || c.archetype}`, 'Characters', Users);
    }
    for (const p of project.props) {
      pushEntity('prop', p.id, `${p.name} (${p.code})`, `${p.category} · ${p.status}`, 'Props & Assets', Package);
    }
    for (const l of project.locations) {
      pushEntity('location', l.id, l.name, `${l.type} · permit ${l.permitStatus}`, 'Locations', MapPin);
    }
    for (const a of project.actors) {
      pushEntity('actor', a.id, a.name, `Actor · ${a.status}`, 'Cast', UserCheck);
    }
    for (const cr of project.crew) {
      pushEntity('crew', cr.id, cr.name, `${cr.role} · ${cr.department}`, 'Crew', Briefcase);
    }
    for (const doc of project.documents) {
      pushEntity('doc', doc.id, doc.title, `${doc.category} document`, 'Story Docs', BookOpen);
    }

    const filtered = !q
      ? list.slice(0, 22)
      : list.filter((it) => `${it.label} ${it.sub} ${it.group}`.toLowerCase().includes(q)).slice(0, 30);

    return filtered;
  }, [query, project, addScene, addCharacter, addProp, addLocation, setActivePage, setDictationOpen, navigateToEntity, setCommandPaletteOpen]);

  const safeActiveIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 no-print"
      style={{ background: 'var(--backdrop)', backdropFilter: 'blur(4px)' }}
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden animate-enter"
        style={{ boxShadow: '0 26px 80px -18px rgba(0,0,0,0.45)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(i + 1, Math.max(0, items.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter' && items[safeActiveIndex]) {
                e.preventDefault();
                items[safeActiveIndex].onSelect();
              }
            }}
            placeholder="Jump anywhere — search scenes, dialogue, characters, props, cast…"
            className="w-full bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <span className="font-mono-ui text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
            ESC
          </span>
        </div>

        <div className="max-h-[400px] overflow-y-auto p-2 space-y-0.5">
          {items.length === 0 ? (
            <div className="text-center py-8 text-xs text-[var(--ink-muted)]">
              No matching records found for “{query}”.
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === safeActiveIndex;
              return (
                <button
                  key={item.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.onSelect}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--accent-primary-soft)] text-[var(--ink-primary)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      selected
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium truncate text-[var(--ink-primary)]">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate">{item.sub}</div>
                  </div>
                  <span className="font-mono-ui text-[9px] uppercase tracking-wider text-[var(--ink-muted)] shrink-0">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
