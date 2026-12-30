import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  CampaignCommandRejected,
  blankEnemy,
  campaignId,
  cardCode,
  cardStats,
  scenarioId,
  cardDbWith,
  instanceId,
  interludeId,
  investigatorCode,
  investigatorCardStats,
  investigatorId,
  onlyCopy,
  resolutionId,
  replay,
  revealLocation,
  whenAdvanced,
  type Event,
  type InvestigatorCard,
  placeDoomOnAgenda,
  encounterDraw,
  type InvestigatorId,
} from '@arkham/engine';
import {
  GATHERING_CODES,
  nightOfTheZealot,
  theGathering,
  theGatheringCards,
  theMidnightMasks,
  theMidnightMasksCards,
} from '@arkham/scenarios';
import { GameImportError } from '../storage/importError';
import { IndexedDbStore, SeqConflictError } from '../storage/IndexedDbStore';
import { createAppStore } from './appStore';
import { type ImportedFile } from './app_state';
import type { GameActions } from './gameActions';

const started: Event = {
  type: 'ScenarioStarted',
  scenarioId: scenarioId('test'),
  difficulty: 'standard',
  seed: 7,
  investigators: [],
  maps: {},
  cards: [
    {
      id: instanceId('c1'),
      code: cardCode('0001'),
      zone: { kind: 'encounterDeck' },
      faceUp: false,
      exhausted: false,
      tokens: {},
      flags: {},
    },
  ],
  chaosBag: ['0'],
};
const doom: Event = { type: 'TokensChanged', cardId: instanceId('c1'), token: 'doom', delta: 2 };

