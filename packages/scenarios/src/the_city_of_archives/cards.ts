import {
  noCluesHere,
  afterEntering,
  atEndOfRound,
  cardCode,
  cardDbFrom,
  cardImagePath,
  decisionId,
  defeatEachInvestigator,
  discardSelf,
  encounterSetCode,
  endScenario,
  fixed,
  forEachPoint,
  gainSurge,
  ifValue,
  investigatorCardStats,
  investigatorCode,
  mapId,
  perInvestigator,
  placeCluesOn,
  placeCluesOnSelfUpTo,
  plusDifficultyPer,
  putIntoThreatArea,
  putLocationIntoPlay,
  rememberedOf,
  rememberThat,
  resolutionId,
  self,
  searchTopForAssets,
  shuffleEncounterDiscard,
  skillTest,
  skillTestOfEither,
  takeHorror,
  tokensOn,
  trait,
  whenAdvanced,
  whenRevealed,
  GRID_CELLS_PER_CARD,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type KeywordGrant,
  type CardCode,
  type CardDb,
  type CardStats,
  type GridCell,
  type InvestigatorCard,
  atLocation,
  eachInPlay,
  eachInZone,
  forEachCard,
  move,
  onChosen,
  placeYourClues,
  playAreaOf,
  randomCard,
  setAside,
  setAsideCopy,
  thatCard,
  you,
  moveTo,
  locationWith,
  advanceAct,
  askedOnce,
  objective,
  leadDecides,
  removeTopOfDeckFromGame,
  youMustEither,
  discardHandDownTo,
  drawCards,
  eachEnemy,
  eachInvestigator,
  ifThereAre,
  reaction,
  whenTurnBegins,
  whenPhaseBegins,
  whenAttacking,
  discardAtRandom,
  discardAndRedraw,
  parleyAction,
  thereAre,
  evadeAutomatically,
  enemyAttacks,
  forItsController,
  thisLocation,
  yourLocation,
  youCarry,
} from '@arkham/engine';
import { picturesOf, setBuilders, spawn } from '../card_builders';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import { DEVOURER_BELOW_SETS, theDevourerBelowCardDefs } from '../the_devourer_below/cards';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCardDefs } from '../the_midnight_masks/cards';

/**
 * ArkhamDB encounter set codes of The City of Archives, The Forgotten Age's sixth scenario: its
 * own set and the Core Set's sets its setup gathers.
 */
export const CITY_OF_ARCHIVES_SETS = {
  theCityOfArchives: encounterSetCode('the_city_of_archives'),
  agentsOfYogSothoth: DEVOURER_BELOW_SETS.agentsOfYogSothoth,
  lockedDoors: MIDNIGHT_MASKS_SETS.lockedDoors,
  chillingCold: GATHERING_SETS.chillingCold,
  strikingFear: GATHERING_SETS.strikingFear,
} as const;

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const CITY_OF_ARCHIVES_CODES = {
  reference: cardCode('04237'),
  cityOfTheGreatRace: cardCode('04238'),
  lostMemories: cardCode('04239'),
  humanityFading: cardCode('04240'),
  exploringPnakotus: cardCode('04241'),
  restrictedAccess: cardCode('04242'),
  repossession: cardCode('04243'),
  bodyOfAYithian: cardCode('04244'),
  arrivalChamber: cardCode('04245'),
  restrainingChamber: cardCode('04246'),
  ichorFilledChamber: cardCode('04247'),
  northernCorridors: cardCode('04248'),
  easternCorridors: cardCode('04249'),
  westernCorridors: cardCode('04250'),
  greatLibrary: cardCode('04251'),
  yithianOrrery: cardCode('04252'),
  laboratoryOfTheGreatRace: cardCode('04253'),
  deconstructionRoom: cardCode('04254'),
  towersOfPnakotus: cardCode('04255'),
  theCustodian: cardCode('04256'),
  keeperOfTheGreatLibrary: cardCode('04257'),
  scientistOfYith: cardCode('04258'),
  cruelInterrogations: cardCode('04261'),
  lostHumanity: cardCode('04262'),
  yithianPresence: cardCode('04260'),
  outOfBodyExperience: cardCode('04264'),
  captiveMind: cardCode('04263'),
  scholarFromYith: cardCode('04259'),
  yithianObserver: cardCode('01177'),
} as const;

