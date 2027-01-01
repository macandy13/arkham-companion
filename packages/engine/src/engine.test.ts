import { optionId } from './ids';
import { describe, expect, it } from 'vitest';
import {
  blankAgenda,
  blankEnemy,
  blankLocation,
  attachedTo,
  atLocation,
  blankTreachery,
  cardCode,
  checkInvariants,
  decisionId,
  fixed,
  handle,
  instanceId,
  investigatorId,
  mapId,
  mapLocations,
  isSetupByHandStep,
  PlayTable,
  newGame,
  emptyState,
  zoneKey,
  type Command,
  type StartScenario,
  type Zone,
} from './index';
import { requireInvestigator } from './investigators';
import { rejectionFrom, rejectionOf, run } from '../test/utils';

const main = mapId('main');
const setAside: Zone = { kind: 'setAside' };
const encounterDeck: Zone = { kind: 'encounterDeck' };
const alice = investigatorId('alice');
const study = instanceId('study');
const ghoul = instanceId('ghoul');
const rat = instanceId('rat');
const dread = instanceId('dread');
const omen = instanceId('omen');
const studyCard = blankLocation('study');
const dreadCard = blankTreachery('dread');
const omenCard = blankTreachery('omen');
const ghoulCard = blankEnemy('ghoul');
const ratCard = blankEnemy('rat');

/** Alice in the revealed study, with one agenda in the agenda deck. */
const aliceInStudy = newGame()
  .withSeed(1234)
  .withLocation(study, studyCard, { revealed: true })
  .withInvestigator(alice)
  .withAgenda(instanceId('plan'), blankAgenda('plan', fixed(3)));

