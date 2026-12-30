import {
  afterEngaging,
  cardCode,
  changeFloodLevel,
  decisionId,
  discardFromHand,
  eachInPlay,
  encounterSetCode,
  fixed,
  forEachPoint,
  placeRandomFaceDownKey,
  scenarioDeckName,
  skillTest,
  skillTestOfEither,
  takeDamage,
  takeHorror,
  thereAre,
  whenRevealed,
  type CardStats,
  type Modifier,
} from '@arkham/engine';
import { prey, setBuilders } from '../card_builders';

/** ArkhamDB encounter set codes of The Innsmouth Conspiracy's sets that several scenarios share. */
export const INNSMOUTH_SETS = {
  creaturesOfTheDeep: encounterSetCode('creatures_of_the_deep'),
  risingTide: encounterSetCode('rising_tide'),
  shatteredMemories: encounterSetCode('shattered_memories'),
  floodedCaverns: encounterSetCode('flooded_caverns'),
} as const;

/** ArkhamDB card codes of the shared sets' cards that scenarios refer to by name. */
export const INNSMOUTH_CODES = {
  deepOneBull: cardCode('07088'),
  lurkingDeepOne: cardCode('07089'),
  deepOneAssault: cardCode('07090'),
  undertow: cardCode('07091'),
  risingTides: cardCode('07092'),
  riptide: cardCode('07093'),
  macabreMemento: cardCode('07096'),
  fracturedConsciousness: cardCode('07097'),
  memoryOfOblivion: cardCode('07098'),
  underwaterCavern: cardCode('07102'),
  tidalPool: cardCode('07103'),
  undergroundRiver: cardCode('07104'),
} as const;

/**
 * The Tidal Tunnel deck (The Pit of Despair, Devil Reef): the locations whose unrevealed side is
 * a Tidal Tunnel, put into play beside the revealed ones (`putTopLocationsBeside`).
 */
export const tidalTunnelDeck = scenarioDeckName('tidalTunnel');

/** The name every Tidal Tunnel location prints on its unrevealed side. */
export const TIDAL_TUNNEL = 'Tidal Tunnel';

const codes = INNSMOUTH_CODES;
const deep = setBuilders(INNSMOUTH_SETS.creaturesOfTheDeep);
const tide = setBuilders(INNSMOUTH_SETS.risingTide);
const memories = setBuilders(INNSMOUTH_SETS.shatteredMemories);
const caverns = setBuilders(INNSMOUTH_SETS.floodedCaverns);

/** "Tidal Pool gets +1 shroud while it is partially flooded and +2 shroud while it is fully flooded." */
const tidalPoolShroud: readonly Modifier[] = [
  {
    value: 'shroud',
    of: 'self',
    by: 1,
    while: thereAre(eachInPlay({ itself: true, flooded: 'any' }), { min: 1 }),
  },
  {
    value: 'shroud',
    of: 'self',
    by: 1,
    while: thereAre(eachInPlay({ itself: true, flooded: 'full' }), { min: 1 }),
  },
];

/**
 * The Innsmouth Conspiracy's encounter sets that several scenarios share, entered by hand from
 * ArkhamDB. Rules are printed values, keywords and:
 * - Lurking Deep One's damage after it engages;
 * - the Shattered Memories tests, each failing on its symbol (`failsOn`), Memory of Oblivion's
 *   discards for each point failed by;
 * - Underwater Cavern and Underground River flooding as they are revealed, Underground River never
 *   fully flooded, Tidal Pool's shroud by its flood level and its random face-down key.
 * By hand: Deep One Bull's forced abilities, Deep One Assault, the Rising Tide treacheries, and
 * Underwater Cavern's move to a flooded Cave.
 */
export const innsmouthEncounterCardDefs: readonly CardStats[] = [
  {
    ...deep.enemy({
      code: codes.deepOneBull,
      name: 'Deep One Bull',
      traits: ['Humanoid', 'Monster', 'Deep One'],
      fight: 4,
      evade: 2,
      health: fixed(5),
      damage: 2,
      horror: 0,
    }),
    byHand: true,
  },
  deep.enemy({
    code: codes.lurkingDeepOne,
    name: 'Lurking Deep One',
    traits: ['Humanoid', 'Monster', 'Deep One'],
    quantity: 3,
    fight: 2,
    evade: 4,
    health: fixed(2),
    damage: 1,
    horror: 1,
    keywords: [prey('Lowest [agility]')],
    abilities: [afterEngaging(takeDamage(1))],
  }),
  deep.treachery({
    code: codes.deepOneAssault,
    name: 'Deep One Assault',
    traits: ['Scheme'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  tide.treachery({
    code: codes.undertow,
    name: 'Undertow',
    traits: ['Hazard'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  tide.treachery({
    code: codes.risingTides,
    name: 'Rising Tides',
    traits: ['Hazard'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  tide.treachery({
    code: codes.riptide,
    name: 'Riptide',
    traits: ['Hazard'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'agility', difficulty: 3 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  memories.treachery({
    code: codes.macabreMemento,
    name: 'Macabre Memento',
    traits: ['Terror'],
    quantity: 2,
    abilities: [
      whenRevealed(skillTest('willpower', 3, { failsOn: ['cultist'], onFail: [takeHorror(2)] })),
    ],
  }),
  memories.treachery({
    code: codes.fracturedConsciousness,
    name: 'Fractured Consciousness',
    traits: ['Terror'],
    quantity: 2,
    abilities: [
      whenRevealed(skillTest('intellect', 3, { failsOn: ['tablet'], onFail: [takeDamage(2)] })),
    ],
  }),
  memories.treachery({
    code: codes.memoryOfOblivion,
    name: 'Memory of Oblivion',
    traits: ['Terror'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTestOfEither(decisionId('memoryOfOblivion'), ['willpower', 'intellect'], 4, {
          failsOn: ['elderThing'],
          onFail: [forEachPoint(discardFromHand(1))],
        }),
      ),
    ],
  }),
  {
    ...caverns.location({
      code: codes.underwaterCavern,
      name: 'Underwater Cavern',
      unrevealedName: TIDAL_TUNNEL,
      traits: ['Cave'],
      shroud: 2,
      cluesPerInvestigator: 1,
      abilities: [whenRevealed(changeFloodLevel('full'))],
    }),
    quantity: 2,
  },
  {
    ...caverns.location({
      code: codes.tidalPool,
      name: 'Tidal Pool',
      unrevealedName: TIDAL_TUNNEL,
      traits: ['Cave'],
      shroud: 3,
      cluesPerInvestigator: 1,
      modifiers: tidalPoolShroud,
      abilities: [whenRevealed(placeRandomFaceDownKey())],
    }),
    quantity: 2,
  },
  {
    ...caverns.location({
      code: codes.undergroundRiver,
      name: 'Underground River',
      unrevealedName: TIDAL_TUNNEL,
      traits: ['Cave'],
      shroud: 4,
      cluesPerInvestigator: 2,
      victory: 1,
      abilities: [whenRevealed(changeFloodLevel('increase'))],
    }),
    quantity: 2,
    floodsAtMost: 'partial',
  },
];
