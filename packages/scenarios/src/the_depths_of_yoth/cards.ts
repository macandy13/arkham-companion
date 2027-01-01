import {
  advanceAct,
  afterEntering,
  anyLocation,
  atEndOfRound,
  cardCode,
  cardDbFrom,
  changeCounter,
  counterName,
  counterOf,
  decisionId,
  eachEnemy,
  eachInPlay,
  eachInvestigator,
  encounterDeck,
  encounterDiscard,
  explorationDeck,
  defeatEachInvestigator,
  GRID_CELLS_PER_CARD,
  loseClues,
  mapId,
  moveTo,
  putLocationIntoPlay,
  revealLocation,
  shuffleEncounterDeck,
  shuffleScenarioDeck,
  type GridCell,
  onlyCopy,
  randomCard,
  removeDoomFrom,
  scenarioDeck,
  type Ability,
  type AbilityEffect,
  type RelativeCard,
  afterNthTokenPlaced,
  afterTokensPlaced,
  thereAre,
  eachInZone,
  encounterSetCode,
  endScenario,
  enemyWithHighest,
  exploreAction,
  fixed,
  enemyAttacks,
  enemyValueOf,
  gainSurge,
  ifThereAre,
  forEachCard,
  flipBackOver,
  leadDecides,
  objective,
  move,
  not,
  onChosen,
  perInvestigator,
  placeCluesOn,
  playingInCampaignMode,
  pursuit,
  plusDifficultyPer,
  rememberedOf,
  rememberThat,
  crossOffSupply,
  cluesHere,
  discoverClues,
  resolutionId,
  discardSelf,
  limited,
  nextToDeck,
  self,
  setAside,
  setAsideCopy,
  skillTest,
  sufferTrauma,
  anyInvestigator,
  youCarry,
  spawnEnemyAt,
  spawnEnemyEngagedWith,
  takeDamage,
  takeHorror,
  threatAreaOf,
  thatCard,
  timesValueOf,
  tokensOn,
  trait,
  vengeancePoints,
  whenAdvanced,
  whenEntersPlay,
  whenRevealed,
  youMustEither,
  yourLocation,
  you,
  type AbilityCondition,
  type CardAction,
  type CardDb,
  type CardStats,
  whenExploringFromHere,
  ifCondition,
  placeDoomOnSelf,
} from '@arkham/engine';
import { picturesOf, setBuilders, spawn } from '../card_builders';
import {
  FORGOTTEN_AGE_CODES,
  forgottenAgeEncounterCardDefs,
} from '../the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import { mayHave, mayLack } from '../the_forgotten_age/supply_checks';
import { DOOM_OF_EZTLI_CODES, doomOfEztliCardDefs } from '../the_doom_of_eztli/cards';

/** ArkhamDB encounter set code of The Depths of Yoth, The Forgotten Age's seventh scenario. */
export const DEPTHS_OF_YOTH_SET = encounterSetCode('the_depths_of_yoth');

/**
 * Perils of Yoth, the treachery Return to The Depths of Yoth adds to the exploration deck. It is
 * named here, where no copy of it exists, because the Return to scenario card's rule belongs to
 * act 1b's reset: "After a new exploration deck is created during act 1b: Search the encounter
 * deck, discard pile, and all out-of-play areas for Perils of Yoth and shuffle it into the
 * exploration deck" (`resetTheLevel`).
 */
export const PERILS_OF_YOTH = cardCode('53060');

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const DEPTHS_OF_YOTH_CODES = {
  reference: cardCode('04277'),
  theDescentBegins: cardCode('04278'),
  horrificDescent: cardCode('04279'),
  endlessCaverns: cardCode('04280'),
  cityOfBlood: cardCode('04281'),
  furyThatShakesTheEarth: cardCode('04282'),
  theRedDepths: cardCode('04283'),
  vengeance: cardCode('04284'),
  journeyToTheNexus: cardCode('04285'),
  stepsOfYoth: cardCode('04286'),
  cityOfTheSerpents: cardCode('04287'),
  hallOfHeresy: cardCode('04288'),
  crumblingPrecipice: cardCode('04289'),
  cavernsOfYoth: cardCode('04290'),
  forkedPath: cardCode('04291'),
  bridgeOverNKai: cardCode('04292'),
  brokenPassage: cardCode('04293'),
  abandonedSite: cardCode('04294'),
  brightCanyon: cardCode('04295'),
  yig: cardCode('04296'),
  pitWarden: cardCode('04297'),
  eaterOfTheDepths: cardCode('04298'),
  childrenOfValusia: cardCode('04299'),
  lightlessShadow: cardCode('04300'),
  bathophobia: cardCode('04301'),
  serpentsIre: cardCode('04302'),
  relicOfAgesRepossessThePast: cardCode('04303'),
} as const;

