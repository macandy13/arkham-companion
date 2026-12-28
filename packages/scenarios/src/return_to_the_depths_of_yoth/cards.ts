import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard, setBuilders } from '../card_builders';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';
import {
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  returnToTheDoomOfEztliCardDefs,
} from '../return_to_the_doom_of_eztli/cards';
import { depthsOfYothCards, PERILS_OF_YOTH } from '../the_depths_of_yoth/cards';

/** ArkhamDB encounter set code of Return to The Depths of Yoth's own set. */
export const RETURN_TO_THE_DEPTHS_OF_YOTH_SET = encounterSetCode('return_to_the_depths_of_yoth');

/** ArkhamDB card codes of Return to The Depths of Yoth's own cards. */
export const RETURN_TO_THE_DEPTHS_OF_YOTH_CODES = {
  scenarioCard: cardCode('53059'),
  perilsOfYoth: PERILS_OF_YOTH,
} as const;

const codes = RETURN_TO_THE_DEPTHS_OF_YOTH_CODES;
const build = setBuilders(RETURN_TO_THE_DEPTHS_OF_YOTH_SET);

/**
 * The set's cards as printed, entered by hand from ArkhamDB. The scenario card asks to be attached
 * to the scenario reference card as a reminder; the setup keeps it next to the agenda deck
 * instead, as the board has no place on the reference card. Its rule "Forced - After a new
 * exploration deck is created during act 1b: Search … for Perils of Yoth and shuffle it into the
 * exploration deck" runs with act 1b's reset of the level (The Depths of Yoth's `resetTheLevel`).
 * By hand, from the card's details: Perils of Yoth's revelation, whose choice either fails the exploration or costs horror or damage
 * equal to the current depth level and lets the exploration go on.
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
    byHand: true,
    usualPlaces: { threatArea: false, location: false, setAside: true },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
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
