import {
  whenEnemyDefeated,
  spawnEnemyAt,
  shuffleEncounterDiscard,
  refillEncounterDeck,
  discardEncounterCardsUntil,
  forEachCard,
  eachInZone,
  encounterDiscard,
  thatCard,
  placeDoomOn,
  ifCondition,
  type AbilityEffect,
  duringAct,
  discardEachEnemy,
  becomeActAndAgenda,
  perInvestigator,
  advanceAct,
  afterEngaging,
  afterEntering,
  atEndOfEachTurn,
  atEndOfRound,
  cardCode,
  cardDbWith,
  decisionId,
  eachInvestigator,
  self,
  thereAre,
  encounterSetCode,
  endScenario,
  fixed,
  heal,
  healEnemy,
  itsLocation,
  mapId,
  onlyCopy,
  placeDoomOnAgenda,
  putIntoThreatArea,
  putLocationIntoPlay,
  readyCard,
  resolutionId,
  skillTest,
  takeRandomBasicWeakness,
  forEachInvestigator,
  forEachPoint,
  skillTestOfEither,
  placeCluesOnSelf,
  placeCluesOnSelfUpTo,
  discardSelf,
  discardFromHand,
  setAside,
  takeDamageAndHorror,
  takeHorror,
  trait,
  whenAdvanced,
  whenAnInvestigatorEnters,
  whenDefeated,
  whenRevealed,
  youMustEither,
  GRID_CELLS_PER_CARD,
  type CardDb,
  type CardStats,
  type GridCell,
  resignAction,
  oneOrTwoInvestigators,
  threeOrFourInvestigators,
} from '@arkham/engine';
import { decisionTextKey, prey, setBuilders } from '../card_builders';
import { theMidnightMasksCards } from '../the_midnight_masks/cards';

/**
 * ArkhamDB encounter set codes of The Devourer Below (Core Set, 2016): the
 * scenario's own set and the four Agents sets, of which setup picks one at
 * random. Ghouls, Striking Fear and Ancient Evils are The Gathering's
 * (`GATHERING_SETS`), Dark Cult is The Midnight Masks' (`MIDNIGHT_MASKS_SETS`).
 */
export const DEVOURER_BELOW_SETS = {
  theDevourerBelow: encounterSetCode('tentacles'),
  agentsOfYogSothoth: encounterSetCode('agents_of_yog'),
  agentsOfShubNiggurath: encounterSetCode('agents_of_shub'),
  agentsOfCthulhu: encounterSetCode('agents_of_cthulhu'),
  agentsOfHastur: encounterSetCode('agents_of_hastur'),
} as const;

/** ArkhamDB card codes of the cards the scenario definition refers to by name. */
export const DEVOURER_BELOW_CODES = {
  theArkhamWoods: cardCode('01143'),
  yithianObserver: cardCode('01177'),
  theRitualBegins: cardCode('01144'),
  vengeanceAwaits: cardCode('01145'),
  investigatingTheTrail: cardCode('01146'),
  intoTheDarkness: cardCode('01147'),
  disruptingTheRitual: cardCode('01148'),
  mainPath: cardCode('01149'),
  arkhamWoodsUnhallowedGround: cardCode('01150'),
  arkhamWoodsTwistingPaths: cardCode('01151'),
  arkhamWoodsOldHouse: cardCode('01152'),
  arkhamWoodsCliffside: cardCode('01153'),
  arkhamWoodsTangledThicket: cardCode('01154'),
  arkhamWoodsQuietGlade: cardCode('01155'),
  ritualSite: cardCode('01156'),
  umordhoth: cardCode('01157'),
  /** The Gathering's Lita Chantler, a player card by now: Umôrdhoth's action asks for her. */
  litaChantler: cardCode('01117'),
} as const;

/**
 * The Devourer Below's resolutions as the campaign guide numbers them: R1 the
 * ritual is disrupted (act 3 advances), R2 Umôrdhoth is defeated, R3 Lita is
 * sacrificed to it.
 */
