import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cosmosDeck,
  emptyState,
  execute,
  GRID_CELLS_PER_CARD,
  locationAtCell,
  placeDoomOnAgenda,
  placeTokens,
  scenario,
  type CampaignLog,
  type CardCode,
  type CosmosInstruction,
  type GameState,
  type ResolutionId,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  campaignMember,
  investigators,
  investigatorSeats,
  makeCampaignLog,
  namesIn,
  onlyCopyOf,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  BLACK_THRONE_CODES,
  BLACK_THRONE_RESOLUTIONS,
  WHAT_MUST_BE_DONE_DECISION,
  beforeTheBlackThrone,
  blackThroneCards,
  blackThroneResolutions,
  CIRCLE_STORY,
  COSMOS_MAP,
  inTheClutchesOfChaos,
  theCircleUndone,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(blackThroneCards, standardInvestigatorCards),
  scenario: beforeTheBlackThrone,
};
const codes = BLACK_THRONE_CODES;
const oneCard = GRID_CELLS_PER_CARD;

/**
 * A game of Before the Black Throne with 2 investigators, set up with `seed`: in a campaign whose
 * log holds `story`, or standalone when it is `undefined`.
 */
function started({
  story,
  seed = 1,
}: {
  story?: CampaignLog['story'];
  seed?: number;
} = {}): GameState {
  const seats = investigatorSeats(2);
  const setup =
    story === undefined
      ? scenario.compileSetup(ctx, { seed, difficulty: 'standard', investigators: seats })
      : scenario.compileSetup(ctx, {
          seed,
          investigators: seats,
          campaign: makeCampaignLog({
            investigators: investigators(2).map(({ code, name, health, sanity }) =>
              campaignMember(code, name, health, sanity),
            ),
            story,
            scenarioIds: [beforeTheBlackThrone.id],
            position: 0,
          }),
        });
  const setUp = execute(ctx, emptyState(), setup).state;
  return runFrom(ctx, setUp, [
    answer('setupByHand:scenario.beforeTheBlackThrone.setup.emptySpace', 'done'),
    answer('setupByHand:scenario.beforeTheBlackThrone.setup.pathWinds', 'done'),
  ]).state;
}

/** The name of the card in the cell `column`, `row` (in whole cards) of the Cosmos. */
function nameAt(state: GameState, column: number, row: number): string | undefined {
  const id = locationAtCell(state, COSMOS_MAP, { column: column * oneCard, row: row * oneCard });
  return id === undefined ? undefined : ctx.cards.get(state.cards[id]!.code)!.name;
}

describe('Before the Black Throne setup', () => {
  it('puts the Cosmic Ingress into play, revealed, with each investigator there', () => {
    const state = started();

    const ingress = onlyCopyOf(state, codes.cosmicIngress);
    expect(nameAt(state, 0, 1)).toBe('Cosmic Ingress');
    expect(state.cards[ingress]!.faceUp).toBe(true);
    expect(state.investigators.map((investigator) => investigator.locationId)).toEqual([
      ingress,
      ingress,
    ]);
  });

  it.each([
    { seed: 3, top: 'Hideous Palace', bottom: 'a card from the Cosmos' },
    { seed: 1, top: 'a card from the Cosmos', bottom: 'Hideous Palace' },
  ])(
    'puts $top in the top right and $bottom in the bottom right with seed $seed, both unrevealed',
    ({ seed, top, bottom }) => {
      const state = started({ seed });

      const shown = (name: string | undefined) =>
        name === 'Hideous Palace' ? name : 'a card from the Cosmos';
      expect([shown(nameAt(state, 2, 0)), shown(nameAt(state, 2, 2))]).toEqual([top, bottom]);
      expect(
        Object.values(state.cards)
          .filter((card) => card.zone.kind === 'location' && card.code !== codes.cosmicIngress)
          .map((card) => card.faceUp),
      ).toEqual([false, false]);
    },
  );

  it('fills the other six positions of "Setup / Act 1" with empty space', () => {
    const state = started();

    expect(state.board.maps[COSMOS_MAP]?.emptySpace).toEqual(
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [2, 1],
        [0, 2],
        [1, 2],
      ].map(([column, row]) => ({ column: column! * oneCard, row: row! * oneCard })),
    );
  });

  it('shuffles the 11 other Void locations into the Cosmos', () => {
    const state = started();

    expect(namesIn(ctx.cards, state, { kind: 'scenarioDeck', deck: cosmosDeck })).toHaveLength(11);
  });

  it('sets the Court of the Great Old Ones, The Black Throne and the Piper of Azathoth aside', () => {
    const state = started();

    expect(namesIn(ctx.cards, state, { kind: 'setAside' }).sort()).toEqual([
      'Court of the Great Old Ones',
      'Piper of Azathoth',
      'The Black Throne',
    ]);
  });

  it('puts Azathoth into play next to the agenda deck', () => {
    const state = started();

    expect(namesIn(ctx.cards, state, { kind: 'nextToDeck', deck: 'agenda' })).toEqual(['Azathoth']);
  });

  it('shuffles Mindless Dancer, the Dark Cult and Daemonic Piping into the encounter deck', () => {
    const names = namesIn(ctx.cards, started(), { kind: 'encounterDeck' });

    expect([
      names.filter((name) => name === 'Mindless Dancer').length,
      names.filter((name) => name === 'Acolyte').length,
      names.filter((name) => name === 'Daemonic Piping').length,
    ]).toEqual([3, 3, 3]);
  });
});

