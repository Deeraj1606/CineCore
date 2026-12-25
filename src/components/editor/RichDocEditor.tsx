import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Highlighter,
  History,
  Italic,
  LayoutTemplate,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  Minus,
  Printer,
  Redo2,
  RemoveFormatting,
  Star,
  Strikethrough,
  Underline,
  Undo2,
  Unlink,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import { DocCategory, DocumentVersion, WritingDocument } from '../../types/cinecore';
import {
  buildGoogleDocEditUrl,
  buildGoogleDocEmbedUrl,
  createGoogleDocFromCineCore,
  ensureProjectDriveFolder,
  hasGoogleDocsToken,
  parseGoogleDocId,
} from '../../services/googleDocsService';
import {
  buildExportHtmlDoc,
  htmlToMarkdown,
  htmlToPlainText,
  plainTextToHtml,
  sanitizeDocHtml,
} from '../../utils/docSanitize';
import { formatDateShort } from '../../utils/id';
import { downloadTextFile } from '../../utils/storage';
import { countWords } from '../../utils/screenplay';
import { Badge, Button, Input, Modal, Select } from '../common/ui';
import { DraftManagerModal } from '../features/DraftManagerModal';
import { DictationDock } from './DictationDock';

const DOC_CATEGORIES: Array<{ id: DocCategory; label: string }> = [
  { id: 'general', label: 'General Doc' },
  { id: 'outline', label: 'Outline' },
  { id: 'treatment', label: 'Treatment' },
  { id: 'synopsis', label: 'Synopsis' },
  { id: 'episode_guide', label: 'Episode Guide' },
  { id: 'essay', label: 'Essay / Article' },
  { id: 'chapter', label: 'Chapter / Prose' },
  { id: 'notes', label: 'Notes' },
  { id: 'research', label: 'Research' },
  { id: 'worldbuilding', label: 'Worldbuilding' },
  { id: 'director_note', label: 'Director Note' },
  { id: 'pitch', label: 'Pitch Deck' },
];

const TEMPLATES: Array<{ id: string; label: string; html: string }> = [
  {
    id: 'blank',
    label: 'Blank Page',
    html: '<p><br></p>',
  },
  {
    id: 'essay',
    label: 'Essay / Article',
    html: '<h1>Title of Your Essay</h1><p><em>Subtitle or deck summarizing the main idea.</em></p><h2>Introduction</h2><p>Hook the reader and state your central thesis here.</p><h2>Key Point 1</h2><p>Develop your first argument with evidence or story beats.</p><h2>Conclusion</h2><p>Tie the thread together with a memorable closing line.</p>',
  },
  {
    id: 'outline',
    label: 'Story Outline',
    html: '<h1>Story Outline</h1><p><strong>Logline:</strong> One sentence capturing protagonist, goal, stakes, and conflict.</p><h2>Act I — Setup</h2><ul><li>Opening image and ordinary world</li><li>Inciting incident</li><li>Plot point 1 (point of no return)</li></ul><h2>Act II — Confrontation</h2><ul><li>Escalating obstacles</li><li>Midpoint twist or reversal</li><li>All is lost moment</li></ul><h2>Act III — Resolution</h2><ul><li>Climax and final choice</li><li>Closing image</li></ul>',
  },
  {
    id: 'episode',
    label: 'Web Series Episode Bible',
    html: '<h1>Episode Title — S01E01</h1><p><strong>Target Runtime:</strong> 35 mins &nbsp;|&nbsp; <strong>Core Question:</strong> What must be resolved this episode?</p><h2>Teaser / Cold Open</h2><p>High-hook opening moment that drops us into the world.</p><h2>A-Story</h2><p>Main character drive and turning points.</p><h2>B-Story</h2><p>Relationship or thematic subplot.</p><h2>Cliffhanger / Tag</h2><p>The button that pulls viewers straight into Episode 2.</p>',
  },
  {
    id: 'meeting',
    label: 'Meeting / Room Notes',
    html: '<h1>Notes</h1><p><strong>Date:</strong> Today &nbsp;|&nbsp; <strong>Attendees:</strong> Director, Writer, Producer</p><h2>Agenda</h2><ul><li>Pacing &amp; structure</li><li>Character arcs &amp; dialogue</li><li>Next steps</li></ul><h2>Action Items</h2><ul><li>Follow up on open notes</li></ul>',
  },
  {
    id: 'research',
    label: 'Research Brief',
    html: '<h1>Research Brief</h1><h2>Core Topic</h2><p>Summarize what you are researching and why it matters.</p><h2>Key Facts &amp; Details</h2><ul><li>Authentic terminology, routines, and references</li></ul><h2>Sources &amp; Links</h2><ul><li>Add links, interviews, or books here</li></ul>',
  },
];

