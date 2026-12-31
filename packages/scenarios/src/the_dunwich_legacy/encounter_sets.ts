import {
  afterAttacking,
  moveEnemyTowards,
  afterYouSucceed,
  putIntoThreatArea,
  anEnemy,
  decisionId,
  eachEnemy,
  gainSurge,
  healEnemy,
  ifCondition,
  not,
  onChosen,
  shuffleAssetIntoDeck,
  thatCard,
  thereAre,
  trait,
  youMustEither,
  atEndOfRound,
  atEndOfTurn,
  attachTo,
  attachToLocation,
  attachToTheCurrentAgendaOrAct,
  discardSelf,
  discardEachCardOfType,
  drawnThisPhase,
  eachInvestigator,
  host,
  whenTheAgendaAdvances,
  yourLocation,
  cardCode,
  discardTopOfDeck,
  whenAttacking,
  encounterSetCode,
  fixed,
  forEachPoint,
  loseResources,
  plusDifficultyPer,
  SKILL_NAMES,
  skillTest,
  statOf,
  takeDamage,
  takeHorror,
  whenRevealed,
  you,
  type CardStats,
  type PlayerCardType,
} from '@arkham/engine';
import { decisionTextKey, prey, setBuilders, spawn } from '../card_builders';

/**
 * ArkhamDB encounter set codes of The Dunwich Legacy's sets that several of its scenarios shuffle
 * in: Sorcery, Bishop's Thralls, Dunwich, Whippoorwills, Bad Luck, Beast Thralls, Naomi's Crew,
 * The Beyond and Hideous Abominations, all printed in the deluxe box.
 */
export const DUNWICH_SETS = {
  sorcery: encounterSetCode('sorcery'),
  bishopsThralls: encounterSetCode('bishops_thralls'),
  dunwich: encounterSetCode('dunwich'),
  whippoorwills: encounterSetCode('whippoorwills'),
  badLuck: encounterSetCode('bad_luck'),
  beastThralls: encounterSetCode('beast_thralls'),
  naomisCrew: encounterSetCode('naomis_crew'),
  theBeyond: encounterSetCode('the_beyond'),
  hideousAbominations: encounterSetCode('hideous_abominations'),
} as const;

/** ArkhamDB card codes of the shared sets' cards that setups and tests name. */
export const DUNWICH_CODES = {
  visionsOfFuturesPast: cardCode('02083'),
  beyondTheVeil: cardCode('02084'),
  lightOfAforgomon: cardCode('02085'),
  thrall: cardCode('02086'),
  wizardOfYogSothoth: cardCode('02087'),
  unhallowedCountry: cardCode('02088'),
  sordidAndSilent: cardCode('02089'),
  whippoorwill: cardCode('02090'),
  eagerForDeath: cardCode('02091'),
  cursedLuck: cardCode('02092'),
  twistOfFate: cardCode('02093'),
  avianThrall: cardCode('02094'),
  lupineThrall: cardCode('02095'),
  alteredBeast: cardCode('02096'),
  oBannionsThug: cardCode('02097'),
  mobster: cardCode('02098'),
  huntedDown: cardCode('02099'),
  pushedIntoTheBeyond: cardCode('02100'),
  terrorFromBeyond: cardCode('02101'),
  arcaneBarrier: cardCode('02102'),
  conglomerationOfSpheres: cardCode('02103'),
  servantOfTheLurker: cardCode('02104'),
} as const;

