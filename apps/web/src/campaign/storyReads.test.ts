import { beforeAll, describe, expect, it } from 'vitest';
import i18next from 'i18next';
import {
  campaign,
  cardCode,
  investigatorCode,
  mapId,
  type CampaignLog,
  type SetAsideKeysStep,
  type StoryRead,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { storyReadLines } from './storyReads';

/** A Zealot log of two investigators, which is all the lines read of it. */
const twoInvestigators: CampaignLog = {
  ...campaign.createEmptyLog(),
  investigators: [
    {
      code: investigatorCode('01001'),
      name: 'Roland Banks',
      health: 9,
      sanity: 5,
      physicalTrauma: 0,
      mentalTrauma: 0,
      xpEarned: 0,
      xpSpent: 0,
      fate: 'alive',
      earnedCards: [],
    },
    {
      code: investigatorCode('01002'),
      name: 'Daisy Walker',
      health: 5,
      sanity: 9,
      physicalTrauma: 0,
      mentalTrauma: 0,
      xpEarned: 0,
      xpSpent: 0,
      fate: 'alive',
      earnedCards: [],
    },
  ],
};
const ghoulPriest = cardCode('01116');
const theArkhamWoods = cardCode('01143');
/** A map cell whose location a shuffled deck deals, so the setup cannot name it beforehand. */
const dealtRoadCell = { mapId: mapId('road'), at: { column: 0, row: 0 } };
const rivertown = cardCode('01125');
const easttown = cardCode('01132');
const linesOf = (reads: readonly StoryRead[]) =>
  storyReadLines(
    i18next.t,
    (key) => i18next.exists(key),
    'story.nightOfTheZealot',
    twoInvestigators,
    reads,
  );

describe('storyReadLines', () => {
  beforeAll(async () => {
    await initI18n('en');
  });

  it("writes the log's note for a flag and what the setup does for it", () => {
    expect(
      linesOf([
        {
          condition: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
          holds: true,
          steps: [{ kind: 'shuffleIntoEncounterDeck', codes: [ghoulPriest] }],
        },
      ]),
    ).toEqual([
      {
        entry: 'The Ghoul Priest is still out there.',
        effects: ['Ghoul Priest is shuffled into the encounter deck'],
      },
    ]);
  });

  it('words a step the players do by hand: "It was past midnight" has each player discard 2 cards', () => {
    expect(
      linesOf([
        {
          condition: { kind: 'flag', key: 'itIsPastMidnight', value: true },
          holds: true,
          steps: [{ kind: 'byHand', textKey: 'scenario.theDevourerBelow.setup.pastMidnight' }],
        },
      ]),
    ).toEqual([
      {
        entry: 'It was past midnight.',
        effects: ['Each player discards 2 random cards from their opening hand.'],
      },
    ]);
  });

  it('counts the names under a list heading for doom on The Arkham Woods', () => {
    expect(
      linesOf([
        {
          condition: { kind: 'atLeastNames', key: 'cultistsWhoGotAway', count: 3 },
          holds: true,
          steps: [{ kind: 'placeTokens', target: theArkhamWoods, token: 'doom', amount: 1 }],
        },
      ]),
    ).toEqual([
      {
        entry: 'At least 3 names under “Cultists Who Got Away”.',
        effects: ['1 doom on The Arkham Woods'],
      },
    ]);
  });

  it('words fewer than 4 marks under Yig’s Fury, its heading registered here', () => {
    // The Forgotten Age's texts arrive with its scenarios in the app; the heading is all this reads,
    // and the step is any by-hand line: only the entry's wording is checked.
    i18next.addResourceBundle(
      'en',
      'translation',
      { story: { theForgottenAge: { yigsFury: "Yig's Fury" } } },
      true,
      false,
    );
    expect(
      storyReadLines(
        i18next.t,
        (key) => i18next.exists(key),
        'story.theForgottenAge',
        twoInvestigators,
        [
          {
            condition: { kind: 'atLeastCount', key: 'yigsFury', count: 4 },
            holds: false,
            steps: [{ kind: 'byHand', textKey: 'scenario.theDevourerBelow.setup.pastMidnight' }],
          },
        ],
      ),
    ).toEqual([
      {
        entry: "Fewer than 4 marks under “Yig's Fury”.",
        effects: ['Each player discards 2 random cards from their opening hand.'],
      },
    ]);
  });

  it.each([
    {
      step: 'investigatorsStartWith',
      steps: [{ kind: 'investigatorsStartWith', clues: 1 }],
      effect: 'Each investigator begins with 1 clue',
    },
    {
      step: 'spawnAtRandom',
      steps: [
        {
          kind: 'spawnAtRandom',
          codes: [ghoulPriest, ghoulPriest],
          count: 2,
          at: [theArkhamWoods],
        },
      ],
      effect:
        '2 of Ghoul Priest, picked at random, spawn each at a different one of The Arkham Woods',
    },
    {
      step: 'removeFromGame',
      steps: [{ kind: 'removeFromGame', codes: [ghoulPriest] }],
      effect: 'Ghoul Priest is removed from the game',
    },
    {
      step: 'removeChaosTokens',
      steps: [{ kind: 'removeChaosTokens', tokens: ['cultist', 'tablet'], lasts: 'campaign' }],
      effect: 'All Cultist, Tablet tokens leave the chaos bag for the campaign',
    },
  ] as { step: string; steps: StoryRead['steps']; effect: string }[])(
    'words a $step step',
    ({ steps, effect }) => {
      expect(
        linesOf([
          {
            condition: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
            holds: true,
            steps,
          },
        ]),
      ).toEqual([{ entry: 'The Ghoul Priest is still out there.', effects: [effect] }]);
    },
  );

  it.each([
    { step: 'spawn', steps: [{ kind: 'spawn', code: ghoulPriest, at: dealtRoadCell }] },
    {
      step: 'spawnAtRandom',
      steps: [
        {
          kind: 'spawnAtRandom',
          codes: [ghoulPriest, ghoulPriest],
          count: 2,
          at: [dealtRoadCell, theArkhamWoods],
        },
      ],
    },
  ] as { step: string; steps: StoryRead['steps'] }[])(
    'leaves out a read whose $step goes to a map cell, whose location is drawn at random',
    ({ steps }) => {
      expect(
        linesOf([
          {
            condition: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
            holds: true,
            steps,
          },
        ]),
      ).toEqual([]);
    },
  );

  it("names the chaos tokens a step adds on the log's difficulty, Hard", () => {
    const onHard: CampaignLog = { ...twoInvestigators, difficulty: 'hard' };

    const lines = storyReadLines(
      i18next.t,
      (key) => i18next.exists(key),
      'story.nightOfTheZealot',
      onHard,
      [
        {
          condition: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
          holds: true,
          steps: [
            {
              kind: 'addChaosTokens',
              tokens: { easy: ['skull'], standard: ['skull'], hard: ['tablet'], expert: ['skull'] },
            },
          ],
        },
      ],
    );

    expect(lines).toEqual([
      {
        entry: 'The Ghoul Priest is still out there.',
        effects: ['Tablet goes into the chaos bag'],
      },
    ]);
  });

  it('names the locations a step starts partially flooded', () => {
    const lines = linesOf([
      {
        condition: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
        holds: true,
        steps: [{ kind: 'flood', codes: [theArkhamWoods], level: 'partial' }],
      },
    ]);

    expect(lines[0]?.effects).toEqual(['The Arkham Woods starts partially flooded']);
  });

  it('counts the barriers a step places between the locations', () => {
    const lines = linesOf([
      {
        condition: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
        holds: true,
        steps: [
          {
            kind: 'placeBarriers',
            barriers: [
              { between: [theArkhamWoods, rivertown], count: 3 },
              { between: [rivertown, easttown], count: 1 },
            ],
          },
        ],
      },
    ]);

    expect(lines[0]?.effects).toEqual(['4 barriers go between the locations']);
  });

  it('names the cards a step puts into the victory display', () => {
    const lines = linesOf([
      {
        condition: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
        holds: true,
        steps: [{ kind: 'victoryDisplay', codes: [ghoulPriest] }],
      },
    ]);

    expect(lines[0]?.effects).toEqual(['Ghoul Priest goes to the victory display']);
  });

  it.each<{ step: SetAsideKeysStep; effect: string }>([
    {
      step: { kind: 'setAsideKeys', keys: ['skull'] },
      effect: 'Skull tokens from the collection are set aside as keys',
    },
    {
      step: { kind: 'setAsideKeys', keys: ['blue', 'green'] },
      effect: 'The Blue, Green keys are set aside face up',
    },
    {
      step: { kind: 'setAsideKeys', keys: ['red', 'purple'], faceDown: true },
      effect:
        'The Red, Purple keys are set aside face down, shuffled so nobody knows which is which',
    },
    {
      step: { kind: 'setAsideKeys', keys: ['blue'], takenByChoice: true },
      effect: 'An investigator of your choice takes control of the Blue key',
    },
    {
      step: { kind: 'setAsideKeys', keys: ['blue', 'red'], takenByChoice: true },
      effect: 'For each of the Blue, Red keys, an investigator of your choice takes control of it',
    },
  ])('words setting aside the $step.keys keys as "$effect"', ({ step, effect }) => {
    const lines = linesOf([
      {
        condition: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
        holds: true,
        steps: [step],
      },
    ]);

    expect(lines[0]?.effects).toEqual([effect]);
  });

  it.each<{ inPursuit: true | undefined; effect: string }>([
    { inPursuit: undefined, effect: 'Ghoul Priest is set aside' },
    { inPursuit: true, effect: 'Ghoul Priest starts in the pursuit area' },
  ])('words a set-aside step with inPursuit $inPursuit as "$effect"', ({ inPursuit, effect }) => {
    const lines = linesOf([
      {
        condition: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
        holds: true,
        steps: [{ kind: 'setAside', codes: [ghoulPriest], ...(inPursuit && { inPursuit }) }],
      },
    ]);

    expect(lines[0]?.effects).toEqual([effect]);
  });

  it.each([
    [
      'a read that takes no step',
      {
        condition: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
        holds: false,
        steps: [],
      },
    ],
    [
      'a flag side the log page has no note for',
      {
        condition: { kind: 'flag', key: 'ghoulPriestStillAlive', value: true },
        holds: false,
        steps: [{ kind: 'setAside', codes: [ghoulPriest] }],
      },
    ],
    [
      'a step the players need no word on',
      {
        condition: { kind: 'listsName', key: 'cultistsWhoGotAway', name: 'Ruth Turner' },
        holds: true,
        steps: [{ kind: 'shuffle', zone: { kind: 'encounterDeck' } }],
      },
    ],
  ] as [string, StoryRead][])('leaves out %s', (_, read) => {
    expect(linesOf([read])).toEqual([]);
  });
});
