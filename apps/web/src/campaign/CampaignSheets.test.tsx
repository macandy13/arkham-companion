// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { campaign, type CampaignLog } from '@arkham/engine';
import { initI18n } from '../i18n';
import { campaignCatalog } from '../scenarios/scenarioCatalog';
import { CampaignSheets } from './CampaignSheets';

describe('CampaignSheets', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('draws a tally sheet as marks named by its count: Yig’s Fury 3', () => {
    // Only the log layout and the text prefix matter here; the rest is any real campaign's.
    const [anyCampaign] = campaignCatalog;
    if (!anyCampaign) throw new Error('No campaign to lay the sheet out in');
    const log: CampaignLog = {
      ...campaign.createEmptyLog(),
      story: { yigsFury: { kind: 'count', value: 3 } },
    };

    render(
      <CampaignSheets
        log={log}
        entry={{
          ...anyCampaign,
          storyKey: 'tallyTest',
          definition: {
            ...anyCampaign.definition,
            log: { notes: [], sheets: [{ kind: 'tally', record: 'yigsFury' }] },
          },
        }}
      />,
    );

    // `tallyTest` has no texts, so the label falls back to the i18n key itself.
    expect(screen.getByRole('img', { name: 'tallyTest.yigsFury: 3' })).toBeTruthy();
  });
});