/** Ids of the shared sets' questions to the players, their texts under `scenario.<id>`. */
export const DUNWICH_DECISIONS = {
  /** Pushed into the Beyond: did a copy of the shuffled-in asset come up among the 3 discarded? */
  pushedIntoTheBeyond: decisionId('theDunwichLegacy.pushedIntoTheBeyond'),
  /** Terror from Beyond, the first copy drawn this phase: which card type each player discards. */
  terrorFromBeyond: decisionId('theDunwichLegacy.terrorFromBeyond'),
  /** Terror from Beyond, a later copy drawn this phase: which two card types each player discards. */
  terrorFromBeyondTwoTypes: decisionId('theDunwichLegacy.terrorFromBeyondTwoTypes'),
  /** Twist of Fate: which kind of chaos token did the drawer reveal? */
  twistOfFate: decisionId('theDunwichLegacy.twistOfFate'),
} as const;
const pushedIntoTheBeyond = decisionTextKey(DUNWICH_DECISIONS.pushedIntoTheBeyond);
const terrorFromBeyond = decisionTextKey(DUNWICH_DECISIONS.terrorFromBeyond);
const terrorFromBeyondTwoTypes = decisionTextKey(DUNWICH_DECISIONS.terrorFromBeyondTwoTypes);
const twistOfFateKey = decisionTextKey(DUNWICH_DECISIONS.twistOfFate);

/**
 * Twist of Fate's "Reveal a random token from the chaos bag", then its effect by the token. The
 * token comes out of the players' own bag or the app's (its chaos bag pulls tokens outside a
 * test), so the app asks the drawer which kind it was, as for Stone Altar.
 */
const revealTwistOfFate = youMustEither(DUNWICH_DECISIONS.twistOfFate, `${twistOfFateKey}.prompt`, [
  // A bless, curse or frost token revealed outside a skill test has no value and is none of the
  // printed symbols (RR "Bless and Curse Tokens", "Frost Tokens"), so it does nothing here.
  { id: 'elderSignOrPositive', label: `${twistOfFateKey}.elderSignOrPositive`, effects: [] },
  { id: 'otherNumber', label: `${twistOfFateKey}.otherNumber`, effects: [takeDamage(1)] },
  { id: 'symbol', label: `${twistOfFateKey}.symbol`, effects: [takeHorror(2)] },
]);

/**
 * "If this is not the first copy of Terror from Beyond drawn this phase": the copies drawn from the
 * encounter deck this phase, the one resolving included.
 */
const terrorsThisPhase = drawnThisPhase({ name: 'Terror from Beyond' });

/**
 * Terror from Beyond's option `id` of the choice whose texts are under `textKey`: each player
 * discards each card of `types` from their hand.
 */
const eachDiscards = ({
  textKey,
  id,
  types,
}: {
  textKey: string;
  id: string;
  types: readonly PlayerCardType[];
}) => ({
  id,
  label: `${textKey}.${id}`,
  effects: [discardEachCardOfType(types, eachInvestigator())],
});

/** Altered Beast's "[[Abomination]] enemy". */
const abomination = { trait: trait('Abomination') };
/** Altered Beast's "If there are no [[Abomination]] enemies in play", negated. */
const abominationInPlay = thereAre(eachEnemy(abomination), { min: 1 });

/** Hunted Down's "unengaged [[Criminal]] enemies". */
const unengagedCriminal = { trait: trait('Criminal'), unengaged: true } as const;
/** Hunted Down's "If there are 1 or more unengaged [[Criminal]] enemies in play". */
const unengagedCriminalInPlay = thereAre(eachEnemy(unengagedCriminal), { min: 1 });

const sets = DUNWICH_SETS;
const codes = DUNWICH_CODES;
const build = setBuilders(sets.sorcery);
const hunter = { name: 'hunter' } as const;
const retaliate = { name: 'retaliate' } as const;
const thrallTraits = ['Creature', 'Monster', 'Abomination'];

