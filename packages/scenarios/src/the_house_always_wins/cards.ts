import {
  atLocation,
  eachEnemy,
  ifThereAre,
  loseResources,
  placeDoomOn,
  yourLocation,
  atStage,
  cardCode,
  cardDbFrom,
  encounterDiscard,
  encounterSetCode,
  endScenario,
  fixed,
  forEachCard,
  eachInZone,
  GRID_CELLS_PER_CARD,
  ifCondition,
  mapId,
  move,
  not,
  onlyCopy,
  putLocationIntoPlay,
  refillEncounterDeck,
  resignAction,
  resolutionId,
  scenarioId,
  setAsideCopy,
  spawnEnemyAt,
  thatCard,
  trait,
  whenAdvanced,
  whenRevealed,
  discardEncounterCardsUntil,
  type CardDb,
  type CardStats,
  type GridCell,
  type LogCondition,
} from '@arkham/engine';
import { picturesOf, prey, setBuilders } from '../card_builders';
import { EXTRACURRICULAR_ACTIVITY_ID } from '../extracurricular_activity/cards';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { DUNWICH_SETS, dunwichEncounterCardDefs } from '../the_dunwich_legacy/encounter_sets';
import { RETURN_TO_DUNWICH_IDS } from '../return_to_the_dunwich_legacy/ids';

/**
 * ArkhamDB encounter set codes of The House Always Wins, The Dunwich Legacy's Scenario I-B: its
 * own set and the sets its setup gathers (Bad Luck, Naomi's Crew, Rats from the Core Set), and the
 * two it sets aside (Hideous Abominations, Striking Fear from the Core Set).
 */
export const HOUSE_ALWAYS_WINS_SETS = {
  theHouseAlwaysWins: encounterSetCode('the_house_always_wins'),
  badLuck: DUNWICH_SETS.badLuck,
  naomisCrew: DUNWICH_SETS.naomisCrew,
  rats: GATHERING_SETS.rats,
  hideousAbominations: DUNWICH_SETS.hideousAbominations,
  strikingFear: GATHERING_SETS.strikingFear,
} as const;

/** ArkhamDB card codes of the scenario's own cards that its definition refers to by name. */
export const HOUSE_ALWAYS_WINS_CODES = {
  reference: cardCode('02062'),
  theCloverClub: cardCode('02063'),
  undergroundMuscle: cardCode('02064'),
  chaosInTheCloverClub: cardCode('02065'),
  beginnersLuck: cardCode('02066'),
  skinGame: cardCode('02067'),
  /** Act 3a when this is the campaign's first scenario: Dr. Morgan is found in the VIP Area. */
  allIn: cardCode('02068'),
  /** Act 3a once Extracurricular Activity was completed: Peter Clover is found in the bar. */
  fold: cardCode('02069'),
  laBellaLuna: cardCode('02070'),
  cloverClubLounge: cardCode('02071'),
  cloverClubBar: cardCode('02072'),
  cloverClubCardroom: cardCode('02073'),
  darkenedHall: cardCode('02074'),
  artGallery: cardCode('02075'),
  vipArea: cardCode('02076'),
  backAlley: cardCode('02077'),
  cloverClubPitBoss: cardCode('02078'),
  peterClover: cardCode('02079'),
  drFrancisMorgan: cardCode('02080'),
  somethingInTheDrinks: cardCode('02081'),
  arousingSuspicions: cardCode('02082'),
} as const;

/** The Core Set's Striking Fear treacheries, which agenda 2's reverse side shuffles in. */
export const STRIKING_FEAR_CODES = {
  rottingRemains: cardCode('01163'),
  frozenInFear: cardCode('01164'),
  dissonantVoices: cardCode('01165'),
} as const;

/**
 * The House Always Wins' resolutions as the campaign guide numbers them: R1 the investigators
 * left without Dr. Morgan or Peter Clover, R2 with Dr. Morgan (act 3, All In), R3 with Peter
 * Clover (act 3, Fold), R4 agenda 3 advanced (the building collapses).
 */
export const HOUSE_ALWAYS_WINS_RESOLUTIONS = {
  leftEmptyHanded: resolutionId('R1'),
  rescuedMorgan: resolutionId('R2'),
  leftWithPeter: resolutionId('R3'),
  buildingCollapsed: resolutionId('R4'),
} as const;

