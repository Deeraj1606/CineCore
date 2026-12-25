import { create } from 'zustand';
import { CreateProjectOptions, createBlankProject } from '../data/seedProject';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  deleteCloudDocLink,
  deleteCloudProject,
  fetchCloudProjects,
  saveCloudSnapshot,
  upsertCloudDocLinks,
  upsertCloudProject,
} from '../services/supabaseStorageService';
import {
  createGoogleDocFromCineCore,
  ensureProjectDriveFolder,
  getGoogleDocMeta,
  hasGoogleDocsToken,
  pullGoogleDocHtml,
  pushCineCoreDocToGoogle,
  trashGoogleDoc,
} from '../services/googleDocsService';
import { htmlToPlainText, plainTextToHtml, sanitizeDocHtml } from '../utils/docSanitize';
import { useAccessStore } from './useAccessStore';
import { useAuthStore } from './useAuthStore';
import { RolePermissions, StudioRole } from '../types/access';
import {
  AVScript,
  Actor,
  BreakdownCategory,
  BudgetItem,
  CalendarEvent,
  CharacterProfile,
  ContinuityEntry,
  CrewMember,
  DynamicLink,
  EntityKind,
  EntityRef,
  LinkNodeRef,
  Lookbook,
  NavPage,
  CineCoreProject,
  PaletteId,
  ProductionLocation,
  ProductionTask,
  ProjectContact,
  PropAsset,
  RelationPreset,
  SavedFilterPreset,
  Scene,
  ScriptBlock,
  ScriptElementType,
  ShootDay,
  ShotItem,
  StoryBeat,
  StoryFlowStage,
  StoryMeta,
  ThemeMode,
  WebSeriesEpisode,
  WorkspaceHubId,
  WritingDocument,
} from '../types/cinecore';
import { makeId } from '../utils/id';
import { countWords, formatSlugline, getSceneEighths, getSceneWordCount, parseSlugline } from '../utils/screenplay';
import {
  PersistedWorkspace,
  consumeLegacyWorkspace,
  loadThemePreferences,
  loadWorkspace,
  saveThemePreferences,
  saveWorkspace,
} from '../utils/storage';
import {
  clearLastUiHint,
  clearScrollCache,
  loadLastUiHint,
  loadUiState,
  parseRouteHash,
  saveUiState,
  syncRouteHash,
} from '../utils/uiSession';
import {
  clearOutbox,
  enqueueProjectSync,
  getDueOutboxProjectIds,
  getNextBackoffDelay,
  removeFromOutbox,
} from '../utils/syncQueue';

const MAX_HISTORY = 40;

interface CineCoreState {
  hydrated: boolean;
  activeOwnerUid: string | null;
  theme: ThemeMode;
  palette: PaletteId;
  activePage: NavPage;
  activeHubWorkspace: WorkspaceHubId;
  openWorkspaceHub: (ws: WorkspaceHubId) => void;
  projects: CineCoreProject[];
  activeProjectId: string;
  selectedSceneId: string | null;
  selectedCharacterId: string | null;
  selectedDocId: string | null;
  inspectorOpen: boolean;
  filmstripOpen: boolean;
  focusMode: boolean;
  commandPaletteOpen: boolean;
  dictationOpen: boolean;
  activeBlockId: string | null;
  saveStatus: 'saved' | 'saving' | 'unsaved';
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  driveSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  syncActiveProjectToCloud: (opts?: { silent?: boolean; projectId?: string; expectedUid?: string }) => Promise<boolean>;
  syncAllDocsToGoogleDrive: () => Promise<void>;
  pullProjectsFromCloud: (opts?: { background?: boolean }) => Promise<void>;
  hydrateForUser: (uid: string) => Promise<void>;
  resetForSignOut: (opts?: { explicit?: boolean }) => void;
  historyPast: CineCoreProject[];
  historyFuture: CineCoreProject[];
  toast: { id: string; message: string; tone?: 'info' | 'success' | 'warn' } | null;

  // Hydration & UI
  hydrate: () => Promise<void>;
  setTheme: (theme: ThemeMode) => void;
  setPalette: (palette: PaletteId) => void;
  toggleTheme: () => void;
  setActivePage: (page: NavPage) => void;
  navigateToEntity: (kind: EntityKind, id?: string) => void;
  setSelectedSceneId: (id: string | null) => void;
  setSelectedCharacterId: (id: string | null) => void;
  setSelectedDocId: (id: string | null) => void;
  setActiveBlockId: (id: string | null) => void;
  toggleInspector: (open?: boolean) => void;
  toggleFilmstrip: (open?: boolean) => void;
  toggleFocusMode: (on?: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setDictationOpen: (open: boolean) => void;
  showToast: (message: string, tone?: 'info' | 'success' | 'warn') => void;
  clearToast: () => void;

  // Undo / Redo
  undo: () => void;
  redo: () => void;

  // Multi-Project
  switchProject: (id: string) => void;
  createProject: (title: string, mode?: 'blank' | 'demo') => void;
  createProjectWithOptions: (opts: CreateProjectOptions) => string;
  duplicateProject: (id: string) => void;
  deleteProject: (id: string) => void;
  importProjectJson: (proj: CineCoreProject) => void;
  updateMeta: (patch: Partial<StoryMeta>) => void;

  // Scenes & Blocks
  addScene: (opts?: Partial<Scene>) => string;
  updateScene: (sceneId: string, patch: Partial<Scene>, recordHistory?: boolean) => void;
  deleteScene: (sceneId: string) => void;
  reorderScenes: (fromIdx: number, toIdx: number) => void;
  renumberScenes: () => void;
  addBlock: (sceneId: string, type: ScriptElementType, text?: string, afterBlockId?: string, extra?: Partial<ScriptBlock>) => string;
  updateBlock: (sceneId: string, blockId: string, patch: Partial<ScriptBlock>, recordHistory?: boolean) => void;
  deleteBlock: (sceneId: string, blockId: string) => void;
  linkEntityToBlock: (sceneId: string, blockId: string, ref: EntityRef) => void;
  linkCharacterToScene: (sceneId: string, characterId: string, linked?: boolean) => void;
  linkPropToScene: (sceneId: string, propId: string, linked?: boolean) => void;
  addBreakdownTag: (sceneId: string, tag: { category: BreakdownCategory; label: string; entityId?: string; quantity?: number; note?: string; confirmed?: boolean }) => void;
  toggleBreakdownTagConfirmed: (sceneId: string, tagId: string) => void;
  removeBreakdownTag: (sceneId: string, tagId: string) => void;
  importScenesIntoProject: (scenes: Scene[], detectedChars: string[], replaceExisting: boolean) => void;

  // Characters & Arcs
  addCharacter: (partial?: Partial<CharacterProfile>) => string;
  updateCharacter: (id: string, patch: Partial<CharacterProfile>) => void;
  deleteCharacter: (id: string) => void;

  // Props & Assets
  addProp: (partial?: Partial<PropAsset>) => string;
  updateProp: (id: string, patch: Partial<PropAsset>) => void;
  deleteProp: (id: string) => void;
  addPropLog: (propId: string, entry: { action: PropAsset['checkLog'][number]['action']; by: string; note: string }) => void;

  // Locations
  addLocation: (partial?: Partial<ProductionLocation>) => string;
  updateLocation: (id: string, patch: Partial<ProductionLocation>) => void;
  deleteLocation: (id: string) => void;

  // Actors
  addActor: (partial?: Partial<Actor>) => string;
  updateActor: (id: string, patch: Partial<Actor>) => void;
  deleteActor: (id: string) => void;

  // Crew
  addCrew: (partial?: Partial<CrewMember>) => string;
  updateCrew: (id: string, patch: Partial<CrewMember>) => void;
  deleteCrew: (id: string) => void;

  // Shots
  addShot: (partial?: Partial<ShotItem>) => string;
  updateShot: (id: string, patch: Partial<ShotItem>) => void;
  deleteShot: (id: string) => void;

  // Schedule / Shoot Days
  addShootDay: (partial?: Partial<ShootDay>) => string;
  updateShootDay: (id: string, patch: Partial<ShootDay>) => void;
  deleteShootDay: (id: string) => void;
  assignSceneToShootDay: (sceneId: string, shootDayId: string | null, insertIndex?: number) => void;

  // Budget
  addBudgetItem: (partial?: Partial<BudgetItem>) => string;
  updateBudgetItem: (id: string, patch: Partial<BudgetItem>) => void;
  deleteBudgetItem: (id: string) => void;
  setBudgetRates: (contingency: number, tax: number) => void;

  // Story Beats & Documents
  addBeat: (partial?: Partial<StoryBeat>) => string;
  updateBeat: (id: string, patch: Partial<StoryBeat>) => void;
  deleteBeat: (id: string) => void;
  addDocument: (partial?: Partial<WritingDocument>) => string;
  updateDocument: (id: string, patch: Partial<WritingDocument>) => void;
  duplicateDocument: (id: string) => string | null;
  deleteDocument: (id: string) => void;
  saveDocumentVersion: (docId: string, label?: string, note?: string, color?: string) => string | null;
  openDocumentVersion: (docId: string, versionId: string) => void;
  restoreDocumentVersion: (docId: string, versionId: string) => void;
  updateDocumentVersionColor: (docId: string, versionId: string, color: string) => void;
  deleteDocumentVersion: (docId: string, versionId: string) => void;
  provisionGoogleDocForDocument: (docId: string) => Promise<void>;
  checkAndPullGoogleDoc: (docId: string) => Promise<void>;
  setActTitle: (act: 1 | 2 | 3 | 4 | 5, title: string) => void;

  // Story Flow (film narrative wave)
  ensureStoryFlow: () => void;
  addStoryFlowStage: (partial?: Partial<StoryFlowStage>) => string;
  updateStoryFlowStage: (stageId: string, patch: Partial<StoryFlowStage>) => void;
  deleteStoryFlowStage: (stageId: string) => void;
  moveStoryFlowStage: (stageId: string, direction: 'up' | 'down') => void;
  toggleSceneInStoryFlowStage: (stageId: string, sceneId: string) => void;
  createSceneFromStoryFlow: (stageId: string) => string | null;

  // Dynamic Links Board (custom color-coded relations across Acts, Scenes, Characters, Flow, etc.)
  addDynamicLink: (link: {
    from: LinkNodeRef;
    to: LinkNodeRef;
    preset: RelationPreset;
    label: string;
    color: string;
    style?: DynamicLink['style'];
    thickness?: number;
    directed?: boolean;
    bidirectional?: boolean;
    note?: string;
  }) => string;
  updateDynamicLink: (linkId: string, patch: Partial<DynamicLink>) => void;
  deleteDynamicLink: (linkId: string) => void;
  setDynamicLinkPosition: (nodeKey: string, pos: { x: number; y: number }) => void;
  setDynamicLinkPositionsBatch: (positions: Record<string, { x: number; y: number }>) => void;
  autoMapDynamicLinks: () => number;

  // Tasks, Continuity, Snapshots, Saved Filters
  addTask: (partial?: Partial<ProductionTask>) => string;
  updateTask: (id: string, patch: Partial<ProductionTask>) => void;
  deleteTask: (id: string) => void;
  addContinuity: (partial?: Partial<ContinuityEntry>) => string;
  updateContinuity: (id: string, patch: Partial<ContinuityEntry>) => void;
  deleteContinuity: (id: string) => void;
  createSnapshot: (name: string, note: string, color?: string) => void;
  openDraft: (snapshotId: string) => void;
  restoreSnapshot: (snapshotId: string) => void;
  updateSnapshotColor: (snapshotId: string, color: string) => void;
  deleteSnapshot: (snapshotId: string) => void;
  addSavedFilter: (preset: Omit<SavedFilterPreset, 'id'>) => void;
  deleteSavedFilter: (id: string) => void;

  // AV Scripts, Lookbooks, Calendar Events, Contacts
  addAVScript: (partial?: Partial<AVScript>) => string;
  updateAVScript: (id: string, patch: Partial<AVScript>) => void;
  deleteAVScript: (id: string) => void;
  addLookbook: (partial?: Partial<Lookbook>) => string;
  updateLookbook: (id: string, patch: Partial<Lookbook>) => void;
  deleteLookbook: (id: string) => void;
  addCalendarEvent: (partial?: Partial<CalendarEvent>) => string;
  updateCalendarEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteCalendarEvent: (id: string) => void;
  addContact: (partial?: Partial<ProjectContact>) => string;
  updateContact: (id: string, patch: Partial<ProjectContact>) => void;
  deleteContact: (id: string) => void;
  addEpisode: (partial?: Partial<WebSeriesEpisode>) => string;
  updateEpisode: (id: string, patch: Partial<WebSeriesEpisode>) => void;
  deleteEpisode: (id: string) => void;
}

export function createDefaultStoryFlow(): StoryFlowStage[] {
  return [
    {
      id: makeId('sf'),
      stageKey: 'setting',
      label: 'The Setting',
      subtitle: 'World, environment & rules',
      level: 0,
      stakes: 2,
      summary: '',
      change: '',
      color: '#0ea5a4',
      linkedSceneIds: [],
      selectedChoices: [],
      worldRules: [],
    },
    {
      id: makeId('sf'),
      stageKey: 'want',
      label: 'The Want',
      subtitle: 'Goal & driving desire',
      level: 2,
      stakes: 4,
      summary: '',
      change: '',
      color: '#3b82f6',
      linkedSceneIds: [],
      selectedChoices: [],
    },
    {
      id: makeId('sf'),
      stageKey: 'conflict',
      label: 'The Conflict',
      subtitle: 'Core force that decides the story',
      level: -2,
      stakes: 6,
      summary: '',
      change: '',
      color: '#f59e0b',
      linkedSceneIds: [],
      selectedChoices: [],
    },
    {
      id: makeId('sf'),
      stageKey: 'side_quest',
      label: 'Side Quest',
      subtitle: 'Detour, ally or B-story',
      level: 1,
      stakes: 5,
      summary: '',
      change: '',
      color: '#8b5cf6',
      linkedSceneIds: [],
      selectedChoices: [],
    },
    {
      id: makeId('sf'),
      stageKey: 'fight',
      label: 'The Fight',
      subtitle: 'Crisis & confrontation',
      level: -4,
      stakes: 9,
      summary: '',
      change: '',
      color: '#ef4444',
      linkedSceneIds: [],
      selectedChoices: [],
    },
    {
      id: makeId('sf'),
      stageKey: 'final_result',
      label: 'Final Result',
      subtitle: 'Climax & outcome',
      level: 4,
      stakes: 10,
      summary: '',
      change: '',
      color: '#f97316',
      linkedSceneIds: [],
      selectedChoices: [],
    },
    {
      id: makeId('sf'),
      stageKey: 'conclusion',
      label: 'Conclusion',
      subtitle: 'Aftermath & closing image',
      level: 2,
      stakes: 3,
      summary: '',
      change: '',
      color: '#10b981',
      linkedSceneIds: [],
      selectedChoices: [],
    },
  ];
}

const initialProject = createBlankProject('UNTITLED PROJECT', { starterMode: 'blank' });
const bootHash = parseRouteHash();
const bootHint = loadLastUiHint();
const bootPrefs = loadThemePreferences();
const initialPage: NavPage = bootHash.page || bootHint?.activePage || 'projects';
const initialHub: WorkspaceHubId = bootHash.hub || bootHint?.activeHubWorkspace || 'write';
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let cloudTimer: ReturnType<typeof setTimeout> | null = null;
let cloudRetryTimer: ReturnType<typeof setTimeout> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let syncEpoch = 0;

function clearPendingTimers() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (cloudTimer) {
    clearTimeout(cloudTimer);
    cloudTimer = null;
  }
  if (cloudRetryTimer) {
    clearTimeout(cloudRetryTimer);
    cloudRetryTimer = null;
  }
}

