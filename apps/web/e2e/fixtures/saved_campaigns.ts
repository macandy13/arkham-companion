import type { Page } from '@playwright/test';
import { waitUntilSettled } from './test';

/** A Night of the Zealot investigator in the campaign log as `CampaignStarted` writes them. */
interface LoggedInvestigator {
  readonly code: string;
  readonly name: string;
  readonly health: number;
  readonly sanity: number;
}

/** The invented catalog's investigators (`cards.json`). */
export const fakeSeeker: LoggedInvestigator = {
  code: '90001',
  name: 'Fake Seeker',
  health: 6,
  sanity: 8,
};
export const fakeGuardian: LoggedInvestigator = {
  code: '90002',
  name: 'Fake Guardian',
  health: 9,
  sanity: 5,
};
export const rolandBanks: LoggedInvestigator = {
  code: '01001',
  name: 'Roland Banks',
  health: 9,
  sanity: 5,
};

/** `CampaignStarted` for a Night of the Zealot campaign on Easy with `team`, unhurt. */
function zealotStarted(campaignId: string, team: readonly LoggedInvestigator[]): unknown {
  return {
    type: 'CampaignStarted',
    campaignId,
    definitionId: 'night-of-the-zealot',
    difficulty: 'easy',
    investigators: team.map((investigator) => ({
      ...investigator,
      physicalTrauma: 0,
      mentalTrauma: 0,
      xpEarned: 0,
      xpSpent: 0,
      fate: 'alive',
      earnedCards: [],
    })),
    chaosBag: ['0'],
    scenarioIds: ['the-gathering', 'the-midnight-masks', 'the-devourer-below'],
  };
}

/**
 * The events of a Night of the Zealot campaign on Easy with `team` that played each scenario to
 * its resolution 1 and so won, Umôrdhoth banished. Every investigator earned 4 XP per scenario,
 * spent 2 of them, and came out with one physical and one mental trauma.
 */
export function zealotWonEvents(
  campaignId: string,
  team: readonly LoggedInvestigator[],
): unknown[] {
  return [
    zealotStarted(campaignId, team),
    ...['the-gathering', 'the-midnight-masks', 'the-devourer-below'].flatMap((scenarioId, i) => [
      { type: 'ScenarioPlayed', scenarioId, outcome: { kind: 'resolution', id: 'R1' } },
      ...team.flatMap(({ code }) => [
        { type: 'XpChanged', code, account: 'earned', delta: 4 },
        { type: 'XpChanged', code, account: 'spent', delta: 2 },
      ]),
      { type: 'ScenarioPositionChanged', position: i + 1 },
    ]),
    ...team.flatMap(({ code }) => [
      { type: 'TraumaChanged', code, kind: 'physical', delta: 1 },
      { type: 'TraumaChanged', code, kind: 'mental', delta: 1 },
    ]),
    { type: 'CampaignEnded', result: 'won' },
  ];
}

/**
 * The events of a Night of the Zealot campaign on Easy with `team`, after The Gathering's
 * resolution 3 killed `killed` and left the house standing: the log then waits for The Midnight
 * Masks.
 */
export function gatheringKilledEvents(
  campaignId: string,
  team: readonly LoggedInvestigator[],
  killed: LoggedInvestigator,
): unknown[] {
  return [
    zealotStarted(campaignId, team),
    { type: 'StoryRecorded', key: 'houseStillStanding', value: { kind: 'flag', value: true } },
    { type: 'InvestigatorFateChanged', code: killed.code, fate: 'killed' },
    {
      type: 'ScenarioPlayed',
      scenarioId: 'the-gathering',
      outcome: { kind: 'resolution', id: 'R3' },
    },
    { type: 'ScenarioPositionChanged', position: 1 },
  ];
}

/**
 * The events of a Night of the Zealot campaign on Easy with `team` that played The Gathering to
 * its resolution 1 and The Midnight Masks to its resolution 2, so "It is past midnight": the log
 * then waits for The Devourer Below.
 */
export function pastMidnightEvents(
  campaignId: string,
  team: readonly LoggedInvestigator[],
): unknown[] {
  return [
    zealotStarted(campaignId, team),
    {
      type: 'ScenarioPlayed',
      scenarioId: 'the-gathering',
      outcome: { kind: 'resolution', id: 'R1' },
    },
    { type: 'ScenarioPositionChanged', position: 1 },
    { type: 'StoryRecorded', key: 'itIsPastMidnight', value: { kind: 'flag', value: true } },
    {
      type: 'ScenarioPlayed',
      scenarioId: 'the-midnight-masks',
      outcome: { kind: 'resolution', id: 'R2' },
    },
    { type: 'ScenarioPositionChanged', position: 2 },
  ];
}

