import { useEffect, useState } from 'react';
import { LayoutGrid, Maximize2, Plus, Trash2, X } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { Lookbook, LookbookCard } from '../../types/cinecore';
import { makeId } from '../../utils/id';
import { Button, Card, EmptyState, Input, PageHeader, Select, Textarea } from '../common/ui';
import { MediaGallery } from '../common/MediaGallery';

const GRADIENTS = [
  'linear-gradient(135deg, #0d192c 0%, #1e656d 55%, #f59e0b 100%)',
  'linear-gradient(135deg, #0f0817 0%, #7c3aed 50%, #ec4899 100%)',
  'linear-gradient(135deg, #ff8a00 0%, #f04e37 46%, #e11d74 100%)',
  'linear-gradient(135deg, #061312 0%, #00b894 55%, #0ea5e9 100%)',
  'linear-gradient(135deg, #271a0f 0%, #b45309 50%, #2a9d8f 100%)',
];

export function LookbooksView() {
  const project = useActiveProject();
  const { addLookbook, updateLookbook, deleteLookbook } = useCineCoreStore();
  const list = project.lookbooks || [];
  const [selectedId, setSelectedId] = useState(list[0]?.id || '');
  const [presentOpen, setPresentOpen] = useState(false);

  const active: Lookbook | null = list.find((l) => l.id === selectedId) || list[0] || null;

  useEffect(() => {
    if (!presentOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPresentOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presentOpen]);

  const addCard = () => {
    if (!active) return;
    const card: LookbookCard = {
      id: makeId('lbc'),
      title: `Reference ${active.cards.length + 1}`,
      caption: 'Lighting, lens, or texture reference note.',
      gradient: GRADIENTS[active.cards.length % GRADIENTS.length],
      tag: 'Mood',
    };
    updateLookbook(active.id, { cards: [...active.cards, card] });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 sm:space-y-6 animate-enter">
      <PageHeader
        eyebrow="Visualize · Mood & Pitch"
        title="Lookbooks"
        subtitle="Curate visual tone bibles, color palettes, wardrobe moodboards, and pitch decks synced with Supabase Storage image uploads."
        actions={
          <>
            {active && (
              <Button variant="secondary" onClick={() => setPresentOpen(true)}>
                <Maximize2 className="w-4 h-4" /> Pitch View
              </Button>
            )}
            <Button
              variant="primary"
              onClick={() => {
                const id = addLookbook({ title: `Lookbook ${list.length + 1}` });
                setSelectedId(id);
              }}
            >
              <Plus className="w-4 h-4" /> New Lookbook
            </Button>
          </>
        }
      />

      {list.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid className="w-6 h-6" />}
          title="No Lookbooks Yet"
          description="Create moodboards for lighting, color, costume, or pitch decks."
          action={
            <Button type="button" variant="primary" onClick={() => setSelectedId(addLookbook({ title: 'Visual Tone Bible' }))}>
              <Plus className="w-4 h-4" /> Create Lookbook
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {list.map((lb) => (
              <button
                key={lb.id}
                type="button"
                aria-pressed={lb.id === active?.id}
                onClick={() => setSelectedId(lb.id)}
                className={`px-3.5 py-2 rounded-xl border text-left cursor-pointer transition-all ${
                  lb.id === active?.id
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-xs font-semibold text-[var(--ink-primary)]">{lb.title}</div>
                <div className="text-[10px] text-[var(--ink-muted)]">{lb.category} · {lb.cards.length} plates</div>
              </button>
            ))}
          </div>

          {active && (
            <Card className="p-4 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
                <div className="space-y-2 flex-1 min-w-[220px]">
                  <input
                    value={active.title}
                    aria-label="Lookbook title"
                    onChange={(e) => updateLookbook(active.id, { title: e.target.value })}
                    className="font-display text-2xl sm:text-3xl bg-transparent w-full text-[var(--ink-primary)] rounded-md px-1 -mx-1 focus-ring"
                  />
                  <Textarea
                    rows={2}
                    value={active.description}
                    aria-label="Lookbook description"
                    onChange={(e) => updateLookbook(active.id, { description: e.target.value })}
                    className="text-xs"
                    placeholder="Visual thesis & atmosphere..."
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    className="text-xs"
                    aria-label="Lookbook category"
                    value={active.category}
                    onChange={(e) => updateLookbook(active.id, { category: e.target.value as Lookbook['category'] })}
                  >
                    {['Visual Tone', 'Lighting & Color', 'Wardrobe', 'Production Design', 'Characters', 'Pitch Deck'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </Select>
                  <Select
                    className="text-xs"
                    aria-label="Lookbook layout"
                    value={active.layout}
                    onChange={(e) => updateLookbook(active.id, { layout: e.target.value as Lookbook['layout'] })}
                  >
                    <option value="widescreen">Widescreen 2-Col</option>
                    <option value="grid">Grid 3-Col</option>
                    <option value="editorial">Editorial 1-Col</option>
                  </Select>
                  <Button type="button" size="sm" variant="primary" onClick={addCard}><Plus className="w-3.5 h-3.5" /> Add Plate</Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    aria-label={`Delete lookbook ${active.title}`}
                    title="Delete lookbook"
                    onClick={() => {
                      if (confirm(`Delete lookbook "${active.title}"?`)) {
                        deleteLookbook(active.id);
                        setSelectedId('');
                      }
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              {/* Color Swatch Palette Strip */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Palette:</span>
                {active.palette.map((hex, i) => (
                  <label key={i} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[var(--bg-subtle)] text-[10px] font-mono-ui cursor-pointer">
                    <input
                      type="color"
                      aria-label={`Palette color ${i + 1}`}
                      value={hex}
                      onChange={(e) => {
                        const next = [...active.palette];
                        next[i] = e.target.value;
                        updateLookbook(active.id, { palette: next });
                      }}
                      className="w-4 h-4 rounded-full border-0 bg-transparent cursor-pointer"
                    />
                    {hex.toUpperCase()}
                  </label>
                ))}
              </div>

              {/* Lookbook Plates Grid */}
              {active.cards.length === 0 ? (
                <EmptyState
                  icon={<LayoutGrid className="w-5 h-5" />}
                  title="No Plates Yet"
                  description="Add moodboard reference plates for lighting, color, wardrobe, or visual framing."
                  action={
                    <Button type="button" size="sm" variant="primary" onClick={addCard}>
                      <Plus className="w-3.5 h-3.5" /> Add First Plate
                    </Button>
                  }
                />
              ) : (
                <div
                  className={`grid gap-4 ${
                    active.layout === 'grid'
                      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                      : active.layout === 'editorial'
                      ? 'grid-cols-1'
                      : 'grid-cols-1 md:grid-cols-2'
                  }`}
                >
                  {active.cards.map((card) => (
                    <div key={card.id} className="rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-elevated)] apple-interactive-card">
                      <div
                        className="h-44 relative p-4 flex flex-col justify-between text-white"
                        style={{ background: card.gradient }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide bg-black/40 border border-white/20 text-white backdrop-blur-xs">
                            {card.tag}
                          </span>
                          <button
                            type="button"
                            aria-label={`Delete plate ${card.title}`}
                            title="Delete plate"
                            onClick={() => updateLookbook(active.id, { cards: active.cards.filter((c) => c.id !== card.id) })}
                            className="p-1.5 rounded-full bg-black/45 hover:bg-black/75 text-white cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="font-display text-2xl drop-shadow">{card.title}</div>
                      </div>
                      <div className="p-3.5 space-y-2">
                        <Input
                          value={card.title}
                          aria-label="Plate title"
                          onChange={(e) =>
                            updateLookbook(active.id, {
                              cards: active.cards.map((c) => (c.id === card.id ? { ...c, title: e.target.value } : c)),
                            })
                          }
                          className="py-1 text-xs font-semibold"
                        />
                        <Textarea
                          rows={2}
                          value={card.caption}
                          aria-label="Plate caption"
                          onChange={(e) =>
                            updateLookbook(active.id, {
                              cards: active.cards.map((c) => (c.id === card.id ? { ...c, caption: e.target.value } : c)),
                            })
                          }
                          className="text-[11.5px]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <MediaGallery
                entityKind="lookbook"
                entityId={active.id}
                title="Uploaded Moodboard References & Frames (Supabase)"
                accept="image/*,application/pdf"
              />
            </Card>
          )}
        </div>
      )}

      {/* Pitch Fullscreen Overlay */}
      {presentOpen && active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pitch view: ${active.title}`}
          className="fixed inset-0 z-50 bg-[#09090d] text-white overflow-y-auto p-5 sm:p-10 lg:p-12 space-y-8 sm:space-y-10 animate-enter"
        >
          <div className="flex items-start justify-between gap-4 max-w-6xl mx-auto">
            <div className="min-w-0">
              <div className="font-mono-ui text-xs uppercase tracking-[0.2em] text-amber-400">{project.meta.title} · {active.category}</div>
              <h2 className="font-display text-3xl sm:text-5xl mt-1 break-words">{active.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => setPresentOpen(false)}
              aria-label="Close pitch view"
              title="Close pitch view (Esc)"
              className="p-2 rounded-full shrink-0 hover:bg-white/10 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
          {active.cards.length === 0 ? (
            <div className="max-w-6xl mx-auto rounded-3xl border border-dashed border-white/20 p-12 text-center text-white/70">
              No plates in this lookbook yet. Close Pitch View to add reference plates.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-6xl mx-auto">
              {active.cards.map((card) => (
                <div key={card.id} className="rounded-3xl overflow-hidden border border-white/15">
                  <div className="h-56 sm:h-64 p-5 sm:p-6 flex items-end" style={{ background: card.gradient }}>
                    <div className="font-display text-3xl sm:text-4xl drop-shadow">{card.title}</div>
                  </div>
                  <div className="p-5 bg-white/5 text-sm text-white/80">{card.caption}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
