import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  blankTreachery,
  direct,
  eachEnemy,
  forEachPoint,
  instanceId,
  investigatorId,
  newGame,
  takeDamage,
  takeHorror,
  thereAre,
  threatAreaOf,
  trait,
  yourLocation,
  type ChaosToken,
  type ScenarioReference,
  type SkillTestOutcome,
} from './index';
import {
  afterAnsweredTest,
  answer,
  runFrom,
  stateAfter,
  takeWounds,
  tokensOf,
} from '../test/utils';

const study = instanceId('study');
const hall = instanceId('hall');
const ghoul = instanceId('ghoul');
const dread = instanceId('dread');
const omen = instanceId('omen');
const alice = investigatorId('alice');

/**
 * A reference card whose cultist makes the tester take 1 horror if they fail, whose tablet deals
 * them 1 damage if there is a Ghoul enemy at their location, and whose skull deals them 1 damage
 * after a failed test, all on Easy/Standard.
 */
const reference: ScenarioReference = {
  easyStandard: {
    skull: {
      modifier: -2,
      effectKey: 'skull',
      effects: [{ timing: 'afterFailedTest', effects: [takeDamage(1)] }],
    },
    cultist: {
      modifier: -1,
      effectKey: 'cultist',
      effects: [{ timing: 'failed', effects: [takeHorror(1)] }],
    },
    tablet: {
      modifier: -2,
      effectKey: 'tablet',
      effects: [
        {
          timing: 'revealed',
          condition: thereAre(eachEnemy({ trait: trait('Ghoul'), at: yourLocation() }), { min: 1 }),
          effects: [takeDamage(1)],
        },
      ],
    },
  },
  hardExpert: {},
};

/**
 * Alice in the study on Standard, testing her willpower against the treachery in her threat
 * area, with a Ghoul in the hall next door.
 */
const aliceTested = newGame()
  .withDifficulty('standard')
  .withReferenceCard(reference)
  .withLocation(study, blankLocation('study'), { revealed: true })
  .withLocation(hall, blankLocation('hall'), { revealed: true })
  .withConnection(study, hall)
  .withInvestigator(alice, {
    locationId: study,
    health: 5,
    sanity: 5,
  })
  .withCard(dread, blankTreachery('dread'), threatAreaOf(alice));
const ghoulCard = blankEnemy('ghoul', { traits: [trait('Ghoul')] });

/** Alice's damage and horror once she answers her test of `dread` with `outcome`, the app having drawn `revealed`. */
function woundsAfter(
  table: typeof aliceTested,
  outcome: SkillTestOutcome,
  revealed: readonly ChaosToken[],
) {
  const after = afterAnsweredTest(table, { investigator: alice, card: dread, outcome, revealed });
  const { damage, horror } = tokensOf(after, alice);
  return { damage, horror };
}

describe('symbol token effects in a skill test', () => {
  it.each([
    { outcome: 'fail' as const, horror: 1 },
    { outcome: 'pass' as const, horror: 0 },
  ])(
    'makes alice take $horror horror for the cultist token when she answers $outcome',
    ({ outcome, horror }) => {
      expect(woundsAfter(aliceTested, outcome, ['cultist'])).toEqual({ damage: 0, horror });
    },
  );

  it.each([
    { where: 'at her location', at: study, damage: 1 },
    { where: 'in the next room', at: hall, damage: 0 },
  ])(
    'deals alice $damage damage for the tablet token with a Ghoul $where, though she passes',
    ({ at, damage }) => {
      const table = aliceTested.withCard(ghoul, ghoulCard, atLocation(at));

      expect(woundsAfter(table, 'pass', ['tablet'])).toEqual({ damage, horror: 0 });
    },
  );

  it('resolves the effect of each symbol token revealed: the tablet and the cultist on a fail', () => {
    const table = aliceTested.withCard(ghoul, ghoulCard, atLocation(study));

    expect(woundsAfter(table, 'fail', ['tablet', '-1', 'cultist'])).toEqual({
      damage: 1,
      horror: 1,
    });
  });

  it('deals the tablet’s damage before the reaction to the fail, and the cultist’s horror after it', () => {
    /** "After you fail this test: take 2 damage." */
    const omenCard = blankTreachery('omen', {
      abilities: [{ window: { on: 'tested', outcome: 'fail' }, effects: [direct(takeDamage(2))] }],
    });
    const { context, state } = aliceTested
      .withCard(ghoul, ghoulCard, atLocation(study))
      .withCard(omen, omenCard, threatAreaOf(alice))
      .start();
    const asked = stateAfter(context, state, {
      type: 'TestSkill',
      investigatorId: alice,
      cardId: omen,
      test: { skill: 'willpower', difficulty: 3 },
      onPass: [],
      onFail: [],
    });

    let { state: after, events } = runFrom(context, asked, [
      { ...answer(`test:${omen}`, 'fail'), revealed: ['tablet', 'cultist'] },
    ]);
    while (after.pending.some(({ id }) => id === `wounds:${omen}:${alice}`)) {
      const taken = runFrom(context, after, [takeWounds(omen, alice)]);
      after = taken.state;
      events = [...events, ...taken.events];
    }

    const wounds = events.flatMap((event) =>
      event.type === 'TokensChanged' && 'investigatorId' in event
        ? [`${event.token} +${event.delta}`]
        : [],
    );
    expect(wounds).toEqual(['damage +1', 'damage +2', 'horror +1']);
  });

  it.each([
    { outcome: 'fail' as const, steps: ['test ended', 'damage +1'] },
    { outcome: 'pass' as const, steps: ['test ended'] },
  ])(
    'deals alice the skull’s damage only after her failed test ended: $steps on a $outcome',
    ({ outcome, steps }) => {
      const { context, state } = aliceTested.start();
      const asked = stateAfter(context, state, {
        type: 'TestSkill',
        investigatorId: alice,
        cardId: dread,
        test: { skill: 'willpower', difficulty: 3 },
        onPass: [],
        onFail: [],
      });

      let { state: after, events } = runFrom(context, asked, [
        { ...answer(`test:${dread}`, outcome), revealed: ['skull'] },
      ]);
      while (after.pending.some(({ id }) => id === `wounds:${dread}:${alice}`)) {
        const taken = runFrom(context, after, [takeWounds(dread, alice)]);
        after = taken.state;
        events = [...events, ...taken.events];
      }

      const seen = events.flatMap((event) => {
        if (event.type === 'TokensChanged' && 'investigatorId' in event)
          return [`${event.token} +${event.delta}`];
        return event.type === 'SkillTestEnded' ? ['test ended'] : [];
      });
      expect(seen).toEqual(steps);
    },
  );

  it.each<{ name: string; revealed: ChaosToken[]; resolved: ChaosToken[]; horror: number }>([
    {
      name: 'takes 1 horror for an elder sign treated as a cultist',
      revealed: ['elderSign'],
      resolved: ['cultist'],
      horror: 1,
    },
    {
      name: 'takes no horror for a cultist treated as an elder sign',
      revealed: ['cultist'],
      resolved: ['elderSign'],
      horror: 0,
    },
  ])('$name when alice fails', ({ revealed, resolved, horror }) => {
    const after = afterAnsweredTest(aliceTested, {
      investigator: alice,
      card: dread,
      outcome: 'fail',
      revealed,
      resolved,
    });

    expect(tokensOf(after, alice).horror).toBe(horror);
  });

  it('does nothing for a test answered without the tokens drawn in the app', () => {
    expect(woundsAfter(aliceTested, 'fail', [])).toEqual({ damage: 0, horror: 0 });
  });

  it('uses the side of the reference card for the difficulty: none on Hard here', () => {
    expect(woundsAfter(aliceTested.withDifficulty('hard'), 'fail', ['cultist'])).toEqual({
      damage: 0,
      horror: 0,
    });
  });
});