/**
 * The events of the E2E builds' interlude test campaign (`interludeTestCampaign`) on Easy with
 * `team`, The Gathering played to its resolution 1: its interlude "A Sleepless Night" is due.
 */
export function interludeDueEvents(
  campaignId: string,
  team: readonly LoggedInvestigator[],
): unknown[] {
  const started = zealotStarted(campaignId, team) as Record<string, unknown>;
  return [
    { ...started, definitionId: 'interlude-test' },
    {
      type: 'ScenarioPlayed',
      scenarioId: 'the-gathering',
      outcome: { kind: 'resolution', id: 'R1' },
    },
    { type: 'ScenarioPositionChanged', position: 1 },
  ];
}

/**
 * The events of a Children of Blood campaign on Easy with `team` that played River of Blood and
 * New Horizons to their resolution 1, so its interlude, Friends in Low Places, is due. The bag
 * holds no blood tokens, so the interlude asks the lead what to tell Charlie Kane.
 */
export function childrenOfBloodInterludeDueEvents(
  campaignId: string,
  team: readonly LoggedInvestigator[],
): unknown[] {
  const started = zealotStarted(campaignId, team) as Record<string, unknown>;
  return [
    {
      ...started,
      definitionId: 'children-of-blood',
      scenarioIds: ['river-of-blood', 'new-horizons', 'blood-money'],
    },
    {
      type: 'ScenarioPlayed',
      scenarioId: 'river-of-blood',
      outcome: { kind: 'resolution', id: 'R1' },
    },
    { type: 'ScenarioPositionChanged', position: 1 },
    {
      type: 'ScenarioPlayed',
      scenarioId: 'new-horizons',
      outcome: { kind: 'resolution', id: 'R1' },
    },
    { type: 'ScenarioPositionChanged', position: 2 },
  ];
}

/**
 * The events of a Forgotten Age campaign on Easy with `team` that read its prologue with no
 * supplies bought, so it waits for The Untamed Wilds.
 */
export function forgottenAgeStartedEvents(
  campaignId: string,
  team: readonly LoggedInvestigator[],
): unknown[] {
  const started = zealotStarted(campaignId, team) as Record<string, unknown>;
  return [
    {
      ...started,
      definitionId: 'the-forgotten-age',
      scenarioIds: [
        'the-untamed-wilds',
        'the-doom-of-eztli',
        'threads-of-fate',
        'the-boundary-beyond',
        'heart-of-the-elders-part-1',
        'heart-of-the-elders-part-2',
        'the-city-of-archives',
        'the-depths-of-yoth',
        'shattered-aeons',
        'turn-back-time',
      ],
    },
    { type: 'InterludePlayed', interludeId: 'the-forgotten-age-prologue' },
  ];
}

/**
 * The events of a Forgotten Age campaign whose prologue was read and whose first scenario, The
 * Untamed Wilds, ended with resolution 1, so Interlude I, Restless Nights, is due.
 */
export function restlessNightsDueEvents(
  campaignId: string,
  team: readonly LoggedInvestigator[],
): unknown[] {
  return [
    ...forgottenAgeStartedEvents(campaignId, team),
    {
      type: 'ScenarioPlayed',
      scenarioId: 'the-untamed-wilds',
      outcome: { kind: 'resolution', id: 'R1' },
    },
    { type: 'ScenarioPositionChanged', position: 1 },
  ];
}

/**
 * The events of a Forgotten Age campaign whose log was moved on by hand to The City of Archives,
 * with nothing written about the scenarios before it, so its setup is next.
 */
export function cityOfArchivesNextEvents(
  campaignId: string,
  team: readonly LoggedInvestigator[],
): unknown[] {
  return [
    ...forgottenAgeStartedEvents(campaignId, team),
    { type: 'ScenarioPositionChanged', position: 6 },
  ];
}

/**
 * A Night of the Zealot campaign on Easy with `team` as the steps the app stored (`StoredStep`):
 * started, then The Gathering's resolution 1 written three hours later, each earning the 4
 * victory points of the Ghoul Priest, Attic and Cellar plus its 2 bonus experience, then the
 * first investigator's spending of 3 experience written by hand the next morning.
 */
