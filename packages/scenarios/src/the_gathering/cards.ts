import {
  atLocation,
  GRID_CELLS_PER_CARD,
  advanceAct,
  checkDoomThreshold,
  afterEntering,
  afterTest,
  atEndOfPhase,
  drawDiscardingUntil,
  lead,
  move,
  outOfGame,
  setAsideCopy,
  shuffleEncounterDiscard,
  atEndOfRound,
  atEndOfTurn,
  attachToLocation,
  cardCode,
  cardDbFrom,
  decisionId,
  defeatEachInvestigator,
  discardAsset,
  discardAtRandom,
  discardEachEnemy,
  discardSelf,
  eachEnemy,
  eachInvestigator,
  forEachEnemy,
  duringAct,
  encounterSetCode,
  fixed,
  endScenario,
  leadDecides,
  mapId,
  moveTo,
  moveEnemyTowards,
  onlyCopy,
  parleyAction,
  perInvestigator,
  placeDoomOnAgenda,
  placeDoomOnSelf,
  putIntoThreatArea,
  putMapIntoPlay,
  resolutionId,
  revealLocation,
  self,
  skillTest,
  forEachPoint,
  spawnEnemyAt,
  takeControl,
  takeDamage,
  takeHorror,
  thereAre,
  trait,
  whenAdvanced,
  whenEnemyDefeated,
  whenRevealed,
  youMustEither,
  type AddMapStep,
  type CardCode,
  type CardDb,
  type CardStats,
  resignAction,
} from '@arkham/engine';
import { decisionTextKey, picturesOf, prey, setBuilders, spawn } from '../card_builders';

/**
 * ArkhamDB encounter set codes of The Gathering (Core Set, 2016): the
 * scenario's own set plus the generic sets its setup gathers.
 */
export const GATHERING_SETS = {
  theGathering: encounterSetCode('torch'),
  rats: encounterSetCode('rats'),
  ghouls: encounterSetCode('ghouls'),
  strikingFear: encounterSetCode('striking_fear'),
  ancientEvils: encounterSetCode('ancient_evils'),
  chillingCold: encounterSetCode('chilling_cold'),
} as const;

/** ArkhamDB card codes of the cards the scenario definition refers to by name. */
export const GATHERING_CODES = {
  whatsGoingOn: cardCode('01105'),
  riseOfTheGhouls: cardCode('01106'),
  theyreGettingOut: cardCode('01107'),
  trapped: cardCode('01108'),
  theBarrier: cardCode('01109'),
  whatHaveYouDone: cardCode('01110'),
  study: cardCode('01111'),
  hallway: cardCode('01112'),
  attic: cardCode('01113'),
  cellar: cardCode('01114'),
  parlor: cardCode('01115'),
  ghoulPriest: cardCode('01116'),
  ghoulMinion: cardCode('01160'),
  fleshEater: cardCode('01118'),
  icyGhoul: cardCode('01119'),
  litaChantler: cardCode('01117'),
  obscuringFog: cardCode('01168'),
} as const;

/**
 * The Gathering's resolutions, as the campaign guide numbers them: R1 the
 * house is burned down, R2 it is left standing (both from act 3), R3 the
 * investigators are trapped in the house (agenda 3 before act 3).
 */
export const GATHERING_RESOLUTIONS = {
  burnedDown: resolutionId('R1'),
  leftStanding: resolutionId('R2'),
  trapped: resolutionId('R3'),
} as const;

/** Id of agenda 1's question to the lead investigator: each investigator discards a random card, or the lead takes 2 horror. */
export const WHATS_GOING_ON_DECISION = decisionId('theGathering.whatsGoingOn');

/**
 * Id of Crypt Chill's question to its drawer after a failed test: discard an asset they control,
 * or take 2 damage if they control none.
 */
export const CRYPT_CHILL_DECISION = decisionId('theGathering.cryptChill');

/** Id of act 2's question as the round ends: do the investigators in the Hallway spend the clues? */
export const THE_BARRIER_DECISION = decisionId('theGathering.theBarrier');

/** Id of act 3's question to the lead investigator: burn the house down or not. */
export const BURN_THE_HOUSE_DECISION = decisionId('theGathering.burnTheHouse');

const codes = GATHERING_CODES;
const sets = GATHERING_SETS;
/** Builders for this scenario's own cards. */
const build = setBuilders(sets.theGathering);
const whatsGoingOn = decisionTextKey(WHATS_GOING_ON_DECISION);
const burnTheHouse = decisionTextKey(BURN_THE_HOUSE_DECISION);
const cryptChill = decisionTextKey(CRYPT_CHILL_DECISION);
const ghoulTraits = ['Humanoid', 'Monster', 'Ghoul'];
/** "While you control Lita Chantler": she is in an investigator's play area. */
const whileControlled = thereAre(eachInvestigator({ controlling: self() }), { min: 1 });

