import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  Columns2,
  GitCompareArrows,
  Rows3,
} from 'lucide-react';
import { Scene, ScriptBlock, ScriptElementType, ScriptRevisionSnapshot } from '../../types/cinecore';
import {
  BlockDiffLine,
  SceneDiffResult,
  SideBySideRow,
  WordDiffToken,
  diffScriptScenes,
  formatSignedDelta,
} from '../../utils/diff';
import { formatDateShort } from '../../utils/id';
import { ELEMENT_META, formatEighths } from '../../utils/screenplay';
import { Badge, Button, Modal, Select } from '../common/ui';

export const LIVE_SCRIPT_ID = '__LIVE__';

const COURIER_FONT = { fontFamily: "'Courier Prime', 'Courier New', Courier, monospace" };

function blockIndentClass(type: ScriptElementType): string {
  switch (type) {
    case 'scene_heading':
      return 'font-bold uppercase tracking-wide';
    case 'character':
      return 'uppercase font-semibold pl-12 sm:pl-20';
    case 'parenthetical':
      return 'italic pl-8 sm:pl-14';
    case 'dialogue':
      return 'pl-6 sm:pl-10 pr-4';
    case 'transition':
      return 'uppercase text-right font-semibold';
    case 'shot':
      return 'uppercase font-semibold';
    case 'note':
      return 'italic opacity-80';
    default:
      return '';
  }
}

function formatBlockLabel(block: ScriptBlock): string {
  return ELEMENT_META[block.type]?.short || block.type.toUpperCase();
}

function renderWordTokens(tokens: WordDiffToken[], side: 'left' | 'right') {
  return tokens
    .filter((tok) => (side === 'left' ? tok.kind !== 'added' : tok.kind !== 'removed'))
    .map((tok, i) => {
      if (tok.kind === 'same') return <span key={i}>{tok.text}</span>;
      if (tok.kind === 'removed') {
        return (
          <mark
            key={i}
            className="bg-red-500/25 text-red-700 dark:text-red-200 rounded px-0.5 line-through decoration-red-500/70"
          >
            {tok.text}
          </mark>
        );
      }
      return (
        <mark
          key={i}
          className="bg-emerald-500/25 text-emerald-800 dark:text-emerald-200 rounded px-0.5"
        >
          {tok.text}
        </mark>
      );
    });
}

function UnifiedLineRow({ line }: { line: BlockDiffLine }) {
  const block = line.kind === 'removed' ? line.baseBlock : line.targetBlock;
  if (!block) return null;

  const rowStyles =
    line.kind === 'added'
      ? 'bg-emerald-500/10 border-l-3 border-l-emerald-500 text-[var(--ink-primary)]'
      : line.kind === 'removed'
      ? 'bg-red-500/10 border-l-3 border-l-red-500 text-[var(--ink-primary)]'
      : 'border-l-3 border-l-transparent text-[var(--ink-secondary)]';

  const gutterGlyph = line.kind === 'added' ? '+' : line.kind === 'removed' ? '−' : ' ';
  const gutterColor =
    line.kind === 'added'
      ? 'text-emerald-600 dark:text-emerald-400'
      : line.kind === 'removed'
      ? 'text-red-600 dark:text-red-400'
      : 'text-[var(--ink-muted)]/60';

  return (
    <div className={`flex items-start gap-2.5 px-3 py-1.5 text-[12.5px] leading-relaxed ${rowStyles}`}>
      <span className={`font-mono-ui w-4 shrink-0 select-none font-bold text-center ${gutterColor}`}>
        {gutterGlyph}
      </span>
      <span className="font-mono-ui text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)] w-11 text-center shrink-0 mt-0.5">
        {formatBlockLabel(block)}
      </span>
      <div
        className={`flex-1 min-w-0 whitespace-pre-wrap break-words ${blockIndentClass(block.type)} ${
          line.kind === 'removed' ? 'line-through decoration-red-500/45 opacity-90' : ''
        }`}
        style={COURIER_FONT}
      >
        {block.text || <span className="opacity-40 italic">(empty block)</span>}
      </div>
    </div>
  );
}