/** The City of Archives' resolution: R1 back in the investigators' own bodies (act 3). */
export const CITY_OF_ARCHIVES_RESOLUTIONS = {
  backToTheFuture: resolutionId('R1'),
} as const;

/** Pnakotus, the Yithians' city, on one map. */
export const PNAKOTUS = mapId('pnakotus');

/**
 * The i18n keys of the tasks act 2 lists, each remembered at the table once an investigator has
 * done it ("remember that you have 'found the process'", `rememberThat`): a reminder on the table
 * until the scenario ends.
 */
export const CITY_OF_ARCHIVES_TASKS = {
  foundTheProcess: 'scenario.theCityOfArchives.tasks.foundTheProcess',
  dissectedAnOrgan: 'scenario.theCityOfArchives.tasks.dissectedAnOrgan',
  interviewedASubject: 'scenario.theCityOfArchives.tasks.interviewedASubject',
  realizedWhatYearItIs: 'scenario.theCityOfArchives.tasks.realizedWhatYearItIs',
  activatedTheDevice: 'scenario.theCityOfArchives.tasks.activatedTheDevice',
} as const;

/** The Interview Room's choice of the skill its Parley tests. */
export const INTERVIEW_DECISION = decisionId('theCityOfArchives.interview');

/** Lost Humanity's question to its drawer: fewer than 10 cards left? */
export const LOST_HUMANITY_DECISION = decisionId('theCityOfArchives.lostHumanity');

/** Act 3's question to whoever drew 2 cards with it: more cards in hand than their hand size? */
export const REPOSSESSION_DECISION = decisionId('theCityOfArchives.repossession');

/** Act 3's objective, asked of the lead: does each surviving investigator hold 10 or more cards? */
export const HANDS_OF_TEN_DECISION = decisionId('theCityOfArchives.handsOfTen');

const tasks = CITY_OF_ARCHIVES_TASKS;

/**
 * "If an investigator has '…' or '…', this enemy loses aloof and gains hunter" (Keeper of the
 * Great Library, Scientist of Yith, Return to's Captive Subjects): both for the enemy itself while
 * the table remembers at least one of `facts`.
 */
export function huntsOnceRemembered(...facts: string[]): KeywordGrant[] {
  const remembered: AbilityCondition = { kind: 'valueOf', value: rememberedOf(...facts), min: 1 };
  return [
    { loses: 'aloof', of: 'self', while: remembered },
    { gains: 'hunter', of: 'self', while: remembered },
  ];
}

/**
 * Act 2's objective, "If three of the following are true, you must advance": each of `facts`, the
 * tasks the table remembers (five on Restricted Access, eight on Return to's Unrestricted Access),
 * and "An investigator controls The Custodian". A player who removes a task's reminder takes it
 * back, so the act waits for another. Checked as the act turns up (the interview can be done under
 * act 1), as a task is remembered and as an investigator takes control of The Custodian.
 */
export function advancesOnceThreeAreTrue(facts: readonly string[]): Ability[] {
  const threeTasksDone: AbilityCondition = {
    kind: 'atLeastOf',
    count: 3,
    conditions: [
      ...facts.map((fact): AbilityCondition => ({
        kind: 'valueOf',
        value: rememberedOf(fact),
        min: 1,
      })),
      {
        kind: 'countOf',
        of: eachInPlay({ code: CITY_OF_ARCHIVES_CODES.theCustodian, controlled: true }),
        min: 1,
      },
    ],
  };
  return [
    { window: { on: 'becameCurrent' }, condition: threeTasksDone, effects: [advanceAct()] },
    { window: { on: 'remembered' }, condition: threeTasksDone, effects: [advanceAct()] },
    { window: { on: 'controlTaken' }, condition: threeTasksDone, effects: [advanceAct()] },
  ];
}

