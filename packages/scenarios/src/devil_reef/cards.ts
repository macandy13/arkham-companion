import {
  addToStoryList,
  advanceAct,
  afterEngaging,
  atLocation,
  cardCode,
  cardDbFrom,
  changeFloodLevel,
  discardSelf,
  drawCards,
  eachInPlay,
  eachInvestigator,
  encounterSetCode,
  endScenario,
  forEachCard,
  gainResources,
  keysControlled,
  leaveYourVehicle,
  loseResources,
  move,
  onlyCopy,
  outOfGame,
  perInvestigator,
  placeRandomFaceDownKey,
  playAreaOf,
  plusDifficultyPer,
  putIntoThreatArea,
  putTopLocationsBeside,
  readFlashback,
  recordStory,
  resolutionId,
  scenarioDeckName,
  self,
  setAsideCopy,
  skillTest,
  skillTestOfEither,
  spawnEnemyAt,
  takeHorror,
  takeDamage,
  thatCard,
  thisLocation,
  trait,
  whenAdvanced,
  whenRevealed,
  you,
  yes,
  yourFloodLevel,
  aLocation,
  decisionId,
  locationOf,
  youMustEither,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type CardDb,
  type CardStats,
  type Key,
  type MapSide,
  type LocationSymbol,
  type Modifier,
  type RelativeCard,
  type RelativeInvestigator,
} from '@arkham/engine';
import { setBuilders, picturesOf } from '../card_builders';
import {
  INNSMOUTH_CODES,
  INNSMOUTH_SETS,
  innsmouthEncounterCardDefs,
  TIDAL_TUNNEL,
  tidalTunnelDeck,
} from '../the_innsmouth_conspiracy/encounter_sets';
import { INNSMOUTH_STORY, type InnsmouthMemory } from '../the_innsmouth_conspiracy/story';

/** ArkhamDB encounter set code of Devil Reef, The Innsmouth Conspiracy's fourth scenario. */
export const DEVIL_REEF_SET = encounterSetCode('devil_reef');

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const DEVIL_REEF_CODES = {
  reference: cardCode('07163'),
  secretsOfTheSeaOne: cardCode('07164'),
  secretsOfTheSeaTwo: cardCode('07165'),
  theDevilOfTheDepths: cardCode('07166'),
  reefOfMysteries: cardCode('07167'),
  churningWaters: cardCode('07168'),
  lonelyIsle: cardCode('07169'),
  hiddenCove: cardCode('07170'),
  waveWornIsland: cardCode('07171'),
  saltMarshes: cardCode('07172'),
  blackReef: cardCode('07173'),
  bootleggersHideawayWhite: cardCode('07174a'),
  bootleggersHideawayBlack: cardCode('07174b'),
  deepOneGrottoA: cardCode('07175a'),
  deepOneGrottoB: cardCode('07175b'),
  cyclopeanRuinsA: cardCode('07176a'),
  cyclopeanRuinsB: cardCode('07176b'),
  templeOfTheUnionA: cardCode('07177a'),
  templeOfTheUnionB: cardCode('07177b'),
  fishingVessel: cardCode('07178'),
  waveWornIdol: cardCode('07179'),
  awakenedMantle: cardCode('07180'),
  headdressOfYhanthlei: cardCode('07181'),
  deepOnePredator: cardCode('07182'),
  huntingDeepOne: cardCode('07183'),
  shapesInTheWater: cardCode('07184'),
  aquaticAmbush: cardCode('07185'),
  horrorsFromTheDeep: cardCode('07186'),
  stowaway: cardCode('07187'),
  draggedUnder: cardCode('07188'),
  /** The Terror of Devil Reef, agenda 1b of Secrets of the Sea (v. I). */
  theTerrorOne: cardCode('07164b'),
  /** The Terror of Devil Reef, agenda 1b of Secrets of the Sea (v. II). */
  theTerrorTwo: cardCode('07165b'),
} as const;

/** Devil Reef's one resolution, R1, which every ending reaches. */
export const DEVIL_REEF_RESOLUTIONS = {
  backToTheHarbour: resolutionId('R1'),
} as const;

