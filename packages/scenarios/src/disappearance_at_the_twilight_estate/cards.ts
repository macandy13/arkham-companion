import {
  afterAttacking,
  atEndOfTurn,
  cardCode,
  cardDbFrom,
  decisionId,
  discardAsset,
  discardFromHand,
  discardSelf,
  encounterSetCode,
  fixed,
  haunted,
  loseActions,
  placeYourClues,
  putIntoThreatArea,
  resignAction,
  resolveHauntedAbilities,
  self,
  skillTest,
  takeDamage,
  whenRevealed,
  whenTurnBegins,
  you,
  youMustEither,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { prey, setBuilders } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';

/**
 * ArkhamDB encounter set codes of Disappearance at the Twilight Estate, The Circle Undone's
 * prologue: its own set, the At Death's Doorstep set its seven Spectral locations come from, and
 * the sets its encounter deck is built of.
 */
export const TWILIGHT_ESTATE_SETS = {
  disappearance: encounterSetCode('disappearance_at_the_twilight_estate'),
  atDeathsDoorstep: encounterSetCode('at_deaths_doorstep'),
  inexorableFate: encounterSetCode('inexorable_fate'),
  realmOfDeath: encounterSetCode('realm_of_death'),
  spectralPredators: encounterSetCode('spectral_predators'),
  trappedSpirits: encounterSetCode('trapped_spirits'),
  theWatcher: encounterSetCode('the_watcher'),
  chillingCold: GATHERING_SETS.chillingCold,
} as const;

/** ArkhamDB card codes of the cards the prologue's definition refers to by name. */
export const TWILIGHT_ESTATE_CODES = {
  reference: cardCode('05043'),
  judgement: cardCode('05044'),
  theDisappearance: cardCode('05045'),
  entryHall: cardCode('05078'),
  victorianHalls: cardCode('05079'),
  trophyRoom: cardCode('05080'),
  billiardsRoom: cardCode('05081'),
  masterBedroom: cardCode('05082'),
  balcony: cardCode('05083'),
  office: cardCode('05084'),
  theSpectralWatcher: cardCode('05086'),
  shadowHound: cardCode('05101'),
  realmOfTorment: cardCode('05105'),
  shapesInTheMist: cardCode('05106'),
} as const;

const sets = TWILIGHT_ESTATE_SETS;

/** The Billiards Room's haunted ability: discard an asset you control, or take 1 damage. */
export const BILLIARDS_ROOM_DECISION = decisionId('twilightEstate.billiardsRoom');
const billiardsRoomKey = 'scenario.disappearanceAtTheTwilightEstate.billiardsRoom';

const codes = TWILIGHT_ESTATE_CODES;
const build = setBuilders(sets.disappearance);
const spectral = ['Spectral'];

/**
 * The prologue's cards as printed, entered by hand from ArkhamDB. Only what a round needs is
 * rules: printed values, keywords and the Entry Hall's resign action and "cannot enter" while
 * unrevealed; the Haunted abilities of the Victorian Halls, Billiards Room, Master Bedroom and
 * Office, the Shadow Hound's after it attacks, Realm of Torment and Shapes in the Mist. Every other
 * treachery is marked `byHand`, and the agenda's and act's forced abilities, the Trophy Room's and
 * Balcony's Haunted abilities and The Spectral Watcher's return are played from the cards' details:
 * the recipe's first pass (`docs/tasks/README.md`), automated later.
 */
export const twilightEstateCardDefs: readonly CardStats[] = [
  build.agenda({ code: codes.judgement, name: 'JUDGMENT • XX', stage: 1 }),
  build.act({ code: codes.theDisappearance, name: 'The Disappearance', stage: 1 }),
  build.location({
    code: codes.entryHall,
    name: 'Entry Hall',
    set: sets.atDeathsDoorstep,
    traits: spectral,
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'square',
    connectsTo: ['t'],
    actions: [resignAction()],
    restrictions: [{ cannot: 'moveInto', of: 'self', unrevealed: true }],
  }),
  build.location({
    code: codes.victorianHalls,
    name: 'Victorian Halls',
    set: sets.atDeathsDoorstep,
    traits: spectral,
    shroud: 4,
    cluesPerInvestigator: 0,
    symbol: 't',
    connectsTo: ['square', 'star', 'triangle', 'heart'],
    abilities: [haunted(loseActions(1))],
  }),
  build.location({
    code: codes.trophyRoom,
    name: 'Trophy Room',
    set: sets.atDeathsDoorstep,
    traits: spectral,
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'triangle',
    connectsTo: ['t', 'diamond'],
  }),
  build.location({
    code: codes.billiardsRoom,
    name: 'Billiards Room',
    set: sets.atDeathsDoorstep,
    traits: spectral,
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'diamond',
    connectsTo: ['triangle'],
    abilities: [
      haunted(
        // "If you cannot" discard an asset: the players know whether they control one, the game doesn't.
        youMustEither(BILLIARDS_ROOM_DECISION, `${billiardsRoomKey}.prompt`, [
          { id: 'asset', label: `${billiardsRoomKey}.asset`, effects: [discardAsset()] },
          { id: 'damage', label: `${billiardsRoomKey}.damage`, effects: [takeDamage(1)] },
        ]),
      ),
    ],
  }),
  build.location({
    code: codes.masterBedroom,
    name: 'Master Bedroom',
    set: sets.atDeathsDoorstep,
    traits: spectral,
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'heart',
    connectsTo: ['t', 'moon'],
    abilities: [haunted(placeYourClues(1, you(), self()))],
  }),
  build.location({
    code: codes.balcony,
    name: 'Balcony',
    set: sets.atDeathsDoorstep,
    traits: spectral,
    shroud: 1,
    cluesPerInvestigator: 1,
    symbol: 'moon',
    connectsTo: ['heart'],
  }),
  build.location({
    code: codes.office,
    name: 'Office',
    set: sets.atDeathsDoorstep,
    traits: spectral,
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 2,
    symbol: 'star',
    connectsTo: ['t'],
    abilities: [haunted(discardFromHand(1))],
  }),
  build.enemy({
    code: codes.theSpectralWatcher,
    name: 'The Spectral Watcher',
    set: sets.theWatcher,
    traits: ['Ancient One', 'Spectral', 'Elite'],
    unique: true,
    fight: 3,
    evade: 3,
    health: fixed(5),
    damage: 1,
    horror: 1,
    keywords: [{ name: 'alert' }, { name: 'hunter' }],
  }),
  build.treachery({
    code: '05087',
    name: "Watcher's Grasp",
    set: sets.theWatcher,
    traits: ['Power', 'Spectral'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.enemy({
    code: '05100',
    name: 'Nether Mist',
    set: sets.spectralPredators,
    traits: ['Monster', 'Spectral'],
    fight: 3,
    evade: 3,
    health: fixed(4),
    damage: 1,
    horror: 1,
    victory: 1,
    keywords: [
      prey('Investigator at the location with the most clues'),
      { name: 'aloof' },
      { name: 'hunter' },
    ],
  }),
  build.enemy({
    code: codes.shadowHound,
    name: 'Shadow Hound',
    set: sets.spectralPredators,
    traits: ['Monster', 'Spectral'],
    fight: 2,
    evade: 1,
    health: fixed(3),
    damage: 1,
    horror: 0,
    quantity: 2,
    keywords: [prey('Lowest [agility]'), { name: 'hunter' }, { name: 'retaliate' }],
    abilities: [afterAttacking(resolveHauntedAbilities())],
  }),
  build.treachery({
    code: '05102',
    name: 'Whispers in the Dark',
    set: sets.spectralPredators,
    traits: ['Omen', 'Spectral'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false, nextToAgenda: true },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.enemy({
    code: '05103',
    name: 'Wraith',
    set: sets.trappedSpirits,
    traits: ['Monster', 'Geist', 'Spectral'],
    fight: 2,
    evade: 2,
    health: fixed(2),
    damage: 0,
    horror: 2,
    quantity: 2,
    keywords: [{ name: 'hunter' }],
  }),
  build.treachery({
    code: '05104',
    name: 'Trapped Spirits',
    set: sets.trappedSpirits,
    traits: ['Terror', 'Spectral'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'agility', difficulty: 3 }],
    revelationWounds: [{ damage: 1, horror: 0 }],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.realmOfTorment,
    name: 'Realm of Torment',
    set: sets.realmOfDeath,
    traits: ['Terror', 'Spectral'],
    quantity: 2,
    abilities: [
      whenRevealed(putIntoThreatArea()),
      whenTurnBegins(resolveHauntedAbilities()),
      atEndOfTurn(skillTest('willpower', 3, { onPass: [discardSelf()] })),
    ],
  }),
  build.treachery({
    code: codes.shapesInTheMist,
    name: 'Shapes in the Mist',
    set: sets.realmOfDeath,
    traits: ['Terror', 'Spectral'],
    quantity: 2,
    keywords: [{ name: 'surge' }],
    abilities: [whenRevealed(resolveHauntedAbilities())],
  }),
  build.treachery({
    code: '05107',
    name: 'Terror in the Night',
    set: sets.inexorableFate,
    traits: ['Terror', 'Spectral'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false, nextToAgenda: true },
    revelationTests: [{ skill: 'willpower', difficulty: 4 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '05108',
    name: 'Fate of All Fools',
    set: sets.inexorableFate,
    traits: ['Omen', 'Spectral'],
    quantity: 3,
    keywords: [{ name: 'peril' }],
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  // Chilling Cold is the Core Set's set, as The Gathering plays it.
  ...theGatheringCardDefs.filter((card) => card.encounterCode === sets.chillingCold),
];

/** Card data for Disappearance at the Twilight Estate; put it in the `EngineContext` to play it. */
export const twilightEstateCards: CardDb = cardDbFrom(twilightEstateCardDefs);