export const DEVOURER_BELOW_RESOLUTIONS = {
  ritualBroken: resolutionId('R1'),
  umordhothRepelled: resolutionId('R2'),
  litaSacrificed: resolutionId('R3'),
} as const;

/** The map of the Main Path and the Arkham Woods, which the Ritual Site joins. */
export const WOODS_MAP = mapId('woods');

/** One card step on the layout grid, which is finer than a card. */
const oneCard = GRID_CELLS_PER_CARD;

/** The layout cell of the Main Path, in the middle of the Woods around it. */
export const MAIN_PATH_CELL: GridCell = { column: oneCard, row: oneCard };

/** The four corners around the Main Path, which setup fills with Arkham Woods at random. */
export const WOODS_CORNER_CELLS: readonly GridCell[] = [
  { column: 0, row: 0 },
  { column: 2 * oneCard, row: 0 },
  { column: 0, row: 2 * oneCard },
  { column: 2 * oneCard, row: 2 * oneCard },
];

/** The Ritual Site's cell: above the Main Path, between the two upper Woods. */
const RITUAL_SITE_CELL: GridCell = { column: oneCard, row: 0 };

/** Id of Offer of Power's question to its drawer: draw 2 cards and place 2 doom, or take 2 horror. */
export const OFFER_OF_POWER_DECISION = decisionId('theDevourerBelow.offerOfPower');

/** Id of Umôrdhoth's Wrath's question for each point its test fails by: discard a card or take 1 damage and 1 horror. */
export const UMORDHOTHS_WRATH_DECISION = decisionId('theDevourerBelow.umordhothsWrath');

/**
 * Id of the question to whoever takes Umôrdhoth's action: do they control Lita Chantler? She is a
 * player card by now (earned in The Gathering), which the game doesn't track, so only the taker
 * can say.
 */
export const LITA_SACRIFICE_DECISION = decisionId('theDevourerBelow.litaSacrifice');

/** Id of the Quiet Glade action's question to its taker: heal 1 damage or 1 horror. */
export const QUIET_GLADE_DECISION = decisionId('theDevourerBelow.quietGlade');

/** Id of the question to whoever takes Disrupting the Ritual's action: test willpower or agility. */
export const DISRUPTING_THE_RITUAL_DECISION = decisionId('theDevourerBelow.disruptingTheRitual');

const sets = DEVOURER_BELOW_SETS;
const codes = DEVOURER_BELOW_CODES;
/** Builders for this scenario's own cards. */
const build = setBuilders(sets.theDevourerBelow);
const offerOfPower = decisionTextKey(OFFER_OF_POWER_DECISION);
const quietGlade = decisionTextKey(QUIET_GLADE_DECISION);
const umordhothsWrath = decisionTextKey(UMORDHOTHS_WRATH_DECISION);
const litaSacrifice = decisionTextKey(LITA_SACRIFICE_DECISION);
const woods = ['Woods'];
/** "Screeching Byakhee gets +1 fight and +1 evade" while its engaged investigator is near madness. */
const byakheeFrenzy = ['fight', 'evade'] as const;

/** "A [[Monster]] enemy", which agenda 1's reverse side discards until. */
const monsterEnemy = { trait: trait('Monster'), typeCode: 'enemy' } as const;

/**
 * Act 2's reverse side after its shuffle: "Discard cards from the top of the encounter deck until
 * 1 enemy is discarded (2 enemies instead if there are 3 or more players in the game). Spawn each
 * discarded enemy at the Ritual Site." The discard was just shuffled in, so the topmost enemies
 * there are the ones discarded.
 */
