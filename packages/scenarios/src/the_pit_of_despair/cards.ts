import {
  addToStoryList,
  advanceAct,
  afterALocationIsRevealed,
  atEndOfTurn,
  cardCode,
  cardDbFrom,
  changeFloodLevel,
  defeatEachInvestigator,
  eachInPlay,
  eachInvestigator,
  eachInZone,
  encounterDeck,
  encounterSetCode,
  endScenario,
  fixed,
  forEachCard,
  gainSurge,
  ifThereAre,
  ifValue,
  itsLocation,
  keyIsSetAside,
  keysControlled,
  lead,
  loseClues,
  move,
  onlyCopy,
  perInvestigator,
  placeRandomFaceDownKey,
  pursuit,
  putTopLocationsBeside,
  readFlashback,
  removeChaosToken,
  resignAction,
  resolutionId,
  scenarioDeck,
  self,
  setAside,
  setAsideCopy,
  shuffleEncounterDiscard,
  shuffleScenarioDeck,
  spawnEnemyEngagedWith,
  takeHorror,
  thatCard,
  tokensOn,
  whenAdvanced,
  whenEachUndefeatedInvestigatorResigned,
  whenRevealed,
  you,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type CardDb,
  type CardStats,
  type ChaosToken,
  type FloodChange,
  type Key,
  type MapSide,
  type RelativeCard,
} from '@arkham/engine';
import { DEVOURER_BELOW_SETS, theDevourerBelowCardDefs } from '../the_devourer_below/cards';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { setBuilders } from '../card_builders';
import {
  innsmouthEncounterCardDefs,
  TIDAL_TUNNEL,
  tidalTunnelDeck,
} from '../the_innsmouth_conspiracy/encounter_sets';
import {
  INNSMOUTH_MEMORIES,
  INNSMOUTH_STORY,
  type InnsmouthMemory,
} from '../the_innsmouth_conspiracy/story';

/** ArkhamDB encounter set code of The Pit of Despair, The Innsmouth Conspiracy's first scenario. */
export const PIT_OF_DESPAIR_SET = encounterSetCode('the_pit_of_despair');

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const PIT_OF_DESPAIR_CODES = {
  reference: cardCode('07041'),
  awakening: cardCode('07042'),
  theWaterRises: cardCode('07043'),
  sacrificeForTheDeep: cardCode('07044'),
  thePit: cardCode('07045'),
  theEscape: cardCode('07046'),
  unfamiliarChamber: cardCode('07047'),
  boneRiddenPit: cardCode('07048'),
  fishGraveyard: cardCode('07049'),
  altarToDagon: cardCode('07050'),
  idolChamber: cardCode('07051'),
  sealedExit: cardCode('07052'),
  theAmalgam: cardCode('07053'),
  blindsense: cardCode('07054'),
  fromTheDepths: cardCode('07055'),
} as const;

/** The Pit of Despair's one resolution, R1: the investigators escaped through the Sealed Exit. */
export const PIT_OF_DESPAIR_RESOLUTIONS = {
  escaped: resolutionId('R1'),
} as const;

const codes = PIT_OF_DESPAIR_CODES;
const build = setBuilders(PIT_OF_DESPAIR_SET);
const story = INNSMOUTH_STORY;

/** "Below, to the left, and to the right": where Tidal Tunnels come into play beside a location. */
const besideIt: readonly MapSide[] = ['below', 'left', 'right'];

/** "Put locations from the top of the Tidal Tunnel deck into play below, to the left, and to the right of" `location`. */
const tunnelsBeside = (location: RelativeCard): AbilityEffect =>
  putTopLocationsBeside(tidalTunnelDeck, location, besideIt);

/**
 * Agenda 1b's and 2b's "Until the end of the game, each time a location is revealed, increase its
 * flood level" (`'increase'`) or "it becomes fully flooded" (`'full'`). The agenda after it keeps
 * the reminder ("Keep this card next to the act deck as a reminder"), so the next agenda's front
 * carries it for the rest of the game, as agenda 3 is the last.
 */
const eachRevealedLocationFloods = (change: FloodChange): Ability =>
  afterALocationIsRevealed(changeFloodLevel(change, itsLocation()));

