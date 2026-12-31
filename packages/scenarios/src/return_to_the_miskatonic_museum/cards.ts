import {
  afterTest,
  cardCode,
  cardDbWith,
  encounterSetCode,
  takeDamage,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { theMiskatonicMuseumCards } from '../the_miskatonic_museum/cards';
import { returnToTheDunwichLegacyEncounterCardDefs } from '../return_to_the_dunwich_legacy/encounter_sets';

/** ArkhamDB encounter set code of Return to The Miskatonic Museum's own set. */
export const RETURN_TO_THE_MISKATONIC_MUSEUM_SET = encounterSetCode(
  'return_to_the_miskatonic_museum',
);

/** ArkhamDB card codes of Return to The Miskatonic Museum's own cards. */
export const RETURN_TO_THE_MISKATONIC_MUSEUM_CODES = {
  medievalExhibit: cardCode('51021'),
  theArchives: cardCode('51022'),
  darkBidding: cardCode('51023'),
  nightBeyondVoid: cardCode('51024'),
} as const;

const codes = RETURN_TO_THE_MISKATONIC_MUSEUM_CODES;
const build = setBuilders(RETURN_TO_THE_MISKATONIC_MUSEUM_SET);
/** The Exhibit Halls' shared unrevealed side: an empty disc and the Museum Halls' square. */
const exhibitHall = {
  name: 'Exhibit Hall',
  traits: ['Miskatonic', 'Exhibit'],
  unrevealedSymbol: 'blank',
  unrevealedConnectsTo: ['square'],
} as const;
const offTheTable = { threatArea: false, location: false };
const noRevelationWounds = { revelationTests: [], revelationWounds: [], revelationDoom: [] };

/**
 * Return to The Miskatonic Museum's own cards as printed, entered by hand from ArkhamDB, the
 * connection symbols read from the card pictures: the Medieval Exhibit (star) links to the Museum
 * Halls, The Archives (hourglass) also to the Restricted Hall. A failed investigation of the
 * Medieval Exhibit deals 1 damage. By hand: The Archives' action (it reads Shadow-spawned, which
 * the players keep), and both treacheries: Dark Bidding attaches to Hunting Horror and Night
 * Beyond Void places a resource on Shadow-spawned, each even out of play.
 */
export const returnToTheMiskatonicMuseumCardDefs: readonly CardStats[] = [
  build.location({
    ...exhibitHall,
    code: codes.medievalExhibit,
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'star',
    connectsTo: ['square'],
    abilities: [afterTest('investigate', 'fail', takeDamage(1))],
  }),
  build.location({
    ...exhibitHall,
    code: codes.theArchives,
    shroud: 5,
    cluesPerInvestigator: 0,
    symbol: 'hourglass',
    connectsTo: ['square', 'double_slash'],
  }),
  build.treachery({
    code: codes.darkBidding,
    name: 'Dark Bidding',
    traits: ['Power'],
    quantity: 2,
    byHand: true,
    usualPlaces: offTheTable,
    ...noRevelationWounds,
  }),
  build.treachery({
    code: codes.nightBeyondVoid,
    name: 'Night Beyond Void',
    traits: ['Power'],
    quantity: 2,
    victory: 0,
    byHand: true,
    usualPlaces: offTheTable,
    ...noRevelationWounds,
  }),
];

/**
 * Card data for Return to The Miskatonic Museum: The Miskatonic Museum's cards, the shared Return
 * to sets and the scenario's own cards. Put it in the `EngineContext` to play it.
 */
export const returnToTheMiskatonicMuseumCards: CardDb = cardDbWith(theMiskatonicMuseumCards, [
  ...returnToTheDunwichLegacyEncounterCardDefs,
  ...returnToTheMiskatonicMuseumCardDefs,
]);
