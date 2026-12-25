import { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  GitBranch,
  Link2,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { Scene, SceneStatus } from '../../types/cinecore';
import { getSceneCharactersDerived } from '../../utils/analytics';
import {
  BREAKDOWN_COLORS,
  formatEighths,
  getSceneEighths,
  getSceneWordCount,
  INT_EXT_OPTIONS,
  scanSceneEntities,
  TIME_OF_DAY_OPTIONS,
} from '../../utils/screenplay';
import { computeSceneAnalytics, formatRuntime } from '../../utils/screenplayAnalytics';
import { Badge, Button, Field, Input, ProgressBar, Select, Textarea } from '../common/ui';
import { GeminiSceneAssistant } from './GeminiSceneAssistant';

const SCENE_COLORS = ['#c84b31', '#1e656d', '#c98512', '#6b4e96', '#2f7454', '#b83b5e', '#0e8599'];

type InspectorView = 'scene' | 'analytics' | 'meta' | 'notes' | 'tools';

/**
 * Clean pre-production Screenplay Sidebar:
 * Default "Scene" view shows ONLY the 4 writing essentials:
 *   1. Number of pages (+ time & INT/EXT slot)
 *   2. Location of the scene
 *   3. Characters in scene
 *   4. Story Flow reference (quiet, non-dominating, bidirectional assignment)
 * All extra tools (Analytics, Meta/Data, Notes, Auto-Link & Gemini AI) live in the "More ▾" submenu.
 * Props & Breakdowns intentionally stay in Production/Breakdown views — never cluttering writing.
 */
export function SceneInspector({
  scene,
  scanTick,
  analyticsTick,
  onClose,
}: {
  scene: Scene;
  scanTick?: number;
  analyticsTick?: number;
  onClose?: () => void;
}) {
  const project = useActiveProject();
  const {
    updateScene,
    deleteScene,
    linkCharacterToScene,
    addCharacter,
    toggleSceneInStoryFlowStage,
    navigateToEntity,
    setSelectedSceneId,
    setActivePage,
    toggleInspector,
    showToast,
  } = useCineCoreStore();

  const [manualView, setManualView] = useState<InspectorView>('scene');
  const [moreOpen, setMoreOpen] = useState(false);
  const [editingFlow, setEditingFlow] = useState(false);
  const [analyticsScope, setAnalyticsScope] = useState<'scene' | 'script'>('scene');

  const currentScanTick = scanTick ?? 0;
  const currentAnalyticsTick = analyticsTick ?? 0;
  const [seenScanTick, setSeenScanTick] = useState(currentScanTick);
  const [seenAnalyticsTick, setSeenAnalyticsTick] = useState(currentAnalyticsTick);

  const view: InspectorView =
    currentAnalyticsTick !== seenAnalyticsTick
      ? 'analytics'
      : currentScanTick !== seenScanTick
      ? 'tools'
      : manualView;

  const chooseView = (next: InspectorView) => {
    setSeenScanTick(currentScanTick);
    setSeenAnalyticsTick(currentAnalyticsTick);
    setManualView(next);
    setMoreOpen(false);
  };

  const eighths = getSceneEighths(scene);
  const words = getSceneWordCount(scene);
  const linkedChars = useMemo(() => getSceneCharactersDerived(scene, project), [scene, project]);
  const sceneStats = useMemo(() => computeSceneAnalytics(scene, project), [scene, project]);
  const flowStages = project.storyFlow || [];
  const linkedFlowStages = flowStages.filter((st) => st.linkedSceneIds.includes(scene.id));
  const settingStage = flowStages.find((st) => st.stageKey === 'setting');
  const conflictStage = flowStages.find((st) => st.stageKey === 'conflict');

  const unlinkedEntities = useMemo(
    () => (view === 'tools' ? scanSceneEntities(scene, project).filter((c) => !c.alreadyLinked && c.kind !== 'prop') : []),
    [view, scene, project]
  );

  const MORE_ITEMS: Array<{ id: InspectorView; label: string }> = [
    { id: 'analytics', label: 'Analytics & Timings' },
    { id: 'meta', label: 'Scene Data & Status' },
    { id: 'notes', label: 'Notes & Synopsis' },
    { id: 'tools', label: 'Auto-Link & AI (0303)' },
  ];

  return (
    <aside className="no-print w-full lg:w-[296px] shrink-0 h-full border-l border-[var(--border-subtle)] apple-glass flex flex-col overflow-hidden">
      {/* Compact Header */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-primary)]">
            Scene {scene.number}
          </div>
          <div className="text-sm font-semibold text-[var(--ink-primary)] truncate">
            {scene.title}
          </div>
        </div>
        <button
          type="button"
          onClick={() => (onClose ? onClose() : toggleInspector(false))}
          className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          title="Close sidebar"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Clean Mode Switcher: "Scene" (4 essentials) | "More ▾" submenu */}
      <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center gap-1.5 relative">
        <button
          type="button"
          onClick={() => chooseView('scene')}
          className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
            view === 'scene'
              ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          Scene
        </button>
        <div className="relative flex-1">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`w-full py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-all ${
              view !== 'scene'
                ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <span className="truncate">
              {view === 'scene'
                ? 'More'
                : MORE_ITEMS.find((i) => i.id === view)?.label.split(' ')[0] || 'More'}
            </span>
            <ChevronDown className="w-3 h-3 shrink-0" />
          </button>

          {moreOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setMoreOpen(false)} />
              <div
                className="absolute right-0 top-9 w-48 rounded-xl border border-[var(--border-strong)] p-1 z-40 shadow-xl"
                style={{ background: 'var(--bg-surface-solid)' }}
              >
                {MORE_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => chooseView(item.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                      view === item.id
                        ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] font-semibold'
                        : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
                <div className="my-1 h-px bg-[var(--border-subtle)]" />
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setActivePage('breakdown');
                  }}
                  className="w-full text-left px-3 py-1.5 rounded-lg text-[11px] text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  Props &amp; Breakdown →
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* DEFAULT: ONLY 4 ESSENTIALS — Pages, Location, Characters, Story Flow Reference */}
        {view === 'scene' && (
          <>
            {/* 1. Number of Pages & Runtime */}
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
              <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)] text-center">
                <div>
                  <div className="font-mono-ui text-base font-bold text-[var(--ink-primary)]">
                    {formatEighths(eighths)}
                  </div>
                  <div className="font-mono-ui text-[9px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Pages
                  </div>
                </div>
                <div>
                  <div className="font-mono-ui text-base font-bold text-[var(--ink-primary)]">
                    {formatRuntime(sceneStats.estSeconds)}
                  </div>
                  <div className="font-mono-ui text-[9px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Est. Time
                  </div>
                </div>
                <div>
                  <div className="font-mono-ui text-xs font-bold text-[var(--accent-teal)] pt-1">
                    {scene.timeOfDay}
                  </div>
                  <div className="font-mono-ui text-[9px] uppercase tracking-wider text-[var(--ink-muted)]">
                    {scene.intExt}
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Location of the Scene */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)] flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 text-[var(--accent-teal)]" /> Location
                </span>
                {scene.locationId && (
                  <button
                    type="button"
                    onClick={() => navigateToEntity('location', scene.locationId!)}
                    className="text-[10.5px] font-semibold text-[var(--accent-teal)] flex items-center gap-0.5 hover:underline cursor-pointer"
                  >
                    Open <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <Select
                className="w-full text-xs"
                value={scene.locationId || ''}
                onChange={(e) => updateScene(scene.id, { locationId: e.target.value || null })}
              >
                <option value="">— Unassigned —</option>
                {project.locations.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </Select>
              <div className="text-[10.5px] text-[var(--ink-muted)]">
                {words} words · Act {scene.act}
              </div>
            </section>

            {/* 3. Characters in Scene */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)] flex items-center gap-1.5">
                  <User className="w-3 h-3 text-[var(--accent-rose)]" /> Characters ({linkedChars.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const name = window.prompt('New character name:');
                    if (name?.trim()) {
                      const id = addCharacter({ name: name.trim().toUpperCase() });
                      linkCharacterToScene(scene.id, id, true);
                    }
                  }}
                  className="text-[10.5px] font-semibold text-[var(--accent-primary)] flex items-center gap-0.5 hover:underline cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {project.characters.length === 0 ? (
                  <span className="text-xs text-[var(--ink-muted)]">No characters yet.</span>
                ) : (
                  project.characters.map((ch) => {
                    const active = linkedChars.includes(ch.id);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => linkCharacterToScene(scene.id, ch.id, !active)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-all ${
                          active
                            ? 'border-transparent text-white shadow-xs'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                        }`}
                        style={active ? { backgroundColor: ch.color } : undefined}
                      >
                        {active && <Check className="w-3 h-3" />}
                        {ch.name}
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {/* 4. Story Flow Reference (quiet, non-dominating side note + bidirectional link) */}
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)] flex items-center gap-1.5">
                  <GitBranch className="w-3 h-3 text-[#8b5cf6]" /> Story Flow Ref
                </span>
                <div className="flex items-center gap-2">
                  {flowStages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEditingFlow((v) => !v)}
                      className="text-[10.5px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      {editingFlow ? 'Done' : 'Assign'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActivePage('flow')}
                    className="text-[10.5px] font-semibold text-[#8b5cf6] hover:underline cursor-pointer"
                  >
                    Open →
                  </button>
                </div>
              </div>

              {/* Linked stages for this scene */}
              {linkedFlowStages.length === 0 ? (
                <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                  Unlinked — write freely, or click <strong>Assign</strong> to connect a Story Flow stage as reference.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {linkedFlowStages.map((st) => (
                    <div
                      key={st.id}
                      className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-2 space-y-1"
                      style={{ borderLeftWidth: '3px', borderLeftColor: st.color }}
                    >
                      <div className="text-[11.5px] font-bold text-[var(--ink-primary)]">{st.label}</div>
                      {(st.selectedChoices || []).length > 0 && (
                        <div className="text-[10.5px] text-[var(--ink-secondary)]">
                          {(st.selectedChoices || []).join(' · ')}
                        </div>
                      )}
                      {st.summary && (
                        <p className="text-[10.5px] text-[var(--ink-muted)] leading-snug line-clamp-2">
                          {st.summary}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Subtle global world/conflict reminder (only if user chose them) */}
              {((settingStage?.selectedChoices || []).length > 0 || (conflictStage?.selectedChoices || []).length > 0) && (
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1 text-[10px] text-[var(--ink-muted)]">
                  {(settingStage?.selectedChoices || []).length > 0 && (
                    <div className="truncate">
                      <span className="font-mono-ui uppercase">World:</span> {(settingStage!.selectedChoices || []).join(', ')}
                    </div>
                  )}
                  {(conflictStage?.selectedChoices || []).length > 0 && (
                    <div className="truncate">
                      <span className="font-mono-ui uppercase">Conflict:</span> {(conflictStage!.selectedChoices || []).join(', ')}
                    </div>
                  )}
                </div>
              )}

              {/* Assign / Change Stage toggles */}
              {editingFlow && flowStages.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-2 border-t border-[var(--border-subtle)]">
                  {flowStages.map((st) => {
                    const active = st.linkedSceneIds.includes(scene.id);
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => toggleSceneInStoryFlowStage(st.id, scene.id)}
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold border cursor-pointer transition-colors ${
                          active ? 'text-white border-transparent' : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)]'
                        }`}
                        style={active ? { backgroundColor: st.color } : undefined}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* MORE SUBMENU -> ANALYTICS */}
        {view === 'analytics' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 rounded-xl bg-[var(--bg-subtle)] p-0.5">
              {(['scene', 'script'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAnalyticsScope(id)}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    analyticsScope === id ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {id === 'scene' ? `Scene ${scene.number}` : 'Full Script'}
                </button>
              ))}
            </div>

            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  Day / Night &amp; Shots
                </span>
                <Badge tone="neutral">{sceneStats.lighting.totalShots} shots</Badge>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded-lg bg-amber-500/12 py-1.5">
                  <div className="font-mono-ui text-sm font-bold text-amber-500">{sceneStats.lighting.dayScenes}</div>
                  <div className="font-mono-ui text-[8.5px] uppercase text-[var(--ink-muted)]">Day Sc</div>
                  <div className="font-mono-ui text-[8.5px] text-[var(--ink-secondary)]">{sceneStats.lighting.dayShots} sh</div>
                </div>
                <div className="rounded-lg bg-indigo-500/12 py-1.5">
                  <div className="font-mono-ui text-sm font-bold text-indigo-400">{sceneStats.lighting.nightScenes}</div>
                  <div className="font-mono-ui text-[8.5px] uppercase text-[var(--ink-muted)]">Night Sc</div>
                  <div className="font-mono-ui text-[8.5px] text-[var(--ink-secondary)]">{sceneStats.lighting.nightShots} sh</div>
                </div>
                <div className="rounded-lg bg-teal-500/12 py-1.5">
                  <div className="font-mono-ui text-sm font-bold text-teal-400">{sceneStats.lighting.dawnDuskScenes}</div>
                  <div className="font-mono-ui text-[8.5px] uppercase text-[var(--ink-muted)]">Dawn/Dusk</div>
                  <div className="font-mono-ui text-[8.5px] text-[var(--ink-secondary)]">{sceneStats.lighting.dawnDuskShots} sh</div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center font-mono-ui text-[10px] text-[var(--ink-secondary)]">
                <span className="rounded bg-[var(--bg-subtle)] py-1">INT: <strong>{sceneStats.lighting.intScenes}</strong></span>
                <span className="rounded bg-[var(--bg-subtle)] py-1">EXT: <strong>{sceneStats.lighting.extScenes}</strong></span>
                <span className="rounded bg-[var(--bg-subtle)] py-1">I/E: <strong>{sceneStats.lighting.intExtScenes}</strong></span>
              </div>
              {sceneStats.acts.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="font-mono-ui text-[9px] uppercase tracking-wider text-[var(--ink-muted)]">Acts Breakdown</div>
                  {sceneStats.acts.map((a) => (
                    <div key={a.act} className="space-y-0.5">
                      <div className="flex justify-between text-[10.5px]">
                        <span className="font-semibold text-[var(--ink-primary)]">Act {a.act}</span>
                        <span className="font-mono-ui text-[9.5px] text-[var(--ink-muted)]">{a.scenes}sc · {formatEighths(a.eighths)}p · {formatRuntime(a.estSeconds)}</span>
                      </div>
                      <ProgressBar value={a.percent} color="var(--accent-primary)" />
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono-ui uppercase tracking-wider text-[var(--ink-muted)]">
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Runtime</span>
                <BarChart3 className="w-3 h-3" />
              </div>
              <div className="text-xs text-[var(--ink-secondary)] flex justify-between">
                <span>Dialogue {sceneStats.dialoguePercent}%</span>
                <span>Action {sceneStats.actionPercent}%</span>
              </div>
              <div className="w-full h-2 rounded-full overflow-hidden flex bg-[var(--bg-subtle)]">
                <div className="h-full bg-[var(--accent-primary)]" style={{ width: `${sceneStats.dialoguePercent}%` }} />
                <div className="h-full bg-[var(--accent-teal)]" style={{ width: `${sceneStats.actionPercent}%` }} />
              </div>
            </section>

            <section className="space-y-1.5">
              <div className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                Speaking Shares
              </div>
              {(analyticsScope === 'scene' ? sceneStats.characters : sceneStats.scriptCharacters).map((ch) => (
                <div key={ch.characterId || ch.name} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-bold text-[var(--ink-primary)] truncate">{ch.name}</span>
                    <span className="font-mono-ui text-[10px] text-[var(--ink-muted)]">{ch.lines}L · {ch.sharePercent}%</span>
                  </div>
                  <ProgressBar value={ch.sharePercent} color={ch.color} />
                </div>
              ))}
            </section>

            {analyticsScope === 'script' && (
              <section className="space-y-1.5">
                <div className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  Locations Used
                </div>
                {sceneStats.allLocations.map((loc) => (
                  <button
                    key={loc.locationId || loc.name}
                    type="button"
                    onClick={() => loc.sceneNumbers[0] && setSelectedSceneId(project.scenes.find((s) => s.number === loc.sceneNumbers[0])?.id || scene.id)}
                    className="w-full text-left rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 space-y-1 cursor-pointer"
                  >
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[var(--ink-primary)] truncate">{loc.name}</span>
                      <span className="font-mono-ui text-[10px] text-[var(--ink-muted)]">{loc.scenes} sc</span>
                    </div>
                    <ProgressBar value={loc.percent} color={loc.color} />
                  </button>
                ))}
              </section>
            )}
          </div>
        )}

        {/* MORE SUBMENU -> AUTO-LINK & GEMINI AI (no props clutter!) */}
        {view === 'tools' && (
          <div className="space-y-4">
            <section className="rounded-xl border border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink-primary)]">
                <span className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-[var(--accent-amber)]" /> Character / Location Scan</span>
                <Badge tone={unlinkedEntities.length > 0 ? 'amber' : 'sage'}>{unlinkedEntities.length}</Badge>
              </div>
              {unlinkedEntities.length === 0 ? (
                <p className="text-[11px] text-[var(--ink-secondary)]">All characters &amp; locations in this scene are linked.</p>
              ) : (
                unlinkedEntities.map((cand) => (
                  <div key={cand.key} className="flex items-center justify-between gap-2 bg-[var(--bg-surface)] rounded-lg px-2.5 py-1.5 border border-[var(--border-subtle)]">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--ink-primary)] truncate">{cand.label}</div>
                      <div className="text-[10px] text-[var(--ink-muted)]">{BREAKDOWN_COLORS[cand.category]?.label}</div>
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        if (cand.kind === 'character' && cand.entityId) linkCharacterToScene(scene.id, cand.entityId, true);
                        else if (cand.kind === 'location' && cand.entityId) updateScene(scene.id, { locationId: cand.entityId });
                        showToast(`Linked "${cand.label}"`, 'success');
                      }}
                    >
                      <Link2 className="w-3 h-3" /> Link
                    </Button>
                  </div>
                ))
              )}
            </section>

            <GeminiSceneAssistant scene={scene} />

            <button
              type="button"
              onClick={() => setActivePage('breakdown')}
              className="w-full text-center py-2 text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Manage props &amp; breakdowns in Production →
            </button>
          </div>
        )}

        {/* MORE SUBMENU -> SCENE DATA & META */}
        {view === 'meta' && (
          <div className="space-y-3.5">
            <Field label="Scene Title">
              <Input value={scene.title} onChange={(e) => updateScene(scene.id, { title: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Scene #">
                <Input value={scene.number} onChange={(e) => updateScene(scene.id, { number: e.target.value })} />
              </Field>
              <Field label="Act">
                <Select className="w-full" value={scene.act} onChange={(e) => updateScene(scene.id, { act: Number(e.target.value) as Scene['act'] })}>
                  {[1, 2, 3, 4, 5].map((a) => <option key={a} value={a}>Act {a}</option>)}
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="INT / EXT">
                <Select className="w-full" value={scene.intExt} onChange={(e) => updateScene(scene.id, { intExt: e.target.value as Scene['intExt'] })}>
                  {INT_EXT_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </Select>
              </Field>
              <Field label="Time of Day">
                <Select className="w-full" value={scene.timeOfDay} onChange={(e) => updateScene(scene.id, { timeOfDay: e.target.value as Scene['timeOfDay'] })}>
                  {TIME_OF_DAY_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Status">
              <Select className="w-full" value={scene.status} onChange={(e) => updateScene(scene.id, { status: e.target.value as SceneStatus })}>
                {(['outline', 'draft', 'revised', 'locked', 'scheduled', 'shot'] as SceneStatus[]).map((st) => (
                  <option key={st} value={st}>{st.toUpperCase()}</option>
                ))}
              </Select>
            </Field>
            <Field label={`Dramatic Tension: ${scene.tension}/10`}>
              <input type="range" min={1} max={10} value={scene.tension} onChange={(e) => updateScene(scene.id, { tension: Number(e.target.value) })} className="w-full accent-[var(--accent-primary)]" />
            </Field>
            <Field label="Card Color">
              <div className="flex gap-2 pt-1">
                {SCENE_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => updateScene(scene.id, { color: hex })}
                    className={`w-5.5 h-5.5 rounded-full cursor-pointer ${scene.color === hex ? 'ring-2 ring-[var(--ink-primary)] scale-110' : ''}`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </Field>
            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <Button variant="danger" size="sm" className="w-full" onClick={() => { if (window.confirm(`Delete Scene ${scene.number}?`)) deleteScene(scene.id); }}>
                <Trash2 className="w-3.5 h-3.5" /> Delete Scene
              </Button>
            </div>
          </div>
        )}

        {/* MORE SUBMENU -> NOTES */}
        {view === 'notes' && (
          <div className="space-y-3.5">
            <Field label="Synopsis">
              <Textarea rows={3} value={scene.synopsis} onChange={(e) => updateScene(scene.id, { synopsis: e.target.value })} placeholder="Brief scene summary…" />
            </Field>
            <Field label="Writer / Director Notes">
              <Textarea rows={4} value={scene.notes} onChange={(e) => updateScene(scene.id, { notes: e.target.value })} />
            </Field>
            <Field label="Continuity Notes">
              <Textarea rows={2} value={scene.continuityNotes} onChange={(e) => updateScene(scene.id, { continuityNotes: e.target.value })} />
            </Field>
            <Field label="Sound & Music Cue">
              <Textarea rows={2} value={scene.soundNote} onChange={(e) => updateScene(scene.id, { soundNote: e.target.value })} />
            </Field>
          </div>
        )}
      </div>
    </aside>
  );
}
