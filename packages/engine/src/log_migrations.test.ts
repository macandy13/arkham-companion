import { describe, expect, it } from 'vitest';
import {
  LOG_MIGRATIONS,
  migrateLog,
  type LogMigration,
  type LoggedEventJson,
} from './log_migrations';

const entry = (event: LoggedEventJson) => ({ timestamp: 1, commandId: 'move_1', event });

const renameMovedToEntered: LogMigration = {
  to: 3,
  gameEvent: (event) =>
    event.type === 'InvestigatorMoved' ? [{ ...event, type: 'InvestigatorEntered' }] : [event],
};
const splitRestockIntoTwo: LogMigration = {
  to: 4,
  gameEvent: (event) =>
    event.type === 'Restocked' ? [{ type: 'CardsDrawn' }, { type: 'DeckShuffled' }] : [event],
};
const dropRetiredCampaignEvent: LogMigration = {
  to: 4,
  campaignEvent: (event) => (event.type === 'RetiredNote' ? [] : [event]),
};
const migrations = [renameMovedToEntered, splitRestockIntoTwo, dropRetiredCampaignEvent];

describe('migrateLog', () => {
  it.each([
    {
      name: 'a version-2 game log goes through every newer migration in order',
      kind: 'game' as const,
      version: 2,
      events: [{ type: 'InvestigatorMoved' }, { type: 'Restocked' }],
      migrated: [{ type: 'InvestigatorEntered' }, { type: 'CardsDrawn' }, { type: 'DeckShuffled' }],
    },
    {
      name: 'a version-3 game log skips the migration to 3',
      kind: 'game' as const,
      version: 3,
      events: [{ type: 'InvestigatorMoved' }, { type: 'Restocked' }],
      migrated: [{ type: 'InvestigatorMoved' }, { type: 'CardsDrawn' }, { type: 'DeckShuffled' }],
    },
    {
      name: 'a current game log is left as it is',
      kind: 'game' as const,
      version: 4,
      events: [{ type: 'InvestigatorMoved' }, { type: 'Restocked' }],
      migrated: [{ type: 'InvestigatorMoved' }, { type: 'Restocked' }],
    },
    {
      name: 'a campaign log only takes the campaign migrations',
      kind: 'campaign' as const,
      version: 2,
      events: [{ type: 'InvestigatorMoved' }, { type: 'RetiredNote' }],
      migrated: [{ type: 'InvestigatorMoved' }],
    },
  ])('$name', ({ kind, version, events, migrated }) => {
    const log = migrateLog(kind, version, events.map(entry), migrations);

    expect(log.map((e) => e.event)).toEqual(migrated);
  });

  it('keeps the time, command and cause of an event on every event it is split into', () => {
    const restock = {
      timestamp: 5,
      commandId: 'upkeep',
      cause: 'rule',
      event: { type: 'Restocked' },
    };

    expect(migrateLog('game', 3, [restock], migrations)).toEqual([
      { timestamp: 5, commandId: 'upkeep', cause: 'rule', event: { type: 'CardsDrawn' } },
      { timestamp: 5, commandId: 'upkeep', cause: 'rule', event: { type: 'DeckShuffled' } },
    ]);
  });
});

describe('the migration to version 9: one event for every random pick', () => {
  const rngState = [1, 2, 3, 4];

  it.each([
    {
      name: 'locations picked at random for breaches become one pick each',
      events: [
        { type: 'LocationsPickedAtRandom', locationIds: ['hall', 'attic'], rngState },
        { type: 'TokensChanged', token: 'breach' },
      ],
      migrated: [
        { type: 'PickedAtRandom', picked: { card: 'hall' }, rngState },
        { type: 'PickedAtRandom', picked: { card: 'attic' }, rngState },
        { type: 'TokensChanged', token: 'breach' },
      ],
    },
    {
      name: 'a random key placed on a card becomes its pick, then the plain move',
      events: [{ type: 'KeyMoved', key: 'skull', to: { kind: 'card', cardId: 'lobby' }, rngState }],
      migrated: [
        { type: 'PickedAtRandom', picked: { key: 'skull' }, rngState },
        { type: 'KeyMoved', key: 'skull', to: { kind: 'card', cardId: 'lobby' } },
      ],
    },
    {
      name: 'a key moved by hand stays as it is',
      events: [{ type: 'KeyMoved', key: 'skull', to: { kind: 'setAside' } }],
      migrated: [{ type: 'KeyMoved', key: 'skull', to: { kind: 'setAside' } }],
    },
  ])('$name', ({ events, migrated }) => {
    const log = migrateLog('game', 8, events.map(entry), LOG_MIGRATIONS);

    expect(log.map((e) => e.event)).toEqual(migrated);
  });
});

describe('the migration to version 10: one table mode', () => {
  it.each([
    {
      name: 'a game with all three confirmations is played at the table',
      started: { readsReverseSides: true, confirmsUpkeepDraws: true, asksDrawnEnemies: true },
      migrated: { atTable: true },
    },
    {
      name: 'a game with only the reverse sides read is played at the table too',
      started: { readsReverseSides: true },
      migrated: { atTable: true },
    },
    { name: 'a game with none stays without', started: {}, migrated: {} },
  ])('$name', ({ started, migrated }) => {
    const events = [{ type: 'ScenarioStarted', seed: 7, ...started }];

    const log = migrateLog('game', 9, events.map(entry), LOG_MIGRATIONS);

    expect(log.map((e) => e.event)).toEqual([{ type: 'ScenarioStarted', seed: 7, ...migrated }]);
  });
});

describe('the migration to version 11: an option’s one count among its named counts', () => {
  const range = { default: 1, min: 0, max: 3 };

  it.each([
    {
      name: 'a skill test’s pass moves its count range into its amounts',
      option: { id: 'pass', label: 'decision.pass', commands: [], amount: range },
      migrated: { id: 'pass', label: 'decision.pass', commands: [], amounts: { amount: range } },
    },
    {
      name: 'an attack’s named counts stay as they are',
      option: { id: 'attack', label: 'decision.attack', commands: [], amounts: { damage: range } },
      migrated: {
        id: 'attack',
        label: 'decision.attack',
        commands: [],
        amounts: { damage: range },
      },
    },
  ])('$name', ({ option, migrated }) => {
    const events = [{ type: 'DecisionRequested', decision: { id: 'test', options: [option] } }];

    const log = migrateLog('game', 10, events.map(entry), LOG_MIGRATIONS);

    expect(log.map((e) => e.event)).toEqual([
      { type: 'DecisionRequested', decision: { id: 'test', options: [migrated] } },
    ]);
  });

  it('leaves a command’s own amount alone', () => {
    const events = [{ type: 'TokensChanged', token: 'clue', amount: 2 }];

    const log = migrateLog('game', 10, events.map(entry), LOG_MIGRATIONS);

    expect(log.map((e) => e.event)).toEqual(events);
  });
});
