import { CineCoreProject, Scene } from '../types/cinecore';
import { countWords, getSceneEighths, getSceneWordCount, normalizeCharacterName } from './screenplay';

export interface CharacterStats {
  characterId: string;
  name: string;
  color: string;
  sceneCount: number;
  sceneIds: string[];
  dialogueLines: number;
  wordCount: number;
  avgWordsPerLine: number;
  sharePercent: number;
  dialogueSamples: Array<{ sceneId: string; sceneNumber: string; text: string; extension?: string }>;
}

export interface LocationStats {
  locationId: string;
  name: string;
  sceneCount: number;
  totalEighths: number;
  shootDayCount: number;
  estimatedFee: number;
  permitStatus: string;
}

export interface ScriptWarning {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  area: 'script' | 'production' | 'schedule' | 'budget';
  message: string;
  targetPage: string;
  targetId?: string;
}

export interface ProjectAnalytics {
  totalScenes: number;
  totalEighths: number;
  estimatedPages: number;
  estimatedMinutes: number;
  totalWords: number;
  dialogueWords: number;
  actionWords: number;
  dialogueRatio: number;
  avgTension: number;
  intCount: number;
  extCount: number;
  intExtCount: number;
  dayCount: number;
  nightCount: number;
  dawnDuskCount: number;
  characterStats: CharacterStats[];
  locationStats: LocationStats[];
  actBreakdown: Array<{ act: number; scenes: number; eighths: number; avgTension: number }>;
  pacingCurve: Array<{
    sceneId: string;
    number: string;
    title: string;
    act: number;
    tension: number;
    valence: number;
    eighths: number;
    dialoguePct: number;
  }>;
  coAppearance: {
    characterIds: string[];
    names: string[];
    matrix: number[][];
  };
  warnings: ScriptWarning[];
  budget: {
    autoCastTotal: number;
    autoCrewTotal: number;
    autoLocationsTotal: number;
    autoPropsTotal: number;
    manualItemsEst: number;
    manualItemsActual: number;
    subtotalEst: number;
    contingency: number;
    tax: number;
    grandTotalEst: number;
    totalActual: number;
    byCategory: Array<{ category: string; estimated: number; actual: number }>;
  };
  readinessScore: number;
}

export function getSceneCharactersDerived(scene: Scene, project: CineCoreProject): string[] {
  const set = new Set<string>(scene.characterIds);
  for (const b of scene.blocks) {
    if (b.characterId) set.add(b.characterId);
    if (b.type === 'character') {
      const norm = normalizeCharacterName(b.text);
      const found = project.characters.find(
        (c) => c.name.toUpperCase() === norm || c.aliases.some((a) => a.toUpperCase() === norm)
      );
      if (found) set.add(found.id);
    }
    for (const ref of b.linkedEntities) {
      if (ref.kind === 'character') set.add(ref.id);
    }
  }
  return Array.from(set).filter((id) => project.characters.some((c) => c.id === id));
}

export function getScenePropsDerived(scene: Scene, project: CineCoreProject): string[] {
  const set = new Set<string>(scene.propIds);
  for (const p of project.props) {
    if (p.linkedSceneIds.includes(scene.id)) set.add(p.id);
  }
  for (const b of scene.blocks) {
    for (const ref of b.linkedEntities) {
      if (ref.kind === 'prop') set.add(ref.id);
    }
  }
  return Array.from(set).filter((id) => project.props.some((p) => p.id === id));
}

