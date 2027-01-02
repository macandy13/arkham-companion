import {
  advanceAct,
  afterDiscoveringClues,
  atStage,
  cardCode,
  cardDbFrom,
  decisionId,
  drawCard,
  beneath,
  attachTo,
  eachInPlay,
  ifThereAre,
  eachInvestigator,
  eachInvestigatorResigns,
  eachInZone,
  encounterSetCode,
  endScenario,
  fixed,
  forEachCard,
  forEachPoint,
  ifCondition,
  leadDecides,
  mapId,
  onlyCopy,
  perInvestigator,
  placeCluesOn,
  putIntoPlayConnectedToYourLocation,
  randomCard,
  resignAction,
  resolutionId,
  revealLocation,
  scenarioDeck,
  scenarioDeckName,
  scenarioId,
  setAsideCopy,
  skillTest,
  spawnEnemyAt,
  takeHorror,
  thatCard,
  takeControl,
  thereAre,
  trait,
  whenAdvanced,
  whenAnInvestigatorEnters,
  whenEnemyDefeated,
  addToAnyThreatArea,
  whenRevealed,
  yourLocation,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type CardCode,
  type CardDb,
  type CardRestriction,
  type CardStats,
  type GridCell,
  type LocationSymbol,
  oneOrTwoInvestigators,
  threeOrFourInvestigators,
} from '@arkham/engine';
import { decisionTextKey, picturesOf, setBuilders, spawn } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCardDefs } from '../the_midnight_masks/cards';
import { DUNWICH_SETS, dunwichEncounterCardDefs } from '../the_dunwich_legacy/encounter_sets';
import { DUNWICH_STORY_CARD_CODES, dunwichStoryCardDefs } from '../the_dunwich_legacy/story_cards';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import {
  EXTRACURRICULAR_ACTIVITY_CODES,
  extracurricularActivityCardDefs,
} from '../extracurricular_activity/cards';
import {
  HOUSE_ALWAYS_WINS_CODES,
  theHouseAlwaysWinsCardDefs,
} from '../the_house_always_wins/cards';

/**
 * ArkhamDB encounter set codes of Blood on the Altar, The Dunwich Legacy's Scenario IV: its own set
 * and the sets its setup gathers (Dunwich, Whippoorwills and Naomi's Crew from The Dunwich Legacy,
 * Nightgaunts as The Midnight Masks plays it, Ancient Evils from the Core Set).
 */
export const BLOOD_ON_THE_ALTAR_SETS = {
  bloodOnTheAltar: encounterSetCode('blood_on_the_altar'),
  dunwich: DUNWICH_SETS.dunwich,
  whippoorwills: DUNWICH_SETS.whippoorwills,
  nightgaunts: MIDNIGHT_MASKS_SETS.nightgaunts,
  ancientEvils: GATHERING_SETS.ancientEvils,
  naomisCrew: DUNWICH_SETS.naomisCrew,
} as const;

