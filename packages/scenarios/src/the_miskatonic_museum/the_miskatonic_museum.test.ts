import { describe, expect, it } from 'vitest';
import {
  zoneKey,
  boardView,
  campaign,
  cardDbWith,
  emptyState,
  execute,
  investigatorCode,
  investigatorId,
  scenario,
  skillTestSuggestion,
  type Command,
  type Difficulty,
  type ResolutionId,
  type GameState,
  type InvestigatorSeat,
  type ScenarioContext,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  namesIn,
  onlyCopyOf,
  rejectionFrom,
  runFrom,
  standardInvestigatorCards,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  DUNWICH_STORY,
  EXHIBIT_DECK,
  MISKATONIC_MUSEUM_CODES,
  MISKATONIC_MUSEUM_RESOLUTIONS,
  MUSEUM,
  theMiskatonicMuseum,
  theMiskatonicMuseumCards,
  theMiskatonicMuseumResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(theMiskatonicMuseumCards, standardInvestigatorCards),
  scenario: theMiskatonicMuseum,
};
const codes = MISKATONIC_MUSEUM_CODES;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/**
 * A standalone game of The Miskatonic Museum with the tank and the seeker, set up with `seed` at
 * `difficulty`.
 */
function started(seed = 1, difficulty: Difficulty = 'standard'): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty,
    investigators: tankAndSeeker,
  });
  return execute(ctx, emptyState(), setup).state;
}

/** `state` with the current act's or agenda's card code. */
function current(state: GameState, deck: 'act' | 'agenda') {
  const id = deck === 'act' ? state.act.current : state.agenda.current;
  return id === undefined ? undefined : state.cards[id]?.code;
}

describe('The Miskatonic Museum setup', () => {
  it.each([1, 2, 3, 4])(
    'puts the Museum Entrance, the Museum Halls and one Administration and one Security Office into play, seed %i',
    (seed) => {
      expect(namesIn(ctx.cards, started(seed), { kind: 'location', mapId: MUSEUM }).sort()).toEqual(
        ['Administration Office', 'Museum Entrance', 'Museum Halls', 'Security Office'],
      );
    },
  );

  it('starts each investigator at the Museum Entrance', () => {
    const state = started();
    const entrance = onlyCopyOf(state, codes.museumEntrance);

    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([entrance, entrance]);
  });

  it.each([1, 2, 3, 4, 5, 6])(
    'hides the Restricted Hall among the bottom three of the six Exhibit Halls, seed %i',
    (seed) => {
      const exhibits = codesIn(started(seed), { kind: 'scenarioDeck', deck: EXHIBIT_DECK });

      expect(exhibits).toHaveLength(6);
      expect(exhibits.slice(0, 3)).not.toContain(codes.restrictedHall);
      expect(exhibits.slice(3)).toContain(codes.restrictedHall);
    },
  );

  it('sets aside Harold Walsted, Adam Lynch, The Necronomicon, Shadow-spawned and Breaking and Entering', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'setAside' }).sort()).toEqual([
      'Adam Lynch',
      'Breaking and Entering',
      'Harold Walsted',
      'Shadow-spawned',
      'The Necronomicon',
    ]);
  });

  it('builds the encounter deck of its own set, Bad Luck, Sorcery, The Beyond, Chilling Cold and Locked Doors, Hunting Horror included', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'encounterDeck' }).sort()).toEqual([
      'Arcane Barrier',
      'Arcane Barrier',
      'Beyond the Veil',
      'Beyond the Veil',
      'Beyond the Veil',
      'Crypt Chill',
      'Crypt Chill',
      'Cursed Luck',
      'Cursed Luck',
      'Cursed Luck',
      'Ephemeral Exhibits',
      'Ephemeral Exhibits',
      'Hunting Horror',
      'Locked Door',
      'Locked Door',
      'Obscuring Fog',
      'Obscuring Fog',
      'Passage into the Veil',
      'Passage into the Veil',
      'Passage into the Veil',
      'Pushed into the Beyond',
      'Pushed into the Beyond',
      'Slithering Behind You',
      'Slithering Behind You',
      'Stalked in the Dark',
      'Stalked in the Dark',
      'Terror from Beyond',
      'Terror from Beyond',
      'Twist of Fate',
      'Twist of Fate',
      'Twist of Fate',
      'Visions of Futures Past',
      'Visions of Futures Past',
      'Visions of Futures Past',
    ]);
  });
});

