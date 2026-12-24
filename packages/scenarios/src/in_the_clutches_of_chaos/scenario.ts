import {
  GRID_CELLS_PER_CARD,
  mapId,
  scenarioId,
  type CardCode,
  type EncounterSetCode,
  type ScenarioDefinition,
  type SetupCondition,
  type SetupStep,
} from '@arkham/engine';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';
import { referenceCard } from '../reference_card';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { CLUTCHES_OF_CHAOS_CODES, CLUTCHES_OF_CHAOS_SETS } from './cards';
import { clutchesOfChaosResolutions } from './resolutions';

const codes = CLUTCHES_OF_CHAOS_CODES;
const sets = CLUTCHES_OF_CHAOS_SETS;
const oneCard = GRID_CELLS_PER_CARD;

/** Arkham, the scenario's map. */
export const ARKHAM_MAP = mapId('arkham');

const anettePossessed: SetupCondition = {
  kind: 'story',
  story: { kind: 'flag', key: CIRCLE_STORY.anetteMasonIsPossessedByEvil, value: true },
};

/**
 * The eight locations in play, by the code each is named with in setup: the first of the six
 * pairs whose version setup picks at random, and the two the log picks.
 */
function locationsInPlay(hangmansHill: CardCode, lodge: CardCode): readonly CardCode[] {
  return [
    codes.frenchHill,
    codes.rivertown,
    codes.southside,
    codes.uptown,
    codes.southChurch,
    codes.merchantDistrict,
    hangmansHill,
    lodge,
  ];
}

/**
 * The map in the guide's placement: Merchant District and Rivertown above Southside, Hangman's
 * Hill, Uptown, Southside, French Hill and the Silver Twilight Lodge in a row, South Church below.
 * The half-card offsets of the top row are rounded to whole grid cells, either side of Southside.
 * "Randomly choose one of the two [locations]": each neighbourhood names its other version.
 */
function arkham(hangmansHill: CardCode, lodge: CardCode): SetupStep {
  return {
    kind: 'addMap',
    mapId: ARKHAM_MAP,
    name: 'Arkham',
    locations: [
      {
        code: codes.merchantDistrict,
        versions: [codes.merchantDistrictTwo],
        at: { column: 4, row: 0 },
      },
      { code: codes.rivertown, versions: [codes.rivertownTwo], at: { column: 7, row: 0 } },
      { code: hangmansHill, at: { column: 0, row: oneCard } },
      { code: codes.uptown, versions: [codes.uptownTwo], at: { column: oneCard, row: oneCard } },
      {
        code: codes.southside,
        versions: [codes.southsideTwo],
        at: { column: 2 * oneCard, row: oneCard },
      },
      {
        code: codes.frenchHill,
        versions: [codes.frenchHillTwo],
        at: { column: 3 * oneCard, row: oneCard },
      },
      { code: lodge, at: { column: 4 * oneCard, row: oneCard } },
      {
        code: codes.southChurch,
        versions: [codes.southChurchTwo],
        at: { column: 2 * oneCard, row: 2 * oneCard },
      },
    ],
  };
}

/** Every way to choose `count` different items of `items`, in their order. */
function combinations<T>(items: readonly T[], count: number): T[][] {
  if (count === 0) return [[]];
  return items.flatMap((item, index) =>
    combinations(items.slice(index + 1), count - 1).map((rest) => [item, ...rest]),
  );
}

/**
 * "Choose `count` different random locations. Place 1 breach on each": one of every set of
 * `count` locations, picked with the setup's seed. Setup places at most 3 breaches on a location
 * this way, so no incursion can come of it.
 */
function randomBreaches(locations: readonly CardCode[], count: number): SetupStep {
  return {
    kind: 'oneAtRandom',
    options: combinations(locations, count).map((picked) =>
      picked.map((target): SetupStep => ({
        kind: 'placeTokens',
        target,
        token: 'breach',
        amount: 1,
      })),
    ),
  };
}