/** ArkhamDB card codes of the scenario's own cards that its definition refers to by name. */
export const BLOOD_ON_THE_ALTAR_CODES = {
  reference: cardCode('02195'),
  strangeDisappearances: cardCode('02196'),
  theOldOnesHunger: cardCode('02197'),
  feedTheBeast: cardCode('02198'),
  searchingForAnswers: cardCode('02199'),
  theChamberOfTheBeast: cardCode('02200'),
  villageCommons: cardCode('02201'),
  /** The Bishop's Brook whose enemies deal +1 horror. */
  bishopsBrook: cardCode('02202'),
  /** The Bishop's Brook only one investigator at a time may be in. */
  bishopsBrookAlone: cardCode('02203'),
  /** The Burned Ruins whose enemies get +1 evade. */
  burnedRuins: cardCode('02204'),
  /** The Burned Ruins that flips a clue to doom on a failed investigation. */
  burnedRuinsDoom: cardCode('02205'),
  /** Osborn's General Store, where nobody gains resources. */
  osbornsGeneralStore: cardCode('02206'),
  /** Osborn's General Store, where an investigator searches their deck for an Item. */
  osbornsGeneralStoreItem: cardCode('02207'),
  /** The Congregational Church that spawns a Humanoid as it is revealed. */
  congregationalChurch: cardCode('02208'),
  /** The Congregational Church that trades a card from hand for 2 resources. */
  congregationalChurchResources: cardCode('02209'),
  /** The House in the Reeds, where nobody plays events. */
  houseInTheReeds: cardCode('02210'),
  /** The House in the Reeds that spawns a Nightgaunt as it is revealed. */
  houseInTheReedsNightgaunt: cardCode('02211'),
  /** The Schoolhouse, where nobody commits skill cards. */
  schoolhouse: cardCode('02212'),
  /** The Schoolhouse, where clues are discovered only by investigating. */
  schoolhouseInvestigateOnly: cardCode('02213'),
  theHiddenChamber: cardCode('02214'),
  keyToTheChamber: cardCode('02215'),
  silasBishop: cardCode('02216'),
  zebulonWhateley: cardCode('02217'),
  earlSawyer: cardCode('02218'),
  powderOfIbnGhazi: cardCode('02219'),
  kidnapped: cardCode('02220'),
  psychopompsSong: cardCode('02221'),
  strangeSigns: cardCode('02222'),
  rottingRemains: cardCode('02223'),
  servantOfManyMouths: cardCode('02224'),
  drHenryArmitage: DUNWICH_STORY_CARD_CODES.drHenryArmitage,
  professorWarrenRice: EXTRACURRICULAR_ACTIVITY_CODES.professorWarrenRice,
  drFrancisMorgan: HOUSE_ALWAYS_WINS_CODES.drFrancisMorgan,
} as const;

/**
 * Blood on the Altar's resolutions as the campaign guide numbers them: R1 Silas Bishop defeated, R2
 * the Necronomicon restored him, R3 he was banished without it.
 */
export const BLOOD_ON_THE_ALTAR_RESOLUTIONS = {
  killedSilas: resolutionId('R1'),
  restoredSilas: resolutionId('R2'),
  banishedSilas: resolutionId('R3'),
} as const;

/** The scenario's id. */
export const BLOOD_ON_THE_ALTAR_ID = scenarioId('blood-on-the-altar');

/** The village, the scenario's map. */
export const VILLAGE = mapId('village');

/**
 * The facedown pile of "potential sacrifices": the kidnapped allies, Zebulon Whateley and Earl
 * Sawyer. Agendas 1 and 2 take one at random from it.
 */
export const POTENTIAL_SACRIFICES = scenarioDeckName('potentialSacrifices');

/**
 * "Underneath the agenda deck": the sacrifices taken from the pile, facedown, which the resolutions
 * record under "Sacrificed to Yog-Sothoth". A pile of its own, as the agenda cards above it
 * change while it stays.
 */
export const SACRIFICED = scenarioDeckName('sacrificed');

/** Id of the question act 2's reverse side asks: is the Necronomicon in play? */
export const NECRONOMICON_DECISION = decisionId('bloodOnTheAltar.necronomicon');

const codes = BLOOD_ON_THE_ALTAR_CODES;
const sets = BLOOD_ON_THE_ALTAR_SETS;
const resolutions = BLOOD_ON_THE_ALTAR_RESOLUTIONS;
const build = setBuilders(sets.bloodOnTheAltar);
const necronomicon = decisionTextKey(NECRONOMICON_DECISION);

/**
 * Where each location goes, as the campaign guide's placement page draws it: the House in the
 * Reeds and the Schoolhouse on top, the Congregational Church, Village Commons and Osborn's General
 * Store in the middle row, the Burned Ruins and Bishop's Brook below. The top and bottom rows sit
 * half a card to the right; half a card rounds to the nearest grid cell.
 */
