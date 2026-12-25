import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileText,
  HardDrive,
  Loader2,
  Music,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  MediaEntityKind,
  CineCoreMediaRecord,
  checkCloudBridge,
  deleteProjectMedia,
  listProjectMedia,
  uploadProjectMedia,
} from '../../services/supabaseStorageService';
import { useAuthStore } from '../../store/useAuthStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { Badge, Button, Card, PageHeader, Select } from '../common/ui';

export function MediaLibraryView() {
  const project = useActiveProject();
  const user = useAuthStore((s) => s.user);
  const { showToast, syncActiveProjectToCloud } = useCineCoreStore();

  const currentKey = user && project.id ? `${user.uid}:${project.id}` : '';
  const [items, setItems] = useState<CineCoreMediaRecord[]>([]);
  const [loadedKey, setLoadedKey] = useState<string>('');
  const [manualLoading, setManualLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [uploadKind, setUploadKind] = useState<MediaEntityKind>('other');
  const [search, setSearch] = useState('');
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(null);
  const [bridgeState, setBridgeState] = useState<{ uid: string; ok: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const activeKeyRef = useRef(currentKey);

  useEffect(() => {
    activeKeyRef.current = currentKey;
  }, [currentKey]);

  const bridgeOk = user && bridgeState?.uid === user.uid ? bridgeState.ok : null;
  const visibleItems = useMemo(
    () => (loadedKey === currentKey ? items : []),
    [loadedKey, currentKey, items]
  );
  const loading = manualLoading || (Boolean(currentKey) && loadedKey !== currentKey);
  const errorMsg = errorState?.key === currentKey ? errorState.message : null;

  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    let cancelled = false;
    checkCloudBridge(uid)
      .then((res) => {
        if (!cancelled) setBridgeState({ uid, ok: Boolean(res?.ok && res?.uid === uid) });
      })
      .catch(() => {
        if (!cancelled) setBridgeState({ uid, ok: false });
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user || !project.id) return;
    const reqKey = `${user.uid}:${project.id}`;
    const uid = user.uid;
    const projId = project.id;
    let cancelled = false;

    listProjectMedia({ projectId: projId, ownerId: uid })
      .then((list) => {
        if (cancelled) return;
        setItems(list);
        setLoadedKey(reqKey);
        setErrorState(null);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setItems([]);
        setLoadedKey(reqKey);
        setErrorState({ key: reqKey, message: err?.message || 'Unable to query Supabase Storage.' });
      });

    return () => {
      cancelled = true;
    };
  }, [user, project.id]);

  const refresh = useCallback(async () => {
    if (!user || !project.id) return;
    const reqKey = `${user.uid}:${project.id}`;
    setManualLoading(true);
    setErrorState(null);
    try {
      const list = await listProjectMedia({ projectId: project.id, ownerId: user.uid });
      if (activeKeyRef.current !== reqKey) return;
      setItems(list);
      setLoadedKey(reqKey);
    } catch (err: any) {
      if (activeKeyRef.current !== reqKey) return;
      setErrorState({ key: reqKey, message: err?.message || 'Unable to query Supabase Storage.' });
    } finally {
      if (activeKeyRef.current === reqKey) {
        setManualLoading(false);
      }
    }
  }, [user, project.id]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !user) return;
    const reqKey = `${user.uid}:${project.id}`;
    const uid = user.uid;
    const projId = project.id;
    setUploading(true);
    setErrorState(null);
    try {
      await syncActiveProjectToCloud({ silent: true, projectId: projId, expectedUid: uid });
      let uploadedCount = 0;
      for (const file of files) {
        if (activeKeyRef.current !== reqKey) break;
        const rec = await uploadProjectMedia({
          ownerId: uid,
          projectId: projId,
          entityKind: uploadKind,
          entityId: projId,
          file,
        });
        if (activeKeyRef.current === reqKey) {
          setItems((prev) => [rec, ...prev]);
          setLoadedKey(reqKey);
          uploadedCount++;
        }
      }
      if (uploadedCount > 0 && activeKeyRef.current === reqKey) {
        showToast(`Uploaded ${uploadedCount} file(s) to Supabase Storage`, 'success');
      }
    } catch (err: any) {
      if (activeKeyRef.current === reqKey) {
        setErrorState({
          key: reqKey,
          message: err?.message || 'Upload failed — check connection and cinecore-sync bridge.',
        });
      }
    } finally {
      if (activeKeyRef.current === reqKey) {
        setUploading(false);
      }
      e.target.value = '';
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return visibleItems.filter((r) => {
      if (kindFilter !== 'all' && r.entity_kind !== kindFilter) return false;
      if (!q) return true;
      return `${r.file_name} ${r.caption} ${r.entity_kind}`.toLowerCase().includes(q);
    });
  }, [visibleItems, kindFilter, search]);

  const totalMb = (visibleItems.reduce((s, r) => s + (r.size_bytes || 0), 0) / (1024 * 1024)).toFixed(2);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Plan · Supabase Storage Hub"
        title="Media Library"
        subtitle={`Central private asset vault backed by Supabase Storage bucket "cinecore-media" · ${visibleItems.length} files · ${totalMb} MB used.`}
        actions={
          <>
            <Select className="text-xs" value={uploadKind} onChange={(e) => setUploadKind(e.target.value as MediaEntityKind)}>
              {['storyboard', 'lookbook', 'character', 'location', 'prop', 'actor', 'script_pdf', 'audio', 'other'].map((k) => (
                <option key={k} value={k}>Tag: {k}</option>
              ))}
            </Select>
            <input ref={fileRef} type="file" multiple accept="image/*,application/pdf,audio/*,text/plain,.fountain" onChange={handleUpload} className="hidden" />
            <Button variant="primary" disabled={uploading} onClick={() => fileRef.current?.click()}>
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {uploading ? 'Uploading…' : 'Upload Files'}
            </Button>
            <Button variant="secondary" onClick={refresh} aria-label="Refresh media library">
              <RefreshCw className="w-4 h-4" />
            </Button>
          </>
        }
      />

      {/* Backend Integration Diagnostic Banner */}
      <Card className={`p-4 flex flex-wrap items-center justify-between gap-3 ${bridgeOk === false ? 'border-amber-500/40 bg-[var(--accent-amber-soft)]' : ''}`}>
        <div className="flex items-start gap-3 text-xs">
          {bridgeOk ? (
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-sage)] shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-[var(--accent-amber)] shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-semibold text-[var(--ink-primary)]">
              {bridgeOk
                ? 'Firebase Auth ↔ Supabase Free-Tier Bridge Active (JWT Verified)'
                : bridgeOk === null
                ? 'Checking Firebase Auth ↔ Supabase Edge Bridge…'
                : 'Cloud Bridge Check Failed'}
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
              {bridgeOk
                ? `Your Firebase UID (${user?.uid}) is cryptographically verified by the cinecore-sync Edge Function. All scripts and private cinecore-media uploads are isolated to your account on the 100% free plan.`
                : 'Sign in with Google and verify your connection to the cinecore-sync Edge Function.'}
            </div>
          </div>
        </div>
        <Badge tone={bridgeOk ? 'sage' : bridgeOk === null ? 'neutral' : 'amber'}>
          {bridgeOk ? 'Free-Tier Verified' : bridgeOk === null ? 'Checking' : 'Check Needed'}
        </Badge>
      </Card>

      {errorMsg && (
        <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-xs text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Search & Filter Bar */}
      <Card className="p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search filenames, captions, tags…"
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
        <Select className="text-xs" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
          <option value="all">All Asset Types</option>
          {['storyboard', 'lookbook', 'av_script', 'character', 'location', 'prop', 'actor', 'script_pdf', 'audio', 'other'].map((k) => (
            <option key={k} value={k}>{k.toUpperCase()}</option>
          ))}
        </Select>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-16 gap-2 text-xs text-[var(--ink-muted)]">
          <Loader2 className="w-5 h-5 animate-spin text-[var(--accent-primary)]" /> Loading media from Supabase…
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-14 text-center space-y-3 border-dashed">
          <HardDrive className="w-8 h-8 mx-auto text-[var(--ink-muted)]" />
          <h3 className="font-display text-2xl">Your Supabase Vault Is Ready</h3>
          <p className="text-xs text-[var(--ink-secondary)] max-w-md mx-auto">
            Upload storyboard sketches, location scouting photos, character portraits, actor headshots, or script PDFs — every asset appears here automatically.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filtered.map((rec) => {
            const isImg = rec.mime_type.startsWith('image/');
            const isAudio = rec.mime_type.startsWith('audio/');
            return (
              <Card key={rec.id} className="overflow-hidden apple-interactive-card flex flex-col">
                <a
                  href={rec.signedUrl || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="aspect-[4/3] bg-black/25 flex items-center justify-center overflow-hidden"
                >
                  {isImg && rec.signedUrl ? (
                    <img src={rec.signedUrl} alt={rec.file_name} className="w-full h-full object-cover" />
                  ) : isAudio ? (
                    <Music className="w-8 h-8 text-[var(--accent-teal)]" />
                  ) : (
                    <FileText className="w-8 h-8 text-[var(--accent-primary)]" />
                  )}
                </a>
                <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <Badge tone="violet">{rec.entity_kind}</Badge>
                    <div className="text-xs font-semibold truncate mt-1.5 text-[var(--ink-primary)]">{rec.file_name}</div>
                    <div className="text-[10px] font-mono-ui text-[var(--ink-muted)]">
                      {Math.round(rec.size_bytes / 1024)} KB
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                    <button
                      onClick={() => {
                        if (rec.signedUrl) {
                          navigator.clipboard.writeText(rec.signedUrl);
                          showToast('Copied signed URL (valid 1 hr)', 'success');
                        }
                      }}
                      className="text-[11px] font-medium text-[var(--accent-teal)] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Link
                    </button>
                    <button
                      aria-label={`Delete ${rec.file_name}`}
                      onClick={async () => {
                        if (!confirm(`Delete "${rec.file_name}"?`)) return;
                        try {
                          await deleteProjectMedia(rec);
                          if (activeKeyRef.current === currentKey) {
                            setItems((prev) => prev.filter((x) => x.id !== rec.id));
                          }
                          showToast('Deleted from Supabase', 'info');
                        } catch (err: any) {
                          if (activeKeyRef.current === currentKey) {
                            setErrorState({ key: currentKey, message: err?.message || 'Failed to delete file.' });
                          }
                        }
                      }}
                      className="text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
