// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  campaignDefinitionId,
  campaignId,
  investigatorCode,
  resolutionId,
  scenarioId,
  type CampaignChangeCause,
  type CampaignEvent,
  type CampaignInvestigator,
  type InvestigatorCode,
  type StoredCampaignEvent,
} from '@arkham/engine';
import { GATHERING_CODES } from '@arkham/scenarios';
import { initI18n } from '../i18n';
import { CampaignHistoryDialog } from './CampaignHistoryDialog';

const notz = campaignId('notz');
const gathering = scenarioId('the-gathering');
const roland = investigatorCode('01001');
const daisy = investigatorCode('01002');
const zoey = investigatorCode('02001');

/** A new team member, as `CampaignStarted` seats them. */
function member(code: InvestigatorCode, name: string): CampaignInvestigator {
  return {
    code,
    name,
    health: 8,
    sanity: 8,
    physicalTrauma: 0,
    mentalTrauma: 0,
    xpEarned: 0,
    xpSpent: 0,
    fate: 'alive',
    earnedCards: [],
  };
}

/** `event` as the store keeps it: in the undo group `commandId`, stored `at` (ISO time), for `cause`. */
function stored(
  commandId: string,
  at: string,
  event: CampaignEvent,
  cause?: CampaignChangeCause,
): StoredCampaignEvent {
  return {
    campaignId: notz,
    seq: 0,
    timestamp: Date.parse(at),
    commandId,
    event,
    ...(cause && { cause }),
  };
}

const gatheringR1: CampaignChangeCause = {
  kind: 'resolution',
  scenarioId: gathering,
  outcome: { kind: 'resolution', id: resolutionId('R1') },
};

/** Roland and Daisy start Night of the Zealot on Standard on 1 March. */
const started = stored('start', '2027-03-01T18:00:00Z', {
  type: 'CampaignStarted',
  campaignId: notz,
  definitionId: campaignDefinitionId('night-of-the-zealot'),
  difficulty: 'standard',
  investigators: [member(roland, 'Roland Banks'), member(daisy, 'Daisy Walker')],
  chaosBag: [],
  scenarioIds: [gathering],
});

describe('CampaignHistoryDialog', () => {
  beforeAll(() => initI18n('en'));
  afterEach(cleanup);

  const historyOf = (...events: StoredCampaignEvent[]) => {
    render(
      <CampaignHistoryDialog
        stored={events}
        campaignName="Night of the Zealot"
        storyKey="story.nightOfTheZealot"
        scenarioIds={[gathering]}
        onClose={() => {}}
      />,
    );
    return screen.getByRole('dialog', { name: 'Campaign log history' });
  };
  const stepsOf = (history: HTMLElement) =>
    [...history.querySelectorAll('li > ol > li')].map((step) => ({
      title: step.querySelector('p')?.firstChild?.textContent,
      lines: [...step.querySelectorAll('ul > li')].map((line) => line.textContent),
    }));

  it('says how The Gathering’s resolution turned the victory display into experience', () => {
    const from = {
      printed: 2,
      victory: [{ card: GATHERING_CODES.ghoulPriest, points: 2 }],
      perCard: 0,
    };
    const history = historyOf(
      started,
      stored(
        'r1',
        '2027-03-01T21:30:00Z',
        { type: 'StoryRecorded', key: 'houseStillStanding', value: { kind: 'flag', value: false } },
        gatheringR1,
      ),
      stored(
        'r1',
        '2027-03-01T21:30:00Z',
        { type: 'XpChanged', code: roland, account: 'earned', delta: 4, from },
        gatheringR1,
      ),
      stored(
        'r1',
        '2027-03-01T21:30:00Z',
        { type: 'XpChanged', code: daisy, account: 'earned', delta: 4, from },
        gatheringR1,
      ),
      stored(
        'r1',
        '2027-03-01T21:30:00Z',
        { type: 'ScenarioPlayed', scenarioId: gathering, outcome: gatheringR1.outcome },
        gatheringR1,
      ),
      stored(
        'r1',
        '2027-03-01T21:30:00Z',
        { type: 'ScenarioPositionChanged', position: 1 },
        gatheringR1,
      ),
    );

    expect(stepsOf(history)).toEqual([
      {
        title: 'The campaign begins',
        lines: ['The campaign begins on Standard with Roland Banks, Daisy Walker.'],
      },
      {
        title: 'The Gathering, Resolution 1',
        lines: [
          'Your house burned to the ground.',
          'Roland Banks, Daisy Walker each earn 4 experience: 2 victory points (Ghoul Priest 2) + 2 from the resolution',
          'The Gathering is done: Resolution 1',
        ],
      },
    ]);
  });

  it('tells corrections by hand as gains and losses, naming one who has left the team since', () => {
    const history = historyOf(
      started,
      stored('fix_xp', '2027-03-02T10:00:00Z', {
        type: 'XpChanged',
        code: roland,
        account: 'earned',
        delta: -1,
      }),
      stored('spend', '2027-03-02T10:01:00Z', {
        type: 'XpChanged',
        code: roland,
        account: 'spent',
        delta: 2,
      }),
      stored('heal', '2027-03-02T10:02:00Z', {
        type: 'TraumaChanged',
        code: daisy,
        kind: 'mental',
        delta: -1,
      }),
      stored('swap', '2027-03-02T10:03:00Z', {
        type: 'InvestigatorReplaced',
        code: daisy,
        by: member(zoey, 'Zoey Samaras'),
      }),
      stored('leave', '2027-03-02T10:04:00Z', { type: 'InvestigatorLeft', code: zoey }),
    );

    expect(stepsOf(history).slice(1)).toEqual([
      { title: 'Changed by hand', lines: ['Roland Banks loses 1 experience'] },
      { title: 'Changed by hand', lines: ['Roland Banks spends 2 experience'] },
      { title: 'Changed by hand', lines: ['Daisy Walker loses 1 mental trauma'] },
      { title: 'Changed by hand', lines: ['Zoey Samaras takes the place of Daisy Walker'] },
      { title: 'Changed by hand', lines: ['Zoey Samaras leaves the campaign'] },
    ]);
  });

  it('names the table notes by the sheet they are stuck on', () => {
    const history = historyOf(
      started,
      stored('jot', '2027-03-02T10:00:00Z', {
        type: 'StoryRecorded',
        key: 'tableNote:fallen',
        value: { kind: 'list', entries: ['Roland went mad in the attic', 'Ask Kim'] },
      }),
      stored('clear', '2027-03-02T10:01:00Z', {
        type: 'StoryRecorded',
        key: 'tableNote:fallen',
        value: { kind: 'list', entries: [] },
      }),
    );

    expect(stepsOf(history).slice(1)).toEqual([
      {
        title: 'Changed by hand',
        lines: [
          'Table note on Killed and Insane Investigators: Roland went mad in the attic; Ask Kim',
        ],
      },
      {
        title: 'Changed by hand',
        lines: ['Table note on Killed and Insane Investigators cleared'],
      },
    ]);
  });

  it('heads the steps by the day they were written', () => {
    const history = historyOf(
      started,
      stored('tally', '2027-03-08T19:00:00Z', {
        type: 'ChaosTokenAdded',
        token: 'cultist',
      }),
    );

    expect(
      within(history)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['March 1, 2027', 'March 8, 2027']);
  });
});
