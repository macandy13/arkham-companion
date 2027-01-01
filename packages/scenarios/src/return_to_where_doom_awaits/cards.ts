import {
  afterDiscoveringClues,
  cardCode,
  cardDbWith,
  cluesJustDiscovered,
  eachInZone,
  encounterSetCode,
  fixed,
  ifValue,
  onChosen,
  placeDoomOnAgenda,
  putLocationIntoPlay,
  randomCards,
  resignAction,
  setAside,
  spendClues,
  statOf,
  thatCard,
  timesTheLeastOf,
  trait,
  whenRevealed,
  you,
  type Ability,
  type CardCode,
  type CardDb,
  type CardFilter,
  type CardStats,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import { returnToTheDunwichLegacyEncounterCardDefs } from '../return_to_the_dunwich_legacy/encounter_sets';
import {
  SENTINEL_HILL,
  path,
  type PathCard,
  thePathToTheHill,
  whereDoomAwaitsCards,
} from '../where_doom_awaits/cards';

/** ArkhamDB encounter set code of Return to Where Doom Awaits' own set. */
export const RETURN_TO_WHERE_DOOM_AWAITS_SET = encounterSetCode('return_to_where_doom_awaits');

/** ArkhamDB card codes of Return to Where Doom Awaits' own cards. */
export const RETURN_TO_WHERE_DOOM_AWAITS_CODES = {
  baseOfTheHill: cardCode('51048'),
  ascendingPath: cardCode('51049'),
  abandonedCamp: cardCode('51050'),
  fathomlessLake: cardCode('51051'),
  naomiOBannion: cardCode('51052'),
} as const;

const codes = RETURN_TO_WHERE_DOOM_AWAITS_CODES;
const build = setBuilders(RETURN_TO_WHERE_DOOM_AWAITS_SET);
const altered = trait('Altered');

/**
 * "Forced – After you discover 1 or more clues from [this location]: Spend those clues and put
 * that many random set-aside Diverging Path locations into play" (the new Base of the Hill; the
 * new Ascending Path with the Altered Paths): each path enters connected to `from`, which prints
 * "is connected to each copy of …"; the paths are different cards, picked at once.
 */
function spendCluesForPaths(from: CardCode, paths: CardFilter): Ability {
  return afterDiscoveringClues(
    // Act 1's objective may already have spent the clues just discovered; the spend then takes
    // what is left, and the paths still come for every clue discovered.
    timesTheLeastOf([cluesJustDiscovered(), statOf(you(), 'clue')], spendClues(1)),
    onChosen(
      randomCards(eachInZone(setAside, { typeCode: 'location', ...paths }), cluesJustDiscovered()),
      ...putLocationIntoPlay(thatCard(), SENTINEL_HILL, { connectedTo: [from] }),
    ),
  );
}

/** A path of this set, built like Where Doom Awaits' own. */
function newPath(kind: 'Diverging Path' | 'Altered Path', card: PathCard): CardStats {
  return { ...path(kind, card), encounterCode: RETURN_TO_WHERE_DOOM_AWAITS_SET };
}

/**
 * Return to Where Doom Awaits' own cards as printed, entered by hand from ArkhamDB, symbols read
 * from the cards' pictures: the new Base of the Hill and Ascending Path (Warped and Twisted), whose
 * clues buy the paths instead of the original's investigation, a new Diverging Path (Abandoned
 * Camp) and Altered Path (Fathomless Lake), and the Naomi O'Bannion asset the lead may add to a
 * deck. By hand: Abandoned Camp's resources lost for each action performed this round, which the
 * game doesn't count, and Naomi's own text, a player card's.
 */
export const returnToWhereDoomAwaitsCardDefs: readonly CardStats[] = [
  {
    ...build.location({
      code: codes.baseOfTheHill,
      name: 'Base of the Hill',
      shroud: 4,
      cluesPerInvestigator: 0,
      traits: ['Dunwich', 'Sentinel Hill'],
      symbol: 'triangle',
      connectsTo: ['square', 'plus', 'tilde', 'hourglass', 'comma'],
      abilities: [spendCluesForPaths(codes.baseOfTheHill, { withoutTrait: altered })],
      actions: [resignAction()],
    }),
    clues: fixed(3),
  },
  {
    ...build.location({
      code: codes.ascendingPath,
      name: 'Ascending Path',
      shroud: 4,
      cluesPerInvestigator: 0,
      traits: ['Dunwich', 'Sentinel Hill'],
      symbol: 'square',
      connectsTo: ['triangle', 'diamond', 't', 'double_slash', 'moon', 'clover'],
      abilities: [spendCluesForPaths(codes.ascendingPath, { trait: altered })],
      restrictions: [{ cannot: 'moveInto', of: 'self', unrevealed: true }],
    }),
    clues: fixed(3),
  },
  newPath('Diverging Path', {
    code: codes.abandonedCamp,
    name: 'Abandoned Camp',
    shroud: 2,
    clues: 1,
    symbol: 'comma',
    connectsTo: ['triangle', 'clover'],
    abilities: [],
  }),
  newPath('Altered Path', {
    code: codes.fathomlessLake,
    name: 'Fathomless Lake',
    shroud: 4,
    clues: 1,
    symbol: 'clover',
    connectsTo: ['square', 'comma'],
    abilities: [
      ifValue(statOf(you(), 'remainingActions'), { min: 2 }, whenRevealed(placeDoomOnAgenda(1))),
    ],
  }),
  {
    code: codes.naomiOBannion,
    name: "Naomi O'Bannion",
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Criminal'), trait('Syndicate')],
    health: fixed(3),
    // Her printed sanity isn't entered: no rule reads an ally's sanity yet.
    encounterCode: RETURN_TO_WHERE_DOOM_AWAITS_SET,
    quantity: 1,
    ...picturesOf(codes.naomiOBannion, 'front'),
  },
];

/**
 * Card data for Return to Where Doom Awaits: Where Doom Awaits' cards with act 1 revealing the new
 * Ascending Path, the shared Return to sets and the scenario's own cards. Put it in the
 * `EngineContext` to play it.
 */
export const returnToWhereDoomAwaitsCards: CardDb = cardDbWith(whereDoomAwaitsCards, [
  thePathToTheHill(codes.ascendingPath),
  ...returnToTheDunwichLegacyEncounterCardDefs,
  ...returnToWhereDoomAwaitsCardDefs,
]);
