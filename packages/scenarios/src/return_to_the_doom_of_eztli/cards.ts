import {
  aLocation,
  afterSuccessfulExploration,
  afterTestEnds,
  cardCode,
  cardDbWith,
  connectUntil,
  decisionId,
  discard,
  eachInPlay,
  eachInZone,
  encounterSetCode,
  explorationDeck,
  finishExploration,
  flipDoomToClues,
  locationOf,
  modify,
  moveTo,
  noCluesHere,
  not,
  onChosen,
  onlyCopy,
  perInvestigator,
  placeDoomOnSelf,
  placeResourcesOnSelf,
  putLocationIntoPlay,
  recordInYourSupplies,
  removeDoomFrom,
  resignAction,
  scenarioDeck,
  self,
  setAside,
  setAsideKeeping,
  shuffleEncounterTopInto,
  shuffleScenarioDeck,
  skipToStage,
  spawnEnemyAt,
  thereAre,
  thatCard,
  tokensOn,
  whenEntersPlay,
  whenTokensOnSelf,
  you,
  youMustEither,
  type AbilityCondition,
  type CardAction,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard, setBuilders } from '../card_builders';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_CODES } from '../the_forgotten_age/encounter_sets';
import {
  FORGOTTEN_AGE_SUPPLIES,
  RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES,
} from '../the_forgotten_age/supplies';
import { mayHave } from '../the_forgotten_age/supply_checks';
import { eachTreacheryAndEnemyOnTop } from '../the_forgotten_age/treachery_check';
import {
  TEMPLE_RUINS,
  chamberOfTimeEntersPlay,
  doomOfEztliCards,
  templeActs,
} from '../the_doom_of_eztli/cards';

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

/** There is doom on the location with the ability. */
const doomHere: AbilityCondition = { kind: 'valueOf', value: tokensOn(self(), 'doom'), min: 1 };

/** "While this enemy has 5 [per_investigator] or more damage on it" (Harbinger of Valusia). */
const badlyDamaged: AbilityCondition = {
  kind: 'valueOf',
  value: tokensOn(self(), 'damage'),
  min: perInvestigator(5),
};

const key = 'scenario.returnToTheDoomOfEztli';

/** Id of the choice Snake Pit gives its explorer: move to it or not. */
const SNAKE_PIT_DECISION = decisionId('returnToTheDoomOfEztli.snakePit');

/**
 * The Entryway's "[action] Check your supplies. If you have torches: Look at the top 2 cards of the
 * exploration deck. Discard 1 treachery or enemy looked at by this effect. Shuffle the exploration
 * deck. This ability can be used at any location." The colon puts all of it, the shuffle too, under
 * having torches, so nobody without them is offered it (unlike the original Entryway's, whose
 * shuffle stands apart). With two such cards on top, the taker picks.
 */
const checkForTorches: CardAction = {
  fromAnyLocation: true,
  condition: mayHave(FORGOTTEN_AGE_SUPPLIES.torches, 'you'),
  effects: [
    discard({ ref: 'pick', among: eachTreacheryAndEnemyOnTop, chooser: 'you' }),
    shuffleScenarioDeck(explorationDeck),
  ],
};

/** "Remove 1 doom from any location in play": the locations with doom, one of which the taker picks. */
const locationsWithDoom = eachInPlay({
  typeCode: 'location',
  holding: { token: 'doom', min: 1 },
});

/**
 * Mosaic Chamber's "[action] Check your supplies. If you have a canteen: … Remove 1 doom from any
 * location in play. (Group limit once per game.)" Where the game can't tell who has a canteen (a
 * standalone Return to Turn Back Time), whoever takes the action says so by taking it.
 */
const offerWater: CardAction = {
  limit: { per: 'game', group: true },
  condition: {
    kind: 'allOf',
    conditions: [
      mayHave(FORGOTTEN_AGE_SUPPLIES.canteen, 'you'),
      thereAre(locationsWithDoom, { min: 1 }),
    ],
  },
  effects: [removeDoomFrom({ ref: 'pick', among: locationsWithDoom, chooser: 'you' }, 1)],
};

/**
 * Snake Pit's "Spawn 1 [per_investigator] set-aside Pit Viper enemies in Snake Pit (to a maximum of
 * 3). Check your supplies. If an investigator at your location has binoculars, you may choose not to
 * move to Snake Pit. Otherwise, you must move to it." Setup sets exactly 3 Pit Vipers aside, so no
 * more can spawn. The explorer has not moved yet, so "your location" is the one they explored from.
 */
const vipersInThePit = [
  spawnEnemyAt(
    eachInZone(setAside, { code: FORGOTTEN_AGE_CODES.pitViper, first: perInvestigator(1) }),
    self(),
  ),
  youMustEither(SNAKE_PIT_DECISION, `${key}.snakePit.prompt`, [
    { id: 'move', label: `${key}.snakePit.move`, effects: [finishExploration()] },
    {
      id: 'stay',
      label: `${key}.snakePit.stay`,
      when: mayHave(FORGOTTEN_AGE_SUPPLIES.binoculars, { at: locationOf(you()) }),
      effects: [finishExploration({ stays: true })],
    },
  ]),
];

