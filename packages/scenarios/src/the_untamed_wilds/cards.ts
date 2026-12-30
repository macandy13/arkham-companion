import {
  addChaosToken,
  afterTest,
  anyInvestigator,
  cardCode,
  cardDbFrom,
  decisionId,
  defeatEachInvestigator,
  drawCards,
  drawTopEncounterCards,
  eachInPlay,
  eachInZone,
  eachInvestigator,
  encounterSetCode,
  endScenario,
  enemyAttacks,
  explorationDeck,
  exploreAction,
  fixed,
  forEachCard,
  forEachInvestigator,
  ifCondition,
  ifValue,
  lead,
  locationOf,
  move,
  not,
  onlyCopy,
  parleyAction,
  perInvestigator,
  placeCluesOnSelf,
  playAreaOf,
  rememberedOf,
  rememberThat,
  resignAction,
  resolutionId,
  scenarioDeck,
  self,
  setAsideCopy,
  shuffleEncounterDiscard,
  shuffleSetAsideIntoEncounterDeck,
  skillTest,
  spawnEnemyAt,
  takeDamageAndHorror,
  thatCard,
  thereAre,
  threatAreaOf,
  trait,
  victoryDisplay,
  whenAdvanced,
  whenEnemyDefeated,
  whenTokensOn,
  you,
  youMustEither,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type CardCode,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import {
  becomePoisoned,
  FORGOTTEN_AGE_CODES,
  FORGOTTEN_AGE_SETS,
  forgottenAgeEncounterCardDefs,
} from '../the_forgotten_age/encounter_sets';

/**
 * ArkhamDB encounter set codes of The Untamed Wilds, The Forgotten Age's first scenario: its own
 * set and the sets its setup gathers.
 */
export const UNTAMED_WILDS_SETS = {
  wilds: encounterSetCode('wilds'),
  ...FORGOTTEN_AGE_SETS,
  ancientEvils: GATHERING_SETS.ancientEvils,
} as const;

/** ArkhamDB card codes of the scenario's own cards that its definition refers to by name. */
export const UNTAMED_WILDS_CODES = {
  reference: cardCode('04043'),
  expeditionIntoTheWild: cardCode('04044'),
  intruders: cardCode('04045'),
  exploringTheRainforest: cardCode('04046'),
  huntressOfTheEztli: cardCode('04047'),
  searchForTheRuins: cardCode('04048'),
  theGuardedRuins: cardCode('04049'),
  expeditionCamp: cardCode('04050'),
  alejandroVela: cardCode('04051'),
  ichtaca: cardCode('04052'),
  ruinsOfEztli: cardCode('04053'),
} as const;

/**
 * The Untamed Wilds' resolutions: R1 the investigators found the ruins with Ichtaca leading the
 * way (act 3a, Search for the Ruins), R2 after fighting her (act 3a, The Guarded Ruins).
 */
export const UNTAMED_WILDS_RESOLUTIONS = {
  ledByIchtaca: resolutionId('R1'),
  foughtIchtaca: resolutionId('R2'),
} as const;

/** Whether the investigators away from the Expedition Camp spend act 1's clues as the round ends. */
export const EXPLORING_THE_RAINFOREST_DECISION = decisionId(
  'theUntamedWilds.exploringTheRainforest',
);

/**
 * The i18n keys of what act 2's reverse side has the players remember ("Remember that
 * 'Ichtaca is leading the way'"), a reminder on the table until the scenario ends. Its objectives
 * note it as they advance the act, so that the reverse side knows which of them was met.
 */
const ACT_TWO_FACTS = {
  ichtacaLeadsTheWay: 'scenario.theUntamedWilds.actTwo.ichtacaLeadsTheWay',
  foughtWithIchtaca: 'scenario.theUntamedWilds.actTwo.foughtWithIchtaca',
} as const;

/** Id of the question the Expedition Camp's action asks its taker: a map or not. */
export const EXPEDITION_CAMP_DECISION = decisionId('theUntamedWilds.expeditionCamp');

const expeditionCampKey = 'scenario.theUntamedWilds.expeditionCamp';

/** "Place 1 [of the top 3 cards] on the bottom": the taker, who looks at them, picks it. */
const placeOneOnTheBottom = move(
  { ref: 'pick', among: eachInZone(scenarioDeck(explorationDeck), { top: 3 }), chooser: 'you' },
  scenarioDeck(explorationDeck),
);

/** "… and the other 2 on top, in any order": they lie on top already, so the taker picks the first. */
const orderTheOtherTwo = move(
  { ref: 'pick', among: eachInZone(scenarioDeck(explorationDeck), { top: 2 }), chooser: 'you' },
  scenarioDeck(explorationDeck),
  'top',
);

/** The exploration deck holds 3 cards or more. */
const threeCardsToLookAt = thereAre(eachInZone(scenarioDeck(explorationDeck)), { min: 3 });

/**
 * The Expedition Camp's "[action]: Check your supplies. If you have a map, look at the top 3 cards
 * of the exploration deck. Place 1 on the bottom and the other 2 on top, in any order." A
 * standalone game knows no supplies, so the map is an answer, as the torches are at the Entryway.
 * With 2 cards left, the one not put on the bottom is on top already.
 */
const checkForAMap: CardAction = {
  effects: [
    youMustEither(EXPEDITION_CAMP_DECISION, `${expeditionCampKey}.prompt`, [
      {
        id: 'map',
        label: `${expeditionCampKey}.map`,
        when: threeCardsToLookAt,
        effects: [placeOneOnTheBottom, orderTheOtherTwo],
      },
      {
        id: 'mapForTheLastTwo',
        label: `${expeditionCampKey}.map`,
        when: not(threeCardsToLookAt),
        effects: [placeOneOnTheBottom],
      },
      { id: 'none', label: `${expeditionCampKey}.none`, effects: [] },
    ]),
  ],
};

/** "Advance to Act 3a – …": the current act advances and `act` becomes the current one. */
function advanceActTo(act: CardCode): AbilityEffect {
  return { type: 'Advance', deck: 'act', to: onlyCopy(act) };
}

const sets = UNTAMED_WILDS_SETS;
const codes = { ...FORGOTTEN_AGE_CODES, ...UNTAMED_WILDS_CODES };
const build = setBuilders(sets.wilds);

/**
 * The scenario's own cards as printed, entered by hand from ArkhamDB, the connection symbols
 * read from the card pictures. Rules are printed values, keywords, the agendas' Explore action,
 * the Expedition Camp's Resign and map check, the reverse sides of agenda 1 (the Agents of Yig,
 * the willpower tests), agenda 2 (the Poisoned weaknesses, everyone defeated) and act 1 (Ichtaca
 * entering play), act 1's clues spent as the round ends by those away from the camp, Ichtaca's
 * Parley, act 2's two objectives with their reverse side (each adds its chaos token for the
 * campaign and leads to its act 3a, of which The Guarded Ruins waits set aside), and acts 3a's
 * advancing: their clues spent at the Ruins of Eztli, each ending the scenario with its
 * resolution, with what they do to the Eztli Guardians and Arrows from the Trees. Advancing act 2
 * by hand leaves the players its chaos token, its reminder, Alejandro Vela and The Guarded Ruins.
 */
const untamedWildsOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.expeditionIntoTheWild,
    name: 'Expedition into the Wild',
    stage: 1,
    doom: 6,
    actions: [exploreAction()],
    abilities: [
      whenAdvanced(
        shuffleEncounterDiscard(),
        ...shuffleSetAsideIntoEncounterDeck([
          codes.broodOfYig,
          codes.broodOfYig,
          codes.broodOfYig,
          codes.serpentFromYoth,
          codes.curseOfYig,
          codes.curseOfYig,
        ]),
      ),
      forEachInvestigator(
        whenAdvanced(
          skillTest('willpower', 3, {
            // The poisoned are hurt first: someone poisoned by this very test takes no wounds.
            onFail: [
              forEachCard(
                eachInZone(threatAreaOf(you()), { code: codes.poisoned }),
                takeDamageAndHorror({ damage: 1, horror: 1 }),
              ),
              ...becomePoisoned(),
            ],
          }),
        ),
      ),
    ],
  }),
  build.agenda({
    code: codes.intruders,
    name: 'Intruders',
    stage: 2,
    doom: 9,
    actions: [exploreAction()],
    // "Each investigator is defeated. Each investigator who is not poisoned adds a set-aside
    // Poisoned weakness to his or her deck." The app holds no decks, so the weakness goes to their
    // threat area first and leaves the game with them; the scenario's last page then has everyone
    // who left the game with a Poisoned add it to their deck.
    abilities: [
      forEachInvestigator(whenAdvanced(...becomePoisoned())),
      whenAdvanced(defeatEachInvestigator()),
    ],
  }),
  build.act({
    code: codes.exploringTheRainforest,
    name: 'Exploring the Rainforest',
    stage: 1,
    advance: {
      kind: 'spendCluesAtRoundEnd',
      decision: EXPLORING_THE_RAINFOREST_DECISION,
      clues: perInvestigator(3),
      locationWith: { withoutTrait: trait('Campsite') },
    },
    abilities: [
      whenAdvanced(
        spawnEnemyAt(setAsideCopy(codes.ichtaca), locationOf(lead())),
        shuffleEncounterDiscard(),
      ),
    ],
  }),
  build.act({
    code: codes.huntressOfTheEztli,
    name: 'Huntress of the Eztli',
    stage: 2,
    abilities: [
      whenEnemyDefeated(
        codes.ichtaca,
        rememberThat(ACT_TWO_FACTS.foughtWithIchtaca),
        advanceActTo(codes.theGuardedRuins),
      ),
      whenTokensOn(
        codes.ichtaca,
        'clue',
        perInvestigator(1),
        rememberThat(ACT_TWO_FACTS.ichtacaLeadsTheWay),
        move(onlyCopy(codes.ichtaca), victoryDisplay),
        advanceActTo(codes.searchForTheRuins),
      ),
      ifValue(
        rememberedOf(ACT_TWO_FACTS.ichtacaLeadsTheWay),
        { min: 1 },
        whenAdvanced(addChaosToken('cultist', 'campaign')),
      ),
      ifValue(
        rememberedOf(ACT_TWO_FACTS.foughtWithIchtaca),
        { min: 1 },
        whenAdvanced(
          move(setAsideCopy(codes.alejandroVela), playAreaOf(anyInvestigator())),
          addChaosToken('tablet', 'campaign'),
        ),
      ),
      // Both ways on shuffle the Ruins in, so advancing the act by hand does it as well.
      whenAdvanced(
        ...[codes.ruinsOfEztli, codes.templeOfTheFang, codes.overgrownRuins].map((ruins) =>
          move(setAsideCopy(ruins), scenarioDeck(explorationDeck), 'shuffled'),
        ),
      ),
    ],
  }),
  {
    ...build.act({
      code: codes.searchForTheRuins,
      name: 'Search for the Ruins',
      stage: 3,
      cluesPerInvestigator: 3,
      spentAt: codes.ruinsOfEztli,
      abilities: [whenAdvanced(endScenario(UNTAMED_WILDS_RESOLUTIONS.ledByIchtaca))],
    }),
    restrictions: [
      { cannot: 'attack', of: 'eachEnemy', matching: { code: codes.eztliGuardian } },
      { cannot: 'beAttacked', of: 'eachEnemy', matching: { code: codes.eztliGuardian } },
    ],
  },
  {
    ...build.act({
      code: codes.theGuardedRuins,
      name: 'The Guarded Ruins',
      stage: 3,
      cluesPerInvestigator: 2,
      spentAt: codes.ruinsOfEztli,
      abilities: [whenAdvanced(endScenario(UNTAMED_WILDS_RESOLUTIONS.foughtIchtaca))],
    }),
    keywordGrants: [{ gains: 'surge', of: 'eachTreachery', codes: [codes.arrowsFromTheTrees] }],
    modifiers: [
      { value: 'fight', of: 'eachEnemy', by: 1, matching: { code: codes.eztliGuardian } },
      { value: 'evade', of: 'eachEnemy', by: 1, matching: { code: codes.eztliGuardian } },
    ],
  },
  build.location({
    code: codes.expeditionCamp,
    name: 'Expedition Camp',
    traits: ['Campsite', 'Jungle'],
    shroud: 1,
    cluesPerInvestigator: 0,
    symbol: 'circle',
    connectsTo: ['square', 'diamond', 'moon'],
    actions: [resignAction(), checkForAMap],
  }),
  {
    code: codes.alejandroVela,
    name: 'Alejandro Vela',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Wayfarer')],
    health: fixed(2),
    sanity: 2,
    encounterCode: sets.wilds,
    quantity: 1,
    modifiers: [
      {
        value: 'testedSkill',
        of: 'controller',
        investigating: { trait: trait('Ancient') },
        by: 1,
      },
    ],
    actions: [
      {
        whileControlled: true,
        cost: { spend: 'exhaust' },
        condition: thereAre(
          eachInvestigator({ controlling: self(), atLocationWith: { trait: trait('Ancient') } }),
          { min: 1 },
        ),
        effects: [drawCards(2)],
      },
    ],
    ...picturesOf(codes.alejandroVela, 'front'),
  },
  build.enemy({
    code: codes.ichtaca,
    name: 'Ichtaca',
    traits: ['Humanoid', 'Eztli', 'Elite'],
    unique: true,
    fight: 5,
    evade: 4,
    health: fixed(4),
    damage: 2,
    horror: 0,
    victory: 1,
    keywords: [{ name: 'alert' }, { name: 'retaliate' }],
    actions: [
      parleyAction({
        effects: [
          skillTest('intellect', 4, {
            onPass: [placeCluesOnSelf(1)],
            onFail: [
              forEachCard(eachInPlay({ itself: true, ready: true }), enemyAttacks(thatCard())),
            ],
          }),
        ],
      }),
    ],
  }),
  build.location({
    code: codes.ruinsOfEztli,
    name: 'Ruins of Eztli',
    singleSided: true,
    traits: ['Ancient', 'Ruins'],
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 2,
    symbol: 'hourglass',
    connectsTo: ['triangle', 'heart'],
    abilities: [afterTest('investigate', 'fail', drawTopEncounterCards(1))],
  }),
];

