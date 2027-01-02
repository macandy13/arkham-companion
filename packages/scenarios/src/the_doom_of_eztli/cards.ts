import {
  advanceAct,
  left,
  afterEntering,
  endScenario,
  not,
  whenEachUndefeatedInvestigatorResigned,
  attachedTo,
  cardCode,
  cardDbFrom,
  decisionId,
  drawTopEncounterCards,
  afterAnEnemyHereLeavesPlay,
  afterTest,
  afterEvadingSuccessfully,
  defeatEachInvestigator,
  eachInZone,
  eachInPlay,
  outOfGame,
  playAreaOf,
  spawnEnemyAt,
  victoryDisplay,
  placeResourcesOnSelf,
  setAsideKeeping,
  whenTokensOnSelf,
  encounterSetCode,
  exploreAction,
  layLocationsInLine,
  explorationDeck,
  mapId,
  move,
  onlyCopy,
  atEndOfRound,
  eachInvestigator,
  flipCluesToDoom,
  ifValue,
  leadDecides,
  loseResources,
  perInvestigator,
  self,
  thereAre,
  tokensOn,
  whenInvestigatedWithoutSucceedingBy,
  placeDoomOnSelf,
  takeDamageAndHorror,
  type Ability,
  resignAction,
  resolutionId,
  scenarioDeck,
  setAside,
  setAsideCopy,
  trait,
  whenAdvanced,
  whenEntersPlay,
  youMustEither,
  type CardCode,
  type CardDb,
  type CardStats,
  type RelativeCard,
  type RelativeInvestigator,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import {
  FORGOTTEN_AGE_SETS,
  forgottenAgeEncounterCardDefs,
  threeVengeancePoints,
} from '../the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import { mayHave, mayLack } from '../the_forgotten_age/supply_checks';
import { discardFromTheTopTwoWith } from '../the_forgotten_age/treachery_check';

/**
 * ArkhamDB encounter set codes of The Doom of Eztli, The Forgotten Age's second scenario: its own
 * set and the sets its setup gathers, Chilling Cold from the Core Set among them.
 */
export const DOOM_OF_EZTLI_SETS = {
  eztli: encounterSetCode('eztli'),
  ...FORGOTTEN_AGE_SETS,
  chillingCold: GATHERING_SETS.chillingCold,
} as const;

/** ArkhamDB card codes of the scenario's own cards that its definition refers to by name. */
export const DOOM_OF_EZTLI_CODES = {
  reference: cardCode('04054'),
  somethingStirs: cardCode('04055'),
  theTempleWarden: cardCode('04056'),
  intoTheRuins: cardCode('04057'),
  magicAndScience: cardCode('04058'),
  escapeTheRuins: cardCode('04059'),
  entryway: cardCode('04060'),
  relicOfAges: cardCode('04061'),
  harbingerOfValusia: cardCode('04062'),
  ancientHall: cardCode('04063'),
  grandChamber: cardCode('04064'),
  burialPit: cardCode('04065'),
  undergroundRuins: cardCode('04066'),
  secretPassage: cardCode('04067'),
  chamberOfTime: cardCode('04068'),
  cryptChill: cardCode('01167'),
} as const;

/**
 * The Doom of Eztli's resolutions the game reads: R1 the investigators escaped with the Relic of
 * Ages, R2 Alejandro recovered it after everyone was defeated, R3 they escaped without it. R4 and
 * R5 follow R3's decision, by hand for now.
 */
export const DOOM_OF_EZTLI_RESOLUTIONS = {
  relicRecovered: resolutionId('R1'),
  alejandroRecovered: resolutionId('R2'),
  escapedWithoutTheRelic: resolutionId('R3'),
} as const;

/**
 * The temple ruins the investigators explore, entered through the Entryway. Here, not with the
 * setup, for Return to The Doom of Eztli's Sealed Passage, which puts a location onto it: its cards
 * can't import the scenario, whose resolutions read those cards.
 */
export const TEMPLE_RUINS = mapId('temple-ruins');

/** Id of the choice Burial Pit asks the investigator who put it into play. */
export const BURIAL_PIT_DECISION = decisionId('theDoomOfEztli.burialPit');

const burialPitKey = 'scenario.theDoomOfEztli.burialPit';

/** Id of the choice Secret Passage asks the investigator who entered it. */
export const SECRET_PASSAGE_DECISION = decisionId('theDoomOfEztli.secretPassage');

const secretPassageKey = 'scenario.theDoomOfEztli.secretPassage';

/** Id of the question the Entryway's action asks its taker: torches or not. */
export const ENTRYWAY_DECISION = decisionId('theDoomOfEztli.entryway');

const entrywayKey = 'scenario.theDoomOfEztli.entryway';

/** The Entryway's "[action]: Check your supplies. If you have torches, …" (`discardFromTheTopTwoWith`). */
const checkForTorches = discardFromTheTopTwoWith('torches', ENTRYWAY_DECISION, entrywayKey);

/**
 * "Forced – After Chamber of Time enters play: Attach the set-aside Relic of Ages asset to Chamber
 * of Time. Place 1 doom on Chamber of Time.", printed alike on Return to The Doom of Eztli's
 * Chamber of Time. The set-aside Relic of Ages is this scenario's, or in Turn Back Time The
 * Depths of Yoth's (Repossess the Past); only one is ever set aside, so it is found by name. (By
 * name rather than by The Depths of Yoth's code, as The Depths of Yoth's cards take the Harbinger
 * of Valusia from this scenario's.)
 */
export const chamberOfTimeEntersPlay: Ability = whenEntersPlay(
  move(eachInZone(setAside, { name: 'Relic of Ages', typeCode: 'asset' }), attachedTo(self())),
  placeDoomOnSelf(1),
);

/** Id of the question Ancient Hall asks at the end of the round: flip a clue, or pay to cancel. */
export const ANCIENT_HALL_DECISION = decisionId('theDoomOfEztli.ancientHall');

const ancientHallKey = 'scenario.theDoomOfEztli.ancientHall';

/** The investigators at Ancient Hall who can pay the 3 resources that cancel its flip. */
const ancientHallPayers = eachInvestigator({
  at: self(),
  holding: { token: 'resource', min: 3 },
});

/**
 * "The location with the most doom" of agenda 1's reverse side, the lead investigator picking
 * among equally many (Rules Reference, "Choices"). Unlike `locationWithMost`, it doesn't ask
 * whether a card may attach there: the Harbinger spawns, it doesn't attach.
 */
const locationWithMostDoom: RelativeCard = {
  ref: 'pick',
  among: eachInPlay({ typeCode: 'location' }),
  best: { measure: { kind: 'tokens', token: 'doom' }, extreme: 'most' },
  chooser: 'lead',
};

/**
 * Agenda 1's reverse side: "Spawn the set-aside Harbinger of Valusia at the location with the most
 * doom." Found by name, as Return to The Doom of Eztli and Return to Turn Back Time set aside their
 * new Harbinger instead and play this agenda.
 */
const harbingerSpawns: Ability = whenAdvanced(
  spawnEnemyAt(
    eachInZone(setAside, { name: 'Harbinger of Valusia', typeCode: 'enemy' }),
    locationWithMostDoom,
  ),
);

const sets = DOOM_OF_EZTLI_SETS;
const codes = DOOM_OF_EZTLI_CODES;
const build = setBuilders(sets.eztli);
const ancientRuins = ['Ancient', 'Ruins'];

/** Id of the question act 1's reverse side asks the lead investigator: chalk or not. */
export const INTO_THE_RUINS_DECISION = decisionId('theDoomOfEztli.intoTheRuins');

const intoTheRuinsKey = 'scenario.theDoomOfEztli.intoTheRuins';

/**
 * Act 1's reverse side: "Check your supplies. If any investigator has chalk, remove this act from
 * the game. Otherwise, place this act in the victory display. It gains Vengeance 1." The campaign
 * log says who carries chalk; where the game can't tell (`mayHave`), the lead investigator answers
 * for the group, as the act names nobody. The act's printed Vengeance 1 counts only in the victory
 * display.
 */
const checkForChalk: Ability = whenAdvanced(
  leadDecides(INTO_THE_RUINS_DECISION, `${intoTheRuinsKey}.prompt`, [
    {
      id: 'chalk',
      label: `${intoTheRuinsKey}.chalk`,
      when: mayHave(FORGOTTEN_AGE_SUPPLIES.chalk, {}),
      effects: [move(self(), outOfGame)],
    },
    {
      id: 'none',
      label: `${intoTheRuinsKey}.none`,
      when: mayLack(FORGOTTEN_AGE_SUPPLIES.chalk, {}),
      effects: [move(self(), victoryDisplay)],
    },
  ]),
);

/**
 * Act 2's reverse side: "Choose an investigator in the Chamber of Time to take control of the
 * Relic of Ages." The act names nobody to choose, so the lead investigator decides for the group
 * (Rules Reference, "Choices"). The relic waits attached to the chamber since it entered play.
 */
function relicKeeper(chamberOfTime: CardCode): RelativeInvestigator {
  return {
    ref: 'pick',
    among: eachInvestigator({ at: onlyCopy(chamberOfTime) }),
    chooser: 'lead',
  };
}

/**
 * Acts 1 and 2, whose rules name the Chamber of Time: act 1's reverse side shuffles the set-aside
 * chamber into the exploration deck, and act 2's clues are spent there. Return to The Doom of
 * Eztli plays the same acts with its new Chamber of Time and Entryway. Act 2's reverse side hands the
 * relic over and lays the locations out in a line from the chamber to the entryway, by their doom.
 */
export function templeActs({
  chamberOfTime,
  entryway,
}: {
  chamberOfTime: CardCode;
  entryway: CardCode;
}): CardStats[] {
  return [
    build.act({
      code: codes.intoTheRuins,
      name: 'Into the Ruins',
      stage: 1,
      cluesPerInvestigator: 3,
      vengeance: 1,
      actions: [exploreAction()],
      abilities: [
        whenAdvanced(move(setAsideCopy(chamberOfTime), scenarioDeck(explorationDeck), 'shuffled')),
        checkForChalk,
      ],
    }),
    build.act({
      code: codes.magicAndScience,
      name: 'Magic and Science',
      stage: 2,
      cluesPerInvestigator: 2,
      spentAt: chamberOfTime,
      actions: [exploreAction()],
      abilities: [
        whenAdvanced(
          move(onlyCopy(codes.relicOfAges), playAreaOf(relicKeeper(chamberOfTime))),
          layLocationsInLine({
            left: onlyCopy(chamberOfTime),
            right: onlyCopy(entryway),
            fewestFirst: 'doom',
          }),
        ),
      ],
    }),
  ];
}

/** Id of the question act 3's back asks when the app can't tell who left with the relic. */
export const RELIC_HOLDER_DECISION = decisionId('theDoomOfEztli.relicHolder');

const relicHolderKey = 'scenario.theDoomOfEztli.relicHolder';

/**
 * The Relic of Ages left the game: it is removed with whoever controlled it as they leave (Rules
 * Reference, "Investigator Elimination"), as act 2's back gave it to an investigator.
 */
const relicLeftTheGame = thereAre(eachInZone(outOfGame, { code: codes.relicOfAges }), { min: 1 });
const someoneDefeated = left('defeated');

/**
 * Act 3, "Objective – If each undefeated investigator has resigned, advance.", and its back: "If
 * an investigator resigned with the Relic of Ages under his or her control: (→R1). Otherwise:
 * (→R3)." The objective keeps the game going as the last investigator leaves, so the back, not
 * "no resolution", names the resolution. With nobody defeated, the relic out of the game left with someone who
 * resigned. Once anyone was defeated, the app can't tell whether its holder resigned or was
 * defeated, so the lead says which.
 */
const escapeTheRuinsAbilities: Ability[] = [
  whenEachUndefeatedInvestigatorResigned(advanceAct()),
  {
    ...whenAdvanced(endScenario(DOOM_OF_EZTLI_RESOLUTIONS.relicRecovered)),
    condition: { kind: 'allOf', conditions: [relicLeftTheGame, not(someoneDefeated)] },
  },
  {
    ...whenAdvanced(endScenario(DOOM_OF_EZTLI_RESOLUTIONS.escapedWithoutTheRelic)),
    condition: not(relicLeftTheGame),
  },
  {
    ...whenAdvanced(
      leadDecides(RELIC_HOLDER_DECISION, `${relicHolderKey}.prompt`, [
        {
          id: 'resigned',
          label: `${relicHolderKey}.resigned`,
          effects: [endScenario(DOOM_OF_EZTLI_RESOLUTIONS.relicRecovered)],
        },
        {
          id: 'defeated',
          label: `${relicHolderKey}.defeated`,
          effects: [endScenario(DOOM_OF_EZTLI_RESOLUTIONS.escapedWithoutTheRelic)],
        },
      ]),
    ),
    condition: { kind: 'allOf', conditions: [relicLeftTheGame, someoneDefeated] },
  },
];

/**
 * The scenario's own cards as printed, entered by hand from ArkhamDB, the connection symbols read
 * from the card pictures. Rules are printed values, keywords, the acts' Explore action, the
 * Entryway's Resign and torches check, agenda 1 keeping the doom on locations as it advances and
 * spawning the Harbinger at the location with the most doom, agenda 2 defeating everyone who
 * hasn't resigned as it advances, the acts' clue spends (act 2's only at the Chamber of Time), act
 * 1's reverse side, which shuffles the set-aside Chamber of Time into the exploration deck and asks
 * about chalk (its Vengeance 1 counts once it is in the victory display), act 2's reverse side
 * giving the Relic of Ages to an investigator in the Chamber of Time and laying the locations out
 * in a line by their doom (from then on act 3 connects each location only to its neighbours in the
 * line), act 3's +1 evade for each
 * Serpent enemy while 3 or more vengeance points are in the victory display, act 3's objective and
 * its back's resolution as the last investigator leaves, the Harbinger retaliating while
 * exhausted, and its resource after each successful attack or evasion, with its vanishing (set
 * aside with its damage) at 2 per investigator. By hand, from the cards' details: the locations' forced abilities but those of
 * Burial Pit, Ancient Hall, Grand Chamber, Secret Passage, Chamber of Time and Underground Ruins
 * (whose vengeance also counts while an enemy is there).
 */
const doomOfEztliOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.somethingStirs,
    name: 'Something Stirs…',
    stage: 1,
    doom: { fixed: 6, perInvestigator: 1 },
    onAdvance: { keepsDoomOn: ['location'] },
    abilities: [harbingerSpawns],
  }),
  build.agenda({
    code: codes.theTempleWarden,
    name: 'The Temple Warden',
    stage: 2,
    doom: { fixed: 12, perInvestigator: 1 },
    // "Each investigator who has not resigned is defeated", so the game ends without a resolution.
    abilities: [whenAdvanced(defeatEachInvestigator())],
  }),
  ...templeActs(codes),
  {
    ...build.act({ code: codes.escapeTheRuins, name: 'Escape the Ruins', stage: 3 }),
    abilities: escapeTheRuinsAbilities,
    // Act 2's back: "Until the end of the scenario, ignore all location connections. Instead, each
    // location is connected to each location to its left and right." Act 3 stays in play until
    // the scenario ends, so it carries that lasting effect; act 2's back lays the line out in one
    // row of the map, so its row is the line.
    connections: { link: 'sameRow', replacesPrinted: true },
    // "While there are 3 or more vengeance points in the victory display, each [[Serpent]] enemy
    // gets +1 evade", counted from the victory display now, Underground Ruins with an enemy there
    // included.
    modifiers: [
      {
        value: 'evade',
        of: 'eachEnemy',
        by: 1,
        matching: { trait: trait('Serpent') },
        while: threeVengeancePoints,
      },
    ],
  },
  build.location({
    code: codes.entryway,
    name: 'Entryway',
    traits: ancientRuins,
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'circle',
    connectsTo: ['square', 'star'],
    actions: [resignAction(), checkForTorches],
  }),
  {
    code: codes.relicOfAges,
    name: 'Relic of Ages',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Item'), trait('Relic')],
    encounterCode: sets.eztli,
    quantity: 1,
    ...picturesOf(codes.relicOfAges, 'front'),
  },
  build.enemy({
    code: codes.harbingerOfValusia,
    name: 'Harbinger of Valusia',
    traits: ['Humanoid', 'Monster', 'Serpent', 'Elite'],
    unique: true,
    fight: 3,
    evade: 3,
    health: perInvestigator(10),
    damage: 2,
    horror: 2,
    vengeance: 5,
    keywords: [{ name: 'alert' }, { name: 'hunter' }, { name: 'retaliate' }],
    retaliatesWhileExhausted: true,
    abilities: [
      // At ST.6, before the attack's damage (RR "Skill Test Results and Advanced Timing"), so a
      // vanishing attack deals none and a lethal one can still make it vanish.
      afterTest('fight', 'pass', placeResourcesOnSelf(1)),
      afterEvadingSuccessfully(placeResourcesOnSelf(1)),
      whenTokensOnSelf('resource', perInvestigator(2), setAsideKeeping(self(), ['damage'])),
    ],
  }),
  build.location({
    code: codes.ancientHall,
    name: 'Ancient Hall',
    singleSided: true,
    traits: ancientRuins,
    shroud: 3,
    cluesPerInvestigator: 2,
    symbol: 'square',
    connectsTo: ['circle', 'star', 'diamond'],
    // "Any investigator at Ancient Hall may spend 3 resources to cancel this effect": who pays is
    // the group's choice, and the lead decides for it (Rules Reference, "Choices").
    abilities: [
      ifValue(
        tokensOn(self(), 'clue'),
        { min: 1 },
        atEndOfRound(
          leadDecides(ANCIENT_HALL_DECISION, `${ancientHallKey}.prompt`, [
            { id: 'flip', label: `${ancientHallKey}.flip`, effects: [flipCluesToDoom(self(), 1)] },
            {
              id: 'cancel',
              label: `${ancientHallKey}.cancel`,
              when: thereAre(ancientHallPayers, { min: 1 }),
              effects: [
                loseResources(3, { ref: 'pick', among: ancientHallPayers, chooser: 'lead' }),
              ],
            },
          ]),
        ),
      ),
    ],
  }),
  build.location({
    code: codes.grandChamber,
    name: 'Grand Chamber',
    singleSided: true,
    traits: ancientRuins,
    shroud: 2,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'star',
    connectsTo: ['circle', 'square', 'triangle'],
    abilities: [...whenInvestigatedWithoutSucceedingBy(2, flipCluesToDoom(self(), 1))],
  }),
  build.location({
    code: codes.burialPit,
    name: 'Burial Pit',
    singleSided: true,
    traits: ancientRuins,
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'triangle',
    connectsTo: ['star', 'diamond', 'double_slash'],
    // Only exploring puts it into play, so entering play is "put into play by exploring".
    abilities: [
      whenEntersPlay(
        youMustEither(BURIAL_PIT_DECISION, `${burialPitKey}.prompt`, [
          { id: 'draw', label: `${burialPitKey}.draw`, effects: [drawTopEncounterCards(2)] },
          {
            id: 'mixed',
            label: `${burialPitKey}.mixed`,
            effects: [drawTopEncounterCards(1), placeDoomOnSelf(1)],
          },
          { id: 'doom', label: `${burialPitKey}.doom`, effects: [placeDoomOnSelf(2)] },
        ]),
      ),
    ],
  }),
  build.location({
    code: codes.undergroundRuins,
    name: 'Underground Ruins',
    singleSided: true,
    traits: ancientRuins,
    shroud: 2,
    cluesPerInvestigator: 1,
    vengeance: 1,
    vengeanceInDisplayWhile: 'enemyHere',
    symbol: 'diamond',
    connectsTo: ['square', 'triangle', 'double_slash'],
    abilities: [afterAnEnemyHereLeavesPlay(placeDoomOnSelf(1))],
  }),
  build.location({
    code: codes.secretPassage,
    name: 'Secret Passage',
    singleSided: true,
    traits: ancientRuins,
    shroud: 5,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'double_slash',
    connectsTo: ['diamond', 'triangle', 'hourglass'],
    // "Check your supplies. If you or an investigator at Secret Passage has a rope, ignore this
    // effect": with a rope by the campaign log nothing is asked; the rope is an answer only where
    // the game can't tell.
    abilities: [
      afterEntering(
        youMustEither(SECRET_PASSAGE_DECISION, `${secretPassageKey}.prompt`, [
          {
            id: 'wounds',
            label: `${secretPassageKey}.wounds`,
            when: mayLack(FORGOTTEN_AGE_SUPPLIES.rope, { at: self() }),
            effects: [takeDamageAndHorror({ damage: 1, horror: 1 })],
          },
          {
            id: 'doom',
            label: `${secretPassageKey}.doom`,
            when: mayLack(FORGOTTEN_AGE_SUPPLIES.rope, { at: self() }),
            effects: [placeDoomOnSelf(1)],
          },
          {
            id: 'rope',
            label: `${secretPassageKey}.rope`,
            when: mayHave(FORGOTTEN_AGE_SUPPLIES.rope, { at: self() }),
            effects: [],
          },
        ]),
      ),
    ],
  }),
  build.location({
    code: codes.chamberOfTime,
    name: 'Chamber of Time',
    singleSided: true,
    traits: ['Forgotten', 'Ruins'],
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 2,
    vengeance: 2,
    symbol: 'hourglass',
    connectsTo: ['double_slash'],
    abilities: [chamberOfTimeEntersPlay],
  }),
];

/** Every card the scenario plays with: its own, the shared Forgotten Age sets and Chilling Cold. */
export const doomOfEztliCardDefs: readonly CardStats[] = [
  ...doomOfEztliOwnCardDefs,
  ...forgottenAgeEncounterCardDefs,
  // Chilling Cold is the Core Set's set, as The Gathering plays it.
  ...theGatheringCardDefs.filter((card) => card.encounterCode === sets.chillingCold),
];

/** Card data for The Doom of Eztli; put it in the `EngineContext` to play it. */
export const doomOfEztliCards: CardDb = cardDbFrom(doomOfEztliCardDefs);
