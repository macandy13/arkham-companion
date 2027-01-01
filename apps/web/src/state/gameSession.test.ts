import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  byName,
  cardDbWith,
  execute,
  emptyState,
  investigatorCardStats,
  investigatorCode,
  investigatorId,
  instanceId,
  newGame,
  PlayTable,
  scenario,
  type InvestigatorCard,
  type ScenarioDefinition,
} from '@arkham/engine';
import { GATHERING_CODES, theGathering, theGatheringCards } from '@arkham/scenarios';
import { IndexedDbStore } from '../storage/IndexedDbStore';
import { GameSession, skippedEffects } from './gameSession';

describe('GameSession on The Gathering', () => {
  const alder: InvestigatorCard = {
    code: investigatorCode('alder'),
    name: 'Alder',
    health: 6,
    sanity: 8,
    skills: { willpower: 3, intellect: 3, combat: 3, agility: 3 },
  };
  const ctx = {
    cards: cardDbWith(theGatheringCards, [investigatorCardStats(alder)]),
    scenario: theGathering,
  };
  const setup = scenario.compileSetup(ctx, {
    difficulty: 'easy',
    seed: 3,
    investigators: [{ id: investigatorId('alder'), code: alder.code }],
  });

  /** A stored game of The Gathering, set up and not yet played, in database `name`. */
  async function storedGame(name: string) {
    const store = new IndexedDbStore(name);
    const gameId = await store.createGame({ title: 'The Gathering' });
    await store.appendEvents(gameId, execute(ctx, emptyState(), setup).events);
    return { store, gameId };
  }

  it('stores an action and its skill test as one undo group', async () => {
    const { store, gameId } = await storedGame('session-group-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => table.nextPhase());
    await session.play((table) => table.startTurn(investigatorId('alder')));
    const beforeInvestigating = session.state;

    await session.play((table) => table.investigate(byName('Alder'), { result: 'fail' }));
    await store.undoLast(gameId);

    expect((await store.loadGame(gameId))?.state).toEqual(beforeInvestigating);
  });

  it('stores nothing of a step whose second verb is refused', async () => {
    const { store, gameId } = await storedGame('session-refused-step-test');
    const session = await GameSession.open(store, gameId, ctx);
    const atSetup = session.state;

    const rejection = await session.play((table) => {
      table.nextPhase();
      table.endTurn(investigatorId('alder'));
    });

    expect(rejection).toEqual({ code: 'turnNotInProgress', investigatorId: 'alder' });
    expect(session.state).toBe(atSetup);
    expect((await store.loadGame(gameId))?.state).toEqual(atSetup);
  });

  it('takes back a step in memory and in storage alike', async () => {
    const { store, gameId } = await storedGame('session-undo-test');
    const session = await GameSession.open(store, gameId, ctx);
    const atSetup = session.state;
    await session.play((table) => table.nextPhase());

    await session.undo();

    expect(session.state).toEqual(atSetup);
    expect((await store.loadGame(gameId))?.state).toEqual(atSetup);
  });

  it('goes back to right after a step of the log, in memory and in storage alike', async () => {
    const { store, gameId } = await storedGame('session-undo-to-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => table.nextPhase());
    const afterNextPhase = session.state;
    const nextPhaseStep = session.entries.at(-1)?.commandId ?? '';
    await session.play((table) => table.startTurn(investigatorId('alder')));
    await session.play((table) => table.investigate(byName('Alder'), { result: 'fail' }));

    await session.undoTo(nextPhaseStep);

    expect(session.state).toEqual(afterNextPhase);
    expect((await store.loadGame(gameId))?.state).toEqual(afterNextPhase);
  });

  it.each([
    { case: 'a step the log does not hold', step: 'no_such_step' },
    { case: 'the newest step', step: 'newest' },
  ])('changes nothing when going back to $case', async ({ step }) => {
    const { store, gameId } = await storedGame(`session-undo-to-nothing-${step}`);
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => table.nextPhase());
    const afterNextPhase = session.state;
    const newest = session.entries.at(-1)?.commandId ?? '';

    await session.undoTo(step === 'newest' ? newest : step);

    expect(session.state).toEqual(afterNextPhase);
  });

  it('goes back to the scenario start, which stays', async () => {
    const { store, gameId } = await storedGame('session-undo-to-start-test');
    const session = await GameSession.open(store, gameId, ctx);
    const atSetup = session.state;
    const start = session.entries[0]?.commandId ?? '';
    await session.play((table) => table.nextPhase());
    await session.play((table) => table.startTurn(investigatorId('alder')));

    await session.undoTo(start);

    expect(session.state).toEqual(atSetup);
    expect(session.canUndo).toBe(false);
  });

  it('keeps why the game did a change by itself, also after reopening the game', async () => {
    const { store, gameId } = await storedGame('session-causes-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => table.nextPhase());
    await session.play((table) => table.startTurn(investigatorId('alder')));
    await session.play((table) => table.endTurn(investigatorId('alder')));
    await session.play((table) => table.nextPhase());

    await session.play((table) => table.nextPhase());

    const reopened = await GameSession.open(store, gameId, ctx);
    const resources = reopened.entries.filter(
      ({ event }) =>
        event.type === 'TokensChanged' && 'investigatorId' in event && event.token === 'resource',
    );
    expect(resources.at(-1)?.cause).toEqual({ kind: 'rule', step: 'drawAndGain' });
  });

  it('knows when each step was stored, also after reopening the game', async () => {
    const { store, gameId } = await storedGame('session-step-times-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => table.nextPhase());
    const step = session.entries.at(-1)?.commandId ?? '';
    const [stored] = (await store.loadEvents(gameId)).filter((event) => event.commandId === step);

    const reopened = await GameSession.open(store, gameId, ctx);

    expect(session.stepTimes.get(step)).toBe(stored?.timestamp);
    expect(reopened.stepTimes.get(step)).toBe(stored?.timestamp);
  });

  it('names the effects a step skipped for a missing card, after a reload too, until the next step', async () => {
    // With two Ghoul Priests set aside, The Barrier's reverse side cannot tell which one spawns.
    const twoPriests: ScenarioDefinition = {
      ...theGathering,
      setup: theGathering.setup.map((step) =>
        step.kind === 'setAside'
          ? { ...step, codes: [...step.codes, GATHERING_CODES.ghoulPriest] }
          : step,
      ),
    };
    const twoPriestsCtx = { ...ctx, scenario: twoPriests };
    const store = new IndexedDbStore('session-skipped-effect-test');
    const gameId = await store.createGame({ title: 'The Gathering' });
    const twoPriestsSetup = scenario.compileSetup(twoPriestsCtx, {
      difficulty: 'easy',
      seed: 3,
      investigators: [{ id: investigatorId('alder'), code: alder.code }],
    });
    await store.appendEvents(gameId, execute(twoPriestsCtx, emptyState(), twoPriestsSetup).events);
    const session = await GameSession.open(store, gameId, twoPriestsCtx);
    // Act 1 (Trapped) advances first, without its clues, so that The Barrier is current.
    await session.play((table) => table.play({ type: 'Advance', deck: 'act' }));

    await session.play((table) => table.play({ type: 'Advance', deck: 'act' }));
    const afterTheBarrier = session.skippedEffects;
    const reopened = await GameSession.open(store, gameId, twoPriestsCtx);
    await session.play((table) => table.nextPhase());

    expect(afterTheBarrier).toEqual([
      { kind: 'missingCard', card: 'The Barrier', effect: 'SpawnEnemy', missing: ['Ghoul Priest'] },
    ]);
    expect(reopened.skippedEffects).toEqual(afterTheBarrier);
    expect(session.skippedEffects).toEqual([]);
  });

  it('lists the locations Trapped puts into play, again when the game is opened anew, until dismissed', async () => {
    const { store, gameId } = await storedGame('session-new-locations-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => table.nextPhase());
    await session.play((table) => table.startTurn(investigatorId('alder')));
    await session.play((table) => table.investigate(byName('Alder'), { result: 'pass' }));
    await session.play((table) => table.investigate(byName('Alder'), { result: 'pass' }));

    await session.play((table) => table.spendCluesToAdvanceAct());
    const told = (open: GameSession) =>
      open.newLocations.map(({ id, came }) => [open.board.location(id).name, came]);
    const reopened = await GameSession.open(store, gameId, ctx);
    const toldAgain = told(reopened);
    await reopened.dismissNotice('newLocations');
    const afterDone = await GameSession.open(store, gameId, ctx);

    expect([told(session), toldAgain]).toEqual([
      [
        ['Hallway', 'enteredPlay'],
        ['Attic', 'enteredPlay'],
        ['Cellar', 'enteredPlay'],
        ['Parlor', 'enteredPlay'],
      ],
      [
        ['Hallway', 'enteredPlay'],
        ['Attic', 'enteredPlay'],
        ['Cellar', 'enteredPlay'],
        ['Parlor', 'enteredPlay'],
      ],
    ]);
    expect(afterDone.newLocations).toEqual([]);
  });

  // Seed 3 puts Dissonant Voices on top of the encounter deck.
  it('lists the encounter cards a step drew and where they went, until it is undone', async () => {
    const { store, gameId } = await storedGame('session-drawn-cards-test');
    const session = await GameSession.open(store, gameId, ctx);

    await session.play((table) => {
      table.drawEncounterCard(investigatorId('alder'));
      table.resolveRevelation(byName('Dissonant Voices'));
    });
    const drawn = session.drawnCards.map(({ card, drawnFor, place }) => [
      card.name,
      drawnFor,
      place,
    ]);
    await session.undo();

    expect(drawn).toEqual([
      ['Dissonant Voices', 'alder', { kind: 'threatArea', investigator: 'alder' }],
    ]);
    expect(session.drawnCards).toEqual([]);
  });

  // Seed 3 puts Dissonant Voices on top of the encounter deck.
  it("shows the last step's drawn cards again when the game is opened anew", async () => {
    const { store, gameId } = await storedGame('session-drawn-cards-reload-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => {
      table.drawEncounterCard(investigatorId('alder'));
      table.resolveRevelation(byName('Dissonant Voices'));
    });

    const reopened = await GameSession.open(store, gameId, ctx);

    expect(
      reopened.drawnCards.map(({ card, drawnFor, place }) => [card.name, drawnFor, place]),
    ).toEqual([['Dissonant Voices', 'alder', { kind: 'threatArea', investigator: 'alder' }]]);
  });

  it("shows the earlier step's drawn cards again after the later step was undone", async () => {
    const { store, gameId } = await storedGame('session-undone-step-notices-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => {
      table.drawEncounterCard(investigatorId('alder'));
      table.resolveRevelation(byName('Dissonant Voices'));
    });
    await session.play((table) => table.nextPhase());
    await session.undo();

    const reopened = await GameSession.open(store, gameId, ctx);

    expect(reopened.drawnCards.map(({ card }) => card.name)).toEqual(['Dissonant Voices']);
  });

  it('keeps drawn cards the players dismissed hidden when the game is opened anew', async () => {
    const { store, gameId } = await storedGame('session-dismissed-notice-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => {
      table.drawEncounterCard(investigatorId('alder'));
      table.resolveRevelation(byName('Dissonant Voices'));
    });
    await session.dismissNotice('drawnCards');

    const reopened = await GameSession.open(store, gameId, ctx);

    expect([session.drawnCards, reopened.drawnCards]).toEqual([[], []]);
  });

  // After a reload the new step gets the undone step's id back.
  it('shows the drawn cards of a step played again after a reload once its dismissed one was undone', async () => {
    const { store, gameId } = await storedGame('session-dismissed-then-undone-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => {
      table.drawEncounterCard(investigatorId('alder'));
      table.resolveRevelation(byName('Dissonant Voices'));
    });
    await session.dismissNotice('drawnCards');
    await session.undo();
    const reloaded = await GameSession.open(store, gameId, ctx);
    await reloaded.play((table) => {
      table.drawEncounterCard(investigatorId('alder'));
      table.resolveRevelation(byName('Dissonant Voices'));
    });

    const reopened = await GameSession.open(store, gameId, ctx);

    expect(reopened.drawnCards.map(({ card }) => card.name)).toEqual(['Dissonant Voices']);
  });

  it("opens a game with no step played yet with alder's opening hand and no drawn card", async () => {
    const { store, gameId } = await storedGame('session-no-step-notices-test');

    const session = await GameSession.open(store, gameId, ctx);

    expect([session.drawnCards, session.skippedEffects]).toEqual([
      [],
      [{ kind: 'openingHand', investigatorId: investigatorId('alder'), investigator: 'Alder' }],
    ]);
  });

  it('opens a game whose opening hands the players dismissed without notices', async () => {
    const { store, gameId } = await storedGame('session-opening-hands-read-test');
    await (await GameSession.open(store, gameId, ctx)).dismissNotice('skippedEffects');

    const reopened = await GameSession.open(store, gameId, ctx);

    expect(reopened.skippedEffects).toEqual([]);
  });

  it("opens a game whose last step drew nothing without the earlier step's notices", async () => {
    const { store, gameId } = await storedGame('session-later-step-notices-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => {
      table.drawEncounterCard(investigatorId('alder'));
      table.resolveRevelation(byName('Dissonant Voices'));
    });
    await session.play((table) => table.nextPhase());

    const reopened = await GameSession.open(store, gameId, ctx);

    expect(reopened.drawnCards).toEqual([]);
  });

  it('keeps the Attic revealed on entering through the answer to its horror, also when opened anew', async () => {
    const { store, gameId } = await storedGame('session-asking-step-notices-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => table.nextPhase());
    await session.play((table) => table.startTurn(investigatorId('alder')));
    await session.play((table) => table.investigate(byName('Alder'), { result: 'pass' }));
    await session.play((table) => table.investigate(byName('Alder'), { result: 'pass' }));
    await session.play((table) => table.spendCluesToAdvanceAct());
    // Entering the Attic reveals it and asks for its horror; taking it is the answer's own step.
    await session.play((table) => table.moveTo(investigatorId('alder'), byName('Attic')));

    await session.play((table) => table.takeWounds(byName('Alder')));
    const told = (open: GameSession) =>
      open.newLocations.map(({ id, came }) => [open.board.location(id).name, came]);
    const reopened = await GameSession.open(store, gameId, ctx);

    expect([told(session), told(reopened)]).toEqual([
      [['Attic', 'revealed']],
      [['Attic', 'revealed']],
    ]);
  });

  it("shows the Attic no more when opened anew once the answer's notices were dismissed", async () => {
    const { store, gameId } = await storedGame('session-asking-step-dismissed-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => table.nextPhase());
    await session.play((table) => table.startTurn(investigatorId('alder')));
    await session.play((table) => table.investigate(byName('Alder'), { result: 'pass' }));
    await session.play((table) => table.investigate(byName('Alder'), { result: 'pass' }));
    await session.play((table) => table.spendCluesToAdvanceAct());
    await session.play((table) => table.moveTo(investigatorId('alder'), byName('Attic')));
    await session.play((table) => table.takeWounds(byName('Alder')));

    await session.dismissNotice('newLocations');
    const reopened = await GameSession.open(store, gameId, ctx);

    expect(reopened.newLocations).toEqual([]);
  });

  it('shows the Attic no more after its horror once it was read before the question', async () => {
    const { store, gameId } = await storedGame('session-asking-step-read-before-test');
    const session = await GameSession.open(store, gameId, ctx);
    await session.play((table) => table.nextPhase());
    await session.play((table) => table.startTurn(investigatorId('alder')));
    await session.play((table) => table.investigate(byName('Alder'), { result: 'pass' }));
    await session.play((table) => table.investigate(byName('Alder'), { result: 'pass' }));
    await session.play((table) => table.spendCluesToAdvanceAct());
    await session.play((table) => table.moveTo(investigatorId('alder'), byName('Attic')));

    await session.dismissNotice('newLocations');
    await session.play((table) => table.takeWounds(byName('Alder')));
    const reopened = await GameSession.open(store, gameId, ctx);

    expect([session.newLocations, reopened.newLocations]).toEqual([[], []]);
  });

  it('reloads what another tab stored when its own write is refused', async () => {
    const { store, gameId } = await storedGame('session-two-tabs-test');
    const firstTab = await GameSession.open(store, gameId, ctx);
    const secondTab = await GameSession.open(store, gameId, ctx);
    await firstTab.play((table) => table.nextPhase());

    await expect(secondTab.play((table) => table.nextPhase())).rejects.toThrow();

    expect(secondTab.state).toEqual(firstTab.state);
  });
});

describe('skippedEffects', () => {
  it('asks alder and daisy for their opening hands as the scenario starts', () => {
    const southside = instanceId('southside');
    const alder = investigatorId('alder');
    const daisy = investigatorId('daisy');
    const table = PlayTable.start(
      newGame()
        .withLocation(southside, blankLocation('southside'), { revealed: true })
        .withInvestigator(alder, { locationId: southside, name: 'Alder Ashcroft' })
        .withInvestigator(daisy, { locationId: southside, name: 'Daisy Walker' }),
    );

    const notices = skippedEffects(
      { cards: cardDbWith(theGatheringCards, []), scenario: theGathering },
      table.state,
      table.entries.map(({ event }) => event),
    );

    expect(notices).toEqual([
      { kind: 'openingHand', investigatorId: alder, investigator: 'Alder Ashcroft' },
      { kind: 'openingHand', investigatorId: daisy, investigator: 'Daisy Walker' },
    ]);
  });

  it('turns the upkeep draw no card asked for into alder’s upkeep at the table', () => {
    const southside = instanceId('southside');
    const alder = investigatorId('alder');
    const { context, state } = newGame()
      .withLocation(southside, blankLocation('southside'), { revealed: true })
      .withInvestigator(alder, { locationId: southside, name: 'Alder Ashcroft' })
      .start();

    const notices = skippedEffects({ ...context, scenario: theGathering }, state, [
      { type: 'CommandDeferred', command: { type: 'DrawCards', investigatorId: alder, amount: 1 } },
    ]);

    expect(notices).toEqual([
      { kind: 'upkeep', investigatorId: alder, investigator: 'Alder Ashcroft', draw: 1 },
    ]);
  });

  it('names the card whose ability asked alder to draw', () => {
    const southside = instanceId('southside');
    const alder = investigatorId('alder');
    const { context, state } = newGame()
      .withLocation(southside, blankLocation('southside', { name: 'Southside' }), {
        revealed: true,
      })
      .withInvestigator(alder, { locationId: southside, name: 'Alder Ashcroft' })
      .start();
    const draw = {
      type: 'DrawCards',
      investigatorId: alder,
      amount: 3,
      source: { cardId: southside, window: 'action' },
    } as const;

    const notices = skippedEffects({ ...context, scenario: theGathering }, state, [
      { type: 'CommandDeferred', command: draw },
    ]);

    expect(notices).toEqual([
      { kind: 'deferred', card: 'Southside', investigator: 'Alder Ashcroft', command: draw },
    ]);
  });

  it('leaves out the draw action alder took at the table, which needs no reminder', () => {
    const southside = instanceId('southside');
    const alder = investigatorId('alder');
    const { context, state } = newGame()
      .withLocation(southside, blankLocation('southside'), { revealed: true })
      .withInvestigator(alder, { locationId: southside, name: 'Alder Ashcroft' })
      .start();

    const notices = skippedEffects({ ...context, scenario: theGathering }, state, [
      {
        type: 'CommandDeferred',
        command: { type: 'DrawCards', investigatorId: alder, amount: 1, asAction: true },
      },
    ]);

    expect(notices).toEqual([]);
  });
});
