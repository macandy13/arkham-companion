import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  investigatorId,
  keysOnCard,
  nextToDeck,
  PlayTable,
  scenario,
  zoneKey,
  type CardCode,
  type GameState,
  type InstanceId,
  type LocationSymbol,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  investigatorSeats,
  onlyCopyOf,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import { GREATER_GOOD_CODES, SILVER_TWILIGHT_LODGE } from '../for_the_greater_good/cards';
import { RETURN_TO_THE_CIRCLE_UNDONE_SETS } from '../return_to_the_circle_undone/encounter_sets';
import { WITCHING_HOUR_SETS } from '../the_witching_hour/cards';
import { GATHERING_SETS } from '../the_gathering/cards';
import {
  RETURN_TO_FOR_THE_GREATER_GOOD_CODES,
  RETURN_TO_LATER_CELLS,
  returnToForTheGreaterGoodCards,
} from './cards';
import { returnToForTheGreaterGood } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToForTheGreaterGoodCards, standardInvestigatorCards),
  scenario: returnToForTheGreaterGood,
};
const codes = GREATER_GOOD_CODES;
const returnTo = RETURN_TO_FOR_THE_GREATER_GOOD_CODES;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
const lodgeMap: Zone = { kind: 'location', mapId: SILVER_TWILIGHT_LODGE };

/** A standalone game of Return to For the Greater Good for tank and seeker, shuffled by `seed`. */
function started(seed = 1): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty: 'standard',
    investigators: investigatorSeats(2),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** Card codes in `zone`, top first. */
function codesIn(state: GameState, zone: Zone): CardCode[] {
  return (state.order[zoneKey(zone)] ?? []).map((id) => state.cards[id]!.code);
}

/** The Lounge setup put into play, whichever version. */
function loungeIn(state: GameState): InstanceId {
  const lounge = codesIn(state, lodgeMap).find((code) =>
    [codes.lounge, returnTo.lounge].includes(code),
  );
  if (lounge === undefined) throw new Error('no Lounge in play');
  return onlyCopyOf(state, lounge);
}

/** The first of seeds 1 to 8 whose setup picks `lounge`. */
function seedWithLounge(lounge: CardCode): number {
  const seed = [1, 2, 3, 4, 5, 6, 7, 8].find((candidate) => {
    const state = started(candidate);
    return state.cards[loungeIn(state)]?.code === lounge;
  });
  if (seed === undefined) throw new Error(`no seed picks ${lounge}`);
  return seed;
}

describe('Return to For the Greater Good setup', () => {
  it('puts either version of the Lounge into play, both over a few seeds', () => {
    const picked = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
        const state = started(seed);
        return state.cards[loungeIn(state)]!.code;
      }),
    );

    expect([...picked].sort()).toEqual([codes.lounge, returnTo.lounge].sort());
  });

  it('sets the Hidden Passageway and the new Sanctum Doorway aside, and keeps the scenario card next to the agenda deck as the reminder of its rules', () => {
    const state = started();

    expect(codesIn(state, { kind: 'setAside' })).toEqual(
      expect.arrayContaining([returnTo.relicStorage, returnTo.shroudedArchive]),
    );
    expect(codesIn(state, nextToDeck('agenda'))).toEqual([returnTo.scenarioCard]);
  });

  it('builds the encounter deck with the City of the Damned and Impending Evils instead of the City of Sins and Ancient Evils', () => {
    const state = started();
    const setsInDeck = new Set(
      codesIn(state, { kind: 'encounterDeck' }).map(
        (code) => cardStats(ctx.cards, code).encounterCode,
      ),
    );
    const sets = RETURN_TO_THE_CIRCLE_UNDONE_SETS;

    expect([
      setsInDeck.has(WITCHING_HOUR_SETS.cityOfSins),
      setsInDeck.has(GATHERING_SETS.ancientEvils),
      setsInDeck.has(sets.cityOfTheDamned),
      setsInDeck.has(sets.impendingEvils),
    ]).toEqual([false, false, true, true]);
  });
});

