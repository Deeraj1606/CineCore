import { useState } from 'react';
import { GripVertical, Plus } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { formatEighths, getSceneEighths } from '../../utils/screenplay';

export function FilmstripRibbon() {
  const project = useActiveProject();
  const { selectedSceneId, setSelectedSceneId, reorderScenes, addScene } = useCineCoreStore();
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  return (
    <div className="no-print shrink-0 border-t border-[var(--border-subtle)] apple-glass select-none">
      <div className="sprocket-edge opacity-45" />
      <div className="flex items-center gap-2 overflow-x-auto px-3 py-2.5">
        {project.scenes.map((scene, idx) => {
          const active = scene.id === selectedSceneId;
          const loc = project.locations.find((l) => l.id === scene.locationId);
          const day = project.shootDays.find((d) => d.id === scene.shootDayId);
          const eighths = getSceneEighths(scene);

          return (
            <div
              key={scene.id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                setOverIdx(idx);
              }}
              onDragLeave={() => setOverIdx(null)}
              onDrop={() => {
                if (dragIdx !== null && dragIdx !== idx) {
                  reorderScenes(dragIdx, idx);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              onClick={() => setSelectedSceneId(scene.id)}
              className={`group filmstrip-card shrink-0 w-[168px] rounded-xl border p-2.5 cursor-pointer relative ${
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] shadow-md'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
              } ${overIdx === idx ? 'ring-2 ring-[var(--accent-amber)]' : ''}`}
              style={{ borderTopWidth: '3px', borderTopColor: scene.color }}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <div className="flex items-center gap-1">
                  <GripVertical className="w-3 h-3 text-[var(--ink-muted)] opacity-50 group-hover:opacity-100 cursor-grab" />
                  <span className="font-mono-ui text-[10px] font-bold text-[var(--ink-primary)]">
                    SC {scene.number}
                  </span>
                  <span className="font-mono-ui text-[9px] text-[var(--ink-muted)]">
                    A{scene.act}
                  </span>
                </div>
                <span className="font-mono-ui text-[9px] px-1 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                  {formatEighths(eighths)}p
                </span>
              </div>

              <div className="text-[11.5px] font-semibold text-[var(--ink-primary)] truncate">
                {scene.title}
              </div>
              <div className="font-mono-ui text-[9px] text-[var(--ink-muted)] truncate mt-0.5">
                {scene.intExt} {loc?.scriptName || scene.subLocation || 'LOC'} · {scene.timeOfDay}
              </div>

              {/* Tension spark bar */}
              <div className="mt-1.5 flex items-center justify-between gap-1.5">
                <div className="flex-1 h-1 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${scene.tension * 10}%`,
                      backgroundColor: scene.tension >= 8 ? '#c84b31' : scene.tension >= 5 ? '#c98512' : '#2f7454',
                    }}
                  />
                </div>
                {day && (
                  <span className="font-mono-ui text-[9px] font-semibold text-[var(--accent-teal)]">
                    D{day.dayNumber}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        <button
          onClick={() => addScene()}
          className="shrink-0 w-[96px] h-[78px] rounded-lg border border-dashed border-[var(--border-strong)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)] flex flex-col items-center justify-center gap-1 text-[var(--ink-muted)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span className="text-[10px] font-semibold">Add Scene</span>
        </button>
      </div>
    </div>
  );
}
