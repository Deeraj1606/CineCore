import { GoogleAuthProvider, reauthenticateWithPopup, signInWithPopup } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { buildExportHtmlDoc, sanitizeDocHtml } from '../utils/docSanitize';

/**
 * Short-lived OAuth access token for Google Drive / Docs kept strictly in memory.
 * Never persisted to localStorage or IndexedDB.
 */
let cachedDriveToken: string | null = null;
let cachedDriveTokenExpiry = 0;

/** Prevents duplicate folder creation races when several docs sync simultaneously */
const folderPromiseCache = new Map<string, Promise<{ id: string; url: string }>>();

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GOOGLE_DOC_ID_RE = /^[a-zA-Z0-9_-]{20,120}$/;
const DRIVE_TIMEOUT_MS = 15_000;

/** Bounded fetch helper so stalled Drive requests never hang the editor. */
async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const ctrl = new AbortController();
  const timer = globalThis.setTimeout(() => ctrl.abort(), DRIVE_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('Google Drive request timed out — please check your connection.');
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export function setGoogleDriveAccessToken(token: string | null, ttlMinutes = 50): void {
  if (!token) {
    cachedDriveToken = null;
    cachedDriveTokenExpiry = 0;
    folderPromiseCache.clear();
    return;
  }
  cachedDriveToken = token;
  cachedDriveTokenExpiry = Date.now() + ttlMinutes * 60 * 1000;
}

export function hasGoogleDocsToken(): boolean {
  return Boolean(cachedDriveToken && Date.now() < cachedDriveTokenExpiry);
}

export function disconnectGoogleDocs(): void {
  cachedDriveToken = null;
  cachedDriveTokenExpiry = 0;
  folderPromiseCache.clear();
}

export function buildGoogleDriveFolderUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
}

/** Extract a Google Docs file ID from either a full docs.google.com URL or a raw ID */
export function parseGoogleDocId(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{20,120})/);
  if (urlMatch) return urlMatch[1];
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{20,120})/);
  if (driveMatch) return driveMatch[1];
  if (GOOGLE_DOC_ID_RE.test(trimmed)) return trimmed;
  return null;
}

export function buildGoogleDocEditUrl(docId: string): string {
  return `https://docs.google.com/document/d/${encodeURIComponent(docId)}/edit`;
}

/**
 * Full native Google Docs embed URL (retains Google Docs' own formatting toolbar,
 * zoom, font size, colors, lists, comments, and page setup).
 */
export function buildGoogleDocEmbedUrl(docId: string, editable = true): string {
  const id = encodeURIComponent(docId);
  return editable
    ? `https://docs.google.com/document/d/${id}/edit?embedded=true`
    : `https://docs.google.com/document/d/${id}/preview`;
}

export async function connectGoogleDocs(): Promise<string> {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  if (cachedDriveToken && Date.now() < cachedDriveTokenExpiry) {
    return cachedDriveToken;
  }

  const provider = new GoogleAuthProvider();
  provider.addScope(DRIVE_SCOPE);
  provider.setCustomParameters({ prompt: 'consent' });

  const cred = auth.currentUser
    ? await reauthenticateWithPopup(auth.currentUser, provider)
    : await signInWithPopup(auth, provider);

  const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
  const accessToken = oauthCred?.accessToken;
  if (!accessToken) {
    throw new Error('Google did not return a Drive access token. Please allow Drive access in the popup.');
  }
  setGoogleDriveAccessToken(accessToken);
  return accessToken;
}

async function ensureToken(): Promise<string> {
  if (cachedDriveToken && Date.now() < cachedDriveTokenExpiry) return cachedDriveToken;
  return connectGoogleDocs();
}

function handleGoogleApiError(status: number, rawText: string): Error {
  if (status === 401) {
    disconnectGoogleDocs();
    return new Error('Google Drive session expired. Please reconnect Google Drive.');
  }
  if (status === 403 && /accessNotConfigured|has not been used|API has not been used/i.test(rawText)) {
    return new Error(
      'Google Drive API is not enabled on your Firebase/GCP project. Enable it in Google Cloud Console → APIs & Services → Google Drive API.'
    );
  }
  try {
    const parsed = JSON.parse(rawText) as { error?: { message?: string } };
    if (parsed?.error?.message) return new Error(parsed.error.message);
  } catch {
    // ignore JSON parse failure
  }
  return new Error(`Google Drive request failed (HTTP ${status}).`);
}

