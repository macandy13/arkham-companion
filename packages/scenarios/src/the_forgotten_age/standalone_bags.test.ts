import {
  cardDbWith,
  investigatorId,
  PlayTable,
  type CardDb,
  type ChaosToken,
  type ScenarioDefinition,
} from '@arkham/engine';
import { describe, expect, it } from 'vitest';
import {
  doomOfEztliCards,
  heartOfTheEldersPartOne,
  heartOfTheEldersPartTwo,
  returnToTheCityOfArchives,
  theBoundaryBeyond,
  theCityOfArchives,
  theDepthsOfYoth,
  theDoomOfEztli,
  shatteredAeons,
  theUntamedWilds,
  turnBackTime,
  threadsOfFate,
  untamedWildsCards,
} from '../index';
import { rolandBanks, zealotInvestigatorCards } from '../investigators';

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

  it.each<{ name: string; scenario: ScenarioDefinition; symbols: ChaosToken[] }>([
    { name: 'The Doom of Eztli', scenario: theDoomOfEztli, symbols: ['cultist'] },
    { name: 'The City of Archives', scenario: theCityOfArchives, symbols: ['cultist', 'tablet'] },
    { name: 'The Depths of Yoth', scenario: theDepthsOfYoth, symbols: ['cultist', 'tablet'] },
  ])(
    'gives $name the campaign’s number tokens of Hard and $symbols on Hard',
    ({ scenario, symbols }) => {
      expect(scenario.chaosBag.hard).toEqual([
        ...['+1', '0', '0', '-1', '-2', '-3', '-3', '-4', '-6'],
        ...['skull', 'skull', 'elderThing', 'autoFail', 'elderSign'],
        ...symbols,
      ]);
    },
  );
});

describe('the supplies of The Forgotten Age’s standalone games', () => {
  const investigators = [{ id: investigatorId('roland'), code: rolandBanks.code }];

  it.each<{ name: string; definition: ScenarioDefinition; cards: CardDb; withoutSupplies?: true }>([
    {
      name: 'has none in The Doom of Eztli, as the guide’s box says',
      definition: theDoomOfEztli,
      cards: doomOfEztliCards,
      withoutSupplies: true,
    },
    {
      name: 'leaves them to the players in The Untamed Wilds, which has no box',
      definition: theUntamedWilds,
      cards: untamedWildsCards,
    },
  ])('$name', ({ definition, cards, withoutSupplies }) => {
    const ctx = { cards: cardDbWith(cards, zealotInvestigatorCards), scenario: definition };

    const table = PlayTable.setUp(ctx, { seed: 1, investigators });

    expect(table.state.meta.withoutSupplies).toBe(withoutSupplies);
  });

  it.each<{ name: string; scenario: ScenarioDefinition }>([
    { name: 'Threads of Fate', scenario: threadsOfFate },
    { name: 'The Boundary Beyond', scenario: theBoundaryBeyond },
    { name: 'Heart of the Elders, Part 1', scenario: heartOfTheEldersPartOne },
    { name: 'Heart of the Elders, Part 2', scenario: heartOfTheEldersPartTwo },
    { name: 'The City of Archives', scenario: theCityOfArchives },
    { name: 'Return to The City of Archives', scenario: returnToTheCityOfArchives },
    { name: 'The Depths of Yoth', scenario: theDepthsOfYoth },
  ])('has none in $name', ({ scenario }) => {
    expect(scenario.standaloneWithoutSupplies).toBe(true);
  });

  it.each<{ name: string; scenario: ScenarioDefinition }>([
    { name: 'Shattered Aeons', scenario: shatteredAeons },
    { name: 'Turn Back Time', scenario: turnBackTime },
  ])('leaves them to the players in $name, which has no box', ({ scenario }) => {
    expect(scenario.standaloneWithoutSupplies).toBeUndefined();
  });
});