describe('Before the Black Throne agenda', () => {
  it('ends the game with Resolution 1 once Azathoth has 10 doom', () => {
    const state = started();

    const after = runFrom(ctx, state, [
      placeTokens(onlyCopyOf(state, codes.azathoth), 'doom', 10),
    ]).state;

    expect(after.meta.resolution).toBe(BLACK_THRONE_RESOLUTIONS.azathothWakes);
  });

  it("keeps Azathoth's doom as agenda 1 advances", () => {
    const state = started();
    const azathoth = onlyCopyOf(state, codes.azathoth);

    const after = runFrom(ctx, state, [
      placeTokens(azathoth, 'doom', 3),
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect(after.cards[azathoth]!.tokens.doom).toBe(3);
  });

  it('goes on after The Final Countdown and puts the agenda doom on Azathoth', () => {
    const state = started();
    const azathoth = onlyCopyOf(state, codes.azathoth);
    const advanceAgenda = { type: 'Advance', deck: 'agenda' } as const;

    const after = runFrom(ctx, state, [
      advanceAgenda,
      advanceAgenda,
      advanceAgenda,
      placeDoomOnAgenda(1),
    ]).state;

    expect(after.meta.resolution).toBeUndefined();
    expect(after.agenda.current).toBeUndefined();
    expect(after.cards[azathoth]!.tokens.doom).toBe(1);
  });
});

describe('Before the Black Throne act 3', () => {
  /** The log's fate and mementos. */
  function story(fate: 'accepted' | 'rejected', mementos: readonly string[]) {
    return {
      [fate === 'accepted' ? CIRCLE_STORY.acceptedYourFate : CIRCLE_STORY.rejectedYourFate]: {
        kind: 'flag' as const,
        value: true,
      },
      [CIRCLE_STORY.mementosDiscovered]: { kind: 'list' as const, entries: mementos },
    };
  }

  const advanceToTheEnd = [
    { type: 'Advance', deck: 'act' },
    { type: 'Advance', deck: 'act' },
    { type: 'Advance', deck: 'act' },
  ] as const;

  it.each<{ fate: 'accepted' | 'rejected'; mementos: string[]; offered: string[] }>([
    { fate: 'accepted', mementos: ['Mesmerizing Flute'], offered: ['pipers', 'blackBook'] },
    {
      fate: 'rejected',
      mementos: ['Mesmerizing Flute', 'Ritual Components'],
      offered: ['pipers', 'blackBook'],
    },
    { fate: 'rejected', mementos: ['Wisp of Spectral Mist'], offered: ['barrier', 'blackBook'] },
    {
      fate: 'accepted',
      mementos: ['Scrap of Torn Shadow', 'Wisp of Spectral Mist'],
      offered: ['barrier', 'blackBook'],
    },
    {
      fate: 'accepted',
      mementos: ['Mesmerizing Flute', 'Scrap of Torn Shadow', 'Wisp of Spectral Mist'],
      offered: ['pipers', 'barrier', 'blackBook'],
    },
  ])(
    'offers $offered when the investigators $fate their fate and found $mementos',
    ({ fate, mementos, offered }) => {
      const after = runFrom(ctx, started({ story: story(fate, mementos) }), advanceToTheEnd).state;

      expect(after.pending[0]?.options.map((option) => option.id)).toEqual(offered);
    },
  );

  it.each<{ pick: string; ending: ResolutionId }>([
    { pick: 'pipers', ending: BLACK_THRONE_RESOLUTIONS.joinThePipers },
    { pick: 'barrier', ending: BLACK_THRONE_RESOLUTIONS.weaveTheBarrier },
    { pick: 'blackBook', ending: BLACK_THRONE_RESOLUTIONS.theBlackBook },
  ])('ends with $ending when the investigators pick $pick', ({ pick, ending }) => {
    const bothOpen = story('accepted', [
      'Mesmerizing Flute',
      'Scrap of Torn Shadow',
      'Wisp of Spectral Mist',
    ]);

    const after = runFrom(ctx, started({ story: bothOpen }), [
      ...advanceToTheEnd,
      answer(WHAT_MUST_BE_DONE_DECISION, pick),
    ]).state;

    expect(after.meta.resolution).toBe(ending);
  });

  it('ends with Resolution 4 without asking when neither way is open', () => {
    const neither = story('accepted', ['Scrap of Torn Shadow', "Gilman's Journal"]);

    const after = runFrom(ctx, started({ story: neither }), advanceToTheEnd).state;

    expect(after.meta.resolution).toBe(BLACK_THRONE_RESOLUTIONS.theBlackBook);
  });
});

describe('Before the Black Throne resolutions', () => {
  /** What `ending` asks or proposes with `answers` given. */
  function proposalOf(ending: ResolutionId, answers: readonly number[]) {
    const ended = runFrom(ctx, started(), [{ type: 'EndScenario', resolution: ending }]).state;
    return campaign.askResolution(
      ctx,
      ended,
      blackThroneResolutions,
      { kind: 'resolution', id: ending },
      answers,
    );
  }

  /** The story keys a proposal records, and how it ends the campaign. */
  function outcomeOf(proposal: ReturnType<typeof proposalOf>) {
    const commands =
      proposal?.kind === 'changes'
        ? proposal.changes.flatMap((change) => (change.kind === 'command' ? [change.command] : []))
        : [];
    return {
      records: commands.flatMap((command) => (command.type === 'RecordStory' ? [command.key] : [])),
      result: commands.find((command) => command.type === 'EndCampaign'),
    };
  }

  /** What a proposal does to the investigators (the `tank` and the `seeker`), one line each. */
  function investigatorChangesOf(proposal: ReturnType<typeof proposalOf>): string[] {
    const commands =
      proposal?.kind === 'changes'
        ? proposal.changes.flatMap((change) => (change.kind === 'command' ? [change.command] : []))
        : [];
    return commands.flatMap((command) => {
      switch (command.type) {
        case 'MarkKilled':
        case 'MarkInsane':
          return [`${command.type} ${command.code}`];
        case 'AwardXp':
          return [`AwardXp ${command.code} ${command.amount}`];
        case 'AddTrauma':
          return [`AddTrauma ${command.code} ${command.amount} ${command.kind}`];
        default:
          return [];
      }
    });
  }

  it.each<{ ending: ResolutionId; changes: string[] }>([
    {
      ending: BLACK_THRONE_RESOLUTIONS.azathothWakes,
      changes: ['MarkKilled tank', 'MarkKilled seeker'],
    },
    {
      ending: BLACK_THRONE_RESOLUTIONS.joinThePipers,
      changes: ['MarkInsane tank', 'AwardXp seeker 5', 'AddTrauma seeker 2 mental'],
    },
    {
      ending: BLACK_THRONE_RESOLUTIONS.weaveTheBarrier,
      changes: [
        'AwardXp tank 5',
        'AwardXp seeker 5',
        'AddTrauma tank 2 physical',
        'AddTrauma seeker 2 physical',
      ],
    },
    {
      ending: BLACK_THRONE_RESOLUTIONS.signedTheBlackBook,
      changes: [
        'AwardXp tank 10',
        'AwardXp seeker 10',
        'AddTrauma tank 2 physical',
        'AddTrauma seeker 2 physical',
        'AddTrauma tank 2 mental',
        'AddTrauma seeker 2 mental',
      ],
    },
  ])('changes $changes after $ending, the tank leading', ({ ending, changes }) => {
    expect(investigatorChangesOf(proposalOf(ending, []))).toEqual(changes);
  });

  it('asks the investigators whether to sign the Black Book after Resolution 4', () => {
    const proposal = proposalOf(BLACK_THRONE_RESOLUTIONS.theBlackBook, []);

    expect(proposal).toEqual({
      kind: 'question',
      question: {
        questionKey: 'scenario.beforeTheBlackThrone.resolution.finalChoice.question',
        options: ['sign', 'refuse'].map(
          (answer) => `scenario.beforeTheBlackThrone.resolution.finalChoice.${answer}`,
        ),
      },
    });
  });

  it.each<{ ending: ResolutionId; answers: number[]; records: string[]; result: string }>([
    {
      ending: BLACK_THRONE_RESOLUTIONS.azathothWakes,
      answers: [],
      records: [CIRCLE_STORY.azathothDevouredTheUniverse],
      result: 'lost',
    },
    {
      ending: BLACK_THRONE_RESOLUTIONS.joinThePipers,
      answers: [],
      records: [CIRCLE_STORY.leadInvestigatorJoinedThePipers, CIRCLE_STORY.azathothSlumbers],
      result: 'won',
    },
    {
      ending: BLACK_THRONE_RESOLUTIONS.weaveTheBarrier,
      answers: [],
      records: [CIRCLE_STORY.azathothSlumbers],
      result: 'won',
    },
    {
      ending: BLACK_THRONE_RESOLUTIONS.theBlackBook,
      answers: [0],
      records: [CIRCLE_STORY.azathothSlumbers, CIRCLE_STORY.signedTheBlackBook],
      result: 'won',
    },
    {
      ending: BLACK_THRONE_RESOLUTIONS.theBlackBook,
      answers: [1],
      records: [CIRCLE_STORY.azathothDevouredTheUniverse],
      result: 'lost',
    },
  ])(
    'records $records and ends the campaign $result after $ending with answers $answers',
    ({ ending, answers, records, result }) => {
      const outcome = outcomeOf(proposalOf(ending, answers));

      expect(outcome).toEqual({ records, result: { type: 'EndCampaign', result } });
    },
  );
});

describe('Before the Black Throne cards', () => {
  it.each([
    { name: 'Wheel of Fortune', agenda: codes.wheelOfFortune },
    { name: 'It Awaits', agenda: codes.itAwaits },
    { name: 'The Final Countdown', agenda: codes.theFinalCountdown },
  ])('$name connects adjacent locations and keeps the doom on enemies', ({ agenda }) => {
    expect(ctx.cards.get(agenda)).toMatchObject({
      connections: { link: 'adjacent' },
      onAdvance: { keepsDoomOn: ['enemy'] },
    });
  });

  it.each([
    { name: 'The Cosmos Beckons', act: codes.theCosmosBeckons, at: codes.hideousPalace },
    {
      name: "In Azathoth's Domain",
      act: codes.inAzathothsDomain,
      at: codes.courtOfTheGreatOldOnes,
    },
  ])('$name is spent only by the investigators at its location', ({ act, at }) => {
    expect(ctx.cards.get(act)?.advance).toMatchObject({ kind: 'spendClues', location: at });
  });

  it.each<{ name: string; location: CardCode; cosmos: CosmosInstruction }>([
    {
      name: "Dancer's Mist",
      location: codes.dancersMist,
      cosmos: {
        connect: 'right',
        otherwise: { connect: 'anyDirection', price: { pay: 'resource', amount: 2 } },
      },
    },
    {
      name: 'Flight into Oblivion',
      location: codes.flightIntoOblivion,
      cosmos: {
        connect: 'above',
        otherwise: { connect: 'topmostRevealed', price: { pay: 'horror', amount: 2 } },
      },
    },
    {
      name: 'Infinity of Darkness',
      location: codes.infinityOfDarkness,
      cosmos: {
        connect: 'below',
        otherwise: { connect: 'bottommostRevealed', price: { pay: 'damage', amount: 2 } },
      },
    },
    { name: 'Cosmic Gate', location: codes.cosmicGate, cosmos: { connect: 'anyRevealed' } },
    {
      name: 'Pathway into Void',
      location: codes.pathwayIntoVoid,
      cosmos: { connect: 'anyDirection' },
    },
  ])('$name connects as its Cosmos text says', ({ location, cosmos }) => {
    expect(ctx.cards.get(location)?.cosmos).toEqual(cosmos);
  });
});

describe('Before the Black Throne in The Circle Undone', () => {
  it('follows In the Clutches of Chaos as the last scenario', () => {
    expect(theCircleUndone.scenarios.slice(-2)).toEqual([
      inTheClutchesOfChaos.id,
      beforeTheBlackThrone.id,
    ]);
  });
});

describe('Before the Black Throne reference card', () => {
  it.each<{ side: 'easyStandard' | 'hardExpert'; tablet: number; elderThing: number }>([
    { side: 'easyStandard', tablet: -2, elderThing: -4 },
    { side: 'hardExpert', tablet: -3, elderThing: -6 },
  ])(
    'reads the tablet $tablet and the elder thing $elderThing on $side, the cultist revealing another token',
    ({ side, tablet, elderThing }) => {
      const tokens = beforeTheBlackThrone.reference?.[side];

      expect([
        tokens?.tablet?.modifier,
        tokens?.elderThing?.modifier,
        tokens?.cultist?.revealsAnother !== undefined,
      ]).toEqual([tablet, elderThing, true]);
    },
  );
});
