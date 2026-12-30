import {
  askedOnce,
  resetStageDeck,
  type CardFilter,
  revealLocation,
  anyLocation,
  putLocationIntoPlay,
  advanceAct,
  afterRevealingAt,
  afterTokensPlacedHere,
  placeAdditionalDoomOn,
  afterYouMoveBetweenThisAnd,
  amountForEach,
  chaosTokensInBagOrSealed,
  discoverClues,
  heal,
  setForTheGame,
  defeatEnemy,
  eachEnemy,
  removeLocationOutright,
  takeHorror,
  drawCards,
  flipCluesToDoom,
  forEachCard,
  thatCard,
  thisLocation,
  whenEntersLocation,
  attachTo,
  attachedTo,
  beneath,
  cardCode,
  cardDbFrom,
  decisionId,
  discardSelf,
  eachInPlay,
  eachInZone,
  encounterDeck,
  encounterDiscard,
  eachInvestigator,
  forEachInvestigator,
  encounterSetCode,
  endScenario,
  explorationDeck,
  exploreAction,
  fixed,
  ifCondition,
  leadDecides,
  move,
  onlyCopy,
  perInvestigator,
  placeCluesOn,
  placeDoomOn,
  placeDoomOnSelf,
  resolutionId,
  scenarioDeck,
  self,
  setAsideCopy,
  shuffleAssetIntoDeck,
  shuffleEncounterDiscard,
  skillTest,
  skillTestOfEither,
  spawnEnemyAt,
  statOf,
  takeDamage,
  tokensOn,
  trait,
  whenAdvanced,
  whenAnInvestigatorEnters,
  whenEntersPlay,
  whenVictoryDisplayHolds,
  whenRevealed,
  youMustEither,
  playAreaOf,
  thereAre,
  you,
  yourLocation,
  type Ability,
  type CardAction,
  type CardCode,
  type CardDb,
  type CardRestriction,
  type AbilityCondition,
  type AbilityEffect,
  type CardStats,
  type Trait,
  type ChaosToken,
  type Modifier,
  type RelativeCard,
  atEndOfRound,
  mapId,
  moveTo,
  onChosen,
  placeCluesOnSelf,
  setAside,
  takeDamageAndHorror,
  turnOver,
  victoryDisplay,
  randomCard,
  logSays,
  cardMark,
  disengageEnemy,
  enemyAttacks,
  exhaustCard,
  not,
  outOfGame,
  parleyAction,
  remember,
  rememberedOf,
  rememberThat,
  replaceStageDeck,
} from '@arkham/engine';
import { picturesOf, setBuilders, spawn } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCardDefs } from '../the_midnight_masks/cards';
import {
  FORGOTTEN_AGE_SETS,
  forgottenAgeEncounterCardDefs,
} from '../the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';

/**
 * ArkhamDB encounter set codes of Shattered Aeons, The Forgotten Age's finale: its own set, the
 * shared Forgotten Age sets, and the Core Set's Ancient Evils and Dark Cult it gathers.
 */
export const SHATTERED_AEONS_SETS = {
  shatteredAeons: encounterSetCode('shattered_aeons'),
  ...FORGOTTEN_AGE_SETS,
  ancientEvils: GATHERING_SETS.ancientEvils,
  darkCult: MIDNIGHT_MASKS_SETS.darkCult,
} as const;

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const SHATTERED_AEONS_CODES = {
  reference: cardCode('04314'),
  threadsOfTime: cardCode('04315'),
  pendulousThreads: cardCode('04316'),
  snappedThreads: cardCode('04317'),
  worldsBeyond: cardCode('04318'),
  searchForTheBrotherhood: cardCode('04319'),
  theYithianRelic: cardCode('04320'),
  mendTheShatter: cardCode('04321'),
  paradiseLost: cardCode('04322'),
  timelock: cardCode('04323'),
  nexusOfNKai: cardCode('04324'),
  ichtaca: cardCode('04325'),
  alejandroVela: cardCode('04326'),
  yuggoth: cardCode('04327'),
  shoresOfRLyeh: cardCode('04328'),
  cityOfTheUnseen: cardCode('04329'),
  aPocketInTime: cardCode('04330'),
  ruinsOfNewYork: cardCode('04331'),
  mu: cardCode('04332'),
  atlantis: cardCode('04333'),
  pnakotus: cardCode('04334'),
  valusia: cardCode('04335'),
  plateauOfLeng: cardCode('04336'),
  formlessSpawn: cardCode('04337'),
  temporalDevourer: cardCode('04338'),
  shatteredAges: cardCode('04339'),
  betweenWorlds: cardCode('04340'),
  /**
   * Between Worlds while it is in play as a location. No card prints this code: the treachery
   * turns into it as its revelation resolves and back as it is discarded.
   */
  betweenWorldsAsLocation: cardCode('04340b'),
  wrackedByTime: cardCode('04341'),
  creepingDarkness: cardCode('04342'),
  relicOfAgesUnleashTheTimestream: cardCode('04343'),
  ancientEvils: cardCode('01166'),
} as const;

/**
 * Shattered Aeons' resolutions: R1 the investigators mend the tear in time, R2 they save the
 * Serpents (Paradise Lost), R3 the Yithians (Timelock), R4 the fabric of time is unwoven (agenda
 * 3, or no resolution), R5 they turn back time (Mend the Shatter with Repossess the Past).
 */
export const SHATTERED_AEONS_RESOLUTIONS = {
  mendedTheTearInTime: resolutionId('R1'),
  savedTheSerpents: resolutionId('R2'),
  savedTheYithians: resolutionId('R3'),
  fabricOfTimeUnwoven: resolutionId('R4'),
  turnedBackTime: resolutionId('R5'),
} as const;