function SideBySideRowView({ row }: { row: SideBySideRow }) {
  const left = row.left;
  const right = row.right;

  const leftTone =
    row.kind === 'removed' || row.kind === 'modified'
      ? 'bg-red-500/10 border-l-3 border-l-red-500'
      : 'border-l-3 border-l-transparent';
  const rightTone =
    row.kind === 'added' || row.kind === 'modified'
      ? 'bg-emerald-500/10 border-l-3 border-l-emerald-500'
      : 'border-l-3 border-l-transparent';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--border-subtle)] text-[12.5px] leading-relaxed">
      <div className={`flex items-start gap-2 px-3 py-1.5 min-h-[30px] ${leftTone}`}>
        {left ? (
          <>
            <span className="font-mono-ui text-[9px] font-bold uppercase px-1 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)] w-10 text-center shrink-0 mt-0.5">
              {formatBlockLabel(left)}
            </span>
            <div
              className={`flex-1 min-w-0 whitespace-pre-wrap break-words text-[var(--ink-primary)] ${
                row.kind === 'unchanged' ? 'opacity-75' : ''
              } ${blockIndentClass(left.type)}`}
              style={COURIER_FONT}
            >
              {row.kind === 'modified' && row.wordTokens
                ? renderWordTokens(row.wordTokens, 'left')
                : left.text || <span className="opacity-40 italic">(empty)</span>}
            </div>
          </>
        ) : (
          <span className="text-[11px] font-mono-ui text-[var(--ink-muted)]/50 italic select-none">
            —
          </span>
        )}
      </div>

      <div className={`flex items-start gap-2 px-3 py-1.5 min-h-[30px] ${rightTone}`}>
        {right ? (
          <>
            <span className="font-mono-ui text-[9px] font-bold uppercase px-1 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)] w-10 text-center shrink-0 mt-0.5">
              {formatBlockLabel(right)}
            </span>
            <div
              className={`flex-1 min-w-0 whitespace-pre-wrap break-words text-[var(--ink-primary)] ${
                row.kind === 'unchanged' ? 'opacity-75' : ''
              } ${blockIndentClass(right.type)}`}
              style={COURIER_FONT}
            >
              {row.kind === 'modified' && row.wordTokens
                ? renderWordTokens(row.wordTokens, 'right')
                : right.text || <span className="opacity-40 italic">(empty)</span>}
            </div>
          </>
        ) : (
          <span className="text-[11px] font-mono-ui text-[var(--ink-muted)]/50 italic select-none">
            —
          </span>
        )}
      </div>
    </div>
  );
}

