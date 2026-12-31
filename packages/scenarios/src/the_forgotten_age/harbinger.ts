import {
  eachInPlay,
  eachInZone,
  lead,
  not,
  locationFarthestFromAllInvestigators,
  locationOf,
  pursuit,
  setAside,
  spawnEnemyAt,
  spawnEnemyExhaustedAt,
  thereAre,
  victoryDisplay,
  whenAdvanced,
  type Ability,
  type AbilityCondition,
  type CardCode,
  type CardFilter,
  type RelativeCard,
  type ResolutionStep,
  type SetupCondition,
  type SetupStep,
  byHand,
  logSays,
  record,
} from '@arkham/engine';
import { RETURN_TO_THE_DOOM_OF_EZTLI_CODES } from '../return_to_the_doom_of_eztli/cards';
import { DOOM_OF_EZTLI_CODES } from '../the_doom_of_eztli/cards';
import { FORGOTTEN_AGE_STORY } from './story';

const story = FORGOTTEN_AGE_STORY;

/**
 * The Harbinger of Valusia, by name: The Doom of Eztli's original and the Return to box's new
 * version (The Sleeper Returns) are the same enemy for the log.
 */
const harbinger: CardFilter = { name: 'Harbinger of Valusia' };

/** Writes the damage on the Harbinger, in play or set aside, as the number in parentheses. */
const recordDamage: ResolutionStep = {
  kind: 'recordTokensOn',
  key: story.harbingerDamage,
  card: harbinger,
  token: 'damage',
};

const defeated = thereAre(eachInZone(victoryDisplay, harbinger), { min: 1 });

/** "If the Harbinger is still alive", as the log says before this scenario's end. */
const stillAlive: AbilityCondition = logSays(story.harbingerIsStillAlive);

/**
 * The Doom of Eztli's "If the Harbinger of Valusia is still in play or set aside, record in your
 * Campaign Log that the Harbinger is still alive, with the damage on it in parentheses": the
 * scenario sets it aside, so it is either still there or defeated into the victory display.
 */
export const harbingerIsStillAlive: ResolutionStep = {
  kind: 'when',
  condition: defeated,
  then: [],
  otherwise: [record(story.harbingerIsStillAlive), recordDamage],
};

/**
 * The Harbinger of Valusia is in play (engaged or at a location), set aside, or in The Depths of
 * Yoth's pursuit area.
 */
const atLarge: AbilityCondition = {
  kind: 'anyOf',
  conditions: [
    thereAre(eachInPlay(harbinger), { min: 1 }),
    thereAre(eachInZone([setAside, pursuit], harbinger), { min: 1 }),
  ],
};

/**
 * Every later scenario's "If the Harbinger is still alive: cross it off if the Harbinger of
 * Valusia is in the victory display; if it is still in play or set aside, replace the damage in
 * parentheses with the damage on it now" (The Depths of Yoth: "in play, set aside or in the
 * pursuit area"). A scenario whose game doesn't hold the Harbinger (the
 * players searched the collection for it by hand) leaves its fate to them, with the by-hand
 * line `byHandKey`.
 */
export function harbingersFate(byHandKey: string): ResolutionStep {
  return {
    kind: 'when',
    condition: stillAlive,
    then: [
      {
        kind: 'when',
        condition: defeated,
        then: [
          {
            kind: 'record',
            key: story.harbingerIsStillAlive,
            value: { kind: 'flag', value: false },
          },
        ],
        otherwise: [
          {
            kind: 'when',
            condition: atLarge,
            then: [recordDamage],
            otherwise: [byHand(byHandKey)],
          },
        ],
      },
    ],
  };
}

/** Whether `step` is a scenario's `harbingersFate`, for a Return to guide reading a line beside it. */
export function isHarbingersFate(step: ResolutionStep): boolean {
  return step.kind === 'when' && step.condition === stillAlive;
}

/**
 * "Search the collection for the Harbinger of Valusia … It enters play with damage on it equal to
 * the amount of damage recorded in parentheses": the Harbinger `code` set aside with that damage
 * while the log says it is still alive, so the agenda or act that brings it out finds it hurt and
 * the end of the scenario reads the damage on it now (`harbingersFate`).
 */
export function setAsideHarbinger(code: CardCode): readonly SetupStep[] {
  return [
    { kind: 'setAside', codes: [code] },
    { kind: 'when', condition: stillAliveLog, then: [withLoggedDamage(code)] },
  ];
}

