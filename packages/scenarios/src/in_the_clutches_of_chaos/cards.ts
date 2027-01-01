import {
  cardCode,
  moveTokens,
  self,
  takeDamage,
  takeHorror,
  type CardAction,
  decisionId,
  eachInZone,
  encounterDiscard,
  forEachCard,
  resolveIncursion,
  resolveRevelationOf,
  thatCard,
  thereAre,
  youMustEither,
  cardDbFrom,
  encounterSetCode,
  endScenario,
  enemyWithMost,
  gainSurge,
  ifNoCandidate,
  placeBreachesForEach,
  trait,
  fixed,
  forEachPoint,
  ifValue,
  placeBreachesOn,
  takeDividedWounds,
  tokensOn,
  yourLocation,
  ifCondition,
  onlyCopy,
  perInvestigator,
  placeBreachesAtRandom,
  resignAction,
  resolutionId,
  setAsideCopy,
  skillTest,
  spawnEnemyAt,
  whenAdvanced,
  whenEnemyDefeated,
  whenEntersLocation,
  whenRevealed,
  advanceAct,
  type AbilityCondition,
  type AbilityEffect,
  type ActionCost,
  type SkillName,
  type CardCode,
  type CardDb,
  type CardStats,
  type EncounterSetCode,
  type LocationSymbol,
  type TokenX,
  attachAtRandom,
  discardSelf,
  skillTestOfEither,
  thisLocation,
  logSays,
} from '@arkham/engine';
import { decisionTextKey, setBuilders } from '../card_builders';
import { DEATHS_DOORSTEP_SETS, deathsDoorstepOwnCardDefs } from '../at_deaths_doorstep/cards';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCardDefs } from '../the_midnight_masks/cards';
import {
  WITCHING_HOUR_CODES,
  WITCHING_HOUR_SETS,
  witchingHourCardDefs,
} from '../the_witching_hour/cards';
import { CIRCLE_STORY } from '../the_circle_undone/story';

/**
 * ArkhamDB encounter set codes of In the Clutches of Chaos, The Circle Undone's seventh scenario:
 * its own set, Music of the Damned (Anette Mason's version) and Secrets of the Universe (Carl
 * Sanford's), and the shared sets each version gathers: The Witching Hour's Agents of Azathoth,
 * Anette's Coven, City of Sins and Witchcraft, At Death's Doorstep's Silver Twilight Lodge, The
 * Midnight Masks' Nightgaunts and its own set (only its 5 treacheries), and the Core Set's
 * Striking Fear.
 */
export const CLUTCHES_OF_CHAOS_SETS = {
  inTheClutchesOfChaos: encounterSetCode('in_the_clutches_of_chaos'),
  musicOfTheDamned: encounterSetCode('music_of_the_damned'),
  secretsOfTheUniverse: encounterSetCode('secrets_of_the_universe'),
  agentsOfAzathoth: WITCHING_HOUR_SETS.agentsOfAzathoth,
  nightgaunts: MIDNIGHT_MASKS_SETS.nightgaunts,
  anettesCoven: WITCHING_HOUR_SETS.anettesCoven,
  cityOfSins: WITCHING_HOUR_SETS.cityOfSins,
  witchcraft: WITCHING_HOUR_SETS.witchcraft,
  silverTwilightLodge: DEATHS_DOORSTEP_SETS.silverTwilightLodge,
  strikingFear: GATHERING_SETS.strikingFear,
  theMidnightMasks: MIDNIGHT_MASKS_SETS.theMidnightMasks,
} as const;

/** Id of the question which skill Primordial Gateway's action tests: intellect or willpower. */
export const PRIMORDIAL_GATEWAY_DECISION = decisionId('inTheClutchesOfChaos.primordialGateway');

