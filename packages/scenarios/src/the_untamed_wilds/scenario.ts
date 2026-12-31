import {
  eachInPlay,
  eachInZone,
  explorationDeck,
  GRID_CELLS_PER_CARD,
  mapId,
  scenarioDeck,
  scenarioId,
  type AddMapStep,
  type ScenarioDefinition,
} from '@arkham/engine';
import { ifYouFail, referenceCard } from '../reference_card';
import {
  becomePoisoned,
  FORGOTTEN_AGE_CODES,
  youArePoisoned,
} from '../the_forgotten_age/encounter_sets';
import { UNTAMED_WILDS_CODES, UNTAMED_WILDS_SETS } from './cards';
import { untamedWildsResolutions } from './resolutions';

const codes = { ...UNTAMED_WILDS_CODES, ...FORGOTTEN_AGE_CODES };
const sets = UNTAMED_WILDS_SETS;

/** The rainforest the investigators explore, south of their camp. */
export const RAINFOREST = mapId('rainforest');

/**
 * The Expedition Camp alone, in the top row's middle: the camp lies at the rainforest's northern
 * border, so the explored paths spread beside and below it, where the players put each one.
 */
const rainforest: AddMapStep = {
  kind: 'addMap',
  mapId: RAINFOREST,
  name: 'Rainforest',
  locations: [{ code: codes.expeditionCamp, at: { column: 2 * GRID_CELLS_PER_CARD, row: 0 } }],
};

const exploration = scenarioDeck(explorationDeck);
const locationsInPlay = eachInPlay({ typeCode: 'location' });
const cardsInExplorationDeck = eachInZone(exploration);

/**
 * The Untamed Wilds, The Forgotten Age's first scenario, set up as the campaign guide describes:
 * the Expedition Camp, where everyone begins; the exploration deck of the five single-sided
 * [[Jungle]] locations and one copy each of five treacheries, which the investigators explore
 * with the agendas' action; the three [[Ruins]], the Agents of Yig, the four Poisoned weaknesses,
 * Alejandro Vela, Ichtaca and the second act 3a set aside. By hand is what its cards' doc comments
 * list. The bag is the campaign's (the ArkhamCards
 * guide, `pnpm carddata:campaign tfa`).
 */
export const theUntamedWilds: ScenarioDefinition = {
  id: scenarioId('the-untamed-wilds'),
  // prettier-ignore
  chaosBag: {
    easy: ['+1', '+1', '0', '0', '0', '-1', '-1', '-2', '-3', 'skull', 'skull', 'elderThing', 'autoFail', 'elderSign'],
    standard: ['+1', '0', '0', '0', '-1', '-2', '-2', '-3', '-5', 'skull', 'skull', 'elderThing', 'autoFail', 'elderSign'],
    hard: ['+1', '0', '0', '-1', '-2', '-3', '-3', '-4', '-6', 'skull', 'skull', 'elderThing', 'autoFail', 'elderSign'],
    expert: ['0', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-6', '-8', 'skull', 'skull', 'elderThing', 'autoFail', 'elderSign'],
  },
  referenceCode: codes.reference,
  reference: referenceCard('theUntamedWilds', {
    easyStandard: {
      skull: { kind: 'minusX', x: { kind: 'vengeance' } },
      cultist: { kind: 'minusX', x: { kind: 'count', of: locationsInPlay }, max: 5 },
      tablet: { kind: 'minusX', x: { kind: 'count', of: cardsInExplorationDeck }, max: 5 },
      elderThing: { value: -2, failsWhile: youArePoisoned },
    },
    hardExpert: {
      skull: { kind: 'minusX', x: { kind: 'vengeance' }, plus: 1 },
      cultist: { kind: 'minusX', x: { kind: 'count', of: locationsInPlay } },
      tablet: { kind: 'minusX', x: { kind: 'count', of: cardsInExplorationDeck }, min: 3 },
      elderThing: {
        value: -3,
        failsWhile: youArePoisoned,
        effects: [ifYouFail(...becomePoisoned())],
      },
    },
  }),
  agendaDeck: [codes.expeditionIntoTheWild, codes.intruders],
  actDeck: [codes.exploringTheRainforest, codes.huntressOfTheEztli, codes.searchForTheRuins],
  scenarioDecks: [explorationDeck],
  setup: [
    rainforest,
    { kind: 'moveInvestigators', to: codes.expeditionCamp },
    {
      kind: 'scenarioDeck',
      deck: explorationDeck,
      codes: [
        codes.pathOfThorns,
        codes.riverCanyon,
        codes.ropeBridge,
        codes.serpentsHaven,
        codes.circuitousTrail,
        codes.lostInTheWilds,
        codes.overgrowth,
        codes.snakeBite,
        codes.lowOnSupplies,
        codes.arrowsFromTheTrees,
      ],
    },
    { kind: 'shuffle', zone: exploration },
    {
      kind: 'setAside',
      codes: [
        codes.ruinsOfEztli,
        codes.templeOfTheFang,
        codes.overgrownRuins,
        codes.broodOfYig,
        codes.broodOfYig,
        codes.broodOfYig,
        codes.serpentFromYoth,
        codes.curseOfYig,
        codes.curseOfYig,
        codes.poisoned,
        codes.poisoned,
        codes.poisoned,
        codes.poisoned,
        codes.alejandroVela,
        codes.ichtaca,
        codes.theGuardedRuins,
      ],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.wilds,
        sets.rainforest,
        sets.serpents,
        sets.expedition,
        sets.guardiansOfTime,
        sets.poison,
        sets.ancientEvils,
      ],
    },
  ],
  resolutions: untamedWildsResolutions,
};