/**
 * The shared sets' cards as printed, entered by hand from ArkhamDB. Rules are the printed values
 * and keywords, Visions of Futures Past's discards per point failed by, Whippoorwill's -1 to each
 * skill, Eager for Death's test, Sordid and Silent's horror at round end until the agenda advances,
 * the Mobster's lost resource after it attacks and the Servant of the Lurker's two cards discarded
 * from the deck as it attacks, Altered Beast's revelation (surge, or heal and attach to an
 * Abomination) and Pushed into the Beyond's shuffled asset and discards, with the drawer saying
 * whether a copy was discarded, and Cursed Luck's -1 during the skill tests of the investigator who
 * holds it until they succeed by 1 or more, and Hunted Down's step of each unengaged Criminal
 * toward its drawer, attacking them if it engages them, Light of Aforgomon's direct wounds, Terror
 * from Beyond's discards by card type, Arcane Barrier's test to move into or out of its location,
 * Twist of Fate's damage or horror for the token its drawer names, O'Bannion's Thug's ban on
 * gaining resources while engaged and Unhallowed Country, discarded after a willpower (3) test at
 * the end of its holder's turn (its ban on playing Ally assets is stored but kept by the players, as
 * are the Ally assets' blank text boxes). The other treacheries are marked `byHand`, and the enemies' other forced and
 * constant texts (the Wizard's attack on a drawn Hex or Pact, the Avian Thrall's -3 fight against
 * Ranged, Firearm and Spell assets and the Conglomeration's discarded Melee card) are played from
 * the cards' details (`docs/tasks/README.md`, the recipe's first pass).
 */
