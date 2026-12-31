import {
  advanceAct,
  atStage,
  cardCode,
  cardDbFrom,
  eachInZone,
  encounterSetCode,
  endScenario,
  fixed,
  GRID_CELLS_PER_CARD,
  ifCondition,
  thereAre,
  mapId,
  not,
  onlyCopy,
  perInvestigator,
  putLocationIntoPlay,
  resignAction,
  resolutionId,
  scenarioId,
  setAside,
  shuffleEncounterDiscard,
  shuffleSetAsideIntoEncounterDeck,
  spawnEnemyAt,
  trait,
  whenAdvanced,
  whenEnemyDefeated,
  whenRevealed,
  type Ability,
  type AbilityEffect,
  type AbilityCondition,
  type CardCode,
  type CardDb,
  type CardStats,
  type GridCell,
  type LogCondition,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCardDefs } from '../the_midnight_masks/cards';
import { DEVOURER_BELOW_SETS, theDevourerBelowCardDefs } from '../the_devourer_below/cards';
import { DUNWICH_SETS, dunwichEncounterCardDefs } from '../the_dunwich_legacy/encounter_sets';
import { dunwichStoryCardDefs } from '../the_dunwich_legacy/story_cards';
import { RETURN_TO_DUNWICH_IDS } from '../return_to_the_dunwich_legacy/ids';

/**
 * ArkhamDB encounter set codes of Extracurricular Activity, The Dunwich Legacy's Scenario I-A:
 * its own set and the sets its setup gathers, Ancient Evils from the Core Set, Locked Doors from
 * The Midnight Masks and Agents of Yog-Sothoth from The Devourer Below.
 */
export const EXTRACURRICULAR_ACTIVITY_SETS = {
  extracurricularActivity: encounterSetCode('extracurricular_activity'),
  sorcery: DUNWICH_SETS.sorcery,
  theBeyond: DUNWICH_SETS.theBeyond,
  bishopsThralls: DUNWICH_SETS.bishopsThralls,
  whippoorwills: DUNWICH_SETS.whippoorwills,
  ancientEvils: GATHERING_SETS.ancientEvils,
  lockedDoors: MIDNIGHT_MASKS_SETS.lockedDoors,
  agentsOfYogSothoth: DEVOURER_BELOW_SETS.agentsOfYogSothoth,
} as const;

/** ArkhamDB card codes of the scenario's own cards that its definition refers to by name. */
export const EXTRACURRICULAR_ACTIVITY_CODES = {
  reference: cardCode('02041'),
  quietHalls: cardCode('02042'),
  deadOfNight: cardCode('02043'),
  theBeastUnleashed: cardCode('02044'),
  afterHours: cardCode('02045'),
  ricesWhereabouts: cardCode('02046'),
  campusSafety: cardCode('02047'),
  miskatonicQuad: cardCode('02048'),
  humanitiesBuilding: cardCode('02049'),
  orneLibrary: cardCode('02050'),
  studentUnion: cardCode('02051'),
  dormitories: cardCode('02052'),
  administrationBuilding: cardCode('02053'),
  /** Faculty Offices (The Night is Still Young): Extracurricular Activity is played first. */
  facultyOfficesNightIsYoung: cardCode('02054'),
  /** Faculty Offices (The Hour is Late): The House Always Wins was played first. */
  facultyOfficesHourIsLate: cardCode('02055'),
  scienceBuilding: cardCode('02056'),
  alchemyLabs: cardCode('02057'),
  theExperiment: cardCode('02058'),
  alchemicalConcoction: cardCode('02059'),
  jazzMulligan: cardCode('02060'),
  professorWarrenRice: cardCode('02061'),
} as const;

/**
 * Extracurricular Activity's resolutions as the campaign guide numbers them: R1 Professor Rice
 * found in the Faculty Offices, R2 the students led out of the Dormitories, R3 The Experiment
 * defeated, R4 agenda 3 advanced (the investigators knocked out).
 */
export const EXTRACURRICULAR_ACTIVITY_RESOLUTIONS = {
  foundRice: resolutionId('R1'),
  rescuedStudents: resolutionId('R2'),
  defeatedExperiment: resolutionId('R3'),
  knockedOut: resolutionId('R4'),
} as const;

/** The scenario's id, which The House Always Wins asks about ("if the players have completed"). */
export const EXTRACURRICULAR_ACTIVITY_ID = scenarioId('extracurricular-activity');

/**
 * The ids of The House Always Wins and its Return to version, which its cards and setup ask about
 * ("if the players have completed"): a campaign plays one of them.
 */
