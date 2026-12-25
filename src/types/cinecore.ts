export type ThemeMode = 'daylight' | 'darkroom';

export type PaletteId = 'ocean' | 'sunset' | 'aurora' | 'royal' | 'ember' | 'cyber';

export type NavPage =
  | 'projects'
  | 'workspace_hub'
  | 'writer'
  | 'flow'
  | 'links'
  | 'ai'
  | 'desk'
  | 'screenplay'
  | 'av_scripts'
  | 'story'
  | 'characters'
  | 'arcs'
  | 'nexus'
  | 'analytics'
  | 'breakdown'
  | 'reports'
  | 'sides'
  | 'props'
  | 'locations'
  | 'cast'
  | 'crew'
  | 'shots'
  | 'storyboards'
  | 'lookbooks'
  | 'contacts'
  | 'calendars'
  | 'media'
  | 'schedule'
  | 'budget'
  | 'vault'
  | 'settings'
  | 'access'
  | 'portfolio'
  | 'opportunities';

export type ScriptElementType =
  | 'scene_heading'
  | 'action'
  | 'character'
  | 'parenthetical'
  | 'dialogue'
  | 'transition'
  | 'shot'
  | 'note';

export type BreakdownCategory =
  | 'cast'
  | 'extras'
  | 'props'
  | 'wardrobe'
  | 'makeup'
  | 'vehicles'
  | 'sfx'
  | 'vfx'
  | 'sound'
  | 'set_dressing'
  | 'stunts'
  | 'animals';

export type EntityKind =
  | 'scene'
  | 'character'
  | 'actor'
  | 'crew'
  | 'location'
  | 'prop'
  | 'beat'
  | 'doc'
  | 'shot'
  | 'shoot_day'
  | 'task';

export interface EntityRef {
  kind: EntityKind;
  id: string;
}

export interface ScriptBlock {
  id: string;
  type: ScriptElementType;
  text: string;
  /** Optional inline links attached explicitly via @, #, or auto-link scanner */
  linkedEntities: EntityRef[];
  /** Character ID when type is character (or dialogue/parenthetical bound to speaker) */
  characterId?: string;
  /** Optional extension e.g. (V.O.), (O.S.), (CONT'D) */
  extension?: string;
  /** Optional revision mark color */
  revisionColor?: 'white' | 'blue' | 'pink' | 'yellow' | 'green' | 'golden';
  updatedAt: string;
}

export type SceneStatus =
  | 'outline'
  | 'draft'
  | 'revised'
  | 'locked'
  | 'scheduled'
  | 'shot';

export type IntExt = 'INT.' | 'EXT.' | 'INT./EXT.' | 'I/E.';

export type TimeOfDay =
  | 'DAY'
  | 'NIGHT'
  | 'DAWN'
  | 'DUSK'
  | 'MORNING'
  | 'AFTERNOON'
  | 'EVENING'
  | 'CONTINUOUS'
  | 'LATER'
  | 'MOMENTS LATER';

export interface SceneBreakdownTag {
  id: string;
  category: BreakdownCategory;
  label: string;
  entityId?: string;
  quantity?: number;
  note?: string;
  confirmed: boolean;
}

export interface Scene {
  id: string;
  number: string;
  act: 1 | 2 | 3 | 4 | 5;
  intExt: IntExt;
  locationId: string | null;
  subLocation: string;
  timeOfDay: TimeOfDay;
  title: string;
  synopsis: string;
  color: string;
  status: SceneStatus;
  /** 1-10 dramatic tension score */
  tension: number;
  /** -5 (despair) to +5 (triumph) emotional charge */
  valence: number;
  mood: string;
  plotline: string;
  pageOffsetOverride?: number;
  estimatedMinutesOverride?: number;
  blocks: ScriptBlock[];
  /** Explicitly linked records beyond auto-derived ones */
  characterIds: string[];
  propIds: string[];
  crewIds: string[];
  beatIds: string[];
  breakdownTags: SceneBreakdownTag[];
  continuityNotes: string;
  notes: string;
  extrasCount: number;
  shootDayId: string | null;
  stuntWarning: boolean;
  vfxNote: string;
  soundNote: string;
  updatedAt: string;
}

export type RoleTier = 'lead' | 'supporting' | 'recurring' | 'cameo' | 'voice';

