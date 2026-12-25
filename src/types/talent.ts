export type ArtistMediaKind = 'photo' | 'video' | 'audio';

export type ArtistCraftTag =
  | 'Actor'
  | 'Dubbing Artist'
  | 'Mimicry Artist'
  | 'Playback Singer'
  | 'Voice-Over Artist'
  | 'Comedian'
  | 'Model'
  | 'Dancer'
  | 'Stunt Artist'
  | 'Cinematographer'
  | 'Editor'
  | 'Musician / Composer';

export type ArtistPhotoCategory =
  | 'headshot'
  | 'look_test'
  | 'character_still'
  | 'stage_event'
  | 'bts';

export type ArtistVideoCategory =
  | 'showreel'
  | 'monologue'
  | 'scene_clip'
  | 'mimicry_live'
  | 'audition_tape'
  | 'music_video';

export type ArtistAudioCategory =
  | 'song'
  | 'dubbing_sample'
  | 'mimicry'
  | 'voice_over'
  | 'dialogue'
  | 'accent_demo'
  | 'jingle';

export type ArtistCreditType =
  | 'feature_film'
  | 'short_film'
  | 'web_series'
  | 'dubbing'
  | 'mimicry_show'
  | 'song_single'
  | 'album'
  | 'commercial'
  | 'stage_play';

export type AvailabilityStatus = 'available' | 'on_hold' | 'booked';

export interface ArtistMediaItem {
  id: string;
  ownerId: string;
  kind: ArtistMediaKind;
  category: string;
  title: string;
  language: string;
  /** e.g., "Classic Villain Tone", "Comedic Mimicry", "Romantic Melody" */
  impressionTag: string;
  year: string;
  durationSec: number;
  /** Storage path in private Supabase bucket when uploaded to cloud */
  storagePath?: string | null;
  /** Signed download URL (cloud) or direct external link (YouTube/Vimeo/Drive/MP3) */
  url?: string | null;
  externalUrl?: string | null;
  mimeType: string;
  sizeBytes: number;
  caption: string;
  createdAt: string;
}

export interface ArtistCredit {
  id: string;
  projectTitle: string;
  type: ArtistCreditType;
  rolePlayed: string;
  year: string;
  directorOrBanner: string;
  language: string;
  linkUrl: string;
  notes: string;
}

export interface ArtistSocialLinks {
  imdb?: string;
  instagram?: string;
  youtube?: string;
  spotify?: string;
  website?: string;
}

export interface ArtistProfile {
  uid: string;
  stageName: string;
  roles: ArtistCraftTag[];
  headline: string;
  bio: string;
  city: string;
  languages: string[];
  /** Vocal tones, accents, mimicry impressions, singing genres */
  vocalSkills: string[];
  ageRange: string;
  height: string;
  availability: AvailabilityStatus;
  isPublic: boolean;
  credits: ArtistCredit[];
  socialLinks: ArtistSocialLinks;
  media: ArtistMediaItem[];
  updatedAt: string;
}

export type OpportunityCategory =
  | 'acting'
  | 'dubbing'
  | 'mimicry'
  | 'singing'
  | 'camera'
  | 'editing'
  | 'direction'
  | 'props_art'
  | 'crew';

export type OpportunityPayType = 'paid' | 'deferred' | 'rev_share' | 'indie';
export type OpportunityStatus = 'open' | 'shortlisting' | 'closed';
export type ApplicationStatus = 'applied' | 'shortlisted' | 'audition' | 'selected' | 'declined';

