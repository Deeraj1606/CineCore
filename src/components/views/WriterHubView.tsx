import { useMemo, useState } from 'react';
import {
  Clapperboard,
  ExternalLink,
  FilePlus2,
  FileText,
  FolderOpen,
  GitBranch,
  Loader2,
  Moon,
  Plus,
  Search,
  Star,
  Sun,
  Trash2,
  Tv,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { DocCategory, WebSeriesEpisode } from '../../types/cinecore';
import { countWords } from '../../utils/screenplay';
import { Badge, Button, Card, EmptyState, Input, Select, Textarea } from '../common/ui';
import { RichDocEditor } from '../editor/RichDocEditor';

const EP_STATUSES: WebSeriesEpisode['status'][] = ['idea', 'outline', 'draft', 'revised', 'locked', 'shot'];

/**
 * Pure standalone Document Writer workspace (completely separate from Screenplay Studio).
 * Tight layout: "+ New Doc" AND compact Dark/Light switch sit right inside the Documents sidebar header.
 */
export function WriterHubView() {
  const project = useActiveProject();
  const {
    selectedDocId,
    setSelectedDocId,
    addDocument,
    updateDocument,
    duplicateDocument,
    deleteDocument,
    saveDocumentVersion,
    openDocumentVersion,
    updateDocumentVersionColor,
    deleteDocumentVersion,
    checkAndPullGoogleDoc,
    setActivePage,
    theme,
    toggleTheme,
    addEpisode,
    updateEpisode,
    deleteEpisode,
    driveSyncStatus,
    showToast,
  } = useCineCoreStore();
  const googleDriveConnected = useAuthStore((s) => s.googleDriveConnected);
  const connectGoogleDrive = useAuthStore((s) => s.connectGoogleDrive);

  const [section, setSection] = useState<'docs' | 'episodes'>('docs');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | 'favorites' | DocCategory>('all');
  const [restoreTick, setRestoreTick] = useState(0);

  const isSeries =
    project.meta.format === 'Web Series' ||
    project.meta.format === 'Pilot / Series' ||
    (project.episodes || []).length > 0;
  const episodes = project.episodes || [];

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return project.documents.filter((d) => {
      if (catFilter === 'favorites' && !d.favorite) return false;
      if (catFilter !== 'all' && catFilter !== 'favorites' && d.category !== catFilter) return false;
      if (!q) return true;
      return `${d.title} ${d.content} ${d.category}`.toLowerCase().includes(q);
    });
  }, [project.documents, search, catFilter]);

  const activeDoc =
    project.documents.find((d) => d.id === selectedDocId) ||
    filteredDocs[0] ||
    project.documents[0] ||
    null;

  const handleNewDoc = (category: DocCategory = 'general', title = 'Untitled Document', htmlContent?: string) => {
    const id = addDocument({
      title,
      category,
      content: htmlContent ? htmlContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '',
    });
    if (htmlContent) {
      updateDocument(id, { htmlContent, pageMode: 'page' });
    }
    setSelectedDocId(id);
    setSection('docs');
  };

  return (
    <div className="h-full flex min-h-0 overflow-hidden">
      {/* Tight Documents Sidebar — "+ New Doc" AND Dark/Light toggle live RIGHT HERE */}
      <aside className="no-print hidden md:flex w-[248px] shrink-0 flex-col border-r border-[var(--border-subtle)] apple-glass overflow-hidden">
        {/* Action Header directly attached to the docs list */}
        <div className="px-3 py-2.5 border-b border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--ink-secondary)]">
              Documents ({project.documents.length})
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleTheme}
                title={theme === 'daylight' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
                aria-label={theme === 'daylight' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
                className="w-7 h-7 rounded-lg flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer focus-ring"
              >
                {theme === 'daylight' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              </button>
              <Button
                size="sm"
                variant="primary"
                className="h-7 px-2.5 text-[11px]"
                onClick={() => handleNewDoc('general', 'Untitled Document')}
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                New Doc
              </Button>
            </div>
          </div>

          {isSeries && (
            <div className="grid grid-cols-2 rounded-lg bg-[var(--bg-subtle)] p-0.5">
              <button
                type="button"
                onClick={() => setSection('docs')}
                className={`py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  section === 'docs' ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'
                }`}
              >
                Docs
              </button>
              <button
                type="button"
                onClick={() => setSection('episodes')}
                className={`py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  section === 'episodes' ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'
                }`}
              >
                Episodes ({episodes.length})
              </button>
            </div>
          )}

          {section === 'docs' && (
            <>
              <div className="relative">
                <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Find doc…"
                  aria-label="Search documents"
                  className="w-full pl-7 pr-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-ring"
                />
              </div>
              <Select
                aria-label="Filter documents by type"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as typeof catFilter)}
                className="w-full text-[11px] py-1 h-7"
              >
                <option value="all">All Types</option>
                <option value="favorites">★ Favorites</option>
                <option value="general">General Doc</option>
                <option value="outline">Outline</option>
                <option value="treatment">Treatment</option>
                <option value="synopsis">Synopsis</option>
                <option value="episode_guide">Episode Guide</option>
                <option value="essay">Essay / Article</option>
                <option value="chapter">Chapter / Prose</option>
                <option value="notes">Notes</option>
                <option value="research">Research</option>
                <option value="pitch">Pitch Deck</option>
              </Select>
            </>
          )}
        </div>

        {/* Document List */}
        {section === 'docs' && (
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredDocs.map((d) => {
              const active = activeDoc?.id === d.id;
              const words = countWords(d.content || '');
              const verCount = (d.versions || []).length;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDocId(d.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-xl border transition-all cursor-pointer focus-ring ${
                    active
                      ? 'bg-[var(--accent-primary-soft)] border-[var(--accent-primary)]/40'
                      : 'border-transparent hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                      {d.title || 'Untitled Document'}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {d.googleDocId && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0ea5e9]" title="Linked to Google Docs" />
                      )}
                      {d.favorite && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-0.5 text-[10px] font-mono-ui text-[var(--ink-muted)]">
                    <span className="uppercase truncate">{d.category.replace('_', ' ')}</span>
                    <span className="shrink-0">
                      {verCount > 0 ? `v${d.versions![0].versionNumber} · ` : ''}{words}w
                    </span>
                  </div>
                </button>
              );
            })}

            {filteredDocs.length === 0 && (
              <div className="text-center py-6 px-2 text-xs text-[var(--ink-muted)]">
                No matching documents.
              </div>
            )}
          </div>
        )}

        {/* Automated Drive Status & Quick Writer Switches */}
        <div className="p-2 border-t border-[var(--border-subtle)] space-y-1">
          <div className="flex items-center gap-1">
            {googleDriveConnected ? (
              <div className="flex-1 flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[10.5px] font-medium bg-[var(--bg-subtle)]/70 text-[var(--ink-secondary)]">
                {driveSyncStatus === 'syncing' ? (
                  <Loader2 className="w-3 h-3 animate-spin text-[#0ea5e9] shrink-0" />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                )}
                <span className="truncate">
                  {driveSyncStatus === 'syncing' ? 'Updating Docs…' : 'Google Docs connected'}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void connectGoogleDrive()}
                className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[10.5px] font-semibold bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                title="Connect Google Drive so new docs live directly inside CineCore Studio"
              >
                <FolderOpen className="w-3 h-3 text-[#0ea5e9]" />
                Connect Drive
              </button>
            )}
            {project.googleDriveFolderUrl && (
              <button
                type="button"
                aria-label="Open project folder in Google Drive"
                title="Open CineCore Studio folder in Google Drive"
                onClick={() => window.open(project.googleDriveFolderUrl!, '_blank', 'noopener,noreferrer')}
                className="p-1.5 rounded-lg bg-[var(--bg-subtle)] text-[var(--accent-teal)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => setActivePage('screenplay')}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <Clapperboard className="w-3.5 h-3.5 text-[#f04e37]" />
              Script
            </button>
            <button
              type="button"
              onClick={() => setActivePage('flow')}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
              title="Open Story Flow (Setting, Want, Conflict, Fight, Conclusion)"
            >
              <GitBranch className="w-3.5 h-3.5 text-[#8b5cf6]" />
              Flow
            </button>
            {!isSeries && (
              <button
                type="button"
                onClick={() => setSection('episodes')}
                title="Manage Web Series Episodes"
                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-violet)] cursor-pointer"
              >
                <Tv className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Editor Canvas */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Mobile quick New Doc bar */}
        <div className="no-print flex md:hidden items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)] apple-glass">
          <Select
            aria-label="Select document"
            value={activeDoc?.id || ''}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="flex-1 text-xs py-1 h-8"
          >
            {project.documents.map((d) => (
              <option key={d.id} value={d.id}>{d.title || 'Untitled'}</option>
            ))}
          </Select>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--bg-subtle)]"
          >
            {theme === 'daylight' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>
          <Button size="sm" variant="primary" onClick={() => handleNewDoc('general', 'Untitled Document')}>
            <FilePlus2 className="w-3.5 h-3.5" />
          </Button>
        </div>

        {section === 'docs' ? (
          activeDoc ? (
            <RichDocEditor
              key={`${activeDoc.id}_${restoreTick}`}
              doc={activeDoc}
              driveFolderId={project.googleDriveFolderId}
              driveFolderTitle={project.meta.title}
              onUpdate={(patch) => updateDocument(activeDoc.id, patch)}
              onSaveVersion={(label, note, color) => saveDocumentVersion(activeDoc.id, label, note, color)}
              onOpenVersion={(versionId) => {
                openDocumentVersion(activeDoc.id, versionId);
                setRestoreTick((n) => n + 1);
              }}
              onCheckDriveSync={() => checkAndPullGoogleDoc(activeDoc.id)}
              onRecolorVersion={(versionId, color) => updateDocumentVersionColor(activeDoc.id, versionId, color)}
              onDeleteVersion={(versionId) => deleteDocumentVersion(activeDoc.id, versionId)}
              onDuplicate={() => duplicateDocument(activeDoc.id)}
              onDelete={() => {
                if (window.confirm(`Delete "${activeDoc.title || 'Untitled Document'}"?`)) {
                  deleteDocument(activeDoc.id);
                  showToast('Document deleted', 'info');
                }
              }}
              onToast={showToast}
            />
          ) : (
            <div className="p-8 flex-1 flex items-center justify-center">
              <EmptyState
                icon={<FileText className="w-6 h-6" />}
                title="Create Your First Document"
                description="Write essays, treatments, research, notes, or link any Google Doc — complete with Version 1, Version 2, Version 3 history."
                action={
                  <Button variant="primary" onClick={() => handleNewDoc('general', 'Untitled Document')}>
                    <Plus className="w-4 h-4" /> New Doc
                  </Button>
                }
              />
            </div>
          )
        ) : (
          <div data-scroll-key="writer:episodes" className="flex-1 overflow-y-auto px-5 sm:px-8 py-6">
            <div className="max-w-5xl mx-auto space-y-5 animate-enter">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-violet)]">
                    Web Series Structure · {project.meta.format}
                  </div>
                  <h1 className="font-display text-3xl text-[var(--ink-primary)]">
                    Episodes &amp; Season Planner
                  </h1>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setSection('docs')}>
                    <FileText className="w-3.5 h-3.5" /> Back to Docs
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => { addEpisode(); showToast('Added new episode', 'success'); }}>
                    <Plus className="w-3.5 h-3.5" /> Add Episode
                  </Button>
                </div>
              </div>

              {episodes.length === 0 ? (
                <EmptyState
                  icon={<Tv className="w-6 h-6" />}
                  title="No Episodes Yet"
                  description="Add Season 1 episodes and generate a rich episode doc for each one."
                  action={
                    <Button variant="primary" onClick={() => addEpisode({ season: 1, episodeNumber: 1, title: 'Pilot' })}>
                      <Plus className="w-4 h-4" /> Create S01E01 — Pilot
                    </Button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {episodes.map((ep) => {
                    const code = `S${String(ep.season).padStart(2, '0')}E${String(ep.episodeNumber).padStart(2, '0')}`;
                    return (
                      <Card key={ep.id} className="p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <Badge tone="violet">{code}</Badge>
                            <Input
                              aria-label={`${code} title`}
                              value={ep.title}
                              onChange={(e) => updateEpisode(ep.id, { title: e.target.value })}
                              className="py-1 text-sm font-semibold"
                            />
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete ${code}`}
                            onClick={() => deleteEpisode(ep.id)}
                            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <label className="text-[10px] font-mono-ui uppercase text-[var(--ink-muted)] space-y-1">
                            Season
                            <Input type="number" min={1} value={ep.season} onChange={(e) => updateEpisode(ep.id, { season: Math.max(1, Number(e.target.value) || 1) })} className="py-1 text-xs" />
                          </label>
                          <label className="text-[10px] font-mono-ui uppercase text-[var(--ink-muted)] space-y-1">
                            Mins
                            <Input type="number" min={1} value={ep.runtimeMins} onChange={(e) => updateEpisode(ep.id, { runtimeMins: Math.max(1, Number(e.target.value) || 1) })} className="py-1 text-xs" />
                          </label>
                          <label className="text-[10px] font-mono-ui uppercase text-[var(--ink-muted)] space-y-1">
                            Status
                            <Select value={ep.status} onChange={(e) => updateEpisode(ep.id, { status: e.target.value as WebSeriesEpisode['status'] })} className="w-full py-1 text-xs">
                              {EP_STATUSES.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
                            </Select>
                          </label>
                        </div>
                        <Textarea rows={2} placeholder="Episode logline…" value={ep.logline} onChange={(e) => updateEpisode(ep.id, { logline: e.target.value })} className="text-xs" />
                        <div className="flex justify-between">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              handleNewDoc(
                                'episode_guide',
                                `${code} — ${ep.title}`,
                                `<h1>${code} — ${ep.title.replace(/</g, '&lt;')}</h1><p><strong>Logline:</strong> ${(ep.logline || '').replace(/</g, '&lt;')}</p><h2>Cold Open</h2><p>…</p><h2>A-Story</h2><p>…</p><h2>Cliffhanger</h2><p>…</p>`
                              )
                            }
                          >
                            <FileText className="w-3.5 h-3.5" /> Write Episode Doc
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setActivePage('screenplay')}>
                            <Clapperboard className="w-3.5 h-3.5" /> Script →
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
