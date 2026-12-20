import {
  GRID_CELLS_PER_CARD,
  afterAttacking,
  afterRevealing,
  afterTest,
  searchAndDraw,
  shuffleEncounterDeck,
  skillTest,
  cardCode,
  cardDbWith,
  decisionId,
  discardAtRandom,
  endYourTurn,
  loseActions,
  forEachInvestigator,
  takeDamage,
  takeDamageAndHorror,
  youMustEither,
  drawCards,
  eachInvestigator,
  encounterSetCode,
  fixed,
  forEachPoint,
  itsLocation,
  lead,
  mapId,
  onlyCopy,
  setAsideCopy,
  spawnEnemyAt,
  thatCard,
  whenAdvanced,
  whenRevealed,
  type Ability,
  type AbilityEffect,
  type CardCode,
  type CardDb,
  type CardStats,
  type GridCell,
} from '@arkham/engine';
import { decisionTextKey, prey, setBuilders, spawn } from '../card_builders';
import {
  GATHERING_CODES,
  GATHERING_SETS,
  theBarrier,
  theGatheringCards,
  theyreGettingOut,
} from '../the_gathering/cards';

/**
 * ArkhamDB encounter set codes of Return to the Gathering (Return to the Night of the Zealot,
 * 2017): the scenario's own set and the Ghouls of Umôrdhoth, which replaces the Core Set's Ghouls,
 * with the Core Set's sets it keeps.
 */
export const RETURN_TO_THE_GATHERING_SETS = {
  theGathering: GATHERING_SETS.theGathering,
  returnToTheGathering: encounterSetCode('return_to_the_gathering'),
  rats: GATHERING_SETS.rats,
  ghoulsOfUmordhoth: encounterSetCode('ghouls_of_umôrdhoth'),
  strikingFear: GATHERING_SETS.strikingFear,
  ancientEvils: GATHERING_SETS.ancientEvils,
  chillingCold: GATHERING_SETS.chillingCold,
} as const;

/** ArkhamDB card codes of the Return to cards the scenario definition refers to by name. */
export const RETURN_TO_THE_GATHERING_CODES = {
  mysteriousGateway: cardCode('50012'),
  study: cardCode('50013'),
  guestHall: cardCode('50014'),
  bedroom: cardCode('50015'),
  bathroom: cardCode('50016'),
  hallway: cardCode('50017'),
  attic: cardCode('50018'),
  fieldOfGraves: cardCode('50019'),
  cellar: cardCode('50020'),
  ghoulPits: cardCode('50021'),
  zealotsSeal: cardCode('50024'),
  chillFromBelow: cardCode('50040'),
} as const;

/**
 * Id of The Zealot's Seal's question to each investigator: 3 or fewer cards in hand, or 4 or more?
 * The game doesn't track hands, so each investigator answers for their own.
 */
export const ZEALOTS_SEAL_DECISION = decisionId('returnToTheGathering.zealotsSeal');

/**
 * Id of Chill from Below's question for each point the test failed by: discard 1 card at random,
 * or take 1 damage for the card an empty hand can't discard.
 */
export const CHILL_FROM_BELOW_DECISION = decisionId('returnToTheGathering.chillFromBelow');

const codes = RETURN_TO_THE_GATHERING_CODES;
const core = GATHERING_CODES;
const sets = RETURN_TO_THE_GATHERING_SETS;
const build = setBuilders(sets.returnToTheGathering);
const ghoulTraits = ['Humanoid', 'Monster', 'Ghoul'];
const zealotsSeal = decisionTextKey(ZEALOTS_SEAL_DECISION);
const chillFromBelow = decisionTextKey(CHILL_FROM_BELOW_DECISION);
const oneCard = GRID_CELLS_PER_CARD;

/** The map of the house, which the setup puts into play and every later location joins. */
export const RETURN_HOUSE = mapId('house');

/**
 * Where each location of the house lies on the map. The campaign guide places the four that start
 * in play (the Study left of the Guest Hall, the Bedroom above it and the Bathroom below); the
 * others are our own: the Hallway right of the Guest Hall, the Attic above it and the Cellar below,
 * each with what lies beyond it (Field of Graves, Ghoul Pits) further right, and the Parlor right
 * of the Hallway between them.
 */
