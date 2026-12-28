import {
  afterEnemyDefeatedHere,
  cardCode,
  discardEncounterTop,
  eachEnemy,
  self,
  thereAre,
  cardDbFrom,
  encounterDeckName,
  encounterSetCode,
  endScenario,
  fixed,
  eachInPlay,
  eachInZone,
  forEachCard,
  move,
  namedEncounterDeck,
  namedEncounterDiscard,
  perInvestigator,
  resolutionId,
  setAsideCopy,
  spawnEnemyAt,
  thatCard,
  trait,
  turnOver,
  whenAdvanced,
  type Ability,
  type CardCode,
  type CardDb,
  type CardStats,
  type EncounterSetCode,
  type LocationSymbol,
  type Modifier,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import {
  TWILIGHT_ESTATE_CODES,
  TWILIGHT_ESTATE_SETS,
  twilightEstateCardDefs,
} from '../disappearance_at_the_twilight_estate/cards';
import { WITCHING_HOUR_SETS, witchingHourCardDefs } from '../the_witching_hour/cards';

/**
 * ArkhamDB encounter set codes of The Wages of Sin, The Circle Undone's fourth scenario: its own
 * set, and the sets it shares with The Witching Hour and the prologue.
 */
export const WAGES_OF_SIN_SETS = {
  theWagesOfSin: encounterSetCode('the_wages_of_sin'),
  anettesCoven: WITCHING_HOUR_SETS.anettesCoven,
  cityOfSins: WITCHING_HOUR_SETS.cityOfSins,
  witchcraft: WITCHING_HOUR_SETS.witchcraft,
  inexorableFate: TWILIGHT_ESTATE_SETS.inexorableFate,
  realmOfDeath: TWILIGHT_ESTATE_SETS.realmOfDeath,
  trappedSpirits: TWILIGHT_ESTATE_SETS.trappedSpirits,
  theWatcher: TWILIGHT_ESTATE_SETS.theWatcher,
} as const;

/** ArkhamDB card codes of the cards The Wages of Sin's definition refers to by name. */
export const WAGES_OF_SIN_CODES = {
  reference: cardCode('05161'),
  theHangedMan: cardCode('05162'),
  deathsApproach: cardCode('05163'),
  inPursuitOfTheDead: cardCode('05164'),
  inPursuitOfTheLiving: cardCode('05165'),
  hangmansBrook: cardCode('05166'),
  hangmansBrookSpectral: cardCode('05166b'),
  hauntedFields: cardCode('05167'),
  hauntedFieldsSpectral: cardCode('05167b'),
  abandonedChapel: cardCode('05168'),
  theGallows: cardCode('05169'),
  theGallowsOfGeists: cardCode('05170'),
  hereticsGraves: cardCode('05171'),
  hereticsGravesOfWitches: cardCode('05172'),
  chapelCrypt: cardCode('05173'),
  chapelCryptOfHexes: cardCode('05174'),
  chapelAttic: cardCode('05175'),
  chapelAtticOfHands: cardCode('05176'),
  spectralWeb: cardCode('05177'),
  theSpectralWatcher: TWILIGHT_ESTATE_CODES.theSpectralWatcher,
  watchersGrasp: cardCode('05087'),
} as const;

/** The six Heretics by their enemy side, each paired with the Unfinished Business on its back. */
const HERETIC_SIDES: readonly (readonly [CardCode, CardCode])[] = (
  [
    ['05178a', '05178b'],
    ['05178c', '05178d'],
    ['05178e', '05178f'],
    ['05178g', '05178h'],
    ['05178i', '05178j'],
    ['05178k', '05178l'],
  ] as const
).map(([enemy, story]) => [cardCode(enemy), cardCode(story)] as const);

/** The six Heretics, of which the setup sets four aside at random. */
export const HERETICS: readonly CardCode[] = HERETIC_SIDES.map(([enemy]) => enemy);

/** The Wages of Sin's spectral encounter deck, which holds every card with the Spectral trait. */
export const SPECTRAL_DECK = encounterDeckName('spectral');

/**
 * The Wages of Sin's resolutions as the campaign guide numbers them: R1 the Heretics were laid
 * to rest (act 2 advanced), R2 the watcher came (agenda 2 advanced).
 */
export const WAGES_OF_SIN_RESOLUTIONS = {
  laidToRest: resolutionId('R1'),
  watchersEmbrace: resolutionId('R2'),
} as const;

const sets = WAGES_OF_SIN_SETS;
const codes = WAGES_OF_SIN_CODES;
const build = setBuilders(sets.theWagesOfSin);
const treacheries = { set: sets.theWagesOfSin, byHand: true } as const;
const spectral = trait('Spectral');

/**
 * The four locations the Heretics spawn at and that get the most clues (act 1's back). Each
 * comes in two versions, one picked at random at setup; the definition names them by the first.
 */
const HAUNTS = ['The Gallows', "Heretics' Graves", 'Chapel Attic', 'Chapel Crypt'];

/** The other three locations, which get fewer clues (act 1's back). */
const GROUNDS = ["Hangman's Brook", 'Haunted Fields', 'Abandoned Chapel'];

/** One printed side of a Hangman's Hill location: both sides are revealed, each its own card. */
interface HillSide {
  code: CardCode;
  shroud: number;
  cluesPerInvestigator: number;
  /** The triggered abilities only this side prints (a Spectral side's Haunted ability). */
  abilities?: readonly Ability[];
}

/**
 * A location of Hangman's Hill: a revealed side without the Spectral trait (`front`), which the
 * setup puts into play, and a revealed Spectral side (`spectralSide`) on its back, a card of its
 * own that turning it over (`FlipCard`) swaps in. Both print the same symbol and connections.
 */
export function hillLocation({
  name,
  symbol,
  connectsTo,
  front,
  spectralSide,
  victory,
  modifiers,
  abilities,
  set = sets.theWagesOfSin,
}: {
  name: string;
  symbol: LocationSymbol;
  connectsTo: readonly LocationSymbol[];
  front: HillSide;
  spectralSide: Omit<HillSide, 'cluesPerInvestigator'>;
  victory?: number;
  /** The constant abilities both sides print alike (Abandoned Chapel's mythos penalty). */
  modifiers?: readonly Modifier[];
  /** The triggered abilities both sides print alike (Heretics' Graves' Witch discard). */
  abilities?: readonly Ability[];
  /** The encounter set of a version from another box (Return to The Wages of Sin's brook). */
  set?: EncounterSetCode;
}): CardStats[] {
  const side = ({ abilities: own = [], ...printed }: HillSide, traits: readonly string[]) => {
    const sideAbilities = [...(abilities ?? []), ...own];
    return setBuilders(set).location({
      ...printed,
      name,
      traits,
      symbol,
      connectsTo,
      singleSided: true,
      ...(victory === undefined ? {} : { victory }),
      ...(modifiers === undefined ? {} : { modifiers }),
      ...(sideAbilities.length === 0 ? {} : { abilities: sideAbilities }),
    });
  };
  return [
    { ...side(front, []), back: cardCode(spectralSide.code) },
    // Flipping places no clues (a location with two revealed sides), and the Spectral side
    // prints none.
    { ...side({ ...spectralSide, cluesPerInvestigator: 0 }, ['Spectral']), clues: undefined },
  ];
}

/** The non-Spectral locations, where a Heretic is out of reach and no clue may be discovered. */
const NOT_SPECTRAL = { withoutTrait: trait('Spectral') };

/**
 * A Heretic: a Spectral Geist witch with its Unfinished Business story card on the back. "While
 * Heretic is at a non-[[Spectral]] location, it gains aloof and cannot be engaged or damaged." The
 * game turns it over (`FlipCard`) when the players do; what each Unfinished Business asks is done
 * by hand from its text.
 */
export function heretic(
  [code, back]: readonly [CardCode, CardCode],
  set: EncounterSetCode = sets.theWagesOfSin,
): CardStats[] {
  return [
    {
      ...setBuilders(set).enemy({
        code,
        name: 'Heretic',
        traits: ['Monster', 'Geist', 'Witch', 'Spectral', 'Elite'],
        fight: 4,
        evade: 3,
        health: { fixed: 2, perInvestigator: 2 },
        damage: 1,
        horror: 1,
      }),
      keywordGrants: [{ gains: 'aloof', of: 'self', whileAt: NOT_SPECTRAL }],
      restrictions: [
        { cannot: 'engaged', of: 'self', whileAt: NOT_SPECTRAL },
        { cannot: 'damaged', of: 'self', whileAt: NOT_SPECTRAL },
      ],
      back,
    },
    {
      code: back,
      name: 'Unfinished Business',
      typeCode: 'story',
      traits: [],
      encounterCode: set,
      quantity: 1,
      victory: 1,
    },
  ];
}

/**
 * Agenda 1's back: every location not yet Spectral turns to its Spectral side (a flip goes either
 * way, and act 2 lets the players turn some before), The Spectral Watcher comes into play
 * at Hangman's Brook, and the rest of The Watcher set (two Watcher's Grasp) is shuffled into the
 * spectral encounter deck with the spectral discard pile.
 */
const deathsDescent = whenAdvanced(
  forEachCard(eachInPlay({ typeCode: 'location', withoutTrait: spectral }), turnOver(thatCard())),
  // The brook shows its Spectral side by now, a card of its own, and named, not by code, as Return
  // to The Wages of Sin may play another version of it.
  forEachCard(
    eachInPlay({ typeCode: 'location', name: ["Hangman's Brook"] }),
    spawnEnemyAt(setAsideCopy(codes.theSpectralWatcher), thatCard()),
  ),
  // Each Grasp is shuffled in, so the deck is shuffled even with an empty spectral discard.
  move(setAsideCopy(codes.watchersGrasp), namedEncounterDeck(SPECTRAL_DECK), 'shuffled'),
  move(setAsideCopy(codes.watchersGrasp), namedEncounterDeck(SPECTRAL_DECK), 'shuffled'),
  forEachCard(
    eachInZone(namedEncounterDiscard(SPECTRAL_DECK)),
    move(thatCard(), namedEncounterDeck(SPECTRAL_DECK), 'shuffled'),
  ),
);

/**
 * Act 1's back, up to the Heretics: 2 clues per investigator on each of the four haunts, 1 per
 * investigator on each other location. Spawning a set-aside Heretic at each haunt and the
 * Spectral Webs for three mementos are done by hand.
 */
const theBarrierBetween = whenAdvanced(
  forEachCard(eachInPlay({ typeCode: 'location', name: HAUNTS }), {
    type: 'MoveTokens',
    token: 'clue',
    amount: perInvestigator(2),
    from: 'pool',
    to: { card: thatCard() },
  }),
  forEachCard(eachInPlay({ typeCode: 'location', name: GROUNDS }), {
    type: 'MoveTokens',
    token: 'clue',
    amount: perInvestigator(1),
    from: 'pool',
    to: { card: thatCard() },
  }),
);

/**
 * The Wages of Sin's own cards as printed, entered by hand from ArkhamDB, with the connection
 * symbols read from the card pictures. Rules are printed values, keywords, the agendas' doom, act
 * 1's clue threshold, agenda 1's back, act 1's clues, the ends (agenda 2 gives R2, act 2 R1), the
 * Heretics' aloofness and protection at non-Spectral locations, act 2's ban on discovering clues
 * there, the Abandoned Chapel's -1 to each skill during the mythos phase, the Chapel Crypt's -3
 * shroud without a ready enemy (05173) and the Heretics' Graves' discard after a Witch is
 * defeated there (05172). By hand, from the cards' texts: which side the locations may turn to
 * (the acts and agenda 2), act 2's turning of a location and its objective, the haunted
 * abilities, the locations' other abilities and The Gallows' X shroud, the Heretics' flips,
 * Malevolent Spirit's hunter and boosts at Spectral locations, both enemies' forced abilities,
 * and every treachery.
 */
export const wagesOfSinOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.theHangedMan,
    name: 'THE HANGED MAN · XII',
    stage: 1,
    doom: 8,
    abilities: [deathsDescent],
  }),
  build.agenda({
    code: codes.deathsApproach,
    name: "Death's Approach",
    stage: 2,
    doom: 7,
    abilities: [whenAdvanced(endScenario(WAGES_OF_SIN_RESOLUTIONS.watchersEmbrace))],
  }),
  {
    ...build.act({
      code: codes.inPursuitOfTheDead,
      name: 'In Pursuit of the Dead',
      stage: 1,
      cluesPerInvestigator: 3,
    }),
    abilities: [theBarrierBetween],
  },
  // "If there are 4 copies of Unfinished Business in the victory display, advance": by hand.
  {
    ...build.act({ code: codes.inPursuitOfTheLiving, name: 'In Pursuit of the Living', stage: 2 }),
    restrictions: [{ cannot: 'discoverClues', of: 'eachLocation', matching: NOT_SPECTRAL }],
    abilities: [whenAdvanced(endScenario(WAGES_OF_SIN_RESOLUTIONS.laidToRest))],
  },
  ...hillLocation({
    name: "Hangman's Brook",
    symbol: 'tilde',
    connectsTo: ['circle', 'plus'],
    front: { code: codes.hangmansBrook, shroud: 4, cluesPerInvestigator: 1 },
    spectralSide: { code: codes.hangmansBrookSpectral, shroud: 1 },
  }),
  ...hillLocation({
    name: 'Haunted Fields',
    symbol: 'circle',
    connectsTo: ['tilde', 'plus', 'triangle', 'square'],
    front: { code: codes.hauntedFields, shroud: 3, cluesPerInvestigator: 2 },
    spectralSide: { code: codes.hauntedFieldsSpectral, shroud: 3 },
    victory: 1,
  }),
  ...hillLocation({
    name: 'Abandoned Chapel',
    symbol: 'plus',
    connectsTo: ['tilde', 'circle', 'diamond', 'moon'],
    front: { code: codes.abandonedChapel, shroud: 2, cluesPerInvestigator: 2 },
    spectralSide: { code: cardCode('05168b'), shroud: 2 },
    victory: 1,
    modifiers: (['willpower', 'intellect', 'combat', 'agility'] as const).map((skill) => ({
      value: skill,
      of: 'investigatorsHere',
      by: -1,
      while: { kind: 'phase', phase: 'mythos' },
    })),
  }),
  ...hillLocation({
    name: 'The Gallows',
    symbol: 'triangle',
    connectsTo: ['circle', 'square'],
    front: { code: codes.theGallows, shroud: 3, cluesPerInvestigator: 0 },
    spectralSide: { code: cardCode('05169b'), shroud: 3 },
  }),
  // Its shroud is X, the Geist enemies in play: counted by hand.
  ...hillLocation({
    name: 'The Gallows',
    symbol: 'triangle',
    connectsTo: ['circle', 'square'],
    front: { code: codes.theGallowsOfGeists, shroud: 0, cluesPerInvestigator: 0 },
    spectralSide: { code: cardCode('05170b'), shroud: 0 },
  }),
  ...hillLocation({
    name: "Heretics' Graves",
    symbol: 'square',
    connectsTo: ['triangle', 'circle'],
    front: { code: codes.hereticsGraves, shroud: 7, cluesPerInvestigator: 0 },
    spectralSide: { code: cardCode('05171b'), shroud: 7 },
  }),
  ...hillLocation({
    name: "Heretics' Graves",
    symbol: 'square',
    connectsTo: ['triangle', 'circle'],
    front: { code: codes.hereticsGravesOfWitches, shroud: 4, cluesPerInvestigator: 0 },
    spectralSide: { code: cardCode('05172b'), shroud: 4 },
    abilities: [afterEnemyDefeatedHere({ trait: trait('Witch') }, discardEncounterTop(2))],
  }),
  ...hillLocation({
    name: 'Chapel Crypt',
    symbol: 'diamond',
    connectsTo: ['plus', 'moon'],
    front: { code: codes.chapelCrypt, shroud: 6, cluesPerInvestigator: 0 },
    spectralSide: { code: cardCode('05173b'), shroud: 6 },
    modifiers: [
      {
        value: 'shroud',
        of: 'self',
        by: -3,
        while: thereAre(eachEnemy({ at: self(), ready: true }), { max: 0 }),
      },
    ],
  }),
  ...hillLocation({
    name: 'Chapel Crypt',
    symbol: 'diamond',
    connectsTo: ['plus', 'moon'],
    front: { code: codes.chapelCryptOfHexes, shroud: 6, cluesPerInvestigator: 0 },
    spectralSide: { code: cardCode('05174b'), shroud: 6 },
  }),
  ...hillLocation({
    name: 'Chapel Attic',
    symbol: 'moon',
    connectsTo: ['plus', 'diamond'],
    front: { code: codes.chapelAttic, shroud: 4, cluesPerInvestigator: 0 },
    spectralSide: { code: cardCode('05175b'), shroud: 4 },
  }),
  ...hillLocation({
    name: 'Chapel Attic',
    symbol: 'moon',
    connectsTo: ['plus', 'diamond'],
    front: { code: codes.chapelAtticOfHands, shroud: 8, cluesPerInvestigator: 0 },
    spectralSide: { code: cardCode('05176b'), shroud: 8 },
  }),
  {
    code: codes.spectralWeb,
    name: 'Spectral Web',
    typeCode: 'asset',
    traits: [trait('Spell')],
    encounterCode: sets.theWagesOfSin,
    quantity: 4,
    ...picturesOf(codes.spectralWeb, 'front'),
  },
  ...HERETIC_SIDES.flatMap((sides) => heretic(sides)),
  build.enemy({
    code: '05179',
    name: 'Vengeful Witch',
    traits: ['Humanoid', 'Witch'],
    quantity: 2,
    fight: 3,
    evade: 3,
    health: fixed(3),
    damage: 1,
    horror: 1,
    keywords: [
      { name: 'spawn', detail: "The Gallows or Heretics' Graves" },
      { name: 'alert' },
      { name: 'hunter' },
    ],
  }),
  build.enemy({
    code: '05180',
    name: 'Malevolent Spirit',
    traits: ['Monster', 'Geist', 'Spectral'],
    quantity: 2,
    fight: 2,
    evade: 4,
    health: fixed(2),
    damage: 0,
    horror: 1,
    keywords: [{ name: 'spawn', detail: 'Chapel Attic or Chapel Crypt' }],
  }),
  build.treachery({
    ...treacheries,
    code: '05181',
    name: 'Punishment',
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
    traits: ['Hex'],
    quantity: 2,
  }),
  build.treachery({
    ...treacheries,
    code: '05182',
    name: 'Burdens of the Past',
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
    traits: ['Curse', 'Spectral'],
    quantity: 2,
  }),
  build.treachery({
    ...treacheries,
    code: '05183',
    name: 'Ominous Portents',
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 3 }],
    revelationWounds: [{ damage: 0, horror: 2 }],
    revelationDoom: [],
    traits: ['Omen'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
  }),
  build.treachery({
    ...treacheries,
    code: '05184',
    name: 'Grave-Light',
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [{ damage: 2, horror: 0 }],
    revelationDoom: [],
    traits: ['Curse'],
    quantity: 2,
  }),
  build.treachery({
    ...treacheries,
    code: '05185',
    name: 'Bane of the Living',
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
    traits: ['Curse', 'Spectral'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
  }),
];

/**
 * Every card The Wages of Sin plays: its own, The Witching Hour's Anette's Coven, City of Sins and
 * Witchcraft, and the prologue's Inexorable Fate, Realm of Death, Trapped Spirits and The Watcher.
 */
export const wagesOfSinCardDefs: readonly CardStats[] = [
  ...wagesOfSinOwnCardDefs,
  ...witchingHourCardDefs.filter((card) =>
    [sets.anettesCoven, sets.cityOfSins, sets.witchcraft].some((set) => card.encounterCode === set),
  ),
  ...twilightEstateCardDefs.filter((card) =>
    [sets.inexorableFate, sets.realmOfDeath, sets.trappedSpirits, sets.theWatcher].some(
      (set) => card.encounterCode === set,
    ),
  ),
];

/** Card data for The Wages of Sin; put it in the `EngineContext` to play it. */
export const wagesOfSinCards: CardDb = cardDbFrom(wagesOfSinCardDefs);