export const VILLAGE_CELLS = {
  houseInTheReeds: { column: 2, row: 0 },
  schoolhouse: { column: 5, row: 0 },
  congregationalChurch: { column: 0, row: 3 },
  villageCommons: { column: 3, row: 3 },
  osbornsGeneralStore: { column: 6, row: 3 },
  burnedRuins: { column: 2, row: 6 },
  bishopsBrook: { column: 5, row: 6 },
} as const satisfies Record<string, GridCell>;

/**
 * "[fast] If there are no clues here: Draw the encounter card underneath [this location]. (Group
 * limit once per game.)", on each location but Village Commons.
 */
const drawTheCardUnderneath: CardAction = {
  free: true,
  limit: { per: 'game', group: true },
  condition: thereAre(
    eachInPlay({ at: yourLocation(), typeCode: 'location', holding: { token: 'clue', max: 0 } }),
    { min: 1 },
  ),
  effects: [drawCard(beneath(yourLocation()))],
};

/** What every version of a village location prints alike (Return to Blood on the Altar adds a third). */
export interface VillageLocation {
  name: string;
  symbol: LocationSymbol;
  connectsTo: readonly LocationSymbol[];
}

/**
 * One version of a village location: both versions print the same symbols on both sides, read from
 * the cards' pictures, and the same action to draw the card underneath; the clues are fixed unless
 * `perInvestigator` says otherwise.
 */
export function villageLocation(
  location: VillageLocation,
  version: {
    code: CardCode;
    shroud: number;
    clues: number;
    perInvestigator?: true;
    restrictions?: readonly CardRestriction[];
  },
): CardStats {
  const stats = build.location({
    code: version.code,
    name: location.name,
    shroud: version.shroud,
    cluesPerInvestigator: version.perInvestigator ? version.clues : 0,
    traits: ['Dunwich'],
    symbol: location.symbol,
    connectsTo: location.connectsTo,
    actions: [drawTheCardUnderneath],
    ...(version.restrictions === undefined ? {} : { restrictions: version.restrictions }),
  });
  return version.perInvestigator ? stats : { ...stats, clues: fixed(version.clues) };
}

/** The name and symbols every version of Bishop's Brook prints. */
export const bishopsBrook: VillageLocation = {
  name: "Bishop's Brook",
  symbol: 'square',
  connectsTo: ['plus', 'circle', 'triangle'],
};
/** The name and symbols every version of the Burned Ruins prints. */
export const burnedRuins: VillageLocation = {
  name: 'Burned Ruins',
  symbol: 'triangle',
  connectsTo: ['square', 'diamond'],
};
/** The name and symbols every version of Osborn's General Store prints. */
export const osbornsGeneralStore: VillageLocation = {
  name: "Osborn's General Store",
  symbol: 'circle',
  connectsTo: ['moon', 'square'],
};
/** The name and symbols every version of the Congregational Church prints. */
export const congregationalChurch: VillageLocation = {
  name: 'Congregational Church',
  symbol: 'diamond',
  connectsTo: ['plus', 'triangle', 'tilde'],
};
/** The name and symbols every version of the House in the Reeds prints. */
export const houseInTheReeds: VillageLocation = {
  name: 'House in the Reeds',
  symbol: 'tilde',
  connectsTo: ['diamond', 'moon'],
};
/** The name and symbols every version of the Schoolhouse prints. */
export const schoolhouse: VillageLocation = {
  name: 'Schoolhouse',
  symbol: 'moon',
  connectsTo: ['plus', 'tilde', 'circle'],
};

/** The pile of potential sacrifices. */
const potentialSacrifices = eachInZone(scenarioDeck(POTENTIAL_SACRIFICES));

/** Id of the question agendas 1 and 2 ask before taking a potential sacrifice. */
export const KIDNAPPED_ALLY_DECISION = decisionId('bloodOnTheAltar.kidnappedAlly');

