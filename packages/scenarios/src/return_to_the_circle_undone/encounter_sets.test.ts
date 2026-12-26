import { describe, expect, it } from 'vitest';
import { encounterSetCode } from '@arkham/engine';
import { returnToSets } from './encounter_sets';

describe('returnToSets', () => {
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
    expect(returnToSets([encounterSetCode(original)])).toEqual([encounterSetCode(gathered)]);
  });
});