/**
 * The Depths of Yoth's resolutions: R1 the investigators fall into the depths (agenda 7, or each
 * investigator defeated earlier), R2 the nexus is near (act 1 at depth 5 or more, Campaign Mode
 * only).
 */
export const DEPTHS_OF_YOTH_RESOLUTIONS = {
  fellIntoTheDepths: resolutionId('R1'),
  theNexusIsNear: resolutionId('R2'),
} as const;

/** Yoth's caverns, where each level's locations come into play. */
export const YOTH = mapId('yoth');

/** The middle of the map, where each level's first location lies, the explored ones around it. */
export const LEVEL_START: GridCell = {
  column: 2 * GRID_CELLS_PER_CARD,
  row: 2 * GRID_CELLS_PER_CARD,
};

/** "Current Depth" on the scenario reference card: the resources under it are the depth level. */
export const CURRENT_DEPTH = counterName('Current Depth');

const codes = DEPTHS_OF_YOTH_CODES;
const build = setBuilders(DEPTHS_OF_YOTH_SET);
const yothCave = ['Ancient', 'Cave', 'Yoth'];

/**
 * Bright Canyon's "[action]: Check your supplies. If you have binoculars, discover 2 clues on Bright
 * Canyon. (Group limit once each depth level.)" Every location is set aside as the group goes one
 * level deeper (`resetTheLevel`), which starts the limit of a location anew.
 */
const lookAcrossTheCanyon: CardAction = {
  limit: { per: 'game', group: true },
  condition: {
    kind: 'allOf',
    conditions: [cluesHere(), mayHave(FORGOTTEN_AGE_SUPPLIES.binoculars, 'you')],
  },
  effects: [discoverClues(2)],
};

/** "[action] If there are no clues on your location: Explore." */
const exploreWithoutCluesHere: CardAction = {
  ...exploreAction(),
  condition: { kind: 'valueOf', value: tokensOn(yourLocation(), 'clue'), max: 0 },
};

/** "If the current depth level is 5+ and you are playing in Campaign Mode", read after the +1. */
const atTheNexus: AbilityCondition = {
  kind: 'allOf',
  conditions: [
    { kind: 'valueOf', value: counterOf(CURRENT_DEPTH), min: 5 },
    playingInCampaignMode(),
  ],
};

/** The place on the map each depth level starts from: the setup's and act 1b's (`resetTheLevel`). */
const levelStart = { mapId: YOTH, cell: LEVEL_START };

/**
 * "The location where the investigators began at this depth level": the one lying on the level's
 * starting place (`levelStart`), found without asking.
 */
const whereThisLevelBegan = anyLocation({ onCell: levelStart });

/** The location on the level's starting place, none once the players moved it away by hand. */
const startingLocation = eachInPlay({ typeCode: 'location', onCell: levelStart });

/** Serpent's Ire's "[[Serpent]] enemies in pursuit". */
const serpentsInPursuit = eachInZone(pursuit, { typeCode: 'enemy', trait: trait('Serpent') });

/**
 * "Find the enemy that is in pursuit with the highest evade value, and spawn it at the location
 * where the investigators began at this depth level" (`at`): the lead investigator picks between
 * equal evade values. Nothing spawns while the pursuit area holds no enemy.
 */
const spawnFromPursuit = (at: RelativeCard): AbilityEffect =>
  onChosen(
    enemyWithHighest('evade', eachInZone(pursuit, { typeCode: 'enemy' })),
    spawnEnemyAt(thatCard(), at),
  );

/** Agenda 4's reverse side: "If the Harbinger of Valusia is set aside, move it to the pursuit area." */
const harbingerJoinsThePursuit = move(
  eachInZone(setAside, { name: 'Harbinger of Valusia', typeCode: 'enemy' }),
  pursuit,
);

/** Agenda 5's reverse side: "If Yig is set aside: … Spawn Yig at the location where the investigators began at this depth level." */
const yigRises = (at: RelativeCard): AbilityEffect => spawnEnemyAt(setAsideCopy(codes.yig), at);

/**
 * An agenda's `ability` whose effects spawn at the location where the investigators began at
 * this depth level (`at`). Should the players have moved that location off its place by hand,
 * the game no longer knows it, and the lead investigator picks the location instead of nothing
 * spawning, once for each spawn (agenda 5's two: the same location is theirs to pick twice). A
 * map the players rearranged further, with another location on the starting place, is theirs
 * to correct by hand: the game goes by the place.
 */
