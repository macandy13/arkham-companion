import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  emptyState,
  execute,
  explore,
  explorationDeck,
  instanceId,
  investigatorId,
  newGame,
  nextToDeck,
  placeLocation,
  PlayTable,
  scenario,
  scenarioDeck,
  blankLocation,
  blankTreachery,
  type Zone,
  type Command,
  type GameState,
} from '@arkham/engine';
import {
  answer,
  cardIn,
  copiesOf,
  deferredCommands,
  namesIn,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  NKAI,
  RETURN_TO_SHATTERED_AEONS_CODES,
  SHATTERED_AEONS_CODES,
  returnToShatteredAeons,
  returnToShatteredAeonsCards,
} from '../index';
import { UNKNOWABLE_PAST_DECISIONS } from './cards';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx = {
  cards: cardDbWith(returnToShatteredAeonsCards, zealotInvestigatorCards),
  scenario: returnToShatteredAeons,
};
const original = SHATTERED_AEONS_CODES;
const returnTo = RETURN_TO_SHATTERED_AEONS_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const exploration = scenarioDeck(explorationDeck);
const encounterDeck = { kind: 'encounterDeck' } as const;
const pocketInTime = instanceId(`${original.aPocketInTime}#1`);
const advanceAct: Command = { type: 'Advance', deck: 'act' };

/** Roland's and Daisy's standalone game with seed 1, each by-hand setup line marked done. */
function started(): GameState {
  const setup = scenario.compileSetup(ctx, { seed: 1, difficulty: 'standard', investigators });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

describe('Return to Shattered Aeons setup', () => {
  it('builds the exploration deck of only the four Otherworld locations, with Great Hall of Celeano', () => {
    expect(namesIn(ctx.cards, started(), exploration).sort()).toEqual([
      'City of the Unseen',
      'Great Hall of Celeano',
      "Shores of R'lyeh",
      'Yuggoth',
    ]);
  });

  it('sets aside Buenos Aires and Ultima Thule with the six original Shattered locations and the Poisoned weaknesses', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'setAside' }).sort()).toEqual([
      'A Pocket in Time',
      'Alejandro Vela',
      'Atlantis',
      'Buenos Aires',
      'Formless Spawn',
      'Ichtaca',
      'Mu',
      'Paradise Lost',
      'Plateau of Leng',
      'Pnakotus',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Relic of Ages',
      'Ruins of New York',
      'Timelock',
      'Ultima Thule',
      'Valusia',
    ]);
  });

  it('shuffles every copy of the treacheries the original exploration deck took and both Unknowable Pasts into the encounter deck', () => {
    const deck = namesIn(ctx.cards, started(), encounterDeck);

    expect(copiesOf(deck, 'Wracked by Time')).toBe(3);
    expect(copiesOf(deck, 'Between Worlds')).toBe(2);
    expect(copiesOf(deck, 'Ancient Evils')).toBe(3);
    expect(copiesOf(deck, 'Unknowable Past')).toBe(2);
    expect(copiesOf(deck, 'Great Hall of Celeano')).toBe(0);
  });

  it('gathers the Temporal Hunters for Temporal Flux and, with as many cultist as tablet tokens in the standalone bag, the Cult of Pnakotus for the Dark Cult beside Agents of Yig', () => {
    const deck = namesIn(ctx.cards, started(), encounterDeck);

    expect(copiesOf(deck, 'Merging Timelines')).toBe(3);
    expect(copiesOf(deck, 'Tindalos Alpha')).toBe(2);
    expect(copiesOf(deck, 'A Tear in Time')).toBe(0);
    expect(copiesOf(deck, 'Brotherhood Acolyte')).toBe(3);
    expect(copiesOf(deck, 'Acolyte')).toBe(0);
    expect(copiesOf(deck, 'Serpent from Yoth')).toBe(1);
  });

  it('keeps the Return to scenario card next to the agenda deck', () => {
    expect(namesIn(ctx.cards, started(), nextToDeck('agenda'))).toEqual([
      'Return to Shattered Aeons',
    ]);
  });
});

describe('Return to Shattered Aeons act 2', () => {
  it('shuffles all eight Shattered locations into the exploration deck as Roland enters A Pocket in Time', () => {
    const state = stateAfter(
      ctx,
      started(),
      advanceAct,
      placeLocation(pocketInTime, NKAI, { column: 0, row: 4 }),
      { type: 'MoveInvestigator', investigatorId: roland, to: pocketInTime },
    );

    expect(namesIn(ctx.cards, state, exploration)).toEqual(
      expect.arrayContaining([
        'Atlantis',
        'Buenos Aires',
        'Mu',
        'Plateau of Leng',
        'Pnakotus',
        'Ruins of New York',
        'Ultima Thule',
        'Valusia',
      ]),
    );
  });
});