export type ArcType =
  | 'positive'
  | 'tragedy'
  | 'flat'
  | 'disillusionment'
  | 'redemption'
  | 'corruption';

export interface ArcPoint {
  id: string;
  sceneId: string;
  label: string;
  /** -5 to +5 emotional state */
  valence: number;
  /** 1 to 10 agency/power */
  agency: number;
  /** 1 to 10 truth alignment vs lie */
  truthScore: number;
  note: string;
}

export interface CharacterArc {
  type: ArcType;
  startingState: string;
  lieBelieved: string;
  truthNeeded: string;
  incitingShift: string;
  midpointReversal: string;
  darkNight: string;
  climaxChoice: string;
  resolution: string;
  points: ArcPoint[];
}

export interface CharacterRelationship {
  id: string;
  targetCharacterId: string;
  relationType: string;
  dynamic: 'ally' | 'conflict' | 'mentor' | 'romantic' | 'family' | 'rival' | 'neutral';
  intensity: number; // 1-10
  description: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  aliases: string[];
  roleTier: RoleTier;
  color: string;
  age: string;
  gender: string;
  occupation: string;
  archetype: string;
  tagline: string;
  physicalDescription: string;
  wardrobePalette: string;
  want: string;
  need: string;
  wound: string;
  fatalFlaw: string;
  secret: string;
  moralCompass: string;
  speechPattern: string;
  catchphrases: string[];
  backstory: string;
  notes: string;
  actorId: string | null;
  relationships: CharacterRelationship[];
  arc: CharacterArc;
  createdAt: string;
}

export type PropCategory =
  | 'prop'
  | 'wardrobe'
  | 'vehicle'
  | 'set_dressing'
  | 'sfx'
  | 'vfx'
  | 'sound'
  | 'makeup'
  | 'animal'
  | 'weapon';

export type PropStatus =
  | 'concept'
  | 'sourcing'
  | 'fabricating'
  | 'acquired'
  | 'on_set'
  | 'wrapped'
  | 'returned';

export interface PropLogEntry {
  id: string;
  date: string;
  action: 'checked_out' | 'checked_in' | 'damaged' | 'repaired' | 'note';
  by: string;
  note: string;
}

export interface PropAsset {
  id: string;
  code: string;
  name: string;
  category: PropCategory;
  importance: 'hero' | 'action' | 'background';
  status: PropStatus;
  quantity: number;
  vendor: string;
  ownerDept: string;
  storageLocation: string;
  condition: 'mint' | 'good' | 'worn' | 'damaged';
  costEstimate: number;
  costActual: number;
  description: string;
  continuityNotes: string;
  linkedCharacterIds: string[];
  linkedSceneIds: string[];
  checkLog: PropLogEntry[];
}

export type PermitStatus = 'scouting' | 'pending' | 'approved' | 'locked' | 'denied' | 'wrapped';

export interface ProductionLocation {
  id: string;
  name: string;
  scriptName: string;
  type: 'interior' | 'exterior' | 'stage' | 'mixed' | 'virtual';
  address: string;
  city: string;
  coordinates: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  dailyFee: number;
  permitCost: number;
  permitStatus: PermitStatus;
  bestLightTime: string;
  powerNotes: string;
  soundNotes: string;
  parkingNotes: string;
  weatherBackup: string;
  accessRestrictions: string;
  riskLevel: 'low' | 'medium' | 'high';
  description: string;
  photosNote: string;
  color: string;
}

export type CastingStatus =
  | 'wishlist'
  | 'shortlisted'
  | 'auditioned'
  | 'callback'
  | 'offer'
  | 'confirmed'
  | 'wrapped';

export interface Actor {
  id: string;
  name: string;
  roleCharacterIds: string[];
  status: CastingStatus;
  email: string;
  phone: string;
  agent: string;
  dayRate: number;
  currency: string;
  availability: string;
  unavailableDates: string[];
  unionStatus: string;
  sizes: string;
  locationCity: string;
  bio: string;
  rehearsalNotes: string;
  specialSkills: string[];
  color: string;
}

export type CrewDepartment =
  | 'Directing'
  | 'Production'
  | 'Camera'
  | 'Lighting & G&E'
  | 'Sound'
  | 'Art & Props'
  | 'Wardrobe & H&M'
  | 'Locations'
  | 'VFX & Post'
  | 'Stunts'
  | 'Transport';