/** The deck of the three Unfathomable Depths setup leaves in the game, shuffled. */
export const unfathomableDepthsDeck = scenarioDeckName('unfathomableDepths');

/** The name every Unfathomable Depths location prints on its unrevealed side. */
const UNFATHOMABLE_DEPTHS = 'Unfathomable Depths';

/** The name every Devil Reef location prints on its unrevealed side. */
const DEVIL_REEF = 'Devil Reef';

/** "A battle with a horrifying devil" and the other memories of this scenario's flashbacks. */
export const DEVIL_REEF_MEMORIES = {
  /** Flashback IX (Deep One Grotto and the purple key). */
  discoveryOfAStrangeIdol: 'discovery of a strange idol',
  /** Flashback X (Cyclopean Ruins and the white key). */
  discoveryOfAnUnholyMantle: 'discovery of an unholy mantle',
  /** Flashback XI (Temple of the Union and the black key). */
  discoveryOfAMysticalRelic: 'discovery of a mystical relic',
} as const;

const codes = DEVIL_REEF_CODES;
const build = setBuilders(DEVIL_REEF_SET);
const ocean = trait('Ocean');

/** The investigators at this location, whose keys the Unfathomable Depths read together. */
const investigatorsHere = eachInvestigator({ at: self() });

/** "Investigators at this location control the [colour] key." */
const heldHere = (key: Key): AbilityCondition => ({
  kind: 'valueOf',
  value: keysControlled(investigatorsHere, { key, together: true }),
  min: 1,
});

/** "If you control the [colour] key." */
const youControl = (key: Key): AbilityCondition => ({
  kind: 'valueOf',
  value: keysControlled(you(), { key }),
  min: 1,
});

/**
 * Where an island's cards grow: the cards say only "adjacent", so each side turns away from
 * Churning Waters (`PutLocationsBeside.awayFrom`), and the reef grows outwards from the middle
 * instead of into the islands round it. The sides the islands below Churning Waters take are our
 * reading; the islands above and to the right mirror them.
 */
const awayFromChurningWaters = { awayFrom: onlyCopy(codes.churningWaters) };

/** "Put [locations from the Tidal Tunnel deck] into play, each adjacent to [`location`]" on `sides`. */
const tunnelsBeside = (location: RelativeCard, sides: readonly MapSide[]): AbilityEffect =>
  putTopLocationsBeside(tidalTunnelDeck, location, sides, awayFromChurningWaters);

/** "Put 1 random set-aside Unfathomable Depths into play adjacent to [`location`]" on `side`. */
const depthsBeside = (location: RelativeCard, side: MapSide): AbilityEffect =>
  putTopLocationsBeside(unfathomableDepthsDeck, location, [side], awayFromChurningWaters);

/**
 * The location on `side` of this one, which an island's forced ability has just put into play,
 * for its "then, put 1 … into play adjacent to that Tidal Tunnel".
 */
const theOneOn = (side: MapSide): ReturnType<typeof eachInPlay> =>
  eachInPlay({ typeCode: 'location', beside: { of: self(), side, ...awayFromChurningWaters } });

/**
 * The Unfathomable Depths' "[fast] If investigators at this location control both the [first]
 * key and the [second] key and spend [clues] [per_investigator] clues, as a group: Take control
 * of the [key] key and read Flashback [n]", with what the flashback does (its memory under
 * "Memories Recovered" and the story asset that comes with the key). Taking the asset is what
 * Reef of Mysteries' objective checks, so it comes after the key.
 */
function claimTheKey(
  at: (typeof codes)[keyof typeof codes],
  needs: readonly [Key, Key],
  clues: number,
  key: Key,
  flashback: number,
  memory: InnsmouthMemory | (typeof DEVIL_REEF_MEMORIES)[keyof typeof DEVIL_REEF_MEMORIES],
  storyAsset: (typeof codes)[keyof typeof codes],
): CardAction {
  return {
    free: true,
    condition: { kind: 'allOf', conditions: [heldHere(needs[0]), heldHere(needs[1])] },
    cost: { spend: 'groupClues', amount: perInvestigator(clues), at },
    effects: [
      { type: 'MoveKey', key, to: { kind: 'investigator', investigatorId: you() } },
      readFlashback(flashback),
      addToStoryList(INNSMOUTH_STORY.memoriesRecovered, [memory]),
      move(setAsideCopy(storyAsset), playAreaOf(you())),
    ],
  };
}