/**
 * `card` as this scenario plays it: "Ignore the effects of each Arrows from the Trees treachery"
 * (Search for the Ruins) leaves its revelation without effect while that act is current, and it is
 * discarded as drawn. Any other card is as printed.
 */
function ignoredWhileSearching(card: CardStats): CardStats {
  if (card.code !== codes.arrowsFromTheTrees) return card;
  const searching: AbilityCondition = {
    kind: 'currentCard',
    deck: 'act',
    codes: [codes.searchForTheRuins],
  };
  return {
    ...card,
    abilities: card.abilities?.map((ability) => ifCondition(not(searching), ability)),
  };
}

/** Every card the scenario plays with: its own, the shared Forgotten Age sets and Ancient Evils. */
export const untamedWildsCardDefs: readonly CardStats[] = [
  ...untamedWildsOwnCardDefs,
  ...forgottenAgeEncounterCardDefs.map(ignoredWhileSearching),
  // Ancient Evils is the Core Set's set, as The Gathering plays it.
  ...theGatheringCardDefs.filter((card) => card.encounterCode === sets.ancientEvils),
];

/** Card data for The Untamed Wilds; put it in the `EngineContext` to play it. */
export const untamedWildsCards: CardDb = cardDbFrom(untamedWildsCardDefs);
