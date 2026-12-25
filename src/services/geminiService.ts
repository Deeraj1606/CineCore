import { GoogleGenAI } from '@google/genai';
import { BreakdownCategory, CineCoreProject, RelationPreset, Scene } from '../types/cinecore';
import { assertAiUnlocked } from './aiLock';

/** Current free-tier-friendly Gemini default (replaces deprecated 2.5 & invalid gemini-helium) */
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_MODEL_OPTIONS: Array<{ id: string; label: string; note: string }> = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', note: 'Best free-tier default (fast & light)' },
  { id: 'gemini-flash-lite-latest', label: 'Flash-Lite Latest', note: 'Auto-tracks latest Flash-Lite' },
  { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash', note: 'Stronger reasoning & structure' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', note: 'Latest general model' },
];
const STORAGE_KEY = 'cinecore_ai_key';
const MODEL_STORAGE_KEY = 'cinecore_ai_model';

export function getGeminiModel(): string {
  try {
    const saved = (localStorage.getItem(MODEL_STORAGE_KEY) || '').trim();
    if (saved && GEMINI_MODEL_OPTIONS.some((m) => m.id === saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return GEMINI_MODEL;
}

export function setGeminiModel(model: string): void {
  try {
    if (GEMINI_MODEL_OPTIONS.some((m) => m.id === model)) {
      localStorage.setItem(MODEL_STORAGE_KEY, model);
    }
  } catch {
    // ignore storage errors
  }
}

const BREAKDOWN_CATEGORIES: BreakdownCategory[] = [
  'cast',
  'extras',
  'props',
  'wardrobe',
  'makeup',
  'vehicles',
  'sfx',
  'vfx',
  'sound',
  'set_dressing',
  'stunts',
  'animals',
];

export interface AiBreakdownElement {
  category: BreakdownCategory;
  label: string;
  quantity: number;
  note: string;
}

export interface AiSceneBreakdown {
  synopsis: string;
  mood: string;
  tension: number;
  valence: number;
  extrasCount: number;
  stuntWarning: boolean;
  vfxNote: string;
  soundNote: string;
  elements: AiBreakdownElement[];
}

export interface AiScriptDoctorNote {
  area: 'pacing' | 'dialogue' | 'visual' | 'subtext' | 'structure';
  issue: string;
  suggestion: string;
}

export interface AiScriptDoctorResult {
  score: number;
  headline: string;
  strengths: string[];
  notes: AiScriptDoctorNote[];
}

export function getGeminiApiKey(): string {
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  if (envKey) return envKey;
  try {
    return (sessionStorage.getItem(STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function isGeminiEnvConfigured(): boolean {
  return Boolean((import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim());
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}

export function setGeminiApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      sessionStorage.setItem(STORAGE_KEY, trimmed);
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

let cachedAiClient: { key: string; client: GoogleGenAI } | null = null;

function getClient(): GoogleGenAI {
  assertAiUnlocked();
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('Gemini API key is not configured. Add VITE_GEMINI_API_KEY or paste a key in settings.');
  }
  if (!cachedAiClient || cachedAiClient.key !== apiKey) {
    cachedAiClient = { key: apiKey, client: new GoogleGenAI({ apiKey }) };
  }
  return cachedAiClient.client;
}

function formatSceneForPrompt(scene: Scene, locationName: string): string {
  const slug = `${scene.intExt} ${locationName || scene.subLocation || scene.title} - ${scene.timeOfDay}`;
  const body = scene.blocks
    .map((b) => {
      switch (b.type) {
        case 'scene_heading':
          return `\n[${b.text.toUpperCase()}]`;
        case 'character':
          return `\n  ${b.text.toUpperCase()}${b.extension ? ` ${b.extension}` : ''}`;
        case 'parenthetical':
          return `  (${b.text.replace(/^\(|\)$/g, '')})`;
        case 'dialogue':
          return `    ${b.text}`;
        case 'transition':
          return `\n> ${b.text.toUpperCase()}`;
        case 'shot':
          return `\n[SHOT] ${b.text}`;
        case 'note':
          return `\n// NOTE: ${b.text}`;
        default:
          return b.text;
      }
    })
    .join('\n');

  return [
    `Scene ${scene.number}: ${scene.title}`,
    `Slugline: ${slug}`,
    scene.synopsis ? `Existing Synopsis: ${scene.synopsis}` : '',
    'Script:',
    body || '(No script blocks yet)',
  ]
    .filter(Boolean)
    .join('\n');
}

function parseJsonResponse<T>(text: string | null | undefined, label: string): T {
  if (!text) {
    throw new Error(`Gemini returned an empty response for ${label}.`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Failed to parse Gemini JSON output for ${label}.`);
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export async function analyzeSceneBreakdown(
  scene: Scene,
  locationName: string,
  existingLabels: string[]
): Promise<AiSceneBreakdown> {
  const ai = getClient();
  const sceneText = formatSceneForPrompt(scene, locationName);
  const skipList = existingLabels.length ? `\nAlready linked/tagged (do NOT repeat): ${existingLabels.join(', ')}` : '';

  const response = await ai.interactions.create({
    model: getGeminiModel(),
    store: false,
    system_instruction:
      'You are an experienced 1st Assistant Director and Script Supervisor. Extract accurate, production-ready breakdown elements from screenplay scenes. Do not invent items unsupported by the text. Keep labels concise (2–5 words).',
    input: `${sceneText}${skipList}\n\nExtract the production breakdown, synopsis, emotional telemetry, and department notes for this scene.`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          synopsis: {
            type: 'string',
            description: 'Concise 1–2 sentence production synopsis of what happens in the scene.',
          },
          mood: {
            type: 'string',
            description: 'Short 2–3 word mood/atmosphere label (e.g. "Tense noir dusk").',
          },
          tension: {
            type: 'integer',
            description: 'Dramatic tension from 1 (calm) to 10 (peak climax).',
          },
          valence: {
            type: 'integer',
            description: 'Emotional charge from -5 (despair/loss) to 5 (triumph/joy).',
          },
          extrasCount: {
            type: 'integer',
            description: 'Estimated number of unnamed background extras required (0 if none).',
          },
          stuntWarning: {
            type: 'boolean',
            description: 'True if the scene involves physical danger, fights, falls, weapons, or vehicle stunts.',
          },
          vfxNote: {
            type: 'string',
            description: 'Brief VFX note if needed, otherwise empty string.',
          },
          soundNote: {
            type: 'string',
            description: 'Brief sound design / Foley / ambience note if notable, otherwise empty string.',
          },
          elements: {
            type: 'array',
            description: 'New breakdown elements not already listed.',
            items: {
              type: 'object',
              properties: {
                category: {
                  type: 'string',
                  enum: BREAKDOWN_CATEGORIES,
                },
                label: {
                  type: 'string',
                  description: 'Short item name (2–5 words).',
                },
                quantity: {
                  type: 'integer',
                  description: 'Quantity needed (minimum 1).',
                },
                note: {
                  type: 'string',
                  description: 'Short department note or cue context.',
                },
              },
              required: ['category', 'label', 'quantity', 'note'],
            },
          },
        },
        required: [
          'synopsis',
          'mood',
          'tension',
          'valence',
          'extrasCount',
          'stuntWarning',
          'vfxNote',
          'soundNote',
          'elements',
        ],
      },
    },
  });

  const parsed = parseJsonResponse<AiSceneBreakdown>(response.output_text, 'scene breakdown');
  return {
    synopsis: (parsed.synopsis || '').trim(),
    mood: (parsed.mood || '').trim(),
    tension: clamp(Number(parsed.tension || 5), 1, 10),
    valence: clamp(Number(parsed.valence || 0), -5, 5),
    extrasCount: Math.max(0, Math.round(Number(parsed.extrasCount || 0))),
    stuntWarning: Boolean(parsed.stuntWarning),
    vfxNote: (parsed.vfxNote || '').trim(),
    soundNote: (parsed.soundNote || '').trim(),
    elements: (parsed.elements || [])
      .filter((el) => el && el.label && BREAKDOWN_CATEGORIES.includes(el.category))
      .map((el) => ({
        category: el.category,
        label: el.label.trim(),
        quantity: Math.max(1, Math.round(Number(el.quantity || 1))),
        note: (el.note || '').trim(),
      })),
  };
}

export async function runScriptDoctor(
  scene: Scene,
  locationName: string
): Promise<AiScriptDoctorResult> {
  const ai = getClient();
  const sceneText = formatSceneForPrompt(scene, locationName);

  const response = await ai.interactions.create({
    model: getGeminiModel(),
    store: false,
    system_instruction:
      'You are a sharp, constructive screenplay script doctor. Give specific, concise, filmable feedback anchored in the exact scene text. Never rewrite the whole scene; focus on high-leverage fixes.',
    input: `${sceneText}\n\nEvaluate this scene for pacing, dialogue sharpness, visual storytelling, subtext, and scene structure.`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          score: {
            type: 'integer',
            description: 'Overall scene craft score from 1 to 10.',
          },
          headline: {
            type: 'string',
            description: 'One-sentence verdict on the scene.',
          },
          strengths: {
            type: 'array',
            items: { type: 'string' },
            description: '2–3 brief specific things that work well.',
          },
          notes: {
            type: 'array',
            description: '2–4 prioritized actionable notes.',
            items: {
              type: 'object',
              properties: {
                area: {
                  type: 'string',
                  enum: ['pacing', 'dialogue', 'visual', 'subtext', 'structure'],
                },
                issue: {
                  type: 'string',
                  description: 'Concise diagnosis (1 sentence).',
                },
                suggestion: {
                  type: 'string',
                  description: 'Concrete actionable fix (1 sentence).',
                },
              },
              required: ['area', 'issue', 'suggestion'],
            },
          },
        },
        required: ['score', 'headline', 'strengths', 'notes'],
      },
    },
  });

  const parsed = parseJsonResponse<AiScriptDoctorResult>(response.output_text, 'script doctor');
  return {
    score: clamp(Number(parsed.score || 6), 1, 10),
    headline: (parsed.headline || '').trim(),
    strengths: (parsed.strengths || []).filter(Boolean).slice(0, 4),
    notes: (parsed.notes || []).filter((n) => n && n.issue && n.suggestion).slice(0, 5),
  };
}

export interface AiSuggestedLink {
  fromKind: 'act' | 'scene' | 'character' | 'flow';
  fromId: string;
  toKind: 'act' | 'scene' | 'character' | 'flow';
  toId: string;
  preset: RelationPreset;
  label: string;
  color: string;
  note: string;
}

export interface AiDialoguePolishResult {
  headline: string;
  alternatives: Array<{ character: string; original: string; polished: string; why: string }>;
  nextBeatIdeas: string[];
}

export interface AiStoryFlowSuggestion {
  label: string;
  subtitle: string;
  level: number;
  stakes: number;
  change: string;
  summary: string;
}

const PRESET_COLOR_MAP: Record<RelationPreset, string> = {
  love: '#ef4444',
  rivalry: '#f97316',
  family: '#10b981',
  alliance: '#3b82f6',
  conflict: '#e11d48',
  betrayal: '#8b5cf6',
  secret: '#f59e0b',
  story_link: '#0ea5a4',
  custom: '#64748b',
};

export async function suggestDynamicLinks(project: CineCoreProject): Promise<AiSuggestedLink[]> {
  const ai = getClient();
  const charList = project.characters.map((c) => `${c.id}: ${c.name} (${c.roleTier}, ${c.occupation})`).join('\n');
  const sceneList = project.scenes
    .slice(0, 20)
    .map((s) => `${s.id}: SC ${s.number} [Act ${s.act}] ${s.title} — ${s.synopsis || 'no synopsis'}`)
    .join('\n');

  const response = await ai.interactions.create({
    model: getGeminiModel(),
    store: false,
    system_instruction:
      'You are a story architect mapping dramatic relationships between characters, acts (1, 2, 3), and scenes. Only reference exact IDs provided. Use preset "love" for romantic bonds, "rivalry", "family", "alliance", "conflict", "betrayal", "secret", or "story_link".',
    input: `Project: ${project.meta.title}\nLogline: ${project.meta.logline}\n\nCharacters:\n${charList || '(none)'}\n\nActs: 1, 2, 3\n\nScenes:\n${sceneList || '(none)'}\n\nSuggest 4 to 8 meaningful dynamic links between characters and/or acts/scenes.`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          links: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                fromKind: { type: 'string', enum: ['act', 'scene', 'character', 'flow'] },
                fromId: { type: 'string' },
                toKind: { type: 'string', enum: ['act', 'scene', 'character', 'flow'] },
                toId: { type: 'string' },
                preset: {
                  type: 'string',
                  enum: ['love', 'rivalry', 'family', 'alliance', 'conflict', 'betrayal', 'secret', 'story_link'],
                },
                label: { type: 'string' },
                note: { type: 'string' },
              },
              required: ['fromKind', 'fromId', 'toKind', 'toId', 'preset', 'label', 'note'],
            },
          },
        },
        required: ['links'],
      },
    },
  });

  const parsed = parseJsonResponse<{ links: Array<Omit<AiSuggestedLink, 'color'>> }>(
    response.output_text,
    'dynamic link suggestions'
  );
  return (parsed.links || [])
    .filter((l) => l && l.fromId && l.toId && l.label)
    .slice(0, 10)
    .map((l) => ({
      ...l,
      color: PRESET_COLOR_MAP[l.preset] || '#0ea5a4',
    }));
}

export async function polishSceneDialogue(
  scene: Scene,
  locationName: string,
  toneNote = ''
): Promise<AiDialoguePolishResult> {
  const ai = getClient();
  const sceneText = formatSceneForPrompt(scene, locationName);
  const response = await ai.interactions.create({
    model: getGeminiModel(),
    store: false,
    system_instruction:
      'You are an award-winning screenwriting dialogue editor. Sharpen subtext, rhythm, and distinct voice while keeping lines concise and filmable. Also propose 2–3 compelling next-beat ideas.',
    input: `${sceneText}${toneNote ? `\nDesired Tone / Direction: ${toneNote}` : ''}\n\nProvide dialogue polish alternatives and next-beat ideas.`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          alternatives: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                character: { type: 'string' },
                original: { type: 'string' },
                polished: { type: 'string' },
                why: { type: 'string' },
              },
              required: ['character', 'original', 'polished', 'why'],
            },
          },
          nextBeatIdeas: { type: 'array', items: { type: 'string' } },
        },
        required: ['headline', 'alternatives', 'nextBeatIdeas'],
      },
    },
  });
  const parsed = parseJsonResponse<AiDialoguePolishResult>(response.output_text, 'dialogue polish');
  return {
    headline: (parsed.headline || '').trim(),
    alternatives: (parsed.alternatives || []).slice(0, 6),
    nextBeatIdeas: (parsed.nextBeatIdeas || []).filter(Boolean).slice(0, 4),
  };
}

export async function generateStoryFlowSuggestions(
  project: CineCoreProject
): Promise<AiStoryFlowSuggestion[]> {
  const ai = getClient();
  const sceneSummary = project.scenes
    .slice(0, 15)
    .map((s) => `SC ${s.number} [Act ${s.act}] ${s.title}: ${s.synopsis}`)
    .join('\n');

  const response = await ai.interactions.create({
    model: getGeminiModel(),
    store: false,
    system_instruction:
      'You are a feature-film story consultant. Map the project across 7 dramatic stages: The Setting, The Want, The Conflict, Side Quest, The Fight, Final Result, Conclusion. Use level from -5 (lowest low) to +5 (highest high) and stakes from 1 to 10.',
    input: `Title: ${project.meta.title}\nFormat: ${project.meta.format}\nGenre: ${project.meta.genre}\nLogline: ${project.meta.logline}\nPremise: ${project.meta.premise}\nScenes:\n${sceneSummary || '(blank)'}\n\nGenerate the 7 Story Flow stages tailored to this project.`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          stages: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                subtitle: { type: 'string' },
                level: { type: 'integer' },
                stakes: { type: 'integer' },
                change: { type: 'string' },
                summary: { type: 'string' },
              },
              required: ['label', 'subtitle', 'level', 'stakes', 'change', 'summary'],
            },
          },
        },
        required: ['stages'],
      },
    },
  });
  const parsed = parseJsonResponse<{ stages: AiStoryFlowSuggestion[] }>(
    response.output_text,
    'story flow suggestions'
  );
  return (parsed.stages || []).slice(0, 7).map((s) => ({
    label: (s.label || '').trim(),
    subtitle: (s.subtitle || '').trim(),
    level: clamp(Number(s.level || 0), -5, 5),
    stakes: clamp(Number(s.stakes || 5), 1, 10),
    change: (s.change || '').trim(),
    summary: (s.summary || '').trim(),
  }));
}
