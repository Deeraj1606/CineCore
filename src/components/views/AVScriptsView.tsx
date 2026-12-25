import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Download,
  Film,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { AVScript, AVSegment } from '../../types/cinecore';
import { makeId } from '../../utils/id';
import { exportToCsv } from '../../utils/storage';
import { Badge, Button, Card, EmptyState, Input, PageHeader, ProgressBar, Select, Textarea } from '../common/ui';
import { MediaGallery } from '../common/MediaGallery';

export function AVScriptsView() {
  const project = useActiveProject();
  const { addAVScript, updateAVScript, deleteAVScript, showToast } = useCineCoreStore();
  const scripts = project.avScripts || [];
  const [selectedId, setSelectedId] = useState<string>(scripts[0]?.id || '');

  const active: AVScript | null = scripts.find((s) => s.id === selectedId) || scripts[0] || null;

  const totalSec = active ? active.segments.reduce((s, seg) => s + (seg.durationSec || 0), 0) : 0;

  const patchSegment = (segId: string, patch: Partial<AVSegment>) => {
    if (!active) return;
    updateAVScript(active.id, {
      segments: active.segments.map((sg) => (sg.id === segId ? { ...sg, ...patch } : sg)),
    });
  };

  const moveSegment = (idx: number, dir: -1 | 1) => {
    if (!active) return;
    const target = idx + dir;
    if (target < 0 || target >= active.segments.length) return;
    const copy = [...active.segments];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    updateAVScript(active.id, {
      segments: copy.map((sg, i) => ({ ...sg, order: i + 1 })),
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <div className="no-print">
        <PageHeader
          eyebrow="Write · Commercial & Doc"
          title="AV Scripts"
          subtitle="Two-column Audio-Visual scripts for trailers, commercials, documentaries, music videos, and teasers — with live runtime tracking, SFX cues, and printable layouts."
          actions={
            <>
              {active && (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      exportToCsv(
                        `${active.title.toLowerCase().replace(/\s+/g, '_')}_av_script.csv`,
                        ['#', 'Segment', 'Shot', 'Duration (s)', 'VISUAL', 'AUDIO', 'SFX / Music', 'Notes'],
                        active.segments.map((sg, i) => [i + 1, sg.title, sg.shotType, sg.durationSec, sg.visual, sg.audio, sg.sfxMusic, sg.notes])
                      );
                      showToast('Exported AV Script CSV', 'success');
                    }}
                  >
                    <Download className="w-4 h-4" /> CSV
                  </Button>
                  <Button variant="secondary" onClick={() => window.print()}>
                    <Printer className="w-4 h-4" /> Print PDF
                  </Button>
                </>
              )}
              <Button
                variant="primary"
                onClick={() => {
                  const id = addAVScript({ title: `New AV Script ${scripts.length + 1}` });
                  setSelectedId(id);
                }}
              >
                <Plus className="w-4 h-4" /> New AV Script
              </Button>
            </>
          }
        />
      </div>

      {scripts.length === 0 ? (
        <EmptyState
          icon={<Film className="w-6 h-6" />}
          title="No AV Scripts Yet"
          description="Create a two-column Audio-Visual script for your teaser, trailer, commercial, or documentary."
          action={
            <Button variant="primary" onClick={() => setSelectedId(addAVScript({ title: 'Teaser Cut (60s)' }))}>
              <Plus className="w-4 h-4" /> Create AV Script
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Script Switcher Pills */}
          <div className="no-print flex flex-wrap gap-2">
            {scripts.map((sc) => (
              <button
                key={sc.id}
                onClick={() => setSelectedId(sc.id)}
                className={`px-3.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                  sc.id === active?.id
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] shadow-xs'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-xs font-semibold text-[var(--ink-primary)]">{sc.title}</div>
                <div className="text-[10px] font-mono-ui text-[var(--ink-muted)] mt-0.5">
                  {sc.format} · {sc.segments.reduce((s, g) => s + g.durationSec, 0)}s / {sc.targetDurationSec}s
                </div>
              </button>
            ))}
          </div>

          {active && (
            <Card className="p-5 sm:p-6 space-y-5 print-sheet">
              {/* Header Metadata */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
                <div className="space-y-2 flex-1 min-w-[260px]">
                  <input
                    value={active.title}
                    onChange={(e) => updateAVScript(active.id, { title: e.target.value })}
                    className="font-display text-3xl w-full bg-transparent text-[var(--ink-primary)] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-2 no-print">
                    <Select
                      className="text-xs py-1"
                      value={active.format}
                      onChange={(e) => updateAVScript(active.id, { format: e.target.value as AVScript['format'] })}
                    >
                      {['Commercial', 'Documentary', 'Music Video', 'Trailer', 'Teaser', 'Corporate', 'Podcast Video'].map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </Select>
                    <Input
                      value={active.clientOrBrand}
                      onChange={(e) => updateAVScript(active.id, { clientOrBrand: e.target.value })}
                      placeholder="Client / Cut label"
                      className="text-xs py-1 w-44"
                    />
                    <Select
                      className="text-xs py-1"
                      value={active.status}
                      onChange={(e) => updateAVScript(active.id, { status: e.target.value as AVScript['status'] })}
                    >
                      {['draft', 'review', 'approved', 'shooting'].map((st) => (
                        <option key={st} value={st}>{st.toUpperCase()}</option>
                      ))}
                    </Select>
                  </div>
                </div>

                {/* Live Runtime Meter */}
                <div className="min-w-[220px] space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1 font-mono-ui text-[10.5px] text-[var(--ink-muted)] uppercase">
                      <Clock className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> Runtime
                    </span>
                    <span className="font-mono-ui font-bold text-[var(--ink-primary)]">
                      {totalSec}s /{' '}
                      <input
                        type="number"
                        value={active.targetDurationSec}
                        onChange={(e) => updateAVScript(active.id, { targetDurationSec: Math.max(1, Number(e.target.value)) })}
                        className="w-12 bg-transparent border-b border-[var(--border-strong)] text-right focus:outline-none"
                      />
                      s
                    </span>
                  </div>
                  <ProgressBar
                    value={totalSec}
                    max={active.targetDurationSec}
                    color={totalSec > active.targetDurationSec ? '#f04e37' : '#34d399'}
                  />
                  <div className="flex justify-between items-center pt-1 no-print">
                    <Badge tone={totalSec > active.targetDurationSec ? 'danger' : 'sage'}>
                      {totalSec > active.targetDurationSec
                        ? `+${totalSec - active.targetDurationSec}s over`
                        : `${active.targetDurationSec - totalSec}s remaining`}
                    </Badge>
                    <button
                      onClick={() => {
                        if (confirm(`Delete AV Script "${active.title}"?`)) {
                          deleteAVScript(active.id);
                          setSelectedId('');
                        }
                      }}
                      className="text-[11px] text-[var(--ink-muted)] hover:text-red-500 cursor-pointer flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>
              </div>

              {/* Two-Column AV Table */}
              <div className="overflow-x-auto">
                <div className="min-w-[780px] space-y-2.5">
                  <div className="grid grid-cols-12 gap-3 px-3 py-2 rounded-xl bg-[var(--bg-subtle)] font-mono-ui text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    <div className="col-span-1"># / Dur</div>
                    <div className="col-span-5">VISUAL (Camera · Action · Supers)</div>
                    <div className="col-span-4">AUDIO (VO · Dialogue · SFX/Music)</div>
                    <div className="col-span-2">Notes</div>
                  </div>

                  {active.segments.map((sg, idx) => (
                    <div
                      key={sg.id}
                      className="grid grid-cols-12 gap-3 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] transition-colors"
                    >
                      <div className="col-span-1 space-y-1.5">
                        <div className="font-mono-ui text-xs font-bold text-[var(--accent-primary)]">
                          {String(idx + 1).padStart(2, '0')}
                        </div>
                        <Input
                          value={sg.shotType}
                          onChange={(e) => patchSegment(sg.id, { shotType: e.target.value.toUpperCase() })}
                          className="py-0.5 px-1.5 text-[10px] font-mono-ui"
                          placeholder="WS"
                        />
                        <div className="flex items-center gap-1 text-[10px] font-mono-ui">
                          <Input
                            type="number"
                            min={1}
                            value={sg.durationSec}
                            onChange={(e) => patchSegment(sg.id, { durationSec: Math.max(0, Number(e.target.value)) })}
                            className="py-0.5 px-1.5 text-[10.5px] w-12"
                          />
                          <span className="text-[var(--ink-muted)]">s</span>
                        </div>
                        <div className="no-print flex items-center gap-0.5 pt-1">
                          <button onClick={() => moveSegment(idx, -1)} className="p-0.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                          <button onClick={() => moveSegment(idx, 1)} className="p-0.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                          <button
                            onClick={() => updateAVScript(active.id, { segments: active.segments.filter((x) => x.id !== sg.id) })}
                            className="p-0.5 rounded hover:text-red-500 text-[var(--ink-muted)] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="col-span-5 space-y-1.5">
                        <Input
                          value={sg.title}
                          onChange={(e) => patchSegment(sg.id, { title: e.target.value })}
                          placeholder="Beat title"
                          className="py-1 text-xs font-semibold"
                        />
                        <Textarea
                          rows={3}
                          value={sg.visual}
                          onChange={(e) => patchSegment(sg.id, { visual: e.target.value })}
                          placeholder="Describe framing, movement, B-roll, text overlays…"
                          className="text-xs leading-relaxed"
                        />
                      </div>

                      <div className="col-span-4 space-y-1.5">
                        <Textarea
                          rows={3}
                          value={sg.audio}
                          onChange={(e) => patchSegment(sg.id, { audio: e.target.value })}
                          placeholder="Voiceover, dialogue, interview bite…"
                          className="text-xs leading-relaxed font-script"
                        />
                        <Input
                          value={sg.sfxMusic}
                          onChange={(e) => patchSegment(sg.id, { sfxMusic: e.target.value })}
                          placeholder="SFX / Music cue…"
                          className="py-1 text-[11px]"
                        />
                      </div>

                      <div className="col-span-2">
                        <Textarea
                          rows={4}
                          value={sg.notes}
                          onChange={(e) => patchSegment(sg.id, { notes: e.target.value })}
                          placeholder="Edit/color notes…"
                          className="text-[11px] h-full"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="no-print flex justify-center pt-2">
                <Button
                  variant="secondary"
                  onClick={() =>
                    updateAVScript(active.id, {
                      segments: [
                        ...active.segments,
                        {
                          id: makeId('avs'),
                          order: active.segments.length + 1,
                          title: `Beat ${active.segments.length + 1}`,
                          visual: '',
                          audio: '',
                          sfxMusic: '',
                          durationSec: 10,
                          shotType: 'MS',
                          notes: '',
                        },
                      ],
                    })
                  }
                >
                  <Plus className="w-4 h-4" /> Add Segment Row
                </Button>
              </div>

              <div className="no-print">
                <MediaGallery
                  entityKind="av_script"
                  entityId={active.id}
                  title="AV Reference Cuts, Audio & Graphics (Supabase)"
                  accept="image/*,audio/*,application/pdf"
                />
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