function migrateDemoProjectIds(list: CineCoreProject[]): CineCoreProject[] {
  return list.map((p) => (p.id === 'proj_monsoon_signal' ? { ...p, id: makeId('proj') } : p));
}

function schedulePersist(get: () => CineCoreState, set: (p: Partial<CineCoreState>) => void) {
  const scheduledUid = useAuthStore.getState().user?.uid;
  if (!scheduledUid || scheduledUid !== get().activeOwnerUid) return;
  const scheduledEpoch = syncEpoch;
  const scheduledProjectId = get().activeProjectId;

  set({ saveStatus: 'saving' });
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const st = get();
    const currentUid = useAuthStore.getState().user?.uid;
    if (scheduledEpoch !== syncEpoch || !currentUid || currentUid !== scheduledUid || currentUid !== st.activeOwnerUid) {
      return;
    }
    saveWorkspace(
      {
        projects: st.projects,
        activeProjectId: st.activeProjectId,
        theme: st.theme,
        palette: st.palette,
        savedAt: new Date().toISOString(),
      },
      currentUid
    )
      .then(() => {
        if (scheduledEpoch === syncEpoch && useAuthStore.getState().user?.uid === currentUid) {
          set({ saveStatus: 'saved' });
        }
      })
      .catch(() => {
        if (scheduledEpoch === syncEpoch && useAuthStore.getState().user?.uid === currentUid) {
          set({ saveStatus: 'unsaved' });
        }
      });
  }, 380);

  // Debounced background sync to Supabase Postgres when signed in via Firebase
  if (isSupabaseConfigured) {
    if (cloudTimer) clearTimeout(cloudTimer);
    if (cloudRetryTimer) {
      clearTimeout(cloudRetryTimer);
      cloudRetryTimer = null;
    }
    cloudTimer = setTimeout(() => {
      const activeUid = useAuthStore.getState().user?.uid;
      if (scheduledEpoch !== syncEpoch || !activeUid || activeUid !== scheduledUid || activeUid !== get().activeOwnerUid) {
        return;
      }
      get().syncActiveProjectToCloud({
        silent: true,
        projectId: scheduledProjectId,
        expectedUid: scheduledUid,
      });
    }, 1800);
  }
}

function logActivity(proj: CineCoreProject, label: string, kind: EntityKind | 'system', targetId?: string): CineCoreProject {
  const entry = { id: makeId('ac'), timestamp: new Date().toISOString(), label, kind, targetId };
  return { ...proj, updatedAt: entry.timestamp, activity: [entry, ...proj.activity].slice(0, 60) };
}

