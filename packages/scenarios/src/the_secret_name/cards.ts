import {
  cardCode,
  afterEntering,
  cardDbFrom,
  decisionId,
  discardAsset,
  discardEncounterTop,
  encounterSetCode,
  endScenario,
  fixed,
  forEachPoint,
  haunted,
  loseActions,
  loseResources,
  moveTo,
  onlyCopy,
  perInvestigator,
  placeDoomOnAgenda,
  placeYourClues,
  resolutionId,
  self,
  skillTestOfEither,
  statOf,
  takeDamage,
  takeHorror,
  trait,
  whenAdvanced,
  you,
  youMustEither,
  type Ability,
  type CardDb,
  type CardStats,
  type EncounterSetCode,
  type LocationSymbol,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import {
  TWILIGHT_ESTATE_SETS,
  twilightEstateCardDefs,
} from '../disappearance_at_the_twilight_estate/cards';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { WITCHING_HOUR_SETS, witchingHourCardDefs } from '../the_witching_hour/cards';

/**
 * ArkhamDB encounter set codes of The Secret Name, The Circle Undone's third scenario: its own
 * set, and the sets it shares with The Witching Hour, the prologue and the Core Set.
 */
export const SECRET_NAME_SETS = {
  theSecretName: encounterSetCode('the_secret_name'),
  cityOfSins: WITCHING_HOUR_SETS.cityOfSins,
  witchcraft: WITCHING_HOUR_SETS.witchcraft,
  inexorableFate: TWILIGHT_ESTATE_SETS.inexorableFate,
  realmOfDeath: TWILIGHT_ESTATE_SETS.realmOfDeath,
  rats: GATHERING_SETS.rats,
} as const;

/** ArkhamDB card codes of the cards The Secret Name's definition refers to by name. */
export const SECRET_NAME_CODES = {
  reference: cardCode('05120'),
  theHermit: cardCode('05121'),
  theFamiliar: cardCode('05122'),
  theWitchLight: cardCode('05123'),
  markedForSacrifice: cardCode('05124'),
  investigatingTheWitchHouse: cardCode('05125'),
  beyondTheWitchHouse: cardCode('05126'),
  stoppingTheRitual: cardCode('05127'),
  moldyHalls: cardCode('05128'),
  landlordsQuarters: cardCode('05129'),
  joeMazurewiczsRoom: cardCode('05130'),
  frankElwoodsRoom: cardCode('05131'),
  walterGilmansRoom: cardCode('05132'),
  keziahsRoom: cardCode('05133'),
  moldyHallsEarlierTonight: cardCode('05134'),
  twilightAbyss: cardCode('05135'),
  cityOfElderThings: cardCode('05136'),
  witchHouseRuins: cardCode('05137'),
  salemGaol: cardCode('05138'),
  physicsClassroom: cardCode('05139'),
  courtOfTheGreatOldOnes: cardCode('05140'),
  siteOfTheSacrifice: cardCode('05141'),
  strangeGeometry: cardCode('05142'),
  ghostlyPresence: cardCode('05144'),
  brownJenkin: cardCode('05148'),
  nahab: cardCode('05149'),
  theBlackBook: cardCode('05150'),
} as const;

/** The three rooms behind the Decrepit Doors, put into play at random around the Moldy Halls. */
export const DECREPIT_DOORS = [
  SECRET_NAME_CODES.landlordsQuarters,
  SECRET_NAME_CODES.joeMazurewiczsRoom,
  SECRET_NAME_CODES.frankElwoodsRoom,
] as const;

/**
 * The Unknown Places other than the Witch House Ruins, which the setup hides among the deck's
 * bottom four.
 */
export const UNKNOWN_PLACES = [
  SECRET_NAME_CODES.moldyHallsEarlierTonight,
  SECRET_NAME_CODES.twilightAbyss,
  SECRET_NAME_CODES.cityOfElderThings,
  SECRET_NAME_CODES.salemGaol,
  SECRET_NAME_CODES.physicsClassroom,
  SECRET_NAME_CODES.courtOfTheGreatOldOnes,
] as const;

/**
 * The Secret Name's resolutions as the campaign guide numbers them: R1 the investigators woke
 * outside the Witch House (agenda 4 advanced, or no resolution), R2 they stopped the ritual.
 */
export const SECRET_NAME_RESOLUTIONS = {
  wokeOutside: resolutionId('R1'),
  stoppedTheRitual: resolutionId('R2'),
} as const;

const sets = SECRET_NAME_SETS;
const codes = SECRET_NAME_CODES;
const build = setBuilders(sets.theSecretName);
const treacheries = { set: sets.theSecretName, byHand: true } as const;

/** A room of the Witch House behind a Decrepit Door: plus while unrevealed, to the Moldy Halls. */
const behindADoor = (
  code: string,
  name: string,
  symbol: LocationSymbol,
  shroud: number,
  abilities: Ability[] = [],
): CardStats =>
  build.location({
    code,
    name,
    unrevealedName: 'Decrepit Door',
    traits: ['Witch House'],
    shroud,
    cluesPerInvestigator: 1,
    symbol,
    unrevealedSymbol: 'plus',
    connectsTo: ['triangle'],
    abilities,
  });

/** Joe Mazurewicz's Room's haunted ability: take 1 horror, or discard an asset you control. */
export const JOE_MAZUREWICZS_ROOM_DECISION = decisionId('theSecretName.joeMazurewiczsRoom');
const joesRoomKey = 'scenario.theSecretName.joeMazurewiczsRoom';

/** Frank Elwood's Room's haunted ability: place 1 of your clues on it, or 1 doom on the agenda. */
export const FRANK_ELWOODS_ROOM_DECISION = decisionId('theSecretName.frankElwoodsRoom');
const franksRoomKey = 'scenario.theSecretName.frankElwoodsRoom';

/** Twilight Abyss's "test [combat] or [agility] (3)" after an investigator enters it: which skill. */
export const TWILIGHT_ABYSS_DECISION = decisionId('theSecretName.twilightAbyss');

/**
 * An Unknown Place: a moon connected to Keziah's Room while unrevealed, so the players can't tell
 * which one is the Witch House Ruins. Of The Secret Name's set unless `set` names another (Return
 * to The Secret Name's four new ones).
 */
export const unknownPlace = (
  options: Pick<CardStats, 'name'> & {
    abilities?: Ability[];
    code: string;
    set?: EncounterSetCode;
    shroud: number;
    cluesPerInvestigator: number;
    traits: readonly string[];
    symbol?: LocationSymbol;
    connectsTo?: readonly LocationSymbol[];
    victory?: number;
  },
): CardStats =>
  build.location({
    symbol: 'moon',
    connectsTo: ['square'],
    ...options,
    unrevealedName: 'Unknown Places',
    unrevealedSymbol: 'moon',
    unrevealedConnectsTo: ['square'],
  });

/**
 * The Secret Name's own cards as printed, entered by hand from ArkhamDB, with the connection
 * symbols read from the card pictures. Only what a round needs is rules: printed values,
 * keywords, the agendas' doom, the acts' clue thresholds (where the objective names a room, only
 * the investigators there spend), Walter Gilman's Room's clue cost to enter while locked, the
 * Twilight Abyss's test after entering, the Haunted abilities of the Moldy Halls, Joe Mazurewicz's,
 * Frank Elwood's and Walter Gilman's Rooms, the Witch House Ruins and Salem Gaol, and the ends: agenda 4 gives R1, act 3 R2. The agendas'
 * extra health and backs, the acts' backs, the other rooms' abilities and Nahab's doom are played
 * from the cards' details, and every treachery and Strange Geometry are done by hand: the
 * recipe's first pass (`docs/tasks/README.md`).
 */
export const secretNameOwnCardDefs: readonly CardStats[] = [
  build.agenda({ code: codes.theHermit, name: 'THE HERMIT • IX', stage: 1, doom: 4 }),
  build.agenda({ code: codes.theFamiliar, name: 'The Familiar', stage: 2, doom: 6 }),
  build.agenda({ code: codes.theWitchLight, name: 'The Witch Light', stage: 3, doom: 8 }),
  build.agenda({
    code: codes.markedForSacrifice,
    name: 'Marked for Sacrifice',
    stage: 4,
    doom: 8,
    abilities: [whenAdvanced(endScenario(SECRET_NAME_RESOLUTIONS.wokeOutside))],
  }),
  // "If each undefeated investigator is in Walter Gilman's Room": only those there may spend;
  // that everyone is there the players check at the table.
  build.act({
    code: codes.investigatingTheWitchHouse,
    name: 'Investigating the Witch House',
    stage: 1,
    cluesPerInvestigator: 3,
    spentAt: codes.walterGilmansRoom,
  }),
  build.act({
    code: codes.beyondTheWitchHouse,
    name: 'Beyond the Witch House',
    stage: 2,
    cluesPerInvestigator: 5,
    spentAt: codes.witchHouseRuins,
  }),
  // "If there is no doom on Nahab, advance": the players advance it by hand.
  {
    ...build.act({ code: codes.stoppingTheRitual, name: 'Stopping the Ritual', stage: 3 }),
    abilities: [whenAdvanced(endScenario(SECRET_NAME_RESOLUTIONS.stoppedTheRitual))],
  },
  build.location({
    code: codes.moldyHalls,
    name: 'Moldy Halls',
    traits: ['Witch House'],
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'triangle',
    connectsTo: ['plus', 'circle', 'heart', 'square', 'diamond'],
    abilities: [haunted(loseResources(3))],
  }),
  behindADoor(codes.landlordsQuarters, "Landlord's Quarters", 'circle', 2),
  behindADoor(codes.joeMazurewiczsRoom, "Joe Mazurewicz's Room", 'heart', 3, [
    haunted(
      // "If you cannot" discard an asset: the players know whether they control one, the game doesn't.
      youMustEither(JOE_MAZUREWICZS_ROOM_DECISION, `${joesRoomKey}.prompt`, [
        { id: 'horror', label: `${joesRoomKey}.horror`, effects: [takeHorror(1)] },
        { id: 'asset', label: `${joesRoomKey}.asset`, effects: [discardAsset()] },
      ]),
    ),
  ]),
  behindADoor(codes.frankElwoodsRoom, "Frank Elwood's Room", 'diamond', 3, [
    haunted(
      youMustEither(FRANK_ELWOODS_ROOM_DECISION, `${franksRoomKey}.prompt`, [
        {
          id: 'clue',
          label: `${franksRoomKey}.clue`,
          when: { kind: 'valueOf', value: statOf(you(), 'clue'), min: 1 },
          effects: [placeYourClues(1, you(), self())],
        },
        {
          id: 'doom',
          label: `${franksRoomKey}.doom`,
          // No "this effect can cause the current agenda to advance": the threshold waits for the mythos phase.
          effects: [placeDoomOnAgenda(1)],
        },
      ]),
    ),
  ]),
  build.location({
    code: codes.walterGilmansRoom,
    name: "Walter Gilman's Room",
    traits: ['Witch House'],
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'square',
    connectsTo: ['triangle'],
    enterCost: { spend: 'groupClues', amount: perInvestigator(1), at: codes.moldyHalls },
    abilities: [haunted(discardEncounterTop(2))],
  }),
  build.location({
    code: codes.keziahsRoom,
    name: "Keziah's Room",
    traits: ['Spectral', 'Witch House'],
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'square',
    connectsTo: ['moon', 'hourglass', 't', 'double_slash', 'tilde'],
  }),
  unknownPlace({
    code: codes.moldyHallsEarlierTonight,
    name: 'Moldy Halls',
    traits: ['Extradimensional', 'Witch House'],
    shroud: 2,
    cluesPerInvestigator: 0,
  }),
  unknownPlace({
    code: codes.twilightAbyss,
    name: 'Twilight Abyss',
    traits: ['Extradimensional', 'Otherworld'],
    shroud: 2,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'double_slash',
    connectsTo: ['square', 'tilde'],
    abilities: [
      afterEntering(
        skillTestOfEither(TWILIGHT_ABYSS_DECISION, ['combat', 'agility'], 3, {
          onFail: [forEachPoint(takeDamage(1))],
        }),
      ),
    ],
  }),
  unknownPlace({
    code: codes.cityOfElderThings,
    name: 'City of Elder Things',
    traits: ['Extradimensional', 'Otherworld'],
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
  }),
  unknownPlace({
    code: codes.witchHouseRuins,
    name: 'Witch House Ruins',
    traits: ['Extradimensional', 'Witch House'],
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'hourglass',
    connectsTo: ['square', 't'],
    abilities: [haunted(loseActions(1))],
  }),
  unknownPlace({
    code: codes.salemGaol,
    name: 'Salem Gaol, 1692',
    traits: ['Extradimensional', 'Salem'],
    shroud: 3,
    cluesPerInvestigator: 1,
    abilities: [haunted(moveTo(onlyCopy(codes.keziahsRoom)))],
  }),
  unknownPlace({
    code: codes.physicsClassroom,
    name: 'Physics Classroom',
    traits: ['Extradimensional', 'Miskatonic'],
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
  }),
  unknownPlace({
    code: codes.courtOfTheGreatOldOnes,
    name: 'Court of the Great Old Ones',
    traits: ['Extradimensional', 'Otherworld'],
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'tilde',
    connectsTo: ['square', 'double_slash'],
  }),
  build.location({
    code: codes.siteOfTheSacrifice,
    name: 'Site of the Sacrifice',
    traits: ['Extradimensional', 'Witch House'],
    shroud: 4,
    cluesPerInvestigator: 3,
    symbol: 't',
    connectsTo: ['hourglass'],
  }),
  // Drawn from the encounter deck: its revelation puts it into play by hand. It prints 1 clue,
  // not 1 per investigator, and no connection symbols.
  {
    ...build.location({
      code: codes.strangeGeometry,
      name: 'Strange Geometry',
      traits: ['Extradimensional'],
      shroud: 4,
      cluesPerInvestigator: 0,
      singleSided: true,
    }),
    clues: fixed(1),
    quantity: 2,
    byHand: true,
  },
  build.treachery({
    ...treacheries,
    code: '05143',
    name: 'Meddlesome Familiar',
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [{ damage: 1, horror: 0 }],
    revelationDoom: [],
    traits: ['Curse'],
    quantity: 3,
  }),
  build.treachery({
    ...treacheries,
    code: codes.ghostlyPresence,
    name: 'Ghostly Presence',
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
    traits: ['Omen'],
    quantity: 2,
  }),
  build.treachery({
    ...treacheries,
    code: '05145',
    name: 'Extradimensional Visions',
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 2 }],
    revelationWounds: [],
    revelationDoom: [],
    traits: ['Hex'],
    quantity: 2,
  }),
  build.treachery({
    ...treacheries,
    code: '05146',
    name: 'Pulled by the Stars',
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
    traits: ['Hex'],
    quantity: 2,
  }),
  build.treachery({
    ...treacheries,
    code: '05147',
    name: 'Disquieting Dreams',
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 5 }],
    revelationWounds: [],
    revelationDoom: [],
    traits: ['Terror'],
    quantity: 2,
  }),
  build.enemy({
    code: codes.brownJenkin,
    name: 'Brown Jenkin',
    traits: ['Creature', 'Familiar', 'Elite'],
    unique: true,
    fight: 1,
    evade: 4,
    health: fixed(1),
    damage: 1,
    horror: 1,
    keywords: [{ name: 'aloof' }, { name: 'hunter' }],
  }),
  build.enemy({
    code: codes.nahab,
    name: 'Nahab',
    traits: ['Monster', 'Geist', 'Witch', 'Elite'],
    unique: true,
    fight: 1,
    evade: 3,
    health: perInvestigator(1),
    damage: 1,
    horror: 2,
    keywords: [{ name: 'hunter' }, { name: 'retaliate' }],
  }),
  {
    code: codes.theBlackBook,
    name: 'The Black Book',
    typeCode: 'asset',
    traits: [trait('Item'), trait('Tome'), trait('Relic')],
    encounterCode: sets.theSecretName,
    quantity: 1,
    unique: true,
    ...picturesOf(codes.theBlackBook, 'front'),
  },
];

/**
 * Every card The Secret Name plays: its own, The Witching Hour's City of Sins and Witchcraft, the
 * prologue's Inexorable Fate and Realm of Death, and the Core Set's Rats.
 */
export const secretNameCardDefs: readonly CardStats[] = [
  ...secretNameOwnCardDefs,
  ...witchingHourCardDefs.filter(
    (card) => card.encounterCode === sets.cityOfSins || card.encounterCode === sets.witchcraft,
  ),
  ...twilightEstateCardDefs.filter(
    (card) =>
      card.encounterCode === sets.inexorableFate || card.encounterCode === sets.realmOfDeath,
  ),
  ...theGatheringCardDefs.filter((card) => card.encounterCode === sets.rats),
];

/** Card data for The Secret Name; put it in the `EngineContext` to play it. */
export const secretNameCards: CardDb = cardDbFrom(secretNameCardDefs);
