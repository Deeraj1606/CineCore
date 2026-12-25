import { CineCoreProject, Scene, TimeOfDay } from '../types/cinecore';
import {
  estimateBlockLines,
  getSceneEighths,
  getSceneWordCount,
  normalizeCharacterName,
  countWords,
} from './screenplay';

export interface SceneCharacterTiming {
  characterId?: string;
  name: string;
  color: string;
  lines: number;
  words: number;
  sharePercent: number;
  estSeconds: number;
  extensions: string[];
}

export interface TimingBucket {
  timeOfDay: string;
  scenes: number;
  eighths: number;
  estSeconds: number;
  percent: number;
}

export interface LocationUsageRow {
  locationId: string | null;
  name: string;
  color: string;
  scenes: number;
  sceneNumbers: string[];
  eighths: number;
  estSeconds: number;
  percent: number;
  permitStatus?: string;
}

export interface ActBreakdownRow {
  act: 1 | 2 | 3 | 4 | 5;
  scenes: number;
  eighths: number;
  estSeconds: number;
  percent: number;
  dayScenes: number;
  nightScenes: number;
}

export interface ShootLightingStats {
  dayScenes: number;
  nightScenes: number;
  dawnDuskScenes: number;
  intScenes: number;
  extScenes: number;
  intExtScenes: number;
  totalShots: number;
  dayShots: number;
  nightShots: number;
  dawnDuskShots: number;
}

export interface SceneAnalyticsResult {
  eighths: number;
  words: number;
  dialogueWords: number;
  actionWords: number;
  dialoguePercent: number;
  actionPercent: number;
  estSeconds: number;
  startSeconds: number;
  endSeconds: number;
  totalScriptSeconds: number;
  totalScriptEighths: number;
  startPage: number;
  endPage: number;
  sceneSharePercent: number;
  characters: SceneCharacterTiming[];
  currentLocation: LocationUsageRow;
  allLocations: LocationUsageRow[];
  timeBuckets: TimingBucket[];
  scriptCharacters: SceneCharacterTiming[];
  lighting: ShootLightingStats;
  acts: ActBreakdownRow[];
}

export function classifyTimeBucket(timeOfDay: string): 'day' | 'night' | 'dawn_dusk' {
  const t = (timeOfDay || '').toUpperCase();
  if (t.includes('NIGHT') || t.includes('EVENING')) return 'night';
  if (t.includes('DAWN') || t.includes('DUSK')) return 'dawn_dusk';
  return 'day';
}

/** Format seconds into mm:ss (or h:mm:ss for features) */
export function formatRuntime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/** 1 page (~54 lines, 8/8ths) ≈ 60 seconds; honors scene.estimatedMinutesOverride if set */
export function getSceneRuntimeSeconds(scene: Scene): number {
  if (scene.estimatedMinutesOverride && scene.estimatedMinutesOverride > 0) {
    return Math.round(scene.estimatedMinutesOverride * 60);
  }
  const eighths = getSceneEighths(scene);
  return Math.max(8, Math.round((eighths / 8) * 60));
}

/** Compute cumulative start/end timestamps & page breaks for every scene */
export function getSceneTimelineMap(
  scenes: Scene[]
): Map<string, { startSeconds: number; endSeconds: number; startPage: number; endPage: number; eighths: number }> {
  const map = new Map<
    string,
    { startSeconds: number; endSeconds: number; startPage: number; endPage: number; eighths: number }
  >();
  let runningSeconds = 0;
  let runningEighths = 0;
  for (const sc of scenes) {
    const eighths = getSceneEighths(sc);
    const dur = getSceneRuntimeSeconds(sc);
    const startPage = Math.floor(runningEighths / 8) + 1;
    const endEighths = runningEighths + eighths;
    const endPage = Math.max(startPage, Math.ceil(endEighths / 8));
    map.set(sc.id, {
      startSeconds: runningSeconds,
      endSeconds: runningSeconds + dur,
      startPage,
      endPage,
      eighths,
    });
    runningSeconds += dur;
    runningEighths = endEighths;
  }
  return map;
}