const spawningWhereThisLevelBegan = (ability: (at: RelativeCard) => Ability): Ability[] => [
  ifCondition(thereAre(startingLocation, { min: 1 }), ability(whereThisLevelBegan)),
  ifCondition(thereAre(startingLocation, { max: 0 }), ability(anyLocation())),
];

/** An agenda's reverse side whose `effects` spawn where the level began (`spawningWhereThisLevelBegan`). */
const whenAdvancedSpawning = (effects: (at: RelativeCard) => AbilityEffect[]): Ability[] =>
  spawningWhereThisLevelBegan((at) => whenAdvanced(...effects(at)));

/** Agenda 2's question whether an investigator with a canteen collects the strange liquid. */
export const STRANGE_LIQUID_DECISION = decisionId('theDepthsOfYoth.strangeLiquid');

/**
 * Agenda 2b's "Check your supplies. If an investigator has a canteen, that investigator must
 * decide: This could be useful. Remember that you have 'collected a strange liquid.' / I'm not
 * going anywhere near that. You suffer no ill effects." With several canteens the group picks who
 * decides, so nobody who wants the liquid is passed over. Collecting it puts the fact on the table
 * as a reminder (`rememberThat`), which Return to's resolutions ask about.
 */
const theStrangeLiquid = onChosen(
  {
    ref: 'pick',
    among: eachInvestigator({ carrying: FORGOTTEN_AGE_SUPPLIES.canteen }),
    chooser: 'lead',
  },
  youMustEither(STRANGE_LIQUID_DECISION, 'scenario.theDepthsOfYoth.strangeLiquid.prompt', [
    {
      id: 'collect',
      label: 'scenario.theDepthsOfYoth.strangeLiquid.collect',
      effects: [rememberThat('scenario.theDepthsOfYoth.strangeLiquid.remembered')],
    },
    { id: 'leave', label: 'scenario.theDepthsOfYoth.strangeLiquid.leave', effects: [] },
  ]),
);

/** The combat or agility test of agenda 3's scout without rope. */
export const SCOUT_CLIMB_DECISION = decisionId('theDepthsOfYoth.scoutClimb');

/**
 * Agenda 3b's "The lead investigator chooses one investigator to be the group's scout. That
 * investigator checks his or her supplies. … If the scout does not have rope, he or she must test
 * [combat] or [agility] (5). If the performing investigator fails, he or she makes it to the top but
 * suffers 1 physical trauma". A standalone game has no supplies here (`standaloneWithoutSupplies`),
 * so its scout always climbs, and no log for the trauma.
 */
const theScoutClimbs = onChosen(
  anyInvestigator(),
  youMustEither(
    SCOUT_CLIMB_DECISION,
    'decision.chooseSkill',
    (['combat', 'agility'] as const).map((skill) => ({
      id: skill,
      label: `skill.${skill}`,
      when: not(youCarry(FORGOTTEN_AGE_SUPPLIES.rope)),
      effects: [skillTest(skill, 5, { onFail: [sufferTrauma('physical')] })],
    })),
  ),
);

/**
 * Agenda 6's "Forced - After any amount of doom is placed on this agenda: Find the enemy that is
 * in pursuit with the highest evade value, and spawn it at the location where the investigators
 * began at this depth level", which its reverse side hands on: "Until the end of the scenario,
 * the current agenda gains" the same. The current agenda is then agenda 7 for the rest of the
 * game, so agenda 7 prints it here too; doom put on by hand opens nothing (`tokensPlaced`).
 */
const afterDoomSpawning = spawningWhereThisLevelBegan((at) =>
  afterTokensPlaced('doom', spawnFromPursuit(at)),
);

/**
 * Agenda 5's "Forced - After the third doom is placed on this agenda: Find the enemy …": by the
 * placement that puts the third doom on it, not by a later one, whether or not an enemy was in
 * pursuit then.
 */
const afterThirdDoomSpawning = spawningWhereThisLevelBegan((at) =>
  afterNthTokenPlaced('doom', 3, spawnFromPursuit(at)),
);

/**
 * Act 1's objective, "At the end of the round, if investigators at Steps of Yoth possess the
 * requisite number of clues, they may advance": 3 per investigator, held, not spent (Rules
 * Reference, "Act Deck": an objective overrides spending), so Steps of Yoth's rope reads the same
 * clues as act 1b adds to the depth; 1b's reset of the level takes them afterwards
 * (`resetTheLevel`).
 */
