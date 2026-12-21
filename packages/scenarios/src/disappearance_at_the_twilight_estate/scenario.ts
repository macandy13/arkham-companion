import {
  GRID_CELLS_PER_CARD,
  mapId,
  scenarioId,
  type AddMapStep,
  type ScenarioDefinition,
} from '@arkham/engine';
import { referenceCard } from '../reference_card';
import { TWILIGHT_ESTATE_CODES, TWILIGHT_ESTATE_SETS } from './cards';
import { MISSING_PERSONS } from './missing_persons';
import { twilightEstateResolutions } from './resolutions';

const codes = TWILIGHT_ESTATE_CODES;
const sets = TWILIGHT_ESTATE_SETS;
const oneCard = GRID_CELLS_PER_CARD;

/** Josef Meiger's manor in the spectral realm, the prologue's only map. */
export const TWILIGHT_ESTATE = mapId('twilight_estate');

/** The seven Spectral rooms as the campaign guide lays them out: the Office above the Victorian Halls, the Entry Hall below. */
const spectralEstate: AddMapStep = {
  kind: 'addMap',
  mapId: TWILIGHT_ESTATE,
  name: 'Twilight Estate',
  locations: [
    { code: codes.office, at: { column: 2 * oneCard, row: 0 } },
    { code: codes.billiardsRoom, at: { column: 0, row: oneCard } },
    { code: codes.trophyRoom, at: { column: oneCard, row: oneCard } },
    { code: codes.victorianHalls, at: { column: 2 * oneCard, row: oneCard } },
    { code: codes.masterBedroom, at: { column: 3 * oneCard, row: oneCard } },
    { code: codes.balcony, at: { column: 4 * oneCard, row: oneCard } },
    { code: codes.entryHall, at: { column: 2 * oneCard, row: 2 * oneCard } },
  ],
};

/**
 * Disappearance at the Twilight Estate, The Circle Undone's prologue, set up as the campaign guide
 * describes: the seven Spectral rooms, The Spectral Watcher in the Entry Hall and an encounter deck
 * of the spectral sets and Chilling Cold. The players play the missing persons (`standIns`), who
 * have no decks. Each one's own setup on the back of their card (where they begin, the encounter
 * cards they search the deck for, their resources) is done by hand: the investigators start in
 * the Victorian Halls, Gavriella's starting room and the middle of the house, and the others move
 * from there. So is "No Way Out": a player card that would be discarded is removed from the game.
 * The bag is The Circle Undone's (the ArkhamCards guide, `pnpm carddata:campaign tcu`). The
 * reference card (05043) is entered by hand from ArkhamDB; its "resolve each haunted ability" on
 * a failed attack or evasion is done by hand.
 */
export const disappearanceAtTheTwilightEstate: ScenarioDefinition = {
  id: scenarioId('disappearance-at-the-twilight-estate'),
  // prettier-ignore
  chaosBag: {
    easy: ['+1', '+1', '0', '0', '0', '-1', '-1', '-2', '-3', 'skull', 'skull', 'autoFail', 'elderSign'],
    standard: ['+1', '0', '0', '-1', '-1', '-2', '-2', '-3', '-4', 'skull', 'skull', 'autoFail', 'elderSign'],
    hard: ['0', '0', '-1', '-1', '-2', '-2', '-3', '-4', '-5', 'skull', 'skull', 'autoFail', 'elderSign'],
    expert: ['0', '-1', '-1', '-2', '-2', '-3', '-4', '-6', '-8', 'skull', 'skull', 'autoFail', 'elderSign'],
  },
  referenceCode: codes.reference,
  reference: referenceCard('disappearanceAtTheTwilightEstate', {
    easyStandard: { skull: -3 },
    hardExpert: { skull: -5 },
  }),
  agendaDeck: [codes.judgement],
  actDeck: [codes.theDisappearance],
  standIns: MISSING_PERSONS.map(({ code }) => code),
  setup: [
    spectralEstate,
    { kind: 'spawn', code: codes.theSpectralWatcher, at: codes.entryHall },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.inexorableFate,
        sets.realmOfDeath,
        sets.spectralPredators,
        sets.trappedSpirits,
        sets.theWatcher,
        sets.chillingCold,
      ],
    },
    { kind: 'moveInvestigators', to: codes.victorianHalls },
    { kind: 'byHand', textKey: 'scenario.disappearanceAtTheTwilightEstate.setup.missingPersons' },
    { kind: 'byHand', textKey: 'scenario.disappearanceAtTheTwilightEstate.setup.noWayOut' },
  ],
  resolutions: twilightEstateResolutions,
};
