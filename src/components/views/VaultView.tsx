import React, { useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  FolderOpen,
  GitCompareArrows,
  History,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { ContinuityEntry, CineCoreProject, TaskPriority, TaskStatus } from '../../types/cinecore';
import { formatDateShort } from '../../utils/id';
import { exportToFountain } from '../../utils/screenplay';
import { downloadTextFile } from '../../utils/storage';
import { Badge, Button, Card, EmptyState, Input, PageHeader, Select } from '../common/ui';
import { MediaGallery } from '../common/MediaGallery';
import { LIVE_SCRIPT_ID, SnapshotDiffModal } from '../features/SnapshotDiffModal';

export function VaultView() {
  const project = useActiveProject();
  const {
    projects,
    addTask,
    updateTask,
    deleteTask,
    addContinuity,
    updateContinuity,
    deleteContinuity,
    createSnapshot,
    openDraft,
    deleteSnapshot,
    importProjectJson,
    duplicateProject,
    deleteProject,
    showToast,
  } = useCineCoreStore();

  const [tab, setTab] = useState<'tasks' | 'continuity' | 'snapshots' | 'backup'>('tasks');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDept, setTaskDept] = useState('Production');
  const [taskPrio, setTaskPrio] = useState<TaskPriority>('medium');
  const [contScene, setContScene] = useState(project.scenes[0]?.id || '');
  const [contNote, setContNote] = useState('');
  const [contCat, setContCat] = useState<ContinuityEntry['category']>('prop');
  const [snapName, setSnapName] = useState('');
  const [diffBaseId, setDiffBaseId] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const columns: Array<{ id: TaskStatus; label: string }> = [
    { id: 'todo', label: 'To Do' },
    { id: 'in_progress', label: 'In Progress' },
    { id: 'review', label: 'Review' },
    { id: 'done', label: 'Done' },
  ];

  const handleJsonImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as CineCoreProject;
      if (!parsed.meta || !Array.isArray(parsed.scenes)) {
        throw new Error('Invalid project schema');
      }
      importProjectJson(parsed);
    } catch {
      showToast('Invalid CineCore JSON file.', 'warn');
    }
    e.target.value = '';
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Operations & Archive"
        title="Tasks, Continuity & Vault"
        subtitle="Manage production tasks, track scene-to-scene continuity details, switch between color-coded drafts, and export/backup your entire CineCore project."
        actions={
          <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-1 flex-nowrap overflow-x-auto max-w-full">
            {(
              [
                ['tasks', 'Tasks'],
                ['continuity', 'Continuity'],
                ['snapshots', `Snapshots (${project.snapshots.length})`],
                ['backup', 'Export & Projects'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  tab === id ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      {tab === 'tasks' && (
        <div className="space-y-4">
          <Card className="p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!taskTitle.trim()) return;
                addTask({ title: taskTitle.trim(), department: taskDept, priority: taskPrio });
                setTaskTitle('');
              }}
              className="flex flex-wrap gap-2 items-center"
            >
              <Input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Add production task…" className="flex-1 min-w-[200px] text-xs" />
              <Input value={taskDept} onChange={(e) => setTaskDept(e.target.value)} placeholder="Department" className="w-36 text-xs" />
              <Select value={taskPrio} onChange={(e) => setTaskPrio(e.target.value as TaskPriority)} className="text-xs">
                <option value="low">LOW</option>
                <option value="medium">MEDIUM</option>
                <option value="high">HIGH</option>
                <option value="urgent">URGENT</option>
              </Select>
              <Button type="submit" size="sm" variant="primary"><Plus className="w-3.5 h-3.5" /> Add Task</Button>
            </form>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {columns.map((col) => {
              const items = project.tasks.filter((t) => t.status === col.id);
              return (
                <Card key={col.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="font-mono-ui text-[10.5px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                      {col.label}
                    </span>
                    <Badge tone="neutral">{items.length}</Badge>
                  </div>
                  <div className="space-y-2">
                    {items.map((t) => (
                      <div key={t.id} className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--ink-primary)] leading-snug">{t.title}</span>
                          <Badge tone={t.priority === 'urgent' ? 'danger' : t.priority === 'high' ? 'amber' : 'neutral'}>
                            {t.priority}
                          </Badge>
                        </div>
                        <div className="text-[10.5px] text-[var(--ink-muted)]">
                          {t.department} {t.assigneeName ? `· ${t.assigneeName}` : ''}
                        </div>
                        <div className="flex items-center justify-between pt-1.5 border-t border-[var(--border-subtle)]">
                          <Select
                            className="text-[10px] py-0.5 px-1"
                            value={t.status}
                            onChange={(e) => updateTask(t.id, { status: e.target.value as TaskStatus })}
                          >
                            {columns.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                          </Select>
                          <button onClick={() => deleteTask(t.id)} className="text-[var(--ink-muted)] hover:text-red-500 cursor-pointer">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'continuity' && (
        <div className="space-y-4">
          <Card className="p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!contNote.trim()) return;
                addContinuity({ sceneId: contScene || project.scenes[0]?.id, category: contCat, note: contNote.trim(), severity: 'watch' });
                setContNote('');
              }}
              className="flex flex-wrap gap-2 items-center"
            >
              <Select value={contScene} onChange={(e) => setContScene(e.target.value)} className="text-xs">
                {project.scenes.map((sc) => <option key={sc.id} value={sc.id}>SC {sc.number}: {sc.title}</option>)}
              </Select>
              <Select value={contCat} onChange={(e) => setContCat(e.target.value as any)} className="text-xs">
                {['wardrobe', 'prop', 'hair_makeup', 'lighting', 'eyeline', 'weather', 'time'].map((c) => (
                  <option key={c} value={c}>{c.replace('_', ' ').toUpperCase()}</option>
                ))}
              </Select>
              <Input value={contNote} onChange={(e) => setContNote(e.target.value)} placeholder="Continuity detail (e.g., scar on left cheek, glass half full…)" className="flex-1 min-w-[220px] text-xs" />
              <Button type="submit" size="sm" variant="primary"><Plus className="w-3.5 h-3.5" /> Log</Button>
            </form>
          </Card>

          <div className="space-y-2.5">
            {project.continuity.map((entry) => {
              const sc = project.scenes.find((s) => s.id === entry.sceneId);
              return (
                <Card key={entry.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={entry.resolved}
                      onChange={(e) => updateContinuity(entry.id, { resolved: e.target.checked })}
                      className="mt-1 accent-[var(--accent-sage)] cursor-pointer"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-0.5">
                        <span className="font-mono-ui text-[10px] font-bold">SC {sc?.number || '?'}</span>
                        <Badge tone="teal">{entry.category.replace('_', ' ')}</Badge>
                        <Badge tone={entry.severity === 'critical' ? 'danger' : entry.severity === 'watch' ? 'amber' : 'neutral'}>{entry.severity}</Badge>
                      </div>
                      <div className={`text-xs ${entry.resolved ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink-primary)]'}`}>
                        {entry.note}
                      </div>
                    </div>
                  </div>
                  <button onClick={() => deleteContinuity(entry.id)} className="text-[var(--ink-muted)] hover:text-red-500 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'snapshots' && (
        <div className="space-y-4">
          <Card className="p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createSnapshot(snapName || `Draft ${project.snapshots.length + 1}`, 'Manual checkpoint from Vault.');
                setSnapName('');
              }}
              className="flex flex-wrap gap-2 items-center"
            >
              <Input value={snapName} onChange={(e) => setSnapName(e.target.value)} placeholder="Checkpoint name (e.g., Locked Shooting Draft)" className="flex-1 min-w-[200px] text-xs" />
              <Button type="submit" size="sm" variant="primary"><History className="w-3.5 h-3.5" /> Capture Snapshot</Button>
              {project.snapshots.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setDiffBaseId(project.snapshots[0].id)}
                >
                  <GitCompareArrows className="w-3.5 h-3.5" /> Compare vs. Live
                </Button>
              )}
            </form>
          </Card>

          {project.snapshots.length === 0 ? (
            <EmptyState
              icon={<History className="w-6 h-6" />}
              title="No revision snapshots yet"
              description="Capture a checkpoint before major rewrites so you can compare line-by-line diffs or roll back anytime."
            />
          ) : (
            <div className="space-y-3">
              {project.snapshots.map((snap) => (
                <Card key={snap.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[var(--ink-primary)] flex items-center gap-2">
                      {snap.color && (
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: snap.color }} />
                      )}
                      <span>{snap.name}</span>
                      {project.activeDraftId === snap.id && <Badge tone="sage">Open</Badge>}
                    </div>
                    <div className="text-xs text-[var(--ink-secondary)] mt-0.5">{snap.note}</div>
                    <div className="font-mono-ui text-[10px] text-[var(--ink-muted)] mt-1">
                      {formatDateShort(snap.createdAt)} · {snap.sceneCount} scenes · {snap.wordCount} words · ~{snap.estimatedPages} pgs
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setDiffBaseId(snap.id)}>
                      <GitCompareArrows className="w-3.5 h-3.5" /> Compare
                    </Button>
                    {project.activeDraftId === snap.id ? (
                      <Badge tone="sage">Active Draft</Badge>
                    ) : (
                      <Button size="sm" variant="primary" onClick={() => openDraft(snap.id)}>
                        <FolderOpen className="w-3.5 h-3.5" /> Open Draft
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" aria-label={`Delete snapshot ${snap.name}`} onClick={() => deleteSnapshot(snap.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {diffBaseId && (
            <SnapshotDiffModal
              key={diffBaseId}
              open
              onClose={() => setDiffBaseId(null)}
              snapshots={project.snapshots}
              currentScenes={project.scenes}
              currentLabel={`Live: ${project.meta.draftName || 'Current Draft'}`}
              initialBaseId={diffBaseId}
              initialTargetId={LIVE_SCRIPT_ID}
            />
          )}
        </div>
      )}

      {tab === 'backup' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card className="p-6 space-y-4">
            <h2 className="font-display text-2xl flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[var(--accent-sage)]" />
              Local-First Backup & Export
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              Everything in CineCore is stored directly in your browser&apos;s IndexedDB with zero cloud lock-in. Export full JSON backups or industry-standard Fountain screenplays anytime.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="primary"
                onClick={() => {
                  downloadTextFile(
                    `${project.meta.title.toLowerCase().replace(/\s+/g, '_')}_cinecore_backup.json`,
                    JSON.stringify(project, null, 2),
                    'application/json'
                  );
                  showToast('Exported complete project JSON backup', 'success');
                }}
              >
                <Download className="w-4 h-4" /> Export Full JSON
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  downloadTextFile(
                    `${project.meta.title.toLowerCase().replace(/\s+/g, '_')}.fountain`,
                    exportToFountain(project)
                  );
                  showToast('Exported .fountain screenplay', 'success');
                }}
              >
                <Download className="w-4 h-4" /> Export .fountain
              </Button>
              <input ref={jsonInputRef} type="file" accept=".json" onChange={handleJsonImport} className="hidden" />
              <Button variant="secondary" onClick={() => jsonInputRef.current?.click()}>
                <Upload className="w-4 h-4" /> Import JSON Backup
              </Button>
            </div>

            <MediaGallery
              entityKind="script_pdf"
              entityId={project.id}
              title="Project Script PDFs, Audio & Reference Files (Supabase)"
              accept="image/*,application/pdf,audio/*,text/plain,.fountain"
            />
          </Card>

          <Card className="p-6 space-y-3">
            <h2 className="font-display text-2xl flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-[var(--accent-primary)]" />
              Workspace Projects ({projects.length})
            </h2>
            <div className="space-y-2">
              {projects.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                  <div className="min-w-0">
                    <div className="font-mono-ui text-xs font-bold truncate">{p.meta.title}</div>
                    <div className="text-[10px] text-[var(--ink-muted)]">{p.scenes.length} sc · {p.characters.length} chars · {p.props.length} props</div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <Button size="sm" variant="ghost" onClick={() => duplicateProject(p.id)}>Duplicate</Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteProject(p.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
