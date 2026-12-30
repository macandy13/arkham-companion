import { describe, expect, it } from 'vitest';
import { theInnsmouthConspiracy } from './campaign';

describe('The Innsmouth Conspiracy campaign definition', () => {
  it('lists the memories the flashbacks recovered as names under Memories Recovered', () => {
    expect(theInnsmouthConspiracy.log.sheets).toEqual([
      { kind: 'nameList', record: 'memoriesRecovered' },
    ]);
  });
});