const theHouseAlwaysWinsIds = [
  scenarioId('the-house-always-wins'),
  RETURN_TO_DUNWICH_IDS.theHouseAlwaysWins,
] as const;

/** "If the players have completed The House Always Wins" (`played`), or its Return to version. */
export const completedTheHouseAlwaysWins = {
  kind: 'anyOf',
  conditions: theHouseAlwaysWinsIds.map((scenario) => ({ kind: 'played', scenario }) as const),
} as const satisfies LogCondition;

/** The campus, which the three locked buildings join as they come into play. */
export const UNIVERSITY = mapId('university');

const oneCard = GRID_CELLS_PER_CARD;

/**
 * Where each location stands on the campus: the guide's two rows (Orne Library, Miskatonic Quad,
 * Science Building over Humanities Building, Student Union, Administration Building), the locked
 * buildings beside the location that puts each into play: the Dormitories below the Student
 * Union, the Faculty Offices below the Administration Building, the Alchemy Labs right of the
 * Science Building.
 */
export const UNIVERSITY_CELLS = {
  orneLibrary: { column: 0, row: 0 },
  miskatonicQuad: { column: oneCard, row: 0 },
  scienceBuilding: { column: 2 * oneCard, row: 0 },
  alchemyLabs: { column: 3 * oneCard, row: 0 },
  humanitiesBuilding: { column: 0, row: oneCard },
  studentUnion: { column: oneCard, row: oneCard },
  administrationBuilding: { column: 2 * oneCard, row: oneCard },
  dormitories: { column: oneCard, row: 2 * oneCard },
  facultyOffices: { column: 2 * oneCard, row: 2 * oneCard },
} as const satisfies Readonly<Record<string, GridCell>>;

const sets = EXTRACURRICULAR_ACTIVITY_SETS;
const codes = EXTRACURRICULAR_ACTIVITY_CODES;
const resolutions = EXTRACURRICULAR_ACTIVITY_RESOLUTIONS;
const build = setBuilders(sets.extracurricularActivity);
const miskatonic = ['Miskatonic'];

/** The set-aside `code` hasn't come into play yet, for a card that brings it in more than one way. */
function stillSetAside(code: CardCode): AbilityCondition {
  return thereAre(eachInZone(setAside, { code }), { min: 1 });
}

/**
 * "Put the set-aside `code` into play" in its campus cell, only while it is still set aside (the
 * Alchemy Labs come into play from the Science Building's revelation or from act 2's reverse side,
 * whichever comes first) and, given `also`, while that holds too.
 */
function putSetAsideIntoPlay(
  code: CardCode,
  at: GridCell,
  when: (...effects: AbilityEffect[]) => Ability,
  also?: AbilityCondition,
): Ability {
  const aside = stillSetAside(code);
  return ifCondition(
    also ? { kind: 'allOf', conditions: [aside, also] } : aside,
    when(...putLocationIntoPlay(code, UNIVERSITY, { at })),
  );
}

/**
 * The scenario's own cards as printed, entered by hand from ArkhamDB, the connection symbols read
 * from the card pictures (both sides print the same). Rules are printed values, keywords, the
 * Miskatonic Quad's Resign, the locked buildings' coming into play, the objectives
 * that end the scenario (the clues spent in the Dormitories and in the Faculty Offices, The
 * Experiment defeated during act 3), act 1's shuffle of "Jazz" Mulligan into the encounter deck,
 * and The Experiment's spawns. By hand, from the cards' details:
 * - agenda 1's horror by discard pile and, once The House Always Wins was played, its advance
 *   "directly to agenda 2b" (the players advance agenda 2 from its details: an advance can't
 *   start another while the advancing card is still current); agenda 2's hand size and its
 *   reverse side's move of an Experiment already in play toward the Dormitories; agenda 3's
 *   forced ability (as it would advance by reaching its doom threshold the players answer the
 *   advance with No, remove all doom and move The Experiment toward the Dormitories instead) and
 *   its objective (advance once The Experiment enters the Dormitories); its reverse side's 3
 *   horror before Resolution 4;
 * - act 2's action (discard the top 5 or 10 encounter cards, "Jazz" Mulligan's revelation from
 *   the discard), its objective (advance when you take control of "Jazz"), and the Alchemical
 *   Concoction beneath the Alchemy Labs or out of the game;
 * - The Experiment's ready in the enemy phase and its objective before act 3 ("advance to act
 *   3b");
 * - the locked doors on the Dormitories', Faculty Offices' and Alchemy Labs' unrevealed sides ("You
 *   cannot move into …"), which "Jazz" Mulligan's controller ignores: a restriction can't yet lapse
 *   for whoever controls a card, so the players keep to the lock and turn the building over
 *   to enter it with him;
 * - "Jazz" Mulligan's revelation (drawn, he waits on his by-hand page to be put into play at the
 *   drawer's location), his Parley and the text he lets his controller ignore;
 * - the Humanities and Administration Buildings' discards, Orne Library's extra action, the
 *   Student Union's heal, the Science Building's damage, the Faculty Offices' Humanoid spawn and
 *   the Alchemy Labs' investigate, and the allies' texts.
 */
const extracurricularActivityOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.quietHalls,
    name: 'Quiet Halls',
    stage: 1,
    doom: 7,
  }),
  build.agenda({
    code: codes.deadOfNight,
    name: 'Dead of Night',
    stage: 2,
    doom: 3,
    abilities: [
      putSetAsideIntoPlay(codes.dormitories, UNIVERSITY_CELLS.dormitories, whenAdvanced),
      // "If The Experiment is not in play, spawn it in the Science Building."
      ifCondition(
        stillSetAside(codes.theExperiment),
        whenAdvanced(spawnEnemyAt(onlyCopy(codes.theExperiment), onlyCopy(codes.scienceBuilding))),
      ),
    ],
  }),
  build.agenda({
    code: codes.theBeastUnleashed,
    name: 'The Beast Unleashed',
    stage: 3,
    doom: 2,
    abilities: [whenAdvanced(endScenario(resolutions.knockedOut))],
  }),
  build.act({
    code: codes.afterHours,
    name: 'After Hours',
    stage: 1,
    cluesPerInvestigator: 3,
    abilities: [
      whenAdvanced(
        shuffleEncounterDiscard(),
        ...shuffleSetAsideIntoEncounterDeck([codes.jazzMulligan]),
      ),
    ],
  }),
  build.act({
    code: codes.ricesWhereabouts,
    name: "Rice's Whereabouts",
    stage: 2,
    abilities: [
      putSetAsideIntoPlay(codes.alchemyLabs, UNIVERSITY_CELLS.alchemyLabs, whenAdvanced),
      // "If you are at Agenda 1 or 2": The Experiment is still set aside, as only agenda 2's
      // reverse side spawns it otherwise.
      ifCondition(
        atStage('agenda', [1, 2]),
        whenAdvanced(spawnEnemyAt(onlyCopy(codes.theExperiment), onlyCopy(codes.alchemyLabs))),
      ),
    ],
  }),
  build.act({
    code: codes.campusSafety,
    name: 'Campus Safety',
    stage: 3,
    abilities: [
      whenEnemyDefeated(codes.theExperiment, advanceAct()),
      whenAdvanced(endScenario(resolutions.defeatedExperiment)),
    ],
  }),
  build.location({
    code: codes.miskatonicQuad,
    name: 'Miskatonic Quad',
    traits: miskatonic,
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'plus',
    connectsTo: ['triangle', 'hourglass', 'square', 'diamond', 'circle'],
    actions: [resignAction()],
  }),
  build.location({
    code: codes.humanitiesBuilding,
    name: 'Humanities Building',
    traits: miskatonic,
    shroud: 3,
    cluesPerInvestigator: 2,
    symbol: 'square',
    connectsTo: ['plus', 'triangle'],
  }),
  build.location({
    code: codes.orneLibrary,
    name: 'Orne Library',
    traits: miskatonic,
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'triangle',
    connectsTo: ['plus', 'square'],
  }),
  {
    ...build.location({
      code: codes.studentUnion,
      name: 'Student Union',
      traits: miskatonic,
      shroud: 1,
      cluesPerInvestigator: 0,
      symbol: 'diamond',
      connectsTo: ['plus', 'double_slash'],
      abilities: [
        putSetAsideIntoPlay(codes.dormitories, UNIVERSITY_CELLS.dormitories, whenRevealed),
      ],
    }),
    clues: fixed(2),
  },
  build.location({
    code: codes.dormitories,
    name: 'Dormitories',
    traits: miskatonic,
    shroud: 1,
    cluesPerInvestigator: 3,
    victory: 1,
    symbol: 'double_slash',
    connectsTo: ['diamond'],
    actions: [
      {
        free: true,
        cost: { spend: 'groupClues', amount: perInvestigator(3), at: codes.dormitories },
        effects: [endScenario(resolutions.rescuedStudents)],
      },
    ],
  }),
  build.location({
    code: codes.administrationBuilding,
    name: 'Administration Building',
    traits: miskatonic,
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'circle',
    connectsTo: ['plus', 't'],
    // Setup set aside the version that fits the campaign so far.
    abilities: [
      putSetAsideIntoPlay(
        codes.facultyOfficesNightIsYoung,
        UNIVERSITY_CELLS.facultyOffices,
        whenRevealed,
        not(completedTheHouseAlwaysWins),
      ),
      putSetAsideIntoPlay(
        codes.facultyOfficesHourIsLate,
        UNIVERSITY_CELLS.facultyOffices,
        whenRevealed,
        completedTheHouseAlwaysWins,
      ),
    ],
  }),
  build.location({
    code: codes.facultyOfficesNightIsYoung,
    name: 'Faculty Offices',
    traits: miskatonic,
    shroud: 2,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 't',
    connectsTo: ['circle'],
    actions: [
      {
        free: true,
        cost: {
          spend: 'groupClues',
          amount: perInvestigator(2),
          at: codes.facultyOfficesNightIsYoung,
        },
        effects: [endScenario(resolutions.foundRice)],
      },
    ],
  }),
  build.location({
    code: codes.facultyOfficesHourIsLate,
    name: 'Faculty Offices',
    traits: miskatonic,
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 't',
    connectsTo: ['circle'],
  }),
  build.location({
    code: codes.scienceBuilding,
    name: 'Science Building',
    traits: miskatonic,
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'hourglass',
    connectsTo: ['plus', 'tilde'],
    abilities: [putSetAsideIntoPlay(codes.alchemyLabs, UNIVERSITY_CELLS.alchemyLabs, whenRevealed)],
  }),
  build.location({
    code: codes.alchemyLabs,
    name: 'Alchemy Labs',
    traits: miskatonic,
    shroud: 5,
    cluesPerInvestigator: 0,
    symbol: 'tilde',
    connectsTo: ['hourglass'],
  }),
  build.enemy({
    code: codes.theExperiment,
    name: 'The Experiment',
    traits: ['Monster', 'Abomination', 'Elite'],
    unique: true,
    fight: 4,
    evade: 2,
    // "The Experiment gets +3 [per_investigator] health" on its printed 7.
    health: { fixed: 7, perInvestigator: 3 },
    damage: 2,
    horror: 2,
    victory: 2,
    keywords: [{ name: 'massive' }],
  }),
  {
    code: codes.alchemicalConcoction,
    name: 'Alchemical Concoction',
    typeCode: 'asset',
    traits: [trait('Item'), trait('Science')],
    encounterCode: sets.extracurricularActivity,
    quantity: 1,
    ...picturesOf(codes.alchemicalConcoction, 'front'),
  },
  {
    code: codes.jazzMulligan,
    name: '"Jazz" Mulligan',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Miskatonic')],
    // His printed sanity (2) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(2),
    encounterCode: sets.extracurricularActivity,
    quantity: 1,
    // Drawn from the encounter deck, he waits on his by-hand page: "Revelation – Put "Jazz"
    // Mulligan into play at your location" (Move to).
    byHand: true,
    ...picturesOf(codes.jazzMulligan, 'front'),
  },
  {
    code: codes.professorWarrenRice,
    name: 'Professor Warren Rice',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Miskatonic')],
    // His printed sanity (3) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(2),
    encounterCode: sets.extracurricularActivity,
    quantity: 1,
    ...picturesOf(codes.professorWarrenRice, 'front'),
  },
];

/**
 * Every card the scenario plays with: its own, the shared Dunwich sets, the campaign's story
 * assets (so the log can name them), and Ancient Evils, Locked
 * Doors and Agents of Yog-Sothoth as the Core Set's scenarios play them.
 */
export const extracurricularActivityCardDefs: readonly CardStats[] = [
  ...extracurricularActivityOwnCardDefs,
  ...dunwichEncounterCardDefs,
  ...dunwichStoryCardDefs,
  ...theGatheringCardDefs.filter((card) => card.encounterCode === sets.ancientEvils),
  ...theMidnightMasksCardDefs.filter((card) => card.encounterCode === sets.lockedDoors),
  ...theDevourerBelowCardDefs.filter((card) => card.encounterCode === sets.agentsOfYogSothoth),
];

/** Card data for Extracurricular Activity; put it in the `EngineContext` to play it. */
export const extracurricularActivityCards: CardDb = cardDbFrom(extracurricularActivityCardDefs);
