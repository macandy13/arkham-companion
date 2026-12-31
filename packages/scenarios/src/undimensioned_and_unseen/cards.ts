import {
  atEndOfPhase,
  attachTo,
  cardCode,
  cardDbFrom,
  decisionId,
  eachEnemy,
  eachInPlay,
  eachInZone,
  encounterSetCode,
  endScenario,
  fixed,
  forEachCard,
  forEachInvestigator,
  forEachPoint,
  gainSurge,
  ifCondition,
  eachInvestigator,
  ifThereAre,
  lead,
  locationOf,
  mapId,
  move,
  moveEnemyTowards,
  placeDoomOnAgenda,
  playAreaOf,
  onChosen,
  whenEnemyDefeated,
  randomCard,
  resignAction,
  resolutionId,
  scenarioId,
  setAside,
  setAsideCopy,
  shuffleEncounterDiscard,
  skillTest,
  spawnEnemyAt,
  takeDamage,
  takeHorror,
  thatCard,
  thereAre,
  trait,
  whenAdvanced,
  whenRevealed,
  you,
  youMustEither,
  enemyAttacks,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardCode,
  type CardFilter,
  type CardDb,
  type CardStats,
  type GridCell,
  type LocationSymbol,
  type Modifier,
  type RelativeCard,
} from '@arkham/engine';
import { decisionTextKey, picturesOf, setBuilders } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { DUNWICH_SETS, dunwichEncounterCardDefs } from '../the_dunwich_legacy/encounter_sets';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { BLOOD_ON_THE_ALTAR_CODES } from '../blood_on_the_altar/cards';

/**
 * ArkhamDB encounter set codes of Undimensioned and Unseen, The Dunwich Legacy's Scenario V: its
 * own set and the sets its setup gathers (Whippoorwills, Beast Thralls and Dunwich from The
 * Dunwich Legacy, Striking Fear from the Core Set).
 */
export const UNDIMENSIONED_AND_UNSEEN_SETS = {
  undimensionedAndUnseen: encounterSetCode('undimensioned_and_unseen'),
  whippoorwills: DUNWICH_SETS.whippoorwills,
  beastThralls: DUNWICH_SETS.beastThralls,
  dunwich: DUNWICH_SETS.dunwich,
  strikingFear: GATHERING_SETS.strikingFear,
} as const;

/**
 * Codes of the scenario's own cards. Each location has two versions (`…Other`), one of which
 * setup puts into play at random; Powder of Ibn-Ghazi comes from Blood on the Altar.
 */
export const UNDIMENSIONED_AND_UNSEEN_CODES = {
  reference: cardCode('02236'),
  rampagingCreatures: cardCode('02237'),
  bidingItsTime: cardCode('02238'),
  horrorsUnleashed: cardCode('02239'),
  saracenicScript: cardCode('02240'),
  theyMustBeDestroyed: cardCode('02241'),
  dunwichVillage: cardCode('02242'),
  dunwichVillageOther: cardCode('02243'),
  coldSpringGlen: cardCode('02244'),
  coldSpringGlenOther: cardCode('02245'),
  tenAcreMeadow: cardCode('02246'),
  tenAcreMeadowOther: cardCode('02247'),
  blastedHeath: cardCode('02248'),
  blastedHeathOther: cardCode('02249'),
  whateleyRuins: cardCode('02250'),
  whateleyRuinsOther: cardCode('02251'),
  devilsHopYard: cardCode('02252'),
  devilsHopYardOther: cardCode('02253'),
  esotericFormula: cardCode('02254'),
  broodOfYogSothoth: cardCode('02255'),
  toweringBeasts: cardCode('02256'),
  ruinAndDestruction: cardCode('02257'),
  attractingAttention: cardCode('02258'),
  theCreaturesTracks: cardCode('02259'),
  powderOfIbnGhazi: BLOOD_ON_THE_ALTAR_CODES.powderOfIbnGhazi,
} as const;

/** The name the log lists under "Sacrificed to Yog-Sothoth" for Dr. Henry Armitage. */
const ARMITAGE = 'Dr. Henry Armitage';

/**
 * Undimensioned and Unseen's resolutions as the campaign guide numbers them: R1 some brood
 * escaped, R2 none did.
 */
