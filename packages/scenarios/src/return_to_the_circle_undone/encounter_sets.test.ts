import { describe, expect, it } from 'vitest';
import { encounterSetCode } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS } from './encounter_sets';

describe('Return to The Circle Undone set swaps', () => {
  it.each([
    ['inexorable_fate', 'unspeakable_fate'],
    ['realm_of_death', 'unstable_realm'],
    ['trapped_spirits', 'bloodthirsty_spirits'],
    ['chilling_cold', 'chilling_mists'],
    ['city_of_sins', 'city_of_the_damned'],
    ['witchcraft', 'hexcraft'],
    ['ancient_evils', 'impending_evils'],
    ['spectral_predators', 'spectral_predators'],
  ])('gathers %s as %s', (original, gathered) => {
    const setup = returnToSetup(
      [{ kind: 'buildEncounterDeck', sets: [encounterSetCode(original)] }],
      { setSwaps: RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS },
    );

    expect(setup).toEqual([{ kind: 'buildEncounterDeck', sets: [encounterSetCode(gathered)] }]);
  });
});
