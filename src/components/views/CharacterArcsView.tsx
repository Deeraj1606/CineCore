import { useCallback, useMemo, useState } from 'react';
import { Activity, ExternalLink, Plus, Trash2, Users } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { ArcPoint, ArcType } from '../../types/cinecore';
import { makeId } from '../../utils/id';
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Textarea } from '../common/ui';

type RectBox = { x: number; y: number; w: number; h: number };
type Segment = { x1: number; y1: number; x2: number; y2: number; isActive: boolean };
type DotRef = { x: number; y: number; r: number };

function rectsOverlap(a: RectBox, b: RectBox, pad = 0): boolean {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

function orient(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  const o1 = orient(ax, ay, bx, by, cx, cy);
  const o2 = orient(ax, ay, bx, by, dx, dy);
  const o3 = orient(cx, cy, dx, dy, ax, ay);
  const o4 = orient(cx, cy, dx, dy, bx, by);
  if ((o1 > 0 && o2 < 0 || o1 < 0 && o2 > 0) && (o3 > 0 && o4 < 0 || o3 < 0 && o4 > 0)) {
    return true;
  }
  return false;
}

function segmentHitsRect(seg: Segment, r: RectBox, pad = 0): boolean {
  const minX = r.x - pad;
  const maxX = r.x + r.w + pad;
  const minY = r.y - pad;
  const maxY = r.y + r.h + pad;

  const p1Inside = seg.x1 >= minX && seg.x1 <= maxX && seg.y1 >= minY && seg.y1 <= maxY;
  const p2Inside = seg.x2 >= minX && seg.x2 <= maxX && seg.y2 >= minY && seg.y2 <= maxY;
  if (p1Inside || p2Inside) return true;

  if (Math.max(seg.x1, seg.x2) < minX || Math.min(seg.x1, seg.x2) > maxX) return false;
  if (Math.max(seg.y1, seg.y2) < minY || Math.min(seg.y1, seg.y2) > maxY) return false;

  return (
    segmentsIntersect(seg.x1, seg.y1, seg.x2, seg.y2, minX, minY, maxX, minY) ||
    segmentsIntersect(seg.x1, seg.y1, seg.x2, seg.y2, maxX, minY, maxX, maxY) ||
    segmentsIntersect(seg.x1, seg.y1, seg.x2, seg.y2, maxX, maxY, minX, maxY) ||
    segmentsIntersect(seg.x1, seg.y1, seg.x2, seg.y2, minX, maxY, minX, minY)
  );
}

function rectHitsCircle(r: RectBox, dot: DotRef, pad = 0): boolean {
  const closestX = Math.max(r.x, Math.min(dot.x, r.x + r.w));
  const closestY = Math.max(r.y, Math.min(dot.y, r.y + r.h));
  const dx = dot.x - closestX;
  const dy = dot.y - closestY;
  const rad = dot.r + pad;
  return dx * dx + dy * dy < rad * rad;
}

function formatPillLabel(label: string): string {
  const trimmed = label.trim();
  return trimmed.length > 20 ? `${trimmed.slice(0, 19).trimEnd()}…` : trimmed;
}

export function CharacterArcsView() {
  const project = useActiveProject();
  const {
    selectedCharacterId,
    setSelectedCharacterId,
    updateCharacter,
    navigateToEntity,
    setActivePage,
  } = useCineCoreStore();

  const [metric, setMetric] = useState<'valence' | 'agency' | 'truthScore'>('valence');
  const [overlayAll, setOverlayAll] = useState(true);
  const [newPointSceneId, setNewPointSceneId] = useState('');

  const active =
    project.characters.find((c) => c.id === selectedCharacterId) || project.characters[0] || null;

  const sceneIndexMap = useMemo(() => {
    const m = new Map<string, number>();
    project.scenes.forEach((s, i) => m.set(s.id, i));
    return m;
  }, [project.scenes]);

  const metricMeta = {
    valence: { label: 'Emotional State', min: -5, max: 5 },
    agency: { label: 'Power / Agency', min: 0, max: 10 },
    truthScore: { label: 'Truth vs. Lie Alignment', min: 0, max: 10 },
  }[metric];

  const yForValue = useCallback(
    (val: number) => {
      const norm = (val - metricMeta.min) / (metricMeta.max - metricMeta.min);
      return 225 - norm * 190;
    },
    [metricMeta.max, metricMeta.min]
  );

  const xForScene = useCallback(
    (sceneId: string, fallbackIdx: number, total: number) => {
      const idx = sceneIndexMap.get(sceneId);
      const count = Math.max(project.scenes.length - 1, 1);
      if (typeof idx === 'number') {
        return 64 + (idx / count) * 676;
      }
      return 64 + (fallbackIdx / Math.max(total - 1, 1)) * 676;
    },
    [project.scenes.length, sceneIndexMap]
  );

  const chartData = useMemo(() => {
    const visibleChars = project.characters.filter((c) => overlayAll || c.id === active?.id);
    const series = visibleChars
      .map((ch) => {
        const sorted = [...ch.arc.points].sort(
          (a, b) => (sceneIndexMap.get(a.sceneId) ?? 0) - (sceneIndexMap.get(b.sceneId) ?? 0)
        );
        if (sorted.length === 0) return null;
        const isActive = ch.id === active?.id;
        const pts = sorted.map((p, i) => ({
          ...p,
          x: xForScene(p.sceneId, i, sorted.length),
          y: yForValue(p[metric]),
        }));
        const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
        return { ch, isActive, pts, d };
      })
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    // Collect all segments & dots so active labels avoid crossing any curve or dot
    const segments: Segment[] = [];
    const dots: DotRef[] = [];
    for (const s of series) {
      for (let i = 0; i < s.pts.length; i++) {
        dots.push({ x: s.pts[i].x, y: s.pts[i].y, r: s.isActive ? 7 : 4.5 });
        if (i > 0) {
          segments.push({
            x1: s.pts[i - 1].x,
            y1: s.pts[i - 1].y,
            x2: s.pts[i].x,
            y2: s.pts[i].y,
            isActive: s.isActive,
          });
        }
      }
    }

    // Deterministic candidate offsets around each point for de-collision
    const offsets: Array<{ dx: number; dy: number }> = [
      { dx: 0, dy: -22 },
      { dx: 0, dy: 22 },
      { dx: 0, dy: -38 },
      { dx: 0, dy: 38 },
      { dx: 0, dy: -54 },
      { dx: 0, dy: 54 },
      { dx: -26, dy: -22 },
      { dx: 26, dy: -22 },
      { dx: -26, dy: 22 },
      { dx: 26, dy: 22 },
      { dx: -44, dy: -36 },
      { dx: 44, dy: -36 },
      { dx: -44, dy: 36 },
      { dx: 44, dy: 36 },
      { dx: -62, dy: -22 },
      { dx: 62, dy: -22 },
      { dx: -62, dy: 22 },
      { dx: 62, dy: 22 },
      { dx: 0, dy: -70 },
      { dx: 0, dy: 70 },
    ];

    const placedBoxes: RectBox[] = [];
    const activeSeries = series.find((s) => s.isActive);
    const pills: Array<{
      id: string;
      ptX: number;
      ptY: number;
      sceneId: string;
      color: string;
      text: string;
      fullLabel: string;
      box: RectBox;
      showLeader: boolean;
      metricVal: number;
    }> = [];

    if (activeSeries) {
      const sortedPts = [...activeSeries.pts].sort((a, b) => a.x - b.x || a.y - b.y);
      const minX = 58;
      const maxX = 750;
      const minY = 6;
      const maxY = 224;
      const pillH = 16;

      for (const p of sortedPts) {
        const displayLabel = formatPillLabel(p.label || 'Beat');
        const pillW = Math.max(46, Math.min(132, displayLabel.length * 5.05 + 14));
        const preferBelow = p.y < 52;

        let bestBox: RectBox = {
          x: Math.max(minX, Math.min(maxX - pillW, p.x - pillW / 2)),
          y: Math.max(minY, Math.min(maxY - pillH, (preferBelow ? p.y + 22 : p.y - 22) - pillH / 2)),
          w: pillW,
          h: pillH,
        };
        let bestScore = Infinity;

        for (const off of offsets) {
          const rawX = p.x + off.dx - pillW / 2;
          const rawY = p.y + off.dy - pillH / 2;
          const x = Math.max(minX, Math.min(maxX - pillW, rawX));
          const y = Math.max(minY, Math.min(maxY - pillH, rawY));
          const box: RectBox = { x, y, w: pillW, h: pillH };

          let score = 0;

          // Strong preference against overlapping any already-placed pill
          for (const prev of placedBoxes) {
            if (rectsOverlap(box, prev, 4)) score += 10000;
            else if (rectsOverlap(box, prev, 7)) score += 120;
          }

          // Avoid crossing any curve segment (active or overlaid)
          for (const seg of segments) {
            if (segmentHitsRect(seg, box, 3)) {
              score += seg.isActive ? 1400 : 750;
            }
          }

          // Avoid covering any plotted dot
          for (const dot of dots) {
            if (rectHitsCircle(box, dot, 4)) score += 2500;
          }

          // Distance & clamp preference so pills stay anchored near their dot
          const cx = x + pillW / 2;
          const cy = y + pillH / 2;
          const dx = cx - p.x;
          const dy = cy - p.y;
          score += Math.hypot(dx, dy) * 0.9 + Math.abs(dx) * 0.35;
          if (preferBelow && cy < p.y) score += 25;
          if (!preferBelow && cy > p.y) score += 12;
          // Penalize extreme horizontal clamping
          if (Math.abs(rawX - x) > 0) score += Math.abs(rawX - x) * 1.4;
          if (Math.abs(rawY - y) > 0) score += Math.abs(rawY - y) * 2.0;

          if (score < bestScore) {
            bestScore = score;
            bestBox = box;
          }
        }

        placedBoxes.push(bestBox);
        const cx = bestBox.x + bestBox.w / 2;
        const cy = bestBox.y + bestBox.h / 2;
        const gap = Math.hypot(cx - p.x, cy - p.y);
        pills.push({
          id: p.id,
          ptX: p.x,
          ptY: p.y,
          sceneId: p.sceneId,
          color: activeSeries.ch.color,
          text: displayLabel,
          fullLabel: p.label,
          box: bestBox,
          showLeader: gap > 25 || Math.abs(cx - p.x) > 14,
          metricVal: p[metric],
        });
      }
    }

    return { series, pills };
  }, [active?.id, metric, overlayAll, project.characters, sceneIndexMap, xForScene, yForValue]);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Transformation Matrix"
        title="Character Arcs"
        subtitle="Plot emotional valence, power/agency, and Lie-vs-Truth shifts across every scene. Compare character journeys side-by-side and jump straight into screenplay turning points."
        actions={
          <>
            <Button variant="secondary" onClick={() => setActivePage('characters')}>
              <Users className="w-4 h-4" /> Character Descriptions
            </Button>
            <Button
              variant={overlayAll ? 'teal' : 'secondary'}
              onClick={() => setOverlayAll((v) => !v)}
            >
              {overlayAll ? 'Overlay: All Characters' : 'Focus: Active Character'}
            </Button>
          </>
        }
      />

      {project.characters.length === 0 ? (
        <EmptyState
          icon={<Activity className="w-6 h-6" />}
          title="No Character Arcs Yet"
          description="Add characters inside the Character Descriptions page first to map their arcs."
          action={<Button variant="primary" onClick={() => setActivePage('characters')}>Go to Characters</Button>}
        />
      ) : (
        <>
          {/* Multi-Character Arc SVG Chart */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {project.characters.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => setSelectedCharacterId(ch.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                      ch.id === active?.id
                        ? 'text-white border-transparent shadow-xs'
                        : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)] border-[var(--border-subtle)]'
                    }`}
                    style={ch.id === active?.id ? { backgroundColor: ch.color } : undefined}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: ch.id === active?.id ? '#fff' : ch.color }}
                    />
                    {ch.name}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-lg bg-[var(--bg-subtle)] p-0.5">
                {(
                  [
                    ['valence', 'Emotional'],
                    ['agency', 'Agency'],
                    ['truthScore', 'Truth vs Lie'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setMetric(id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      metric === id
                        ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg viewBox="0 0 780 265" className="w-full min-w-[600px] h-68" role="img" aria-label={`Character arc chart showing ${metricMeta.label} across scenes`}>
                {/* Grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const val = Math.round((metricMeta.min + t * (metricMeta.max - metricMeta.min)) * 10) / 10;
                  const y = 225 - t * 190;
                  return (
                    <g key={t}>
                      <line x1="56" x2="752" y1={y} y2={y} stroke="var(--border-subtle)" strokeDasharray={val === 0 ? '0' : '4 4'} strokeWidth={val === 0 ? 1.5 : 1} />
                      <text x="46" y={y + 3} textAnchor="end" fontSize="9.5" fill="var(--ink-muted)" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
                        {val > 0 && metric === 'valence' ? `+${val}` : val}
                      </text>
                    </g>
                  );
                })}

                {/* Scene ticks along X axis */}
                {project.scenes.map((sc, idx) => {
                  const x = 64 + (idx / Math.max(project.scenes.length - 1, 1)) * 676;
                  return (
                    <g key={sc.id}>
                      <line x1={x} x2={x} y1="35" y2="225" stroke="var(--border-subtle)" strokeOpacity="0.45" />
                      <text x={x} y="246" textAnchor="middle" fontSize="9.5" fill="var(--ink-secondary)" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
                        SC{sc.number}
                      </text>
                    </g>
                  );
                })}

                {/* Arc Curves (non-active first, active on top) */}
                {[...chartData.series]
                  .sort((a, b) => Number(a.isActive) - Number(b.isActive))
                  .map(({ ch, isActive, pts, d }) => (
                    <g key={ch.id} opacity={isActive ? 1 : 0.38}>
                      <path d={d} fill="none" stroke={ch.color} strokeWidth={isActive ? 3.2 : 2} strokeLinejoin="round" strokeLinecap="round" />
                      {pts.map((p) => (
                        <g
                          key={p.id}
                          className="cursor-pointer focus-visible:outline-none"
                          role="button"
                          tabIndex={0}
                          aria-label={`${ch.name} — ${p.label} (${metricMeta.label}: ${p[metric]}). Open scene.`}
                          onClick={() => {
                            setSelectedCharacterId(ch.id);
                            navigateToEntity('scene', p.sceneId);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedCharacterId(ch.id);
                              navigateToEntity('scene', p.sceneId);
                            }
                          }}
                        >
                          <circle cx={p.x} cy={p.y} r={isActive ? 6.5 : 4} fill="var(--bg-surface-solid)" stroke={ch.color} strokeWidth="2.5" />
                          <title>{`${ch.name} — ${p.label} (${metricMeta.label}: ${p[metric]})`}</title>
                        </g>
                      ))}
                    </g>
                  ))}

                {/* De-collided Active Annotation Pills Layer (always above all curves) */}
                <g>
                  {chartData.pills.map((pill) => {
                    const cx = pill.box.x + pill.box.w / 2;
                    const cy = pill.box.y + pill.box.h / 2;
                    const targetY = cy < pill.ptY ? pill.box.y + pill.box.h : pill.box.y;
                    return (
                      <g
                        key={pill.id}
                        className="cursor-pointer"
                        onClick={() => navigateToEntity('scene', pill.sceneId)}
                      >
                        {pill.showLeader && (
                          <line
                            x1={pill.ptX}
                            y1={pill.ptY}
                            x2={cx}
                            y2={targetY}
                            stroke={pill.color}
                            strokeOpacity="0.55"
                            strokeWidth="1"
                            strokeDasharray="2 2"
                          />
                        )}
                        <rect
                          x={pill.box.x}
                          y={pill.box.y}
                          width={pill.box.w}
                          height={pill.box.h}
                          rx="8"
                          fill="var(--bg-surface-solid)"
                          fillOpacity="0.96"
                          stroke={pill.color}
                          strokeOpacity="0.55"
                          strokeWidth="1"
                        />
                        <text
                          x={cx}
                          y={pill.box.y + 11}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="600"
                          fill="var(--ink-primary)"
                        >
                          {pill.text}
                        </text>
                        <title>{`${pill.fullLabel} (${metricMeta.label}: ${pill.metricVal})`}</title>
                      </g>
                    );
                  })}
                </g>
              </svg>
            </div>
          </Card>

          {/* Active Character Arc Blueprint + Point Editor */}
          {active && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Narrative Arc Framework */}
              <Card className="lg:col-span-6 p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl text-[var(--ink-primary)]">
                      {active.name} — Arc Spine
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">Lie vs Truth & milestone transformations</p>
                  </div>
                  <Select
                    className="text-xs"
                    value={active.arc.type}
                    onChange={(e) =>
                      updateCharacter(active.id, { arc: { ...active.arc, type: e.target.value as ArcType } })
                    }
                  >
                    {(['positive', 'redemption', 'tragedy', 'flat', 'disillusionment', 'corruption'] as ArcType[]).map((t) => (
                      <option key={t} value={t}>{t.toUpperCase()} ARC</option>
                    ))}
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <Field label="Lie Believed">
                    <Textarea
                      rows={3}
                      value={active.arc.lieBelieved}
                      onChange={(e) =>
                        updateCharacter(active.id, { arc: { ...active.arc, lieBelieved: e.target.value } })
                      }
                    />
                  </Field>
                  <Field label="Truth Needed">
                    <Textarea
                      rows={3}
                      value={active.arc.truthNeeded}
                      onChange={(e) =>
                        updateCharacter(active.id, { arc: { ...active.arc, truthNeeded: e.target.value } })
                      }
                    />
                  </Field>
                  <Field label="Starting State">
                    <Textarea
                      rows={3}
                      value={active.arc.startingState}
                      onChange={(e) =>
                        updateCharacter(active.id, { arc: { ...active.arc, startingState: e.target.value } })
                      }
                    />
                  </Field>
                  <Field label="Inciting Shift">
                    <Textarea
                      rows={3}
                      value={active.arc.incitingShift}
                      onChange={(e) =>
                        updateCharacter(active.id, { arc: { ...active.arc, incitingShift: e.target.value } })
                      }
                    />
                  </Field>
                  <Field label="Midpoint Reversal">
                    <Textarea
                      rows={3}
                      value={active.arc.midpointReversal}
                      onChange={(e) =>
                        updateCharacter(active.id, { arc: { ...active.arc, midpointReversal: e.target.value } })
                      }
                    />
                  </Field>
                  <Field label="Dark Night">
                    <Textarea
                      rows={3}
                      value={active.arc.darkNight}
                      onChange={(e) =>
                        updateCharacter(active.id, { arc: { ...active.arc, darkNight: e.target.value } })
                      }
                    />
                  </Field>
                  <Field label="Climax Choice">
                    <Textarea
                      rows={3}
                      value={active.arc.climaxChoice}
                      onChange={(e) =>
                        updateCharacter(active.id, { arc: { ...active.arc, climaxChoice: e.target.value } })
                      }
                    />
                  </Field>
                  <Field label="Resolution">
                    <Textarea
                      rows={3}
                      value={active.arc.resolution}
                      onChange={(e) =>
                        updateCharacter(active.id, { arc: { ...active.arc, resolution: e.target.value } })
                      }
                    />
                  </Field>
                </div>
              </Card>

              {/* Editable Arc Points Timeline */}
              <Card className="lg:col-span-6 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-2xl text-[var(--ink-primary)]">
                    Scene Turning Points ({active.arc.points.length})
                  </h2>
                  <div className="flex items-center gap-2">
                    <Select
                      className="text-xs"
                      value={newPointSceneId || project.scenes[0]?.id || ''}
                      onChange={(e) => setNewPointSceneId(e.target.value)}
                    >
                      {project.scenes.map((sc) => (
                        <option key={sc.id} value={sc.id}>SC {sc.number}: {sc.title}</option>
                      ))}
                    </Select>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        const targetScId = newPointSceneId || project.scenes[0]?.id;
                        if (!targetScId) return;
                        const sc = project.scenes.find((s) => s.id === targetScId);
                        const pt: ArcPoint = {
                          id: makeId('ap'),
                          sceneId: targetScId,
                          label: sc?.title || 'Beat',
                          valence: 0,
                          agency: 5,
                          truthScore: 5,
                          note: '',
                        };
                        updateCharacter(active.id, {
                          arc: { ...active.arc, points: [...active.arc.points, pt] },
                        });
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </Button>
                  </div>
                </div>

                <div className="space-y-3 max-h-[490px] overflow-y-auto">
                  {active.arc.points.map((pt) => {
                    const sc = project.scenes.find((s) => s.id === pt.sceneId);
                    const patchPt = (patch: Partial<ArcPoint>) =>
                      updateCharacter(active.id, {
                        arc: {
                          ...active.arc,
                          points: active.arc.points.map((x) => (x.id === pt.id ? { ...x, ...patch } : x)),
                        },
                      });
                    return (
                      <div key={pt.id} className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Badge color={active.color}>SC {sc?.number || '?'}</Badge>
                            <Input
                              value={pt.label}
                              onChange={(e) => patchPt({ label: e.target.value })}
                              className="py-1 text-xs font-semibold w-44"
                            />
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => navigateToEntity('scene', pt.sceneId)}
                              className="p-1.5 text-[var(--accent-teal)] hover:bg-[var(--bg-subtle)] rounded-md cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
                              title="Jump to scene"
                              aria-label={`Jump to scene for ${pt.label}`}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateCharacter(active.id, {
                                  arc: {
                                    ...active.arc,
                                    points: active.arc.points.filter((x) => x.id !== pt.id),
                                  },
                                })
                              }
                              className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--bg-subtle)] rounded-md cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
                              title="Delete turning point"
                              aria-label={`Delete turning point ${pt.label}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3 text-[10px] font-mono-ui text-[var(--ink-muted)]">
                          <label className="space-y-1">
                            <span>Emotion: {pt.valence > 0 ? `+${pt.valence}` : pt.valence}</span>
                            <input
                              type="range"
                              min={-5}
                              max={5}
                              value={pt.valence}
                              onChange={(e) => patchPt({ valence: Number(e.target.value) })}
                              className="w-full accent-[var(--accent-primary)]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span>Agency: {pt.agency}/10</span>
                            <input
                              type="range"
                              min={0}
                              max={10}
                              value={pt.agency}
                              onChange={(e) => patchPt({ agency: Number(e.target.value) })}
                              className="w-full accent-[var(--accent-teal)]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span>Truth: {pt.truthScore}/10</span>
                            <input
                              type="range"
                              min={0}
                              max={10}
                              value={pt.truthScore}
                              onChange={(e) => patchPt({ truthScore: Number(e.target.value) })}
                              className="w-full accent-[var(--accent-violet)]"
                            />
                          </label>
                        </div>

                        <input
                          value={pt.note}
                          onChange={(e) => patchPt({ note: e.target.value })}
                          placeholder="Why does this moment shift the character?"
                          className="w-full text-xs bg-transparent text-[var(--ink-secondary)] focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
