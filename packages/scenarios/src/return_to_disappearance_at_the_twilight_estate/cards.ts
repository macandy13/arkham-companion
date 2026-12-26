import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard } from '../card_builders';
import { twilightEstateCards } from '../disappearance_at_the_twilight_estate/cards';
import { returnToTheCircleUndoneEncounterCardDefs } from '../return_to_the_circle_undone/encounter_sets';

/** ArkhamDB encounter set code of Return to Disappearance at the Twilight Estate's own set: its scenario card. */
const RETURN_TO_TWILIGHT_ESTATE_SET = encounterSetCode(
  'return_to_disappearance_at_the_twilight_estate',
);

/** ArkhamDB card code of the Return to Disappearance at the Twilight Estate scenario card. */
export const RETURN_TO_TWILIGHT_ESTATE_CODE = cardCode('54016');

/**
 * The scenario card, which asks to be attached to the scenario reference card as a reminder; the
 * setup keeps it next to the agenda deck instead, as the board has no place on the reference card.
 * Its rule "While resolving The Watcher's Grasp treachery, The Spectral Watcher does not exhaust
 * after it attacks" changes a treachery the players resolve by hand, so the card only reminds them.
 */
export const returnToTwilightEstateCard: CardStats = scenarioCard({
  code: RETURN_TO_TWILIGHT_ESTATE_CODE,
  name: 'Return to Disappearance at the Twilight Estate',
  set: RETURN_TO_TWILIGHT_ESTATE_SET,
  abilities: [],
});

/**
 * Card data for Return to Disappearance at the Twilight Estate: the prologue's cards, the shared
 * Return to sets and the scenario card. Put it in the `EngineContext` to play it.
 */
export const returnToTwilightEstateCards: CardDb = cardDbWith(twilightEstateCards, [
  ...returnToTheCircleUndoneEncounterCardDefs,
  returnToTwilightEstateCard,
]);