export interface CrewMember {
  id: string;
  name: string;
  role: string;
  department: CrewDepartment;
  isDeptHead: boolean;
  email: string;
  phone: string;
  dayRate: number;
  status: 'contacted' | 'hold' | 'confirmed' | 'on_set' | 'wrapped';
  availability: string;
  equipment: string;
  assignedSceneIds: string[];
  notes: string;
}

export type ShotType = 'ECU' | 'CU' | 'MCU' | 'MS' | 'MLS' | 'WS' | 'EWS' | 'OTS' | 'POV' | 'INSERT' | 'TWO';
export type ShotAngle = 'Eye Level' | 'Low Angle' | 'High Angle' | 'Dutch' | 'Overhead' | 'Ground' | 'Aerial';
export type ShotMovement =
  | 'Static'
  | 'Pan'
  | 'Tilt'
  | 'Dolly In'
  | 'Dolly Out'
  | 'Track'
  | 'Handheld'
  | 'Steadicam'
  | 'Crane'
  | 'Zoom'
  | 'Drone';

export interface ShotItem {
  id: string;
  sceneId: string;
  shotNumber: string;
  type: ShotType;
  angle: ShotAngle;
  movement: ShotMovement;
  lensMm: string;
  fps: string;
  durationSec: number;
  rig: string;
  description: string;
  audioNote: string;
  lightingNote: string;
  blockingPreset: 'center' | 'thirds_left' | 'thirds_right' | 'two_shot' | 'ots' | 'silhouette' | 'horizon';
  status: 'planned' | 'rehearsed' | 'shot' | 'print' | 'reshoot';
  characterIds: string[];
  propIds: string[];
}

export interface ShootDay {
  id: string;
  dayNumber: number;
  date: string;
  title: string;
  unit: string;
  generalCallTime: string;
  sunrise: string;
  sunset: string;
  weatherNote: string;
  basecamp: string;
  hospital: string;
  parkingNote: string;
  specialNotes: string;
  sceneIds: string[];
  crewCallIds: string[];
  castCallTimes: Record<string, string>; // actorId -> call time e.g. "06:30"
  status: 'planned' | 'published' | 'shooting' | 'wrapped';
}

export type BudgetCategory =
  | 'Above the Line'
  | 'Cast'
  | 'Crew'
  | 'Locations & Permits'
  | 'Art, Props & Wardrobe'
  | 'Camera & Lighting'
  | 'Sound & Music'
  | 'VFX & Post'
  | 'Logistics & Catering'
  | 'Insurance & Legal'
  | 'Marketing & Festivals';

export interface BudgetItem {
  id: string;
  category: BudgetCategory;
  name: string;
  unit: string;
  quantity: number;
  unitCost: number;
  actualCost: number;
  vendor: string;
  status: 'estimated' | 'approved' | 'paid';
  notes: string;
  /** Optional dynamic link source */
  autoLinked?: boolean;
}

export interface StoryBeat {
  id: string;
  title: string;
  act: 1 | 2 | 3;
  template: string;
  targetPercent: number;
  summary: string;
  sceneIds: string[];
  status: 'idea' | 'outlined' | 'drafted' | 'locked';
  color: string;
}

export type DocCategory =
  | 'general'
  | 'outline'
  | 'essay'
  | 'episode_guide'
  | 'notes'
  | 'treatment'
  | 'synopsis'
  | 'chapter'
  | 'worldbuilding'
  | 'research'
  | 'director_note'
  | 'pitch';

export interface DocumentVersion {
  id: string;
  versionNumber: number;
  label: string;
  note: string;
  /** User-selected identification color (e.g., #3b82f6) */
  color?: string;
  createdAt: string;
  htmlContent: string;
  content: string;
  wordCount: number;
}

export interface WritingDocument {
  id: string;
  title: string;
  category: DocCategory;
  content: string;
  /** Rich HTML body for the Google Docs-style Normal Doc editor */
  htmlContent?: string;
  /** Page presentation mode inside Normal Doc editor */
  pageMode?: 'page' | 'pageless';
  /** Saved document version history (Version 1, Version 2, Version 3...) */
  versions?: DocumentVersion[];
  /** Currently open editable version ID (direct multi-draft access) */
  activeVersionId?: string | null;
  /** Active working version identification color */
  activeVersionColor?: string;
  /** Optional linked Google Docs ID/URL for live embed & Drive API sync */
  googleDocId?: string;
  googleDocUrl?: string;
  googleDocSyncedAt?: string;
  tags: string[];
  linkedEntityRefs: EntityRef[];
  favorite: boolean;
  updatedAt: string;
}