/** The scenario's id, which Extracurricular Activity asks about ("if the players have completed"). */
export const HOUSE_ALWAYS_WINS_ID = scenarioId('the-house-always-wins');

/**
 * "If the players have completed Extracurricular Activity" (`played`), or its Return to version:
 * a campaign plays one of them.
 */
export const completedExtracurricularActivity = {
  kind: 'anyOf',
  conditions: [
    { kind: 'played', scenario: EXTRACURRICULAR_ACTIVITY_ID },
    { kind: 'played', scenario: RETURN_TO_DUNWICH_IDS.extracurricularActivity },
  ],
} as const satisfies LogCondition;

/** The Clover Club and La Bella Luna in front of it, which the back rooms join as they come into play. */
export const CLOVER_CLUB = mapId('clover_club');

const oneCard = GRID_CELLS_PER_CARD;

/**
 * Where each location stands: the guide's layout (La Bella Luna, the Lounge and the Bar in a row,
 * the Cardroom above between the Lounge and the Bar), the Darkened Hall right of the Cardroom,
 * which connects to it, and the three Back Hall Doorways in a column right of the Darkened Hall.
 */
export const CLOVER_CLUB_CELLS = {
  artGallery: { column: Math.round(3.5 * oneCard), row: 0 },
  cloverClubCardroom: { column: Math.round(1.5 * oneCard), row: oneCard },
  darkenedHall: { column: Math.round(2.5 * oneCard), row: oneCard },
  vipArea: { column: Math.round(3.5 * oneCard), row: oneCard },
  laBellaLuna: { column: 0, row: 2 * oneCard },
  cloverClubLounge: { column: oneCard, row: 2 * oneCard },
  cloverClubBar: { column: 2 * oneCard, row: 2 * oneCard },
  backAlley: { column: Math.round(3.5 * oneCard), row: 2 * oneCard },
} as const satisfies Readonly<Record<string, GridCell>>;

const sets = HOUSE_ALWAYS_WINS_SETS;
const codes = HOUSE_ALWAYS_WINS_CODES;
const resolutions = HOUSE_ALWAYS_WINS_RESOLUTIONS;
const build = setBuilders(sets.theHouseAlwaysWins);
const cloverClub = ['Clover Club'];
const criminalEnemy = { typeCode: 'enemy', trait: trait('Criminal') } as const;
/** "Each [[Criminal]] enemy at your location" (Arousing Suspicions). */
const criminalsAtYourLocation = eachEnemy({ at: yourLocation(), trait: trait('Criminal') });
/** Those of them doom can be placed on: an enemy in Handcuffs can't take any. */
const criminalsTakingDoom = eachEnemy({
  at: yourLocation(),
  trait: trait('Criminal'),
  takesDoom: true,
});

/** A Back Hall Doorway, the unrevealed side of the three back rooms, which connect to the Darkened Hall. */
const backHallDoorway = {
  unrevealedName: 'Back Hall Doorway',
  traits: cloverClub,
  unrevealedSymbol: 't',
  connectsTo: ['diamond'],
} as const;

/**
 * The scenario's own cards as printed, entered by hand from ArkhamDB, the connection symbols read
 * from the card pictures. Rules are printed values, keywords, agenda 1's Aloof for each Criminal
 * enemy, the two Resigns, the Darkened Hall putting the back rooms into play, act 1 spent as soon
 * as its clues are held and putting the Darkened Hall into play (and at agenda 1 spawning the first
 * Criminal enemy discarded from the encounter deck there), act 2's clues spent in the VIP Area and
 * its reverse side putting Dr. Morgan or Peter Clover into play, agenda 3 ending the game with
 * Resolution 4, and the VIP Area's ban on drawing cards and gaining resources in the upkeep phase
 * there (the upkeep skips both for an investigator there). By hand, from the cards' details:
 * - agenda 1's advance when an investigator damages a Criminal enemy; its
 *   reverse side's shuffle and, once Extracurricular Activity was played, its advance "directly to
 *   agenda 2b" (the players advance agenda 2 from its details);
 * - agenda 2's reverse side: a random Hideous Abominations enemy spawned in the Lounge, the rest
 *   of that set, Striking Fear and the encounter discard shuffled into the encounter deck, the
 *   investigators and unengaged enemies at La Bella Luna moved to the Lounge and La Bella Luna
 *   removed from the game;
 * - agenda 3's discard of Criminal enemies with an Abomination enemy;
 * - act 1's cheat ("remember that you have cheated"), the Lounge's, the Bar's and the Cardroom's
 *   act 1 actions ("had a drink") and the Art Gallery's resource loss;
 * - act 2's reverse side, once Extracurricular Activity was played: the Abomination enemy
 *   searched for and spawned in the bar;
 * - act 3's Parley on Dr. Morgan or Peter Clover and their control; its objective, as the game
 *   ends once every undefeated investigator has resigned (the resolutions read which one follows);
 * - the Pit Boss's forced ability, Peter Clover's and Dr. Morgan's texts, and every treachery but
 *   Arousing Suspicions (its doom on each Criminal enemy at your location, else 2 resources lost,
 *   also when Handcuffs keep the doom off).
 */
