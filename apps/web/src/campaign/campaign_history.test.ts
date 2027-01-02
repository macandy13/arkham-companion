import { describe, expect, it } from 'vitest';
import { cardCode, investigatorCode, type CampaignEvent } from '@arkham/engine';
import { mergeSharedXp } from './campaign_history';

const roland = investigatorCode('roland');
const daisy = investigatorCode('daisy');
const priestsVictory = {
  printed: 0,
  victory: [{ card: cardCode('ghoul_priest'), points: 2 }],
  perCard: 0,
};

describe('mergeSharedXp', () => {
  it.each<{ case: string; events: CampaignEvent[]; merged: unknown[] }>([
    {
      case: 'merges awards of the same amount and sources',
      events: [
        { type: 'XpChanged', code: roland, account: 'earned', delta: 2, from: priestsVictory },
        { type: 'XpChanged', code: daisy, account: 'earned', delta: 2, from: priestsVictory },
      ],
      merged: [{ codes: [roland, daisy], amount: 2, from: priestsVictory }],
    },
    {
      case: 'keeps awards of different amounts apart',
      events: [
        { type: 'XpChanged', code: roland, account: 'earned', delta: 2 },
        { type: 'XpChanged', code: daisy, account: 'earned', delta: 3 },
      ],
      merged: [
        { codes: [roland], amount: 2 },
        { codes: [daisy], amount: 3 },
      ],
    },
    {
      case: 'keeps an award with sources apart from one without',
      events: [
        { type: 'XpChanged', code: roland, account: 'earned', delta: 2, from: priestsVictory },
        { type: 'XpChanged', code: daisy, account: 'earned', delta: 2 },
      ],
      merged: [
        { codes: [roland], amount: 2, from: priestsVictory },
        { codes: [daisy], amount: 2 },
      ],
    },
    {
      case: 'leaves spent and lost experience as events',
      events: [
        { type: 'XpChanged', code: roland, account: 'spent', delta: 2 },
        { type: 'XpChanged', code: daisy, account: 'earned', delta: -1 },
      ],
      merged: [
        { type: 'XpChanged', code: roland, account: 'spent', delta: 2 },
        { type: 'XpChanged', code: daisy, account: 'earned', delta: -1 },
      ],
    },
  ])('$case', ({ events, merged }) => {
    expect(mergeSharedXp(events)).toEqual(merged);
  });
});