/** ArkhamDB card codes of the cards In the Clutches of Chaos's definition refers to by name. */
export const CLUTCHES_OF_CHAOS_CODES = {
  reference: cardCode('05284'),
  theChariot: cardCode('05285'),
  darkKnowledgeOne: cardCode('05286a'),
  anetteMason: cardCode('05286b'),
  beyondTheGrave: cardCode('05287'),
  darkKnowledgeTwo: cardCode('05288a'),
  carlSanford: cardCode('05288b'),
  newWorldOrder: cardCode('05289'),
  frenchHill: cardCode('05290'),
  frenchHillTwo: cardCode('05291'),
  rivertown: cardCode('05292'),
  rivertownTwo: cardCode('05293'),
  primordialGateway: cardCode('05307'),
  southside: cardCode('05294'),
  southsideTwo: cardCode('05295'),
  uptown: cardCode('05296'),
  uptownTwo: cardCode('05297'),
  southChurch: cardCode('05298'),
  southChurchTwo: cardCode('05299'),
  merchantDistrict: cardCode('05300'),
  merchantDistrictTwo: cardCode('05301'),
  hangmansHillWhereItAllEnds: cardCode('05302'),
  silverTwilightLodgeShrouded: cardCode('05303'),
  hangmansHillShrouded: cardCode('05304'),
  silverTwilightLodgeWhereItAllEnds: cardCode('05305'),
  piperOfAzathoth: WITCHING_HOUR_CODES.piperOfAzathoth,
  falseLead: cardCode('01136'),
  huntingShadow: cardCode('01135'),
} as const;

/**
 * In the Clutches of Chaos's resolutions as the campaign guide numbers them: R1 Anette Mason
 * defeated (act 2 of her version), R2 Carl Sanford defeated (act 2 of his), R3 and R4 the agenda's
 * back or no resolution, for Anette's and Carl's version.
 */
export const CLUTCHES_OF_CHAOS_RESOLUTIONS = {
  anetteDefeated: resolutionId('R1'),
  sanfordDefeated: resolutionId('R2'),
  anetteDoomDrawsCloser: resolutionId('R3'),
  sanfordDoomDrawsCloser: resolutionId('R4'),
} as const;

const sets = CLUTCHES_OF_CHAOS_SETS;
const codes = CLUTCHES_OF_CHAOS_CODES;
const build = setBuilders(sets.inTheClutchesOfChaos);
const music = setBuilders(sets.musicOfTheDamned);
const secrets = setBuilders(sets.secretsOfTheUniverse);
const arkham = ['Arkham'];

/**
 * "If Anette Mason is possessed by evil": Anette's version of the scenario. Setup, the agenda's
 * back and the resolutions all take Carl Sanford's version otherwise, a standalone game too.
 */
const ANETTE_POSSESSED: AbilityCondition = logSays(CIRCLE_STORY.anetteMasonIsPossessedByEvil);

/** The opposite of `ANETTE_POSSESSED`: Carl Sanford's version. */
const notAnettePossessed: AbilityCondition = { kind: 'not', condition: ANETTE_POSSESSED };

/** "The [[Cultist]] enemy in play with the most doom on it" (Secrets of the Beyond). */
const mostDoomCultist = enemyWithMost('doom', { trait: trait('Cultist') });

/**
 * "The total amount of doom and breaches on your location" (the scenario reference card's skull,
 * Terror Unleashed's X).
 */
export const DOOM_AND_BREACHES_HERE: TokenX = {
  kind: 'total',
  of: [
    { kind: 'sum', of: tokensOn(yourLocation(), 'doom') },
    { kind: 'sum', of: tokensOn(yourLocation(), 'breach') },
  ],
};

/**
 * "The topmost [[Power]] treachery in the encounter discard pile" (Toil and Trouble): its first
 * one, top down, so none while the discard holds no such card.
 */
const TOPMOST_POWER_TREACHERY = eachInZone(encounterDiscard, {
  typeCode: 'treachery',
  trait: trait('Power'),
  first: fixed(1),
});

/** Toil and Trouble's "You must either": its drawer picks the revelation or the incursion. */
const TOIL_AND_TROUBLE_DECISION = decisionId('inTheClutchesOfChaos.toilAndTrouble');
const toilAndTrouble = decisionTextKey(TOIL_AND_TROUBLE_DECISION);

/**
 * One Arkham neighbourhood; every version of each (the two here, Return to In the Clutches of
 * Chaos's third in its own `set`) prints the same name and symbols.
 */
export function neighbourhood(
  code: CardCode,
  name: string,
  shroud: number,
  symbol: LocationSymbol,
  connectsTo: readonly LocationSymbol[],
  traits: readonly string[] = arkham,
  set: EncounterSetCode = sets.inTheClutchesOfChaos,
): CardStats {
  return setBuilders(set).location({
    code,
    name,
    shroud,
    cluesPerInvestigator: 0,
    traits,
    symbol,
    connectsTo,
  });
}

/**
 * "[action]: Test <skill> (2). For each point you succeed by, move 1 breach from <this
 * neighbourhood> to the current act": the second version of French Hill, Rivertown and Uptown.
 */