const journeyOnward = objective(
  atEndOfRound(
    leadDecides(
      decisionId('journeyToTheNexus'),
      'scenario.theDepthsOfYoth.journeyToTheNexus.prompt',
      [
        {
          id: 'advance',
          label: 'scenario.theDepthsOfYoth.journeyToTheNexus.advance',
          when: {
            kind: 'valueOf',
            value: { kind: 'groupClues', location: codes.stepsOfYoth },
            min: perInvestigator(3),
          },
          effects: [advanceAct()],
        },
        { id: 'stay', label: 'scenario.theDepthsOfYoth.journeyToTheNexus.stay', effects: [] },
      ],
    ),
  ),
);

/** What the table remembers once Steps of Yoth's rope was used (`ropeAtTheSteps`). */
const ROPE_CROSSED_OFF = 'scenario.theDepthsOfYoth.ropeAtTheSteps.crossedOff';

/** The investigators at Steps of Yoth who have rope by the campaign log. */
const ropeCarriersAtTheSteps = eachInvestigator({
  at: onlyCopy(codes.stepsOfYoth),
  carrying: FORGOTTEN_AGE_SUPPLIES.rope,
});

/**
 * Steps of Yoth's reaction, "When adding to the current depth level, if investigators at Steps of
 * Yoth possess 5 [per_investigator] clues as a group, an investigator at Steps of Yoth crosses rope
 * off from his or her supplies: Add 1 additional resource to the current depth level. (Max once
 * per game.)", offered to the lead while the clues are there and the campaign log lists rope for
 * someone there. The lead picks who crosses it off when several there have rope (our reading). Being
 * "when" adding, it comes before act 1b reads the depth. The table remembers that it was used
 * (`rememberThat`), as a second rope could pay for it again.
 */
const ropeAtTheSteps = leadDecides(
  decisionId('ropeAtTheSteps'),
  'scenario.theDepthsOfYoth.ropeAtTheSteps.prompt',
  [
    {
      id: 'crossOffRope',
      label: 'scenario.theDepthsOfYoth.ropeAtTheSteps.crossOffRope',
      when: {
        kind: 'allOf',
        conditions: [
          {
            kind: 'valueOf',
            value: { kind: 'groupClues', location: codes.stepsOfYoth },
            min: perInvestigator(5),
          },
          thereAre(ropeCarriersAtTheSteps, { min: 1 }),
          { kind: 'valueOf', value: rememberedOf(ROPE_CROSSED_OFF), max: 0 },
        ],
      },
      effects: [
        crossOffSupply(FORGOTTEN_AGE_SUPPLIES.rope, {
          ref: 'pick',
          among: ropeCarriersAtTheSteps,
          chooser: 'lead',
        }),
        rememberThat(ROPE_CROSSED_OFF),
        changeCounter(CURRENT_DEPTH, 1),
      ],
    },
    { id: 'noRope', label: 'scenario.theDepthsOfYoth.ropeAtTheSteps.noRope', effects: [] },
  ],
);

/** The nine locations other than Steps of Yoth: only they are Caves. */
const cave = { trait: trait('Cave') } as const;

/** "A random set-aside location other than Steps of Yoth": Steps of Yoth is no Cave. */
const randomSetAsideCave = () => randomCard(eachInZone(setAside, cave));

/** Return to's Perils of Yoth, wherever a copy lies (`PERILS_OF_YOTH`). */
const perilsOfYoth = { code: PERILS_OF_YOTH };

/**
 * The rest of act 1b, once the depth is added: "Each investigator who is not at Steps of Yoth is
 * left behind and is defeated. Each surviving investigator loses each of his or her clues. Move
 * each enemy in play to the pursuit area. Remove all doom from locations in play. Set each location
 * in play and in the exploration deck aside, out of play. Investigators are not defeated during
 * this process. Draw a random set-aside location other than Steps of Yoth, put it into play, and
 * place each surviving investigator at that location. Create a new exploration deck consisting of
 * Steps of Yoth and 4 other random set-aside locations. Shuffle the exploration deck. Flip this
 * act back over."
 *
 * The survivors stand at Steps of Yoth, so it stays in play until they are at the new start (an
 * investigator is never at no location), which also keeps it out of the random draw; the Caves
 * leave first, which frees the middle of the map for the new start. A location set aside loses
 * its tokens and attachments and is unrevealed again (`MoveCard`), so the new start is revealed
 * for its clues. A location found by exploring that the players haven't placed yet waits set aside
 * already; moving it there again makes it no longer its explorer's (`CardInstance.exploredBy`), who
 * would else move to it as it comes back. Everything from the draw on waits its turn inside
 * `onChosen`: each random location is drawn from what the one before left set aside. Only locations
 * leave the old exploration deck, as printed, so Return to's Perils of Yoth stays in it, or is
 * fetched from the encounter deck, its discard pile or set aside before the shuffle
 * (`PERILS_OF_YOTH`). The encounter deck is shuffled when it held the card ("Shuffle the encounter
 * deck if it was searched"): a card lying set aside or in the discard pile is found without going
 * through the deck, and the base scenario, which has no such card, searches nothing.
 */
