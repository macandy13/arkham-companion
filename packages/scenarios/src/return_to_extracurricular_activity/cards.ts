import {
  afterAttacking,
  afterEvaded,
  cardCode,
  cardDbWith,
  defeatEnemy,
  discardTopOfDeck,
  encounterSetCode,
  fixed,
  self,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { extracurricularActivityCards } from '../extracurricular_activity/cards';
import { returnToTheDunwichLegacyEncounterCardDefs } from '../return_to_the_dunwich_legacy/encounter_sets';

/** ArkhamDB encounter set code of Return to Extracurricular Activity's own set. */
export const RETURN_TO_EXTRACURRICULAR_ACTIVITY_SET = encounterSetCode(
  'return_to_extracurricular_activities',
);

/** ArkhamDB card codes of Return to Extracurricular Activity's own cards. */
export const RETURN_TO_EXTRACURRICULAR_ACTIVITY_CODES = {
  warrenObservatory: cardCode('51013'),
  enthralledSecurityGuard: cardCode('51014'),
} as const;

const codes = RETURN_TO_EXTRACURRICULAR_ACTIVITY_CODES;
const build = setBuilders(RETURN_TO_EXTRACURRICULAR_ACTIVITY_SET);

/**
 * Return to Extracurricular Activity's own cards as printed, entered by hand from ArkhamDB, the
 * connection symbols read from the card pictures: Warren Observatory has Orne Library's, whose
 * place it may take. Enthralled Security Guard's forced abilities run (its attack has the
 * attacked investigator discard the top 2 cards of their deck, which the players do; being
 * evaded defeats it). By hand: Warren Observatory's 3 cards discarded from the top of the deck
 * for each clue discovered there.
 */
export const returnToExtracurricularActivityCardDefs: readonly CardStats[] = [
  build.location({
    code: codes.warrenObservatory,
    name: 'Warren Observatory',
    traits: ['Miskatonic'],
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'triangle',
    connectsTo: ['plus', 'square'],
  }),
  build.enemy({
    code: codes.enthralledSecurityGuard,
    name: 'Enthralled Security Guard',
    traits: ['Humanoid', 'Abomination'],
    quantity: 2,
    fight: 2,
    evade: 4,
    health: fixed(3),
    damage: 1,
    horror: 0,
    keywords: [{ name: 'hunter' }, { name: 'retaliate' }],
    abilities: [afterAttacking(discardTopOfDeck(2)), afterEvaded(defeatEnemy(self()))],
  }),
];

/**
 * Card data for Return to Extracurricular Activity: Extracurricular Activity's cards, the shared
 * Return to sets and the scenario's own cards. Put it in the `EngineContext` to play it.
 */
export const returnToExtracurricularActivityCards: CardDb = cardDbWith(
  extracurricularActivityCards,
  [...returnToTheDunwichLegacyEncounterCardDefs, ...returnToExtracurricularActivityCardDefs],
);