export const useCineCoreStore = create<CineCoreState>((set, get) => {
  const mutateProject = (
    updater: (p: CineCoreProject) => CineCoreProject,
    opts?: { recordHistory?: boolean; activity?: { label: string; kind: EntityKind | 'system'; targetId?: string } }
  ) => {
    const state = get();
    const cur = state.projects.find((p) => p.id === state.activeProjectId);
    if (!cur) return;
    let next = updater(cur);
    next.updatedAt = new Date().toISOString();
    if (opts?.activity) {
      next = logActivity(next, opts.activity.label, opts.activity.kind, opts.activity.targetId);
    }
    const past =
      opts?.recordHistory === false
        ? state.historyPast
        : [...state.historyPast.slice(-(MAX_HISTORY - 1)), cur];
    const projects = state.projects.map((p) => (p.id === cur.id ? next : p));
    set({
      projects,
      historyPast: past,
      historyFuture: opts?.recordHistory === false ? state.historyFuture : [],
    });
    schedulePersist(get, set);
  };

  return {
    hydrated: false,
    activeOwnerUid: null,
    theme: bootPrefs?.theme || 'darkroom',
    palette: bootPrefs?.palette || 'sunset',
    activePage: initialPage,
    activeHubWorkspace: initialHub,
    openWorkspaceHub: (ws) => set({ activeHubWorkspace: ws, activePage: 'workspace_hub' }),
    projects: [initialProject],
    activeProjectId: initialProject.id,
    selectedSceneId: initialProject.scenes[0]?.id || null,
    selectedCharacterId: initialProject.characters[0]?.id || null,
    selectedDocId: initialProject.documents[0]?.id || null,
    inspectorOpen: bootHint?.inspectorOpen ?? true,
    filmstripOpen: bootHint?.filmstripOpen ?? true,
    focusMode: bootHint?.focusMode ?? false,
    commandPaletteOpen: false,
    dictationOpen: false,
    activeBlockId: null,
    saveStatus: 'saved',
    cloudSyncStatus: 'idle',
    driveSyncStatus: 'idle',
    historyPast: [],
    historyFuture: [],
    toast: null,

    syncActiveProjectToCloud: async (opts) => {
      const user = useAuthStore.getState().user;
      if (!user || !isSupabaseConfigured) return false;
      const uid = user.uid;
      if (opts?.expectedUid && opts.expectedUid !== uid) return false;
      if (get().activeOwnerUid !== uid) return false;

      const myEpoch = syncEpoch;
      const targetProjectId = opts?.projectId || get().activeProjectId;

      if (!opts?.silent) {
        try {
          await user.getIdToken(true);
        } catch {
          // ignore refresh error — callCineCoreSync handles token fetch & 401 retry
        }
        if (myEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== uid) return false;
      }

      const proj = get().projects.find((p) => p.id === targetProjectId);
      if (!proj) return false;

      set({ cloudSyncStatus: 'syncing' });
      try {
        await upsertCloudProject(uid, proj);
        // Mirror relational Firebase UID <-> Project <-> Google Doc ID index into Supabase cinecore_doc_links
        if (proj.documents.length > 0) {
          upsertCloudDocLinks(
            proj.id,
            proj.documents.map((d) => ({
              docId: d.id,
              title: d.title || 'Untitled Document',
              category: d.category,
              googleDocId: d.googleDocId || null,
              googleDocUrl: d.googleDocUrl || null,
              googleDriveFolderId: proj.googleDriveFolderId || null,
              syncStatus: d.googleDocId ? 'synced' : 'local_only',
              wordCount: countWords(d.content || ''),
              lastSyncedAt: d.googleDocSyncedAt || null,
            })),
            uid
          ).catch(() => {});
        }
        if (myEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== uid || get().activeOwnerUid !== uid) {
          return false;
        }
        if (cloudRetryTimer) {
          clearTimeout(cloudRetryTimer);
          cloudRetryTimer = null;
        }
        removeFromOutbox(uid, proj.id);
        set({ cloudSyncStatus: 'synced' });
        if (!opts?.silent) get().showToast(`Saved "${proj.meta.title}"`, 'success');
        return true;
      } catch (err: any) {
        if (myEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== uid || get().activeOwnerUid !== uid) {
          return false;
        }
        enqueueProjectSync(uid, targetProjectId);
        set({ cloudSyncStatus: 'error' });
        if (opts?.silent && !cloudRetryTimer) {
          // Durable exponential-backoff retry queued across reloads
          const delayMs = getNextBackoffDelay(uid) ?? 5000;
          cloudRetryTimer = setTimeout(() => {
            cloudRetryTimer = null;
            if (myEpoch === syncEpoch && useAuthStore.getState().user?.uid === uid && get().activeOwnerUid === uid) {
              const due = getDueOutboxProjectIds(uid);
              const nextId = due[0] || targetProjectId;
              get().syncActiveProjectToCloud({ silent: true, projectId: nextId, expectedUid: uid });
            }
          }, delayMs);
        }
        if (!opts?.silent) {
          get().showToast(err?.message || 'Could not save to cloud — queued to retry automatically.', 'warn');
        }
        return false;
      }
    },

    syncAllDocsToGoogleDrive: async () => {
      const authState = useAuthStore.getState();
      const user = authState.user;
      if (!user) {
        get().showToast('Sign in with Google first to sync with Google Drive.', 'warn');
        return;
      }
      if (!hasGoogleDocsToken()) {
        const ok = await authState.connectGoogleDrive();
        if (!ok) {
          get().showToast(useAuthStore.getState().error || 'Google Drive permission required.', 'warn');
          return;
        }
      }
      const proj = get().projects.find((p) => p.id === get().activeProjectId);
      if (!proj) return;

      set({ driveSyncStatus: 'syncing' });
      try {
        const folder = await ensureProjectDriveFolder(proj.meta.title, proj.googleDriveFolderId);
        const nowIso = new Date().toISOString();
        const updatedDocs = [...proj.documents];
        let syncedCount = 0;

        for (let i = 0; i < updatedDocs.length; i++) {
          const doc = updatedDocs[i];
          const html = sanitizeDocHtml(doc.htmlContent || plainTextToHtml(doc.content || ''));
          if (doc.googleDocId) {
            await pushCineCoreDocToGoogle({
              docId: doc.googleDocId,
              title: doc.title || 'Untitled Document',
              htmlContent: html,
            });
            updatedDocs[i] = { ...doc, googleDocSyncedAt: nowIso };
          } else {
            const created = await createGoogleDocFromCineCore({
              title: doc.title || 'Untitled Document',
              htmlContent: html,
              folderId: folder.id,
            });
            updatedDocs[i] = {
              ...doc,
              googleDocId: created.id,
              googleDocUrl: created.url,
              googleDocSyncedAt: nowIso,
            };
          }
          syncedCount += 1;
        }

        mutateProject(
          (p) =>
            p.id === proj.id
              ? {
                  ...p,
                  googleDriveFolderId: folder.id,
                  googleDriveFolderUrl: folder.url,
                  documents: updatedDocs,
                }
              : p,
          {
            recordHistory: false,
            activity: { label: `Synced ${syncedCount} doc(s) to Google Drive`, kind: 'system' },
          }
        );
        set({ driveSyncStatus: 'synced' });
        await get().syncActiveProjectToCloud({ silent: true, projectId: proj.id, expectedUid: user.uid });
        get().showToast(`Updated ${syncedCount} document(s) in Google Drive`, 'success');
      } catch (err: any) {
        set({ driveSyncStatus: 'error' });
        get().showToast(err?.message || 'Google Drive sync failed. Check Drive API enablement.', 'warn');
      }
    },

    pullProjectsFromCloud: async (opts) => {
      const user = useAuthStore.getState().user;
      if (!user || !isSupabaseConfigured) return;
      const uid = user.uid;
      const myEpoch = syncEpoch;

      set({ cloudSyncStatus: 'syncing' });
      try {
        const remote = await fetchCloudProjects(uid);
        if (myEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== uid) return;

        if (remote.length > 0) {
          const cur = get();
          // Optimistic concurrency guard: keep newer local edits over stale remote copies
          const localById = new Map(cur.activeOwnerUid === uid ? cur.projects.map((p) => [p.id, p]) : []);
          const projectsToPushBack: CineCoreProject[] = [];
          const mergedRemote = remote.map((rem) => {
            const loc = localById.get(rem.id);
            if (!loc) return rem;
            const locMs = Date.parse(loc.updatedAt || '') || 0;
            const remMs = Date.parse(rem.updatedAt || '') || 0;
            if (locMs > remMs) {
              projectsToPushBack.push(loc);
              return loc;
            }
            return rem;
          });
          // Preserve any offline-created local projects not yet on server
          const remoteIds = new Set(remote.map((r) => r.id));
          if (cur.activeOwnerUid === uid) {
            cur.projects.forEach((loc) => {
              if (!remoteIds.has(loc.id) && getDueOutboxProjectIds(uid, true).includes(loc.id)) {
                mergedRemote.unshift(loc);
                projectsToPushBack.push(loc);
              }
            });
          }

          const savedUi = loadUiState(uid);
          const wantedProjId = cur.activeOwnerUid === uid ? cur.activeProjectId : savedUi?.activeProjectId;
          const active = mergedRemote.find((p) => p.id === wantedProjId) || mergedRemote[0];

          const wantedSceneId = cur.selectedSceneId || savedUi?.selectedSceneId;
          const nextSceneId =
            wantedSceneId && active.scenes.some((s) => s.id === wantedSceneId)
              ? wantedSceneId
              : active.scenes[0]?.id || null;

          const wantedCharId = cur.selectedCharacterId || savedUi?.selectedCharacterId;
          const nextCharId =
            wantedCharId && active.characters.some((c) => c.id === wantedCharId)
              ? wantedCharId
              : active.characters[0]?.id || null;

          const wantedDocId = cur.selectedDocId || savedUi?.selectedDocId;
          const nextDocId =
            wantedDocId && active.documents.some((d) => d.id === wantedDocId)
              ? wantedDocId
              : active.documents[0]?.id || null;

          // Skip redundant full-project replacement during background refresh if local cache is already identical
          const localSig = cur.projects.map((p) => `${p.id}:${p.updatedAt}`).sort().join('|');
          const remoteSig = mergedRemote.map((p) => `${p.id}:${p.updatedAt}`).sort().join('|');
          const isUnchanged =
            opts?.background &&
            cur.activeOwnerUid === uid &&
            localSig === remoteSig &&
            cur.activeProjectId === active.id &&
            cur.selectedSceneId === nextSceneId &&
            cur.selectedCharacterId === nextCharId &&
            cur.selectedDocId === nextDocId;

          if (!isUnchanged) {
            set({
              activeOwnerUid: uid,
              projects: mergedRemote,
              activeProjectId: active.id,
              selectedSceneId: nextSceneId,
              selectedCharacterId: nextCharId,
              selectedDocId: nextDocId,
              cloudSyncStatus: projectsToPushBack.length > 0 ? 'syncing' : 'synced',
            });
            await saveWorkspace(
              {
                projects: mergedRemote,
                activeProjectId: active.id,
                theme: get().theme,
                palette: get().palette,
                savedAt: new Date().toISOString(),
              },
              uid
            );
          } else {
            set({ cloudSyncStatus: projectsToPushBack.length > 0 ? 'syncing' : 'synced' });
          }

          // Apply server-enforced RBAC role when active project is a shared team film
          if (active._isOwner === false && active._accessRole) {
            useAccessStore
              .getState()
              .setActiveProjectRole(
                active._accessRole as StudioRole,
                active._accessPerms as Partial<RolePermissions> | undefined
              );
          }

          // Re-push any newer local edits saved offline
          for (const localNewer of projectsToPushBack) {
            if (myEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== uid) return;
            void upsertCloudProject(uid, localNewer)
              .then(() => removeFromOutbox(uid, localNewer.id))
              .catch(() => enqueueProjectSync(uid, localNewer.id));
          }

          if (myEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== uid) return;
          if (!opts?.background) {
            get().showToast(`Loaded ${mergedRemote.length} project(s)`, 'success');
          }
        } else {
          // Only seed/push projects that already belong to THIS user's isolated session
          let curProjects = get().activeOwnerUid === uid ? get().projects : [];
          if (curProjects.length === 0) {
            curProjects = [createBlankProject('UNTITLED PROJECT', { starterMode: 'blank' })];
          } else if (curProjects.some((p) => p.id === 'proj_monsoon_signal')) {
            // Migrate legacy hardcoded demo ID so multiple users never collide on Postgres PK
            curProjects = migrateDemoProjectIds(curProjects);
          }
          const cur = get();
          const active = curProjects.find((p) => p.id === cur.activeProjectId) || curProjects[0];
          const nextSceneId =
            cur.selectedSceneId && active.scenes.some((s) => s.id === cur.selectedSceneId)
              ? cur.selectedSceneId
              : active.scenes[0]?.id || null;
          const nextCharId =
            cur.selectedCharacterId && active.characters.some((c) => c.id === cur.selectedCharacterId)
              ? cur.selectedCharacterId
              : active.characters[0]?.id || null;
          const nextDocId =
            cur.selectedDocId && active.documents.some((d) => d.id === cur.selectedDocId)
              ? cur.selectedDocId
              : active.documents[0]?.id || null;

          set({
            activeOwnerUid: uid,
            projects: curProjects,
            activeProjectId: active.id,
            selectedSceneId: nextSceneId,
            selectedCharacterId: nextCharId,
            selectedDocId: nextDocId,
          });
          await saveWorkspace(
            {
              projects: curProjects,
              activeProjectId: active.id,
              theme: get().theme,
              palette: get().palette,
              savedAt: new Date().toISOString(),
            },
            uid
          );
          if (myEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== uid) return;

          // Push all local projects belonging to this user; reflect real sync outcome
          let allOk = true;
          for (const proj of curProjects) {
            if (myEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== uid) return;
            try {
              await upsertCloudProject(uid, proj);
            } catch {
              allOk = false;
            }
          }
          if (myEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== uid) return;
          set({ cloudSyncStatus: allOk ? 'synced' : 'error' });
          if (!allOk && !opts?.background) {
            get().showToast('Initial cloud sync had errors — CineCore will retry automatically.', 'warn');
          }
        }
      } catch (err: any) {
        if (myEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== uid) return;
        set({ cloudSyncStatus: 'error' });
        if (!opts?.background) {
          get().showToast(err?.message || 'Could not load cloud projects right now.', 'warn');
        }
      }
    },

    hydrateForUser: async (uid: string) => {
      const myEpoch = ++syncEpoch;
      clearPendingTimers();

      const savedUi = loadUiState(uid);
      const hashRoute = parseRouteHash();
      const restoredPage: NavPage = hashRoute.page || savedUi?.activePage || 'projects';
      const restoredHub: WorkspaceHubId = hashRoute.hub || savedUi?.activeHubWorkspace || 'write';

      // Immediately clear previous account's in-memory projects on account switch (but keep layout steady)
      if (get().activeOwnerUid !== uid) {
        const placeholder = createBlankProject('Loading Workspace…', { starterMode: 'blank' });
        set({
          activeOwnerUid: null,
          activePage: restoredPage,
          activeHubWorkspace: restoredHub,
          inspectorOpen: savedUi?.inspectorOpen ?? get().inspectorOpen,
          filmstripOpen: savedUi?.filmstripOpen ?? get().filmstripOpen,
          focusMode: savedUi?.focusMode ?? false,
          projects: [placeholder],
          activeProjectId: placeholder.id,
          selectedSceneId: placeholder.scenes[0]?.id || null,
          selectedCharacterId: null,
          selectedDocId: null,
          activeBlockId: null,
          historyPast: [],
          historyFuture: [],
          cloudSyncStatus: 'idle',
          saveStatus: 'saved',
        });
      }

      let saved = await loadWorkspace(uid);
      if (!saved) {
        const legacy = await consumeLegacyWorkspace();
        if (legacy) {
          const migrated: PersistedWorkspace = {
            ...legacy,
            projects: migrateDemoProjectIds(legacy.projects),
          };
          await saveWorkspace(migrated, uid);
          saved = migrated;
        }
      }

      if (myEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== uid) return;

      if (saved && saved.projects.length > 0) {
        const projects = migrateDemoProjectIds(saved.projects);
        const wantedProjId = savedUi?.activeProjectId || saved.activeProjectId;
        const active = projects.find((p) => p.id === wantedProjId) || projects[0];
        const nextSceneId =
          savedUi?.selectedSceneId && active.scenes.some((s) => s.id === savedUi.selectedSceneId)
            ? savedUi.selectedSceneId
            : active.scenes[0]?.id || null;
        const nextCharId =
          savedUi?.selectedCharacterId && active.characters.some((c) => c.id === savedUi.selectedCharacterId)
            ? savedUi.selectedCharacterId
            : active.characters[0]?.id || null;
        const nextDocId =
          savedUi?.selectedDocId && active.documents.some((d) => d.id === savedUi.selectedDocId)
            ? savedUi.selectedDocId
            : active.documents[0]?.id || null;

        document.documentElement.setAttribute('data-theme', saved.theme || get().theme || 'darkroom');
        document.documentElement.setAttribute('data-palette', saved.palette || get().palette || 'sunset');
        set({
          hydrated: true,
          activeOwnerUid: uid,
          activePage: restoredPage,
          activeHubWorkspace: restoredHub,
          inspectorOpen: savedUi?.inspectorOpen ?? get().inspectorOpen,
          filmstripOpen: savedUi?.filmstripOpen ?? get().filmstripOpen,
          focusMode: savedUi?.focusMode ?? false,
          theme: saved.theme || get().theme || 'darkroom',
          palette: saved.palette || get().palette || 'sunset',
          projects,
          activeProjectId: active.id,
          selectedSceneId: nextSceneId,
          selectedCharacterId: nextCharId,
          selectedDocId: nextDocId,
          historyPast: [],
          historyFuture: [],
          saveStatus: 'saved',
        });
        // Non-blocking background sync so refresh renders the exact cached page instantly with zero lag
        void get().pullProjectsFromCloud({ background: true });
      } else {
        const fresh = createBlankProject('UNTITLED PROJECT', { starterMode: 'blank' });
        set({
          hydrated: true,
          activeOwnerUid: uid,
          activePage: restoredPage,
          activeHubWorkspace: restoredHub,
          projects: [fresh],
          activeProjectId: fresh.id,
          selectedSceneId: fresh.scenes[0]?.id || null,
          selectedCharacterId: fresh.characters[0]?.id || null,
          selectedDocId: fresh.documents[0]?.id || null,
          historyPast: [],
          historyFuture: [],
          saveStatus: 'saved',
        });
        void get().pullProjectsFromCloud({ background: true });
      }
    },

    resetForSignOut: (opts) => {
      syncEpoch++;
      clearPendingTimers();
      if (opts?.explicit) {
        clearLastUiHint();
        clearScrollCache();
        syncRouteHash('projects', 'write');
        const prevUid = get().activeOwnerUid;
        if (prevUid) clearOutbox(prevUid);
      }
      const blank = createBlankProject('UNTITLED PROJECT', { starterMode: 'blank' });
      const hashRoute = parseRouteHash();
      const bootHint = loadLastUiHint();
      set({
        activeOwnerUid: null,
        hydrated: false,
        activePage: opts?.explicit ? 'projects' : hashRoute.page || bootHint?.activePage || 'projects',
        activeHubWorkspace: opts?.explicit ? 'write' : hashRoute.hub || bootHint?.activeHubWorkspace || 'write',
        projects: [blank],
        activeProjectId: blank.id,
        selectedSceneId: blank.scenes[0]?.id || null,
        selectedCharacterId: blank.characters[0]?.id || null,
        selectedDocId: blank.documents[0]?.id || null,
        activeBlockId: null,
        commandPaletteOpen: false,
        dictationOpen: false,
        focusMode: opts?.explicit ? false : bootHint?.focusMode ?? false,
        historyPast: [],
        historyFuture: [],
        cloudSyncStatus: 'idle',
        saveStatus: 'saved',
      });
    },

    hydrate: async () => {
      const prefs = loadThemePreferences();
      const theme = prefs?.theme || 'darkroom';
      const palette = prefs?.palette || 'sunset';
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.setAttribute('data-palette', palette);
      // Do NOT set hydrated: true here — wait for hydrateForUser() to finish loading
      // the user's exact cached workspace so the target page renders on the very first frame.
      set({ theme, palette, saveStatus: 'saved' });
    },

    setTheme: (theme) => {
      document.documentElement.setAttribute('data-theme', theme);
      saveThemePreferences({ theme, palette: get().palette });
      set({ theme });
      schedulePersist(get, set);
    },

    setPalette: (palette) => {
      document.documentElement.setAttribute('data-palette', palette);
      saveThemePreferences({ theme: get().theme, palette });
      set({ palette });
      schedulePersist(get, set);
    },

    toggleTheme: () => {
      const next = get().theme === 'daylight' ? 'darkroom' : 'daylight';
      get().setTheme(next);
    },

    setActivePage: (page) => set({ activePage: page }),

    navigateToEntity: (kind, id) => {
      switch (kind) {
        case 'scene':
          if (id) set({ selectedSceneId: id });
          set({ activePage: 'screenplay' });
          break;
        case 'character':
          if (id) set({ selectedCharacterId: id });
          set({ activePage: 'characters' });
          break;
        case 'doc':
          if (id) set({ selectedDocId: id });
          set({ activePage: 'story' });
          break;
        case 'actor':
          set({ activePage: 'cast' });
          break;
        case 'crew':
          set({ activePage: 'crew' });
          break;
        case 'location':
          set({ activePage: 'locations' });
          break;
        case 'prop':
          set({ activePage: 'props' });
          break;
        case 'beat':
          set({ activePage: 'story' });
          break;
        case 'shot':
          set({ activePage: 'shots' });
          break;
        case 'shoot_day':
          set({ activePage: 'schedule' });
          break;
        case 'task':
          set({ activePage: 'vault' });
          break;
      }
    },

    setSelectedSceneId: (id) => set({ selectedSceneId: id }),
    setSelectedCharacterId: (id) => set({ selectedCharacterId: id }),
    setSelectedDocId: (id) => set({ selectedDocId: id }),
    setActiveBlockId: (id) => set({ activeBlockId: id }),
    toggleInspector: (open) => set((s) => ({ inspectorOpen: open ?? !s.inspectorOpen })),
    toggleFilmstrip: (open) => set((s) => ({ filmstripOpen: open ?? !s.filmstripOpen })),
    toggleFocusMode: (on) => set((s) => ({ focusMode: on ?? !s.focusMode })),
    setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
    setDictationOpen: (open) => set({ dictationOpen: open }),

    showToast: (message, tone = 'info') => {
      if (toastTimer) clearTimeout(toastTimer);
      set({ toast: { id: makeId('t'), message, tone } });
      toastTimer = setTimeout(() => set({ toast: null }), 3200);
    },
    clearToast: () => set({ toast: null }),

    undo: () => {
      const { historyPast, historyFuture, projects, activeProjectId } = get();
      if (historyPast.length === 0) return;
      const previous = historyPast[historyPast.length - 1];
      const current = projects.find((p) => p.id === activeProjectId);
      if (!current) return;
      set({
        projects: projects.map((p) => (p.id === activeProjectId ? previous : p)),
        historyPast: historyPast.slice(0, -1),
        historyFuture: [current, ...historyFuture].slice(0, MAX_HISTORY),
      });
      schedulePersist(get, set);
      get().showToast('Undid last change', 'info');
    },

    redo: () => {
      const { historyPast, historyFuture, projects, activeProjectId } = get();
      if (historyFuture.length === 0) return;
      const next = historyFuture[0];
      const current = projects.find((p) => p.id === activeProjectId);
      if (!current) return;
      set({
        projects: projects.map((p) => (p.id === activeProjectId ? next : p)),
        historyPast: [...historyPast, current].slice(-MAX_HISTORY),
        historyFuture: historyFuture.slice(1),
      });
      schedulePersist(get, set);
      get().showToast('Redid change', 'info');
    },

    switchProject: (id) => {
      const target = get().projects.find((p) => p.id === id);
      if (!target) return;
      if (target._isOwner === false && target._accessRole) {
        useAccessStore
          .getState()
          .setActiveProjectRole(
            target._accessRole as StudioRole,
            target._accessPerms as Partial<RolePermissions> | undefined
          );
      } else if (target._isOwner === true) {
        useAccessStore.getState().setActiveProjectRole('director');
      }
      set({
        activeProjectId: target.id,
        selectedSceneId: target.scenes[0]?.id || null,
        selectedCharacterId: target.characters[0]?.id || null,
        selectedDocId: target.documents[0]?.id || null,
        historyPast: [],
        historyFuture: [],
      });
      schedulePersist(get, set);
      get().showToast(`Switched to ${target.meta.title}`, 'success');
    },

    createProject: (title) => {
      const proj = createBlankProject(title);
      set((s) => ({
        projects: [proj, ...s.projects],
        activeProjectId: proj.id,
        selectedSceneId: proj.scenes[0]?.id || null,
        selectedCharacterId: proj.characters[0]?.id || null,
        selectedDocId: proj.documents[0]?.id || null,
        historyPast: [],
        historyFuture: [],
        activePage: 'screenplay',
      }));
      schedulePersist(get, set);
      get().showToast(`Created "${proj.meta.title}"`, 'success');
    },

    createProjectWithOptions: (opts) => {
      const mode = opts.starterMode === 'blank' ? 'blank' : 'template';
      const title = (opts.title || '').trim();
      const proj = createBlankProject(title || undefined, {
        ...opts,
        starterMode: mode,
      });
      const nextPage: NavPage =
        proj.meta.format === 'General Writing'
          ? 'writer'
          : proj.meta.format === 'Commercial' || proj.meta.format === 'Documentary'
          ? 'av_scripts'
          : 'writer';
      set((s) => ({
        projects: [proj, ...s.projects],
        activeProjectId: proj.id,
        selectedSceneId: proj.scenes[0]?.id || null,
        selectedCharacterId: proj.characters[0]?.id || null,
        selectedDocId: proj.documents[0]?.id || null,
        historyPast: [],
        historyFuture: [],
        activePage: nextPage,
      }));
      schedulePersist(get, set);
      get().showToast(`Created "${proj.meta.title}" (${proj.meta.format})`, 'success');
      return proj.id;
    },

    duplicateProject: (id) => {
      const orig = get().projects.find((p) => p.id === id);
      if (!orig) return;
      const copy: CineCoreProject = JSON.parse(JSON.stringify(orig));
      copy.id = makeId('proj');
      copy.meta.title = `${orig.meta.title} (COPY)`;
      copy.updatedAt = new Date().toISOString();
      set((s) => ({
        projects: [copy, ...s.projects],
        activeProjectId: copy.id,
      }));
      schedulePersist(get, set);
      get().showToast(`Duplicated "${orig.meta.title}"`, 'success');
    },

    deleteProject: (id) => {
      const { projects, activeProjectId } = get();
      if (projects.length <= 1) {
        get().showToast('At least one project must remain in the studio.', 'warn');
        return;
      }
      const nextList = projects.filter((p) => p.id !== id);
      const nextActive = activeProjectId === id ? nextList[0] : nextList.find((p) => p.id === activeProjectId)!;
      set({
        projects: nextList,
        activeProjectId: nextActive.id,
        selectedSceneId: nextActive.scenes[0]?.id || null,
        selectedCharacterId: nextActive.characters[0]?.id || null,
        selectedDocId: nextActive.documents[0]?.id || null,
      });
      schedulePersist(get, set);
      get().showToast('Project deleted', 'info');
      const user = useAuthStore.getState().user;
      if (user && isSupabaseConfigured && get().activeOwnerUid === user.uid) {
        deleteCloudProject(id, user.uid).catch(() => {});
      }
    },

    importProjectJson: (proj) => {
      const imported: CineCoreProject = { ...proj, id: makeId('proj'), updatedAt: new Date().toISOString() };
      set((s) => ({
        projects: [imported, ...s.projects],
        activeProjectId: imported.id,
        selectedSceneId: imported.scenes[0]?.id || null,
        selectedCharacterId: imported.characters[0]?.id || null,
        selectedDocId: imported.documents[0]?.id || null,
      }));
      schedulePersist(get, set);
      get().showToast(`Imported "${imported.meta.title}"`, 'success');
    },

    updateMeta: (patch) =>
      mutateProject((p) => ({ ...p, meta: { ...p.meta, ...patch } }), { recordHistory: false }),

    addScene: (opts) => {
      const id = makeId('sc');
      mutateProject(
        (p) => {
          const nextNum = String(p.scenes.length + 1);
          const palette = ['#c84b31', '#1e656d', '#c98512', '#6b4e96', '#2f7454'];
          const locId = opts?.locationId ?? null;
          const loc = locId ? p.locations.find((l) => l.id === locId) : undefined;
          const scene: Scene = {
            id,
            number: opts?.number || nextNum,
            act: opts?.act || (p.scenes.length < 3 ? 1 : p.scenes.length < 7 ? 2 : 3),
            intExt: opts?.intExt || 'INT.',
            locationId: locId,
            subLocation: opts?.subLocation || '',
            timeOfDay: opts?.timeOfDay || 'DAY',
            title: opts?.title || `New Scene ${nextNum}`,
            synopsis: opts?.synopsis || '',
            color: opts?.color || palette[p.scenes.length % palette.length],
            status: opts?.status || 'draft',
            tension: opts?.tension ?? 5,
            valence: opts?.valence ?? 0,
            mood: opts?.mood || 'Neutral',
            plotline: opts?.plotline || 'A-Story',
            extrasCount: 0,
            shootDayId: opts?.shootDayId ?? null,
            stuntWarning: false,
            vfxNote: '',
            soundNote: '',
            continuityNotes: '',
            notes: '',
            characterIds: opts?.characterIds || [],
            propIds: opts?.propIds || [],
            crewIds: [],
            beatIds: [],
            breakdownTags: [],
            updatedAt: new Date().toISOString(),
            blocks: opts?.blocks || [
              {
                id: makeId('blk'),
                type: 'scene_heading',
                text: formatSlugline(
                  {
                    intExt: opts?.intExt || 'INT.',
                    subLocation: opts?.subLocation || 'NEW LOCATION',
                    timeOfDay: opts?.timeOfDay || 'DAY',
                  } as Scene,
                  loc?.scriptName
                ),
                linkedEntities: [],
                updatedAt: new Date().toISOString(),
              },
              {
                id: makeId('blk'),
                type: 'action',
                text: '',
                linkedEntities: [],
                updatedAt: new Date().toISOString(),
              },
            ],
          };
          return { ...p, scenes: [...p.scenes, scene] };
        },
        { activity: { label: `Added Scene "${opts?.title || 'New Scene'}"`, kind: 'scene', targetId: id } }
      );
      set({ selectedSceneId: id });
      return id;
    },

    updateScene: (sceneId, patch, recordHistory = true) =>
      mutateProject(
        (p) => ({
          ...p,
          scenes: p.scenes.map((s) =>
            s.id === sceneId ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s
          ),
        }),
        { recordHistory }
      ),

    deleteScene: (sceneId) => {
      mutateProject(
        (p) => {
          const remaining = p.scenes.filter((s) => s.id !== sceneId);
          return {
            ...p,
            scenes: remaining,
            shots: p.shots.filter((sh) => sh.sceneId !== sceneId),
            shootDays: p.shootDays.map((d) => ({ ...d, sceneIds: d.sceneIds.filter((id) => id !== sceneId) })),
            beats: p.beats.map((b) => ({ ...b, sceneIds: b.sceneIds.filter((id) => id !== sceneId) })),
            props: p.props.map((pr) => ({ ...pr, linkedSceneIds: pr.linkedSceneIds.filter((id) => id !== sceneId) })),
            continuity: p.continuity.filter((c) => c.sceneId !== sceneId),
          };
        },
        { activity: { label: 'Deleted a scene', kind: 'scene' } }
      );
      const cur = get().projects.find((p) => p.id === get().activeProjectId);
      if (get().selectedSceneId === sceneId) {
        set({ selectedSceneId: cur?.scenes[0]?.id || null });
      }
    },

    reorderScenes: (fromIdx, toIdx) =>
      mutateProject(
        (p) => {
          if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= p.scenes.length || toIdx >= p.scenes.length) {
            return p;
          }
          const copy = [...p.scenes];
          const [moved] = copy.splice(fromIdx, 1);
          copy.splice(toIdx, 0, moved);
          return { ...p, scenes: copy };
        },
        { activity: { label: 'Reordered scenes on filmstrip', kind: 'scene' } }
      ),

    renumberScenes: () => {
      mutateProject(
        (p) => ({
          ...p,
          scenes: p.scenes.map((s, i) => ({ ...s, number: String(i + 1) })),
        }),
        { activity: { label: 'Renumbered all scenes sequentially', kind: 'scene' } }
      );
      get().showToast('Scenes renumbered 1–N', 'success');
    },

    addBlock: (sceneId, type, text = '', afterBlockId, extra) => {
      const id = makeId('blk');
      mutateProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) => {
          if (s.id !== sceneId) return s;
          const newBlock: ScriptBlock = {
            id,
            type,
            text,
            linkedEntities: extra?.linkedEntities || [],
            characterId: extra?.characterId,
            extension: extra?.extension,
            revisionColor: extra?.revisionColor,
            updatedAt: new Date().toISOString(),
          };
          const blocks = [...s.blocks];
          if (afterBlockId) {
            const idx = blocks.findIndex((b) => b.id === afterBlockId);
            if (idx >= 0) blocks.splice(idx + 1, 0, newBlock);
            else blocks.push(newBlock);
          } else {
            blocks.push(newBlock);
          }
          return { ...s, blocks, updatedAt: new Date().toISOString() };
        }),
      }));
      set({ activeBlockId: id });
      return id;
    },

    updateBlock: (sceneId, blockId, patch, recordHistory = false) =>
      mutateProject(
        (p) => ({
          ...p,
          scenes: p.scenes.map((s) => {
            if (s.id !== sceneId) return s;
            let nextScene = { ...s };
            const blocks = s.blocks.map((b) => {
              if (b.id !== blockId) return b;
              const updated = { ...b, ...patch, updatedAt: new Date().toISOString() };
              // Sync scene heading automatically with Scene metadata & Location binding!
              if (updated.type === 'scene_heading' && typeof patch.text === 'string') {
                const parsed = parseSlugline(patch.text);
                nextScene.intExt = parsed.intExt;
                nextScene.timeOfDay = parsed.timeOfDay;
                const matchedLoc = p.locations.find(
                  (l) =>
                    parsed.locationText.includes(l.scriptName.toUpperCase()) ||
                    parsed.locationText.includes(l.name.toUpperCase())
                );
                if (matchedLoc) {
                  nextScene.locationId = matchedLoc.id;
                  const remainder = parsed.locationText
                    .replace(matchedLoc.scriptName.toUpperCase(), '')
                    .replace(/^[—\-\s]+/, '')
                    .trim();
                  if (remainder) nextScene.subLocation = remainder;
                } else if (parsed.locationText) {
                  nextScene.subLocation = parsed.locationText;
                }
              }
              return updated;
            });
            return { ...nextScene, blocks, updatedAt: new Date().toISOString() };
          }),
        }),
        { recordHistory }
      ),

    deleteBlock: (sceneId, blockId) =>
      mutateProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) => {
          if (s.id !== sceneId) return s;
          if (s.blocks.length <= 1) return s;
          return { ...s, blocks: s.blocks.filter((b) => b.id !== blockId) };
        }),
      })),

    linkEntityToBlock: (sceneId, blockId, ref) =>
      mutateProject((p) => {
        const scenes = p.scenes.map((s) => {
          if (s.id !== sceneId) return s;
          const blocks = s.blocks.map((b) => {
            if (b.id !== blockId) return b;
            const exists = b.linkedEntities.some((r) => r.kind === ref.kind && r.id === ref.id);
            if (exists) return b;
            return { ...b, linkedEntities: [...b.linkedEntities, ref] };
          });
          const charIds =
            ref.kind === 'character' && !s.characterIds.includes(ref.id)
              ? [...s.characterIds, ref.id]
              : s.characterIds;
          const propIds =
            ref.kind === 'prop' && !s.propIds.includes(ref.id) ? [...s.propIds, ref.id] : s.propIds;
          const locId = ref.kind === 'location' ? ref.id : s.locationId;
          return { ...s, blocks, characterIds: charIds, propIds, locationId: locId };
        });
        const props =
          ref.kind === 'prop'
            ? p.props.map((pr) =>
                pr.id === ref.id && !pr.linkedSceneIds.includes(sceneId)
                  ? { ...pr, linkedSceneIds: [...pr.linkedSceneIds, sceneId] }
                  : pr
              )
            : p.props;
        return { ...p, scenes, props };
      }),

    linkCharacterToScene: (sceneId, characterId, linked = true) =>
      mutateProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) => {
          if (s.id !== sceneId) return s;
          const setIds = new Set(s.characterIds);
          if (linked) setIds.add(characterId);
          else setIds.delete(characterId);
          return { ...s, characterIds: Array.from(setIds) };
        }),
      })),

    linkPropToScene: (sceneId, propId, linked = true) =>
      mutateProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) => {
          if (s.id !== sceneId) return s;
          const setIds = new Set(s.propIds);
          if (linked) setIds.add(propId);
          else setIds.delete(propId);
          return { ...s, propIds: Array.from(setIds) };
        }),
        props: p.props.map((pr) => {
          if (pr.id !== propId) return pr;
          const setIds = new Set(pr.linkedSceneIds);
          if (linked) setIds.add(sceneId);
          else setIds.delete(sceneId);
          return { ...pr, linkedSceneIds: Array.from(setIds) };
        }),
      })),

    addBreakdownTag: (sceneId, tag) =>
      mutateProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) =>
          s.id === sceneId
            ? {
                ...s,
                breakdownTags: [
                  ...s.breakdownTags,
                  {
                    id: makeId('bt'),
                    category: tag.category,
                    label: tag.label,
                    entityId: tag.entityId,
                    quantity: tag.quantity ?? 1,
                    note: tag.note || '',
                    confirmed: tag.confirmed ?? true,
                  },
                ],
              }
            : s
        ),
      })),

    toggleBreakdownTagConfirmed: (sceneId, tagId) =>
      mutateProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) =>
          s.id === sceneId
            ? {
                ...s,
                breakdownTags: s.breakdownTags.map((t) =>
                  t.id === tagId ? { ...t, confirmed: !t.confirmed } : t
                ),
              }
            : s
        ),
      })),

    removeBreakdownTag: (sceneId, tagId) =>
      mutateProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) =>
          s.id === sceneId
            ? { ...s, breakdownTags: s.breakdownTags.filter((t) => t.id !== tagId) }
            : s
        ),
      })),

    importScenesIntoProject: (scenes, detectedChars, replaceExisting) => {
      mutateProject(
        (p) => {
          const palette = ['#c84b31', '#1e656d', '#c98512', '#6b4e96', '#2f7454', '#b83b5e'];
          const nextChars = [...p.characters];
          for (const cname of detectedChars) {
            if (!nextChars.some((c) => c.name.toUpperCase() === cname.toUpperCase())) {
              nextChars.push({
                id: makeId('char'),
                name: cname.toUpperCase(),
                aliases: [],
                roleTier: 'supporting',
                color: palette[nextChars.length % palette.length],
                age: '',
                gender: '',
                occupation: '',
                archetype: '',
                tagline: '',
                physicalDescription: '',
                wardrobePalette: '',
                want: '',
                need: '',
                wound: '',
                fatalFlaw: '',
                secret: '',
                moralCompass: '',
                speechPattern: '',
                catchphrases: [],
                backstory: '',
                notes: 'Auto-created from Fountain screenplay import.',
                actorId: null,
                relationships: [],
                arc: {
                  type: 'positive',
                  startingState: '',
                  lieBelieved: '',
                  truthNeeded: '',
                  incitingShift: '',
                  midpointReversal: '',
                  darkNight: '',
                  climaxChoice: '',
                  resolution: '',
                  points: [],
                },
                createdAt: new Date().toISOString(),
              });
            }
          }
          const combined = replaceExisting ? scenes : [...p.scenes, ...scenes];
          return { ...p, scenes: combined, characters: nextChars };
        },
        { activity: { label: `Imported ${scenes.length} Fountain scene(s)`, kind: 'scene' } }
      );
      if (scenes[0]) set({ selectedSceneId: scenes[0].id });
      get().showToast(`Imported ${scenes.length} scene(s) & ${detectedChars.length} speaker(s)`, 'success');
    },

    addCharacter: (partial) => {
      const id = makeId('char');
      const palette = ['#c84b31', '#1e656d', '#c98512', '#6b4e96', '#2f7454', '#b83b5e', '#0e8599'];
      mutateProject(
        (p) => {
          const ch: CharacterProfile = {
            id,
            name: (partial?.name || 'NEW CHARACTER').toUpperCase(),
            aliases: partial?.aliases || [],
            roleTier: partial?.roleTier || 'supporting',
            color: partial?.color || palette[p.characters.length % palette.length],
            age: partial?.age || '',
            gender: partial?.gender || '',
            occupation: partial?.occupation || '',
            archetype: partial?.archetype || '',
            tagline: partial?.tagline || '',
            physicalDescription: partial?.physicalDescription || '',
            wardrobePalette: partial?.wardrobePalette || '',
            want: partial?.want || '',
            need: partial?.need || '',
            wound: partial?.wound || '',
            fatalFlaw: partial?.fatalFlaw || '',
            secret: partial?.secret || '',
            moralCompass: partial?.moralCompass || '',
            speechPattern: partial?.speechPattern || '',
            catchphrases: partial?.catchphrases || [],
            backstory: partial?.backstory || '',
            notes: partial?.notes || '',
            actorId: partial?.actorId ?? null,
            relationships: partial?.relationships || [],
            arc: partial?.arc || {
              type: 'positive',
              startingState: '',
              lieBelieved: '',
              truthNeeded: '',
              incitingShift: '',
              midpointReversal: '',
              darkNight: '',
              climaxChoice: '',
              resolution: '',
              points: [],
            },
            createdAt: new Date().toISOString(),
          };
          return { ...p, characters: [...p.characters, ch] };
        },
        { activity: { label: `Created character ${(partial?.name || 'NEW CHARACTER').toUpperCase()}`, kind: 'character', targetId: id } }
      );
      set({ selectedCharacterId: id });
      return id;
    },

    updateCharacter: (id, patch) =>
      mutateProject((p) => {
        const nextChars = p.characters.map((c) => (c.id === id ? { ...c, ...patch } : c));
        // If actorId changed, keep Actor.roleCharacterIds synchronized bidirectionally!
        let nextActors = p.actors;
        if ('actorId' in patch) {
          nextActors = p.actors.map((a) => {
            const setIds = new Set(a.roleCharacterIds);
            if (a.id === patch.actorId) setIds.add(id);
            else setIds.delete(id);
            return { ...a, roleCharacterIds: Array.from(setIds) };
          });
        }
        return { ...p, characters: nextChars, actors: nextActors };
      }),

    deleteCharacter: (id) => {
      mutateProject((p) => ({
        ...p,
        characters: p.characters
          .filter((c) => c.id !== id)
          .map((c) => ({ ...c, relationships: c.relationships.filter((r) => r.targetCharacterId !== id) })),
        scenes: p.scenes.map((s) => ({ ...s, characterIds: s.characterIds.filter((cid) => cid !== id) })),
        actors: p.actors.map((a) => ({ ...a, roleCharacterIds: a.roleCharacterIds.filter((cid) => cid !== id) })),
        props: p.props.map((pr) => ({ ...pr, linkedCharacterIds: pr.linkedCharacterIds.filter((cid) => cid !== id) })),
      }));
      if (get().selectedCharacterId === id) {
        const cur = get().projects.find((p) => p.id === get().activeProjectId);
        set({ selectedCharacterId: cur?.characters[0]?.id || null });
      }
    },

    addProp: (partial) => {
      const id = makeId('prop');
      mutateProject(
        (p) => {
          const prefixMap: Record<PropAsset['category'], string> = {
            prop: 'PRP',
            wardrobe: 'WRD',
            vehicle: 'VEH',
            set_dressing: 'SET',
            sfx: 'SFX',
            vfx: 'VFX',
            sound: 'SND',
            makeup: 'MKP',
            animal: 'ANM',
            weapon: 'WPN',
          };
          const cat = partial?.category || 'prop';
          const code = partial?.code || `${prefixMap[cat]}-${String(p.props.length + 1).padStart(3, '0')}`;
          const item: PropAsset = {
            id,
            code,
            name: partial?.name || 'New Asset',
            category: cat,
            importance: partial?.importance || 'action',
            status: partial?.status || 'sourcing',
            quantity: partial?.quantity ?? 1,
            vendor: partial?.vendor || '',
            ownerDept: partial?.ownerDept || 'Art & Props',
            storageLocation: partial?.storageLocation || '',
            condition: partial?.condition || 'good',
            costEstimate: partial?.costEstimate ?? 0,
            costActual: partial?.costActual ?? 0,
            description: partial?.description || '',
            continuityNotes: partial?.continuityNotes || '',
            linkedCharacterIds: partial?.linkedCharacterIds || [],
            linkedSceneIds: partial?.linkedSceneIds || [],
            checkLog: [],
          };
          const scenes =
            item.linkedSceneIds.length > 0
              ? p.scenes.map((s) =>
                  item.linkedSceneIds.includes(s.id) && !s.propIds.includes(id)
                    ? { ...s, propIds: [...s.propIds, id] }
                    : s
                )
              : p.scenes;
          return { ...p, props: [...p.props, item], scenes };
        },
        { activity: { label: `Added asset "${partial?.name || 'New Asset'}"`, kind: 'prop', targetId: id } }
      );
      return id;
    },

    updateProp: (id, patch) =>
      mutateProject((p) => {
        const props = p.props.map((pr) => (pr.id === id ? { ...pr, ...patch } : pr));
        let scenes = p.scenes;
        if (patch.linkedSceneIds) {
          scenes = p.scenes.map((s) => {
            const has = s.propIds.includes(id);
            const shouldHave = patch.linkedSceneIds!.includes(s.id);
            if (has === shouldHave) return s;
            return {
              ...s,
              propIds: shouldHave ? [...s.propIds, id] : s.propIds.filter((pid) => pid !== id),
            };
          });
        }
        return { ...p, props, scenes };
      }),

    deleteProp: (id) =>
      mutateProject((p) => ({
        ...p,
        props: p.props.filter((pr) => pr.id !== id),
        scenes: p.scenes.map((s) => ({ ...s, propIds: s.propIds.filter((pid) => pid !== id) })),
        shots: p.shots.map((sh) => ({ ...sh, propIds: sh.propIds.filter((pid) => pid !== id) })),
      })),

    addPropLog: (propId, entry) =>
      mutateProject((p) => ({
        ...p,
        props: p.props.map((pr) =>
          pr.id === propId
            ? {
                ...pr,
                checkLog: [
                  { id: makeId('pl'), date: new Date().toISOString().slice(0, 10), ...entry },
                  ...pr.checkLog,
                ],
              }
            : pr
        ),
      })),

    addLocation: (partial) => {
      const id = makeId('loc');
      const palette = ['#1e656d', '#c84b31', '#c98512', '#6b4e96', '#2f7454', '#0e8599'];
      mutateProject(
        (p) => ({
          ...p,
          locations: [
            ...p.locations,
            {
              id,
              name: partial?.name || 'New Location',
              scriptName: (partial?.scriptName || partial?.name || 'NEW LOCATION').toUpperCase(),
              type: partial?.type || 'exterior',
              address: partial?.address || '',
              city: partial?.city || '',
              coordinates: partial?.coordinates || '',
              ownerName: partial?.ownerName || '',
              ownerPhone: partial?.ownerPhone || '',
              ownerEmail: partial?.ownerEmail || '',
              dailyFee: partial?.dailyFee ?? 0,
              permitCost: partial?.permitCost ?? 0,
              permitStatus: partial?.permitStatus || 'scouting',
              bestLightTime: partial?.bestLightTime || '',
              powerNotes: partial?.powerNotes || '',
              soundNotes: partial?.soundNotes || '',
              parkingNotes: partial?.parkingNotes || '',
              weatherBackup: partial?.weatherBackup || '',
              accessRestrictions: partial?.accessRestrictions || '',
              riskLevel: partial?.riskLevel || 'low',
              description: partial?.description || '',
              photosNote: partial?.photosNote || '',
              color: partial?.color || palette[p.locations.length % palette.length],
            },
          ],
        }),
        { activity: { label: `Added location "${partial?.name || 'New Location'}"`, kind: 'location', targetId: id } }
      );
      return id;
    },

    updateLocation: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        locations: p.locations.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      })),

    deleteLocation: (id) =>
      mutateProject((p) => ({
        ...p,
        locations: p.locations.filter((l) => l.id !== id),
        scenes: p.scenes.map((s) => (s.locationId === id ? { ...s, locationId: null } : s)),
      })),

    addActor: (partial) => {
      const id = makeId('act');
      const palette = ['#1e656d', '#c84b31', '#c98512', '#6b4e96', '#2f7454'];
      mutateProject(
        (p) => {
          const actor: Actor = {
            id,
            name: partial?.name || 'New Actor',
            roleCharacterIds: partial?.roleCharacterIds || [],
            status: partial?.status || 'shortlisted',
            email: partial?.email || '',
            phone: partial?.phone || '',
            agent: partial?.agent || '',
            dayRate: partial?.dayRate ?? 0,
            currency: p.meta.currency || 'USD',
            availability: partial?.availability || '',
            unavailableDates: partial?.unavailableDates || [],
            unionStatus: partial?.unionStatus || '',
            sizes: partial?.sizes || '',
            locationCity: partial?.locationCity || '',
            bio: partial?.bio || '',
            rehearsalNotes: partial?.rehearsalNotes || '',
            specialSkills: partial?.specialSkills || [],
            color: partial?.color || palette[p.actors.length % palette.length],
          };
          const characters =
            actor.roleCharacterIds.length > 0
              ? p.characters.map((c) => (actor.roleCharacterIds.includes(c.id) ? { ...c, actorId: id } : c))
              : p.characters;
          return { ...p, actors: [...p.actors, actor], characters };
        },
        { activity: { label: `Added actor "${partial?.name || 'New Actor'}"`, kind: 'actor', targetId: id } }
      );
      return id;
    },

    updateActor: (id, patch) =>
      mutateProject((p) => {
        const actors = p.actors.map((a) => (a.id === id ? { ...a, ...patch } : a));
        let characters = p.characters;
        if (patch.roleCharacterIds) {
          characters = p.characters.map((c) => {
            if (patch.roleCharacterIds!.includes(c.id)) return { ...c, actorId: id };
            if (c.actorId === id) return { ...c, actorId: null };
            return c;
          });
        }
        return { ...p, actors, characters };
      }),

    deleteActor: (id) =>
      mutateProject((p) => ({
        ...p,
        actors: p.actors.filter((a) => a.id !== id),
        characters: p.characters.map((c) => (c.actorId === id ? { ...c, actorId: null } : c)),
      })),

    addCrew: (partial) => {
      const id = makeId('crew');
      mutateProject(
        (p) => ({
          ...p,
          crew: [
            ...p.crew,
            {
              id,
              name: partial?.name || 'New Crew Member',
              role: partial?.role || 'Assistant',
              department: partial?.department || 'Production',
              isDeptHead: partial?.isDeptHead ?? false,
              email: partial?.email || '',
              phone: partial?.phone || '',
              dayRate: partial?.dayRate ?? 0,
              status: partial?.status || 'contacted',
              availability: partial?.availability || '',
              equipment: partial?.equipment || '',
              assignedSceneIds: partial?.assignedSceneIds || [],
              notes: partial?.notes || '',
            },
          ],
        }),
        { activity: { label: `Added crew "${partial?.name || 'New Crew Member'}"`, kind: 'crew', targetId: id } }
      );
      return id;
    },

    updateCrew: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        crew: p.crew.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      })),

    deleteCrew: (id) =>
      mutateProject((p) => ({
        ...p,
        crew: p.crew.filter((c) => c.id !== id),
        shootDays: p.shootDays.map((d) => ({ ...d, crewCallIds: d.crewCallIds.filter((cid) => cid !== id) })),
      })),

    addShot: (partial) => {
      const id = makeId('sh');
      mutateProject((p) => {
        const sceneId = partial?.sceneId || p.scenes[0]?.id || '';
        const sc = p.scenes.find((s) => s.id === sceneId);
        const existingInScene = p.shots.filter((sh) => sh.sceneId === sceneId).length;
        const letter = String.fromCharCode(65 + (existingInScene % 26));
        return {
          ...p,
          shots: [
            ...p.shots,
            {
              id,
              sceneId,
              shotNumber: partial?.shotNumber || `${sc?.number || '1'}${letter}`,
              type: partial?.type || 'MS',
              angle: partial?.angle || 'Eye Level',
              movement: partial?.movement || 'Static',
              lensMm: partial?.lensMm || '35mm',
              fps: partial?.fps || '24',
              durationSec: partial?.durationSec ?? 8,
              rig: partial?.rig || 'Tripod',
              description: partial?.description || '',
              audioNote: partial?.audioNote || '',
              lightingNote: partial?.lightingNote || '',
              blockingPreset: partial?.blockingPreset || 'thirds_left',
              status: partial?.status || 'planned',
              characterIds: partial?.characterIds || [],
              propIds: partial?.propIds || [],
            },
          ],
        };
      });
      return id;
    },

    updateShot: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        shots: p.shots.map((sh) => (sh.id === id ? { ...sh, ...patch } : sh)),
      })),

    deleteShot: (id) =>
      mutateProject((p) => ({ ...p, shots: p.shots.filter((sh) => sh.id !== id) })),

    addShootDay: (partial) => {
      const id = makeId('day');
      mutateProject(
        (p) => {
          const dayNum = p.shootDays.length + 1;
          return {
            ...p,
            shootDays: [
              ...p.shootDays,
              {
                id,
                dayNumber: partial?.dayNumber || dayNum,
                date: partial?.date || '',
                title: partial?.title || `Shoot Day ${dayNum}`,
                unit: partial?.unit || 'Main Unit',
                generalCallTime: partial?.generalCallTime || '07:00',
                sunrise: partial?.sunrise || '06:30',
                sunset: partial?.sunset || '18:15',
                weatherNote: partial?.weatherNote || '',
                basecamp: partial?.basecamp || '',
                hospital: partial?.hospital || '',
                parkingNote: partial?.parkingNote || '',
                specialNotes: partial?.specialNotes || '',
                sceneIds: partial?.sceneIds || [],
                crewCallIds: partial?.crewCallIds || [],
                castCallTimes: partial?.castCallTimes || {},
                status: partial?.status || 'planned',
              },
            ],
          };
        },
        { activity: { label: 'Added new Shoot Day to stripboard', kind: 'shoot_day', targetId: id } }
      );
      return id;
    },

    updateShootDay: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        shootDays: p.shootDays.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      })),

    deleteShootDay: (id) =>
      mutateProject((p) => ({
        ...p,
        shootDays: p.shootDays.filter((d) => d.id !== id),
        scenes: p.scenes.map((s) => (s.shootDayId === id ? { ...s, shootDayId: null } : s)),
      })),

    assignSceneToShootDay: (sceneId, shootDayId, insertIndex) =>
      mutateProject((p) => {
        const shootDays = p.shootDays.map((d) => {
          const filtered = d.sceneIds.filter((id) => id !== sceneId);
          if (d.id !== shootDayId) return { ...d, sceneIds: filtered };
          if (typeof insertIndex === 'number' && insertIndex >= 0) {
            filtered.splice(insertIndex, 0, sceneId);
          } else {
            filtered.push(sceneId);
          }
          return { ...d, sceneIds: filtered };
        });
        const scenes = p.scenes.map((s) => (s.id === sceneId ? { ...s, shootDayId } : s));
        return { ...p, shootDays, scenes };
      }),

    addBudgetItem: (partial) => {
      const id = makeId('bg');
      mutateProject((p) => ({
        ...p,
        budgetItems: [
          ...p.budgetItems,
          {
            id,
            category: partial?.category || 'Camera & Lighting',
            name: partial?.name || 'New Line Item',
            unit: partial?.unit || 'flat',
            quantity: partial?.quantity ?? 1,
            unitCost: partial?.unitCost ?? 0,
            actualCost: partial?.actualCost ?? 0,
            vendor: partial?.vendor || '',
            status: partial?.status || 'estimated',
            notes: partial?.notes || '',
          },
        ],
      }));
      return id;
    },

    updateBudgetItem: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        budgetItems: p.budgetItems.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      })),

    deleteBudgetItem: (id) =>
      mutateProject((p) => ({ ...p, budgetItems: p.budgetItems.filter((b) => b.id !== id) })),

    setBudgetRates: (contingency, tax) =>
      mutateProject((p) => ({ ...p, budgetContingencyPercent: contingency, budgetTaxPercent: tax })),

    addBeat: (partial) => {
      const id = makeId('beat');
      const palette = ['#1e656d', '#c84b31', '#c98512', '#6b4e96', '#2f7454'];
      mutateProject((p) => ({
        ...p,
        beats: [
          ...p.beats,
          {
            id,
            title: partial?.title || 'New Story Beat',
            act: partial?.act || 2,
            template: partial?.template || p.meta.beatTemplate,
            targetPercent: partial?.targetPercent ?? 50,
            summary: partial?.summary || '',
            sceneIds: partial?.sceneIds || [],
            status: partial?.status || 'idea',
            color: partial?.color || palette[p.beats.length % palette.length],
          },
        ],
      }));
      return id;
    },

    updateBeat: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        beats: p.beats.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      })),

    deleteBeat: (id) =>
      mutateProject((p) => ({
        ...p,
        beats: p.beats.filter((b) => b.id !== id),
      })),

    addDocument: (partial) => {
      const id = makeId('doc');
      mutateProject((p) => ({
        ...p,
        documents: [
          {
            id,
            title: partial?.title || 'Untitled Document',
            category: partial?.category || 'general',
            content: partial?.content || '',
            htmlContent: partial?.htmlContent || plainTextToHtml(partial?.content || ''),
            pageMode: partial?.pageMode || 'page',
            versions: [],
            activeVersionColor: '#3b82f6',
            tags: partial?.tags || [],
            linkedEntityRefs: partial?.linkedEntityRefs || [],
            favorite: partial?.favorite ?? false,
            updatedAt: new Date().toISOString(),
          },
          ...p.documents,
        ],
      }));
      set({ selectedDocId: id });
      // Directly create the live Google Doc inside Drive when connected (no separate manual link!)
      if (hasGoogleDocsToken()) {
        void get().provisionGoogleDocForDocument(id);
      }
      return id;
    },

    updateDocument: (id, patch) => {
      mutateProject(
        (p) => ({
          ...p,
          documents: p.documents.map((d) =>
            d.id === id ? { ...d, ...patch, updatedAt: new Date().toISOString() } : d
          ),
        }),
        { recordHistory: false }
      );
      // Quietly push edits to the live linked Google Doc inside "CineCore Studio / <Project>" when Drive session is active
      if (
        hasGoogleDocsToken() &&
        (patch.htmlContent !== undefined || patch.content !== undefined || patch.title !== undefined)
      ) {
        const key = `gdoc_${id}`;
        const win = window as unknown as Record<string, ReturnType<typeof setTimeout> | undefined>;
        if (win[key]) clearTimeout(win[key]);
        win[key] = setTimeout(() => {
          void (async () => {
            const curProj = get().projects.find((p) => p.id === get().activeProjectId);
            const doc = curProj?.documents.find((d) => d.id === id);
            if (!curProj || !doc || !doc.googleDocId || !hasGoogleDocsToken()) return;
            const folder = await ensureProjectDriveFolder(curProj.meta.title, curProj.googleDriveFolderId);
            const html = sanitizeDocHtml(doc.htmlContent || plainTextToHtml(doc.content || ''));
            const pushed = await pushCineCoreDocToGoogle({
              docId: doc.googleDocId,
              title: doc.title || 'Untitled Document',
              htmlContent: html,
              folderId: folder.id,
            });
            const syncedAt = pushed.modifiedTime || new Date().toISOString();
            mutateProject(
              (p) =>
                p.id === curProj.id
                  ? {
                      ...p,
                      googleDriveFolderId: folder.id,
                      googleDriveFolderUrl: folder.url,
                      documents: p.documents.map((d) =>
                        d.id === id ? { ...d, googleDocSyncedAt: syncedAt } : d
                      ),
                    }
                  : p,
              { recordHistory: false }
            );
          })().catch(() => {});
        }, 2200);
      }
    },

    checkAndPullGoogleDoc: async (docId) => {
      if (!hasGoogleDocsToken()) return;
      const proj = get().projects.find((p) => p.id === get().activeProjectId);
      const doc = proj?.documents.find((d) => d.id === docId);
      if (!proj || !doc || !doc.googleDocId) return;
      try {
        const meta = await getGoogleDocMeta(doc.googleDocId);
        if (!meta) return;
        // Propagate Drive Trash deletions back into CineCore (Undo remains available)
        if (meta.trashed && doc.googleDocSyncedAt) {
          const user = useAuthStore.getState().user;
          mutateProject((p) => ({ ...p, documents: p.documents.filter((d) => d.id !== docId) }));
          if (user && isSupabaseConfigured) {
            deleteCloudDocLink(proj.id, docId, user.uid).catch(() => {});
          }
          if (get().selectedDocId === docId) {
            const refreshed = get().projects.find((p) => p.id === proj.id);
            set({ selectedDocId: refreshed?.documents[0]?.id || null });
          }
          get().showToast(`"${doc.title}" was moved to Trash in Google Drive`, 'info');
          return;
        }
        if (!meta.modifiedTime) return;
        const remoteMs = Date.parse(meta.modifiedTime);
        const localSyncMs = doc.googleDocSyncedAt ? Date.parse(doc.googleDocSyncedAt) : 0;
        // Only auto-pull when Drive has a genuinely newer revision (>2.5s buffer)
        if (!Number.isFinite(remoteMs) || (localSyncMs > 0 && remoteMs <= localSyncMs + 2500)) {
          return;
        }
        const pulled = await pullGoogleDocHtml(doc.googleDocId);
        const plain = htmlToPlainText(pulled.html);
        const newSyncedAt = pulled.modifiedTime || meta.modifiedTime;
        mutateProject(
          (p) =>
            p.id === proj.id
              ? {
                  ...p,
                  documents: p.documents.map((d) =>
                    d.id === docId
                      ? {
                          ...d,
                          htmlContent: pulled.html,
                          content: plain,
                          ...(pulled.title ? { title: pulled.title } : {}),
                          googleDocSyncedAt: newSyncedAt,
                          updatedAt: new Date().toISOString(),
                        }
                      : d
                  ),
                }
              : p,
          { recordHistory: false }
        );
        get().showToast(`Updated "${pulled.title || doc.title}" from Google Drive`, 'info');
      } catch {
        // Silent in background — never disturb writing flow
      }
    },

    provisionGoogleDocForDocument: async (docId) => {
      const user = useAuthStore.getState().user;
      if (!user || !hasGoogleDocsToken()) return;
      const proj = get().projects.find((p) => p.id === get().activeProjectId);
      const doc = proj?.documents.find((d) => d.id === docId);
      if (!proj || !doc || doc.googleDocId) return;
      try {
        const folder = await ensureProjectDriveFolder(proj.meta.title, proj.googleDriveFolderId);
        const html = sanitizeDocHtml(doc.htmlContent || plainTextToHtml(doc.content || ''));
        const created = await createGoogleDocFromCineCore({
          title: doc.title || 'Untitled Document',
          htmlContent: html,
          folderId: folder.id,
        });
        const nowIso = new Date().toISOString();
        mutateProject(
          (p) =>
            p.id === proj.id
              ? {
                  ...p,
                  googleDriveFolderId: folder.id,
                  googleDriveFolderUrl: folder.url,
                  documents: p.documents.map((d) =>
                    d.id === docId
                      ? { ...d, googleDocId: created.id, googleDocUrl: created.url, googleDocSyncedAt: nowIso }
                      : d
                  ),
                }
              : p,
          { recordHistory: false }
        );
        get().showToast(`Created live Google Doc for "${doc.title}"`, 'success');
      } catch {
        // Stay silent on background creation — user can retry from Drive button
      }
    },

    duplicateDocument: (id) => {
      const cur = get().projects.find((p) => p.id === get().activeProjectId);
      const orig = cur?.documents.find((d) => d.id === id);
      if (!orig) return null;
      const newId = makeId('doc');
      const copy: WritingDocument = {
        ...JSON.parse(JSON.stringify(orig)),
        id: newId,
        title: `${orig.title} (Copy)`,
        favorite: false,
        updatedAt: new Date().toISOString(),
      };
      mutateProject((p) => ({ ...p, documents: [copy, ...p.documents] }));
      set({ selectedDocId: newId });
      get().showToast(`Duplicated "${orig.title}"`, 'info');
      return newId;
    },

    deleteDocument: (id) => {
      const proj = get().projects.find((p) => p.id === get().activeProjectId);
      const doc = proj?.documents.find((d) => d.id === id);
      const user = useAuthStore.getState().user;
      // Propagate delete to Google Drive Trash (reversible) & Supabase link index
      if (doc?.googleDocId && hasGoogleDocsToken()) {
        trashGoogleDoc(doc.googleDocId).catch(() => {});
      }
      if (proj && user && isSupabaseConfigured) {
        deleteCloudDocLink(proj.id, id, user.uid).catch(() => {});
      }
      mutateProject((p) => ({ ...p, documents: p.documents.filter((d) => d.id !== id) }));
      if (get().selectedDocId === id) {
        const cur = get().projects.find((p) => p.id === get().activeProjectId);
        set({ selectedDocId: cur?.documents[0]?.id || null });
      }
    },

    saveDocumentVersion: (docId, label, note = '', color = '#3b82f6') => {
      const cur = get().projects.find((p) => p.id === get().activeProjectId);
      const doc = cur?.documents.find((d) => d.id === docId);
      if (!doc) return null;
      const existing = doc.versions || [];
      const nextNum = existing.reduce((m, v) => Math.max(m, v.versionNumber), 0) + 1;
      const id = makeId('dv');
      const entry = {
        id,
        versionNumber: nextNum,
        label: (label || '').trim() || `Version ${nextNum}`,
        note: note.trim(),
        color,
        createdAt: new Date().toISOString(),
        htmlContent: doc.htmlContent || '',
        content: doc.content || '',
        wordCount: countWords(doc.content || ''),
      };
      mutateProject(
        (p) => ({
          ...p,
          documents: p.documents.map((d) =>
            d.id === docId
              ? {
                  ...d,
                  activeVersionId: id,
                  activeVersionColor: color,
                  versions: [entry, ...(d.versions || [])].slice(0, 40),
                }
              : d
          ),
        }),
        { activity: { label: `Created ${entry.label} of "${doc.title}"`, kind: 'doc', targetId: docId } }
      );
      get().showToast(`Created ${entry.label} (${entry.wordCount} words)`, 'success');
      return id;
    },

    updateDocumentVersionColor: (docId, versionId, color) => {
      mutateProject((p) => ({
        ...p,
        documents: p.documents.map((d) =>
          d.id === docId
            ? {
                ...d,
                ...(d.activeVersionId === versionId ? { activeVersionColor: color } : {}),
                versions: (d.versions || []).map((v) => (v.id === versionId ? { ...v, color } : v)),
              }
            : d
        ),
      }));
    },

    openDocumentVersion: (docId, versionId) => {
      let openedLabel = 'version';
      mutateProject(
        (p) => ({
          ...p,
          documents: p.documents.map((d) => {
            if (d.id !== docId) return d;
            const list = [...(d.versions || [])];
            const target = list.find((v) => v.id === versionId);
            if (!target) return d;
            openedLabel = target.label;

            // Auto-save current live edits into the previously active version before switching
            if (d.activeVersionId && d.activeVersionId !== versionId) {
              const prevIdx = list.findIndex((v) => v.id === d.activeVersionId);
              if (prevIdx >= 0) {
                list[prevIdx] = {
                  ...list[prevIdx],
                  htmlContent: d.htmlContent || '',
                  content: d.content || '',
                  wordCount: countWords(d.content || ''),
                };
              }
            } else if (!d.activeVersionId && (d.content || '').trim().length > 0) {
              const nextNum = list.reduce((m, v) => Math.max(m, v.versionNumber), 0) + 1;
              list.unshift({
                id: makeId('dv'),
                versionNumber: nextNum,
                label: `Version ${nextNum}`,
                note: 'Auto-saved before switching versions',
                color: d.activeVersionColor || '#94a3b8',
                createdAt: new Date().toISOString(),
                htmlContent: d.htmlContent || '',
                content: d.content || '',
                wordCount: countWords(d.content || ''),
              });
            }

            return {
              ...d,
              versions: list,
              activeVersionId: target.id,
              activeVersionColor: target.color || d.activeVersionColor,
              htmlContent: target.htmlContent,
              content: target.content,
              updatedAt: new Date().toISOString(),
            };
          }),
        }),
        { activity: { label: `Opened ${openedLabel}`, kind: 'doc', targetId: docId } }
      );
      get().showToast(`Opened ${openedLabel} (previous edits auto-saved)`, 'success');
    },

    restoreDocumentVersion: (docId, versionId) => {
      get().openDocumentVersion(docId, versionId);
    },

    deleteDocumentVersion: (docId, versionId) => {
      mutateProject((p) => ({
        ...p,
        documents: p.documents.map((d) =>
          d.id === docId
            ? { ...d, versions: (d.versions || []).filter((v) => v.id !== versionId) }
            : d
        ),
      }));
    },

    setActTitle: (act, title) => {
      mutateProject((p) => ({
        ...p,
        actTitles: {
          ...(p.actTitles || {}),
          [act]: title,
        },
      }));
    },

    ensureStoryFlow: () => {
      const cur = get().projects.find((p) => p.id === get().activeProjectId);
      if (!cur || (cur.storyFlow && cur.storyFlow.length > 0)) return;
      mutateProject((p) => ({ ...p, storyFlow: createDefaultStoryFlow() }), { recordHistory: false });
    },

    addStoryFlowStage: (partial) => {
      const id = makeId('sf');
      mutateProject((p) => {
        const current = p.storyFlow && p.storyFlow.length > 0 ? p.storyFlow : createDefaultStoryFlow();
        const colors = ['#0ea5a4', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#f97316', '#10b981', '#ec4899'];
        return {
          ...p,
          storyFlow: [
            ...current,
            {
              id,
              stageKey: partial?.stageKey || 'custom',
              label: partial?.label || 'New Stage',
              subtitle: partial?.subtitle || 'Turning Point',
              level: partial?.level ?? 0,
              stakes: partial?.stakes ?? 5,
              summary: partial?.summary || '',
              change: partial?.change || 'Before → After',
              color: partial?.color || colors[current.length % colors.length],
              linkedSceneIds: partial?.linkedSceneIds || [],
            },
          ],
        };
      });
      return id;
    },

    updateStoryFlowStage: (stageId, patch) => {
      mutateProject((p) => {
        const current = p.storyFlow && p.storyFlow.length > 0 ? p.storyFlow : createDefaultStoryFlow();
        return {
          ...p,
          storyFlow: current.map((st) => (st.id === stageId ? { ...st, ...patch } : st)),
        };
      });
    },

    deleteStoryFlowStage: (stageId) => {
      mutateProject((p) => ({
        ...p,
        storyFlow: (p.storyFlow || []).filter((st) => st.id !== stageId),
      }));
    },

    moveStoryFlowStage: (stageId, direction) => {
      mutateProject((p) => {
        const list = [...(p.storyFlow && p.storyFlow.length > 0 ? p.storyFlow : createDefaultStoryFlow())];
        const idx = list.findIndex((s) => s.id === stageId);
        if (idx < 0) return p;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= list.length) return p;
        const [item] = list.splice(idx, 1);
        list.splice(swapIdx, 0, item);
        return { ...p, storyFlow: list };
      });
    },

    toggleSceneInStoryFlowStage: (stageId, sceneId) => {
      mutateProject((p) => {
        const current = p.storyFlow && p.storyFlow.length > 0 ? p.storyFlow : createDefaultStoryFlow();
        return {
          ...p,
          storyFlow: current.map((st) => {
            if (st.id !== stageId) return st;
            const has = st.linkedSceneIds.includes(sceneId);
            return {
              ...st,
              linkedSceneIds: has
                ? st.linkedSceneIds.filter((id) => id !== sceneId)
                : [...st.linkedSceneIds, sceneId],
            };
          }),
        };
      });
    },

    createSceneFromStoryFlow: (stageId) => {
      const proj = get().projects.find((p) => p.id === get().activeProjectId);
      const list = proj?.storyFlow && proj.storyFlow.length > 0 ? proj.storyFlow : [];
      const stage = list.find((s) => s.id === stageId);
      if (!stage) return null;
      const act: 1 | 2 | 3 =
        stage.stageKey === 'setting' || stage.stageKey === 'want'
          ? 1
          : stage.stageKey === 'final_result' || stage.stageKey === 'conclusion'
          ? 3
          : 2;
      const titleHint = stage.selectedChoices?.[0] || stage.label;
      const newSceneId = get().addScene({
        act,
        title: titleHint,
        synopsis: stage.summary || '',
        color: stage.color,
      });
      get().toggleSceneInStoryFlowStage(stageId, newSceneId);
      set({ selectedSceneId: newSceneId, activePage: 'screenplay' });
      get().showToast(`Created Scene linked to "${stage.label}"`, 'success');
      return newSceneId;
    },

    addDynamicLink: (input) => {
      const id = makeId('dl');
      mutateProject(
        (p) => ({
          ...p,
          customLinks: [
            ...(p.customLinks || []),
            {
              id,
              from: input.from,
              to: input.to,
              preset: input.preset,
              label: input.label.trim() || input.preset,
              color: input.color,
              style: input.style || 'solid',
              thickness: input.thickness ?? (input.preset === 'love' ? 3 : 2),
              directed: input.directed ?? false,
              bidirectional: input.bidirectional ?? false,
              note: input.note || '',
              createdAt: new Date().toISOString(),
            },
          ],
        }),
        { activity: { label: `Linked "${input.label}" on Dynamic Links board`, kind: 'system' } }
      );
      return id;
    },

    updateDynamicLink: (linkId, patch) => {
      mutateProject((p) => ({
        ...p,
        customLinks: (p.customLinks || []).map((l) => (l.id === linkId ? { ...l, ...patch } : l)),
      }));
    },

    deleteDynamicLink: (linkId) => {
      mutateProject((p) => ({
        ...p,
        customLinks: (p.customLinks || []).filter((l) => l.id !== linkId),
      }));
    },

    setDynamicLinkPosition: (nodeKey, pos) => {
      mutateProject(
        (p) => ({
          ...p,
          customLinkPositions: {
            ...(p.customLinkPositions || {}),
            [nodeKey]: pos,
          },
        }),
        { recordHistory: false }
      );
    },

    setDynamicLinkPositionsBatch: (positions) => {
      mutateProject(
        (p) => ({
          ...p,
          customLinkPositions: { ...(p.customLinkPositions || {}), ...positions },
        }),
        { recordHistory: false }
      );
    },

    autoMapDynamicLinks: () => {
      let added = 0;
      mutateProject((p) => {
        const existing = [...(p.customLinks || [])];
        const hasPair = (fk: string, fi: string, tk: string, ti: string) =>
          existing.some(
            (l) =>
              (l.from.kind === fk && l.from.id === fi && l.to.kind === tk && l.to.id === ti) ||
              (l.from.kind === tk && l.from.id === ti && l.to.kind === fk && l.to.id === fi)
          );

        const pushIfNew = (link: Omit<DynamicLink, 'id' | 'createdAt'>) => {
          if (hasPair(link.from.kind, link.from.id, link.to.kind, link.to.id)) return;
          existing.push({ ...link, id: makeId('dl'), createdAt: new Date().toISOString() });
          added += 1;
        };

        // Act <-> Scene links
        for (const sc of p.scenes) {
          pushIfNew({
            from: { kind: 'act', id: String(sc.act) },
            to: { kind: 'scene', id: sc.id },
            preset: 'story_link',
            label: `Act ${sc.act}`,
            color: '#0ea5a4',
            style: 'solid',
            thickness: 1.8,
            directed: true,
            note: `Scene ${sc.number} takes place in Act ${sc.act}.`,
          });
          // Character <-> Scene links
          for (const cid of sc.characterIds) {
            pushIfNew({
              from: { kind: 'character', id: cid },
              to: { kind: 'scene', id: sc.id },
              preset: 'story_link',
              label: 'Appears in',
              color: '#3b82f6',
              style: 'dashed',
              thickness: 1.6,
              directed: true,
              note: '',
            });
          }
        }

        // Character existing relationships -> Dynamic Links (preserving love/red!)
        for (const ch of p.characters) {
          for (const rel of ch.relationships || []) {
            const relType = (rel.relationType || '').toLowerCase();
            const isLove = rel.dynamic === 'romantic' || /love|romanc|crush|partner|spouse|wife|husband/.test(relType);
            const isRival = rel.dynamic === 'rival' || /rival|enem|nemes|foe/.test(relType);
            const isFamily = rel.dynamic === 'family' || /famil|sister|brother|mother|father|parent|child|sibling/.test(relType);
            const isConflict = rel.dynamic === 'conflict' || /conflict|tension|feud/.test(relType);
            const isBetray = /betray|traitor|deceiv/.test(relType);
            const preset: RelationPreset = isLove
              ? 'love'
              : isRival
              ? 'rivalry'
              : isFamily
              ? 'family'
              : isBetray
              ? 'betrayal'
              : isConflict
              ? 'conflict'
              : 'alliance';
            const color = isLove
              ? '#ef4444'
              : isRival
              ? '#f97316'
              : isFamily
              ? '#10b981'
              : isBetray
              ? '#8b5cf6'
              : isConflict
              ? '#e11d48'
              : '#3b82f6';
            pushIfNew({
              from: { kind: 'character', id: ch.id },
              to: { kind: 'character', id: rel.targetCharacterId },
              preset,
              label: rel.relationType || (isLove ? 'Love' : rel.dynamic || 'Bond'),
              color,
              style: isRival || isConflict ? 'dashed' : isBetray ? 'dotted' : 'solid',
              thickness: isLove ? 3.5 : 2.2,
              directed: false,
              bidirectional: true,
              note: rel.description || '',
            });
          }
        }

        // Story Flow <-> linked Scenes
        for (const st of p.storyFlow || []) {
          for (const sid of st.linkedSceneIds || []) {
            pushIfNew({
              from: { kind: 'flow', id: st.id },
              to: { kind: 'scene', id: sid },
              preset: 'story_link',
              label: st.label,
              color: st.color || '#8b5cf6',
              style: 'solid',
              thickness: 2,
              directed: true,
              note: st.change || '',
            });
          }
        }

        return { ...p, customLinks: existing };
      });
      if (added > 0) {
        get().showToast(`Mapped ${added} dynamic link(s) from your project`, 'success');
      } else {
        get().showToast('All script links are already on the board', 'info');
      }
      return added;
    },

    addTask: (partial) => {
      const id = makeId('tk');
      mutateProject((p) => ({
        ...p,
        tasks: [
          {
            id,
            title: partial?.title || 'New Production Task',
            description: partial?.description || '',
            status: partial?.status || 'todo',
            priority: partial?.priority || 'medium',
            department: partial?.department || 'Production',
            dueDate: partial?.dueDate || '',
            assigneeName: partial?.assigneeName || '',
            linkedRef: partial?.linkedRef,
            createdAt: new Date().toISOString(),
          },
          ...p.tasks,
        ],
      }));
      return id;
    },

    updateTask: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        tasks: p.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      })),

    deleteTask: (id) =>
      mutateProject((p) => ({ ...p, tasks: p.tasks.filter((t) => t.id !== id) })),

    addContinuity: (partial) => {
      const id = makeId('cn');
      mutateProject((p) => ({
        ...p,
        continuity: [
          {
            id,
            sceneId: partial?.sceneId || p.scenes[0]?.id || '',
            category: partial?.category || 'prop',
            note: partial?.note || '',
            severity: partial?.severity || 'info',
            resolved: partial?.resolved ?? false,
            updatedAt: new Date().toISOString(),
          },
          ...p.continuity,
        ],
      }));
      return id;
    },

    updateContinuity: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        continuity: p.continuity.map((c) =>
          c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
        ),
      })),

    deleteContinuity: (id) =>
      mutateProject((p) => ({ ...p, continuity: p.continuity.filter((c) => c.id !== id) })),

    createSnapshot: (name, note, color = '#3b82f6') => {
      const label = name.trim() || `Draft ${get().projects.find((p) => p.id === get().activeProjectId)?.snapshots.length ? get().projects.find((p) => p.id === get().activeProjectId)!.snapshots.length + 1 : 1}`;
      mutateProject(
        (p) => {
          const wordCount = p.scenes.reduce((s, sc) => s + getSceneWordCount(sc), 0);
          const eighths = p.scenes.reduce((s, sc) => s + getSceneEighths(sc), 0);
          const finalName = name.trim() || `Draft ${p.snapshots.length + 1}`;
          const snap = {
            id: makeId('snap'),
            name: finalName,
            note,
            color,
            createdAt: new Date().toISOString(),
            sceneCount: p.scenes.length,
            wordCount,
            estimatedPages: Math.round((eighths / 8) * 10) / 10,
            scenes: JSON.parse(JSON.stringify(p.scenes)),
          };
          return {
            ...p,
            activeDraftId: snap.id,
            meta: { ...p.meta, draftName: finalName, activeDraftColor: color },
            snapshots: [snap, ...p.snapshots],
          };
        },
        { activity: { label: `Created draft "${label}"`, kind: 'system' } }
      );
      get().showToast(`Created draft "${label}"`, 'success');
      const user = useAuthStore.getState().user;
      const proj = get().projects.find((p) => p.id === get().activeProjectId);
      const latestSnap = proj?.snapshots[0];
      const snapEpoch = syncEpoch;
      if (user && proj && latestSnap && isSupabaseConfigured && get().activeOwnerUid === user.uid) {
        upsertCloudProject(user.uid, proj)
          .then(() => {
            if (snapEpoch !== syncEpoch || useAuthStore.getState().user?.uid !== user.uid) return;
            return saveCloudSnapshot(user.uid, proj.id, latestSnap);
          })
          .catch(() => {});
      }
    },

    updateSnapshotColor: (snapshotId, color) => {
      mutateProject((p) => ({
        ...p,
        ...(p.activeDraftId === snapshotId ? { meta: { ...p.meta, activeDraftColor: color } } : {}),
        snapshots: p.snapshots.map((s) => (s.id === snapshotId ? { ...s, color } : s)),
      }));
    },

    openDraft: (snapshotId) => {
      let openedName = 'draft';
      mutateProject(
        (p) => {
          const list = [...p.snapshots];
          const target = list.find((s) => s.id === snapshotId);
          if (!target) return p;
          openedName = target.name;

          // Auto-save live script edits into previously active draft before switching
          if (p.activeDraftId && p.activeDraftId !== snapshotId) {
            const prevIdx = list.findIndex((s) => s.id === p.activeDraftId);
            if (prevIdx >= 0) {
              const wc = p.scenes.reduce((s, sc) => s + getSceneWordCount(sc), 0);
              const eg = p.scenes.reduce((s, sc) => s + getSceneEighths(sc), 0);
              list[prevIdx] = {
                ...list[prevIdx],
                sceneCount: p.scenes.length,
                wordCount: wc,
                estimatedPages: Math.round((eg / 8) * 10) / 10,
                scenes: JSON.parse(JSON.stringify(p.scenes)),
              };
            }
          } else if (!p.activeDraftId && p.scenes.length > 0) {
            const wc = p.scenes.reduce((s, sc) => s + getSceneWordCount(sc), 0);
            const eg = p.scenes.reduce((s, sc) => s + getSceneEighths(sc), 0);
            list.unshift({
              id: makeId('snap'),
              name: p.meta.draftName || `Draft ${list.length + 1}`,
              note: 'Auto-saved before switching drafts',
              color: p.meta.activeDraftColor || '#94a3b8',
              createdAt: new Date().toISOString(),
              sceneCount: p.scenes.length,
              wordCount: wc,
              estimatedPages: Math.round((eg / 8) * 10) / 10,
              scenes: JSON.parse(JSON.stringify(p.scenes)),
            });
          }

          return {
            ...p,
            activeDraftId: target.id,
            meta: {
              ...p.meta,
              draftName: target.name,
              activeDraftColor: target.color || p.meta.activeDraftColor,
            },
            snapshots: list,
            scenes: JSON.parse(JSON.stringify(target.scenes)),
          };
        },
        { activity: { label: `Opened draft "${openedName}"`, kind: 'system' } }
      );
      get().showToast(`Opened "${openedName}" (previous draft auto-saved)`, 'success');
    },

    restoreSnapshot: (snapshotId) => {
      get().openDraft(snapshotId);
    },

    deleteSnapshot: (snapshotId) =>
      mutateProject((p) => ({ ...p, snapshots: p.snapshots.filter((s) => s.id !== snapshotId) })),

    addSavedFilter: (preset) =>
      mutateProject((p) => ({
        ...p,
        savedFilters: [{ ...preset, id: makeId('sf') }, ...p.savedFilters],
      })),

    deleteSavedFilter: (id) =>
      mutateProject((p) => ({ ...p, savedFilters: p.savedFilters.filter((f) => f.id !== id) })),

    addAVScript: (partial) => {
      const id = makeId('av');
      mutateProject(
        (p) => ({
          ...p,
          avScripts: [
            {
              id,
              title: partial?.title || 'Untitled AV Script',
              format: partial?.format || 'Commercial',
              clientOrBrand: partial?.clientOrBrand || '',
              targetDurationSec: partial?.targetDurationSec ?? 60,
              status: partial?.status || 'draft',
              segments: partial?.segments || [
                {
                  id: makeId('avs'),
                  order: 1,
                  title: 'Opening Beat',
                  visual: '',
                  audio: '',
                  sfxMusic: '',
                  durationSec: 10,
                  shotType: 'WS',
                  notes: '',
                },
              ],
              updatedAt: new Date().toISOString(),
            },
            ...(p.avScripts || []),
          ],
        }),
        { activity: { label: `Created AV Script "${partial?.title || 'Untitled'}"`, kind: 'system' } }
      );
      return id;
    },

    updateAVScript: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        avScripts: (p.avScripts || []).map((a) =>
          a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a
        ),
      })),

    deleteAVScript: (id) =>
      mutateProject((p) => ({
        ...p,
        avScripts: (p.avScripts || []).filter((a) => a.id !== id),
      })),

    addLookbook: (partial) => {
      const id = makeId('lb');
      mutateProject(
        (p) => ({
          ...p,
          lookbooks: [
            {
              id,
              title: partial?.title || 'New Lookbook',
              category: partial?.category || 'Visual Tone',
              description: partial?.description || '',
              layout: partial?.layout || 'widescreen',
              palette: partial?.palette || ['#0f172a', '#f04e37', '#ff8a00', '#0ea5a4'],
              cards: partial?.cards || [],
              linkedSceneIds: partial?.linkedSceneIds || [],
              updatedAt: new Date().toISOString(),
            },
            ...(p.lookbooks || []),
          ],
        }),
        { activity: { label: `Created Lookbook "${partial?.title || 'New Lookbook'}"`, kind: 'system' } }
      );
      return id;
    },

    updateLookbook: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        lookbooks: (p.lookbooks || []).map((lb) =>
          lb.id === id ? { ...lb, ...patch, updatedAt: new Date().toISOString() } : lb
        ),
      })),

    deleteLookbook: (id) =>
      mutateProject((p) => ({
        ...p,
        lookbooks: (p.lookbooks || []).filter((lb) => lb.id !== id),
      })),

    addCalendarEvent: (partial) => {
      const id = makeId('ev');
      mutateProject((p) => ({
        ...p,
        calendarEvents: [
          ...(p.calendarEvents || []),
          {
            id,
            title: partial?.title || 'New Milestone',
            date: partial?.date || new Date().toISOString().slice(0, 10),
            category: partial?.category || 'milestone',
            color: partial?.color || '#0071e3',
            location: partial?.location || '',
            notes: partial?.notes || '',
          },
        ],
      }));
      return id;
    },

    updateCalendarEvent: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        calendarEvents: (p.calendarEvents || []).map((e) => (e.id === id ? { ...e, ...patch } : e)),
      })),

    deleteCalendarEvent: (id) =>
      mutateProject((p) => ({
        ...p,
        calendarEvents: (p.calendarEvents || []).filter((e) => e.id !== id),
      })),

    addContact: (partial) => {
      const id = makeId('ct');
      mutateProject((p) => ({
        ...p,
        contacts: [
          ...(p.contacts || []),
          {
            id,
            name: partial?.name || 'New Contact',
            role: partial?.role || '',
            company: partial?.company || '',
            category: partial?.category || 'Vendor',
            email: partial?.email || '',
            phone: partial?.phone || '',
            notes: partial?.notes || '',
            emergency: partial?.emergency ?? false,
          },
        ],
      }));
      return id;
    },

    updateContact: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        contacts: (p.contacts || []).map((c) => (c.id === id ? { ...c, ...patch } : c)),
      })),

    deleteContact: (id) =>
      mutateProject((p) => ({
        ...p,
        contacts: (p.contacts || []).filter((c) => c.id !== id),
      })),

    addEpisode: (partial) => {
      const id = makeId('ep');
      mutateProject((p) => {
        const list = p.episodes || [];
        const season = partial?.season ?? (list[list.length - 1]?.season || 1);
        const sameSeason = list.filter((e) => e.season === season);
        const epNum = partial?.episodeNumber ?? sameSeason.length + 1;
        return {
          ...p,
          episodes: [
            ...list,
            {
              id,
              season,
              episodeNumber: epNum,
              title: partial?.title || `Episode ${epNum}`,
              logline: partial?.logline || '',
              runtimeMins: partial?.runtimeMins ?? (p.meta.targetMinutes || 35),
              status: partial?.status || 'idea',
              notes: partial?.notes || '',
            },
          ],
        };
      });
      return id;
    },

    updateEpisode: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        episodes: (p.episodes || []).map((e) => (e.id === id ? { ...e, ...patch } : e)),
      })),

    deleteEpisode: (id) =>
      mutateProject((p) => ({
        ...p,
        episodes: (p.episodes || []).filter((e) => e.id !== id),
      })),
  };
});

