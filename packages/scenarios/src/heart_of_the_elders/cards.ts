import {
  advanceAct,
  afterAttackOfOpportunity,
  endYourTurn,
  afterEntering,
  loseActions,
  statOf,
  afterTokensPlacedOn,
  anyInvestigator,
  discardEncounterCardsUntil,
  eachInZone,
  eachEnemy,
  encounterDeck,
  encounterDiscard,
  limited,
  forEachCard,
  onChosen,
  refillEncounterDeck,
  thatCard,
  atEndOfRound,
  attachTo,
  discardSelf,
  eachInvestigator,
  forEachInvestigator,
  fromSetAside,
  host,
  move,
  takeHorror,
  threatAreaOf,
  trait,
  victoryDisplay,
  you,
  yourLocation,
  cardCode,
  cardDbFrom,
  decisionId,
  discardAsset,
  discardAtRandom,
  encounterSetCode,
  explorationDeck,
  forEachPoint,
  not,
  scenarioDeck,
  takeDamage,
  skillTest,
  whenRevealed,
  youMustEither,
  endScenario,
  exhaustThroughUpkeep,
  exploreAction,
  fixed,
  onlyCopy,
  perInvestigator,
  placeTokens,
  resignAction,
  resolutionId,
  self,
  setAsideCopy,
  shuffleEncounterDiscard,
  spawnEnemyAt,
  whenTokensOnSelf,
  eachInvestigatorResigns,
  whenAdvanced,
  type Ability,
  type CardAction,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { prey, setBuilders } from '../card_builders';
import {
  FORGOTTEN_AGE_CODES,
  FORGOTTEN_AGE_SETS,
  forgottenAgeEncounterCardDefs,
} from '../the_forgotten_age/encounter_sets';
import { lookAtTheTopThreeWith, mayHave, mayLack } from '../the_forgotten_age/supply_checks';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';

/**
 * ArkhamDB encounter set codes of Heart of the Elders, The Forgotten Age's fifth scenario, played
 * in two parts: the set both parts share, Part 1's Pillars of Judgment, and the shared sets Part
 * 1's setup gathers.
 */
export const HEART_OF_THE_ELDERS_SETS = {
  heartOfTheElders: encounterSetCode('heart_of_the_elders'),
  pillarsOfJudgment: encounterSetCode('pillars_of_judgment'),
  ...FORGOTTEN_AGE_SETS,
} as const;

const poisoned = FORGOTTEN_AGE_CODES.poisoned;

/** ArkhamDB card codes of Part 1's cards that its definition refers to by name. */
export const HEART_OF_THE_ELDERS_CODES = {
  reference: cardCode('04205'),
  mouthOfKnYan: cardCode('04206'),
  theJunglesHeart: cardCode('04207'),
  settingSun: cardCode('04208'),
  searchForThePattern: cardCode('04209'),
  theWingedSerpent: cardCode('04209b'),
  openingTheMaw: cardCode('04210'),
  pitfall: cardCode('04215'),
  poisonousSpores: cardCode('04216'),
  timeWrackedWoods: cardCode('04217'),
  stoneAltar: cardCode('04218'),
  apexStrangleweed: cardCode('04219'),
  basilisk: cardCode('04220'),
  ants: cardCode('04221'),
} as const;

/** Id of the choice Pitfall asks its drawer: to jump the gap, or to shuffle it into the exploration deck. */
export const PITFALL_DECISION = decisionId('heartOfTheElders.pitfall');

const pitfallKey = 'scenario.heartOfTheEldersPartOne.pitfall';

/** Id of the choice Ants! asks for each point its drawer failed by. */
export const ANTS_DECISION = decisionId('heartOfTheEldersPartOne.ants');

const antsKey = 'scenario.heartOfTheEldersPartOne.ants';

/** Id of the question Stone Altar asks whoever entered it: the chaos token they revealed. */
export const STONE_ALTAR_DECISION = decisionId('heartOfTheEldersPartOne.stoneAltar');

const stoneAltarKey = 'scenario.heartOfTheEldersPartOne.stoneAltar';

/** Id of the question Apex Strangleweed asks after its attack of opportunity: a pocketknife or not. */
const STRANGLEWEED_DECISION = decisionId('heartOfTheEldersPartOne.strangleweed');

const strangleweedKey = 'scenario.heartOfTheEldersPartOne.strangleweed';

/** Part 1's resolution: R1 once the six pillars open the way into K'n-yan (act 2). */
export const HEART_OF_THE_ELDERS_RESOLUTIONS = {
  enteredKnYan: resolutionId('R1'),
} as const;

/** Id of the question the Mouth of K'n-yan's action asks its taker: a compass or not. */
const MOUTH_OF_KN_YAN_DECISION = decisionId('heartOfTheEldersPartOne.mouthOfKnYan');

/** The Mouth of K'n-yan's "[action]: Check your supplies. If you have a compass, …" (`lookAtTheTopThreeWith`). */
export const checkForACompass = lookAtTheTopThreeWith(
  'compass',
  MOUTH_OF_KN_YAN_DECISION,
  'scenario.heartOfTheEldersPartOne.mouthOfKnYan',
);

/** Id of the question agenda 1's reverse side asks the lookout: binoculars or not. */
const LOOKOUT_DECISION = decisionId('heartOfTheEldersPartOne.lookout');

const lookoutKey = 'scenario.heartOfTheEldersPartOne.lookout';

const sets = HEART_OF_THE_ELDERS_SETS;
const codes = HEART_OF_THE_ELDERS_CODES;
const build = setBuilders(sets.pillarsOfJudgment);
const heartSet = { set: sets.heartOfTheElders } as const;
const mouth = onlyCopy(codes.mouthOfKnYan);

/**
 * The Basilisks' "Forced - After a pillar token is placed on the Mouth of K'n-yan: Shuffle one copy
 * of Basilisk into the encounter deck. (Max once per round.)": one of those in play, as a card's
 * ability reaches a card out of play only when it says so; the lead picks between two.
 */
const aBasiliskHides: Ability = limited(
  afterTokensPlacedOn(
    codes.mouthOfKnYan,
    'resource',
    onChosen(
      { ref: 'pick', among: eachEnemy({ code: codes.basilisk }), chooser: 'lead' },
      move(thatCard(), encounterDeck, 'shuffled'),
    ),
  ),
  { per: 'round', max: true },
);

/**
 * Agenda 1's reverse side: "Shuffle the encounter discard pile into the encounter deck. The lead
 * investigator chooses one investigator to be the group's lookout. That investigator checks his or
 * her supplies. … If the lookout does not have binoculars, discard cards from the top of the
 * encounter deck until an enemy is discarded. Spawn that enemy at the lookout's location." The
 * discard was just shuffled in, so the topmost enemy there is the one discarded.
 */
const chooseALookout: Ability = whenAdvanced(
  shuffleEncounterDiscard(),
  onChosen(
    anyInvestigator(),
    youMustEither(LOOKOUT_DECISION, `${lookoutKey}.prompt`, [
      {
        id: 'binoculars',
        label: `${lookoutKey}.binoculars`,
        when: mayHave(FORGOTTEN_AGE_SUPPLIES.binoculars, 'you'),
        effects: [],
      },
      {
        id: 'none',
        label: `${lookoutKey}.none`,
        when: mayLack(FORGOTTEN_AGE_SUPPLIES.binoculars, 'you'),
        effects: [
          discardEncounterCardsUntil({ typeCode: 'enemy' }),
          forEachCard(
            eachInZone(encounterDiscard, { typeCode: 'enemy', first: fixed(1) }),
            spawnEnemyAt(thatCard(), yourLocation()),
          ),
          refillEncounterDeck(),
        ],
      },
    ]),
  ),
);

/**
 * Act 2's objective: "If there are 6 pillar tokens on the Mouth of K'n-yan, advance to act 2b."
 * It sits on the Mouth, as a card notices only the tokens placed on itself (`whenTokensOnSelf`);
 * the Mouth stays in play for the whole game, and a pillar token placed before act 2 is never a
 * sixth one, since act 1 has none to place.
 */
const sixPillars: Ability = whenTokensOnSelf('resource', fixed(6), advanceAct());

/**
 * Poisonous Spores' "Forced - At the end of the round: Each investigator at the attached location
 * who is poisoned takes 2 horror. Each investigator at the attached location who is not poisoned
 * must put a set-aside Poisoned weakness into play in his or her threat area, instead. Discard
 * Poisonous Spores." The horror comes first, so an investigator the spores poison takes none; the
 * Poisoned goes to everyone there, as a second one can't enter a threat area that holds one
 * (Limit 1 per investigator) and so changes nothing for the poisoned.
 */
const sporesAtRoundEnd: readonly Ability[] = [
  atEndOfRound(takeHorror(2, eachInvestigator({ at: host(), threatenedBy: { code: poisoned } }))),
  forEachInvestigator(atEndOfRound(...fromSetAside([poisoned], threatAreaOf(you()))), {
    at: host(),
  }),
  atEndOfRound(discardSelf()),
];

/**
 * Time-Wracked Woods' "[action][action]: Choose a non-[[Elite]] card worth vengeance points in the
 * victory display. Place that card in the encounter discard pile. (Group limit once per game.)"
 * The investigator taking the action picks between several.
 */
const putAVengeanceCardBack: CardAction = {
  actions: 2,
  effects: [
    move(
      {
        ref: 'pick',
        among: eachInZone(victoryDisplay, { vengeance: true, withoutTrait: trait('Elite') }),
        chooser: 'you',
      },
      encounterDiscard,
    ),
  ],
  limit: { per: 'game', group: true },
};

/**
 * Apex Strangleweed's "Check your supplies. If you do not have a pocket knife, lose all remaining
 * actions and end your turn." The action that provoked the attack still takes effect after the turn
 * has ended (`endYourTurn`).
 */
const checkForAPocketknife = youMustEither(STRANGLEWEED_DECISION, `${strangleweedKey}.prompt`, [
  {
    id: 'pocketknife',
    label: `${strangleweedKey}.pocketknife`,
    when: mayHave(FORGOTTEN_AGE_SUPPLIES.pocketknife, 'you'),
    effects: [],
  },
  {
    id: 'none',
    label: `${strangleweedKey}.none`,
    when: mayLack(FORGOTTEN_AGE_SUPPLIES.pocketknife, 'you'),
    effects: [loseActions('all'), endYourTurn()],
  },
]);

const actionsRemaining = statOf(you(), 'remainingActions');

/**
 * Stone Altar's "Reveal a random chaos token from the chaos bag. If you reveal a [elder_sign],
 * [skull], [cultist], [tablet], [elder_thing], or [auto_fail] symbol, lose 1 action. If you cannot,
 * take 1 horror instead." The token comes out of the players' own bag or the app's (its chaos bag
 * pulls tokens outside a test), so the app asks which one it was.
 */
const revealAtTheAltar = youMustEither(STONE_ALTAR_DECISION, `${stoneAltarKey}.prompt`, [
  {
    id: 'loseAnAction',
    label: `${stoneAltarKey}.loseAnAction`,
    when: { kind: 'valueOf', value: actionsRemaining, min: 1 },
    effects: [loseActions(1)],
  },
  {
    id: 'takeHorror',
    label: `${stoneAltarKey}.takeHorror`,
    when: { kind: 'valueOf', value: actionsRemaining, max: 0 },
    effects: [takeHorror(1)],
  },
  { id: 'noSymbol', label: `${stoneAltarKey}.noSymbol`, effects: [] },
]);

/**
 * Part 1's own cards as printed, entered by hand from ArkhamDB, the connection symbols read from
 * the card pictures. The pillar tokens are resources on the Mouth of K'n-yan. Rules are printed
 * values, keywords and:
 * - the agendas' Explore action, agenda 1 shuffling the encounter discard pile back and having the
 *   lead choose a lookout as it advances, and agenda 2 making each investigator resign;
 * - act 1 turning over into The Winged Serpent at the Mouth, act 2's pillar action (1
 *   [per_investigator] clues from the investigators at the Mouth) and its objective, which leads to
 *   Resolution 1;
 * - the Mouth's Resign and compass check, Time-Wracked Woods' action and Stone Altar's chaos token,
 *   which the players reveal;
 * - The Winged Serpent's "cannot make attacks of opportunity" and its exhaustion after a pillar
 *   token, and Apex Strangleweed's check for a pocketknife.
 *
 * A pillar token also shuffles one Basilisk in play back into the encounter deck (`aBasiliskHides`).
 */
export const heartOfTheEldersOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.theJunglesHeart,
    name: "The Jungle's Heart",
    stage: 1,
    doom: 5,
    actions: [exploreAction()],
    abilities: [chooseALookout],
  }),
  build.agenda({
    code: codes.settingSun,
    name: 'Setting Sun',
    stage: 2,
    doom: 5,
    actions: [exploreAction()],
    // "Each surviving investigator immediately resigns", so the game ends without a resolution.
    abilities: [whenAdvanced(eachInvestigatorResigns())],
  }),
  build.act({
    code: codes.searchForThePattern,
    reverseCard: codes.theWingedSerpent,
    name: 'Search for the Pattern',
    stage: 1,
    cluesPerInvestigator: 2,
    abilities: [whenAdvanced(spawnEnemyAt(setAsideCopy(codes.theWingedSerpent), mouth))],
  }),
  build.act({
    code: codes.openingTheMaw,
    name: 'Opening the Maw',
    stage: 2,
    actions: [
      {
        cost: { spend: 'groupClues', amount: perInvestigator(1), at: codes.mouthOfKnYan },
        effects: [placeTokens(mouth, 'resource', 1)],
      },
    ],
    abilities: [whenAdvanced(endScenario(HEART_OF_THE_ELDERS_RESOLUTIONS.enteredKnYan))],
  }),
  build.enemy({
    code: codes.theWingedSerpent,
    name: 'The Winged Serpent',
    traits: ['Monster', 'Serpent', 'Elite'],
    fight: 8,
    evade: 5,
    damage: 1,
    horror: 1,
    keywords: [{ name: 'alert' }, { name: 'hunter' }, { name: 'massive' }],
    restrictions: [{ cannot: 'attackOfOpportunity', of: 'self' }],
    abilities: [afterTokensPlacedOn(codes.mouthOfKnYan, 'resource', exhaustThroughUpkeep(self()))],
  }),
  build.location({
    ...heartSet,
    code: codes.mouthOfKnYan,
    name: "Mouth of K'n-yan",
    traits: ['Cave'],
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'double_slash',
    connectsTo: ['tilde', 't', 'hourglass'],
    actions: [resignAction(), checkForACompass],
    abilities: [sixPillars],
  }),
  build.treachery({
    ...heartSet,
    code: codes.pitfall,
    name: 'Pitfall',
    traits: ['Trap'],
    quantity: 3,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        youMustEither(PITFALL_DECISION, `${pitfallKey}.prompt`, [
          {
            id: 'jump',
            label: `${pitfallKey}.jump`,
            effects: [skillTest('agility', 3, { onFail: [forEachPoint(takeDamage(1))] })],
          },
          {
            id: 'shuffle',
            label: `${pitfallKey}.shuffle`,
            when: not({ kind: 'drawnFrom', deck: explorationDeck }),
            effects: [move(self(), scenarioDeck(explorationDeck), 'shuffled')],
          },
        ]),
      ),
    ],
  }),
  build.treachery({
    ...heartSet,
    code: codes.poisonousSpores,
    name: 'Poisonous Spores',
    traits: ['Hazard'],
    quantity: 3,
    abilities: [whenRevealed(attachTo(yourLocation())), ...sporesAtRoundEnd],
  }),
  build.location({
    code: codes.timeWrackedWoods,
    name: 'Time-Wracked Woods',
    singleSided: true,
    traits: ['Jungle'],
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'circle',
    connectsTo: ['square', 'diamond', 'moon'],
    actions: [putAVengeanceCardBack],
  }),
  build.location({
    code: codes.stoneAltar,
    name: 'Stone Altar',
    singleSided: true,
    traits: ['Ancient', 'Ruins'],
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'hourglass',
    connectsTo: ['triangle', 'heart', 'double_slash'],
    abilities: [afterEntering(revealAtTheAltar)],
  }),
  build.enemy({
    code: codes.apexStrangleweed,
    name: 'Apex Strangleweed',
    traits: ['Creature', 'Flora'],
    quantity: 2,
    fight: 3,
    evade: 3,
    health: fixed(6),
    damage: 1,
    horror: 1,
    victory: 1,
    keywords: [{ name: 'alert' }, { name: 'retaliate' }],
    abilities: [afterAttackOfOpportunity(checkForAPocketknife)],
  }),
  build.enemy({
    code: codes.basilisk,
    name: 'Basilisk',
    traits: ['Monster', 'Serpent'],
    quantity: 2,
    fight: 4,
    evade: 4,
    health: fixed(4),
    damage: 2,
    horror: 0,
    vengeance: 2,
    keywords: [prey("Nearest to the Mouth of K'n-yan"), { name: 'hunter' }],
    abilities: [aBasiliskHides],
  }),
  build.treachery({
    code: codes.ants,
    name: 'Ants!',
    traits: ['Hazard'],
    quantity: 3,
    abilities: [
      whenRevealed(
        skillTest('agility', 4, {
          onFail: [
            forEachPoint(
              youMustEither(ANTS_DECISION, `${antsKey}.prompt`, [
                { id: 'hand', label: `${antsKey}.hand`, effects: [discardAtRandom(1)] },
                // A card of the play area is a player card: the players pick and discard it.
                { id: 'playArea', label: `${antsKey}.playArea`, effects: [discardAsset()] },
              ]),
            ),
          ],
        }),
      ),
    ],
  }),
];

/** Every card Part 1 plays with: its own and the shared Forgotten Age sets. */
export const heartOfTheEldersCardDefs: readonly CardStats[] = [
  ...heartOfTheEldersOwnCardDefs,
  ...forgottenAgeEncounterCardDefs,
];

/** Card data for Heart of the Elders, Part 1; put it in the `EngineContext` to play it. */
export const heartOfTheEldersCards: CardDb = cardDbFrom(heartOfTheEldersCardDefs);