/** One card step on the layout grid, which is finer than a card. */
const oneCard = GRID_CELLS_PER_CARD;

/**
 * The house as act 1 ("Trapped") reveals it: the Hallway connects to the
 * Attic, the Cellar and the Parlor. The campaign guide gives no placement for
 * this scenario, so the cells are our own: a star around the Hallway, with the
 * Attic above it, the Cellar below it and the Parlor to its right, each one card
 * step away. Not part of `theGathering.setup`: these
 * locations start set aside, and act 1's reverse side puts them into play
 * (`putMapIntoPlay`).
 */
export const theGatheringHouse: AddMapStep = {
  kind: 'addMap',
  mapId: mapId('house'),
  name: 'House',
  locations: [
    { code: codes.hallway, at: { column: 0, row: oneCard } },
    { code: codes.attic, at: { column: 0, row: 0 } },
    { code: codes.cellar, at: { column: 0, row: 2 * oneCard } },
    { code: codes.parlor, at: { column: oneCard, row: oneCard } },
  ],
};

/**
 * Agenda 3, "They're Getting Out!", for the house whose Hallway is `hallway` and whose first act is
 * `firstAct`: its text names the Hallway, and the Return to box swaps in a Hallway and an act 1 of
 * its own (Return to the Gathering), so each scenario builds it with its own.
 */
export function theyreGettingOut(hallway: CardCode, firstAct: CardCode): CardStats {
  return build.agenda({
    code: codes.theyreGettingOut,
    name: "They're Getting Out!",
    stage: 3,
    doom: 10,
    // Before act 3 the investigators are trapped; at act 3 nobody is left, so the scenario ends
    // without a resolution, and the resolution proposal carries the card's physical trauma.
    abilities: [
      atEndOfPhase(
        'enemy',
        moveEnemyTowards(
          eachEnemy({ trait: trait('Ghoul'), unengaged: true }),
          onlyCopy(codes.parlor),
        ),
      ),
      forEachEnemy(
        { trait: trait('Ghoul'), at: [onlyCopy(hallway), onlyCopy(codes.parlor)] },
        atEndOfRound(placeDoomOnSelf(1)),
      ),
      duringAct(
        [firstAct, codes.theBarrier],
        whenAdvanced(endScenario(GATHERING_RESOLUTIONS.trapped)),
      ),
      duringAct(
        [codes.whatHaveYouDone],
        whenAdvanced(defeatEachInvestigator({ trauma: 'physical' })),
      ),
    ],
  });
}

/**
 * Act 2, "The Barrier", for the house whose Hallway is `hallway`, built per scenario like
 * `theyreGettingOut`.
 */
export function theBarrier(hallway: CardCode): CardStats {
  return build.act({
    code: codes.theBarrier,
    name: 'The Barrier',
    stage: 2,
    // Objective: no spend during a turn; the investigators in the Hallway are asked as the round
    // ends. The Parlor has been in play, unrevealed, since act 1 put the house into play.
    advance: {
      kind: 'spendCluesAtRoundEnd',
      decision: THE_BARRIER_DECISION,
      on: 'whenRoundEnds',
      clues: perInvestigator(3),
      location: hallway,
    },
    abilities: [
      whenAdvanced(
        revealLocation(onlyCopy(codes.parlor)),
        move(setAsideCopy(codes.litaChantler), atLocation(onlyCopy(codes.parlor))),
        spawnEnemyAt(onlyCopy(codes.ghoulPriest), onlyCopy(hallway)),
      ),
    ],
  });
}

/**
 * Hand-entered card data for The Gathering, keyed by the real ArkhamDB codes
 * so it lines up with the cached card data later. Only names, codes, numbers,
 * traits, keywords and abilities (revelation test skills and difficulties
 * checked against ArkhamDB's `core_encounter.json`) and where each side's picture
 * is on ArkhamDB – no card text, no ArkhamDB JSON, no images – so it may be
 * committed (see CLAUDE.md). `arkhamdb_check.test.ts` holds it to ArkhamDB's
 * data; it is also the test scenario for the generic rules.
 */