const resetTheLevel: AbilityEffect[] = [
  defeatEachInvestigator({ notAt: onlyCopy(codes.stepsOfYoth) }),
  loseClues('all', eachInvestigator()),
  move(eachEnemy(), pursuit),
  removeDoomFrom(eachInPlay({ typeCode: 'location' }), 'all'),
  move(eachInPlay(cave), setAside),
  move(eachInZone(setAside, cave), setAside),
  move(eachInZone(scenarioDeck(explorationDeck), { typeCode: 'location' }), setAside),
  onChosen(
    randomSetAsideCave(),
    ...putLocationIntoPlay(thatCard(), YOTH, { at: LEVEL_START }),
    revealLocation(thatCard()),
    moveTo(thatCard(), eachInvestigator()),
    move(onlyCopy(codes.stepsOfYoth), scenarioDeck(explorationDeck)),
    move(randomSetAsideCave(), scenarioDeck(explorationDeck)),
    move(randomSetAsideCave(), scenarioDeck(explorationDeck)),
    move(randomSetAsideCave(), scenarioDeck(explorationDeck)),
    move(randomSetAsideCave(), scenarioDeck(explorationDeck)),
    forEachCard(eachInZone(encounterDeck, perilsOfYoth), shuffleEncounterDeck()),
    ...[encounterDeck, encounterDiscard, setAside].map((zone) =>
      move(eachInZone(zone, perilsOfYoth), scenarioDeck(explorationDeck)),
    ),
    shuffleScenarioDeck(explorationDeck),
    flipBackOver(),
  ),
];

/**
 * Act 1b, One Level Deeper: 1 more on the current depth level (and Steps of Yoth's rope, when
 * the players use it), then R2 at depth 5 or more in
 * Campaign Mode, otherwise the level is reset for the next one (`resetTheLevel`) and the act flips
 * back over.
 */
const oneLevelDeeper = whenAdvanced(
  changeCounter(CURRENT_DEPTH, 1),
  ropeAtTheSteps,
  leadDecides(decisionId('oneLevelDeeper'), 'scenario.theDepthsOfYoth.oneLevelDeeper.prompt', [
    {
      id: 'nexus',
      label: 'scenario.theDepthsOfYoth.oneLevelDeeper.nexus',
      when: atTheNexus,
      effects: [endScenario(DEPTHS_OF_YOTH_RESOLUTIONS.theNexusIsNear)],
    },
    {
      id: 'deeper',
      label: 'scenario.theDepthsOfYoth.oneLevelDeeper.deeper',
      when: not(atTheNexus),
      effects: resetTheLevel,
    },
  ]),
);

