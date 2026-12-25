import {
  CineCoreProject,
  ProjectFormat,
  ScriptBlock,
  WebSeriesEpisode,
} from '../types/cinecore';
import { makeId } from '../utils/id';

const now = () => new Date().toISOString();

function blk(
  type: ScriptBlock['type'],
  text: string,
  opts?: Partial<Pick<ScriptBlock, 'characterId' | 'linkedEntities' | 'extension' | 'revisionColor'>>
): ScriptBlock {
  return {
    id: makeId('blk'),
    type,
    text,
    linkedEntities: opts?.linkedEntities || [],
    characterId: opts?.characterId,
    extension: opts?.extension,
    revisionColor: opts?.revisionColor,
    updatedAt: now(),
  };
}

export interface CreateProjectOptions {
  title?: string;
  subtitle?: string;
  genre?: string;
  format?: ProjectFormat;
  logline?: string;
  targetMinutes?: number;
  aspectRatio?: string;
  episodeCount?: number;
  starterMode?: 'blank' | 'template';
}

export function createBlankProject(
  title = 'UNTITLED SCREENPLAY',
  opts?: Omit<CreateProjectOptions, 'title' | 'starterMode'> & { starterMode?: 'blank' | 'template' }
): CineCoreProject {
  const ts = now();
  const scId = makeId('sc');
  const format: ProjectFormat = opts?.format || 'Feature Film';
  const isTemplate = opts?.starterMode === 'template';
  const defaultMinutes =
    opts?.targetMinutes ??
    (format === 'Short Film'
      ? 15
      : format === 'Web Series' || format === 'Pilot / Series'
      ? 35
      : format === 'Commercial'
      ? 1
      : format === 'Documentary'
      ? 45
      : format === 'General Writing'
      ? 0
      : 90);

  const episodes: WebSeriesEpisode[] =
    format === 'Web Series' || format === 'Pilot / Series'
      ? Array.from({ length: Math.max(1, Math.min(20, opts?.episodeCount || (isTemplate ? 4 : 1))) }, (_, i) => ({
          id: makeId('ep'),
          season: 1,
          episodeNumber: i + 1,
          title: i === 0 ? 'Pilot' : `Episode ${i + 1}`,
          logline: i === 0 && opts?.logline ? opts.logline : '',
          runtimeMins: defaultMinutes || 35,
          status: 'idea' as const,
          notes: '',
        }))
      : [];

  const starterDocHtml =
    format === 'General Writing'
      ? `<h1>${(title || 'Untitled Document').replace(/</g, '&lt;')}</h1><p>Start writing anything here — essays, stories, scripts, research notes, outlines, or everyday documents. Use the toolbar above for headings, fonts, colors, lists, alignment, and PDF/Word export.</p>`
      : format === 'Web Series' || format === 'Pilot / Series'
      ? `<h1>${(title || 'Series Bible').replace(/</g, '&lt;')} — Series Bible</h1><h2>Premise &amp; Logline</h2><p>${(opts?.logline || 'Write the core hook, tone, and season-long question here.').replace(/</g, '&lt;')}</p><h2>Season 1 Arc</h2><p>Outline the pilot launch, mid-season escalation, and finale payoff.</p>`
      : format === 'Short Film'
      ? `<h1>${(title || 'Short Film').replace(/</g, '&lt;')} — Story Treatment</h1><p>${(opts?.logline || 'Capture the single compelling moment, character desire, and resonant ending.').replace(/</g, '&lt;')}</p>`
      : `<h1>${(title || 'Untitled Project').replace(/</g, '&lt;')} — Notes &amp; Treatment</h1><p>${(opts?.logline || 'Draft your premise, treatment, or long-form notes here…').replace(/</g, '&lt;')}</p>`;

  const starterDocPlain = starterDocHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  return {
    id: makeId('proj'),
    createdAt: ts,
    updatedAt: ts,
    meta: {
      title: (title || (format === 'General Writing' ? 'UNTITLED DOC' : 'UNTITLED PROJECT')).toUpperCase(),
      subtitle: opts?.subtitle || '',
      genre: opts?.genre || (format === 'General Writing' ? 'General' : 'Drama'),
      subgenre: '',
      format,
      logline: opts?.logline || '',
      premise: '',
      elevatorPitch: '',
      theme: '',
      tone: '',
      visualStyle: '',
      comps: '',
      targetMinutes: defaultMinutes,
      aspectRatio: opts?.aspectRatio || (format === 'Commercial' || format === 'Web Series' ? '16:9' : '2.39:1'),
      currency: 'INR',
      lifecycleStage: 'development',
      mainDraftLocked: true,
      writtenBy: '',
      director: '',
      producer: '',
      draftName: 'First Draft',
      beatTemplate: format === 'Short Film' ? 'Three-Act' : 'Save the Cat',
    },
    scenes:
      format === 'General Writing'
        ? []
        : [
            {
              id: scId,
              number: '1',
              act: 1,
              intExt: 'INT.',
              locationId: null,
              subLocation: 'UNTITLED ROOM',
              timeOfDay: 'DAY',
              title: format === 'Web Series' ? 'S01E01 — Opening Scene' : 'Opening Scene',
              synopsis: '',
              color: '#c84b31',
              status: 'draft',
              tension: 5,
              valence: 0,
              mood: 'Neutral',
              plotline: 'A-Story',
              extrasCount: 0,
              shootDayId: null,
              stuntWarning: false,
              vfxNote: '',
              soundNote: '',
              continuityNotes: '',
              notes: '',
              characterIds: [],
              propIds: [],
              crewIds: [],
              beatIds: [],
              breakdownTags: [],
              updatedAt: ts,
              blocks: [
                blk('scene_heading', 'INT. UNTITLED ROOM - DAY'),
                blk('action', 'Begin writing your scene. Type @ to link a character or location, # to link a prop, or / for commands.'),
              ],
            },
          ],
    characters: [],
    props: [],
    locations: [],
    actors: [],
    crew: [],
    shots: [],
    shootDays: [],
    budgetItems: [],
    budgetContingencyPercent: 10,
    budgetTaxPercent: 0,
    beats: isTemplate && format !== 'General Writing'
      ? [
          { id: makeId('bt'), title: 'Opening Image & Hook', act: 1, template: 'Three-Act', targetPercent: 5, summary: 'Establish tone, world, and protagonist flaw.', sceneIds: [scId], status: 'idea', color: '#f04e37' },
          { id: makeId('bt'), title: 'Inciting Incident', act: 1, template: 'Three-Act', targetPercent: 18, summary: 'The event that shatters the status quo.', sceneIds: [], status: 'idea', color: '#ff8a00' },
          { id: makeId('bt'), title: 'Midpoint Turn', act: 2, template: 'Three-Act', targetPercent: 50, summary: 'Stakes double and the protagonist commits.', sceneIds: [], status: 'idea', color: '#0ea5a4' },
          { id: makeId('bt'), title: 'Climax & Resolution', act: 3, template: 'Three-Act', targetPercent: 90, summary: 'Final confrontation and emotional payoff.', sceneIds: [], status: 'idea', color: '#7c3aed' },
        ]
      : [],
    documents: [
      {
        id: makeId('doc'),
        title:
          format === 'General Writing'
            ? (title || 'Untitled Document')
            : format === 'Web Series'
            ? 'Series Bible & Episode Notes'
            : 'Story Treatment & Notes',
        category: format === 'General Writing' ? 'general' : format === 'Web Series' ? 'episode_guide' : 'treatment',
        content: starterDocPlain,
        htmlContent: starterDocHtml,
        pageMode: 'page',
        tags: [],
        linkedEntityRefs: [],
        favorite: true,
        updatedAt: ts,
      },
    ],
    tasks: [],
    continuity: [],
    snapshots: [],
    savedFilters: [],
    activity: [{ id: makeId('ac'), timestamp: ts, label: `Created ${format} project "${(title || 'UNTITLED').toUpperCase()}"`, kind: 'system' }],
    avScripts:
      format === 'Commercial' || format === 'Documentary'
        ? [
            {
              id: makeId('av'),
              title: `${title || 'Main Cut'} — AV Script`,
              format: format === 'Commercial' ? 'Commercial' : 'Documentary',
              clientOrBrand: '',
              targetDurationSec: format === 'Commercial' ? 60 : 300,
              status: 'draft',
              updatedAt: ts,
              segments: [
                { id: makeId('seg'), order: 1, title: 'Opening Hook', visual: 'Establish mood and key image.', audio: 'VO / Ambient sound bed.', sfxMusic: 'Subtle score rise', durationSec: 15, shotType: 'WS', notes: '' },
              ],
            },
          ]
        : [],
    lookbooks: [],
    calendarEvents: [],
    contacts: [],
    episodes,
  };
}