describe('The Miskatonic Museum reference card', () => {
  it.each([
    { side: 'easyStandard' as const, cultist: -1, tablet: -2, elderThing: -3 },
    { side: 'hardExpert' as const, cultist: -3, tablet: -4, elderThing: -5 },
  ])(
    'modifies cultist $cultist, tablet $tablet, elder thing $elderThing on $side',
    ({ side, cultist, tablet, elderThing }) => {
      const tokens = theMiskatonicMuseum.reference?.[side];

      expect([tokens?.cultist, tokens?.tablet, tokens?.elderThing].map((t) => t?.modifier)).toEqual(
        [cultist, tablet, elderThing],
      );
    },
  );
});

describe('The Miskatonic Museum skull token', () => {
  /**
   * The skull's change to an agility test of the tank, who walked into the Museum Halls once act 1
   * revealed them, at `difficulty`, with Hunting Horror spawned at `horrorAt` (the seeker stays at the
   * Museum Entrance).
   */
  function skullWith(difficulty: Difficulty, horrorAt: 'museumHalls' | 'museumEntrance'): number {
    const initial = started(1, difficulty);
    const halls = onlyCopyOf(initial, codes.museumHalls);
    const state = runFrom(ctx, initial, [
      { type: 'Advance', deck: 'act' },
      { type: 'MoveInvestigator', investigatorId: tank, to: halls },
      {
        type: 'SpawnEnemy',
        enemyId: onlyCopyOf(initial, codes.huntingHorror),
        at: onlyCopyOf(initial, codes[horrorAt]),
      },
    ]).state;
    const test = {
      investigatorId: tank,
      skill: 'agility',
      difficulty: 3,
      locationId: state.investigators.find(({ id }) => id === tank)?.locationId,
    } as const;
    const suggestion = skillTestSuggestion(ctx, state, test, { tokens: ['skull'] });
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; horrorAt: 'museumHalls' | 'museumEntrance'; skull: number }>([
    { difficulty: 'standard', horrorAt: 'museumEntrance', skull: -1 },
    { difficulty: 'standard', horrorAt: 'museumHalls', skull: -3 },
    { difficulty: 'hard', horrorAt: 'museumEntrance', skull: -2 },
    { difficulty: 'hard', horrorAt: 'museumHalls', skull: -4 },
  ])(
    'is $skull on $difficulty for the tank in the Museum Halls with Hunting Horror at the $horrorAt',
    ({ difficulty, horrorAt, skull }) => {
      expect(skullWith(difficulty, horrorAt)).toBe(skull);
    },
  );
});

describe('The Miskatonic Museum act 1', () => {
  it('asks the tank and the seeker for 2 clues in total, not 2 each', () => {
    expect(boardView(ctx, started()).act?.advance).toEqual({
      kind: 'spendClues',
      held: 0,
      threshold: 2,
    });
  });

  it('keeps the investigators out of the Museum Halls while they are unrevealed', () => {
    const state = started();
    const halls = onlyCopyOf(state, codes.museumHalls);

    expect(
      rejectionFrom(ctx, state, { type: 'MoveInvestigator', investigatorId: tank, to: halls }),
    ).toEqual({ code: 'restricted', cannot: 'moveInto', locationId: halls, cardId: halls });
  });

  it('reveals the Museum Halls and makes Night at the Museum the act as it advances', () => {
    const after = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });

    expect(after.cards[onlyCopyOf(after, codes.museumHalls)]?.faceUp).toBe(true);
    expect(current(after, 'act')).toBe(codes.nightAtTheMuseum);
  });

  it('makes Breaking and Entering the act, with act 3 still behind it, once the players advance act 1 to it after breaking the door', () => {
    const initial = started();

    const after = stateAfter(ctx, initial, {
      type: 'Advance',
      deck: 'act',
      to: onlyCopyOf(initial, codes.breakingAndEntering),
    });

    expect(after.cards[onlyCopyOf(after, codes.museumHalls)]?.faceUp).toBe(true);
    expect(codesIn(after, { kind: 'actDeck' })).toEqual([
      codes.breakingAndEntering,
      codes.searchingForTheTome,
    ]);
  });
});

