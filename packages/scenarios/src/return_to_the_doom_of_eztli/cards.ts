import {
  afterSuccessfulExploration,
  afterTestEnds,
  cardCode,
  cardDbWith,
  encounterSetCode,
  explorationDeck,
  flipDoomToClues,
  perInvestigator,
  placeDoomOnSelf,
  placeResourcesOnSelf,
  resignAction,
  self,
  setAsideKeeping,
  shuffleEncounterTopInto,
  tokensOn,
  whenEntersPlay,
  whenTokensOnSelf,
  type AbilityCondition,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard, setBuilders } from '../card_builders';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';
import { chamberOfTimeEntersPlay, doomOfEztliCards, templeActs } from '../the_doom_of_eztli/cards';

/** ArkhamDB encounter set code of Return to The Doom of Eztli's own set. */
const RETURN_TO_THE_DOOM_OF_EZTLI_SET = encounterSetCode('return_to_the_doom_of_eztli');

/** ArkhamDB card codes of Return to The Doom of Eztli's own cards that its setup names. */
export const RETURN_TO_THE_DOOM_OF_EZTLI_CODES = {
  scenarioCard: cardCode('53017'),
  harbingerOfValusia: cardCode('53018'),
  entryway: cardCode('53019'),
  sealedPassage: cardCode('53020'),
  mosaicChamber: cardCode('53021'),
  tombOfTheAncients: cardCode('53022'),
  throneRoom: cardCode('53023'),
  snakePit: cardCode('53024'),
  ancientHall: cardCode('53025'),
  grandChamber: cardCode('53026'),
  chamberOfTime: cardCode('53027'),
} as const;

const codes = RETURN_TO_THE_DOOM_OF_EZTLI_CODES;
const build = setBuilders(RETURN_TO_THE_DOOM_OF_EZTLI_SET);
const ancientRuins = ['Ancient', 'Ruins'];

/** "While this enemy has 5 [per_investigator] or more damage on it" (Harbinger of Valusia). */
const badlyDamaged: AbilityCondition = {
  kind: 'valueOf',
  value: tokensOn(self(), 'damage'),
  min: perInvestigator(5),
};

/**
 * The set's cards as printed, entered by hand from ArkhamDB, the connection symbols read from the
 * card pictures. The Chamber of Time prints the tilde (Your House's squiggle, which no other
 * location here has), the triangle and the T. Rules are printed values, keywords and the Entryway's
 * Resign. The scenario card asks to be attached to the scenario reference card as a reminder; the
 * setup keeps it next to the agenda deck instead, as the board has no place on the reference card,
 * for its rule "Forced - After a successful exploration ends: Shuffle the top card of the
 * encounter deck into the exploration deck." By hand, from the cards' details: every "check your
 * supplies" ability (the Entryway's torches, Sealed Passage's Key of Eztli, Mosaic Chamber's
 * canteen, Tomb of the Ancients' rope, Ancient Hall's compass, Grand Chamber's map), the Throne
 * Room's Mysterious Scepter (the players record it in their supplies) and its vengeance while it
 * has doom, and Snake Pit's Pit Vipers.
 */
const returnToTheDoomOfEztliOwnCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to The Doom of Eztli',
    set: RETURN_TO_THE_DOOM_OF_EZTLI_SET,
    abilities: [afterSuccessfulExploration(shuffleEncounterTopInto(explorationDeck, 1))],
  }),
  build.enemy({
    code: codes.harbingerOfValusia,
    name: 'Harbinger of Valusia',
    traits: ['Humanoid', 'Monster', 'Serpent', 'Elite'],
    unique: true,
    fight: 2,
    evade: 4,
    health: perInvestigator(10),
    damage: 2,
    horror: 2,
    vengeance: 5,
    keywords: [{ name: 'alert' }, { name: 'hunter' }, { name: 'retaliate' }],
    modifiers: [
      { value: 'fight', of: 'self', by: 2, while: badlyDamaged },
      { value: 'evade', of: 'self', by: -2, while: badlyDamaged },
    ],
    abilities: [
      // Unlike the original's, once the attack "ends": its damage is dealt first, so it stays on a
      // Harbinger that vanishes, and one the attack defeats takes no resource.
      afterTestEnds('fight', 'pass', placeResourcesOnSelf(1)),
      afterTestEnds('evade', 'pass', placeResourcesOnSelf(1)),
      whenTokensOnSelf('resource', perInvestigator(2), setAsideKeeping(self(), ['damage'])),
    ],
  }),
  build.location({
    code: codes.entryway,
    name: 'Entryway',
    traits: ancientRuins,
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'circle',
    connectsTo: ['square', 'diamond', 'star'],
    actions: [resignAction()],
  }),
  build.location({
    code: codes.sealedPassage,
    name: 'Sealed Passage',
    singleSided: true,
    traits: ancientRuins,
    shroud: 9,
    cluesPerInvestigator: 0,
    symbol: 'diamond',
    connectsTo: ['circle', 'square', 'star'],
  }),
  build.location({
    code: codes.mosaicChamber,
    name: 'Mosaic Chamber',
    singleSided: true,
    traits: ancientRuins,
    shroud: 3,
    cluesPerInvestigator: 1,
    symbol: 'heart',
    connectsTo: ['square', 'plus', 't', 'triangle'],
  }),
  build.location({
    code: codes.tombOfTheAncients,
    name: 'Tomb of the Ancients',
    singleSided: true,
    traits: ancientRuins,
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'triangle',
    connectsTo: ['heart', 'plus', 't', 'hourglass'],
  }),
  build.location({
    code: codes.throneRoom,
    name: 'Throne Room',
    singleSided: true,
    traits: ancientRuins,
    shroud: 5,
    cluesPerInvestigator: 1,
    victory: 1,
    vengeance: 1,
    symbol: 'plus',
    connectsTo: ['star', 'heart', 't', 'triangle'],
  }),
  build.location({
    code: codes.snakePit,
    name: 'Snake Pit',
    singleSided: true,
    traits: ancientRuins,
    shroud: 1,
    cluesPerInvestigator: 1,
    symbol: 't',
    connectsTo: ['heart', 'plus', 'triangle', 'hourglass'],
  }),
  build.location({
    code: codes.ancientHall,
    name: 'Ancient Hall',
    singleSided: true,
    traits: ancientRuins,
    shroud: 3,
    cluesPerInvestigator: 1,
    symbol: 'square',
    connectsTo: ['circle', 'diamond', 'heart'],
    abilities: [whenEntersPlay(placeDoomOnSelf(perInvestigator(1)))],
    actions: [
      {
        condition: { kind: 'valueOf', value: tokensOn(self(), 'doom'), min: 1 },
        effects: [flipDoomToClues(self(), 1)],
      },
    ],
  }),
  build.location({
    code: codes.grandChamber,
    name: 'Grand Chamber',
    singleSided: true,
    traits: ancientRuins,
    shroud: 2,
    cluesPerInvestigator: 1,
    vengeance: 1,
    symbol: 'star',
    connectsTo: ['circle', 'diamond', 'plus'],
  }),
  build.location({
    code: codes.chamberOfTime,
    name: 'Chamber of Time',
    singleSided: true,
    traits: ['Forgotten', 'Ruins'],
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 2,
    vengeance: 2,
    symbol: 'hourglass',
    connectsTo: ['tilde', 'triangle', 't'],
    abilities: [chamberOfTimeEntersPlay],
  }),
];

/** Every card the set adds or changes: its own cards and the acts that name its Chamber of Time. */
export const returnToTheDoomOfEztliCardDefs: readonly CardStats[] = [
  ...returnToTheDoomOfEztliOwnCardDefs,
  ...templeActs(codes.chamberOfTime),
];

/**
 * Card data for Return to The Doom of Eztli: The Doom of Eztli's cards, the shared Return to sets
 * and the set's own cards, with acts 1 and 2 naming the new Chamber of Time. Put it in the
 * `EngineContext` to play it.
 */
export const returnToTheDoomOfEztliCards: CardDb = cardDbWith(doomOfEztliCards, [
  ...returnToTheForgottenAgeEncounterCardDefs,
  ...returnToTheDoomOfEztliCardDefs,
]);