/** "Increase the flood level of each revealed location" / "Each revealed location becomes fully flooded". */
const floodEachRevealedLocation = (change: FloodChange): AbilityEffect =>
  forEachCard(
    eachInPlay({ typeCode: 'location', revealed: true }),
    changeFloodLevel(change, thatCard()),
  );

/** "You control the [colour] key." */
const youControl = (key: Key): AbilityCondition => ({
  kind: 'valueOf',
  value: keysControlled(you(), { key }),
  min: 1,
});

/** "If there are no clues on [this location]." */
const noCluesHere: AbilityCondition = { kind: 'valueOf', value: tokensOn(self(), 'clue'), max: 0 };

/**
 * A location's "[fast] If there are no clues on [it] and you control the [key] key: … Read
 * Flashback [n] in the Campaign Guide.", with what the flashback does: its memory under "Memories
 * Recovered" and one `token` out of the chaos bag for the rest of the campaign. A flashback is read
 * once (the guide offers it only until it was read), so the action is limited to once per game.
 */
const flashbackAction = (
  key: Key,
  flashback: number,
  memory: InnsmouthMemory,
  token: ChaosToken,
): CardAction => ({
  free: true,
  limit: { per: 'game', group: true },
  condition: { kind: 'allOf', conditions: [noCluesHere, youControl(key)] },
  effects: [
    readFlashback(flashback),
    addToStoryList(story.memoriesRecovered, [memory]),
    removeChaosToken(token, 'campaign'),
  ],
});

/** The investigators at this location, whose keys the Bone-Ridden Pit and the Altar read together. */
const investigatorsHere = eachInvestigator({ at: self() });

/**
 * Altar to Dagon's "[action] If investigators at Altar to Dagon control the blue key or three or
 * more other keys, they may spend 2 [per_investigator] clues, as a group: Take control of the
 * set-aside green key." Without the blue key every key they hold is another key, so "three or
 * more other" is three or more of any.
 */
const takeTheGreenKey: CardAction = {
  condition: {
    kind: 'allOf',
    conditions: [
      keyIsSetAside('green'),
      {
        kind: 'anyOf',
        conditions: [
          {
            kind: 'valueOf',
            value: keysControlled(investigatorsHere, { key: 'blue', together: true }),
            min: 1,
          },
          { kind: 'valueOf', value: keysControlled(investigatorsHere, { together: true }), min: 3 },
        ],
      },
    ],
  },
  cost: { spend: 'groupClues', amount: perInvestigator(2), at: codes.altarToDagon },
  effects: [{ type: 'MoveKey', key: 'green', to: { kind: 'investigator', investigatorId: you() } }],
};

/**
 * Sealed Exit's "[action] If an investigator at Sealed Exit controls the green key: Resign. … Return
 * all of your clues to the token pool and place all of your keys on this location when you
 * resign." The clues go first; the keys follow the investigator's elimination, which leaves them at
 * their location.
 */
const escapeThroughTheGrate: CardAction = {
  ...resignAction(),
  condition: {
    kind: 'valueOf',
    value: keysControlled(investigatorsHere, { key: 'green', together: true }),
    min: 1,
  },
  effects: [loseClues('all'), ...resignAction().effects],
};

/**
 * Act 1b: "Spawn the set-aside The Amalgam enemy engaged with the lead investigator. Shuffle each
 * set-aside copy of Blindsense and From the Depths into the encounter deck, along with the
 * encounter discard pile. Shuffle each of the set-aside Tidal Tunnel locations together to form
 * the Tidal Tunnel deck … Put locations from the top of the Tidal Tunnel deck into play below, to
 * the left, and to the right of each revealed location. Read Flashback I in the Campaign Guide."
 * Every set-aside location is a Tidal Tunnel by then.
 */
const intoThePit = whenAdvanced(
  spawnEnemyEngagedWith(setAsideCopy(codes.theAmalgam), lead()),
  move(eachInZone(setAside, { code: codes.blindsense }), encounterDeck, 'shuffled'),
  move(eachInZone(setAside, { code: codes.fromTheDepths }), encounterDeck, 'shuffled'),
  shuffleEncounterDiscard(),
  move(eachInZone(setAside, { typeCode: 'location' }), scenarioDeck(tidalTunnelDeck)),
  shuffleScenarioDeck(tidalTunnelDeck),
  forEachCard(eachInPlay({ typeCode: 'location', revealed: true }), tunnelsBeside(thatCard())),
  readFlashback(1, lead()),
  addToStoryList(story.memoriesRecovered, [INNSMOUTH_MEMORIES.aMeetingWithThomasDawson]),
);

