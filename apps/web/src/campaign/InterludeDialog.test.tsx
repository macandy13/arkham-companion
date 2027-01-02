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
import { theForgottenAge } from '@arkham/scenarios';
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
    fireEvent.click(shop.getByRole('button', { name: 'Raise the Provisions' }));
    fireEvent.click(shop.getByRole('button', { name: 'Raise the Provisions' }));
    expect(screen.getByText('Roland Banks: 5 of 10 supply points left')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Write into the log' }));

    expect(written).toEqual([
      [
        { type: 'GainSupplies', code: roland, supply: provisions, count: 2 },
        { type: 'GainSupplies', code: roland, supply: rope, count: 1 },
      ],
    ]);
  });
});

describe('InterludeDialog walking through Expedition’s End (Roland recovered the relic)', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const expeditionsEnd = theForgottenAge.interludes?.find(
    ({ id }) => id === interludeId('expeditions-end'),
  );
  const relicRecovered: CampaignLog = {
    ...rolandAlone,
    story: { investigatorsRecoveredTheRelic: { kind: 'flag', value: true } },
  };
  const open = () => {
    const written: CampaignCommand[][] = [];
    if (!expeditionsEnd) throw new Error('The Forgotten Age has no Expedition’s End.');
    render(
      <InterludeDialog
        log={relicRecovered}
        interlude={expeditionsEnd}
        storyKey="story.theForgottenAge"
        busy={false}
        failed={false}
        onWrite={(commands) => written.push([...commands])}
        onLater={() => {}}
      />,
    );
    return written;
  };
  const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  const hideIt = () =>
    fireEvent.click(screen.getByRole('radio', { name: /hide it with Harlan Earnstone/ }));
  const reads = (heading: string, page: number) =>
    screen.getByText(`Read ${heading} aloud from page ${page} of the campaign guide.`);

  it('asks where the relic goes right after the first section', () => {
    open();

    expect(reads('Expedition’s End 1', 10)).toBeTruthy();
    expect(screen.getByRole('radio', { name: /give it to Alejandro/ })).toBeTruthy();
  });

  it('goes on with the section the answer picks, then the last one, then what it writes', () => {
    const written = open();

    hideIt();
    next();
    expect(reads('Expedition’s End 3', 11)).toBeTruthy();
    next();
    expect(reads('Expedition’s End 4', 11)).toBeTruthy();
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Write into the log' }));

    expect(written).toHaveLength(1);
  });

  it('asks the question again, still on the answer given, when going back to its section', () => {
    open();

    hideIt();
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(reads('Expedition’s End 1', 10)).toBeTruthy();
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: /hide it with Harlan Earnstone/ })
        .checked,
    ).toBe(true);
  });
});

describe('InterludeDialog with two questions and no guide sections', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const question = (key: string): InterludeDefinition['steps'][number] => ({
    kind: 'decide',
    questionKey: key,
    options: [
      { labelKey: 'yes', steps: [] },
      { labelKey: 'no', steps: [] },
    ],
  });
  const twoQuestions: InterludeDefinition = {
    id: interludeId('two-questions'),
    steps: [question('first question'), question('second question')],
  };

  it('takes only the last answer back from the last page', () => {
    render(
      <InterludeDialog
        log={rolandAlone}
        interlude={twoQuestions}
        storyKey={undefined}
        busy={false}
        failed={false}
        onWrite={() => {}}
        onLater={() => {}}
      />,
    );
    const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    next();
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByRole('group', { name: 'second question' })).toBeTruthy();
  });
});

describe('InterludeDialog walking through Those Held Captive (2 tablet tokens, Alejandro rescued)', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const thoseHeldCaptive = theForgottenAge.interludes?.find(
    ({ id }) => id === interludeId('those-held-captive'),
  );
  const alejandroRescued: CampaignLog = {
    ...rolandAlone,
    chaosBag: ['tablet', 'tablet'],
    story: { rescuedAlejandro: { kind: 'flag', value: true } },
  };

  it('asks about The Custodian again when going back from the section its answer picked', () => {
    if (!thoseHeldCaptive) throw new Error('The Forgotten Age has no Those Held Captive.');
    render(
      <InterludeDialog
        log={alejandroRescued}
        interlude={thoseHeldCaptive}
        storyKey="story.theForgottenAge"
        busy={false}
        failed={false}
        onWrite={() => {}}
        onLater={() => {}}
      />,
    );
    const controlled = () =>
      screen.getByRole<HTMLInputElement>('radio', { name: /an investigator controlled/ });

    fireEvent.click(controlled());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      screen.getByText('Read A Mind Recovered aloud from page 28 of the campaign guide.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(controlled().checked).toBe(true);
  });
});
