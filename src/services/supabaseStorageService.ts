import { CINECORE_MEDIA_BUCKET, callCineCoreSync, supabaseStorage } from '../lib/supabase';
import { CineCoreProject, ScriptRevisionSnapshot } from '../types/cinecore';
import { getSceneEighths, getSceneWordCount } from '../utils/screenplay';

export const MAX_MEDIA_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB (matches cinecore-sync limit)

export type MediaEntityKind =
  | 'storyboard'
  | 'lookbook'
  | 'av_script'
  | 'character'
  | 'location'
  | 'prop'
  | 'actor'
  | 'scene'
  | 'script_pdf'
  | 'audio'
  | 'other';

export interface CineCoreMediaRecord {
  id: string;
  owner_id: string;
  project_id: string;
  entity_kind: MediaEntityKind;
  entity_id: string;
  bucket: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  caption: string;
  created_at: string;
  signedUrl?: string;
}

/** Verify the live Firebase JWT ↔ Supabase Edge Function bridge */
export async function checkCloudBridge(expectedUid?: string): Promise<{ ok: boolean; uid: string; firebaseProjectId: string; mode: string }> {
  return callCineCoreSync('whoami', {}, { expectedUid });
}

/** Upsert a full CineCore project (owner_id is derived server-side from verified Firebase JWT `sub`) */
export async function upsertCloudProject(ownerId: string, project: CineCoreProject): Promise<void> {
  const wordCount = project.scenes.reduce((sum, sc) => sum + getSceneWordCount(sc), 0);
  const eighths = project.scenes.reduce((sum, sc) => sum + getSceneEighths(sc), 0);
  const estimatedPages = Math.round((eighths / 8) * 10) / 10;

  // Strip server-managed access metadata before sending project JSON back to Postgres
  const { _accessRole: _r, _accessPerms: _p, _isOwner: _o, ...cleanProject } = project;

  await callCineCoreSync(
    'upsert_project',
    {
      project: cleanProject,
      sceneCount: project.scenes.length,
      wordCount,
      estimatedPages,
    },
    { expectedUid: ownerId || undefined }
  );
}

/** Fetch all CineCore projects owned by the signed-in Firebase user */
export async function fetchCloudProjects(ownerId: string): Promise<CineCoreProject[]> {
  const res = await callCineCoreSync<{ projects: CineCoreProject[] }>(
    'list_projects',
    {},
    { expectedUid: ownerId || undefined }
  );
  return (res.projects || []).filter(Boolean);
}

/** Delete a project (cleans up Storage objects and cascades metadata/snapshots in Postgres) */
export async function deleteCloudProject(projectId: string, ownerId?: string): Promise<void> {
  await callCineCoreSync('delete_project', { projectId }, { expectedUid: ownerId || undefined });
}

/** Save a screenplay revision snapshot row in Supabase Postgres */
export async function saveCloudSnapshot(
  ownerId: string,
  projectId: string,
  snap: ScriptRevisionSnapshot
): Promise<void> {
  await callCineCoreSync(
    'save_snapshot',
    { projectId, snapshot: snap },
    { expectedUid: ownerId || undefined }
  );
}

/**
 * Upload photo, storyboard frame, audio memo, or script PDF into private Supabase Storage:
 * 1. Request one-time signed upload URL from `cinecore-sync` (verifies Firebase JWT & project ownership)
 * 2. Upload file bytes directly to Supabase Storage using the signed token (no Blaze/Functions needed)
 * 3. Register metadata in `cinecore_media` and receive a signed download URL
 * 4. If step 3 fails after upload succeeded, request best-effort orphan cleanup in Storage
 */
