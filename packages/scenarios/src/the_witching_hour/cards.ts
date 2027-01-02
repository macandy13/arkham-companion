import {
  advanceAct,
  afterTheLastClueIsDiscovered,
  atEndOfRound,
  cardCode,
  cardDbFrom,
  eachEnemy,
  forEachCard,
  mapId,
  moveEnemyTowards,
  onlyCopy,
  placeDoomOnSelf,
  putLocationIntoPlay,
  setAsideCopy,
  spawnEnemyAt,
  thatCard,
  trait,
  whenEnemyDefeated,
  whenPhaseBegins,
  decisionId,
  defeatEachInvestigator,
  encounterSetCode,
  fixed,
  perInvestigator,
  resolutionId,
  type CardDb,
  type CardRestriction,
  whenAdvanced,
  type CardStats,
  type EncounterSetCode,
} from '@arkham/engine';
import { prey, setBuilders } from '../card_builders';
import {
  DEVOURER_BELOW_CODES,
  DEVOURER_BELOW_SETS,
  theDevourerBelowCardDefs,
} from '../the_devourer_below/cards';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';

/**
 * ArkhamDB encounter set codes of The Witching Hour, The Circle Undone's first scenario: its own
 * set, the sets its encounter deck is built of, the Core Set's Devourer Below set its six Arkham
 * Woods come from (`tentacles`, only those locations) and the two Agents sets it sets aside.
 */
export const WITCHING_HOUR_SETS = {
  theWitchingHour: encounterSetCode('the_witching_hour'),
  anettesCoven: encounterSetCode('anettes_coven'),
  cityOfSins: encounterSetCode('city_of_sins'),
  witchcraft: encounterSetCode('witchcraft'),
  ancientEvils: GATHERING_SETS.ancientEvils,
  strikingFear: GATHERING_SETS.strikingFear,
  theDevourerBelow: DEVOURER_BELOW_SETS.theDevourerBelow,
  agentsOfAzathoth: encounterSetCode('agents_of_azathoth'),
  agentsOfShubNiggurath: DEVOURER_BELOW_SETS.agentsOfShubNiggurath,
} as const;

/** ArkhamDB card codes of the cards The Witching Hour's definition refers to by name. */
export const WITCHING_HOUR_CODES = {
  reference: cardCode('05050'),
  temperance: cardCode('05051'),
  theNightHowls: cardCode('05052'),
  lostInTheWoods: cardCode('05053'),
  witchHauntings: cardCode('05054'),
  pathsIntoTwilight: cardCode('05055'),
  aCircleUnbroken: cardCode('05056'),
  anetteMason: cardCode('05057'),
  abandonedMine: cardCode('05058'),
  cairnStones: cardCode('05059'),
  theLonelyTree: cardCode('05060'),
  childsTreeHouse: cardCode('05061'),
  taintedWell: cardCode('05062'),
  hermitsHouse: cardCode('05063'),
  overgrownBarn: cardCode('05064'),
  /** The reverse of act 3, Paths into Twilight, which ArkhamDB only links to. */
  witchesCircle: cardCode('05055b'),
  piperOfAzathoth: cardCode('05088'),
  daemonicPiping: cardCode('05089'),
} as const;

/** The seven Witch-Haunted Woods, of which setup deals five in front of the investigators. */
export const WITCH_HAUNTED_WOODS = [
  WITCHING_HOUR_CODES.abandonedMine,
  WITCHING_HOUR_CODES.cairnStones,
  WITCHING_HOUR_CODES.theLonelyTree,
  WITCHING_HOUR_CODES.childsTreeHouse,
  WITCHING_HOUR_CODES.taintedWell,
  WITCHING_HOUR_CODES.hermitsHouse,
  WITCHING_HOUR_CODES.overgrownBarn,
] as const;

