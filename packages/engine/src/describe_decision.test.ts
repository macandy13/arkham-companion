import { optionId } from './ids';
import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  confirmOptions,
  decisionId,
  describeDecision,
  instanceId,
  newGame,
  optionNamed,
  type Decision,
} from './index';

/** The decisions below are about this enemy; only its name matters. */
const swarmOfRatsCard = blankEnemy('rat', { name: 'Swarm of Rats' });
const rats = instanceId('rats');
const { context, state } = newGame().withCard(rats, swarmOfRatsCard, { kind: 'setAside' }).start();

const engage: Decision = {
  id: decisionId('engage:rats'),
  kind: 'chooseInvestigator',
  subject: rats,
  prompt: 'decision.chooseEngagement',
  decider: { kind: 'lead' },
  options: [
    { id: optionId('roland'), label: 'Roland Banks', commands: [] },
    { id: optionId('daisy'), label: 'Daisy Walker', commands: [] },
  ],
};

describe('describeDecision', () => {
  it('asks the question about the subject and lists the options by name', () => {
    expect(describeDecision(context, state, engage)).toEqual(
      'Whom does Swarm of Rats engage? Roland Banks / Daisy Walker [chooseInvestigator]',
    );
  });

  it('words the answers of a confirm decision', () => {
    const advance: Decision = {
      ...engage,
      kind: 'confirm',
      prompt: 'decision.advanceAgenda',
      options: confirmOptions([], rats),
    };

    expect(describeDecision(context, state, advance)).toEqual(
      'Advance agenda Swarm of Rats yes / no [confirm]',
    );
  });

  it('names the test of a skill test and the adjustable count of an option', () => {
    const fight: Decision = {
      ...engage,
      kind: 'skillTestResult',
      prompt: 'decision.fight',
      skillTest: { skill: 'combat', difficulty: 1 },
      options: [
        {
          id: optionId('pass'),
          label: 'decision.pass',
          amounts: { amount: { default: 1, min: 1 } },
          commands: [],
        },
        { id: optionId('fail'), label: 'decision.fail', commands: [] },
      ],
    };

    expect(describeDecision(context, state, fight)).toEqual(
      'Fight Swarm of Rats: combat (1) pass ×1 (1+) / fail [skillTestResult]',
    );
  });

  it('names the upper bound of an adjustable count', () => {
    const investigate: Decision = {
      ...engage,
      kind: 'skillTestResult',
      prompt: 'decision.investigate',
      options: [
        {
          id: optionId('pass'),
          label: 'decision.pass',
          amounts: { amount: { default: 1, min: 1, max: 3 } },
          commands: [],
        },
      ],
    };

    expect(describeDecision(context, state, investigate)).toEqual(
      'Investigate Swarm of Rats: pass ×1 (1–3) [skillTestResult]',
    );
  });

  it('names each named count of an attack of opportunity', () => {
    const attack: Decision = {
      ...engage,
      kind: 'confirm',
      prompt: 'decision.attackOfOpportunity',
      options: [
        {
          id: optionId('attack'),
          label: 'decision.attack',
          amounts: { damage: { default: 1, min: 0 }, horror: { default: 0, min: 0 } },
          commands: [],
        },
        { id: optionId('skip'), label: 'decision.doesNotProvoke', commands: [] },
      ],
    };

    expect(describeDecision(context, state, attack)).toEqual(
      'Attack of opportunity by Swarm of Rats: attack damage ×1 (0+) horror ×0 (0+) / does not provoke [confirm]',
    );
  });

  it.each([
    { prompt: 'decision.retaliate', question: 'Swarm of Rats retaliates:' },
    { prompt: 'decision.alert', question: 'Swarm of Rats attacks after the failed evasion:' },
    { prompt: 'decision.enemyAttack', question: 'Swarm of Rats attacks:' },
  ])('words the attack $prompt', ({ prompt, question }) => {
    const attack: Decision = {
      ...engage,
      kind: 'confirm',
      prompt,
      options: [{ id: optionId('skip'), label: 'decision.attackCancelled', commands: [] }],
    };

    expect(describeDecision(context, state, attack)).toEqual(
      `${question} attack cancelled [confirm]`,
    );
  });

  it.each([
    { prompt: 'decision.chooseEnemyDestination', question: 'Where does Swarm of Rats move?' },
    { prompt: 'decision.chooseLocationToMove', question: 'Where do you move for Swarm of Rats?' },
    { prompt: 'decision.chooseLocationToAttach', question: 'Where does Swarm of Rats attach?' },
    {
      prompt: 'decision.chooseLocationFor',
      question: 'Which location does Swarm of Rats affect?',
    },
  ])('asks for a location for $prompt', ({ prompt, question }) => {
    const destination: Decision = {
      ...engage,
      kind: 'chooseLocation',
      prompt,
      options: [
        { id: optionId('cellar'), label: 'Cellar', commands: [] },
        { id: optionId('attic'), label: 'Attic', commands: [] },
      ],
    };

    expect(describeDecision(context, state, destination)).toEqual(
      `${question} Cellar / Attic [chooseLocation]`,
    );
  });

  it.each([
    { prompt: 'decision.chooseEnemyFor', question: 'Which enemy does Swarm of Rats affect?' },
    { prompt: 'decision.chooseCardFor', question: 'Which card does Swarm of Rats affect?' },
    {
      prompt: 'decision.chooseCardForDeckTop',
      question: 'Which card does Swarm of Rats put on top of the deck?',
    },
    {
      prompt: 'decision.chooseCardForDeckBottom',
      question: 'Which card does Swarm of Rats put on the bottom of the deck?',
    },
    {
      prompt: 'decision.chooseInvestigatorFor',
      question: 'Which investigator does Swarm of Rats affect?',
    },
  ])('asks whom a pick affects for $prompt', ({ prompt, question }) => {
    const pick: Decision = {
      ...engage,
      kind: 'chooseCard',
      prompt,
      options: [
        { id: optionId('left'), label: 'Left', commands: [] },
        { id: optionId('right'), label: 'Right', commands: [] },
      ],
    };

    expect(describeDecision(context, state, pick)).toEqual(`${question} Left / Right [chooseCard]`);
  });

  it('shows the key of a prompt without a sentence', () => {
    const custom: Decision = { ...engage, subject: undefined, prompt: 'decision.chooseCellar' };

    expect(describeDecision(context, state, custom)).toMatch(/^decision\.chooseCellar /);
  });
});

describe('optionNamed', () => {
  it('finds an option by its readable name', () => {
    expect(optionNamed(engage, 'Daisy Walker')?.id).toEqual('daisy');
  });

  it('does not accept the id', () => {
    expect(optionNamed(engage, 'daisy')).toBeUndefined();
  });
});
