import type { NavPage, WorkspaceHubId } from '../types/cinecore';
import type { RolePermissions, StudioRole } from '../types/access';

export interface RoleMeta {
  id: StudioRole;
  label: string;
  shortLabel: string;
  department: string;
  accent: string;
  gradient: string;
  summary: string;
  promptsDriveOnSignup: boolean;
  defaultPage: NavPage;
}

export const ROLE_LIST: StudioRole[] = [
  'director',
  'producer',
  'writer',
  'ad_chief',
  'ad_cast',
  'ad_props',
  'ad_locations',
  'dp',
  'editor',
  'props',
  'actor',
  'voice_artist',
  'crew',
];

export const ROLE_META: Record<StudioRole, RoleMeta> = {
  director: {
    id: 'director',
    label: 'Director',
    shortLabel: 'Director',
    department: 'Director’s Office',
    accent: '#f04e37',
    gradient: 'linear-gradient(135deg, #ff8a00 0%, #f04e37 52%, #e11d74 100%)',
    summary: '100% master access — Story, Main Draft lock, all departments & Access Control.',
    promptsDriveOnSignup: true,
    defaultPage: 'desk',
  },
  producer: {
    id: 'producer',
    label: 'Producer',
    shortLabel: 'Producer',
    department: 'Production & Finance',
    accent: '#10b981',
    gradient: 'linear-gradient(135deg, #10b981 0%, #0ea5a4 100%)',
    summary: '80% production control — Budget, Schedule, Cast, Locations & Contacts (no Story access).',
    promptsDriveOnSignup: false,
    defaultPage: 'schedule',
  },
  writer: {
    id: 'writer',
    label: 'Screenplay Writer',
    shortLabel: 'Writer',
    department: 'Director’s Crew · Writing',
    accent: '#ff8a00',
    gradient: 'linear-gradient(135deg, #ff8a00 0%, #f04e37 100%)',
    summary: 'Full Story, Flow, Characters, Docs & working screenplay drafts (cannot edit locked Main Draft).',
    promptsDriveOnSignup: false,
    defaultPage: 'screenplay',
  },
  ad_chief: {
    id: 'ad_chief',
    label: '1st AD / Chief AD',
    shortLabel: '1st AD',
    department: 'Director’s Crew · AD',
    accent: '#0071e3',
    gradient: 'linear-gradient(135deg, #0071e3 0%, #0ea5e9 100%)',
    summary: 'Reads & comments on script (cannot edit), edits drafts/docs, runs stripboards, call sheets & sides.',
    promptsDriveOnSignup: false,
    defaultPage: 'schedule',
  },
  ad_cast: {
    id: 'ad_cast',
    label: 'AD — Cast & Crew',
    shortLabel: 'AD Cast',
    department: 'Assistant Direction · Talent',
    accent: '#e11d74',
    gradient: 'linear-gradient(135deg, #e11d74 0%, #f43f8e 100%)',
    summary: 'Manages actors, crew rosters, call sheets, actor sides & scheduling.',
    promptsDriveOnSignup: false,
    defaultPage: 'cast',
  },
  ad_props: {
    id: 'ad_props',
    label: 'AD — Properties',
    shortLabel: 'AD Props',
    department: 'Assistant Direction · Art',
    accent: '#8b5cf6',
    gradient: 'linear-gradient(135deg, #8b5cf6 0%, #a855f7 100%)',
    summary: 'Manages props, wardrobe, vehicles, set dressing, SFX & continuity logs.',
    promptsDriveOnSignup: false,
    defaultPage: 'props',
  },
  ad_locations: {
    id: 'ad_locations',
    label: 'AD — Locations',
    shortLabel: 'AD Loc',
    department: 'Assistant Direction · Locations',
    accent: '#059669',
    gradient: 'linear-gradient(135deg, #059669 0%, #14b8a6 100%)',
    summary: 'Manages scouting locations, permits, risks, site photos & daily schedules.',
    promptsDriveOnSignup: false,
    defaultPage: 'locations',
  },
  dp: {
    id: 'dp',
    label: 'Cinematographer / DP',
    shortLabel: 'Camera',
    department: 'Camera & Lighting',
    accent: '#6366f1',
    gradient: 'linear-gradient(135deg, #6366f1 0%, #0ea5e9 100%)',
    summary: 'Shot lists, storyboards, lookbooks, media library, script sides & schedule.',
    promptsDriveOnSignup: false,
    defaultPage: 'shots',
  },
  editor: {
    id: 'editor',
    label: 'Editor',
    shortLabel: 'Editor',
    department: 'Post-Production',
    accent: '#a855f7',
    gradient: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)',
    summary: 'Continuity, shot lists, AV scripts, dailies media & Drive sync for edits.',
    promptsDriveOnSignup: true,
    defaultPage: 'shots',
  },
  props: {
    id: 'props',
    label: 'Property Master',
    shortLabel: 'Props',
    department: 'Art & Properties',
    accent: '#d97706',
    gradient: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
    summary: 'Full property inventory, check-in/out custody, continuity & prop reference photos.',
    promptsDriveOnSignup: false,
    defaultPage: 'props',
  },
  actor: {
    id: 'actor',
    label: 'Actor / Cast',
    shortLabel: 'Actor',
    department: 'Cast',
    accent: '#ec4899',
    gradient: 'linear-gradient(135deg, #ec4899 0%, #f43f8e 100%)',
    summary: 'Portfolio (photos, videos, credits), Opportunities board, sides, schedule & Contacts.',
    promptsDriveOnSignup: false,
    defaultPage: 'portfolio',
  },
  voice_artist: {
    id: 'voice_artist',
    label: 'Dubbing, Voice & Mimicry',
    shortLabel: 'Voice',
    department: 'Voice & Performance',
    accent: '#f59e0b',
    gradient: 'linear-gradient(135deg, #f59e0b 0%, #ec4899 100%)',
    summary: 'Songs, dubbing & mimicry audio vault, video reels, credits & Opportunities search.',
    promptsDriveOnSignup: false,
    defaultPage: 'portfolio',
  },
  crew: {
    id: 'crew',
    label: 'Crew Member',
    shortLabel: 'Crew',
    department: 'Production Crew',
    accent: '#0ea5a4',
    gradient: 'linear-gradient(135deg, #0ea5a4 0%, #0284c7 100%)',
    summary: 'Daily call sheets, shoot schedule & assigned locations.',
    promptsDriveOnSignup: false,
    defaultPage: 'schedule',
  },
};

