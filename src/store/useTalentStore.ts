import { create } from 'zustand';
import {
  ApplicationStatus,
  ArtistCredit,
  ArtistMediaItem,
  ArtistMediaKind,
  ArtistProfile,
  OpportunityApplication,
  OpportunityListing,
  OpportunityPortfolioSnapshot,
} from '../types/talent';
import {
  fetchArtistProfile,
  fetchMyApplications,
  fetchOpportunities,
  fetchOpportunityApplicants,
  registerArtistMediaLink,
  removeArtistMedia,
  removeOpportunity,
  saveArtistProfile,
  saveOpportunity,
  submitOpportunityApplication,
  updateApplicationStatus,
  uploadArtistMediaFile,
  withdrawOpportunityApplication,
} from '../services/talentService';
import { makeId } from '../utils/id';

const PROFILE_KEY_PREFIX = 'cinecore_artist_profile_v1:';
const OPPS_KEY = 'cinecore_opportunities_v1';
const APPS_KEY_PREFIX = 'cinecore_my_applications_v1:';
const SAVED_OPPS_PREFIX = 'cinecore_saved_opps_v1:';
const MAX_LOCAL_DATA_URL_BYTES = 1.5 * 1024 * 1024; // 1.5 MB cap for local-only fallback preview
let talentEpoch = 0;

function readJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors gracefully
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

function createEmptyArtistProfile(uid: string, stageName = '', city = ''): ArtistProfile {
  return {
    uid,
    stageName,
    roles: [],
    headline: '',
    bio: '',
    city,
    languages: ['Tamil', 'English'],
    vocalSkills: [],
    ageRange: '',
    height: '',
    availability: 'available',
    isPublic: true,
    credits: [],
    socialLinks: {},
    media: [],
    updatedAt: new Date().toISOString(),
  };
}

export function buildPortfolioSnapshot(
  profile: ArtistProfile,
  attachedMediaIds: string[]
): OpportunityPortfolioSnapshot {
  const attachedSet = new Set(attachedMediaIds);
  return {
    stageName: profile.stageName || 'Artist',
    headline: profile.headline,
    city: profile.city,
    roles: profile.roles,
    languages: profile.languages,
    vocalSkills: profile.vocalSkills,
    availability: profile.availability,
    creditsCount: profile.credits.length,
    topCredits: profile.credits.slice(0, 6).map((c) => ({
      projectTitle: c.projectTitle,
      rolePlayed: c.rolePlayed,
      type: c.type,
      year: c.year,
    })),
    attachedMedia: profile.media
      .filter((m) => attachedSet.has(m.id))
      .map((m) => ({
        id: m.id,
        kind: m.kind,
        category: m.category,
        title: m.title,
        impressionTag: m.impressionTag,
        language: m.language,
        url: m.url || null,
        externalUrl: m.externalUrl || null,
        storagePath: m.storagePath || null,
      })),
  };
}

interface TalentState {
  profile: ArtistProfile | null;
  opportunities: OpportunityListing[];
  myApplications: OpportunityApplication[];
  applicantsByOppId: Record<string, OpportunityApplication[]>;
  savedOppIds: string[];
  loading: boolean;
  cloudAvailable: boolean;

  hydrateTalentForUser: (uid: string, displayName?: string, city?: string) => Promise<void>;
  resetTalentOnSignOut: () => void;

  // Artist Profile CRUD
  updateArtistProfile: (patch: Partial<Omit<ArtistProfile, 'uid' | 'media'>>) => Promise<void>;
  addCredit: (credit: Omit<ArtistCredit, 'id'>) => Promise<void>;
  updateCredit: (id: string, patch: Partial<ArtistCredit>) => Promise<void>;
  deleteCredit: (id: string) => Promise<void>;

  // Photos / Videos / Songs / Mimicry / Dubbing Audio
  addMediaFile: (params: {
    file: File;
    kind: ArtistMediaKind;
    category: string;
    title: string;
    language: string;
    impressionTag: string;
    year: string;
    durationSec: number;
    caption: string;
  }) => Promise<{ storedInCloud: boolean; item: ArtistMediaItem }>;
  addMediaLink: (params: {
    kind: ArtistMediaKind;
    category: string;
    title: string;
    language: string;
    impressionTag: string;
    year: string;
    durationSec: number;
    externalUrl: string;
    caption: string;
  }) => Promise<ArtistMediaItem>;
  deleteMedia: (mediaId: string) => Promise<void>;