export type ProjectFormat =
  | 'Feature Film'
  | 'Short Film'
  | 'Web Series'
  | 'Pilot / Series'
  | 'Documentary'
  | 'Commercial'
  | 'General Writing'
  | 'Stage Play';

export interface WebSeriesEpisode {
  id: string;
  season: number;
  episodeNumber: number;
  title: string;
  logline: string;
  runtimeMins: number;
  status: 'idea' | 'outline' | 'draft' | 'revised' | 'locked' | 'shot';
  notes: string;
}

export interface StoryMeta {
  title: string;
  subtitle: string;
  genre: string;
  subgenre: string;
  format: ProjectFormat;
  logline: string;
  premise: string;
  elevatorPitch: string;
  theme: string;
  tone: string;
  visualStyle: string;
  comps: string;
  targetMinutes: number;
  aspectRatio: string;
  currency: string;
  lifecycleStage?: 'development' | 'pre_production' | 'production' | 'post_production' | 'marketing_release' | 'promotional';
  mainDraftId?: string | null;
  mainDraftLocked?: boolean;
  writtenBy: string;
  director: string;
  producer: string;
  draftName: string;
  /** Active working screenplay draft identification color */
  activeDraftColor?: string;
  beatTemplate: 'Save the Cat' | 'Three-Act' | 'Hero Journey' | 'Custom';
}

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface ProductionTask {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  department: string;
  dueDate: string;
  assigneeName: string;
  linkedRef?: EntityRef;
  createdAt: string;
}

export interface ContinuityEntry {
  id: string;
  sceneId: string;
  category: 'wardrobe' | 'prop' | 'hair_makeup' | 'lighting' | 'eyeline' | 'weather' | 'time';
  note: string;
  severity: 'info' | 'watch' | 'critical';
  resolved: boolean;
  updatedAt: string;
}

export interface ScriptRevisionSnapshot {
  id: string;
  name: string;
  note: string;
  /** User-selected draft identification color (e.g., Blue #3b82f6, Pink #ec4899) */
  color?: string;
  createdAt: string;
  sceneCount: number;
  wordCount: number;
  estimatedPages: number;
  scenes: Scene[];
}

export interface SavedFilterPreset {
  id: string;
  name: string;
  scope: EntityKind | 'all';
  query: string;
  act?: string;
  status?: string;
  intExt?: string;
  timeOfDay?: string;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  label: string;
  kind: EntityKind | 'system';
  targetId?: string;
}

export interface AVSegment {
  id: string;
  order: number;
  title: string;
  visual: string;
  audio: string;
  sfxMusic: string;
  durationSec: number;
  shotType: string;
  notes: string;
}

export interface AVScript {
  id: string;
  title: string;
  format: 'Commercial' | 'Documentary' | 'Music Video' | 'Trailer' | 'Teaser' | 'Corporate' | 'Podcast Video';
  clientOrBrand: string;
  targetDurationSec: number;
  status: 'draft' | 'review' | 'approved' | 'shooting';
  segments: AVSegment[];
  updatedAt: string;
}

export interface LookbookCard {
  id: string;
  title: string;
  caption: string;
  imageUrl?: string; // Supabase signed URL or data URL or gradient placeholder
  mediaId?: string;
  gradient: string;
  tag: string;
}

export interface Lookbook {
  id: string;
  title: string;
  category: 'Visual Tone' | 'Lighting & Color' | 'Wardrobe' | 'Production Design' | 'Characters' | 'Pitch Deck';
  description: string;
  layout: 'grid' | 'widescreen' | 'editorial';
  palette: string[];
  cards: LookbookCard[];
  linkedSceneIds: string[];
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  endDate?: string;
  category: 'prep' | 'scout' | 'rehearsal' | 'permit' | 'meeting' | 'post' | 'festival' | 'milestone';
  color: string;
  location: string;
  notes: string;
}

export interface ProjectContact {
  id: string;
  name: string;
  role: string;
  company: string;
  category: 'Vendor' | 'Agency' | 'Legal' | 'Safety' | 'Press' | 'Partner' | 'Other';
  email: string;
  phone: string;
  notes: string;
  emergency?: boolean;
}