export const dunwichEncounterCardDefs: readonly CardStats[] = [
  build.treachery({
    code: codes.visionsOfFuturesPast,
    name: 'Visions of Futures Past',
    traits: ['Hex'],
    quantity: 3,
    abilities: [
      whenRevealed(skillTest('willpower', 5, { onFail: [forEachPoint(discardTopOfDeck(1))] })),
    ],
  }),
  build.treachery({
    code: codes.beyondTheVeil,
    name: 'Beyond the Veil',
    traits: ['Hex'],
    quantity: 3,
    keywords: [{ name: 'surge' }],
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.lightOfAforgomon,
    name: 'Light of Aforgomon',
    set: sets.bishopsThralls,
    traits: ['Pact', 'Power'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    limit: 'onePerActOrAgenda',
    makesWoundsDirect: true,
    abilities: [whenRevealed(attachToTheCurrentAgendaOrAct())],
  }),
  build.enemy({
    code: codes.thrall,
    name: 'Thrall',
    set: sets.bishopsThralls,
    traits: ['Humanoid', 'Monster', 'Abomination'],
    quantity: 3,
    fight: 2,
    evade: 2,
    health: fixed(2),
    damage: 1,
    horror: 1,
    keywords: [spawn('Location with the most clues'), retaliate],
  }),
  build.enemy({
    code: codes.wizardOfYogSothoth,
    name: 'Wizard of Yog-Sothoth',
    set: sets.bishopsThralls,
    traits: ['Humanoid', 'Sorcerer'],
    fight: 4,
    evade: 3,
    health: fixed(3),
    damage: 1,
    horror: 2,
    victory: 1,
    keywords: [prey('Least cards in hand'), hunter],
  }),
  build.treachery({
    code: codes.unhallowedCountry,
    name: 'Unhallowed Country',
    set: sets.dunwich,
    traits: ['Terror'],
    quantity: 2,
    abilities: [
      whenRevealed(putIntoThreatArea()),
      atEndOfTurn(skillTest('willpower', 3, { onPass: [discardSelf()] })),
    ],
    restrictions: [
      {
        cannot: ['play'],
        what: 'cards',
        cards: { types: ['asset'], traits: [trait('Ally')] },
        of: 'threatArea',
      },
    ],
  }),
  build.treachery({
    code: codes.sordidAndSilent,
    name: 'Sordid and Silent',
    set: sets.dunwich,
    traits: ['Terror'],
    quantity: 2,
    abilities: [
      whenRevealed(attachTo(yourLocation())),
      atEndOfRound(takeHorror(1, eachInvestigator({ at: host() }))),
      whenTheAgendaAdvances(discardSelf()),
    ],
  }),
  build.enemy({
    code: codes.whippoorwill,
    name: 'Whippoorwill',
    set: sets.whippoorwills,
    traits: ['Creature'],
    quantity: 3,
    fight: 2,
    evade: 4,
    health: fixed(1),
    damage: 0,
    horror: 1,
    keywords: [{ name: 'aloof' }, hunter],
    modifiers: SKILL_NAMES.map((skill) => ({ value: skill, of: 'investigatorsHere', by: -1 })),
  }),
  build.treachery({
    code: codes.eagerForDeath,
    name: 'Eager for Death',
    set: sets.whippoorwills,
    traits: ['Omen'],
    quantity: 2,
    abilities: [
      whenRevealed(
        skillTest('willpower', 2, {
          difficultyChanges: [plusDifficultyPer(statOf(you(), 'damage'))],
          onFail: [takeHorror(2)],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.cursedLuck,
    name: 'Cursed Luck',
    set: sets.badLuck,
    traits: ['Omen'],
    quantity: 3,
    abilities: [whenRevealed(putIntoThreatArea()), afterYouSucceed({ by: 1 }, discardSelf())],
    modifiers: [{ value: 'testedSkill', of: 'threatArea', by: -1 }],
  }),
  build.treachery({
    code: codes.twistOfFate,
    name: 'Twist of Fate',
    set: sets.badLuck,
    traits: ['Omen'],
    quantity: 3,
    abilities: [whenRevealed(revealTwistOfFate)],
  }),
  build.enemy({
    code: codes.avianThrall,
    name: 'Avian Thrall',
    set: sets.beastThralls,
    traits: thrallTraits,
    quantity: 2,
    fight: 5,
    evade: 3,
    health: fixed(4),
    damage: 1,
    horror: 1,
    keywords: [prey('Lowest [intellect]'), hunter],
  }),
  build.enemy({
    code: codes.lupineThrall,
    name: 'Lupine Thrall',
    set: sets.beastThralls,
    traits: thrallTraits,
    quantity: 2,
    fight: 4,
    evade: 4,
    health: fixed(3),
    damage: 1,
    horror: 1,
    keywords: [spawn('Farthest location from you'), prey('Lowest [agility]'), hunter, retaliate],
  }),
  build.treachery({
    code: codes.alteredBeast,
    name: 'Altered Beast',
    set: sets.beastThralls,
    traits: ['Power'],
    quantity: 2,
    // The Forced horror as you and the attached enemy come together is played from its details.
    abilities: [
      ifCondition(not(abominationInPlay), whenRevealed(gainSurge())),
      ifCondition(
        abominationInPlay,
        whenRevealed(
          onChosen(anEnemy(abomination), healEnemy(thatCard(), 'all'), attachTo(thatCard())),
        ),
      ),
    ],
  }),
  build.enemy({
    code: codes.oBannionsThug,
    name: "O'Bannion's Thug",
    set: sets.naomisCrew,
    traits: ['Humanoid', 'Criminal', 'Syndicate'],
    quantity: 2,
    fight: 4,
    evade: 2,
    health: fixed(2),
    damage: 2,
    horror: 0,
    restrictions: [{ cannot: ['gain'], what: 'resources', of: 'threatArea' }],
  }),
  build.enemy({
    code: codes.mobster,
    name: 'Mobster',
    set: sets.naomisCrew,
    traits: ['Humanoid', 'Criminal', 'Syndicate'],
    quantity: 2,
    fight: 2,
    evade: 2,
    health: fixed(2),
    damage: 1,
    horror: 0,
    keywords: [retaliate],
    abilities: [afterAttacking(loseResources(1))],
  }),
  build.treachery({
    code: codes.huntedDown,
    name: 'Hunted Down',
    set: sets.naomisCrew,
    traits: ['Tactic'],
    quantity: 2,
    abilities: [
      ifCondition(not(unengagedCriminalInPlay), whenRevealed(gainSurge())),
      ifCondition(
        unengagedCriminalInPlay,
        whenRevealed(
          moveEnemyTowards(eachEnemy(unengagedCriminal), yourLocation(), {
            attacksIfItEngages: you(),
          }),
        ),
      ),
    ],
  }),
  build.treachery({
    code: codes.pushedIntoTheBeyond,
    name: 'Pushed into the Beyond',
    set: sets.theBeyond,
    traits: ['Hex'],
    quantity: 2,
    // Which asset went in and what the 3 cards are only the players see, so the drawer says
    // whether a copy came up once both are done.
    abilities: [
      whenRevealed(
        shuffleAssetIntoDeck(),
        discardTopOfDeck(3),
        youMustEither(DUNWICH_DECISIONS.pushedIntoTheBeyond, `${pushedIntoTheBeyond}.prompt`, [
          { id: 'copy', label: `${pushedIntoTheBeyond}.copy`, effects: [takeHorror(2)] },
          { id: 'noCopy', label: `${pushedIntoTheBeyond}.noCopy`, effects: [] },
        ]),
      ),
    ],
  }),
  build.treachery({
    code: codes.terrorFromBeyond,
    name: 'Terror from Beyond',
    set: sets.theBeyond,
    traits: ['Hex', 'Terror'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    abilities: [
      ifCondition(
        { kind: 'valueOf', value: terrorsThisPhase, max: 1 },
        whenRevealed(
          youMustEither(DUNWICH_DECISIONS.terrorFromBeyond, `${terrorFromBeyond}.prompt`, [
            eachDiscards({ textKey: terrorFromBeyond, id: 'asset', types: ['asset'] }),
            eachDiscards({ textKey: terrorFromBeyond, id: 'event', types: ['event'] }),
            eachDiscards({ textKey: terrorFromBeyond, id: 'skill', types: ['skill'] }),
          ]),
        ),
      ),
      ifCondition(
        { kind: 'valueOf', value: terrorsThisPhase, min: 2 },
        whenRevealed(
          youMustEither(
            DUNWICH_DECISIONS.terrorFromBeyondTwoTypes,
            `${terrorFromBeyondTwoTypes}.prompt`,
            [
              eachDiscards({
                textKey: terrorFromBeyondTwoTypes,
                id: 'assetEvent',
                types: ['asset', 'event'],
              }),
              eachDiscards({
                textKey: terrorFromBeyondTwoTypes,
                id: 'assetSkill',
                types: ['asset', 'skill'],
              }),
              eachDiscards({
                textKey: terrorFromBeyondTwoTypes,
                id: 'eventSkill',
                types: ['event', 'skill'],
              }),
            ],
          ),
        ),
      ),
    ],
  }),
  build.treachery({
    code: codes.arcaneBarrier,
    name: 'Arcane Barrier',
    set: sets.theBeyond,
    traits: ['Hex', 'Obstacle'],
    quantity: 2,
    abilities: [whenRevealed(attachToLocation())],
    moveCostTest: { skill: 'willpower', difficulty: 4, orDiscardTopOfDeck: 5 },
  }),
  build.enemy({
    code: codes.conglomerationOfSpheres,
    name: 'Conglomeration of Spheres',
    set: sets.hideousAbominations,
    traits: ['Monster', 'Abomination'],
    quantity: 2,
    fight: 1,
    evade: 4,
    health: fixed(6),
    damage: 1,
    horror: 1,
    keywords: [prey('Lowest [willpower]'), hunter],
  }),
  build.enemy({
    code: codes.servantOfTheLurker,
    name: 'Servant of the Lurker',
    set: sets.hideousAbominations,
    traits: ['Monster', 'Abomination'],
    fight: 4,
    evade: 2,
    health: fixed(5),
    damage: 2,
    horror: 2,
    victory: 1,
    keywords: [prey('Lowest [agility]'), hunter],
    abilities: [whenAttacking(discardTopOfDeck(2))],
  }),
];