/** One Unfathomable Depths location: its revealed name, the key it holds and its two versions. */
interface Depths {
  readonly name: string;
  readonly key: Key;
  readonly flashback: number;
  readonly memory: (typeof DEVIL_REEF_MEMORIES)[keyof typeof DEVIL_REEF_MEMORIES];
  readonly storyAsset: (typeof codes)[keyof typeof codes];
  /** "After this location is revealed": its flood change before the key goes on it. */
  readonly floods?: 'increase' | 'full';
  readonly versions: readonly [DepthsVersion, DepthsVersion];
}

/** One printed version of an Unfathomable Depths location. */
interface DepthsVersion {
  readonly code: (typeof codes)[keyof typeof codes];
  readonly shroud: number;
  readonly cluesPerInvestigator: number;
  readonly needs: readonly [Key, Key];
  readonly clues: number;
}

/** The three Unfathomable Depths, both versions of each, as printed. */
export const UNFATHOMABLE_DEPTHS_LOCATIONS: readonly Depths[] = [
  {
    name: 'Deep One Grotto',
    key: 'purple',
    flashback: 9,
    memory: DEVIL_REEF_MEMORIES.discoveryOfAStrangeIdol,
    storyAsset: codes.waveWornIdol,
    floods: 'increase',
    versions: [
      {
        code: codes.deepOneGrottoA,
        shroud: 4,
        cluesPerInvestigator: 1,
        needs: ['red', 'blue'],
        clues: 2,
      },
      {
        code: codes.deepOneGrottoB,
        shroud: 2,
        cluesPerInvestigator: 2,
        needs: ['green', 'yellow'],
        clues: 3,
      },
    ],
  },
  {
    name: 'Cyclopean Ruins',
    key: 'white',
    flashback: 10,
    memory: DEVIL_REEF_MEMORIES.discoveryOfAnUnholyMantle,
    storyAsset: codes.awakenedMantle,
    floods: 'full',
    versions: [
      {
        code: codes.cyclopeanRuinsA,
        shroud: 3,
        cluesPerInvestigator: 1,
        needs: ['red', 'yellow'],
        clues: 2,
      },
      {
        code: codes.cyclopeanRuinsB,
        shroud: 1,
        cluesPerInvestigator: 2,
        needs: ['blue', 'green'],
        clues: 3,
      },
    ],
  },
  {
    name: 'Temple of the Union',
    key: 'black',
    flashback: 11,
    memory: DEVIL_REEF_MEMORIES.discoveryOfAMysticalRelic,
    storyAsset: codes.headdressOfYhanthlei,
    versions: [
      {
        code: codes.templeOfTheUnionA,
        shroud: 5,
        cluesPerInvestigator: 1,
        needs: ['red', 'green'],
        clues: 2,
      },
      {
        code: codes.templeOfTheUnionB,
        shroud: 3,
        cluesPerInvestigator: 2,
        needs: ['blue', 'yellow'],
        clues: 3,
      },
    ],
  },
];

/** One version of an Unfathomable Depths location as a card. */
function depthsLocation(depths: Depths, version: DepthsVersion): CardStats {
  return {
    ...build.location({
      code: version.code,
      name: depths.name,
      unrevealedName: UNFATHOMABLE_DEPTHS,
      traits: ['Cave', "Y'ha-nthlei"],
      shroud: version.shroud,
      cluesPerInvestigator: version.cluesPerInvestigator,
      abilities: [
        whenRevealed(...(depths.floods ? [changeFloodLevel(depths.floods)] : []), {
          type: 'MoveKey',
          key: depths.key,
          to: { kind: 'card', cardId: self() },
        }),
      ],
      actions: [
        claimTheKey(
          version.code,
          version.needs,
          version.clues,
          depths.key,
          depths.flashback,
          depths.memory,
          depths.storyAsset,
        ),
      ],
    }),
    // Reef of Mysteries: "Keys can only be claimed from Y'ha-nthlei locations using the [fast]
    // ability on those locations", so clearing one takes no key.
    keysOnlyByItsAbilities: true,
  };
}