export const UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS = {
  broodEscaped: resolutionId('R1'),
  broodEnded: resolutionId('R2'),
} as const;

/** The scenario's id. */
export const UNDIMENSIONED_AND_UNSEEN_ID = scenarioId('undimensioned-and-unseen');

/** The countryside around Dunwich, the scenario's map. */
export const COUNTRYSIDE = mapId('countryside');

/** Id of Towering Beasts' question: is the Brood it attached to at the drawer's location? */
export const TOWERING_BEASTS_DECISION = decisionId('undimensionedAndUnseen.toweringBeasts');

/** Id of The Creatures' Tracks' choice: 2 horror, or a set-aside Brood spawns. */
export const CREATURES_TRACKS_DECISION = decisionId('undimensionedAndUnseen.creaturesTracks');

const codes = UNDIMENSIONED_AND_UNSEEN_CODES;
const sets = UNDIMENSIONED_AND_UNSEEN_SETS;
const resolutions = UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS;
const build = setBuilders(sets.undimensionedAndUnseen);

/**
 * Where each location goes, as the campaign guide's placement page draws it in half-card rows:
 * Blasted Heath and Devil's Hop Yard on top, Dunwich Village and Ten-Acre Meadow a card below,
 * Whateley Ruins half a card lower on the right and Cold Spring Glen at the bottom. Half a card
 * rounds to the nearest grid cell.
 */
export const COUNTRYSIDE_CELLS = {
  blastedHeath: { column: 3, row: 0 },
  devilsHopYard: { column: 6, row: 0 },
  dunwichVillage: { column: 0, row: 3 },
  tenAcreMeadow: { column: 3, row: 3 },
  whateleyRuins: { column: 6, row: 5 },
  coldSpringGlen: { column: 3, row: 6 },
} as const satisfies Record<string, GridCell>;

/**
 * A Brood of Yog-Sothoth, by title rather than code: a copy is defined by its title (RR "Copy"),
 * and Return to Undimensioned and Unseen mixes four new versions in with the original.
 */
export const BROOD: CardFilter = { name: 'Brood of Yog-Sothoth' };

/** Every Brood of Yog-Sothoth in play. */
const eachBrood = eachEnemy(BROOD);

/** "Each investigator at the same location as a Brood of Yog-Sothoth" (Ruin and Destruction). */
const nearABrood = { withEnemy: BROOD } as const;

/** Every set-aside Brood of Yog-Sothoth. */
const setAsideBrood = eachInZone(setAside, BROOD);

/**
 * One of the set-aside Brood of Yog-Sothoth, picked at random: the copies of the original are
 * alike, and Return to Undimensioned and Unseen's rule asks for it ("If a Brood of Yog-Sothoth
 * would be put into play, it is chosen at random from among the set-aside versions").
 */
const aSetAsideBrood = randomCard(setAsideBrood);

/** "If there is a set-aside Brood of Yog-Sothoth". */
const aBroodIsSetAside: AbilityCondition = thereAre(setAsideBrood, { min: 1 });

/**
 * "A random location": one of the six locations in play, picked with the seeded RNG. The guide
 * shuffles the six versions setup left out and draws one, which comes to the same odds.
 */
const aRandomLocation: RelativeCard = randomCard(eachInPlay({ typeCode: 'location' }));

/** "Spawn 1 of the set-aside Brood of Yog-Sothoth enemies at a random location". */
// The Brood is chosen first, so that the location's random pick stays a pick of its own.
const spawnABroodAtRandom: AbilityEffect = onChosen(
  aSetAsideBrood,
  spawnEnemyAt(thatCard(), aRandomLocation),
);

/**
 * "Forced – At the end of the enemy phase: Move each Brood of Yog-Sothoth enemy once toward a
 * random location", on all three agendas: a location drawn for each Brood. A Brood engaged with an
 * investigator moves too, as a card effect moves it (`forced`).
 */
const broodRampage: Ability = atEndOfPhase(
  'enemy',
  forEachCard(eachBrood, moveEnemyTowards(thatCard(), aRandomLocation, { forced: true })),
);

/**
 * Agenda 2's reverse side: "Spawn 1 of the set-aside Brood of Yog-Sothoth enemies at the lead
 * investigator's location, if able. Then, each investigator at that location tests [agility] (4).
 * The newly spawned Brood of Yog-Sothoth makes an attack against each investigator who fails".
 * Both abilities read whether a Brood is set aside as the agenda advances, so the tests come only
 * with a spawn. The attacker is a Brood at the lead's location: the lead's pick when another stood
 * there already, both making the same attack.
 */
