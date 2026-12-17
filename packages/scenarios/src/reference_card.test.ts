import { describe, expect, it } from 'vitest';
import { referenceCard } from './reference_card';

describe('referenceCard', () => {
  it('keys each printed token by the scenario, side and token', () => {
    const reference = referenceCard('theGathering', {
      easyStandard: {
        skull: { kind: 'minusX', x: { kind: 'doomInPlay' } },
        cultist: -1,
      },
      hardExpert: { cultist: null },
    });

    expect(reference).toEqual({
      easyStandard: {
        skull: {
          counted: { kind: 'minusX', x: { kind: 'doomInPlay' } },
          effectKey: 'scenario.theGathering.reference.easyStandard.skull',
        },
        cultist: {
          modifier: -1,
          effectKey: 'scenario.theGathering.reference.easyStandard.cultist',
        },
      },
      hardExpert: {
        cultist: { effectKey: 'scenario.theGathering.reference.hardExpert.cultist' },
      },
    });
  });
});