describe("Return to For the Greater Good's new Lounge", () => {
  /** The game where setup picked the new Lounge, which has just been revealed. */
  function revealed(): GameState {
    const initial = started(seedWithLounge(returnTo.lounge));
    return runFrom(ctx, initial, [{ type: 'RevealLocation', locationId: loungeIn(initial) }]).state;
  }

  it('puts the Vault and the Library into play as it is revealed, but not August Lindquist', () => {
    const state = revealed();

    expect(codesIn(state, lodgeMap)).toEqual(expect.arrayContaining([codes.vault, codes.library]));
    expect(codesIn(state, { kind: 'setAside' })).toContain(codes.augustLindquist);
  });

  it('puts the Hidden Passageway into play, unrevealed, once tank and seeker at the Lounge spend 1 clue each as a group', () => {
    const table = PlayTable.setUp(ctx, {
      investigators: investigatorSeats(2),
      seed: seedWithLounge(returnTo.lounge),
    });
    const lounge = loungeIn(table.state);
    table.play({ type: 'RevealLocation', locationId: lounge });
    for (const investigator of [tank, seeker]) {
      table.play({
        type: 'MoveInvestigator',
        investigatorId: investigator,
        to: lounge,
        ignoreConnections: true,
      });
      table.play({
        type: 'MoveTokens',
        token: 'clue',
        amount: 1,
        from: 'pool',
        to: { investigator },
      });
    }
    table.nextPhase();
    table.startTurn(tank);
    table.useCardAction(tank, lounge, 0, [
      [tank, 1],
      [seeker, 1],
    ]);
    const passageway = table.state.cards[onlyCopyOf(table.state, returnTo.relicStorage)]!;

    expect([passageway.zone, passageway.faceUp]).toEqual([lodgeMap, false]);
    expect(table.state.investigators.map((investigator) => investigator.tokens.clue ?? 0)).toEqual([
      0, 0,
    ]);
  });
});

describe("Return to For the Greater Good's new locations being revealed", () => {
  it('puts the new Sanctum Doorway into play unrevealed with the other Sanctum locations when the Lodge Catacombs are revealed', () => {
    const initial = started();
    const state = runFrom(ctx, initial, [
      { type: 'RevealLocation', locationId: onlyCopyOf(initial, codes.lodgeCatacombs) },
    ]).state;
    const sanctums = [
      codes.innerSanctum,
      codes.ceremonyRoom,
      codes.holdingCells,
      returnTo.shroudedArchive,
    ];

    expect(sanctums.map((code) => state.cards[onlyCopyOf(state, code)]?.zone)).toEqual(
      sanctums.map(() => lodgeMap),
    );
    expect(
      state.board.maps[SILVER_TWILIGHT_LODGE]?.layout[onlyCopyOf(state, returnTo.shroudedArchive)],
    ).toEqual(RETURN_TO_LATER_CELLS.shroudedArchive);
  });

  it('places a random set-aside key on Relic Storage once it is revealed', () => {
    const initial = started();
    const relicStorage = onlyCopyOf(initial, returnTo.relicStorage);
    const state = runFrom(ctx, initial, [
      {
        type: 'PutLocationIntoPlay',
        locationId: relicStorage,
        mapId: SILVER_TWILIGHT_LODGE,
        at: RETURN_TO_LATER_CELLS.relicStorage,
      },
      { type: 'RevealLocation', locationId: relicStorage },
    ]).state;

    expect(keysOnCard(state, relicStorage)).toHaveLength(1);
  });
});

describe("Return to For the Greater Good's locations", () => {
  it.each<{
    name: string;
    code: CardCode;
    unrevealedSymbol?: LocationSymbol;
    symbol: LocationSymbol;
    connectsTo: readonly LocationSymbol[];
  }>([
    {
      name: 'Lounge',
      code: returnTo.lounge,
      symbol: 'moon',
      connectsTo: ['circle', 'heart', 'plus', 'clover'],
    },
    {
      name: 'Relic Storage',
      code: returnTo.relicStorage,
      unrevealedSymbol: 'clover',
      symbol: 'clover',
      connectsTo: ['moon'],
    },
    {
      name: 'Shrouded Archive',
      code: returnTo.shroudedArchive,
      unrevealedSymbol: 'star',
      symbol: 'star',
      connectsTo: ['tilde'],
    },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, unrevealedSymbol, symbol, connectsTo }) => {
      const printed: {
        unrevealedSymbol?: LocationSymbol;
        symbol?: LocationSymbol;
        connectsTo?: readonly LocationSymbol[];
      } = cardStats(ctx.cards, code);

      expect([printed.unrevealedSymbol, printed.symbol, printed.connectsTo]).toEqual([
        unrevealedSymbol,
        symbol,
        connectsTo,
      ]);
    },
  );
});