/** The six [[Shattered]] locations, set aside until act 2 shuffles them into the exploration deck. */
export const SHATTERED_LOCATIONS: readonly CardCode[] = [
  SHATTERED_AEONS_CODES.ruinsOfNewYork,
  SHATTERED_AEONS_CODES.mu,
  SHATTERED_AEONS_CODES.atlantis,
  SHATTERED_AEONS_CODES.pnakotus,
  SHATTERED_AEONS_CODES.valusia,
  SHATTERED_AEONS_CODES.plateauOfLeng,
];

const codes = SHATTERED_AEONS_CODES;

/** The abyss beneath N'kai, where the Nexus stands and the explored locations come into play. */
export const NKAI = mapId('nkai');
const story = FORGOTTEN_AGE_STORY;
const build = setBuilders(SHATTERED_AEONS_SETS.shatteredAeons);

/**
 * Act 2, Search for the Brotherhood: it advances once an investigator enters A Pocket in Time. Its
 * reverse side, Gateways to Other Times, shuffles each [[Shattered]] location of
 * `shatteredLocations` into the exploration deck, then the topmost [[Hex]] treachery of the
 * encounter discard pile for each investigator still in the game. If the relic is missing the
 * set-aside Relic of Ages (Unleash the Timestream) waits at A Pocket in Time under no one's
 * control. Return to Shattered Aeons plays it with two more Shattered locations.
 */
export function searchForTheBrotherhood(shatteredLocations: readonly CardCode[]): CardStats {
  return build.act({
    code: codes.searchForTheBrotherhood,
    name: 'Search for the Brotherhood',
    stage: 2,
    abilities: [
      whenAnInvestigatorEnters(codes.aPocketInTime, advanceAct()),
      whenAdvanced(
        ...shatteredLocations.map((location) =>
          move(setAsideCopy(location), scenarioDeck(explorationDeck), 'shuffled'),
        ),
      ),
      forEachInvestigator(
        whenAdvanced(
          move(
            eachInZone(encounterDiscard, {
              typeCode: 'treachery',
              trait: trait('Hex'),
              first: fixed(1),
            }),
            scenarioDeck(explorationDeck),
            'shuffled',
          ),
        ),
      ),
      ifCondition(
        logSays(story.relicIsMissing),
        whenAdvanced(
          move(
            setAsideCopy(codes.relicOfAgesUnleashTheTimestream),
            attachedTo(onlyCopy(codes.aPocketInTime)),
          ),
        ),
      ),
    ],
  });
}

const nextLocation = eachInZone(scenarioDeck(explorationDeck), {
  typeCode: 'location',
  first: fixed(1),
});

/**
 * Act 1, Worlds Beyond: "Forced - When an enemy would spawn at an empty location and there are no
 * empty locations in play: Reveal cards from the exploration deck until a location is revealed. Put
 * that location into play and spawn that enemy there. Shuffle the exploration deck." The location
 * is then the only empty one, and revealed with its clues, as it is single-sided. A deck without a
 * location left leaves the enemy discarded and is shuffled all the same, as its cards were
 * revealed.
 */
const findsAPlaceForTheEnemy: Ability = {
  window: { on: 'noEmptyLocation' },
  effects: [
    ...putLocationIntoPlay(nextLocation, NKAI),
    revealLocation(anyLocation({ empty: true })),
    spawnEnemyAt(thatCard(), anyLocation({ empty: true })),
    { type: 'ShuffleScenarioDeck', deck: explorationDeck },
  ],
};

/** Id of the question whether an investigator who was just eliminated had the Relic of Ages. */
export const RELIC_LOST_DECISION = decisionId('shatteredAeons.relicLost');

const encounterRelic = { code: codes.relicOfAgesUnleashTheTimestream };
const someoneIsLeft = thereAre(eachInvestigator(), { min: 1 });
/** The encounter relic leaves the game with the investigator who controls it (`investigatorLeavesEvents`). */
const relicLeftWithItsHolder: AbilityCondition = {
  kind: 'allOf',
  conditions: [
    logSays(story.relicIsMissing),
    thereAre(eachInZone(outOfGame, encounterRelic), { min: 1 }),
  ],
};
/** The missing relic, the only copy then, is still set aside or in play: nobody left with it. */
const relicIsSafe: AbilityCondition = {
  kind: 'allOf',
  conditions: [
    logSays(story.relicIsMissing),
    {
      kind: 'anyOf',
      conditions: [
        thereAre(eachInZone(setAside, encounterRelic), { min: 1 }),
        thereAre(eachInPlay(encounterRelic), { min: 1 }),
      ],
    },
  ],
};
const loseTheRelic = endScenario(SHATTERED_AEONS_RESOLUTIONS.fabricOfTimeUnwoven);
const relicLostKey = 'scenario.shatteredAeons.relicLost';

/**
 * Each agenda's "Forced - If an investigator with the Relic of Ages in his or her hand, deck,
 * discard pile, or play area is eliminated: Immediately advance to agenda 3b", which is Resolution
 * 4: the reverse sides of the agendas skipped don't resolve. With the relic missing in the log the
 * game sees the only copy. Otherwise, or once that copy was discarded, it is a player card the
 * game doesn't see, so the lead says whether it was lost, once for everyone eliminated before the
 * answer. With nobody left the game ends without a
 * resolution, which reads Resolution 4 as well.
 */
const endsOnceTheRelicIsLost: readonly Ability[] = [
  {
    window: { on: 'eliminated' },
    condition: { kind: 'allOf', conditions: [someoneIsLeft, relicLeftWithItsHolder] },
    effects: [loseTheRelic],
  },
  {
    window: { on: 'eliminated' },
    condition: {
      kind: 'allOf',
      conditions: [someoneIsLeft, not(relicLeftWithItsHolder), not(relicIsSafe)],
    },
    effects: [
      askedOnce(
        leadDecides(RELIC_LOST_DECISION, `${relicLostKey}.prompt`, [
          { id: 'lost', label: `${relicLostKey}.lost`, effects: [loseTheRelic] },
          { id: 'safe', label: `${relicLostKey}.safe`, effects: [] },
        ]),
      ),
    ],
  },
];

