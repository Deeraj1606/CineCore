import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeProjectAnalytics,
  getSceneCharactersDerived,
  getScenePropsDerived,
} from '../src/utils/analytics';
import type { CineCoreProject, Scene } from '../src/types/cinecore';

function buildFixtureProject(): CineCoreProject {
  const scenes: Scene[] = [
    {
      id: 'sc_1',
      number: '1',
      act: 1,
      intExt: 'INT.',
      locationId: 'loc_1',
      subLocation: 'STUDIO',
      timeOfDay: 'DAY',
      title: 'Opening Broadcast',
      synopsis: '',
      color: '#c84b31',
      status: 'locked',
      tension: 4,
      valence: 1,
      mood: 'Calm',
      plotline: 'A-Story',
      blocks: [
        { id: 'b1', type: 'scene_heading', text: 'INT. STUDIO - DAY', linkedEntities: [], updatedAt: '' },
        { id: 'b2', type: 'action', text: 'Morning dust drifts over the desk.', linkedEntities: [], updatedAt: '' }, // 6 words
        { id: 'b3', type: 'character', text: 'MAYA', linkedEntities: [], updatedAt: '' }, // 1 word
        { id: 'b4', type: 'dialogue', text: 'Good morning everyone on air.', linkedEntities: [], updatedAt: '' }, // 5 words
        { id: 'b5', type: 'character', text: 'KABIR (O.S.)', linkedEntities: [], updatedAt: '' }, // 2 words
        { id: 'b6', type: 'dialogue', text: 'Signal lost.', linkedEntities: [], updatedAt: '' }, // 2 words
        { id: 'b7', type: 'note', text: 'ignored note words here', linkedEntities: [], updatedAt: '' },
      ],
      characterIds: [],
      propIds: ['pr_1'],
      crewIds: [],
      beatIds: [],
      breakdownTags: [],
      continuityNotes: '',
      notes: '',
      extrasCount: 0,
      shootDayId: 'day_1',
      stuntWarning: false,
      vfxNote: '',
      soundNote: '',
      updatedAt: '',
    },
    {
      id: 'sc_2',
      number: '2',
      act: 2,
      intExt: 'EXT.',
      locationId: null,
      subLocation: 'ROOFTOP',
      timeOfDay: 'NIGHT',
      title: 'Storm Rooftop',
      synopsis: '',
      color: '#1e656d',
      status: 'draft',
      tension: 8,
      valence: -3,
      mood: 'Urgent',
      plotline: 'A-Story',
      blocks: [
        { id: 'b8', type: 'scene_heading', text: 'EXT. ROOFTOP - NIGHT', linkedEntities: [], updatedAt: '' },
        {
          id: 'b9',
          type: 'action',
          text: 'Rain pours.',
          linkedEntities: [{ kind: 'prop', id: 'pr_2' }, { kind: 'character', id: 'ch_1' }],
          updatedAt: '',
        }, // 2 words
        { id: 'b10', type: 'character', text: 'DR. RAO', linkedEntities: [], updatedAt: '' }, // alias -> ch_1 (2 words)
        { id: 'b11', type: 'dialogue', text: 'Hold the antenna steady now.', linkedEntities: [], updatedAt: '' }, // 5 words
      ],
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
      updatedAt: '',
    },
  ];

  return {
    id: 'proj_test',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    meta: {
      title: 'Test Feature',
      subtitle: '',
      genre: 'Drama',
      subgenre: '',
      format: 'Feature Film',
      logline: 'A veteran engineer must decode a rooftop transmission before dawn.',
      premise: '',
      elevatorPitch: '',
      theme: '',
      tone: '',
      visualStyle: '',
      comps: '',
      targetMinutes: 90,
      aspectRatio: '1.85:1',
      currency: 'USD',
      writtenBy: 'Tester',
      director: '',
      producer: '',
      draftName: 'Draft 1',
      beatTemplate: 'Three-Act',
    },
    scenes,
    characters: [
      {
        id: 'ch_1',
        name: 'MAYA',
        aliases: ['DR. RAO'],
        roleTier: 'lead',
        color: '#c84b31',
        age: '30',
        gender: 'F',
        occupation: '',
        archetype: '',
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
        actorId: 'act_1',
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
        createdAt: '',
      },
      {
        id: 'ch_2',
        name: 'KABIR',
        aliases: [],
        roleTier: 'supporting',
        color: '#1e656d',
        age: '32',
        gender: 'M',
        occupation: '',
        archetype: '',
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
        createdAt: '',
      },
    ],
    props: [
      {
        id: 'pr_1',
        code: 'P-1',
        name: 'Microphone',
        category: 'prop',
        importance: 'hero',
        status: 'sourcing',
        quantity: 1,
        vendor: '',
        ownerDept: 'Props',
        storageLocation: '',
        condition: 'good',
        costEstimate: 300,
        costActual: 100,
        description: '',
        continuityNotes: '',
        linkedCharacterIds: [],
        linkedSceneIds: [],
        checkLog: [],
      },
      {
        id: 'pr_2',
        code: 'P-2',
        name: 'Rain Jacket',
        category: 'wardrobe',
        importance: 'action',
        status: 'acquired',
        quantity: 1,
        vendor: '',
        ownerDept: 'Wardrobe',
        storageLocation: '',
        condition: 'good',
        costEstimate: 200,
        costActual: 180,
        description: '',
        continuityNotes: '',
        linkedCharacterIds: [],
        linkedSceneIds: ['sc_1'],
        checkLog: [],
      },
    ],
    locations: [
      {
        id: 'loc_1',
        name: 'Main Studio',
        scriptName: 'STUDIO',
        type: 'stage',
        address: '',
        city: '',
        coordinates: '',
        ownerName: '',
        ownerPhone: '',
        ownerEmail: '',
        dailyFee: 1000,
        permitCost: 250,
        permitStatus: 'pending',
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
    ],
    actors: [
      {
        id: 'act_1',
        name: 'Asha Menon',
        roleCharacterIds: ['ch_1'],
        status: 'confirmed',
        email: '',
        phone: '',
        agent: '',
        dayRate: 500,
        currency: 'USD',
        availability: '',
        unavailableDates: ['2026-11-10'],
        unionStatus: '',
        sizes: '',
        locationCity: '',
        bio: '',
        rehearsalNotes: '',
        specialSkills: [],
        color: '#c84b31',
      },
    ],
    crew: [
      {
        id: 'cr_1',
        name: 'Rohan Das',
        role: 'DP',
        department: 'Camera',
        isDeptHead: true,
        email: '',
        phone: '',
        dayRate: 400,
        status: 'confirmed',
        availability: '',
        equipment: '',
        assignedSceneIds: [],
        notes: '',
      },
    ],
    shots: [],
    shootDays: [
      {
        id: 'day_1',
        dayNumber: 1,
        date: '2026-11-10',
        title: 'Studio Day',
        unit: 'Main',
        generalCallTime: '06:00',
        sunrise: '',
        sunset: '',
        weatherNote: '',
        basecamp: '',
        hospital: '',
        parkingNote: '',
        specialNotes: '',
        sceneIds: ['sc_1'],
        crewCallIds: ['cr_1'],
        castCallTimes: {},
        status: 'planned',
      },
      {
        id: 'day_2',
        dayNumber: 2,
        date: '2026-11-11',
        title: 'Pickups',
        unit: 'Main',
        generalCallTime: '07:00',
        sunrise: '',
        sunset: '',
        weatherNote: '',
        basecamp: '',
        hospital: '',
        parkingNote: '',
        specialNotes: '',
        sceneIds: [],
        crewCallIds: ['cr_1'],
        castCallTimes: {},
        status: 'planned',
      },
    ],
    budgetItems: [
      {
        id: 'bi_1',
        category: 'Logistics & Catering',
        name: 'Craft Service',
        unit: 'day',
        quantity: 2,
        unitCost: 300,
        actualCost: 220,
        vendor: '',
        status: 'approved',
        notes: '',
      },
    ],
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

describe('analytics derived entity helpers', () => {
  it('derives characters from cues, aliases, and linkedEntities without duplicates', () => {
    const project = buildFixtureProject();
    assert.deepEqual(getSceneCharactersDerived(project.scenes[0], project).sort(), ['ch_1', 'ch_2']);
    assert.deepEqual(getSceneCharactersDerived(project.scenes[1], project), ['ch_1']);
  });

  it('derives props from propIds, reverse linkedSceneIds, and block linkedEntities', () => {
    const project = buildFixtureProject();
    assert.deepEqual(getScenePropsDerived(project.scenes[0], project).sort(), ['pr_1', 'pr_2']);
    assert.deepEqual(getScenePropsDerived(project.scenes[1], project), ['pr_2']);
  });
});

describe('computeProjectAnalytics totals & budget aggregation', () => {
  it('computes scene counts, word/dialogue ratios, act breakdown, and co-appearance matrix', () => {
    const project = buildFixtureProject();
    const a = computeProjectAnalytics(project);

    assert.equal(a.totalScenes, 2);
    assert.equal(a.intCount, 1);
    assert.equal(a.extCount, 1);
    assert.equal(a.intExtCount, 0);
    assert.equal(a.dayCount, 1);
    assert.equal(a.nightCount, 1);
    assert.equal(a.avgTension, 6);

    // dialogue words: 5 + 2 + 5 = 12; action words: 6 + 2 = 8; dialogueRatio = 12/20 = 60%
    assert.equal(a.dialogueWords, 12);
    assert.equal(a.actionWords, 8);
    assert.equal(a.dialogueRatio, 60);

    // Character dialogue counts (MAYA speaks in both scenes via name + alias DR. RAO)
    const maya = a.characterStats.find((c) => c.characterId === 'ch_1')!;
    const kabir = a.characterStats.find((c) => c.characterId === 'ch_2')!;
    assert.equal(maya.wordCount, 10);
    assert.equal(maya.dialogueLines, 2);
    assert.equal(maya.sceneCount, 2);
    assert.equal(maya.avgWordsPerLine, 5);
    assert.equal(maya.sharePercent, 83); // Math.round(10 / 12 * 100)
    assert.equal(kabir.wordCount, 2);
    assert.equal(kabir.sceneCount, 1);

    // Co-appearance: Maya-Maya = 2, Maya-Kabir = 1, Kabir-Kabir = 1
    assert.deepEqual(a.coAppearance.matrix, [
      [2, 1],
      [1, 1],
    ]);

    assert.equal(a.actBreakdown.length, 2);
    assert.equal(a.actBreakdown[0].act, 1);
    assert.equal(a.actBreakdown[0].avgTension, 4);
    assert.equal(a.actBreakdown[1].act, 2);
    assert.equal(a.actBreakdown[1].avgTension, 8);
  });

  it('aggregates cast, crew, locations, props, manual items, contingency, tax, and actuals', () => {
    const project = buildFixtureProject();
    const { budget } = computeProjectAnalytics(project);

    // Cast: Asha active on 1 shoot day * $500 = 500
    assert.equal(budget.autoCastTotal, 500);
    // Crew: Rohan $400 * 2 shoot days = 800
    assert.equal(budget.autoCrewTotal, 800);
    // Locations: Studio $1000 * 1 day + $250 permit = 1250
    assert.equal(budget.autoLocationsTotal, 1250);
    // Props: 300 + 200 = 500 (actual 100 + 180 = 280)
    assert.equal(budget.autoPropsTotal, 500);
    // Manual: 2 * 300 = 600 (actual 220)
    assert.equal(budget.manualItemsEst, 600);
    assert.equal(budget.manualItemsActual, 220);

    // Subtotal: 500 + 800 + 1250 + 500 + 600 = 3650
    assert.equal(budget.subtotalEst, 3650);
    // Contingency 10%: 365
    assert.equal(budget.contingency, 365);
    // Tax 5% on (3650 + 365 = 4015): Math.round(200.75) = 201
    assert.equal(budget.tax, 201);
    assert.equal(budget.grandTotalEst, 4216);
    assert.equal(budget.totalActual, 500);
  });

  it('flags missing location, unscheduled scene, pending permit, hero prop, and actor conflict warnings', () => {
    const project = buildFixtureProject();
    const a = computeProjectAnalytics(project);
    const ids = a.warnings.map((w) => w.id);

    assert.ok(ids.includes('noloc_sc_2'));
    assert.ok(ids.includes('nosched_sc_2'));
    assert.ok(ids.includes('permit_loc_1'));
    assert.ok(ids.includes('prop_pr_1'));
    assert.ok(ids.includes('conflict_act_1_day_1'));
    assert.ok(a.readinessScore >= 0 && a.readinessScore <= 100);
  });
});