/** "As an additional cost for you to move from one [[Ocean]] location to another while not in a vehicle, you must spend 2 actions." */
const oceanMoveCost: Modifier = {
  value: 'actionCost',
  of: 'eachInvestigator',
  actions: ['move'],
  between: { trait: ocean },
  by: 2,
};

/** The investigator who resolves the ability, while they are in a vehicle. */
const youInAVehicle: RelativeInvestigator = {
  ref: 'eachInvestigator',
  inVehicle: true,
  resolving: true,
};

/** The investigator who resolves the ability, while they are in no vehicle. */
const youInNoVehicle: RelativeInvestigator = {
  ref: 'eachInvestigator',
  inVehicle: false,
  resolving: true,
};

/** The investigators in the Fishing Vessel, the only vehicle of the scenario. */
const inTheVessel = eachInvestigator({ inVehicle: true });

/**
 * Agenda 1b: the agenda's reverse side is The Terror of Devil Reef, which "Spawn[s] – Fishing
 * Vessel's location".
 */
const theTerrorRises = (terror: (typeof codes)[keyof typeof codes]): Ability =>
  whenAdvanced(spawnEnemyAt(setAsideCopy(terror), locationOf(onlyCopy(codes.fishingVessel))));

/**
 * "Each resigning investigator places each of their [`key`] keys on the current act": one option
 * offered only while someone in the Fishing Vessel holds it, which applies without asking, and
 * none otherwise.
 */
const keyToTheAct = (key: 'purple' | 'white' | 'black'): AbilityEffect =>
  youMustEither(KEY_TO_THE_ACT_DECISION, 'decision.placeKey', [
    {
      id: key,
      label: `decision.placeKey.${key}`,
      when: {
        kind: 'valueOf',
        value: keysControlled(inTheVessel, { key, together: true }),
        min: 1,
      },
      effects: [
        { type: 'MoveKey', key, to: { kind: 'card', cardId: onlyCopy(codes.reefOfMysteries) } },
      ],
    },
  ]);

/** The choice behind `keyToTheAct`, which never asks: its one option applies on its own. */
const KEY_TO_THE_ACT_DECISION = decisionId('devilReef.keyToTheAct');

/**
 * Churning Waters' "[action] If you are in the Fishing Vessel: Resign. Each investigator in the
 * Fishing Vessel resigns. Remove Fishing Vessel from the game. Each resigning investigator places
 * each of their purple, black, or white keys on the current act." The keys go first, as resigning
 * would leave them at the location.
 */
const sailHome: CardAction = {
  designator: 'resign',
  condition: { kind: 'countOf', of: youInAVehicle, min: 1 },
  effects: [
    ...(['purple', 'white', 'black'] as const).map(keyToTheAct),
    { type: 'Resign', investigatorId: inTheVessel, immediately: true },
    move(onlyCopy(codes.fishingVessel), outOfGame),
  ],
};

/** An island of Devil Reef: printed values, its symbols and what its reveal puts beside it. */
function island(
  code: (typeof codes)[keyof typeof codes],
  name: string,
  shroud: number,
  symbol: LocationSymbol,
  connectsTo: readonly LocationSymbol[],
  revealed: readonly AbilityEffect[],
  actions?: readonly CardAction[],
): CardStats {
  return build.location({
    code,
    name,
    unrevealedName: DEVIL_REEF,
    traits: ['Ocean', 'Island'],
    shroud,
    cluesPerInvestigator: 0,
    symbol,
    unrevealedSymbol: 'circle',
    connectsTo: ['triangle', ...connectsTo],
    unrevealedConnectsTo: ['triangle'],
    abilities: [whenRevealed(...revealed)],
    ...(actions ? { actions } : {}),
  });
}

/** A Bootlegger's Hideaway: its random face-down key and its once-a-game action for `key`. */
function hideaway(
  code: (typeof codes)[keyof typeof codes],
  key: Key,
  effect: AbilityEffect,
): CardStats {
  return build.location({
    code,
    name: "Bootlegger's Hideaway",
    unrevealedName: TIDAL_TUNNEL,
    traits: ['Cave'],
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    abilities: [whenRevealed(placeRandomFaceDownKey())],
    actions: [
      { condition: youControl(key), limit: { per: 'game', group: true }, effects: [effect] },
    ],
  });
}