/**
 * The setup's breaches: 2 different random locations once, twice with 2 investigators, three
 * times with 3, and three times 3 different ones with 4.
 */
function setupBreaches(locations: readonly CardCode[]): SetupStep {
  const pair = randomBreaches(locations, 2);
  return {
    kind: 'when',
    condition: { kind: 'players', atLeast: 4 },
    then: [1, 2, 3].map(() => randomBreaches(locations, 3)),
    otherwise: [
      pair,
      { kind: 'when', condition: { kind: 'players', atLeast: 2 }, then: [pair] },
      { kind: 'when', condition: { kind: 'players', atLeast: 3 }, then: [pair] },
    ],
  };
}

/**
 * The steps of one version: its map, its boss set aside, its breaches and its sets; Anette's
 * version also puts its acts in place of Carl Sanford's, the act deck's default.
 */
function version(
  hangmansHill: CardCode,
  lodge: CardCode,
  boss: CardCode,
  encounterSets: readonly EncounterSetCode[],
  acts: readonly SetupStep[] = [],
): SetupStep[] {
  return [
    arkham(hangmansHill, lodge),
    ...acts,
    { kind: 'setAside', codes: [codes.piperOfAzathoth, boss] },
    setupBreaches(locationsInPlay(hangmansHill, lodge)),
    {
      kind: 'buildEncounterDeck',
      sets: [sets.inTheClutchesOfChaos, sets.agentsOfAzathoth, sets.nightgaunts, ...encounterSets],
    },
  ];
}

/**
 * In the Clutches of Chaos, The Circle Undone's seventh scenario, set up as the campaign guide
 * describes: Arkham's eight neighbourhoods, one of the two versions of six of them at random and
 * the Hangman's Hill and Silver Twilight Lodge of the version the log picks (Anette Mason's if she
 * is possessed by evil, else Carl Sanford's, a standalone game too), with that version's acts and
 * encounter sets; the Piper of Azathoth and the boss set aside; the breaches on random locations;
 * each investigator in Southside. The bag is the campaign's.
 */
export const inTheClutchesOfChaos: ScenarioDefinition = {
  id: scenarioId('in-the-clutches-of-chaos'),
  chaosBag: disappearanceAtTheTwilightEstate.chaosBag,
  scenarioTokens: ['breach'],
  referenceCode: codes.reference,
  // The skull's X (doom and breaches on your location) is counted by hand, the cultist's breach,
  // the tablet's removal and the elder thing's random breach are done from the card's text.
  reference: referenceCard('inTheClutchesOfChaos', {
    easyStandard: { skull: null, cultist: null, tablet: -2, elderThing: -3 },
    hardExpert: { skull: null, cultist: null, tablet: -3, elderThing: -4 },
  }),
  agendaDeck: [codes.theChariot],
  actDeck: [codes.darkKnowledgeTwo, codes.newWorldOrder],
  setup: [
    {
      kind: 'when',
      condition: anettePossessed,
      then: version(
        codes.hangmansHillWhereItAllEnds,
        codes.silverTwilightLodgeShrouded,
        codes.anetteMason,
        [sets.musicOfTheDamned, sets.anettesCoven, sets.cityOfSins, sets.witchcraft],
        [
          { kind: 'replaceDeckCard', code: codes.darkKnowledgeTwo, with: codes.darkKnowledgeOne },
          { kind: 'replaceDeckCard', code: codes.newWorldOrder, with: codes.beyondTheGrave },
        ],
      ),
      otherwise: version(
        codes.hangmansHillShrouded,
        codes.silverTwilightLodgeWhereItAllEnds,
        codes.carlSanford,
        [
          sets.secretsOfTheUniverse,
          sets.silverTwilightLodge,
          sets.strikingFear,
          sets.theMidnightMasks,
        ],
      ),
    },
    { kind: 'moveInvestigators', to: codes.southside },
  ],
  resolutions: clutchesOfChaosResolutions,
};
