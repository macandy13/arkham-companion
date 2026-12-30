import {
  you,
  addToAnyThreatArea,
  whenRevealed,
  takeHorror,
  statOf,
  skillTest,
  plusDifficultyPer,
  cardCode,
  afterEngaging,
  afterEvadingSuccessfully,
  cardDbFrom,
  decisionId,
  defeatEachInvestigator,
  discardFromHand,
  eachInvestigator,
  eachInZone,
  encounterDeck,
  encounterSetCode,
  endScenario,
  fixed,
  forEachCard,
  GRID_CELLS_PER_CARD,
  haunted,
  ifCondition,
  loseActions,
  loseResources,
  mapId,
  move,
  onlyCopy,
  putLocationIntoPlay,
  resignAction,
  resolutionId,
  revealLocation,
  setAside,
  setAsideCopy,
  shuffleEncounterDiscard,
  shuffleSetAsideIntoEncounterDeck,
  spawnEnemyAt,
  takeDamage,
  thatCard,
  thereAre,
  trait,
  whenAdvanced,
  youMustEither,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardCode,
  type CardDb,
  type CardStats,
  type GridCell,
  logSays,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import { DEATHS_DOORSTEP_CODES, deathsDoorstepOwnCardDefs } from '../at_deaths_doorstep/cards';
import {
  TWILIGHT_ESTATE_CODES,
  TWILIGHT_ESTATE_SETS,
  twilightEstateCardDefs,
} from '../disappearance_at_the_twilight_estate/cards';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import {
  WITCHING_HOUR_CODES,
  WITCHING_HOUR_SETS,
  witchingHourCardDefs,
} from '../the_witching_hour/cards';
import { CIRCLE_STORY } from '../the_circle_undone/story';

/**
 * ArkhamDB encounter set codes of Union and Disillusion, The Circle Undone's sixth scenario: its
 * own set, the prologue's Inexorable Fate, Realm of Death, Spectral Predators and The Watcher, The
 * Witching Hour's Anette's Coven, At Death's Doorstep's Silver Twilight Lodge, and the Core Set's
 * Ancient Evils and Chilling Cold.
 */
export const UNION_AND_DISILLUSION_SETS = {
  unionAndDisillusion: encounterSetCode('union_and_disillusion'),
  inexorableFate: TWILIGHT_ESTATE_SETS.inexorableFate,
  realmOfDeath: TWILIGHT_ESTATE_SETS.realmOfDeath,
  spectralPredators: TWILIGHT_ESTATE_SETS.spectralPredators,
  theWatcher: TWILIGHT_ESTATE_SETS.theWatcher,
  anettesCoven: WITCHING_HOUR_SETS.anettesCoven,
  silverTwilightLodge: encounterSetCode('silver_twilight_lodge'),
  ancientEvils: GATHERING_SETS.ancientEvils,
  chillingCold: GATHERING_SETS.chillingCold,
} as const;

/** ArkhamDB card codes of the cards Union and Disillusion's definition refers to by name. */
export const UNION_AND_DISILLUSION_CODES = {
  reference: cardCode('05238'),
  theLovers: cardCode('05239'),
  crossroadsOfFate: cardCode('05240'),
  theUnvisitedIsle: cardCode('05241'),
  fatedSouls: cardCode('05242'),
  beyondTheMistOne: cardCode('05243'),
  beyondTheMistTwo: cardCode('05244'),
  beyondTheMistThree: cardCode('05245'),
  beyondTheMistFour: cardCode('05246'),
  theBindingRite: cardCode('05247'),
  theBrokenRite: cardCode('05248'),
  miskatonicRiver: cardCode('05249'),
  forbiddingShore: cardCode('05250'),
  standingStones: cardCode('05251'),
  mistyClearing: cardCode('05252'),
  forsakenWoods: cardCode('05253'),
  mossCoveredSteps: cardCode('05254'),
  hauntedSpring: cardCode('05255'),
  decayedWillow: cardCode('05256'),
  theGeistTrap: cardCode('05257'),
  gavriellaMizrah: cardCode('05258'),
  jeromeDavids: cardCode('05259'),
  pennyWhite: cardCode('05260'),
  valentinoRivas: cardCode('05261'),
  gavriellasFate: cardCode('05262'),
  jeromesFate: cardCode('05263'),
  pennysFate: cardCode('05264'),
  valentinosFate: cardCode('05265'),
  gavriellasGeist: cardCode('05262b'),
  jeromesGeist: cardCode('05263b'),
  pennysGeist: cardCode('05264b'),
  valentinosGeist: cardCode('05265b'),
  whippoorwill: cardCode('05266'),
  eagerForDeath: cardCode('05268'),
  markedForDeath: cardCode('05271'),
  watchersGaze: cardCode('05272'),
  theSpectralWatcher: TWILIGHT_ESTATE_CODES.theSpectralWatcher,
  watchersGrasp: DEATHS_DOORSTEP_CODES.watchersGrasp,
  anetteMason: WITCHING_HOUR_CODES.anetteMason,
  covenInitiate: cardCode('05090'),
  josefMeiger: DEATHS_DOORSTEP_CODES.josefMeiger,
  lodgeNeophyte: DEATHS_DOORSTEP_CODES.lodgeNeophyte,
} as const;

/** The missing persons' Geist enemies, the backs of their Fate cards, which never join the deck. */
export const FATE_GEISTS: readonly CardCode[] = [
  UNION_AND_DISILLUSION_CODES.gavriellasGeist,
  UNION_AND_DISILLUSION_CODES.jeromesGeist,
  UNION_AND_DISILLUSION_CODES.pennysGeist,
  UNION_AND_DISILLUSION_CODES.valentinosGeist,
];

/** The six Unvisited Isles, of which setup puts 2 into play at random and sets the rest aside. */
export const UNVISITED_ISLES: readonly CardCode[] = [
  UNION_AND_DISILLUSION_CODES.standingStones,
  UNION_AND_DISILLUSION_CODES.mistyClearing,
  UNION_AND_DISILLUSION_CODES.forsakenWoods,
  UNION_AND_DISILLUSION_CODES.mossCoveredSteps,
  UNION_AND_DISILLUSION_CODES.hauntedSpring,
  UNION_AND_DISILLUSION_CODES.decayedWillow,
];

/**
 * The four missing persons' story assets and their Fate story cards, which setup keeps for the
 * ones still in the Missing Persons section (the players remove the others by hand).
 */
export const MISSING_PERSONS_CARDS: readonly CardCode[] = [
  UNION_AND_DISILLUSION_CODES.gavriellaMizrah,
  UNION_AND_DISILLUSION_CODES.jeromeDavids,
  UNION_AND_DISILLUSION_CODES.pennyWhite,
  UNION_AND_DISILLUSION_CODES.valentinoRivas,
  UNION_AND_DISILLUSION_CODES.gavriellasFate,
  UNION_AND_DISILLUSION_CODES.jeromesFate,
  UNION_AND_DISILLUSION_CODES.pennysFate,
  UNION_AND_DISILLUSION_CODES.valentinosFate,
];

/**
 * Union and Disillusion's resolutions as the campaign guide numbers them: R1 the Binding Rite (act
 * 4 for the Lodge), R2 and R3 the answers to Carl Sanford's question R1 asks, R4 the Broken Rite
 * (act 4 for the coven), R5 the investigators' flight (agenda 2, or no resolution), R6 and R7 the
 * two outcomes R5 compares the log for, R8 the ending R3, R4, R6 and R7 lead to.
 */
export const UNION_AND_DISILLUSION_RESOLUTIONS = {
  bindingRite: resolutionId('R1'),
  lodgeWins: resolutionId('R2'),
  sanfordTrickedYou: resolutionId('R3'),
  brokenRite: resolutionId('R4'),
  fled: resolutionId('R5'),
  sanfordPrevails: resolutionId('R6'),
  anettePossessed: resolutionId('R7'),
} as const;

/** The islands in the Miskatonic River, the scenario's map. */
export const UNVISITED_ISLE_MAP = mapId('unvisited_isle');

const oneCard = GRID_CELLS_PER_CARD;

/**
 * Where The Geist-Trap goes when act 2's back puts it into play: between the two Unvisited Isles
 * the setup places, which it connects to. The guide's layout shows only the setup's locations.
 */
export const GEIST_TRAP_CELL: GridCell = { column: oneCard, row: 2 * oneCard };

const sets = UNION_AND_DISILLUSION_SETS;
const codes = UNION_AND_DISILLUSION_CODES;
const build = setBuilders(sets.unionAndDisillusion);

/** The Forbidding Shore's haunted ability: lose 1 action, or lose 2 resources. */
export const FORBIDDING_SHORE_DECISION = decisionId('unionAndDisillusion.forbiddingShore');
const forbiddingShoreKey = 'scenario.unionAndDisillusion.forbiddingShore';
const woods = ['Woods'];

/** "If the witches' spell was broken" (`false` records that it was cast). */
const spellBroken: AbilityCondition = logSays(CIRCLE_STORY.witchesSpellWasBroken);

/** "If the witches' spell was cast." */
const spellCast: AbilityCondition = {
  kind: 'story',
  story: { kind: 'flag', key: CIRCLE_STORY.witchesSpellWasBroken, value: false },
};

/** "If Josef is alive and well." */
const josefIsAlive: AbilityCondition = logSays(CIRCLE_STORY.josefIsAlive);

/** "1 … (2 instead if there are 3 or 4 investigators in the game)": the smaller count. */
const oneOrTwoInvestigators = thereAre(eachInvestigator(), { max: 2 });
/** The larger count of the same sentence. */
const threeOrFourInvestigators = thereAre(eachInvestigator(), { min: 3 });

/**
 * "Spawn 1 set-aside [enemy] at The Geist-Trap (2 instead if there are 3 or 4 investigators in the
 * game)": two abilities whose conditions exclude each other, in the act's list of abilities.
 */
function spawnOneOrTwoAtTheGeistTrap(code: CardCode, only?: AbilityCondition): Ability[] {
  const spawnOne = spawnEnemyAt(setAsideCopy(code), onlyCopy(codes.theGeistTrap));
  const withOnly = (count: AbilityCondition): AbilityCondition =>
    only === undefined ? count : { kind: 'allOf', conditions: [only, count] };
  return [
    ifCondition(withOnly(oneOrTwoInvestigators), whenAdvanced(spawnOne)),
    ifCondition(withOnly(threeOrFourInvestigators), whenAdvanced(spawnOne, spawnOne)),
  ];
}

/**
 * The start of each version of act 3's back: "Reveal The Geist-Trap location. Move each
 * investigator at an Unvisited Isle location to The Geist-Trap."
 */
const toTheGeistTrap: Ability = whenAdvanced(revealLocation(onlyCopy(codes.theGeistTrap)), {
  type: 'MoveInvestigator',
  investigatorId: { ref: 'eachInvestigator', atLocationWith: { name: 'Unvisited Isle' } },
  to: onlyCopy(codes.theGeistTrap),
  ignoreConnections: true,
});

/**
 * "Shuffle each remaining set-aside [cards] into the encounter deck, along with the encounter
 * discard pile", as one shuffle: the discard pile goes in first, then each card moves in
 * shuffled, since a card is not shuffled into an empty deck on its own.
 */
function shuffleRemainingIntoEncounterDeck(cards: Parameters<typeof eachInZone>[1]): Ability {
  return whenAdvanced(
    shuffleEncounterDiscard(),
    forEachCard(eachInZone(setAside, cards), move(thatCard(), encounterDeck, 'shuffled')),
  );
}

/** The Silver Twilight Lodge set's cards, by name, which act 3 (v. III and IV) shuffles in. */
const SILVER_TWILIGHT_LODGE_NAMES = [
  'Lodge Neophyte',
  'Keeper of Secrets',
  'Mysteries of the Lodge',
];

/** "If Josef is alive and well, spawn the set-aside Josef Meiger enemy at The Geist-Trap." */
const josefSpawns: Ability = ifCondition(
  josefIsAlive,
  whenAdvanced(spawnEnemyAt(setAsideCopy(codes.josefMeiger), onlyCopy(codes.theGeistTrap))),
);

/** An act 3 version: its own front name and the abilities its back adds after `toTheGeistTrap`. */
export function beyondTheMist(
  code: CardCode,
  version: string,
  back: readonly Ability[],
): CardStats {
  return {
    ...build.act({ code, name: `Beyond the Mist (v. ${version})`, stage: 3 }),
    abilities: [toTheGeistTrap, ...back],
  };
}

/**
 * An Unvisited Isle: the six print the same name, shroud aside; the subtitle under it (Standing
 * Stones, Misty Clearing, …) and the circle action's test tell them apart on the card.
 */
function unvisitedIsle(code: CardCode, shroud: number): CardStats {
  return build.location({
    code,
    name: 'Unvisited Isle',
    shroud,
    cluesPerInvestigator: 2,
    victory: 1,
    traits: woods,
    symbol: 'tilde',
    connectsTo: ['tilde', 'moon', 'plus'],
  });
}

/** A missing person's Fate story card, whose back is that person's Geist enemy. */
function fate(code: CardCode, name: string, back: CardCode): CardStats {
  return {
    code,
    name,
    typeCode: 'story',
    traits: [],
    encounterCode: sets.unionAndDisillusion,
    quantity: 1,
    ...picturesOf(code, 'front'),
    back,
  };
}

/** A missing person's story asset, which one investigator may add to their deck after R8. */
function missingPerson(
  code: CardCode,
  name: string,
  traits: readonly string[],
  health: number,
): CardStats {
  return {
    code,
    name,
    typeCode: 'asset',
    traits: traits.map(trait),
    health: fixed(health),
    encounterCode: sets.unionAndDisillusion,
    quantity: 1,
    unique: true,
    ...picturesOf(code, 'front'),
  };
}

const geist = ['Humanoid', 'Geist', 'Spectral', 'Elite'];

/** Act 2's back after its spawn and shuffle: The Geist-Trap comes into play. */
const geistTrapIntoPlay: readonly AbilityEffect[] = putLocationIntoPlay(
  codes.theGeistTrap,
  UNVISITED_ISLE_MAP,
  { at: GEIST_TRAP_CELL },
);

/**
 * Union and Disillusion's own cards as printed, entered by hand from ArkhamDB, with the connection
 * symbols read from the card pictures. Rules are the printed values and keywords, the agendas'
 * doom and the acts' clue thresholds, the Miskatonic River's resign action, The Geist-Trap's "You
 * cannot enter" while unrevealed, agenda 1's shuffle of the discard pile, agenda 2's defeat with 1
 * physical trauma (no resolution leads to R5), act 2's back but for returning the locations, each
 * act 3 version's back but for v. II's chaos bag change and v. III's and IV's parley ban, act 4's
 * two ends (R1, R4), the forced abilities of the three Geists of the missing persons, the
 * Whippoorwill's -1 to each skill at its location, Eager for Death and Marked for Death, and the
 * Forbidding Shore's haunted ability. By hand, from the cards' texts: every circle action and
 * brazier, the Unvisited Isles' and The Geist-Trap's haunted abilities, the
 * Unvisited Isles' entry restriction by the Forbidding Shore's brazier, The Geist-Trap's retaliate
 * for The Spectral Watcher, agenda 1's stolen souls, act 1's back (an isle in front of each
 * investigator, the Fate cards), act 2's "cannot leave", the objectives and fast abilities of
 * acts 3 and 4, v. II's removal of each [cultist] token (R8 reminds of it), the enemies' other
 * abilities and every other treachery.
 */
export const unionAndDisillusionOwnCardDefs: readonly CardStats[] = [
  {
    ...build.agenda({ code: codes.theLovers, name: 'THE LOVERS · VI', stage: 1, doom: 8 }),
    abilities: [whenAdvanced(shuffleEncounterDiscard())],
  },
  {
    ...build.agenda({
      code: codes.crossroadsOfFate,
      name: 'Crossroads of Fate',
      stage: 2,
      doom: 10,
    }),
    abilities: [
      // "→R5" is also what the game gives when everyone is defeated (no resolution), so the
      // defeat alone ends it; an `EndScenario` first would leave the defeats and trauma unplayed.
      whenAdvanced(defeatEachInvestigator({ trauma: 'physical' })),
    ],
  },
  build.act({
    code: codes.theUnvisitedIsle,
    name: 'The Unvisited Isle',
    stage: 1,
    cluesPerInvestigator: 3,
  }),
  {
    ...build.act({
      code: codes.fatedSouls,
      name: 'Fated Souls',
      stage: 2,
      cluesPerInvestigator: 2,
    }),
    abilities: [
      whenAdvanced(
        spawnEnemyAt(setAsideCopy(codes.theSpectralWatcher), onlyCopy(codes.miskatonicRiver)),
        // The discard pile goes in first: a card is not shuffled into an empty deck on its own.
        shuffleEncounterDiscard(),
        ...shuffleSetAsideIntoEncounterDeck([
          codes.watchersGrasp,
          codes.watchersGrasp,
          codes.watchersGaze,
        ]),
        ...geistTrapIntoPlay,
      ),
    ],
  },
  beyondTheMist(codes.beyondTheMistOne, 'I', [
    ifCondition(
      spellCast,
      whenAdvanced(spawnEnemyAt(setAsideCopy(codes.anetteMason), onlyCopy(codes.theGeistTrap))),
    ),
    ...spawnOneOrTwoAtTheGeistTrap(codes.covenInitiate, spellBroken),
    shuffleRemainingIntoEncounterDeck({ trait: trait('Witch'), typeCode: 'enemy' }),
  ]),
  beyondTheMist(codes.beyondTheMistTwo, 'II', []),
  beyondTheMist(codes.beyondTheMistThree, 'III', [
    ...spawnOneOrTwoAtTheGeistTrap(codes.lodgeNeophyte),
    shuffleRemainingIntoEncounterDeck({ name: SILVER_TWILIGHT_LODGE_NAMES }),
    josefSpawns,
  ]),
  beyondTheMist(codes.beyondTheMistFour, 'IV', [
    shuffleRemainingIntoEncounterDeck({ name: SILVER_TWILIGHT_LODGE_NAMES }),
    josefSpawns,
  ]),
  {
    ...build.act({ code: codes.theBindingRite, name: 'The Binding Rite', stage: 4 }),
    abilities: [whenAdvanced(endScenario(UNION_AND_DISILLUSION_RESOLUTIONS.bindingRite))],
  },
  {
    ...build.act({ code: codes.theBrokenRite, name: 'The Broken Rite', stage: 4 }),
    abilities: [whenAdvanced(endScenario(UNION_AND_DISILLUSION_RESOLUTIONS.brokenRite))],
  },
  {
    ...build.location({
      code: codes.miskatonicRiver,
      name: 'Miskatonic River',
      shroud: 5,
      cluesPerInvestigator: 0,
      traits: ['River'],
      symbol: 'triangle',
      connectsTo: ['moon'],
    }),
    actions: [resignAction()],
  },
  build.location({
    code: codes.forbiddingShore,
    name: 'Forbidding Shore',
    shroud: 3,
    cluesPerInvestigator: 1,
    traits: woods,
    symbol: 'moon',
    connectsTo: ['triangle', 'tilde'],
    abilities: [
      haunted(
        youMustEither(FORBIDDING_SHORE_DECISION, `${forbiddingShoreKey}.prompt`, [
          { id: 'action', label: `${forbiddingShoreKey}.action`, effects: [loseActions(1)] },
          {
            id: 'resources',
            label: `${forbiddingShoreKey}.resources`,
            effects: [loseResources(2)],
          },
        ]),
      ),
    ],
  }),
  unvisitedIsle(codes.standingStones, 3),
  unvisitedIsle(codes.mistyClearing, 1),
  unvisitedIsle(codes.forsakenWoods, 2),
  unvisitedIsle(codes.mossCoveredSteps, 4),
  unvisitedIsle(codes.hauntedSpring, 2),
  unvisitedIsle(codes.decayedWillow, 4),
  build.location({
    code: codes.theGeistTrap,
    name: 'The Geist-Trap',
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    traits: [...woods, 'Spectral'],
    symbol: 'plus',
    connectsTo: ['tilde'],
    restrictions: [{ cannot: 'moveInto', of: 'self', unrevealed: true }],
  }),
  missingPerson(codes.gavriellaMizrah, 'Gavriella Mizrah', ['Ally', 'Veteran'], 4),
  missingPerson(codes.jeromeDavids, 'Jerome Davids', ['Ally', 'Assistant'], 1),
  missingPerson(codes.pennyWhite, 'Penny White', ['Ally', 'Assistant'], 3),
  missingPerson(codes.valentinoRivas, 'Valentino Rivas', ['Ally', 'Socialite'], 2),
  fate(codes.gavriellasFate, "Gavriella's Fate", codes.gavriellasGeist),
  build.enemy({
    code: codes.gavriellasGeist,
    name: 'Gavriella Mizrah',
    traits: geist,
    unique: true,
    fight: 5,
    evade: 2,
    health: fixed(4),
    damage: 2,
    horror: 0,
    victory: 0,
    keywords: [{ name: 'alert' }, { name: 'hunter' }],
  }),
  fate(codes.jeromesFate, "Jerome's Fate", codes.jeromesGeist),
  build.enemy({
    code: codes.jeromesGeist,
    name: 'Jerome Davids',
    traits: geist,
    unique: true,
    fight: 4,
    evade: 4,
    health: fixed(4),
    damage: 1,
    horror: 1,
    victory: 0,
    keywords: [{ name: 'hunter' }],
    abilities: [afterEngaging(discardFromHand(2))],
  }),
  fate(codes.pennysFate, "Penny's Fate", codes.pennysGeist),
  build.enemy({
    code: codes.pennysGeist,
    name: 'Penny White',
    traits: geist,
    unique: true,
    fight: 4,
    evade: 3,
    health: fixed(5),
    damage: 0,
    horror: 2,
    victory: 0,
    keywords: [{ name: 'hunter' }],
    abilities: [afterEvadingSuccessfully(takeDamage(1))],
  }),
  fate(codes.valentinosFate, "Valentino's Fate", codes.valentinosGeist),
  build.enemy({
    code: codes.valentinosGeist,
    name: 'Valentino Rivas',
    traits: geist,
    unique: true,
    fight: 3,
    evade: 4,
    health: fixed(5),
    damage: 1,
    horror: 1,
    victory: 0,
    keywords: [{ name: 'hunter' }, { name: 'retaliate' }],
    abilities: [afterEngaging(loseResources(2))],
  }),
  build.enemy({
    code: codes.whippoorwill,
    name: 'Whippoorwill',
    traits: ['Creature'],
    quantity: 3,
    fight: 2,
    evade: 4,
    health: fixed(1),
    damage: 0,
    horror: 1,
    keywords: [{ name: 'aloof' }, { name: 'hunter' }],
    modifiers: (['willpower', 'intellect', 'combat', 'agility'] as const).map((skill) => ({
      value: skill,
      of: 'investigatorsHere',
      by: -1,
    })),
  }),
  build.enemy({
    code: '05267',
    name: 'Spectral Raven',
    traits: ['Creature', 'Spectral'],
    quantity: 2,
    fight: 2,
    evade: 2,
    health: fixed(2),
    damage: 1,
    horror: 1,
    keywords: [
      { name: 'prey', detail: 'Lowest [intellect]' },
      { name: 'alert' },
      { name: 'hunter' },
      { name: 'retaliate' },
    ],
  }),
  build.treachery({
    code: codes.eagerForDeath,
    name: 'Eager for Death',
    traits: ['Omen'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('willpower', 2, {
          difficultyChanges: [plusDifficultyPer(statOf(you(), 'damage'))],
          onFail: [takeHorror(2)],
        }),
      ),
    ],
  }),
  build.treachery({
    code: '05269',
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
    code: '05270',
    name: 'Death Approaches',
    traits: ['Terror'],
    quantity: 2,
    keywords: [{ name: 'surge' }, { name: 'peril' }],
    abilities: [whenRevealed(addToAnyThreatArea())],
    tokenReplacements: [
      {
        token: 'horror',
        onto: 'you',
        change: { kind: 'additional', amount: 2 },
        thenDiscardSelf: true,
      },
    ],
  }),
  build.treachery({
    code: codes.markedForDeath,
    name: 'Marked for Death',
    traits: ['Curse'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('agility', 2, {
          difficultyChanges: [plusDifficultyPer(statOf(you(), 'horror'))],
          onFail: [takeDamage(2)],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.watchersGaze,
    name: "Watcher's Gaze",
    traits: ['Curse'],
    quantity: 1,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 5 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
];

/** The sets Union and Disillusion plays from cards defined for earlier scenarios. */
const SHARED_SETS = [
  sets.inexorableFate,
  sets.realmOfDeath,
  sets.spectralPredators,
  sets.theWatcher,
  sets.anettesCoven,
  sets.silverTwilightLodge,
] as const;

/**
 * Every card Union and Disillusion plays: its own, the shared sets from the prologue, The Witching
 * Hour and At Death's Doorstep, the Core Set's Ancient Evils and Chilling Cold, and Anette Mason
 * and Josef Meiger, the set-aside enemies acts 3 spawn.
 */
export const unionAndDisillusionCardDefs: readonly CardStats[] = [
  ...unionAndDisillusionOwnCardDefs,
  ...[...twilightEstateCardDefs, ...witchingHourCardDefs, ...deathsDoorstepOwnCardDefs].filter(
    (card) =>
      SHARED_SETS.some((set) => card.encounterCode === set) ||
      card.code === codes.anetteMason ||
      card.code === codes.josefMeiger,
  ),
  ...theGatheringCardDefs.filter(
    (card) => card.encounterCode === sets.ancientEvils || card.encounterCode === sets.chillingCold,
  ),
];

/** Card data for Union and Disillusion; put it in the `EngineContext` to play it. */
export const unionAndDisillusionCards: CardDb = cardDbFrom(unionAndDisillusionCardDefs);