/** A story asset of the scenario, which a flashback hands over with its key. */
const storyAsset = (
  code: (typeof codes)[keyof typeof codes],
  name: string,
  traits: readonly string[],
  health?: number,
): CardStats => ({
  code,
  name,
  typeCode: 'asset',
  traits: traits.map(trait),
  ...(health === undefined ? {} : { health: { fixed: health, perInvestigator: 0 } }),
  encounterCode: DEVIL_REEF_SET,
  quantity: 1,
  ...picturesOf(code, 'front'),
});

/** The Terror of Devil Reef: both versions print the same values but for health and defeat. */
const theTerror = (code: (typeof codes)[keyof typeof codes]) =>
  build.enemy({
    code,
    name: 'The Terror of Devil Reef',
    unique: true,
    traits: ['Monster', 'Elite'],
    fight: 3,
    evade: 3,
    health: { fixed: 6, perInvestigator: 0 },
    damage: 2,
    horror: 2,
    keywords: [{ name: 'hunter' }, { name: 'massive' }, { name: 'retaliate' }],
  });

/** "Test [skill] (2). If you fail, [effect]. This test gets +1 difficulty if your location is flooded (+2 difficulty instead if it is fully flooded)." */
const floodedTest = (skill: 'willpower' | 'agility', onFail: AbilityEffect): AbilityEffect =>
  skillTest(skill, 2, {
    difficultyChanges: [plusDifficultyPer(yourFloodLevel())],
    onFail: [onFail],
  });

/** Dragged Under's "[action]: Test [combat] (3) or [agility] (3). If you succeed, discard Dragged Under." */
export const DRAGGED_UNDER_DECISION = decisionId('devilReef.draggedUnder');

/**
 * Devil Reef's own cards as printed, entered by hand from ArkhamDB. Islands connect through
 * their symbols; Tidal Tunnels and Unfathomable Depths connect by lying side by side
 * (`ScenarioDefinition.connectsAdjacent`). Rules are printed values, keywords and:
 * - each agenda's extra 2 actions to move between Ocean locations; agenda 1b spawning The Terror
 *   of Devil Reef at the Fishing Vessel's location (`theTerrorRises`); agenda 2b recording "the
 *   tide has grown stronger" and going to R1;
 * - act 1 advancing once the investigators control the purple, white and black keys, checked as
 *   one takes control of the story asset that comes with each, and going to R1;
 * - Churning Waters' resign for everyone in the Fishing Vessel (`sailHome`);
 * - each island's reveal putting Tidal Tunnels and Unfathomable Depths beside it in a fixed
 *   pattern (our reading: the guide lets the players pick the sides, and they can move a tile by
 *   hand), flooding it where it says so;
 * - Bootlegger's Hideaway's random face-down key and its once-a-game actions;
 * - the Unfathomable Depths' flooding, their key, and the [fast] claim with its flashback and
 *   story asset (`claimTheKey`);
 * - the Fishing Vessel as a vehicle that keeps its investigators dry and sails to a connecting
 *   Ocean location;
 * - The Terror of Devil Reef (both versions) kept out of Cave locations, v. I's health per
 *   investigator, v. II's averted defeat;
 * - Hunting Deep One's restrictions and its engagement effect; Shapes in the Water and Horrors
 *   from the Deep with their flood difficulty; Dragged Under in the threat area, out of the
 *   vehicle, with its test to discard it.
 * - the Unfathomable Depths' keys claimed only by their own ability (`keysOnlyByItsAbilities`).
 * By hand: "struggle for air" on each agenda, Salt Marshes' look at a revealed side, the story assets' abilities and
 * their keys travelling with them, Deep One Predator's keys and clues, Aquatic Ambush and Stowaway.
 */