/** "A [[Yithian]] enemy", which The Custodian, a Yithian asset, is not: only enemies are asked. */
const yithianEnemy = { trait: trait('Yithian') };

const lostHumanityKey = 'scenario.theCityOfArchives.lostHumanity';

/**
 * Lost Humanity's "If there are fewer than 10 total cards in your hand, deck and discard pile, you
 * are driven insane", its own sentence, so it is checked whether the test passed or failed. The
 * game holds none of the three, so the drawer counts and answers; with fewer they are defeated.
 * The campaign log has no word for insanity yet, so the players note it there themselves.
 */
const countYourCards = youMustEither(LOST_HUMANITY_DECISION, `${lostHumanityKey}.prompt`, [
  { id: 'enough', label: `${lostHumanityKey}.enough`, effects: [] },
  {
    id: 'insane',
    label: `${lostHumanityKey}.insane`,
    effects: [{ type: 'DefeatInvestigator', investigatorId: you() }],
  },
]);

const repossessionKey = 'scenario.theCityOfArchives.repossession';
const handsOfTenKey = 'scenario.theCityOfArchives.handsOfTen';

/**
 * Act 3's "Objective – If each surviving investigator has 10 or more cards in his or her hand,
 * immediately advance." The game holds no hands, so the lead answers for the group ("surviving":
 * those still in the scenario), asked with `promptKey` at the moments hands grow: after the act's
 * own draw, and at the end of the round about the hands right after the upkeep draw (Rules
 * Reference 4.4), before the hand-size discard (4.5) shrank them, as the objective met there
 * advances at once; the app has no moment in between. A hand grown by another card's draw is
 * advanced by hand.
 */
function handsOfTen(promptKey: string): AbilityEffect {
  return askedOnce(
    leadDecides(HANDS_OF_TEN_DECISION, `${handsOfTenKey}.${promptKey}`, [
      { id: 'notYet', label: `${handsOfTenKey}.notYet`, effects: [] },
      { id: 'tenEach', label: `${handsOfTenKey}.tenEach`, effects: [advanceAct()] },
    ]),
  );
}

/**
 * "[action] Spend 1 clue: Draw. Draw 2 cards instead of 1. If your hand exceeds your maximum hand
 * size, draw 1 additional card", on act 3: a draw action, so Cruel Interrogations forbids it. The
 * game holds no hands, so the drawer counts theirs after the 2 cards and answers.
 */
const repossessionDraw: CardAction = {
  designator: 'draw',
  // Named apart from the basic draw, which stands beside it in the turn row.
  label: `${repossessionKey}.action`,
  cost: { spend: 'clues', amount: 1 },
  effects: [
    drawCards(2),
    youMustEither(REPOSSESSION_DECISION, `${repossessionKey}.prompt`, [
      { id: 'within', label: `${repossessionKey}.within`, effects: [] },
      { id: 'over', label: `${repossessionKey}.over`, effects: [drawCards(1)] },
    ]),
    handsOfTen('prompt'),
  ],
};

const sets = CITY_OF_ARCHIVES_SETS;
const codes = CITY_OF_ARCHIVES_CODES;
const build = setBuilders(sets.theCityOfArchives);
const pnakotus = ['Ancient', 'Pnakotus'];

/** A map cell `column` and `row` cards from the top left. */
export function cardCell(column: number, row: number): GridCell {
  return { column: column * GRID_CELLS_PER_CARD, row: row * GRID_CELLS_PER_CARD };
}

/**
 * Where act 1b puts each set-aside location into play. The guide shows only the starting
 * layout, so these follow the printed connections: the Orrery, the Laboratory and the
 * Deconstruction Room in a row above the Northern Corridors (the Laboratory connects to both
 * others and to the corridors), the Towers between the Western and Eastern Corridors, the Great
 * Library below the Western Corridors (both connect only to the Western Corridors).
 */