/** Compute speaking character metrics for a set of scenes */
function tallyCharacters(scenes: Scene[], project: CineCoreProject): SceneCharacterTiming[] {
  const map = new Map<
    string,
    { characterId?: string; name: string; color: string; lines: number; words: number; ext: Set<string> }
  >();
  const charByName = new Map(project.characters.map((c) => [c.name.toUpperCase(), c]));
  const charById = new Map(project.characters.map((c) => [c.id, c]));

  for (const sc of scenes) {
    let lastSpeakerKey: string | null = null;
    for (const blk of sc.blocks) {
      if (blk.type === 'character') {
        const norm = normalizeCharacterName(blk.text);
        if (!norm) {
          lastSpeakerKey = null;
          continue;
        }
        const extMatch = blk.text.match(/\(([^)]+)\)/);
        const matched = (blk.characterId && charById.get(blk.characterId)) || charByName.get(norm);
        const key = matched ? matched.id : `name:${norm}`;
        let entry = map.get(key);
        if (!entry) {
          entry = {
            characterId: matched?.id,
            name: matched?.name || norm,
            color: matched?.color || '#64748b',
            lines: 0,
            words: 0,
            ext: new Set<string>(),
          };
          map.set(key, entry);
        }
        entry.lines += 1;
        if (extMatch) entry.ext.add(extMatch[1].trim().toUpperCase());
        lastSpeakerKey = key;
      } else if (blk.type === 'dialogue' && lastSpeakerKey) {
        const entry = map.get(lastSpeakerKey);
        if (entry) entry.words += countWords(blk.text);
      } else if (blk.type !== 'parenthetical') {
        lastSpeakerKey = null;
      }
    }
  }

  const totalWords = Array.from(map.values()).reduce((s, e) => s + e.words, 0);
  // Spoken dialogue averages ~150 words/min (~2.5 words/sec)
  return Array.from(map.values())
    .map((e) => ({
      characterId: e.characterId,
      name: e.name,
      color: e.color,
      lines: e.lines,
      words: e.words,
      sharePercent: totalWords > 0 ? Math.round((e.words / totalWords) * 100) : 0,
      estSeconds: Math.round(e.words / 2.5),
      extensions: Array.from(e.ext),
    }))
    .sort((a, b) => b.words - a.words || b.lines - a.lines);
}

/** Determine whether a character block should display a subtle auto (CONT'D) cue */
export function getAutoContdBlockIds(scene: Scene): Set<string> {
  const result = new Set<string>();
  let prevSpeaker: string | null = null;
  let hadActionSince = false;

  for (const blk of scene.blocks) {
    if (blk.type === 'scene_heading') {
      prevSpeaker = null;
      hadActionSince = false;
    } else if (blk.type === 'action' || blk.type === 'shot') {
      hadActionSince = true;
    } else if (blk.type === 'character') {
      const norm = normalizeCharacterName(blk.text);
      const hasExplicitExt = /\([^)]*\)/.test(blk.text);
      if (norm && prevSpeaker === norm && hadActionSince && !hasExplicitExt) {
        result.add(blk.id);
      }
      if (norm) {
        prevSpeaker = norm;
        hadActionSince = false;
      }
    }
  }
  return result;
}

/** Returns approximate page boundary index (block id -> new page number) inside continuous script */
export function computePageBreakMarkers(scenes: Scene[]): Map<string, number> {
  const markers = new Map<string, number>();
  let totalLines = 0;
  let currentPage = 1;

  for (const sc of scenes) {
    for (const blk of sc.blocks) {
      totalLines += estimateBlockLines(blk);
      const nextPage = Math.floor(totalLines / 54) + 1;
      if (nextPage > currentPage) {
        currentPage = nextPage;
        markers.set(blk.id, currentPage);
      }
    }
  }
  return markers;
}

