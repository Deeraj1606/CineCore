import { NavPage, WorkspaceHubId } from '../types/cinecore';

const UI_STATE_PREFIX = 'cinecore_ui_state_v1:';
const LAST_HINT_KEY = 'cinecore_last_ui_hint_v1';

const VALID_PAGES = new Set<NavPage>([
  'projects',
  'workspace_hub',
  'desk',
  'writer',
  'screenplay',
  'av_scripts',
  'story',
  'flow',
  'links',
  'ai',
  'characters',
  'arcs',
  'nexus',
  'analytics',
  'breakdown',
  'reports',
  'sides',
  'props',
  'locations',
  'cast',
  'crew',
  'shots',
  'storyboards',
  'lookbooks',
  'contacts',
  'calendars',
  'media',
  'schedule',
  'budget',
  'vault',
  'settings',
  'access',
  'portfolio',
  'opportunities',
]);

const VALID_HUBS = new Set<WorkspaceHubId>(['write', 'chars', 'insights', 'produce', 'shoot']);

export interface PersistedUiState {
  activePage: NavPage;
  activeHubWorkspace: WorkspaceHubId;
  activeProjectId: string | null;
  selectedSceneId: string | null;
  selectedCharacterId: string | null;
  selectedDocId: string | null;
  inspectorOpen: boolean;
  filmstripOpen: boolean;
  focusMode: boolean;
  scrollPositions?: Record<string, number>;
}

export interface BootUiHint {
  activePage: NavPage;
  activeHubWorkspace: WorkspaceHubId;
  inspectorOpen: boolean;
  filmstripOpen: boolean;
  focusMode: boolean;
}

export function isValidPage(value: string | null | undefined): value is NavPage {
  return Boolean(value && VALID_PAGES.has(value as NavPage));
}

export function isValidHub(value: string | null | undefined): value is WorkspaceHubId {
  return Boolean(value && VALID_HUBS.has(value as WorkspaceHubId));
}

export function parseRouteHash(): { page?: NavPage; hub?: WorkspaceHubId } {
  if (typeof window === 'undefined') return {};
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return {};
  const [pathOnly] = raw.split('?');
  const [pagePart, subPart] = pathOnly.split('/');
  if (pagePart === 'join') {
    captureInviteCodeFromHash();
    return { page: 'projects' };
  }
  if (!isValidPage(pagePart)) return {};
  if (pagePart === 'workspace_hub' && isValidHub(subPart)) {
    return { page: pagePart, hub: subPart };
  }
  return { page: pagePart };
}

