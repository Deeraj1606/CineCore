import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyVoicePunctuation,
  countWords,
  estimateBlockLines,
  exportToFountain,
  extractCharacterExtension,
  formatEighths,
  formatSlugline,
  getSceneEighths,
  getSceneWordCount,
  importFromFountain,
  nextElementOnEnter,
  normalizeCharacterName,
  parseSlugline,
  parseVoiceInput,
  scanSceneEntities,
} from '../src/utils/screenplay';
import type { CineCoreProject, Scene, ScriptBlock } from '../src/types/cinecore';

function makeBlock(type: ScriptBlock['type'], text: string, id = 'b1'): ScriptBlock {
  return {
    id,
    type,
    text,
    linkedEntities: [],
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function makeScene(overrides: Partial<Scene> = {}): Scene {
  return {
    id: 'sc_1',
    number: '1',
    act: 1,
    intExt: 'INT.',
    locationId: 'loc_1',
    subLocation: 'CONTROL ROOM',
    timeOfDay: 'NIGHT',
    title: 'Control Room',
    synopsis: '',
    color: '#c84b31',
    status: 'draft',
    tension: 6,
    valence: -1,
    mood: 'Tense',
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
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeProject(scenes: Scene[] = []): CineCoreProject {
  return {
    id: 'proj_1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    meta: {
      title: 'MONSOON SIGNAL',
      subtitle: '',
      genre: 'Thriller',
      subgenre: '',
      format: 'Feature Film',
      logline: 'A radio engineer intercepts a distress call from her vanished brother.',
      premise: '',
      elevatorPitch: '',
      theme: '',
      tone: '',
      visualStyle: '',
      comps: '',
      targetMinutes: 100,
      aspectRatio: '2.39:1',
      currency: 'USD',
      writtenBy: 'Meera Nair',
      director: '',
      producer: '',
      draftName: 'White Draft',
      beatTemplate: 'Save the Cat',
    },
    scenes,
    characters: [
      {
        id: 'ch_1',
        name: 'MAYA',
        aliases: ['DR. RAO'],
        roleTier: 'lead',
        color: '#c84b31',
        age: '32',
        gender: 'F',
        occupation: 'Engineer',
        archetype: 'Seeker',
        tagline: '',
        physicalDescription: '',
        wardrobePalette: '',
        want: '',
        need: '',
        wound: '',
        fatalFlaw: '',
        secret: '',
        moralCompass: '',
        speechPattern: '',
        catchphrases: [],
        backstory: '',
        notes: '',
        actorId: null,
        relationships: [],
        arc: {
          type: 'positive',
          startingState: '',
          lieBelieved: '',
          truthNeeded: '',
          incitingShift: '',
          midpointReversal: '',
          darkNight: '',
          climaxChoice: '',
          resolution: '',
          points: [],
        },
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'ch_2',
        name: 'KABIR',
        aliases: [],
        roleTier: 'supporting',
        color: '#1e656d',
        age: '35',
        gender: 'M',
        occupation: 'Archivist',
        archetype: 'Ally',
        tagline: '',
        physicalDescription: '',
        wardrobePalette: '',
        want: '',
        need: '',
        wound: '',
        fatalFlaw: '',
        secret: '',
        moralCompass: '',
        speechPattern: '',
        catchphrases: [],
        backstory: '',
        notes: '',
        actorId: null,
        relationships: [],
        arc: {
          type: 'flat',
          startingState: '',
          lieBelieved: '',
          truthNeeded: '',
          incitingShift: '',
          midpointReversal: '',
          darkNight: '',
          climaxChoice: '',
          resolution: '',
          points: [],
        },
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    props: [
      {
        id: 'pr_1',
        code: 'PR-01',
        name: 'Brass Compass',
        category: 'prop',
        importance: 'hero',
        status: 'acquired',
        quantity: 1,
        vendor: '',
        ownerDept: 'Props',
        storageLocation: '',
        condition: 'good',
        costEstimate: 250,
        costActual: 200,
        description: '',
        continuityNotes: '',
        linkedCharacterIds: [],
        linkedSceneIds: [],
        checkLog: [],
      },
    ],
    locations: [
      {
        id: 'loc_1',
        name: 'Harbor Lighthouse',
        scriptName: 'LIGHTHOUSE',
        type: 'interior',
        address: '',
        city: 'Kochi',
        coordinates: '',
        ownerName: '',
        ownerPhone: '',
        ownerEmail: '',
        dailyFee: 1000,
        permitCost: 200,
        permitStatus: 'approved',
        bestLightTime: '',
        powerNotes: '',
        soundNotes: '',
        parkingNotes: '',
        weatherBackup: '',
        accessRestrictions: '',
        riskLevel: 'low',
        description: '',
        photosNote: '',
        color: '#0ea5a4',
      },
      {
        id: 'loc_2',
        name: 'Old Ferry Dock',
        scriptName: 'FERRY DOCK',
        type: 'exterior',
        address: '',
        city: 'Kochi',
        coordinates: '',
        ownerName: '',
        ownerPhone: '',
        ownerEmail: '',
        dailyFee: 500,
        permitCost: 150,
        permitStatus: 'pending',
        bestLightTime: '',
        powerNotes: '',
        soundNotes: '',
        parkingNotes: '',
        weatherBackup: '',
        accessRestrictions: '',
        riskLevel: 'medium',
        description: '',
        photosNote: '',
        color: '#c98512',
      },
    ],
    actors: [],
    crew: [],
    shots: [],
    shootDays: [],
    budgetItems: [],
    budgetContingencyPercent: 10,
    budgetTaxPercent: 5,
    beats: [],
    documents: [],
    tasks: [],
    continuity: [],
    snapshots: [],
    savedFilters: [],
    activity: [],
  };
}

describe('screenplay 1/8 page math & line estimation', () => {
  it('returns 0 lines for note blocks and counts spacing for action/heading/character', () => {
    assert.equal(estimateBlockLines(makeBlock('note', 'Private reminder')), 0);
    assert.equal(estimateBlockLines(makeBlock('scene_heading', 'INT. ROOM - DAY')), 2); // 1 + 1 spacing
    assert.equal(estimateBlockLines(makeBlock('dialogue', 'Hi.')), 1); // 1 + 0 spacing
    assert.equal(estimateBlockLines(makeBlock('action', 'a'.repeat(120))), 3); // 2 wrapped lines + 1 spacing
  });

  it('calculates scene eighths with minimum 1/8 and respects explicit override', () => {
    const empty = makeScene({ blocks: [] });
    assert.equal(getSceneEighths(empty), 1);

    const overridden = makeScene({ pageOffsetOverride: 11, blocks: [] });
    assert.equal(getSceneEighths(overridden), 11);

    // 27 dialogue lines -> (27 / 54) * 8 = 4/8
    const halfPage = makeScene({
      blocks: Array.from({ length: 27 }, (_, i) => makeBlock('dialogue', 'Hello there.', `b_${i}`)),
    });
    assert.equal(getSceneEighths(halfPage), 4);

    // Notes should not inflate page length
    const withNotes = makeScene({
      blocks: [...halfPage.blocks, makeBlock('note', 'A'.repeat(500), 'n1')],
    });
    assert.equal(getSceneEighths(withNotes), 4);
  });

  it('formats eighths into standard industry strings', () => {
    assert.equal(formatEighths(1), '1/8');
    assert.equal(formatEighths(7), '7/8');
    assert.equal(formatEighths(8), '1');
    assert.equal(formatEighths(11), '1 3/8');
    assert.equal(formatEighths(16), '2');
  });

  it('counts words while excluding note blocks', () => {
    assert.equal(countWords('   hello   world  '), 2);
    assert.equal(countWords('   '), 0);
    const scene = makeScene({
      blocks: [
        makeBlock('action', 'Rain pounds the glass.', 'b1'),
        makeBlock('note', 'Ignore these five extra words', 'b2'),
        makeBlock('dialogue', 'We leave at dawn.', 'b3'),
      ],
    });
    assert.equal(getSceneWordCount(scene), 8);
  });
});

describe('screenplay slugline parsing & formatting', () => {
  it('parses INT., EXT., INT./EXT., I/E., and bare INT prefixes plus time of day', () => {
    assert.deepEqual(parseSlugline('int. cozy cafe - night'), {
      intExt: 'INT.',
      locationText: 'COZY CAFE',
      timeOfDay: 'NIGHT',
    });
    assert.deepEqual(parseSlugline('EXT. HARBOR - DAWN'), {
      intExt: 'EXT.',
      locationText: 'HARBOR',
      timeOfDay: 'DAWN',
    });
    assert.deepEqual(parseSlugline('INT./EXT. POLICE VAN - CONTINUOUS'), {
      intExt: 'INT./EXT.',
      locationText: 'POLICE VAN',
      timeOfDay: 'CONTINUOUS',
    });
    assert.deepEqual(parseSlugline('I/E. STAIRWELL - MOMENTS LATER'), {
      intExt: 'I/E.',
      locationText: 'STAIRWELL',
      timeOfDay: 'MOMENTS LATER',
    });
    assert.deepEqual(parseSlugline('EXT BACK ALLEY'), {
      intExt: 'EXT.',
      locationText: 'BACK ALLEY',
      timeOfDay: 'DAY',
    });
  });

  it('formats sluglines with location and distinct sub-location', () => {
    const sc = makeScene({ intExt: 'INT.', subLocation: 'CONTROL ROOM', timeOfDay: 'NIGHT' });
    assert.equal(formatSlugline(sc), 'INT. CONTROL ROOM - NIGHT');
    assert.equal(formatSlugline(sc, 'Lighthouse'), 'INT. LIGHTHOUSE — CONTROL ROOM - NIGHT');
    assert.equal(formatSlugline(sc, 'CONTROL ROOM'), 'INT. CONTROL ROOM - NIGHT');
  });

  it('handles character cue normalization, extensions, and Enter-key flow', () => {
    assert.equal(normalizeCharacterName("  maya  (cont'd) "), 'MAYA');
    assert.equal(extractCharacterExtension('MAYA (V.O.)'), 'V.O.');
    assert.equal(extractCharacterExtension('MAYA'), '');
    assert.equal(nextElementOnEnter('scene_heading'), 'action');
    assert.equal(nextElementOnEnter('character'), 'dialogue');
    assert.equal(nextElementOnEnter('dialogue'), 'character');
    assert.equal(nextElementOnEnter('transition'), 'scene_heading');
  });
});

describe('entity auto-link scanner', () => {
  it('detects speaking characters, aliases, existing props, unlinked locations, and ALL-CAPS cues', () => {
    const scene = makeScene({
      characterIds: ['ch_1'],
      blocks: [
        makeBlock('scene_heading', 'INT. FERRY DOCK - NIGHT', 'b1'),
        makeBlock('action', 'MAYA grips the brass compass as THUNDER shakes the STEEL DOOR. Dr. Rao checks the dial.', 'b2'),
        makeBlock('character', 'MAYA (V.O.)', 'b3'),
        makeBlock('dialogue', 'Where is Kabir?', 'b4'),
        makeBlock('note', 'Do not detect PHANTOM PROP inside a note.', 'b5'),
      ],
    });
    const project = makeProject([scene]);
    const candidates = scanSceneEntities(scene, project);

    const maya = candidates.find((c) => c.kind === 'character' && c.entityId === 'ch_1');
    assert.ok(maya);
    assert.equal(maya.alreadyLinked, true);
    assert.equal(maya.sourceSnippet, 'Speaking role in scene');

    const kabir = candidates.find((c) => c.kind === 'character' && c.entityId === 'ch_2');
    assert.ok(kabir);
    assert.equal(kabir.alreadyLinked, false);

    const compass = candidates.find((c) => c.kind === 'prop' && c.entityId === 'pr_1');
    assert.ok(compass);
    assert.equal(compass.alreadyLinked, false);

    const dock = candidates.find((c) => c.kind === 'location' && c.entityId === 'loc_2');
    assert.ok(dock);
    assert.equal(dock.alreadyLinked, false);

    const thunder = candidates.find((c) => c.kind === 'suggested_tag' && c.label === 'Thunder');
    assert.ok(thunder);
    assert.equal(thunder.category, 'sound');

    const steelDoor = candidates.find((c) => c.kind === 'suggested_tag' && c.label === 'Steel Door');
    assert.ok(steelDoor);
    assert.equal(steelDoor.category, 'props');

    // Note text must not leak into candidates
    assert.equal(candidates.find((c) => c.label.includes('Phantom')), undefined);
    // Stop words like NIGHT / INT must not be suggested
    assert.equal(candidates.find((c) => c.label === 'Night'), undefined);
  });
});

describe('Fountain export & import', () => {
  it('round-trips title metadata, headings, characters, parentheticals, dialogue, transitions, shots, and notes', () => {
    const scene = makeScene({
      blocks: [
        makeBlock('scene_heading', 'INT. LIGHTHOUSE - NIGHT', 'b1'),
        makeBlock('shot', 'CLOSE ON — THE RADIO', 'b2'),
        makeBlock('action', 'Static hisses through the room.', 'b3'),
        makeBlock('character', 'MAYA', 'b4'),
        makeBlock('parenthetical', '(whispering)', 'b5'),
        makeBlock('dialogue', 'Is anyone out there?', 'b6'),
        makeBlock('note', 'Check real radio frequency later', 'b7'),
        makeBlock('transition', 'CUT TO:', 'b8'),
      ],
    });
    const project = makeProject([scene]);
    const fountain = exportToFountain(project);

    assert.match(fountain, /^Title: MONSOON SIGNAL/m);
    assert.match(fountain, /^Author: Meera Nair/m);
    assert.match(fountain, /^\.CLOSE ON — THE RADIO$/m);
    assert.match(fountain, /^\[\[Check real radio frequency later\]\]$/m);
    assert.match(fountain, /^> CUT TO:$/m);

    const parsed = importFromFountain(fountain);
    assert.equal(parsed.title, 'MONSOON SIGNAL');
    assert.equal(parsed.scenes.length, 1);
    assert.deepEqual(parsed.detectedCharacterNames, ['MAYA']);

    const types = parsed.scenes[0].blocks.map((b) => b.type);
    assert.deepEqual(types, [
      'scene_heading',
      'shot',
      'action',
      'character',
      'parenthetical',
      'dialogue',
      'note',
      'transition',
    ]);
    assert.equal(parsed.scenes[0].blocks[6].text, 'Check real radio frequency later');
    assert.equal(parsed.scenes[0].blocks[7].text, 'CUT TO:');
  });
});

describe('voice dictation parsing', () => {
  it('parses punctuation and structural commands', () => {
    assert.equal(applyVoicePunctuation('Wait comma stop period'), 'Wait, stop.');
    assert.deepEqual(parseVoiceInput('stop dictation'), { action: 'stop' });
    assert.deepEqual(parseVoiceInput('new scene interior cafe dash night'), {
      action: 'new_scene',
      elementType: 'scene_heading',
      text: 'INT. CAFE - NIGHT',
    });
    assert.deepEqual(parseVoiceInput('parenthetical quietly'), {
      action: 'switch_type',
      elementType: 'parenthetical',
      text: '(quietly)',
    });
  });
});