describe('The Miskatonic Museum Exhibit Halls', () => {
  it('connects the Museum Halls to an Exhibit Hall put into play', () => {
    const afterAct1 = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });
    const restrictedHall = onlyCopyOf(afterAct1, codes.restrictedHall);
    const halls = onlyCopyOf(afterAct1, codes.museumHalls);

    const after = runFrom(ctx, afterAct1, [
      { type: 'PutLocationIntoPlay', locationId: restrictedHall, mapId: MUSEUM },
      { type: 'MoveInvestigator', investigatorId: tank, to: halls },
      { type: 'MoveInvestigator', investigatorId: tank, to: restrictedHall },
    ]).state;

    expect(after.investigators.find(({ id }) => id === tank)?.locationId).toBe(restrictedHall);
  });

  it.each([
    { act: 'Night at the Museum', to: undefined },
    { act: 'Breaking and Entering', to: codes.breakingAndEntering },
  ])(
    'advances $act to Searching for the Tome as an investigator enters the Restricted Hall',
    ({ to }) => {
      const initial = started();
      const afterAct1 = stateAfter(ctx, initial, {
        type: 'Advance',
        deck: 'act',
        ...(to && { to: onlyCopyOf(initial, to) }),
      });
      const restrictedHall = onlyCopyOf(afterAct1, codes.restrictedHall);

      const after = runFrom(ctx, afterAct1, [
        { type: 'PutLocationIntoPlay', locationId: restrictedHall, mapId: MUSEUM },
        {
          type: 'MoveInvestigator',
          investigatorId: tank,
          to: restrictedHall,
          ignoreConnections: true,
        },
      ]).state;

      expect(current(after, 'act')).toBe(codes.searchingForTheTome);
    },
  );
});

describe("The Miskatonic Museum Halls' action", () => {
  /**
   * After act 1, the tank's turn in the revealed Museum Halls, holding `clues` clues, with the seeker
   * still at the entrance: two investigators, so the action costs 2 clues, only the tank's count.
   */
  const tankInTheHalls = (clues: number) => {
    const afterAct1 = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });
    const halls = onlyCopyOf(afterAct1, codes.museumHalls);
    return {
      halls,
      state: runFrom(ctx, afterAct1, [
        { type: 'MoveInvestigator', investigatorId: tank, to: halls },
        { type: 'AdjustInvestigator', investigatorId: tank, token: 'clue', delta: clues },
        { type: 'NextPhase' },
        { type: 'StartTurn', investigatorId: tank },
      ]).state,
    };
  };

  it('puts the top Exhibit Hall into play, unrevealed, for 2 clues from the tank', () => {
    const { state, halls } = tankInTheHalls(2);
    const top = state.order[zoneKey({ kind: 'scenarioDeck', deck: EXHIBIT_DECK })]![0]!;

    const after = runFrom(ctx, state, [
      { type: 'UseCardAction', investigatorId: tank, cardId: halls, action: 0 },
    ]).state;

    expect(after.cards[top]).toMatchObject({
      zone: { kind: 'location', mapId: MUSEUM },
      faceUp: false,
    });
    expect(after.investigators.find(({ id }) => id === tank)?.tokens.clue).toBeUndefined();
  });

  it('is refused with only 1 clue in the group', () => {
    const { state, halls } = tankInTheHalls(1);

    expect(
      rejectionFrom(ctx, state, {
        type: 'UseCardAction',
        investigatorId: tank,
        cardId: halls,
        action: 0,
      }).code,
    ).toBe('cardActionCostUnpaid');
  });
});