/** The six Core Set Arkham Woods, set aside for act 1's back to put in front of the investigators. */
export const ARKHAM_WOODS = [
  DEVOURER_BELOW_CODES.arkhamWoodsUnhallowedGround,
  DEVOURER_BELOW_CODES.arkhamWoodsTwistingPaths,
  DEVOURER_BELOW_CODES.arkhamWoodsOldHouse,
  DEVOURER_BELOW_CODES.arkhamWoodsCliffside,
  DEVOURER_BELOW_CODES.arkhamWoodsTangledThicket,
  DEVOURER_BELOW_CODES.arkhamWoodsQuietGlade,
] as const;

/**
 * The Witching Hour's resolutions as the campaign guide numbers them: R1 Anette Mason is
 * defeated, R2 the clues on the Witches' Circle are all discovered (act 4's two objectives). R3
 * and R4 follow "no resolution", by the act the game ended on (`witchingHourResolutions`).
 */
export const WITCHING_HOUR_RESOLUTIONS = {
  anetteDefeated: resolutionId('R1'),
  circleBroken: resolutionId('R2'),
} as const;

/** Id of Lost in the Woods' question as the round ends: spend the clues as a group to advance? */
export const LOST_IN_THE_WOODS_DECISION = decisionId('theWitchingHour.lostInTheWoods');

/**
 * The woods south of Arkham, the scenario's only map. It starts empty: setup deals the
 * Witch-Haunted Woods in front of the investigators (`dealInFront`), which the screen draws in
 * each one's lane, and the Witches' Circle comes into play in the middle, in front of no one.
 */
export const WITCHING_HOUR_WOODS = mapId('witching_hour_woods');

const sets = WITCHING_HOUR_SETS;
const codes = WITCHING_HOUR_CODES;
const build = setBuilders(sets.theWitchingHour);
const woods = ['Woods'];
const witch = ['Humanoid', 'Witch'];

/** "Locations in front of you are connected to one another", printed on all four acts. */
const connectsInFront = { connections: { link: 'inFront' } } as const;

/** "You cannot enter locations in front of other investigators", printed on acts 1 and 2. */
const cannotEnterOthers: readonly CardRestriction[] = [
  { cannot: 'moveInto', of: 'inFrontOfOthers' },
];

/**
 * A Witch-Haunted Woods: tilde, connected to the other Woods and the Witches' Circle, of The
 * Witching Hour's set unless `set` names another (Return to The Witching Hour's two new ones).
 */
export const witchHauntedWoods = (
  code: string,
  shroud: number,
  cluesPerInvestigator: number,
  set: EncounterSetCode = sets.theWitchingHour,
): CardStats =>
  build.location({
    code,
    set,
    name: 'Witch-Haunted Woods',
    traits: woods,
    shroud,
    cluesPerInvestigator,
    victory: 1,
    symbol: 'tilde',
    connectsTo: ['tilde', 'plus'],
  });

/** Act 3, Paths into Twilight, whose clues the investigators spend at any time. */
export const pathsIntoTwilight: CardStats = {
  ...build.act({
    code: codes.pathsIntoTwilight,
    reverseCard: codes.witchesCircle,
    name: 'Paths into Twilight',
    stage: 3,
    cluesPerInvestigator: 3,
    // Its back is the Witches' Circle: "Revelation – Put the Witches' Circle into play in the
    // center of the play area, in front of none of the investigators. The lead investigator spawns
    // the set-aside Anette Mason at the Witches' Circle." Its printed symbols connect it to each
    // Witch-Haunted Woods.
    abilities: [
      whenAdvanced(
        ...putLocationIntoPlay(codes.witchesCircle, WITCHING_HOUR_WOODS, { withClues: true }),
        spawnEnemyAt(setAsideCopy(codes.anetteMason), onlyCopy(codes.witchesCircle)),
      ),
    ],
  }),
  ...connectsInFront,
};

