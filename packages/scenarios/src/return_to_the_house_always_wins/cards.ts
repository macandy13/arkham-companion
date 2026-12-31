import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  GRID_CELLS_PER_CARD,
  putLocationIntoPlay,
  whenRevealed,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import {
  CLOVER_CLUB,
  HOUSE_ALWAYS_WINS_CODES,
  theHouseAlwaysWinsCards,
} from '../the_house_always_wins/cards';
import { returnToTheDunwichLegacyEncounterCardDefs } from '../return_to_the_dunwich_legacy/encounter_sets';

/** ArkhamDB encounter set code of Return to The House Always Wins' own set. */
export const RETURN_TO_THE_HOUSE_ALWAYS_WINS_SET = encounterSetCode(
  'return_to_the_house_always_wins',
);

/** ArkhamDB card codes of Return to The House Always Wins' own cards. */
export const RETURN_TO_THE_HOUSE_ALWAYS_WINS_CODES = {
  cloverClubLounge: cardCode('51016'),
  cloverClubStage: cardCode('51017'),
  caughtCheating: cardCode('51018'),
  raiseTheStakes: cardCode('51019'),
} as const;

/**
 * Where the Clover Club Stage comes into play: below the Lounge and the Bar, beside both, as no
 * guide lays it out.
 */
const CLOVER_CLUB_STAGE_CELL = {
  column: Math.round(1.5 * GRID_CELLS_PER_CARD),
  row: 3 * GRID_CELLS_PER_CARD,
} as const;

const codes = RETURN_TO_THE_HOUSE_ALWAYS_WINS_CODES;
const core = HOUSE_ALWAYS_WINS_CODES;
const build = setBuilders(RETURN_TO_THE_HOUSE_ALWAYS_WINS_SET);
const cloverClub = ['Clover Club'];

/**
 * Return to The House Always Wins' own cards as printed, entered by hand from ArkhamDB, the
 * connection symbols read from the card pictures: the new Clover Club Lounge has the original's
 * circle and links, and once revealed also the Stage's heart. Revealing it puts the set-aside
 * Clover Club Stage into play, which the card's "Clover Club Bar is connected to Clover Club
 * Stage" links to the bar. By hand: the Lounge's and the Stage's act 1 actions (a look at the top
 * of your deck, resources placed on the Stage for clues), and both treacheries, which read who
 * "cheated".
 */
export const returnToTheHouseAlwaysWinsCardDefs: readonly CardStats[] = [
  build.location({
    code: codes.cloverClubLounge,
    name: 'Clover Club Lounge',
    traits: cloverClub,
    shroud: 4,
    cluesPerInvestigator: 0,
    symbol: 'circle',
    connectsTo: ['moon', 'square', 'triangle', 'heart'],
    unrevealedConnectsTo: ['moon', 'square', 'triangle'],
    abilities: [
      whenRevealed(
        ...putLocationIntoPlay(codes.cloverClubStage, CLOVER_CLUB, {
          at: CLOVER_CLUB_STAGE_CELL,
          connectedTo: [core.cloverClubBar],
        }),
      ),
    ],
  }),
  build.location({
    code: codes.cloverClubStage,
    name: 'Clover Club Stage',
    traits: cloverClub,
    shroud: 1,
    cluesPerInvestigator: 0,
    symbol: 'heart',
    connectsTo: ['circle', 'square'],
  }),
  build.treachery({
    code: codes.caughtCheating,
    name: 'Caught Cheating',
    traits: ['Illicit'],
    quantity: 2,
    keywords: [{ name: 'surge' }],
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [{ damage: 1, horror: 0 }],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.raiseTheStakes,
    name: 'Raise the Stakes',
    traits: ['Illicit'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
];

/**
 * Card data for Return to The House Always Wins: The House Always Wins' cards, the shared Return
 * to sets and the scenario's own cards. Put it in the `EngineContext` to play it.
 */
export const returnToTheHouseAlwaysWinsCards: CardDb = cardDbWith(theHouseAlwaysWinsCards, [
  ...returnToTheDunwichLegacyEncounterCardDefs,
  ...returnToTheHouseAlwaysWinsCardDefs,
]);