describe('The Miskatonic Museum act 3', () => {
  /** The game at act 3 with the tank in the revealed Restricted Hall, which holds `clues`. */
  function inTheRestrictedHall(clues: number): GameState {
    const afterAct1 = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });
    const restrictedHall = onlyCopyOf(afterAct1, codes.restrictedHall);
    const state = runFrom(ctx, afterAct1, [
      { type: 'PutLocationIntoPlay', locationId: restrictedHall, mapId: MUSEUM },
      {
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: restrictedHall,
        ignoreConnections: true,
      },
    ]).state;
    const hall = state.cards[restrictedHall]!;
    return {
      ...state,
      cards: {
        ...state.cards,
        [restrictedHall]: { ...hall, tokens: { ...hall.tokens, clue: clues } },
      },
    };
  }

  it.each([
    { clues: 1, asked: true },
    { clues: 2, asked: false },
  ])(
    'asks what to do with the Necronomicon once the tank discovers 1 of the Restricted Hall’s $clues clues: $asked',
    ({ clues, asked }) => {
      const state = inTheRestrictedHall(clues);

      const after = stateAfter(ctx, state, {
        type: 'DiscoverClues',
        investigatorId: tank,
        locationId: onlyCopyOf(state, codes.restrictedHall),
        amount: 1,
      });

      expect(after.pending.map(({ prompt }) => prompt)).toEqual(
        asked ? ['scenario.theMiskatonicMuseum.theNecronomicon.prompt'] : [],
      );
    },
  );
});

describe('The Miskatonic Museum act 3 decision', () => {
  /** The game at act 3, advanced, with the lead answering the Necronomicon question `option`. */
  function decided(option: 'destroy' | 'keep'): GameState {
    const atAct3 = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act' },
    );
    return stateAfter(
      ctx,
      atAct3,
      { type: 'Advance', deck: 'act' },
      answer('theMiskatonicMuseum.theNecronomicon', option),
    );
  }

  it.each<{ option: 'destroy' | 'keep'; resolution: ResolutionId }>([
    { option: 'destroy', resolution: MISKATONIC_MUSEUM_RESOLUTIONS.destroyedTheNecronomicon },
    { option: 'keep', resolution: MISKATONIC_MUSEUM_RESOLUTIONS.tookTheNecronomicon },
  ])(
    'ends the scenario with $resolution once the lead answers $option',
    ({ option, resolution }) => {
      const state = decided(option);

      expect([state.meta.ended, state.meta.resolution]).toEqual([true, resolution]);
    },
  );
});