export const devilReefOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.secretsOfTheSeaOne,
    name: 'Secrets of the Sea (v. I)',
    stage: 1,
    doom: 9,
    modifiers: [oceanMoveCost],
    abilities: [theTerrorRises(codes.theTerrorOne)],
  }),
  build.agenda({
    code: codes.secretsOfTheSeaTwo,
    name: 'Secrets of the Sea (v. II)',
    stage: 1,
    doom: 9,
    modifiers: [oceanMoveCost],
    abilities: [theTerrorRises(codes.theTerrorTwo)],
  }),
  build.agenda({
    code: codes.theDevilOfTheDepths,
    name: 'The Devil of the Depths',
    stage: 2,
    doom: 9,
    modifiers: [oceanMoveCost],
    abilities: [
      whenAdvanced(
        recordStory(INNSMOUTH_STORY.theTideHasGrownStronger, yes),
        endScenario(DEVIL_REEF_RESOLUTIONS.backToTheHarbour),
      ),
    ],
  }),
  build.act({
    code: codes.reefOfMysteries,
    name: 'Reef of Mysteries',
    stage: 1,
    abilities: [
      {
        window: { on: 'controlTaken' },
        condition: {
          kind: 'allOf',
          conditions: (['purple', 'white', 'black'] as const).map((key): AbilityCondition => ({
            kind: 'valueOf',
            value: keysControlled(eachInvestigator(), { key, together: true }),
            min: 1,
          })),
        },
        effects: [advanceAct()],
      },
      whenAdvanced(endScenario(DEVIL_REEF_RESOLUTIONS.backToTheHarbour)),
    ],
  }),
  build.location({
    code: codes.churningWaters,
    name: 'Churning Waters',
    traits: ['Ocean'],
    shroud: 6,
    cluesPerInvestigator: 0,
    symbol: 'triangle',
    connectsTo: ['circle', 'square', 'heart', 'star', 'diamond', 'plus'],
    actions: [sailHome],
  }),
  island(
    codes.lonelyIsle,
    'Lonely Isle',
    5,
    'square',
    ['plus', 'diamond'],
    [tunnelsBeside(self(), ['left', 'right'])],
  ),
  island(
    codes.hiddenCove,
    'Hidden Cove',
    3,
    'heart',
    ['diamond', 'star'],
    [
      tunnelsBeside(self(), ['below']),
      forEachCard(theOneOn('below'), depthsBeside(thatCard(), 'below')),
    ],
  ),
  island(
    codes.waveWornIsland,
    'Waveworn Island',
    4,
    'star',
    ['plus', 'heart'],
    [
      changeFloodLevel('increase'),
      depthsBeside(self(), 'below'),
      tunnelsBeside(self(), ['left', 'right']),
    ],
  ),
  island(
    codes.saltMarshes,
    'Salt Marshes',
    4,
    'diamond',
    ['heart', 'square'],
    [changeFloodLevel('increase'), tunnelsBeside(self(), ['below'])],
  ),
  island(
    codes.blackReef,
    'Black Reef',
    2,
    'plus',
    ['square', 'star'],
    [
      changeFloodLevel('increase'),
      tunnelsBeside(self(), ['left', 'below']),
      forEachCard(theOneOn('left'), depthsBeside(thatCard(), 'below')),
    ],
  ),
  hideaway(codes.bootleggersHideawayWhite, 'white', drawCards(3)),
  hideaway(codes.bootleggersHideawayBlack, 'black', gainResources(5)),
  ...UNFATHOMABLE_DEPTHS_LOCATIONS.flatMap((depths) =>
    depths.versions.map((version) => depthsLocation(depths, version)),
  ),
  {
    ...storyAsset(codes.fishingVessel, 'Fishing Vessel', ['Vehicle']),
    vehicle: { keepsDry: true },
    actions: [
      {
        effects: [
          move(self(), atLocation(aLocation({ connectedTo: thisLocation(), trait: ocean }))),
        ],
      },
    ],
  },
  storyAsset(codes.waveWornIdol, 'Waveworn Idol', ['Item', 'Relic']),
  storyAsset(codes.awakenedMantle, 'Awakened Mantle', ['Item', 'Relic', 'Clothing'], 2),
  storyAsset(codes.headdressOfYhanthlei, "Headdress of Y'ha-nthlei", ['Item', 'Relic'], 1),
  {
    ...theTerror(codes.theTerrorOne),
    health: { fixed: 6, perInvestigator: 3 },
    victory: 1,
    cannotEnter: { trait: trait('Cave') },
  },
  {
    ...theTerror(codes.theTerrorTwo),
    cannotEnter: { trait: trait('Cave') },
    defeatAverted: 'exhaustForTheRound',
  },
  build.enemy({
    code: codes.deepOnePredator,
    name: 'Deep One Predator',
    traits: ['Humanoid', 'Monster', 'Deep One'],
    quantity: 2,
    fight: 4,
    evade: 2,
    health: { fixed: 2, perInvestigator: 0 },
    damage: 0,
    horror: 1,
    keywords: [{ name: 'hunter' }],
  }),
  build.enemy({
    code: codes.huntingDeepOne,
    name: 'Hunting Deep One',
    traits: ['Humanoid', 'Monster', 'Deep One'],
    quantity: 2,
    fight: 3,
    evade: 3,
    health: { fixed: 3, perInvestigator: 0 },
    damage: 1,
    horror: 1,
    keywords: [{ name: 'hunter' }],
    restrictions: [
      { cannot: ['enter'], what: 'vehicles', of: 'threatArea' },
      { cannot: ['gain'], what: 'resources', of: 'threatArea' },
    ],
    abilities: [afterEngaging(loseResources(2, youInNoVehicle), leaveYourVehicle())],
  }),
  build.treachery({
    code: codes.shapesInTheWater,
    name: 'Shapes in the Water',
    traits: ['Terror'],
    quantity: 2,
    abilities: [whenRevealed(floodedTest('willpower', takeHorror(2)))],
  }),
  build.treachery({
    code: codes.aquaticAmbush,
    name: 'Aquatic Ambush',
    traits: ['Scheme'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false, nextToAgenda: true },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.horrorsFromTheDeep,
    name: 'Horrors from the Deep',
    traits: ['Terror'],
    quantity: 2,
    abilities: [whenRevealed(floodedTest('agility', takeDamage(2)))],
  }),
  build.treachery({
    code: codes.stowaway,
    name: 'Stowaway',
    traits: ['Scheme'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [{ damage: 1, horror: 1 }],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.draggedUnder,
    name: 'Dragged Under',
    traits: ['Scheme', 'Terror'],
    quantity: 3,
    abilities: [whenRevealed(putIntoThreatArea(), leaveYourVehicle())],
    restrictions: [{ cannot: ['enter'], what: 'vehicles', of: 'threatArea' }],
    actions: [
      {
        effects: [
          skillTestOfEither(DRAGGED_UNDER_DECISION, ['combat', 'agility'], 3, {
            onPass: [discardSelf()],
          }),
        ],
      },
    ],
  }),
];