export async function uploadProjectMedia(params: {
  ownerId: string;
  projectId: string;
  entityKind: MediaEntityKind;
  entityId: string;
  file: File;
  caption?: string;
}): Promise<CineCoreMediaRecord> {
  if (!supabaseStorage) {
    throw new Error('Supabase Storage client is not configured.');
  }
  const { ownerId, projectId, entityKind, entityId, file, caption = '' } = params;
  if (file.size > MAX_MEDIA_UPLOAD_BYTES) {
    throw new Error(`"${file.name}" exceeds the 25 MB upload limit.`);
  }
  const mimeType = (file.type || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  if (mimeType === 'image/svg+xml') {
    throw new Error('SVG uploads are blocked for security. Please upload PNG, JPEG, or WebP.');
  }

  const ticket = await callCineCoreSync<{ storagePath: string; token: string; bucket: string }>(
    'create_upload_url',
    {
      projectId,
      entityKind,
      entityId,
      fileName: file.name,
      mimeType,
      sizeBytes: file.size,
    },
    { expectedUid: ownerId || undefined }
  );

  let uploaded = false;
  try {
    const { error: uploadError } = await supabaseStorage.storage
      .from(ticket.bucket || CINECORE_MEDIA_BUCKET)
      .uploadToSignedUrl(ticket.storagePath, ticket.token, file, {
        contentType: mimeType || 'application/octet-stream',
        upsert: false,
      });
    if (uploadError) throw uploadError;
    uploaded = true;

    const reg = await callCineCoreSync<{ record: CineCoreMediaRecord }>(
      'register_media',
      {
        projectId,
        entityKind,
        entityId,
        storagePath: ticket.storagePath,
        fileName: file.name,
        mimeType,
        sizeBytes: file.size,
        caption,
      },
      { expectedUid: ownerId || undefined }
    );
    return reg.record;
  } catch (err) {
    if (uploaded) {
      // Best-effort rollback so failed metadata inserts don't leave orphaned files eating free-tier Storage
      await callCineCoreSync(
        'delete_orphan_upload',
        {
          projectId,
          entityKind,
          entityId,
          storagePath: ticket.storagePath,
        },
        { expectedUid: ownerId || undefined }
      ).catch(() => {});
    }
    throw err;
  }
}

/** List media files for a project (optionally filtered by entity kind & ID) with signed URLs */
export async function listProjectMedia(params: {
  projectId: string;
  entityKind?: MediaEntityKind;
  entityId?: string;
  ownerId?: string;
}): Promise<CineCoreMediaRecord[]> {
  const res = await callCineCoreSync<{ items: CineCoreMediaRecord[] }>(
    'list_media',
    {
      projectId: params.projectId,
      entityKind: params.entityKind,
      entityId: params.entityId,
    },
    { expectedUid: params.ownerId || undefined }
  );
  return res.items || [];
}

/** Update caption on a media record */
export async function updateMediaCaption(id: string, caption: string, ownerId?: string): Promise<void> {
  await callCineCoreSync('update_media_caption', { id, caption }, { expectedUid: ownerId || undefined });
}

/** Delete both the Storage object and metadata record */
export async function deleteProjectMedia(record: CineCoreMediaRecord): Promise<void> {
  await callCineCoreSync('delete_media', { id: record.id }, { expectedUid: record.owner_id || undefined });
}

export interface DocLinkRecord {
  docId: string;
  title: string;
  category: string;
  googleDocId?: string | null;
  googleDocUrl?: string | null;
  googleDriveFolderId?: string | null;
  syncStatus: 'synced' | 'pending' | 'error' | 'local_only';
  wordCount: number;
  lastSyncedAt?: string | null;
}

/** Sync relational Firebase UID <-> Supabase Project <-> Google Doc ID index into cinecore_doc_links */
export async function upsertCloudDocLinks(
  projectId: string,
  links: DocLinkRecord[],
  expectedUid?: string
): Promise<void> {
  await callCineCoreSync('upsert_doc_links', { projectId, links }, { expectedUid });
}

/** List all Google Docs links indexed for the signed-in Firebase user (optionally by project) */
export async function fetchCloudDocLinks(
  projectId?: string,
  expectedUid?: string
): Promise<Array<Record<string, unknown>>> {
  const res = await callCineCoreSync<{ links: Array<Record<string, unknown>> }>(
    'list_doc_links',
    projectId ? { projectId } : {},
    { expectedUid }
  );
  return res.links || [];
}

/** Delete a document's relational link row from Supabase cinecore_doc_links */
export async function deleteCloudDocLink(
  projectId: string,
  docId: string,
  expectedUid?: string
): Promise<void> {
  await callCineCoreSync('delete_doc_link', { projectId, docId }, { expectedUid });
}

/** Per-scene delta upsert (avoids re-uploading the whole project JSON on single-scene edits). */
export async function upsertSceneDelta(
  projectId: string,
  sceneId: string,
  sortOrder: number,
  data: Record<string, unknown>,
  updatedAt: string,
  expectedUid?: string
): Promise<void> {
  await callCineCoreSync(
    'upsert_scene_delta',
    { projectId, sceneId, sortOrder, data, updatedAt },
    { expectedUid }
  );
}

/** Delete a single scene delta row. */
export async function deleteSceneDelta(
  projectId: string,
  sceneId: string,
  expectedUid?: string
): Promise<void> {
  await callCineCoreSync('delete_scene_delta', { projectId, sceneId }, { expectedUid });
}

/** Per-document delta upsert. */
export async function upsertDocDelta(
  projectId: string,
  docId: string,
  data: Record<string, unknown>,
  updatedAt: string,
  expectedUid?: string
): Promise<void> {
  await callCineCoreSync(
    'upsert_doc_delta',
    { projectId, docId, data, updatedAt },
    { expectedUid }
  );
}

/** Read stored Google Drive changes cursor token for a project. */
export async function getDriveCursor(
  projectId: string,
  expectedUid?: string
): Promise<string | null> {
  const res = await callCineCoreSync<{ pageToken: string | null }>(
    'get_drive_cursor',
    { projectId },
    { expectedUid }
  );
  return res.pageToken || null;
}

/** Persist updated Google Drive changes cursor token for a project. */
export async function setDriveCursor(
  projectId: string,
  pageToken: string,
  expectedUid?: string
): Promise<void> {
  await callCineCoreSync('set_drive_cursor', { projectId, pageToken }, { expectedUid });
}

/** Permanently wipe all cloud projects, snapshots, doc links, and media owned by the signed-in user. */
export async function deleteAllAccountData(expectedUid?: string): Promise<{ deletedMedia: number }> {
  return callCineCoreSync<{ deletedMedia: number }>(
    'delete_account',
    { confirm: 'DELETE_MY_DATA' },
    { expectedUid }
  );
}