/**
 * The Depths of Yoth's own cards as printed, entered by hand from ArkhamDB, the connection symbols
 * read from the card pictures. Its ten locations are single-sided: they wait set aside or in the
 * exploration deck and come into play revealed. Rules are printed values, keywords and:
 * - act 1's Explore action, only for an investigator whose location has no clues; its objective
 *   at the end of the round for the investigators at Steps of Yoth, who hold the clues
 *   (`journeyOnward`); its reverse side adding 1 to
 *   the current depth level, then R2 at depth 5 or more in Campaign Mode, otherwise resetting
 *   the level (those not at Steps of Yoth defeated, the others' clues lost, each enemy in play to
 *   the pursuit area, the locations set aside, a random new start and exploration deck) and
 *   flipping back over (`oneLevelDeeper`, `resetTheLevel`);
 * - Steps of Yoth's rope, offered as act 1b adds to the depth level (`ropeAtTheSteps`);
 * - Abandoned Site's shroud and the Eater's evade, the current depth level;
 * - Caverns of Yoth's clues as it enters play, as many as the current depth level;
 * - Bridge over N'kai's shroud, +1 for each vengeance point in the victory display;
 * - Broken Passage's 1 doom when an investigator without a pickaxe explores from it;
 * - Forked Path's 2 locations found by an explorer with a map, who picks which one to move to;
 * - agenda 3's scout, whose climb without rope can give a trauma;
 * - Bright Canyon's 1 damage to a poisoned investigator who enters it and its action with
 *   binoculars;
 * - Lightless Shadow's and Bathophobia's tests, harder by the current depth level;
 * - agendas 1 to 6's reverse sides spawning the enemy in pursuit with the highest evade
 *   (`spawnFromPursuit`), agenda 4's first moving a set-aside Harbinger of Valusia into pursuit
 *   and agenda 5's then spawning a set-aside Yig;
 * - Pit Warden's spawn at Yig's location, or into the pursuit area while Yig is out of play
 *   (read from its text, `parseSpawn`);
 * - Hall of Heresy counting as in the victory display for vengeance while an investigator is
 *   there, City of the Serpents while it has no clues (`vengeanceInDisplayWhile`);
 * - agenda 5 bringing an enemy back with its third doom, agenda 6 with any doom placed on it,
 *   and agenda 7 too, which gains that ability from agenda 6's reverse side
 *   (`afterThirdDoomSpawning`, `afterDoomSpawning`);
 * - Children of Valusia next to the agenda deck, each copy giving each Serpent enemy +1 fight
 *   and +1 evade, one copy discarded at the end of the round;
 * - Serpent's Ire surging while no Serpent is in pursuit, otherwise spawning the one with the
 *   highest fight engaged with its drawer and testing agility against that fight;
 * - Yig taking no damage while another ready Serpent enemy is at its location, and each other
 *   Serpent enemy there gaining alert and retaliate;
 * - Bright Canyon's damage to the poisoned and its action with binoculars;
 * - agenda 7 having the investigators draw 1 more encounter card for each doom in play each mythos
 *   phase, and ending the game with R1;
 * - the Eater of the Depths putting a random set-aside location into play and spawning there.
 * By hand: the relic's action.
 */
