import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  emptyState,
  execute,
  instanceId,
  investigatorCode,
  investigatorId,
  newGame,
  PlayTable,
  scenario,
  skillTestSuggestion,
  type Command,
  type Difficulty,
  type GameState,
  type InstanceId,
  type InvestigatorSeat,
  type ScenarioContext,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  cardIn,
  namesIn,
  rejectionFrom,
  runFrom,
  standardInvestigatorCards,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  DUNWICH_STORY,
  ESSEX_COUNTY_EXPRESS_CODES,
  ESSEX_COUNTY_EXPRESS_RESOLUTIONS,
  TRAIN,
  theEssexCountyExpress,
  theEssexCountyExpressCards,
  theEssexCountyExpressResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(theEssexCountyExpressCards, standardInvestigatorCards),
  scenario: theEssexCountyExpress,
};
const codes = ESSEX_COUNTY_EXPRESS_CODES;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/**
 * A standalone game of The Essex County Express with the tank and the seeker, set up with `seed`
 * at `difficulty`.
 */
function started(seed = 1, difficulty: Difficulty = 'standard'): GameState {
  const setup = scenario.compileSetup(ctx, { seed, difficulty, investigators: tankAndSeeker });
  return execute(ctx, emptyState(), setup).state;
}

/**
 * `started` with every car but the Engine Car turned over and emptied of clues, as if the
 * investigators had cleared the train up to the Engine Car, so no car's lock ("You cannot enter
 * Train Car unless all of the clues on the location to its left have been discovered") holds the
 * moves these tests make.
 */
function startedWithTheWayClear(seed = 1, difficulty: Difficulty = 'standard'): GameState {
  const state = started(seed, difficulty);
  const cars = carsLeftToRight(state).slice(0, -1);
  const cards = { ...state.cards };
  for (const car of cars) cards[car] = { ...cards[car]!, faceUp: true, tokens: {} };
  return { ...state, cards };
}

/** The train's cars in play, left to right, as the layout's columns order them. */
function carsLeftToRight(state: GameState): InstanceId[] {
  const layout = state.board.maps[TRAIN]?.layout ?? {};
  return (Object.keys(layout) as InstanceId[])
    .filter((id) => state.cards[id]?.zone.kind === 'location')
    .sort((a, b) => layout[a]!.column - layout[b]!.column);
}

/** The card names of `ids`. */
function namesOf(state: GameState, ids: readonly InstanceId[]): string[] {
  return ids.map((id) => ctx.cards.get(state.cards[id]!.code)!.name);
}

/** `state` with the current act's or agenda's card code. */
function current(state: GameState, deck: 'act' | 'agenda') {
  const id = deck === 'act' ? state.act.current : state.agenda.current;
  return id === undefined ? undefined : state.cards[id]?.code;
}

/** `count` agenda advances. */
function agendaAdvances(count: number): Command[] {
  return Array.from({ length: count }, (): Command => ({ type: 'Advance', deck: 'agenda' }));
}

describe('The Essex County Express setup', () => {
  it.each([1, 2, 3, 4])(
    'lays six Train Cars and then one Engine Car in a row from the left, seed %i',
    (seed) => {
      const state = started(seed);

      const names = namesOf(state, carsLeftToRight(state));

      expect(names).toHaveLength(7);
      expect(names.slice(0, 6)).not.toContain('Engine Car');
      expect(names[6]).toBe('Engine Car');
    },
  );

  it.each([1, 2, 3, 4])(
    'starts each investigator in the leftmost car, revealed, seed %i',
    (seed) => {
      const state = started(seed);
      const [leftmost] = carsLeftToRight(state);

      expect(state.investigators.map(({ locationId }) => locationId)).toEqual([leftmost, leftmost]);
      expect(state.cards[leftmost!]?.faceUp).toBe(true);
    },
  );

  it('connects the leftmost car to the next one, not to the one after', () => {
    const state = startedWithTheWayClear();
    const [, second, third] = carsLeftToRight(state);

    const moved = stateAfter(ctx, state, {
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: second!,
    });

    expect(moved.investigators[0]?.locationId).toBe(second);
    expect(
      rejectionFrom(ctx, state, { type: 'MoveInvestigator', investigatorId: tank, to: third! }),
    ).toMatchObject({ code: 'notConnected' });
  });

  it('sets aside the 4 copies of Across Space and Time', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'setAside' })).toEqual([
      'Across Space and Time',
      'Across Space and Time',
      'Across Space and Time',
      'Across Space and Time',
    ]);
  });

  it.each<{ difficulty: Difficulty; token: string }>([
    { difficulty: 'easy', token: '-2' },
    { difficulty: 'standard', token: '-3' },
    { difficulty: 'hard', token: '-4' },
    { difficulty: 'expert', token: '-5' },
  ])('adds a $token token for the campaign on $difficulty', ({ difficulty, token }) => {
    const setup = scenario.compileSetup(ctx, { seed: 1, difficulty, investigators: tankAndSeeker });

    expect(setup.campaignChaosTokens).toEqual([token]);
  });
});