describe('Return to Shattered Aeons after a successful exploration', () => {
  it('shuffles the top encounter card into the exploration deck once the found location is in play', () => {
    const state = started();
    const encounterBefore = namesIn(ctx.cards, state, encounterDeck);

    const explored = stateAfter(ctx, state, explore(roland, explorationDeck));
    const [found] = Object.values(explored.cards).filter(({ exploredBy }) => exploredBy === roland);
    const after = stateAfter(ctx, explored, placeLocation(found!.id, NKAI, { column: 0, row: 4 }));

    expect(namesIn(ctx.cards, after, exploration)).toHaveLength(4);
    expect(namesIn(ctx.cards, after, exploration)).toContain(encounterBefore[0]);
    expect(namesIn(ctx.cards, after, encounterDeck)).toEqual(encounterBefore.slice(1));
  });
});

describe('Return to Shattered Aeons Buenos Aires', () => {
  const buenosAires = instanceId('buenos_aires');
  const alice = investigatorId('alice');

  /** A game with Alice in Buenos Aires, revealed, carrying `doom` doom. */
  function aliceInBuenosAires(doom: number): PlayTable {
    return PlayTable.start(
      newGame()
        .withLocation(buenosAires, cardIn(returnToShatteredAeonsCards, returnTo.buenosAires), {
          revealed: true,
          doom,
        })
        .withInvestigator(alice, { locationId: buenosAires })
        .withTurnOf(alice),
    );
  }

  it.each([
    { doom: 0, shroud: 5 },
    { doom: 1, shroud: 3 },
    { doom: 2, shroud: 1 },
    { doom: 3, shroud: 0 },
  ])('has a shroud of $shroud with $doom doom on it', ({ doom, shroud }) => {
    expect(aliceInBuenosAires(doom).board.location(buenosAires)).toMatchObject({ shroud });
  });

  it('places 1 doom on itself as the mythos phase ends', () => {
    const table = aliceInBuenosAires(0);
    table.endTurn(alice);
    while (table.board.phase !== 'mythos') table.nextPhase();

    table.nextPhase();

    expect(table.state.cards[buenosAires]?.tokens.doom).toBe(1);
  });
});

describe('Return to Shattered Aeons Unknowable Past', () => {
  const alice = investigatorId('alice');
  const past = instanceId('past');
  const nexus = instanceId('nexus');
  const eitherKey = 'scenario.returnToShatteredAeons.unknowablePast';
  const symbolsKey = 'scenario.returnToShatteredAeons.unknowablePastSymbols';

  /** Alice at the Nexus, the Unknowable Past on top of `deck`. */
  const thePastOnTopOf = (deck: Zone) =>
    PlayTable.start(
      newGame()
        .withLocation(nexus, blankLocation('Nexus'), { revealed: true })
        .withInvestigator(alice, { locationId: nexus })
        .withScenarioDecks([explorationDeck])
        .withCard(past, cardIn(returnToShatteredAeonsCards, returnTo.unknowablePast), deck)
        .withCard(instanceId('spare'), blankTreachery('spare'), encounterDeck),
    );

  it.each([
    { symbols: 'none', wounds: { damage: 0, horror: 0 } },
    { symbols: 'symbols1', wounds: { damage: 1, horror: 1 } },
    { symbols: 'symbols4', wounds: { damage: 4, horror: 4 } },
  ])('deals alice $wounds for 4 revealed tokens with “$symbols”', ({ symbols, wounds }) => {
    const table = thePastOnTopOf(encounterDeck);

    table.drawEncounterCard(alice);
    table.resolveRevelation(past);
    table.answerDecision(UNKNOWABLE_PAST_DECISIONS.either, `${eitherKey}.reveal`);
    table.answerDecision(UNKNOWABLE_PAST_DECISIONS.symbols, `${symbolsKey}.${symbols}`);
    if (wounds.damage > 0) table.takeWounds(alice);

    expect(table.board.investigator(alice)).toMatchObject(wounds);
  });

  it('is shuffled into the exploration deck and has alice discard a card when she picks that', () => {
    const table = thePastOnTopOf(encounterDeck);

    table.drawEncounterCard(alice);
    table.resolveRevelation(past);
    table.answerDecision(UNKNOWABLE_PAST_DECISIONS.either, `${eitherKey}.discard`);

    expect(table.state.cards[past]?.zone).toEqual(exploration);
    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromHand', investigatorId: alice, amount: 1 },
    ]);
  });

  it('asks alice for the tokens at once when her exploration drew it', () => {
    const table = thePastOnTopOf(exploration);

    table.play(explore(alice, explorationDeck));
    table.resolveRevelation(past);

    expect(table.state.pending.map(({ id }) => id)).toEqual([UNKNOWABLE_PAST_DECISIONS.symbols]);
  });
});
