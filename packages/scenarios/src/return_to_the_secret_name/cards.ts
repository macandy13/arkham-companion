import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard } from '../card_builders';
import { returnToTheCircleUndoneEncounterCardDefs } from '../return_to_the_circle_undone/encounter_sets';
import { secretNameCards, unknownPlace } from '../the_secret_name/cards';

/** ArkhamDB encounter set code of Return to The Secret Name's own set. */
const RETURN_TO_THE_SECRET_NAME_SET = encounterSetCode('return_to_the_secret_name');

/** ArkhamDB card codes of Return to The Secret Name's own cards that its definition names. */
export const RETURN_TO_THE_SECRET_NAME_CODES = {
  scenarioCard: cardCode('54029'),
  templeOfRlyeh: cardCode('54030'),
  thePriceManor: cardCode('54031'),
  the9thWard: cardCode('54032'),
  libraryOfEbla: cardCode('54033'),
} as const;

/** The four new Unknown Places, which join the original six in the Unknown Places deck. */
export const NEW_UNKNOWN_PLACES = [
  RETURN_TO_THE_SECRET_NAME_CODES.templeOfRlyeh,
  RETURN_TO_THE_SECRET_NAME_CODES.thePriceManor,
  RETURN_TO_THE_SECRET_NAME_CODES.the9thWard,
  RETURN_TO_THE_SECRET_NAME_CODES.libraryOfEbla,
] as const;

const codes = RETURN_TO_THE_SECRET_NAME_CODES;
const set = RETURN_TO_THE_SECRET_NAME_SET;

/**
 * Return to The Secret Name's own cards as printed, entered by hand from ArkhamDB, the symbols read
 * from the pictures: each new Unknown Place shows the same unrevealed side as the original ones.
 * The scenario card's rules are all setup. The places' forced ability, actions and Haunted
 * abilities are played from the cards' details, like the original places': the recipe's first
 * pass (`docs/tasks/README.md`).
 */
export const returnToTheSecretNameCardDefs: readonly CardStats[] = [
  scenarioCard({ code: codes.scenarioCard, name: 'Return to The Secret Name', set, abilities: [] }),
  unknownPlace({
    code: codes.templeOfRlyeh,
    set,
    name: "Temple of R'lyeh",
    traits: ['Extradimensional', 'Otherworld'],
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'double_slash',
    connectsTo: ['square', 'tilde'],
  }),
  unknownPlace({
    code: codes.thePriceManor,
    set,
    name: 'The Price Manor',
    traits: ['Extradimensional'],
    shroud: 2,
    cluesPerInvestigator: 1,
  }),
  unknownPlace({
    code: codes.the9thWard,
    set,
    name: 'The 9th Ward',
    traits: ['Extradimensional'],
    shroud: 5,
    cluesPerInvestigator: 1,
  }),
  unknownPlace({
    code: codes.libraryOfEbla,
    set,
    name: 'Library of Ebla',
    traits: ['Extradimensional'],
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'tilde',
    connectsTo: ['square', 'double_slash'],
  }),
];

/**
 * Card data for Return to The Secret Name: The Secret Name's cards, the shared Return to sets and
 * its own cards. Put it in the `EngineContext` to play it.
 */
export const returnToTheSecretNameCards: CardDb = cardDbWith(secretNameCards, [
  ...returnToTheCircleUndoneEncounterCardDefs,
  ...returnToTheSecretNameCardDefs,
]);