describe('The Essex County Express reference card', () => {
  it.each([
    { side: 'easyStandard' as const, tablet: -2, elderThing: -3 },
    { side: 'hardExpert' as const, tablet: -4, elderThing: -3 },
  ])(
    'modifies tablet $tablet, elder thing $elderThing on $side',
    ({ side, tablet, elderThing }) => {
      const tokens = theEssexCountyExpress.reference?.[side];

      expect([tokens?.tablet?.modifier, tokens?.elderThing?.modifier]).toEqual([
        tablet,
        elderThing,
      ]);
    },
  );

  it('modifies the cultist -1 on easyStandard', () => {
    expect(theEssexCountyExpress.reference?.easyStandard.cultist?.modifier).toBe(-1);
  });

  it('reveals another token for the cultist on hardExpert', () => {
    expect(theEssexCountyExpress.reference?.hardExpert.cultist?.revealsAnother).toBeDefined();
  });

  /** The skull's change to the tank's agility test at `difficulty` once agenda `agenda` is current. */
  function skullWith(difficulty: Difficulty, agenda: number): number {
    const initial = started(1, difficulty);
    const engine = carsLeftToRight(initial)[6]!;
    const state = runFrom(ctx, initial, [
      { type: 'MoveInvestigator', investigatorId: tank, to: engine, ignoreConnections: true },
      { type: 'MoveInvestigator', investigatorId: seeker, to: engine, ignoreConnections: true },
      ...agendaAdvances(agenda - 1),
    ]).state;
    const test = { investigatorId: tank, skill: 'agility', difficulty: 3 } as const;
    const suggestion = skillTestSuggestion(ctx, state, test, { tokens: ['skull'] });
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; agenda: number; skull: number }>([
    { difficulty: 'standard', agenda: 1, skull: -1 },
    { difficulty: 'standard', agenda: 3, skull: -3 },
    { difficulty: 'hard', agenda: 1, skull: -2 },
    { difficulty: 'hard', agenda: 3, skull: -4 },
  ])(
    'reads the skull as $skull on $difficulty during agenda $agenda',
    ({ difficulty, agenda, skull }) => {
      expect(skullWith(difficulty, agenda)).toBe(skull);
    },
  );
});

