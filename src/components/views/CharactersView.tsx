import { useMemo, useState } from 'react';
import {
  Activity,
  ExternalLink,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { CharacterProfile, CharacterRelationship, RoleTier } from '../../types/cinecore';
import { computeProjectAnalytics } from '../../utils/analytics';
import { makeId } from '../../utils/id';
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Textarea } from '../common/ui';
import { MediaGallery } from '../common/MediaGallery';

export function CharactersView() {
  const project = useActiveProject();
  const {
    selectedCharacterId,
    setSelectedCharacterId,
    addCharacter,
    updateCharacter,
    deleteCharacter,
    navigateToEntity,
    setActivePage,
  } = useCineCoreStore();

  const analytics = useMemo(() => computeProjectAnalytics(project), [project]);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [subTab, setSubTab] = useState<'profile' | 'psychology' | 'relations' | 'dialogue'>('profile');
  const [newRelTarget, setNewRelTarget] = useState('');
  const [newRelType, setNewRelType] = useState('Ally');
  const [newRelDyn, setNewRelDyn] = useState<CharacterRelationship['dynamic']>('ally');

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return project.characters.filter((c) => {
      if (tierFilter !== 'all' && c.roleTier !== tierFilter) return false;
      if (!q) return true;
      return `${c.name} ${c.occupation} ${c.archetype} ${c.tagline}`.toLowerCase().includes(q);
    });
  }, [project.characters, search, tierFilter]);

  const active =
    project.characters.find((c) => c.id === selectedCharacterId) || project.characters[0] || null;
  const activeStats = active
    ? analytics.characterStats.find((cs) => cs.characterId === active.id)
    : undefined;

  const relationColors: Record<CharacterRelationship['dynamic'], string> = {
    ally: '#2f7454',
    conflict: '#c84b31',
    mentor: '#1e656d',
    romantic: '#b83b5e',
    family: '#c98512',
    rival: '#6b4e96',
    neutral: '#82786d',
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Character Bible"
        title="Character Descriptions"
        subtitle="Deep dossiers linking psychology, voice patterns, physical traits, cast actors, relationship webs, and live screenplay dialogue extracted automatically."
        actions={
          <>
            <Button variant="secondary" onClick={() => setActivePage('arcs')}>
              <Activity className="w-4 h-4" /> Open Character Arcs
            </Button>
            <Button variant="primary" onClick={() => addCharacter()}>
              <Plus className="w-4 h-4" /> New Character
            </Button>
          </>
        }
      />

      {project.characters.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No Characters Yet"
          description="Create your first character dossier or type a CHARACTER block inside the screenplay editor."
          action={<Button variant="primary" onClick={() => addCharacter()}><Plus className="w-4 h-4" /> Create Character</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Character Roster */}
          <Card className="lg:col-span-4 p-4 space-y-3 h-fit">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search characters…"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <Select className="w-full text-xs" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
              <option value="all">All Role Tiers</option>
              {(['lead', 'supporting', 'recurring', 'cameo', 'voice'] as RoleTier[]).map((t) => (
                <option key={t} value={t}>{t.toUpperCase()}</option>
              ))}
            </Select>
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {filtered.map((ch) => {
                const cs = analytics.characterStats.find((x) => x.characterId === ch.id);
                const actor = project.actors.find((a) => a.id === ch.actorId);
                const sel = ch.id === active?.id;
                return (
                  <button
                    key={ch.id}
                    onClick={() => setSelectedCharacterId(ch.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                      sel
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white font-display text-xl shrink-0"
                      style={{ backgroundColor: ch.color }}
                    >
                      {ch.name.slice(0, 1)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[13px] truncate">{ch.name}</span>
                        <Badge color={ch.color}>{ch.roleTier}</Badge>
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)] truncate mt-0.5">
                        {ch.occupation || ch.archetype || 'No archetype yet'}
                      </div>
                      <div className="font-mono-ui text-[9.5px] text-[var(--ink-secondary)] mt-1.5 flex items-center gap-2">
                        <span>{cs?.sceneCount || 0} sc</span>
                        <span>· {cs?.dialogueLines || 0} lines</span>
                        <span>· {cs?.sharePercent || 0}%</span>
                        {actor && <span className="text-[var(--accent-teal)] truncate">· {actor.name}</span>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Right Dossier Editor */}
          {active && (
            <Card className="lg:col-span-8 p-6 space-y-5">
              {/* Top Dossier Banner */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-4">
                  <div
                    className="w-16 h-16 rounded-2xl flex items-center justify-center text-white font-display text-4xl shadow-md"
                    style={{ backgroundColor: active.color }}
                  >
                    {active.name.slice(0, 1)}
                  </div>
                  <div>
                    <input
                      value={active.name}
                      onChange={(e) => updateCharacter(active.id, { name: e.target.value.toUpperCase() })}
                      className="font-display text-4xl bg-transparent focus:outline-none text-[var(--ink-primary)] tracking-tight leading-none"
                    />
                    <div className="text-xs text-[var(--ink-secondary)] mt-1">
                      {active.occupation || 'Role'} · {active.age ? `Age ${active.age}` : 'Age TBD'} ·{' '}
                      {activeStats?.sceneCount || 0} scenes · {activeStats?.wordCount || 0} spoken words ({activeStats?.sharePercent || 0}% share)
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => { setSelectedCharacterId(active.id); setActivePage('arcs'); }}>
                    <Activity className="w-3.5 h-3.5" /> View Arc
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      if (confirm(`Delete character ${active.name}?`)) deleteCharacter(active.id);
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              {/* Sub-tabs */}
              <div className="flex gap-1 border-b border-[var(--border-subtle)]">
                {(
                  [
                    ['profile', 'Description & Cast'],
                    ['psychology', 'Psychology & Voice'],
                    ['relations', `Relationships (${active.relationships.length})`],
                    ['dialogue', `Script Lines (${activeStats?.dialogueLines || 0})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setSubTab(id)}
                    className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      subTab === id
                        ? 'border-[var(--accent-primary)] text-[var(--accent-primary)]'
                        : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {subTab === 'profile' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="Role Tier">
                      <Select
                        className="w-full"
                        value={active.roleTier}
                        onChange={(e) => updateCharacter(active.id, { roleTier: e.target.value as RoleTier })}
                      >
                        {(['lead', 'supporting', 'recurring', 'cameo', 'voice'] as RoleTier[]).map((r) => (
                          <option key={r} value={r}>{r.toUpperCase()}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Age">
                      <Input value={active.age} onChange={(e) => updateCharacter(active.id, { age: e.target.value })} />
                    </Field>
                    <Field label="Gender">
                      <Input value={active.gender} onChange={(e) => updateCharacter(active.id, { gender: e.target.value })} />
                    </Field>
                    <Field label="Occupation">
                      <Input value={active.occupation} onChange={(e) => updateCharacter(active.id, { occupation: e.target.value })} />
                    </Field>
                    <Field label="Archetype">
                      <Input value={active.archetype} onChange={(e) => updateCharacter(active.id, { archetype: e.target.value })} />
                    </Field>
                    <Field label="Assigned Actor">
                      <Select
                        className="w-full"
                        value={active.actorId || ''}
                        onChange={(e) => updateCharacter(active.id, { actorId: e.target.value || null })}
                      >
                        <option value="">— Uncast —</option>
                        {project.actors.map((a) => (
                          <option key={a.id} value={a.id}>{a.name} ({a.status})</option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  <Field label="One-Line Tagline">
                    <Input value={active.tagline} onChange={(e) => updateCharacter(active.id, { tagline: e.target.value })} />
                  </Field>
                  <Field label="Physical Description">
                    <Textarea rows={3} value={active.physicalDescription} onChange={(e) => updateCharacter(active.id, { physicalDescription: e.target.value })} />
                  </Field>
                  <Field label="Wardrobe & Color Palette">
                    <Textarea rows={2} value={active.wardrobePalette} onChange={(e) => updateCharacter(active.id, { wardrobePalette: e.target.value })} />
                  </Field>
                  <Field label="Backstory">
                    <Textarea rows={4} value={active.backstory} onChange={(e) => updateCharacter(active.id, { backstory: e.target.value })} />
                  </Field>
                  <Field label="Aliases (comma separated, auto-linked in script)">
                    <Input
                      value={active.aliases.join(', ')}
                      onChange={(e) =>
                        updateCharacter(active.id, {
                          aliases: e.target.value.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
                        })
                      }
                    />
                  </Field>
                  <MediaGallery
                    entityKind="character"
                    entityId={active.id}
                    title="Character Portraits & Lookbook"
                    accept="image/*"
                  />
                </div>
              )}

              {subTab === 'psychology' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="External Want (Goal)">
                    <Textarea rows={3} value={active.want} onChange={(e) => updateCharacter(active.id, { want: e.target.value })} />
                  </Field>
                  <Field label="Internal Need (True Growth)">
                    <Textarea rows={3} value={active.need} onChange={(e) => updateCharacter(active.id, { need: e.target.value })} />
                  </Field>
                  <Field label="Ghost / Core Wound">
                    <Textarea rows={3} value={active.wound} onChange={(e) => updateCharacter(active.id, { wound: e.target.value })} />
                  </Field>
                  <Field label="Fatal Flaw">
                    <Textarea rows={3} value={active.fatalFlaw} onChange={(e) => updateCharacter(active.id, { fatalFlaw: e.target.value })} />
                  </Field>
                  <Field label="Deepest Secret">
                    <Textarea rows={2} value={active.secret} onChange={(e) => updateCharacter(active.id, { secret: e.target.value })} />
                  </Field>
                  <Field label="Moral Compass">
                    <Textarea rows={2} value={active.moralCompass} onChange={(e) => updateCharacter(active.id, { moralCompass: e.target.value })} />
                  </Field>
                  <Field label="Speech Pattern & Voice" className="sm:col-span-2">
                    <Textarea rows={2} value={active.speechPattern} onChange={(e) => updateCharacter(active.id, { speechPattern: e.target.value })} />
                  </Field>
                  <Field label="Signature Phrases (comma separated)" className="sm:col-span-2">
                    <Input
                      value={active.catchphrases.join(', ')}
                      onChange={(e) =>
                        updateCharacter(active.id, {
                          catchphrases: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        })
                      }
                    />
                  </Field>
                  <Field label="Director Notes" className="sm:col-span-2">
                    <Textarea rows={2} value={active.notes} onChange={(e) => updateCharacter(active.id, { notes: e.target.value })} />
                  </Field>
                </div>
              )}

              {subTab === 'relations' && (
                <div className="space-y-4">
                  {/* Interactive Radial Relationship Map */}
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                    <svg viewBox="0 0 540 240" className="w-full h-56">
                      {active.relationships.map((rel, i) => {
                        const target = project.characters.find((c) => c.id === rel.targetCharacterId);
                        if (!target) return null;
                        const angle = (i / Math.max(active.relationships.length, 1)) * Math.PI * 2 - Math.PI / 2;
                        const tx = 270 + Math.cos(angle) * 165;
                        const ty = 120 + Math.sin(angle) * 82;
                        const col = relationColors[rel.dynamic];
                        const pillW = Math.max(76, Math.min(138, rel.relationType.length * 5.8 + 18));
                        return (
                          <g key={rel.id}>
                            <line x1="270" y1="120" x2={tx} y2={ty} stroke={col} strokeWidth={1.5 + rel.intensity * 0.2} strokeOpacity="0.7" />
                            <rect x={(270 + tx) / 2 - pillW / 2} y={(120 + ty) / 2 - 10} width={pillW} height="20" rx="10" fill="var(--bg-surface)" stroke={col} strokeWidth="1" />
                            <text x={(270 + tx) / 2} y={(120 + ty) / 2 + 3.5} textAnchor="middle" fontSize="8.5" fontWeight="600" fill={col}>
                              {rel.relationType}
                            </text>
                            <g className="cursor-pointer" onClick={() => setSelectedCharacterId(target.id)}>
                              <circle cx={tx} cy={ty} r="22" fill={target.color} />
                              <text x={tx} y={ty + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="white">
                                {target.name.slice(0, 8)}
                              </text>
                            </g>
                          </g>
                        );
                      })}
                      <circle cx="270" cy="120" r="28" fill={active.color} stroke="var(--bg-surface)" strokeWidth="4" />
                      <text x="270" y="124" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="white">
                        {active.name.slice(0, 9)}
                      </text>
                    </svg>
                  </div>

                  {/* Add Relationship Row */}
                  <div className="flex flex-wrap gap-2 items-center p-3 rounded-xl bg-[var(--bg-subtle)]">
                    <Select value={newRelTarget} onChange={(e) => setNewRelTarget(e.target.value)} className="text-xs flex-1 min-w-[140px]">
                      <option value="">Select character…</option>
                      {project.characters
                        .filter((c) => c.id !== active.id)
                        .map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </Select>
                    <Input
                      value={newRelType}
                      onChange={(e) => setNewRelType(e.target.value)}
                      placeholder="Dynamic (e.g., Rival)"
                      className="text-xs w-40"
                    />
                    <Select value={newRelDyn} onChange={(e) => setNewRelDyn(e.target.value as any)} className="text-xs">
                      {Object.keys(relationColors).map((k) => (
                        <option key={k} value={k}>{k.toUpperCase()}</option>
                      ))}
                    </Select>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        if (!newRelTarget) return;
                        const next: CharacterRelationship[] = [
                          ...active.relationships,
                          {
                            id: makeId('rel'),
                            targetCharacterId: newRelTarget,
                            relationType: newRelType || 'Connected',
                            dynamic: newRelDyn,
                            intensity: 7,
                            description: '',
                          },
                        ];
                        updateCharacter(active.id, { relationships: next });
                        setNewRelTarget('');
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </Button>
                  </div>

                  <div className="space-y-2">
                    {active.relationships.map((rel) => {
                      const target = project.characters.find((c: CharacterProfile) => c.id === rel.targetCharacterId);
                      return (
                        <div key={rel.id} className="p-3 rounded-xl border border-[var(--border-subtle)] flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm">{target?.name || 'Unknown'}</span>
                              <Badge color={relationColors[rel.dynamic]}>{rel.relationType}</Badge>
                            </div>
                            <input
                              value={rel.description}
                              onChange={(e) =>
                                updateCharacter(active.id, {
                                  relationships: active.relationships.map((r) =>
                                    r.id === rel.id ? { ...r, description: e.target.value } : r
                                  ),
                                })
                              }
                              placeholder="Describe relationship tension & history..."
                              className="w-full text-xs text-[var(--ink-secondary)] bg-transparent focus:outline-none mt-1"
                            />
                          </div>
                          <button
                            onClick={() =>
                              updateCharacter(active.id, {
                                relationships: active.relationships.filter((r) => r.id !== rel.id),
                              })
                            }
                            className="p-1.5 text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {subTab === 'dialogue' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-4 text-xs text-[var(--ink-secondary)] p-3 rounded-xl bg-[var(--bg-subtle)]">
                    <span className="flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <strong>{activeStats?.dialogueLines || 0}</strong> lines
                    </span>
                    <span>
                      <strong>{activeStats?.wordCount || 0}</strong> words
                    </span>
                    <span>
                      Avg <strong>{activeStats?.avgWordsPerLine || 0}</strong> w/line
                    </span>
                    <span>
                      <strong>{activeStats?.sharePercent || 0}%</strong> of all dialogue
                    </span>
                  </div>
                  <div className="space-y-2 max-h-[420px] overflow-y-auto">
                    {activeStats?.dialogueSamples.map((s, idx) => (
                      <button
                        key={idx}
                        onClick={() => navigateToEntity('scene', s.sceneId)}
                        className="w-full text-left p-3 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer bg-[var(--bg-elevated)]"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono-ui text-[var(--accent-teal)] mb-1">
                          <span>SCENE {s.sceneNumber}</span>
                          <span className="flex items-center gap-1">Jump to script <ExternalLink className="w-2.5 h-2.5" /></span>
                        </div>
                        <p className="font-script text-[13.5px] text-[var(--ink-primary)]">“{s.text}”</p>
                      </button>
                    ))}
                    {(!activeStats || activeStats.dialogueSamples.length === 0) && (
                      <div className="text-center py-8 text-xs text-[var(--ink-muted)]">
                        No spoken lines found for {active.name} yet in the screenplay.
                      </div>
                    )}
                  </div>

                  {/* Linked Actor Card */}
                  {active.actorId && (() => {
                    const actor = project.actors.find((a) => a.id === active.actorId);
                    if (!actor) return null;
                    return (
                      <div className="p-3 rounded-xl border border-[var(--accent-teal)]/35 bg-[var(--accent-teal-soft)] flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs">
                          <UserCheck className="w-4 h-4 text-[var(--accent-teal)]" />
                          <span>Cast Actor: <strong>{actor.name}</strong> ({actor.status})</span>
                        </div>
                        <Button size="sm" variant="ghost" onClick={() => setActivePage('cast')}>
                          View Casting →
                        </Button>
                      </div>
                    );
                  })()}
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