describe('appStore', () => {
  it('creates a game that survives a "refresh" (new store, same database)', async () => {
    const db = 'appstore-test';
    const first = createAppStore(new IndexedDbStore(db));
    const id = await first.getState().newGame();
    expect(first.getState().current?.gameId).toBe(id);

    const second = createAppStore(new IndexedDbStore(db));
    await second.getState().refresh();
    expect(second.getState().games.map((g) => g.gameId)).toEqual([id]);
  });

  it('renames, duplicates and deletes games and keeps the list in sync', async () => {
    const store = createAppStore(new IndexedDbStore('appstore-manage-test'));
    const id = await store.getState().newGame();

    await store.getState().renameGame(id, 'Renamed');
    const copyId = await store.getState().duplicateGame(id, 'Renamed copy');
    expect(
      store
        .getState()
        .games.map((g) => g.title)
        .sort(),
    ).toEqual(['Renamed', 'Renamed copy']);

    await store.getState().deleteGame(id);
    expect(store.getState().games.map((g) => g.gameId)).toEqual([copyId]);
    expect(store.getState().current).toBeUndefined();
  });

  it('resumes a game by replaying its log after a "refresh"', async () => {
    const db = 'appstore-resume-test';
    const gameStore = new IndexedDbStore(db);
    const id = await gameStore.createGame({ title: 'Night' });
    await gameStore.appendEvents(id, [started, doom]);

    const reopened = createAppStore(new IndexedDbStore(db));
    await reopened.getState().openGame(id);

    expect(reopened.getState().current).toMatchObject({
      gameId: id,
      state: replay([started, doom]),
      playable: false,
    });
  });

  it('exports a game and imports it as a new game with an identical state', async () => {
    const gameStore = new IndexedDbStore('appstore-roundtrip-test');
    const store = createAppStore(gameStore);
    const id = await gameStore.createGame({ title: 'Night' });
    await gameStore.appendEvents(id, [started, doom]);

    const imported = await store.getState().importFile(await store.getState().exportGame(id));
    expect(imported).toMatchObject({ kind: 'game', gameId: expect.not.stringMatching(id) });
    const { gameId: importedId } = imported as Extract<ImportedFile, { kind: 'game' }>;
    await store.getState().openGame(id);
    const original = store.getState().current?.state;
    await store.getState().openGame(importedId);
    expect(store.getState().current?.state).toEqual(original);
    expect(store.getState().games.find((g) => g.gameId === importedId)).toMatchObject({
      title: 'Night',
      lastSeq: 2,
    });
  });

  it('refuses to import text that is not an export', async () => {
    const store = createAppStore(new IndexedDbStore('appstore-badimport-test'));
    await expect(store.getState().importFile('{}')).rejects.toBeInstanceOf(GameImportError);
    expect(store.getState().games).toEqual([]);
  });

  describe('with The Gathering', () => {
    const alder: InvestigatorCard = {
      code: investigatorCode('alder'),
      name: 'Alder',
      health: 6,
      sanity: 8,
      skills: { willpower: 3, intellect: 3, combat: 3, agility: 3 },
    };
    const start = {
      title: 'The Gathering',
      ctx: {
        cards: cardDbWith(theGatheringCards, [investigatorCardStats(alder)]),
        scenario: theGathering,
      },
      difficulty: 'easy' as const,
      seed: 3,
      investigators: [{ id: investigatorId('alder'), code: alder.code }],
    };
    /** Alder takes horror up to his sanity (8), as a card deals it, so he is driven insane. */
    const driveInsane = (store: ReturnType<typeof createAppStore>, investigator: InvestigatorId) =>
      store.getState().actions.perform({
        type: 'AdjustInvestigator',
        investigatorId: investigator,
        token: 'horror',
        delta: alder.sanity,
      });
    const campaignStart = {
      ...start,
      definition: nightOfTheZealot,
      campaignTitle: 'Night of the Zealot',
    };

    describe('setReliance', () => {
      it("keeps a standalone game's own level, chosen at the start and changed later", async () => {
        const db = new IndexedDbStore('appstore-reliance-game-test');
        const store = createAppStore(db);
        const id = await store.getState().startScenario({ ...start, reliance: 'assist' });
        const chosen = store.getState().current?.reliance;

        await store.getState().setReliance('auto');

        expect(chosen).toBe('assist');
        expect(store.getState().current?.reliance).toBe('auto');
        expect((await db.loadGame(id))?.summary.reliance).toBe('auto');
      });

      it("changes a campaign game's level for the whole campaign", async () => {
        const db = new IndexedDbStore('appstore-reliance-campaign-test');
        const store = createAppStore(db);
        await store.getState().startCampaign({ ...campaignStart, reliance: 'assist' });
        const campaignId = store.getState().campaigns[0]!.campaignId;
        const chosen = store.getState().current?.reliance;

        await store.getState().setReliance('display');

        expect(chosen).toBe('assist');
        expect(store.getState().current?.reliance).toBe('display');
        expect((await db.loadCampaign(campaignId))?.summary.reliance).toBe('display');
      });
    });

    describe('with weaknesses from the catalog', () => {
      /** A weakness enemy as the catalog adds it to every game's card data. */
      const stalker = blankEnemy('stalker_weakness');

      it('draws a weakness the scenario does not hold, and opens the game again with it', async () => {
        const db = 'appstore-weakness-test';
        const store = createAppStore(new IndexedDbStore(db), undefined, undefined, async () => [
          stalker,
        ]);
        const id = await store.getState().startScenario(start);

        await store.getState().actions.perform({
          type: 'DrawWeakness',
          investigatorId: investigatorId('alder'),
          code: stalker.code,
        });
        // A game started in the app shows the drawn enemy on its page first; Done spawns it.
        await store.getState().actions.answer('spawn');
        const reopened = createAppStore(new IndexedDbStore(db), undefined, undefined, async () => [
          stalker,
        ]);
        await reopened.getState().openGame(id);

        expect(
          store.getState().current?.board?.enemy(instanceId('alder:weakness:1')),
        ).toMatchObject({ name: 'stalker_weakness', engagedWith: 'alder' });
        expect(reopened.getState().current).toMatchObject({
          playable: true,
          state: store.getState().current?.state,
        });
      });
    });

    describe('with a catalog card of a code the scenario defines', () => {
      it("keeps the scenario's own card", async () => {
        const catalogMinion = blankEnemy(GATHERING_CODES.ghoulMinion, { name: 'catalog_minion' });
        const store = createAppStore(
          new IndexedDbStore('appstore-catalog-precedence-test'),
          undefined,
          undefined,
          async () => [catalogMinion],
        );
        await store.getState().startScenario(start);

        await store.getState().actions.perform({
          type: 'DrawWeakness',
          investigatorId: investigatorId('alder'),
          code: catalogMinion.code,
        });
        await store.getState().actions.answer('spawn');

        expect(store.getState().current?.board?.enemy(instanceId('alder:weakness:1')).name).toBe(
          cardStats(theGatheringCards, GATHERING_CODES.ghoulMinion).name,
        );
      });
    });

    describe('startScenario', () => {
      it('stores the setup events as a new game and opens it', async () => {
        const db = new IndexedDbStore('appstore-start-test');
        const store = createAppStore(db);

        const id = await store.getState().startScenario(start);

        expect(store.getState().current?.state.meta).toMatchObject({
          scenarioId: 'the-gathering',
          difficulty: 'easy',
        });
        expect((await db.loadGame(id))?.state).toEqual(store.getState().current?.state);
        expect(store.getState().games.map((g) => g.title)).toEqual(['The Gathering']);
      });

      it('stores nothing when the setup is invalid', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-start-invalid-test'));
        const broken = {
          ...start,
          ctx: { ...start.ctx, scenario: { ...theGathering, actDeck: [cardCode('missing')] } },
        };

        await expect(store.getState().startScenario(broken)).rejects.toThrow();
        expect(store.getState().games).toEqual([]);
      });
    });

    describe('startCampaign', () => {
      it("stores the campaign log and its first scenario as the campaign's game", async () => {
        const db = new IndexedDbStore('appstore-campaign-test');
        const store = createAppStore(db);

        const gameId = await store.getState().startCampaign(campaignStart);

        const [stored] = store.getState().campaigns;
        expect(stored).toMatchObject({ title: 'Night of the Zealot', difficulty: 'easy' });
        expect(store.getState().games).toMatchObject([
          { gameId, title: 'The Gathering', campaignId: stored?.campaignId },
        ]);
        expect(store.getState().current?.state.campaign?.campaignId).toBe(stored?.campaignId);
      });

      it('stores a campaign that opens with a prologue without a game, and opens its log', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-prologue-campaign-test'));
        const withPrologue = {
          ...campaignStart,
          definition: {
            ...nightOfTheZealot,
            interludes: [{ id: interludeId('a_prologue'), steps: [] }],
          },
        };

        const gameId = await store.getState().startCampaign(withPrologue);

        const [stored] = store.getState().campaigns;
        expect(gameId).toBeUndefined();
        expect(store.getState().games).toEqual([]);
        expect(store.getState().campaign?.campaignId).toBe(stored?.campaignId);
      });

      it('renames the campaign in the list and where it is open', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-rename-campaign-test'));
        await store.getState().startCampaign(campaignStart);
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await store.getState().openCampaign(campaignId);

        await store.getState().renameCampaign(campaignId, 'Zealot with Alder');

        expect(store.getState().campaigns.map((c) => c.title)).toEqual(['Zealot with Alder']);
        expect(store.getState().campaign?.title).toBe('Zealot with Alder');
      });

      it('exports the campaign with its game and imports both as a new campaign', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-export-campaign-test'));
        await store.getState().startCampaign(campaignStart);
        const original = store.getState().campaigns[0]!.campaignId;
        const text = await store.getState().exportCampaign(original);
        await store.getState().deleteCampaign(original);

        const imported = await store.getState().importFile(text);

        expect(imported.kind).toBe('campaign');
        const [restored] = store.getState().campaigns;
        expect(restored).toMatchObject({ title: 'Night of the Zealot', difficulty: 'easy' });
        expect(restored?.campaignId).not.toBe(original);
        const [game] = store.getState().games;
        expect(game).toMatchObject({ title: 'The Gathering', campaignId: restored?.campaignId });
        await store.getState().openGame(game!.gameId);
        expect(store.getState().current?.state.campaign?.campaignId).toBe(restored?.campaignId);
      });

      it('deletes the campaign with its game and closes both', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-delete-campaign-test'));
        await store.getState().startScenario({ ...start, title: 'A quick game' });
        await store.getState().startCampaign(campaignStart);
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await store.getState().openCampaign(campaignId);

        await store.getState().deleteCampaign(campaignId);

        expect(store.getState().campaigns).toEqual([]);
        expect(store.getState().games.map((g) => g.title)).toEqual(['A quick game']);
        expect(store.getState().current).toBeUndefined();
        expect(store.getState().campaign).toBeUndefined();
      });

      it.each([
        [
          'a team with Alder twice',
          { ...campaignStart, investigators: [...start.investigators, ...start.investigators] },
        ],
        [
          'a scenario with a missing act card',
          {
            ...campaignStart,
            ctx: { ...start.ctx, scenario: { ...theGathering, actDeck: [cardCode('missing')] } },
          },
        ],
      ])('stores no campaign and no game for %s', async (_, invalid) => {
        const db = new IndexedDbStore(`appstore-campaign-invalid-${invalid.investigators.length}`);
        const store = createAppStore(db);

        await expect(store.getState().startCampaign(invalid)).rejects.toThrow();
        expect(await db.listCampaigns()).toEqual([]);
        expect(await db.listGames()).toEqual([]);
      });
    });

    describe('startNextScenario after an Easy Gathering ended without a resolution', () => {
      const midnightMasks = {
        title: 'The Midnight Masks',
        ctx: {
          cards: cardDbWith(theMidnightMasksCards, [investigatorCardStats(alder)]),
          scenario: theMidnightMasks,
        },
        seed: 5,
        replacements: [],
      };

      /** A campaign whose log has The Gathering written in, without a resolution. */
      async function gatheringWritten(db: IndexedDbStore) {
        const store = createAppStore(db);
        await store.getState().startCampaign({ ...campaignStart, difficulty: 'easy' });
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await driveInsane(store, investigatorId('alder'));
        await store.getState().writeResolution({ kind: 'noResolution' }, []);
        return { store, campaignId };
      }

      it('sets The Midnight Masks up from the log as a game of the campaign and opens it', async () => {
        const db = new IndexedDbStore('appstore-next-scenario-test');
        const { store, campaignId } = await gatheringWritten(db);

        const gameId = await store.getState().startNextScenario({ ...midnightMasks, campaignId });

        expect(store.getState().current?.gameId).toBe(gameId);
        expect(store.getState().current?.state.meta).toMatchObject({
          scenarioId: 'the-midnight-masks',
          difficulty: 'easy',
        });
        expect(store.getState().current?.state.campaign?.campaignId).toBe(campaignId);
        expect(store.getState().games.find((g) => g.gameId === gameId)).toMatchObject({
          title: 'The Midnight Masks',
          campaignId,
        });
      });

      it('stores no game for The Gathering, which the log has played already', async () => {
        const db = new IndexedDbStore('appstore-next-scenario-wrong-test');
        const { store, campaignId } = await gatheringWritten(db);
        const gamesBefore = await db.listGames();

        await expect(
          store.getState().startNextScenario({ ...start, campaignId, replacements: [] }),
        ).rejects.toMatchObject({ rejection: { code: 'notNextCampaignScenario' } });
        expect(await db.listGames()).toEqual(gamesBefore);
      });
    });

    describe('after an Easy Gathering in which Alder was killed', () => {
      const brin: InvestigatorCard = {
        code: investigatorCode('brin'),
        name: 'Brin',
        health: 7,
        sanity: 7,
        skills: { willpower: 2, intellect: 4, combat: 2, agility: 4 },
      };

      /** A campaign whose log has The Gathering written in, with Alder killed in it. */
      async function alderKilled(db: IndexedDbStore) {
        const store = createAppStore(db);
        await store.getState().startCampaign({ ...campaignStart, difficulty: 'easy' });
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await driveInsane(store, investigatorId('alder'));
        await store
          .getState()
          .writeResolution({ kind: 'noResolution' }, [{ type: 'MarkKilled', code: alder.code }]);
        return { store, campaignId };
      }

      it('writes Brin into the log in place of Alder and sets The Midnight Masks up with her', async () => {
        const db = new IndexedDbStore('appstore-replace-test');
        const { store, campaignId } = await alderKilled(db);

        await store.getState().startNextScenario({
          campaignId,
          title: 'The Midnight Masks',
          ctx: {
            cards: cardDbWith(theMidnightMasksCards, [investigatorCardStats(brin)]),
            scenario: theMidnightMasks,
          },
          seed: 5,
          replacements: [{ type: 'ReplaceInvestigator', code: alder.code, by: brin.code }],
        });

        const log = (await db.loadCampaign(campaignId))?.log;
        expect(log?.investigators.map(({ name }) => name)).toEqual(['Brin']);
        expect(log?.formerInvestigators).toMatchObject([{ name: 'Alder', fate: 'killed' }]);
        expect(store.getState().current?.board?.investigator(investigatorId('brin')).name).toBe(
          'Brin',
        );
      });

      it('ends the campaign as lost', async () => {
        const db = new IndexedDbStore('appstore-lose-test');
        const { store, campaignId } = await alderKilled(db);
        await store.getState().openCampaign(campaignId);

        await store.getState().loseCampaign(campaignId);

        expect((await db.loadCampaign(campaignId))?.log.result).toBe('lost');
        expect(store.getState().campaign?.log.result).toBe('lost');
      });
    });

    describe('openCampaign', () => {
      it('loads the campaign log with the games of that campaign only', async () => {
        const db = new IndexedDbStore('appstore-open-campaign-test');
        const store = createAppStore(db);
        await store.getState().startScenario({ ...start, title: 'A quick game' });
        const gameId = await store.getState().startCampaign(campaignStart);
        const campaignId = store.getState().campaigns[0]!.campaignId;

        await store.getState().openCampaign(campaignId);

        expect(store.getState().campaign).toMatchObject({
          campaignId,
          title: 'Night of the Zealot',
          log: { difficulty: 'easy', investigators: [{ code: 'alder', name: 'Alder' }] },
          games: [{ gameId, title: 'The Gathering' }],
        });
      });

      it("writes Alder's earned XP and trauma as one step that Undo takes back", async () => {
        const db = new IndexedDbStore('appstore-correct-campaign-test');
        const store = createAppStore(db);
        await store.getState().startCampaign(campaignStart);
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await store.getState().openCampaign(campaignId);

        await store.getState().correctCampaign([
          {
            type: 'AdjustCampaign',
            adjustment: { kind: 'xp', code: alder.code, account: 'earned', delta: 3 },
          },
          { type: 'AddTrauma', code: alder.code, kind: 'mental', amount: 1 },
        ]);
        expect(store.getState().campaign?.log.investigators).toMatchObject([
          { code: 'alder', xpEarned: 3, mentalTrauma: 1 },
        ]);
        expect(store.getState().writtenResolution).toMatchObject({ kind: 'correction' });

        await store.getState().undoResolution();
        expect((await db.loadCampaign(campaignId))?.log.investigators).toMatchObject([
          { code: 'alder', xpEarned: 0, mentalTrauma: 0 },
        ]);
      });

      it('writes nothing when one of the corrections is refused', async () => {
        const db = new IndexedDbStore('appstore-correct-refused-test');
        const store = createAppStore(db);
        await store.getState().startCampaign(campaignStart);
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await store.getState().openCampaign(campaignId);

        await expect(
          store.getState().correctCampaign([
            {
              type: 'AdjustCampaign',
              adjustment: { kind: 'xp', code: alder.code, account: 'earned', delta: 3 },
            },
            {
              type: 'AdjustCampaign',
              adjustment: { kind: 'xp', code: alder.code, account: 'spent', delta: 4 },
            },
          ]),
        ).rejects.toMatchObject({ rejection: { code: 'inconsistentAdjustment' } });
        expect((await db.loadCampaign(campaignId))?.log.investigators).toMatchObject([
          { code: 'alder', xpEarned: 0, xpSpent: 0 },
        ]);
      });

      it('marks a campaign that is not stored as missing', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-open-missing-campaign-test'));

        await store.getState().openCampaign(campaignId('gone'));

        expect(store.getState().campaign).toBeNull();
      });
    });

    describe('resolution', () => {
      const alderId = investigatorId('alder');
      const houseStillStanding = { kind: 'flag', value: true } as const;
      const noResolution = { kind: 'noResolution' } as const;

      it('proposes nothing while the game goes on', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-resolution-running-test'));

        await store.getState().startCampaign(campaignStart);

        expect(store.getState().current?.resolution).toBeUndefined();
      });

      it("proposes the campaign's no-resolution changes once Alder is defeated by horror", async () => {
        const store = createAppStore(new IndexedDbStore('appstore-resolution-proposed-test'));
        await store.getState().startCampaign(campaignStart);
        const campaignId = store.getState().campaigns[0]!.campaignId;

        await driveInsane(store, alderId);

        const resolution = store.getState().current?.resolution;
        expect(resolution?.campaignId).toBe(campaignId);
        expect(resolution?.reached).toEqual(noResolution);
        const proposal = resolution?.options
          .find((option) => option.outcome.kind === 'noResolution')
          ?.propose([]);
        const changes = proposal?.kind === 'changes' ? proposal.changes : undefined;
        expect(changes).toContainEqual({
          kind: 'command',
          command: { type: 'RecordStory', key: 'houseStillStanding', value: houseStillStanding },
        });
        expect(changes?.at(-1)).toEqual({
          kind: 'command',
          command: { type: 'AddTrauma', code: alder.code, kind: 'mental', amount: 1 },
        });
      });

      it('writes the confirmed changes into the campaign log and proposes nothing more', async () => {
        const db = new IndexedDbStore('appstore-resolution-write-test');
        const store = createAppStore(db);
        const gameId = (await store.getState().startCampaign(campaignStart))!;
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await driveInsane(store, alderId);
        const trauma = { type: 'AddTrauma', code: alder.code, kind: 'mental', amount: 1 } as const;

        await store.getState().writeResolution(noResolution, [trauma]);

        expect(store.getState().current?.resolution).toBeUndefined();
        const { log } = (await db.loadCampaign(campaignId))!;
        expect(log.playedScenarios).toEqual([
          { scenarioId: 'the-gathering', outcome: { kind: 'noResolution' } },
        ]);
        expect(log.investigators).toMatchObject([{ code: alder.code, mentalTrauma: 1 }]);
        await store.getState().openGame(gameId);
        expect(store.getState().current?.resolution).toBeUndefined();
      });

      it('proposes nothing more once the players wrote a replay of The Gathering, which stays next', async () => {
        const db = new IndexedDbStore('appstore-resolution-replay-test');
        const store = createAppStore(db);
        const gameId = (await store.getState().startCampaign(campaignStart))!;
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await driveInsane(store, alderId);

        await store
          .getState()
          .writeResolution(noResolution, [{ type: 'ReplayScenario', outcome: noResolution }]);

        expect(store.getState().current?.resolution).toBeUndefined();
        expect((await db.loadCampaign(campaignId))?.log.position).toBe(0);
        await store.getState().openGame(gameId);
        expect(store.getState().current?.resolution).toBeUndefined();
      });

      it('sends the players to the log when the game ends again after its resolution was written', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-resolution-in-log-test'));
        await store.getState().startCampaign(campaignStart);
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await driveInsane(store, alderId);
        await store.getState().writeResolution(noResolution, []);
        await store.getState().actions.undo();
        const afterUndo = store.getState().current?.inLog;

        await driveInsane(store, alderId);

        expect(afterUndo).toBeUndefined();
        expect(store.getState().current?.resolution).toBeUndefined();
        expect(store.getState().current?.inLog).toBe(campaignId);
      });

      it('sends no one to the log while the resolution waits to be written', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-resolution-not-in-log-test'));
        await store.getState().startCampaign(campaignStart);

        await driveInsane(store, alderId);

        expect(store.getState().current?.resolution).toBeDefined();
        expect(store.getState().current?.inLog).toBeUndefined();
      });

      it('proposes the resolution again when the ended game is reopened before it is written', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-resolution-reopen-test'));
        const gameId = (await store.getState().startCampaign(campaignStart))!;
        await driveInsane(store, alderId);
        // The options' proposals are functions, so the test compares what they propose.
        const pending = () => {
          const resolution = store.getState().current?.resolution;
          return {
            reached: resolution?.reached,
            campaignId: resolution?.campaignId,
            options: resolution?.options.map(({ outcome, propose }) => [outcome, propose([])]),
          };
        };
        const proposed = pending();

        await store.getState().openGame(gameId);

        expect(pending()).toEqual(proposed);
      });

      it("offers each of The Gathering's resolutions in the guide's order, then no resolution", async () => {
        const store = createAppStore(new IndexedDbStore('appstore-resolution-options-test'));
        await store.getState().startCampaign(campaignStart);

        await driveInsane(store, alderId);

        expect(
          store.getState().current?.resolution?.options.map((option) => option.outcome),
        ).toEqual([
          { kind: 'resolution', id: 'R1' },
          { kind: 'resolution', id: 'R2' },
          { kind: 'resolution', id: 'R3' },
          noResolution,
        ]);
      });

      it('records the resolution the players picked instead of the one the game reached', async () => {
        const db = new IndexedDbStore('appstore-resolution-picked-test');
        const store = createAppStore(db);
        await store.getState().startCampaign(campaignStart);
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await driveInsane(store, alderId);

        await store.getState().writeResolution({ kind: 'resolution', id: resolutionId('R2') }, []);

        expect((await db.loadCampaign(campaignId))?.log.playedScenarios).toEqual([
          { scenarioId: 'the-gathering', outcome: { kind: 'resolution', id: 'R2' } },
        ]);
      });

      it('refuses a resolution The Gathering does not have and writes nothing', async () => {
        const db = new IndexedDbStore('appstore-resolution-unknown-test');
        const store = createAppStore(db);
        await store.getState().startCampaign(campaignStart);
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await driveInsane(store, alderId);
        const r9 = { kind: 'resolution', id: resolutionId('R9') } as const;

        await expect(store.getState().writeResolution(r9, [])).rejects.toThrow(
          'Not one of the scenario resolutions',
        );
        expect((await db.loadCampaign(campaignId))?.log.playedScenarios).toEqual([]);
      });

      it('writes nothing and keeps the proposal when the log refuses a change', async () => {
        const db = new IndexedDbStore('appstore-resolution-refused-test');
        const store = createAppStore(db);
        await store.getState().startCampaign(campaignStart);
        const campaignId = store.getState().campaigns[0]!.campaignId;
        await driveInsane(store, alderId);
        const stranger = investigatorCode('stranger');

        await expect(
          store
            .getState()
            .writeResolution(noResolution, [{ type: 'AwardXp', code: stranger, amount: 2 }]),
        ).rejects.toBeInstanceOf(CampaignCommandRejected);

        expect((await db.loadCampaign(campaignId))?.log.playedScenarios).toEqual([]);
        expect(store.getState().current?.resolution).toBeDefined();
      });

      describe('after the no-resolution changes are written', () => {
        it('takes them back out of the log and proposes the resolution again', async () => {
          const db = new IndexedDbStore('appstore-resolution-undo-test');
          const store = createAppStore(db);
          await store.getState().startCampaign(campaignStart);
          const campaignId = store.getState().campaigns[0]!.campaignId;
          await driveInsane(store, alderId);
          await store.getState().writeResolution(noResolution, []);
          await store.getState().openCampaign(campaignId);

          await store.getState().undoResolution();

          expect((await db.loadCampaign(campaignId))?.log.playedScenarios).toEqual([]);
          expect(store.getState().campaign?.log.playedScenarios).toEqual([]);
          expect(store.getState().current?.resolution?.reached).toEqual(noResolution);
          expect(store.getState().writtenResolution).toBeUndefined();
        });

        it('refuses to take them back once the log has changed since, and keeps them', async () => {
          const db = new IndexedDbStore('appstore-resolution-undo-conflict-test');
          const store = createAppStore(db);
          await store.getState().startCampaign(campaignStart);
          const campaignId = store.getState().campaigns[0]!.campaignId;
          await driveInsane(store, alderId);
          await store.getState().writeResolution(noResolution, []);
          await db.appendCampaignEvents(campaignId, [
            { type: 'XpChanged', code: alder.code, account: 'earned', delta: 1 },
          ]);

          await expect(store.getState().undoResolution()).rejects.toBeInstanceOf(SeqConflictError);

          expect((await db.loadCampaign(campaignId))?.log.playedScenarios).toEqual([
            { scenarioId: 'the-gathering', outcome: noResolution },
          ]);
          expect(store.getState().writtenResolution?.campaignId).toBe(campaignId);
        });

        it('offers no undo once the players dismissed it', async () => {
          const store = createAppStore(new IndexedDbStore('appstore-resolution-dismiss-test'));
          await store.getState().startCampaign(campaignStart);
          const campaignId = store.getState().campaigns[0]!.campaignId;
          await driveInsane(store, alderId);
          await store.getState().writeResolution(noResolution, []);
          expect(store.getState().writtenResolution?.campaignId).toBe(campaignId);

          store.getState().dismissWrittenResolution();

          expect(store.getState().writtenResolution).toBeUndefined();
          await expect(store.getState().undoResolution()).rejects.toThrow(
            'No resolution to take back',
          );
        });
      });

      it('proposes the resolution of a standalone game without a campaign to write', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-resolution-standalone-test'));
        await store.getState().startScenario(start);

        await driveInsane(store, alderId);

        const resolution = store.getState().current?.resolution;
        expect(resolution?.campaignId).toBeUndefined();
        expect(resolution?.options.length).toBeGreaterThan(0);
        await expect(store.getState().writeResolution(noResolution, [])).rejects.toThrow(
          'No resolution to write',
        );
      });
    });

    describe('actions', () => {
      it("stores an action's events, so reopening the game shows the same state", async () => {
        const db = 'appstore-play-test';
        const store = createAppStore(new IndexedDbStore(db));
        const id = await store.getState().startScenario(start);

        await store.getState().actions.nextPhase();

        expect(store.getState().current?.state.meta.phase).toBe('investigation');
        const reopened = createAppStore(new IndexedDbStore(db));
        await reopened.getState().openGame(id);
        expect(reopened.getState().current?.state).toEqual(store.getState().current?.state);
      });

      it('rebuilds the scenario rules when a saved game is opened, so it can be played on', async () => {
        const db = 'appstore-reopen-play-test';
        const id = await createAppStore(new IndexedDbStore(db)).getState().startScenario(start);
        const reopened = createAppStore(new IndexedDbStore(db));
        await reopened.getState().openGame(id);

        await reopened.getState().actions.nextPhase();

        expect(reopened.getState().current).toMatchObject({
          playable: true,
          state: { meta: { phase: 'investigation' } },
        });
      });

      it("keeps a refused action's reason and shows the state unchanged", async () => {
        const store = createAppStore(new IndexedDbStore('appstore-refused-test'));
        await store.getState().startScenario(start);
        const before = store.getState().current?.state;

        await store.getState().actions.startTurn(investigatorId('alder'));

        expect(store.getState().current?.rejection).toMatchObject({
          code: 'wrongPhase',
          actual: 'setup',
        });
        expect(store.getState().current?.state).toBe(before);
      });

      it('clears the refusal once the next action succeeds', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-refused-clear-test'));
        await store.getState().startScenario(start);
        await store.getState().actions.startTurn(investigatorId('alder'));

        await store.getState().actions.nextPhase();

        expect(store.getState().current?.rejection).toBeUndefined();
      });

      it('runs actions sent without waiting in the order they were sent', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-order-test'));
        await store.getState().startScenario(start);

        await Promise.all([
          store.getState().actions.nextPhase(),
          store.getState().actions.startTurn(investigatorId('alder')),
        ]);

        expect(store.getState().current?.state.meta).toMatchObject({
          phase: 'investigation',
          turn: { investigatorId: 'alder' },
        });
      });

      it('is busy from the moment an action is sent until it is stored', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-busy-test'));
        await store.getState().startScenario(start);

        const sent = store.getState().actions.nextPhase();
        const busyWhileSent = store.getState().current?.busy;
        await sent;

        expect(busyWhileSent).toBe(true);
        expect(store.getState().current?.busy).toBe(false);
      });

      it('undoes the last action in memory and in storage', async () => {
        const db = new IndexedDbStore('appstore-undo-test');
        const store = createAppStore(db);
        const id = await store.getState().startScenario(start);
        const atSetup = store.getState().current?.state;
        await store.getState().actions.nextPhase();

        await store.getState().actions.undo();

        expect(store.getState().current?.state).toEqual(atSetup);
        expect((await db.loadGame(id))?.state).toEqual(atSetup);
      });

      it('can undo once a step was played, never the scenario start', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-can-undo-test'));
        await store.getState().startScenario(start);
        const atStart = store.getState().current?.canUndo;

        await store.getState().actions.nextPhase();

        expect(atStart).toBe(false);
        expect(store.getState().current?.canUndo).toBe(true);
      });

      it('never undoes the scenario start', async () => {
        const store = createAppStore(new IndexedDbStore('appstore-undo-start-test'));
        await store.getState().startScenario(start);
        const atSetup = store.getState().current?.state;

        await store.getState().actions.undo();

        expect(store.getState().current?.state).toEqual(atSetup);
      });

      it('refuses to play a game whose scenario is not in the catalog', async () => {
        const store = createAppStore(
          new IndexedDbStore('appstore-unknown-scenario-test'),
          () => undefined,
        );
        await store.getState().startScenario(start);

        await expect(store.getState().actions.nextPhase()).rejects.toThrow(
          'No playable game is open',
        );
        expect(store.getState().current).toMatchObject({ playable: false, board: undefined });
      });

      describe("during Alder's turn", () => {
        async function aldersTurn(db: string) {
          const store = createAppStore(new IndexedDbStore(db));
          await store.getState().startScenario(start);
          await store.getState().actions.nextPhase();
          await store.getState().actions.startTurn(investigatorId('alder'));
          return store;
        }
        const alderIn = (store: Awaited<ReturnType<typeof aldersTurn>>) =>
          store.getState().current?.board?.investigator(investigatorId('alder'));

        it("leaves an investigation's skill test open for the players to answer", async () => {
          const store = await aldersTurn('actions-investigate-test');

          await store.getState().actions.investigate();

          expect(store.getState().current?.state.pending).toMatchObject([
            { kind: 'skillTestResult', decider: { investigatorId: 'alder' } },
          ]);
        });

        it.each([
          [1, 'pass'],
          [0, 'fail'],
        ])(
          'finds %i clues once the players answer the investigation with %s',
          async (clues, option) => {
            const store = await aldersTurn(`actions-answer-${option}-test`);
            await store.getState().actions.investigate();

            await store.getState().actions.answer(option);

            expect(store.getState().current?.state.pending).toEqual([]);
            expect(alderIn(store)).toMatchObject({ clues });
          },
        );

        it('refuses an answer while no decision is open', async () => {
          const store = await aldersTurn('actions-answer-none-test');

          await store.getState().actions.answer('pass');

          expect(store.getState().current?.rejection).toEqual({ code: 'noPendingDecision' });
        });

        it('counts off one action for the investigation', async () => {
          const store = await aldersTurn('actions-investigate-spends-test');

          await store.getState().actions.investigate();

          expect(alderIn(store)).toMatchObject({ actions: 2 });
        });

        it('refuses an investigation with no action left and changes nothing', async () => {
          const store = await aldersTurn('actions-investigate-none-left-test');
          await store.getState().actions.correct({
            kind: 'actions',
            investigatorId: investigatorId('alder'),
            delta: -3,
          });

          await store.getState().actions.investigate();

          expect(store.getState().current?.rejection).toMatchObject({
            code: 'invalidActionAdjustment',
          });
          expect(store.getState().current?.state.pending).toEqual([]);
          expect(alderIn(store)).toMatchObject({ actions: 0 });
        });

        it('changes the actions left of the investigator whose turn it is', async () => {
          const store = await aldersTurn('actions-adjust-actions-test');

          await store.getState().actions.correct({
            kind: 'actions',
            investigatorId: investigatorId('alder'),
            delta: -1,
          });

          expect(alderIn(store)).toMatchObject({ actions: 2 });
        });

        it.each([
          { token: 'resource', delta: -2, expected: { resources: 3 } },
          { token: 'damage', delta: 1, expected: { damage: 1 } },
          { token: 'horror', delta: 2, expected: { horror: 2 } },
        ] as const)(
          'steps $token by $delta (from 5 resources, no damage, no horror)',
          async ({ token, delta, expected }) => {
            const store = await aldersTurn(`actions-adjust-${token}-test`);

            await store.getState().actions.perform({
              type: 'AdjustInvestigator',
              investigatorId: investigatorId('alder'),
              token,
              delta,
            });

            expect(alderIn(store)).toMatchObject(expected);
          },
        );

        it('places doom on the current agenda', async () => {
          const store = await aldersTurn('actions-doom-test');

          await store.getState().actions.perform(placeDoomOnAgenda(1));

          expect(store.getState().current?.board).toMatchObject({
            agenda: { name: "What's Going On?!", doom: 1, threshold: 3 },
            doomInPlay: 1,
          });
        });

        // Seed 3 puts Dissonant Voices on top of the encounter deck.
        it('leaves out the encounter card the players resolved in its revelation dialog', async () => {
          const store = await aldersTurn('actions-drawn-cards-test');
          await store.getState().actions.perform(encounterDraw(investigatorId('alder')));

          await store.getState().actions.answer('resolve');

          expect(
            store.getState().current?.board?.investigator(investigatorId('alder')),
          ).toMatchObject({
            threatArea: ['Dissonant Voices'],
          });
          expect(store.getState().current?.notices).toEqual([]);
        });

        it('remembers the enemy whose spawn location the players choose until they cancel', async () => {
          const store = await aldersTurn('actions-spawning-test');
          const ghoulPriest = store
            .getState()
            .current?.board?.encounter.setAside.find(({ name }) => name === 'Ghoul Priest');
          if (!ghoulPriest) throw new Error('the Ghoul Priest is set aside at setup');

          store.getState().startPick({ kind: 'spawn', enemy: ghoulPriest });
          const chosen = store.getState().current?.picking;
          store.getState().cancelPick();

          expect(chosen).toEqual({ kind: 'spawn', enemy: ghoulPriest });
          expect(store.getState().current?.picking).toBeUndefined();
        });

        it('remembers the investigator a card effect moves until the players cancel', async () => {
          const store = await aldersTurn('actions-move-by-card-test');
          const alder = investigatorId('alder');

          store.getState().startPick({ kind: 'moveByCard', investigator: alder });
          const moving = store.getState().current?.picking;
          store.getState().cancelPick();

          expect(moving).toEqual({ kind: 'moveByCard', investigator: alder });
          expect(store.getState().current?.picking).toBeUndefined();
        });

        it('keeps one pick on the map: a new pick replaces the last', async () => {
          const store = await aldersTurn('actions-one-map-pick-test');
          const ghoulPriest = store
            .getState()
            .current?.board?.encounter.setAside.find(({ name }) => name === 'Ghoul Priest');
          if (!ghoulPriest) throw new Error('the Ghoul Priest is set aside at setup');

          store.getState().startPick({ kind: 'spawn', enemy: ghoulPriest });
          store.getState().startPick({ kind: 'moveByCard', investigator: investigatorId('alder') });
          const afterMove = store.getState().current?.picking;
          store.getState().startPick({ kind: 'spawn', enemy: ghoulPriest });

          expect(afterMove).toEqual({ kind: 'moveByCard', investigator: investigatorId('alder') });
          expect(store.getState().current?.picking).toEqual({ kind: 'spawn', enemy: ghoulPriest });
        });
      });

      describe('with an act whose reverse side names a card the game lacks', () => {
        // Trapped's reverse side also reveals a Secret Room, which The Gathering has no copy of.
        const trappedWithSecretRoom = {
          ...cardStats(theGatheringCards, GATHERING_CODES.trapped),
          abilities: [whenAdvanced(revealLocation(onlyCopy(cardCode('secret_room'))))],
        };
        const cards = cardDbWith(start.ctx.cards, [trappedWithSecretRoom]);
        const secretRoomGathering = { ...start, ctx: { ...start.ctx, cards } };

        /**
         * Alder finds Trapped's 2 clues in the Study and spends them, and the players continue from
         * its back, which skips the reveal.
         */
        async function advancedTrapped(db: string) {
          const store = createAppStore(new IndexedDbStore(db), () => ({
            id: 'secret-room',
            nameKey: 'scenario.theGathering.name',
            definition: theGathering,
            cards,
          }));
          await store.getState().startScenario(secretRoomGathering);
          await store.getState().actions.nextPhase();
          await store.getState().actions.startTurn(investigatorId('alder'));
          await store.getState().actions.investigate();
          await store.getState().actions.answer('pass');
          await store.getState().actions.investigate();
          await store.getState().actions.answer('pass');
          await store
            .getState()
            .actions.advanceAct([{ investigator: investigatorId('alder'), clues: 2 }]);
          // The players read Trapped's back first; Continue lets the game run it.
          await store.getState().actions.answer('continue');
          return store;
        }

        it('shows the skipped effect until the players dismiss it', async () => {
          const store = await advancedTrapped('actions-skipped-dismiss-test');
          const shown = store.getState().current?.notices;

          store.getState().dismissNotice('skippedEffects');

          expect(shown).toEqual([
            {
              kind: 'skippedEffects',
              effects: [
                {
                  kind: 'missingCard',
                  card: 'Trapped',
                  effect: 'RevealLocation',
                  missing: ['secret_room'],
                },
              ],
            },
          ]);
          expect(store.getState().current?.notices).toEqual([]);
        });

        it('keeps the skipped effect through a refused tap and a correction made while the question waits', async () => {
          const store = await advancedTrapped('actions-skipped-next-step-test');

          await store.getState().actions.answer('pass');
          const afterRefusal = store.getState().current?.notices;
          await store.getState().actions.correct({
            kind: 'actions',
            investigatorId: investigatorId('alder'),
            delta: -1,
          });

          expect(afterRefusal).toHaveLength(1);
          expect(store.getState().current?.notices).toEqual(afterRefusal);
        });
      });

      it.each([
        ['investigate', (actions: GameActions) => actions.investigate()],
        ['endTurn', (actions: GameActions) => actions.endTurn()],
        ['advanceAct', (actions: GameActions) => actions.advanceAct()],
      ])('refuses %s while no one is taking their turn', async (name, action) => {
        const store = createAppStore(new IndexedDbStore(`appstore-no-turn-${name}-test`));
        await store.getState().startScenario(start);
        await store.getState().actions.nextPhase();
        expect(store.getState().current?.state.meta).toMatchObject({ phase: 'investigation' });
        expect(store.getState().current?.state.meta.turn).toBeUndefined();

        await action(store.getState().actions);

        expect(store.getState().current?.rejection).toEqual({ code: 'noTurnInProgress' });
      });
    });
  });
});
