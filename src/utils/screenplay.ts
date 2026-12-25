import {
  BreakdownCategory,
  IntExt,
  CineCoreProject,
  Scene,
  ScriptBlock,
  ScriptElementType,
  TimeOfDay,
} from '../types/cinecore';
import { makeId } from './id';

export const ELEMENT_META: Record<
  ScriptElementType,
  { label: string; short: string; shortcut: string; hint: string }
> = {
  scene_heading: {
    label: 'Scene Heading',
    short: 'SLUG',
    shortcut: 'Ctrl+1',
    hint: 'INT. LOCATION - DAY',
  },
  action: {
    label: 'Action',
    short: 'ACT',
    shortcut: 'Ctrl+2',
    hint: 'Describe what we see and hear...',
  },
  character: {
    label: 'Character',
    short: 'CHR',
    shortcut: 'Ctrl+3',
    hint: 'CHARACTER NAME',
  },
  parenthetical: {
    label: 'Parenthetical',
    short: 'PAR',
    shortcut: 'Ctrl+4',
    hint: '(quietly)',
  },
  dialogue: {
    label: 'Dialogue',
    short: 'DLG',
    shortcut: 'Ctrl+5',
    hint: 'Spoken dialogue line...',
  },
  transition: {
    label: 'Transition',
    short: 'TRN',
    shortcut: 'Ctrl+6',
    hint: 'CUT TO:',
  },
  shot: {
    label: 'Shot',
    short: 'SHT',
    shortcut: 'Ctrl+7',
    hint: 'CLOSE ON — THE DIAL',
  },
  note: {
    label: 'Script Note',
    short: 'NOTE',
    shortcut: 'Ctrl+8',
    hint: 'Private beat note, research reminder, or @/# link...',
  },
};

export const ELEMENT_CYCLE_ORDER: ScriptElementType[] = [
  'scene_heading',
  'action',
  'character',
  'parenthetical',
  'dialogue',
  'transition',
  'shot',
  'note',
];

export const BREAKDOWN_COLORS: Record<BreakdownCategory, { label: string; hex: string }> = {
  cast: { label: 'Cast', hex: '#d14334' },
  extras: { label: 'Extras', hex: '#c99312' },
  props: { label: 'Props', hex: '#6b4e96' },
  wardrobe: { label: 'Wardrobe', hex: '#d96b27' },
  makeup: { label: 'Makeup / Hair', hex: '#c74878' },
  vehicles: { label: 'Vehicles', hex: '#0e8599' },
  sfx: { label: 'SFX', hex: '#2563eb' },
  vfx: { label: 'VFX', hex: '#1e656d' },
  sound: { label: 'Sound / Music', hex: '#8b5a2b' },
  set_dressing: { label: 'Set Dressing', hex: '#2f7454' },
  stunts: { label: 'Stunts', hex: '#9f1239' },
  animals: { label: 'Animals', hex: '#4d7c0f' },
};

export const TIME_OF_DAY_OPTIONS: TimeOfDay[] = [
  'DAY',
  'NIGHT',
  'DAWN',
  'DUSK',
  'MORNING',
  'AFTERNOON',
  'EVENING',
  'CONTINUOUS',
  'LATER',
  'MOMENTS LATER',
];

export const INT_EXT_OPTIONS: IntExt[] = ['INT.', 'EXT.', 'INT./EXT.', 'I/E.'];

export function nextElementOnEnter(current: ScriptElementType): ScriptElementType {
  switch (current) {
    case 'scene_heading':
      return 'action';
    case 'action':
      return 'action';
    case 'character':
      return 'dialogue';
    case 'parenthetical':
      return 'dialogue';
    case 'dialogue':
      return 'character';
    case 'transition':
      return 'scene_heading';
    case 'shot':
      return 'action';
    case 'note':
      return 'action';
  }
}

