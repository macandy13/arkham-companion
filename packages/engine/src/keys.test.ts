import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  instanceId,
  investigatorId,
  newGame,
  placeRandomKey,
  PlayTable,
  whenRevealed,
  type InstanceId,
  type InvestigatorId,
  type Key,
  type KeyPlace,
} from './index';

const lobby = instanceId('lobby');
const vault = instanceId('vault');
const alice = investigatorId('alice');
const bob = investigatorId('bob');
const carol = investigatorId('carol');

/**
 * Alice and Bob in the Lobby, cleared of clues, Carol in the Vault, which still has 2 clues; the
 * scenario set `setAside` aside.
 */
const lodge = (setAside: readonly Key[]) =>
  PlayTable.start(
    newGame()
      .withLocation(lobby, blankLocation('lobby'), { revealed: true, clues: 0 })
      .withLocation(vault, blankLocation('vault'), { revealed: true, clues: 2 })
      .withInvestigator(alice, { locationId: lobby })
      .withInvestigator(bob, { locationId: lobby })
      .withInvestigator(carol, { locationId: vault })
      .withSetAsideKeys(setAside),
  );

const onCard = (cardId: InstanceId): KeyPlace => ({ kind: 'card', cardId });
const heldBy = (investigatorId: InvestigatorId): KeyPlace => ({
  kind: 'investigator',
  investigatorId,
});

/** The players moving each of `keys` to `place` by hand. */
function moveKeys(table: PlayTable, keys: readonly Key[], place: KeyPlace): void {
  for (const key of keys) table.play({ type: 'MoveKey', key, to: place });
}

describe('placing a random set-aside key', () => {
  it.each<{ setAside: Key[]; placed: Key[] }>([
    { setAside: ['skull'], placed: ['skull'] },
    { setAside: [], placed: [] },
  ])('places $placed on the Vault with $setAside set aside', ({ setAside, placed }) => {
    const table = lodge(setAside);

    table.play({ type: 'PlaceRandomKey', cardId: vault });

    expect(table.board.keys.filter(({ place }) => place.kind === 'card')).toEqual(
      placed.map((key) => ({ key, place: onCard(vault) })),
    );
  });

  it('places one of the two set-aside keys, leaving the other set aside', () => {
    const table = lodge(['skull', 'tablet']);

    table.play({ type: 'PlaceRandomKey', cardId: vault });

    const places = table.board.keys.map(({ place }) => place.kind).sort();
    expect(places).toEqual(['card', 'setAside']);
  });
});

describe('taking the keys of a cleared location', () => {
  it('gives Alice every key on the Lobby, which has no clues', () => {
    const table = lodge(['skull', 'cultist']);
    moveKeys(table, ['skull', 'cultist'], onCard(lobby));

    table.play({ type: 'TakeKeys', investigatorId: alice });

    expect(table.board.keys).toEqual([
      { key: 'skull', place: heldBy(alice) },
      { key: 'cultist', place: heldBy(alice) },
    ]);
  });

  it('refuses Carol the key on the Vault while it still has clues', () => {
    const table = lodge(['tablet']);
    moveKeys(table, ['tablet'], onCard(vault));

    expect(() => table.play({ type: 'TakeKeys', investigatorId: carol })).toThrow(
      'carol has no keys to take here',
    );
  });
});

describe('giving keys', () => {
  it('lets Alice give the skull key to Bob in the Lobby', () => {
    const table = lodge(['skull']);
    moveKeys(table, ['skull'], heldBy(alice));

    table.play({ type: 'GiveKeys', from: alice, to: bob, keys: ['skull'] });

    expect(table.board.keys).toEqual([{ key: 'skull', place: heldBy(bob) }]);
  });

  it.each<{ case: string; to: typeof alice; keys: Key[]; refusal: string }>([
    {
      case: 'to Carol in the Vault',
      to: carol,
      keys: ['skull'],
      refusal: 'carol is not at the same location',
    },
    { case: 'a key she lacks', to: bob, keys: ['tablet'], refusal: 'the tablet key is not there' },
  ])('refuses Alice giving $case', ({ to, keys, refusal }) => {
    const table = lodge(['skull']);
    moveKeys(table, ['skull'], heldBy(alice));

    expect(() => table.play({ type: 'GiveKeys', from: alice, to, keys })).toThrow(refusal);
  });
});

describe('a location that places a key as it is revealed', () => {
  /** "Forced – When the Lobby is revealed: Place 1 random set-aside key on it." */
  const keyedLobby = blankLocation('keyed_lobby', {
    abilities: [whenRevealed(placeRandomKey())],
  });

  it('puts the one set-aside key on the Lobby as Alice reveals it', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, keyedLobby)
        .withInvestigator(alice, { locationId: lobby })
        .withSetAsideKeys(['elderThing']),
    );

    table.play({ type: 'RevealLocation', locationId: lobby });

    expect(table.board.keys).toEqual([{ key: 'elderThing', place: onCard(lobby) }]);
  });
});

describe('moving a key by hand', () => {
  it('refuses a key the scenario never set aside', () => {
    const table = lodge(['skull']);

    expect(() => table.play({ type: 'MoveKey', key: 'tablet', to: onCard(lobby) })).toThrow(
      'the tablet key is not there',
    );
  });
});
