// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  campaign,
  campaignDefinitionId,
  campaignId,
  interludeId,
  investigatorCode,
  scenarioId,
  supplyId,
  type CampaignCommand,
  type CampaignLog,
  type InterludeDefinition,
  type SupplyShop,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { InterludeDialog } from './InterludeDialog';

const roland = investigatorCode('01001');
const provisions = supplyId('provisions');
const rope = supplyId('rope');
const map = supplyId('map');

/** Roland alone, before the first scenario, so he has 10 points to spend. */
const rolandAlone: CampaignLog = {
  ...campaign.createEmptyLog(),
  campaignId: campaignId('expedition'),
  definitionId: campaignDefinitionId('expedition'),
  investigators: [
    {
      code: roland,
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
  ],
  scenarioIds: [scenarioId('first_scenario')],
};

/** Provisions at 1 point (more than once), rope and a map at 3 points each. */
const prologueShop: SupplyShop = {
  points: [10, 7, 5, 4],
  offers: [
    { supply: provisions, cost: 1, repeatable: true },
    { supply: rope, cost: 3 },
    { supply: map, cost: 3 },
  ],
};
const prologue: InterludeDefinition = {
  id: interludeId('prologue'),
  steps: [{ kind: 'supplyShop', shop: prologueShop }],
};

describe('InterludeDialog with a supply shop', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const openShop = () => {
    const written: CampaignCommand[][] = [];
    render(
      <InterludeDialog
        log={rolandAlone}
        interlude={prologue}
        storyKey={undefined}
        busy={false}
        failed={false}
        onWrite={(commands) => written.push([...commands])}
        onLater={() => {}}
      />,
    );
    return { shop: within(screen.getByRole('group', { name: /^Roland Banks:/ })), written };
  };

  it('writes the rope and 2 provisions Roland bought, 5 of his 10 points left unspent', () => {
    const { shop, written } = openShop();

    fireEvent.click(shop.getByRole('checkbox', { name: /^Rope/ }));
    fireEvent.click(shop.getByRole('button', { name: 'One Provisions more' }));
    fireEvent.click(shop.getByRole('button', { name: 'One Provisions more' }));
    expect(screen.getByText('Roland Banks: 5 of 10 supply points left')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Write into the log' }));

    expect(written).toEqual([
      [
        { type: 'GainSupplies', code: roland, supply: provisions, count: 2 },
        { type: 'GainSupplies', code: roland, supply: rope, count: 1 },
      ],
    ]);
  });

  it('can’t buy the map once rope and 5 provisions leave 2 points', () => {
    const { shop } = openShop();

    fireEvent.click(shop.getByRole('checkbox', { name: /^Rope/ }));
    for (let i = 0; i < 5; i += 1)
      fireEvent.click(shop.getByRole('button', { name: 'One Provisions more' }));

    expect(shop.getByRole('checkbox', { name: /^Map/ })).toHaveProperty('disabled', true);
  });
});