describe('The Essex County Express agendas', () => {
  it.each([
    { agenda: 'agenda 1', advancesBefore: 0, removed: 1 },
    { agenda: 'agenda 2', advancesBefore: 1, removed: 1 },
    { agenda: 'agenda 3', advancesBefore: 2, removed: 2 },
    { agenda: 'agenda 4', advancesBefore: 3, removed: 2 },
  ])('removes the $removed leftmost car(s) as $agenda advances', ({ advancesBefore, removed }) => {
    const state = started();
    const engine = carsLeftToRight(state)[6]!;
    // Both wait in the Engine Car, out of the way of the cars the agendas remove.
    const before = runFrom(ctx, state, [
      { type: 'MoveInvestigator', investigatorId: tank, to: engine, ignoreConnections: true },
      { type: 'MoveInvestigator', investigatorId: seeker, to: engine, ignoreConnections: true },
      ...agendaAdvances(advancesBefore),
    ]).state;
    const cars = carsLeftToRight(before);

    const after = stateAfter(ctx, before, { type: 'Advance', deck: 'agenda' });

    expect(carsLeftToRight(after)).toEqual(cars.slice(removed));
  });

  it('defeats the seeker left behind in the leftmost car as agenda 1 advances', () => {
    const state = started();
    const engine = carsLeftToRight(state)[6]!;
    const before = stateAfter(ctx, state, {
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: engine,
      ignoreConnections: true,
    });

    const after = stateAfter(ctx, before, { type: 'Advance', deck: 'agenda' });

    expect(after.investigators.map(({ id, status }) => [id, status])).toEqual([
      [tank, 'active'],
      [seeker, 'defeated'],
    ]);
  });

  it('discards the clues the tank holds as agenda 1 advances', () => {
    const state = started();
    const engine = carsLeftToRight(state)[6]!;
    const before = runFrom(ctx, state, [
      { type: 'MoveInvestigator', investigatorId: tank, to: engine, ignoreConnections: true },
      {
        type: 'MoveTokens',
        token: 'clue',
        amount: 2,
        from: 'pool',
        to: { investigator: tank },
      },
    ]).state;

    const after = stateAfter(ctx, before, { type: 'Advance', deck: 'agenda' });

    expect(after.investigators[0]?.tokens.clue ?? 0).toBe(0);
  });

  it('defeats each investigator with 1 mental trauma and ends with Resolution 2 as agenda 5 advances', () => {
    const state = started();
    const engine = carsLeftToRight(state)[6]!;
    const after = runFrom(ctx, state, [
      { type: 'MoveInvestigator', investigatorId: tank, to: engine, ignoreConnections: true },
      { type: 'MoveInvestigator', investigatorId: seeker, to: engine, ignoreConnections: true },
      ...agendaAdvances(5),
    ]).state;

    expect(after.investigators.map(({ status, defeat }) => [status, defeat])).toEqual([
      ['defeated', { cause: 'cardEffect', trauma: 'mental' }],
      ['defeated', { cause: 'cardEffect', trauma: 'mental' }],
    ]);
    expect(after.meta.resolution).toBe(ESSEX_COUNTY_EXPRESS_RESOLUTIONS.suckedIn);
  });
});

describe('The Essex County Express acts', () => {
  it('advances to Get the Engine Running! as the tank enters the Engine Car', () => {
    const state = started();
    const cars = carsLeftToRight(state);

    const after = stateAfter(ctx, state, {
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: cars[6]!,
      ignoreConnections: true,
    });

    expect(current(after, 'act')).toBe(codes.getTheEngineRunning);
  });

  it.each([
    { clues: 1, ends: true },
    { clues: 2, ends: false },
  ])(
    'ends with Resolution 1 once the tank discovers 1 of the Engine Car’s $clues clues: $ends',
    ({ clues, ends }) => {
      const state = started();
      const engine = carsLeftToRight(state)[6]!;
      const entered = stateAfter(ctx, state, {
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: engine,
        ignoreConnections: true,
      });
      const car = entered.cards[engine]!;
      const before: GameState = {
        ...entered,
        cards: { ...entered.cards, [engine]: { ...car, tokens: { ...car.tokens, clue: clues } } },
      };

      const after = stateAfter(ctx, before, {
        type: 'DiscoverClues',
        investigatorId: tank,
        locationId: engine,
        amount: 1,
      });

      expect(after.meta.resolution).toBe(
        ends ? ESSEX_COUNTY_EXPRESS_RESOLUTIONS.forwardMotion : undefined,
      );
    },
  );
});

describe("the Parlor Car's action", () => {
  const alice = investigatorId('alice');
  const parlorCar = instanceId('parlor_car');

  it('lets alice spend 3 of her 5 resources to discover its clue', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(parlorCar, cardIn(ctx.cards, codes.parlorCar), { revealed: true, clues: 1 })
        .withInvestigator(alice, { locationId: parlorCar, tokens: { resource: 5 } })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, parlorCar);

    expect([
      table.board.investigator(alice).clues,
      table.board.investigator(alice).resources,
      table.board.location(parlorCar).clues,
    ]).toEqual([1, 2, 0]);
  });
});