export const SET_ASIDE_LOCATION_CELLS = {
  [codes.yithianOrrery]: cardCell(0, 0),
  [codes.laboratoryOfTheGreatRace]: cardCell(1, 0),
  [codes.deconstructionRoom]: cardCell(2, 0),
  [codes.towersOfPnakotus]: cardCell(1, 2),
  [codes.greatLibrary]: cardCell(0, 3),
} as const;

/**
 * Act 1, Exploring Pnakotus: 2 clues per investigator, each Yithian Observer aloof, and as it
 * advances each set-aside location of `cells` goes into play at its cell. Return to The City of
 * Archives plays it with two more locations.
 */
export function exploringPnakotus(cells: Readonly<Record<CardCode, GridCell>>): CardStats {
  return {
    ...build.act({
      code: codes.exploringPnakotus,
      name: 'Exploring Pnakotus',
      stage: 1,
      cluesPerInvestigator: 2,
      abilities: [
        whenAdvanced(
          // Picked while they are still set aside, so the pick is among "those locations"; The
          // Custodian arrives once they are in play (`onChosen` resolves its effects afterwards).
          onChosen(
            randomCard(eachInZone(setAside, { typeCode: 'location' })),
            move(setAsideCopy(codes.theCustodian), atLocation(thatCard())),
          ),
          ...Object.entries(cells).flatMap(([code, at]) =>
            putLocationIntoPlay(cardCode(code), PNAKOTUS, { at }),
          ),
        ),
      ],
    }),
    keywordGrants: [{ gains: 'aloof', of: 'eachEnemy', codes: [codes.yithianObserver] }],
  };
}

/**
 * Body of a Yithian (04244), which every investigator plays the scenario in
 * (`ScenarioDefinition.investigatorBody`): health 7, sanity 7, 2 in every skill, hand-entered
 * from ArkhamDB as the app's investigator catalog lists no encounter cards.
 */
export const bodyOfAYithian: InvestigatorCard = {
  code: investigatorCode(codes.bodyOfAYithian),
  imageSrc: cardImagePath('/bundles/cards/04244.png'),
  name: 'Body of a Yithian',
  health: 7,
  sanity: 7,
  skills: { willpower: 2, intellect: 2, combat: 2, agility: 2 },
};

/**
 * "If The Custodian is in play and not controlled by an investigator, move it to the location with
 * the most clues on it", on the reverse sides of agendas 1 and 2: the lead investigator picks among
 * locations with equally many (Rules Reference, "Choices"), which is every location in play when
 * none has a clue, as Locked Door's FAQ reads "the location with the most clues". The Custodian is
 * named first (`onChosen`, the only copy), so the lead is asked nothing while an investigator
 * controls it.
 */
const custodianMovesToTheClues: AbilityEffect = onChosen(
  randomCard(eachInPlay({ code: CITY_OF_ARCHIVES_CODES.theCustodian, controlled: false })),
  move(
    thatCard(),
    atLocation({
      ref: 'pick',
      among: eachInPlay({ typeCode: 'location' }),
      best: { measure: { kind: 'tokens', token: 'clue' }, extreme: 'most' },
      chooser: 'lead',
    }),
  ),
);

/**
 * "[fast] During your turn, choose and discard a card from your hand: Move to another copy of
 * Halls of Pnakotus. (Limit once per turn.)", on each Halls of Pnakotus, Return to's Southern
 * Corridors included: the investigator there picks which when several others are in play, and the
 * card is discarded at the table, as the game holds no hands. The limit is each copy's own.
 */
export const HALLS_OF_PNAKOTUS_MOVE: CardAction = {
  free: true,
  condition: { kind: 'turn', of: you() },
  limit: { per: 'turn' },
  cost: { spend: 'handCards', amount: 1 },
  effects: [moveTo(locationWith({ name: 'Halls of Pnakotus' }))],
};

/** A Pnakotus location of the scenario's set, all of them [[Ancient]] and [[Pnakotus]]. */
const pnakotusLocation = (options: Omit<Parameters<typeof build.location>[0], 'traits'>) =>
  build.location({ ...options, traits: pnakotus });