export const depthsOfYothOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.theDescentBegins,
    name: 'The Descent Begins',
    stage: 1,
    doom: 3,
    abilities: whenAdvancedSpawning((at) => [spawnFromPursuit(at)]),
  }),
  build.agenda({
    code: codes.horrificDescent,
    name: 'Horrific Descent',
    stage: 2,
    doom: 3,
    abilities: whenAdvancedSpawning((at) => [spawnFromPursuit(at), theStrangeLiquid]),
  }),
  build.agenda({
    code: codes.endlessCaverns,
    name: 'Endless Caverns',
    stage: 3,
    doom: 4,
    abilities: whenAdvancedSpawning((at) => [spawnFromPursuit(at), theScoutClimbs]),
  }),
  build.agenda({
    code: codes.cityOfBlood,
    name: 'City of Blood',
    stage: 4,
    doom: 4,
    abilities: whenAdvancedSpawning((at) => [harbingerJoinsThePursuit, spawnFromPursuit(at)]),
  }),
  build.agenda({
    code: codes.furyThatShakesTheEarth,
    name: 'Fury That Shakes the Earth',
    stage: 5,
    doom: 5,
    abilities: [
      ...afterThirdDoomSpawning,
      ...whenAdvancedSpawning((at) => [spawnFromPursuit(at), yigRises(at)]),
    ],
  }),
  build.agenda({
    code: codes.theRedDepths,
    name: 'The Red Depths',
    stage: 6,
    doom: 5,
    abilities: [...afterDoomSpawning, ...whenAdvancedSpawning((at) => [spawnFromPursuit(at)])],
  }),
  // Its objective, "If each investigator is defeated, advance this agenda", reads (→R1).
  {
    ...build.agenda({
      code: codes.vengeance,
      name: 'VENGEANCE',
      stage: 7,
      abilities: [
        ...afterDoomSpawning,
        whenAdvanced(endScenario(DEPTHS_OF_YOTH_RESOLUTIONS.fellIntoTheDepths)),
      ],
    }),
    additionalDrawPerDoom: true,
  },
  build.act({
    code: codes.journeyToTheNexus,
    name: 'Journey to the Nexus',
    stage: 1,
    actions: [exploreWithoutCluesHere],
    abilities: [journeyOnward, oneLevelDeeper],
  }),
  build.location({
    code: codes.stepsOfYoth,
    name: 'Steps of Yoth',
    singleSided: true,
    traits: ['Ancient', 'Forgotten', 'Yoth'],
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'double_slash',
    connectsTo: ['hourglass', 'square', 'triangle', 'diamond', 'heart'],
  }),
  build.location({
    code: codes.cityOfTheSerpents,
    name: 'City of the Serpents',
    singleSided: true,
    traits: yothCave,
    shroud: 3,
    cluesPerInvestigator: 1,
    vengeance: 2,
    vengeanceInDisplayWhile: 'noClues',
    symbol: 'diamond',
    connectsTo: ['double_slash', 'comma', 'triangle', 't', 'square'],
  }),
  build.location({
    code: codes.hallOfHeresy,
    name: 'Hall of Heresy',
    singleSided: true,
    traits: yothCave,
    shroud: 4,
    cluesPerInvestigator: 1,
    vengeance: 2,
    vengeanceInDisplayWhile: 'investigatorHere',
    symbol: 'triangle',
    connectsTo: ['double_slash', 'diamond', 'circle', 'square', 't'],
  }),
  build.location({
    code: codes.crumblingPrecipice,
    name: 'Crumbling Precipice',
    singleSided: true,
    traits: yothCave,
    shroud: 4,
    cluesPerInvestigator: 0,
    symbol: 'hourglass',
    connectsTo: ['double_slash', 'tilde', 'heart', 't', 'comma'],
  }),
  build.location({
    code: codes.cavernsOfYoth,
    name: 'Caverns of Yoth',
    singleSided: true,
    traits: yothCave,
    shroud: 1,
    cluesPerInvestigator: 1,
    symbol: 'comma',
    connectsTo: ['circle', 'hourglass', 'heart', 'diamond', 'tilde'],
    abilities: [whenEntersPlay(timesValueOf(counterOf(CURRENT_DEPTH), placeCluesOn(self(), 1)))],
  }),
  build.location({
    code: codes.forkedPath,
    name: 'Forked Path',
    singleSided: true,
    traits: yothCave,
    shroud: 2,
    cluesPerInvestigator: 2,
    symbol: 't',
    connectsTo: ['circle', 'diamond', 'hourglass', 'square', 'triangle'],
    findsTwoWhile: mayHave(FORGOTTEN_AGE_SUPPLIES.map, 'you'),
  }),
  build.location({
    code: codes.bridgeOverNKai,
    name: "Bridge over N'kai",
    singleSided: true,
    traits: yothCave,
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'heart',
    connectsTo: ['double_slash', 'circle', 'comma', 'hourglass', 'tilde'],
    modifiers: [{ value: 'shroud', of: 'self', by: { per: vengeancePoints(), by: 1 } }],
  }),
  build.location({
    code: codes.brokenPassage,
    name: 'Broken Passage',
    singleSided: true,
    traits: yothCave,
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'tilde',
    connectsTo: ['circle', 'comma', 'hourglass', 'square', 'heart'],
    abilities: [
      ifCondition(
        mayLack(FORGOTTEN_AGE_SUPPLIES.pickaxe, 'you'),
        whenExploringFromHere(placeDoomOnSelf(1)),
      ),
    ],
  }),
  build.location({
    code: codes.abandonedSite,
    name: 'Abandoned Site',
    singleSided: true,
    traits: yothCave,
    // "X is the current depth level."
    shroud: 0,
    cluesPerInvestigator: 1,
    symbol: 'square',
    connectsTo: ['double_slash', 'diamond', 'triangle', 't', 'tilde'],
    modifiers: [{ value: 'shroud', of: 'self', by: { per: counterOf(CURRENT_DEPTH), by: 1 } }],
  }),
  build.location({
    code: codes.brightCanyon,
    name: 'Bright Canyon',
    singleSided: true,
    traits: yothCave,
    shroud: 2,
    cluesPerInvestigator: 2,
    symbol: 'circle',
    connectsTo: ['comma', 'tilde', 't', 'heart', 'triangle'],
    abilities: [
      ifThereAre(
        eachInZone(threatAreaOf(you()), { code: FORGOTTEN_AGE_CODES.poisoned }),
        { min: 1 },
        afterEntering(takeDamage(1)),
      ),
    ],
    actions: [lookAcrossTheCanyon],
  }),
  build.enemy({
    code: codes.yig,
    name: 'Yig',
    traits: ['Ancient One', 'Serpent', 'Elite'],
    unique: true,
    fight: 4,
    evade: 4,
    // "Yig gets +6 [per_investigator] health": the printed 6 and the text's 6 per investigator.
    health: { fixed: 6, perInvestigator: 6 },
    damage: 3,
    horror: 3,
    victory: 5,
    keywords: [{ name: 'hunter' }, { name: 'massive' }],
    restrictions: [
      { cannot: 'damaged', of: 'self', whileAnotherReadyHere: { trait: trait('Serpent') } },
    ],
    keywordGrants: [
      { gains: 'alert', of: 'otherEnemiesAtItsLocation', traits: [trait('Serpent')] },
      { gains: 'retaliate', of: 'otherEnemiesAtItsLocation', traits: [trait('Serpent')] },
    ],
  }),
  build.enemy({
    code: codes.pitWarden,
    name: 'Pit Warden',
    traits: ['Humanoid', 'Monster', 'Serpent'],
    quantity: 3,
    fight: 4,
    evade: 1,
    health: fixed(4),
    damage: 1,
    horror: 1,
    vengeance: 1,
    keywords: [
      spawn(
        "If Yig is in play, spawn Pit Warden at Yig's location. Otherwise, place Pit Warden in the pursuit area",
      ),
      { name: 'hunter' },
    ],
  }),
  build.enemy({
    code: codes.eaterOfTheDepths,
    name: 'Eater of the Depths',
    traits: ['Monster'],
    fight: 5,
    // "X is the current depth level."
    evade: 0,
    modifiers: [{ value: 'evade', of: 'self', by: { per: counterOf(CURRENT_DEPTH), by: 1 } }],
    health: fixed(6),
    damage: 3,
    horror: 2,
    victory: 2,
    keywords: [
      spawn('Put a random set-aside location into play and spawn Eater of the Depths there'),
      { name: 'hunter' },
      { name: 'massive' },
    ],
  }),
  build.treachery({
    code: codes.childrenOfValusia,
    name: 'Children of Valusia',
    traits: ['Scheme'],
    quantity: 3,
    abilities: [
      whenRevealed(move(self(), nextToDeck('agenda'))),
      // "Discard 1 copy of Children of Valusia from play. (Max once per round.)": one copy fires for all.
      limited(atEndOfRound(discardSelf()), { per: 'round', max: true }),
    ],
    // "Each [[Serpent]] enemy gets +1 fight and +1 evade", once for each copy in play.
    modifiers: [
      { value: 'fight', of: 'eachEnemy', by: 1, matching: { trait: trait('Serpent') } },
      { value: 'evade', of: 'eachEnemy', by: 1, matching: { trait: trait('Serpent') } },
    ],
  }),
  build.treachery({
    code: codes.lightlessShadow,
    name: 'Lightless Shadow',
    traits: ['Terror'],
    quantity: 3,
    abilities: [
      whenRevealed(
        skillTest('agility', 1, {
          difficultyChanges: [plusDifficultyPer(counterOf(CURRENT_DEPTH))],
          onFail: [takeDamage(2)],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.bathophobia,
    name: 'Bathophobia',
    traits: ['Terror'],
    quantity: 3,
    abilities: [
      whenRevealed(
        skillTest('willpower', 1, {
          difficultyChanges: [plusDifficultyPer(counterOf(CURRENT_DEPTH))],
          onFail: [takeHorror(2)],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.serpentsIre,
    name: "Serpent's Ire",
    traits: ['Scheme'],
    quantity: 2,
    abilities: [
      ifThereAre(serpentsInPursuit, { max: 0 }, whenRevealed(gainSurge())),
      ifThereAre(
        serpentsInPursuit,
        { min: 1 },
        whenRevealed(
          // The pick compares printed fight values, the pursuit area being out of play; the test
          // reads the value of the enemy in play, with what Children of Valusia adds by then.
          onChosen(
            enemyWithHighest('fight', serpentsInPursuit),
            spawnEnemyEngagedWith(thatCard()),
            skillTest('agility', 0, {
              difficultyChanges: [plusDifficultyPer(enemyValueOf(thatCard(), 'fight'))],
              onFail: [enemyAttacks(thatCard())],
            }),
          ),
        ),
      ),
    ],
  }),
  {
    code: codes.relicOfAgesRepossessThePast,
    name: 'Relic of Ages',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Item'), trait('Relic')],
    encounterCode: DEPTHS_OF_YOTH_SET,
    quantity: 1,
    ...picturesOf(codes.relicOfAgesRepossessThePast, 'front'),
  },
];

/**
 * Every card the scenario plays with: its own, the shared Forgotten Age sets, and The Doom of
 * Eztli's Harbinger of Valusia, which comes back while the log says it is still alive.
 */
export const depthsOfYothCardDefs: readonly CardStats[] = [
  ...depthsOfYothOwnCardDefs,
  ...forgottenAgeEncounterCardDefs,
  ...doomOfEztliCardDefs.filter((card) => card.code === DOOM_OF_EZTLI_CODES.harbingerOfValusia),
];

/** Card data for The Depths of Yoth; put it in the `EngineContext` to play it. */
export const depthsOfYothCards: CardDb = cardDbFrom(depthsOfYothCardDefs);