describe('StartScenario', () => {
  /** The encounter deck holds ghoul, rat, dread and omen, top first. */
  const table = aliceInStudy
    .withCard(ghoul, ghoulCard, encounterDeck)
    .withCard(rat, ratCard, encounterDeck)
    .withCard(dread, dreadCard, encounterDeck)
    .withCard(omen, omenCard, encounterDeck);
  const context = table.context();
  const start = table.startCommand();

  it('creates card instances and shuffles the encounter deck reproducibly', () => {
    const shuffled = table.withShuffledEncounterDeck();
    const { state, events } = run(context, [shuffled.startCommand()]);
    expect(events.map((e) => e.type)).toEqual(['ScenarioStarted', 'DeckShuffled']);
    expect(Object.keys(state.cards)).toHaveLength(6);
    expect(state.cards[study]?.faceUp).toBe(true);
    expect(state.meta.playerCount).toBe(1);
    expect(state.meta.leadInvestigator).toBe(alice);
    const deck = state.order[zoneKey(encounterDeck)];
    expect(deck?.slice().sort()).toEqual([dread, ghoul, omen, rat]);
    expect(shuffled.start().state).toEqual(state);
    expect(checkInvariants(state)).toEqual([]);
  });

  it('can skip the shuffle', () => {
    const { state, events } = run(context, [{ ...start, shuffleEncounterDeck: false }]);
    expect(events).toHaveLength(1);
    expect(state.order[zoneKey(encounterDeck)]).toEqual([ghoul, rat, dread, omen]);
  });

  it('rejects unknown references and duplicate ids', () => {
    const twice = instanceId('twice');
    expect(
      rejectionOf(() =>
        newGame()
          .withCard(dread, dreadCard, { kind: 'atLocation', locationId: instanceId('nope') })
          .start(),
      ),
    ).toMatchObject({ code: 'unknownCard', cardId: 'nope' });
    expect(
      rejectionOf(() =>
        newGame()
          .withCard(dread, dreadCard, { kind: 'location', mapId: mapId('nope') })
          .start(),
      ),
    ).toMatchObject({ code: 'unknownMap', mapId: 'nope' });
    expect(
      rejectionOf(() =>
        newGame().withCard(twice, dreadCard, setAside).withCard(twice, omenCard, setAside).start(),
      ),
    ).toMatchObject({ code: 'duplicateCard', cardId: 'twice' });
  });

  describe('a location dealt in front of an investigator by setup', () => {
    const woods = instanceId('woods');
    /** The start command with the woods on the main map, in front of `inFrontOf`, or set aside with `aside`. */
    const dealingWoods = (inFrontOf: string, { aside = false } = {}): StartScenario => ({
      ...start,
      cards: [
        ...start.cards,
        {
          id: woods,
          code: studyCard.code,
          zone: aside ? setAside : { kind: 'location', mapId: main },
          inFrontOf: investigatorId(inFrontOf),
        },
      ],
    });

    it('starts in front of Alice', () => {
      const { state } = run(context, [dealingWoods('alice')]);

      expect(state.cards[woods]?.inFrontOf).toBe(alice);
    });

    it('is refused in front of Bob, who doesn’t play', () => {
      const rejection = rejectionOf(() => handle(context, emptyState(), dealingWoods('bob')));

      expect(rejection).toEqual({ code: 'unknownInvestigator', investigatorId: 'bob' });
    });

    it('is refused in front of Alice while set aside, not on a map', () => {
      const rejection = rejectionOf(() =>
        handle(context, emptyState(), dealingWoods('alice', { aside: true })),
      );

      expect(rejection).toEqual({ code: 'notALocation', cardId: 'woods' });
    });
  });

  it('rejects card codes the card db does not know', () => {
    const command: StartScenario = {
      ...start,
      cards: [{ code: cardCode('missing'), zone: setAside }],
    };

    const rejection = rejectionOf(() => handle(context, emptyState(), command));

    expect(rejection).toEqual({ code: 'unknownCardCode', cardCode: 'missing' });
  });

  it('starts cards with their given tokens', () => {
    const { state } = newGame().withLocation(study, studyCard, { clues: 2 }).start();

    expect(state.cards[study]?.tokens).toEqual({ clue: 2 });
  });

  it('rejects negative or fractional starting tokens', () => {
    const game = newGame().withCard(study, studyCard, setAside, { tokens: { doom: -1 } });

    const rejection = rejectionOf(() => game.start());

    expect(rejection).toEqual({
      code: 'invalidStartingTokens',
      cardId: 'study',
      token: 'doom',
      amount: -1,
    });
  });

  it('puts each map with its connections on the board and investigators at their location', () => {
    const other = instanceId('other');
    const game = newGame()
      .withMap(main, { name: 'Main' })
      .withLocation(study, studyCard)
      .withLocation(other, blankLocation('other'))
      .withConnection(study, other, { oneWay: true })
      .withInvestigator(alice, { locationId: study });

    const { state } = game.start();

    expect(state.board.maps[main]).toEqual({
      name: 'Main',
      visible: true,
      connections: [{ from: study, to: other, oneWay: true }],
      layout: {},
    });
    expect(mapLocations(state, main)).toEqual([study, other]);
    expect(requireInvestigator(state, alice).locationId).toBe(study);
  });

  it('lists no locations for an unknown map', () => {
    const { state } = table.start();

    expect(mapLocations(state, mapId('elsewhere'))).toEqual([]);
  });

  it('rejects a connection to a card that is not a location', () => {
    const aside = instanceId('aside');
    const game = newGame()
      .withLocation(study, studyCard)
      .withCard(aside, dreadCard, setAside)
      .withConnection(study, aside);

    const rejection = rejectionOf(() => game.start());

    expect(rejection).toEqual({ code: 'notALocation', cardId: 'aside' });
  });

  it('accepts a connection to a location on another map and stores it on the declaring map', () => {
    const dream = mapId('dream');
    const far = instanceId('far');
    const game = newGame()
      .withLocation(study, studyCard)
      .withLocation(far, blankLocation('far'), { map: dream })
      .withConnection(study, far);

    const { state } = game.start();

    expect(state.board.maps[main]?.connections).toEqual([{ from: study, to: far, oneWay: false }]);
    expect(state.board.maps[dream]?.connections).toEqual([]);
  });

  it('rejects an investigator placed at an unknown card', () => {
    const game = newGame()
      .withLocation(study, studyCard)
      .withInvestigator(alice, { locationId: instanceId('nowhere') });

    const rejection = rejectionOf(() => game.start());

    expect(rejection).toEqual({ code: 'unknownCard', cardId: 'nowhere' });
  });

  describe('with a setup instruction the players carry out by hand', () => {
    const pastMidnight = 'scenario.test.setup.discardTwo';

    it('asks the group to do it, as the game starts, with "Done at the table" as the only answer', () => {
      const { state } = run(context, [{ ...start, byHand: [pastMidnight] }]);

      expect(state.pending).toEqual([
        {
          id: `setupByHand:${pastMidnight}`,
          kind: 'confirm',
          prompt: pastMidnight,
          decider: { kind: 'group' },
          options: [{ id: 'done', label: 'decision.setupByHandDone', commands: [] }],
        },
      ]);
    });

    it('changes nothing but the question when the players answer it', () => {
      const { state: asked } = run(context, [{ ...start, byHand: [pastMidnight] }]);
      const { state: done } = run(context, [
        { ...start, byHand: [pastMidnight] },
        {
          type: 'ResolveDecision',
          decisionId: decisionId(`setupByHand:${pastMidnight}`),
          optionId: optionId('done'),
        },
      ]);

      expect(done.pending).toEqual([]);
      expect(done.cards).toEqual(asked.cards);
      expect(done.investigators).toEqual(asked.investigators);
    });

    it('is answered, every step at once, by a table whose players do their setup by hand', () => {
      const table = PlayTable.start(
        aliceInStudy.withSetupByHand([pastMidnight, 'scenario.test.setup.takeTheRelic']),
      );

      table.doSetupByHand();

      expect(table.state.pending).toEqual([]);
    });

    it('is told apart from other decisions on the board, as a setup step done at the table', () => {
      const [asked] = PlayTable.start(aliceInStudy.withSetupByHand([pastMidnight])).board.decisions;

      expect(asked && isSetupByHandStep(asked)).toBe(true);
    });

    it.each([
      { choice: 'a question with Done and Cancel', options: ['Done', 'Cancel'] },
      { choice: 'a question whose one option is its own label', options: ['Resolve'] },
    ])('takes $choice for no setup step done at the table', ({ options }) => {
      expect(isSetupByHandStep({ options })).toBe(false);
    });
  });
});