/**
 * The City of Archives' own cards as printed, entered by hand from ArkhamDB, the connection
 * symbols read from the card pictures (both sides print the same). Rules: printed values and
 * keywords, act 1a's aloof and act 3a's hunter for each Yithian Observer, agendas 1 and 2 shuffling the encounter discard
 * pile back as they advance, agenda 3 defeating every investigator (no resolution), act 1 putting
 * the five set-aside locations into play, act 3 ending the game with Resolution 1, the hand size
 * changes of agendas 2 and 3 and the Yithian Orrery, Great Library refilling its clues to 4 at the
 * end of the round and the Ichor-Filled Chamber's willpower test after entering it. The Keeper's
 * and the Scientist's aloof and hunter, Cruel Interrogations and act 2's objective read the tasks
 * the table remembers (`rememberedOf`). Act 1b puts The Custodian at one of the new locations at
 * random, its Parley places clues on it and hands it over, and agendas 1 and 2 move it to the
 * location with the most clues as they advance while nobody controls it. Each Halls of Pnakotus moves an
 * investigator to another for a card from their hand (`HALLS_OF_PNAKOTUS_MOVE`). Agenda 1b hands
 * each investigator the search of their deck for Item assets, agenda 2b
 * those with a pendant their 2 cards to draw, and agenda 3 leaves their hand size as it is. Act 3's
 * draw action and the reactions of the Interview Room (Arrival Chamber) and The Custodian hand the
 * cards over to draw, as the Scholar's attack does the 2 to discard and its Parley the 1 to draw, and the Towers' action
 * its discard and redraw.
 *
 * By hand, from the cards' details: agenda 1's Item restriction, Lost Humanity's count of the cards left, which its drawer answers, Captive Mind's discard, which its drawer gets as a task and
 * counts by their own skill value, and the two cards Yithian Presence's action discards from
 * the hand, which is its cost and handed over as a task. Out of Body Experience waits set aside
 * for the interlude after the scenario; its `byHand` page serves games set up before it did, whose
 * encounter deck holds it.
 */
const cityOfArchivesOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.cityOfTheGreatRace,
    name: 'City of the Great Race',
    stage: 1,
    doom: 5,
    abilities: [
      whenAdvanced(
        searchTopForAssets(9, { upTo: 2, traits: [trait('Item')] }, eachInvestigator()),
        shuffleEncounterDiscard(),
        custodianMovesToTheClues,
      ),
    ],
  }),
  build.agenda({
    code: codes.lostMemories,
    name: 'Lost Memories',
    stage: 2,
    doom: 7,
    abilities: [
      whenAdvanced(
        shuffleEncounterDiscard(),
        custodianMovesToTheClues,
        drawCards(2, eachInvestigator({ carrying: FORGOTTEN_AGE_SUPPLIES.pendant })),
      ),
    ],
    modifiers: [{ value: 'handSize', of: 'eachInvestigator', by: -2 }],
  }),
  {
    ...build.agenda({
      code: codes.humanityFading,
      name: 'Humanity Fading',
      stage: 3,
      doom: 7,
      // "Each surviving investigator is defeated", so the game ends without a resolution.
      abilities: [whenAdvanced(defeatEachInvestigator())],
      modifiers: [{ value: 'handSize', of: 'eachInvestigator', by: -4 }],
    }),
    // Printed on agenda 2b "for the remainder of the scenario", which is as long as this one, the
    // last agenda, is in play.
    handSizeNotReducedIf: youCarry(FORGOTTEN_AGE_SUPPLIES.pendant),
  },
  exploringPnakotus(SET_ASIDE_LOCATION_CELLS),
  build.act({
    code: codes.restrictedAccess,
    name: 'Restricted Access',
    stage: 2,
    abilities: advancesOnceThreeAreTrue(Object.values(tasks)),
  }),
  {
    ...build.act({
      code: codes.repossession,
      name: 'Repossession',
      stage: 3,
      abilities: [
        whenAdvanced(endScenario(CITY_OF_ARCHIVES_RESOLUTIONS.backToTheFuture)),
        objective(atEndOfRound(handsOfTen('afterUpkeepDraw'))),
      ],
      actions: [repossessionDraw],
    }),
    keywordGrants: [{ gains: 'hunter', of: 'eachEnemy', codes: [codes.yithianObserver] }],
  },
  pnakotusLocation({
    code: codes.arrivalChamber,
    name: 'Interview Room',
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'comma',
    connectsTo: ['diamond'],
    abilities: [
      reaction(
        ifThereAre(
          eachEnemy({ ...yithianEnemy, at: yourLocation() }),
          { min: 1 },
          whenTurnBegins(drawCards(1)),
        ),
      ),
    ],
  }),
  {
    ...pnakotusLocation({
      code: codes.restrainingChamber,
      name: 'Interview Room',
      shroud: 4,
      cluesPerInvestigator: 1,
      victory: 1,
      symbol: 'comma',
      connectsTo: ['diamond'],
    }),
    actions: [
      {
        designator: 'parley',
        effects: [
          skillTestOfEither(INTERVIEW_DECISION, ['intellect', 'combat'], 4, {
            onPass: [rememberThat(tasks.interviewedASubject)],
            onFail: [takeHorror(2)],
          }),
        ],
      },
    ],
  },
  {
    ...pnakotusLocation({
      code: codes.ichorFilledChamber,
      name: 'Interview Room',
      shroud: 1,
      cluesPerInvestigator: 1,
      victory: 1,
      symbol: 'comma',
      connectsTo: ['diamond'],
    }),
    abilities: [
      afterEntering(skillTest('willpower', 3, { onFail: [forEachPoint(takeHorror(1))] })),
    ],
  },
  {
    ...pnakotusLocation({
      code: codes.northernCorridors,
      name: 'Halls of Pnakotus',
      shroud: 3,
      cluesPerInvestigator: 0,
      symbol: 'tilde',
      connectsTo: ['diamond', 'square', 'triangle'],
    }),
    clues: fixed(1),
    actions: [HALLS_OF_PNAKOTUS_MOVE],
  },
  {
    ...pnakotusLocation({
      code: codes.easternCorridors,
      name: 'Halls of Pnakotus',
      shroud: 3,
      cluesPerInvestigator: 0,
      symbol: 'diamond',
      connectsTo: ['tilde', 'square', 'comma'],
    }),
    clues: fixed(1),
    actions: [HALLS_OF_PNAKOTUS_MOVE],
  },
  {
    ...pnakotusLocation({
      code: codes.westernCorridors,
      name: 'Halls of Pnakotus',
      shroud: 3,
      cluesPerInvestigator: 0,
      symbol: 'square',
      connectsTo: ['tilde', 'diamond', 'circle', 'star'],
    }),
    clues: fixed(1),
    actions: [HALLS_OF_PNAKOTUS_MOVE],
  },
  {
    ...pnakotusLocation({
      code: codes.greatLibrary,
      name: 'Great Library',
      shroud: 2,
      cluesPerInvestigator: 0,
      symbol: 'circle',
      connectsTo: ['square'],
    }),
    clues: fixed(4),
    abilities: [atEndOfRound(placeCluesOnSelfUpTo(fixed(4)))],
    actions: [
      {
        cost: { spend: 'clues', amount: perInvestigator(1) },
        effects: [skillTest('intellect', 3, { onPass: [rememberThat(tasks.foundTheProcess)] })],
      },
    ],
  },
  {
    ...pnakotusLocation({
      code: codes.yithianOrrery,
      name: 'Yithian Orrery',
      shroud: 4,
      cluesPerInvestigator: 1,
      victory: 1,
      symbol: 'moon',
      connectsTo: ['triangle'],
    }),
    modifiers: [{ value: 'handSize', of: 'investigatorsHere', by: 2 }],
    actions: [
      {
        actions: 2,
        condition: noCluesHere(),
        effects: [rememberThat(tasks.realizedWhatYearItIs)],
      },
    ],
  },
  {
    ...pnakotusLocation({
      code: codes.laboratoryOfTheGreatRace,
      name: 'Laboratory of the Great Race',
      shroud: 2,
      cluesPerInvestigator: 1,
      symbol: 'triangle',
      connectsTo: ['tilde', 'moon', 'double_slash'],
    }),
    actions: [
      {
        condition: noCluesHere(),
        effects: [
          skillTest('agility', 3, {
            onPass: [rememberThat(tasks.activatedTheDevice)],
            onFail: [placeCluesOn(self(), 1)],
          }),
        ],
      },
    ],
  },
  {
    ...pnakotusLocation({
      code: codes.deconstructionRoom,
      name: 'Deconstruction Room',
      shroud: 3,
      cluesPerInvestigator: 1,
      victory: 1,
      symbol: 'double_slash',
      connectsTo: ['triangle'],
    }),
    actions: [
      {
        effects: [
          skillTest('combat', 4, {
            difficultyChanges: [plusDifficultyPer(tokensOn(self(), 'clue'))],
            onPass: [rememberThat(tasks.dissectedAnOrgan)],
          }),
        ],
      },
    ],
  },
  {
    ...pnakotusLocation({
      code: codes.towersOfPnakotus,
      name: 'Towers of Pnakotus',
      shroud: 2,
      cluesPerInvestigator: 2,
      victory: 2,
      symbol: 'star',
      connectsTo: ['square'],
    }),
    actions: [{ limit: { per: 'turn' }, effects: [discardAndRedraw({ extra: 1 })] }],
  },
  {
    code: codes.theCustodian,
    name: 'The Custodian',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Yithian')],
    encounterCode: sets.theCityOfArchives,
    quantity: 1,
    // "If The Custodian is not controlled by a player": the game offers a card's actions to the
    // investigators at its location and none once it is in a play area. The hand-over reads the
    // clues on it after the placement: only clues put on it by hand could have it hand itself
    // over to an investigator with no clue to place, against the card's "Then".
    actions: [
      {
        designator: 'parley',
        effects: [
          skillTest('intellect', 3, {
            onPass: [
              placeYourClues(1, you(), self()),
              forEachCard(
                eachInPlay({
                  code: codes.theCustodian,
                  holding: { token: 'clue', min: perInvestigator(1) },
                }),
                move(thatCard(), playAreaOf(you())),
              ),
            ],
          }),
        ],
      },
    ],
    abilities: [
      forItsController(
        reaction(
          whenPhaseBegins('investigation', drawCards(1, eachInvestigator({ at: thisLocation() }))),
        ),
      ),
    ],
    ...picturesOf(codes.theCustodian, 'front'),
  },
  {
    ...investigatorCardStats(bodyOfAYithian),
    traits: [trait('Monster'), trait('Yithian')],
    encounterCode: sets.theCityOfArchives,
    quantity: 4,
    ...picturesOf(codes.bodyOfAYithian, 'both'),
  },
  build.enemy({
    code: codes.keeperOfTheGreatLibrary,
    name: 'Keeper of the Great Library',
    traits: ['Monster', 'Yithian'],
    quantity: 2,
    fight: 3,
    evade: 3,
    health: fixed(4),
    damage: 1,
    horror: 1,
    keywords: [spawn('Great Library'), { name: 'alert' }, { name: 'aloof' }],
    keywordGrants: huntsOnceRemembered(tasks.foundTheProcess, tasks.realizedWhatYearItIs),
  }),
  build.enemy({
    code: codes.scientistOfYith,
    name: 'Scientist of Yith',
    traits: ['Monster', 'Yithian'],
    quantity: 2,
    fight: 4,
    evade: 1,
    health: fixed(3),
    damage: 2,
    horror: 0,
    keywords: [spawn('Laboratory of the Great Race'), { name: 'aloof' }],
    keywordGrants: huntsOnceRemembered(tasks.activatedTheDevice, tasks.dissectedAnOrgan),
  }),
  build.enemy({
    code: codes.scholarFromYith,
    name: 'Scholar from Yith',
    traits: ['Monster', 'Yithian'],
    quantity: 3,
    fight: 2,
    evade: 2,
    health: fixed(2),
    damage: 0,
    horror: 1,
    keywords: [{ name: 'prey', detail: 'Most cards in hand' }],
    abilities: [whenAttacking(discardAtRandom(2))],
    actions: [
      parleyAction({
        condition: thereAre(eachEnemy({ itself: true, ready: true, engagedWith: you() }), {
          min: 1,
        }),
        effects: [
          skillTest('intellect', 3, {
            onPass: [drawCards(1), evadeAutomatically(self())],
            onFail: [enemyAttacks(self())],
          }),
        ],
      }),
    ],
  }),
  build.treachery({
    code: codes.yithianPresence,
    name: 'Yithian Presence',
    traits: ['Power', 'Terror'],
    quantity: 3,
    abilities: [whenRevealed(putIntoThreatArea())],
    restrictions: [
      { cannot: ['investigate'], what: 'self', of: 'threatArea', whileEnemyHere: yithianEnemy },
      { cannot: ['trigger'], what: 'actions', of: 'threatArea', whileEnemyHere: yithianEnemy },
    ],
    actions: [{ cost: { spend: 'handCards', amount: 2 }, effects: [discardSelf()] }],
  }),
  build.treachery({
    code: codes.cruelInterrogations,
    name: 'Cruel Interrogations',
    traits: ['Injury', 'Terror'],
    quantity: 3,
    abilities: [
      whenRevealed(putIntoThreatArea()),
      ifValue(
        rememberedOf(tasks.interviewedASubject),
        { min: 1 },
        whenRevealed(takeHorror(1), gainSurge()),
      ),
    ],
    restrictions: [{ cannot: ['draw'], what: 'actions', of: 'threatArea' }],
    actions: [{ effects: [skillTest('willpower', 2, { onPass: [discardSelf()] })] }],
  }),
  build.treachery({
    code: codes.lostHumanity,
    name: 'Lost Humanity',
    traits: ['Terror'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('willpower', 5, {
          onPass: [countYourCards],
          onFail: [forEachPoint(removeTopOfDeckFromGame(1)), countYourCards],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.captiveMind,
    name: 'Captive Mind',
    traits: ['Hex'],
    quantity: 2,
    // "Regardless of whether this skill test succeeds or fails": a test against 0 fails only
    // automatically, which makes the skill value 0, so a fail keeps no card.
    abilities: [
      whenRevealed(
        skillTest('willpower', 0, {
          onPass: [discardHandDownTo('testedSkillValue')],
          onFail: [discardHandDownTo(0)],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.outOfBodyExperience,
    name: 'Out of Body Experience',
    traits: ['Madness', 'Paradox'],
    quantity: 4,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
];

/** The cards of `set` among `cards`: one Core Set encounter set from the scenario that owns it. */
const inSet = (cards: readonly CardStats[], set: (typeof sets)[keyof typeof sets]) =>
  cards.filter((card) => card.encounterCode === set);

/**
 * Every card the scenario plays with: its own, with Body of a Yithian, and the Core Set's Agents
 * of Yog-Sothoth, Locked Doors, Chilling Cold and Striking Fear.
 */
export const cityOfArchivesCardDefs: readonly CardStats[] = [
  ...cityOfArchivesOwnCardDefs,
  ...inSet(theDevourerBelowCardDefs, sets.agentsOfYogSothoth),
  ...inSet(theMidnightMasksCardDefs, sets.lockedDoors),
  ...inSet(theGatheringCardDefs, sets.chillingCold),
  ...inSet(theGatheringCardDefs, sets.strikingFear),
];

/** Card data for The City of Archives; put it in the `EngineContext` to play it. */
export const cityOfArchivesCards: CardDb = cardDbFrom(cityOfArchivesCardDefs);

/** The scenario's own cards, for the ArkhamDB check. */
export { cityOfArchivesOwnCardDefs };
