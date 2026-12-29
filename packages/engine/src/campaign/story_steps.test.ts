import { describe, expect, it } from 'vitest';
import { byHand, logSays, no, record, victoryXp } from './story_steps';

describe('story step factories', () => {
  it.each([
    {
      step: record('story.houseBurned'),
      literal: { kind: 'record', key: 'story.houseBurned', value: { kind: 'flag', value: true } },
    },
    {
      step: record('story.houseBurned', no),
      literal: { kind: 'record', key: 'story.houseBurned', value: { kind: 'flag', value: false } },
    },
    {
      step: logSays('story.houseBurned'),
      literal: { kind: 'story', story: { kind: 'flag', key: 'story.houseBurned', value: true } },
    },
    {
      step: victoryXp(),
      literal: { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
    },
    {
      step: victoryXp(2),
      literal: { kind: 'awardXp', to: 'each', amount: 2, victoryDisplay: true },
    },
    {
      step: byHand('scenario.example.upgradeDecks'),
      literal: { kind: 'byHand', textKey: 'scenario.example.upgradeDecks' },
    },
  ])('writes $literal.kind as the step literal', ({ step, literal }) => {
    expect(step).toEqual(literal);
  });
});