const noPlaceToHide: readonly Ability[] = [
  whenAdvanced(shuffleEncounterDiscard()),
  ifThereAre(
    setAsideBrood,
    { min: 1 },
    whenAdvanced(spawnEnemyAt(aSetAsideBrood, locationOf(lead()))),
  ),
  {
    ...forEachInvestigator(
      whenAdvanced(
        skillTest('agility', 4, {
          onFail: [
            enemyAttacks(
              {
                ref: 'pick',
                among: eachEnemy({ ...BROOD, at: locationOf(lead()) }),
                chooser: 'lead',
              },
              you(),
            ),
          ],
        }),
      ),
      { at: locationOf(lead()) },
    ),
    condition: aBroodIsSetAside,
  },
];

/**
 * Act 1's reverse side: "Each investigator puts into play 1 set-aside Esoteric Formula", and when
 * Dr. Armitage is listed under "Sacrificed to Yog-Sothoth", "Place 1 doom on the current agenda".
 */
const obtainingTheFormula: readonly Ability[] = [
  forEachInvestigator(whenAdvanced(move(setAsideCopy(codes.esotericFormula), playAreaOf(you())))),
  {
    ...whenAdvanced(placeDoomOnAgenda(1)),
    condition: {
      kind: 'story',
      story: {
        kind: 'listsName',
        key: DUNWICH_STORY.sacrificedToYogSothoth,
        name: ARMITAGE,
      },
    },
  },
];

/**
 * Act 2's objective, "If there are no copies of Brood of Yog-Sothoth in play or set aside,
 * advance", as the last of them is defeated.
 */
const theBroodIsEnded: Ability = {
  ...whenEnemyDefeated(BROOD, endScenario(resolutions.broodEnded)),
  condition: {
    kind: 'allOf',
    conditions: [thereAre(eachInPlay(BROOD), { max: 0 }), thereAre(setAsideBrood, { max: 0 })],
  },
};

/** What both versions of a countryside location print alike, read from the cards' pictures. */
interface CountrysideLocation {
  name: string;
  symbol: LocationSymbol;
  connectsTo: readonly LocationSymbol[];
  modifiers?: readonly Modifier[];
}

/**
 * One version of a countryside location: both print the same symbols, on both sides, and the same
 * constant ability where the location has one; the clues are fixed unless `perInvestigator` says
 * otherwise.
 */
function countrysideLocation(
  location: CountrysideLocation,
  version: {
    code: CardCode;
    shroud: number;
    clues: number;
    perInvestigator?: true;
    resign?: true;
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
    ...(location.modifiers && { modifiers: location.modifiers }),
    ...(version.resign && { actions: [resignAction()] }),
  });
  return version.perInvestigator ? stats : { ...stats, clues: fixed(version.clues) };
}

const dunwichVillage: CountrysideLocation = {
  name: 'Dunwich Village',
  symbol: 'circle',
  connectsTo: ['triangle', 'square', 'diamond'],
};
const coldSpringGlen: CountrysideLocation = {
  name: 'Cold Spring Glen',
  symbol: 'triangle',
  connectsTo: ['circle', 'diamond', 'plus'],
  modifiers: [{ value: 'evade', of: 'enemiesHere', by: -1 }],
};
const tenAcreMeadow: CountrysideLocation = {
  name: 'Ten-Acre Meadow',
  symbol: 'diamond',
  connectsTo: ['circle', 'triangle', 'plus'],
};
const blastedHeath: CountrysideLocation = {
  name: 'Blasted Heath',
  symbol: 'square',
  connectsTo: ['circle', 'hourglass'],
};
const whateleyRuins: CountrysideLocation = {
  name: 'Whateley Ruins',
  symbol: 'plus',
  connectsTo: ['triangle', 'diamond', 'hourglass'],
  modifiers: [{ value: 'willpower', of: 'investigatorsHere', by: -1 }],
};
const devilsHopYard: CountrysideLocation = {
  name: "Devil's Hop Yard",
  symbol: 'hourglass',
  connectsTo: ['square', 'plus'],
};