function breachesForEachPointBy(skill: SkillName): CardAction {
  return {
    effects: [
      skillTest(skill, 2, {
        onPass: [forEachPoint(moveTokens(self(), 'breach', 1, 'currentAct'))],
      }),
    ],
  };
}

/**
 * "[fast] <cost>: Move 1 breach from <this location> to the current act": the second Merchant
 * District pays 2 resources (a `cost`), the Shrouded locations take 1 horror or damage (a
 * `wound`), which may go to assets, before the move. With no breach here the ability could not
 * change the game state, so it is not offered (Rules Reference, "Triggered Abilities").
 */
function breachForAPrice(price: { cost: ActionCost } | { wound: AbilityEffect }): CardAction {
  return {
    free: true,
    condition: { kind: 'valueOf', value: tokensOn(self(), 'breach'), min: 1 },
    ...('cost' in price ? { cost: price.cost } : {}),
    effects: [
      ...('wound' in price ? [price.wound] : []),
      moveTokens(self(), 'breach', 1, 'currentAct'),
    ],
  };
}

/**
 * Act 1 of one version: "When this act advances, move all of the breaches on it to the next act";
 * its back is `boss`, an enemy that spawns at `spawnAt` (its "Spawn –" keyword).
 */
function darkKnowledge(
  builders: typeof music,
  code: CardCode,
  version: string,
  boss: CardCode,
  spawnAt: CardCode,
): CardStats {
  const act = builders.act({
    code,
    name: `Dark Knowledge (v. ${version})`,
    stage: 1,
    cluesPerInvestigator: 3,
    atOnce: true,
    reverseCard: boss,
  });
  return {
    ...act,
    onAdvance: { passesOn: ['breach'] },
    abilities: [
      ...(act.abilities ?? []),
      whenAdvanced(spawnEnemyAt(setAsideCopy(boss), onlyCopy(spawnAt))),
    ],
  };
}

/**
 * In the Clutches of Chaos's own cards as printed, entered by hand from ArkhamDB, with the
 * connection symbols read from the card pictures. Rules are the printed values and keywords,
 * the agenda's breaches instead of doom (incursions come with every breach, `breaches.ts`) and
 * its back (R3 or R4 by the log), acts 1's clue thresholds, hand-on of breaches and boss spawn,
 * acts 2's objectives (R1, R2), acts 1's objective to spend the clues and advance as soon as
 * the investigators have them, the spawns on the most or fewest breaches, Chaos Manifest,
 * Secrets of the Beyond, Terror Unleashed, Primordial Gateway's breaches and action, the text
 * box it and Lodge Enforcer blank on their location (traits stay), Toil and Trouble, South
 * Church's resign action, the breach Witness of Chaos places on each location it enters, the
 * tests of the second French Hill, Rivertown and Uptown and the fast abilities of the second
 * Merchant District and the Shrouded Hangman's Hill and Silver Twilight Lodge, which move their
 * breaches to the current act. By hand, from the cards' texts: the other fast abilities and
 * actions that move breaches (discarding cards from hand or deck, searching for a Witch or Silver
 * Twilight enemy) or place a clue on a random location, Anette's and Carl's health loss and forced abilities and every
 * other treachery.
 */
