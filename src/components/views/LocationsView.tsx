import { useMemo, useState } from 'react';
import { ExternalLink, MapPin, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { PermitStatus, ProductionLocation } from '../../types/cinecore';
import { computeProjectAnalytics } from '../../utils/analytics';
import { formatMoney } from '../../utils/id';
import { formatEighths } from '../../utils/screenplay';
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Textarea } from '../common/ui';
import { MediaGallery } from '../common/MediaGallery';

const PERMIT_TONE: Record<PermitStatus, 'neutral' | 'amber' | 'sage' | 'teal' | 'danger'> = {
  scouting: 'neutral',
  pending: 'amber',
  approved: 'teal',
  locked: 'sage',
  denied: 'danger',
  wrapped: 'sage',
};

export function LocationsView() {
  const project = useActiveProject();
  const { addLocation, updateLocation, deleteLocation, navigateToEntity } = useCineCoreStore();
  const analytics = useMemo(() => computeProjectAnalytics(project), [project]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const active = project.locations.find((l) => l.id === selectedId) || project.locations[0] || null;
  const activeStats = active ? analytics.locationStats.find((s) => s.locationId === active.id) : undefined;
  const linkedScenes = active ? project.scenes.filter((s) => s.locationId === active.id) : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 sm:space-y-6 animate-enter">
      <PageHeader
        eyebrow="Location Scouting & Logistics"
        title="Locations & Permits"
        subtitle="Bind script sluglines directly to real-world locations, track permit approvals, basecamp logistics, golden hour windows, and auto-calculated fees."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              const id = addLocation({ name: 'New Location' });
              setSelectedId(id);
            }}
          >
            <Plus className="w-4 h-4" /> Add Location
          </Button>
        }
      />

      {project.locations.length === 0 ? (
        <EmptyState
          icon={<MapPin className="w-6 h-6" />}
          title="No Locations Yet"
          description="Add filming locations to bind sluglines, manage permits, and plan shoot days."
          action={
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                const id = addLocation({ name: 'New Location' });
                setSelectedId(id);
              }}
            >
              <Plus className="w-4 h-4" /> Add First Location
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Location List */}
          <div className="lg:col-span-4 space-y-2.5 h-fit">
            {project.locations.map((loc) => {
              const ls = analytics.locationStats.find((x) => x.locationId === loc.id);
              const sel = loc.id === active?.id;
              return (
                <Card
                  key={loc.id}
                  onClick={() => setSelectedId(loc.id)}
                  className={`p-4 space-y-2 min-w-0 ${sel ? 'ring-2 ring-[var(--accent-primary)]' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-ui text-[10px] font-bold truncate" style={{ color: loc.color }}>
                      {loc.scriptName}
                    </span>
                    <Badge tone={PERMIT_TONE[loc.permitStatus]} className="shrink-0">{loc.permitStatus}</Badge>
                  </div>
                  <div className="font-semibold text-[14px] text-[var(--ink-primary)] truncate">{loc.name}</div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">{loc.address || loc.city || 'No address yet'}</div>
                  <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between font-mono-ui text-[10px] text-[var(--ink-secondary)]">
                    <span>{ls?.sceneCount || 0} sc · {formatEighths(ls?.totalEighths || 0)}p</span>
                    <span>{formatMoney(ls?.estimatedFee || 0, project.meta.currency)}</span>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Active Location Dossier */}
          {active && (
            <Card className="lg:col-span-8 p-4 sm:p-6 space-y-5 min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <Badge color={active.color}>{active.type.toUpperCase()}</Badge>
                    {active.riskLevel === 'high' && (
                      <Badge tone="danger">
                        <ShieldAlert className="w-3 h-3" /> High Risk
                      </Badge>
                    )}
                  </div>
                  <h2 className="font-display text-2xl sm:text-4xl text-[var(--ink-primary)] leading-tight break-words">
                    {active.name}
                  </h2>
                  <div className="text-xs text-[var(--ink-muted)] mt-1">
                    {activeStats?.sceneCount || 0} linked scenes · {formatEighths(activeStats?.totalEighths || 0)} pgs · Est. total {formatMoney(activeStats?.estimatedFee || 0, project.meta.currency)}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  aria-label={`Delete location ${active.name}`}
                  title="Delete location"
                  onClick={() => {
                    if (confirm(`Delete location "${active.name}"?`)) {
                      deleteLocation(active.id);
                      setSelectedId(null);
                    }
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <Field label="Location Name">
                  <Input value={active.name} onChange={(e) => updateLocation(active.id, { name: e.target.value })} />
                </Field>
                <Field label="Script Slugline Name">
                  <Input value={active.scriptName} onChange={(e) => updateLocation(active.id, { scriptName: e.target.value.toUpperCase() })} />
                </Field>
                <Field label="Permit Status">
                  <Select className="w-full" value={active.permitStatus} onChange={(e) => updateLocation(active.id, { permitStatus: e.target.value as PermitStatus })}>
                    {(['scouting', 'pending', 'approved', 'locked', 'denied', 'wrapped'] as PermitStatus[]).map((p) => (
                      <option key={p} value={p}>{p.toUpperCase()}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Type">
                  <Select className="w-full" value={active.type} onChange={(e) => updateLocation(active.id, { type: e.target.value as ProductionLocation['type'] })}>
                    {['interior', 'exterior', 'mixed', 'stage', 'virtual'].map((t) => (
                      <option key={t} value={t}>{t.toUpperCase()}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Daily Fee">
                  <Input type="number" value={active.dailyFee} onChange={(e) => updateLocation(active.id, { dailyFee: Number(e.target.value) })} />
                </Field>
                <Field label="Permit Cost">
                  <Input type="number" value={active.permitCost} onChange={(e) => updateLocation(active.id, { permitCost: Number(e.target.value) })} />
                </Field>
                <Field label="Address" className="sm:col-span-2">
                  <Input value={active.address} onChange={(e) => updateLocation(active.id, { address: e.target.value })} />
                </Field>
                <Field label="Risk Level">
                  <Select className="w-full" value={active.riskLevel} onChange={(e) => updateLocation(active.id, { riskLevel: e.target.value as any })}>
                    <option value="low">LOW</option>
                    <option value="medium">MEDIUM</option>
                    <option value="high">HIGH</option>
                  </Select>
                </Field>
                <Field label="Owner / Contact">
                  <Input value={active.ownerName} onChange={(e) => updateLocation(active.id, { ownerName: e.target.value })} />
                </Field>
                <Field label="Phone">
                  <Input value={active.ownerPhone} onChange={(e) => updateLocation(active.id, { ownerPhone: e.target.value })} />
                </Field>
                <Field label="GPS / Coordinates">
                  <Input value={active.coordinates} onChange={(e) => updateLocation(active.id, { coordinates: e.target.value })} />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Field label="Best Light / Golden Hour">
                  <Input value={active.bestLightTime} onChange={(e) => updateLocation(active.id, { bestLightTime: e.target.value })} />
                </Field>
                <Field label="Power & Generator Notes">
                  <Input value={active.powerNotes} onChange={(e) => updateLocation(active.id, { powerNotes: e.target.value })} />
                </Field>
                <Field label="Sound & Traffic Notes">
                  <Input value={active.soundNotes} onChange={(e) => updateLocation(active.id, { soundNotes: e.target.value })} />
                </Field>
                <Field label="Parking & Basecamp">
                  <Input value={active.parkingNotes} onChange={(e) => updateLocation(active.id, { parkingNotes: e.target.value })} />
                </Field>
                <Field label="Weather Backup Plan">
                  <Input value={active.weatherBackup} onChange={(e) => updateLocation(active.id, { weatherBackup: e.target.value })} />
                </Field>
                <Field label="Access Restrictions">
                  <Input value={active.accessRestrictions} onChange={(e) => updateLocation(active.id, { accessRestrictions: e.target.value })} />
                </Field>
              </div>

              <Field label="Visual Description & Scouting Notes">
                <Textarea rows={3} value={active.description} onChange={(e) => updateLocation(active.id, { description: e.target.value })} />
              </Field>

              <MediaGallery
                entityKind="location"
                entityId={active.id}
                title="Location Scouting Photos & Permits"
                accept="image/*,application/pdf"
              />

              <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
                <div className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  Scenes Shot Here ({linkedScenes.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {linkedScenes.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => navigateToEntity('scene', sc.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] hover:border-[var(--accent-primary)] transition-colors text-xs font-medium cursor-pointer"
                    >
                      <span className="font-mono-ui font-bold">SC {sc.number}</span>
                      {sc.title}
                      <ExternalLink className="w-3 h-3 text-[var(--accent-teal)]" />
                    </button>
                  ))}
                  {linkedScenes.length === 0 && (
                    <div className="w-full rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)]/35 px-4 py-3 text-xs text-[var(--ink-muted)]">
                      No scenes assigned yet. Assign this location to scenes inside the Screenplay Inspector.
                    </div>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