export const RETURN_HOUSE_CELLS = {
  study: { column: 0, row: oneCard },
  bedroom: { column: oneCard, row: 0 },
  guestHall: { column: oneCard, row: oneCard },
  bathroom: { column: oneCard, row: 2 * oneCard },
  hallway: { column: 2 * oneCard, row: oneCard },
  attic: { column: 2 * oneCard, row: 0 },
  cellar: { column: 2 * oneCard, row: 2 * oneCard },
  parlor: { column: 3 * oneCard, row: oneCard },
  fieldOfGraves: { column: 3 * oneCard, row: 0 },
  ghoulPits: { column: 3 * oneCard, row: 2 * oneCard },
} as const satisfies Record<string, GridCell>;

const cells = RETURN_HOUSE_CELLS;

/**
 * "Put the set-aside <location> into play": each set-aside copy of `codes` joins the house at
 * `at`. The setup keeps one Attic and one Cellar of the Core Set's and the Return to versions, so
 * the Hallway names both and only the one still set aside moves (`setAsideCopy`).
 */
function putSetAsideIntoPlay(locations: readonly CardCode[], at: GridCell): AbilityEffect[] {
  return locations.map((code) => ({
    type: 'PutLocationIntoPlay',
    locationId: setAsideCopy(code),
    mapId: RETURN_HOUSE,
    at,
  }));
}

/**
 * The Study's "Forced – When an enemy attempts to spawn at a location that is not in play: Put
 * that location into play and spawn that enemy there.": one ability per set-aside location of
 * the house, as each joins the house at its own cell (`RETURN_HOUSE_CELLS`). Flesh-Eater (Spawn –
 * Attic) and Icy Ghoul (Spawn – Cellar) bring theirs into play early this way.
 */
function spawnsInTheHouse(): Ability[] {
  const outOfPlay = {
    Hallway: cells.hallway,
    Attic: cells.attic,
    Cellar: cells.cellar,
    Parlor: cells.parlor,
    'Field of Graves': cells.fieldOfGraves,
    'Ghoul Pits': cells.ghoulPits,
  } as const satisfies Record<string, GridCell>;
  return Object.entries(outOfPlay).map(([name, at]) => ({
    window: { on: 'spawnBlocked', filter: { name } },
    effects: [
      { type: 'PutLocationIntoPlay', locationId: itsLocation(), mapId: RETURN_HOUSE, at },
      spawnEnemyAt(thatCard(), itsLocation()),
    ],
  }));
}

/** Swarm of Rats, of the Core Set's Rats set, which the Ghoul Pits draw. */
const swarmOfRats = cardCode('01159');

/** The investigator Mysterious Gateway moves into the Hole in the Wall, its only one then. */
const inTheHallway = eachInvestigator({ at: onlyCopy(codes.hallway) });

/**
 * Hand-entered card data for Return to the Gathering's own cards, keyed by the real ArkhamDB
 * codes: names, numbers, traits, keywords, connection symbols (read from the cards' pictures) and
 * what the game needs to run its acts and the house; no card text, JSON or images. Treacheries
 * whose text the game doesn't run are played by hand (`byHand`).
 *
 * Left to the players for now (#1878): the Bathroom's lost actions after a symbol token drawn
 * from a real bag (the app only hears the tokens it drew), and the Acolyte of Umôrdhoth's "cannot be evaded" while its investigator has no cards in hand
 * (the app doesn't know the hands).
 */