const toweringBeasts = decisionTextKey(TOWERING_BEASTS_DECISION);
const creaturesTracks = decisionTextKey(CREATURES_TRACKS_DECISION);

/**
 * The scenario's own cards as printed, entered by hand from ArkhamDB, with the locations'
 * connection symbols read from their pictures. Rules are printed values, keywords, Dunwich
 * Village's resign, Cold Spring Glen's -1 evade and Whateley Ruins' -1 willpower, each agenda
 * moving every Brood toward a random location at the end of the enemy phase, agendas 1 and 2
 * spawning a set-aside Brood (at a random location, at the lead's location with agility tests and
 * attacks), agenda 3's +1 fight and evade for Abominations, act 1's clues spent at Whateley Ruins
 * and its Esoteric Formulas (and doom when Armitage was sacrificed), act 2 ending the game with R2
 * once no Brood is in play or set aside, Towering Beasts attaching to a Brood, Attracting
 * Attention moving each Brood toward the drawer and The Creatures' Tracks' choice. By hand, from
 * the cards' details:
 * - Brood of Yog-Sothoth being damaged and attacked only with Esoteric Formula, and the Formula's
 *   fight with willpower and its bonus per clue (the players' attack at the table);
 * - the locations' actions that place clues on an Abomination, Ten-Acre Meadow's clue on an
 *   enemy, Blasted Heath's damage at the end of a turn, the second Dunwich Village's and Whateley
 *   Ruins' Brood moves and the second Cold Spring Glen's test when it is drawn as the random
 *   location.
 */
const undimensionedAndUnseenOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.rampagingCreatures,
    name: 'Rampaging Creatures',
    stage: 1,
    doom: 5,
    abilities: [
      broodRampage,
      whenAdvanced(shuffleEncounterDiscard()),
      ifThereAre(setAsideBrood, { min: 1 }, whenAdvanced(spawnABroodAtRandom)),
    ],
  }),
  build.agenda({
    code: codes.bidingItsTime,
    name: 'Biding Its Time',
    stage: 2,
    doom: 6,
    abilities: [broodRampage, ...noPlaceToHide],
  }),
  build.agenda({
    code: codes.horrorsUnleashed,
    name: 'Horrors Unleashed',
    stage: 3,
    doom: 7,
    abilities: [broodRampage, whenAdvanced(endScenario(resolutions.broodEscaped))],
    modifiers: [
      { value: 'fight', of: 'eachEnemy', by: 1, matching: { trait: trait('Abomination') } },
      { value: 'evade', of: 'eachEnemy', by: 1, matching: { trait: trait('Abomination') } },
    ],
  }),
  build.act({
    code: codes.saracenicScript,
    name: 'Saracenic Script',
    stage: 1,
    cluesPerInvestigator: 2,
    spentAt: [codes.whateleyRuins, codes.whateleyRuinsOther],
    abilities: obtainingTheFormula,
  }),
  build.act({
    code: codes.theyMustBeDestroyed,
    name: 'They Must Be Destroyed!',
    stage: 2,
    abilities: [theBroodIsEnded],
  }),
  countrysideLocation(dunwichVillage, {
    code: codes.dunwichVillage,
    shroud: 3,
    clues: 1,
    resign: true,
  }),
  countrysideLocation(dunwichVillage, {
    code: codes.dunwichVillageOther,
    shroud: 2,
    clues: 3,
    resign: true,
  }),
  countrysideLocation(coldSpringGlen, { code: codes.coldSpringGlen, shroud: 3, clues: 2 }),
  countrysideLocation(coldSpringGlen, { code: codes.coldSpringGlenOther, shroud: 2, clues: 0 }),
  countrysideLocation(tenAcreMeadow, { code: codes.tenAcreMeadow, shroud: 3, clues: 1 }),
  countrysideLocation(tenAcreMeadow, { code: codes.tenAcreMeadowOther, shroud: 2, clues: 3 }),
  countrysideLocation(blastedHeath, { code: codes.blastedHeath, shroud: 4, clues: 3 }),
  countrysideLocation(blastedHeath, { code: codes.blastedHeathOther, shroud: 3, clues: 2 }),
  countrysideLocation(whateleyRuins, {
    code: codes.whateleyRuins,
    shroud: 3,
    clues: 2,
    perInvestigator: true,
  }),
  countrysideLocation(whateleyRuins, {
    code: codes.whateleyRuinsOther,
    shroud: 2,
    clues: 2,
    perInvestigator: true,
  }),
  countrysideLocation(devilsHopYard, { code: codes.devilsHopYard, shroud: 1, clues: 2 }),
  countrysideLocation(devilsHopYard, {
    code: codes.devilsHopYardOther,
    shroud: 2,
    clues: 1,
    perInvestigator: true,
  }),
  {
    code: codes.esotericFormula,
    name: 'Esoteric Formula',
    typeCode: 'asset',
    traits: [trait('Spell')],
    encounterCode: sets.undimensionedAndUnseen,
    quantity: 4,
    ...picturesOf(codes.esotericFormula, 'front'),
  },
  build.enemy({
    code: codes.broodOfYogSothoth,
    name: 'Brood of Yog-Sothoth',
    traits: ['Monster', 'Abomination'],
    quantity: 5,
    fight: 6,
    evade: 3,
    health: { fixed: 1, perInvestigator: 1 },
    damage: 2,
    horror: 2,
    victory: 1,
    keywords: [{ name: 'massive' }],
  }),
  build.treachery({
    code: codes.toweringBeasts,
    name: 'Towering Beasts',
    traits: [],
    quantity: 4,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(attachTo({ ref: 'pick', among: eachBrood, chooser: 'you' })),
      // An ability's condition is read as its window opens, before the pick above, and no effect
      // can branch on where the picked card stands; so the drawer says whether it was the Brood at
      // their location, asked only while a Brood is there at all.
      ifThereAre(
        eachEnemy({ ...BROOD, at: { ref: 'windowLocation' } }),
        { min: 1 },
        whenRevealed(
          youMustEither(TOWERING_BEASTS_DECISION, `${toweringBeasts}.prompt`, [
            { id: 'here', label: `${toweringBeasts}.here`, effects: [takeDamage(1)] },
            { id: 'elsewhere', label: `${toweringBeasts}.elsewhere`, effects: [] },
          ]),
        ),
      ),
    ],
    modifiers: [
      { value: 'fight', of: 'host', by: 1 },
      { value: 'health', of: 'host', by: 1 },
    ],
  }),
  build.treachery({
    code: codes.ruinAndDestruction,
    name: 'Ruin and Destruction',
    traits: ['Hazard'],
    quantity: 3,
    abilities: [
      ifCondition(thereAre(eachInvestigator(nearABrood), { max: 0 }), whenRevealed(gainSurge())),
      forEachInvestigator(
        whenRevealed(skillTest('agility', 3, { onFail: [forEachPoint(takeDamage(1))] })),
        nearABrood,
      ),
    ],
  }),
  build.treachery({
    code: codes.attractingAttention,
    name: 'Attracting Attention',
    traits: [],
    quantity: 2,
    keywords: [{ name: 'surge' }],
    abilities: [
      whenRevealed(forEachCard(eachBrood, moveEnemyTowards(thatCard(), { ref: 'windowLocation' }))),
    ],
  }),
  build.treachery({
    code: codes.theCreaturesTracks,
    name: "The Creatures' Tracks",
    traits: ['Terror'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        youMustEither(CREATURES_TRACKS_DECISION, `${creaturesTracks}.prompt`, [
          { id: 'horror', label: `${creaturesTracks}.horror`, effects: [takeHorror(2)] },
          {
            id: 'spawn',
            label: `${creaturesTracks}.spawn`,
            when: aBroodIsSetAside,
            effects: [spawnABroodAtRandom],
          },
        ]),
      ),
    ],
  }),
];

/**
 * Every card the scenario plays with: its own, the shared Dunwich sets, Striking Fear as the Core
 * Set's scenarios play it.
 */
export const undimensionedAndUnseenCardDefs: readonly CardStats[] = [
  ...undimensionedAndUnseenOwnCardDefs,
  ...dunwichEncounterCardDefs,
  ...theGatheringCardDefs.filter((card) => card.encounterCode === sets.strikingFear),
];

/** Card data for Undimensioned and Unseen; put it in the `EngineContext` to play it. */
export const undimensionedAndUnseenCards: CardDb = cardDbFrom(undimensionedAndUnseenCardDefs);