const theHouseAlwaysWinsOwnCardDefs: readonly CardStats[] = [
  {
    ...build.agenda({ code: codes.theCloverClub, name: 'The Clover Club', stage: 1, doom: 4 }),
    keywordGrants: [{ gains: 'aloof', of: 'eachEnemy', traits: [trait('Criminal')] }],
  },
  build.agenda({ code: codes.undergroundMuscle, name: 'Underground Muscle', stage: 2, doom: 3 }),
  build.agenda({
    code: codes.chaosInTheCloverClub,
    name: 'Chaos in the Clover Club',
    stage: 3,
    doom: 7,
    abilities: [whenAdvanced(endScenario(resolutions.buildingCollapsed))],
  }),
  build.act({
    code: codes.beginnersLuck,
    name: "Beginner's Luck",
    stage: 1,
    cluesPerInvestigator: 4,
    atOnce: true,
    abilities: [
      whenAdvanced(
        ...putLocationIntoPlay(codes.darkenedHall, CLOVER_CLUB, {
          at: CLOVER_CLUB_CELLS.darkenedHall,
        }),
      ),
      // "If it is Agenda 1, discard cards from the top of the encounter deck until a Criminal
      // enemy is discarded, and spawn that enemy in the Darkened Hall."
      ifCondition(
        atStage('agenda', [1]),
        whenAdvanced(
          discardEncounterCardsUntil(criminalEnemy),
          forEachCard(
            eachInZone(encounterDiscard, { ...criminalEnemy, first: fixed(1) }),
            spawnEnemyAt(thatCard(), onlyCopy(codes.darkenedHall)),
          ),
          refillEncounterDeck(),
        ),
      ),
    ],
  }),
  build.act({
    code: codes.skinGame,
    name: 'Skin Game',
    stage: 2,
    cluesPerInvestigator: 2,
    spentAt: codes.vipArea,
    // The act deck already holds the act 3a its reverse side advances to (setup).
    abilities: [
      ifCondition(
        not(completedExtracurricularActivity),
        whenAdvanced(
          move(setAsideCopy(codes.drFrancisMorgan), atLocation(onlyCopy(codes.vipArea))),
        ),
      ),
      ifCondition(
        completedExtracurricularActivity,
        whenAdvanced(
          move(setAsideCopy(codes.peterClover), atLocation(onlyCopy(codes.cloverClubBar))),
        ),
      ),
    ],
  }),
  build.act({ code: codes.allIn, name: 'All In', stage: 3 }),
  build.act({ code: codes.fold, name: 'Fold', stage: 3 }),
  build.location({
    code: codes.laBellaLuna,
    name: 'La Bella Luna',
    traits: ['Arkham'],
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'moon',
    connectsTo: ['circle'],
    actions: [resignAction()],
  }),
  build.location({
    code: codes.cloverClubLounge,
    name: 'Clover Club Lounge',
    traits: cloverClub,
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'circle',
    connectsTo: ['moon', 'square', 'triangle'],
  }),
  build.location({
    code: codes.cloverClubBar,
    name: 'Clover Club Bar',
    traits: cloverClub,
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'square',
    connectsTo: ['triangle', 'circle'],
  }),
  build.location({
    code: codes.cloverClubCardroom,
    name: 'Clover Club Cardroom',
    traits: cloverClub,
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'triangle',
    connectsTo: ['circle', 'square', 'diamond'],
  }),
  build.location({
    code: codes.darkenedHall,
    name: 'Darkened Hall',
    traits: cloverClub,
    shroud: 4,
    cluesPerInvestigator: 0,
    symbol: 'diamond',
    connectsTo: ['triangle', 't', 'hourglass', 'plus', 'tilde'],
    unrevealedConnectsTo: ['triangle'],
    abilities: [
      whenRevealed(
        ...putLocationIntoPlay(codes.artGallery, CLOVER_CLUB, { at: CLOVER_CLUB_CELLS.artGallery }),
        ...putLocationIntoPlay(codes.vipArea, CLOVER_CLUB, { at: CLOVER_CLUB_CELLS.vipArea }),
        ...putLocationIntoPlay(codes.backAlley, CLOVER_CLUB, { at: CLOVER_CLUB_CELLS.backAlley }),
      ),
    ],
  }),
  build.location({
    ...backHallDoorway,
    code: codes.artGallery,
    name: 'Art Gallery',
    shroud: 2,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'hourglass',
  }),
  build.location({
    ...backHallDoorway,
    code: codes.vipArea,
    name: 'VIP Area',
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'plus',
    // "While you are in the VIP Area, you cannot draw cards or gain resources during the upkeep phase."
    restrictions: [
      {
        cannot: ['draw'],
        what: 'cards',
        of: 'investigatorsHere',
        while: { kind: 'phase', phase: 'upkeep' },
      },
      {
        cannot: ['gain'],
        what: 'resources',
        of: 'investigatorsHere',
        while: { kind: 'phase', phase: 'upkeep' },
      },
    ],
  }),
  build.location({
    ...backHallDoorway,
    code: codes.backAlley,
    name: 'Back Alley',
    shroud: 1,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'tilde',
    actions: [resignAction()],
  }),
  build.enemy({
    code: codes.cloverClubPitBoss,
    name: 'Clover Club Pit Boss',
    traits: ['Humanoid', 'Criminal', 'Elite'],
    fight: 3,
    evade: 3,
    health: fixed(4),
    damage: 2,
    horror: 0,
    victory: 1,
    keywords: [prey('Highest [intellect]'), { name: 'hunter' }],
  }),
  {
    code: codes.peterClover,
    name: 'Peter Clover',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Humanoid'), trait('Criminal')],
    // His printed sanity (2) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(3),
    encounterCode: sets.theHouseAlwaysWins,
    quantity: 1,
    ...picturesOf(codes.peterClover, 'front'),
  },
  {
    code: codes.drFrancisMorgan,
    name: 'Dr. Francis Morgan',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Miskatonic')],
    // His printed sanity (1) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(4),
    encounterCode: sets.theHouseAlwaysWins,
    quantity: 1,
    ...picturesOf(codes.drFrancisMorgan, 'front'),
  },
  build.treachery({
    code: codes.somethingInTheDrinks,
    name: 'Something in the Drinks',
    traits: ['Poison', 'Illicit'],
    quantity: 2,
    keywords: [{ name: 'surge' }],
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.arousingSuspicions,
    name: 'Arousing Suspicions',
    traits: [],
    quantity: 2,
    abilities: [
      whenRevealed(placeDoomOn(criminalsAtYourLocation, 1)),
      // "If no doom was placed by this effect": conditions are read as the card is revealed, before
      // its doom, so no Criminal enemy there that can take doom means none was placed.
      ifThereAre(criminalsTakingDoom, { max: 0 }, whenRevealed(loseResources(2))),
    ],
  }),
];

/**
 * Every card the scenario plays with: its own, the shared Dunwich sets, and Rats and Striking Fear
 * as the Core Set's scenarios play them.
 */
export const theHouseAlwaysWinsCardDefs: readonly CardStats[] = [
  ...theHouseAlwaysWinsOwnCardDefs,
  ...dunwichEncounterCardDefs,
  ...theGatheringCardDefs.filter(
    (card) => card.encounterCode === sets.rats || card.encounterCode === sets.strikingFear,
  ),
];

/** Card data for The House Always Wins; put it in the `EngineContext` to play it. */
export const theHouseAlwaysWinsCards: CardDb = cardDbFrom(theHouseAlwaysWinsCardDefs);
