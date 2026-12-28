import { describe, expect, it } from 'vitest';
import {
  advanceAct,
  atLocation,
  blankAct,
  blankAsset,
  blankLocation,
  eachInPlay,
  instanceId,
  investigatorId,
  newGame,
  playAreaOf,
  rememberedOf,
  type AbilityCondition,
  type Command,
} from './index';
import { stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const guide = instanceId('guide');
const waitingAct = instanceId('waiting_act');
const countingAct = instanceId('counting_act');
const lastAct = instanceId('last_act');
const sawTheSign = 'scenario.test.sawTheSign';
const heardTheSong = 'scenario.test.heardTheSong';

describe('an act that advances once two of three are true: the sign remembered, the song remembered, an investigator controls the guide', () => {
  const guideCard = blankAsset('guide');
  const twoAreTrue: AbilityCondition = {
    kind: 'atLeastOf',
    count: 2,
    conditions: [
      { kind: 'valueOf', value: rememberedOf(sawTheSign), min: 1 },
      { kind: 'valueOf', value: rememberedOf(heardTheSong), min: 1 },
      { kind: 'countOf', of: eachInPlay({ code: guideCard.code, controlled: true }), min: 1 },
    ],
  };
  /** "Objective – If two of the following are true, you must advance." */
  const countingActCard = blankAct('counting_act', {
    abilities: [
      { window: { on: 'becameCurrent' }, condition: twoAreTrue, effects: [advanceAct()] },
      { window: { on: 'remembered' }, condition: twoAreTrue, effects: [advanceAct()] },
      {
        window: { on: 'controlTaken', of: 'currentActOrAgenda' },
        condition: twoAreTrue,
        effects: [advanceAct()],
      },
    ],
  });
  /** A card effect's "Remember that …" on the table. */
  const remember = (fact: string): Command => ({
    type: 'AddReminder',
    on: 'table',
    text: fact,
    textIsKey: true,
    ends: 'scenario',
  });
  const aliceTakesTheGuide: Command = { type: 'MoveCard', cardId: guide, to: playAreaOf(alice) };
  /** Alice in the hall with the guide, which nobody controls yet. */
  const aliceInTheHallWithTheGuide = () =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(guide, guideCard, atLocation(hall));

  type Counted = { done: string; steps: Command[]; current: typeof countingAct };
  it.each<Counted>([
    { done: 'the sign is remembered', steps: [remember(sawTheSign)], current: countingAct },
    { done: 'alice takes the guide', steps: [aliceTakesTheGuide], current: countingAct },
    {
      done: 'the sign and then the song are remembered',
      steps: [remember(sawTheSign), remember(heardTheSong)],
      current: lastAct,
    },
    {
      done: 'the song is remembered and then alice takes the guide',
      steps: [remember(heardTheSong), aliceTakesTheGuide],
      current: lastAct,
    },
    {
      done: 'alice takes the guide and then the sign is remembered',
      steps: [aliceTakesTheGuide, remember(sawTheSign)],
      current: lastAct,
    },
    {
      done: 'the sign is remembered and another fact, the open gate',
      steps: [remember(sawTheSign), remember('scenario.test.openedTheGate')],
      current: countingAct,
    },
  ])('has $current as the current act after $done', ({ steps, current }) => {
    const { context, state } = aliceInTheHallWithTheGuide()
      .withAct(countingAct, countingActCard)
      .withAct(lastAct, blankAct('last_act'))
      .start();

    const after = stateAfter(context, state, ...steps);

    expect(after.act.current).toBe(current);
  });

  it('waits for another once a player removes the sign from the table before the song is remembered', () => {
    const { context, state } = aliceInTheHallWithTheGuide()
      .withAct(countingAct, countingActCard)
      .withAct(lastAct, blankAct('last_act'))
      .start();
    const noted = stateAfter(context, state, remember(sawTheSign));
    const sign = noted.meta.reminders![0]!;

    const after = stateAfter(
      context,
      noted,
      { type: 'RemoveReminder', reminderId: sign.id },
      remember(heardTheSong),
    );

    expect(after.act.current).toBe(countingAct);
  });

  it('advances the counting act as it turns up with the sign and the song remembered under the act before it', () => {
    const { context, state } = aliceInTheHallWithTheGuide()
      .withAct(waitingAct, blankAct('waiting_act'))
      .withAct(countingAct, countingActCard)
      .withAct(lastAct, blankAct('last_act'))
      .start();

    const after = stateAfter(context, state, remember(sawTheSign), remember(heardTheSong), {
      type: 'Advance',
      deck: 'act',
    });

    expect(state.act.current).toBe(waitingAct);
    expect(after.act.current).toBe(lastAct);
  });
});