const TEXT_COLORS = ['#111827', '#f8fafc', '#ef4444', '#f97316', '#eab308', '#10b981', '#0ea5e9', '#6366f1', '#ec4899'];
const HIGHLIGHT_COLORS = ['transparent', '#fef08a', '#bbf7d0', '#bae6fd', '#fbcfe8', '#ddd6fe', '#fed7aa'];

export function RichDocEditor({
  doc,
  driveFolderId,
  driveFolderTitle,
  onUpdate,
  onSaveVersion,
  onOpenVersion,
  onRestoreVersion,
  onCheckDriveSync,
  onRecolorVersion,
  onDeleteVersion,
  onDuplicate,
  onDelete,
  onToast,
}: {
  doc: WritingDocument;
  driveFolderId?: string;
  driveFolderTitle?: string;
  onUpdate: (patch: Partial<WritingDocument>) => void;
  onSaveVersion: (label?: string, note?: string, color?: string) => void;
  onOpenVersion?: (versionId: string) => void;
  onRestoreVersion?: (versionId: string) => void;
  onCheckDriveSync?: () => void;
  onRecolorVersion: (versionId: string, color: string) => void;
  onDeleteVersion: (versionId: string) => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onToast?: (msg: string, tone?: 'info' | 'success' | 'warn') => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<'90' | '100' | '115' | '125'>('100');
  const [openMenu, setOpenMenu] = useState<'templates' | 'export' | 'gdocs' | null>(null);
  const [versionsModalOpen, setVersionsModalOpen] = useState(false);
  const [showColors, setShowColors] = useState<'text' | 'hilite' | null>(null);
  const [dictOpen, setDictOpen] = useState(false);
  const [fontFamily, setFontFamily] = useState('Inter, system-ui, sans-serif');
  const [canvasMode, setCanvasMode] = useState<'cinecore' | 'gdoc'>('cinecore');
  const [gdocWidth, setGdocWidth] = useState<'page' | 'wide' | 'full'>('wide');
  const [gdocHeight, setGdocHeight] = useState<'normal' | 'tall' | 'fullscreen'>('normal');
  const [gdocBusy, setGdocBusy] = useState(false);
  const [gdocInput, setGdocInput] = useState(doc.googleDocUrl || '');
  const [gdocError, setGdocError] = useState<string | null>(null);
  const [previewVersion, setPreviewVersion] = useState<DocumentVersion | null>(null);
  const handleOpenVersion = onOpenVersion || onRestoreVersion || (() => {});

  const versions = doc.versions || [];
  const nextVersionNum = versions.reduce((m, v) => Math.max(m, v.versionNumber), 0) + 1;
  const activeVersionColor = doc.activeVersionColor || versions[0]?.color || '#3b82f6';
  const activeVersionEntry = versions.find((v) => v.id === doc.activeVersionId) || null;
  const driveLive = hasGoogleDocsToken();

  // Automatic quiet check for newer Drive edits when opening a linked document
  useEffect(() => {
    if (!doc.googleDocId || !onCheckDriveSync || !hasGoogleDocsToken()) return;
    onCheckDriveSync();
    // Only re-check when switching documents
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id, doc.googleDocId]);

  const initialHtml = useMemo(
    () => sanitizeDocHtml(doc.htmlContent ?? plainTextToHtml(doc.content || '')),
    // Initialize once per mounted document instance (parent keys by doc.id + restoreVersionTick)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [doc.id]
  );

  useEffect(() => {
    if (editorRef.current && canvasMode === 'cinecore') {
      editorRef.current.innerHTML = initialHtml || '<p><br></p>';
    }
  }, [initialHtml, canvasMode]);

  useEffect(() => {
    if (!openMenu && !showColors) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setShowColors(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openMenu, showColors]);

  const commitFromDom = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = sanitizeDocHtml(el.innerHTML);
    const plain = htmlToPlainText(html);
    onUpdate({ htmlContent: html, content: plain });
  }, [onUpdate]);

  const exec = useCallback(
    (cmd: string, value?: string) => {
      editorRef.current?.focus();
      try {
        document.execCommand(cmd, false, value);
      } catch {
        // ignore unsupported browser command
      }
      commitFromDom();
    },
    [commitFromDom]
  );

  const handleInsertLink = () => {
    const url = window.prompt('Enter URL (https://…):', 'https://');
    if (!url) return;
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed) && !/^mailto:/i.test(trimmed)) {
      onToast?.('Only http(s) and mailto links are supported.', 'warn');
      return;
    }
    exec('createLink', trimmed);
  };

  const handleApplyTemplate = (tplHtml: string) => {
    const el = editorRef.current;
    if (!el) return;
    const currentText = (el.textContent || '').trim();
    if (currentText.length > 0 && !window.confirm('Replace current document body with this template?')) {
      setOpenMenu(null);
      return;
    }
    const clean = sanitizeDocHtml(tplHtml);
    el.innerHTML = clean;
    onUpdate({ htmlContent: clean, content: htmlToPlainText(clean) });
    setOpenMenu(null);
    setCanvasMode('cinecore');
    onToast?.('Template inserted', 'success');
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    const safe = html ? sanitizeDocHtml(html) : plainTextToHtml(text);
    try {
      document.execCommand('insertHTML', false, safe);
    } catch {
      document.execCommand('insertText', false, text);
    }
    commitFromDom();
  };

  const handleExport = (kind: 'doc' | 'html' | 'md' | 'txt') => {
    const currentHtml = sanitizeDocHtml(editorRef.current?.innerHTML || doc.htmlContent || plainTextToHtml(doc.content));
    const slug = (doc.title || 'cinecore_document').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    if (kind === 'doc') {
      downloadTextFile(`${slug}.doc`, buildExportHtmlDoc(doc.title, currentHtml, true), 'application/msword;charset=utf-8');
      onToast?.('Exported Word-compatible .doc file', 'success');
    } else if (kind === 'html') {
      downloadTextFile(`${slug}.html`, buildExportHtmlDoc(doc.title, currentHtml, false), 'text/html;charset=utf-8');
      onToast?.('Exported .html document', 'success');
    } else if (kind === 'md') {
      downloadTextFile(`${slug}.md`, htmlToMarkdown(currentHtml, doc.title), 'text/markdown;charset=utf-8');
      onToast?.('Exported .md Markdown file', 'success');
    } else {
      downloadTextFile(`${slug}.txt`, `${doc.title}\n\n${htmlToPlainText(currentHtml)}`, 'text/plain;charset=utf-8');
      onToast?.('Exported .txt plain text', 'success');
    }
    setOpenMenu(null);
  };

  const handleLinkGoogleDoc = () => {
    setGdocError(null);
    const id = parseGoogleDocId(gdocInput);
    if (!id) {
      setGdocError('Paste a valid Google Docs URL (docs.google.com/document/d/…) or file ID.');
      return;
    }
    const url = buildGoogleDocEditUrl(id);
    onUpdate({ googleDocId: id, googleDocUrl: url });
    setGdocInput(url);
    setCanvasMode('gdoc');
    setOpenMenu(null);
    onToast?.('Google Doc linked & embedded', 'success');
  };

  const handleCreateGoogleDoc = async () => {
    setGdocBusy(true);
    setGdocError(null);
    try {
      const folder = await ensureProjectDriveFolder(driveFolderTitle || 'Untitled Project', driveFolderId);
      const html = sanitizeDocHtml(editorRef.current?.innerHTML || doc.htmlContent || plainTextToHtml(doc.content));
      const res = await createGoogleDocFromCineCore({
        title: doc.title || 'Untitled Document',
        htmlContent: html,
        folderId: folder.id,
      });
      onUpdate({
        googleDocId: res.id,
        googleDocUrl: res.url,
        googleDocSyncedAt: res.modifiedTime || new Date().toISOString(),
      });
      setGdocInput(res.url);
      onToast?.('Created Google Doc inside CineCore Studio folder', 'success');
    } catch (err) {
      setGdocError(err instanceof Error ? err.message : 'Could not create Google Doc.');
    } finally {
      setGdocBusy(false);
    }
  };

  const wordCount = countWords(doc.content || '');
  const charCount = (doc.content || '').length;
  const pageCount = Math.max(1, Math.ceil(wordCount / 275));
  const readMins = Math.max(1, Math.ceil(wordCount / 220));
  const isPageless = doc.pageMode === 'pageless';
  const zoomScale = Number(zoom) / 100;

  return (
    <div className="flex flex-col h-full min-h-0 bg-transparent relative">
      {/* Compact Google Docs Header — every control grouped right next to the title */}
      <div className="no-print shrink-0 px-3 py-2 border-b border-[var(--border-subtle)] apple-glass flex flex-wrap items-center gap-2">
        <div className="w-7 h-7 rounded-lg accent-gradient-bg flex items-center justify-center shrink-0">
          <FileText className="w-3.5 h-3.5 text-white" />
        </div>

        <input
          value={doc.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          placeholder="Untitled document"
          aria-label="Document title"
          className="bg-transparent text-[14.5px] font-bold text-[var(--ink-primary)] focus-ring rounded-md px-1.5 py-0.5 min-w-[130px] max-w-[260px] flex-1 truncate"
        />

        <button
          type="button"
          onClick={() => onUpdate({ favorite: !doc.favorite })}
          aria-label={doc.favorite ? 'Remove from favorites' : 'Add to favorites'}
          className="p-1 rounded-md hover:bg-[var(--bg-subtle)] cursor-pointer focus-ring shrink-0"
        >
          <Star className={`w-3.5 h-3.5 ${doc.favorite ? 'fill-amber-400 text-amber-400' : 'text-[var(--ink-muted)]'}`} />
        </button>

        <Select
          aria-label="Document category"
          value={doc.category}
          onChange={(e) => onUpdate({ category: e.target.value as DocCategory })}
          className="text-[11px] py-1 px-2 h-7"
        >
          {DOC_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </Select>

        {/* Color-Coded Version Manager Trigger (v1, v2, v3...) */}
        <Button
          size="sm"
          variant="secondary"
          className="h-7 px-2.5 text-[11px] gap-1.5"
          onClick={() => setVersionsModalOpen(true)}
          title="Open color-coded Document Versions (Version 1, 2, 3…)"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: activeVersionColor }}
          />
          <History className="w-3 h-3 text-[var(--ink-muted)]" />
          <span>{activeVersionEntry ? activeVersionEntry.label : versions.length > 0 ? versions[0].label : 'Versions'}</span>
        </Button>

        {/* Google Docs Integration Pill */}
        <div className="relative">
          <Button
            size="sm"
            variant={doc.googleDocId ? 'teal' : 'secondary'}
            className="h-7 px-2 text-[11px]"
            onClick={() => { setGdocError(null); setOpenMenu(openMenu === 'gdocs' ? null : 'gdocs'); }}
            title="Connect or embed a real Google Doc"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{doc.googleDocId ? 'Google Doc ✓' : 'Google Docs'}</span>
          </Button>
          {openMenu === 'gdocs' && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setOpenMenu(null)} />
              <div
                className="absolute left-0 sm:right-0 sm:left-auto mt-1.5 w-84 rounded-2xl border border-[var(--border-strong)] p-3.5 z-40 animate-enter space-y-3"
                style={{ background: 'var(--bg-surface-solid)', boxShadow: '0 22px 56px -14px rgba(0,0,0,0.5)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--ink-primary)]">
                    Google Docs Connection
                  </span>
                  {doc.googleDocId && (
                    <Badge tone="sage">Linked</Badge>
                  )}
                </div>

                {gdocError && (
                  <div className="p-2.5 rounded-lg border border-red-500/30 bg-red-500/10 text-[11px] text-red-500 dark:text-red-300 leading-snug">
                    {gdocError}
                  </div>
                )}

                {/* Option 1: Embed any Google Doc URL immediately */}
                <div className="space-y-1.5">
                  <label className="font-mono-ui text-[9.5px] uppercase tracking-wider text-[var(--ink-muted)] block">
                    Link &amp; Embed Google Doc URL
                  </label>
                  <div className="flex gap-1.5">
                    <Input
                      value={gdocInput}
                      onChange={(e) => setGdocInput(e.target.value)}
                      placeholder="https://docs.google.com/document/d/…"
                      className="py-1 text-xs"
                    />
                    <Button size="sm" variant="primary" onClick={handleLinkGoogleDoc}>
                      Link
                    </Button>
                  </div>
                  <p className="text-[10px] text-[var(--ink-muted)] leading-snug">
                    Works instantly with zero setup. Set sharing in Google Docs to view/edit for embedded preview.
                  </p>
                </div>

                <div className="h-px bg-[var(--border-subtle)]" />

                {/* Automatic Drive Sync Status */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono-ui text-[9.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                      Automated Drive Sync
                    </span>
                    <span className={`inline-flex items-center gap-1 font-medium ${driveLive ? 'text-emerald-500' : 'text-[var(--ink-muted)]'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${driveLive ? 'bg-emerald-500' : 'bg-[var(--ink-muted)]/60'}`} />
                      {driveLive ? 'Live' : 'Disconnected'}
                    </span>
                  </div>
                  {!doc.googleDocId ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="w-full"
                      disabled={gdocBusy}
                      onClick={handleCreateGoogleDoc}
                    >
                      {gdocBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
                      Save in CineCore Studio Drive Folder
                    </Button>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => window.open(doc.googleDocUrl || buildGoogleDocEditUrl(doc.googleDocId!), '_blank', 'noopener,noreferrer')}
                      >
                        <ExternalLink className="w-3 h-3" /> Open Tab
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          onUpdate({ googleDocId: undefined, googleDocUrl: undefined, googleDocSyncedAt: undefined });
                          setGdocInput('');
                          setCanvasMode('cinecore');
                        }}
                      >
                        <Unlink className="w-3 h-3" /> Unlink
                      </Button>
                    </div>
                  )}
                  <p className="text-[10px] text-[var(--ink-muted)] leading-snug">
                    Edits and deletions sync automatically between CineCore and <strong>CineCore Studio / {driveFolderTitle || 'Project'}</strong> in Drive.
                  </p>
                  {doc.googleDocSyncedAt && (
                    <div className="font-mono-ui text-[9.5px] text-[var(--ink-muted)]">
                      Last saved: {formatDateShort(doc.googleDocSyncedAt)}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* CineCore / Embedded Google Doc Switcher when linked */}
        {doc.googleDocId && (
          <div className="inline-flex rounded-lg bg-[var(--bg-subtle)] p-0.5 h-7">
            <button
              type="button"
              onClick={() => setCanvasMode('cinecore')}
              className={`px-2 rounded text-[10.5px] font-semibold cursor-pointer ${
                canvasMode === 'cinecore' ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'
              }`}
            >
              CineCore
            </button>
            <button
              type="button"
              onClick={() => setCanvasMode('gdoc')}
              className={`px-2 rounded text-[10.5px] font-semibold cursor-pointer ${
                canvasMode === 'gdoc' ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'
              }`}
            >
              Google Doc
            </button>
          </div>
        )}

        <div className="h-4 w-px bg-[var(--border-subtle)] hidden sm:block" />

        <div className="flex items-center gap-1 shrink-0">
          <Button
            size="sm"
            variant={dictOpen ? 'primary' : 'ghost'}
            className="h-7 px-2 text-[11px]"
            onClick={() => setDictOpen((v) => !v)}
            title="Voice dictation"
            aria-label="Toggle dictation"
          >
            <Mic className="w-3.5 h-3.5" />
          </Button>

          <div className="relative">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-[11px]"
              onClick={() => setOpenMenu(openMenu === 'templates' ? null : 'templates')}
              title="Insert document template"
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
            </Button>
            {openMenu === 'templates' && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setOpenMenu(null)} />
                <div
                  className="absolute right-0 mt-1.5 w-52 rounded-xl border border-[var(--border-strong)] p-1.5 z-40 animate-enter"
                  style={{ background: 'var(--bg-surface-solid)', boxShadow: '0 18px 48px -12px rgba(0,0,0,0.45)' }}
                >
                  {TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleApplyTemplate(t.html)}
                      className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="relative">
            <Button
              size="sm"
              variant="primary"
              className="h-7 px-2.5 text-[11px]"
              onClick={() => setOpenMenu(openMenu === 'export' ? null : 'export')}
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </Button>
            {openMenu === 'export' && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setOpenMenu(null)} />
                <div
                  className="absolute right-0 mt-1.5 w-52 rounded-xl border border-[var(--border-strong)] p-1.5 z-40 animate-enter"
                  style={{ background: 'var(--bg-surface-solid)', boxShadow: '0 18px 48px -12px rgba(0,0,0,0.45)' }}
                >
                  <button type="button" onClick={() => { setOpenMenu(null); window.print(); }} className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer">
                    <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                  </button>
                  <button type="button" onClick={() => handleExport('doc')} className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer">
                    <FileText className="w-3.5 h-3.5" /> Word Document (.doc)
                  </button>
                  <button type="button" onClick={() => handleExport('md')} className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer">
                    <Download className="w-3.5 h-3.5" /> Markdown (.md)
                  </button>
                  <button type="button" onClick={() => handleExport('html')} className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer">
                    <Download className="w-3.5 h-3.5" /> Web Page (.html)
                  </button>
                  <button type="button" onClick={() => handleExport('txt')} className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer">
                    <Download className="w-3.5 h-3.5" /> Plain Text (.txt)
                  </button>
                </div>
              </>
            )}
          </div>

          {onDuplicate && (
            <button
              type="button"
              onClick={onDuplicate}
              aria-label="Duplicate document"
              title="Duplicate document"
              className="p-1.5 rounded-md text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer focus-ring"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Delete document"
              title="Delete document"
              className="p-1.5 rounded-md text-[var(--ink-muted)] hover:bg-red-500/12 hover:text-red-500 cursor-pointer focus-ring"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Google Docs Formatting Ribbon (shown in CineCore editor mode) */}
      {canvasMode === 'cinecore' && (
        <div className="no-print shrink-0 px-3 py-1 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 backdrop-blur-md flex flex-wrap items-center gap-1">
          <ToolBtn title="Undo" onClick={() => exec('undo')}><Undo2 className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Redo" onClick={() => exec('redo')}><Redo2 className="w-3.5 h-3.5" /></ToolBtn>
          <ToolDivider />

          <Select
            aria-label="Text style"
            defaultValue="P"
            onChange={(e) => exec('formatBlock', e.target.value)}
            className="text-[11px] py-0.5 px-1.5 h-7"
          >
            <option value="P">Normal</option>
            <option value="H1">Heading 1</option>
            <option value="H2">Heading 2</option>
            <option value="H3">Heading 3</option>
            <option value="BLOCKQUOTE">Quote</option>
          </Select>

          <Select
            aria-label="Font family"
            value={fontFamily}
            onChange={(e) => {
              setFontFamily(e.target.value);
              exec('fontName', e.target.value);
            }}
            className="text-[11px] py-0.5 px-1.5 h-7 hidden sm:block"
          >
            <option value="Inter, system-ui, sans-serif">Sans</option>
            <option value="Georgia, 'Times New Roman', serif">Serif</option>
            <option value="'Courier Prime', Courier, monospace">Script Mono</option>
            <option value="'JetBrains Mono', monospace">Code</option>
          </Select>

          <Select
            aria-label="Font size"
            defaultValue="3"
            onChange={(e) => exec('fontSize', e.target.value)}
            className="text-[11px] py-0.5 px-1 h-7"
          >
            <option value="2">Sm</option>
            <option value="3">Md</option>
            <option value="4">Lg</option>
            <option value="5">XL</option>
            <option value="6">Title</option>
          </Select>

          <ToolDivider />
          <ToolBtn title="Bold (Ctrl+B)" onClick={() => exec('bold')}><Bold className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Italic (Ctrl+I)" onClick={() => exec('italic')}><Italic className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Underline (Ctrl+U)" onClick={() => exec('underline')}><Underline className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Strikethrough" onClick={() => exec('strikeThrough')}><Strikethrough className="w-3.5 h-3.5" /></ToolBtn>

          <div className="relative">
            <ToolBtn title="Text color" onClick={() => setShowColors(showColors === 'text' ? null : 'text')}>
              <span className="font-bold text-xs leading-none border-b-2 border-[var(--accent-primary)]">A</span>
            </ToolBtn>
            {showColors === 'text' && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowColors(null)} />
                <div className="absolute left-0 mt-1.5 p-2 rounded-xl border border-[var(--border-strong)] z-40 flex gap-1.5" style={{ background: 'var(--bg-surface-solid)' }}>
                  {TEXT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Text color ${c}`}
                      onClick={() => { exec('foreColor', c); setShowColors(null); }}
                      className="w-5 h-5 rounded-full border border-white/25 cursor-pointer hover:scale-110 transition-transform"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="relative">
            <ToolBtn title="Highlight color" onClick={() => setShowColors(showColors === 'hilite' ? null : 'hilite')}>
              <Highlighter className="w-3.5 h-3.5" />
            </ToolBtn>
            {showColors === 'hilite' && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowColors(null)} />
                <div className="absolute left-0 mt-1.5 p-2 rounded-xl border border-[var(--border-strong)] z-40 flex gap-1.5" style={{ background: 'var(--bg-surface-solid)' }}>
                  {HIGHLIGHT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Highlight ${c}`}
                      onClick={() => { exec('hiliteColor', c); setShowColors(null); }}
                      className="w-5 h-5 rounded-full border border-[var(--border-strong)] cursor-pointer hover:scale-110 transition-transform"
                      style={{ backgroundColor: c === 'transparent' ? 'var(--bg-subtle)' : c }}
                      title={c === 'transparent' ? 'Clear highlight' : c}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          <ToolDivider />
          <ToolBtn title="Align left" onClick={() => exec('justifyLeft')}><AlignLeft className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Align center" onClick={() => exec('justifyCenter')}><AlignCenter className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Align right" onClick={() => exec('justifyRight')}><AlignRight className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Justify" onClick={() => exec('justifyFull')}><AlignJustify className="w-3.5 h-3.5" /></ToolBtn>

          <ToolDivider />
          <ToolBtn title="Bullet list" onClick={() => exec('insertUnorderedList')}><List className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Numbered list" onClick={() => exec('insertOrderedList')}><ListOrdered className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Insert divider" onClick={() => exec('insertHorizontalRule')}><Minus className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Insert link" onClick={handleInsertLink}><Link2 className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Clear formatting" onClick={() => exec('removeFormat')}><RemoveFormatting className="w-3.5 h-3.5" /></ToolBtn>

          <ToolDivider />
          <button
            type="button"
            onClick={() => onUpdate({ pageMode: isPageless ? 'page' : 'pageless' })}
            className="text-[10.5px] font-semibold px-2 py-1 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            {isPageless ? 'Pageless' : 'Page'}
          </button>
          <span className="inline-flex items-center gap-0.5 text-[10.5px] text-[var(--ink-muted)]">
            <ZoomIn className="w-3 h-3" />
            <Select
              aria-label="Document zoom"
              value={zoom}
              onChange={(e) => setZoom(e.target.value as typeof zoom)}
              className="text-[10.5px] py-0.5 px-1 h-7"
            >
              <option value="90">90%</option>
              <option value="100">100%</option>
              <option value="115">115%</option>
              <option value="125">125%</option>
            </Select>
          </span>
        </div>
      )}

      {/* Optional Dictation Dock */}
      {dictOpen && canvasMode === 'cinecore' && (
        <DictationDock
          mode="prose"
          onCommand={(cmd) => {
            if (cmd.action === 'newline') {
              exec('insertHTML', '<p><br></p>');
            } else if (cmd.action === 'append_text' && cmd.text) {
              const escaped = cmd.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
              exec('insertHTML', `${escaped} `);
            }
          }}
          onClose={() => setDictOpen(false)}
        />
      )}

      {/* Canvas: Either CineCore Rich Doc Sheet OR Live Embedded Google Doc with Sizing & Fullscreen */}
      {canvasMode === 'gdoc' && doc.googleDocId ? (
        <div
          className={
            gdocHeight === 'fullscreen'
              ? 'fixed inset-0 z-50 bg-[var(--bg-canvas)] flex flex-col p-3 gap-2'
              : 'flex-1 min-h-0 flex flex-col p-3 gap-2 overflow-auto'
          }
        >
          <div className="no-print shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] text-[11px] text-[var(--ink-secondary)]">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
                <span className={`w-1.5 h-1.5 rounded-full ${driveLive ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                Live Google Doc
              </span>
              <span className="h-3.5 w-px bg-[var(--border-strong)]" />
              <div className="inline-flex rounded-lg bg-[var(--bg-surface)] p-0.5 border border-[var(--border-subtle)]" role="group" aria-label="Embedded Google Doc width">
                {(
                  [
                    ['page', 'Page'],
                    ['wide', 'Wide'],
                    ['full', 'Full'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setGdocWidth(id)}
                    className={`px-2 py-0.5 rounded text-[10.5px] font-semibold cursor-pointer ${
                      gdocWidth === id ? 'bg-[var(--accent-primary)] text-white' : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-lg bg-[var(--bg-surface)] p-0.5 border border-[var(--border-subtle)]" role="group" aria-label="Embedded Google Doc height">
                {(
                  [
                    ['normal', 'Fit'],
                    ['tall', 'Tall'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setGdocHeight(id)}
                    className={`px-2 py-0.5 rounded text-[10.5px] font-semibold cursor-pointer ${
                      gdocHeight === id ? 'bg-[var(--accent-primary)] text-white' : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                className="h-7 px-2 text-[11px]"
                onClick={() => setGdocHeight((h) => (h === 'fullscreen' ? 'normal' : 'fullscreen'))}
              >
                {gdocHeight === 'fullscreen' ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                {gdocHeight === 'fullscreen' ? 'Exit Full' : 'Full Screen'}
              </Button>
              <Button
                size="sm"
                variant="primary"
                className="h-7 px-2.5 text-[11px]"
                onClick={() => window.open(doc.googleDocUrl || buildGoogleDocEditUrl(doc.googleDocId!), '_blank', 'noopener,noreferrer')}
              >
                <ExternalLink className="w-3 h-3" /> Open in Tab
              </Button>
            </div>
          </div>
          <div
            className={`mx-auto w-full flex-1 flex flex-col ${
              gdocWidth === 'page' ? 'max-w-[860px]' : gdocWidth === 'wide' ? 'max-w-[1160px]' : 'max-w-none'
            }`}
          >
            <iframe
              title={`Google Doc: ${doc.title}`}
              src={buildGoogleDocEmbedUrl(doc.googleDocId, true)}
              className={`w-full rounded-2xl border border-[var(--border-subtle)] bg-white shadow-sm ${
                gdocHeight === 'tall' ? 'min-h-[840px] flex-1' : 'flex-1 min-h-[600px]'
              }`}
              allow="clipboard-read; clipboard-write"
            />
          </div>
        </div>
      ) : (
        <div data-scroll-key={`doc:${doc.id}`} className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-5">
          <div
            className={`mx-auto transition-all origin-top ${
              isPageless
                ? 'max-w-5xl rounded-2xl px-6 sm:px-10 py-8'
                : 'max-w-[800px] min-h-[1040px] rounded-2xl px-8 sm:px-14 py-10 sm:py-14'
            } border border-[var(--border-subtle)] bg-[var(--script-paper)] text-[var(--ink-primary)] print:border-0 print:shadow-none print:bg-white print:text-black print:px-0 print:py-0 print:max-w-none`}
            style={{
              boxShadow: 'var(--card-shadow)',
              fontSize: `${15.5 * zoomScale}px`,
              fontFamily,
            }}
          >
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={commitFromDom}
              onBlur={commitFromDom}
              onPaste={handlePaste}
              role="textbox"
              aria-multiline="true"
              aria-label="Document body editor"
              data-placeholder="Start writing anything…"
              className="min-h-[620px] outline-none leading-[1.7] [&_h1]:text-[1.85em] [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:mb-3 [&_h1]:mt-2 [&_h2]:text-[1.42em] [&_h2]:font-semibold [&_h2]:mt-6 [&_h2]:mb-2 [&_h3]:text-[1.16em] [&_h3]:font-semibold [&_h3]:mt-4 [&_h3]:mb-1.5 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-3 [&_blockquote]:border-l-4 [&_blockquote]:border-[var(--accent-primary)] [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-[var(--ink-secondary)] [&_blockquote]:my-4 [&_hr]:border-0 [&_hr]:border-t [&_hr]:border-[var(--border-strong)] [&_hr]:my-6 [&_a]:text-[var(--accent-primary)] [&_a]:underline"
            />
          </div>
        </div>
      )}

      {/* Compact Live Status Bar */}
      <div className="no-print shrink-0 px-3 py-1 border-t border-[var(--border-subtle)] apple-glass flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono-ui text-[var(--ink-muted)]">
        <div className="flex items-center gap-3">
          <span>{wordCount.toLocaleString()} words</span>
          <span>{charCount.toLocaleString()} chars</span>
          <span>~{pageCount} {pageCount === 1 ? 'pg' : 'pgs'}</span>
          <span>{readMins}m read</span>
        </div>
        <div className="flex items-center gap-2">
          <span>{versions.length} version{versions.length === 1 ? '' : 's'}</span>
          <span>· Auto-saved</span>
        </div>
      </div>

      {/* Color-Coded Document Versions Manager (all versions directly openable & editable) */}
      <DraftManagerModal
        open={versionsModalOpen}
        onClose={() => setVersionsModalOpen(false)}
        kind="version"
        activeId={doc.activeVersionId}
        activeLabel={activeVersionEntry?.label || doc.title || 'Untitled Document'}
        activeColor={activeVersionColor}
        defaultNextName={`Version ${nextVersionNum}`}
        onActiveColorChange={(c) => onUpdate({ activeVersionColor: c })}
        entries={versions.map((ver) => {
          const delta = wordCount - ver.wordCount;
          return {
            id: ver.id,
            label: ver.label,
            note: ver.note,
            color: ver.color,
            createdAt: ver.createdAt,
            metaText: `${ver.wordCount} words`,
            deltaText: ver.id === doc.activeVersionId ? 'active' : delta === 0 ? 'same' : delta > 0 ? `+${delta}w now` : `${delta}w now`,
          };
        })}
        onCreate={(label, note, color) => onSaveVersion(label, note, color)}
        onOpen={(id) => handleOpenVersion(id)}
        onRecolor={(id, color) => onRecolorVersion(id, color)}
        onDelete={(id) => onDeleteVersion(id)}
        onCompareOrPreview={(id) => {
          const v = versions.find((x) => x.id === id);
          if (v) {
            setVersionsModalOpen(false);
            setPreviewVersion(v);
          }
        }}
      />

      {/* Version Preview Modal */}
      <Modal
        open={Boolean(previewVersion)}
        onClose={() => setPreviewVersion(null)}
        title={previewVersion ? `${previewVersion.label} — ${doc.title}` : ''}
        subtitle={
          previewVersion
            ? `Saved ${formatDateShort(previewVersion.createdAt)} · ${previewVersion.wordCount} words${previewVersion.note ? ` · ${previewVersion.note}` : ''}`
            : undefined
        }
        width="max-w-3xl"
      >
        {previewVersion && (
          <div className="space-y-4">
            <div
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--script-paper)] text-[var(--ink-primary)] p-6 max-h-[55vh] overflow-y-auto text-sm leading-relaxed [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-4 [&_p]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{
                __html: sanitizeDocHtml(previewVersion.htmlContent || plainTextToHtml(previewVersion.content || '')),
              }}
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPreviewVersion(null)}>Close</Button>
              <Button
                variant="primary"
                onClick={() => {
                  handleOpenVersion(previewVersion.id);
                  setPreviewVersion(null);
                }}
              >
                Open {previewVersion.label}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function ToolBtn({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
      className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer focus-ring"
    >
      {children}
    </button>
  );
}

function ToolDivider() {
  return <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5 shrink-0" />;
}
