import {
  yourLocationIsFlooded,
  youMustEither,
  takeDamageAndHorror,
  putIntoThreatArea,
  plusDifficultyIf,
  loseResources,
  ifCondition,
  discardSelf,
  discardAsset,
  afterYouMove,
  aLocation,
  afterEngaging,
  cardCode,
  changeFloodLevel,
  decisionId,
  discardFromHand,
  eachInPlay,
  eachInvestigator,
  encounterSetCode,
  fixed,
  forEachPoint,
  gainSurge,
  ifNoCandidate,
  nearestLocationWhere,
  onChosen,
  placeRandomFaceDownKey,
  scenarioDeckName,
  skillTest,
  skillTestOfEither,
  takeDamage,
  takeHorror,
  thatCard,
  thereAre,
  timesValueOf,
  whenRevealed,
  type CardStats,
  type Modifier,
} from '@arkham/engine';
import { decisionTextKey, prey, setBuilders, spawn } from '../card_builders';

/** ArkhamDB encounter set codes of The Innsmouth Conspiracy's sets that several scenarios share. */
export const INNSMOUTH_SETS = {
  creaturesOfTheDeep: encounterSetCode('creatures_of_the_deep'),
  risingTide: encounterSetCode('rising_tide'),
  shatteredMemories: encounterSetCode('shattered_memories'),
  floodedCaverns: encounterSetCode('flooded_caverns'),
  agentsOfDagon: encounterSetCode('agents_of_dagon'),
  fogOverInnsmouth: encounterSetCode('fog_over_innsmouth'),
  theLocals: encounterSetCode('the_locals'),
  syzygy: encounterSetCode('syzygy'),
  agentsOfHydra: encounterSetCode('agents_of_hydra'),
  malfunction: encounterSetCode('malfunction'),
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
  priestOfDagon: cardCode('07084'),
  initiateOfDagon: cardCode('07085'),
  wingedOne: cardCode('07094'),
  fogOverInnsmouth: cardCode('07095'),
  innsmouthTroublemaker: cardCode('07105'),
  innsmouthLook: cardCode('07106'),
  furtiveLocals: cardCode('07107'),
  tidalAlignment: cardCode('07100'),
  syzygy: cardCode('07101'),
  lloigor: cardCode('07086'),
  psychicPull: cardCode('07087'),
  malfunction: cardCode('07099'),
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
const dagon = setBuilders(INNSMOUTH_SETS.agentsOfDagon);
const fog = setBuilders(INNSMOUTH_SETS.fogOverInnsmouth);
const locals = setBuilders(INNSMOUTH_SETS.theLocals);
const syzygy = setBuilders(INNSMOUTH_SETS.syzygy);
const hydra = setBuilders(INNSMOUTH_SETS.agentsOfHydra);
const malfunction = setBuilders(INNSMOUTH_SETS.malfunction);

/** Ids of the choices the shared sets' cards ask their drawer. */
export const INNSMOUTH_DECISIONS = {
  riptide: decisionId('theInnsmouthConspiracy.riptide'),
} as const;

const riptideKey = decisionTextKey(INNSMOUTH_DECISIONS.riptide);

/** "The nearest location that can have its flood level increased" (Rising Tides). */
const nearestFloodableLocation = nearestLocationWhere({ floodable: true });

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
 * - the spawn instructions and hunters of Agents of Dagon, Fog over Innsmouth and The Locals;
 * - the flood treacheries Rising Tides, Riptide, Undertow and Tidal Alignment, surges included.
 * By hand: Deep One Bull's forced abilities, Deep One Assault,
 * Underwater Cavern's move to a flooded Cave, the Priest's and Initiates' doom, the Winged One's X
 * evade and damage, Fog over Innsmouth, Innsmouth Troublemaker's parley, Innsmouth Look and Furtive
 * Locals, the Syzygy treachery, Lloigor losing aloof and its discards, Psychic Pull and Malfunction.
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
    abilities: [
      ifCondition(yourLocationIsFlooded('unflooded'), whenRevealed(gainSurge())),
      ifCondition(yourLocationIsFlooded('any'), whenRevealed(putIntoThreatArea())),
      afterYouMove(takeDamageAndHorror({ damage: 2, horror: 2 }), discardSelf()),
    ],
    actions: [
      {
        free: true,
        cost: { spend: 'handCards', amount: 1 },
        effects: [
          skillTestOfEither(decisionId('undertow'), ['combat', 'agility'], 3, {
            onPass: [discardSelf()],
          }),
        ],
      },
    ],
  }),
  tide.treachery({
    code: codes.risingTides,
    name: 'Rising Tides',
    traits: ['Hazard'],
    quantity: 2,
    abilities: [
      whenRevealed(onChosen(nearestFloodableLocation, changeFloodLevel('increase', thatCard()))),
      ifNoCandidate(nearestFloodableLocation, whenRevealed(gainSurge())),
    ],
  }),
  tide.treachery({
    code: codes.riptide,
    name: 'Riptide',
    traits: ['Hazard'],
    quantity: 2,
    abilities: [
      ifCondition(yourLocationIsFlooded('unflooded'), whenRevealed(gainSurge())),
      ifCondition(
        yourLocationIsFlooded('any'),
        whenRevealed(
          skillTest('agility', 3, {
            difficultyChanges: [plusDifficultyIf(yourLocationIsFlooded('full'), 1)],
            // "If you cannot" discard an asset: the players know whether they control one, the game doesn't.
            onFail: [
              youMustEither(INNSMOUTH_DECISIONS.riptide, `${riptideKey}.prompt`, [
                { id: 'asset', label: `${riptideKey}.asset`, effects: [discardAsset()] },
                {
                  id: 'resources',
                  label: `${riptideKey}.resources`,
                  effects: [forEachPoint(loseResources(1))],
                },
              ]),
            ],
          }),
        ),
      ),
    ],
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
  {
    ...dagon.enemy({
      code: codes.priestOfDagon,
      name: 'Priest of Dagon',
      traits: ['Humanoid', 'Cultist'],
      fight: 3,
      evade: 3,
      health: fixed(2),
      damage: 1,
      horror: 1,
      keywords: [spawn('Any empty location')],
    }),
    byHand: true,
  },
  {
    ...dagon.enemy({
      code: codes.initiateOfDagon,
      name: 'Initiate of Dagon',
      traits: ['Humanoid', 'Hybrid', 'Cultist'],
      quantity: 3,
      fight: 2,
      evade: 2,
      health: fixed(1),
      damage: 0,
      horror: 1,
      keywords: [spawn('Any empty location')],
    }),
    byHand: true,
  },
  {
    // "X is the shroud value of Winged One's location": its evade is the players' to read.
    ...fog.enemy({
      code: codes.wingedOne,
      name: 'Winged One',
      traits: ['Creature', 'Monster'],
      fight: 3,
      evade: 0,
      health: fixed(5),
      damage: 1,
      horror: 1,
      victory: 1,
      keywords: [{ name: 'hunter' }],
    }),
    byHand: true,
  },
  fog.treachery({
    code: codes.fogOverInnsmouth,
    name: 'Fog over Innsmouth',
    traits: ['Hazard'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false, nextToAgenda: true },
    revelationTests: [{ skill: 'willpower', difficulty: 3 }],
    revelationWounds: [{ damage: 0, horror: 1 }],
    revelationDoom: [],
  }),
  {
    ...locals.enemy({
      code: codes.innsmouthTroublemaker,
      name: 'Innsmouth Troublemaker',
      traits: ['Humanoid', 'Hybrid', 'Criminal'],
      quantity: 2,
      fight: 4,
      evade: 2,
      health: fixed(3),
      damage: 2,
      horror: 0,
      keywords: [spawn('Location with the most clues'), { name: 'hunter' }],
    }),
    byHand: true,
  },
  locals.treachery({
    code: codes.innsmouthLook,
    name: 'Innsmouth Look',
    traits: ['Curse', 'Terror'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  locals.treachery({
    code: codes.furtiveLocals,
    name: 'Furtive Locals',
    traits: ['Terror'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false, nextToAgenda: true },
    revelationTests: [{ skill: 'intellect', difficulty: 3 }],
    revelationWounds: [{ damage: 1, horror: 0 }],
    revelationDoom: [],
  }),
  syzygy.treachery({
    code: codes.tidalAlignment,
    name: 'Tidal Alignment',
    traits: ['Omen'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        onChosen(
          aLocation({ investigators: { min: 1 } }),
          // Counted before the rise: only a location that couldn't rise stays where it was.
          timesValueOf(
            {
              kind: 'cards',
              of: eachInPlay({ typeCode: 'location', at: thatCard(), floodable: false }),
            },
            gainSurge(),
          ),
          changeFloodLevel('increase', thatCard()),
          takeDamage(1, eachInvestigator({ at: thatCard() })),
        ),
      ),
    ],
  }),
  syzygy.treachery({
    code: codes.syzygy,
    name: 'Syzygy',
    traits: ['Omen'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [{ damage: 0, horror: 2 }],
    revelationDoom: [{ doom: 1, on: 'agenda' }],
  }),
  hydra.enemy({
    code: codes.lloigor,
    name: 'Lloigor',
    traits: ['Monster'],
    fight: 3,
    evade: 4,
    health: fixed(5),
    damage: 1,
    horror: 1,
    victory: 1,
    keywords: [prey('Fewest cards in hand'), { name: 'aloof' }, { name: 'hunter' }],
  }),
  hydra.treachery({
    code: codes.psychicPull,
    name: 'Psychic Pull',
    traits: ['Power'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower' }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  malfunction.treachery({
    code: codes.malfunction,
    name: 'Malfunction',
    traits: ['Blunder'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
];
