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
import { AdjustInvestigatorDialog } from './AdjustInvestigatorDialog';

const rope = supplyId('rope');
const provisions = supplyId('provisions');

/** Roland (health 9, sanity 5) with 4 XP earned, 1 spent, 4 mental trauma and a rope. */
const roland: CampaignInvestigator = {
  code: investigatorCode('01001'),
  name: 'Roland Banks',
  health: 9,
  sanity: 5,
  physicalTrauma: 0,
  mentalTrauma: 4,
  xpEarned: 4,
  xpSpent: 1,
  fate: 'alive',
  earnedCards: [],
  supplies: { [rope]: 1 },
};

describe('AdjustInvestigatorDialog (Roland: health 9, sanity 5, 4 mental trauma, 4 XP earned, 1 spent, carries a rope)', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  function open(member: CampaignInvestigator, supplies = [rope, provisions]) {
    const onDone = vi.fn<(commands: readonly CampaignCommand[]) => void>();
    render(
      <AdjustInvestigatorDialog
        member={member}
        supplies={supplies}
        busy={false}
        failed={false}
        onDone={onDone}
        onCancel={() => {}}
      />,
    );
    return onDone;
  }
  const stepper = (label: string) => screen.getByRole('region', { name: label });
  const raise = (label: string) =>
    fireEvent.click(within(stepper(label)).getByRole('button', { name: /raise/i }));
  const lower = (label: string) =>
    fireEvent.click(within(stepper(label)).getByRole('button', { name: /lower/i }));
  const done = () => screen.getByRole('button', { name: 'Done' });

  it('starts at what the log holds, with nothing to write yet', () => {
    open(roland);

    expect(within(stepper('Experience earned')).getByText('4')).toBeTruthy();
    expect(within(stepper('Experience spent')).getByText('1')).toBeTruthy();
    expect(within(stepper('Rope')).getByText('1')).toBeTruthy();
    expect(done()).toHaveProperty('disabled', true);
  });

  it('writes 2 more spent XP, a rope crossed off and a provisions written in', () => {
    const onDone = open(roland);

    raise('Experience spent');
    raise('Experience spent');
    lower('Rope');
    raise('Provisions');
    fireEvent.click(done());

    expect(onDone).toHaveBeenCalledWith([
      {
        type: 'AdjustCampaign',
        adjustment: { kind: 'xp', code: roland.code, account: 'spent', delta: 2 },
      },
      { type: 'UseSupplies', code: roland.code, supply: rope, count: 1 },
      { type: 'GainSupplies', code: roland.code, supply: provisions, count: 1 },
    ]);
  });

  it('spends no more XP than Roland earned', () => {
    open({ ...roland, xpSpent: 4 });

    expect(
      within(stepper('Experience spent')).getByRole('button', { name: /raise/i }),
    ).toHaveProperty('disabled', true);
  });

  it('says Roland goes insane when his mental trauma reaches his sanity of 5, and stops there', () => {
    open(roland);

    raise('Mental trauma');

    expect(within(stepper('Mental trauma')).getByText('insane')).toBeTruthy();
    expect(within(stepper('Mental trauma')).getByRole('button', { name: /raise/i })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('offers no supplies for a killed Roland, who carries none any more', () => {
    open({ ...roland, fate: 'killed' });

    expect(screen.queryByRole('group', { name: 'Supplies' })).toBeNull();
  });
});