function enemiesToTheRitualSite(count: number): AbilityEffect[] {
  return [
    discardEncounterCardsUntil({ typeCode: 'enemy' }, count),
    forEachCard(
      eachInZone(encounterDiscard, { typeCode: 'enemy', first: fixed(count) }),
      spawnEnemyAt(thatCard(), onlyCopy(codes.ritualSite)),
    ),
    refillEncounterDeck(),
  ];
}

/**
 * Hand-entered card data for The Devourer Below, keyed by the real ArkhamDB
 * codes; like The Midnight Masks', only names, codes, numbers, traits,
 * keywords and abilities (test skills and difficulties checked against
 * ArkhamDB's core set data), no card text, JSON or images. The six Arkham
 * Woods share their name, so their keys in `DEVOURER_BELOW_CODES` add the
 * subtitle printed on each one (Unhallowed Ground, Twisting Paths, …).
 * Effects the engine has no rule for yet are left out, so the players resolve
 * them from the card:
 *
 * - the madness weaknesses and Offer of Power's 2 cards
 */
export const theDevourerBelowCardDefs: readonly CardStats[] = [
  build.agenda({
    code: '01143',
    name: 'The Arkham Woods',
    stage: 1,
    doom: 4,
    abilities: [
      whenAdvanced(
        shuffleEncounterDiscard(),
        discardEncounterCardsUntil(monsterEnemy),
        forEachCard(
          eachInZone(encounterDiscard, { ...monsterEnemy, first: fixed(1) }),
          spawnEnemyAt(thatCard(), onlyCopy(codes.mainPath)),
          placeDoomOn(thatCard(), 1),
        ),
        refillEncounterDeck(),
      ),
    ],
  }),
  build.agenda({
    code: '01144',
    name: 'The Ritual Begins',
    stage: 2,
    doom: 5,
    // "Each enemy gets +1 fight and +1 evade."
    modifiers: [
      { value: 'fight', of: 'eachEnemy', by: 1 },
      { value: 'evade', of: 'eachEnemy', by: 1 },
    ],
    // Reverse side: "In player order, each investigator must test [willpower] (6). Each
    // investigator who fails must search the collection for a random basic [[Madness]] weakness
    // and add it to his or her hand."
    abilities: [
      forEachInvestigator(
        whenAdvanced(
          skillTest('willpower', 6, { onFail: [takeRandomBasicWeakness(trait('Madness'))] }),
        ),
      ),
    ],
  }),
  build.agenda({
    code: '01145',
    name: 'Vengeance Awaits',
    stage: 3,
    doom: 5,
    abilities: [
      // "When this agenda advances": at act 1 the Ritual Site is still set aside.
      duringAct(
        [codes.investigatingTheTrail],
        whenAdvanced(
          ...putLocationIntoPlay(codes.ritualSite, WOODS_MAP, { at: RITUAL_SITE_CELL }),
          spawnEnemyAt(onlyCopy(codes.umordhoth), onlyCopy(codes.ritualSite)),
        ),
      ),
      duringAct(
        [codes.intoTheDarkness, codes.disruptingTheRitual],
        whenAdvanced(
          discardEachEnemy({ at: onlyCopy(codes.ritualSite) }),
          spawnEnemyAt(onlyCopy(codes.umordhoth), onlyCopy(codes.ritualSite)),
        ),
      ),
      // Its reverse side, The Devourer Below, is act and agenda at once with this objective.
      whenAdvanced(becomeActAndAgenda()),
      whenEnemyDefeated(codes.umordhoth, endScenario(DEVOURER_BELOW_RESOLUTIONS.umordhothRepelled)),
    ],
  }),
  build.act({
    code: '01146',
    name: 'Investigating the Trail',
    stage: 1,
    cluesPerInvestigator: 3,
    // Setup sets aside exactly the enemies recorded under "Cultists Who Got Away", all of them
    // Cultists; the only other set-aside enemy, Umôrdhoth, is none. "If it is not already in
    // play" needs no check: only agenda 3 puts the Ritual Site into play before act 1 advances,
    // and it replaces act 1 as it does.
    abilities: [
      whenAdvanced(
        ...putLocationIntoPlay(codes.ritualSite, WOODS_MAP, { at: RITUAL_SITE_CELL }),
        spawnEnemyAt(
          eachInZone(setAside, { trait: trait('Cultist'), typeCode: 'enemy' }),
          onlyCopy(codes.mainPath),
        ),
      ),
    ],
  }),
  build.act({
    code: '01147',
    name: 'Into the Darkness',
    stage: 2,
    abilities: [
      whenAnInvestigatorEnters(codes.ritualSite, advanceAct()),
      ifCondition(
        oneOrTwoInvestigators,
        whenAdvanced(shuffleEncounterDiscard(), ...enemiesToTheRitualSite(1)),
      ),
      ifCondition(
        threeOrFourInvestigators,
        whenAdvanced(shuffleEncounterDiscard(), ...enemiesToTheRitualSite(2)),
      ),
    ],
  }),
  build.act({
    code: '01148',
    name: 'Disrupting the Ritual',
    stage: 3,
    // No clue requirement, so investigators can't pay for it: only the clues its action places
    // count, towards its objective.
    actions: [
      {
        cost: { spend: 'clues', amount: 1 },
        effects: [
          skillTestOfEither(DISRUPTING_THE_RITUAL_DECISION, ['willpower', 'agility'], 3, {
            onPass: [placeCluesOnSelf(1)],
          }),
        ],
      },
    ],
    advance: { kind: 'cluesOnSelf', clues: perInvestigator(2) },
    abilities: [whenAdvanced(endScenario(DEVOURER_BELOW_RESOLUTIONS.ritualBroken))],
  }),
  build.location({
    code: '01149',
    name: 'Main Path',
    symbol: 'tilde',
    connectsTo: ['square', 'plus'],
    shroud: 2,
    cluesPerInvestigator: 0,
    traits: woods,
    actions: [resignAction()],
  }),
  build.location({
    code: '01150',
    name: 'Arkham Woods',
    symbol: 'triangle',
    unrevealedSymbol: 'square',
    connectsTo: ['tilde', 'hourglass', 'diamond'],
    unrevealedConnectsTo: ['tilde'],
    shroud: 4,
    cluesPerInvestigator: 1,
    traits: woods,
    abilities: [
      afterEntering(
        skillTest('willpower', 4, { onFail: [takeDamageAndHorror({ damage: 1, horror: 1 })] }),
      ),
    ],
  }),
  build.location({
    code: '01151',
    name: 'Arkham Woods',
    symbol: 't',
    unrevealedSymbol: 'square',
    connectsTo: ['tilde', 'diamond', 'double_slash'],
    unrevealedConnectsTo: ['tilde'],
    shroud: 3,
    cluesPerInvestigator: 1,
    traits: woods,
    leaveTest: { skill: 'intellect', difficulty: 3 },
  }),
  build.location({
    code: '01152',
    name: 'Arkham Woods',
    symbol: 'diamond',
    unrevealedSymbol: 'square',
    connectsTo: ['tilde', 'triangle', 't'],
    unrevealedConnectsTo: ['tilde'],
    shroud: 2,
    cluesPerInvestigator: 1,
    // Old House.
    investigatedWith: 'willpower',
    traits: woods,
  }),
  build.location({
    code: '01153',
    name: 'Arkham Woods',
    symbol: 'hourglass',
    unrevealedSymbol: 'square',
    connectsTo: ['tilde', 'moon', 'triangle'],
    unrevealedConnectsTo: ['tilde'],
    shroud: 2,
    cluesPerInvestigator: 1,
    // Cliffside.
    investigatedWith: 'agility',
    traits: woods,
  }),
  build.location({
    code: '01154',
    name: 'Arkham Woods',
    symbol: 'double_slash',
    unrevealedSymbol: 'square',
    connectsTo: ['tilde', 't', 'moon'],
    unrevealedConnectsTo: ['tilde'],
    shroud: 2,
    cluesPerInvestigator: 1,
    // Tangled Thicket.
    investigatedWith: 'combat',
    traits: woods,
  }),
  build.location({
    code: '01155',
    name: 'Arkham Woods',
    symbol: 'moon',
    unrevealedSymbol: 'square',
    connectsTo: ['tilde', 'double_slash', 'hourglass'],
    unrevealedConnectsTo: ['tilde'],
    shroud: 1,
    cluesPerInvestigator: 0,
    traits: woods,
    // Quiet Glade.
    actions: [
      {
        effects: [
          youMustEither(QUIET_GLADE_DECISION, `${quietGlade}.prompt`, [
            { id: 'damage', label: `${quietGlade}.damage`, effects: [heal('damage', 1)] },
            { id: 'horror', label: `${quietGlade}.horror`, effects: [heal('horror', 1)] },
          ]),
        ],
        limit: { per: 'turn' },
      },
    ],
  }),
  build.location({
    code: '01156',
    name: 'Ritual Site',
    symbol: 'plus',
    connectsTo: ['tilde'],
    shroud: 3,
    cluesPerInvestigator: 2,
    traits: ['Cave'],
    abilities: [atEndOfRound(placeCluesOnSelfUpTo(perInvestigator(2)))],
  }),
  build.enemy({
    code: '01157',
    name: 'Umôrdhoth',
    unique: true,
    traits: ['Ancient One', 'Elite'],
    fight: 5,
    evade: 6,
    // "+4 health per investigator" on a printed 6.
    health: { fixed: 6, perInvestigator: 4 },
    damage: 3,
    horror: 3,
    keywords: [{ name: 'hunter' }, { name: 'massive' }],
    abilities: [atEndOfEachTurn(readyCard(self()))],
    // "[action] If you control Lita Chantler: You throw Lita to Umôrdhoth … (→R3)".
    actions: [
      {
        effects: [
          youMustEither(LITA_SACRIFICE_DECISION, `${litaSacrifice}.prompt`, [
            {
              id: 'sacrifice',
              label: `${litaSacrifice}.sacrifice`,
              effects: [endScenario(DEVOURER_BELOW_RESOLUTIONS.litaSacrificed)],
            },
            { id: 'noLita', label: `${litaSacrifice}.noLita`, effects: [] },
          ]),
        ],
      },
    ],
  }),
  build.treachery({
    code: '01158',
    name: "Umôrdhoth's Wrath",
    traits: ['Curse'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('willpower', 5, {
          onFail: [
            forEachPoint(
              youMustEither(UMORDHOTHS_WRATH_DECISION, `${umordhothsWrath}.prompt`, [
                {
                  id: 'discard',
                  label: `${umordhothsWrath}.discard`,
                  effects: [discardFromHand(1)],
                },
                {
                  id: 'wounds',
                  label: `${umordhothsWrath}.wounds`,
                  effects: [takeDamageAndHorror({ damage: 1, horror: 1 })],
                },
              ]),
            ),
          ],
        }),
      ),
    ],
  }),
  build.enemy({
    code: '01175',
    name: 'Screeching Byakhee',
    set: sets.agentsOfHastur,
    traits: ['Monster', 'Byakhee'],
    fight: 3,
    evade: 3,
    health: fixed(4),
    damage: 1,
    horror: 2,
    victory: 1,
    quantity: 2,
    keywords: [prey('Lowest remaining sanity'), { name: 'hunter' }],
    modifiers: byakheeFrenzy.map((value) => ({
      value,
      of: 'self',
      by: 1,
      while: thereAre(
        eachInvestigator({ engagedWith: self(), measuring: { stat: 'remainingSanity', max: 4 } }),
        { min: 1 },
      ),
    })),
  }),
  build.treachery({
    code: '01176',
    name: 'The Yellow Sign',
    set: sets.agentsOfHastur,
    traits: ['Omen'],
    quantity: 2,
    abilities: [whenRevealed(skillTest('willpower', 4, { onFail: [takeHorror(2)] }))],
  }),
  build.enemy({
    code: '01177',
    name: 'Yithian Observer',
    set: sets.agentsOfYogSothoth,
    traits: ['Monster', 'Yithian'],
    fight: 4,
    evade: 3,
    health: fixed(4),
    damage: 1,
    horror: 1,
    victory: 1,
    quantity: 2,
    keywords: [prey('Fewest cards in hand')],
    // "Forced – When Yithian Observer attacks you: Discard 1 card at random from your hand. If
    // you cannot, Yithian Observer deals +1 damage and +1 horror for this attack."
    attackDiscard: { atRandom: 1, damage: 1, horror: 1 },
  }),
  build.treachery({
    code: '01178',
    name: 'Offer of Power',
    set: sets.agentsOfYogSothoth,
    traits: ['Pact'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        youMustEither(OFFER_OF_POWER_DECISION, `${offerOfPower}.prompt`, [
          // Drawing the 2 player cards is the players' part; the doom can advance the agenda.
          { id: 'doom', label: `${offerOfPower}.doom`, effects: [placeDoomOnAgenda(2)] },
          { id: 'horror', label: `${offerOfPower}.horror`, effects: [takeHorror(2)] },
        ]),
      ),
    ],
  }),
  build.enemy({
    code: '01179',
    name: 'Relentless Dark Young',
    set: sets.agentsOfShubNiggurath,
    traits: ['Monster', 'Dark Young'],
    fight: 4,
    evade: 2,
    health: fixed(5),
    damage: 2,
    horror: 1,
    victory: 1,
    keywords: [prey('Lowest [agility]')],
    abilities: [atEndOfRound(healEnemy(self(), 2))],
  }),
  build.enemy({
    code: '01180',
    name: 'Goat Spawn',
    set: sets.agentsOfShubNiggurath,
    traits: ['Humanoid', 'Monster'],
    fight: 3,
    evade: 2,
    health: fixed(3),
    damage: 1,
    horror: 0,
    quantity: 3,
    keywords: [{ name: 'hunter' }, { name: 'retaliate' }],
    abilities: [whenDefeated(takeHorror(1, eachInvestigator({ at: itsLocation() })))],
  }),
  build.enemy({
    code: '01181',
    name: 'Young Deep One',
    set: sets.agentsOfCthulhu,
    traits: ['Humanoid', 'Monster', 'Deep One'],
    fight: 3,
    evade: 3,
    health: fixed(3),
    damage: 1,
    horror: 1,
    quantity: 2,
    keywords: [prey('Lowest [combat]'), { name: 'hunter' }],
    abilities: [afterEngaging(takeHorror(1))],
  }),
  build.treachery({
    code: '01182',
    name: "Dreams of R'lyeh",
    set: sets.agentsOfCthulhu,
    traits: ['Omen'],
    quantity: 2,
    abilities: [whenRevealed(putIntoThreatArea())],
    // "You get -1 [willpower] and -1 sanity."
    modifiers: [
      { value: 'willpower', of: 'threatArea', by: -1 },
      { value: 'sanity', of: 'threatArea', by: -1 },
    ],
    actions: [{ effects: [skillTest('willpower', 3, { onPass: [discardSelf()] })] }],
  }),
];

/**
 * Card data for everything The Devourer Below's setup uses: its own cards and the Agents sets,
 * plus The Gathering's (Ghouls, Striking Fear, Ancient Evils, the Ghoul Priest) and The Midnight
 * Masks' (Dark Cult), so a standalone game starts with it alone.
 */
export const theDevourerBelowCards: CardDb = cardDbWith(
  theMidnightMasksCards,
  theDevourerBelowCardDefs,
);
