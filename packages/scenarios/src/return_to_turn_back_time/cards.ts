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
import {
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  returnToTheDoomOfEztliCardDefs,
} from '../return_to_the_doom_of_eztli/cards';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';
import { turnBackTimeActs, turnBackTimeCards } from '../turn_back_time/cards';

/** ArkhamDB encounter set code of Return to Turn Back Time's own set: only its scenario card. */
const RETURN_TO_TURN_BACK_TIME_SET = encounterSetCode('return_to_turn_back_time');

/** ArkhamDB card codes of Return to Turn Back Time's own cards. */
export const RETURN_TO_TURN_BACK_TIME_CODES = {
  scenarioCard: cardCode('53066'),
} as const;

/**
 * The set's one card, entered by hand from ArkhamDB. It asks to be attached to the scenario
 * reference card as a reminder; the setup keeps it next to the agenda deck instead, as the board
 * has no place on the reference card, for its rule "Forced - After a successful exploration ends:
 * Shuffle the top card of the encounter deck into the exploration deck."
 */
const returnToTurnBackTimeOwnCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: RETURN_TO_TURN_BACK_TIME_CODES.scenarioCard,
    name: 'Return to Turn Back Time',
    set: RETURN_TO_TURN_BACK_TIME_SET,
    abilities: [afterSuccessfulExploration(...shuffleEncounterTopInto(explorationDeck, 1))],
  }),
];

/** The set's own card, for the ArkhamDB check. */
export { returnToTurnBackTimeOwnCardDefs as returnToTurnBackTimeCardDefs };

/**
 * Card data for Return to Turn Back Time: Turn Back Time's cards, the shared Return to sets, Return
 * to The Doom of Eztli's new locations and Harbinger, the set's scenario card, and Turn Back Time's
 * acts naming the new Chamber of Time. Put it in the `EngineContext` to play it.
 */
export const returnToTurnBackTimeCards: CardDb = cardDbWith(turnBackTimeCards, [
  ...returnToTheForgottenAgeEncounterCardDefs,
  ...returnToTheDoomOfEztliCardDefs,
  ...returnToTurnBackTimeOwnCardDefs,
  ...turnBackTimeActs(RETURN_TO_THE_DOOM_OF_EZTLI_CODES.chamberOfTime),
]);