/**
 * Agendas 1 and 2's reverse side: "If there are N or more potential sacrifices, choose one of them
 * at random and place it underneath the agenda deck, without looking at it." Kidnapped! adds an
 * ally of the players' own to the pile and, attached to the agenda, takes one more as it advances;
 * the game holds neither. So the lead is asked each time. With no ally of theirs in the pile and
 * no Kidnapped! attached, the game picks; otherwise the players count and pick by hand. Asking
 * whether a Kidnapped! was ever drawn instead would miss one shuffled back into the encounter deck.
 */
function sacrificeOneAtRandom(atLeast: number): Ability[] {
  const enough = thereAre(potentialSacrifices, { min: atLeast });
  const sacrifice: AbilityEffect = {
    type: 'MoveCard',
    cardId: randomCard(potentialSacrifices),
    to: scenarioDeck(SACRIFICED),
  };
  const kidnappedAlly = decisionTextKey(KIDNAPPED_ALLY_DECISION);
  return [
    whenAdvanced(
      leadDecides(KIDNAPPED_ALLY_DECISION, `${kidnappedAlly}.prompt`, [
        { id: 'noAlly', label: `${kidnappedAlly}.noAlly`, when: enough, effects: [sacrifice] },
        {
          id: 'noAllyTooFew',
          label: `${kidnappedAlly}.noAllyTooFew`,
          when: { kind: 'not', condition: enough },
          effects: [],
        },
        { id: 'byHand', label: `${kidnappedAlly}.byHand`, effects: [] },
      ]),
    ),
  ];
}

/**
 * Act 2's second objective, "If there are no clues in the Hidden Chamber, advance", as an
 * investigator discovers its last clue.
 */
const lastClueAdvancesTheAct = ifCondition(
  {
    kind: 'allOf',
    conditions: [
      atStage('act', [2]),
      thereAre(eachInPlay({ code: codes.theHiddenChamber, holding: { token: 'clue', max: 0 } }), {
        min: 1,
      }),
    ],
  },
  afterDiscoveringClues(advanceAct()),
);

/**
 * Strange Signs: "Test [intellect] (3). If you fail, add 1 clue from the token pool to your
 * location (2 clues instead if there are 3 or 4 investigators in the game)", one ability for each
 * count, whose conditions exclude each other.
 */
function strangeSigns(count: AbilityCondition, clues: 1 | 2): Ability {
  return ifCondition(
    count,
    whenRevealed(skillTest('intellect', 3, { onFail: [placeCluesOn(yourLocation(), clues)] })),
  );
}

/**
 * The scenario's own cards as printed, entered by hand from ArkhamDB, with the locations'
 * connection symbols read from their pictures. Rules are printed values, keywords, Village Commons'
 * resign, Osborn's ban on gaining resources, the Schoolhouse's clues only by investigating,
 * Bishop's Brook closed to others while an investigator is there, The Hidden Chamber's locked door
 * until Key to the Chamber is attached to it, the Key going to whoever draws it and its free action
 * attaching it to The Hidden Chamber next door, each other location's action to draw the card
 * underneath it once there are no clues there, The Hidden Chamber putting itself into play
 * connected to where it was drawn, agendas 1 and 2 placing a random potential sacrifice underneath
 * the agenda deck, agenda 3 making each investigator resign, act 1 advancing as an investigator
 * enters The Hidden Chamber (revealing every location, moving every clue there and spawning Silas
 * Bishop), and act 2 ending the game with R1 once Silas is defeated or asking about the
 * Necronomicon once the Chamber's last clue is discovered. By hand, from the cards' details:
 * - the locations' own texts (Bishop's Brook's horror, the Burned Ruins' evade and doom, Osborn's
 *   Item search, the Church's and the House's spawns as they are revealed and their actions) and
 *   the bans on playing events in the House in the Reeds and committing skills in the Schoolhouse,
 *   stored on the cards but not enforced, as the players play their own cards;
 * - act 2's objective when the Chamber's clues leave it another way than by an investigator
 *   discovering them, or when it holds none as act 2 begins; act 1's move of clues that lie on
 *   other cards than the locations and investigators;
 * - Kidnapped! (it adds the players' own ally to the potential sacrifices, which the game doesn't
 *   hold, so agendas 1 and 2 ask the lead first), Servant of Many Mouths' clue
 *   after its defeat, and Powder of Ibn-Ghazi.
 */
const bloodOnTheAltarOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.strangeDisappearances,
    name: 'Strange Disappearances',
    stage: 1,
    doom: 6,
    abilities: sacrificeOneAtRandom(3),
  }),
  build.agenda({
    code: codes.theOldOnesHunger,
    name: 'The Old Ones Hunger',
    stage: 2,
    doom: 6,
    abilities: sacrificeOneAtRandom(2),
  }),
  build.agenda({
    code: codes.feedTheBeast,
    name: 'Feed the Beast',
    stage: 3,
    doom: 7,
    abilities: [whenAdvanced(eachInvestigatorResigns())],
  }),
  build.act({
    code: codes.searchingForAnswers,
    name: 'Searching for Answers',
    stage: 1,
    abilities: [
      whenAnInvestigatorEnters(codes.theHiddenChamber, advanceAct()),
      // The players may advance the act by hand while the app has no Chamber on the map; its back
      // then has nowhere to put the clues or Silas, so the players resolve it at the table.
      ifThereAre(
        eachInPlay({ code: codes.theHiddenChamber }),
        { min: 1 },
        whenAdvanced(
          forEachCard(eachInPlay({ typeCode: 'location' }), revealLocation(thatCard())),
          {
            type: 'MoveTokens',
            token: 'clue',
            amount: 'all',
            from: { card: eachInPlay({ typeCode: 'location' }) },
            to: { card: onlyCopy(codes.theHiddenChamber) },
          },
          {
            type: 'MoveTokens',
            token: 'clue',
            amount: 'all',
            from: { investigator: eachInvestigator() },
            to: { card: onlyCopy(codes.theHiddenChamber) },
          },
          spawnEnemyAt(setAsideCopy(codes.silasBishop), onlyCopy(codes.theHiddenChamber)),
        ),
      ),
    ],
  }),
  build.act({
    code: codes.theChamberOfTheBeast,
    name: 'The Chamber of the Beast',
    stage: 2,
    abilities: [
      whenEnemyDefeated(codes.silasBishop, endScenario(resolutions.killedSilas)),
      whenAdvanced(
        leadDecides(NECRONOMICON_DECISION, `${necronomicon}.prompt`, [
          {
            id: 'inPlay',
            label: `${necronomicon}.inPlay`,
            effects: [endScenario(resolutions.restoredSilas)],
          },
          {
            id: 'notInPlay',
            label: `${necronomicon}.notInPlay`,
            effects: [endScenario(resolutions.banishedSilas)],
          },
        ]),
      ),
    ],
  }),
  build.location({
    code: codes.villageCommons,
    name: 'Village Commons',
    shroud: 3,
    cluesPerInvestigator: 0,
    traits: ['Dunwich', 'Central'],
    symbol: 'plus',
    connectsTo: ['square', 'circle', 'moon'],
    actions: [resignAction()],
  }),
  villageLocation(bishopsBrook, { code: codes.bishopsBrook, shroud: 3, clues: 2 }),
  villageLocation(bishopsBrook, {
    code: codes.bishopsBrookAlone,
    shroud: 3,
    clues: 2,
    // "If there is an investigator at Bishop's Brook, other investigators cannot enter": the one
    // there can't enter it anyway.
    restrictions: [
      {
        cannot: 'moveInto',
        of: 'self',
        while: thereAre(eachInPlay({ itself: true, investigators: { min: 1 } }), { min: 1 }),
      },
    ],
  }),
  villageLocation(burnedRuins, { code: codes.burnedRuins, shroud: 3, clues: 3 }),
  villageLocation(burnedRuins, { code: codes.burnedRuinsDoom, shroud: 2, clues: 3 }),
  villageLocation(osbornsGeneralStore, {
    code: codes.osbornsGeneralStore,
    shroud: 2,
    clues: 1,
    perInvestigator: true,
    restrictions: [{ cannot: ['gain'], what: 'resources', of: 'investigatorsHere' }],
  }),
  villageLocation(osbornsGeneralStore, {
    code: codes.osbornsGeneralStoreItem,
    shroud: 3,
    clues: 1,
    perInvestigator: true,
  }),
  villageLocation(congregationalChurch, {
    code: codes.congregationalChurch,
    shroud: 1,
    clues: 1,
    perInvestigator: true,
  }),
  villageLocation(congregationalChurch, {
    code: codes.congregationalChurchResources,
    shroud: 2,
    clues: 1,
    perInvestigator: true,
  }),
  villageLocation(houseInTheReeds, {
    code: codes.houseInTheReeds,
    shroud: 2,
    clues: 1,
    perInvestigator: true,
    restrictions: [
      { cannot: ['play'], what: 'cards', cards: { types: ['event'] }, of: 'investigatorsHere' },
    ],
  }),
  villageLocation(houseInTheReeds, {
    code: codes.houseInTheReedsNightgaunt,
    shroud: 1,
    clues: 1,
    perInvestigator: true,
  }),
  villageLocation(schoolhouse, {
    code: codes.schoolhouse,
    shroud: 4,
    clues: 1,
    restrictions: [
      { cannot: ['commit'], what: 'cards', cards: { types: ['skill'] }, of: 'investigatorsHere' },
    ],
  }),
  villageLocation(schoolhouse, {
    code: codes.schoolhouseInvestigateOnly,
    shroud: 4,
    clues: 1,
    restrictions: [{ cannot: 'discoverClues', of: 'self', exceptByInvestigating: true }],
  }),
  build.location({
    code: codes.theHiddenChamber,
    name: 'The Hidden Chamber',
    singleSided: true,
    shroud: 3,
    cluesPerInvestigator: 0,
    traits: ['Dunwich'],
    victory: 2,
    abilities: [
      whenRevealed(...putIntoPlayConnectedToYourLocation(VILLAGE)),
      lastClueAdvancesTheAct,
    ],
    restrictions: [
      {
        cannot: 'moveInto',
        of: 'self',
        while: thereAre(eachInPlay({ itself: true, hosting: codes.keyToTheChamber }), { max: 0 }),
      },
    ],
  }),
  {
    code: codes.keyToTheChamber,
    name: 'Key to the Chamber',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Item'), trait('Key')],
    encounterCode: sets.bloodOnTheAltar,
    quantity: 1,
    // "Revelation – Take control of Key to the Chamber."
    abilities: [whenRevealed(takeControl())],
    // "[fast] If The Hidden Chamber is connected to your location: Attach Key to the Chamber to
    // The Hidden Chamber."
    actions: [
      {
        free: true,
        whileControlled: true,
        condition: thereAre(
          eachInPlay({ code: codes.theHiddenChamber, connectedTo: yourLocation() }),
          { min: 1 },
        ),
        effects: [attachTo(onlyCopy(codes.theHiddenChamber))],
      },
    ],
    ...picturesOf(codes.keyToTheChamber, 'front'),
  },
  build.enemy({
    code: codes.silasBishop,
    name: 'Silas Bishop',
    unique: true,
    traits: ['Monster', 'Abomination', 'Elite'],
    fight: 3,
    evade: 7,
    health: perInvestigator(6),
    damage: 2,
    horror: 2,
    victory: 2,
    keywords: [{ name: 'massive' }],
    restrictions: [{ cannot: 'attackOfOpportunity', of: 'self' }],
  }),
  {
    code: codes.zebulonWhateley,
    name: 'Zebulon Whateley',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Dunwich')],
    // His printed sanity isn't entered: no rule reads an ally's sanity yet.
    health: fixed(1),
    encounterCode: sets.bloodOnTheAltar,
    quantity: 1,
    ...picturesOf(codes.zebulonWhateley, 'front'),
  },
  {
    code: codes.earlSawyer,
    name: 'Earl Sawyer',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Dunwich')],
    // His printed sanity isn't entered: no rule reads an ally's sanity yet.
    health: fixed(3),
    encounterCode: sets.bloodOnTheAltar,
    quantity: 1,
    ...picturesOf(codes.earlSawyer, 'front'),
  },
  {
    code: codes.powderOfIbnGhazi,
    name: 'Powder of Ibn Ghazi',
    typeCode: 'asset',
    traits: [trait('Item')],
    encounterCode: sets.bloodOnTheAltar,
    quantity: 1,
    ...picturesOf(codes.powderOfIbnGhazi, 'front'),
  },
  build.treachery({
    code: codes.kidnapped,
    name: 'Kidnapped!',
    traits: [],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [
      { skill: 'willpower', difficulty: 4 },
      { skill: 'agility', difficulty: 4 },
    ],
    revelationWounds: [{ damage: 2, horror: 0 }],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.psychopompsSong,
    name: "Psychopomp's Song",
    traits: ['Omen'],
    quantity: 2,
    keywords: [{ name: 'surge' }, { name: 'peril' }],
    abilities: [whenRevealed(addToAnyThreatArea())],
    tokenReplacements: [
      {
        token: 'damage',
        onto: 'you',
        change: { kind: 'additional', amount: 2 },
        thenDiscardSelf: true,
      },
    ],
  }),
  build.treachery({
    code: codes.strangeSigns,
    name: 'Strange Signs',
    traits: ['Omen'],
    quantity: 2,
    abilities: [strangeSigns(oneOrTwoInvestigators, 1), strangeSigns(threeOrFourInvestigators, 2)],
  }),
  build.treachery({
    code: codes.rottingRemains,
    name: 'Rotting Remains',
    traits: ['Terror'],
    quantity: 3,
    abilities: [whenRevealed(skillTest('willpower', 3, { onFail: [forEachPoint(takeHorror(1))] }))],
  }),
  build.enemy({
    code: codes.servantOfManyMouths,
    name: 'Servant of Many Mouths',
    traits: ['Humanoid'],
    quantity: 3,
    fight: 3,
    evade: 1,
    health: fixed(2),
    damage: 2,
    horror: 0,
    keywords: [spawn('Any empty location'), { name: 'retaliate' }],
  }),
];