/** Full live analytics for the active scene AND whole screenplay */
export function computeSceneAnalytics(scene: Scene, project: CineCoreProject): SceneAnalyticsResult {
  const timeline = getSceneTimelineMap(project.scenes);
  const slot = timeline.get(scene.id) || {
    startSeconds: 0,
    endSeconds: getSceneRuntimeSeconds(scene),
    startPage: 1,
    endPage: 1,
    eighths: getSceneEighths(scene),
  };

  let totalScriptSeconds = 0;
  let totalScriptEighths = 0;
  for (const sc of project.scenes) {
    totalScriptSeconds += getSceneRuntimeSeconds(sc);
    totalScriptEighths += getSceneEighths(sc);
  }

  const dialogueWords = scene.blocks
    .filter((b) => b.type === 'dialogue' || b.type === 'parenthetical')
    .reduce((s, b) => s + countWords(b.text), 0);
  const actionWords = scene.blocks
    .filter((b) => b.type === 'action' || b.type === 'shot')
    .reduce((s, b) => s + countWords(b.text), 0);
  const daTotal = Math.max(dialogueWords + actionWords, 1);

  // Location usage across whole script
  const locMap = new Map<string, LocationUsageRow>();
  for (const sc of project.scenes) {
    const locObj = sc.locationId ? project.locations.find((l) => l.id === sc.locationId) : undefined;
    const key = locObj ? locObj.id : `sub:${(sc.subLocation || 'UNTITLED').toUpperCase()}`;
    const eighths = getSceneEighths(sc);
    const dur = getSceneRuntimeSeconds(sc);
    let row = locMap.get(key);
    if (!row) {
      row = {
        locationId: locObj?.id || null,
        name: locObj?.name || sc.subLocation || 'Unassigned Location',
        color: locObj?.color || '#64748b',
        scenes: 0,
        sceneNumbers: [],
        eighths: 0,
        estSeconds: 0,
        percent: 0,
        permitStatus: locObj?.permitStatus,
      };
      locMap.set(key, row);
    }
    row.scenes += 1;
    row.sceneNumbers.push(sc.number);
    row.eighths += eighths;
    row.estSeconds += dur;
  }
  const allLocations = Array.from(locMap.values())
    .map((r) => ({
      ...r,
      percent: totalScriptSeconds > 0 ? Math.round((r.estSeconds / totalScriptSeconds) * 100) : 0,
    }))
    .sort((a, b) => b.estSeconds - a.estSeconds || b.scenes - a.scenes);

  const curLocKey = scene.locationId
    ? scene.locationId
    : `sub:${(scene.subLocation || 'UNTITLED').toUpperCase()}`;
  const currentLocation =
    locMap.get(curLocKey) || {
      locationId: null,
      name: scene.subLocation || 'Unassigned Location',
      color: '#64748b',
      scenes: 1,
      sceneNumbers: [scene.number],
      eighths: slot.eighths,
      estSeconds: slot.endSeconds - slot.startSeconds,
      percent: totalScriptSeconds > 0 ? Math.round(((slot.endSeconds - slot.startSeconds) / totalScriptSeconds) * 100) : 100,
    };

  // Time-of-day usage across whole script
  const todMap = new Map<TimeOfDay | string, { scenes: number; eighths: number; estSeconds: number }>();
  for (const sc of project.scenes) {
    const key = sc.timeOfDay || 'DAY';
    const cur = todMap.get(key) || { scenes: 0, eighths: 0, estSeconds: 0 };
    cur.scenes += 1;
    cur.eighths += getSceneEighths(sc);
    cur.estSeconds += getSceneRuntimeSeconds(sc);
    todMap.set(key, cur);
  }
  const timeBuckets: TimingBucket[] = Array.from(todMap.entries())
    .map(([timeOfDay, v]) => ({
      timeOfDay,
      scenes: v.scenes,
      eighths: v.eighths,
      estSeconds: v.estSeconds,
      percent: totalScriptSeconds > 0 ? Math.round((v.estSeconds / totalScriptSeconds) * 100) : 0,
    }))
    .sort((a, b) => b.estSeconds - a.estSeconds);

  // Day / Night / Dawn-Dusk + INT/EXT + actual Shot counts
  const sceneMap = new Map(project.scenes.map((sc) => [sc.id, sc]));
  let dayScenes = 0;
  let nightScenes = 0;
  let dawnDuskScenes = 0;
  let intScenes = 0;
  let extScenes = 0;
  let intExtScenes = 0;
  const actMap = new Map<1 | 2 | 3 | 4 | 5, { scenes: number; eighths: number; estSeconds: number; dayScenes: number; nightScenes: number }>();

  for (const sc of project.scenes) {
    const b = classifyTimeBucket(sc.timeOfDay);
    if (b === 'night') nightScenes += 1;
    else if (b === 'dawn_dusk') dawnDuskScenes += 1;
    else dayScenes += 1;

    if (sc.intExt === 'EXT.') extScenes += 1;
    else if (sc.intExt === 'INT.') intScenes += 1;
    else intExtScenes += 1;

    const aRow = actMap.get(sc.act) || { scenes: 0, eighths: 0, estSeconds: 0, dayScenes: 0, nightScenes: 0 };
    aRow.scenes += 1;
    aRow.eighths += getSceneEighths(sc);
    aRow.estSeconds += getSceneRuntimeSeconds(sc);
    if (b === 'night') aRow.nightScenes += 1;
    else aRow.dayScenes += 1;
    actMap.set(sc.act, aRow);
  }

  let dayShots = 0;
  let nightShots = 0;
  let dawnDuskShots = 0;
  for (const sh of project.shots) {
    const sc = sceneMap.get(sh.sceneId);
    const b = classifyTimeBucket(sc?.timeOfDay || 'DAY');
    if (b === 'night') nightShots += 1;
    else if (b === 'dawn_dusk') dawnDuskShots += 1;
    else dayShots += 1;
  }

  const lighting: ShootLightingStats = {
    dayScenes,
    nightScenes,
    dawnDuskScenes,
    intScenes,
    extScenes,
    intExtScenes,
    totalShots: project.shots.length,
    dayShots,
    nightShots,
    dawnDuskShots,
  };

  const acts: ActBreakdownRow[] = Array.from(actMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([act, v]) => ({
      act,
      scenes: v.scenes,
      eighths: v.eighths,
      estSeconds: v.estSeconds,
      percent: totalScriptSeconds > 0 ? Math.round((v.estSeconds / totalScriptSeconds) * 100) : 0,
      dayScenes: v.dayScenes,
      nightScenes: v.nightScenes,
    }));

  const sceneDur = slot.endSeconds - slot.startSeconds;

  return {
    eighths: slot.eighths,
    words: getSceneWordCount(scene),
    dialogueWords,
    actionWords,
    dialoguePercent: Math.round((dialogueWords / daTotal) * 100),
    actionPercent: Math.round((actionWords / daTotal) * 100),
    estSeconds: sceneDur,
    startSeconds: slot.startSeconds,
    endSeconds: slot.endSeconds,
    totalScriptSeconds,
    totalScriptEighths,
    startPage: slot.startPage,
    endPage: slot.endPage,
    sceneSharePercent: totalScriptSeconds > 0 ? Math.round((sceneDur / totalScriptSeconds) * 100) : 0,
    characters: tallyCharacters([scene], project),
    currentLocation: {
      ...currentLocation,
      percent: totalScriptSeconds > 0 ? Math.round((currentLocation.estSeconds / totalScriptSeconds) * 100) : 0,
    },
    allLocations,
    timeBuckets,
    scriptCharacters: tallyCharacters(project.scenes, project),
    lighting,
    acts,
  };
}
