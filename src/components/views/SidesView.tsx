import { useMemo, useState } from 'react';
import { FileCheck2, Printer } from 'lucide-react';
import { useActiveProject } from '../../store/useCineCoreStore';
import { getSceneCharactersDerived, getScenePropsDerived } from '../../utils/analytics';
import { formatEighths, getSceneEighths, normalizeCharacterName } from '../../utils/screenplay';
import { Badge, Button, Card, PageHeader, Select } from '../common/ui';

export function SidesView() {
  const project = useActiveProject();
  const [filterMode, setFilterMode] = useState<'character' | 'day'>('character');
  const [selectedCharId, setSelectedCharId] = useState<string>(project.characters[0]?.id || '');
  const [selectedDayId, setSelectedDayId] = useState<string>(project.shootDays[0]?.id || '');
  const [highlightDialogue, setHighlightDialogue] = useState(true);

  const selectedChar = project.characters.find((c) => c.id === selectedCharId) || project.characters[0];
  const selectedActor = selectedChar ? project.actors.find((a) => a.id === selectedChar.actorId) : undefined;
  const selectedDay = project.shootDays.find((d) => d.id === selectedDayId) || project.shootDays[0];

  const scenes = useMemo(() => {
    if (filterMode === 'character' && selectedChar) {
      return project.scenes.filter((sc) => getSceneCharactersDerived(sc, project).includes(selectedChar.id));
    }
    if (filterMode === 'day' && selectedDay) {
      return selectedDay.sceneIds
        .map((id) => project.scenes.find((s) => s.id === id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
    }
    return project.scenes;
  }, [filterMode, selectedChar, selectedDay, project]);

  const totalEighths = scenes.reduce((sum, s) => sum + getSceneEighths(s), 0);

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <div className="no-print">
        <PageHeader
          eyebrow="Breakdown · Actor Packets"
          title="Script Sides"
          subtitle="Automatically compile printable actor sides by Character or Shoot Day with highlighted dialogue, page totals, cover sheet, and required props."
          actions={
            <Button variant="primary" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print Sides PDF
            </Button>
          }
        />

        <Card className="p-4 flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-1">
            <button
              onClick={() => setFilterMode('character')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                filterMode === 'character' ? 'accent-gradient-bg text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              By Character
            </button>
            <button
              onClick={() => setFilterMode('day')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                filterMode === 'day' ? 'accent-gradient-bg text-white' : 'text-[var(--ink-secondary)]'
              }`}
            >
              By Shoot Day
            </button>
          </div>

          {filterMode === 'character' ? (
            <Select value={selectedCharId} onChange={(e) => setSelectedCharId(e.target.value)} className="text-xs">
              {project.characters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name} {ch.actorId ? `(${project.actors.find((a) => a.id === ch.actorId)?.name})` : ''}
                </option>
              ))}
            </Select>
          ) : (
            <Select value={selectedDayId} onChange={(e) => setSelectedDayId(e.target.value)} className="text-xs">
              {project.shootDays.map((d) => (
                <option key={d.id} value={d.id}>
                  Day {d.dayNumber} — {d.title} ({d.date || 'TBD'})
                </option>
              ))}
            </Select>
          )}

          <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)] ml-auto cursor-pointer">
            <input
              type="checkbox"
              checked={highlightDialogue}
              onChange={(e) => setHighlightDialogue(e.target.checked)}
              className="accent-[var(--accent-primary)]"
            />
            Highlight actor lines
          </label>
        </Card>
      </div>

      {/* Printable Sides Cover Sheet */}
      <Card className="p-6 sm:p-8 print-sheet space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[var(--border-strong)] pb-4">
          <div>
            <div className="font-mono-ui text-[10px] uppercase tracking-[0.2em] text-[var(--accent-primary)]">
              Official Shooting Sides · {project.meta.draftName}
            </div>
            <h2 className="font-display text-4xl text-[var(--ink-primary)] mt-1">{project.meta.title}</h2>
            <div className="text-sm font-semibold text-[var(--ink-secondary)] mt-1 flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[var(--accent-sage)]" />
              {filterMode === 'character'
                ? `${selectedChar?.name || 'All'} ${selectedActor ? `— ${selectedActor.name}` : ''}`
                : `Day ${selectedDay?.dayNumber}: ${selectedDay?.title}`}
            </div>
          </div>
          <div className="text-right font-mono-ui">
            <div className="text-2xl font-bold text-[var(--ink-primary)]">{scenes.length} Scenes</div>
            <div className="text-xs text-[var(--ink-muted)]">{formatEighths(totalEighths)} Total Pages</div>
            {filterMode === 'day' && selectedDay && (
              <div className="text-xs font-bold text-[var(--accent-primary)] mt-1">
                Call: {selectedDay.generalCallTime}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {scenes.map((sc) => (
            <Badge key={sc.id} color={sc.color}>
              SC {sc.number}: {sc.title} ({formatEighths(getSceneEighths(sc))}p)
            </Badge>
          ))}
        </div>
      </Card>

      {/* Rendered Sides Pages */}
      <div className="flex justify-center">
        <article className="script-page space-y-6">
          {scenes.map((scene, sIdx) => {
            const props = getScenePropsDerived(scene, project)
              .map((pid) => project.props.find((p) => p.id === pid)?.name)
              .filter(Boolean);
            let activeSpeaker = '';
            return (
              <section key={scene.id} className={sIdx > 0 ? 'pt-8 border-t-2 border-dashed border-[var(--border-subtle)]' : ''}>
                <div className="flex items-center justify-between gap-2 mb-3 font-sans text-[11px] text-[var(--ink-muted)]">
                  <span className="font-mono-ui font-bold text-[var(--accent-primary)]">
                    SIDE {sIdx + 1} · SCENE {scene.number} ({formatEighths(getSceneEighths(scene))}p)
                  </span>
                  {props.length > 0 && <span className="truncate">Props: {props.join(', ')}</span>}
                </div>
                {scene.blocks.map((blk) => {
                  if (blk.type === 'note') return null;
                  if (blk.type === 'character') {
                    activeSpeaker = normalizeCharacterName(blk.text);
                  } else if (blk.type === 'scene_heading' || blk.type === 'action' || blk.type === 'transition') {
                    activeSpeaker = '';
                  }
                  const isTargetLine =
                    highlightDialogue &&
                    filterMode === 'character' &&
                    selectedChar &&
                    (blk.type === 'character' || blk.type === 'dialogue' || blk.type === 'parenthetical') &&
                    activeSpeaker === selectedChar.name.toUpperCase();

                  const cls =
                    blk.type === 'scene_heading'
                      ? 'font-bold uppercase mt-4 mb-2'
                      : blk.type === 'character'
                      ? 'font-bold uppercase mt-3 pl-[34%]'
                      : blk.type === 'parenthetical'
                      ? 'italic pl-[26%] pr-[18%]'
                      : blk.type === 'dialogue'
                      ? 'mb-2 pl-[18%] pr-[16%]'
                      : blk.type === 'transition'
                      ? 'font-bold uppercase text-right my-3'
                      : 'mb-2';
                  return (
                    <p
                      key={blk.id}
                      className={`${cls} rounded px-2 py-0.5 transition-colors`}
                      style={
                        isTargetLine
                          ? { backgroundColor: `${selectedChar!.color}2e`, borderLeft: `3px solid ${selectedChar!.color}` }
                          : undefined
                      }
                    >
                      {blk.text}
                    </p>
                  );
                })}
              </section>
            );
          })}
        </article>
      </div>
    </div>
  );
}
