import type { ScenarioDefinition } from '@arkham/engine';
import { describe, expect, it } from 'vitest';
import {
  heartOfTheEldersPartOne,
  heartOfTheEldersPartTwo,
  returnToTheCityOfArchives,
  theBoundaryBeyond,
  theCityOfArchives,
  theDepthsOfYoth,
  theDoomOfEztli,
  threadsOfFate,
} from '../index';

describe('the bags of The Forgotten Age’s standalone games', () => {
  it('starts The Doom of Eztli with one cultist token and no tablet on Standard', () => {
    expect(theDoomOfEztli.chaosBag.standard).toEqual([
      '+1',
      '0',
      '0',
      '0',
      '-1',
      '-2',
      '-2',
      '-3',
      '-5',
      'skull',
      'skull',
      'elderThing',
      'autoFail',
      'elderSign',
      'cultist',
    ]);
  });

  it.each<{ name: string; scenario: ScenarioDefinition }>([
    { name: 'Threads of Fate', scenario: threadsOfFate },
    { name: 'The Boundary Beyond', scenario: theBoundaryBeyond },
    { name: 'Heart of the Elders, Part 1', scenario: heartOfTheEldersPartOne },
    { name: 'Heart of the Elders, Part 2', scenario: heartOfTheEldersPartTwo },
    { name: 'The City of Archives', scenario: theCityOfArchives },
    { name: 'Return to The City of Archives', scenario: returnToTheCityOfArchives },
    { name: 'The Depths of Yoth', scenario: theDepthsOfYoth },
  ])('starts $name with one cultist and one tablet token on Standard', ({ scenario }) => {
    expect(scenario.chaosBag.standard).toEqual([
      '+1',
      '0',
      '0',
      '0',
      '-1',
      '-2',
      '-2',
      '-3',
      '-5',
      'skull',
      'skull',
      'elderThing',
      'autoFail',
      'elderSign',
      'cultist',
      'tablet',
    ]);
  });

  it('gives The City of Archives the campaign’s number tokens of Hard, with the same symbols', () => {
    expect(theCityOfArchives.chaosBag.hard).toEqual([
      '+1',
      '0',
      '0',
      '-1',
      '-2',
      '-3',
      '-3',
      '-4',
      '-6',
      'skull',
      'skull',
      'elderThing',
      'autoFail',
      'elderSign',
      'cultist',
      'tablet',
    ]);
  });
});