/** "A revealed location up to 3 connections away", but not Tomb of the Ancients itself. */
const upTo3ConnectionsAway = {
  revealed: true,
  connectionsFrom: { location: self(), min: 1, max: 3 },
} as const;

/**
 * Tomb of the Ancients' "[action] Check your supplies. If an investigator at Tomb of the Ancients
 * has rope: Move to a revealed location up to 3 connections away. Until the end of the round, Tomb
 * of the Ancients is considered to be connected to that location, and vice versa. (Group limit
 * once per round.)" The move is a card effect, straight there.
 */
const climbWithRope: CardAction = {
  limit: { per: 'round', group: true },
  condition: mayHave(FORGOTTEN_AGE_SUPPLIES.rope, { at: self() }),
  effects: [
    onChosen(
      aLocation(upTo3ConnectionsAway),
      moveTo(thatCard()),
      connectUntil(self(), thatCard(), 'round'),
    ),
  ],
};

/**
 * Grand Chamber's "[action] Check your supplies. If you have a map and there are no clues on Grand
 * Chamber: For the remainder of the scenario (and its resolution), Grand Chamber loses Vengeance 1
 * and gains Victory 1. (Group limit once per game.)"
 */
const followTheMap: CardAction = {
  limit: { per: 'game', group: true },
  condition: {
    kind: 'allOf',
    conditions: [mayHave(FORGOTTEN_AGE_SUPPLIES.map, 'you'), noCluesHere()],
  },
  effects: [modify(self(), 'vengeance', -1, 'game'), modify(self(), 'victory', 1, 'game')],
};

/**
 * Throne Room's "[action] If there are no clues or doom on Throne Room: Record 'mysterious scepter'
 * in your supplies. (Group limit once per game.)" In a standalone game nothing is recorded.
 */
const takeTheScepter: CardAction = {
  limit: { per: 'game', group: true },
  condition: { kind: 'allOf', conditions: [noCluesHere(), not(doomHere)] },
  effects: [recordInYourSupplies(RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES.mysteriousScepter)],
};

const { chamberOfTime } = codes;

/**
 * Sealed Passage's "[action] Check your supplies. If you have the Key of Eztli: Search the
 * exploration deck and all set-aside cards for Chamber of Time and put it into play. If it is act
 * 1a, skip directly to act 2a. For the remainder of this act, Sealed Passage is connected to Chamber
 * of Time and vice versa. (Group limit once per game.)" In play already, the Chamber is not found
 * there, and the rest happens all the same. The deck was searched, so it is shuffled. "This act" is act 2 by then, which the connection comes after.
 */
const unlockTheChamber: CardAction = {
  limit: { per: 'game', group: true },
  condition: mayHave(RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES.keyOfEztli, 'you'),
  effects: [
    ...putLocationIntoPlay(
      eachInZone([scenarioDeck(explorationDeck), setAside], { code: chamberOfTime }),
      TEMPLE_RUINS,
      { withClues: true },
    ),
    shuffleScenarioDeck(explorationDeck),
    skipToStage('act', 2),
    connectUntil(self(), onlyCopy(chamberOfTime), 'act'),
  ],
};

/**
 * The set's cards as printed, entered by hand from ArkhamDB, the connection symbols read from the
 * card pictures. The Chamber of Time prints the tilde (Your House's squiggle, which no other
 * location here has), the triangle and the T. Every rule runs in the app. The scenario card asks to be attached to the scenario reference card as a reminder; the
 * setup keeps it next to the agenda deck instead, as the board has no place on the reference card,
 * for its rule "Forced - After a successful exploration ends: Shuffle the top card of the
 * encounter deck into the exploration deck."
 */
const returnToTheDoomOfEztliOwnCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to The Doom of Eztli',
    set: RETURN_TO_THE_DOOM_OF_EZTLI_SET,
    abilities: [afterSuccessfulExploration(...shuffleEncounterTopInto(explorationDeck, 1))],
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
    actions: [resignAction(), checkForTorches],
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
    actions: [unlockTheChamber],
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
    actions: [offerWater],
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
    actions: [climbWithRope],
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
    vengeanceInDisplayWhile: 'doomHere',
    symbol: 'plus',
    connectsTo: ['star', 'heart', 't', 'triangle'],
    actions: [takeTheScepter],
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
    explorerMovesLater: true,
    // Only exploring puts it into play, so entering play is "put into play by exploring".
    abilities: [whenEntersPlay(...vipersInThePit)],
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
        condition: doomHere,
        effects: [flipDoomToClues(self(), 1)],
      },
      // "[fast]: Check your supplies. If you have a compass, …", the taker saying so by taking it
      // where the game can't tell, as for the canteen.
      {
        free: true,
        limit: { per: 'round', group: true },
        condition: {
          kind: 'allOf',
          conditions: [mayHave(FORGOTTEN_AGE_SUPPLIES.compass, 'you'), doomHere],
        },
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
    actions: [followTheMap],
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