/** Every card the scenario plays with: its own and the shared Innsmouth sets. */
export const devilReefCardDefs: readonly CardStats[] = [
  ...devilReefOwnCardDefs,
  ...innsmouthEncounterCardDefs,
];

/** Card data for Devil Reef; put it in the `EngineContext` to play it. */
export const devilReefCards: CardDb = cardDbFrom(devilReefCardDefs);

/** The encounter sets the guide gathers for Devil Reef. */
export const DEVIL_REEF_ENCOUNTER_SETS = [
  DEVIL_REEF_SET,
  INNSMOUTH_SETS.agentsOfHydra,
  INNSMOUTH_SETS.creaturesOfTheDeep,
  INNSMOUTH_SETS.floodedCaverns,
  INNSMOUTH_SETS.malfunction,
  INNSMOUTH_SETS.risingTide,
] as const;

/** The Tidal Tunnel deck's eight locations: the Flooded Caverns and both Bootlegger's Hideaways. */
export const DEVIL_REEF_TIDAL_TUNNELS = [
  INNSMOUTH_CODES.underwaterCavern,
  INNSMOUTH_CODES.underwaterCavern,
  INNSMOUTH_CODES.tidalPool,
  INNSMOUTH_CODES.tidalPool,
  INNSMOUTH_CODES.undergroundRiver,
  INNSMOUTH_CODES.undergroundRiver,
  codes.bootleggersHideawayWhite,
  codes.bootleggersHideawayBlack,
] as const;