  // Opportunities Board
  refreshOpportunities: () => Promise<void>;
  saveOpportunityListing: (opp: Omit<OpportunityListing, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<OpportunityListing>;
  deleteOpportunityListing: (oppId: string) => Promise<void>;
  toggleSaveOpportunity: (oppId: string) => void;
  applyToOpportunity: (params: {
    opportunityId: string;
    applicantName: string;
    applicantEmail: string;
    applicantPhone: string;
    coverNote: string;
    attachedMediaIds: string[];
  }) => Promise<OpportunityApplication>;
  withdrawApplication: (applicationId: string) => Promise<void>;
  loadApplicants: (opportunityId: string) => Promise<OpportunityApplication[]>;
  setApplicantStatus: (opportunityId: string, applicationId: string, status: ApplicationStatus) => Promise<void>;
}

export const useTalentStore = create<TalentState>((set, get) => ({
  profile: null,
  opportunities: readJson<OpportunityListing[]>(OPPS_KEY, []),
  myApplications: [],
  applicantsByOppId: {},
  savedOppIds: [],
  loading: false,
  cloudAvailable: true,

  hydrateTalentForUser: async (uid, displayName = '', city = '') => {
    const myEpoch = ++talentEpoch;
    const localProfile =
      readJson<ArtistProfile | null>(`${PROFILE_KEY_PREFIX}${uid}`, null) ||
      createEmptyArtistProfile(uid, displayName, city);
    const localApps = readJson<OpportunityApplication[]>(`${APPS_KEY_PREFIX}${uid}`, []);
    const localSaved = readJson<string[]>(`${SAVED_OPPS_PREFIX}${uid}`, []);
    const localOpps = readJson<OpportunityListing[]>(OPPS_KEY, []);

    set({
      profile: localProfile,
      myApplications: localApps,
      savedOppIds: localSaved,
      opportunities: localOpps,
      loading: true,
    });

    try {
      const [remoteProfile, remoteOpps, remoteApps] = await Promise.all([
        fetchArtistProfile(uid),
        fetchOpportunities({}, uid),
        fetchMyApplications(uid),
      ]);
      if (myEpoch !== talentEpoch) return;
      const mergedProfile = remoteProfile || localProfile;
      writeJson(`${PROFILE_KEY_PREFIX}${uid}`, mergedProfile);
      writeJson(OPPS_KEY, remoteOpps);
      writeJson(`${APPS_KEY_PREFIX}${uid}`, remoteApps);
      set({
        profile: mergedProfile,
        opportunities: remoteOpps,
        myApplications: remoteApps,
        loading: false,
        cloudAvailable: true,
      });
    } catch {
      if (myEpoch !== talentEpoch) return;
      // Backend v2 pending FIREBASE_PROJECT_ID secret — stay smoothly operational locally
      set({ loading: false, cloudAvailable: false });
    }
  },

  resetTalentOnSignOut: () => {
    talentEpoch++;
    set({
      profile: null,
      myApplications: [],
      applicantsByOppId: {},
      savedOppIds: [],
      loading: false,
    });
  },

  updateArtistProfile: async (patch) => {
    const cur = get().profile;
    if (!cur) return;
    const next: ArtistProfile = {
      ...cur,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    writeJson(`${PROFILE_KEY_PREFIX}${cur.uid}`, next);
    set({ profile: next });
    try {
      const { media: _m, ...payload } = next;
      const saved = await saveArtistProfile(payload, cur.uid);
      if (saved) {
        const merged = { ...next, ...saved, media: saved.media || next.media };
        writeJson(`${PROFILE_KEY_PREFIX}${cur.uid}`, merged);
        set({ profile: merged, cloudAvailable: true });
      }
    } catch {
      set({ cloudAvailable: false });
    }
  },

  addCredit: async (credit) => {
    const cur = get().profile;
    if (!cur) return;
    const item: ArtistCredit = { ...credit, id: makeId('crd') };
    await get().updateArtistProfile({ credits: [item, ...cur.credits] });
  },

  updateCredit: async (id, patch) => {
    const cur = get().profile;
    if (!cur) return;
    await get().updateArtistProfile({
      credits: cur.credits.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  },

  deleteCredit: async (id) => {
    const cur = get().profile;
    if (!cur) return;
    await get().updateArtistProfile({
      credits: cur.credits.filter((c) => c.id !== id),
    });
  },

  addMediaFile: async (params) => {
    const cur = get().profile;
    if (!cur) throw new Error('Sign in to add portfolio media.');

    try {
      const item = await uploadArtistMediaFile({ ownerId: cur.uid, ...params });
      const next: ArtistProfile = {
        ...cur,
        media: [item, ...cur.media],
        updatedAt: new Date().toISOString(),
      };
      writeJson(`${PROFILE_KEY_PREFIX}${cur.uid}`, next);
      set({ profile: next, cloudAvailable: true });
      return { storedInCloud: true, item };
    } catch {
      // Fallback: persist small images/audio in local profile cache, or blob URL for current session
      let url = '';
      if (params.file.size <= MAX_LOCAL_DATA_URL_BYTES) {
        url = await fileToDataUrl(params.file);
      } else {
        url = URL.createObjectURL(params.file);
      }
      const item: ArtistMediaItem = {
        id: makeId('am'),
        ownerId: cur.uid,
        kind: params.kind,
        category: params.category,
        title: params.title || params.file.name,
        language: params.language,
        impressionTag: params.impressionTag,
        year: params.year,
        durationSec: params.durationSec,
        storagePath: null,
        url,
        externalUrl: null,
        mimeType: params.file.type || 'application/octet-stream',
        sizeBytes: params.file.size,
        caption: params.caption,
        createdAt: new Date().toISOString(),
      };
      const next: ArtistProfile = {
        ...cur,
        media: [item, ...cur.media],
        updatedAt: new Date().toISOString(),
      };
      writeJson(`${PROFILE_KEY_PREFIX}${cur.uid}`, next);
      set({ profile: next, cloudAvailable: false });
      return { storedInCloud: false, item };
    }
  },

  addMediaLink: async (params) => {
    const cur = get().profile;
    if (!cur) throw new Error('Sign in to add portfolio links.');

    try {
      const item = await registerArtistMediaLink({ ownerId: cur.uid, ...params });
      const next: ArtistProfile = {
        ...cur,
        media: [item, ...cur.media],
        updatedAt: new Date().toISOString(),
      };
      writeJson(`${PROFILE_KEY_PREFIX}${cur.uid}`, next);
      set({ profile: next, cloudAvailable: true });
      return item;
    } catch {
      const item: ArtistMediaItem = {
        id: makeId('am'),
        ownerId: cur.uid,
        kind: params.kind,
        category: params.category,
        title: params.title,
        language: params.language,
        impressionTag: params.impressionTag,
        year: params.year,
        durationSec: params.durationSec,
        storagePath: null,
        url: params.externalUrl,
        externalUrl: params.externalUrl,
        mimeType: 'text/uri-list',
        sizeBytes: 0,
        caption: params.caption,
        createdAt: new Date().toISOString(),
      };
      const next: ArtistProfile = {
        ...cur,
        media: [item, ...cur.media],
        updatedAt: new Date().toISOString(),
      };
      writeJson(`${PROFILE_KEY_PREFIX}${cur.uid}`, next);
      set({ profile: next, cloudAvailable: false });
      return item;
    }
  },

  deleteMedia: async (mediaId) => {
    const cur = get().profile;
    if (!cur) return;
    const removed = cur.media.find((m) => m.id === mediaId);
    if (removed?.url?.startsWith('blob:')) {
      try { URL.revokeObjectURL(removed.url); } catch { /* ignore */ }
    }
    const next: ArtistProfile = {
      ...cur,
      media: cur.media.filter((m) => m.id !== mediaId),
      updatedAt: new Date().toISOString(),
    };
    writeJson(`${PROFILE_KEY_PREFIX}${cur.uid}`, next);
    set({ profile: next });
    try {
      await removeArtistMedia(mediaId, cur.uid);
    } catch {
      // ignore if local-only item or backend v2 pending
    }
  },

  refreshOpportunities: async () => {
    const uid = get().profile?.uid;
    try {
      const opps = await fetchOpportunities({}, uid);
      writeJson(OPPS_KEY, opps);
      set({ opportunities: opps, cloudAvailable: true });
    } catch {
      set({ opportunities: readJson<OpportunityListing[]>(OPPS_KEY, []), cloudAvailable: false });
    }
  },

  saveOpportunityListing: async (opp) => {
    const uid = get().profile?.uid || '';
    const now = new Date().toISOString();
    const record: OpportunityListing = {
      ...opp,
      id: opp.id || makeId('opp'),
      ownerUid: uid,
      createdAt: now,
      updatedAt: now,
    };
    const existing = get().opportunities;
    const nextList = existing.some((o) => o.id === record.id)
      ? existing.map((o) => (o.id === record.id ? record : o))
      : [record, ...existing];
    writeJson(OPPS_KEY, nextList);
    set({ opportunities: nextList });

    try {
      const saved = await saveOpportunity(record, uid || undefined);
      const synced = nextList.map((o) => (o.id === record.id ? saved : o));
      writeJson(OPPS_KEY, synced);
      set({ opportunities: synced, cloudAvailable: true });
      return saved;
    } catch {
      set({ cloudAvailable: false });
      return record;
    }
  },

  deleteOpportunityListing: async (oppId) => {
    const uid = get().profile?.uid;
    const next = get().opportunities.filter((o) => o.id !== oppId);
    writeJson(OPPS_KEY, next);
    set({ opportunities: next });
    try {
      await removeOpportunity(oppId, uid);
    } catch {
      // ignore
    }
  },

  toggleSaveOpportunity: (oppId) => {
    const uid = get().profile?.uid;
    const cur = get().savedOppIds;
    const next = cur.includes(oppId) ? cur.filter((id) => id !== oppId) : [...cur, oppId];
    set({ savedOppIds: next });
    if (uid) writeJson(`${SAVED_OPPS_PREFIX}${uid}`, next);
  },

  applyToOpportunity: async (params) => {
    const cur = get().profile;
    const uid = cur?.uid || '';
    const snapshot = cur
      ? buildPortfolioSnapshot(cur, params.attachedMediaIds)
      : {
          stageName: params.applicantName,
          headline: '',
          city: '',
          roles: [],
          languages: [],
          vocalSkills: [],
          availability: 'available' as const,
          creditsCount: 0,
          topCredits: [],
          attachedMedia: [],
        };

    const now = new Date().toISOString();
    const localApp: OpportunityApplication = {
      id: makeId('app'),
      opportunityId: params.opportunityId,
      applicantUid: uid,
      applicantName: params.applicantName,
      applicantEmail: params.applicantEmail,
      applicantPhone: params.applicantPhone,
      coverNote: params.coverNote,
      attachedMediaIds: params.attachedMediaIds,
      portfolioSnapshot: snapshot,
      status: 'applied',
      createdAt: now,
      updatedAt: now,
    };

    try {
      const saved = await submitOpportunityApplication({
        ...params,
        portfolioSnapshot: snapshot,
        uid: uid || undefined,
      });
      const nextApps = [saved, ...get().myApplications.filter((a) => a.opportunityId !== params.opportunityId)];
      if (uid) writeJson(`${APPS_KEY_PREFIX}${uid}`, nextApps);
      set({ myApplications: nextApps, cloudAvailable: true });
      return saved;
    } catch {
      const nextApps = [localApp, ...get().myApplications.filter((a) => a.opportunityId !== params.opportunityId)];
      if (uid) writeJson(`${APPS_KEY_PREFIX}${uid}`, nextApps);
      set({
        myApplications: nextApps,
        applicantsByOppId: {
          ...get().applicantsByOppId,
          [params.opportunityId]: [
            localApp,
            ...(get().applicantsByOppId[params.opportunityId] || []).filter((a) => a.applicantUid !== uid),
          ],
        },
        cloudAvailable: false,
      });
      return localApp;
    }
  },

  withdrawApplication: async (applicationId) => {
    const uid = get().profile?.uid;
    const next = get().myApplications.filter((a) => a.id !== applicationId);
    set({ myApplications: next });
    if (uid) writeJson(`${APPS_KEY_PREFIX}${uid}`, next);
    try {
      await withdrawOpportunityApplication(applicationId, uid);
    } catch {
      // ignore
    }
  },

  loadApplicants: async (opportunityId) => {
    const uid = get().profile?.uid;
    try {
      const apps = await fetchOpportunityApplicants(opportunityId, uid);
      set((s) => ({
        applicantsByOppId: { ...s.applicantsByOppId, [opportunityId]: apps },
        cloudAvailable: true,
      }));
      return apps;
    } catch {
      return get().applicantsByOppId[opportunityId] || [];
    }
  },

  setApplicantStatus: async (opportunityId, applicationId, status) => {
    const uid = get().profile?.uid;
    set((s) => ({
      applicantsByOppId: {
        ...s.applicantsByOppId,
        [opportunityId]: (s.applicantsByOppId[opportunityId] || []).map((a) =>
          a.id === applicationId ? { ...a, status, updatedAt: new Date().toISOString() } : a
        ),
      },
      myApplications: s.myApplications.map((a) =>
        a.id === applicationId ? { ...a, status, updatedAt: new Date().toISOString() } : a
      ),
    }));
    try {
      await updateApplicationStatus(applicationId, status, uid);
    } catch {
      // ignore
    }
  },
}));