export const clutchesOfChaosOwnCardDefs: readonly CardStats[] = [
  {
    ...build.agenda({ code: codes.theChariot, name: 'THE CHARIOT · VII', stage: 1, doom: 7 }),
    tokenReplacements: [
      {
        token: 'doom',
        onto: 'self',
        change: { kind: 'breachesInstead', onRandomLocations: { fixed: 1, perInvestigator: 1 } },
      },
    ],
    abilities: [
      ifCondition(
        ANETTE_POSSESSED,
        whenAdvanced(endScenario(CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDoomDrawsCloser)),
      ),
      ifCondition(
        notAnettePossessed,
        whenAdvanced(endScenario(CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDoomDrawsCloser)),
      ),
    ],
  },
  darkKnowledge(
    music,
    codes.darkKnowledgeOne,
    'I',
    codes.anetteMason,
    codes.hangmansHillWhereItAllEnds,
  ),
  {
    ...music.act({ code: codes.beyondTheGrave, name: 'Beyond the Grave', stage: 2 }),
    abilities: [
      whenEnemyDefeated(codes.anetteMason, advanceAct()),
      whenAdvanced(endScenario(CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDefeated)),
    ],
  },
  darkKnowledge(
    secrets,
    codes.darkKnowledgeTwo,
    'II',
    codes.carlSanford,
    codes.silverTwilightLodgeWhereItAllEnds,
  ),
  {
    ...secrets.act({ code: codes.newWorldOrder, name: 'New World Order', stage: 2 }),
    abilities: [
      whenEnemyDefeated(codes.carlSanford, advanceAct()),
      whenAdvanced(endScenario(CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDefeated)),
    ],
  },
  neighbourhood(codes.frenchHill, 'French Hill', 3, 't', ['circle', 'square', 'star']),
  {
    ...neighbourhood(codes.frenchHillTwo, 'French Hill', 4, 't', ['circle', 'square', 'star']),
    actions: [breachesForEachPointBy('willpower')],
  },
  neighbourhood(codes.rivertown, 'Rivertown', 3, 'circle', ['square', 'triangle', 't']),
  {
    ...neighbourhood(codes.rivertownTwo, 'Rivertown', 4, 'circle', ['square', 'triangle', 't']),
    actions: [breachesForEachPointBy('intellect')],
  },
  ...[codes.southside, codes.southsideTwo].map((code, index) =>
    neighbourhood(
      code,
      'Southside',
      index + 1,
      'square',
      ['circle', 'triangle', 'plus', 't', 'diamond'],
      [...arkham, 'Central'],
    ),
  ),
  neighbourhood(codes.uptown, 'Uptown', 3, 'plus', ['square', 'triangle', 'moon']),
  {
    ...neighbourhood(codes.uptownTwo, 'Uptown', 4, 'plus', ['square', 'triangle', 'moon']),
    actions: [breachesForEachPointBy('agility')],
  },
  ...[codes.southChurch, codes.southChurchTwo].map((code, index) => ({
    ...neighbourhood(code, 'South Church', index + 1, 'diamond', ['square']),
    actions: [resignAction()],
  })),
  neighbourhood(codes.merchantDistrict, 'Merchant District', 2, 'triangle', [
    'circle',
    'square',
    'plus',
  ]),
  {
    ...neighbourhood(codes.merchantDistrictTwo, 'Merchant District', 3, 'triangle', [
      'circle',
      'square',
      'plus',
    ]),
    actions: [breachForAPrice({ cost: { spend: 'resources', amount: 2 } })],
  },
  music.location({
    code: codes.hangmansHillWhereItAllEnds,
    name: "Hangman's Hill",
    shroud: 2,
    cluesPerInvestigator: 0,
    traits: arkham,
    symbol: 'moon',
    connectsTo: ['plus'],
  }),
  music.location({
    code: codes.silverTwilightLodgeShrouded,
    name: 'Silver Twilight Lodge',
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    traits: arkham,
    symbol: 'star',
    connectsTo: ['t'],
    actions: [breachForAPrice({ wound: takeHorror(1) })],
  }),
  secrets.location({
    code: codes.hangmansHillShrouded,
    name: "Hangman's Hill",
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    traits: arkham,
    symbol: 'moon',
    connectsTo: ['plus'],
    actions: [breachForAPrice({ wound: takeDamage(1) })],
  }),
  secrets.location({
    code: codes.silverTwilightLodgeWhereItAllEnds,
    name: 'Silver Twilight Lodge',
    shroud: 2,
    cluesPerInvestigator: 0,
    traits: arkham,
    symbol: 'star',
    connectsTo: ['t'],
  }),
  music.enemy({
    code: codes.anetteMason,
    name: 'Anette Mason',
    traits: ['Humanoid', 'Witch', 'Servitor', 'Elite'],
    unique: true,
    fight: 5,
    evade: 3,
    health: perInvestigator(6),
    damage: 3,
    horror: 1,
    victory: 2,
    keywords: [{ name: 'alert' }, { name: 'hunter' }],
  }),
  secrets.enemy({
    code: codes.carlSanford,
    name: 'Carl Sanford',
    traits: ['Humanoid', 'Silver Twilight', 'Elite'],
    unique: true,
    fight: 4,
    evade: 4,
    health: perInvestigator(6),
    damage: 1,
    horror: 3,
    victory: 2,
    keywords: [{ name: 'hunter' }, { name: 'retaliate' }],
  }),
  build.treachery({
    code: '05306',
    name: 'Chaos Manifest',
    traits: ['Power'],
    quantity: 3,
    abilities: [
      whenRevealed(skillTest('willpower', 3, { onFail: [forEachPoint(placeBreachesAtRandom(1))] })),
    ],
  }),
  build.treachery({
    code: codes.primordialGateway,
    name: 'Primordial Gateway',
    traits: ['Power'],
    quantity: 2,
    abilities: [whenRevealed(attachAtRandom(), placeBreachesOn(thisLocation(), { upTo: 3 }))],
    blanksLocation: 'exceptTraits',
    actions: [
      {
        effects: [
          skillTestOfEither(PRIMORDIAL_GATEWAY_DECISION, ['intellect', 'willpower'], 4, {
            onPass: [discardSelf()],
          }),
        ],
      },
    ],
  }),
  build.treachery({
    code: '05308',
    name: 'Terror Unleashed',
    traits: ['Curse'],
    quantity: 3,
    abilities: [
      ifValue(
        tokensOn(yourLocation(), 'breach'),
        { max: 0 },
        whenRevealed(placeBreachesOn(yourLocation(), 1)),
      ),
      whenRevealed(takeDividedWounds(DOOM_AND_BREACHES_HERE)),
    ],
  }),
  secrets.enemy({
    code: '05309',
    name: 'Lodge Enforcer',
    traits: ['Humanoid', 'Cultist', 'Silver Twilight'],
    quantity: 2,
    blanksLocation: 'exceptTraits',
    fight: 3,
    evade: 3,
    health: fixed(4),
    damage: 1,
    horror: 1,
    victory: 1,
    keywords: [
      {
        name: 'spawn',
        detail:
          'Most breaches (or Silver Twilight Lodge if there are no locations in play with breaches on them)',
      },
      { name: 'retaliate' },
    ],
  }),
  secrets.treachery({
    code: '05310',
    name: 'Secrets of the Beyond',
    traits: ['Hex'],
    quantity: 2,
    abilities: [
      whenRevealed(placeBreachesForEach('doom', mostDoomCultist)),
      ifNoCandidate(mostDoomCultist, whenRevealed(gainSurge())),
    ],
  }),
  music.enemy({
    code: '05311',
    name: 'Witness of Chaos',
    traits: ['Humanoid', 'Witch'],
    quantity: 2,
    fight: 4,
    evade: 2,
    health: fixed(4),
    damage: 1,
    horror: 1,
    victory: 1,
    keywords: [{ name: 'spawn', detail: 'Fewest breaches' }, { name: 'hunter' }],
    abilities: [whenEntersLocation(placeBreachesOn(thisLocation(), 1))],
  }),
  music.treachery({
    code: '05312',
    name: 'Toil and Trouble',
    traits: ['Hex'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        youMustEither(TOIL_AND_TROUBLE_DECISION, `${toilAndTrouble}.prompt`, [
          {
            id: 'revelation',
            label: `${toilAndTrouble}.revelation`,
            // "You must either": an option that cannot change the game is not offered (RR "Must").
            when: thereAre(TOPMOST_POWER_TREACHERY, { min: 1 }),
            effects: [forEachCard(TOPMOST_POWER_TREACHERY, resolveRevelationOf(thatCard()))],
          },
          {
            id: 'incursion',
            label: `${toilAndTrouble}.incursion`,
            effects: [resolveIncursion(yourLocation())],
          },
        ]),
      ),
    ],
  }),
];