export function normalizeCharacterName(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

export function extractCharacterExtension(raw: string): string {
  const m = raw.match(/\(([^)]+)\)/);
  return m ? m[1].trim().toUpperCase() : '';
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/** Industry-standard rough screenplay line estimation per block */
export function estimateBlockLines(block: ScriptBlock): number {
  if (block.type === 'note') return 0;
  const text = block.text.trim();
  if (!text) return 1;
  const charsPerLine: Record<ScriptElementType, number> = {
    scene_heading: 60,
    action: 60,
    character: 38,
    parenthetical: 25,
    dialogue: 35,
    transition: 50,
    shot: 60,
    note: 60,
  };
  const explicitLines = text.split('\n');
  let lines = 0;
  const cpl = charsPerLine[block.type];
  for (const l of explicitLines) {
    lines += Math.max(1, Math.ceil(l.length / cpl));
  }
  const spacing =
    block.type === 'scene_heading' || block.type === 'action' || block.type === 'character' || block.type === 'transition'
      ? 1
      : 0;
  return lines + spacing;
}

/** Standard US script page ~54 lines, measured in 1/8ths of a page */
export function getSceneEighths(scene: Scene): number {
  if (scene.pageOffsetOverride && scene.pageOffsetOverride > 0) {
    return scene.pageOffsetOverride;
  }
  const totalLines = scene.blocks.reduce((sum, b) => sum + estimateBlockLines(b), 0);
  return Math.max(1, Math.round((totalLines / 54) * 8));
}

export function formatEighths(eighths: number): string {
  const whole = Math.floor(eighths / 8);
  const rem = eighths % 8;
  if (whole === 0) return `${rem}/8`;
  if (rem === 0) return `${whole}`;
  return `${whole} ${rem}/8`;
}

export function getSceneWordCount(scene: Scene): number {
  return scene.blocks
    .filter((b) => b.type !== 'note')
    .reduce((sum, b) => sum + countWords(b.text), 0);
}

export function formatSlugline(scene: Scene, locationName?: string): string {
  const loc = (locationName || scene.subLocation || 'UNTITLED LOCATION').toUpperCase();
  const sub =
    locationName && scene.subLocation && scene.subLocation.toUpperCase() !== locationName.toUpperCase()
      ? ` — ${scene.subLocation.toUpperCase()}`
      : '';
  return `${scene.intExt} ${loc}${sub} - ${scene.timeOfDay}`;
}

export function parseSlugline(input: string): {
  intExt: IntExt;
  locationText: string;
  timeOfDay: TimeOfDay;
} {
  let clean = input.trim().toUpperCase();
  let intExt: IntExt = 'INT.';
  for (const prefix of ['INT./EXT.', 'INT/EXT.', 'I/E.', 'INT.', 'EXT.', 'INT', 'EXT']) {
    if (clean.startsWith(prefix + ' ') || clean === prefix) {
      if (prefix.startsWith('INT./') || prefix.startsWith('INT/')) intExt = 'INT./EXT.';
      else if (prefix.startsWith('I/E')) intExt = 'I/E.';
      else if (prefix.startsWith('EXT')) intExt = 'EXT.';
      else intExt = 'INT.';
      clean = clean.slice(prefix.length).trim();
      break;
    }
  }
  let timeOfDay: TimeOfDay = 'DAY';
  const dashIdx = clean.lastIndexOf('-');
  if (dashIdx > 0) {
    const candidate = clean.slice(dashIdx + 1).trim();
    const matched = TIME_OF_DAY_OPTIONS.find((t) => candidate.startsWith(t));
    if (matched) {
      timeOfDay = matched;
      clean = clean.slice(0, dashIdx).trim();
    }
  }
  return { intExt, locationText: clean, timeOfDay };
}

export interface DetectedEntityCandidate {
  key: string;
  label: string;
  category: BreakdownCategory;
  kind: 'character' | 'prop' | 'location' | 'suggested_tag';
  entityId?: string;
  alreadyLinked: boolean;
  sourceSnippet: string;
}

const COMMON_STOP_CAPS = new Set([
  'INT', 'EXT', 'DAY', 'NIGHT', 'DAWN', 'DUSK', 'MORNING', 'EVENING', 'AFTERNOON',
  'CONTINUOUS', 'LATER', 'MOMENTS', 'CUT', 'TO', 'FADE', 'IN', 'OUT', 'BLACK', 'THE',
  'AND', 'OR', 'OF', 'A', 'AN', 'ON', 'AT', 'BY', 'FOR', 'WITH', 'FROM', 'INTO', 'OVER',
  'CLOSE', 'WIDE', 'ANGLE', 'POV', 'OS', 'VO', 'CONT', 'CONTD', 'SMASH', 'DISSOLVE',
  'MATCH', 'TITLE', 'SUPER', 'FLASHBACK', 'MONTAGE', 'SERIES', 'SHOTS', 'END', 'BACK',
  'BEAT', 'PAUSE', 'SILENCE', 'RESUME', 'HERE', 'NOW', 'THEN', 'YES', 'NO', 'OK',
]);

const SFX_HINTS = ['THUNDER', 'RAIN', 'SIREN', 'ALARM', 'STATIC', 'CRACKLE', 'HUM', 'CRASH', 'GUNSHOT', 'WHISTLE', 'FOGHORN', 'BELL', 'ENGINE', 'SCREAM', 'WHISPER', 'ECHO'];

/** Scans a single scene's text to auto-detect linked entities & unlinked ALL-CAPS production items */
export function scanSceneEntities(scene: Scene, project: CineCoreProject): DetectedEntityCandidate[] {
  const fullText = scene.blocks
    .filter((b) => b.type !== 'note')
    .map((b) => b.text)
    .join('\n');
  const upperText = fullText.toUpperCase();
  const candidates: DetectedEntityCandidate[] = [];
  const seen = new Set<string>();

  // 1. Existing Characters
  for (const ch of project.characters) {
    const namesToCheck = [ch.name, ...ch.aliases].filter(Boolean);
    const hit = namesToCheck.some((n) => {
      const escaped = n.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\b${escaped}\\b`).test(upperText);
    });
    const speakingHit = scene.blocks.some(
      (b) => b.type === 'character' && normalizeCharacterName(b.text) === ch.name.toUpperCase()
    );
    if (hit || speakingHit) {
      const key = `char:${ch.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push({
          key,
          label: ch.name,
          category: 'cast',
          kind: 'character',
          entityId: ch.id,
          alreadyLinked: scene.characterIds.includes(ch.id),
          sourceSnippet: speakingHit ? 'Speaking role in scene' : 'Mentioned in scene text',
        });
      }
    }
  }

  // 2. Existing Props / Wardrobe / Vehicles / SFX / VFX
  for (const prop of project.props) {
    const escaped = prop.name.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`);
    if (escaped.length > 2 && regex.test(upperText)) {
      const key = `prop:${prop.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        const catMap: Record<string, BreakdownCategory> = {
          prop: 'props',
          wardrobe: 'wardrobe',
          vehicle: 'vehicles',
          set_dressing: 'set_dressing',
          sfx: 'sfx',
          vfx: 'vfx',
          sound: 'sound',
          makeup: 'makeup',
          animal: 'animals',
          weapon: 'props',
        };
        candidates.push({
          key,
          label: prop.name,
          category: catMap[prop.category] || 'props',
          kind: 'prop',
          entityId: prop.id,
          alreadyLinked: scene.propIds.includes(prop.id) || prop.linkedSceneIds.includes(scene.id),
          sourceSnippet: `Matches ${prop.category} asset (${prop.code})`,
        });
      }
    }
  }

  // 3. Existing Locations mentioned in scene heading or action
  for (const loc of project.locations) {
    if (loc.id === scene.locationId) continue;
    const escaped = loc.scriptName.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (escaped.length > 3 && new RegExp(`\\b${escaped}\\b`).test(upperText)) {
      const key = `loc:${loc.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push({
          key,
          label: loc.name,
          category: 'set_dressing',
          kind: 'location',
          entityId: loc.id,
          alreadyLinked: scene.locationId === loc.id,
          sourceSnippet: `Slugline match: ${loc.scriptName}`,
        });
      }
    }
  }

  // 4. Detect novel ALL-CAPS nouns inside ACTION lines (classic Hollywood prop/SFX convention)
  for (const block of scene.blocks) {
    if (block.type !== 'action') continue;
    const matches = block.text.match(/\b[A-Z][A-Z0-9'-]{2,}(?:\s+[A-Z][A-Z0-9'-]{2,})?\b/g) || [];
    for (const raw of matches) {
      const clean = raw.trim();
      if (COMMON_STOP_CAPS.has(clean)) continue;
      if (clean.split(' ').every((w) => COMMON_STOP_CAPS.has(w))) continue;
      const matchesChar = project.characters.some(
        (c) => c.name.toUpperCase() === clean || c.name.toUpperCase().includes(clean)
      );
      const matchesProp = project.props.some(
        (p) => p.name.toUpperCase() === clean || p.name.toUpperCase().includes(clean)
      );
      const alreadyTagged = scene.breakdownTags.some((t) => t.label.toUpperCase() === clean);
      if (matchesChar || matchesProp) continue;
      const isSound = SFX_HINTS.some((s) => clean.includes(s));
      const key = `tag:${clean}`;
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push({
          key,
          label: clean
            .toLowerCase()
            .replace(/\b\w/g, (ch) => ch.toUpperCase()),
          category: isSound ? 'sound' : 'props',
          kind: 'suggested_tag',
          alreadyLinked: alreadyTagged,
          sourceSnippet: block.text.slice(0, 88) + (block.text.length > 88 ? '…' : ''),
        });
      }
    }
  }

  return candidates;
}

/** Parses spoken dictation commands into screenplay operations */
export interface VoiceCommandResult {
  action: 'switch_type' | 'new_scene' | 'append_text' | 'stop' | 'undo' | 'newline';
  elementType?: ScriptElementType;
  text?: string;
}

export function parseVoiceInput(rawTranscript: string): VoiceCommandResult {
  const text = rawTranscript.trim();
  const lower = text.toLowerCase();

  if (/^(stop dictation|stop listening|end dictation)$/.test(lower)) {
    return { action: 'stop' };
  }
  if (/^(undo|undo last)$/.test(lower)) {
    return { action: 'undo' };
  }
  if (/^(new line|next line|next block)$/.test(lower)) {
    return { action: 'newline' };
  }

  const sceneMatch = lower.match(/^(?:new scene|scene heading|scene)\s+(.+)$/);
  if (sceneMatch) {
    let body = sceneMatch[1]
      .replace(/\binterior\b/gi, 'INT.')
      .replace(/\bexterior\b/gi, 'EXT.')
      .replace(/\bdash\b/gi, '-');
    return { action: 'new_scene', elementType: 'scene_heading', text: body.toUpperCase() };
  }

  const typePrefixes: Array<{ re: RegExp; type: ScriptElementType }> = [
    { re: /^(?:character|speaker)(?:\s+(.+))?$/i, type: 'character' },
    { re: /^(?:dialogue|line|speaks)(?:\s+(.+))?$/i, type: 'dialogue' },
    { re: /^(?:action|description|direction)(?:\s+(.+))?$/i, type: 'action' },
    { re: /^(?:parenthetical|whisper|tone)(?:\s+(.+))?$/i, type: 'parenthetical' },
    { re: /^(?:transition)(?:\s+(.+))?$/i, type: 'transition' },
    { re: /^(?:shot|camera)(?:\s+(.+))?$/i, type: 'shot' },
    { re: /^(?:note|script note)(?:\s+(.+))?$/i, type: 'note' },
  ];

  for (const tp of typePrefixes) {
    const m = text.match(tp.re);
    if (m) {
      let rest = (m[1] || '').trim();
      rest = applyVoicePunctuation(rest);
      if (tp.type === 'character' || tp.type === 'transition' || tp.type === 'shot') {
        rest = rest.toUpperCase();
      }
      if (tp.type === 'parenthetical' && rest && !rest.startsWith('(')) {
        rest = `(${rest})`;
      }
      return { action: 'switch_type', elementType: tp.type, text: rest };
    }
  }

  return { action: 'append_text', text: applyVoicePunctuation(text) };
}

export function applyVoicePunctuation(text: string): string {
  return text
    .replace(/\s*\bperiod\b/gi, '.')
    .replace(/\s*\bcomma\b/gi, ',')
    .replace(/\s*\bquestion mark\b/gi, '?')
    .replace(/\s*\bexclamation (?:mark|point)\b/gi, '!')
    .replace(/\s*\bellipsis\b/gi, '...')
    .replace(/\s*\bcolon\b/gi, ':')
    .replace(/\s*\bsemicolon\b/gi, ';')
    .replace(/\s*\bdash\b/gi, ' — ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Export project screenplay to standard Fountain (.fountain) text */
export function exportToFountain(project: CineCoreProject): string {
  const lines: string[] = [];
  lines.push(`Title: ${project.meta.title}`);
  if (project.meta.writtenBy) lines.push(`Author: ${project.meta.writtenBy}`);
  if (project.meta.draftName) lines.push(`Draft date: ${project.meta.draftName}`);
  lines.push(`Notes: Exported from CineCore Screenplay Studio`);
  lines.push('');

  for (const scene of project.scenes) {
    const loc = project.locations.find((l) => l.id === scene.locationId);
    const hasHeading = scene.blocks.some((b) => b.type === 'scene_heading');
    if (!hasHeading) {
      lines.push(formatSlugline(scene, loc?.scriptName || loc?.name));
      lines.push('');
    }
    for (const block of scene.blocks) {
      const t = block.text.trim();
      if (!t) continue;
      switch (block.type) {
        case 'scene_heading':
          lines.push(t.toUpperCase());
          lines.push('');
          break;
        case 'action':
          lines.push(t);
          lines.push('');
          break;
        case 'character':
          lines.push(t.toUpperCase());
          break;
        case 'parenthetical':
          lines.push(t.startsWith('(') ? t : `(${t})`);
          break;
        case 'dialogue':
          lines.push(t);
          lines.push('');
          break;
        case 'transition':
          lines.push(`> ${t.toUpperCase()}`);
          lines.push('');
          break;
        case 'shot':
          lines.push(`.${t.toUpperCase()}`);
          lines.push('');
          break;
        case 'note':
          lines.push(`[[${t}]]`);
          lines.push('');
          break;
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

/** Import Fountain (.fountain / .txt) screenplay text into Scenes & Blocks */
export function importFromFountain(raw: string): {
  title?: string;
  scenes: Scene[];
  detectedCharacterNames: string[];
} {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  let title: string | undefined;
  let bodyStart = 0;

  // Parse optional Fountain title page metadata
  for (let i = 0; i < Math.min(lines.length, 15); i++) {
    const l = lines[i].trim();
    if (!l) {
      if (i > 0) bodyStart = i + 1;
      break;
    }
    const titleMatch = l.match(/^title:\s*(.+)$/i);
    if (titleMatch) title = titleMatch[1].trim();
    else if (!/^[A-Za-z ]+:/.test(l)) {
      bodyStart = 0;
      break;
    }
  }

  const scenes: Scene[] = [];
  const charSet = new Set<string>();
  const sceneColors = ['#c84b31', '#1e656d', '#c98512', '#6b4e96', '#2f7454'];
  let current: Scene | null = null;
  let prevType: ScriptElementType | null = null;

  const ensureScene = (headingText?: string) => {
    const idx = scenes.length + 1;
    const parsed = headingText
      ? parseSlugline(headingText)
      : { intExt: 'INT.' as IntExt, locationText: 'UNTITLED', timeOfDay: 'DAY' as TimeOfDay };
    const sc: Scene = {
      id: makeId('sc'),
      number: String(idx),
      act: idx <= 3 ? 1 : idx <= 8 ? 2 : 3,
      intExt: parsed.intExt,
      locationId: null,
      subLocation: parsed.locationText || 'UNTITLED',
      timeOfDay: parsed.timeOfDay,
      title: parsed.locationText ? parsed.locationText.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : `Scene ${idx}`,
      synopsis: '',
      color: sceneColors[(idx - 1) % sceneColors.length],
      status: 'draft',
      tension: 5,
      valence: 0,
      mood: 'Atmospheric',
      plotline: 'A-Story',
      blocks: [],
      characterIds: [],
      propIds: [],
      crewIds: [],
      beatIds: [],
      breakdownTags: [],
      continuityNotes: '',
      notes: '',
      extrasCount: 0,
      shootDayId: null,
      stuntWarning: false,
      vfxNote: '',
      soundNote: '',
      updatedAt: new Date().toISOString(),
    };
    if (headingText) {
      sc.blocks.push({
        id: makeId('blk'),
        type: 'scene_heading',
        text: headingText.toUpperCase(),
        linkedEntities: [],
        updatedAt: new Date().toISOString(),
      });
    }
    scenes.push(sc);
    current = sc;
    prevType = headingText ? 'scene_heading' : null;
  };

  for (let i = bodyStart; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();
    if (!line) {
      prevType = null;
      continue;
    }

    // Scene heading
    if (/^(INT\.|EXT\.|INT\/EXT\.|INT\.\/EXT\.|I\/E\.|\.[A-Z])/i.test(line) && !line.startsWith('...')) {
      const cleaned = line.startsWith('.') && !/^\.\./.test(line) ? line.slice(1) : line;
      if (/^(INT|EXT|I\/E)/i.test(cleaned)) {
        ensureScene(cleaned);
        continue;
      }
      if (!current) ensureScene();
      current!.blocks.push({
        id: makeId('blk'),
        type: 'shot',
        text: cleaned.toUpperCase(),
        linkedEntities: [],
        updatedAt: new Date().toISOString(),
      });
      prevType = 'shot';
      continue;
    }

    if (!current) ensureScene();

    // Note [[...]]
    if (line.startsWith('[[') && line.endsWith(']]')) {
      current!.blocks.push({
        id: makeId('blk'),
        type: 'note',
        text: line.slice(2, -2).trim(),
        linkedEntities: [],
        updatedAt: new Date().toISOString(),
      });
      prevType = 'note';
      continue;
    }

    // Transition
    if (line.startsWith('>') || (line === line.toUpperCase() && line.endsWith('TO:'))) {
      current!.blocks.push({
        id: makeId('blk'),
        type: 'transition',
        text: line.replace(/^>\s*/, '').toUpperCase(),
        linkedEntities: [],
        updatedAt: new Date().toISOString(),
      });
      prevType = 'transition';
      continue;
    }

    // Parenthetical
    if ((prevType === 'character' || prevType === 'dialogue') && line.startsWith('(') && line.endsWith(')')) {
      current!.blocks.push({
        id: makeId('blk'),
        type: 'parenthetical',
        text: line,
        linkedEntities: [],
        updatedAt: new Date().toISOString(),
      });
      prevType = 'parenthetical';
      continue;
    }

    // Character cue (all caps line followed by dialogue)
    const nextLine = (lines[i + 1] || '').trim();
    const isAllCaps = line === line.toUpperCase() && /[A-Z]/.test(line) && line.length <= 36;
    if (isAllCaps && prevType === null && nextLine.length > 0 && !line.endsWith('.')) {
      const nameOnly = normalizeCharacterName(line);
      if (nameOnly) charSet.add(nameOnly);
      current!.blocks.push({
        id: makeId('blk'),
        type: 'character',
        text: line,
        linkedEntities: [],
        updatedAt: new Date().toISOString(),
      });
      prevType = 'character';
      continue;
    }

    // Dialogue
    if (prevType === 'character' || prevType === 'parenthetical' || prevType === 'dialogue') {
      current!.blocks.push({
        id: makeId('blk'),
        type: 'dialogue',
        text: line,
        linkedEntities: [],
        updatedAt: new Date().toISOString(),
      });
      prevType = 'dialogue';
      continue;
    }

    // Default: Action
    current!.blocks.push({
      id: makeId('blk'),
      type: 'action',
      text: line,
      linkedEntities: [],
      updatedAt: new Date().toISOString(),
    });
    prevType = 'action';
  }

  return { title, scenes, detectedCharacterNames: Array.from(charSet) };
}
