import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { PropAsset, PropCategory, PropStatus } from '../../types/cinecore';
import { formatMoney } from '../../utils/id';
import { exportToCsv } from '../../utils/storage';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, Textarea } from '../common/ui';
import { MediaGallery } from '../common/MediaGallery';

const STATUS_TONE: Record<PropStatus, 'neutral' | 'amber' | 'teal' | 'sage' | 'primary'> = {
  concept: 'neutral',
  sourcing: 'amber',
  fabricating: 'amber',
  acquired: 'teal',
  on_set: 'primary',
  wrapped: 'sage',
  returned: 'sage',
};

export function PropsView() {
  const project = useActiveProject();
  const { addProp, updateProp, deleteProp, addPropLog, navigateToEntity, showToast } = useCineCoreStore();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [logNote, setLogNote] = useState('');
  const [logAction, setLogAction] = useState<PropAsset['checkLog'][number]['action']>('checked_out');
  const [createOpen, setCreateOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftCat, setDraftCat] = useState<PropCategory>('prop');
  const [draftImp, setDraftImp] = useState<PropAsset['importance']>('hero');

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return project.props.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.code} ${p.vendor} ${p.ownerDept} ${p.description}`.toLowerCase().includes(q);
    });
  }, [project.props, search, catFilter, statusFilter]);

  const active = project.props.find((p) => p.id === selectedId) || filtered[0] || null;

  const estTotal = project.props.reduce((s, p) => s + p.costEstimate, 0);
  const actTotal = project.props.reduce((s, p) => s + p.costActual, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 sm:space-y-6 animate-enter">
      <PageHeader
        eyebrow="Property Management"
        title="Props, Wardrobe & Assets"
        subtitle={`Track ${project.props.length} production assets · Est. ${formatMoney(estTotal, project.meta.currency)} · Actual ${formatMoney(actTotal, project.meta.currency)} · Bidirectionally synced with scenes & budget.`}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                exportToCsv(
                  'cinecore_props_inventory.csv',
                  ['Code', 'Name', 'Category', 'Importance', 'Status', 'Qty', 'Dept', 'Est Cost', 'Actual', 'Scenes'],
                  project.props.map((p) => [p.code, p.name, p.category, p.importance, p.status, p.quantity, p.ownerDept, p.costEstimate, p.costActual, p.linkedSceneIds.length])
                );
                showToast('Exported props CSV', 'success');
              }}
            >
              <Download className="w-4 h-4" /> Export
            </Button>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Add Asset
            </Button>
          </>
        }
      />

      {/* Filter Bar */}
      <Card className="p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search props, codes, vendors…"
            aria-label="Search props, codes, or vendors"
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-ring"
          />
        </div>
        <Select className="text-xs" aria-label="Filter by category" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="all">All Categories</option>
          {(['prop', 'wardrobe', 'vehicle', 'set_dressing', 'sfx', 'vfx', 'sound', 'makeup', 'animal', 'weapon'] as PropCategory[]).map((c) => (
            <option key={c} value={c}>{c.replace('_', ' ').toUpperCase()}</option>
          ))}
        </Select>
        <Select className="text-xs" aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          {(['concept', 'sourcing', 'fabricating', 'acquired', 'on_set', 'wrapped', 'returned'] as PropStatus[]).map((s) => (
            <option key={s} value={s}>{s.replace('_', ' ').toUpperCase()}</option>
          ))}
        </Select>
      </Card>

      {project.props.length === 0 ? (
        <EmptyState
          icon={<Package className="w-6 h-6" />}
          title="No Assets Yet"
          description="Create hero props, wardrobe pieces, picture cars, SFX or sound cues."
          action={<Button variant="primary" onClick={() => setCreateOpen(true)}><Plus className="w-4 h-4" /> Add First Asset</Button>}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="w-6 h-6" />}
          title="No Matching Assets"
          description="No props or wardrobe items match the active search or filters."
          action={
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setSearch('');
                setCatFilter('all');
                setStatusFilter('all');
              }}
            >
              Clear Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Inventory Grid */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5 h-fit">
            {filtered.map((p) => {
              const sel = p.id === active?.id;
              return (
                <Card
                  key={p.id}
                  onClick={() => setSelectedId(p.id)}
                  className={`p-4 space-y-2.5 ${sel ? 'ring-2 ring-[var(--accent-primary)]' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-ui text-[10px] font-bold text-[var(--ink-muted)]">{p.code}</span>
                    <Badge tone={STATUS_TONE[p.status]}>{p.status.replace('_', ' ')}</Badge>
                  </div>
                  <div className="font-semibold text-[14px] text-[var(--ink-primary)] leading-snug">
                    {p.name}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="neutral">{p.category.replace('_', ' ')}</Badge>
                    {p.importance === 'hero' && <Badge tone="primary">HERO</Badge>}
                    <span className="font-mono-ui text-[10px] text-[var(--ink-muted)]">Qty {p.quantity}</span>
                  </div>
                  <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] font-mono-ui text-[var(--ink-secondary)]">
                    <span>{p.linkedSceneIds.length} scenes</span>
                    <span>{formatMoney(p.costEstimate, project.meta.currency)}</span>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Selected Asset Inspector */}
          {active && (
            <Card className="lg:col-span-5 p-4 sm:p-5 space-y-4 h-fit lg:sticky lg:top-5">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                <div className="min-w-0">
                  <span className="font-mono-ui text-[10px] font-bold text-[var(--accent-violet)]">{active.code}</span>
                  <h2 className="font-display text-2xl sm:text-3xl text-[var(--ink-primary)] leading-tight break-words">{active.name}</h2>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  aria-label={`Delete asset ${active.name}`}
                  title="Delete asset"
                  onClick={() => {
                    if (confirm(`Delete asset "${active.name}"?`)) {
                      deleteProp(active.id);
                      setSelectedId(null);
                    }
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Name">
                  <Input value={active.name} onChange={(e) => updateProp(active.id, { name: e.target.value })} />
                </Field>
                <Field label="Status">
                  <Select className="w-full" value={active.status} onChange={(e) => updateProp(active.id, { status: e.target.value as PropStatus })}>
                    {(['concept', 'sourcing', 'fabricating', 'acquired', 'on_set', 'wrapped', 'returned'] as PropStatus[]).map((s) => (
                      <option key={s} value={s}>{s.replace('_', ' ').toUpperCase()}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Category">
                  <Select className="w-full" value={active.category} onChange={(e) => updateProp(active.id, { category: e.target.value as PropCategory })}>
                    {(['prop', 'wardrobe', 'vehicle', 'set_dressing', 'sfx', 'vfx', 'sound', 'makeup', 'animal', 'weapon'] as PropCategory[]).map((c) => (
                      <option key={c} value={c}>{c.replace('_', ' ').toUpperCase()}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Importance">
                  <Select className="w-full" value={active.importance} onChange={(e) => updateProp(active.id, { importance: e.target.value as PropAsset['importance'] })}>
                    <option value="hero">HERO</option>
                    <option value="action">ACTION</option>
                    <option value="background">BACKGROUND</option>
                  </Select>
                </Field>
                <Field label="Est. Cost">
                  <Input type="number" value={active.costEstimate} onChange={(e) => updateProp(active.id, { costEstimate: Number(e.target.value) })} />
                </Field>
                <Field label="Actual Cost">
                  <Input type="number" value={active.costActual} onChange={(e) => updateProp(active.id, { costActual: Number(e.target.value) })} />
                </Field>
                <Field label="Quantity">
                  <Input type="number" value={active.quantity} onChange={(e) => updateProp(active.id, { quantity: Number(e.target.value) })} />
                </Field>
                <Field label="Condition">
                  <Select className="w-full" value={active.condition} onChange={(e) => updateProp(active.id, { condition: e.target.value as PropAsset['condition'] })}>
                    <option value="mint">MINT</option>
                    <option value="good">GOOD</option>
                    <option value="worn">WORN</option>
                    <option value="damaged">DAMAGED</option>
                  </Select>
                </Field>
                <Field label="Vendor / Source">
                  <Input value={active.vendor} onChange={(e) => updateProp(active.id, { vendor: e.target.value })} />
                </Field>
                <Field label="Storage Location">
                  <Input value={active.storageLocation} onChange={(e) => updateProp(active.id, { storageLocation: e.target.value })} />
                </Field>
              </div>

              <Field label="Description">
                <Textarea rows={2} value={active.description} onChange={(e) => updateProp(active.id, { description: e.target.value })} />
              </Field>
              <Field label="Continuity Notes">
                <Textarea rows={2} value={active.continuityNotes} onChange={(e) => updateProp(active.id, { continuityNotes: e.target.value })} />
              </Field>

              <MediaGallery
                entityKind="prop"
                entityId={active.id}
                title="Prop & Wardrobe Photos"
                accept="image/*"
                compact
              />

              {/* Linked Scenes Toggle */}
              <div className="space-y-1.5">
                <div className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  Linked Scenes ({active.linkedSceneIds.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {project.scenes.map((sc) => {
                    const linked = active.linkedSceneIds.includes(sc.id);
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        aria-pressed={linked}
                        aria-label={`${linked ? 'Unlink' : 'Link'} Scene ${sc.number}`}
                        onClick={() => {
                          const next = linked
                            ? active.linkedSceneIds.filter((id) => id !== sc.id)
                            : [...active.linkedSceneIds, sc.id];
                          updateProp(active.id, { linkedSceneIds: next });
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-mono-ui border cursor-pointer transition-colors ${
                          linked
                            ? 'bg-[var(--accent-primary)] text-white border-transparent'
                            : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--accent-primary)]/50'
                        }`}
                      >
                        {linked && <Check className="w-2.5 h-2.5" />}S{sc.number}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Linked Characters */}
              {active.linkedCharacterIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-ui text-[10px] uppercase text-[var(--ink-muted)]">Used by:</span>
                  {active.linkedCharacterIds.map((cid) => {
                    const ch = project.characters.find((c) => c.id === cid);
                    if (!ch) return null;
                    return (
                      <button key={cid} onClick={() => navigateToEntity('character', cid)} className="cursor-pointer">
                        <Badge color={ch.color}>{ch.name}</Badge>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Check-Out / Check-In Log */}
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
                <div className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  Custody & Check-Out Log
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!logNote.trim()) return;
                    addPropLog(active.id, { action: logAction, by: 'Unit Props', note: logNote.trim() });
                    setLogNote('');
                  }}
                  className="flex gap-1.5"
                >
                  <Select className="text-[11px] py-1" aria-label="Custody log action" value={logAction} onChange={(e) => setLogAction(e.target.value as PropAsset['checkLog'][number]['action'])}>
                    <option value="checked_out">OUT</option>
                    <option value="checked_in">IN</option>
                    <option value="damaged">DMG</option>
                    <option value="repaired">FIX</option>
                    <option value="note">NOTE</option>
                  </Select>
                  <Input
                    value={logNote}
                    onChange={(e) => setLogNote(e.target.value)}
                    placeholder="Log custody update…"
                    aria-label="Custody log note"
                    className="text-xs py-1 flex-1"
                  />
                  <Button type="submit" size="sm" variant="secondary">Log</Button>
                </form>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {active.checkLog.map((e) => (
                    <div key={e.id} className="text-[11px] px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] flex items-start justify-between gap-2">
                      <span><strong className="uppercase font-mono-ui text-[9px] mr-1">{e.action.replace('_', ' ')}</strong> {e.note}</span>
                      <span className="font-mono-ui text-[9px] text-[var(--ink-muted)] shrink-0">{e.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add New Property / Asset">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draftName.trim()) return;
            const id = addProp({ name: draftName.trim(), category: draftCat, importance: draftImp });
            setSelectedId(id);
            setDraftName('');
            setCreateOpen(false);
          }}
          className="space-y-3.5"
        >
          <Field label="Asset Name">
            <Input autoFocus value={draftName} onChange={(e) => setDraftName(e.target.value)} placeholder="e.g., Antique Compass, Police Uniform..." />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select className="w-full" value={draftCat} onChange={(e) => setDraftCat(e.target.value as PropCategory)}>
                {(['prop', 'wardrobe', 'vehicle', 'set_dressing', 'sfx', 'vfx', 'sound', 'makeup', 'animal', 'weapon'] as PropCategory[]).map((c) => (
                  <option key={c} value={c}>{c.replace('_', ' ').toUpperCase()}</option>
                ))}
              </Select>
            </Field>
            <Field label="Importance">
              <Select className="w-full" value={draftImp} onChange={(e) => setDraftImp(e.target.value as PropAsset['importance'])}>
                <option value="hero">Hero</option>
                <option value="action">Action</option>
                <option value="background">Background</option>
              </Select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create Asset</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