async function findOrCreateFolder(name: string, parentId?: string): Promise<{ id: string; url: string }> {
  const token = await ensureToken();
  const cleanName = (name || 'Untitled').trim().slice(0, 120);
  const safeQueryName = cleanName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const parentClause = parentId ? ` and '${parentId.replace(/'/g, "\\'")}' in parents` : ` and 'root' in parents`;
  const q = encodeURIComponent(
    `name = '${safeQueryName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentClause}`
  );
  const findRes = await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=5`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!findRes.ok) throw handleGoogleApiError(findRes.status, await findRes.text());
  const found = (await findRes.json()) as { files?: Array<{ id: string; name: string }> };
  if (found.files && found.files.length > 0) {
    const id = found.files[0].id;
    return { id, url: buildGoogleDriveFolderUrl(id) };
  }

  const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: cleanName,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  if (!createRes.ok) throw handleGoogleApiError(createRes.status, await createRes.text());
  const created = (await createRes.json()) as { id: string };
  return { id: created.id, url: buildGoogleDriveFolderUrl(created.id) };
}

/**
 * Ensures "CineCore Studio / <Project Title>" exists in Google Drive (race-safe)
 * and returns the project folder ID + URL.
 */
export async function ensureProjectDriveFolder(
  projectTitle: string,
  existingFolderId?: string
): Promise<{ id: string; url: string }> {
  const key = `${existingFolderId || ''}:${(projectTitle || '').trim().toUpperCase()}`;
  const inFlight = folderPromiseCache.get(key);
  if (inFlight) return inFlight;

  const job = (async () => {
    const token = await ensureToken();
    if (existingFolderId) {
      const checkRes = await driveFetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existingFolderId)}?fields=id,trashed`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (checkRes.ok) {
        const info = (await checkRes.json()) as { id?: string; trashed?: boolean };
        if (info.id && !info.trashed) {
          return { id: info.id, url: buildGoogleDriveFolderUrl(info.id) };
        }
      }
    }
    const root = await findOrCreateFolder('CineCore Studio');
    return findOrCreateFolder(projectTitle || 'Untitled Project', root.id);
  })();

  folderPromiseCache.set(key, job);
  try {
    return await job;
  } finally {
    // Allow future re-checks once resolved
    folderPromiseCache.delete(key);
  }
}

/** Explicitly moves a Drive file inside `folderId` if it ever ended up in Drive root or another folder */
export async function ensureFileInFolder(fileId: string, folderId: string): Promise<void> {
  const token = await ensureToken();
  const metaRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=parents`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!metaRes.ok) return;
  const meta = (await metaRes.json()) as { parents?: string[] };
  const parents = meta.parents || [];
  if (parents.includes(folderId) && parents.length === 1) return;

  const removeParents = parents.filter((p) => p !== folderId).join(',');
  const qs = new URLSearchParams({ addParents: folderId });
  if (removeParents) qs.set('removeParents', removeParents);

  await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${qs.toString()}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
  });
}

/** Creates a brand-new native Google Doc STRICTLY inside `folderId` ("CineCore Studio / <Project>") */
export async function createGoogleDocFromCineCore(params: {
  title: string;
  htmlContent: string;
  folderId: string;
}): Promise<{ id: string; url: string; modifiedTime?: string }> {
  const token = await ensureToken();
  const boundary = `cinecore_${Date.now().toString(36)}`;
  const metadata = {
    name: params.title || 'Untitled CineCore Document',
    mimeType: 'application/vnd.google-apps.document',
    parents: [params.folderId],
  };
  const htmlDoc = buildExportHtmlDoc(params.title || 'Untitled', params.htmlContent || '<p></p>', false);
  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    '',
    htmlDoc,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,modifiedTime,parents',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!res.ok) throw handleGoogleApiError(res.status, await res.text());
  const data = (await res.json()) as { id: string; webViewLink?: string; modifiedTime?: string; parents?: string[] };

  // Double-check Drive placed the converted Google Doc inside `folderId` (sometimes Drive drops parents on HTML conversion)
  if (!data.parents?.includes(params.folderId)) {
    await ensureFileInFolder(data.id, params.folderId).catch(() => {});
  }

  return {
    id: data.id,
    url: data.webViewLink || buildGoogleDocEditUrl(data.id),
    modifiedTime: data.modifiedTime,
  };
}

/** Reads lightweight Drive metadata to power safe automatic two-way sync */
export async function getGoogleDocMeta(docId: string): Promise<{
  id: string;
  name?: string;
  modifiedTime?: string;
  trashed?: boolean;
  parents?: string[];
} | null> {
  const token = await ensureToken();
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(docId)}?fields=id,name,modifiedTime,trashed,parents`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (res.status === 404) return null;
  if (!res.ok) throw handleGoogleApiError(res.status, await res.text());
  return (await res.json()) as { id: string; name?: string; modifiedTime?: string; trashed?: boolean; parents?: string[] };
}