describe('The Miskatonic Museum agendas', () => {
  it.each([
    { agenda: 'agenda 1', advancesBefore: 0 },
    { agenda: 'agenda 2', advancesBefore: 1 },
  ])('adds 1 doom to Hunting Horror in play as $agenda advances', ({ advancesBefore }) => {
    const initial = started();
    const horror = onlyCopyOf(initial, codes.huntingHorror);
    const before = runFrom(ctx, initial, [
      ...Array.from({ length: advancesBefore }, (): Command => ({
        type: 'Advance',
        deck: 'agenda',
      })),
      { type: 'SpawnEnemy', enemyId: horror, at: onlyCopyOf(initial, codes.museumHalls) },
    ]).state;

    const after = stateAfter(ctx, before, { type: 'Advance', deck: 'agenda' });

    expect(after.cards[horror]?.tokens.doom).toBe(1);
  });

  it('defeats each investigator who has not resigned with 1 physical trauma as agenda 3 advances', () => {
    const initial = started();
    const after = runFrom(ctx, initial, [
      { type: 'Resign', investigatorId: seeker, immediately: true },
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect(after.investigators.map(({ id, status, defeat }) => [id, status, defeat])).toEqual([
      [tank, 'defeated', { cause: 'cardEffect', trauma: 'physical' }],
      [seeker, 'resigned', undefined],
    ]);
  });
});

describe('The Miskatonic Museum resolutions', () => {
  const story = DUNWICH_STORY;

  /**
   * The flags, chaos tokens and earned cards a resolution proposes, in order, the players answering
   * "Did Harold Walsted or Adam Lynch leave play?" with `allyLeft`.
   */
  function changesOf(outcome: ScenarioOutcome, allyLeft = false): string[] {
    const state = started();
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };
    const proposal = campaign.askResolution(ctx, ended, theMiskatonicMuseumResolutions, outcome, [
      allyLeft ? 0 : 1,
    ]);
    if (proposal?.kind !== 'changes') return [];
    return proposal.changes.flatMap((change) => {
      if (change.kind === 'choice')
        return change.options.flatMap((option) =>
          option.type === 'EarnCard' ? [`${option.code} earns ${option.card}`] : [],
        );
      if (change.kind !== 'command') return [];
      const { command } = change;
      if (command.type === 'RecordStory') return [command.key];
      if (command.type === 'AddChaosToken') return [`+${command.token}`];
      return [];
    });
  }

  it.each([
    {
      ending: 'no resolution',
      outcome: { kind: 'noResolution' } as const,
      changes: [story.failedToRecoverTheNecronomicon],
    },
    {
      ending: 'Resolution 1',
      outcome: {
        kind: 'resolution',
        id: MISKATONIC_MUSEUM_RESOLUTIONS.destroyedTheNecronomicon,
      } as const,
      changes: [story.destroyedTheNecronomicon],
    },
    {
      ending: 'Resolution 2',
      outcome: {
        kind: 'resolution',
        id: MISKATONIC_MUSEUM_RESOLUTIONS.tookTheNecronomicon,
      } as const,
      changes: [
        story.tookCustodyOfTheNecronomicon,
        `${investigatorCode(tank)} earns ${codes.theNecronomicon}`,
        `${investigatorCode(seeker)} earns ${codes.theNecronomicon}`,
        '+elderThing',
      ],
    },
  ])('proposes $changes after $ending', ({ outcome, changes }) => {
    expect(changesOf(outcome)).toEqual(changes);
  });

  it.each([
    { ending: 'no resolution', outcome: { kind: 'noResolution' } as const },
    {
      ending: 'Resolution 1',
      outcome: {
        kind: 'resolution',
        id: MISKATONIC_MUSEUM_RESOLUTIONS.destroyedTheNecronomicon,
      } as const,
    },
    {
      ending: 'Resolution 2',
      outcome: {
        kind: 'resolution',
        id: MISKATONIC_MUSEUM_RESOLUTIONS.tookTheNecronomicon,
      } as const,
    },
  ])(
    'gives each investigator 1 experience for the Medusa Exhibit Hall (Victory 1) in the victory display after $ending',
    ({ outcome }) => {
      const state = started();
      const inDisplay = stateAfter(ctx, state, {
        type: 'MoveCard',
        cardId: onlyCopyOf(state, codes.medusaExhibit),
        to: { kind: 'victoryDisplay' },
      });
      const ended: GameState = { ...inDisplay, meta: { ...inDisplay.meta, ended: true } };

      const proposal = campaign.askResolution(
        ctx,
        ended,
        theMiskatonicMuseumResolutions,
        outcome,
        [1],
      );

      const awards = (proposal?.kind === 'changes' ? proposal.changes : []).flatMap((change) =>
        change.kind === 'command' && change.command.type === 'AwardXp'
          ? [change.command.amount]
          : [],
      );
      expect(awards).toEqual([1, 1]);
    },
  );

  it('adds a tablet token once the players say Harold Walsted or Adam Lynch left play', () => {
    expect(changesOf({ kind: 'noResolution' }, true)).toEqual([
      '+tablet',
      story.failedToRecoverTheNecronomicon,
    ]);
  });
});