describe('a symbol token effect unless the test is passed by enough', () => {
  /** A reference card whose elder thing makes the tester take 1 horror unless they pass by at least `margin`. */
  const unlessPassedBy = (margin: number): ScenarioReference => ({
    easyStandard: {
      elderThing: {
        modifier: -3,
        effectKey: 'elderThing',
        effects: [{ timing: 'failed', unlessPassedBy: margin, effects: [takeHorror(1)] }],
      },
    },
    hardExpert: {},
  });

  it.each<{
    needs: number;
    answer: string;
    outcome: SkillTestOutcome;
    margin?: number;
    horror: number;
  }>([
    { needs: 2, answer: 'a fail by 3', outcome: 'fail', margin: 3, horror: 1 },
    { needs: 2, answer: 'a pass by 1', outcome: 'pass', margin: 1, horror: 1 },
    { needs: 2, answer: 'a pass by 2', outcome: 'pass', margin: 2, horror: 0 },
    { needs: 1, answer: 'a pass without a margin, counted as by 0', outcome: 'pass', horror: 1 },
  ])(
    'makes alice take $horror horror for an elder thing that needs a pass by $needs on $answer',
    ({ needs, outcome, margin, horror }) => {
      const after = afterAnsweredTest(aliceTested.withReferenceCard(unlessPassedBy(needs)), {
        investigator: alice,
        card: dread,
        outcome,
        revealed: ['elderThing'],
        ...(margin === undefined ? {} : { margin }),
      });

      expect(tokensOf(after, alice).horror).toBe(horror);
    },
  );
});

describe('a symbol token effect for each point the test fails by', () => {
  /** A reference card whose elder thing makes the tester take 1 horror for each point they fail by. */
  const perPoint: ScenarioReference = {
    easyStandard: {
      elderThing: {
        modifier: -3,
        effectKey: 'elderThing',
        effects: [{ timing: 'failed', effects: [forEachPoint(takeHorror(1))] }],
      },
    },
    hardExpert: {},
  };

  it.each<{ answer: string; outcome: SkillTestOutcome; margin?: number; horror: number }>([
    { answer: 'a fail by 3', outcome: 'fail', margin: 3, horror: 3 },
    { answer: 'a fail without a margin, counted as by 1', outcome: 'fail', horror: 1 },
    { answer: 'a pass by 2', outcome: 'pass', margin: 2, horror: 0 },
  ])(
    'makes alice take $horror horror for the elder thing on $answer',
    ({ outcome, margin, horror }) => {
      const after = afterAnsweredTest(aliceTested.withReferenceCard(perPoint), {
        investigator: alice,
        card: dread,
        outcome,
        revealed: ['elderThing'],
        ...(margin === undefined ? {} : { margin }),
      });

      expect(tokensOf(after, alice).horror).toBe(horror);
    },
  );
});