/** Pulls a Google Doc's HTML back into CineCore (sanitized safely) */
export async function pullGoogleDocHtml(docId: string): Promise<{ html: string; title?: string; modifiedTime?: string }> {
  const token = await ensureToken();
  const [metaRes, exportRes] = await Promise.all([
    driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(docId)}?fields=id,name,modifiedTime`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(docId)}/export?mimeType=text%2Fhtml`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
  ]);

  if (!exportRes.ok) throw handleGoogleApiError(exportRes.status, await exportRes.text());
  const rawHtml = await exportRes.text();
  const meta = metaRes.ok ? ((await metaRes.json()) as { name?: string; modifiedTime?: string }) : {};

  const bodyMatch = rawHtml.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  const bodyHtml = bodyMatch ? bodyMatch[1] : rawHtml;
  return {
    html: sanitizeDocHtml(bodyHtml),
    title: meta.name,
    modifiedTime: meta.modifiedTime,
  };
}

/** Updates an existing Google Doc's content + name AND guarantees it sits inside `folderId` */
export async function pushCineCoreDocToGoogle(params: {
  docId: string;
  title: string;
  htmlContent: string;
  folderId?: string;
}): Promise<{ modifiedTime?: string }> {
  const token = await ensureToken();
  const htmlDoc = buildExportHtmlDoc(params.title || 'Untitled', params.htmlContent || '<p></p>', false);
  const res = await driveFetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(params.docId)}?uploadType=media&fields=modifiedTime`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'text/html; charset=UTF-8',
      },
      body: htmlDoc,
    }
  );
  if (!res.ok) throw handleGoogleApiError(res.status, await res.text());
  const data = (await res.json().catch(() => ({}))) as { modifiedTime?: string };

  // Keep doc title synced cleanly
  if (params.title) {
    await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(params.docId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: params.title.slice(0, 200) }),
    }).catch(() => {});
  }

  if (params.folderId) {
    await ensureFileInFolder(params.docId, params.folderId).catch(() => {});
  }
  return { modifiedTime: data.modifiedTime };
}

/** Moves a deleted CineCore document's Google Doc to Drive Trash (reversible, safe deletion propagation) */
export async function trashGoogleDoc(docId: string): Promise<void> {
  const token = await ensureToken();
  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(docId)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ trashed: true }),
  });
  if (res.status === 404) return;
  if (!res.ok) throw handleGoogleApiError(res.status, await res.text());
}

/** Fetches the current Google Drive changes cursor for lightweight incremental polling. */
export async function getDriveStartPageToken(): Promise<string> {
  const token = await ensureToken();
  const res = await driveFetch('https://www.googleapis.com/drive/v3/changes/startPageToken', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw handleGoogleApiError(res.status, await res.text());
  const data = (await res.json()) as { startPageToken?: string };
  if (!data.startPageToken) throw new Error('Missing Drive startPageToken.');
  return data.startPageToken;
}

export interface DriveChangeItem {
  fileId: string;
  removed: boolean;
  name?: string;
  modifiedTime?: string;
  trashed?: boolean;
}

/** Lists only Drive files created/changed/trashed since the stored cursor token. */
export async function listDriveChangesSinceCursor(pageToken: string): Promise<{
  changes: DriveChangeItem[];
  newStartPageToken: string;
}> {
  const token = await ensureToken();
  const url = `https://www.googleapis.com/drive/v3/changes?pageToken=${encodeURIComponent(pageToken)}&fields=newStartPageToken,nextPageToken,changes(fileId,removed,file(id,name,modifiedTime,trashed))&pageSize=50&includeRemoved=true`;
  const res = await driveFetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw handleGoogleApiError(res.status, await res.text());
  const data = (await res.json()) as {
    newStartPageToken?: string;
    nextPageToken?: string;
    changes?: Array<{
      fileId?: string;
      removed?: boolean;
      file?: { id?: string; name?: string; modifiedTime?: string; trashed?: boolean };
    }>;
  };
  const changes: DriveChangeItem[] = (data.changes || [])
    .filter((c) => Boolean(c.fileId))
    .map((c) => ({
      fileId: c.fileId!,
      removed: Boolean(c.removed),
      name: c.file?.name,
      modifiedTime: c.file?.modifiedTime,
      trashed: Boolean(c.file?.trashed),
    }));
  return {
    changes,
    newStartPageToken: data.newStartPageToken || data.nextPageToken || pageToken,
  };
}
