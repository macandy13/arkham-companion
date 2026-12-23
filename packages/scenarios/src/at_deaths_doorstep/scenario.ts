import { GRID_CELLS_PER_CARD, mapId, scenarioId, type ScenarioDefinition } from '@arkham/engine';
import { referenceCard } from '../reference_card';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';
import { DEATHS_DOORSTEP_CODES, DEATHS_DOORSTEP_SETS, MANOR_ROOMS } from './cards';
import { deathsDoorstepResolutions } from './resolutions';

const codes = DEATHS_DOORSTEP_CODES;
const sets = DEATHS_DOORSTEP_SETS;
const oneCard = GRID_CELLS_PER_CARD;

/** Josef Meiger's manor on the night of the gala, the scenario's only map. */
export const MEIGER_MANOR = mapId('meiger_manor');

/**
 * The Watcher and Realm of Death sets, set aside for act 1's back, one entry per copy: The
 * Spectral Watcher, Watcher's Grasp, Realm of Torment and Shapes in the Mist.
 */
const setAsideSets = [
  codes.theSpectralWatcher,
  codes.watchersGrasp,
  codes.watchersGrasp,
  codes.realmOfTorment,
  codes.realmOfTorment,
  codes.shapesInTheMist,
  codes.shapesInTheMist,
];

/**
 * At Death's Doorstep, The Circle Undone's second scenario, set up as the campaign guide
 * describes: the seven rooms of the manor laid out as the prologue's Spectral ones (the Office
 * above the Victorian Halls, the Entry Hall below), each investigator in the Entry Hall, the
 * Spectral rooms, Josef Meiger and the Watcher and Realm of Death sets aside, and an encounter
 * deck of the scenario's own sets with the Silver Twilight Lodge and Chilling Cold. The clues the
 * missing persons left behind are placed by hand from the campaign log, which the prologue's
 * resolution wrote by hand too. Act 1's back swaps each room for its Spectral version with Swap;
 * Interlude I, on agenda 1's back, is played at the table. The bag is the campaign's.
 */
export const atDeathsDoorstep: ScenarioDefinition = {
  id: scenarioId('at-deaths-doorstep'),
  chaosBag: disappearanceAtTheTwilightEstate.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('atDeathsDoorstep', {
    easyStandard: { skull: -1, tablet: -2, elderThing: -2 },
    hardExpert: { skull: -2, tablet: -3, elderThing: -4 },
  }),
  agendaDeck: [codes.justice, codes.overTheThreshold],
  actDeck: [codes.hiddenAgendas, codes.theSpectralRealm, codes.escapeTheCage],
  setup: [
    {
      kind: 'addMap',
      mapId: MEIGER_MANOR,
      name: 'Meiger Manor',
      locations: [
        { code: codes.office, at: { column: 2 * oneCard, row: 0 } },
        { code: codes.billiardsRoom, at: { column: 0, row: oneCard } },
        { code: codes.trophyRoom, at: { column: oneCard, row: oneCard } },
        { code: codes.victorianHalls, at: { column: 2 * oneCard, row: oneCard } },
        { code: codes.masterBedroom, at: { column: 3 * oneCard, row: oneCard } },
        { code: codes.balcony, at: { column: 4 * oneCard, row: oneCard } },
        { code: codes.entryHall, at: { column: 2 * oneCard, row: 2 * oneCard } },
      ],
    },
    {
      kind: 'setAside',
      codes: [...MANOR_ROOMS.map(({ spectral }) => spectral), codes.josefMeiger, ...setAsideSets],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.atDeathsDoorstep,
        sets.silverTwilightLodge,
        sets.spectralPredators,
        sets.trappedSpirits,
        sets.inexorableFate,
        sets.chillingCold,
      ],
    },
    { kind: 'moveInvestigators', to: codes.entryHall },
    { kind: 'byHand', textKey: 'scenario.atDeathsDoorstep.setup.missingPersons' },
  ],
  resolutions: deathsDoorstepResolutions,
};
