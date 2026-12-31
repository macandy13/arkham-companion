import {
  cardCode,
  amountForEach,
  cardDbWith,
  counterOf,
  decisionId,
  encounterSetCode,
  keepsExploring,
  move,
  self,
  setAside,
  takeDamage,
  takeHorror,
  whenRevealed,
  youMustEither,
  type AbilityEffect,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard, setBuilders } from '../card_builders';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';
import {
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  returnToTheDoomOfEztliCardDefs,
} from '../return_to_the_doom_of_eztli/cards';
import { CURRENT_DEPTH, depthsOfYothCards, PERILS_OF_YOTH } from '../the_depths_of_yoth/cards';

/** ArkhamDB encounter set code of Return to The Depths of Yoth's own set. */
export const RETURN_TO_THE_DEPTHS_OF_YOTH_SET = encounterSetCode('return_to_the_depths_of_yoth');

/** ArkhamDB card codes of Return to The Depths of Yoth's own cards. */
export const RETURN_TO_THE_DEPTHS_OF_YOTH_CODES = {
  scenarioCard: cardCode('53059'),
  perilsOfYoth: PERILS_OF_YOTH,
} as const;

const codes = RETURN_TO_THE_DEPTHS_OF_YOTH_CODES;
const build = setBuilders(RETURN_TO_THE_DEPTHS_OF_YOTH_SET);

/** Id of the choice Perils of Yoth asks its drawer. */
export const PERILS_OF_YOTH_DECISION = decisionId('returnToTheDepthsOfYoth.perilsOfYoth');

const perilsKey = 'scenario.returnToTheDepthsOfYoth.perilsOfYoth';

/**
 * Perils of Yoth's "Set Perils of Yoth aside, out of play: take horror or damage equal to the
 * current depth level; and continue exploring as if you had not drawn Perils of Yoth", for the kind
 * the drawer picked: all of one, as the card doesn't say "divided".
 */
const exploreOnFor = (
  onePerLevel: ReturnType<typeof takeHorror | typeof takeDamage>,
): AbilityEffect[] => [
  move(self(), setAside),
  amountForEach(counterOf(CURRENT_DEPTH), onePerLevel),
  keepsExploring(),
];

/**
 * The set's cards as printed, entered by hand from ArkhamDB. The scenario card asks to be attached
 * to the scenario reference card as a reminder; the setup keeps it next to the agenda deck
 * instead, as the board has no place on the reference card. Its rule "Forced - After a new
 * exploration deck is created during act 1b: Search … for Perils of Yoth and shuffle it into the
 * exploration deck" runs with act 1b's reset of the level (The Depths of Yoth's `resetTheLevel`).
 * Perils of Yoth's drawer either lets the exploration fail or takes horror or damage and goes on
 * exploring (`exploreOnFor`); either way the card is set aside.
 */
const returnToTheDepthsOfYothOwnCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to The Depths of Yoth',
    set: RETURN_TO_THE_DEPTHS_OF_YOTH_SET,
    // Its one rule runs inside act 1b's reset (above): the card is the players' reminder.
    abilities: [],
  }),
  build.treachery({
    code: codes.perilsOfYoth,
    name: 'Perils of Yoth',
    traits: ['Hazard'],
    quantity: 1,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        youMustEither(PERILS_OF_YOTH_DECISION, `${perilsKey}.prompt`, [
          { id: 'fail', label: `${perilsKey}.fail`, effects: [move(self(), setAside)] },
          { id: 'horror', label: `${perilsKey}.horror`, effects: exploreOnFor(takeHorror(1)) },
          { id: 'damage', label: `${perilsKey}.damage`, effects: exploreOnFor(takeDamage(1)) },
        ]),
      ),
    ],
  }),
];

/** The set's own cards, for the ArkhamDB check. */
export { returnToTheDepthsOfYothOwnCardDefs as returnToTheDepthsOfYothCardDefs };

/**
 * Card data for Return to The Depths of Yoth: The Depths of Yoth's cards, the shared Return to
 * sets, the set's own cards and the new Harbinger of Valusia, which the setup takes instead of the
 * original. Put it in the `EngineContext` to play it.
 */
export const returnToTheDepthsOfYothCards: CardDb = cardDbWith(depthsOfYothCards, [
  ...returnToTheForgottenAgeEncounterCardDefs,
  ...returnToTheDepthsOfYothOwnCardDefs,
  ...returnToTheDoomOfEztliCardDefs.filter(
    (card) => card.code === RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia,
  ),
]);