/** "An investigator controls the Relic of Ages": the encounter copy, the only one the game sees. */
const relicIsControlled = thereAre(
  eachInPlay({ code: codes.relicOfAgesUnleashTheTimestream, controlled: true }),
  { min: 1 },
);

/**
 * Act 3, The Yithian Relic: "[action] If the Relic of Ages is attached to your location and there
 * are no clues on that location: Take control of the Relic of Ages."
 */
const takeTheRelic: CardAction = {
  condition: {
    kind: 'allOf',
    conditions: [
      thereAre(
        eachInPlay({
          code: codes.relicOfAgesUnleashTheTimestream,
          at: yourLocation(),
          controlled: false,
        }),
        { min: 1 },
      ),
      { kind: 'valueOf', value: tokensOn(yourLocation(), 'clue'), max: 0 },
    ],
  },
  effects: [move(onlyCopy(codes.relicOfAgesUnleashTheTimestream), playAreaOf(you()))],
};

/**
 * Act 3's "Objective - If an investigator controls the Relic of Ages, advance", checked as the act
 * becomes current and as an investigator takes control of a card. A relic from an investigator's
 * own deck is a player card, which the game doesn't see: the players advance the act themselves.
 */
const advancesOnceTheRelicIsControlled: readonly Ability[] = [
  { window: { on: 'becameCurrent' }, condition: relicIsControlled, effects: [advanceAct()] },
  { window: { on: 'controlTaken' }, condition: relicIsControlled, effects: [advanceAct()] },
];

/**
 * Act 3b, The Relic Is the Key: whoever the log sets against the investigators joins the fight,
 * Ichtaca in the Nexus of N'kai, Alejandro in A Pocket in Time. Its lasting rule is on
 * each act 4 (`resetsOnceTheRelicLeavesPlay`).
 */
const theRelicIsTheKey = [
  ifCondition(
    logSays(story.ichtacaIsSetAgainstYou),
    whenAdvanced(spawnEnemyAt(setAsideCopy(codes.ichtaca), onlyCopy(codes.nexusOfNKai))),
  ),
  ifCondition(
    logSays(story.alejandroIsSetAgainstYou),
    whenAdvanced(spawnEnemyAt(setAsideCopy(codes.alejandroVela), onlyCopy(codes.aPocketInTime))),
  ),
];

/**
 * Act 4b, It Is Done: R5 when the investigators control Relic of Ages (Repossess the Past), R1 with
 * any other version. The lead says which: the app doesn't follow who controls a player card.
 * Accepting Ichtaca's or Alejandro's offer (`offerOf`) removes Mend the Shatter without turning it
 * over. Players who do that by hand, with "advance to" the set-aside act 4, do turn it over, so
 * its reverse side offers a third answer that does nothing.
 */
const itIsDone = whenAdvanced(
  leadDecides(decisionId('itIsDone'), 'scenario.shatteredAeons.itIsDone.prompt', [
    {
      id: 'repossessThePast',
      label: 'scenario.shatteredAeons.itIsDone.repossessThePast',
      effects: [endScenario(SHATTERED_AEONS_RESOLUTIONS.turnedBackTime)],
    },
    {
      id: 'otherRelic',
      label: 'scenario.shatteredAeons.itIsDone.otherRelic',
      effects: [endScenario(SHATTERED_AEONS_RESOLUTIONS.mendedTheTearInTime)],
    },
    {
      id: 'acceptedAnOffer',
      label: 'scenario.shatteredAeons.itIsDone.acceptedAnOffer',
      effects: [],
    },
  ]),
);

/** Id of the question act 4's action asks its taker: a willpower or an intellect test. */
export const MEND_DECISION = decisionId('shatteredAeons.mend');

/**
 * The action of each act 4: "[action] If you are at a [[Shattered]] location with no clues: Test
 * [willpower] or [intellect] (3). If you succeed, attach your location facedown to the Relic of
 * Ages. Each investigator and enemy at that location is moved to A Pocket in Time." The location
 * goes beneath the act instead: most Relics of Ages are player cards, which the game doesn't see,
 * so there is often nothing to attach it to. It stays face up, so the objectives and the players
 * can read it.
 */
const attachToTheRelic: CardAction = {
  condition: {
    kind: 'allOf',
    conditions: [
      thereAre(
        eachInPlay({ typeCode: 'location', trait: trait('Shattered'), at: yourLocation() }),
        { min: 1 },
      ),
      { kind: 'valueOf', value: tokensOn(yourLocation(), 'clue'), max: 0 },
    ],
  },
  effects: [
    skillTestOfEither(MEND_DECISION, ['willpower', 'intellect'], 3, {
      onPass: [
        {
          type: 'RemoveLocation',
          locationId: yourLocation(),
          moveTo: onlyCopy(codes.aPocketInTime),
          to: beneath(self()),
        },
      ],
    }),
  ],
};

/**
 * The locations matching `filter` that are attached to the Relic of Ages, which the game keeps
 * beneath the act 4 they were attached at: those attached at Mend the Shatter stay beneath it when
 * an accepted offer replaces it.
 */
const attachedToTheRelic = (filter: CardFilter) =>
  eachInZone(
    [codes.mendTheShatter, codes.paradiseLost, codes.timelock].map((act) => beneath(onlyCopy(act))),
    filter,
  );

/**
 * Act 3b's "For the remainder of the scenario, if the Relic of Ages leaves play for any reason,
 * shuffle each location attached to it into the exploration deck and reset the act deck to act 3a",
 * printed on each act 4 instead: one of them is current from act 3b on, and at act 3 there is
 * nothing to reset. It hears the encounter relic; for a player's own relic, which the game doesn't
 * see, the players do it by hand.
 */
