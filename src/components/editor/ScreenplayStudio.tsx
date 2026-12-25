import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  Hash,
  History,
  LayoutGrid,
  Lock,
  Maximize2,
  MessageSquare,
  Minimize2,
  PanelRight,
  Plus,
  Printer,
  Replace,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAccessStore } from '../../store/useAccessStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { ROLE_META } from '../../utils/rbac';
import { ScriptElementType } from '../../types/cinecore';
import {
  ELEMENT_CYCLE_ORDER,
  ELEMENT_META,
  exportToFountain,
  formatEighths,
  getSceneEighths,
  getSceneWordCount,
  importFromFountain,
  VoiceCommandResult,
} from '../../utils/screenplay';
import {
  computePageBreakMarkers,
  formatRuntime,
  getAutoContdBlockIds,
  getSceneRuntimeSeconds,
  getSceneTimelineMap,
} from '../../utils/screenplayAnalytics';
import { downloadTextFile } from '../../utils/storage';
import { Badge, Button, EmptyState, Select } from '../common/ui';
import { DraftManagerModal } from '../features/DraftManagerModal';
import { SnapshotDiffModal } from '../features/SnapshotDiffModal';
import { DictationDock } from './DictationDock';
import { FilmstripRibbon } from './FilmstripRibbon';
import { SceneInspector } from './SceneInspector';
import { ScriptBlockRow } from './ScriptBlockRow';

type ScriptViewMode = 'single' | 'continuous' | 'board';