describe('ManualAdjust', () => {
  /** The encounter deck holds ghoul, rat, dread and omen, top first. */
  const table = aliceInStudy
    .withCard(ghoul, ghoulCard, encounterDeck)
    .withCard(rat, ratCard, encounterDeck)
    .withCard(dread, dreadCard, encounterDeck)
    .withCard(omen, omenCard, encounterDeck);
  const context = table.context();
  const start = table.startCommand();

  it('moves a card between zones and to a given index', () => {
    const { state } = run(context, [
      start,
      {
        type: 'ManualAdjust',
        adjustment: {
          kind: 'moveCard',
          cardId: ghoul,
          to: { kind: 'atLocation', locationId: study },
        },
      },
      {
        type: 'ManualAdjust',
        adjustment: {
          kind: 'moveCard',
          cardId: omen,
          to: encounterDeck,
          index: 0,
        },
      },
    ]);
    expect(state.cards[ghoul]?.zone).toEqual({ kind: 'atLocation', locationId: study });
    expect(state.order[zoneKey(encounterDeck)]).toEqual([omen, rat, dread]);
    expect(checkInvariants(state)).toEqual([]);
  });

  it('removes empty zones from the order map', () => {
    const { state } = run(context, [
      start,
      {
        type: 'ManualAdjust',
        adjustment: { kind: 'moveCard', cardId: study, to: { kind: 'outOfGame' } },
      },
    ]);
    expect(state.order[zoneKey({ kind: 'location', mapId: main })]).toBeUndefined();
  });

  it('rejects placing a card on itself or creating a hosting cycle', () => {
    const { state } = run(context, [
      start,
      {
        type: 'ManualAdjust',
        adjustment: {
          kind: 'moveCard',
          cardId: ghoul,
          to: { kind: 'attachedTo', hostId: study },
        },
      },
    ]);
    expect(
      rejectionOf(() =>
        handle(context, state, {
          type: 'ManualAdjust',
          adjustment: {
            kind: 'moveCard',
            cardId: study,
            to: { kind: 'attachedTo', hostId: study },
          },
        }),
      ),
    ).toMatchObject({ code: 'hostingCycle', cardId: 'study', hostId: 'study' });
    expect(
      rejectionOf(() =>
        handle(context, state, {
          type: 'ManualAdjust',
          adjustment: {
            kind: 'moveCard',
            cardId: study,
            to: { kind: 'attachedTo', hostId: ghoul },
          },
        }),
      ),
    ).toMatchObject({ code: 'hostingCycle', cardId: 'study', hostId: 'ghoul' });
  });

  it('rejects out-of-range indices', () => {
    const { state } = table.start();
    expect(
      rejectionOf(() =>
        handle(context, state, {
          type: 'ManualAdjust',
          adjustment: {
            kind: 'moveCard',
            cardId: ghoul,
            to: encounterDeck,
            index: 4,
          },
        }),
      ),
    ).toMatchObject({ code: 'indexOutOfRange', index: 4, max: 3 });
  });

  it('changes tokens and never lets them go negative', () => {
    const add: Command = {
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: study, token: 'clue', delta: 2 },
    };
    const { state } = run(context, [start, add]);
    expect(state.cards[study]?.tokens.clue).toBe(2);
    expect(
      rejectionOf(() =>
        handle(context, state, {
          type: 'ManualAdjust',
          adjustment: { kind: 'tokens', cardId: study, token: 'clue', delta: -3 },
        }),
      ),
    ).toMatchObject({ code: 'negativeTokens', current: 2, delta: -3 });
    const back = run(context, [
      start,
      add,
      {
        type: 'ManualAdjust',
        adjustment: { kind: 'tokens', cardId: study, token: 'clue', delta: -2 },
      },
    ]).state;
    expect(back.cards[study]?.tokens).toEqual({});
  });

  it.each([0, 1.5])('rejects a token delta of %s', (delta) => {
    expect(
      rejectionOf(() =>
        handle(context, table.start().state, {
          type: 'ManualAdjust',
          adjustment: { kind: 'tokens', cardId: study, token: 'clue', delta },
        }),
      ),
    ).toMatchObject({ code: 'invalidTokenDelta', delta });
  });

  it('rejects unknown cards', () => {
    expect(
      rejectionOf(() =>
        handle(context, table.start().state, {
          type: 'ManualAdjust',
          adjustment: { kind: 'tokens', cardId: instanceId('nope'), token: 'doom', delta: 1 },
        }),
      ),
    ).toMatchObject({ code: 'unknownCard', cardId: 'nope' });
  });
});

