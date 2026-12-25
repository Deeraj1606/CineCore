export type StudioRole =
  | 'director'
  | 'producer'
  | 'writer'
  | 'ad_chief'
  | 'ad_cast'
  | 'ad_props'
  | 'ad_locations'
  | 'dp'
  | 'editor'
  | 'props'
  | 'actor'
  | 'voice_artist'
  | 'crew';

export type LifecycleStage =
  | 'development'
  | 'pre_production'
  | 'production'
  | 'post_production'
  | 'marketing_release'
  | 'promotional';

export interface RolePermissions {
  storyAccess: boolean;        // Story, Beats, Story Flow, Character Arcs — STRICTLY Director Crew ONLY (never Producer!)
  scriptRead: boolean;         // View screenplay text
  scriptComment: boolean;      // Comment on screenplay without editing script text
  scriptEdit: boolean;         // Edit working screenplay drafts (Writer & Director)
  mainDraftEdit: boolean;      // Edit the locked Main Draft (ONLY Director!)
  docsEdit: boolean;           // Edit non-script production/general documents
  breakdownEdit: boolean;      // Breakdown, reports, continuity
  propsEdit: boolean;          // Properties, wardrobe, vehicles, SFX, art
  locationsEdit: boolean;      // Locations & permits
  castCrewEdit: boolean;       // Cast, actors, crew management
  scheduleEdit: boolean;       // Stripboard, call sheets, calendars
  visualEdit: boolean;         // Shots, storyboards, lookbooks
  mediaEdit: boolean;          // Upload/delete cloud media
  budgetAccess: boolean;       // Budget & rates
  contactsAccess: boolean;     // Contacts directory (Director, Producer, Actor!)
  accessControl: boolean;      // Approve join requests & manage members
  inviteCodeManage: boolean;   // View/rotate secret join code
  postReleaseEdit: boolean;    // Release, marketing & promo event tools
}

export interface StudioProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  role: StudioRole;
  specialty: string;
  phone: string;
  city: string;
  bio: string;
  studioName: string;
  preferredLanguage: string;
  displayCurrency: string;
  onboardingCompleted: boolean;
  drivePrompted: boolean;
  updatedAt?: string;
}

export interface ProjectMemberRecord {
  projectId: string;
  userId: string;
  role: StudioRole;
  specialty: string;
  permissions: RolePermissions;
  status: 'active' | 'suspended';
  displayName?: string;
  email?: string;
  phone?: string;
  city?: string;
  studioName?: string;
  joinedAt: string;
}

export interface JoinRequestRecord {
  id: string;
  projectId: string;
  requesterUid: string;
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string;
  requestedRole: StudioRole;
  specialty: string;
  message: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface ScriptCommentRecord {
  id: string;
  projectId: string;
  sceneId: string;
  blockId?: string | null;
  authorUid: string;
  authorName: string;
  authorRole: StudioRole;
  body: string;
  resolved: boolean;
  createdAt: string;
}

export interface ProjectInviteInfo {
  projectId: string;
  active: boolean;
  codeHint: string;
  rotatedAt?: string;
  /** Only returned right when Director creates/rotates the secret code! */
  secretCode?: string;
}

export interface ContactDirectoryEntry {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  city: string;
  studioName: string;
  role: StudioRole;
  specialty: string;
  projectId?: string;
}

export const SUPPORTED_LANGUAGES: Array<{ code: string; label: string; native: string }> = [
  { code: 'en-IN', label: 'English (India)', native: 'English (IN)' },
  { code: 'en-US', label: 'English (US)', native: 'English (US)' },
  { code: 'ta-IN', label: 'Tamil', native: 'தமிழ்' },
  { code: 'hi-IN', label: 'Hindi', native: 'हिन्दी' },
  { code: 'te-IN', label: 'Telugu', native: 'తెలుగు' },
  { code: 'ml-IN', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'kn-IN', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'es-ES', label: 'Spanish', native: 'Español' },
  { code: 'fr-FR', label: 'French', native: 'Français' },
  { code: 'ja-JP', label: 'Japanese', native: '日本語' },
  { code: 'ko-KR', label: 'Korean', native: '한국어' },
];

export const SUPPORTED_CURRENCIES: Array<{ code: string; symbol: string; name: string }> = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
];

export const LIFECYCLE_STAGES: Array<{ id: LifecycleStage; label: string; desc: string; color: string }> = [
  { id: 'development', label: 'Development', desc: 'Idea, story flow, screenplay & pitch deck', color: '#f04e37' },
  { id: 'pre_production', label: 'Pre-Production', desc: 'Breakdown, casting, scouting, budget & producer onboarding', color: '#ff8a00' },
  { id: 'production', label: 'Principal Shoot', desc: 'Call sheets, stripboards, sides & continuity', color: '#10b981' },
  { id: 'post_production', label: 'Post-Production', desc: 'Edit assembly, sound, VFX & color grading', color: '#7c3aed' },
  { id: 'marketing_release', label: 'Release & Distribution', desc: 'Trailers, censor, festival & theatrical release', color: '#0071e3' },
  { id: 'promotional', label: 'Promotional Events', desc: 'Press tours, premieres, Q&As & live schedules', color: '#e11d74' },
];
