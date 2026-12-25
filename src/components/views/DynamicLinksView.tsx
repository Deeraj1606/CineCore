import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Link2,
  MousePointer2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { DynamicLink, LinkNodeKind, LinkNodeRef, RelationPreset } from '../../types/cinecore';
import { Badge, Button, Card, Input, Select, Textarea } from '../common/ui';

interface BoardNode {
  key: string;
  kind: LinkNodeKind;
  id: string;
  label: string;
  sub: string;
  color: string;
}

const NODE_COLORS: Record<LinkNodeKind, string> = {
  act: '#0f172a',
  scene: '#f04e37',
  character: '#0ea5a4',
  flow: '#8b5cf6',
  location: '#f59e0b',
  prop: '#6366f1',
};

const RELATION_PRESETS: Array<{
  id: RelationPreset;
  label: string;
  color: string;
  style: DynamicLink['style'];
  thickness: number;
  bidirectional: boolean;
}> = [
  { id: 'love', label: 'Love', color: '#ef4444', style: 'solid', thickness: 3.5, bidirectional: true },
  { id: 'rivalry', label: 'Rivalry', color: '#f97316', style: 'dashed', thickness: 2.5, bidirectional: true },
  { id: 'family', label: 'Family', color: '#10b981', style: 'solid', thickness: 2.5, bidirectional: true },
  { id: 'alliance', label: 'Alliance', color: '#3b82f6', style: 'solid', thickness: 2.2, bidirectional: true },
  { id: 'conflict', label: 'Conflict', color: '#e11d48', style: 'dashed', thickness: 2.5, bidirectional: true },
  { id: 'betrayal', label: 'Betrayal', color: '#8b5cf6', style: 'dotted', thickness: 2.5, bidirectional: false },
  { id: 'secret', label: 'Secret', color: '#f59e0b', style: 'dashed', thickness: 2, bidirectional: false },
  { id: 'story_link', label: 'Story Link', color: '#0ea5a4', style: 'solid', thickness: 2, bidirectional: false },
  { id: 'custom', label: 'Custom', color: '#ec4899', style: 'solid', thickness: 2.5, bidirectional: false },
];

const QUICK_COLORS = ['#ef4444', '#f97316', '#f59e0b', '#10b981', '#0ea5a4', '#3b82f6', '#8b5cf6', '#ec4899', '#e11d48', '#64748b'];

function nodeKey(ref: LinkNodeRef): string {
  return `${ref.kind}:${ref.id}`;
}