export function ScreenplayStudio() {
  const project = useActiveProject();
  const {
    selectedSceneId,
    setSelectedSceneId,
    activeBlockId,
    setActiveBlockId,
    inspectorOpen,
    toggleInspector,
    filmstripOpen,
    toggleFilmstrip,
    focusMode,
    toggleFocusMode,
    dictationOpen,
    setDictationOpen,
    addScene,
    addBlock,
    updateBlock,
    renumberScenes,
    updateMeta,
    createSnapshot,
    updateSnapshotColor,
    deleteSnapshot,
    openDraft,
    setActTitle,
    importScenesIntoProject,
    undo,
    showToast,
  } = useCineCoreStore();

  const [viewMode, setViewMode] = useState<ScriptViewMode>('continuous');
  const [actFilter, setActFilter] = useState<string>('all');
  const [sceneSearch, setSceneSearch] = useState('');
  const [scanTick, setScanTick] = useState(0);
  const [analyticsTick, setAnalyticsTick] = useState(0);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [findCaseSensitive, setFindCaseSensitive] = useState(false);
  const [findIdx, setFindIdx] = useState(0);
  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [diffModalOpen, setDiffModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeDraftColor = project.meta.activeDraftColor || project.snapshots[0]?.color || '#3b82f6';

  const DEFAULT_ACT_TITLES: Record<1 | 2 | 3 | 4 | 5, string> = {
    1: 'Setup',
    2: 'Confrontation',
    3: 'Resolution',
    4: 'Act IV',
    5: 'Act V',
  };

  const definedActs = useMemo(() => {
    const actsSet = new Set<1 | 2 | 3 | 4 | 5>([1, 2, 3]);
    for (const sc of project.scenes) actsSet.add(sc.act);
    return Array.from(actsSet)
      .sort((a, b) => a - b)
      .map((act) => {
        const scenesInAct = project.scenes.filter((s) => s.act === act);
        const eighths = scenesInAct.reduce((sum, s) => sum + getSceneEighths(s), 0);
        const sec = scenesInAct.reduce((sum, s) => sum + getSceneRuntimeSeconds(s), 0);
        return {
          act,
          title: project.actTitles?.[act] ?? DEFAULT_ACT_TITLES[act],
          count: scenesInAct.length,
          eighths,
          sec,
        };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.scenes, project.actTitles]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindOpen(true);
      } else if (e.key === 'Escape' && findOpen) {
        setFindOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [findOpen]);

  const timelineMap = useMemo(() => getSceneTimelineMap(project.scenes), [project.scenes]);
  const totalScriptSeconds = useMemo(
    () => project.scenes.reduce((s, sc) => s + getSceneRuntimeSeconds(sc), 0),
    [project.scenes]
  );

  const findMatches = useMemo(() => {
    const q = findQuery;
    if (!q) return [] as Array<{ sceneId: string; blockId: string }>;
    const needle = findCaseSensitive ? q : q.toLowerCase();
    const hits: Array<{ sceneId: string; blockId: string }> = [];
    for (const sc of project.scenes) {
      for (const blk of sc.blocks) {
        const hay = findCaseSensitive ? blk.text : blk.text.toLowerCase();
        if (hay.includes(needle)) hits.push({ sceneId: sc.id, blockId: blk.id });
      }
    }
    return hits;
  }, [project.scenes, findQuery, findCaseSensitive]);

  const safeFindIdx = findMatches.length > 0 ? Math.min(findIdx, findMatches.length - 1) : 0;
  const activeFindMatch = findMatches[safeFindIdx] || null;
  const findMatchSet = useMemo(() => new Set(findMatches.map((m) => m.blockId)), [findMatches]);

  const jumpToMatch = (idx: number) => {
    const m = findMatches[idx];
    if (!m) return;
    setFindIdx(idx);
    setSelectedSceneId(m.sceneId);
    setActiveBlockId(m.blockId);
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-block-id="${m.blockId}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const replaceCurrent = () => {
    if (!activeFindMatch || !findQuery) return;
    const sc = project.scenes.find((s) => s.id === activeFindMatch.sceneId);
    const blk = sc?.blocks.find((b) => b.id === activeFindMatch.blockId);
    if (!sc || !blk) return;
    const esc = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(esc, findCaseSensitive ? '' : 'i');
    const next = blk.text.replace(re, replaceText);
    if (next !== blk.text) {
      updateBlock(sc.id, blk.id, { text: next });
      showToast('Replaced 1 match', 'success');
    }
  };

  const replaceAllMatches = () => {
    if (!findQuery || findMatches.length === 0) return;
    const esc = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(esc, findCaseSensitive ? 'g' : 'gi');
    let count = 0;
    for (const sc of project.scenes) {
      for (const blk of sc.blocks) {
        if (re.test(blk.text)) {
          const matches = blk.text.match(re);
          count += matches ? matches.length : 0;
          updateBlock(sc.id, blk.id, { text: blk.text.replace(re, replaceText) });
        }
        re.lastIndex = 0;
      }
    }
    showToast(`Replaced ${count} occurrence(s)`, 'success');
  };

  const filteredScenes = useMemo(() => {
    const q = sceneSearch.trim().toLowerCase();
    return project.scenes.filter((sc) => {
      if (actFilter !== 'all' && String(sc.act) !== actFilter) return false;
      if (!q) return true;
      const hitMeta = `${sc.number} ${sc.title} ${sc.subLocation} ${sc.synopsis}`.toLowerCase().includes(q);
      if (hitMeta) return true;
      return sc.blocks.some((b) => b.text.toLowerCase().includes(q));
    });
  }, [project.scenes, actFilter, sceneSearch]);

  const activeScene =
    project.scenes.find((s) => s.id === selectedSceneId) || project.scenes[0] || null;

  // Role-based script editing & Main Draft Lock enforcement
  const activeRole = useAccessStore((s) => s.activeRole);
  const activePermissions = useAccessStore((s) => s.activePermissions);
  const scriptComments = useAccessStore((s) => s.scriptComments);
  const loadComments = useAccessStore((s) => s.loadComments);
  const addComment = useAccessStore((s) => s.addComment);
  const toggleCommentResolved = useAccessStore((s) => s.toggleCommentResolved);
  const deleteComment = useAccessStore((s) => s.deleteComment);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');

  const isMainDraftLocked = project.meta.mainDraftLocked !== false;
  const isViewingMainDraft = !project.activeDraftId || project.activeDraftId === project.meta.mainDraftId;
  const canEditCurrentScript =
    activePermissions.scriptEdit && (!isMainDraftLocked || !isViewingMainDraft || activePermissions.mainDraftEdit);
  const commentOnlyMode = !canEditCurrentScript && activePermissions.scriptComment;

  useEffect(() => {
    if (commentsOpen && activeScene) {
      void loadComments(project.id, activeScene.id);
    }
  }, [commentsOpen, activeScene, project.id, loadComments]);

  const visibleScenes =
    viewMode === 'single' ? (activeScene ? [activeScene] : []) : filteredScenes;

  const handleVoiceCommand = (cmd: VoiceCommandResult) => {
    if (!activeScene) return;
    if (cmd.action === 'undo') {
      undo();
      return;
    }
    if (cmd.action === 'new_scene') {
      const id = addScene({ title: cmd.text || 'Dictated Scene' });
      const newScene = useCineCoreStore.getState().projects
        .find((p) => p.id === project.id)
        ?.scenes.find((s) => s.id === id);
      if (newScene?.blocks[0]) {
        updateBlock(id, newScene.blocks[0].id, { text: cmd.text || 'INT. NEW LOCATION - DAY' });
      }
      showToast('Added dictated scene', 'success');
      return;
    }
    if (cmd.action === 'newline') {
      addBlock(activeScene.id, 'action', '', activeBlockId || undefined);
      return;
    }
    if (cmd.action === 'switch_type' && cmd.elementType) {
      const newId = addBlock(
        activeScene.id,
        cmd.elementType,
        cmd.text || '',
        activeBlockId || undefined
      );
      setActiveBlockId(newId);
      showToast(`Inserted ${ELEMENT_META[cmd.elementType].label}`, 'info');
      return;
    }
    if (cmd.action === 'append_text' && cmd.text) {
      const target =
        activeScene.blocks.find((b) => b.id === activeBlockId) ||
        activeScene.blocks[activeScene.blocks.length - 1];
      if (target) {
        const sep = target.text && !target.text.endsWith(' ') ? ' ' : '';
        updateBlock(activeScene.id, target.id, { text: target.text + sep + cmd.text });
      } else {
        addBlock(activeScene.id, 'action', cmd.text);
      }
    }
  };

  const handleFountainImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = importFromFountain(text);
    if (parsed.scenes.length === 0) {
      showToast('No scenes detected in file.', 'warn');
      return;
    }
    const replace = confirm(
      `Found ${parsed.scenes.length} scene(s). Click OK to APPEND to your current screenplay, or Cancel to abort.`
    );
    if (replace) {
      importScenesIntoProject(parsed.scenes, parsed.detectedCharacterNames, false);
    }
    e.target.value = '';
  };

  const advanceBlockFocus = (sceneId: string, currentBlockId: string, dir: 'prev' | 'next', explicitId?: string) => {
    if (explicitId) {
      setActiveBlockId(explicitId);
      return;
    }
    const sc = project.scenes.find((s) => s.id === sceneId);
    if (!sc) return;
    const idx = sc.blocks.findIndex((b) => b.id === currentBlockId);
    const nextIdx = dir === 'next' ? idx + 1 : idx - 1;
    if (nextIdx >= 0 && nextIdx < sc.blocks.length) {
      setActiveBlockId(sc.blocks[nextIdx].id);
    }
  };

  const totalEighths = project.scenes.reduce((s, sc) => s + getSceneEighths(sc), 0);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Screenplay Studio Toolbar */}
      <div className="no-print shrink-0 border-b border-[var(--border-subtle)] apple-glass px-2.5 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-2 max-w-full">
        <div className="flex items-center gap-1.5 max-w-full overflow-x-auto no-scrollbar sm:overflow-visible sm:flex-wrap">
          {/* View Mode Segmented Switch */}
          <div className="inline-flex rounded-lg bg-[var(--bg-subtle)] p-0.5 shrink-0" role="group" aria-label="Screenplay view mode">
            {(
              [
                ['continuous', 'Full Script'],
                ['single', 'Scene Focus'],
                ['board', 'Index Cards'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={viewMode === id}
                onClick={() => setViewMode(id)}
                className={`px-2 sm:px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  viewMode === id
                    ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Color-Coded Screenplay Drafts Manager Trigger */}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-7 px-2.5 text-[11px] gap-1.5"
            onClick={() => setDraftModalOpen(true)}
            title="Manage color-coded screenplay drafts & compare revisions"
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: activeDraftColor }}
            />
            <History className="w-3 h-3 text-[var(--ink-muted)]" />
            <span className="truncate max-w-[92px] sm:max-w-[130px]">{project.meta.draftName || 'Drafts'}</span>
          </Button>

          <div className={`h-5 w-px bg-[var(--border-subtle)] mx-1 hidden ${canEditCurrentScript ? 'min-[1360px]:block' : ''}`} />

          {/* Quick Add Block Element Bar (hidden in comment-only / locked mode) */}
          {canEditCurrentScript && activeScene && viewMode !== 'board' && (
            <div className="hidden min-[1360px]:flex items-center gap-0.5 shrink-0" role="group" aria-label="Insert script element">
              {ELEMENT_CYCLE_ORDER.slice(0, 6).map((t: ScriptElementType) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    const id = addBlock(activeScene.id, t, '', activeBlockId || undefined);
                    setActiveBlockId(id);
                  }}
                  className="px-1.5 py-1 rounded-md font-mono-ui text-[10px] font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                  title={`Insert ${ELEMENT_META[t].label} (${ELEMENT_META[t].shortcut})`}
                  aria-label={`Insert ${ELEMENT_META[t].label}`}
                >
                  +{ELEMENT_META[t].short}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-x-2 gap-y-1.5 max-w-full overflow-x-auto no-scrollbar sm:overflow-visible sm:flex-wrap">
          {/* Filter Cluster */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative hidden sm:block">
              <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none" />
              <input
                value={sceneSearch}
                onChange={(e) => setSceneSearch(e.target.value)}
                placeholder="Filter script…"
                aria-label="Filter script"
                className="w-28 lg:w-32 pl-7 pr-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-ring"
              />
            </div>

            <Select
              className="text-xs py-1 px-2"
              value={actFilter}
              onChange={(e) => setActFilter(e.target.value)}
              title="Filter by Act"
              aria-label="Filter by Act"
            >
              <option value="all">All Acts</option>
              <option value="1">Act 1</option>
              <option value="2">Act 2</option>
              <option value="3">Act 3</option>
            </Select>
          </div>

          {/* Primary Actions + Grouped Tool Icons (never splits a single orphan icon) */}
          <div className="flex items-center gap-1 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setAnalyticsTick((n) => n + 1);
                toggleInspector(true);
                setMobileInspectorOpen(true);
              }}
              title="Open live Scene Analytics (Characters, Locations & Timings)"
              aria-label="Open scene analytics sidebar"
              className="px-2"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="font-mono-ui text-[10.5px]">~{formatRuntime(totalScriptSeconds)}</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant={commentsOpen ? 'primary' : 'secondary'}
              onClick={() => {
                const next = !commentsOpen;
                setCommentsOpen(next);
                if (next && window.innerWidth >= 1280 && inspectorOpen) {
                  toggleInspector(false);
                }
              }}
              title="Open Script Comments (ADs, Writers & Director)"
              aria-label="Toggle script comments"
              className="px-2"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span className="hidden min-[1180px]:inline">Comments</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant={findOpen ? 'secondary' : 'ghost'}
              onClick={() => setFindOpen((v) => !v)}
              title="Find & Replace in Script (Ctrl+F)"
              aria-label="Toggle find and replace"
              className="px-1.5"
            >
              <Replace className="w-3.5 h-3.5" />
            </Button>

            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setScanTick((n) => n + 1);
                toggleInspector(true);
                setMobileInspectorOpen(true);
                showToast('Auto-link scanner refreshed active scene', 'success');
              }}
              title="Scan active scene for Characters, Props & SFX cues"
              aria-label="Auto-link scene entities"
              className="px-2"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
              <span className="hidden min-[1180px]:inline">Auto-Link</span>
            </Button>

            <div className="h-5 w-px bg-[var(--border-subtle)] mx-0.5" aria-hidden="true" />

            {/* File / Export Cluster */}
            <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Script file actions">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="px-1.5"
                onClick={() => setDraftModalOpen(true)}
                title="Save revision snapshot"
                aria-label="Save revision snapshot"
              >
                <Save className="w-3.5 h-3.5" />
              </Button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".fountain,.txt"
                onChange={handleFountainImport}
                className="hidden"
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="px-1.5"
                onClick={() => fileInputRef.current?.click()}
                title="Import .fountain screenplay"
                aria-label="Import Fountain screenplay"
              >
                <Upload className="w-3.5 h-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="px-1.5"
                onClick={() => {
                  const out = exportToFountain(project);
                  downloadTextFile(`${project.meta.title.toLowerCase().replace(/\s+/g, '_')}.fountain`, out);
                  showToast('Exported .fountain screenplay', 'success');
                }}
                title="Export .fountain screenplay"
                aria-label="Export Fountain screenplay"
              >
                <Download className="w-3.5 h-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="px-1.5"
                onClick={() => window.print()}
                title="Print / Save Screenplay PDF"
                aria-label="Print or save screenplay PDF"
              >
                <Printer className="w-3.5 h-3.5" />
              </Button>
            </div>

            <div className="h-5 w-px bg-[var(--border-subtle)] mx-0.5" aria-hidden="true" />

            {/* Workspace Layout Cluster */}
            <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Workspace panels">
              <Button
                type="button"
                size="sm"
                variant={filmstripOpen ? 'secondary' : 'ghost'}
                className="px-1.5"
                onClick={() => toggleFilmstrip()}
                title="Toggle magnetic filmstrip ribbon"
                aria-label="Toggle filmstrip ribbon"
                aria-pressed={filmstripOpen}
              >
                <Film className="w-3.5 h-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant={inspectorOpen ? 'secondary' : 'ghost'}
                className="px-1.5"
                onClick={() => {
                  if (window.innerWidth < 1280) {
                    setMobileInspectorOpen((v) => !v);
                  } else {
                    toggleInspector();
                  }
                }}
                title="Toggle Scene Inspector"
                aria-label="Toggle scene inspector"
                aria-pressed={inspectorOpen || mobileInspectorOpen}
              >
                <PanelRight className="w-3.5 h-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant={focusMode ? 'secondary' : 'ghost'}
                className="px-1.5"
                onClick={() => toggleFocusMode()}
                title="Distraction-Free Focus Mode"
                aria-label={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
                aria-pressed={focusMode}
              >
                {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Acts Strip — defined Acts (Act 1, Act 2, Act 3+) with counts & quick add */}
      {viewMode !== 'board' && project.scenes.length > 0 && (
        <div className="no-print shrink-0 px-2.5 sm:px-4 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActFilter('all')}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer border transition-colors ${
              actFilter === 'all'
                ? 'bg-[var(--ink-primary)] text-[var(--ink-inverse)] border-transparent'
                : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
            }`}
          >
            All Acts ({project.scenes.length})
          </button>
          {definedActs.map((a) => {
            const active = actFilter === String(a.act);
            return (
              <button
                key={a.act}
                type="button"
                onClick={() => setActFilter(active ? 'all' : String(a.act))}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer border transition-colors flex items-center gap-1.5 ${
                  active
                    ? 'bg-[var(--accent-primary)] text-white border-transparent'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span>Act {a.act}{a.title ? ` · ${a.title}` : ''}</span>
                <span className="font-mono-ui text-[9.5px] opacity-75">
                  {a.count}sc · {formatEighths(a.eighths)}p
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Find & Replace Bar */}
      {findOpen && (
        <div className="no-print shrink-0 px-4 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 flex flex-wrap items-center gap-2 text-xs">
          <div className="relative">
            <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              autoFocus
              value={findQuery}
              onChange={(e) => { setFindQuery(e.target.value); setFindIdx(0); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && findMatches.length > 0) {
                  e.preventDefault();
                  jumpToMatch((safeFindIdx + (e.shiftKey ? -1 : 1) + findMatches.length) % findMatches.length);
                }
              }}
              placeholder="Find in script…"
              aria-label="Find in script"
              className="w-44 pl-7 pr-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] focus-ring"
            />
          </div>
          <input
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Replace with…"
            aria-label="Replace with"
            className="w-40 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] focus-ring"
          />
          <button
            type="button"
            onClick={() => setFindCaseSensitive((v) => !v)}
            className={`px-2 py-1 rounded-md font-mono-ui text-[10px] font-bold border cursor-pointer ${
              findCaseSensitive
                ? 'bg-[var(--accent-primary)] text-white border-transparent'
                : 'border-[var(--border-subtle)] text-[var(--ink-muted)]'
            }`}
            title="Match case"
          >
            Aa
          </button>
          <span className="font-mono-ui text-[10.5px] text-[var(--ink-muted)] min-w-[46px] text-center">
            {findMatches.length === 0 ? '0 hits' : `${safeFindIdx + 1}/${findMatches.length}`}
          </span>
          <button
            type="button"
            disabled={findMatches.length === 0}
            onClick={() => jumpToMatch((safeFindIdx - 1 + findMatches.length) % findMatches.length)}
            className="p-1 rounded hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer"
            aria-label="Previous match"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={findMatches.length === 0}
            onClick={() => jumpToMatch((safeFindIdx + 1) % findMatches.length)}
            className="p-1 rounded hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer"
            aria-label="Next match"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <Button size="sm" variant="secondary" disabled={!activeFindMatch} onClick={replaceCurrent}>
            Replace
          </Button>
          <Button size="sm" variant="secondary" disabled={findMatches.length === 0} onClick={replaceAllMatches}>
            Replace All
          </Button>
          <button
            type="button"
            onClick={() => setFindOpen(false)}
            className="ml-auto p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] cursor-pointer"
            aria-label="Close find and replace"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Dictation Studio Dock */}
      {dictationOpen && (
        <DictationDock
          mode="screenplay"
          onCommand={handleVoiceCommand}
          onClose={() => setDictationOpen(false)}
        />
      )}

      {/* Role Protection Banner: Main Draft Lock or AD Comment-Only Mode */}
      {!canEditCurrentScript && (
        <div className="no-print shrink-0 px-3 sm:px-4 py-1.5 border-b border-amber-500/30 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            <span className="truncate">
              {commentOnlyMode
                ? `${ROLE_META[activeRole].label}: Comment-only access on script. You can edit drafts & other docs freely.`
                : 'Main Draft is locked to Director only. Open or duplicate a working draft to edit.'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {activePermissions.scriptComment && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (window.innerWidth >= 1280 && inspectorOpen) {
                    toggleInspector(false);
                  }
                  setCommentsOpen(true);
                }}
              >
                <MessageSquare className="w-3 h-3" /> Add Comment
              </Button>
            )}
            <Button size="sm" variant="primary" onClick={() => setDraftModalOpen(true)}>
              Drafts
            </Button>
          </div>
        </div>
      )}

      {/* Main Middle Area: Paper/Board + Right Inspector */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div data-scroll-key={`screenplay:${activeScene?.id || 'empty'}`} className={`flex-1 overflow-y-auto px-2 sm:px-6 lg:px-8 py-3 sm:py-6 ${!canEditCurrentScript ? 'pointer-events-auto select-text' : ''}`}>
          {project.scenes.length === 0 ? (
            <EmptyState
              icon={<Film className="w-6 h-6" />}
              title="Blank Reel Ready"
              description="Create your opening scene or import an existing .fountain screenplay to begin writing."
              action={
                canEditCurrentScript ? (
                  <Button variant="primary" onClick={() => addScene()}>
                    <Plus className="w-4 h-4" /> Create Scene 1
                  </Button>
                ) : undefined
              }
            />
          ) : viewMode === 'board' ? (
            <div className="max-w-6xl mx-auto">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-display text-3xl text-[var(--ink-primary)] flex items-center gap-2">
                    <LayoutGrid className="w-5 h-5 text-[var(--accent-primary)]" />
                    Index Card Board
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    {filteredScenes.length} scenes · {formatEighths(totalEighths)} total pages · Click any card to edit script
                  </p>
                </div>
                {canEditCurrentScript && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={renumberScenes}>
                      <Hash className="w-3.5 h-3.5" /> Renumber
                    </Button>
                    <Button size="sm" variant="primary" onClick={() => addScene()}>
                      <Plus className="w-3.5 h-3.5" /> New Scene
                    </Button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredScenes.map((sc) => {
                  const loc = project.locations.find((l) => l.id === sc.locationId);
                  return (
                    <div
                      key={sc.id}
                      onClick={() => {
                        setSelectedSceneId(sc.id);
                        setViewMode('single');
                      }}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 cursor-pointer hover:border-[var(--accent-primary)] transition-all flex flex-col gap-2"
                      style={{
                        boxShadow: 'var(--card-shadow)',
                        borderTop: `4px solid ${sc.color}`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-ui text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">
                          SC {sc.number} · ACT {sc.act}
                        </span>
                        <Badge tone={sc.status === 'locked' ? 'sage' : sc.status === 'revised' ? 'amber' : 'neutral'}>
                          {sc.status}
                        </Badge>
                      </div>
                      <div className="font-display text-xl leading-snug text-[var(--ink-primary)]">
                        {sc.title}
                      </div>
                      <div className="font-mono-ui text-[10px] text-[var(--accent-teal)] truncate">
                        {sc.intExt} {loc?.scriptName || sc.subLocation} — {sc.timeOfDay}
                      </div>
                      <p className="text-xs text-[var(--ink-secondary)] line-clamp-3 flex-1">
                        {sc.synopsis || 'Click to write scene synopsis and dialogue.'}
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-[10px] font-mono-ui text-[var(--ink-muted)]">
                        <span>{formatEighths(getSceneEighths(sc))} pgs</span>
                        <span>Tension {sc.tension}/10</span>
                        <span>{getSceneWordCount(sc)} w</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              {/* Printable Title Header */}
              <div className="print-only text-center mb-12 pt-16 font-script">
                <h1 className="text-2xl font-bold uppercase tracking-widest mb-3">
                  {project.meta.title}
                </h1>
                {project.meta.writtenBy && <p>Written by {project.meta.writtenBy}</p>}
                {project.meta.draftName && <p className="mt-6 text-sm">{project.meta.draftName}</p>}
              </div>

              {/* Screenplay Sheet */}
              <article className="script-page">
                {/* Paper top running header */}
                <div className="no-print flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pb-4 mb-6 border-b border-dashed border-[var(--border-subtle)] font-sans">
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    <kbd className="px-1 rounded bg-[var(--bg-subtle)] font-mono-ui">@</kbd> link ·{' '}
                    <kbd className="px-1 rounded bg-[var(--bg-subtle)] font-mono-ui">#</kbd> prop ·{' '}
                    <kbd className="px-1 rounded bg-[var(--bg-subtle)] font-mono-ui">/</kbd> cmds ·{' '}
                    <kbd className="px-1 rounded bg-[var(--bg-subtle)] font-mono-ui">Tab</kbd> element
                  </div>
                  <div className="font-mono-ui text-[10px] font-semibold text-[var(--ink-muted)] whitespace-nowrap">
                    {project.meta.draftName} · ~{formatEighths(totalEighths)} pgs
                  </div>
                </div>

                {(() => {
                  const pageBreaks = viewMode === 'continuous' ? computePageBreakMarkers(visibleScenes) : new Map<string, number>();
                  let lastRenderedAct: number | null = null;
                  return visibleScenes.map((scene, sIdx) => {
                  const isActiveScene = scene.id === activeScene?.id;
                  const loc = project.locations.find((l) => l.id === scene.locationId);
                  const slot = timelineMap.get(scene.id);
                  const contdSet = getAutoContdBlockIds(scene);
                  const showActBanner = viewMode === 'continuous' && scene.act !== lastRenderedAct;
                  lastRenderedAct = scene.act;
                  const actInfo = definedActs.find((a) => a.act === scene.act);
                  return (
                    <React.Fragment key={scene.id}>
                    {showActBanner && (
                      <div className={`${sIdx > 0 ? 'mt-10' : ''} mb-4 pb-2 border-b-2 border-[var(--accent-primary)]/45 flex flex-wrap items-center justify-between gap-2 font-sans`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-ui text-[10px] font-bold uppercase tracking-[0.18em] px-2 py-0.5 rounded bg-[var(--accent-primary)] text-white shrink-0">
                            Act {scene.act}
                          </span>
                          <input
                            value={project.actTitles?.[scene.act] ?? DEFAULT_ACT_TITLES[scene.act]}
                            onChange={(e) => setActTitle(scene.act, e.target.value)}
                            aria-label={`Act ${scene.act} title`}
                            className="no-print bg-transparent font-display text-lg text-[var(--ink-primary)] focus-ring rounded px-1 min-w-[100px] max-w-[220px]"
                          />
                          <span className="print-only font-display text-lg uppercase">
                            — {project.actTitles?.[scene.act] ?? DEFAULT_ACT_TITLES[scene.act]}
                          </span>
                        </div>
                        <div className="no-print flex items-center gap-2 text-[10.5px] font-mono-ui text-[var(--ink-muted)]">
                          {actInfo && (
                            <span>{actInfo.count} sc · {formatEighths(actInfo.eighths)}p · ~{formatRuntime(actInfo.sec)}</span>
                          )}
                        </div>
                      </div>
                    )}
                    <section
                      onMouseDown={() => {
                        if (selectedSceneId !== scene.id) setSelectedSceneId(scene.id);
                      }}
                      className={`${sIdx > 0 && !showActBanner ? 'mt-8 pt-6 border-t border-[var(--border-subtle)]/70' : ''} relative`}
                    >
                      {/* Subtle Scene Number Pill in left gutter */}
                      <div className="no-print flex items-center justify-between gap-2 mb-1 font-sans">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono-ui text-[10px] font-bold text-white shrink-0"
                            style={{ backgroundColor: scene.color }}
                          >
                            SC {scene.number}
                          </span>
                          <span className="text-xs font-semibold text-[var(--ink-secondary)] truncate">
                            {scene.title}
                          </span>
                          {loc && (
                            <span className="hidden sm:inline text-[10px] font-mono-ui text-[var(--accent-teal)] truncate">
                              · {loc.name}
                            </span>
                          )}
                        </div>
                        <span className="font-mono-ui text-[10px] text-[var(--ink-muted)] whitespace-nowrap shrink-0">
                          {slot ? `~${formatRuntime(slot.endSeconds - slot.startSeconds)} · ${formatRuntime(slot.startSeconds)}–${formatRuntime(slot.endSeconds)} · ` : ''}
                          {formatEighths(getSceneEighths(scene))}p · Act {scene.act}
                        </span>
                      </div>

                      {/* Script Blocks (pure keyboard-first when editable, locked read/comment-only otherwise) */}
                      <div className={`space-y-0.5 ${!canEditCurrentScript ? 'pointer-events-none opacity-95' : ''}`} aria-readonly={!canEditCurrentScript}>
                        {scene.blocks.map((block) => {
                          const newPageNum = pageBreaks.get(block.id);
                          return (
                            <React.Fragment key={block.id}>
                              {newPageNum && (
                                <div className="no-print my-5 flex items-center gap-3 font-mono-ui text-[9.5px] uppercase tracking-[0.2em] text-[var(--ink-muted)] select-none">
                                  <div className="h-px flex-1 border-t border-dashed border-[var(--border-strong)]" />
                                  <span>Page {newPageNum}</span>
                                  <div className="h-px flex-1 border-t border-dashed border-[var(--border-strong)]" />
                                </div>
                              )}
                              <ScriptBlockRow
                                sceneId={scene.id}
                                block={block}
                                isFocused={isActiveScene && activeBlockId === block.id}
                                showElementBadges
                                showAutoContd={contdSet.has(block.id)}
                                searchMatch={findMatchSet.has(block.id)}
                                isActiveSearchMatch={activeFindMatch?.blockId === block.id}
                                onFocus={() => {
                                  setSelectedSceneId(scene.id);
                                  setActiveBlockId(block.id);
                                }}
                                onAdvanceFocus={(dir, targetId) =>
                                  advanceBlockFocus(scene.id, block.id, dir, targetId)
                                }
                                onOpenDictation={() => setDictationOpen(true)}
                                onRunScan={() => {
                                  setScanTick((n) => n + 1);
                                  toggleInspector(true);
                                  setMobileInspectorOpen(true);
                                }}
                              />
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </section>
                    </React.Fragment>
                  );
                });
                })()}
              </article>
            </div>
          )}
        </div>

        {/* Slide-Over Script Comments Drawer (ADs, Writers & Director) */}
        {commentsOpen && activeScene && (
          <>
            <div
              className="xl:hidden fixed inset-0 z-40 no-print"
              style={{ background: 'var(--backdrop)' }}
              onClick={() => setCommentsOpen(false)}
            />
            <div className="no-print w-[320px] max-w-[90vw] shrink-0 border-l border-[var(--border-subtle)] apple-glass flex flex-col overflow-hidden fixed xl:static inset-y-0 right-0 z-50 xl:z-auto shadow-2xl xl:shadow-none">
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--ink-primary)] truncate">
                  Scene {activeScene.number} Comments
                </div>
                <div className="text-[10px] text-[var(--ink-muted)] truncate">
                  Comment without altering script text
                </div>
              </div>
              <button type="button" onClick={() => setCommentsOpen(false)} className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {scriptComments.length === 0 ? (
                <div className="text-xs text-[var(--ink-muted)] text-center py-6">No comments on this scene yet.</div>
              ) : (
                scriptComments.map((c) => (
                  <div key={c.id} className={`rounded-xl border border-[var(--border-subtle)] p-2.5 space-y-1 text-xs ${c.resolved ? 'opacity-60' : 'bg-[var(--bg-surface)]'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--ink-primary)] truncate">{c.authorName}</span>
                      <span className="text-[9.5px] font-mono-ui uppercase px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
                        {ROLE_META[c.authorRole]?.shortLabel || c.authorRole}
                      </span>
                    </div>
                    <p className="text-[var(--ink-secondary)] leading-relaxed">{c.body}</p>
                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => void toggleCommentResolved(project.id, c.id, !c.resolved)}
                        className="text-[10.5px] text-emerald-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <Check className="w-3 h-3" /> {c.resolved ? 'Reopen' : 'Resolve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteComment(project.id, c.id)}
                        className="text-[10.5px] text-red-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            {activePermissions.scriptComment && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!commentDraft.trim()) return;
                  try {
                    await addComment(project.id, activeScene.id, commentDraft.trim());
                    setCommentDraft('');
                    showToast('Comment posted', 'success');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Comment requires updated backend.', 'warn');
                  }
                }}
                className="p-3 border-t border-[var(--border-subtle)] flex items-center gap-1.5"
              >
                <input
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Add note on Scene…"
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs focus-ring"
                />
                <Button type="submit" size="sm" variant="primary" disabled={!commentDraft.trim()}>
                  <Send className="w-3.5 h-3.5" />
                </Button>
              </form>
            )}
            </div>
          </>
        )}

        {/* Right Live Bidirectional Scene Inspector (docked on xl+, on-demand drawer below xl) */}
        {!focusMode && activeScene && viewMode !== 'board' && (
          <>
            {inspectorOpen && (
              <div className="hidden xl:flex h-full">
                <SceneInspector scene={activeScene} scanTick={scanTick} analyticsTick={analyticsTick} />
              </div>
            )}
            {mobileInspectorOpen && (
              <div
                className="xl:hidden fixed inset-0 z-40 flex justify-end no-print"
                style={{ background: 'var(--backdrop)' }}
                onClick={() => setMobileInspectorOpen(false)}
              >
                <div className="h-full w-[320px] max-w-[90vw]" onClick={(e) => e.stopPropagation()}>
                  <SceneInspector scene={activeScene} scanTick={scanTick} analyticsTick={analyticsTick} onClose={() => setMobileInspectorOpen(false)} />
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Magnetic Filmstrip Ribbon */}
      {filmstripOpen && !focusMode && <FilmstripRibbon />}

      {/* Color-Coded Screenplay Drafts Manager (all drafts openable & editable) */}
      <DraftManagerModal
        open={draftModalOpen}
        onClose={() => setDraftModalOpen(false)}
        kind="draft"
        activeId={project.activeDraftId}
        activeLabel={project.meta.draftName || 'First Draft'}
        activeColor={activeDraftColor}
        defaultNextName={`Draft ${project.snapshots.length + 1}`}
        onActiveColorChange={(c) => updateMeta({ activeDraftColor: c })}
        entries={project.snapshots.map((snap) => ({
          id: snap.id,
          label: snap.name,
          note: snap.note,
          color: snap.color,
          createdAt: snap.createdAt,
          metaText: `${snap.sceneCount} sc · ${snap.wordCount}w · ~${snap.estimatedPages}p`,
        }))}
        onCreate={(name, note, color) => createSnapshot(name, note, color)}
        onOpen={(id) => openDraft(id)}
        onRecolor={(id, color) => updateSnapshotColor(id, color)}
        onDelete={(id) => deleteSnapshot(id)}
        onCompareOrPreview={() => {
          setDraftModalOpen(false);
          setDiffModalOpen(true);
        }}
      />
      {/* Draft / Revision Diff Modal right inside Screenplay Studio */}
      <SnapshotDiffModal
        open={diffModalOpen}
        onClose={() => setDiffModalOpen(false)}
        snapshots={project.snapshots}
        currentScenes={project.scenes}
        currentLabel={`${project.meta.draftName || 'Live Draft'} (Current)`}
      />
    </div>
  );
}
