import {
  campaignDefinitionId,
  encounterSetCode,
  interludeId,
  scenarioId,
  type CampaignDefinition,
} from '@arkham/engine';
import { describe, expect, it } from 'vitest';
import { returnToCampaign, returnToSetup } from './return_to';

describe('returnToCampaign', () => {
  const first = scenarioId('first');
  const second = scenarioId('second');
  const third = scenarioId('third');
  const returnToFirst = scenarioId('return-to-first');
  const returnToSecond = scenarioId('return-to-second');
  const prologue = { id: interludeId('prologue'), steps: [] };
  /**
   * A campaign of three scenarios with a prologue, an interlude after the first and one after
   * whichever of the first two is played second; the Return to box replaces the first two only.
   */
  const original: CampaignDefinition = {
    id: campaignDefinitionId('original'),
    scenarios: [first, second, third],
    chaosBag: { easy: ['0'], standard: ['0'], hard: ['0'], expert: ['0'] },
    interludes: [
      prologue,
      { id: interludeId('after_first'), afterScenario: first, steps: [] },
      { id: interludeId('after_both'), afterScenario: [first, second], steps: [] },
    ],
    log: { notes: [], sheets: [] },
  };
  const versions = new Map([
    [first, returnToFirst],
    [second, returnToSecond],
  ]);

  it('plays the Return to versions in the campaign order, keeping a scenario the box leaves alone', () => {
    const returnTo = returnToCampaign(original, campaignDefinitionId('return_to'), versions);

    expect(returnTo.id).toBe('return_to');
    expect(returnTo.scenarios).toEqual([returnToFirst, returnToSecond, third]);
  });

  it("keeps the campaign's chaos bag and log", () => {
    const returnTo = returnToCampaign(original, campaignDefinitionId('return_to'), versions);

    expect(returnTo.chaosBag).toEqual({
      easy: ['0'],
      standard: ['0'],
      hard: ['0'],
      expert: ['0'],
    });
    expect(returnTo.log).toEqual({ notes: [], sheets: [] });
  });

  it('reads each interlude after the Return to version of the scenario it followed', () => {
    const returnTo = returnToCampaign(original, campaignDefinitionId('return_to'), versions);

    expect(returnTo.interludes).toEqual([
      prologue,
      { id: interludeId('after_first'), afterScenario: returnToFirst, steps: [] },
      { id: interludeId('after_both'), afterScenario: [returnToFirst, returnToSecond], steps: [] },
    ]);
  });
});

describe('returnToSetup', () => {
  const originalSet = encounterSetCode('original_set');
  const newSet = encounterSetCode('new_set');
  const keptSet = encounterSetCode('kept_set');
  const scenarioSet = encounterSetCode('return_to_scenario_set');
  const setSwaps = new Map([[originalSet, newSet]]);

  it('swaps the box sets and adds the scenario set in an encounter deck nested in a branch', () => {
    const setup = returnToSetup(
      [
        {
          kind: 'when',
          condition: { kind: 'players', atLeast: 2 },
          then: [{ kind: 'buildEncounterDeck', sets: [originalSet, keptSet] }],
        },
      ],
      { setSwaps, addedSets: [scenarioSet] },
    );

    expect(setup).toEqual([
      {
        kind: 'when',
        condition: { kind: 'players', atLeast: 2 },
        then: [{ kind: 'buildEncounterDeck', sets: [newSet, keptSet, scenarioSet] }],
      },
    ]);
  });

  it("hands the scenario's own change the deck with the box's sets already in place", () => {
    const seen: unknown[] = [];
    returnToSetup([{ kind: 'buildEncounterDeck', sets: [originalSet] }], {
      setSwaps,
      change: (step) => {
        seen.push(step);
        return [step];
      },
    });

    expect(seen).toEqual([{ kind: 'buildEncounterDeck', sets: [newSet] }]);
  });
});
