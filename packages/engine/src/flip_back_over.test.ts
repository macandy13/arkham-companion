import { describe, expect, it } from 'vitest';
import {
  type AbilityCondition,
  blankAct,
  not,
  placeDoomOnAgenda,
  blankAgenda,
  blankLocation,
  changeCounter,
  counterName,
  counterOf,
  decisionId,
  endScenario,
  fixed,
  flipBackOver,
  instanceId,
  leadDecides,
  newGame,
  playingInCampaignMode,
  resolutionId,
  whenAdvanced,
} from './index';
import { makeCampaignLog, rejectionFrom, stateAfter } from '../test/utils';
import { agendaThresholdDecision } from './doom';

const journey = instanceId('journey_to_the_nexus');
const descent = instanceId('the_descent_begins');
const steps = instanceId('steps_of_yoth');
const depth = counterName('Current Depth');

describe('FlipBackOver (Journey to the Nexus, The Depths of Yoth)', () => {
  /** Journey to the Nexus, the only act, whose reverse side flips it back over. */
  const game = newGame()
    .withLocation(steps, blankLocation('steps_of_yoth'), { revealed: true })
    .withAgenda(descent, blankAgenda('the_descent_begins', fixed(3)))
    .withAct(
      journey,
      blankAct('journey_to_the_nexus', { abilities: [whenAdvanced(flipBackOver())] }),
    );

  it('keeps Journey to the Nexus the current act after it advances, though it is the last act', () => {
    const { context, state } = game.start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    expect(after.act.current).toBe(journey);
    expect(after.cards[journey]?.faceUp).toBe(true);
    expect(after.cards[journey]?.zone).toEqual({ kind: 'actDeck' });
    expect(after.meta.ended).toBeUndefined();
    expect(after.meta.flippingBack).toBeUndefined();
  });

  it('flips Journey to the Nexus back over each time it advances', () => {
    const { context, state } = game.start();

    const after = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act' },
    );

    expect(after.act.current).toBe(journey);
    expect(after.meta.ended).toBeUndefined();
  });

  it('asks again for the advance by doom of an agenda flipped back over, face up', () => {
    const { context, state } = newGame()
      .withAgenda(
        descent,
        blankAgenda('the_descent_begins', fixed(3), { abilities: [whenAdvanced(flipBackOver())] }),
      )
      .start();
    const flippedBack = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    const after = stateAfter(context, flippedBack, placeDoomOnAgenda(3));

    expect(after.agenda.current).toBe(descent);
    expect(after.cards[descent]?.faceUp).toBe(true);
    expect(agendaThresholdDecision(context, after)).not.toEqual([]);
  });

  it('holds nothing back when flipped outside an advance: the agenda advances as usual', () => {
    const { context, state } = newGame()
      .withAgenda(descent, blankAgenda('the_descent_begins', fixed(3)))
      .withAgenda(instanceId('yig_awakens'), blankAgenda('yig_awakens', fixed(3)))
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'FlipBackOver', cardId: descent },
      { type: 'Advance', deck: 'agenda' },
    );

    expect(after.agenda.current).toBe(instanceId('yig_awakens'));
  });

  it('rejects flipping back a location', () => {
    const { context, state } = game.start();

    const rejection = rejectionFrom(context, state, { type: 'FlipBackOver', cardId: steps });

    expect(rejection).toEqual({ code: 'notCurrentStageCard', cardId: steps });
  });
});

describe('Journey to the Nexus: R2 at depth 5+ in Campaign Mode, else back over', () => {
  /**
   * The reverse side: "Add 1 resource to the current depth level. If the current depth level is
   * 5+ and you are playing in Campaign Mode, go to (→R2). Otherwise, … Flip this act back over."
   * The depth is checked after the 1 is added.
   */
  /** "If the current depth level is 5+ and you are playing in Campaign Mode". */
  const atTheNexus: AbilityCondition = {
    kind: 'allOf',
    conditions: [{ kind: 'valueOf', value: counterOf(depth), min: 5 }, playingInCampaignMode()],
  };
  const journeyCard = blankAct('journey_to_the_nexus', {
    abilities: [
      whenAdvanced(
        changeCounter(depth, 1),
        leadDecides(decisionId('oneLevelDeeper'), 'oneLevelDeeper', [
          {
            id: 'nexus',
            label: 'nexus',
            when: atTheNexus,
            effects: [endScenario(resolutionId('R2'))],
          },
          {
            id: 'deeper',
            label: 'deeper',
            when: not(atTheNexus),
            effects: [flipBackOver()],
          },
        ]),
      ),
    ],
  });
  const standalone = newGame()
    .withAgenda(descent, blankAgenda('the_descent_begins', fixed(3)))
    .withAct(journey, journeyCard);
  const inCampaign = standalone.withCampaign(makeCampaignLog());

  it.each([
    {
      what: 'goes to R2 at depth 4 + 1 in Campaign Mode',
      game: inCampaign,
      from: 4,
      ended: true,
      act: undefined,
    },
    {
      what: 'flips back at depth 3 + 1 in Campaign Mode',
      game: inCampaign,
      from: 3,
      ended: undefined,
      act: journey,
    },
    {
      what: 'flips back at depth 4 + 1 in a standalone game',
      game: standalone,
      from: 4,
      ended: undefined,
      act: journey,
    },
  ])('$what', ({ game, from, ended, act }) => {
    const { context, state } = game.start();

    const after = stateAfter(
      context,
      state,
      { type: 'ChangeScenarioCounter', name: depth, by: from },
      { type: 'Advance', deck: 'act' },
    );

    expect(after.meta.ended).toBe(ended);
    expect(after.act.current).toBe(act);
  });
});
