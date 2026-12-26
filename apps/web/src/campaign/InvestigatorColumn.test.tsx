// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { investigatorCode, supplyId, type CampaignInvestigator } from '@arkham/engine';
import { initI18n } from '../i18n';
import { InvestigatorColumn } from './CampaignScreen';

/** Roland with 2 provisions and a rope, his map crossed off (none left). */
const roland: CampaignInvestigator = {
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
  supplies: { [supplyId('provisions')]: 2, [supplyId('rope')]: 1, [supplyId('map')]: 0 },
};

describe('InvestigatorColumn', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** The value written under the label `label` in the column. */
  const field = (label: string) =>
    within(screen.getByRole('listitem')).getByText(label).nextElementSibling?.textContent;

  it('lists the supplies Roland still carries in a campaign with supplies', () => {
    render(
      <ol>
        <InvestigatorColumn
          member={roland}
          supplies={[supplyId('provisions'), supplyId('rope'), supplyId('map')]}
        />
      </ol>,
    );

    expect(field('Supplies')).toBe('Provisions ×2, Rope');
  });

  it('has no Supplies field in a campaign without them', () => {
    render(
      <ol>
        <InvestigatorColumn member={roland} supplies={[]} />
      </ol>,
    );

    expect(within(screen.getByRole('listitem')).queryByText('Supplies')).toBeNull();
  });
});