export function computeProjectAnalytics(project: CineCoreProject): ProjectAnalytics {
  const totalScenes = project.scenes.length;
  let totalEighths = 0;
  let totalWords = 0;
  let dialogueWords = 0;
  let actionWords = 0;
  let intCount = 0;
  let extCount = 0;
  let intExtCount = 0;
  let dayCount = 0;
  let nightCount = 0;
  let dawnDuskCount = 0;
  let tensionSum = 0;

  const charAccum = new Map<string, CharacterStats>();
  for (const ch of project.characters) {
    charAccum.set(ch.id, {
      characterId: ch.id,
      name: ch.name,
      color: ch.color,
      sceneCount: 0,
      sceneIds: [],
      dialogueLines: 0,
      wordCount: 0,
      avgWordsPerLine: 0,
      sharePercent: 0,
      dialogueSamples: [],
    });
  }

  const warnings: ScriptWarning[] = [];
  const pacingCurve: ProjectAnalytics['pacingCurve'] = [];
  const sceneCharSets: Array<Set<string>> = [];

  for (const scene of project.scenes) {
    const eighths = getSceneEighths(scene);
    totalEighths += eighths;
    tensionSum += scene.tension;

    if (scene.intExt === 'INT.') intCount++;
    else if (scene.intExt === 'EXT.') extCount++;
    else intExtCount++;

    if (scene.timeOfDay === 'NIGHT') nightCount++;
    else if (scene.timeOfDay === 'DAWN' || scene.timeOfDay === 'DUSK' || scene.timeOfDay === 'EVENING') dawnDuskCount++;
    else dayCount++;

    let scDlgWords = 0;
    let scActWords = 0;
    let activeSpeakerId: string | null = null;
    const scChars = new Set<string>(getSceneCharactersDerived(scene, project));

    for (const block of scene.blocks) {
      if (block.type === 'note') continue;
      const wc = countWords(block.text);
      totalWords += wc;
      if (block.type === 'character') {
        const norm = normalizeCharacterName(block.text);
        const match = project.characters.find(
          (c) => c.id === block.characterId || c.name.toUpperCase() === norm || c.aliases.some((a) => a.toUpperCase() === norm)
        );
        activeSpeakerId = match ? match.id : null;
      } else if (block.type === 'dialogue') {
        dialogueWords += wc;
        scDlgWords += wc;
        if (activeSpeakerId) {
          const cs = charAccum.get(activeSpeakerId);
          if (cs) {
            cs.dialogueLines += 1;
            cs.wordCount += wc;
            cs.dialogueSamples.push({
              sceneId: scene.id,
              sceneNumber: scene.number,
              text: block.text,
            });
          }
        }
        if (wc > 65) {
          warnings.push({
            id: `mono_${block.id}`,
            severity: 'info',
            area: 'script',
            message: `Scene ${scene.number}: Long dialogue block (${wc} words) — check pacing or break with action.`,
            targetPage: 'screenplay',
            targetId: scene.id,
          });
        }
      } else if (block.type === 'action') {
        actionWords += wc;
        scActWords += wc;
        if (wc > 60) {
          warnings.push({
            id: `wall_${block.id}`,
            severity: 'warning',
            area: 'script',
            message: `Scene ${scene.number}: Action paragraph is dense (${wc} words, >4 lines). Consider splitting.`,
            targetPage: 'screenplay',
            targetId: scene.id,
          });
        }
      } else if (block.type === 'parenthetical') {
        // does not reset speaker
      } else {
        activeSpeakerId = null;
      }
    }

    for (const cid of scChars) {
      const cs = charAccum.get(cid);
      if (cs) {
        cs.sceneCount += 1;
        cs.sceneIds.push(scene.id);
      }
    }
    sceneCharSets.push(scChars);

    if (!scene.locationId) {
      warnings.push({
        id: `noloc_${scene.id}`,
        severity: 'warning',
        area: 'production',
        message: `Scene ${scene.number} (${scene.title}) has no linked Location record.`,
        targetPage: 'locations',
        targetId: scene.id,
      });
    }
    if (!scene.shootDayId) {
      warnings.push({
        id: `nosched_${scene.id}`,
        severity: 'info',
        area: 'schedule',
        message: `Scene ${scene.number} (${scene.title}) is not assigned to a Shoot Day yet.`,
        targetPage: 'schedule',
        targetId: scene.id,
      });
    }

    const scTotal = scDlgWords + scActWords;
    pacingCurve.push({
      sceneId: scene.id,
      number: scene.number,
      title: scene.title,
      act: scene.act,
      tension: scene.tension,
      valence: scene.valence,
      eighths,
      dialoguePct: scTotal > 0 ? Math.round((scDlgWords / scTotal) * 100) : 0,
    });
  }

  const totalCharWords = Array.from(charAccum.values()).reduce((s, c) => s + c.wordCount, 0);
  const characterStats = Array.from(charAccum.values())
    .map((c) => ({
      ...c,
      avgWordsPerLine: c.dialogueLines > 0 ? Math.round(c.wordCount / c.dialogueLines) : 0,
      sharePercent: totalCharWords > 0 ? Math.round((c.wordCount / totalCharWords) * 100) : 0,
    }))
    .sort((a, b) => b.wordCount - a.wordCount || b.sceneCount - a.sceneCount);

  // Location stats
  const locationStats: LocationStats[] = project.locations.map((loc) => {
    const locScenes = project.scenes.filter((s) => s.locationId === loc.id);
    const totalLocEighths = locScenes.reduce((s, sc) => s + getSceneEighths(sc), 0);
    const shootDaySet = new Set(locScenes.map((s) => s.shootDayId).filter(Boolean));
    const days = Math.max(shootDaySet.size, locScenes.length > 0 ? 1 : 0);
    if (locScenes.length > 0 && (loc.permitStatus === 'scouting' || loc.permitStatus === 'pending' || loc.permitStatus === 'denied')) {
      warnings.push({
        id: `permit_${loc.id}`,
        severity: loc.permitStatus === 'denied' ? 'critical' : 'warning',
        area: 'production',
        message: `Location "${loc.name}" permit is ${loc.permitStatus.toUpperCase()} (${locScenes.length} scene${locScenes.length === 1 ? '' : 's'}).`,
        targetPage: 'locations',
        targetId: loc.id,
      });
    }
    return {
      locationId: loc.id,
      name: loc.name,
      sceneCount: locScenes.length,
      totalEighths: totalLocEighths,
      shootDayCount: shootDaySet.size,
      estimatedFee: loc.dailyFee * days + loc.permitCost,
      permitStatus: loc.permitStatus,
    };
  });

  // Props warnings
  for (const prop of project.props) {
    if (prop.importance === 'hero' && (prop.status === 'concept' || prop.status === 'sourcing')) {
      warnings.push({
        id: `prop_${prop.id}`,
        severity: 'warning',
        area: 'production',
        message: `Hero ${prop.category} "${prop.name}" is still in ${prop.status.toUpperCase()} status.`,
        targetPage: 'props',
        targetId: prop.id,
      });
    }
  }

  // Actor conflict check on shoot days
  for (const actor of project.actors) {
    for (const day of project.shootDays) {
      if (day.date && actor.unavailableDates.includes(day.date)) {
        const called =
          Boolean(day.castCallTimes[actor.id]) ||
          day.sceneIds.some((sid) => {
            const sc = project.scenes.find((s) => s.id === sid);
            if (!sc) return false;
            const scChars = getSceneCharactersDerived(sc, project);
            return scChars.some((cid) => actor.roleCharacterIds.includes(cid));
          });
        if (called) {
          warnings.push({
            id: `conflict_${actor.id}_${day.id}`,
            severity: 'critical',
            area: 'schedule',
            message: `Scheduling conflict: Actor ${actor.name} is unavailable on Day ${day.dayNumber} (${day.date}).`,
            targetPage: 'schedule',
            targetId: day.id,
          });
        }
      }
    }
  }

  // Act breakdown
  const actMap = new Map<number, { scenes: number; eighths: number; tensionSum: number }>();
  for (const sc of project.scenes) {
    const a = actMap.get(sc.act) || { scenes: 0, eighths: 0, tensionSum: 0 };
    a.scenes += 1;
    a.eighths += getSceneEighths(sc);
    a.tensionSum += sc.tension;
    actMap.set(sc.act, a);
  }
  const actBreakdown = Array.from(actMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([act, v]) => ({
      act,
      scenes: v.scenes,
      eighths: v.eighths,
      avgTension: v.scenes > 0 ? Math.round((v.tensionSum / v.scenes) * 10) / 10 : 0,
    }));

  // Co-appearance matrix (top 8 characters)
  const topChars = characterStats.slice(0, 8);
  const matrix: number[][] = topChars.map(() => topChars.map(() => 0));
  for (let i = 0; i < topChars.length; i++) {
    for (let j = 0; j < topChars.length; j++) {
      let count = 0;
      for (const sSet of sceneCharSets) {
        if (sSet.has(topChars[i].characterId) && sSet.has(topChars[j].characterId)) {
          count++;
        }
      }
      matrix[i][j] = count;
    }
  }

  // Live Budget Auto-Aggregation
  const shootDayCount = Math.max(project.shootDays.length, 1);
  const autoCastTotal = project.actors.reduce((sum, actor) => {
    const activeDays = project.shootDays.filter((day) =>
      day.sceneIds.some((sid) => {
        const sc = project.scenes.find((s) => s.id === sid);
        if (!sc) return false;
        const scChars = getSceneCharactersDerived(sc, project);
        return scChars.some((cid) => actor.roleCharacterIds.includes(cid));
      })
    ).length;
    return sum + actor.dayRate * Math.max(activeDays, actor.status === 'confirmed' ? 1 : 0);
  }, 0);

  const autoCrewTotal = project.crew.reduce((sum, cm) => sum + cm.dayRate * shootDayCount, 0);
  const autoLocationsTotal = locationStats.reduce((sum, ls) => sum + ls.estimatedFee, 0);
  const autoPropsTotal = project.props.reduce((sum, p) => sum + p.costEstimate, 0);
  const autoPropsActual = project.props.reduce((sum, p) => sum + p.costActual, 0);

  const manualItemsEst = project.budgetItems.reduce((s, b) => s + b.quantity * b.unitCost, 0);
  const manualItemsActual = project.budgetItems.reduce((s, b) => s + b.actualCost, 0);

  const catTotals = new Map<string, { estimated: number; actual: number }>();
  const addCat = (cat: string, est: number, act: number) => {
    const cur = catTotals.get(cat) || { estimated: 0, actual: 0 };
    cur.estimated += est;
    cur.actual += act;
    catTotals.set(cat, cur);
  };
  addCat('Cast', autoCastTotal, 0);
  addCat('Crew', autoCrewTotal, 0);
  addCat('Locations & Permits', autoLocationsTotal, 0);
  addCat('Art, Props & Wardrobe', autoPropsTotal, autoPropsActual);
  for (const item of project.budgetItems) {
    addCat(item.category, item.quantity * item.unitCost, item.actualCost);
  }

  const subtotalEst = autoCastTotal + autoCrewTotal + autoLocationsTotal + autoPropsTotal + manualItemsEst;
  const contingency = Math.round(subtotalEst * ((project.budgetContingencyPercent || 0) / 100));
  const tax = Math.round((subtotalEst + contingency) * ((project.budgetTaxPercent || 0) / 100));
  const grandTotalEst = subtotalEst + contingency + tax;
  const totalActual = autoPropsActual + manualItemsActual;

  const estimatedPages = Math.round((totalEighths / 8) * 10) / 10;
  const dialogueTotal = dialogueWords + actionWords;

  // Readiness Score (0–100)
  const checks = [
    totalScenes > 0 ? 15 : 0,
    project.scenes.filter((s) => s.locationId).length / Math.max(totalScenes, 1) * 15,
    project.scenes.filter((s) => s.shootDayId).length / Math.max(totalScenes, 1) * 15,
    project.locations.filter((l) => l.permitStatus === 'approved' || l.permitStatus === 'locked').length /
      Math.max(project.locations.length, 1) * 15,
    project.characters.filter((c) => c.actorId).length / Math.max(project.characters.length, 1) * 15,
    project.props.filter((p) => ['acquired', 'on_set', 'wrapped'].includes(p.status)).length /
      Math.max(project.props.length, 1) * 15,
    project.meta.logline.trim().length > 20 ? 10 : 0,
  ];
  const readinessScore = Math.round(checks.reduce((a, b) => a + b, 0));

  return {
    totalScenes,
    totalEighths,
    estimatedPages,
    estimatedMinutes: Math.max(1, Math.round(estimatedPages)),
    totalWords,
    dialogueWords,
    actionWords,
    dialogueRatio: dialogueTotal > 0 ? Math.round((dialogueWords / dialogueTotal) * 100) : 0,
    avgTension: totalScenes > 0 ? Math.round((tensionSum / totalScenes) * 10) / 10 : 0,
    intCount,
    extCount,
    intExtCount,
    dayCount,
    nightCount,
    dawnDuskCount,
    characterStats,
    locationStats,
    actBreakdown,
    pacingCurve,
    coAppearance: {
      characterIds: topChars.map((c) => c.characterId),
      names: topChars.map((c) => c.name),
      matrix,
    },
    warnings,
    budget: {
      autoCastTotal,
      autoCrewTotal,
      autoLocationsTotal,
      autoPropsTotal,
      manualItemsEst,
      manualItemsActual,
      subtotalEst,
      contingency,
      tax,
      grandTotalEst,
      totalActual,
      byCategory: Array.from(catTotals.entries())
        .map(([category, v]) => ({ category, ...v }))
        .sort((a, b) => b.estimated - a.estimated),
    },
    readinessScore,
  };
}

export function getSceneWordTotal(scene: Scene): number {
  return getSceneWordCount(scene);
}
