import { useMemo, useState } from 'react';
import { Check, Download, ExternalLink, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { BreakdownCategory } from '../../types/cinecore';
import { getSceneCharactersDerived, getScenePropsDerived } from '../../utils/analytics';
import { BREAKDOWN_COLORS, formatEighths, getSceneEighths, scanSceneEntities } from '../../utils/screenplay';
import { exportToCsv } from '../../utils/storage';
import { Badge, Button, Card, Input, PageHeader, Select } from '../common/ui';

export function BreakdownView() {
  const project = useActiveProject();
  const {
    selectedSceneId,
    setSelectedSceneId,
    addBreakdownTag,
    toggleBreakdownTagConfirmed,
    removeBreakdownTag,
    linkPropToScene,
    linkCharacterToScene,
    navigateToEntity,
    setActivePage,
    showToast,
  } = useCineCoreStore();

  const [newLabel, setNewLabel] = useState('');
  const [newCat, setNewCat] = useState<BreakdownCategory>('props');
  const [newQty, setNewQty] = useState(1);

  const scene =
    project.scenes.find((s) => s.id === selectedSceneId) || project.scenes[0] || null;

  const detected = useMemo(
    () => (scene ? scanSceneEntities(scene, project).filter((c) => !c.alreadyLinked) : []),
    [scene, project]
  );

  const groupedTags = useMemo(() => {
    if (!scene) return {} as Record<BreakdownCategory, Array<{ id: string; label: string; qty?: number; confirmed: boolean; source: 'tag' | 'char' | 'prop' }>>;
    const map: Record<string, Array<{ id: string; label: string; qty?: number; confirmed: boolean; source: 'tag' | 'char' | 'prop' }>> = {};
    const push = (cat: BreakdownCategory, entry: { id: string; label: string; qty?: number; confirmed: boolean; source: 'tag' | 'char' | 'prop' }) => {
      if (!map[cat]) map[cat] = [];
      map[cat].push(entry);
    };

    for (const cid of getSceneCharactersDerived(scene, project)) {
      const ch = project.characters.find((c) => c.id === cid);
      if (ch) push('cast', { id: `ch_${cid}`, label: ch.name, confirmed: true, source: 'char' });
    }
    if (scene.extrasCount > 0) {
      push('extras', { id: 'ext_cnt', label: `Background Extras`, qty: scene.extrasCount, confirmed: true, source: 'char' });
    }
    for (const pid of getScenePropsDerived(scene, project)) {
      const pr = project.props.find((p) => p.id === pid);
      if (pr) {
        const catMap: Record<string, BreakdownCategory> = {
          prop: 'props',
          wardrobe: 'wardrobe',
          vehicle: 'vehicles',
          set_dressing: 'set_dressing',
          sfx: 'sfx',
          vfx: 'vfx',
          sound: 'sound',
          makeup: 'makeup',
          animal: 'animals',
          weapon: 'props',
        };
        push(catMap[pr.category] || 'props', { id: `pr_${pid}`, label: `${pr.name} (${pr.code})`, qty: pr.quantity, confirmed: pr.status !== 'concept', source: 'prop' });
      }
    }
    for (const t of scene.breakdownTags) {
      if (t.entityId && getScenePropsDerived(scene, project).includes(t.entityId)) continue;
      push(t.category, { id: t.id, label: t.label, qty: t.quantity, confirmed: t.confirmed, source: 'tag' });
    }
    return map;
  }, [scene, project]);

  const exportBreakdown = () => {
    const rows: (string | number)[][] = [];
    for (const sc of project.scenes) {
      for (const cid of getSceneCharactersDerived(sc, project)) {
        const c = project.characters.find((x) => x.id === cid);
        if (c) rows.push([sc.number, sc.title, 'Cast', c.name, 1, 'Confirmed']);
      }
      for (const pid of getScenePropsDerived(sc, project)) {
        const p = project.props.find((x) => x.id === pid);
        if (p) rows.push([sc.number, sc.title, p.category, p.name, p.quantity, p.status]);
      }
      for (const t of sc.breakdownTags) {
        rows.push([sc.number, sc.title, t.category, t.label, t.quantity || 1, t.confirmed ? 'Confirmed' : 'Pending']);
      }
    }
    exportToCsv('cinecore_script_breakdown.csv', ['Scene #', 'Scene Title', 'Category', 'Element', 'Qty', 'Status'], rows);
    showToast('Exported full breakdown sheet CSV', 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Department Breakdown"
        title="Script Breakdown Sheet"
        subtitle="Industry color-coded breakdown sheet automatically synchronized with your screenplay, character roster, and props inventory."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setActivePage('ai')}>
              <Sparkles className="w-4 h-4 text-[#06b6d4]" /> AI Breakdown
            </Button>
            <Button variant="secondary" onClick={exportBreakdown}>
              <Download className="w-4 h-4" /> Export CSV
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Scene Selector Rail */}
        <Card className="lg:col-span-3 p-3 space-y-1.5 h-fit max-h-[680px] overflow-y-auto">
          {project.scenes.map((sc) => {
            const active = sc.id === scene?.id;
            return (
              <button
                key={sc.id}
                onClick={() => setSelectedSceneId(sc.id)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                    : 'border-transparent hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono-ui">
                  <span className="font-bold">SC {sc.number}</span>
                  <span className="text-[var(--ink-muted)]">{formatEighths(getSceneEighths(sc))}p</span>
                </div>
                <div className="text-xs font-semibold truncate mt-0.5">{sc.title}</div>
                <div className="text-[10px] text-[var(--ink-muted)] truncate">
                  {sc.intExt} {sc.timeOfDay}
                </div>
              </button>
            );
          })}
        </Card>

        {/* Active Breakdown Sheet */}
        {scene && (
          <div className="lg:col-span-9 space-y-5">
            <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono-ui text-[10px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                  Scene {scene.number} · Act {scene.act} · {formatEighths(getSceneEighths(scene))} Pages
                </div>
                <h2 className="font-display text-3xl text-[var(--ink-primary)]">{scene.title}</h2>
                <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
                  {scene.intExt} {project.locations.find((l) => l.id === scene.locationId)?.name || scene.subLocation} — {scene.timeOfDay}
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => navigateToEntity('scene', scene.id)}>
                <ExternalLink className="w-3.5 h-3.5" /> Open in Script
              </Button>
            </Card>

            {/* Unlinked Auto-Detection Bar */}
            {detected.length > 0 && (
              <Card className="p-4 border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)] space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)]">
                  <Sparkles className="w-4 h-4 text-[var(--accent-amber)]" />
                  Auto-Detected Unlinked Elements ({detected.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {detected.map((d) => (
                    <button
                      key={d.key}
                      onClick={() => {
                        if (d.kind === 'character' && d.entityId) linkCharacterToScene(scene.id, d.entityId, true);
                        else if (d.kind === 'prop' && d.entityId) linkPropToScene(scene.id, d.entityId, true);
                        else addBreakdownTag(scene.id, { category: d.category, label: d.label, confirmed: true });
                        showToast(`Tagged "${d.label}"`, 'success');
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold hover:border-[var(--accent-primary)] cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-[var(--accent-primary)]" />
                      {d.label}
                      <span className="text-[10px] text-[var(--ink-muted)]">({BREAKDOWN_COLORS[d.category].label})</span>
                    </button>
                  ))}
                </div>
              </Card>
            )}

            {/* Quick Add Breakdown Tag */}
            <Card className="p-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newLabel.trim()) return;
                  addBreakdownTag(scene.id, { category: newCat, label: newLabel.trim(), quantity: newQty, confirmed: true });
                  setNewLabel('');
                  setNewQty(1);
                }}
                className="flex flex-wrap gap-2 items-center"
              >
                <Select value={newCat} onChange={(e) => setNewCat(e.target.value as BreakdownCategory)} className="text-xs">
                  {(Object.keys(BREAKDOWN_COLORS) as BreakdownCategory[]).map((k) => (
                    <option key={k} value={k}>{BREAKDOWN_COLORS[k].label}</option>
                  ))}
                </Select>
                <Input
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Add element (e.g., Wet-down hose, Vintage taxi, Stunt mat…)"
                  className="flex-1 min-w-[200px] text-xs"
                />
                <Input
                  type="number"
                  min={1}
                  value={newQty}
                  onChange={(e) => setNewQty(Math.max(1, Number(e.target.value)))}
                  className="w-16 text-xs"
                />
                <Button type="submit" size="sm" variant="primary">
                  <Plus className="w-3.5 h-3.5" /> Tag
                </Button>
              </form>
            </Card>

            {/* Color-Coded Department Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {(Object.keys(BREAKDOWN_COLORS) as BreakdownCategory[]).map((cat) => {
                const meta = BREAKDOWN_COLORS[cat];
                const items = groupedTags[cat] || [];
                return (
                  <Card
                    key={cat}
                    className="p-4 space-y-2.5"
                    style={{ borderTop: `4px solid ${meta.hex}` } as any}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-ui text-[10.5px] font-bold uppercase tracking-wider" style={{ color: meta.hex }}>
                        {meta.label}
                      </span>
                      <Badge color={meta.hex}>{items.length}</Badge>
                    </div>
                    {items.length === 0 ? (
                      <div className="text-[11px] text-[var(--ink-muted)] italic">None tagged</div>
                    ) : (
                      <div className="space-y-1.5">
                        {items.map((it) => (
                          <div key={it.id} className="flex items-center justify-between gap-2 text-xs bg-[var(--bg-subtle)]/65 rounded-lg px-2.5 py-1.5">
                            <span className="truncate font-medium">
                              {it.label} {it.qty && it.qty > 1 ? `×${it.qty}` : ''}
                            </span>
                            {it.source === 'tag' && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => toggleBreakdownTagConfirmed(scene.id, it.id)}
                                  className={`p-0.5 rounded cursor-pointer ${it.confirmed ? 'text-[var(--accent-sage)]' : 'text-[var(--ink-muted)]'}`}
                                  title="Toggle confirmed"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => removeBreakdownTag(scene.id, it.id)}
                                  className="p-0.5 text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
