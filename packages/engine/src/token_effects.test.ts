import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  blankTreachery,
  eachEnemy,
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
import { investigatorOf, stateAfter } from '../test/utils';
import { answer, takeWounds } from '../test/utils/decisions';

const study = instanceId('study');
const hall = instanceId('hall');
const ghoul = instanceId('ghoul');
const dread = instanceId('dread');
const alice = investigatorId('alice');

/**
 * A reference card whose cultist makes the tester take 1 horror if they fail, and whose tablet
 * deals them 1 damage if there is a Ghoul enemy at their location, both on Easy/Standard.
 */
const reference: ScenarioReference = {
  easyStandard: {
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
  .withInvestigator(alice, {
    locationId: study,
    health: { max: 5, damage: 0 },
    sanity: { max: 5, horror: 0 },
  })
  .withCard(dread, blankTreachery('dread'), threatAreaOf(alice));
const ghoulCard = blankEnemy('ghoul', { traits: [trait('Ghoul')] });

/**
 * Alice's damage and horror once she answers her test with `outcome`, the app having drawn
 * `revealed`, and takes the wounds the tokens deal her.
 */
function woundsAfter(
  table: typeof aliceTested,
  outcome: SkillTestOutcome,
  revealed: readonly ChaosToken[],
) {
  const { context, state } = table.start();
  let after = stateAfter(
    context,
    state,
    {
      type: 'TestSkill',
      investigatorId: alice,
      cardId: dread,
      test: { skill: 'willpower', difficulty: 3 },
      onPass: [],
      onFail: [],
    },
    { ...answer(`test:${dread}`, outcome), revealed },
  );
  // Alice takes each wound the tokens deal her in full, as she has no asset to take a part.
  while (after.pending.some(({ id }) => id === `wounds:${dread}:${alice}`))
    after = stateAfter(context, after, takeWounds(dread, alice));
  const { health, sanity } = investigatorOf(after, alice);
  return { damage: health.damage, horror: sanity.horror };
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