describe('MoveCard', () => {
  /** The encounter deck holds ghoul, rat, dread and omen, top first. */
  const table = aliceInStudy
    .withCard(ghoul, ghoulCard, encounterDeck)
    .withCard(rat, ratCard, encounterDeck)
    .withCard(dread, dreadCard, encounterDeck)
    .withCard(omen, omenCard, encounterDeck);
  const context = table.context();
  const start = table.startCommand();

  it('moves a card to the end of the destination zone', () => {
    const { state, events } = run(context, [
      start,
      { type: 'MoveCard', cardId: rat, to: { kind: 'encounterDiscard' } },
    ]);

    expect(events.at(-1)).toEqual({
      type: 'CardMoved',
      cardId: rat,
      from: encounterDeck,
      to: { kind: 'encounterDiscard' },
    });
    expect(state.order[zoneKey({ kind: 'encounterDiscard' })]).toEqual([rat]);
    expect(checkInvariants(state)).toEqual([]);
  });

  it('rejects a destination on an unknown map, like a manual move', () => {
    const { state } = table.start();
    const elsewhere = mapId('elsewhere');

    const rejection = rejectionFrom(context, state, {
      type: 'MoveCard',
      cardId: study,
      to: { kind: 'location', mapId: elsewhere },
    });

    expect(rejection).toEqual({ code: 'unknownMap', mapId: elsewhere });
  });

  it('rejects an unknown card', () => {
    const { state } = table.start();
    const missing = instanceId('missing');

    const rejection = rejectionFrom(context, state, {
      type: 'MoveCard',
      cardId: missing,
      to: { kind: 'outOfGame' },
    });

    expect(rejection).toEqual({ code: 'unknownCard', cardId: missing });
  });
});