export interface OpportunityListing {
  id: string;
  ownerUid: string;
  projectId?: string | null;
  /** Hidden by default to protect unreleased film titles */
  showProjectTitle: boolean;
  projectTitlePublic: string;
  bannerName: string;
  title: string;
  category: OpportunityCategory;
  roleNeeded: string;
  languages: string[];
  city: string;
  isRemote: boolean;
  payType: OpportunityPayType;
  budgetAmount: number;
  budgetCurrency: string;
  deadline: string;
  description: string;
  requirements: string;
  status: OpportunityStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OpportunityPortfolioSnapshot {
  stageName: string;
  headline: string;
  city: string;
  roles: string[];
  languages: string[];
  vocalSkills: string[];
  availability: AvailabilityStatus;
  creditsCount: number;
  topCredits: Array<{ projectTitle: string; rolePlayed: string; type: string; year: string }>;
  attachedMedia: Array<{
    id: string;
    kind: ArtistMediaKind;
    category: string;
    title: string;
    impressionTag: string;
    language: string;
    url?: string | null;
    externalUrl?: string | null;
    storagePath?: string | null;
  }>;
}

export interface OpportunityApplication {
  id: string;
  opportunityId: string;
  applicantUid: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  coverNote: string;
  attachedMediaIds: string[];
  portfolioSnapshot: OpportunityPortfolioSnapshot;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
}

export const ARTIST_CRAFT_TAGS: ArtistCraftTag[] = [
  'Actor',
  'Dubbing Artist',
  'Mimicry Artist',
  'Playback Singer',
  'Voice-Over Artist',
  'Comedian',
  'Model',
  'Dancer',
  'Stunt Artist',
  'Cinematographer',
  'Editor',
  'Musician / Composer',
];

export const PERFORMANCE_LANGUAGES = [
  'Tamil',
  'Hindi',
  'Telugu',
  'Malayalam',
  'Kannada',
  'English',
  'Bengali',
  'Marathi',
  'Punjabi',
  'Urdu',
  'Spanish',
  'French',
  'Japanese',
  'Korean',
];

export const PHOTO_CATEGORIES: Array<{ id: ArtistPhotoCategory; label: string }> = [
  { id: 'headshot', label: 'Headshot' },
  { id: 'look_test', label: 'Look Test' },
  { id: 'character_still', label: 'Character Still' },
  { id: 'stage_event', label: 'Stage / Event' },
  { id: 'bts', label: 'Behind the Scenes' },
];

export const VIDEO_CATEGORIES: Array<{ id: ArtistVideoCategory; label: string }> = [
  { id: 'showreel', label: 'Showreel' },
  { id: 'monologue', label: 'Monologue' },
  { id: 'scene_clip', label: 'Scene Clip' },
  { id: 'mimicry_live', label: 'Mimicry Live' },
  { id: 'audition_tape', label: 'Audition Tape' },
  { id: 'music_video', label: 'Music Video' },
];

export const AUDIO_CATEGORIES: Array<{ id: ArtistAudioCategory; label: string }> = [
  { id: 'song', label: 'Song' },
  { id: 'dubbing_sample', label: 'Dubbing Sample' },
  { id: 'mimicry', label: 'Mimicry' },
  { id: 'voice_over', label: 'Voice-Over' },
  { id: 'dialogue', label: 'Dialogue Clip' },
  { id: 'accent_demo', label: 'Accent Demo' },
  { id: 'jingle', label: 'Ad / Jingle' },
];

export const CREDIT_TYPES: Array<{ id: ArtistCreditType; label: string }> = [
  { id: 'feature_film', label: 'Feature Film' },
  { id: 'short_film', label: 'Short Film' },
  { id: 'web_series', label: 'Web Series' },
  { id: 'dubbing', label: 'Dubbing' },
  { id: 'mimicry_show', label: 'Mimicry Show' },
  { id: 'song_single', label: 'Song / Single' },
  { id: 'album', label: 'Album' },
  { id: 'commercial', label: 'Commercial / Ad' },
  { id: 'stage_play', label: 'Stage / Live' },
];

export const OPPORTUNITY_CATEGORIES: Array<{ id: OpportunityCategory; label: string; color: string }> = [
  { id: 'acting', label: 'Acting / Cast', color: '#ec4899' },
  { id: 'dubbing', label: 'Dubbing / Voice-Over', color: '#7c3aed' },
  { id: 'mimicry', label: 'Mimicry / Comedy', color: '#f59e0b' },
  { id: 'singing', label: 'Singing / Music', color: '#0ea5e9' },
  { id: 'camera', label: 'Camera / DP', color: '#6366f1' },
  { id: 'editing', label: 'Editing / Post', color: '#a855f7' },
  { id: 'direction', label: 'Direction / AD', color: '#f04e37' },
  { id: 'props_art', label: 'Props / Art', color: '#d97706' },
  { id: 'crew', label: 'General Crew', color: '#10b981' },
];

export const PAY_TYPE_LABELS: Record<OpportunityPayType, string> = {
  paid: 'Paid',
  deferred: 'Deferred Pay',
  rev_share: 'Revenue Share',
  indie: 'Indie / Credit',
};

export const APPLICATION_STATUS_META: Record<ApplicationStatus, { label: string; tone: 'neutral' | 'primary' | 'amber' | 'sage' | 'danger' }> = {
  applied: { label: 'Applied', tone: 'primary' },
  shortlisted: { label: 'Shortlisted', tone: 'amber' },
  audition: { label: 'Audition', tone: 'primary' },
  selected: { label: 'Selected', tone: 'sage' },
  declined: { label: 'Declined', tone: 'danger' },
};