/** The sets In the Clutches of Chaos plays whole from cards defined for earlier scenarios. */
const SHARED_SETS = [
  sets.agentsOfAzathoth,
  sets.anettesCoven,
  sets.cityOfSins,
  sets.witchcraft,
  sets.silverTwilightLodge,
  sets.nightgaunts,
] as const;

/**
 * Every card In the Clutches of Chaos plays: its own, the shared sets of The Witching Hour, At
 * Death's Doorstep and The Midnight Masks, the Core Set's Striking Fear, and of The Midnight
 * Masks' own set only False Lead and Hunting Shadow ("only gather the 5 treachery cards").
 */
export const clutchesOfChaosCardDefs: readonly CardStats[] = [
  ...clutchesOfChaosOwnCardDefs,
  ...[...witchingHourCardDefs, ...deathsDoorstepOwnCardDefs, ...theMidnightMasksCardDefs].filter(
    (card) =>
      SHARED_SETS.some((set) => card.encounterCode === set) ||
      card.code === codes.falseLead ||
      card.code === codes.huntingShadow,
  ),
  ...theGatheringCardDefs.filter((card) => card.encounterCode === sets.strikingFear),
];

/** Card data for In the Clutches of Chaos; put it in the `EngineContext` to play it. */
export const clutchesOfChaosCards: CardDb = cardDbFrom(clutchesOfChaosCardDefs);