export function DynamicLinksView() {
  const project = useActiveProject();
  const {
    addDynamicLink,
    updateDynamicLink,
    deleteDynamicLink,
    setDynamicLinkPosition,
    setDynamicLinkPositionsBatch,
    autoMapDynamicLinks,
    navigateToEntity,
    setActivePage,
    showToast,
  } = useCineCoreStore();

  const [layers, setLayers] = useState<Record<LinkNodeKind, boolean>>({
    act: true,
    scene: true,
    character: true,
    flow: true,
    location: false,
    prop: false,
  });
  const [presetFilter, setPresetFilter] = useState<string>('all');
  const [connectMode, setConnectMode] = useState(false);
  const [connectFrom, setConnectFrom] = useState<LinkNodeRef | null>(null);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [selectedNodeKey, setSelectedNodeKey] = useState<string | null>(null);

  // Quick Link Builder state
  const [formFrom, setFormFrom] = useState('');
  const [formTo, setFormTo] = useState('');
  const [formPreset, setFormPreset] = useState<RelationPreset>('love');
  const [formLabel, setFormLabel] = useState('Love');
  const [formColor, setFormColor] = useState('#ef4444');
  const [formStyle, setFormStyle] = useState<DynamicLink['style']>('solid');
  const [formThickness, setFormThickness] = useState(3.5);
  const [formDirected, setFormDirected] = useState(false);
  const [formNote, setFormNote] = useState('');

  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ key: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const BOARD_W = 1120;
  const BOARD_H = 680;

  // Build unified node catalog across Acts, Scenes, Characters, Story Flow, Locations, Props
  const allNodes = useMemo<BoardNode[]>(() => {
    const list: BoardNode[] = [];
    const actsSet = new Set<number>([1, 2, 3]);
    for (const sc of project.scenes) actsSet.add(sc.act);
    for (const act of Array.from(actsSet).sort((a, b) => a - b)) {
      list.push({
        key: `act:${act}`,
        kind: 'act',
        id: String(act),
        label: `ACT ${act}`,
        sub: project.actTitles?.[act as 1 | 2 | 3 | 4 | 5] || (act === 1 ? 'Setup' : act === 2 ? 'Confrontation' : act === 3 ? 'Resolution' : `Act ${act}`),
        color: act === 1 ? '#0ea5a4' : act === 2 ? '#f59e0b' : '#f04e37',
      });
    }
    for (const sc of project.scenes) {
      list.push({
        key: `scene:${sc.id}`,
        kind: 'scene',
        id: sc.id,
        label: `SC ${sc.number}`,
        sub: sc.title,
        color: sc.color || NODE_COLORS.scene,
      });
    }
    for (const ch of project.characters) {
      list.push({
        key: `character:${ch.id}`,
        kind: 'character',
        id: ch.id,
        label: ch.name,
        sub: ch.roleTier,
        color: ch.color || NODE_COLORS.character,
      });
    }
    for (const st of project.storyFlow || []) {
      list.push({
        key: `flow:${st.id}`,
        kind: 'flow',
        id: st.id,
        label: st.label,
        sub: st.change || st.subtitle,
        color: st.color || NODE_COLORS.flow,
      });
    }
    for (const loc of project.locations) {
      list.push({
        key: `location:${loc.id}`,
        kind: 'location',
        id: loc.id,
        label: loc.name,
        sub: loc.scriptName,
        color: loc.color || NODE_COLORS.location,
      });
    }
    for (const pr of project.props) {
      list.push({
        key: `prop:${pr.id}`,
        kind: 'prop',
        id: pr.id,
        label: pr.name,
        sub: pr.category,
        color: NODE_COLORS.prop,
      });
    }
    return list;
  }, [project]);

  const computeLayout = (mode: 'acts' | 'web' | 'timeline'): Record<string, { x: number; y: number }> => {
    const pos: Record<string, { x: number; y: number }> = {};
    const acts = allNodes.filter((n) => n.kind === 'act');
    const scenes = allNodes.filter((n) => n.kind === 'scene');
    const chars = allNodes.filter((n) => n.kind === 'character');
    const flows = allNodes.filter((n) => n.kind === 'flow');
    const locs = allNodes.filter((n) => n.kind === 'location');
    const props = allNodes.filter((n) => n.kind === 'prop');

    if (mode === 'web') {
      const cx = BOARD_W / 2;
      const cy = BOARD_H / 2;
      chars.forEach((n, i) => {
        const a = (i / Math.max(chars.length, 1)) * Math.PI * 2 - Math.PI / 2;
        pos[n.key] = { x: cx + Math.cos(a) * 155, y: cy + Math.sin(a) * 110 };
      });
      acts.forEach((n, i) => {
        const a = (i / Math.max(acts.length, 1)) * Math.PI * 2 - Math.PI / 2;
        pos[n.key] = { x: cx + Math.cos(a) * 285, y: cy + Math.sin(a) * 195 };
      });
      scenes.forEach((n, i) => {
        const a = (i / Math.max(scenes.length, 1)) * Math.PI * 2 - Math.PI / 3;
        pos[n.key] = { x: cx + Math.cos(a) * 415, y: cy + Math.sin(a) * 265 };
      });
      flows.forEach((n, i) => {
        pos[n.key] = { x: 95 + (i / Math.max(flows.length - 1, 1)) * (BOARD_W - 190), y: 54 };
      });
      locs.forEach((n, i) => {
        pos[n.key] = { x: 90, y: 140 + i * 74 };
      });
      props.forEach((n, i) => {
        pos[n.key] = { x: BOARD_W - 90, y: 140 + i * 74 };
      });
      return pos;
    }

    if (mode === 'timeline') {
      acts.forEach((n, i) => {
        pos[n.key] = { x: 180 + (i / Math.max(acts.length - 1, 1)) * (BOARD_W - 360), y: 100 };
      });
      flows.forEach((n, i) => {
        pos[n.key] = { x: 100 + (i / Math.max(flows.length - 1, 1)) * (BOARD_W - 200), y: 220 };
      });
      scenes.forEach((n, i) => {
        pos[n.key] = { x: 95 + (i / Math.max(scenes.length - 1, 1)) * (BOARD_W - 190), y: 375 + (i % 2 === 0 ? 0 : 48) };
      });
      chars.forEach((n, i) => {
        pos[n.key] = { x: 120 + (i / Math.max(chars.length - 1, 1)) * (BOARD_W - 240), y: 540 };
      });
      locs.forEach((n, i) => {
        pos[n.key] = { x: 110 + i * 135, y: 635 };
      });
      props.forEach((n, i) => {
        pos[n.key] = { x: BOARD_W - 110 - i * 125, y: 635 };
      });
      return pos;
    }

    // Default: Acts Columns (Characters on top center, Act 1 / Act 2 / Act 3 columns, Flow along bottom)
    acts.forEach((n, i) => {
      const colX = acts.length <= 1 ? BOARD_W / 2 : 190 + (i / Math.max(acts.length - 1, 1)) * (BOARD_W - 380);
      pos[n.key] = { x: colX, y: 215 };
    });
    chars.forEach((n, i) => {
      const spacing = Math.min(180, (BOARD_W - 220) / Math.max(chars.length, 1));
      const startX = BOARD_W / 2 - ((chars.length - 1) * spacing) / 2;
      pos[n.key] = { x: startX + i * spacing, y: 88 };
    });
    scenes.forEach((n) => {
      const scObj = project.scenes.find((s) => s.id === n.id);
      const actIdx = scObj ? Math.min(Math.max(scObj.act - 1, 0), Math.max(acts.length - 1, 0)) : 0;
      const actX = acts.length <= 1 ? BOARD_W / 2 : 190 + (actIdx / Math.max(acts.length - 1, 1)) * (BOARD_W - 380);
      const sameActScenes = project.scenes.filter((s) => s.act === scObj?.act);
      const row = Math.max(0, sameActScenes.findIndex((s) => s.id === n.id));
      pos[n.key] = {
        x: actX + ((row % 2 === 0 ? -1 : 1) * (sameActScenes.length > 1 ? 66 : 0)),
        y: 300 + Math.floor(row / 2) * 68,
      };
    });
    flows.forEach((n, i) => {
      pos[n.key] = { x: 105 + (i / Math.max(flows.length - 1, 1)) * (BOARD_W - 210), y: 585 };
    });
    locs.forEach((n, i) => {
      pos[n.key] = { x: 78, y: 150 + i * 64 };
    });
    props.forEach((n, i) => {
      pos[n.key] = { x: BOARD_W - 78, y: 150 + i * 64 };
    });
    return pos;
  };

  const defaultPositions = useMemo(() => computeLayout('acts'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allNodes.length, project.scenes.length, project.characters.length, (project.storyFlow || []).length]
  );

  const getPos = (key: string) =>
    project.customLinkPositions?.[key] || defaultPositions[key] || { x: BOARD_W / 2, y: BOARD_H / 2 };

  const visibleNodes = useMemo(
    () => allNodes.filter((n) => layers[n.kind]),
    [allNodes, layers]
  );
  const visibleKeySet = useMemo(() => new Set(visibleNodes.map((n) => n.key)), [visibleNodes]);

  const links = useMemo(() => project.customLinks || [], [project.customLinks]);
  const visibleLinks = useMemo(
    () =>
      links.filter((l) => {
        if (!visibleKeySet.has(nodeKey(l.from)) || !visibleKeySet.has(nodeKey(l.to))) return false;
        if (presetFilter !== 'all' && l.preset !== presetFilter) return false;
        return true;
      }),
    [links, visibleKeySet, presetFilter]
  );

  const selectedLink = links.find((l) => l.id === selectedLinkId) || null;
  const selectedNode = allNodes.find((n) => n.key === selectedNodeKey) || null;

  const applyPresetToForm = (preset: RelationPreset) => {
    const def = RELATION_PRESETS.find((p) => p.id === preset);
    setFormPreset(preset);
    if (def) {
      setFormLabel(def.label);
      setFormColor(def.color);
      setFormStyle(def.style);
      setFormThickness(def.thickness);
      setFormDirected(!def.bidirectional);
    }
  };

  const handleQuickAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    const fk = formFrom || allNodes.find((n) => n.kind === 'character')?.key || allNodes[0]?.key;
    const tk = formTo || allNodes.filter((n) => n.kind === 'character')[1]?.key || allNodes[1]?.key;
    if (!fk || !tk || fk === tk) {
      showToast('Select two different items to link.', 'warn');
      return;
    }
    const [fKind, ...fIdParts] = fk.split(':');
    const [tKind, ...tIdParts] = tk.split(':');
    const id = addDynamicLink({
      from: { kind: fKind as LinkNodeKind, id: fIdParts.join(':') },
      to: { kind: tKind as LinkNodeKind, id: tIdParts.join(':') },
      preset: formPreset,
      label: formLabel || formPreset,
      color: formColor,
      style: formStyle,
      thickness: formThickness,
      directed: formDirected,
      bidirectional: !formDirected,
      note: formNote,
    });
    setSelectedLinkId(id);
    setFormNote('');
    showToast(`Created "${formLabel}" link`, 'success');
  };

  const handleNodeClick = (node: BoardNode) => {
    if (connectMode) {
      if (!connectFrom) {
        setConnectFrom({ kind: node.kind, id: node.id });
        showToast(`Now click the second node to connect to ${node.label}`, 'info');
      } else if (connectFrom.kind === node.kind && connectFrom.id === node.id) {
        setConnectFrom(null);
      } else {
        const id = addDynamicLink({
          from: connectFrom,
          to: { kind: node.kind, id: node.id },
          preset: formPreset,
          label: formLabel || formPreset,
          color: formColor,
          style: formStyle,
          thickness: formThickness,
          directed: formDirected,
          bidirectional: !formDirected,
          note: '',
        });
        setSelectedLinkId(id);
        setConnectFrom(null);
        showToast(`Linked with ${formLabel} (${formColor})`, 'success');
      }
      return;
    }
    setSelectedNodeKey(node.key);
    setSelectedLinkId(null);
  };

  const clientToSvg = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * BOARD_W,
      y: ((clientY - rect.top) / rect.height) * BOARD_H,
    };
  };

  const startDrag = (e: React.PointerEvent, node: BoardNode) => {
    if (connectMode) return;
    e.stopPropagation();
    const pt = clientToSvg(e.clientX, e.clientY);
    const cur = getPos(node.key);
    dragRef.current = { key: node.key, startX: pt.x, startY: pt.y, origX: cur.x, origY: cur.y };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const onDragMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const pt = clientToSvg(e.clientX, e.clientY);
    const nx = Math.max(55, Math.min(BOARD_W - 55, dragRef.current.origX + (pt.x - dragRef.current.startX)));
    const ny = Math.max(40, Math.min(BOARD_H - 40, dragRef.current.origY + (pt.y - dragRef.current.startY)));
    setDynamicLinkPosition(dragRef.current.key, { x: nx, y: ny });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const strokeDash = (style: DynamicLink['style']) =>
    style === 'dashed' ? '8 5' : style === 'dotted' ? '2 5' : undefined;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top Toolbar */}
      <div className="no-print shrink-0 px-4 py-2.5 border-b border-[var(--border-subtle)] apple-glass flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#ef4444]/15 text-[#ef4444] flex items-center justify-center">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-display text-lg leading-none text-[var(--ink-primary)]">Dynamic Links</h1>
              <div className="text-[10px] text-[var(--ink-muted)] mt-0.5">
                {links.length} custom link{links.length === 1 ? '' : 's'} · Drag nodes or connect Acts, Scenes &amp; Characters
              </div>
            </div>
          </div>

          <span className="h-5 w-px bg-[var(--border-subtle)] hidden sm:block" />

          {/* Connect vs Drag Mode */}
          <div className="inline-flex rounded-lg bg-[var(--bg-subtle)] p-0.5">
            <button
              type="button"
              onClick={() => { setConnectMode(false); setConnectFrom(null); }}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                !connectMode ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'
              }`}
            >
              <MousePointer2 className="w-3 h-3" /> Drag
            </button>
            <button
              type="button"
              onClick={() => setConnectMode(true)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                connectMode ? 'bg-[#ef4444] text-white shadow-xs' : 'text-[var(--ink-muted)]'
              }`}
            >
              <Link2 className="w-3 h-3" /> Connect
            </button>
          </div>

          {/* Preset Quick Color Chips while connecting */}
          <div className="hidden xl:flex items-center gap-1">
            {RELATION_PRESETS.slice(0, 5).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPresetToForm(p.id)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border cursor-pointer transition-all ${
                  formPreset === p.id ? 'text-white border-transparent' : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)]'
                }`}
                style={formPreset === p.id ? { backgroundColor: p.color } : undefined}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: formPreset === p.id ? '#fff' : p.color }} />
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => autoMapDynamicLinks()}>
            <Wand2 className="w-3.5 h-3.5" /> Auto-Map Script
          </Button>
          <Select
            aria-label="Apply layout preset"
            defaultValue="acts"
            onChange={(e) => {
              const layout = computeLayout(e.target.value as 'acts' | 'web' | 'timeline');
              setDynamicLinkPositionsBatch(layout);
              showToast('Updated board layout', 'info');
            }}
            className="text-xs py-1 h-8"
          >
            <option value="acts">Layout: Acts Columns</option>
            <option value="web">Layout: Character Web</option>
            <option value="timeline">Layout: Story Timeline</option>
          </Select>
          <Button size="sm" variant="secondary" onClick={() => setActivePage('ai')}>
            <Sparkles className="w-3.5 h-3.5 text-[#06b6d4]" /> AI Suggest Links
          </Button>
        </div>
      </div>

      {/* Main Split: Canvas + Right Inspector / Quick Link Builder */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
        {/* Interactive SVG Canvas */}
        <div className="lg:flex-1 min-w-0 min-h-[380px] h-[52dvh] lg:h-auto shrink-0 lg:shrink flex flex-col p-2.5 sm:p-3 gap-2 overflow-hidden">
          {/* Layer & Relation Filter Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(NODE_COLORS) as LinkNodeKind[]).map((k) => {
                const on = layers[k];
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setLayers((prev) => ({ ...prev, [k]: !prev[k] }))}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono-ui uppercase font-semibold border cursor-pointer ${
                      on ? 'bg-[var(--ink-primary)] text-[var(--ink-inverse)] border-transparent' : 'border-[var(--border-subtle)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {k}
                  </button>
                );
              })}
            </div>
            <Select
              aria-label="Filter lines by relation"
              value={presetFilter}
              onChange={(e) => setPresetFilter(e.target.value)}
              className="text-[11px] py-0.5 h-7"
            >
              <option value="all">All Lines ({links.length})</option>
              {RELATION_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </Select>
          </div>

          <div className="flex-1 min-h-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 relative overflow-hidden">
            {connectMode && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-[#ef4444] text-white text-xs font-semibold shadow-md pointer-events-none">
                {connectFrom
                  ? `Pick destination node for “${formLabel}” line…`
                  : `Connect Mode: click first node to start a “${formLabel}” line`}
              </div>
            )}
            <svg
              ref={svgRef}
              viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
              className={`w-full h-full select-none ${connectMode ? 'cursor-crosshair' : 'cursor-grab'}`}
              onPointerMove={onDragMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onClick={() => { setSelectedLinkId(null); setSelectedNodeKey(null); }}
            >
              <defs>
                {visibleLinks.map((l) => (
                  <marker
                    key={`mk_${l.id}`}
                    id={`arrow_${l.id}`}
                    markerWidth="9"
                    markerHeight="9"
                    refX="8"
                    refY="4.5"
                    orient="auto"
                  >
                    <path d="M 0 0 L 9 4.5 L 0 9 z" fill={l.color} />
                  </marker>
                ))}
              </defs>

              {/* Soft grid dots */}
              <pattern id="dlDots" width="32" height="32" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" fill="var(--border-subtle)" />
              </pattern>
              <rect width={BOARD_W} height={BOARD_H} fill="url(#dlDots)" opacity="0.65" />

              {/* Custom Relationship Lines */}
              {visibleLinks.map((l, idx) => {
                const a = getPos(nodeKey(l.from));
                const b = getPos(nodeKey(l.to));
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const len = Math.hypot(dx, dy) || 1;
                // Gentle arc offset so parallel edges between same nodes remain distinct
                const curveOffset = ((idx % 3) - 1) * 18;
                const cx = mx - (dy / len) * curveOffset;
                const cy = my + (dx / len) * curveOffset;
                const selected = l.id === selectedLinkId;
                const d = `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`;
                return (
                  <g
                    key={l.id}
                    className="cursor-pointer"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setSelectedLinkId(l.id);
                      setSelectedNodeKey(null);
                    }}
                  >
                    <path d={d} fill="none" stroke="transparent" strokeWidth="14" />
                    <path
                      d={d}
                      fill="none"
                      stroke={l.color}
                      strokeWidth={selected ? l.thickness + 2 : l.thickness}
                      strokeDasharray={strokeDash(l.style)}
                      strokeLinecap="round"
                      strokeOpacity={selected ? 1 : 0.85}
                      markerEnd={l.directed ? `url(#arrow_${l.id})` : undefined}
                    />
                    <g transform={`translate(${(a.x + 2 * cx + b.x) / 4}, ${(a.y + 2 * cy + b.y) / 4})`}>
                      <rect
                        x={-(l.label.length * 3.6 + 10)}
                        y="-10"
                        width={l.label.length * 7.2 + 20}
                        height="20"
                        rx="10"
                        fill={l.color}
                        stroke="var(--bg-surface-solid)"
                        strokeWidth="1.5"
                      />
                      <text
                        y="3.5"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="Inter, system-ui, sans-serif"
                      >
                        {l.label}
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* Draggable Nodes */}
              {visibleNodes.map((n) => {
                const pos = getPos(n.key);
                const isFrom = connectFrom && nodeKey(connectFrom) === n.key;
                const isSel = selectedNodeKey === n.key || isFrom;
                const w = n.kind === 'act' ? 104 : n.kind === 'flow' ? 116 : n.kind === 'character' ? 112 : 96;
                const h = n.kind === 'act' ? 46 : 42;
                return (
                  <g
                    key={n.key}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onPointerDown={(e) => startDrag(e, n)}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      handleNodeClick(n);
                    }}
                    className={connectMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}
                  >
                    <rect
                      x={-w / 2}
                      y={-h / 2}
                      width={w}
                      height={h}
                      rx={n.kind === 'character' ? 21 : 11}
                      fill="var(--bg-surface-solid)"
                      stroke={isSel ? '#ef4444' : n.color}
                      strokeWidth={isSel ? 3 : 2}
                    />
                    <rect
                      x={-w / 2 + 4}
                      y={-h / 2 + 4}
                      width={6}
                      height={h - 8}
                      rx={3}
                      fill={n.color}
                    />
                    <text
                      x="3"
                      y="-2"
                      textAnchor="middle"
                      fill="var(--ink-primary)"
                      fontSize="10.5"
                      fontWeight="700"
                      fontFamily="Inter, system-ui, sans-serif"
                    >
                      {n.label.slice(0, 14)}
                    </text>
                    <text
                      x="3"
                      y="11"
                      textAnchor="middle"
                      fill="var(--ink-muted)"
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {n.kind === 'act' ? n.sub.slice(0, 13) : n.sub.slice(0, 14)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right Panel: Create Link / Edit Selected Link / Node Detail */}
        <aside className="no-print w-full lg:w-[320px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-subtle)] apple-glass overflow-y-auto p-4 space-y-4">
          {selectedLink ? (
            <Card className="p-3.5 space-y-3" style={{ borderTopWidth: '4px', borderTopColor: selectedLink.color }}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--ink-primary)]">Edit Link</span>
                <button
                  type="button"
                  onClick={() => setSelectedLinkId(null)}
                  className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <Input
                value={selectedLink.label}
                onChange={(e) => updateDynamicLink(selectedLink.id, { label: e.target.value })}
                aria-label="Link label"
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => updateDynamicLink(selectedLink.id, { color: hex })}
                    className={`w-5.5 h-5.5 rounded-full cursor-pointer ${
                      selectedLink.color === hex ? 'ring-2 ring-[var(--ink-primary)] scale-110' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <input
                  type="color"
                  value={selectedLink.color}
                  onChange={(e) => updateDynamicLink(selectedLink.id, { color: e.target.value })}
                  className="w-5.5 h-5.5 rounded cursor-pointer border-0 bg-transparent p-0"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={selectedLink.style}
                  onChange={(e) => updateDynamicLink(selectedLink.id, { style: e.target.value as DynamicLink['style'] })}
                  className="text-xs py-1"
                >
                  <option value="solid">Solid Line</option>
                  <option value="dashed">Dashed Line</option>
                  <option value="dotted">Dotted Line</option>
                </Select>
                <Select
                  value={String(selectedLink.thickness)}
                  onChange={(e) => updateDynamicLink(selectedLink.id, { thickness: Number(e.target.value) })}
                  className="text-xs py-1"
                >
                  <option value="1.5">Thin</option>
                  <option value="2.5">Medium</option>
                  <option value="3.5">Bold</option>
                  <option value="4.5">Heavy</option>
                </Select>
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedLink.directed}
                  onChange={(e) => updateDynamicLink(selectedLink.id, { directed: e.target.checked, bidirectional: !e.target.checked })}
                />
                Show arrow direction
              </label>
              <Textarea
                rows={2}
                value={selectedLink.note}
                onChange={(e) => updateDynamicLink(selectedLink.id, { note: e.target.value })}
                placeholder="Subtext, turning point, or dynamic note…"
                className="text-xs"
              />
              <Button
                size="sm"
                variant="danger"
                className="w-full"
                onClick={() => {
                  deleteDynamicLink(selectedLink.id);
                  setSelectedLinkId(null);
                  showToast('Deleted link', 'info');
                }}
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove Link
              </Button>
            </Card>
          ) : selectedNode ? (
            <Card className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <Badge color={selectedNode.color}>{selectedNode.kind.toUpperCase()}</Badge>
                <button
                  type="button"
                  onClick={() => setSelectedNodeKey(null)}
                  className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="font-display text-xl text-[var(--ink-primary)]">{selectedNode.label}</div>
              <div className="text-xs text-[var(--ink-muted)]">{selectedNode.sub}</div>
              <div className="flex gap-1.5 pt-1">
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => {
                    setFormFrom(selectedNode.key);
                    setConnectMode(true);
                    setConnectFrom({ kind: selectedNode.kind, id: selectedNode.id });
                  }}
                >
                  <Link2 className="w-3.5 h-3.5" /> Link From Here
                </Button>
                {(selectedNode.kind === 'scene' || selectedNode.kind === 'character' || selectedNode.kind === 'location' || selectedNode.kind === 'prop') && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => navigateToEntity(selectedNode.kind as 'scene' | 'character' | 'location' | 'prop', selectedNode.id)}
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </Card>
          ) : null}

          {/* Create New Custom Link Form */}
          <form onSubmit={handleQuickAddLink} className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="text-xs font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-[#ef4444]" />
              Create Custom Link
            </div>
            <Select
              aria-label="From node"
              value={formFrom || allNodes.find((n) => n.kind === 'character')?.key || ''}
              onChange={(e) => setFormFrom(e.target.value)}
              className="w-full text-xs py-1.5"
            >
              {allNodes.map((n) => (
                <option key={`f_${n.key}`} value={n.key}>[{n.kind.toUpperCase()}] {n.label}</option>
              ))}
            </Select>
            <Select
              aria-label="To node"
              value={formTo || allNodes.filter((n) => n.kind === 'character')[1]?.key || allNodes[1]?.key || ''}
              onChange={(e) => setFormTo(e.target.value)}
              className="w-full text-xs py-1.5"
            >
              {allNodes.map((n) => (
                <option key={`t_${n.key}`} value={n.key}>[{n.kind.toUpperCase()}] {n.label}</option>
              ))}
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <Select
                aria-label="Relation preset"
                value={formPreset}
                onChange={(e) => applyPresetToForm(e.target.value as RelationPreset)}
                className="text-xs py-1.5"
              >
                {RELATION_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </Select>
              <Input
                value={formLabel}
                onChange={(e) => setFormLabel(e.target.value)}
                placeholder="Label (e.g., Love)"
                className="text-xs py-1.5"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Set line color ${hex}`}
                  onClick={() => setFormColor(hex)}
                  className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                    formColor === hex ? 'ring-2 ring-[var(--ink-primary)] scale-115' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select
                value={formStyle}
                onChange={(e) => setFormStyle(e.target.value as DynamicLink['style'])}
                className="text-xs py-1"
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
              </Select>
              <Select
                value={String(formThickness)}
                onChange={(e) => setFormThickness(Number(e.target.value))}
                className="text-xs py-1"
              >
                <option value="1.5">Thin</option>
                <option value="2.5">Medium</option>
                <option value="3.5">Bold</option>
                <option value="4.5">Heavy</option>
              </Select>
            </div>
            <Input
              value={formNote}
              onChange={(e) => setFormNote(e.target.value)}
              placeholder="Optional note…"
              className="text-xs py-1.5"
            />
            <Button type="submit" variant="primary" className="w-full" style={{ backgroundColor: formColor }}>
              <Plus className="w-3.5 h-3.5" /> Add “{formLabel || formPreset}” Line
            </Button>
          </form>

          {/* Compact Legend / Existing Links */}
          <div className="space-y-1.5">
            <div className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)] px-1">
              Active Lines ({visibleLinks.length})
            </div>
            {visibleLinks.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] px-1">
                No lines yet. Pick two items above (e.g., Character 1 ↔ Character 2 in <strong>Love / Red</strong>) or click <strong>Auto-Map Script</strong>.
              </p>
            ) : (
              visibleLinks.slice(0, 18).map((l) => {
                const fn = allNodes.find((n) => n.key === nodeKey(l.from));
                const tn = allNodes.find((n) => n.key === nodeKey(l.to));
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedLinkId(l.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-lg border text-[11px] flex items-center justify-between gap-2 cursor-pointer ${
                      selectedLinkId === l.id
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span className="truncate flex items-center gap-1.5">
                      <span className="w-3 h-1 rounded-full shrink-0" style={{ backgroundColor: l.color }} />
                      <span className="truncate font-semibold text-[var(--ink-primary)]">
                        {fn?.label || '?'} ↔ {tn?.label || '?'}
                      </span>
                    </span>
                    <span className="font-mono-ui text-[9.5px] shrink-0" style={{ color: l.color }}>
                      {l.label}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
