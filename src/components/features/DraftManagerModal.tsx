import { useState } from 'react';
import { Check, Eye, FolderOpen, GitCompareArrows, Palette, Plus, Trash2 } from 'lucide-react';
import { formatDateShort } from '../../utils/id';
import { Badge, Button, Input, Modal, Textarea } from '../common/ui';

const DRAFT_COLORS: Array<{ name: string; hex: string }> = [
  { name: 'White', hex: '#94a3b8' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Green', hex: '#22c55e' },
  { name: 'Golden', hex: '#f59e0b' },
  { name: 'Salmon', hex: '#f97316' },
  { name: 'Cherry', hex: '#ef4444' },
  { name: 'Violet', hex: '#8b5cf6' },
  { name: 'Cyan', hex: '#06b6d4' },
];

export interface DraftManagerEntry {
  id: string;
  label: string;
  note: string;
  color?: string;
  createdAt: string;
  metaText: string;
  deltaText?: string;
}

export function DraftManagerModal({
  open,
  onClose,
  kind,
  activeId,
  activeLabel,
  activeColor,
  entries,
  defaultNextName,
  onActiveColorChange,
  onCreate,
  onOpen,
  onRecolor,
  onDelete,
  onCompareOrPreview,
}: {
  open: boolean;
  onClose: () => void;
  kind: 'draft' | 'version';
  activeId?: string | null;
  activeLabel: string;
  activeColor: string;
  entries: DraftManagerEntry[];
  defaultNextName: string;
  onActiveColorChange?: (color: string) => void;
  onCreate: (name: string, note: string, color: string) => void;
  onOpen: (id: string) => void;
  onRecolor: (id: string, color: string) => void;
  onDelete: (id: string) => void;
  onCompareOrPreview?: (id: string) => void;
}) {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [pickedColor, setPickedColor] = useState(
    () => DRAFT_COLORS[(entries.length + 1) % DRAFT_COLORS.length].hex
  );
  const [recolorId, setRecolorId] = useState<string | null>(null);

  const noun = kind === 'draft' ? 'Draft' : 'Version';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(name.trim() || defaultNextName, note.trim(), pickedColor);
    setName('');
    setNote('');
    // Advance swatch suggestion for the next draft
    const curIdx = DRAFT_COLORS.findIndex((c) => c.hex === pickedColor);
    setPickedColor(DRAFT_COLORS[(curIdx + 1) % DRAFT_COLORS.length].hex);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={kind === 'draft' ? 'Screenplay Drafts' : 'Document Versions'}
      subtitle={
        kind === 'draft'
          ? 'All drafts stay live and editable. Pick a color to identify each draft — edits auto-save when switching.'
          : 'Open and edit any version directly. Each version carries its own color and auto-saves before switching.'
      }
      width="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Active Working Draft Banner */}
        <div
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{ borderLeftWidth: '4px', borderLeftColor: activeColor }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0 ring-2 ring-[var(--bg-surface-solid)]"
              style={{ backgroundColor: activeColor }}
            />
            <div className="min-w-0">
              <div className="font-mono-ui text-[9.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                Active Working {noun}
              </div>
              <div className="text-sm font-bold text-[var(--ink-primary)] truncate">{activeLabel}</div>
            </div>
          </div>

          {onActiveColorChange && (
            <div className="flex items-center gap-1 flex-wrap">
              {DRAFT_COLORS.slice(0, 8).map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  title={`Active color: ${sw.name}`}
                  aria-label={`Set active ${noun.toLowerCase()} color ${sw.name}`}
                  onClick={() => onActiveColorChange(sw.hex)}
                  className={`w-4.5 h-4.5 rounded-full cursor-pointer transition-transform ${
                    activeColor === sw.hex ? 'scale-120 ring-2 ring-[var(--ink-primary)]' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Create New Color-Coded Draft / Version Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              Create New {noun}
            </span>
            <span
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold text-white"
              style={{ backgroundColor: pickedColor }}
            >
              {DRAFT_COLORS.find((c) => c.hex === pickedColor)?.name || 'Custom'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 items-center">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`${defaultNextName} (e.g., Blue Table-Read Draft)`}
              aria-label={`New ${noun} name`}
            />
            <Button type="submit" variant="primary">
              <Plus className="w-3.5 h-3.5" /> Save {noun}
            </Button>
          </div>

          <Textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={`Optional note — what changed in this ${noun.toLowerCase()}?`}
            className="text-xs"
          />

          {/* Color Swatch Picker */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="font-mono-ui text-[9.5px] uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1 mr-1">
              <Palette className="w-3 h-3" /> Color
            </span>
            {DRAFT_COLORS.map((sw) => {
              const selected = pickedColor.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={sw.hex}
                  type="button"
                  title={sw.name}
                  aria-label={`Pick ${sw.name} color`}
                  onClick={() => setPickedColor(sw.hex)}
                  className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                    selected ? 'scale-115 ring-2 ring-offset-2 ring-[var(--ink-primary)]' : 'hover:scale-110 opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                >
                  {selected && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                </button>
              );
            })}
            <label className="inline-flex items-center gap-1 text-[10px] font-mono-ui text-[var(--ink-muted)] cursor-pointer ml-1">
              <input
                type="color"
                value={pickedColor}
                onChange={(e) => setPickedColor(e.target.value)}
                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                aria-label="Custom draft color"
              />
              Custom
            </label>
          </div>
        </form>

        {/* Saved Drafts / Versions Timeline */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <span className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              All {noun}s ({entries.length})
            </span>
            {kind === 'draft' && entries.length > 0 && onCompareOrPreview && (
              <button
                type="button"
                onClick={() => onCompareOrPreview(entries[0].id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                <GitCompareArrows className="w-3.5 h-3.5" /> Compare Diff
              </button>
            )}
          </div>

          {entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] py-8 text-center text-xs text-[var(--ink-muted)]">
              No saved {noun.toLowerCase()}s yet. Pick a color above and save <strong>{defaultNextName}</strong>.
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {entries.map((entry) => {
                const c = entry.color || '#3b82f6';
                const isActive = Boolean(activeId && entry.id === activeId);
                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl border p-3 space-y-2 transition-colors ${
                      isActive
                        ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary-soft)]/35'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                    }`}
                    style={{ borderLeftWidth: '5px', borderLeftColor: c }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold text-white"
                            style={{ backgroundColor: c }}
                          >
                            {entry.label}
                          </span>
                          {isActive && (
                            <Badge tone="sage">Open</Badge>
                          )}
                          <span className="font-mono-ui text-[10px] text-[var(--ink-muted)]">
                            {formatDateShort(entry.createdAt)}
                          </span>
                        </div>
                        {entry.note && (
                          <p className="text-xs text-[var(--ink-secondary)] mt-1 leading-snug">{entry.note}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title={`Change ${noun.toLowerCase()} color`}
                          aria-label={`Recolor ${entry.label}`}
                          onClick={() => setRecolorId(recolorId === entry.id ? null : entry.id)}
                          className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
                        >
                          <Palette className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title={`Delete ${entry.label}`}
                          aria-label={`Delete ${entry.label}`}
                          onClick={() => {
                            if (window.confirm(`Delete "${entry.label}"?`)) onDelete(entry.id);
                          }}
                          className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-red-500/12 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {recolorId === entry.id && (
                      <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                        {DRAFT_COLORS.map((sw) => (
                          <button
                            key={sw.hex}
                            type="button"
                            title={sw.name}
                            onClick={() => {
                              onRecolor(entry.id, sw.hex);
                              setRecolorId(null);
                            }}
                            className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                              c === sw.hex ? 'ring-2 ring-[var(--ink-primary)] scale-110' : 'hover:scale-110'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                        <input
                          type="color"
                          value={c}
                          onChange={(e) => onRecolor(entry.id, e.target.value)}
                          className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-subtle)] text-[10.5px] font-mono-ui">
                      <div className="flex items-center gap-2 text-[var(--ink-muted)]">
                        <span>{entry.metaText}</span>
                        {entry.deltaText && <Badge tone="neutral">{entry.deltaText}</Badge>}
                      </div>
                      <div className="flex items-center gap-1.5 font-sans">
                        {onCompareOrPreview && (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={() => onCompareOrPreview(entry.id)}
                          >
                            {kind === 'draft' ? <GitCompareArrows className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            {kind === 'draft' ? 'Compare' : 'Preview'}
                          </Button>
                        )}
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10">
                            <Check className="w-3 h-3" /> Active {noun}
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            variant="primary"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={() => {
                              onOpen(entry.id);
                              onClose();
                            }}
                          >
                            <FolderOpen className="w-3 h-3" />
                            Open {noun}
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
