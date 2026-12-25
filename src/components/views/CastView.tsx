import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Plus, Trash2, UserCheck } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { CastingStatus } from '../../types/cinecore';
import { computeProjectAnalytics } from '../../utils/analytics';
import { formatMoney } from '../../utils/id';
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Textarea } from '../common/ui';
import { MediaGallery } from '../common/MediaGallery';

const CAST_TONE: Record<CastingStatus, 'neutral' | 'amber' | 'teal' | 'sage' | 'primary'> = {
  wishlist: 'neutral',
  shortlisted: 'neutral',
  auditioned: 'amber',
  callback: 'amber',
  offer: 'primary',
  confirmed: 'sage',
  wrapped: 'teal',
};

export function CastView() {
  const project = useActiveProject();
  const { addActor, updateActor, deleteActor, navigateToEntity } = useCineCoreStore();
  const analytics = useMemo(() => computeProjectAnalytics(project), [project]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const active = project.actors.find((a) => a.id === selectedId) || project.actors[0] || null;
  const activeConflicts = active
    ? analytics.warnings.filter((w) => w.id.startsWith(`conflict_${active.id}`))
    : [];

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Talent & Casting"
        title="Cast & Actors"
        subtitle="Manage casting pipeline, link actors directly to screenplay characters (auto-pulling scene count & line counts), track day rates, and catch schedule conflicts automatically."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              const id = addActor({ name: 'New Actor' });
              setSelectedId(id);
            }}
          >
            <Plus className="w-4 h-4" /> Add Actor
          </Button>
        }
      />

      {project.actors.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="w-6 h-6" />}
          title="No Actors Added"
          description="Add actors and link them to your screenplay characters to automate call sheets and budgets."
          action={<Button variant="primary" onClick={() => addActor()}>Add Actor</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2.5 h-fit">
            {project.actors.map((actor) => {
              const hasConflict = analytics.warnings.some((w) => w.id.startsWith(`conflict_${actor.id}`));
              const sel = actor.id === active?.id;
              const charNames = actor.roleCharacterIds
                .map((cid) => project.characters.find((c) => c.id === cid)?.name)
                .filter(Boolean)
                .join(', ');
              return (
                <Card
                  key={actor.id}
                  onClick={() => setSelectedId(actor.id)}
                  className={`p-4 flex items-start gap-3 ${sel ? 'ring-2 ring-[var(--accent-primary)]' : ''}`}
                >
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white font-display text-xl shrink-0"
                    style={{ backgroundColor: actor.color }}
                  >
                    {actor.name.slice(0, 1)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[13.5px] truncate">{actor.name}</span>
                      <Badge tone={CAST_TONE[actor.status]}>{actor.status}</Badge>
                    </div>
                    <div className="text-[11px] text-[var(--accent-teal)] font-medium truncate mt-0.5">
                      {charNames || 'Unassigned Role'}
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono-ui text-[var(--ink-muted)] mt-1.5">
                      <span>{formatMoney(actor.dayRate, project.meta.currency)}/day</span>
                      {hasConflict && (
                        <span className="text-red-500 font-bold flex items-center gap-0.5">
                          <AlertTriangle className="w-3 h-3" /> Conflict
                        </span>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {active && (
            <Card className="lg:col-span-8 p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <h2 className="font-display text-4xl text-[var(--ink-primary)]">{active.name}</h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {active.locationCity || 'City TBD'} · {active.unionStatus || 'Union TBD'} · {formatMoney(active.dayRate, project.meta.currency)}/day
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    if (confirm(`Remove actor "${active.name}"?`)) {
                      deleteActor(active.id);
                      setSelectedId(null);
                    }
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>

              {activeConflicts.length > 0 && (
                <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-xs text-red-600 dark:text-red-400 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    {activeConflicts.map((c) => (
                      <div key={c.id} className="font-semibold">{c.message}</div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <Field label="Actor Name">
                  <Input value={active.name} onChange={(e) => updateActor(active.id, { name: e.target.value })} />
                </Field>
                <Field label="Casting Status">
                  <Select className="w-full" value={active.status} onChange={(e) => updateActor(active.id, { status: e.target.value as CastingStatus })}>
                    {(['wishlist', 'shortlisted', 'auditioned', 'callback', 'offer', 'confirmed', 'wrapped'] as CastingStatus[]).map((s) => (
                      <option key={s} value={s}>{s.toUpperCase()}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Day Rate">
                  <Input type="number" value={active.dayRate} onChange={(e) => updateActor(active.id, { dayRate: Number(e.target.value) })} />
                </Field>
                <Field label="Email">
                  <Input value={active.email} onChange={(e) => updateActor(active.id, { email: e.target.value })} />
                </Field>
                <Field label="Phone">
                  <Input value={active.phone} onChange={(e) => updateActor(active.id, { phone: e.target.value })} />
                </Field>
                <Field label="Agent / Manager">
                  <Input value={active.agent} onChange={(e) => updateActor(active.id, { agent: e.target.value })} />
                </Field>
                <Field label="Wardrobe Sizes & Height">
                  <Input value={active.sizes} onChange={(e) => updateActor(active.id, { sizes: e.target.value })} />
                </Field>
                <Field label="Base City">
                  <Input value={active.locationCity} onChange={(e) => updateActor(active.id, { locationCity: e.target.value })} />
                </Field>
                <Field label="Unavailable Dates (YYYY-MM-DD, comma)">
                  <Input
                    value={active.unavailableDates.join(', ')}
                    onChange={(e) =>
                      updateActor(active.id, {
                        unavailableDates: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                      })
                    }
                  />
                </Field>
              </div>

              {/* Role Assignment */}
              <div className="space-y-2">
                <div className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  Assigned Character Roles (syncs with Script & Call Sheets)
                </div>
                <div className="flex flex-wrap gap-2">
                  {project.characters.map((ch) => {
                    const linked = active.roleCharacterIds.includes(ch.id);
                    const cs = analytics.characterStats.find((x) => x.characterId === ch.id);
                    return (
                      <button
                        key={ch.id}
                        onClick={() => {
                          const next = linked
                            ? active.roleCharacterIds.filter((id) => id !== ch.id)
                            : [...active.roleCharacterIds, ch.id];
                          updateActor(active.id, { roleCharacterIds: next });
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-all ${
                          linked ? 'text-white border-transparent' : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                        }`}
                        style={linked ? { backgroundColor: ch.color } : undefined}
                      >
                        {linked && <Check className="w-3 h-3" />}
                        {ch.name} ({cs?.sceneCount || 0} sc · {cs?.dialogueLines || 0} lines)
                      </button>
                    );
                  })}
                </div>
                {active.roleCharacterIds.length > 0 && (
                  <button
                    onClick={() => navigateToEntity('character', active.roleCharacterIds[0])}
                    className="text-[11px] font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                  >
                    Open Character Dossier →
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Field label="Bio / Credits">
                  <Textarea rows={3} value={active.bio} onChange={(e) => updateActor(active.id, { bio: e.target.value })} />
                </Field>
                <Field label="Rehearsal & Performance Notes">
                  <Textarea rows={3} value={active.rehearsalNotes} onChange={(e) => updateActor(active.id, { rehearsalNotes: e.target.value })} />
                </Field>
              </div>
              <Field label="Special Skills (comma separated)">
                <Input
                  value={active.specialSkills.join(', ')}
                  onChange={(e) =>
                    updateActor(active.id, {
                      specialSkills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                />
              </Field>

              <MediaGallery
                entityKind="actor"
                entityId={active.id}
                title="Actor Headshots & Contracts"
                accept="image/*,application/pdf"
              />
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
