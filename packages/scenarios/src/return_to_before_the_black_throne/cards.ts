import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  endScenario,
  fixed,
  resolutionId,
  trait,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { decisionTextKey, picturesOf, scenarioCard } from '../card_builders';
import {
  BLACK_THRONE_CODES,
  blackThroneCards,
  memento,
  otherworldLocation,
  WHAT_MUST_BE_DONE_DECISION,
  whatMustBeDoneAct,
} from '../before_the_black_throne/cards';
import { MEMENTOS as WITCHING_HOUR_MEMENTOS } from '../the_witching_hour/resolutions';
import { MEMENTOS as WAGES_OF_SIN_MEMENTOS } from '../the_wages_of_sin/resolutions';
import { returnToTheCircleUndoneEncounterCardDefs } from '../return_to_the_circle_undone/encounter_sets';

/** The encounter set of Return to Before the Black Throne's own cards. */
const RETURN_TO_BEFORE_THE_BLACK_THRONE_SET = encounterSetCode('return_to_before_the_black_throne');

/** ArkhamDB card codes of Return to Before the Black Throne's own cards that its definition names. */
export const RETURN_TO_BEFORE_THE_BLACK_THRONE_CODES = {
  scenarioCard: cardCode('54056'),
  whatMustBeDoneTwo: cardCode('54057'),
  nightmareBreach: cardCode('54058'),
  interstellarAbyss: cardCode('54059'),
  windingGulf: cardCode('54060'),
  nightgauntSteed: cardCode('54061'),
} as const;

/**
 * The resolution Return to Before the Black Throne adds: R6, the investigators bind Azathoth with
 * the Strange Incantation and the Bloody Tree Carvings.
 */
export const RETURN_TO_BEFORE_THE_BLACK_THRONE_RESOLUTIONS = {
  incantation: resolutionId('R6'),
} as const;

const codes = RETURN_TO_BEFORE_THE_BLACK_THRONE_CODES;
const set = RETURN_TO_BEFORE_THE_BLACK_THRONE_SET;

/**
 * Return to Before the Black Throne's own cards as printed, entered by hand from ArkhamDB. The new
 * act 3 adds to the original's ways out "If Strange Incantation and Bloody Tree Carvings are listed
 * under 'Mementos Discovered,' you may proceed to (→R6)". The new Cosmos locations connect as
 * printed; by hand, from their texts: Nightmare Breach's removal of the empty space and its
 * discards, Interstellar Abyss's ban on spending clues, Winding Gulf's choice to stay and place
 * doom on Azathoth and its haunted ability. The Nightgaunt Steeds are the players' to put into
 * play at the start (a setup step reminds them); their abilities are by hand.
 */
export const returnToBeforeTheBlackThroneCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to Before the Black Throne',
    set,
    abilities: [],
  }),
  whatMustBeDoneAct(
    codes.whatMustBeDoneTwo,
    'What Must Be Done (v. II)',
    [
      {
        id: 'incantation',
        label: `${decisionTextKey(WHAT_MUST_BE_DONE_DECISION)}.incantation`,
        when: {
          kind: 'allOf',
          conditions: [
            memento(WITCHING_HOUR_MEMENTOS.strangeIncantation),
            memento(WAGES_OF_SIN_MEMENTOS.bloodyTreeCarvings),
          ],
        },
        effects: [endScenario(RETURN_TO_BEFORE_THE_BLACK_THRONE_RESOLUTIONS.incantation)],
      },
    ],
    set,
  ),
  otherworldLocation(codes.nightmareBreach, 'Nightmare Breach', 5, 1, {
    unrevealedName: 'Cosmos',
    cosmos: { connect: 'anyDirectionOntoEmptySpace' },
    set,
  }),
  otherworldLocation(codes.interstellarAbyss, 'Interstellar Abyss', 6, 0, {
    unrevealedName: 'Cosmos',
    cosmos: { connect: { nearestTo: BLACK_THRONE_CODES.theBlackThrone } },
    set,
  }),
  otherworldLocation(codes.windingGulf, 'Winding Gulf', 2, 2, {
    unrevealedName: 'Cosmos',
    cosmos: { connect: 'leftmostRevealed' },
    set,
  }),
  {
    code: codes.nightgauntSteed,
    name: 'Nightgaunt Steed',
    typeCode: 'asset',
    traits: [trait('Monster'), trait('Nightgaunt')],
    health: fixed(3),
    encounterCode: set,
    quantity: 4,
    ...picturesOf(codes.nightgauntSteed, 'front'),
  },
];

/**
 * Card data for Return to Before the Black Throne: Before the Black Throne's cards, the shared
 * Return to sets and its own cards. Put it in the `EngineContext` to play it.
 */
export const returnToBeforeTheBlackThroneCards: CardDb = cardDbWith(blackThroneCards, [
  ...returnToTheCircleUndoneEncounterCardDefs,
  ...returnToBeforeTheBlackThroneCardDefs,
]);