export const DIRECTOR_100_PERMISSIONS: RolePermissions = {
  storyAccess: true,
  scriptRead: true,
  scriptComment: true,
  scriptEdit: true,
  mainDraftEdit: true,
  docsEdit: true,
  breakdownEdit: true,
  propsEdit: true,
  locationsEdit: true,
  castCrewEdit: true,
  scheduleEdit: true,
  visualEdit: true,
  mediaEdit: true,
  budgetAccess: true,
  contactsAccess: true,
  accessControl: true,
  inviteCodeManage: true,
  postReleaseEdit: true,
};

/** 80% Producer preset — full production control, STRICTLY NO Story / Main Draft edit. */
export const PRODUCER_80_PERMISSIONS: RolePermissions = {
  storyAccess: false,
  scriptRead: false,
  scriptComment: false,
  scriptEdit: false,
  mainDraftEdit: false,
  docsEdit: true,
  breakdownEdit: true,
  propsEdit: true,
  locationsEdit: true,
  castCrewEdit: true,
  scheduleEdit: true,
  visualEdit: true,
  mediaEdit: true,
  budgetAccess: true,
  contactsAccess: true,
  accessControl: true,
  inviteCodeManage: true,
  postReleaseEdit: true,
};

export const DEFAULT_ROLE_PERMISSIONS: Record<StudioRole, RolePermissions> = {
  director: { ...DIRECTOR_100_PERMISSIONS },
  producer: { ...PRODUCER_80_PERMISSIONS },
  writer: {
    storyAccess: true,
    scriptRead: true,
    scriptComment: true,
    scriptEdit: true,
    mainDraftEdit: false,
    docsEdit: true,
    breakdownEdit: false,
    propsEdit: false,
    locationsEdit: false,
    castCrewEdit: false,
    scheduleEdit: false,
    visualEdit: false,
    mediaEdit: true,
    budgetAccess: false,
    contactsAccess: false,
    accessControl: false,
    inviteCodeManage: false,
    postReleaseEdit: false,
  },
  ad_chief: {
    storyAccess: true,
    scriptRead: true,
    scriptComment: true,
    scriptEdit: false, // AD can comment & manage drafts/docs, NEVER directly edit main script!
    mainDraftEdit: false,
    docsEdit: true,
    breakdownEdit: true,
    propsEdit: false,
    locationsEdit: false,
    castCrewEdit: false,
    scheduleEdit: true,
    visualEdit: false,
    mediaEdit: true,
    budgetAccess: false,
    contactsAccess: false,
    accessControl: false,
    inviteCodeManage: false,
    postReleaseEdit: false,
  },
  ad_cast: {
    storyAccess: false,
    scriptRead: false,
    scriptComment: false,
    scriptEdit: false,
    mainDraftEdit: false,
    docsEdit: true,
    breakdownEdit: false,
    propsEdit: false,
    locationsEdit: false,
    castCrewEdit: true,
    scheduleEdit: true,
    visualEdit: false,
    mediaEdit: true,
    budgetAccess: false,
    contactsAccess: false,
    accessControl: false,
    inviteCodeManage: false,
    postReleaseEdit: false,
  },
  ad_props: {
    storyAccess: false,
    scriptRead: false,
    scriptComment: false,
    scriptEdit: false,
    mainDraftEdit: false,
    docsEdit: true,
    breakdownEdit: true,
    propsEdit: true,
    locationsEdit: false,
    castCrewEdit: false,
    scheduleEdit: false,
    visualEdit: false,
    mediaEdit: true,
    budgetAccess: false,
    contactsAccess: false,
    accessControl: false,
    inviteCodeManage: false,
    postReleaseEdit: false,
  },
  ad_locations: {
    storyAccess: false,
    scriptRead: false,
    scriptComment: false,
    scriptEdit: false,
    mainDraftEdit: false,
    docsEdit: true,
    breakdownEdit: false,
    propsEdit: false,
    locationsEdit: true,
    castCrewEdit: false,
    scheduleEdit: false,
    visualEdit: false,
    mediaEdit: true,
    budgetAccess: false,
    contactsAccess: false,
    accessControl: false,
    inviteCodeManage: false,
    postReleaseEdit: false,
  },
  dp: {
    storyAccess: false,
    scriptRead: false,
    scriptComment: false,
    scriptEdit: false,
    mainDraftEdit: false,
    docsEdit: false,
    breakdownEdit: false,
    propsEdit: false,
    locationsEdit: false,
    castCrewEdit: false,
    scheduleEdit: false,
    visualEdit: true,
    mediaEdit: true,
    budgetAccess: false,
    contactsAccess: false,
    accessControl: false,
    inviteCodeManage: false,
    postReleaseEdit: false,
  },
  editor: {
    storyAccess: false,
    scriptRead: false,
    scriptComment: false,
    scriptEdit: false,
    mainDraftEdit: false,
    docsEdit: true,
    breakdownEdit: true,
    propsEdit: false,
    locationsEdit: false,
    castCrewEdit: false,
    scheduleEdit: false,
    visualEdit: true,
    mediaEdit: true,
    budgetAccess: false,
    contactsAccess: false,
    accessControl: false,
    inviteCodeManage: false,
    postReleaseEdit: true,
  },
  props: {
    storyAccess: false,
    scriptRead: false,
    scriptComment: false,
    scriptEdit: false,
    mainDraftEdit: false,
    docsEdit: false,
    breakdownEdit: false,
    propsEdit: true,
    locationsEdit: false,
    castCrewEdit: false,
    scheduleEdit: false,
    visualEdit: false,
    mediaEdit: true,
    budgetAccess: false,
    contactsAccess: false,
    accessControl: false,
    inviteCodeManage: false,
    postReleaseEdit: false,
  },
  actor: {
    storyAccess: false,
    scriptRead: false,
    scriptComment: false,
    scriptEdit: false,
    mainDraftEdit: false,
    docsEdit: false,
    breakdownEdit: false,
    propsEdit: false,
    locationsEdit: false,
    castCrewEdit: false,
    scheduleEdit: false,
    visualEdit: false,
    mediaEdit: false,
    budgetAccess: false,
    contactsAccess: true, // User specified Contacts accessed by Producer & Actor (+ Director master)
    accessControl: false,
    inviteCodeManage: false,
    postReleaseEdit: false,
  },
  voice_artist: {
    storyAccess: false,
    scriptRead: false,
    scriptComment: false,
    scriptEdit: false,
    mainDraftEdit: false,
    docsEdit: false,
    breakdownEdit: false,
    propsEdit: false,
    locationsEdit: false,
    castCrewEdit: false,
    scheduleEdit: false,
    visualEdit: false,
    mediaEdit: false,
    budgetAccess: false,
    contactsAccess: false,
    accessControl: false,
    inviteCodeManage: false,
    postReleaseEdit: false,
  },
  crew: {
    storyAccess: false,
    scriptRead: false,
    scriptComment: false,
    scriptEdit: false,
    mainDraftEdit: false,
    docsEdit: false,
    breakdownEdit: false,
    propsEdit: false,
    locationsEdit: false,
    castCrewEdit: false,
    scheduleEdit: false,
    visualEdit: false,
    mediaEdit: false,
    budgetAccess: false,
    contactsAccess: false,
    accessControl: false,
    inviteCodeManage: false,
    postReleaseEdit: false,
  },
};