/**
 * "If The Amalgam is in the depths, put it into play engaged with you" (From the Depths, the
 * reference card's elder thing): the depths are the scenario's pursuit area.
 */
const amalgamInTheDepths = eachInZone(pursuit, { code: codes.theAmalgam });

/**
 * "If The Amalgam is in the depths, it comes into play engaged with you": shared by From the
 * Depths and the reference card's elder thing (`thePitOfDespair`); nothing happens while The
 * Amalgam is anywhere else.
 */
export const amalgamRisesEngagedWithYou: AbilityEffect = forEachCard(
  amalgamInTheDepths,
  spawnEnemyEngagedWith(thatCard()),
);

/**
 * The Pit of Despair's own cards as printed, entered by hand from ArkhamDB. Its Tidal Tunnels
 * connect by lying side by side (`ScenarioDefinition.connectsAdjacent`), so they print no symbols.
 * Rules are printed values, keywords and:
 * - agenda 1b flooding each revealed location a level and agenda 2b fully, each leaving the next
 *   agenda flooding each location revealed after it (`eachRevealedLocationFloods`); agenda 3b
 *   defeating each investigator with 1 physical trauma;
 * - act 1b bringing The Amalgam, the set-aside treacheries and the Tidal Tunnel deck into play
 *   (`intoThePit`), Flashback I's memory; act 2 putting Tidal Tunnels beside each location revealed
 *   and advancing to R1 once each investigator still in the game resigned;
 * - the keys: a random face-down one on the Unfamiliar Chamber, the blue one on the Idol Chamber
 *   as they are revealed, the Bone-Ridden Pit's shroud lowered by the keys of the investigators
 *   there, the Fish Graveyard's horror for an investigator without a key, the Altar's green key
 *   for the blue or three others (`takeTheGreenKey`), the Sealed Exit's resign with it
 *   (`escapeThroughTheGrate`), the three flashback actions (`flashbackAction`);
 * - The Amalgam going to the depths when defeated, its keys staying on it unless an investigator
 *   defeated it (`CardStats.defeatedTo`), and From the Depths bringing it back engaged with the
 *   drawer, or sending it there and surging.
 * By hand: "struggle for air" on each agenda, The Amalgam's key abilities and Blindsense.
 */