export function syncRouteHash(page: NavPage, hub: WorkspaceHubId): void {
  if (typeof window === 'undefined') return;
  const nextHash = page === 'workspace_hub' ? `#/workspace_hub/${hub}` : `#/${page}`;
  if (window.location.hash === nextHash) return;
  try {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${nextHash}`);
  } catch {
    // ignore restricted history environments
  }
}

export function saveLastUiHint(hint: BootUiHint): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LAST_HINT_KEY, JSON.stringify(hint));
  } catch {
    // ignore quota errors
  }
}

export function loadLastUiHint(): BootUiHint | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LAST_HINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BootUiHint>;
    if (!isValidPage(parsed.activePage)) return null;
    return {
      activePage: parsed.activePage,
      activeHubWorkspace: isValidHub(parsed.activeHubWorkspace) ? parsed.activeHubWorkspace : 'write',
      inspectorOpen: typeof parsed.inspectorOpen === 'boolean' ? parsed.inspectorOpen : true,
      filmstripOpen: typeof parsed.filmstripOpen === 'boolean' ? parsed.filmstripOpen : true,
      focusMode: typeof parsed.focusMode === 'boolean' ? parsed.focusMode : false,
    };
  } catch {
    return null;
  }
}

export function clearLastUiHint(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(LAST_HINT_KEY);
  } catch {
    // ignore
  }
}

export function loadUiState(uid: string): PersistedUiState | null {
  if (!uid || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${UI_STATE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedUiState>;
    if (!isValidPage(parsed.activePage)) return null;
    return {
      activePage: parsed.activePage,
      activeHubWorkspace: isValidHub(parsed.activeHubWorkspace) ? parsed.activeHubWorkspace : 'write',
      activeProjectId: typeof parsed.activeProjectId === 'string' ? parsed.activeProjectId : null,
      selectedSceneId: typeof parsed.selectedSceneId === 'string' ? parsed.selectedSceneId : null,
      selectedCharacterId: typeof parsed.selectedCharacterId === 'string' ? parsed.selectedCharacterId : null,
      selectedDocId: typeof parsed.selectedDocId === 'string' ? parsed.selectedDocId : null,
      inspectorOpen: typeof parsed.inspectorOpen === 'boolean' ? parsed.inspectorOpen : true,
      filmstripOpen: typeof parsed.filmstripOpen === 'boolean' ? parsed.filmstripOpen : true,
      focusMode: typeof parsed.focusMode === 'boolean' ? parsed.focusMode : false,
      scrollPositions:
        parsed.scrollPositions && typeof parsed.scrollPositions === 'object'
          ? parsed.scrollPositions
          : {},
    };
  } catch {
    return null;
  }
}

export function saveUiState(uid: string, state: Omit<PersistedUiState, 'scrollPositions'>): void {
  if (!uid || typeof localStorage === 'undefined') return;
  try {
    const existing = loadUiState(uid);
    const merged: PersistedUiState = {
      ...state,
      scrollPositions: existing?.scrollPositions || {},
    };
    localStorage.setItem(`${UI_STATE_PREFIX}${uid}`, JSON.stringify(merged));
  } catch {
    // ignore quota errors
  }
  saveLastUiHint({
    activePage: state.activePage,
    activeHubWorkspace: state.activeHubWorkspace,
    inspectorOpen: state.inspectorOpen,
    filmstripOpen: state.filmstripOpen,
    focusMode: state.focusMode,
  });
}

const scrollCache = new Map<string, number>();
let scrollFlushTimer: ReturnType<typeof setTimeout> | null = null;
let pendingScrollUid: string | null = null;

function flushScrollPositions(): void {
  scrollFlushTimer = null;
  const uid = pendingScrollUid;
  if (!uid || typeof localStorage === 'undefined') return;
  try {
    const existing = loadUiState(uid);
    if (!existing) return;
    const nextPositions: Record<string, number> = { ...(existing.scrollPositions || {}) };
    scrollCache.forEach((val, key) => {
      if (val <= 0) delete nextPositions[key];
      else nextPositions[key] = Math.round(val);
    });
    // Cap stored keys to prevent unbounded growth
    const entries = Object.entries(nextPositions);
    const trimmed =
      entries.length > 60 ? Object.fromEntries(entries.slice(entries.length - 60)) : nextPositions;
    localStorage.setItem(
      `${UI_STATE_PREFIX}${uid}`,
      JSON.stringify({ ...existing, scrollPositions: trimmed })
    );
  } catch {
    // ignore quota errors
  }
}

export function recordScrollPosition(uid: string, scrollKey: string, scrollTop: number): void {
  if (!uid || !scrollKey) return;
  pendingScrollUid = uid;
  scrollCache.set(scrollKey, Math.max(0, scrollTop));
  if (scrollFlushTimer) clearTimeout(scrollFlushTimer);
  scrollFlushTimer = setTimeout(flushScrollPositions, 140);
}

export function getSavedScrollPosition(uid: string, scrollKey: string): number {
  if (!uid || !scrollKey) return 0;
  if (scrollCache.has(scrollKey)) return scrollCache.get(scrollKey) || 0;
  const saved = loadUiState(uid)?.scrollPositions?.[scrollKey];
  return typeof saved === 'number' && Number.isFinite(saved) && saved > 0 ? saved : 0;
}

export function clearScrollCache(): void {
  scrollCache.clear();
  if (scrollFlushTimer) {
    clearTimeout(scrollFlushTimer);
    scrollFlushTimer = null;
  }
  pendingScrollUid = null;
}

const PENDING_INVITE_KEY = 'cinecore_pending_invite_code_v1';

/** Captures `#/join?code=CC-XXXX-XXXX` or `?join=CC-XXXX-XXXX` across auth/onboarding redirects. */
export function captureInviteCodeFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    let rawCode = '';
    const hash = window.location.hash || '';
    const qIdx = hash.indexOf('?');
    if (hash.startsWith('#/join') && qIdx >= 0) {
      rawCode = new URLSearchParams(hash.slice(qIdx + 1)).get('code') || '';
    }
    if (!rawCode && window.location.search) {
      rawCode = new URLSearchParams(window.location.search).get('join') || '';
    }
    const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32);
    if (clean.length >= 6) {
      sessionStorage.setItem(PENDING_INVITE_KEY, clean);
      return clean;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function peekPendingInviteCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(PENDING_INVITE_KEY);
  } catch {
    return null;
  }
}

export function consumePendingInviteCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const code = sessionStorage.getItem(PENDING_INVITE_KEY);
    if (code) sessionStorage.removeItem(PENDING_INVITE_KEY);
    return code;
  } catch {
    return null;
  }
}