const resetsOnceTheRelicLeavesPlay: Ability = {
  window: { on: 'leftPlay', of: 'currentActOrAgenda', filter: encounterRelic },
  effects: [
    move(attachedToTheRelic({ typeCode: 'location' }), scenarioDeck(explorationDeck), 'shuffled'),
    resetStageDeck('act', onlyCopy(codes.theYithianRelic)),
  ],
};

/** The mark of an enemy the investigators cannot parley with any more (`offerOf`). */
const NO_MORE_PARLEYS = cardMark('noMoreParleys');

/** The facts the table remembers once an offer is accepted, by whose it was (`rememberThat`). */
const OFFERS_ACCEPTED = {
  ichtaca: 'scenario.shatteredAeons.offer.ichtaca.accepted',
  alejandro: 'scenario.shatteredAeons.offer.alejandro.accepted',
} as const;

/** Id of the question a successful parley asks: the offer on Ichtaca's or Alejandro's reverse side. */
export const OFFER_DECISION = decisionId('shatteredAeons.offer');

/**
 * What Ichtaca's or Alejandro's reverse side offers: accepted, the act deck goes on with `act`,
 * and the investigators cannot parley with `other` any more.
 */
interface Offer {
  key: 'ichtaca' | 'alejandro';
  act: CardCode;
  other: CardCode;
  /** The offer is made only while this holds; without it the card just turns back over. */
  madeIf?: AbilityCondition;
}

/**
 * The reverse side of Ichtaca and Alejandro Vela: "The investigators must decide (choose one)",
 * which the lead answers. The card isn't turned over: refused, it is turned back at once, and
 * accepted, it leaves the game. Nothing is asked when the offer is not made (`madeIf`). Mend the
 * Shatter leaves without its reverse side being read (`replaceStageDeck`), so `itIsDone` isn't
 * asked. The act replaces it last: with its location attached already it advances at once, which
 * ends the game.
 */
function offerOf({ key, act, other, madeIf }: Offer): AbilityEffect {
  const words = `scenario.shatteredAeons.offer.${key}`;
  const when = madeIf === undefined ? {} : { when: madeIf };
  return leadDecides(OFFER_DECISION, `${words}.prompt`, [
    {
      id: 'refuse',
      label: `${words}.refuse`,
      ...when,
      effects: [
        exhaustCard(self()),
        forEachCard(eachInvestigator({ engagedWith: self() }), disengageEnemy(self())),
        remember(self(), NO_MORE_PARLEYS),
      ],
    },
    {
      id: 'accept',
      label: `${words}.accept`,
      ...when,
      effects: [
        forEachCard(eachInPlay({ code: other }), remember(thatCard(), NO_MORE_PARLEYS)),
        rememberThat(OFFERS_ACCEPTED[key]),
        move(self(), outOfGame),
        replaceStageDeck('act', setAsideCopy(act)),
      ],
    },
  ]);
}

/**
 * "[action] Parley. Test [intellect] (5) … If a [symbol] symbol is revealed during this test, you
 * automatically succeed. If you fail, this enemy attacks you. If you succeed, flip this card over
 * and resolve its text", until an offer rules out more parleys with it.
 */
const pleadForYourLife = (symbol: ChaosToken, offer: Offer): CardAction =>
  parleyAction({
    condition: thereAre(eachInPlay({ itself: true, marked: NO_MORE_PARLEYS }), { max: 0 }),
    effects: [
      skillTest('intellect', 5, {
        succeedsOn: [symbol],
        onPass: [offerOf(offer)],
        onFail: [enemyAttacks()],
      }),
    ],
  });

/** Ichtaca refuses to talk with 16 or more tally marks under Yig's Fury. */
const parleyWithIchtaca = pleadForYourLife('cultist', {
  key: 'ichtaca',
  act: codes.paradiseLost,
  other: codes.alejandroVela,
  madeIf: not({
    kind: 'story',
    story: { kind: 'atLeastCount', key: story.yigsFury, count: 16 },
  }),
});

const parleyWithAlejandro = pleadForYourLife('tablet', {
  key: 'alejandro',
  act: codes.timelock,
  other: codes.ichtaca,
});

/**
 * "Objective - If [location] is attached to the Relic of Ages, advance" (Paradise Lost, Timelock),
 * checked as the act becomes current too: the location may have been attached at Mend the Shatter,
 * before the investigators accepted the offer.
 */
function advancesWithAttached(location: CardCode): readonly Ability[] {
  const attached = attachedToTheRelic({ code: location });
  return [
    {
      window: { on: 'becameCurrent' },
      condition: thereAre(attached, { min: 1 }),
      effects: [advanceAct()],
    },
    whenVictoryDisplayHolds(attached, 1, advanceAct()),
  ];
}

/**
 * "For the remainder of the scenario, … [trait] enemies do not engage or attack you", once the table
 * remembers `fact`, an accepted offer (`offerOf`). The card that says so leaves the game and the
 * act may be reset (act 3b), so the Nexus of N'kai, which is always in play, carries it.
 */
const atPeaceWith = (enemies: Trait, fact: string): readonly CardRestriction[] => {
  const accepted: AbilityCondition = { kind: 'valueOf', value: rememberedOf(fact), min: 1 };
  return [
    { cannot: 'engaged', of: 'eachEnemy', matching: { trait: enemies }, while: accepted },
    { cannot: 'attack', of: 'eachEnemy', matching: { trait: enemies }, while: accepted },
  ];
};

const otherworld = ['Otherworld'];

/**
 * "Gets +1 <value> for each doom on each card in <location> (including <location>)", for Shores of
 * R'lyeh's shroud and Formless Spawn's fight and evade: +1 for each doom on the location and on
 * every card at it (`eachInPlay` with `at` counts the location itself, enemies there or engaged
 * with an investigator there, their attachments and the encounter cards in those investigators'
 * threat areas; Rules Reference, "Location Cards" and "Enemy Engagement"), and +1 for each doom
 * on the player cards of the investigators there, which the game keeps as their own doom tokens.
 */
