import {
  interludeId,
  type ChaosToken,
  type Difficulty,
  type InterludeDefinition,
  type InterludeStep,
  type LogCondition,
} from '@arkham/engine';
import { inTheClutchesOfChaos } from '../in_the_clutches_of_chaos/scenario';
import { SECRET_NAME_CODES } from '../the_secret_name/cards';
import { CIRCLE_STORY, recorded } from './story';

/** "Record `amount` tally marks" next to "the path winds before you". */
function tallyMarks(amount: number): InterludeStep {
  return { kind: 'addToCount', key: CIRCLE_STORY.pathWindsBeforeYou, amount };
}

/** At least `count` names under "Mementos Discovered". */
const mementos = (count: number) => ({
  kind: 'story' as const,
  story: { kind: 'atLeastNames' as const, key: CIRCLE_STORY.mementosDiscovered, count },
});

/** The token an ally's help adds to the chaos bag on each difficulty. */
const ALLY_TOKENS: readonly (readonly [Difficulty, ChaosToken])[] = [
  ['easy', '-3'],
  ['standard', '-4'],
  ['hard', '-5'],
  ['expert', '-7'],
];

/**
 * "Record 2 tally marks" and "add 1 (-3/-4/-5/-7) token to the chaos bag" for the leader who came
 * along: the token's value depends on the difficulty, so each difficulty is its own `when`.
 */
const allyHelps: readonly InterludeStep[] = [
  tallyMarks(2),
  ...ALLY_TOKENS.map(([difficulty, token]): InterludeStep => ({
    kind: 'when',
    condition: { kind: 'difficulty', in: [difficulty] },
    then: [{ kind: 'addChaosToken', token }],
  })),
];

/**
 * Interlude IV, Twist of Fate, after In the Clutches of Chaos: the investigators count how ready
 * they are for the journey to Azathoth's domain as tally marks under "the path winds before you",
 * which Before the Black Throne reads. The record is written at 0 first, so a team with no mark
 * still has the line. In a campaign the log holds at most one of the two leaders' assistance, as
 * In the Clutches of Chaos records only one answer. The deck upgrade after In the Clutches of
 * Chaos comes at this interlude's end, as the guide prints it.
 */
export const twistOfFate: InterludeDefinition = {
  id: interludeId('twist-of-fate'),
  afterScenario: inTheClutchesOfChaos.id,
  steps: [
    {
      kind: 'record',
      key: CIRCLE_STORY.pathWindsBeforeYou,
      value: { kind: 'count', value: 0 },
    },
    { kind: 'when', condition: recorded(CIRCLE_STORY.acceptedYourFate), then: [tallyMarks(1)] },
    { kind: 'when', condition: recorded(CIRCLE_STORY.askedAnetteForAssistance), then: allyHelps },
    { kind: 'when', condition: recorded(CIRCLE_STORY.askedSanfordForAssistance), then: allyHelps },
    {
      kind: 'when',
      condition: mementos(6),
      then: [tallyMarks(2)],
      otherwise: [{ kind: 'when', condition: mementos(3), then: [tallyMarks(1)] }],
    },
    {
      kind: 'when',
      condition: { kind: 'earnedCard', card: SECRET_NAME_CODES.theBlackBook },
      then: [tallyMarks(1)],
    },
    { kind: 'when', condition: recorded(CIRCLE_STORY.doomDrawsEverCloser), then: [tallyMarks(2)] },
    { kind: 'byHand', textKey: 'story.theCircleUndone.twistOfFate.upgradeDecks' },
  ],
};

/** Translation key prefix of the Return to bullets the players do by hand. */
const returnToKeyPrefix = 'story.returnToTheCircleUndone.twistOfFate';

/**
 * "Erase 1 tally mark" once one of `marked` holds; asked in turn, the next only when the one
 * before doesn't hold.
 */
function eraseTallyMarkIfAny([first, ...rest]: readonly LogCondition[]): InterludeStep[] {
  if (first === undefined) return [];
  return [
    {
      kind: 'when',
      condition: first,
      then: [tallyMarks(-1)],
      otherwise: eraseTallyMarkIfAny(rest),
    },
  ];
}

/**
 * "Erase 1 tally mark", only when Twist of Fate recorded one, so the count never drops below 0. A
 * condition reads the log as it was before the interlude, so this asks each bullet that adds a
 * mark; the leaders' assistance is left out, as a team that arrested a leader asked neither.
 */
const eraseTallyMark: readonly InterludeStep[] = eraseTallyMarkIfAny([
  recorded(CIRCLE_STORY.acceptedYourFate),
  mementos(3),
  { kind: 'earnedCard', card: SECRET_NAME_CODES.theBlackBook },
  recorded(CIRCLE_STORY.doomDrawsEverCloser),
]);

/**
 * Twist of Fate as the Return to The Circle Undone guide prints it: the original's bullets, then
 * four more for how In the Clutches of Chaos ended. Arresting Anette or Sanford erases a tally mark
 * and removes a skull or adds a -1; taking over the Lodge adds 2 cultist tokens. The weakness each
 * investigator may take for 4 experience (only for Spell, Ritual, Sorcerer or Witch cards) and the
 * Lodge's extra resources and cards next scenario are by hand, as the players pick the weakness
 * and deal their hands.
 */
export const returnToTwistOfFate: InterludeDefinition = {
  ...twistOfFate,
  steps: [
    ...twistOfFate.steps.slice(0, -1),
    {
      kind: 'when',
      condition: recorded(CIRCLE_STORY.arrestedAnette),
      then: [...eraseTallyMark, { kind: 'removeChaosToken', token: 'skull' }],
    },
    {
      kind: 'when',
      condition: recorded(CIRCLE_STORY.anetteTaughtYouTheSpellsOfOld),
      then: [{ kind: 'byHand', textKey: `${returnToKeyPrefix}.spellsOfOld` }],
    },
    {
      kind: 'when',
      condition: recorded(CIRCLE_STORY.arrestedSanford),
      then: [...eraseTallyMark, { kind: 'addChaosToken', token: '-1' }],
    },
    {
      kind: 'when',
      condition: recorded(CIRCLE_STORY.assumedControlOfTheSilverTwilightLodge),
      then: [
        { kind: 'addChaosToken', token: 'cultist' },
        { kind: 'addChaosToken', token: 'cultist' },
        { kind: 'byHand', textKey: `${returnToKeyPrefix}.controlOfTheLodge` },
      ],
    },
    ...twistOfFate.steps.slice(-1),
  ],
};
