import { create } from 'zustand';
import {
  ContactDirectoryEntry,
  JoinRequestRecord,
  ProjectInviteInfo,
  ProjectMemberRecord,
  RolePermissions,
  ScriptCommentRecord,
  StudioProfile,
  StudioRole,
} from '../types/access';
import {
  ensureProjectInviteCode,
  fetchJoinRequests,
  fetchMyStudioProfile,
  fetchProjectMembers,
  fetchRoleContacts,
  fetchScriptComments,
  postScriptComment,
  removeProjectMember,
  removeScriptComment,
  reviewJoinRequest,
  rotateProjectInviteCode,
  saveStudioOnboarding,
  submitJoinRequestByCode,
  toggleProjectInviteCode,
  toggleScriptCommentResolved,
  updateProjectMember,
} from '../services/accessService';
import { FxRatesSnapshot, fetchLiveFxRates, getCachedFxRates } from '../services/currencyService';
import { setDisplayCurrencyOverride } from '../utils/id';
import { DIRECTOR_100_PERMISSIONS, resolvePermissions } from '../utils/rbac';

const LOCAL_PROFILE_PREFIX = 'cinecore_studio_profile_v1:';
const LOCAL_PREF_CURRENCY_KEY = 'cinecore_display_currency_v1';
const LOCAL_PREF_LANG_KEY = 'cinecore_display_language_v1';

