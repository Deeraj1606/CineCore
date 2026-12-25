import { Scene, ScriptBlock } from '../types/cinecore';
import { formatSlugline, getSceneEighths, getSceneWordCount } from './screenplay';

export type DiffLineKind = 'unchanged' | 'added' | 'removed';

export interface WordDiffToken {
  kind: 'same' | 'added' | 'removed';
  text: string;
}

export interface BlockDiffLine {
  kind: DiffLineKind;
  baseBlock?: ScriptBlock;
  targetBlock?: ScriptBlock;
  baseIndex?: number;
  targetIndex?: number;
}

export interface SideBySideRow {
  kind: 'unchanged' | 'added' | 'removed' | 'modified';
  left?: ScriptBlock;
  right?: ScriptBlock;
  leftIndex?: number;
  rightIndex?: number;
  wordTokens?: WordDiffToken[];
}

export type SceneDiffStatus = 'added' | 'removed' | 'modified' | 'unchanged';

export interface SceneDiffResult {
  key: string;
  status: SceneDiffStatus;
  sceneNumber: string;
  baseScene?: Scene;
  targetScene?: Scene;
  title: string;
  slugline: string;
  metadataChanges: string[];
  lines: BlockDiffLine[];
  sideBySideRows: SideBySideRow[];
  addedBlocks: number;
  removedBlocks: number;
  baseWords: number;
  targetWords: number;
  wordDelta: number;
  baseEighths: number;
  targetEighths: number;
  eighthsDelta: number;
  orderChanged: boolean;
}

export interface ScriptDiffSummary {
  addedScenes: number;
  removedScenes: number;
  modifiedScenes: number;
  unchangedScenes: number;
  baseSceneCount: number;
  targetSceneCount: number;
  baseWordCount: number;
  targetWordCount: number;
  wordDelta: number;
  baseEighths: number;
  targetEighths: number;
  eighthsDelta: number;
  basePages: number;
  targetPages: number;
  pageDelta: number;
  addedBlocks: number;
  removedBlocks: number;
}

export interface ScriptDiffResult {
  scenes: SceneDiffResult[];
  summary: ScriptDiffSummary;
}

const MAX_LCS_CELLS = 250_000;
const MAX_WORD_LCS_CELLS = 160_000;

function blockKey(block: ScriptBlock): string {
  return `${block.type}\u0000${block.text}`;
}

function normalizedSceneFallbackKey(scene: Scene): string {
  return `${scene.number.trim()}|${scene.intExt}|${scene.subLocation.trim().toUpperCase()}|${scene.timeOfDay}`;
}