describe('The Essex County Express resolutions', () => {
  const story = DUNWICH_STORY;

  /**
   * Answers to the four lost-card questions (the Necronomicon, Dr. Henry Armitage, Dr. Francis
   * Morgan, Professor Warren Rice): option 0 is "yes, a defeated investigator had it", 1 "no".
   */
  const noCardsLost = [1, 1, 1, 1];

  /**
   * The flags, cards and experience a resolution proposes, in order, the seeker defeated when
   * `seekerDefeated`, the players answering the lost-card questions with `lostCards`.
   */
  function changesOf(
    outcome: ScenarioOutcome,
    seekerDefeated = false,
    lostCards = noCardsLost,
  ): string[] {
    const state = started();
    const played = seekerDefeated
      ? stateAfter(ctx, state, { type: 'DefeatInvestigator', investigatorId: seeker })
      : state;
    const ended: GameState = { ...played, meta: { ...played.meta, ended: true } };
    const proposal = campaign.askResolution(
      ctx,
      ended,
      theEssexCountyExpressResolutions,
      outcome,
      lostCards,
    );
    if (proposal?.kind !== 'changes') return [];
    return proposal.changes.flatMap((change) => {
      if (change.kind !== 'command') return [];
      const { command } = change;
      if (command.type === 'RecordStory') return [command.key];
      if (command.type === 'EarnCard') return [`${command.code} earns ${command.card}`];
      if (command.type === 'AwardXp') return [`${command.code} +${command.amount} xp`];
      return [];
    });
  }

  it.each([
    {
      ending: 'Resolution 1',
      outcome: { kind: 'resolution', id: ESSEX_COUNTY_EXPRESS_RESOLUTIONS.forwardMotion } as const,
      changes: [],
    },
    {
      ending: 'Resolution 2',
      outcome: { kind: 'resolution', id: ESSEX_COUNTY_EXPRESS_RESOLUTIONS.suckedIn } as const,
      changes: [story.investigatorsWereDelayed],
    },
    {
      ending: 'no resolution',
      outcome: { kind: 'noResolution' } as const,
      changes: [story.investigatorsWereDelayed],
    },
  ])('proposes $changes after $ending', ({ outcome, changes }) => {
    expect(changesOf(outcome)).toEqual(changes);
  });

  it('gives the defeated seeker Across Space and Time and 1 bonus experience', () => {
    const changes = changesOf(
      { kind: 'resolution', id: ESSEX_COUNTY_EXPRESS_RESOLUTIONS.forwardMotion },
      true,
    );

    expect(changes.slice(0, 2)).toEqual([
      `${investigatorCode(seeker)} earns ${codes.acrossSpaceAndTime}`,
      `${investigatorCode(seeker)} +1 xp`,
    ]);
  });

  const yes = 0;
  const no = 1;

  it.each([
    { card: 'The Necronomicon', answers: [yes, no, no, no], recorded: story.necronomiconWasStolen },
    {
      card: 'Dr. Henry Armitage',
      answers: [no, yes, no, no],
      recorded: story.henryArmitageKidnapped,
    },
    {
      card: 'Dr. Francis Morgan',
      answers: [no, no, yes, no],
      recorded: story.francisMorganKidnapped,
    },
    {
      card: 'Professor Warren Rice',
      answers: [no, no, no, yes],
      recorded: story.warrenRiceKidnapped,
    },
  ])(
    'records $recorded once the players say the defeated seeker had $card',
    ({ answers, recorded }) => {
      const changes = changesOf(
        { kind: 'resolution', id: ESSEX_COUNTY_EXPRESS_RESOLUTIONS.forwardMotion },
        true,
        answers,
      );

      expect(changes).toEqual([
        `${investigatorCode(seeker)} earns ${codes.acrossSpaceAndTime}`,
        `${investigatorCode(seeker)} +1 xp`,
        recorded,
      ]);
    },
  );

  it('gives each investigator 1 experience for the Engine Car (Victory 1) in the victory display', () => {
    const state = started();
    const engineCar = carsLeftToRight(state)[6]!;
    const inDisplay = stateAfter(ctx, state, {
      type: 'MoveCard',
      cardId: engineCar,
      to: { kind: 'victoryDisplay' },
    });
    const ended: GameState = { ...inDisplay, meta: { ...inDisplay.meta, ended: true } };

    const proposal = campaign.askResolution(
      ctx,
      ended,
      theEssexCountyExpressResolutions,
      { kind: 'resolution', id: ESSEX_COUNTY_EXPRESS_RESOLUTIONS.forwardMotion },
      noCardsLost,
    );

    const awards = (proposal?.kind === 'changes' ? proposal.changes : []).flatMap((change) =>
      change.kind === 'command' && change.command.type === 'AwardXp' ? [change.command.amount] : [],
    );
    expect(awards).toEqual([1, 1]);
  });
});
