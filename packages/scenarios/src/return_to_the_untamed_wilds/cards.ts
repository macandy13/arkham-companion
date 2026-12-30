import {
  afterSuccessfulExploration,
  cardCode,
  cardDbWith,
  encounterSetCode,
  explorationDeck,
  shuffleEncounterTopInto,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard } from '../card_builders';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';
import { untamedWildsCards } from '../the_untamed_wilds/cards';

/** ArkhamDB encounter set code of Return to The Untamed Wilds' own set: its scenario card. */
const RETURN_TO_THE_UNTAMED_WILDS_SET = encounterSetCode('return_to_the_untamed_wilds');

/** ArkhamDB card code of the Return to The Untamed Wilds scenario card. */
export const RETURN_TO_THE_UNTAMED_WILDS_CODE = cardCode('53016');

/**
 * The scenario card, which asks to be attached to the scenario reference card as a reminder; the
 * setup keeps it next to the agenda deck instead, as the board has no place on the reference card,
 * for its rule "Forced - After a
 * successful exploration ends: Shuffle the top card of the encounter deck into the exploration
 * deck." Its other rule, the Expedition Camp's "check your supplies" from any location, is the
 * players' away from the camp: the app offers the camp's action only to an investigator there.
 */
export const returnToTheUntamedWildsCard: CardStats = scenarioCard({
  code: RETURN_TO_THE_UNTAMED_WILDS_CODE,
  name: 'Return to The Untamed Wilds',
  set: RETURN_TO_THE_UNTAMED_WILDS_SET,
  abilities: [afterSuccessfulExploration(shuffleEncounterTopInto(explorationDeck, 1))],
});

/**
 * Card data for Return to The Untamed Wilds: The Untamed Wilds' cards, the shared Return to sets
 * and the scenario card. Put it in the `EngineContext` to play it.
 */
export const returnToTheUntamedWildsCards: CardDb = cardDbWith(untamedWildsCards, [
  ...returnToTheForgottenAgeEncounterCardDefs,
  returnToTheUntamedWildsCard,
]);