const plusOnePerDoomIn = (
  value: 'shroud' | 'fight' | 'evade',
  location: RelativeCard,
): readonly Modifier[] => [
  { value, of: 'self', by: { per: tokensOn(eachInPlay({ at: location }), 'doom'), by: 1 } },
  { value, of: 'self', by: { per: statOf(eachInvestigator({ at: location }), 'doom'), by: 1 } },
];

/** Id of the question Creeping Darkness's action asks its taker: torches or the test. */
export const CREEPING_DARKNESS_DECISION = decisionId('shatteredAeons.creepingDarkness');

const creepingDarknessKey = 'scenario.shatteredAeons.creepingDarkness';

/**
 * Wracked by Time's test, for whoever the window names: "Test [willpower] (3) … Each investigator
 * who fails takes 2 damage. Each asset assigned damage by this effect that is not defeated is
 * shuffled into its owner's deck."
 */
const wrackedByTimeTest = skillTest('willpower', 3, {
  onFail: [takeDamage(2), shuffleAssetIntoDeck({ damagedNow: true })],
});

/**
 * Creeping Darkness's "[action][action]: Test [willpower] (3) or check your supplies. If you
 * succeed, or if you have torches, discard Creeping Darkness." The app doesn't know who carries
 * what, so the torches are an answer, as on The Doom of Eztli's Entryway; without them the
 * investigator takes the test.
 */
const dispelTheDarkness: CardAction = {
  actions: 2,
  effects: [
    youMustEither(CREEPING_DARKNESS_DECISION, `${creepingDarknessKey}.prompt`, [
      { id: 'torches', label: `${creepingDarknessKey}.torches`, effects: [discardSelf()] },
      {
        id: 'test',
        label: `${creepingDarknessKey}.test`,
        effects: [skillTest('willpower', 3, { onPass: [discardSelf()] })],
      },
    ]),
  ],
};

/**
 * Shattered Aeons' own cards as printed, entered by hand from ArkhamDB, the connection symbols read
 * from the card pictures: the Nexus of N'kai (diamond) connects to the [[Otherworld]] locations
 * (comma) and A Pocket in Time (star), which connects to the [[Shattered]] locations (double
 * slash). Rules are printed values, keywords and:
 * - the Nexus' and A Pocket in Time's Explore actions;
 * - the Nexus' 1 horror for each clue on the [[Otherworld]] location an investigator moves to or
 *   from it, and A Pocket in Time's 1 damage for each clue on the [[Shattered]] one, taken as one
 *   amount and not for an Explore's own move;
 * - agenda 1b shuffling the encounter discard pile back and spawning Formless Spawn in the Nexus;
 *   agenda 2b shuffling the discard pile back, then 2 doom on the Nexus with Formless Spawn in play,
 *   or Formless Spawn shuffled into the encounter deck from the victory display; both agendas going
 *   to the victory display with Vengeance 1; agenda 3 ending the game with R4;
 * - act 1b shuffling A Pocket in Time into the exploration deck; act 2's objective, an investigator
 *   entering A Pocket in Time; act 2b's Shattered locations, Hex treacheries and missing relic
 *   (`searchForTheBrotherhood`); act 3's action to take control of the encounter Relic of Ages
 *   (`takeTheRelic`) and its objective, an investigator controlling it; act 3b's Ichtaca and
 *   Alejandro (`theRelicIsTheKey`); each act 4's action attaching a Shattered location
 *   (`attachToTheRelic`) and its objective; act 4b's R5 or R1 by the relic's version (`itIsDone`);
 *   Paradise Lost's R2 and Timelock's R3;
 * - Ichtaca's and Alejandro's parleys (`pleadForYourLife`) and the offers on their reverse sides
 *   (`offerOf`), after which Serpent or Cultist enemies neither engage nor attack (`atPeaceWith`);
 * - Shores of R'lyeh's doom as it enters play, and its +1 shroud for each doom on each card in it
 *   (`plusOnePerDoomIn`);
 * - Formless Spawn's +1 fight and +1 evade for each doom on each card in the Nexus;
 * - Shattered Ages' test, a clue on each location other than the Nexus on a fail;
 * - Creeping Darkness attaching to the Nexus with 1 doom, Formless Spawn's +1 health per
 *   investigator while it is in play, and its two-action discard (`dispelTheDarkness`);
 * - Between Worlds entering play as a location with 3 shroud and 1 clue, connected to the Nexus,
 *   its drawer moving there; at the end of the round its damage and horror, and its discard once
 *   nobody is there, its enemies moving to the Nexus. The card is a treachery in every deck and
 *   discard pile and a location only in play: it turns into `betweenWorldsAsLocation` and back
 *   (`back`), so an exploration that draws it stays unsuccessful.
 * - Yuggoth's action, a clue on it flipped to doom and a card drawn; Temporal Devourer's spawn at
 *   the farthest Shattered or Extradimensional location, or its surge without one, and its clue on
 *   the Shattered or Extradimensional location it enters.
 * - With the tokens the app draws: 1 horror for an elder thing revealed in a test at the Plateau of
 *   Leng, and 1 doom on Atlantis for an auto-fail revealed anywhere, which at 3 doom is removed
 *   from the game with the enemies and investigators there defeated.
 * - City of the Unseen places 1 additional doom on a Cultist enemy there each time the game places
 *   doom on it.
 * - The first skull, cultist, tablet or elder thing of each test at Mu revealing another token.
 * - Pnakotus' and Valusia's actions once 3 tablet or cultist tokens are in the bag or sealed
 *   (`onceWithThreeInTheBag`).
 * - The agendas' Resolution 4 as an investigator with the relic is eliminated, asked when the
 *   relic is a player's (`endsOnceTheRelicIsLost`).
 * - Act 1 putting a location of the exploration deck into play for an enemy that finds no empty one.
 * - Act 3 again, the attached locations back in the exploration deck, once the encounter relic
 *   leaves play (`resetsOnceTheRelicLeavesPlay`).
 * By hand (`docs/tasks/README.md`, the recipe's first pass): act 3's search for the relic; its
 * objective and act 3b's reset with a relic from an investigator's deck; Ruins of New York's
 * Flying Polyps; Formless Spawn staying put; the relic's ability.
 */