function SceneDiffCard({
  diff,
  viewMode,
  filterMode,
  expanded,
  onToggle,
  baseLabel,
  targetLabel,
}: {
  diff: SceneDiffResult;
  viewMode: 'unified' | 'side';
  filterMode: 'all' | 'changes';
  expanded: boolean;
  onToggle: () => void;
  baseLabel: string;
  targetLabel: string;
}) {
  const statusTone =
    diff.status === 'added'
      ? 'sage'
      : diff.status === 'removed'
      ? 'danger'
      : diff.status === 'modified'
      ? 'amber'
      : 'neutral';

  const statusLabel =
    diff.status === 'added'
      ? '+ Added'
      : diff.status === 'removed'
      ? '− Removed'
      : diff.status === 'modified'
      ? '~ Modified'
      : 'Unchanged';

  const visibleUnifiedLines =
    filterMode === 'changes' ? diff.lines.filter((l) => l.kind !== 'unchanged') : diff.lines;
  const visibleSideRows =
    filterMode === 'changes'
      ? diff.sideBySideRows.filter((r) => r.kind !== 'unchanged')
      : diff.sideBySideRows;

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 text-left hover:bg-[var(--bg-subtle)]/60 transition-colors cursor-pointer"
        aria-expanded={expanded}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {expanded ? (
            <ChevronDown className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
          ) : (
            <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
          )}
          <span className="font-mono-ui text-[11px] font-bold px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shrink-0">
            SC {diff.sceneNumber}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[var(--ink-primary)] truncate">
              {diff.title || 'Untitled Scene'}
            </div>
            <div
              className="text-[10.5px] text-[var(--ink-muted)] truncate"
              style={COURIER_FONT}
            >
              {diff.slugline}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {diff.metadataChanges.map((meta) => (
            <Badge key={meta} tone="teal" className="text-[10px]">
              {meta}
            </Badge>
          ))}
          {(diff.addedBlocks > 0 || diff.removedBlocks > 0) && (
            <span className="font-mono-ui text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              <span className="text-emerald-600 dark:text-emerald-400">+{diff.addedBlocks}</span>
              <span className="text-[var(--ink-muted)] mx-1">/</span>
              <span className="text-red-600 dark:text-red-400">−{diff.removedBlocks}</span>
            </span>
          )}
          {diff.wordDelta !== 0 && (
            <span
              className={`font-mono-ui text-[10.5px] font-semibold ${
                diff.wordDelta > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatSignedDelta(diff.wordDelta)}w
            </span>
          )}
          <Badge tone={statusTone}>{statusLabel}</Badge>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40">
          {viewMode === 'side' && (
            <div className="hidden md:grid grid-cols-2 divide-x divide-[var(--border-subtle)] px-3 py-1 bg-[var(--bg-subtle)]/70 font-mono-ui text-[9.5px] font-bold uppercase tracking-wider text-[var(--ink-muted)] border-b border-[var(--border-subtle)]">
              <span className="truncate pr-2">Base: {baseLabel}</span>
              <span className="truncate pl-2">Target: {targetLabel}</span>
            </div>
          )}

          {diff.status === 'unchanged' && filterMode === 'changes' ? (
            <div className="px-4 py-3 text-xs text-[var(--ink-muted)] italic">
              No text or metadata differences in this scene.
            </div>
          ) : viewMode === 'unified' ? (
            visibleUnifiedLines.length === 0 ? (
              <div className="px-4 py-3 text-xs text-[var(--ink-muted)] italic">
                Only metadata changed ({diff.metadataChanges.join(', ') || 'order/status'}). Switch to All to inspect unchanged blocks.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]/60">
                {visibleUnifiedLines.map((line, i) => (
                  <UnifiedLineRow key={i} line={line} />
                ))}
              </div>
            )
          ) : visibleSideRows.length === 0 ? (
            <div className="px-4 py-3 text-xs text-[var(--ink-muted)] italic">
              Only metadata changed ({diff.metadataChanges.join(', ') || 'order/status'}). Switch to All to inspect unchanged blocks.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]/60">
              {visibleSideRows.map((row, i) => (
                <SideBySideRowView key={i} row={row} />
              ))}
            </div>
          )}

          <div className="px-3.5 py-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 flex flex-wrap items-center justify-between gap-2 font-mono-ui text-[10px] text-[var(--ink-muted)]">
            <span>
              Words: {diff.baseWords} → {diff.targetWords} ({formatSignedDelta(diff.wordDelta)})
            </span>
            <span>
              Est. length: {formatEighths(diff.baseEighths)}p → {formatEighths(diff.targetEighths)}p
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export interface SnapshotDiffModalProps {
  open: boolean;
  onClose: () => void;
  snapshots: ScriptRevisionSnapshot[];
  currentScenes: Scene[];
  currentLabel?: string;
  initialBaseId?: string;
  initialTargetId?: string;
}

function resolveDiffSource(
  id: string,
  snapshots: ScriptRevisionSnapshot[],
  currentScenes: Scene[],
  currentLabel: string
): { label: string; scenes: Scene[] } {
  if (id === LIVE_SCRIPT_ID) {
    return { label: currentLabel, scenes: currentScenes };
  }
  const snap = snapshots.find((s) => s.id === id);
  if (!snap) {
    return { label: currentLabel, scenes: currentScenes };
  }
  return {
    label: `${snap.name} (${formatDateShort(snap.createdAt)})`,
    scenes: snap.scenes,
  };
}

export function SnapshotDiffModal({
  open,
  onClose,
  snapshots,
  currentScenes,
  currentLabel = 'Live Current Screenplay',
  initialBaseId,
  initialTargetId,
}: SnapshotDiffModalProps) {
  const defaultBase = initialBaseId || snapshots[0]?.id || LIVE_SCRIPT_ID;
  const defaultTarget = initialTargetId || LIVE_SCRIPT_ID;

  const [baseId, setBaseId] = useState(defaultBase);
  const [targetId, setTargetId] = useState(defaultTarget);
  const [filterMode, setFilterMode] = useState<'all' | 'changes'>('changes');
  const [viewMode, setViewMode] = useState<'unified' | 'side'>('unified');
  const [expandedOverrides, setExpandedOverrides] = useState<Record<string, boolean>>({});

  // Keep selections valid when snapshots prop changes or modal re-opens with new defaults
  const resolvedBaseId =
    baseId === LIVE_SCRIPT_ID || snapshots.some((s) => s.id === baseId) ? baseId : defaultBase;
  const resolvedTargetId =
    targetId === LIVE_SCRIPT_ID || snapshots.some((s) => s.id === targetId) ? targetId : defaultTarget;

  const baseSource = useMemo(
    () => resolveDiffSource(resolvedBaseId, snapshots, currentScenes, currentLabel),
    [resolvedBaseId, snapshots, currentScenes, currentLabel]
  );
  const targetSource = useMemo(
    () => resolveDiffSource(resolvedTargetId, snapshots, currentScenes, currentLabel),
    [resolvedTargetId, snapshots, currentScenes, currentLabel]
  );

  const diffResult = useMemo(
    () => diffScriptScenes(baseSource.scenes, targetSource.scenes),
    [baseSource.scenes, targetSource.scenes]
  );

  const visibleScenes = useMemo(
    () =>
      filterMode === 'changes'
        ? diffResult.scenes.filter((sc) => sc.status !== 'unchanged')
        : diffResult.scenes,
    [diffResult.scenes, filterMode]
  );

  const isExpanded = (key: string, status: SceneDiffResult['status']): boolean => {
    if (key in expandedOverrides) return expandedOverrides[key];
    return status !== 'unchanged';
  };

  const handleToggleScene = (key: string, status: SceneDiffResult['status']) => {
    setExpandedOverrides((prev) => ({
      ...prev,
      [key]: !(key in prev ? prev[key] : status !== 'unchanged'),
    }));
  };

  const handleExpandAll = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    for (const sc of visibleScenes) next[sc.key] = expand;
    setExpandedOverrides(next);
  };

  const handleSwap = () => {
    setBaseId(resolvedTargetId);
    setTargetId(resolvedBaseId);
    setExpandedOverrides({});
  };

  const { summary } = diffResult;
  const totalSceneChanges = summary.addedScenes + summary.removedScenes + summary.modifiedScenes;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Script Revision Diff"
      subtitle="Compare any saved snapshot against another snapshot or your live current screenplay."
      width="max-w-5xl"
    >
      <div className="space-y-4">
        {/* Source Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2.5 items-end p-3.5 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-subtle)]">
          <div className="space-y-1 min-w-0">
            <span className="font-mono-ui text-[9.5px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Base (Older)
            </span>
            <Select
              value={resolvedBaseId}
              onChange={(e) => {
                setBaseId(e.target.value);
                setExpandedOverrides({});
              }}
              className="w-full text-xs"
              aria-label="Base revision"
            >
              {snapshots.map((snap) => (
                <option key={snap.id} value={snap.id}>
                  {snap.name} — {formatDateShort(snap.createdAt)} ({snap.sceneCount} sc)
                </option>
              ))}
              <option value={LIVE_SCRIPT_ID}>
                {currentLabel} ({currentScenes.length} sc)
              </option>
            </Select>
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={handleSwap}
            title="Swap base and target"
            aria-label="Swap base and target revisions"
            className="self-center sm:self-end h-[34px]"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </Button>

          <div className="space-y-1 min-w-0">
            <span className="font-mono-ui text-[9.5px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Target (Newer)
            </span>
            <Select
              value={resolvedTargetId}
              onChange={(e) => {
                setTargetId(e.target.value);
                setExpandedOverrides({});
              }}
              className="w-full text-xs"
              aria-label="Target revision"
            >
              <option value={LIVE_SCRIPT_ID}>
                {currentLabel} ({currentScenes.length} sc)
              </option>
              {snapshots.map((snap) => (
                <option key={snap.id} value={snap.id}>
                  {snap.name} — {formatDateShort(snap.createdAt)} ({snap.sceneCount} sc)
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* Summary KPI Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="sage" className="font-mono-ui text-[11px] px-2.5 py-1">
            +{summary.addedScenes} added
          </Badge>
          <Badge tone="danger" className="font-mono-ui text-[11px] px-2.5 py-1">
            −{summary.removedScenes} removed
          </Badge>
          <Badge tone="amber" className="font-mono-ui text-[11px] px-2.5 py-1">
            ~{summary.modifiedScenes} changed
          </Badge>
          <Badge tone="neutral" className="font-mono-ui text-[11px] px-2.5 py-1">
            {formatSignedDelta(summary.wordDelta, ' words')}
          </Badge>
          <Badge tone="teal" className="font-mono-ui text-[11px] px-2.5 py-1">
            {formatSignedDelta(summary.pageDelta, ' pgs')} ({formatEighths(summary.baseEighths)} → {formatEighths(summary.targetEighths)})
          </Badge>
          <span className="ml-auto font-mono-ui text-[10.5px] text-[var(--ink-muted)]">
            <span className="text-emerald-600 dark:text-emerald-400">+{summary.addedBlocks}</span>
            {' / '}
            <span className="text-red-600 dark:text-red-400">−{summary.removedBlocks}</span>
            {' blocks'}
          </span>
        </div>

        {/* Filter & Layout Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-0.5" role="group" aria-label="Diff filter">
              <button
                type="button"
                onClick={() => setFilterMode('changes')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  filterMode === 'changes'
                    ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Changes Only ({totalSceneChanges})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  filterMode === 'all'
                    ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                All Scenes ({diffResult.scenes.length})
              </button>
            </div>

            <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-0.5" role="group" aria-label="Diff layout">
              <button
                type="button"
                onClick={() => setViewMode('unified')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  viewMode === 'unified'
                    ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Rows3 className="w-3.5 h-3.5" /> Unified
              </button>
              <button
                type="button"
                onClick={() => setViewMode('side')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  viewMode === 'side'
                    ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" /> Side-by-Side
              </button>
            </div>
          </div>

          {visibleScenes.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="ghost" onClick={() => handleExpandAll(true)}>
                Expand All
              </Button>
              <Button size="sm" variant="ghost" onClick={() => handleExpandAll(false)}>
                Collapse All
              </Button>
            </div>
          )}
        </div>

        {/* Scene Diff List */}
        {visibleScenes.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-12 px-6 border border-dashed border-[var(--border-strong)] rounded-xl bg-[var(--bg-subtle)]/35">
            <GitCompareArrows className="w-8 h-8 text-[var(--ink-muted)] mb-2" />
            <div className="font-display text-xl text-[var(--ink-primary)]">
              No differences detected
            </div>
            <p className="text-xs text-[var(--ink-secondary)] mt-1 max-w-md">
              {resolvedBaseId === resolvedTargetId
                ? 'Both sides point to the same revision. Select a different snapshot or target above.'
                : 'These two revisions have identical scenes, metadata, and screenplay blocks.'}
            </p>
            {filterMode === 'changes' && diffResult.scenes.length > 0 && (
              <Button size="sm" variant="secondary" className="mt-3" onClick={() => setFilterMode('all')}>
                View All {diffResult.scenes.length} Scenes
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {visibleScenes.map((scDiff) => (
              <SceneDiffCard
                key={scDiff.key}
                diff={scDiff}
                viewMode={viewMode}
                filterMode={filterMode}
                expanded={isExpanded(scDiff.key, scDiff.status)}
                onToggle={() => handleToggleScene(scDiff.key, scDiff.status)}
                baseLabel={baseSource.label}
                targetLabel={targetSource.label}
              />
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