export const returnToTheGatheringCardDefs: readonly CardStats[] = [
  build.act({
    code: codes.mysteriousGateway,
    name: 'Mysterious Gateway',
    stage: 1,
    cluesPerInvestigator: 3,
    spentAt: codes.guestHall,
    // The chosen investigator is the only one in the Hole in the Wall once moved there (entering
    // reveals it), so the test and its discards are theirs.
    abilities: [
      whenAdvanced(
        ...putSetAsideIntoPlay([codes.hallway], cells.hallway),
        {
          type: 'MoveInvestigator',
          investigatorId: {
            ref: 'pick',
            among: eachInvestigator({ at: onlyCopy(codes.guestHall) }),
            chooser: 'lead',
          },
          to: onlyCopy(codes.hallway),
          ignoreConnections: true,
        },
        {
          type: 'TestSkill',
          investigatorId: inTheHallway,
          cardId: { ref: 'self' },
          test: { skill: 'willpower', difficulty: 4 },
          onPass: [],
          onFail: [forEachPoint(discardAtRandom(1, inTheHallway))],
        },
      ),
    ],
  }),
  build.location({
    code: codes.study,
    name: 'Study',
    symbol: 'circle',
    connectsTo: ['t'],
    shroud: 3,
    cluesPerInvestigator: 1,
    // "Only the lead investigator can activate": an action is taken in the taker's own turn, so
    // the lead's turn being in progress means the lead takes it.
    actions: [{ actions: 2, condition: { kind: 'turn', of: lead() }, effects: [drawCards(3)] }],
    abilities: spawnsInTheHouse(),
  }),
  build.location({
    code: codes.guestHall,
    name: 'Guest Hall',
    symbol: 't',
    connectsTo: ['circle', 'heart', 'star', 'square'],
    shroud: 1,
    cluesPerInvestigator: 0,
    restrictions: [{ cannot: ['draw'], what: 'actions', of: 'investigatorsHere' }],
  }),
  build.location({
    code: codes.bedroom,
    name: 'Bedroom',
    symbol: 'heart',
    connectsTo: ['t'],
    shroud: 2,
    cluesPerInvestigator: 1,
    abilities: [afterTest('investigate', 'fail', discardAtRandom(1))],
  }),
  build.location({
    code: codes.bathroom,
    name: 'Bathroom',
    symbol: 'star',
    connectsTo: ['t'],
    shroud: 1,
    cluesPerInvestigator: 1,
    abilities: afterRevealing(
      'investigate',
      ['skull', 'cultist', 'tablet', 'autoFail'],
      loseActions('all'),
      endYourTurn(),
    ),
  }),
  build.location({
    code: codes.hallway,
    name: 'Hallway',
    unrevealedName: 'Hole in the Wall',
    symbol: 'square',
    connectsTo: ['t', 'triangle', 'plus', 'diamond'],
    unrevealedConnectsTo: ['t'],
    shroud: 1,
    cluesPerInvestigator: 0,
    abilities: [
      whenRevealed(
        ...putSetAsideIntoPlay([core.attic, codes.attic], cells.attic),
        ...putSetAsideIntoPlay([core.cellar, codes.cellar], cells.cellar),
        ...putSetAsideIntoPlay([core.parlor], cells.parlor),
      ),
    ],
  }),
  build.location({
    code: codes.attic,
    name: 'Attic',
    symbol: 'triangle',
    connectsTo: ['square', 'moon'],
    unrevealedConnectsTo: ['square'],
    shroud: 3,
    cluesPerInvestigator: 1,
    abilities: [whenRevealed(...putSetAsideIntoPlay([codes.fieldOfGraves], cells.fieldOfGraves))],
  }),
  build.location({
    code: codes.fieldOfGraves,
    name: 'Field of Graves',
    unrevealedName: 'Far Above Your House',
    symbol: 'moon',
    connectsTo: ['triangle'],
    shroud: 2,
    cluesPerInvestigator: 1,
    victory: 1,
    abilities: [
      whenRevealed(
        skillTest('willpower', 4, {
          onFail: [forEachPoint(discardAtRandom(1, eachInvestigator()))],
        }),
      ),
    ],
  }),
  build.location({
    code: codes.cellar,
    name: 'Cellar',
    symbol: 'plus',
    connectsTo: ['square', 'tilde'],
    unrevealedConnectsTo: ['square'],
    shroud: 2,
    cluesPerInvestigator: 1,
    abilities: [whenRevealed(...putSetAsideIntoPlay([codes.ghoulPits], cells.ghoulPits))],
  }),
  build.location({
    code: codes.ghoulPits,
    name: 'Ghoul Pits',
    unrevealedName: 'Deep Below Your House',
    symbol: 'tilde',
    connectsTo: ['plus'],
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    abilities: [
      whenRevealed(
        // "Shuffle the encounter deck" is a sentence of its own, so a passed test shuffles too.
        skillTest('agility', 3, {
          onPass: [shuffleEncounterDeck()],
          onFail: [forEachPoint(searchAndDraw({ code: swarmOfRats })), shuffleEncounterDeck()],
        }),
      ),
    ],
  }),
  build.enemy({
    code: '50022',
    name: 'Corpse-Hungry Ghoul',
    traits: ghoulTraits,
    fight: 4,
    evade: 3,
    health: fixed(3),
    damage: 2,
    horror: 2,
    victory: 1,
    keywords: [spawn('Bedroom'), { name: 'hunter' }],
  }),
  build.enemy({
    code: '50023',
    name: 'Ghoul from the Depths',
    traits: ghoulTraits,
    fight: 3,
    evade: 2,
    health: fixed(4),
    damage: 1,
    horror: 1,
    victory: 1,
    keywords: [spawn('Bathroom'), { name: 'retaliate' }],
  }),
  build.treachery({
    code: codes.zealotsSeal,
    name: "The Zealot's Seal",
    traits: ['Hex'],
    quantity: 2,
    abilities: [
      forEachInvestigator(
        whenRevealed(
          youMustEither(ZEALOTS_SEAL_DECISION, `${zealotsSeal}.prompt`, [
            {
              id: 'few',
              label: `${zealotsSeal}.few`,
              effects: [takeDamageAndHorror({ damage: 1, horror: 1 })],
            },
            {
              id: 'many',
              label: `${zealotsSeal}.many`,
              effects: [skillTest('willpower', 2, { onFail: [discardAtRandom(2)] })],
            },
          ]),
        ),
      ),
    ],
  }),
  build.enemy({
    code: '50038',
    name: 'Grave-Eater',
    set: sets.ghoulsOfUmordhoth,
    traits: ghoulTraits,
    fight: 2,
    evade: 2,
    health: fixed(2),
    damage: 1,
    horror: 1,
    quantity: 3,
    abilities: [afterAttacking(discardAtRandom(1))],
  }),
  build.enemy({
    code: '50039',
    name: 'Acolyte of Umôrdhoth',
    set: sets.ghoulsOfUmordhoth,
    traits: ghoulTraits,
    fight: 3,
    evade: 2,
    health: fixed(3),
    damage: 1,
    horror: 1,
    keywords: [prey('Fewest cards in hand')],
  }),
  build.treachery({
    code: codes.chillFromBelow,
    name: 'Chill from Below',
    set: sets.ghoulsOfUmordhoth,
    traits: ['Hazard'],
    quantity: 3,
    abilities: [
      whenRevealed(
        skillTest('willpower', 3, {
          onFail: [
            forEachPoint(
              youMustEither(CHILL_FROM_BELOW_DECISION, `${chillFromBelow}.prompt`, [
                {
                  id: 'discard',
                  label: `${chillFromBelow}.discard`,
                  effects: [discardAtRandom(1)],
                },
                { id: 'handEmpty', label: `${chillFromBelow}.handEmpty`, effects: [takeDamage(1)] },
              ]),
            ),
          ],
        }),
      ),
    ],
  }),
];

/**
 * Card data for Return to the Gathering: The Gathering's, its own cards, and agenda 3 and act 2
 * built for its own Hallway and act 1 (`theyreGettingOut`, `theBarrier`), which replace the Core
 * Set's under the same codes. Put it in the `EngineContext` to play it.
 */
export const returnToTheGatheringCards: CardDb = cardDbWith(theGatheringCards, [
  ...returnToTheGatheringCardDefs,
  theyreGettingOut(codes.hallway, codes.mysteriousGateway),
  theBarrier(codes.hallway),
]);
