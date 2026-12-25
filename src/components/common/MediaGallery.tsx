import React, { useEffect, useRef, useState } from 'react';
import { FileText, ImagePlus, Loader2, Music, Trash2, Upload } from 'lucide-react';
import {
  MediaEntityKind,
  CineCoreMediaRecord,
  deleteProjectMedia,
  listProjectMedia,
  uploadProjectMedia,
} from '../../services/supabaseStorageService';
import { useAuthStore } from '../../store/useAuthStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { Button } from './ui';

export function MediaGallery({
  entityKind,
  entityId,
  title = 'Cloud Media & Photos',
  accept = 'image/*,application/pdf,audio/*',
  compact = false,
}: {
  entityKind: MediaEntityKind;
  entityId: string;
  title?: string;
  accept?: string;
  compact?: boolean;
}) {
  const user = useAuthStore((s) => s.user);
  const project = useActiveProject();
  const { showToast, syncActiveProjectToCloud } = useCineCoreStore();
  const [items, setItems] = useState<CineCoreMediaRecord[]>([]);
  const [resolvedKey, setResolvedKey] = useState('');
  const [uploading, setUploading] = useState(false);
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const queryKey = user && project.id && entityId ? `${user.uid}:${project.id}:${entityKind}:${entityId}` : '';
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;
  const errorMsg = errorState && errorState.key === queryKey ? errorState.message : null;
  const visibleItems = loading ? [] : items;

  useEffect(() => {
    if (!queryKey || !user) return;
    let cancelled = false;
    listProjectMedia({
      projectId: project.id,
      entityKind,
      entityId,
    })
      .then((list) => {
        if (cancelled) return;
        setItems(list);
        setErrorState(null);
        setResolvedKey(queryKey);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setErrorState({
          key: queryKey,
          message: err?.message || 'Unable to load Supabase media (verify Third-Party Auth role claim).',
        });
        setResolvedKey(queryKey);
      });
    return () => {
      cancelled = true;
    };
  }, [queryKey, user, project.id, entityKind, entityId]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    setErrorState(null);
    try {
      // Ensure project row exists in Supabase Postgres before inserting media FK
      await syncActiveProjectToCloud({ silent: true });
      const record = await uploadProjectMedia({
        ownerId: user.uid,
        projectId: project.id,
        entityKind,
        entityId,
        file,
      });
      setItems((prev) => [record, ...prev]);
      setResolvedKey(queryKey);
      showToast(`Uploaded "${file.name}" to Supabase Storage`, 'success');
    } catch (err: any) {
      const msg = err?.message || 'Upload failed — check Supabase Third-Party Auth & Storage RLS.';
      setErrorState({ key: queryKey, message: msg });
      showToast(msg, 'warn');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (rec: CineCoreMediaRecord) => {
    if (!confirm(`Delete "${rec.file_name}" from Supabase Storage?`)) return;
    try {
      await deleteProjectMedia(rec);
      setItems((prev) => prev.filter((x) => x.id !== rec.id));
      showToast('Removed media from Supabase Storage', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Delete failed', 'warn');
    }
  };

  return (
    <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)] flex items-center gap-1.5">
          <ImagePlus className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
          {title} ({visibleItems.length})
        </span>
        <div>
          <input ref={inputRef} type="file" accept={accept} onChange={handleUpload} className="hidden" />
          <Button
            size="sm"
            variant="secondary"
            disabled={uploading || !user}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
            {uploading ? 'Uploading…' : 'Upload'}
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="text-[11px] text-amber-600 dark:text-amber-400 bg-[var(--accent-amber-soft)] rounded-lg px-2.5 py-1.5">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="text-[11px] text-[var(--ink-muted)] flex items-center gap-1.5 py-2">
          <Loader2 className="w-3 h-3 animate-spin" /> Loading from Supabase…
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="text-[11px] text-[var(--ink-muted)] italic py-1">
          No cloud files uploaded yet. Click Upload to store photos, storyboards, or PDFs privately in Supabase.
        </div>
      ) : (
        <div className={`grid gap-2.5 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
          {visibleItems.map((rec) => {
            const isImage = rec.mime_type.startsWith('image/');
            const isAudio = rec.mime_type.startsWith('audio/');
            return (
              <div
                key={rec.id}
                className="group relative rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
              >
                {isImage && rec.signedUrl ? (
                  <a href={rec.signedUrl} target="_blank" rel="noreferrer" className="block aspect-[4/3] bg-black/5">
                    <img src={rec.signedUrl} alt={rec.file_name} className="w-full h-full object-cover" />
                  </a>
                ) : (
                  <a
                    href={rec.signedUrl || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="aspect-[4/3] flex flex-col items-center justify-center p-2 text-center gap-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    {isAudio ? <Music className="w-5 h-5 text-[var(--accent-teal)]" /> : <FileText className="w-5 h-5 text-[var(--accent-primary)]" />}
                    <span className="text-[10px] font-medium truncate w-full">{rec.file_name}</span>
                  </a>
                )}
                <button
                  onClick={() => handleDelete(rec)}
                  className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/65 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  title="Delete from Supabase Storage"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
