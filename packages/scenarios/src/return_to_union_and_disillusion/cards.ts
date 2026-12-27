import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  onlyCopy,
  perInvestigator,
  resolutionId,
  setAsideCopy,
  spawnEnemyAt,
  whenAdvanced,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard, setBuilders } from '../card_builders';
import { returnToTheCircleUndoneEncounterCardDefs } from '../return_to_the_circle_undone/encounter_sets';
import {
  beyondTheMist,
  UNION_AND_DISILLUSION_CODES,
  unionAndDisillusionCards,
} from '../union_and_disillusion/cards';

/** The encounter set of Return to Union and Disillusion's own cards. */
export const RETURN_TO_UNION_AND_DISILLUSION_SET = encounterSetCode(
  'return_to_union_and_disillusion',
);

/** ArkhamDB card codes of Return to Union and Disillusion's own cards that its definition names. */
export const RETURN_TO_UNION_AND_DISILLUSION_CODES = {
  scenarioCard: cardCode('54046'),
  beyondTheMistFive: cardCode('54047'),
  brazierEnchantment: cardCode('54048'),
} as const;

/**
 * The resolutions Return to Union and Disillusion adds to R4: R9 the investigators accept
 * Keziah's offer, R10 they escape with Sanford and the Lodge.
 */
export const RETURN_TO_UNION_AND_DISILLUSION_RESOLUTIONS = {
  keziahsOffer: resolutionId('R9'),
  escapeWithSanford: resolutionId('R10'),
} as const;

const codes = RETURN_TO_UNION_AND_DISILLUSION_CODES;
const set = RETURN_TO_UNION_AND_DISILLUSION_SET;
const build = setBuilders(set);
const original = UNION_AND_DISILLUSION_CODES;

/**
 * Act 3 (v. V)'s back after the Geist-Trap every version reveals: "Spawn the set-aside Anette Mason
 * at The Geist-Trap, with 2 [per_investigator] damage on her."
 */
const anetteSpawnsWounded = whenAdvanced(
  spawnEnemyAt(setAsideCopy(original.anetteMason), onlyCopy(original.theGeistTrap)),
  {
    type: 'MoveTokens',
    token: 'damage',
    amount: perInvestigator(2),
    from: 'pool',
    to: { card: onlyCopy(original.anetteMason) },
  },
);

/**
 * Return to Union and Disillusion's own cards as printed, entered by hand from ArkhamDB. The new
 * act 3 leads to The Binding Rite like v. I; its fast clue spend during circle actions and its
 * objective (each Unvisited Isle in play revealed and lit) are played by hand like the other
 * versions'. Brazier Enchantment is marked `byHand` (`docs/tasks/README.md`, the recipe's first
 * pass). The scenario card waits next to the agenda deck as the reminder of its rule for The
 * Watcher's Grasp, which the players resolve by hand.
 */
export const returnToUnionAndDisillusionCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to Union and Disillusion',
    set,
    abilities: [],
  }),
  { ...beyondTheMist(codes.beyondTheMistFive, 'V', [anetteSpawnsWounded]), encounterCode: set },
  build.treachery({
    set,
    byHand: true,
    code: codes.brazierEnchantment,
    name: 'Brazier Enchantment',
    usualPlaces: { threatArea: false, location: false, nextToAgenda: true },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
    traits: ['Curse', 'Hex'],
    quantity: 2,
  }),
];

/**
 * Card data for Return to Union and Disillusion: Union and Disillusion's cards, the shared Return
 * to sets and its own cards. Put it in the `EngineContext` to play it.
 */
export const returnToUnionAndDisillusionCards: CardDb = cardDbWith(unionAndDisillusionCards, [
  ...returnToTheCircleUndoneEncounterCardDefs,
  ...returnToUnionAndDisillusionCardDefs,
]);
