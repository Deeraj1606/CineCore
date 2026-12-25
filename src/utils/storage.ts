import { CineCoreProject, PaletteId } from '../types/cinecore';

const DB_NAME = 'cinecore_studio_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const LEGACY_WORKSPACE_KEY = 'cinecore_projects_v1';
const LEGACY_LS_FALLBACK_KEY = 'cinecore_projects_fallback_v1';
const PREFS_KEY = 'cinecore_ui_prefs_v1';

export interface PersistedWorkspace {
  projects: CineCoreProject[];
  activeProjectId: string;
  theme: 'daylight' | 'darkroom';
  palette?: PaletteId;
  savedAt: string;
}

export interface PersistedPrefs {
  theme: 'daylight' | 'darkroom';
  palette: PaletteId;
}

function keyForUid(uid: string): string {
  return `cinecore_projects_v1:${uid}`;
}

function lsKeyForUid(uid: string): string {
  return `cinecore_projects_fallback_v1:${uid}`;
}

// Shared singleton connection eliminates repeated IndexedDB open/close overhead during typing
let dbSingletonPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbSingletonPromise) return dbSingletonPromise;
  dbSingletonPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      dbSingletonPromise = null;
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => { dbSingletonPromise = null; };
      db.onversionchange = () => {
        db.close();
        dbSingletonPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbSingletonPromise = null;
      reject(req.error || new Error('IndexedDB open error'));
    };
  });
  return dbSingletonPromise;
}

export function saveThemePreferences(prefs: PersistedPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function loadThemePreferences(): PersistedPrefs | null {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedPrefs>;
    if (parsed.theme === 'daylight' || parsed.theme === 'darkroom') {
      return { theme: parsed.theme, palette: parsed.palette || 'sunset' };
    }
  } catch {
    // ignore corrupt prefs
  }
  return null;
}

export async function saveWorkspace(data: PersistedWorkspace, uid: string): Promise<void> {
  if (!uid) return;
  saveThemePreferences({ theme: data.theme, palette: data.palette || 'sunset' });
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, keyForUid(uid));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
    // Clear any older localStorage fallback once IndexedDB succeeds
    try {
      localStorage.removeItem(lsKeyForUid(uid));
    } catch {
      // ignore localStorage cleanup errors
    }
  } catch {
    try {
      localStorage.setItem(lsKeyForUid(uid), JSON.stringify(data));
    } catch {
      // ignore storage quota errors gracefully
    }
  }
}

export async function loadWorkspace(uid: string): Promise<PersistedWorkspace | null> {
  if (!uid) return null;
  try {
    const db = await openDB();
    const res = await new Promise<PersistedWorkspace | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(keyForUid(uid));
      req.onsuccess = () => resolve(req.result as PersistedWorkspace | undefined);
      req.onerror = () => reject(req.error);
    });
    if (res && Array.isArray(res.projects) && res.projects.length > 0) {
      return res;
    }
  } catch {
    // try localStorage fallback
  }
  try {
    const raw = localStorage.getItem(lsKeyForUid(uid));
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedWorkspace;
      if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt fallback
  }
  return null;
}

/**
 * One-time migration for pre-isolation unscoped local workspace data.
 * Deletes the legacy key immediately so no subsequent account on this browser can inherit it.
 */
export async function consumeLegacyWorkspace(): Promise<PersistedWorkspace | null> {
  let found: PersistedWorkspace | null = null;
  try {
    const db = await openDB();
    const res = await new Promise<PersistedWorkspace | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(LEGACY_WORKSPACE_KEY);
      req.onsuccess = () => {
        const val = req.result as PersistedWorkspace | undefined;
        if (val !== undefined) store.delete(LEGACY_WORKSPACE_KEY);
        resolve(val);
      };
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
    if (res && Array.isArray(res.projects) && res.projects.length > 0) {
      found = res;
    }
  } catch {
    // fall through to localStorage
  }
  try {
    const raw = localStorage.getItem(LEGACY_LS_FALLBACK_KEY);
    if (raw) {
      localStorage.removeItem(LEGACY_LS_FALLBACK_KEY);
      if (!found) {
        const parsed = JSON.parse(raw) as PersistedWorkspace;
        if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
          found = parsed;
        }
      }
    }
  } catch {
    // ignore corrupt fallback
  }
  return found;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]): void {
  const esc = (v: string | number | boolean | null | undefined): string => {
    const s = v == null ? '' : String(v);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
  downloadTextFile(filename, csv, 'text/csv;charset=utf-8');
}
