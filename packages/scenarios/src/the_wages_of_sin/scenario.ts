import {
  eachInZone,
  GRID_CELLS_PER_CARD,
  mapId,
  scenarioDeckName,
  scenarioId,
  trait,
  victoryDisplay,
  type CountedToken,
  type ScenarioDefinition,
} from '@arkham/engine';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';
import { referenceCard, revealAnother } from '../reference_card';
import { HERETICS, SPECTRAL_DECK, WAGES_OF_SIN_CODES, WAGES_OF_SIN_SETS } from './cards';
import { wagesOfSinResolutions } from './resolutions';

const codes = WAGES_OF_SIN_CODES;
const sets = WAGES_OF_SIN_SETS;
const oneCard = GRID_CELLS_PER_CARD;

/** Hangman's Hill, the scenario's map. */
export const HANGMANS_HILL = mapId('hangmans_hill');

/**
 * The four Heretics the setup keeps, set aside for act 1's back to spawn. A scenario deck of its
 * own, as setup can keep a random part of a deck (`ShuffleStep.keep`) but not of the set-aside
 * cards.
 */
export const HERETICS_DECK = scenarioDeckName('heretics');

/**
 * The skull's "-X. X is 1 higher than the number of copies of Unfinished Business in the victory
 * display" (Easy/Standard; `plus` 0 and another token on Hard/Expert).
 */
function unfinishedBusiness(plus: number): CountedToken {
  return {
    kind: 'minusX',
    x: { kind: 'count', of: eachInZone(victoryDisplay, { name: 'Unfinished Business' }) },
    plus,
  };
}

/**
 * The Wages of Sin, The Circle Undone's fourth scenario, set up as the campaign guide describes:
 * the seven locations of Hangman's Hill on their non-Spectral side, one of the two versions of
 * The Gallows, Heretics' Graves, Chapel Crypt and Chapel Attic each at random; four of the six
 * Heretics kept at random, The Watcher set and the Spectral Webs set aside; every Spectral card
 * of the encounter sets in the spectral encounter deck, the rest in the standard one; each
 * investigator at Hangman's Brook. The bag is the campaign's.
 */
export const theWagesOfSin: ScenarioDefinition = {
  id: scenarioId('the-wages-of-sin'),
  chaosBag: disappearanceAtTheTwilightEstate.chaosBag,
  referenceCode: codes.reference,
  // The cultist's boost to the Heretics, the tablet's Unfinished Business and the elder thing's
  // haunted abilities are done by hand from the card's text.
  reference: referenceCard('theWagesOfSin', {
    easyStandard: {
      skull: unfinishedBusiness(1),
      cultist: -3,
      tablet: -3,
      elderThing: -2,
    },
    hardExpert: {
      skull: { value: unfinishedBusiness(0), revealsAnother: revealAnother() },
      cultist: -4,
      tablet: -4,
      elderThing: -2,
    },
  }),
  agendaDeck: [codes.theHangedMan, codes.deathsApproach],
  actDeck: [codes.inPursuitOfTheDead, codes.inPursuitOfTheLiving],
  scenarioDecks: [HERETICS_DECK],
  secondEncounterDeck: { name: SPECTRAL_DECK, trait: trait('Spectral') },
  setup: [
    {
      kind: 'addMap',
      mapId: HANGMANS_HILL,
      name: "Hangman's Hill",
      locations: [
        {
          code: codes.theGallows,
          versions: [codes.theGallowsOfGeists],
          faceUp: true,
          at: { column: oneCard, row: 0 },
        },
        {
          code: codes.chapelAttic,
          versions: [codes.chapelAtticOfHands],
          faceUp: true,
          at: { column: 3 * oneCard, row: 0 },
        },
        {
          code: codes.hereticsGraves,
          versions: [codes.hereticsGravesOfWitches],
          faceUp: true,
          at: { column: 0, row: oneCard },
        },
        { code: codes.hauntedFields, faceUp: true, at: { column: oneCard, row: oneCard } },
        { code: codes.abandonedChapel, faceUp: true, at: { column: 3 * oneCard, row: oneCard } },
        {
          code: codes.chapelCrypt,
          versions: [codes.chapelCryptOfHexes],
          faceUp: true,
          at: { column: 4 * oneCard, row: oneCard },
        },
        { code: codes.hangmansBrook, faceUp: true, at: { column: 2 * oneCard, row: 2 * oneCard } },
      ],
    },
    {
      kind: 'setAside',
      codes: [
        codes.theSpectralWatcher,
        codes.watchersGrasp,
        codes.watchersGrasp,
        codes.spectralWeb,
        codes.spectralWeb,
        codes.spectralWeb,
        codes.spectralWeb,
      ],
    },
    { kind: 'scenarioDeck', deck: HERETICS_DECK, codes: HERETICS },
    { kind: 'shuffle', zone: { kind: 'scenarioDeck', deck: HERETICS_DECK }, keep: 4 },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.theWagesOfSin,
        sets.anettesCoven,
        sets.cityOfSins,
        sets.inexorableFate,
        sets.realmOfDeath,
        sets.trappedSpirits,
        sets.witchcraft,
      ],
    },
    { kind: 'moveInvestigators', to: codes.hangmansBrook },
    // Until MC8.11e (#2221) the engine engages and damages a Heretic at a non-Spectral location
    // and lets clues be discovered there during act 2, against the cards: the players undo that.
    { kind: 'byHand', textKey: 'scenario.theWagesOfSin.setup.notSpectralYet' },
  ],
  resolutions: wagesOfSinResolutions,
};
