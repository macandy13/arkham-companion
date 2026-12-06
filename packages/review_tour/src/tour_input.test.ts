import { describe, expect, it } from 'vitest';
import { splitTitle } from './tour_input.ts';

describe('splitTitle', () => {
  it.each([
    [
      'feat(web): draw a weakness (ME.26c)',
      { headline: 'Draw a weakness', labels: ['feat(web)', 'ME.26c'] },
    ],
    [
      'refactor(engine): one DealEnemyAttack',
      { headline: 'One DealEnemyAttack', labels: ['refactor(engine)'] },
    ],
    ['docs: rules for aloof', { headline: 'Rules for aloof', labels: ['docs'] }],
    ['Update the readme', { headline: 'Update the readme', labels: [] }],
  ])('splits %s', (title, split) => {
    expect(splitTitle(title)).toEqual(split);
  });
});