export const shatteredAeonsOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.threadsOfTime,
    name: 'Threads of Time',
    stage: 1,
    doom: 6,
    vengeance: 1,
    abilities: [
      ...endsOnceTheRelicIsLost,
      whenAdvanced(
        shuffleEncounterDiscard(),
        spawnEnemyAt(setAsideCopy(codes.formlessSpawn), onlyCopy(codes.nexusOfNKai)),
        move(self(), victoryDisplay),
      ),
    ],
  }),
  build.agenda({
    code: codes.pendulousThreads,
    name: 'Pendulous Threads',
    stage: 2,
    doom: 7,
    vengeance: 1,
    abilities: [
      ...endsOnceTheRelicIsLost,
      whenAdvanced(
        shuffleEncounterDiscard(),
        forEachCard(
          eachInPlay({ code: codes.formlessSpawn }),
          placeDoomOn(onlyCopy(codes.nexusOfNKai), 2),
        ),
        forEachCard(
          eachInZone(victoryDisplay, { code: codes.formlessSpawn }),
          move(thatCard(), encounterDeck, 'shuffled'),
        ),
        move(self(), victoryDisplay),
      ),
    ],
  }),
  build.agenda({
    code: codes.snappedThreads,
    name: 'Snapped Threads',
    stage: 3,
    doom: 12,
    abilities: [...endsOnceTheRelicIsLost, whenAdvanced(loseTheRelic)],
  }),
  build.act({
    code: codes.worldsBeyond,
    name: 'Worlds Beyond',
    stage: 1,
    cluesPerInvestigator: 2,
    abilities: [
      findsAPlaceForTheEnemy,
      whenAdvanced(
        move(setAsideCopy(codes.aPocketInTime), scenarioDeck(explorationDeck), 'shuffled'),
      ),
    ],
  }),
  searchForTheBrotherhood(SHATTERED_LOCATIONS),
  build.act({
    code: codes.theYithianRelic,
    name: 'The Yithian Relic',
    stage: 3,
    actions: [takeTheRelic],
    abilities: [...advancesOnceTheRelicIsControlled, ...theRelicIsTheKey],
  }),
  build.act({
    code: codes.mendTheShatter,
    name: 'Mend the Shatter',
    stage: 4,
    actions: [attachToTheRelic],
    abilities: [
      // "… equal to 1 plus the number of investigators who started the game".
      whenVictoryDisplayHolds(
        eachInZone(beneath(self()), { typeCode: 'location' }),
        { fixed: 1, perInvestigator: 1 },
        advanceAct(),
      ),
      itIsDone,
      resetsOnceTheRelicLeavesPlay,
    ],
  }),
  build.act({
    code: codes.paradiseLost,
    name: 'Paradise Lost',
    stage: 4,
    actions: [attachToTheRelic],
    abilities: [
      ...advancesWithAttached(codes.valusia),
      whenAdvanced(endScenario(SHATTERED_AEONS_RESOLUTIONS.savedTheSerpents)),
      resetsOnceTheRelicLeavesPlay,
    ],
  }),
  build.act({
    code: codes.timelock,
    name: 'Timelock',
    stage: 4,
    actions: [attachToTheRelic],
    abilities: [
      ...advancesWithAttached(codes.pnakotus),
      whenAdvanced(endScenario(SHATTERED_AEONS_RESOLUTIONS.savedTheYithians)),
      resetsOnceTheRelicLeavesPlay,
    ],
  }),
  build.location({
    code: codes.nexusOfNKai,
    name: "Nexus of N'kai",
    traits: ['Ancient', 'Ruins'],
    shroud: 4,
    cluesPerInvestigator: 1,
    restrictions: [
      ...atPeaceWith(trait('Serpent'), OFFERS_ACCEPTED.ichtaca),
      ...atPeaceWith(trait('Cultist'), OFFERS_ACCEPTED.alejandro),
    ],
    actions: [exploreAction()],
    // "After you move from Nexus of N'kai to an [[Otherworld]] location, or vice versa: Take 1
    // horror for each clue on that [[Otherworld]] location." Not for its Explore's own move.
    abilities: [
      afterYouMoveBetweenThisAnd(
        { trait: trait('Otherworld') },
        amountForEach(tokensOn(thatCard(), 'clue'), takeHorror(1)),
      ),
    ],
    symbol: 'diamond',
    connectsTo: ['comma', 'star'],
  }),
  {
    ...build.location({
      code: codes.yuggoth,
      name: 'Yuggoth',
      singleSided: true,
      traits: otherworld,
      shroud: 2,
      cluesPerInvestigator: 0,
      symbol: 'comma',
      connectsTo: ['diamond'],
    }),
    clues: fixed(3),
    // "Flip a clue on Yuggoth to its doom side. Draw 1 card.": two sentences, so with no clue left
    // the action still draws.
    actions: [{ effects: [flipCluesToDoom(self(), 1), drawCards(1)] }],
  },
  {
    ...build.location({
      code: codes.shoresOfRLyeh,
      name: "Shores of R'lyeh",
      singleSided: true,
      traits: otherworld,
      shroud: 1,
      cluesPerInvestigator: 0,
      abilities: [whenEntersPlay(placeDoomOnSelf(1))],
      symbol: 'comma',
      connectsTo: ['diamond'],
    }),
    clues: fixed(2),
    modifiers: plusOnePerDoomIn('shroud', self()),
  },
  {
    ...build.location({
      code: codes.cityOfTheUnseen,
      name: 'City of the Unseen',
      singleSided: true,
      traits: otherworld,
      shroud: 4,
      cluesPerInvestigator: 0,
      symbol: 'comma',
      connectsTo: ['diamond'],
    }),
    clues: fixed(1),
    abilities: [
      afterTokensPlacedHere(
        'doom',
        { typeCode: 'enemy', trait: trait('Cultist') },
        placeAdditionalDoomOn(thatCard(), 1),
      ),
    ],
  },
  build.location({
    code: codes.aPocketInTime,
    name: 'A Pocket in Time',
    singleSided: true,
    traits: ['Extradimensional'],
    shroud: 5,
    cluesPerInvestigator: 1,
    victory: 1,
    actions: [exploreAction()],
    abilities: [
      afterYouMoveBetweenThisAnd(
        { trait: trait('Shattered') },
        amountForEach(tokensOn(thatCard(), 'clue'), takeDamage(1)),
      ),
    ],
    symbol: 'star',
    connectsTo: ['diamond', 'double_slash'],
  }),
  shattered({
    code: codes.ruinsOfNewYork,
    name: 'Ruins of New York',
    traits: ['Future', 'Ruins'],
    shroud: 1,
    clues: 3,
  }),
  {
    ...shattered({
      code: codes.mu,
      name: 'Mu',
      traits: ['Ancient'],
      shroud: 1,
      clues: 4,
      victory: 1,
    }),
    tokenRule: {
      effect: { kind: 'firstRevealsAnother', tokens: ['skull', 'cultist', 'tablet', 'elderThing'] },
    },
  },
  {
    ...shattered({
      code: codes.atlantis,
      name: 'Atlantis',
      traits: ['Ancient'],
      shroud: 3,
      clues: 2,
    }),
    // "After an [auto_fail] symbol is revealed during a skill test at any location: Place 1 doom
    // on Atlantis. Then, if there are 3 or more doom on Atlantis, remove it from the game. Each
    // enemy and investigator that was at Atlantis is defeated." The enemies are defeated first, so
    // one with victory points goes to the victory display; the removal defeats the investigators.
    abilities: [
      afterRevealingAt(
        'anywhere',
        ['autoFail'],
        placeDoomOnSelf(1),
        onChosen(
          randomCard(eachInPlay({ itself: true, holding: { token: 'doom', min: 3 } })),
          defeatEnemy(eachEnemy({ at: self() })),
          removeLocationOutright(self()),
        ),
      ),
    ],
  },
  {
    ...shattered({
      code: codes.pnakotus,
      name: 'Pnakotus',
      traits: ['Ancient'],
      shroud: 2,
      clues: 3,
      victory: 1,
    }),
    actions: [
      onceWithThreeInTheBag(
        'tablet',
        amountForEach(tokensOn(self(), 'clue'), discoverClues(1, self()), drawCards(1)),
      ),
    ],
  },
  {
    ...shattered({
      code: codes.valusia,
      name: 'Valusia',
      traits: ['Ancient'],
      shroud: 4,
      clues: 2,
      victory: 1,
    }),
    actions: [
      onceWithThreeInTheBag(
        'cultist',
        heal('damage', 2),
        heal('horror', 2),
        setForTheGame(self(), 'shroud', 0),
      ),
    ],
  },
  {
    ...shattered({
      code: codes.plateauOfLeng,
      name: 'Plateau of Leng',
      traits: ['Present-Day'],
      shroud: 3,
      clues: 1,
    }),
    abilities: [afterRevealingAt('here', ['elderThing'], takeHorror(1))],
  },
  build.enemy({
    code: codes.ichtaca,
    name: 'Ichtaca',
    traits: ['Humanoid', 'Monster', 'Serpent', 'Elite'],
    unique: true,
    fight: 4,
    evade: 4,
    health: perInvestigator(6),
    damage: 2,
    horror: 1,
    victory: 2,
    keywords: [{ name: 'hunter' }, { name: 'retaliate' }],
    actions: [parleyWithIchtaca],
  }),
  build.enemy({
    code: codes.alejandroVela,
    name: 'Alejandro Vela',
    traits: ['Humanoid', 'Cultist', 'Elite'],
    unique: true,
    fight: 6,
    evade: 3,
    health: perInvestigator(4),
    damage: 1,
    horror: 2,
    victory: 2,
    keywords: [{ name: 'alert' }, { name: 'hunter' }],
    actions: [parleyWithAlejandro],
  }),
  build.enemy({
    code: codes.formlessSpawn,
    name: 'Formless Spawn',
    traits: ['Monster', 'Abomination', 'Elite'],
    fight: 2,
    evade: 2,
    health: fixed(10),
    damage: 3,
    horror: 3,
    victory: 2,
    keywords: [spawn("Nexus of N'kai"), { name: 'massive' }],
    modifiers: [
      ...plusOnePerDoomIn('fight', onlyCopy(codes.nexusOfNKai)),
      ...plusOnePerDoomIn('evade', onlyCopy(codes.nexusOfNKai)),
    ],
  }),
  build.enemy({
    code: codes.temporalDevourer,
    name: 'Temporal Devourer',
    traits: ['Monster', 'Extradimensional'],
    quantity: 2,
    fight: 4,
    evade: 4,
    health: fixed(5),
    damage: 1,
    horror: 1,
    keywords: [
      spawn(
        'Farthest [[Shattered]] or [[Extradimensional]] location. If there are no such locations in play, Temporal Devourer gains surge',
      ),
      { name: 'hunter' },
    ],
    // "After Temporal Devourer enters a [[Shattered]] or [[Extradimensional]] location: Place 1
    // clue on that location": the location it entered, when it has one of the two traits. No
    // location has both, so it never gets two.
    abilities: [
      whenEntersLocation(
        ...(['Shattered', 'Extradimensional'] as const).map((name) =>
          forEachCard(
            eachInPlay({ typeCode: 'location', at: thisLocation(), trait: trait(name) }),
            placeCluesOn(thatCard(), 1),
          ),
        ),
      ),
    ],
  }),
  build.treachery({
    code: codes.shatteredAges,
    name: 'Shattered Ages',
    traits: ['Hex'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('willpower', 4, {
          onFail: [
            placeCluesOn(eachInPlay({ typeCode: 'location', withoutName: "Nexus of N'kai" }), 1),
          ],
        }),
      ),
    ],
  }),
  {
    ...build.treachery({
      code: codes.betweenWorlds,
      name: 'Between Worlds',
      traits: ['Hex'],
      quantity: 2,
      abilities: [
        whenRevealed(
          turnOver(self()),
          { type: 'PutLocationIntoPlay', locationId: self(), mapId: NKAI },
          // "It is connected to the Nexus": the way out only, as a connection one card states goes
          // one way. The way in is this move.
          {
            type: 'AddConnection',
            mapId: NKAI,
            from: self(),
            to: onlyCopy(codes.nexusOfNKai),
            oneWay: true,
          },
          placeCluesOnSelf(1),
          moveTo(self()),
        ),
      ],
    }),
    // `back` also offers the players the by-hand "Turn over" on the card, which here would turn a
    // location with investigators in it into a treachery; Undo takes that back.
    back: codes.betweenWorldsAsLocation,
  },
  {
    ...build.location({
      code: codes.betweenWorldsAsLocation,
      name: 'Between Worlds',
      singleSided: true,
      // Hex stays: turning into a location changes the card's type, not what it prints.
      traits: ['Hex', ...otherworld],
      shroud: 3,
      cluesPerInvestigator: 0,
      abilities: [
        atEndOfRound(
          takeDamageAndHorror({ damage: 1, horror: 1 }, eachInvestigator({ at: self() })),
          // Asked after the damage, as the card's second sentence is: a location the damage
          // emptied is discarded in the same round.
          onChosen(
            randomCard(eachInPlay({ itself: true, investigators: { max: 0 } })),
            {
              type: 'RemoveConnection',
              from: self(),
              to: onlyCopy(codes.nexusOfNKai),
              oneWay: true,
            },
            {
              type: 'RemoveLocation',
              locationId: self(),
              moveTo: onlyCopy(codes.nexusOfNKai),
              to: setAside,
            },
            turnOver(self()),
            discardSelf(),
          ),
        ),
      ],
    }),
    // The location is the treachery card lying on the table, so it shows that card's picture.
    ...picturesOf(codes.betweenWorlds, 'front'),
  },
  build.treachery({
    code: codes.wrackedByTime,
    name: 'Wracked by Time',
    traits: ['Hex'],
    quantity: 3,
    // "Each investigator at a [[Shattered]] location must also perform this skill test": the
    // drawer tests wherever they are, so the second ability names only the others.
    abilities: [
      whenRevealed(wrackedByTimeTest),
      forEachInvestigator(whenRevealed(wrackedByTimeTest), {
        others: true,
        atLocationWith: { trait: trait('Shattered') },
      }),
    ],
  }),
  build.treachery({
    code: codes.creepingDarkness,
    name: 'Creeping Darkness',
    traits: ['Hazard'],
    quantity: 2,
    abilities: [whenRevealed(attachTo(onlyCopy(codes.nexusOfNKai)), placeDoomOnSelf(1))],
    modifiers: [
      {
        value: 'health',
        of: 'eachEnemy',
        by: perInvestigator(1),
        matching: { code: codes.formlessSpawn },
      },
    ],
    actions: [dispelTheDarkness],
  }),
  {
    code: codes.relicOfAgesUnleashTheTimestream,
    name: 'Relic of Ages',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Item'), trait('Relic')],
    encounterCode: SHATTERED_AEONS_SETS.shatteredAeons,
    quantity: 1,
    ...picturesOf(codes.relicOfAgesUnleashTheTimestream, 'front'),
  },
];

