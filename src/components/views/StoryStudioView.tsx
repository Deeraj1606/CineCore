import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  FileText,
  Mic,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { DocCategory, StoryBeat } from '../../types/cinecore';
import { countWords } from '../../utils/screenplay';
import { Badge, Button, Card, Field, Input, PageHeader, Select, Textarea } from '../common/ui';
import { DictationDock } from '../editor/DictationDock';

export function StoryStudioView() {
  const project = useActiveProject();
  const {
    updateMeta,
    selectedDocId,
    setSelectedDocId,
    addDocument,
    updateDocument,
    deleteDocument,
    addBeat,
    updateBeat,
    deleteBeat,
    navigateToEntity,
  } = useCineCoreStore();

  const [tab, setTab] = useState<'story' | 'paragraphs' | 'beats'>('paragraphs');
  const [docSearch, setDocSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [dictOpen, setDictOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState<{ trigger: '@' | '#'; q: string } | null>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const filteredDocs = useMemo(() => {
    const q = docSearch.toLowerCase();
    return project.documents.filter((d) => {
      if (catFilter !== 'all' && d.category !== catFilter) return false;
      if (!q) return true;
      return `${d.title} ${d.content} ${d.tags.join(' ')}`.toLowerCase().includes(q);
    });
  }, [project.documents, docSearch, catFilter]);

  const activeDoc =
    project.documents.find((d) => d.id === selectedDocId) || project.documents[0] || null;

  const docWords = activeDoc ? countWords(activeDoc.content) : 0;
  const readMins = Math.max(1, Math.round(docWords / 220));

  const linkSuggestions = useMemo(() => {
    if (!mentionQuery) return [];
    const q = mentionQuery.q.toLowerCase();
    if (mentionQuery.trigger === '@') {
      return [
        ...project.characters
          .filter((c) => !q || c.name.toLowerCase().includes(q))
          .map((c) => ({ kind: 'character' as const, id: c.id, label: c.name, sub: 'Character' })),
        ...project.locations
          .filter((l) => !q || l.name.toLowerCase().includes(q))
          .map((l) => ({ kind: 'location' as const, id: l.id, label: l.scriptName, sub: 'Location' })),
      ].slice(0, 7);
    }
    return project.props
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .map((p) => ({ kind: 'prop' as const, id: p.id, label: p.name, sub: p.category }))
      .slice(0, 7);
  }, [mentionQuery, project]);

  const insertLinkToken = (token: { kind: 'character' | 'location' | 'prop'; id: string; label: string }) => {
    if (!activeDoc || !mentionQuery) return;
    const prefix = mentionQuery.trigger;
    const re = new RegExp(`\\${prefix}[a-zA-Z0-9 _-]*$`);
    const cursor = editorRef.current?.selectionStart ?? activeDoc.content.length;
    const before = activeDoc.content.slice(0, cursor).replace(re, `${prefix}${token.label} `);
    const after = activeDoc.content.slice(cursor);
    const exists = activeDoc.linkedEntityRefs.some((r) => r.kind === token.kind && r.id === token.id);
    updateDocument(activeDoc.id, {
      content: before + after,
      linkedEntityRefs: exists
        ? activeDoc.linkedEntityRefs
        : [...activeDoc.linkedEntityRefs, { kind: token.kind, id: token.id }],
    });
    setMentionQuery(null);
    editorRef.current?.focus();
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Narrative Development"
        title="Story & Paragraph Studio"
        subtitle="Craft your story bible, logline, treatment, long-form prose chapters with @/# dynamic links & dictation, and link structural beats directly to screenplay scenes."
        actions={
          <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-1">
            {(
              [
                ['paragraphs', 'Paragraph Writing'],
                ['story', 'Story Description'],
                ['beats', `Beat Sheet (${project.beats.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  tab === id
                    ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      {tab === 'paragraphs' && (
        <div className="space-y-4">
          {dictOpen && activeDoc && (
            <Card className="overflow-hidden">
              <DictationDock
                mode="prose"
                onPlainText={(text) => {
                  const sep = activeDoc.content && !/\s$/.test(activeDoc.content) ? ' ' : '';
                  updateDocument(activeDoc.id, { content: activeDoc.content + sep + text });
                }}
                onClose={() => setDictOpen(false)}
              />
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[580px]">
            {/* Left Doc Shelf */}
            <Card className="lg:col-span-4 p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
                  <input
                    value={docSearch}
                    onChange={(e) => setDocSearch(e.target.value)}
                    placeholder="Search documents…"
                    className="w-full pl-8 pr-2 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>
                <Button size="sm" variant="primary" onClick={() => addDocument({ title: 'New Chapter' })}>
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>

              <Select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="text-xs w-full">
                <option value="all">All Document Types</option>
                {(['treatment', 'synopsis', 'chapter', 'worldbuilding', 'research', 'director_note', 'pitch'] as DocCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {c.replace('_', ' ').toUpperCase()}
                  </option>
                ))}
              </Select>

              <div className="flex-1 overflow-y-auto space-y-1.5">
                {filteredDocs.map((doc) => {
                  const selected = doc.id === activeDoc?.id;
                  return (
                    <button
                      key={doc.id}
                      onClick={() => setSelectedDocId(doc.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="neutral">{doc.category.replace('_', ' ')}</Badge>
                        {doc.favorite && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />}
                      </div>
                      <div className="font-semibold text-[13px] text-[var(--ink-primary)] mt-1.5 truncate">
                        {doc.title}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)] line-clamp-2 mt-0.5">
                        {doc.content || 'Empty draft…'}
                      </div>
                      <div className="font-mono-ui text-[9px] text-[var(--ink-muted)] mt-2">
                        {countWords(doc.content)} words · {doc.linkedEntityRefs.length} links
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Right Rich Paragraph Editor */}
            <Card className="lg:col-span-8 p-5 sm:p-7 flex flex-col gap-4 relative">
              {activeDoc ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2">
                      <Select
                        className="text-xs"
                        value={activeDoc.category}
                        onChange={(e) =>
                          updateDocument(activeDoc.id, { category: e.target.value as DocCategory })
                        }
                      >
                        {(['treatment', 'synopsis', 'chapter', 'worldbuilding', 'research', 'director_note', 'pitch'] as DocCategory[]).map((c) => (
                          <option key={c} value={c}>
                            {c.replace('_', ' ').toUpperCase()}
                          </option>
                        ))}
                      </Select>
                      <button
                        onClick={() => updateDocument(activeDoc.id, { favorite: !activeDoc.favorite })}
                        className="p-1.5 rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
                        title="Pin document"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            activeDoc.favorite ? 'fill-amber-400 text-amber-400' : 'text-[var(--ink-muted)]'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono-ui text-[10px] text-[var(--ink-muted)]">
                        {docWords} words · ~{readMins} min read
                      </span>
                      <Button
                        size="sm"
                        variant={dictOpen ? 'primary' : 'secondary'}
                        onClick={() => setDictOpen((v) => !v)}
                      >
                        <Mic className="w-3.5 h-3.5" /> Dictate
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (confirm(`Delete "${activeDoc.title}"?`)) deleteDocument(activeDoc.id);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                      </Button>
                    </div>
                  </div>

                  <input
                    value={activeDoc.title}
                    onChange={(e) => updateDocument(activeDoc.id, { title: e.target.value })}
                    className="font-display text-3xl sm:text-4xl bg-transparent focus:outline-none text-[var(--ink-primary)]"
                    placeholder="Document Title"
                  />

                  <div className="relative flex-1 flex flex-col">
                    <textarea
                      ref={editorRef}
                      value={activeDoc.content}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateDocument(activeDoc.id, { content: val });
                        const before = val.slice(0, e.target.selectionStart || val.length);
                        const atM = before.match(/(?:^|\s)@([a-zA-Z0-9 _-]*)$/);
                        const hashM = before.match(/(?:^|\s)#([a-zA-Z0-9 _-]*)$/);
                        if (atM) setMentionQuery({ trigger: '@', q: atM[1] });
                        else if (hashM) setMentionQuery({ trigger: '#', q: hashM[1] });
                        else setMentionQuery(null);
                      }}
                      placeholder="Write paragraphs freely. Type @ to link a Character or Location, or # to link a Prop or Asset…"
                      className="flex-1 min-h-[360px] w-full bg-transparent text-[15px] leading-[1.8] text-[var(--ink-primary)] focus:outline-none resize-none font-serif"
                    />

                    {mentionQuery && linkSuggestions.length > 0 && (
                      <div className="absolute bottom-4 left-0 w-64 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 shadow-xl z-20">
                        <div className="font-mono-ui text-[9px] uppercase tracking-wider text-[var(--ink-muted)] px-2 py-1">
                          Link {mentionQuery.trigger === '@' ? 'Person / Location' : 'Prop / Asset'}
                        </div>
                        {linkSuggestions.map((sug) => (
                          <button
                            key={`${sug.kind}_${sug.id}`}
                            onClick={() => insertLinkToken(sug)}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--accent-primary-soft)] text-xs flex items-center justify-between cursor-pointer"
                          >
                            <span className="font-semibold">{sug.label}</span>
                            <span className="text-[10px] text-[var(--ink-muted)]">{sug.sub}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Linked Entity Chips + Tags */}
                  <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-ui text-[10px] uppercase text-[var(--ink-muted)] mr-1">
                        Linked:
                      </span>
                      {activeDoc.linkedEntityRefs.map((ref) => {
                        const label =
                          ref.kind === 'character'
                            ? project.characters.find((c) => c.id === ref.id)?.name
                            : ref.kind === 'location'
                            ? project.locations.find((l) => l.id === ref.id)?.name
                            : project.props.find((p) => p.id === ref.id)?.name;
                        if (!label) return null;
                        return (
                          <button
                            key={`${ref.kind}_${ref.id}`}
                            onClick={() => navigateToEntity(ref.kind, ref.id)}
                            className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] cursor-pointer hover:opacity-80"
                          >
                            {label}
                          </button>
                        );
                      })}
                      {activeDoc.linkedEntityRefs.length === 0 && (
                        <span className="text-[11px] text-[var(--ink-muted)]">
                          Type @ or # in prose to create dynamic links.
                        </span>
                      )}
                    </div>
                    <input
                      value={activeDoc.tags.join(', ')}
                      onChange={(e) =>
                        updateDocument(activeDoc.id, {
                          tags: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="tags, comma, separated"
                      className="text-xs px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] w-52 focus:outline-none focus:border-[var(--accent-primary)]"
                    />
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center flex-1 text-center py-12">
                  <FileText className="w-8 h-8 text-[var(--ink-muted)] mb-2" />
                  <p className="text-sm text-[var(--ink-secondary)]">Create a document to start writing.</p>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === 'story' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card className="p-6 space-y-4">
            <h2 className="font-display text-2xl text-[var(--ink-primary)] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[var(--accent-primary)]" />
              Core Identity & Logline
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Film / Series Title">
                <Input
                  value={project.meta.title}
                  onChange={(e) => updateMeta({ title: e.target.value.toUpperCase() })}
                />
              </Field>
              <Field label="Subtitle">
                <Input
                  value={project.meta.subtitle}
                  onChange={(e) => updateMeta({ subtitle: e.target.value })}
                />
              </Field>
              <Field label="Format">
                <Select
                  className="w-full"
                  value={project.meta.format}
                  onChange={(e) => updateMeta({ format: e.target.value as any })}
                >
                  {['Feature Film', 'Short Film', 'Pilot / Series', 'Web Series', 'Documentary', 'Stage Play'].map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Primary Genre">
                <Input value={project.meta.genre} onChange={(e) => updateMeta({ genre: e.target.value })} />
              </Field>
              <Field label="Subgenre">
                <Input value={project.meta.subgenre} onChange={(e) => updateMeta({ subgenre: e.target.value })} />
              </Field>
              <Field label="Target Runtime (min)">
                <Input
                  type="number"
                  value={project.meta.targetMinutes}
                  onChange={(e) => updateMeta({ targetMinutes: Number(e.target.value) })}
                />
              </Field>
            </div>
            <Field label="Logline">
              <Textarea
                rows={4}
                value={project.meta.logline}
                onChange={(e) => updateMeta({ logline: e.target.value })}
                placeholder="Protagonist + inciting incident + central conflict + stakes..."
              />
            </Field>
            <Field label="Elevator Pitch">
              <Textarea
                rows={2}
                value={project.meta.elevatorPitch}
                onChange={(e) => updateMeta({ elevatorPitch: e.target.value })}
              />
            </Field>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="font-display text-2xl text-[var(--ink-primary)]">
              Theme, Tone & Credits
            </h2>
            <Field label="Premise / Central Question">
              <Textarea
                rows={3}
                value={project.meta.premise}
                onChange={(e) => updateMeta({ premise: e.target.value })}
              />
            </Field>
            <Field label="Core Theme">
              <Textarea
                rows={2}
                value={project.meta.theme}
                onChange={(e) => updateMeta({ theme: e.target.value })}
              />
            </Field>
            <Field label="Tone & Emotional Palette">
              <Input value={project.meta.tone} onChange={(e) => updateMeta({ tone: e.target.value })} />
            </Field>
            <Field label="Visual & Sound Style">
              <Textarea
                rows={2}
                value={project.meta.visualStyle}
                onChange={(e) => updateMeta({ visualStyle: e.target.value })}
              />
            </Field>
            <Field label="Comparable Films (Comps)">
              <Input value={project.meta.comps} onChange={(e) => updateMeta({ comps: e.target.value })} />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Written By">
                <Input value={project.meta.writtenBy} onChange={(e) => updateMeta({ writtenBy: e.target.value })} />
              </Field>
              <Field label="Director">
                <Input value={project.meta.director} onChange={(e) => updateMeta({ director: e.target.value })} />
              </Field>
              <Field label="Producer">
                <Input value={project.meta.producer} onChange={(e) => updateMeta({ producer: e.target.value })} />
              </Field>
            </div>
          </Card>
        </div>
      )}

      {tab === 'beats' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--ink-secondary)]">Template:</span>
              <Select
                className="text-xs"
                value={project.meta.beatTemplate}
                onChange={(e) => updateMeta({ beatTemplate: e.target.value as any })}
              >
                {['Save the Cat', 'Three-Act', 'Hero Journey', 'Custom'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
            </div>
            <Button variant="primary" size="sm" onClick={() => addBeat()}>
              <Plus className="w-3.5 h-3.5" /> Add Beat
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {project.beats
              .slice()
              .sort((a, b) => a.targetPercent - b.targetPercent)
              .map((beat: StoryBeat) => (
                <Card
                  key={beat.id}
                  className="p-4 flex flex-col gap-3"
                  style={{ borderTop: `4px solid ${beat.color}` } as any}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-ui text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--bg-subtle)]">
                      ACT {beat.act} · {beat.targetPercent}%
                    </span>
                    <Select
                      className="text-[10px] py-0.5 px-1.5"
                      value={beat.status}
                      onChange={(e) => updateBeat(beat.id, { status: e.target.value as StoryBeat['status'] })}
                    >
                      <option value="idea">Idea</option>
                      <option value="outlined">Outlined</option>
                      <option value="drafted">Drafted</option>
                      <option value="locked">Locked</option>
                    </Select>
                  </div>
                  <Input
                    value={beat.title}
                    onChange={(e) => updateBeat(beat.id, { title: e.target.value })}
                    className="font-semibold"
                  />
                  <Textarea
                    rows={4}
                    value={beat.summary}
                    onChange={(e) => updateBeat(beat.id, { summary: e.target.value })}
                    placeholder="Beat description..."
                    className="text-xs flex-1 leading-relaxed"
                  />
                  <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
                    <div className="font-mono-ui text-[9px] uppercase text-[var(--ink-muted)]">
                      Linked Scenes
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {project.scenes.map((sc) => {
                        const linked = beat.sceneIds.includes(sc.id);
                        return (
                          <button
                            key={sc.id}
                            onClick={() => {
                              const next = linked
                                ? beat.sceneIds.filter((id) => id !== sc.id)
                                : [...beat.sceneIds, sc.id];
                              updateBeat(beat.id, { sceneIds: next });
                            }}
                            className={`font-mono-ui text-[10px] px-1.5 py-0.5 rounded cursor-pointer border ${
                              linked
                                ? 'bg-[var(--accent-primary)] text-white border-transparent'
                                : 'bg-[var(--bg-elevated)] text-[var(--ink-muted)] border-[var(--border-subtle)]'
                            }`}
                            title={sc.title}
                          >
                            S{sc.number}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      onClick={() => deleteBeat(beat.id)}
                      className="text-[11px] text-[var(--ink-muted)] hover:text-red-500 cursor-pointer flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Remove
                    </button>
                  </div>
                </Card>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
