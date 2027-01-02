// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { campaign, type CampaignLog, type StoryValue } from '@arkham/engine';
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

  it.each([
    { action: 'raises Yig’s Fury to 4', button: 'Raise tallyTest.yigsFury by 1', count: 4 },
    { action: 'lowers Yig’s Fury to 2', button: 'Lower tallyTest.yigsFury by 1', count: 2 },
  ])('$action from 3 in the − / + bubble its marks open', ({ button, count }) => {
    const [anyCampaign] = campaignCatalog;
    if (!anyCampaign) throw new Error('No campaign to lay the sheet out in');
    const onWrite = vi.fn<(key: string, value: StoryValue) => Promise<void>>(() =>
      Promise.resolve(),
    );
    render(
      <CampaignSheets
        log={{ ...campaign.createEmptyLog(), story: { yigsFury: { kind: 'count', value: 3 } } }}
        entry={{
          ...anyCampaign,
          storyKey: 'tallyTest',
          definition: {
            ...anyCampaign.definition,
            log: { notes: [], sheets: [{ kind: 'tally', record: 'yigsFury' }] },
          },
        }}
        onWrite={onWrite}
      />,
    );

    // `tallyTest` has no texts, so the sheet's name falls back to the i18n key itself.
    fireEvent.click(screen.getByRole('button', { name: 'tallyTest.yigsFury: 3, change' }));
    fireEvent.click(screen.getByRole('button', { name: button }));

    expect(onWrite).toHaveBeenCalledWith('yigsFury', { kind: 'count', value: count });
  });

  describe('hand-written notes on a log with the line "We found the key" and the tally "Doubt" at 2', () => {
    const log: CampaignLog = {
      ...campaign.createEmptyLog(),
      story: {
        [campaign.handWrittenRecord('We found the key')]: { kind: 'flag', value: true },
        [campaign.handWrittenRecord('Doubt')]: { kind: 'count', value: 2 },
      },
    };
    function open() {
      const [anyCampaign] = campaignCatalog;
      if (!anyCampaign) throw new Error('No campaign to lay the notes out in');
      const onWrite = vi.fn<(key: string, value: StoryValue) => Promise<void>>(() =>
        Promise.resolve(),
      );
      render(
        <CampaignSheets
          log={log}
          entry={{
            ...anyCampaign,
            definition: { ...anyCampaign.definition, log: { notes: [], sheets: [] } },
          }}
          onWrite={onWrite}
        />,
      );
      return onWrite;
    }
    const entry = () => screen.getByRole('textbox', { name: 'New entry' });

    it.each([
      {
        action: 'writes a new line',
        words: 'Leo found the relic',
        button: 'Write',
        text: 'Leo found the relic',
        value: { kind: 'flag', value: true },
      },
      {
        action: 'starts a tally at 1',
        words: 'Conviction',
        button: 'Tally',
        text: 'Conviction',
        value: { kind: 'count', value: 1 },
      },
    ])('$action', ({ words, button, text, value }) => {
      const onWrite = open();

      fireEvent.change(entry(), { target: { value: words } });
      fireEvent.click(screen.getByRole('button', { name: button }));

      expect(onWrite).toHaveBeenCalledWith(campaign.handWrittenRecord(text), value);
    });

    it('writes nothing for words the log already holds as a line', () => {
      open();

      fireEvent.change(entry(), { target: { value: 'We found the key' } });

      expect(screen.getByRole('button', { name: 'Write' })).toHaveProperty('disabled', true);
      expect(screen.getByRole('button', { name: 'Tally' })).toHaveProperty('disabled', true);
    });

    it('strikes out the line', () => {
      const onWrite = open();

      fireEvent.click(screen.getByRole('button', { name: 'Strike out “We found the key”' }));

      expect(onWrite).toHaveBeenCalledWith(campaign.handWrittenRecord('We found the key'), {
        kind: 'flag',
        value: false,
      });
    });

    it.each([
      { action: 'raises Doubt to 3', button: 'Raise Doubt by 1', count: 3 },
      { action: 'lowers Doubt to 1', button: 'Lower Doubt by 1', count: 1 },
    ])('$action in the − / + bubble its count opens', ({ button, count }) => {
      const onWrite = open();

      fireEvent.click(screen.getByRole('button', { name: 'Doubt: 2, change' }));
      fireEvent.click(screen.getByRole('button', { name: button }));

      expect(onWrite).toHaveBeenCalledWith(campaign.handWrittenRecord('Doubt'), {
        kind: 'count',
        value: count,
      });
    });
  });

  describe('a log whose Cultists Who Got Away holds Ruth, with the table note "Ruth fled to the docks"', () => {
    const log: CampaignLog = {
      ...campaign.createEmptyLog(),
      story: {
        gotAway: { kind: 'list', entries: ['Ruth'] },
        'tableNote:gotAway': { kind: 'list', entries: ['Ruth fled to the docks'] },
      },
    };
    function open(onWrite?: (key: string, value: StoryValue) => Promise<void>) {
      const [anyCampaign] = campaignCatalog;
      if (!anyCampaign) throw new Error('No campaign to lay the sheet out in');
      render(
        <CampaignSheets
          log={log}
          entry={{
            ...anyCampaign,
            storyKey: 'sheetTest',
            definition: {
              ...anyCampaign.definition,
              log: { notes: [], sheets: [{ kind: 'nameList', record: 'gotAway' }] },
            },
          }}
          onWrite={onWrite}
        />,
      );
    }
    const written = () =>
      vi.fn<(key: string, value: StoryValue) => Promise<void>>(() => Promise.resolve());

    // `sheetTest` has no texts, so the sheet's name falls back to the i18n key itself.
    it('writes a name on the sheet’s own line, where the campaign reads it', () => {
      const onWrite = written();
      open(onWrite);

      fireEvent.change(screen.getByRole('textbox', { name: 'New name on sheetTest.gotAway' }), {
        target: { value: 'Herman' },
      });
      fireEvent.click(
        within(screen.getByRole('form', { name: 'New name on sheetTest.gotAway' })).getByRole(
          'button',
          { name: 'Write' },
        ),
      );

      expect(onWrite).toHaveBeenCalledWith('gotAway', {
        kind: 'list',
        entries: ['Ruth', 'Herman'],
      });
    });

    it('shows the table note on the sheet, even when the log only reads', () => {
      open();

      expect(
        screen.getByRole('complementary', { name: 'Table note on sheetTest.gotAway' }).textContent,
      ).toContain('Ruth fled to the docks');
    });

    it('adds a line to the table note the sheet’s Note button opens', () => {
      const onWrite = written();
      open(onWrite);

      fireEvent.click(screen.getByRole('button', { name: 'Note on sheetTest.gotAway' }));
      fireEvent.change(
        screen.getByRole('textbox', { name: 'New line on the table note on sheetTest.gotAway' }),
        { target: { value: 'Check Northside first' } },
      );
      fireEvent.click(screen.getByRole('button', { name: 'Add' }));

      expect(onWrite).toHaveBeenCalledWith('tableNote:gotAway', {
        kind: 'list',
        entries: ['Ruth fled to the docks', 'Check Northside first'],
      });
    });

    it('takes a line off the table note', () => {
      const onWrite = written();
      open(onWrite);

      fireEvent.click(
        screen.getByRole('button', { name: 'Take “Ruth fled to the docks” off the note' }),
      );

      expect(onWrite).toHaveBeenCalledWith('tableNote:gotAway', { kind: 'list', entries: [] });
    });

    it('opens a table note on the killed and insane investigators too', () => {
      open(written());

      fireEvent.click(
        screen.getByRole('button', { name: 'Note on Killed and Insane Investigators' }),
      );

      expect(
        screen.getByRole('complementary', {
          name: 'Table note on Killed and Insane Investigators',
        }),
      ).toBeTruthy();
    });
  });
});