/** A single-sided [[Shattered]] location with its other `traits`, its clues fixed, not per investigator. */
function shattered(options: {
  code: CardCode;
  name: string;
  traits: readonly string[];
  shroud: number;
  clues: number;
  victory?: number;
}): CardStats {
  return {
    ...build.location({
      code: options.code,
      name: options.name,
      singleSided: true,
      traits: ['Shattered', ...options.traits],
      shroud: options.shroud,
      cluesPerInvestigator: 0,
      ...(options.victory === undefined ? {} : { victory: options.victory }),
      symbol: 'double_slash',
      connectsTo: ['star'],
    }),
    clues: fixed(options.clues),
  };
}

/**
 * "[action] If there are at least 3 [`token`] tokens in the chaos bag or sealed on cards in play:
 * … (Group limit once per game.)" of Pnakotus and Valusia.
 */
function onceWithThreeInTheBag(token: ChaosToken, ...effects: AbilityEffect[]): CardAction {
  return {
    condition: { kind: 'valueOf', value: chaosTokensInBagOrSealed(token), min: 3 },
    limit: { per: 'game', group: true },
    effects,
  };
}

/** Every card the scenario plays with: its own, the shared Forgotten Age sets, Ancient Evils and the Dark Cult. */
export const shatteredAeonsCardDefs: readonly CardStats[] = [
  ...shatteredAeonsOwnCardDefs,
  ...forgottenAgeEncounterCardDefs,
  ...theGatheringCardDefs.filter(
    (card) => card.encounterCode === SHATTERED_AEONS_SETS.ancientEvils,
  ),
  ...theMidnightMasksCardDefs.filter(
    (card) => card.encounterCode === SHATTERED_AEONS_SETS.darkCult,
  ),
];

/** Card data for Shattered Aeons; put it in the `EngineContext` to play it. */
export const shatteredAeonsCards: CardDb = cardDbFrom(shatteredAeonsCardDefs);