function loadLocalProfile(uid: string): StudioProfile | null {
  if (!uid || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${LOCAL_PROFILE_PREFIX}${uid}`);
    return raw ? (JSON.parse(raw) as StudioProfile) : null;
  } catch {
    return null;
  }
}

function saveLocalProfile(profile: StudioProfile): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`${LOCAL_PROFILE_PREFIX}${profile.uid}`, JSON.stringify(profile));
    localStorage.setItem(LOCAL_PREF_CURRENCY_KEY, profile.displayCurrency || 'INR');
    localStorage.setItem(LOCAL_PREF_LANG_KEY, profile.preferredLanguage || 'en-IN');
  } catch {
    // ignore quota errors
  }
}

function loadInitialCurrency(): string {
  if (typeof localStorage === 'undefined') return 'INR';
  try {
    return (localStorage.getItem(LOCAL_PREF_CURRENCY_KEY) || 'INR').toUpperCase();
  } catch {
    return 'INR';
  }
}

function loadInitialLanguage(): string {
  if (typeof localStorage === 'undefined') return 'en-IN';
  try {
    return localStorage.getItem(LOCAL_PREF_LANG_KEY) || 'en-IN';
  } catch {
    return 'en-IN';
  }
}

const initCurrency = loadInitialCurrency();
setDisplayCurrencyOverride(initCurrency);

interface AccessState {
  profile: StudioProfile | null;
  profileChecked: boolean;
  onboardingOpen: boolean;
  /** Role & permissions for the currently active project (defaults to Director 100% for solo owners). */
  activeRole: StudioRole;
  activePermissions: RolePermissions;
  displayCurrency: string;
  preferredLanguage: string;
  fxRates: FxRatesSnapshot;
  members: ProjectMemberRecord[];
  joinRequests: JoinRequestRecord[];
  inviteInfo: ProjectInviteInfo | null;
  contacts: ContactDirectoryEntry[];
  scriptComments: ScriptCommentRecord[];
  loading: boolean;
  error: string | null;

  hydrateAccessForUser: (uid: string, fallbackEmail?: string, fallbackName?: string, photoURL?: string | null) => Promise<void>;
  resetAccessOnSignOut: () => void;
  setOnboardingOpen: (open: boolean) => void;
  submitOnboarding: (data: Omit<StudioProfile, 'uid' | 'updatedAt'>) => Promise<StudioProfile>;
  setDisplayCurrency: (code: string) => void;
  setPreferredLanguage: (code: string) => void;
  refreshFxRates: (force?: boolean) => Promise<void>;
  /** Sets active project role (e.g., owner = Director 100%, or server-assigned member role, or preview role). */
  setActiveProjectRole: (role: StudioRole, overrides?: Partial<RolePermissions>) => void;

  // Director / Producer Access Control actions
  loadAccessPanelData: (projectId: string) => Promise<void>;
  generateOrRotateCode: (projectId: string) => Promise<ProjectInviteInfo | null>;
  setInviteActive: (projectId: string, active: boolean) => Promise<void>;
  requestJoin: (params: { secretCode: string; requestedRole: StudioRole; specialty: string; message: string }) => Promise<void>;
  reviewRequest: (projectId: string, requestId: string, decision: 'approved' | 'rejected', role?: StudioRole, specialty?: string, permissions?: Partial<RolePermissions>) => Promise<void>;
  updateMember: (projectId: string, userId: string, role: StudioRole, specialty: string, permissions: Partial<RolePermissions>, status?: 'active' | 'suspended') => Promise<void>;
  removeMember: (projectId: string, userId: string) => Promise<void>;
  loadContacts: (projectId?: string) => Promise<void>;

  // Script Comments (ADs, Writers, Director)
  loadComments: (projectId: string, sceneId?: string) => Promise<void>;
  addComment: (projectId: string, sceneId: string, body: string, blockId?: string | null) => Promise<void>;
  toggleCommentResolved: (projectId: string, commentId: string, resolved: boolean) => Promise<void>;
  deleteComment: (projectId: string, commentId: string) => Promise<void>;
}

export const useAccessStore = create<AccessState>((set, get) => ({
  profile: null,
  profileChecked: false,
  onboardingOpen: false,
  activeRole: 'director',
  activePermissions: { ...DIRECTOR_100_PERMISSIONS },
  displayCurrency: initCurrency,
  preferredLanguage: loadInitialLanguage(),
  fxRates: getCachedFxRates(),
  members: [],
  joinRequests: [],
  inviteInfo: null,
  contacts: [],
  scriptComments: [],
  loading: false,
  error: null,

  hydrateAccessForUser: async (uid, fallbackEmail = '', fallbackName = '', photoURL = null) => {
    const local = loadLocalProfile(uid);
    if (local) {
      const cur = local.displayCurrency || 'INR';
      setDisplayCurrencyOverride(cur);
      set({
        profile: local,
        profileChecked: true,
        onboardingOpen: !local.onboardingCompleted,
        displayCurrency: cur,
        preferredLanguage: local.preferredLanguage || 'en-IN',
        activeRole: local.role || 'director',
        activePermissions: resolvePermissions(local.role || 'director'),
      });
    }

    // Refresh live FX rates silently in the background
    void fetchLiveFxRates(false).then((fx) => set({ fxRates: fx }));

    try {
      const remote = await fetchMyStudioProfile(uid);
      if (remote) {
        saveLocalProfile(remote);
        const cur = remote.displayCurrency || 'INR';
        setDisplayCurrencyOverride(cur);
        set({
          profile: remote,
          profileChecked: true,
          onboardingOpen: !remote.onboardingCompleted,
          displayCurrency: cur,
          preferredLanguage: remote.preferredLanguage || 'en-IN',
          activeRole: remote.role || 'director',
          activePermissions: resolvePermissions(remote.role || 'director'),
        });
        return;
      }
      // First-time user: pop open onboarding form automatically right after login!
      if (!local) {
        const draft: StudioProfile = {
          uid,
          email: fallbackEmail,
          displayName: fallbackName || fallbackEmail.split('@')[0] || '',
          photoURL,
          role: 'director',
          specialty: '',
          phone: '',
          city: '',
          bio: '',
          studioName: '',
          preferredLanguage: 'en-IN',
          displayCurrency: 'INR',
          onboardingCompleted: false,
          drivePrompted: false,
        };
        set({
          profile: draft,
          profileChecked: true,
          onboardingOpen: true,
          displayCurrency: 'INR',
          preferredLanguage: 'en-IN',
        });
      }
    } catch {
      // Backend v2 not yet deployed — stay responsive using local profile cache
      if (!local) {
        const draft: StudioProfile = {
          uid,
          email: fallbackEmail,
          displayName: fallbackName || fallbackEmail.split('@')[0] || '',
          photoURL,
          role: 'director',
          specialty: '',
          phone: '',
          city: '',
          bio: '',
          studioName: '',
          preferredLanguage: 'en-IN',
          displayCurrency: 'INR',
          onboardingCompleted: false,
          drivePrompted: false,
        };
        set({ profile: draft, profileChecked: true, onboardingOpen: true });
      } else {
        set({ profileChecked: true });
      }
    }
  },

  resetAccessOnSignOut: () => {
    set({
      profile: null,
      profileChecked: false,
      onboardingOpen: false,
      activeRole: 'director',
      activePermissions: { ...DIRECTOR_100_PERMISSIONS },
      members: [],
      joinRequests: [],
      inviteInfo: null,
      contacts: [],
      scriptComments: [],
      error: null,
    });
  },

  setOnboardingOpen: (open) => set({ onboardingOpen: open }),

  submitOnboarding: async (data) => {
    const cur = get().profile;
    const uid = cur?.uid || '';
    const optimistic: StudioProfile = {
      ...data,
      uid,
      onboardingCompleted: true,
      updatedAt: new Date().toISOString(),
    };
    saveLocalProfile(optimistic);
    setDisplayCurrencyOverride(optimistic.displayCurrency || 'INR');
    set({
      profile: optimistic,
      onboardingOpen: false,
      displayCurrency: optimistic.displayCurrency || 'INR',
      preferredLanguage: optimistic.preferredLanguage || 'en-IN',
      activeRole: optimistic.role,
      activePermissions: resolvePermissions(optimistic.role),
      loading: true,
      error: null,
    });

    try {
      const saved = await saveStudioOnboarding(
        { ...data, onboardingCompleted: true },
        uid || undefined
      );
      saveLocalProfile(saved);
      set({ profile: saved, loading: false });
      return saved;
    } catch {
      // Keep local profile active even if offline or before server v2 redeploy
      set({ loading: false });
      return optimistic;
    }
  },

  setDisplayCurrency: (code) => {
    const clean = (code || 'INR').toUpperCase();
    setDisplayCurrencyOverride(clean);
    const cur = get().profile;
    const nextProfile = cur ? { ...cur, displayCurrency: clean } : null;
    if (nextProfile) saveLocalProfile(nextProfile);
    else {
      try { localStorage.setItem(LOCAL_PREF_CURRENCY_KEY, clean); } catch { /* ignore */ }
    }
    set({ displayCurrency: clean, ...(nextProfile ? { profile: nextProfile } : {}) });
    if (nextProfile?.uid && nextProfile.onboardingCompleted) {
      void saveStudioOnboarding(nextProfile, nextProfile.uid).catch(() => {});
    }
  },

  setPreferredLanguage: (code) => {
    const clean = code || 'en-IN';
    const cur = get().profile;
    const nextProfile = cur ? { ...cur, preferredLanguage: clean } : null;
    if (nextProfile) saveLocalProfile(nextProfile);
    else {
      try { localStorage.setItem(LOCAL_PREF_LANG_KEY, clean); } catch { /* ignore */ }
    }
    set({ preferredLanguage: clean, ...(nextProfile ? { profile: nextProfile } : {}) });
    if (nextProfile?.uid && nextProfile.onboardingCompleted) {
      void saveStudioOnboarding(nextProfile, nextProfile.uid).catch(() => {});
    }
  },

  refreshFxRates: async (force = true) => {
    const fx = await fetchLiveFxRates(force);
    set({ fxRates: fx });
  },

  setActiveProjectRole: (role, overrides) => {
    set({
      activeRole: role,
      activePermissions: resolvePermissions(role, overrides),
    });
  },

  loadAccessPanelData: async (projectId) => {
    const uid = get().profile?.uid;
    set({ loading: true, error: null });
    try {
      const [invite, members, requests] = await Promise.all([
        ensureProjectInviteCode(projectId, uid),
        fetchProjectMembers(projectId, uid),
        fetchJoinRequests(projectId, uid),
      ]);
      set({ inviteInfo: invite, members, joinRequests: requests, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Access panel sync requires the updated backend.',
      });
    }
  },

  generateOrRotateCode: async (projectId) => {
    const uid = get().profile?.uid;
    const invite = await rotateProjectInviteCode(projectId, uid);
    set({ inviteInfo: invite });
    return invite;
  },

  setInviteActive: async (projectId, active) => {
    const uid = get().profile?.uid;
    const invite = await toggleProjectInviteCode(projectId, active, uid);
    set({ inviteInfo: invite });
  },

  requestJoin: async (params) => {
    const uid = get().profile?.uid;
    await submitJoinRequestByCode({ ...params, expectedUid: uid });
  },

  reviewRequest: async (projectId, requestId, decision, role, specialty, permissions) => {
    const uid = get().profile?.uid;
    await reviewJoinRequest({
      projectId,
      requestId,
      decision,
      assignedRole: role,
      specialty,
      permissions,
      expectedUid: uid,
    });
    await get().loadAccessPanelData(projectId);
  },

  updateMember: async (projectId, userId, role, specialty, permissions, status = 'active') => {
    const uid = get().profile?.uid;
    await updateProjectMember({ projectId, userId, role, specialty, permissions, status, expectedUid: uid });
    await get().loadAccessPanelData(projectId);
  },

  removeMember: async (projectId, userId) => {
    const uid = get().profile?.uid;
    await removeProjectMember(projectId, userId, uid);
    await get().loadAccessPanelData(projectId);
  },

  loadContacts: async (projectId) => {
    const uid = get().profile?.uid;
    try {
      const contacts = await fetchRoleContacts(projectId, uid);
      set({ contacts });
    } catch {
      // ignore if unauthorized or backend not yet redeployed
    }
  },

  loadComments: async (projectId, sceneId) => {
    const uid = get().profile?.uid;
    try {
      const comments = await fetchScriptComments(projectId, sceneId, uid);
      set({ scriptComments: comments });
    } catch {
      // ignore gracefully
    }
  },

  addComment: async (projectId, sceneId, body, blockId) => {
    const uid = get().profile?.uid;
    const comment = await postScriptComment({ projectId, sceneId, body, blockId, expectedUid: uid });
    set((s) => ({ scriptComments: [comment, ...s.scriptComments] }));
  },

  toggleCommentResolved: async (projectId, commentId, resolved) => {
    const uid = get().profile?.uid;
    await toggleScriptCommentResolved(projectId, commentId, resolved, uid);
    set((s) => ({
      scriptComments: s.scriptComments.map((c) => (c.id === commentId ? { ...c, resolved } : c)),
    }));
  },

  deleteComment: async (projectId, commentId) => {
    const uid = get().profile?.uid;
    await removeScriptComment(projectId, commentId, uid);
    set((s) => ({
      scriptComments: s.scriptComments.filter((c) => c.id !== commentId),
    }));
  },
}));