export function gatheringWonSteps(
  campaignId: string,
  team: readonly LoggedInvestigator[],
): StoredStep[] {
  const r1 = {
    kind: 'resolution',
    scenarioId: 'the-gathering',
    outcome: { kind: 'resolution', id: 'R1' },
  };
  const ghoulPriest = '01116';
  const attic = '01113';
  const cellar = '01114';
  const from = {
    printed: 2,
    victory: [
      { card: ghoulPriest, points: 2 },
      { card: attic, points: 1 },
      { card: cellar, points: 1 },
    ],
    perCard: 0,
  };
  const [first] = team;
  return [
    { minutesAfter: 0, events: [zealotStarted(campaignId, team)] },
    {
      minutesAfter: 180,
      cause: r1,
      events: [
        { type: 'StoryRecorded', key: 'houseStillStanding', value: { kind: 'flag', value: false } },
        ...team.map(({ code }) => ({
          type: 'XpChanged',
          code,
          account: 'earned',
          delta: 6,
          from,
        })),
        { type: 'ScenarioPlayed', scenarioId: 'the-gathering', outcome: r1.outcome },
        { type: 'ScenarioPositionChanged', position: 1 },
      ],
    },
    {
      minutesAfter: 900,
      events: first ? [{ type: 'XpChanged', code: first.code, account: 'spent', delta: 3 }] : [],
    },
  ];
}

/**
 * One undo group of a stored campaign log: its events, written `minutesAfter` the campaign's first
 * step (`STORED_AT`), for `cause` (a resolution or an interlude; none for the players' own).
 */
export interface StoredStep {
  readonly minutesAfter: number;
  readonly cause?: unknown;
  readonly events: readonly unknown[];
}

/**
 * When every stored campaign event happened. Fixed, because the log's "Campaign over" heading
 * prints the date the campaign ended, and a screenshot of it must not change with the day.
 */
const STORED_AT = Date.UTC(2026, 9, 28, 19, 0);

/**
 * Stores a campaign whose log is `events(campaignId)` straight into the app's database, as the
 * app has no campaign import yet, and opens its log. The app must have created the database
 * first, so it loads the home screen and waits for the schema before writing.
 */
export async function openStoredCampaign(
  page: Page,
  title: string,
  events: (campaignId: string) => unknown[],
): Promise<void> {
  await openStoredCampaignSteps(page, title, (campaignId) => [
    { minutesAfter: 0, events: events(campaignId) },
  ]);
}

/**
 * `openStoredCampaign` for a log stored as several steps (`StoredStep`), each its own undo group
 * with its time and cause, as the log's history shows them.
 */
export async function openStoredCampaignSteps(
  page: Page,
  title: string,
  steps: (campaignId: string) => StoredStep[],
): Promise<void> {
  await page.goto('/#/');
  // Dexie's schema version 3 is IndexedDB version 30.
  await page.waitForFunction(async () =>
    (await indexedDB.databases()).some(
      ({ name, version }) => name === 'arkham-companion' && (version ?? 0) >= 30,
    ),
  );
  const campaignId = 'e2e-campaign';
  await page.evaluate(
    async ({ campaignId, title, steps, now }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('arkham-companion');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('Could not open the database'));
      });
      const write = db.transaction(['campaigns', 'campaignEvents'], 'readwrite');
      write.objectStore('campaigns').put({
        campaignId,
        title,
        createdAt: now,
        updatedAt: now,
        lastSeq: steps.flatMap((step) => step.events).length,
      });
      steps
        .flatMap(({ minutesAfter, cause, events }, step) =>
          events.map((event) => ({
            timestamp: now + minutesAfter * 60_000,
            commandId: `e2e-${step}`,
            event,
            ...(cause === undefined ? {} : { cause }),
          })),
        )
        .forEach((stored, i) =>
          write.objectStore('campaignEvents').put({ campaignId, seq: i + 1, ...stored }),
        );
      await new Promise<void>((resolve, reject) => {
        write.oncomplete = () => resolve();
        write.onerror = () => reject(write.error ?? new Error('Could not store the campaign'));
      });
      db.close();
    },
    { campaignId, title, steps: steps(campaignId), now: STORED_AT },
  );
  await page.goto(`/#/campaign/${campaignId}`);
  await waitUntilSettled(page);
}