/**
 * The Witching Hour's cards as printed, entered by hand from ArkhamDB. Rules: printed values,
 * keywords, the agendas' doom, act 1's clues spent as the round ends and act 3's at any time, the
 * acts' "in front of you" connections and act 1's and 2's "cannot enter" (`connectsInFront`,
 * `inFrontOfOthers`), act 3's back (the Witches' Circle comes into play with Anette Mason), act
 * 4's two objectives with their resolutions, the Witches' Circle's pull on the witches and The
 * Night Howls' doom for each witch there. Every treachery is marked `byHand`; act 1's and 2's
 * backs, act 2's single-investigator spend, agenda 1's back, the Woods' abilities and Anette
 * Mason's are played from the cards' details. The seven Woods share their name, so
 * `WITCHING_HOUR_CODES` keys them by the subtitle each prints.
 */
export const witchingHourCardDefs: readonly CardStats[] = [
  build.agenda({ code: codes.temperance, name: 'TEMPERANCE • XIV', stage: 1, doom: 8 }),
  build.agenda({
    code: codes.theNightHowls,
    name: 'The Night Howls',
    stage: 2,
    doom: 12,
    // "Each surviving investigator is defeated", so the game ends without a resolution and the
    // act in play picks R3 or R4. The random Omen or Curse weakness (or 1 mental trauma for an
    // investigator without one) is added at the table.
    abilities: [
      // "Forced – At the end of the round: Place 1 doom on this agenda for each Witch enemy at the
      // Witches' Circle."
      atEndOfRound(
        forEachCard(
          eachEnemy({ trait: trait('Witch'), at: onlyCopy(codes.witchesCircle) }),
          placeDoomOnSelf(1),
        ),
      ),
      whenAdvanced(defeatEachInvestigator()),
    ],
  }),
  {
    ...build.act({
      code: codes.lostInTheWoods,
      name: 'Lost in the Woods',
      stage: 1,
      // "At the end of the round, investigators may spend the requisite number of clues, as a group."
      advance: {
        kind: 'spendCluesAtRoundEnd',
        decision: LOST_IN_THE_WOODS_DECISION,
        clues: perInvestigator(2),
      },
    }),
    ...connectsInFront,
    restrictions: cannotEnterOthers,
  },
  // "If a single investigator spends the requisite number of clues": the players advance it by hand.
  {
    ...build.act({ code: codes.witchHauntings, name: 'Witch Hauntings', stage: 2 }),
    ...connectsInFront,
    restrictions: cannotEnterOthers,
  },
  pathsIntoTwilight,
  {
    ...build.act({
      code: codes.aCircleUnbroken,
      name: 'A Circle Unbroken',
      stage: 4,
      // "Objective – If Anette Mason is defeated, advance. Objective – If there are no clues on
      // the Witches' Circle, advance." Its back names the resolution by the objective met: R1 for
      // Anette Mason, R2 for the circle's clues, all discovered.
      abilities: [
        whenEnemyDefeated(codes.anetteMason, {
          ...advanceAct(),
          resolution: WITCHING_HOUR_RESOLUTIONS.anetteDefeated,
        }),
        afterTheLastClueIsDiscovered(
          { code: codes.witchesCircle },
          { ...advanceAct(), resolution: WITCHING_HOUR_RESOLUTIONS.circleBroken },
        ),
      ],
    }),
    ...connectsInFront,
  },
  build.enemy({
    code: codes.anetteMason,
    name: 'Anette Mason',
    traits: [...witch, 'Elite'],
    unique: true,
    fight: 4,
    evade: 4,
    health: perInvestigator(4),
    damage: 1,
    horror: 1,
    victory: 2,
    keywords: [{ name: 'retaliate' }],
  }),
  witchHauntedWoods(codes.abandonedMine, 2, 1),
  witchHauntedWoods(codes.cairnStones, 3, 2),
  witchHauntedWoods(codes.theLonelyTree, 2, 1),
  witchHauntedWoods(codes.childsTreeHouse, 1, 2),
  witchHauntedWoods(codes.taintedWell, 3, 1),
  witchHauntedWoods(codes.hermitsHouse, 4, 2),
  witchHauntedWoods(codes.overgrownBarn, 3, 1),
  build.location({
    code: codes.witchesCircle,
    name: "Witches' Circle",
    traits: [...woods, 'Circle'],
    shroud: 3,
    cluesPerInvestigator: 3,
    victory: 2,
    symbol: 'plus',
    connectsTo: ['tilde'],
    abilities: [
      // "Forced – After the enemy phase begins: Move each ready, unengaged Witch enemy once toward
      // the Witches' Circle."
      whenPhaseBegins(
        'enemy',
        forEachCard(
          eachEnemy({ trait: trait('Witch'), ready: true, unengaged: true }),
          moveEnemyTowards(thatCard(), onlyCopy(codes.witchesCircle), { forced: true }),
        ),
      ),
    ],
  }),
  build.enemy({
    code: codes.piperOfAzathoth,
    name: 'Piper of Azathoth',
    set: sets.agentsOfAzathoth,
    traits: ['Monster', 'Elite'],
    fight: 5,
    evade: 2,
    health: fixed(7),
    damage: 0,
    horror: 2,
    victory: 2,
    keywords: [
      prey('Least remaining sanity'),
      { name: 'alert' },
      { name: 'hunter' },
      { name: 'retaliate' },
    ],
  }),
  build.treachery({
    code: codes.daemonicPiping,
    name: 'Daemonic Piping',
    set: sets.agentsOfAzathoth,
    traits: ['Power', 'Terror'],
    quantity: 3,
    keywords: [{ name: 'surge' }],
    byHand: true,
    usualPlaces: { threatArea: false, location: false, nextToAgenda: true },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.enemy({
    code: '05090',
    name: 'Coven Initiate',
    set: sets.anettesCoven,
    traits: witch,
    fight: 2,
    evade: 2,
    health: fixed(2),
    damage: 0,
    horror: 1,
    quantity: 3,
  }),
  build.enemy({
    code: '05091',
    name: 'Priestess of the Coven',
    set: sets.anettesCoven,
    traits: witch,
    fight: 2,
    evade: 2,
    health: fixed(3),
    damage: 2,
    horror: 0,
    keywords: [{ name: 'retaliate' }],
  }),
  build.treachery({
    code: '05092',
    name: 'Diabolic Voices',
    set: sets.witchcraft,
    traits: ['Curse'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 3 }],
    revelationWounds: [
      { damage: 0, horror: 1 },
      { damage: 1, horror: 0 },
    ],
    revelationDoom: [],
  }),
  build.treachery({
    code: '05093',
    name: 'Wracked',
    set: sets.witchcraft,
    traits: ['Hex'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '05094',
    name: 'Bedeviled',
    set: sets.witchcraft,
    traits: ['Hex'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '05098',
    name: 'Evil Past',
    set: sets.cityOfSins,
    traits: ['Curse'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '05099',
    name: 'Centuries of Secrets',
    set: sets.cityOfSins,
    traits: ['Curse'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 5 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
];

/**
 * The Core Set cards The Witching Hour plays with, as The Gathering and The Devourer Below play
 * them: Ancient Evils, Striking Fear, the six Arkham Woods and the Agents of Shub-Niggurath.
 */
const coreSetCardDefs: readonly CardStats[] = [
  ...theGatheringCardDefs.filter(
    (card) => card.encounterCode === sets.ancientEvils || card.encounterCode === sets.strikingFear,
  ),
  ...theDevourerBelowCardDefs.filter(
    (card) =>
      (ARKHAM_WOODS as readonly string[]).includes(card.code) ||
      card.encounterCode === sets.agentsOfShubNiggurath,
  ),
];

/** Card data for The Witching Hour; put it in the `EngineContext` to play it. */
export const witchingHourCards: CardDb = cardDbFrom([...witchingHourCardDefs, ...coreSetCardDefs]);