export const pitOfDespairOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.awakening,
    name: 'Awakening',
    stage: 1,
    doom: 7,
    abilities: [whenAdvanced(floodEachRevealedLocation('increase'))],
  }),
  build.agenda({
    code: codes.theWaterRises,
    name: 'The Water Rises',
    stage: 2,
    doom: 8,
    abilities: [
      eachRevealedLocationFloods('increase'),
      whenAdvanced(floodEachRevealedLocation('full')),
    ],
  }),
  build.agenda({
    code: codes.sacrificeForTheDeep,
    name: 'Sacrifice for the Deep',
    stage: 3,
    doom: 4,
    abilities: [
      eachRevealedLocationFloods('full'),
      whenAdvanced(defeatEachInvestigator({ trauma: 'physical' })),
    ],
  }),
  build.act({
    code: codes.thePit,
    name: 'The Pit',
    stage: 1,
    cluesPerInvestigator: 3,
    abilities: [intoThePit],
  }),
  build.act({
    code: codes.theEscape,
    name: 'The Escape',
    stage: 2,
    abilities: [
      afterALocationIsRevealed(tunnelsBeside(itsLocation())),
      whenEachUndefeatedInvestigatorResigned(advanceAct()),
      whenAdvanced(endScenario(PIT_OF_DESPAIR_RESOLUTIONS.escaped)),
    ],
  }),
  build.location({
    code: codes.unfamiliarChamber,
    name: 'Unfamiliar Chamber',
    traits: ['Cave'],
    shroud: 3,
    cluesPerInvestigator: 1,
    abilities: [whenRevealed(placeRandomFaceDownKey())],
  }),
  build.location({
    code: codes.boneRiddenPit,
    name: 'Bone-Ridden Pit',
    unrevealedName: TIDAL_TUNNEL,
    traits: ['Cave'],
    shroud: 6,
    cluesPerInvestigator: 1,
    modifiers: [
      {
        value: 'shroud',
        of: 'self',
        by: { per: keysControlled(investigatorsHere, { together: true }), by: -1 },
      },
    ],
    actions: [
      flashbackAction('yellow', 2, INNSMOUTH_MEMORIES.aBattleWithAHorrifyingDevil, 'cultist'),
    ],
  }),
  build.location({
    code: codes.fishGraveyard,
    name: 'Fish Graveyard',
    unrevealedName: TIDAL_TUNNEL,
    traits: ['Cave'],
    shroud: 2,
    cluesPerInvestigator: 1,
    abilities: [ifValue(keysControlled(you()), { max: 0 }, atEndOfTurn(takeHorror(1)))],
    actions: [flashbackAction('red', 3, INNSMOUTH_MEMORIES.aDecisionToStickTogether, 'tablet')],
  }),
  build.location({
    code: codes.altarToDagon,
    name: 'Altar to Dagon',
    unrevealedName: TIDAL_TUNNEL,
    traits: ['Cave'],
    shroud: 3,
    cluesPerInvestigator: 0,
    actions: [takeTheGreenKey],
  }),
  build.location({
    code: codes.idolChamber,
    name: 'Idol Chamber',
    unrevealedName: TIDAL_TUNNEL,
    traits: ['Cave'],
    shroud: 4,
    cluesPerInvestigator: 1,
    abilities: [
      whenRevealed({ type: 'MoveKey', key: 'blue', to: { kind: 'card', cardId: self() } }),
    ],
    actions: [
      flashbackAction('purple', 4, INNSMOUTH_MEMORIES.anEncounterWithASecretCult, 'elderThing'),
    ],
  }),
  build.location({
    code: codes.sealedExit,
    name: 'Sealed Exit',
    unrevealedName: TIDAL_TUNNEL,
    traits: ['Cave'],
    shroud: 5,
    cluesPerInvestigator: 0,
    abilities: [whenRevealed(changeFloodLevel('full'))],
    actions: [escapeThroughTheGrate],
  }),
  {
    ...build.enemy({
      code: codes.theAmalgam,
      name: 'The Amalgam',
      unique: true,
      traits: ['Monster', 'Abomination', 'Deep One', 'Elite'],
      fight: 3,
      evade: 2,
      health: fixed(3),
      damage: 1,
      horror: 1,
      keywords: [{ name: 'hunter' }],
    }),
    defeatedTo: 'pursuit',
  },
  build.treachery({
    code: codes.blindsense,
    name: 'Blindsense',
    traits: ['Scheme'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'agility', difficulty: 3 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  // "If The Amalgam is in the depths, put it into play engaged with you. Otherwise, place The
  // Amalgam in the depths and From the Depths gains surge."
  build.treachery({
    code: codes.fromTheDepths,
    name: 'From the Depths',
    traits: ['Scheme'],
    quantity: 3,
    abilities: [
      ifThereAre(amalgamInTheDepths, { min: 1 }, whenRevealed(amalgamRisesEngagedWithYou)),
      ifThereAre(
        amalgamInTheDepths,
        { max: 0 },
        whenRevealed(move(onlyCopy(codes.theAmalgam), pursuit), gainSurge()),
      ),
    ],
  }),
];

/**
 * Every card the scenario plays with: its own, the shared Innsmouth sets, Agents of Cthulhu (Night
 * of the Zealot's The Devourer Below) and Rats (The Gathering).
 */
export const pitOfDespairCardDefs: readonly CardStats[] = [
  ...pitOfDespairOwnCardDefs,
  ...innsmouthEncounterCardDefs,
  ...theDevourerBelowCardDefs.filter(
    (card) => card.encounterCode === DEVOURER_BELOW_SETS.agentsOfCthulhu,
  ),
  ...theGatheringCardDefs.filter((card) => card.encounterCode === GATHERING_SETS.rats),
];

/** Card data for The Pit of Despair; put it in the `EngineContext` to play it. */
export const pitOfDespairCards: CardDb = cardDbFrom(pitOfDespairCardDefs);