describe('MoveCard out of play', () => {
  const hall = instanceId('hall');
  const fire = instanceId('fire');
  /**
   * Alice in the study; next door the hall holds 2 clues and has the fire attached, and the ghoul
   * (health 5) at the hall has 3 damage.
   */
  const table = aliceInStudy
    .withLocation(hall, blankLocation('hall'), { revealed: true, clues: 2 })
    .withCard(fire, blankTreachery('fire'), attachedTo(hall))
    .withCard(ghoul, blankEnemy('ghoul', { health: fixed(5) }), atLocation(hall), {
      tokens: { damage: 3 },
    });
  const context = table.context();

  it('discards what is attached to the hall and its clues when it is removed from the game', () => {
    const { state } = run(context, [
      table.startCommand(),
      { type: 'MoveCard', cardId: hall, to: { kind: 'outOfGame' } },
    ]);

    expect(state.cards[hall]?.zone).toEqual({ kind: 'outOfGame' });
    expect(state.cards[hall]?.tokens).toEqual({});
    expect(state.cards[fire]?.zone).toEqual({ kind: 'encounterDiscard' });
  });

  it('leaves the hall in play while Alice stands in it, as nobody may be at no location', () => {
    const aliceInHall = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall });
    const { state } = run(aliceInHall.context(), [
      aliceInHall.startCommand(),
      { type: 'MoveCard', cardId: hall, to: { kind: 'outOfGame' } },
    ]);

    expect(state.cards[hall]?.zone.kind).toBe('location');
  });

  it('sets the ghoul aside without its damage', () => {
    const { state } = run(context, [
      table.startCommand(),
      { type: 'MoveCard', cardId: ghoul, to: setAside },
    ]);

    expect(state.cards[ghoul]?.zone).toEqual(setAside);
    expect(state.cards[ghoul]?.tokens).toEqual({});
  });

  it('sets the ghoul aside with its 3 damage when the move keeps damage', () => {
    const { state } = run(context, [
      table.startCommand(),
      { type: 'MoveCard', cardId: ghoul, to: setAside, keeps: ['damage'] },
    ]);

    expect(state.cards[ghoul]).toMatchObject({ zone: setAside, tokens: { damage: 3 } });
  });

  it('moves the ghoul beneath the hall without its damage, as cards beneath another are out of play', () => {
    const { state } = run(context, [
      table.startCommand(),
      { type: 'MoveCard', cardId: ghoul, to: { kind: 'beneath', hostId: hall } },
    ]);

    expect(state.cards[ghoul]?.zone).toEqual({ kind: 'beneath', hostId: hall });
    expect(state.cards[ghoul]?.tokens).toEqual({});
  });

  it.each([
    { name: 'the victory display', to: { kind: 'victoryDisplay' } },
    { name: 'the encounter discard', to: { kind: 'encounterDiscard' } },
    { name: 'the encounter deck', to: { kind: 'encounterDeck' } },
  ] as const)('moves the ghoul to $name without its damage', ({ to }) => {
    const { state } = run(context, [table.startCommand(), { type: 'MoveCard', cardId: ghoul, to }]);

    expect(state.cards[ghoul]?.tokens).toEqual({});
  });

  it('keeps the damage of the ghoul as it moves from the hall to the study, staying in play', () => {
    const { state } = run(context, [
      table.startCommand(),
      { type: 'MoveCard', cardId: ghoul, to: atLocation(study) },
    ]);

    expect(state.cards[ghoul]?.tokens).toEqual({ damage: 3 });
  });

  it('keeps the damage of a ghoul in the victory display as it is set aside, as neither is in play', () => {
    const outOfPlay = aliceInStudy
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withCard(ghoul, ghoulCard, { kind: 'victoryDisplay' }, { tokens: { damage: 3 } });
    const { state } = run(outOfPlay.context(), [
      outOfPlay.startCommand(),
      { type: 'MoveCard', cardId: ghoul, to: setAside },
    ]);

    expect(state.cards[ghoul]?.tokens).toEqual({ damage: 3 });
  });

  it('readies an exhausted ghoul it sets aside, as cards enter play ready', () => {
    const { state } = run(context, [
      table.startCommand(),
      { type: 'ExhaustCard', cardId: ghoul },
      { type: 'MoveCard', cardId: ghoul, to: setAside },
    ]);

    expect(state.cards[ghoul]?.exhausted).toBe(false);
  });
});
