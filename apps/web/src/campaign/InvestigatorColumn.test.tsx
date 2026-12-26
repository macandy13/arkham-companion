// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  investigatorCode,
  supplyId,
  type CampaignCommand,
  type CampaignInvestigator,
} from '@arkham/engine';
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

describe('InvestigatorColumn bubbles (Roland: health 9, sanity 5, 4 mental trauma, 4 XP earned, 1 spent, carries a rope)', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const rope = supplyId('rope');
  const provisions = supplyId('provisions');
  const rolandWithRope: CampaignInvestigator = {
    ...roland,
    mentalTrauma: 4,
    xpEarned: 4,
    xpSpent: 1,
    supplies: { [rope]: 1 },
  };

  function show(member: CampaignInvestigator) {
    const onCorrect = vi.fn<(commands: readonly CampaignCommand[]) => void>();
    render(
      <ol>
        <InvestigatorColumn member={member} supplies={[rope, provisions]} onCorrect={onCorrect} />
      </ol>,
    );
    return onCorrect;
  }
  const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  it('writes 1 more spent XP from the experience bubble', () => {
    const onCorrect = show(rolandWithRope);

    tap('Roland Banks · Experience: 3, 4 earned, 1 spent, change');
    tap('Raise Experience spent by 1');

    expect(onCorrect).toHaveBeenCalledWith([
      {
        type: 'AdjustCampaign',
        adjustment: { kind: 'xp', code: roland.code, account: 'spent', delta: 1 },
      },
    ]);
  });

  it('spends no more XP than Roland earned', () => {
    show({ ...rolandWithRope, xpSpent: 4 });

    tap('Roland Banks · Experience: 0, 4 earned, 4 spent, change');

    expect(screen.getByRole('button', { name: 'Raise Experience spent by 1' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('writes 1 mental trauma as AddTrauma, which drives Roland insane at his sanity of 5', () => {
    const onCorrect = show(rolandWithRope);

    tap('Roland Banks · Mental trauma: 4, change');
    tap('Raise Mental trauma by 1');

    expect(onCorrect).toHaveBeenCalledWith([
      { type: 'AddTrauma', code: roland.code, kind: 'mental', amount: 1 },
    ]);
  });

  it("lets a killed Roland's physical trauma pass his health of 9", () => {
    show({ ...rolandWithRope, physicalTrauma: 9, fate: 'killed' });

    tap('Roland Banks · Physical trauma: 9, change');

    expect(screen.getByRole('button', { name: 'Raise Physical trauma by 1' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it("stops a living Roland's mental trauma at his sanity of 5", () => {
    show({ ...rolandWithRope, mentalTrauma: 5 });

    tap('Roland Banks · Mental trauma: 5, change');

    expect(screen.getByRole('button', { name: 'Raise Mental trauma by 1' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('crosses the rope off and writes a provisions in from the supplies bubble', () => {
    const onCorrect = show(rolandWithRope);

    tap('Roland Banks · Supplies: Rope, change');
    tap('Lower Rope by 1');
    tap('Raise Provisions by 1');

    expect(onCorrect.mock.calls).toEqual([
      [[{ type: 'UseSupplies', code: roland.code, supply: rope, count: 1 }]],
      [[{ type: 'GainSupplies', code: roland.code, supply: provisions, count: 1 }]],
    ]);
  });

  it('offers no supplies bubble for a killed Roland, who carries none any more', () => {
    show({ ...rolandWithRope, fate: 'killed' });

    expect(screen.queryByRole('button', { name: /Supplies/ })).toBeNull();
  });
});