export function resolvePermissions(role: StudioRole, overrides?: Partial<RolePermissions>): RolePermissions {
  const base = DEFAULT_ROLE_PERMISSIONS[role] || DEFAULT_ROLE_PERMISSIONS.crew;
  if (!overrides) return { ...base };
  const merged = { ...base, ...overrides };
  // Hard invariant: Producer can never have Story access, and only Director can unlock Main Draft.
  if (role === 'producer') {
    merged.storyAccess = false;
    merged.mainDraftEdit = false;
  }
  if (role !== 'director') {
    merged.mainDraftEdit = false;
  }
  return merged;
}

/** Check whether a given role + permissions can open a page route. */
export function canAccessPage(page: NavPage, role: StudioRole, perms: RolePermissions): boolean {
  // Always accessible personal/global pages
  if (
    page === 'projects' ||
    page === 'settings' ||
    page === 'workspace_hub' ||
    page === 'portfolio' ||
    page === 'opportunities'
  ) {
    return true;
  }
  if (role === 'director') return true;

  switch (page) {
    case 'access':
      return perms.accessControl || perms.inviteCodeManage;
    case 'story':
    case 'flow':
    case 'arcs':
    case 'links':
    case 'nexus':
    case 'characters':
      return perms.storyAccess;
    case 'screenplay':
      return perms.scriptRead || perms.scriptEdit || perms.scriptComment;
    case 'writer':
    case 'av_scripts':
      return perms.docsEdit || perms.visualEdit || perms.scriptRead;
    case 'ai':
      return perms.storyAccess || perms.scriptEdit || perms.breakdownEdit;
    case 'analytics':
      return perms.storyAccess || perms.budgetAccess || perms.scheduleEdit;
    case 'desk':
      return perms.accessControl || perms.storyAccess || perms.scheduleEdit;
    case 'breakdown':
    case 'reports':
      return perms.breakdownEdit || perms.budgetAccess || perms.scheduleEdit;
    case 'props':
      return perms.propsEdit || perms.breakdownEdit;
    case 'vault':
      return perms.propsEdit || perms.breakdownEdit || perms.docsEdit;
    case 'locations':
      return perms.locationsEdit || perms.scheduleEdit || role === 'crew';
    case 'cast':
    case 'crew':
      return perms.castCrewEdit || perms.scheduleEdit;
    case 'contacts':
      return perms.contactsAccess;
    case 'sides':
      return role === 'actor' || role === 'voice_artist' || perms.castCrewEdit || perms.scriptRead || perms.visualEdit;
    case 'shots':
    case 'storyboards':
    case 'lookbooks':
      return perms.visualEdit;
    case 'media':
      return perms.mediaEdit || perms.visualEdit || perms.propsEdit || perms.locationsEdit;
    case 'calendars':
    case 'schedule':
      return perms.scheduleEdit || role === 'actor' || role === 'voice_artist' || role === 'crew' || role === 'dp' || role === 'ad_locations';
    case 'budget':
      return perms.budgetAccess;
    default:
      return false;
  }
}

export function canAccessHub(hub: WorkspaceHubId, role: StudioRole, perms: RolePermissions): boolean {
  if (role === 'director') return true;
  if (hub === 'write') return perms.storyAccess || perms.scriptRead || perms.docsEdit || perms.visualEdit;
  if (hub === 'chars') return perms.breakdownEdit || perms.propsEdit || perms.scheduleEdit || role === 'actor' || role === 'voice_artist';
  if (hub === 'insights') return perms.visualEdit || perms.storyAccess || perms.budgetAccess;
  if (hub === 'produce') return perms.castCrewEdit || perms.contactsAccess || perms.mediaEdit || perms.scheduleEdit || role === 'actor' || role === 'voice_artist';
  if (hub === 'shoot') return perms.locationsEdit || perms.budgetAccess || perms.scheduleEdit || role === 'crew' || role === 'actor' || role === 'voice_artist';
  return false;
}

export function needsGoogleDrivePrompt(role: StudioRole): boolean {
  return Boolean(ROLE_META[role]?.promptsDriveOnSignup);
}