export function useActiveProject(): CineCoreProject {
  return useCineCoreStore(
    (s) => s.projects.find((p) => p.id === s.activeProjectId) || s.projects[0]
  );
}

// Automatically mirror navigation/selection/layout state per signed-in UID + URL hash
// so refreshing always restores the exact same spot with zero lag.
let lastPersistedUiSig = '';
useCineCoreStore.subscribe((s) => {
  if (!s.hydrated || !s.activeOwnerUid) return;
  const sig = `${s.activeOwnerUid}|${s.activePage}|${s.activeHubWorkspace}|${s.activeProjectId}|${s.selectedSceneId || ''}|${s.selectedCharacterId || ''}|${s.selectedDocId || ''}|${s.inspectorOpen ? 1 : 0}|${s.filmstripOpen ? 1 : 0}|${s.focusMode ? 1 : 0}`;
  if (sig === lastPersistedUiSig) return;
  lastPersistedUiSig = sig;
  syncRouteHash(s.activePage, s.activeHubWorkspace);
  saveUiState(s.activeOwnerUid, {
    activePage: s.activePage,
    activeHubWorkspace: s.activeHubWorkspace,
    activeProjectId: s.activeProjectId,
    selectedSceneId: s.selectedSceneId,
    selectedCharacterId: s.selectedCharacterId,
    selectedDocId: s.selectedDocId,
    inspectorOpen: s.inspectorOpen,
    filmstripOpen: s.filmstripOpen,
    focusMode: s.focusMode,
  });
});
