import { useMemo, useState } from 'react';
import {
  Bookmark,
  Download,
  ExternalLink,
  Filter,
  Network,
  Search,
  Trash2,
} from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { EntityKind } from '../../types/cinecore';
import { getSceneCharactersDerived, getScenePropsDerived } from '../../utils/analytics';
import { exportToCsv } from '../../utils/storage';
import { Badge, Button, Card, Input, PageHeader, Select } from '../common/ui';

interface GraphNode {
  id: string;
  rawId: string;
  kind: EntityKind;
  label: string;
  sub: string;
  color: string;
  x: number;
  y: number;
  r: number;
}

interface GraphEdge {
  from: string;
  to: string;
  color: string;
}

const LAYER_COLORS: Record<string, string> = {
  scene: '#c84b31',
  character: '#1e656d',
  prop: '#6b4e96',
  location: '#c98512',
  actor: '#2f7454',
};

export function NexusGraphView() {
  const project = useActiveProject();
  const { navigateToEntity, addSavedFilter, deleteSavedFilter, showToast } = useCineCoreStore();

  const [tab, setTab] = useState<'graph' | 'explorer'>('graph');
  const [visibleLayers, setVisibleLayers] = useState<Record<string, boolean>>({
    scene: true,
    character: true,
    prop: true,
    location: true,
    actor: false,
  });
  const [actFilter, setActFilter] = useState<string>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  // Explorer state
  const [scope, setScope] = useState<EntityKind | 'all'>('all');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [intExtFilter, setIntExtFilter] = useState('all');
  const [todFilter, setTodFilter] = useState('all');
  const [presetName, setPresetName] = useState('');

  // Build dynamic concentric SVG knowledge graph
  const graph = useMemo(() => {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const cx = 520;
    const cy = 330;

    const scenes = project.scenes.filter((s) => actFilter === 'all' || String(s.act) === actFilter);
    const addRing = (items: Array<{ rawId: string; label: string; sub: string; color?: string }>, kind: EntityKind, rx: number, ry: number, r: number, phase = 0) => {
      if (!visibleLayers[kind]) return;
      items.forEach((it, i) => {
        const angle = (i / Math.max(items.length, 1)) * Math.PI * 2 - Math.PI / 2 + phase;
        nodes.push({
          id: `${kind}:${it.rawId}`,
          rawId: it.rawId,
          kind,
          label: it.label,
          sub: it.sub,
          color: it.color || LAYER_COLORS[kind] || '#666',
          x: cx + Math.cos(angle) * rx,
          y: cy + Math.sin(angle) * ry,
          r,
        });
      });
    };

    addRing(
      project.characters.map((c) => ({ rawId: c.id, label: c.name, sub: `${c.roleTier} character`, color: c.color })),
      'character',
      118,
      86,
      19,
      0
    );
    addRing(
      scenes.map((s) => ({ rawId: s.id, label: `SC ${s.number}`, sub: `${s.title} (Act ${s.act})`, color: s.color })),
      'scene',
      235,
      165,
      16,
      0.18
    );
    addRing(
      project.locations.map((l) => ({ rawId: l.id, label: l.scriptName.slice(0, 14), sub: l.name, color: '#c98512' })),
      'location',
      340,
      232,
      15,
      0.42
    );
    addRing(
      project.props.map((p) => ({ rawId: p.id, label: p.name.length > 13 ? p.name.slice(0, 12) + '…' : p.name, sub: `${p.category} · ${p.status}`, color: '#6b4e96' })),
      'prop',
      452,
      284,
      10,
      0.12
    );
    addRing(
      project.actors.map((a) => ({ rawId: a.id, label: a.name.split(' ')[0], sub: `Actor · ${a.status}`, color: '#2f7454' })),
      'actor',
      58,
      44,
      11,
      0
    );

    const nodeSet = new Set(nodes.map((n) => n.id));
    const pushEdge = (from: string, to: string, color: string) => {
      if (nodeSet.has(from) && nodeSet.has(to)) edges.push({ from, to, color });
    };

    for (const sc of scenes) {
      const sNode = `scene:${sc.id}`;
      for (const cid of getSceneCharactersDerived(sc, project)) {
        pushEdge(sNode, `character:${cid}`, '#1e656d');
      }
      if (sc.locationId) {
        pushEdge(sNode, `location:${sc.locationId}`, '#c98512');
      }
      for (const pid of getScenePropsDerived(sc, project)) {
        pushEdge(sNode, `prop:${pid}`, '#6b4e96');
      }
    }
    for (const ch of project.characters) {
      if (ch.actorId) pushEdge(`character:${ch.id}`, `actor:${ch.actorId}`, '#2f7454');
      for (const p of project.props) {
        if (p.linkedCharacterIds.includes(ch.id)) pushEdge(`character:${ch.id}`, `prop:${p.id}`, '#6b4e96');
      }
    }

    return { nodes, edges };
  }, [project, visibleLayers, actFilter]);

  const activeNode = graph.nodes.find((n) => n.id === selectedNodeId) || null;
  const neighborIds = useMemo(() => {
    const s = new Set<string>();
    if (!selectedNodeId) return s;
    s.add(selectedNodeId);
    for (const e of graph.edges) {
      if (e.from === selectedNodeId) s.add(e.to);
      if (e.to === selectedNodeId) s.add(e.from);
    }
    return s;
  }, [selectedNodeId, graph.edges]);

  // Universal Data Explorer rows
  const allRows = useMemo(() => {
    const rows: Array<{
      key: string;
      kind: EntityKind;
      id: string;
      title: string;
      meta: string;
      status: string;
      extra: string;
      links: number;
      intExt?: string;
      timeOfDay?: string;
      act?: string;
    }> = [];

    for (const s of project.scenes) {
      const loc = project.locations.find((l) => l.id === s.locationId);
      rows.push({
        key: `scene_${s.id}`,
        kind: 'scene',
        id: s.id,
        title: `Scene ${s.number}: ${s.title}`,
        meta: `${s.intExt} ${loc?.scriptName || s.subLocation} — ${s.timeOfDay}`,
        status: s.status,
        extra: `Act ${s.act} · Tension ${s.tension}/10`,
        links: getSceneCharactersDerived(s, project).length + getScenePropsDerived(s, project).length + (s.locationId ? 1 : 0),
        intExt: s.intExt,
        timeOfDay: s.timeOfDay,
        act: String(s.act),
      });
    }
    for (const c of project.characters) {
      rows.push({
        key: `char_${c.id}`,
        kind: 'character',
        id: c.id,
        title: c.name,
        meta: `${c.roleTier} · ${c.occupation}`,
        status: c.actorId ? 'cast' : 'uncast',
        extra: `${c.arc.type} arc · ${c.arc.points.length} pts`,
        links: c.relationships.length + c.arc.points.length,
      });
    }
    for (const p of project.props) {
      rows.push({
        key: `prop_${p.id}`,
        kind: 'prop',
        id: p.id,
        title: `${p.name} (${p.code})`,
        meta: `${p.category} · ${p.importance}`,
        status: p.status,
        extra: `Qty ${p.quantity} · ${p.ownerDept}`,
        links: p.linkedSceneIds.length + p.linkedCharacterIds.length,
      });
    }
    for (const l of project.locations) {
      rows.push({
        key: `loc_${l.id}`,
        kind: 'location',
        id: l.id,
        title: l.name,
        meta: `${l.type} · ${l.scriptName}`,
        status: l.permitStatus,
        extra: `${l.city} · Risk ${l.riskLevel}`,
        links: project.scenes.filter((s) => s.locationId === l.id).length,
      });
    }
    for (const a of project.actors) {
      rows.push({
        key: `act_${a.id}`,
        kind: 'actor',
        id: a.id,
        title: a.name,
        meta: `${a.agent || 'Direct'} · $${a.dayRate}/day`,
        status: a.status,
        extra: a.locationCity,
        links: a.roleCharacterIds.length,
      });
    }
    for (const cr of project.crew) {
      rows.push({
        key: `crew_${cr.id}`,
        kind: 'crew',
        id: cr.id,
        title: cr.name,
        meta: `${cr.role} · ${cr.department}`,
        status: cr.status,
        extra: `$${cr.dayRate}/day`,
        links: cr.assignedSceneIds.length,
      });
    }
    for (const sh of project.shots) {
      rows.push({
        key: `shot_${sh.id}`,
        kind: 'shot',
        id: sh.id,
        title: `Shot ${sh.shotNumber} — ${sh.type}`,
        meta: `${sh.angle} · ${sh.movement} · ${sh.lensMm}`,
        status: sh.status,
        extra: `${sh.durationSec}s est.`,
        links: sh.characterIds.length + sh.propIds.length,
      });
    }
    for (const d of project.documents) {
      rows.push({
        key: `doc_${d.id}`,
        kind: 'doc',
        id: d.id,
        title: d.title,
        meta: `${d.category} · ${d.tags.join(', ')}`,
        status: d.favorite ? 'pinned' : 'draft',
        extra: `${d.content.length} chars`,
        links: d.linkedEntityRefs.length,
      });
    }
    for (const t of project.tasks) {
      rows.push({
        key: `task_${t.id}`,
        kind: 'task',
        id: t.id,
        title: t.title,
        meta: `${t.department} · ${t.assigneeName}`,
        status: t.status,
        extra: `Priority: ${t.priority}`,
        links: t.linkedRef ? 1 : 0,
      });
    }
    return rows;
  }, [project]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRows.filter((r) => {
      if (scope !== 'all' && r.kind !== scope) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (intExtFilter !== 'all' && r.kind === 'scene' && r.intExt !== intExtFilter) return false;
      if (todFilter !== 'all' && r.kind === 'scene' && r.timeOfDay !== todFilter) return false;
      if (!q) return true;
      return `${r.title} ${r.meta} ${r.status} ${r.extra} ${r.kind}`.toLowerCase().includes(q);
    });
  }, [allRows, scope, statusFilter, intExtFilter, todFilter, query]);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Connected Intelligence"
        title="Nexus Graph & Universal Filter"
        subtitle="Explore the live bidirectional web linking every scene, character, prop, location, and actor — or slice, filter, save presets, and export every single data record."
        actions={
          <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-1">
            <button
              onClick={() => setTab('graph')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'graph' ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'
              }`}
            >
              Knowledge Graph
            </button>
            <button
              onClick={() => setTab('explorer')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'explorer' ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'
              }`}
            >
              Universal Filter ({allRows.length})
            </button>
          </div>
        }
      />

      {tab === 'graph' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-9 p-4 flex flex-col gap-3">
            {/* Layer toggles */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex flex-wrap items-center gap-1.5">
                {Object.entries(LAYER_COLORS).map(([layer, hex]) => {
                  const on = visibleLayers[layer];
                  return (
                    <button
                      key={layer}
                      onClick={() => setVisibleLayers((v) => ({ ...v, [layer]: !v[layer] }))}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-all ${
                        on ? 'text-white border-transparent' : 'bg-[var(--bg-elevated)] text-[var(--ink-muted)] border-[var(--border-subtle)]'
                      }`}
                      style={on ? { backgroundColor: hex } : undefined}
                    >
                      {layer.toUpperCase()}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <Select className="text-xs py-1" value={actFilter} onChange={(e) => setActFilter(e.target.value)}>
                  <option value="all">All Acts</option>
                  <option value="1">Act 1</option>
                  <option value="2">Act 2</option>
                  <option value="3">Act 3</option>
                </Select>
                <div className="flex items-center gap-1 text-xs font-mono-ui">
                  <button onClick={() => setZoom((z) => Math.max(0.7, z - 0.15))} className="px-2 py-1 rounded bg-[var(--bg-subtle)] cursor-pointer">-</button>
                  <span className="w-10 text-center">{Math.round(zoom * 100)}%</span>
                  <button onClick={() => setZoom((z) => Math.min(1.6, z + 0.15))} className="px-2 py-1 rounded bg-[var(--bg-subtle)] cursor-pointer">+</button>
                </div>
              </div>
            </div>

            {/* Interactive SVG Web */}
            <div className="overflow-auto rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center min-h-[480px]">
              <svg
                viewBox="0 0 1040 660"
                className="w-full h-[540px] transition-transform duration-200"
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
                onClick={() => setSelectedNodeId(null)}
              >
                {/* Guide orbits */}
                {[
                  [118, 86],
                  [235, 165],
                  [340, 232],
                  [452, 284],
                ].map(([rx, ry], idx) => (
                  <ellipse
                    key={idx}
                    cx="520"
                    cy="330"
                    rx={rx}
                    ry={ry}
                    fill="none"
                    stroke="var(--border-subtle)"
                    strokeDasharray="4 6"
                    opacity="0.6"
                  />
                ))}

                {/* Dynamic edges */}
                {graph.edges.map((e, i) => {
                  const a = graph.nodes.find((n) => n.id === e.from);
                  const b = graph.nodes.find((n) => n.id === e.to);
                  if (!a || !b) return null;
                  const hi = selectedNodeId && (e.from === selectedNodeId || e.to === selectedNodeId);
                  const dim = selectedNodeId && !hi;
                  return (
                    <line
                      key={i}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={e.color}
                      strokeWidth={hi ? 2.4 : 1}
                      strokeOpacity={dim ? 0.08 : hi ? 0.85 : 0.28}
                    />
                  );
                })}

                {/* Nodes */}
                {graph.nodes.map((n) => {
                  const dim = selectedNodeId && !neighborIds.has(n.id);
                  const selected = selectedNodeId === n.id;
                  return (
                    <g
                      key={n.id}
                      className="cursor-pointer transition-opacity"
                      opacity={dim ? 0.22 : 1}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSelectedNodeId(n.id);
                      }}
                    >
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={selected ? n.r + 4 : n.r}
                        fill={n.color}
                        stroke={selected ? 'var(--ink-primary)' : 'var(--bg-surface)'}
                        strokeWidth={selected ? 3 : 2}
                      />
                      <text
                        x={n.x}
                        y={n.y + n.r + 12}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="600"
                        fill="var(--ink-primary)"
                        fontFamily="Plus Jakarta Sans"
                      >
                        {n.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </Card>

          {/* Right Graph Inspector */}
          <Card className="lg:col-span-3 p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2 font-display text-2xl text-[var(--ink-primary)]">
              <Network className="w-5 h-5 text-[var(--accent-primary)]" />
              Node Detail
            </div>
            {activeNode ? (
              <>
                <div className="space-y-1.5">
                  <Badge color={activeNode.color}>{activeNode.kind.toUpperCase()}</Badge>
                  <div className="font-display text-3xl text-[var(--ink-primary)] leading-tight">
                    {activeNode.label}
                  </div>
                  <div className="text-xs text-[var(--ink-secondary)]">{activeNode.sub}</div>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => navigateToEntity(activeNode.kind, activeNode.rawId)}
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open Full Record
                </Button>
                <div className="pt-3 border-t border-[var(--border-subtle)] space-y-1.5 flex-1 overflow-y-auto max-h-80">
                  <div className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Connected Links ({neighborIds.size - 1})
                  </div>
                  {graph.nodes
                    .filter((n) => n.id !== activeNode.id && neighborIds.has(n.id))
                    .map((n) => (
                      <button
                        key={n.id}
                        onClick={() => setSelectedNodeId(n.id)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-semibold truncate">{n.label}</span>
                        <Badge color={n.color}>{n.kind}</Badge>
                      </button>
                    ))}
                </div>
              </>
            ) : (
              <div className="text-xs text-[var(--ink-muted)] leading-relaxed">
                Click any node on the graph to highlight all of its live screenplay and production connections across the entire film.
                <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] space-y-1.5 font-mono-ui text-[10px]">
                  <div>{graph.nodes.length} active nodes</div>
                  <div>{graph.edges.length} dynamic edges</div>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'explorer' && (
        <div className="space-y-4">
          {/* Saved Presets */}
          {project.savedFilters.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-ui text-[10px] uppercase text-[var(--ink-muted)] flex items-center gap-1">
                <Bookmark className="w-3 h-3" /> Saved Presets:
              </span>
              {project.savedFilters.map((f) => (
                <div key={f.id} className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs">
                  <button
                    onClick={() => {
                      setScope(f.scope);
                      setQuery(f.query || '');
                      setIntExtFilter(f.intExt || 'all');
                      setTodFilter(f.timeOfDay || 'all');
                    }}
                    className="font-medium hover:text-[var(--accent-primary)] cursor-pointer"
                  >
                    {f.name}
                  </button>
                  <button
                    onClick={() => deleteSavedFilter(f.id)}
                    className="text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Filter Bar */}
          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Query anything across all tables…"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>
              <Select value={scope} onChange={(e) => setScope(e.target.value as any)} className="text-xs">
                <option value="all">All Entity Types</option>
                {(['scene', 'character', 'prop', 'location', 'actor', 'crew', 'shot', 'doc', 'task'] as EntityKind[]).map((k) => (
                  <option key={k} value={k}>{k.toUpperCase()}</option>
                ))}
              </Select>
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs">
                <option value="all">All Statuses</option>
                {['draft', 'revised', 'locked', 'acquired', 'sourcing', 'on_set', 'approved', 'pending', 'confirmed', 'offer', 'planned', 'todo', 'in_progress', 'done'].map((st) => (
                  <option key={st} value={st}>{st.toUpperCase()}</option>
                ))}
              </Select>
              {(scope === 'all' || scope === 'scene') && (
                <>
                  <Select value={intExtFilter} onChange={(e) => setIntExtFilter(e.target.value)} className="text-xs">
                    <option value="all">INT/EXT</option>
                    <option value="INT.">INT.</option>
                    <option value="EXT.">EXT.</option>
                    <option value="INT./EXT.">INT./EXT.</option>
                  </Select>
                  <Select value={todFilter} onChange={(e) => setTodFilter(e.target.value)} className="text-xs">
                    <option value="all">Any Time</option>
                    <option value="DAY">DAY</option>
                    <option value="NIGHT">NIGHT</option>
                    <option value="DAWN">DAWN</option>
                    <option value="EVENING">EVENING</option>
                    <option value="MORNING">MORNING</option>
                  </Select>
                </>
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  exportToCsv(
                    'cinecore_universal_export.csv',
                    ['Type', 'Title', 'Details', 'Status', 'Extra', 'Links'],
                    filteredRows.map((r) => [r.kind, r.title, r.meta, r.status, r.extra, r.links])
                  );
                  showToast(`Exported ${filteredRows.length} rows to CSV`, 'success');
                }}
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
              <span className="text-[var(--ink-muted)] flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5" /> Showing <strong>{filteredRows.length}</strong> of {allRows.length} records
              </span>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!presetName.trim()) return;
                  addSavedFilter({
                    name: presetName.trim(),
                    scope,
                    query,
                    intExt: intExtFilter !== 'all' ? intExtFilter : undefined,
                    timeOfDay: todFilter !== 'all' ? todFilter : undefined,
                  });
                  setPresetName('');
                  showToast('Saved filter preset', 'success');
                }}
                className="flex items-center gap-1.5"
              >
                <Input
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset name…"
                  className="py-1 text-xs w-36"
                />
                <Button type="submit" size="sm" variant="ghost">
                  <Bookmark className="w-3 h-3" /> Save
                </Button>
              </form>
            </div>
          </Card>

          {/* Results Table */}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[var(--bg-subtle)] font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  <tr>
                    <th className="py-2.5 px-4">Type</th>
                    <th className="py-2.5 px-4">Record</th>
                    <th className="py-2.5 px-4">Details</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Info</th>
                    <th className="py-2.5 px-4 text-right">Links</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredRows.map((row) => (
                    <tr
                      key={row.key}
                      onClick={() => navigateToEntity(row.kind, row.id)}
                      className="hover:bg-[var(--bg-subtle)]/50 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 px-4">
                        <Badge color={LAYER_COLORS[row.kind] || '#666'}>{row.kind}</Badge>
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-[var(--ink-primary)]">{row.title}</td>
                      <td className="py-2.5 px-4 text-[var(--ink-secondary)]">{row.meta}</td>
                      <td className="py-2.5 px-4">
                        <Badge tone="neutral">{row.status}</Badge>
                      </td>
                      <td className="py-2.5 px-4 font-mono-ui text-[10.5px] text-[var(--ink-muted)]">{row.extra}</td>
                      <td className="py-2.5 px-4 text-right font-mono-ui font-bold text-[var(--accent-teal)]">
                        {row.links}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