export const theGatheringCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.whatsGoingOn,
    name: "What's Going On?!",
    stage: 1,
    doom: 3,
    abilities: [
      whenAdvanced(
        leadDecides(WHATS_GOING_ON_DECISION, `${whatsGoingOn}.prompt`, [
          {
            id: 'discard',
            label: `${whatsGoingOn}.discard`,
            effects: [discardAtRandom(1, { ref: 'eachInvestigator' })],
          },
          {
            id: 'horror',
            label: `${whatsGoingOn}.horror`,
            effects: [takeHorror(2, { ref: 'lead' })],
          },
        ]),
      ),
    ],
  }),
  build.agenda({
    code: codes.riseOfTheGhouls,
    name: 'Rise of the Ghouls',
    stage: 2,
    doom: 7,
    abilities: [
      whenAdvanced(
        shuffleEncounterDiscard(),
        drawDiscardingUntil({ trait: trait('Ghoul'), typeCode: 'enemy' }, lead()),
      ),
    ],
  }),
  theyreGettingOut(codes.hallway, codes.trapped),
  build.act({
    code: codes.trapped,
    name: 'Trapped',
    stage: 1,
    cluesPerInvestigator: 2,
    // The map comes first, so the Hallway is in play when the investigators move there.
    abilities: [
      whenAdvanced(
        ...putMapIntoPlay(theGatheringHouse),
        discardEachEnemy({ at: onlyCopy(codes.study) }),
        moveTo(onlyCopy(codes.hallway), eachInvestigator()),
        move(onlyCopy(codes.study), outOfGame),
      ),
    ],
  }),
  theBarrier(codes.hallway),
  build.act({
    code: codes.whatHaveYouDone,
    name: 'What Have You Done?',
    stage: 3,
    // Objective: the act advances by itself once the Ghoul Priest is defeated.
    abilities: [
      whenEnemyDefeated(codes.ghoulPriest, advanceAct()),
      whenAdvanced(
        leadDecides(BURN_THE_HOUSE_DECISION, `${burnTheHouse}.prompt`, [
          {
            id: 'burn',
            label: `${burnTheHouse}.burn`,
            effects: [endScenario(GATHERING_RESOLUTIONS.burnedDown)],
          },
          {
            id: 'spare',
            label: `${burnTheHouse}.spare`,
            effects: [endScenario(GATHERING_RESOLUTIONS.leftStanding)],
          },
        ]),
      ),
    ],
  }),
  build.location({
    code: codes.study,
    name: 'Study',
    symbol: 'circle',
    connectsTo: [],
    shroud: 2,
    cluesPerInvestigator: 2,
  }),
  build.location({
    code: codes.hallway,
    name: 'Hallway',
    symbol: 'square',
    connectsTo: ['triangle', 'plus', 'diamond'],
    shroud: 1,
    cluesPerInvestigator: 0,
  }),
  build.location({
    code: codes.attic,
    name: 'Attic',
    symbol: 'triangle',
    connectsTo: ['square'],
    shroud: 1,
    cluesPerInvestigator: 2,
    victory: 1,
    abilities: [afterEntering(takeHorror(1))],
  }),
  build.location({
    code: codes.cellar,
    name: 'Cellar',
    symbol: 'plus',
    connectsTo: ['square'],
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 1,
    abilities: [afterEntering(takeDamage(1))],
  }),
  build.location({
    code: codes.parlor,
    name: 'Parlor',
    symbol: 'diamond',
    connectsTo: ['square'],
    shroud: 2,
    cluesPerInvestigator: 0,
    actions: [resignAction()],
    // The barrier on its unrevealed side: act 2 reveals it.
    restrictions: [{ cannot: 'moveInto', of: 'self', unrevealed: true }],
  }),
  build.enemy({
    code: codes.ghoulPriest,
    name: 'Ghoul Priest',
    traits: [...ghoulTraits, 'Elite'],
    fight: 4,
    evade: 4,
    health: perInvestigator(5),
    damage: 2,
    horror: 2,
    victory: 2,
    keywords: [{ name: 'hunter' }, prey('Highest [combat]'), { name: 'retaliate' }],
  }),
  {
    code: codes.litaChantler,
    name: 'Lita Chantler',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally')],
    // Her printed sanity (3) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(3),
    encounterCode: sets.theGathering,
    quantity: 1,
    // The Parlor grants this "while Lita Chantler is not controlled by a player". She comes into
    // play only there (act 2), and a controlled card in a play area offers no actions, so the
    // action can sit on her own card.
    actions: [parleyAction({ effects: [skillTest('intellect', 4, { onPass: [takeControl()] })] })],
    // "While you control Lita Chantler, she gains: Each investigator at your location gets +1
    // [combat]. [reaction] When an investigator at your location successfully attacks a [[Monster]]
    // enemy: That investigator deals +1 damage." The reaction is offered as the pass's damage,
    // which the players lower if they don't use it.
    modifiers: [
      { value: 'combat', of: 'investigatorsHere', by: 1, while: whileControlled },
      {
        value: 'attackDamage',
        of: 'investigatorsHere',
        against: { trait: trait('Monster') },
        by: 1,
        while: whileControlled,
      },
    ],
    ...picturesOf(codes.litaChantler, 'front'),
  },
  build.enemy({
    code: '01118',
    name: 'Flesh-Eater',
    traits: ghoulTraits,
    fight: 4,
    evade: 1,
    health: fixed(4),
    damage: 1,
    horror: 2,
    victory: 1,
    keywords: [spawn('Attic')],
  }),
  build.enemy({
    code: '01119',
    name: 'Icy Ghoul',
    traits: ghoulTraits,
    fight: 3,
    evade: 4,
    health: fixed(4),
    damage: 2,
    horror: 1,
    victory: 1,
    keywords: [spawn('Cellar')],
  }),
  build.enemy({
    code: '01159',
    name: 'Swarm of Rats',
    set: sets.rats,
    traits: ['Creature'],
    fight: 1,
    evade: 3,
    health: fixed(1),
    damage: 1,
    horror: 0,
    quantity: 3,
    keywords: [{ name: 'hunter' }],
  }),
  build.enemy({
    code: '01160',
    name: 'Ghoul Minion',
    set: sets.ghouls,
    traits: ghoulTraits,
    fight: 2,
    evade: 2,
    health: fixed(2),
    damage: 1,
    horror: 1,
    quantity: 3,
  }),
  build.enemy({
    code: '01161',
    name: 'Ravenous Ghoul',
    set: sets.ghouls,
    traits: ghoulTraits,
    fight: 3,
    evade: 3,
    health: fixed(3),
    damage: 1,
    horror: 1,
    keywords: [prey('Lowest remaining health')],
  }),
  build.treachery({
    code: '01162',
    name: 'Grasping Hands',
    set: sets.ghouls,
    traits: ['Hazard'],
    quantity: 3,
    abilities: [whenRevealed(skillTest('agility', 3, { onFail: [forEachPoint(takeDamage(1))] }))],
  }),
  build.treachery({
    code: '01163',
    name: 'Rotting Remains',
    set: sets.strikingFear,
    traits: ['Terror'],
    quantity: 3,
    abilities: [whenRevealed(skillTest('willpower', 3, { onFail: [forEachPoint(takeHorror(1))] }))],
  }),
  build.treachery({
    code: '01164',
    name: 'Frozen in Fear',
    set: sets.strikingFear,
    traits: ['Terror'],
    quantity: 2,
    abilities: [
      whenRevealed(putIntoThreatArea()),
      atEndOfTurn(skillTest('willpower', 3, { onPass: [discardSelf()] })),
    ],
    modifiers: [
      {
        value: 'actionCost',
        of: 'threatArea',
        actions: ['move', 'fight', 'evade'],
        limit: { per: 'round' },
        by: 1,
      },
    ],
  }),
  build.treachery({
    code: '01165',
    name: 'Dissonant Voices',
    set: sets.strikingFear,
    traits: ['Terror'],
    quantity: 2,
    abilities: [whenRevealed(putIntoThreatArea()), atEndOfRound(discardSelf())],
    restrictions: [
      { cannot: ['play'], what: 'cards', of: 'threatArea', cards: { types: ['asset', 'event'] } },
    ],
  }),
  build.treachery({
    code: '01166',
    name: 'Ancient Evils',
    set: sets.ancientEvils,
    traits: ['Omen'],
    quantity: 3,
    abilities: [whenRevealed(placeDoomOnAgenda(1), checkDoomThreshold())],
  }),
  build.treachery({
    code: '01167',
    name: 'Crypt Chill',
    set: sets.chillingCold,
    traits: ['Hazard'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('willpower', 4, {
          // "If you cannot" discard an asset: the players know whether they control one, the game doesn't.
          onFail: [
            youMustEither(CRYPT_CHILL_DECISION, `${cryptChill}.prompt`, [
              { id: 'asset', label: `${cryptChill}.asset`, effects: [discardAsset()] },
              { id: 'damage', label: `${cryptChill}.damage`, effects: [takeDamage(2)] },
            ]),
          ],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.obscuringFog,
    name: 'Obscuring Fog',
    set: sets.chillingCold,
    traits: ['Hazard'],
    quantity: 2,
    limit: 'onePerLocation',
    modifiers: [{ value: 'shroud', of: 'host', by: 2 }],
    abilities: [whenRevealed(attachToLocation()), afterTest('investigate', 'pass', discardSelf())],
  }),
];

/** Card data for The Gathering; put it in the `EngineContext` to play it. */
export const theGatheringCards: CardDb = cardDbFrom(theGatheringCardDefs);