function lcsDiffIndices(baseKeys: string[], targetKeys: string[], maxCells: number): Array<{
  kind: DiffLineKind;
  baseIdx?: number;
  targetIdx?: number;
}> {
  let start = 0;
  while (
    start < baseKeys.length &&
    start < targetKeys.length &&
    baseKeys[start] === targetKeys[start]
  ) {
    start++;
  }

  let baseEnd = baseKeys.length - 1;
  let targetEnd = targetKeys.length - 1;
  while (
    baseEnd >= start &&
    targetEnd >= start &&
    baseKeys[baseEnd] === targetKeys[targetEnd]
  ) {
    baseEnd--;
    targetEnd--;
  }

  const out: Array<{ kind: DiffLineKind; baseIdx?: number; targetIdx?: number }> = [];
  for (let i = 0; i < start; i++) {
    out.push({ kind: 'unchanged', baseIdx: i, targetIdx: i });
  }

  const m = baseEnd - start + 1;
  const n = targetEnd - start + 1;

  if (m === 0) {
    for (let j = start; j <= targetEnd; j++) {
      out.push({ kind: 'added', targetIdx: j });
    }
  } else if (n === 0) {
    for (let i = start; i <= baseEnd; i++) {
      out.push({ kind: 'removed', baseIdx: i });
    }
  } else if (m * n <= maxCells) {
    const stride = n + 1;
    const dp = new Uint32Array((m + 1) * stride);
    for (let i = m - 1; i >= 0; i--) {
      const a = baseKeys[start + i];
      const rowOffset = i * stride;
      const nextRowOffset = (i + 1) * stride;
      for (let j = n - 1; j >= 0; j--) {
        if (a === targetKeys[start + j]) {
          dp[rowOffset + j] = dp[nextRowOffset + j + 1] + 1;
        } else {
          const down = dp[nextRowOffset + j];
          const right = dp[rowOffset + j + 1];
          dp[rowOffset + j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (baseKeys[start + i] === targetKeys[start + j]) {
        out.push({ kind: 'unchanged', baseIdx: start + i, targetIdx: start + j });
        i++;
        j++;
      } else if (dp[(i + 1) * stride + j] >= dp[i * stride + j + 1]) {
        out.push({ kind: 'removed', baseIdx: start + i });
        i++;
      } else {
        out.push({ kind: 'added', targetIdx: start + j });
        j++;
      }
    }
    while (i < m) {
      out.push({ kind: 'removed', baseIdx: start + i });
      i++;
    }
    while (j < n) {
      out.push({ kind: 'added', targetIdx: start + j });
      j++;
    }
  } else {
    // Fallback for extremely large diffs to keep UI responsive
    for (let i = start; i <= baseEnd; i++) {
      out.push({ kind: 'removed', baseIdx: i });
    }
    for (let j = start; j <= targetEnd; j++) {
      out.push({ kind: 'added', targetIdx: j });
    }
  }

  for (let i = baseEnd + 1, j = targetEnd + 1; i < baseKeys.length; i++, j++) {
    out.push({ kind: 'unchanged', baseIdx: i, targetIdx: j });
  }

  return out;
}

/** Word-level inline diff preserving whitespace tokens */
export function diffWords(baseText: string, targetText: string): WordDiffToken[] {
  if (baseText === targetText) {
    return baseText ? [{ kind: 'same', text: baseText }] : [];
  }
  const baseTokens = baseText.split(/(\s+)/).filter(Boolean);
  const targetTokens = targetText.split(/(\s+)/).filter(Boolean);
  const ops = lcsDiffIndices(baseTokens, targetTokens, MAX_WORD_LCS_CELLS);

  const merged: WordDiffToken[] = [];
  for (const op of ops) {
    const kind: WordDiffToken['kind'] = op.kind === 'unchanged' ? 'same' : op.kind;
    const text = kind === 'added' ? targetTokens[op.targetIdx!] : baseTokens[op.baseIdx!];
    const prev = merged[merged.length - 1];
    if (prev && prev.kind === kind) {
      prev.text += text;
    } else {
      merged.push({ kind, text });
    }
  }
  return merged;
}

/** Block-level LCS diff between two screenplay block arrays */
export function diffBlocks(baseBlocks: ScriptBlock[], targetBlocks: ScriptBlock[]): BlockDiffLine[] {
  const baseKeys = baseBlocks.map(blockKey);
  const targetKeys = targetBlocks.map(blockKey);
  const ops = lcsDiffIndices(baseKeys, targetKeys, MAX_LCS_CELLS);
  return ops.map((op) => ({
    kind: op.kind,
    baseBlock: op.baseIdx !== undefined ? baseBlocks[op.baseIdx] : undefined,
    targetBlock: op.targetIdx !== undefined ? targetBlocks[op.targetIdx] : undefined,
    baseIndex: op.baseIdx,
    targetIndex: op.targetIdx,
  }));
}

/** Align unified diff lines into side-by-side rows with inline word diffs for modified pairs */
export function buildSideBySideRows(lines: BlockDiffLine[]): SideBySideRow[] {
  const rows: SideBySideRow[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.kind === 'unchanged') {
      rows.push({
        kind: 'unchanged',
        left: line.baseBlock,
        right: line.targetBlock,
        leftIndex: line.baseIndex,
        rightIndex: line.targetIndex,
      });
      i++;
      continue;
    }

    const removedRun: BlockDiffLine[] = [];
    while (i < lines.length && lines[i].kind === 'removed') {
      removedRun.push(lines[i]);
      i++;
    }
    const addedRun: BlockDiffLine[] = [];
    while (i < lines.length && lines[i].kind === 'added') {
      addedRun.push(lines[i]);
      i++;
    }

    const pairCount = Math.max(removedRun.length, addedRun.length);
    for (let k = 0; k < pairCount; k++) {
      const rem = removedRun[k];
      const add = addedRun[k];
      if (rem && add && rem.baseBlock && add.targetBlock) {
        rows.push({
          kind: 'modified',
          left: rem.baseBlock,
          right: add.targetBlock,
          leftIndex: rem.baseIndex,
          rightIndex: add.targetIndex,
          wordTokens: diffWords(rem.baseBlock.text, add.targetBlock.text),
        });
      } else if (rem) {
        rows.push({
          kind: 'removed',
          left: rem.baseBlock,
          leftIndex: rem.baseIndex,
        });
      } else if (add) {
        rows.push({
          kind: 'added',
          right: add.targetBlock,
          rightIndex: add.targetIndex,
        });
      }
    }
  }

  return rows;
}

function getMetadataChanges(base: Scene, target: Scene): string[] {
  const changes: string[] = [];
  if (base.number !== target.number) changes.push(`Scene # (${base.number} → ${target.number})`);
  if (base.title !== target.title) changes.push('Title');
  if (base.intExt !== target.intExt || base.subLocation !== target.subLocation || base.timeOfDay !== target.timeOfDay) {
    changes.push('Slugline');
  }
  if (base.act !== target.act) changes.push(`Act (${base.act} → ${target.act})`);
  if (base.status !== target.status) changes.push(`Status (${base.status} → ${target.status})`);
  if (base.synopsis !== target.synopsis) changes.push('Synopsis');
  return changes;
}

/**
 * Diffs two screenplay scene lists (e.g., snapshot vs. snapshot, or snapshot vs. live script).
 */
export function diffScriptScenes(baseScenes: Scene[], targetScenes: Scene[]): ScriptDiffResult {
  const baseById = new Map<string, { scene: Scene; index: number }>();
  baseScenes.forEach((scene, index) => baseById.set(scene.id, { scene, index }));

  const targetById = new Map<string, { scene: Scene; index: number }>();
  targetScenes.forEach((scene, index) => targetById.set(scene.id, { scene, index }));

  // Match by scene ID first
  const matchedBaseIndices = new Set<number>();
  const matchedTargetToBase = new Map<number, number>();

  targetScenes.forEach((tScene, tIdx) => {
    const match = baseById.get(tScene.id);
    if (match) {
      matchedBaseIndices.add(match.index);
      matchedTargetToBase.set(tIdx, match.index);
    }
  });

  // Fallback match for unmatched scenes with identical number + slugline
  const unmatchedBaseByFallback = new Map<string, number[]>();
  baseScenes.forEach((bScene, bIdx) => {
    if (matchedBaseIndices.has(bIdx)) return;
    const key = normalizedSceneFallbackKey(bScene);
    const list = unmatchedBaseByFallback.get(key) || [];
    list.push(bIdx);
    unmatchedBaseByFallback.set(key, list);
  });

  targetScenes.forEach((tScene, tIdx) => {
    if (matchedTargetToBase.has(tIdx)) return;
    const key = normalizedSceneFallbackKey(tScene);
    const list = unmatchedBaseByFallback.get(key);
    if (list && list.length > 0) {
      const bIdx = list.shift()!;
      matchedBaseIndices.add(bIdx);
      matchedTargetToBase.set(tIdx, bIdx);
    }
  });

  // Build ordered entries: place removed base scenes immediately before the next matched base scene
  const orderedPairs: Array<{ baseIdx?: number; targetIdx?: number }> = [];
  const emittedRemoved = new Set<number>();
  let lastBaseIdx = -1;

  const flushRemovedBefore = (limitBaseIdx: number) => {
    for (let b = lastBaseIdx + 1; b < limitBaseIdx; b++) {
      if (!matchedBaseIndices.has(b) && !emittedRemoved.has(b)) {
        emittedRemoved.add(b);
        orderedPairs.push({ baseIdx: b });
      }
    }
    if (limitBaseIdx > lastBaseIdx) lastBaseIdx = limitBaseIdx;
  };

  targetScenes.forEach((_, tIdx) => {
    const bIdx = matchedTargetToBase.get(tIdx);
    if (bIdx !== undefined) {
      flushRemovedBefore(bIdx);
      orderedPairs.push({ baseIdx: bIdx, targetIdx: tIdx });
    } else {
      orderedPairs.push({ targetIdx: tIdx });
    }
  });

  // Flush any remaining removed scenes at the end
  flushRemovedBefore(baseScenes.length);

  // Detect reordered matched scenes
  const reorderedBaseIndices = new Set<number>();
  let maxSeenBaseIdx = -1;
  targetScenes.forEach((_, tIdx) => {
    const bIdx = matchedTargetToBase.get(tIdx);
    if (bIdx === undefined) return;
    if (bIdx < maxSeenBaseIdx) {
      reorderedBaseIndices.add(bIdx);
    } else {
      maxSeenBaseIdx = bIdx;
    }
  });

  let addedScenes = 0;
  let removedScenes = 0;
  let modifiedScenes = 0;
  let unchangedScenes = 0;
  let totalAddedBlocks = 0;
  let totalRemovedBlocks = 0;

  const scenes: SceneDiffResult[] = orderedPairs.map((pair, idx) => {
    const baseScene = pair.baseIdx !== undefined ? baseScenes[pair.baseIdx] : undefined;
    const targetScene = pair.targetIdx !== undefined ? targetScenes[pair.targetIdx] : undefined;

    if (!baseScene && targetScene) {
      addedScenes++;
      const targetWords = getSceneWordCount(targetScene);
      const targetEighths = getSceneEighths(targetScene);
      const lines: BlockDiffLine[] = targetScene.blocks.map((b, tIdx) => ({
        kind: 'added',
        targetBlock: b,
        targetIndex: tIdx,
      }));
      totalAddedBlocks += lines.length;
      return {
        key: `add:${targetScene.id}:${idx}`,
        status: 'added',
        sceneNumber: targetScene.number,
        targetScene,
        title: targetScene.title,
        slugline: formatSlugline(targetScene),
        metadataChanges: [],
        lines,
        sideBySideRows: buildSideBySideRows(lines),
        addedBlocks: lines.length,
        removedBlocks: 0,
        baseWords: 0,
        targetWords,
        wordDelta: targetWords,
        baseEighths: 0,
        targetEighths,
        eighthsDelta: targetEighths,
        orderChanged: false,
      };
    }

    if (baseScene && !targetScene) {
      removedScenes++;
      const baseWords = getSceneWordCount(baseScene);
      const baseEighths = getSceneEighths(baseScene);
      const lines: BlockDiffLine[] = baseScene.blocks.map((b, bIdx) => ({
        kind: 'removed',
        baseBlock: b,
        baseIndex: bIdx,
      }));
      totalRemovedBlocks += lines.length;
      return {
        key: `rem:${baseScene.id}:${idx}`,
        status: 'removed',
        sceneNumber: baseScene.number,
        baseScene,
        title: baseScene.title,
        slugline: formatSlugline(baseScene),
        metadataChanges: [],
        lines,
        sideBySideRows: buildSideBySideRows(lines),
        addedBlocks: 0,
        removedBlocks: lines.length,
        baseWords,
        targetWords: 0,
        wordDelta: -baseWords,
        baseEighths,
        targetEighths: 0,
        eighthsDelta: -baseEighths,
        orderChanged: false,
      };
    }

    const b = baseScene!;
    const t = targetScene!;
    const lines = diffBlocks(b.blocks, t.blocks);
    const addedBlocks = lines.filter((l) => l.kind === 'added').length;
    const removedBlocks = lines.filter((l) => l.kind === 'removed').length;
    totalAddedBlocks += addedBlocks;
    totalRemovedBlocks += removedBlocks;

    const metadataChanges = getMetadataChanges(b, t);
    const orderChanged = pair.baseIdx !== undefined && reorderedBaseIndices.has(pair.baseIdx);
    const isModified = addedBlocks > 0 || removedBlocks > 0 || metadataChanges.length > 0 || orderChanged;

    if (isModified) modifiedScenes++;
    else unchangedScenes++;

    const baseWords = getSceneWordCount(b);
    const targetWords = getSceneWordCount(t);
    const baseEighths = getSceneEighths(b);
    const targetEighths = getSceneEighths(t);

    return {
      key: `mod:${b.id}:${t.id}`,
      status: isModified ? 'modified' : 'unchanged',
      sceneNumber: t.number,
      baseScene: b,
      targetScene: t,
      title: t.title,
      slugline: formatSlugline(t),
      metadataChanges: orderChanged ? [...metadataChanges, 'Reordered'] : metadataChanges,
      lines,
      sideBySideRows: buildSideBySideRows(lines),
      addedBlocks,
      removedBlocks,
      baseWords,
      targetWords,
      wordDelta: targetWords - baseWords,
      baseEighths,
      targetEighths,
      eighthsDelta: targetEighths - baseEighths,
      orderChanged,
    };
  });

  const baseWordCount = baseScenes.reduce((sum, s) => sum + getSceneWordCount(s), 0);
  const targetWordCount = targetScenes.reduce((sum, s) => sum + getSceneWordCount(s), 0);
  const baseEighths = baseScenes.reduce((sum, s) => sum + getSceneEighths(s), 0);
  const targetEighths = targetScenes.reduce((sum, s) => sum + getSceneEighths(s), 0);
  const basePages = Number((baseEighths / 8).toFixed(1));
  const targetPages = Number((targetEighths / 8).toFixed(1));

  return {
    scenes,
    summary: {
      addedScenes,
      removedScenes,
      modifiedScenes,
      unchangedScenes,
      baseSceneCount: baseScenes.length,
      targetSceneCount: targetScenes.length,
      baseWordCount,
      targetWordCount,
      wordDelta: targetWordCount - baseWordCount,
      baseEighths,
      targetEighths,
      eighthsDelta: targetEighths - baseEighths,
      basePages,
      targetPages,
      pageDelta: Number((targetPages - basePages).toFixed(1)),
      addedBlocks: totalAddedBlocks,
      removedBlocks: totalRemovedBlocks,
    },
  };
}

export function formatSignedDelta(value: number, suffix = ''): string {
  if (value > 0) return `+${value}${suffix}`;
  if (value < 0) return `${value}${suffix}`;
  return `0${suffix}`;
}
