import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { returnToTheDunwichLegacyEncounterCardDefs } from '../return_to_the_dunwich_legacy/encounter_sets';
import { undimensionedAndUnseenCards } from '../undimensioned_and_unseen/cards';

/** ArkhamDB encounter set code of Return to Undimensioned and Unseen's own set. */
export const RETURN_TO_UNDIMENSIONED_AND_UNSEEN_SET = encounterSetCode(
  'return_to_undimensioned_and_unseen',
);

/** ArkhamDB card codes of Return to Undimensioned and Unseen's own cards. */
export const RETURN_TO_UNDIMENSIONED_AND_UNSEEN_CODES = {
  chargingBeast: cardCode('51042'),
  swellingDevourer: cardCode('51043'),
  thrashingSpawn: cardCode('51044'),
  amorphousTerror: cardCode('51045'),
  imperceptibleCreature: cardCode('51046'),
} as const;

const codes = RETURN_TO_UNDIMENSIONED_AND_UNSEEN_CODES;
const build = setBuilders(RETURN_TO_UNDIMENSIONED_AND_UNSEEN_SET);

/** What the four new versions of Brood of Yog-Sothoth print alike. */
const brood = {
  name: 'Brood of Yog-Sothoth',
  traits: ['Monster', 'Abomination'],
  quantity: 1,
  victory: 1,
} as const;

/**
 * Return to Undimensioned and Unseen's own cards as printed, entered by hand from ArkhamDB: four
 * new versions of Brood of Yog-Sothoth, which the scenario's rules find by title like the
 * original, and Imperceptible Creature. By hand, like the original Brood's: each version's
 * immunity to anything but Esoteric Formula, the Charging Beast's second move each round, the
 * Amorphous Terror's willpower test, and Imperceptible Creature's attachment, its clue removal and
 * the Elite it grants.
 */
export const returnToUndimensionedAndUnseenCardDefs: readonly CardStats[] = [
  build.enemy({
    ...brood,
    code: codes.chargingBeast,
    fight: 5,
    evade: 4,
    health: { fixed: 1, perInvestigator: 1 },
    damage: 2,
    horror: 1,
    keywords: [{ name: 'massive' }],
  }),
  build.enemy({
    ...brood,
    code: codes.swellingDevourer,
    fight: 6,
    evade: 2,
    health: { fixed: 2, perInvestigator: 2 },
    damage: 1,
    horror: 2,
    keywords: [{ name: 'massive' }],
  }),
  build.enemy({
    ...brood,
    code: codes.thrashingSpawn,
    fight: 7,
    evade: 3,
    health: { fixed: 1, perInvestigator: 1 },
    damage: 2,
    horror: 1,
    keywords: [{ name: 'massive' }, { name: 'retaliate' }],
  }),
  build.enemy({
    ...brood,
    code: codes.amorphousTerror,
    fight: 6,
    evade: 3,
    health: { fixed: 1, perInvestigator: 1 },
    damage: 1,
    horror: 2,
    keywords: [{ name: 'massive' }],
  }),
  build.treachery({
    code: codes.imperceptibleCreature,
    name: 'Imperceptible Creature',
    traits: ['Power'],
    quantity: 2,
    keywords: [{ name: 'surge' }],
    byHand: true,
    usualPlaces: { location: false, threatArea: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
];

/**
 * Card data for Return to Undimensioned and Unseen: Undimensioned and Unseen's cards, the shared
 * Return to sets and the scenario's own cards. Put it in the `EngineContext` to play it.
 */
export const returnToUndimensionedAndUnseenCards: CardDb = cardDbWith(undimensionedAndUnseenCards, [
  ...returnToTheDunwichLegacyEncounterCardDefs,
  ...returnToUndimensionedAndUnseenCardDefs,
]);