/**
 * The Depths of Yoth's "If the Harbinger is still alive, search the collection for the Harbinger
 * of Valusia … with damage on it equal to the amount recorded in parentheses. If the game begins
 * at agenda 5 or 6, put it in the pursuit area; otherwise set it aside": the Harbinger `code` only
 * while the log says it is alive, in pursuit while `fromAgenda5` holds.
 */
export function harbingerInTheDepths(code: CardCode, fromAgenda5: SetupCondition): SetupStep {
  return {
    kind: 'when',
    condition: stillAliveLog,
    then: [
      {
        kind: 'when',
        condition: fromAgenda5,
        then: [{ kind: 'setAside', codes: [code], inPursuit: true }],
        otherwise: [{ kind: 'setAside', codes: [code] }],
      },
      withLoggedDamage(code),
    ],
  };
}

/** The log's "the Harbinger is still alive", read by setup. */
const stillAliveLog: SetupCondition = logSays(story.harbingerIsStillAlive);

/** The damage the log notes in parentheses, placed on the Harbinger `code` (`LoggedCount`). */
function withLoggedDamage(code: CardCode): SetupStep {
  return {
    kind: 'placeTokens',
    target: code,
    token: 'damage',
    amount: { loggedCount: story.harbingerDamage },
  };
}

/**
 * The reverse side of The Boundary Beyond's and Heart of the Elders Part 2's agenda 1: "If the
 * Harbinger is still alive: Search the collection for the Harbinger of Valusia and spawn it at the
 * location farthest from all investigators (if there are `furyForLead` or more tally marks under
 * Yig's Fury, it enters play at the lead investigator's location, instead). It enters play with
 * damage on it equal to the amount of damage recorded in parentheses." The setup set it aside with
 * that damage already (`setAsideHarbinger`); found by name, as the Return to versions set aside
 * the new Harbinger instead.
 */
export function harbingerReturns(furyForLead: number): Ability[] {
  const setAsideHarbinger = eachInZone(setAside, { ...harbinger, typeCode: 'enemy' });
  const furious = yigsFuryAtLeast(furyForLead);
  return [
    {
      ...whenAdvanced(spawnEnemyAt(setAsideHarbinger, locationFarthestFromAllInvestigators())),
      condition: { kind: 'allOf', conditions: [stillAlive, not(furious)] },
    },
    {
      ...whenAdvanced(spawnEnemyAt(setAsideHarbinger, locationOf(lead()))),
      condition: { kind: 'allOf', conditions: [stillAlive, furious] },
    },
  ];
}

/**
 * "Search the collection for the Harbinger of Valusia (The Sleeper Returns) and spawn it at
 * [`location`]. It enters play with damage on it equal to the amount of damage recorded in
 * parentheses in your Campaign Log. If there are 5 or fewer tally marks under Yig's Fury, it enters
 * play exhausted" (Return to Threads of Fate's Sent from Another Time): the setup set it aside with
 * that damage already (`setAsideHarbinger`).
 */
export function harbingerSentFromAnotherTime(location: RelativeCard): Ability[] {
  const setAsideHarbinger = eachInZone(setAside, { ...harbinger, typeCode: 'enemy' });
  const furious = yigsFuryAtLeast(6);
  return [
    { ...whenAdvanced(spawnEnemyAt(setAsideHarbinger, location)), condition: furious },
    {
      ...whenAdvanced(spawnEnemyExhaustedAt(setAsideHarbinger, location)),
      condition: not(furious),
    },
  ];
}

/** "If there are `count` or more tally marks under Yig's Fury", read from the game's log. */
function yigsFuryAtLeast(count: number): AbilityCondition {
  return { kind: 'story', story: { kind: 'atLeastCount', key: story.yigsFury, count } };
}

/**
 * "If the Harbinger of Valusia would enter play during this scenario, use this version instead of
 * the original one" (Return to The Boundary Beyond, Return to Heart of the Elders Part 2, Return to
 * The Depths of Yoth): `step` with the new Harbinger (The Sleeper Returns) wherever it sets aside
 * the original or places tokens on it (`setAsideHarbinger`, `harbingerInTheDepths`).
 */
export function withTheNewHarbinger(step: SetupStep): SetupStep {
  const swap = (code: CardCode): CardCode =>
    code === DOOM_OF_EZTLI_CODES.harbingerOfValusia
      ? RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia
      : code;
  switch (step.kind) {
    case 'setAside':
      return { ...step, codes: step.codes.map(swap) };
    case 'placeTokens':
      return { ...step, target: swap(step.target) };
    default:
      return step;
  }
}