export interface CineCoreProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  meta: StoryMeta;
  scenes: Scene[];
  characters: CharacterProfile[];
  props: PropAsset[];
  locations: ProductionLocation[];
  actors: Actor[];
  crew: CrewMember[];
  shots: ShotItem[];
  shootDays: ShootDay[];
  budgetItems: BudgetItem[];
  budgetContingencyPercent: number;
  budgetTaxPercent: number;
  beats: StoryBeat[];
  documents: WritingDocument[];
  tasks: ProductionTask[];
  continuity: ContinuityEntry[];
  snapshots: ScriptRevisionSnapshot[];
  savedFilters: SavedFilterPreset[];
  activity: ActivityEntry[];
  avScripts?: AVScript[];
  lookbooks?: Lookbook[];
  calendarEvents?: CalendarEvent[];
  contacts?: ProjectContact[];
  episodes?: WebSeriesEpisode[];
  /** Custom labels for Screenplay Acts (e.g. { 1: 'Setup', 2: 'Confrontation', 3: 'Resolution' }) */
  actTitles?: Partial<Record<1 | 2 | 3 | 4 | 5, string>>;
  /** Linked Google Drive folder ID for this project ("CineCore Studio/<Project Title>") */
  googleDriveFolderId?: string;
  googleDriveFolderUrl?: string;
  /** Currently open screenplay draft ID (direct multi-draft switching) */
  activeDraftId?: string | null;
  /** Narrative flow stages (Setting, Want, Conflict, Fight, Side Quest, Final Result, Conclusion) */
  storyFlow?: StoryFlowStage[];
  /** Custom user-authored dynamic relationship links across acts, scenes, characters, flow, locations, and props */
  customLinks?: DynamicLink[];
  /** Persisted draggable node positions on the Dynamic Links board ("kind:id" -> {x, y}) */
  customLinkPositions?: Record<string, { x: number; y: number }>;
  /** Server-attached RBAC metadata for shared member projects (never persisted back inside data JSON) */
  _accessRole?: string;
  _accessPerms?: Record<string, boolean>;
  _isOwner?: boolean;
}

export type WorkspaceHubId = 'write' | 'chars' | 'insights' | 'produce' | 'shoot';

export type LinkNodeKind = 'act' | 'scene' | 'character' | 'flow' | 'location' | 'prop';

export interface LinkNodeRef {
  kind: LinkNodeKind;
  /** For 'act' use '1' | '2' | '3' | '4' | '5'; otherwise entity ID */
  id: string;
}

export type RelationPreset =
  | 'love'
  | 'rivalry'
  | 'family'
  | 'alliance'
  | 'conflict'
  | 'betrayal'
  | 'secret'
  | 'story_link'
  | 'custom';

export interface DynamicLink {
  id: string;
  from: LinkNodeRef;
  to: LinkNodeRef;
  preset: RelationPreset;
  label: string;
  color: string;
  style: 'solid' | 'dashed' | 'dotted';
  thickness: number;
  directed: boolean;
  bidirectional?: boolean;
  note: string;
  createdAt: string;
}

export interface StoryFlowItem {
  id: string;
  /** Selected preset option label, or '__other__' when manually written */
  choice: string;
  /** User-edited title / custom text when choice is '__other__' or refined */
  customText: string;
  /** Details & notes living directly underneath this exact entry */
  details: string;
}

export interface StoryFlowStage {
  id: string;
  stageKey: string;
  label: string;
  subtitle: string;
  /** -5 (Lowest Low) to +5 (Highest High) */
  level: number;
  /** 1 to 10 dramatic stakes */
  stakes: number;
  /** What happens in this phase of the film */
  summary: string;
  /** Emotional/story shift e.g. "Comfort → Doubt" */
  change: string;
  /** Color accent for visual wave & card */
  color: string;
  linkedSceneIds: string[];
  /** Synced display list of selected labels (used by SceneInspector quiet ref card) */
  selectedChoices?: string[];
  /** Optional world-rule chips (used on The Setting stage) */
  worldRules?: string[];
  /** Inline editable entries (e.g. Setting 1, Conflict 1, Conflict 2) with details directly underneath */
  items?: StoryFlowItem[];
}
