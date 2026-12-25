import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  GitBranch,
  PenLine,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  CONFLICT_BLUEPRINTS,
  SETTING_OPTION_GROUPS,
  STAGE_GENERIC_OPTIONS,
  WANT_OPTIONS,
  WORLD_RULES_OPTIONS,
} from '../../data/storyFlowOptions';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { StoryFlowItem, StoryFlowStage } from '../../types/cinecore';
import { makeId } from '../../utils/id';
import { Badge, Button, Card, Input, Select, Textarea } from '../common/ui';

const OTHER_VALUE = '__other__';

const STAGE_COLORS = ['#0ea5a4', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#f97316', '#10b981', '#ec4899'];

function buildSmoothWavePath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = (p0.x + p1.x) / 2;
    d += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function resolveItemLabel(it: StoryFlowItem): string {
  if (it.choice === OTHER_VALUE) return it.customText.trim();
  return (it.customText.trim() || it.choice || '').trim();
}

function getStageItems(stage: StoryFlowStage): StoryFlowItem[] {
  if (stage.items && stage.items.length > 0) return stage.items;
  // Migrate any legacy selectedChoices cleanly on display
  if (stage.selectedChoices && stage.selectedChoices.length > 0) {
    return stage.selectedChoices.map((c, idx) => ({
      id: `${stage.id}_m_${idx}`,
      choice: c,
      customText: c,
      details: idx === 0 ? stage.summary || '' : '',
    }));
  }
  return [];
}

function getAllOptionStrings(stageKey: string): string[] {
  if (stageKey === 'setting') return SETTING_OPTION_GROUPS.flatMap((g) => g.items);
  if (stageKey === 'want') return WANT_OPTIONS;
  if (stageKey === 'conflict') return CONFLICT_BLUEPRINTS.map((b) => b.label);
  return STAGE_GENERIC_OPTIONS[stageKey] || [];
}

export function StoryFlowView() {
  const project = useActiveProject();
  const {
    ensureStoryFlow,
    addStoryFlowStage,
    updateStoryFlowStage,
    deleteStoryFlowStage,
    moveStoryFlowStage,
    toggleSceneInStoryFlowStage,
    createSceneFromStoryFlow,
    navigateToEntity,
  } = useCineCoreStore();

  const stages = useMemo<StoryFlowStage[]>(() => project.storyFlow || [], [project.storyFlow]);
  // Expand Setting & Conflict by default; click any stage header to open/close inline
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({
    setting: true,
    conflict: true,
  });
  const [rulePick, setRulePick] = useState('');
  const [customRule, setCustomRule] = useState('');

  const isExpanded = (st: StoryFlowStage) =>
    expandedKeys[st.id] ?? expandedKeys[st.stageKey] ?? false;

  const toggleExpanded = (st: StoryFlowStage) => {
    const cur = isExpanded(st);
    setExpandedKeys((prev) => ({ ...prev, [st.id]: !cur, [st.stageKey]: !cur }));
  };

  // Derive Conflict-driven suggestions quietly for downstream dropdowns
  const conflictStage = stages.find((s) => s.stageKey === 'conflict');
  const activeConflicts = useMemo(() => {
    if (!conflictStage) return [];
    const labels = getStageItems(conflictStage).map(resolveItemLabel).filter(Boolean);
    return CONFLICT_BLUEPRINTS.filter((bp) => labels.includes(bp.label));
  }, [conflictStage]);

  const suggestedByStage = useMemo<Record<string, Set<string>>>(() => {
    const out: Record<string, Set<string>> = {
      side_quest: new Set(),
      fight: new Set(),
      final_result: new Set(),
      conclusion: new Set(),
    };
    for (const bp of activeConflicts) {
      bp.suggestedSideQuests.forEach((x) => out.side_quest.add(x));
      bp.suggestedFights.forEach((x) => out.fight.add(x));
      bp.suggestedResults.forEach((x) => out.final_result.add(x));
      bp.suggestedConclusions.forEach((x) => out.conclusion.add(x));
    }
    return out;
  }, [activeConflicts]);

  const commitItems = (stage: StoryFlowStage, nextItems: StoryFlowItem[]) => {
    const labels = nextItems.map(resolveItemLabel).filter(Boolean);
    updateStoryFlowStage(stage.id, {
      items: nextItems,
      selectedChoices: labels,
      summary: nextItems.map((it) => it.details.trim()).filter(Boolean).join('\n\n') || stage.summary,
    });
  };

  const addEntry = (stage: StoryFlowStage) => {
    const cur = getStageItems(stage);
    const next: StoryFlowItem[] = [
      ...cur,
      { id: makeId('sfi'), choice: '', customText: '', details: '' },
    ];
    commitItems(stage, next);
    setExpandedKeys((prev) => ({ ...prev, [stage.id]: true, [stage.stageKey]: true }));
  };

  const updateEntry = (stage: StoryFlowStage, entryId: string, patch: Partial<StoryFlowItem>) => {
    const cur = getStageItems(stage);
    const next = cur.map((it) => (it.id === entryId ? { ...it, ...patch } : it));
    commitItems(stage, next);
  };

  const removeEntry = (stage: StoryFlowStage, entryId: string) => {
    const cur = getStageItems(stage);
    commitItems(
      stage,
      cur.filter((it) => it.id !== entryId)
    );
  };

  const addRule = (stage: StoryFlowStage, value: string) => {
    const clean = value.trim();
    if (!clean) return;
    const cur = stage.worldRules || [];
    if (!cur.includes(clean)) {
      updateStoryFlowStage(stage.id, { worldRules: [...cur, clean] });
    }
  };

  const removeRule = (stage: StoryFlowStage, value: string) => {
    updateStoryFlowStage(stage.id, {
      worldRules: (stage.worldRules || []).filter((r) => r !== value),
    });
  };

  // Compact Wave Chart geometry
  const W = 920;
  const H = 165;
  const PAD_X = 56;
  const PAD_TOP = 20;
  const PAD_BOT = 34;
  const plotW = W - PAD_X * 2;
  const plotH = H - PAD_TOP - PAD_BOT;
  const zeroY = PAD_TOP + plotH / 2;

  const chartPoints = useMemo(
    () =>
      stages.map((st, idx) => {
        const x = stages.length === 1 ? W / 2 : PAD_X + (idx / (stages.length - 1)) * plotW;
        const norm = (5 - Math.max(-5, Math.min(5, st.level))) / 10;
        const y = PAD_TOP + norm * plotH;
        return { stage: st, x, y };
      }),
    [stages, plotW, plotH]
  );

  const linePath = useMemo(() => buildSmoothWavePath(chartPoints), [chartPoints]);
  const areaPath = useMemo(() => {
    if (chartPoints.length === 0) return '';
    return `${linePath} L ${chartPoints[chartPoints.length - 1].x} ${zeroY} L ${chartPoints[0].x} ${zeroY} Z`;
  }, [chartPoints, linePath, zeroY]);

  const jumpToStageCard = (st: StoryFlowStage) => {
    setExpandedKeys((prev) => ({ ...prev, [st.id]: true, [st.stageKey]: true }));
    requestAnimationFrame(() => {
      document.getElementById(`sf-card-${st.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const singularLabel = (stage: StoryFlowStage) => {
    if (stage.stageKey === 'setting') return 'Setting';
    if (stage.stageKey === 'want') return 'Want';
    if (stage.stageKey === 'conflict') return 'Conflict';
    if (stage.stageKey === 'side_quest') return 'Side Quest';
    if (stage.stageKey === 'fight') return 'Fight';
    if (stage.stageKey === 'final_result') return 'Result';
    if (stage.stageKey === 'conclusion') return 'Conclusion';
    return 'Item';
  };

  return (
    <div data-scroll-key="flow" className="h-full overflow-y-auto px-4 sm:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-5 animate-enter">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-violet)] flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5" />
              Pre-Writing Story Planner · {project.meta.format}
            </div>
            <h1 className="font-display text-3xl text-[var(--ink-primary)] mt-0.5">
              Story Flow
            </h1>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              Click any stage to edit it directly in place. Pick an option, choose <strong>Other</strong> to write manually, and add your own details right below it. Add multiple Conflicts or Settings whenever your story needs them.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const id = addStoryFlowStage({ label: '', subtitle: '', level: 0, stakes: 0 });
              setExpandedKeys((prev) => ({ ...prev, [id]: true }));
            }}
          >
            <Plus className="w-3.5 h-3.5" /> Add Stage
          </Button>
        </div>

        {stages.length === 0 ? (
          <Card className="p-8 text-center space-y-4">
            <div className="mx-auto w-11 h-11 rounded-2xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] flex items-center justify-center">
              <GitBranch className="w-5 h-5" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h2 className="font-display text-xl text-[var(--ink-primary)]">No Story Flow Stages Defined</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Start from a blank canvas and define your own stages, emotional highs/lows, and stakes—or initialize the 7 blank film arc buckets.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  const id = addStoryFlowStage({ label: '', subtitle: '', level: 0, stakes: 0 });
                  setExpandedKeys((prev) => ({ ...prev, [id]: true }));
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Add Custom Stage
              </Button>
              <Button size="sm" variant="secondary" onClick={() => ensureStoryFlow()}>
                Initialize 7 Blank Film Stages
              </Button>
            </div>
          </Card>
        ) : (
        <>
        {/* Compact Interactive Wave Overview (click any node to expand inline) */}
        <Card className="p-3 overflow-hidden">
          <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[640px] h-auto select-none">
              <defs>
                <linearGradient id="sfFill2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0.12" />
                </linearGradient>
                <linearGradient id="sfStroke2" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#0ea5a4" />
                  <stop offset="40%" stopColor="#3b82f6" />
                  <stop offset="70%" stopColor="#ef4444" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>
              <line x1={PAD_X - 8} y1={zeroY} x2={W - PAD_X + 8} y2={zeroY} stroke="var(--border-subtle)" strokeDasharray="4 4" />
              {areaPath && <path d={areaPath} fill="url(#sfFill2)" />}
              {linePath && <path d={linePath} fill="none" stroke="url(#sfStroke2)" strokeWidth="2.8" strokeLinecap="round" />}
              {chartPoints.map(({ stage, x, y }) => {
                const count = getStageItems(stage).length;
                const open = isExpanded(stage);
                return (
                  <g key={stage.id} className="cursor-pointer" onClick={() => jumpToStageCard(stage)}>
                    {open && <circle cx={x} cy={y} r={13} fill={stage.color} fillOpacity="0.2" />}
                    <circle cx={x} cy={y} r={8} fill={stage.color} stroke="var(--bg-surface-solid)" strokeWidth="2" />
                    <text x={x} y={y + 3} textAnchor="middle" fill="#fff" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                      {count || stage.level}
                    </text>
                    <text x={x} y={H - 12} textAnchor="middle" fill={open ? 'var(--ink-primary)' : 'var(--ink-secondary)'} fontSize="10.5" fontWeight={open ? '700' : '600'} fontFamily="Inter, system-ui, sans-serif">
                      {stage.label || 'Untitled Stage'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </Card>

        {/* Inline Accordion Cards — EVERY stage edits RIGHT WHERE IT LIVES (zero scrolling away!) */}
        <div className="space-y-3">
          {stages.map((stage, idx) => {
            const open = isExpanded(stage);
            const items = getStageItems(stage);
            const knownOptions = getAllOptionStrings(stage.stageKey);
            const suggestedSet = suggestedByStage[stage.stageKey];
            const noun = singularLabel(stage);
            const summaryPreview = items.map(resolveItemLabel).filter(Boolean).join(' · ');

            return (
              <Card
                key={stage.id}
                id={`sf-card-${stage.id}`}
                className="overflow-hidden transition-all"
                style={{ borderLeftWidth: '4px', borderLeftColor: stage.color }}
              >
                {/* Card Header (click to expand/collapse inline) */}
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleExpanded(stage)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    {open ? (
                      <ChevronDown className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-[var(--ink-primary)]">
                          {idx + 1}. {stage.label || 'Untitled Stage'}
                        </span>
                        {items.length > 0 && (
                          <Badge color={stage.color}>{items.length} {noun}{items.length === 1 ? '' : 's'}</Badge>
                        )}
                        {stage.linkedSceneIds.length > 0 && (
                          <Badge tone="neutral">{stage.linkedSceneIds.length} sc</Badge>
                        )}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)] truncate mt-0.5">
                        {summaryPreview || stage.subtitle}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-7 px-2.5 text-[11px]"
                      onClick={() => addEntry(stage)}
                    >
                      <Plus className="w-3 h-3" /> Add {noun}
                    </Button>
                    <button
                      type="button"
                      disabled={idx <= 0}
                      aria-label="Move stage up"
                      onClick={() => moveStoryFlowStage(stage.id, 'up')}
                      className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx >= stages.length - 1}
                      aria-label="Move stage down"
                      onClick={() => moveStoryFlowStage(stage.id, 'down')}
                      className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete stage"
                      onClick={() => {
                        if (window.confirm(`Remove "${stage.label || 'Untitled Stage'}"?`)) deleteStoryFlowStage(stage.id);
                      }}
                      className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-red-500/12 hover:text-red-500 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Editor Body — right under the header, zero scrolling! */}
                {open && (
                  <div className="px-4 pb-4 pt-2 border-t border-[var(--border-subtle)] space-y-4">
                    {/* Optional Stage Rename + Write Scene Action */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Input
                        value={stage.label}
                        onChange={(e) => updateStoryFlowStage(stage.id, { label: e.target.value })}
                        placeholder="Stage title (e.g. Setting, Inciting Incident)"
                        aria-label="Stage title"
                        className="text-xs font-semibold py-1 max-w-[260px]"
                      />
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          {STAGE_COLORS.slice(0, 6).map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`Color ${hex}`}
                              onClick={() => updateStoryFlowStage(stage.id, { color: hex })}
                              className={`w-4 h-4 rounded-full cursor-pointer ${
                                stage.color === hex ? 'ring-2 ring-[var(--ink-primary)] scale-110' : 'opacity-65 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <Button
                          size="sm"
                          variant="primary"
                          className="h-7 px-2.5 text-[11px]"
                          onClick={() => createSceneFromStoryFlow(stage.id)}
                        >
                          <PenLine className="w-3 h-3" /> Write Scene
                        </Button>
                      </div>
                    </div>

                    {/* Editable Entries List (e.g., Setting 1, Conflict 1, Conflict 2...) */}
                    {items.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-subtle)]/30">
                        <span className="text-xs text-[var(--ink-muted)]">
                          No {noun.toLowerCase()} added yet. Choose a preset option or select <strong>Other</strong> to write your own.
                        </span>
                        <Button size="sm" variant="primary" onClick={() => addEntry(stage)}>
                          <Plus className="w-3.5 h-3.5" /> Add {noun}
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {items.map((item, eIdx) => {
                          const isOther =
                            item.choice === OTHER_VALUE ||
                            (item.choice !== '' && !knownOptions.includes(item.choice));
                          const selectVal = isOther ? OTHER_VALUE : item.choice;

                          return (
                            <div
                              key={item.id}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-3 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className="font-mono-ui text-[10px] font-bold uppercase px-2 py-0.5 rounded-full text-white shrink-0"
                                  style={{ backgroundColor: stage.color }}
                                >
                                  {noun} {eIdx + 1}
                                </span>

                                <Select
                                  aria-label={`Select ${noun} ${eIdx + 1}`}
                                  value={selectVal}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === OTHER_VALUE) {
                                      updateEntry(stage, item.id, { choice: OTHER_VALUE });
                                    } else {
                                      updateEntry(stage, item.id, { choice: val, customText: val });
                                    }
                                  }}
                                  className="flex-1 min-w-[200px] text-xs py-1.5"
                                >
                                  <option value="">Choose {noun}…</option>
                                  {stage.stageKey === 'setting'
                                    ? SETTING_OPTION_GROUPS.map((grp) => (
                                        <optgroup key={grp.group} label={grp.group}>
                                          {grp.items.map((opt) => (
                                            <option key={opt} value={opt}>{opt}</option>
                                          ))}
                                        </optgroup>
                                      ))
                                    : knownOptions.map((opt) => (
                                        <option key={opt} value={opt}>
                                          {suggestedSet?.has(opt) ? `★ ${opt} (matches conflict)` : opt}
                                        </option>
                                      ))}
                                  <option value={OTHER_VALUE}>Other (Write manually)…</option>
                                </Select>

                                <button
                                  type="button"
                                  onClick={() => removeEntry(stage, item.id)}
                                  title={`Remove ${noun} ${eIdx + 1}`}
                                  aria-label={`Remove ${noun} ${eIdx + 1}`}
                                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-red-500/12 hover:text-red-500 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Inline Manual Title Input — shows when "Other" is picked OR let user refine */}
                              {selectVal === OTHER_VALUE && (
                                <Input
                                  autoFocus={!item.customText}
                                  value={item.customText}
                                  onChange={(e) => updateEntry(stage, item.id, { customText: e.target.value })}
                                  placeholder={`Write your custom ${noun.toLowerCase()}… (e.g., Night Pharmacy, Rival Brothers)`}
                                  className="text-xs py-1.5"
                                />
                              )}

                              {/* Details Box RIGHT UNDERNEATH the exact Setting / Conflict */}
                              <Textarea
                                rows={2}
                                value={item.details}
                                onChange={(e) => updateEntry(stage, item.id, { details: e.target.value })}
                                placeholder={`Details for ${resolveItemLabel(item) || `${noun} ${eIdx + 1}`} — what happens, rules, tone, stakes…`}
                                className="text-xs leading-relaxed"
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Compact World Rules Picker (ONLY inside The Setting card) */}
                    {stage.stageKey === 'setting' && (
                      <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                            World Rules
                          </span>
                          <Select
                            aria-label="Add world rule"
                            value={rulePick}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (v === OTHER_VALUE) {
                                setRulePick(OTHER_VALUE);
                              } else if (v) {
                                addRule(stage, v);
                                setRulePick('');
                              }
                            }}
                            className="text-xs py-1 h-8"
                          >
                            <option value="">+ Pick a rule…</option>
                            {WORLD_RULES_OPTIONS.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                            <option value={OTHER_VALUE}>Other (Write manually)…</option>
                          </Select>
                          {rulePick === OTHER_VALUE && (
                            <div className="flex gap-1.5 flex-1 min-w-[200px]">
                              <Input
                                value={customRule}
                                onChange={(e) => setCustomRule(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    addRule(stage, customRule);
                                    setCustomRule('');
                                    setRulePick('');
                                  }
                                }}
                                placeholder="Write custom rule…"
                                className="text-xs py-1"
                              />
                              <Button
                                size="sm"
                                variant="secondary"
                                type="button"
                                onClick={() => {
                                  addRule(stage, customRule);
                                  setCustomRule('');
                                  setRulePick('');
                                }}
                              >
                                Add
                              </Button>
                            </div>
                          )}
                        </div>
                        {(stage.worldRules || []).length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {(stage.worldRules || []).map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => removeRule(stage, r)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] cursor-pointer"
                                title="Click to remove"
                              >
                                {r} ×
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Compact Footer: High/Low, Stakes & Linked Scenes */}
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        <label className="flex items-center gap-2">
                          <span className="text-[var(--ink-muted)] font-mono-ui text-[10px] uppercase">High/Low</span>
                          <input
                            type="range"
                            min={-5}
                            max={5}
                            value={stage.level}
                            onChange={(e) => updateStoryFlowStage(stage.id, { level: Number(e.target.value) })}
                            className="w-24 accent-[var(--accent-primary)] cursor-pointer"
                          />
                          <span className="font-mono-ui font-bold w-6 text-right" style={{ color: stage.color }}>
                            {stage.level > 0 ? `+${stage.level}` : stage.level}
                          </span>
                        </label>
                        <label className="flex items-center gap-2">
                          <span className="text-[var(--ink-muted)] font-mono-ui text-[10px] uppercase">Stakes</span>
                          <input
                            type="range"
                            min={0}
                            max={10}
                            value={stage.stakes}
                            onChange={(e) => updateStoryFlowStage(stage.id, { stakes: Number(e.target.value) })}
                            className="w-20 accent-[var(--accent-primary)] cursor-pointer"
                          />
                          <span className="font-mono-ui font-bold">{stage.stakes}/10</span>
                        </label>
                      </div>

                      {project.scenes.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1">
                          <Clapperboard className="w-3 h-3 text-[var(--ink-muted)] mr-0.5" />
                          {project.scenes.map((sc) => {
                            const linked = stage.linkedSceneIds.includes(sc.id);
                            return (
                              <div key={sc.id} className="inline-flex items-center rounded-full border border-[var(--border-subtle)] overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => toggleSceneInStoryFlowStage(stage.id, sc.id)}
                                  className={`px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                                    linked ? 'bg-[var(--accent-primary)] text-white' : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                                  }`}
                                >
                                  SC {sc.number}
                                </button>
                                {linked && (
                                  <button
                                    type="button"
                                    title={`Open Scene ${sc.number}`}
                                    onClick={() => navigateToEntity('scene', sc.id)}
                                    className="px-1 py-0.5 bg-[var(--accent-primary)] text-white/90 border-l border-white/25 cursor-pointer"
                                  >
                                    <ArrowRight className="w-2.5 h-2.5" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
        </>
        )}
      </div>
    </div>
  );
}