/**
 * The allies an earlier scenario may have kidnapped, each a potential sacrifice when the log says
 * so (`kidnapped`); their card data comes from the scenarios that hold them.
 */
export const KIDNAPPED_ALLIES = [
  { code: codes.drHenryArmitage, kidnapped: DUNWICH_STORY.henryArmitageKidnapped },
  { code: codes.professorWarrenRice, kidnapped: DUNWICH_STORY.warrenRiceKidnapped },
  { code: codes.drFrancisMorgan, kidnapped: DUNWICH_STORY.francisMorganKidnapped },
] as const;

/**
 * Every card the scenario plays with: its own, the kidnapped allies, the shared Dunwich sets,
 * Nightgaunts as The Midnight Masks plays it and Ancient Evils as the Core Set's scenarios do.
 */
export const bloodOnTheAltarCardDefs: readonly CardStats[] = [
  ...bloodOnTheAltarOwnCardDefs,
  ...[
    ...dunwichStoryCardDefs,
    ...extracurricularActivityCardDefs,
    ...theHouseAlwaysWinsCardDefs,
  ].filter((card) => KIDNAPPED_ALLIES.some(({ code }) => code === card.code)),
  ...dunwichEncounterCardDefs,
  ...theMidnightMasksCardDefs.filter((card) => card.encounterCode === sets.nightgaunts),
  ...theGatheringCardDefs.filter((card) => card.encounterCode === sets.ancientEvils),
];

/** Card data for Blood on the Altar; put it in the `EngineContext` to play it. */
export const bloodOnTheAltarCards: CardDb = cardDbFrom(bloodOnTheAltarCardDefs);
