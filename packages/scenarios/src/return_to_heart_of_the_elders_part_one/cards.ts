import {
  onChosen,
  thatCard,
  timesValueOf,
  dealDamageTo,
  eachEnemy,
  enemyValueOf,
  evadeAutomatically,
  itsLocation,
  type AbilityCondition,
  type CardAction,
  afterSuccessfulExploration,
  afterTokensPlacedOn,
  cardCode,
  cardDbWith,
  cardStats,
  encounterSetCode,
  exhaustThroughUpkeep,
  explorationDeck,
  fixed,
  onlyCopy,
  removeTokens,
  resignAction,
  self,
  setAsideCopy,
  shuffleEncounterTopInto,
  spawnEnemyAt,
  tokensOn,
  whenAdvanced,
  whenTokensOnSelf,
  type AbilityEffect,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { mayHave } from '../the_forgotten_age/supply_checks';
import { RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import { scenarioCard, setBuilders } from '../card_builders';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';
import {
  checkForACompass,
  HEART_OF_THE_ELDERS_CODES,
  heartOfTheEldersCards,
} from '../heart_of_the_elders/cards';

/** ArkhamDB encounter set code of Return to Heart of the Elders, Part 1's own set. */
export const RETURN_TO_PILLARS_OF_JUDGMENT_SET = encounterSetCode('return_to_pillars_of_judgment');

/** ArkhamDB card codes of Return to Heart of the Elders, Part 1's own cards. */
export const RETURN_TO_HEART_OF_THE_ELDERS_PART_ONE_CODES = {
  scenarioCard: cardCode('53045'),
  aFamiliarPattern: cardCode('53046'),
  theWingedSerpent: cardCode('53046b'),
  featheredSerpent: cardCode('53047'),
} as const;

const codes = RETURN_TO_HEART_OF_THE_ELDERS_PART_ONE_CODES;
const build = setBuilders(RETURN_TO_PILLARS_OF_JUDGMENT_SET);

/** The Feathered Serpent's X: "the number of pillar tokens on Mouth of K'n-yan", which are resources there. */
const pillarTokens = tokensOn(onlyCopy(HEART_OF_THE_ELDERS_CODES.mouthOfKnYan), 'resource');

const threePillarsOrMore: AbilityCondition = { kind: 'valueOf', value: pillarTokens, min: 3 };

/**
 * "[action]: Evade. Check your supplies. If you have a mysterious scepter, you automatically evade
 * the serpent and command it to deal its damage to another enemy at its location." An investigator
 * without the scepter isn't offered it, as it would change nothing.
 */
const evadeWithTheScepter: CardAction = {
  designator: 'evade',
  condition: mayHave(RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES.mysteriousScepter, 'you'),
  effects: [
    evadeAutomatically(self()),
    onChosen(
      { ref: 'pick', among: eachEnemy({ at: itsLocation() }), except: self(), chooser: 'you' },
      timesValueOf(enemyValueOf(self(), 'damage'), dealDamageTo(thatCard(), 1)),
    ),
  ],
};

/** The new Winged Serpent's "Heal all damage from this enemy and exhaust it. It does not ready during the upkeep phase this round." */
const healAndExhaust: readonly AbilityEffect[] = [
  removeTokens(self(), 'damage', 'all'),
  exhaustThroughUpkeep(self()),
];

/**
 * The set's cards as printed, entered by hand from ArkhamDB. The scenario card asks to be attached
 * to the scenario reference card as a reminder; the setup keeps it next to the agenda deck
 * instead, as the board has no place on the reference card, for its rule "Forced - After a
 * successful exploration ends: Shuffle the top card of the encounter deck into the exploration
 * deck." Rules are printed values, keywords, the Feathered Serpent's X fight (the pillar tokens
 * on the Mouth), its alert and hunter from 3 pillar tokens, its Mysterious Scepter evade, the new act 1 turning over into the new Winged Serpent at the Mouth of K'n-yan,
 * and that Serpent's "cannot make attacks of opportunity" and its healing and exhaustion after 5
 * damage or a pillar token; with no health it cannot be defeated, as the original. The scenario card's other rule is on the Mouth
 * (`mouthCheckedFromAnywhere`).
 */
export const returnToHeartOfTheEldersPartOneCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to Heart of the Elders, Part 1',
    set: RETURN_TO_PILLARS_OF_JUDGMENT_SET,
    abilities: [afterSuccessfulExploration(...shuffleEncounterTopInto(explorationDeck, 1))],
  }),
  build.act({
    code: codes.aFamiliarPattern,
    reverseCard: codes.theWingedSerpent,
    name: 'A Familiar Pattern',
    stage: 1,
    cluesPerInvestigator: 2,
    abilities: [
      whenAdvanced(
        spawnEnemyAt(
          setAsideCopy(codes.theWingedSerpent),
          onlyCopy(HEART_OF_THE_ELDERS_CODES.mouthOfKnYan),
        ),
      ),
    ],
  }),
  build.enemy({
    code: codes.theWingedSerpent,
    name: 'The Winged Serpent',
    traits: ['Monster', 'Serpent', 'Elite'],
    fight: 4,
    evade: 4,
    damage: 1,
    horror: 1,
    keywords: [{ name: 'hunter' }, { name: 'massive' }],
    restrictions: [{ cannot: 'attackOfOpportunity', of: 'self' }],
    // "If there is 5 or more damage on this enemy, or after a pillar token is placed on the Mouth
    // of K'n-yan".
    abilities: [
      whenTokensOnSelf('damage', fixed(5), ...healAndExhaust),
      afterTokensPlacedOn(HEART_OF_THE_ELDERS_CODES.mouthOfKnYan, 'resource', ...healAndExhaust),
    ],
  }),
  build.enemy({
    code: codes.featheredSerpent,
    name: 'Feathered Serpent',
    traits: ['Creature', 'Serpent'],
    quantity: 2,
    fight: 0,
    modifiers: [{ value: 'fight', of: 'self', by: { per: pillarTokens, by: 1 } }],
    keywordGrants: [
      { gains: 'alert', of: 'self', while: threePillarsOrMore },
      { gains: 'hunter', of: 'self', while: threePillarsOrMore },
    ],
    actions: [evadeWithTheScepter],
    evade: 3,
    health: fixed(3),
    damage: 1,
    horror: 0,
    vengeance: 1,
  }),
];

/**
 * The Mouth of K'n-yan under the scenario card's "The 'check your supplies' ability on the Mouth of
 * K'n-yan can be used from any location."
 */
const mouthCheckedFromAnywhere: CardStats = {
  ...cardStats(heartOfTheEldersCards, HEART_OF_THE_ELDERS_CODES.mouthOfKnYan),
  actions: [resignAction(), { ...checkForACompass, fromAnyLocation: true }],
};

/**
 * Card data for Return to Heart of the Elders, Part 1: Part 1's cards, the shared Return to sets,
 * the set's own cards and the Mouth as the scenario card changes it. Put it in the `EngineContext` to play it.
 */
export const returnToHeartOfTheEldersPartOneCards: CardDb = cardDbWith(heartOfTheEldersCards, [
  ...returnToTheForgottenAgeEncounterCardDefs,
  ...returnToHeartOfTheEldersPartOneCardDefs,
  mouthCheckedFromAnywhere,
]);
