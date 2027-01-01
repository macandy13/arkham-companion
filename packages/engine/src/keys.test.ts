import { describe, expect, it } from 'vitest';
import { heldBy, rejectionOf } from '../test/utils';
import {
  atLocation,
  blankAgenda,
  blankAsset,
  blankEnemy,
  decisionId,
  defeatEnemy,
  eachEnemy,
  eachInvestigator,
  encounterDiscard,
  fixed,
  blankLocation,
  cardCode,
  engagedWith,
  gainResources,
  instanceId,
  investigatorId,
  keysControlled,
  keysSpent,
  newGame,
  placeRandomFaceDownKey,
  placeRandomKey,
  placeYourKeysOn,
  onlyCopy,
  sameKeyPlace,
  self,
  spendKey,
  spendOneOf,
  youControlOneOf,
  PlayTable,
  whenAdvanced,
  whenRevealed,
  type InstanceId,
  type InvestigatorId,
  type Key,
  type KeyPlace,
  type KeyView,
  type Rejection,
} from './index';

const lobby = instanceId('lobby');
const vault = instanceId('vault');
const alice = investigatorId('alice');
const bob = investigatorId('bob');
const carol = investigatorId('carol');

/**
 * Alice and Bob in the Lobby, which has no clues, Carol in the Vault with `vaultClues` clues; the
 * scenario set `setAside` aside.
 */
const lodge = ({ setAside, vaultClues }: { setAside: readonly Key[]; vaultClues: number }) =>
  PlayTable.start(
    newGame()
      .withLocation(lobby, blankLocation('lobby'), { revealed: true, clues: 0 })
      .withLocation(vault, blankLocation('vault'), { revealed: true, clues: vaultClues })
      .withInvestigator(alice, { locationId: lobby })
      .withInvestigator(bob, { locationId: lobby })
      .withInvestigator(carol, { locationId: vault })
      .withSetAsideKeys(setAside),
  );

const onCard = (cardId: InstanceId): KeyPlace => ({ kind: 'card', cardId });

/** The players moving each of `keys` to `place` by hand. */
function moveKeys(table: PlayTable, keys: readonly Key[], place: KeyPlace): void {
  for (const key of keys) table.play({ type: 'MoveKey', key, to: place });
}

describe('placing a random set-aside key', () => {
  it.each<{ setAside: Key[]; placed: Key[] }>([
    { setAside: ['skull'], placed: ['skull'] },
    { setAside: [], placed: [] },
  ])('places $placed on the Vault with $setAside set aside', ({ setAside, placed }) => {
    const table = lodge({ setAside, vaultClues: 0 });

    table.play({ type: 'MoveKey', key: { random: 'setAside' }, to: onCard(vault) });

    expect(table.board.keys.filter(({ place }) => place.kind === 'card')).toEqual(
      placed.map((key) => ({ key, place: onCard(vault) })),
    );
  });

  it('places one of the two set-aside keys, leaving the other set aside', () => {
    const table = lodge({ setAside: ['skull', 'tablet'], vaultClues: 0 });

    table.play({ type: 'MoveKey', key: { random: 'setAside' }, to: onCard(vault) });

    const places = table.board.keys.map(({ place }) => place.kind).sort();
    expect(places).toEqual(['card', 'setAside']);
  });
});

/**
 * Alice and Bob in the Lobby, which has no clues, Carol in the Vault with no clues; the scenario
 * set `faceUp` aside face up and `faceDown` face down.
 */
const pit = ({ faceUp, faceDown }: { faceUp: readonly Key[]; faceDown: readonly Key[] }) =>
  PlayTable.start(
    newGame()
      .withLocation(lobby, blankLocation('lobby'), { revealed: true, clues: 0 })
      .withLocation(vault, blankLocation('vault'), { revealed: true, clues: 0 })
      .withInvestigator(alice, { locationId: lobby })
      .withInvestigator(bob, { locationId: lobby })
      .withInvestigator(carol, { locationId: vault })
      .withSetAsideKeysFaceDown({ faceDown, faceUp }),
  );

describe('placing a random set-aside face-down key', () => {
  it('places the one face-down key on the Vault, still face down, and never the face-up blue one', () => {
    const table = pit({ faceUp: ['blue'], faceDown: ['red'] });

    table.play({
      type: 'MoveKey',
      key: { random: 'setAside', faceDown: true },
      to: { kind: 'card', cardId: vault },
    });

    expect(table.board.keys).toEqual([
      { key: 'blue', place: { kind: 'setAside' } },
      { key: 'red', place: onCard(vault), faceDown: true },
    ]);
    expect(table.board.location(vault).faceDownKeys).toEqual(['red']);
  });

  it('places nothing once no key is set aside face down, though the blue one is', () => {
    const table = pit({ faceUp: ['blue'], faceDown: [] });

    table.play({
      type: 'MoveKey',
      key: { random: 'setAside', faceDown: true },
      to: { kind: 'card', cardId: vault },
    });

    expect(table.board.keys).toEqual([{ key: 'blue', place: { kind: 'setAside' } }]);
  });

  it('places one as the Vault is revealed, from its own text', () => {
    const vaultCard = blankLocation('vault', {
      abilities: [whenRevealed(placeRandomFaceDownKey())],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('lobby'), { revealed: true, clues: 0 })
        .withLocation(vault, vaultCard, { revealed: false, clues: 0 })
        .withInvestigator(alice, { locationId: lobby })
        .withSetAsideKeysFaceDown({ faceDown: ['purple'] }),
    );

    table.play({ type: 'RevealLocation', locationId: vault });

    expect(table.board.keys).toEqual([{ key: 'purple', place: onCard(vault), faceDown: true }]);
  });
});

describe('a face-down key turned face up', () => {
  it('turns the red key face up as Alice takes it from the cleared Lobby', () => {
    const table = pit({ faceUp: [], faceDown: ['red'] });
    moveKeys(table, ['red'], onCard(lobby));

    table.play({ type: 'TakeKeys', investigatorId: alice });

    expect(table.board.keys).toEqual([{ key: 'red', place: heldBy(alice) }]);
  });

  it('turns the red key face up as the players give it to Carol by hand', () => {
    const table = pit({ faceUp: [], faceDown: ['red'] });

    moveKeys(table, ['red'], heldBy(carol));

    expect(table.board.keys).toEqual([{ key: 'red', place: heldBy(carol) }]);
  });

  it('keeps the red key face down as the players move it from the Lobby to the Vault by hand', () => {
    const table = pit({ faceUp: [], faceDown: ['red'] });
    moveKeys(table, ['red'], onCard(lobby));

    moveKeys(table, ['red'], onCard(vault));

    expect(table.board.keys).toEqual([{ key: 'red', place: onCard(vault), faceDown: true }]);
  });

  it('keeps the red key face up once Alice who took it gives it to Bob', () => {
    const table = pit({ faceUp: [], faceDown: ['red'] });
    moveKeys(table, ['red'], heldBy(alice));

    table.play({ type: 'GiveKeys', from: alice, to: bob, keys: ['red'] });

    expect(table.board.keys).toEqual([{ key: 'red', place: heldBy(bob) }]);
  });
});

describe('taking the keys of a cleared location', () => {
  it('gives Alice every key on the Lobby, which has no clues', () => {
    const table = lodge({ setAside: ['skull', 'cultist'], vaultClues: 0 });
    moveKeys(table, ['skull', 'cultist'], onCard(lobby));

    table.play({ type: 'TakeKeys', investigatorId: alice });

    expect(table.board.keys).toEqual([
      { key: 'skull', place: heldBy(alice) },
      { key: 'cultist', place: heldBy(alice) },
    ]);
  });

  it('refuses Alice keys on the Lobby, which has none', () => {
    const table = lodge({ setAside: ['tablet'], vaultClues: 0 });

    const rejection = rejectionOf(() => table.play({ type: 'TakeKeys', investigatorId: alice }));

    expect(rejection).toEqual({ code: 'noKeysToTake', investigatorId: alice });
  });

  it('refuses Carol the key on the Vault while it still has clues', () => {
    const table = lodge({ setAside: ['tablet'], vaultClues: 2 });
    moveKeys(table, ['tablet'], onCard(vault));

    const rejection = rejectionOf(() => table.play({ type: 'TakeKeys', investigatorId: carol }));

    expect(rejection).toEqual({ code: 'noKeysToTake', investigatorId: carol });
  });

  it('refuses Alice the key on the cleared temple, whose keys only its own ability claims', () => {
    const temple = instanceId('temple');
    const table = PlayTable.start(
      newGame()
        .withLocation(
          temple,
          { ...blankLocation('temple'), keysOnlyByItsAbilities: true },
          { revealed: true, clues: 0 },
        )
        .withInvestigator(alice, { locationId: temple })
        .withSetAsideKeys(['black']),
    );
    moveKeys(table, ['black'], onCard(temple));

    const rejection = rejectionOf(() => table.play({ type: 'TakeKeys', investigatorId: alice }));

    expect([rejection, table.board.location(temple).keysOnlyByItsAbilities]).toEqual([
      { code: 'keysOnlyByItsAbilities', locationId: temple },
      true,
    ]);
  });
});

describe('giving keys', () => {
  it('lets Alice give the skull key to Bob in the Lobby', () => {
    const table = lodge({ setAside: ['skull'], vaultClues: 0 });
    moveKeys(table, ['skull'], heldBy(alice));

    table.play({ type: 'GiveKeys', from: alice, to: bob, keys: ['skull'] });

    expect(table.board.keys).toEqual([{ key: 'skull', place: heldBy(bob) }]);
  });

  it.each<{ case: string; to: InvestigatorId; keys: Key[]; rejection: Rejection }>([
    {
      case: 'to Carol in the Vault',
      to: carol,
      keys: ['skull'],
      rejection: { code: 'notAtSameLocation', investigatorId: carol },
    },
    {
      case: 'a key she lacks',
      to: bob,
      keys: ['tablet'],
      rejection: { code: 'keyNotThere', key: 'tablet' },
    },
    {
      case: 'to herself',
      to: alice,
      keys: ['skull'],
      rejection: { code: 'noKeysToGive', investigatorId: alice },
    },
    {
      case: 'no keys',
      to: bob,
      keys: [],
      rejection: { code: 'noKeysToGive', investigatorId: alice },
    },
  ])('refuses Alice giving $case', ({ to, keys, rejection }) => {
    const table = lodge({ setAside: ['skull'], vaultClues: 0 });
    moveKeys(table, ['skull'], heldBy(alice));

    expect(rejectionOf(() => table.play({ type: 'GiveKeys', from: alice, to, keys }))).toEqual(
      rejection,
    );
  });
});

describe('a location that places a key as it is revealed', () => {
  /** "Forced – After the Lobby is revealed: Place 1 random set-aside key on it." */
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

describe('placing each key an investigator controls (placeYourKeysOn)', () => {
  /**
   * Agenda "Seized" places each key Alice controls on the Vault as it advances; agenda "Resigned"
   * after it, only her black and red ones; agenda "Calm" follows.
   */
  const seizedLodge = () =>
    PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('lobby'), { revealed: true })
        .withLocation(vault, blankLocation('vault'), { revealed: true })
        .withInvestigator(alice, { locationId: lobby })
        .withSetAsideKeys(['red', 'blue', 'black'])
        .withAgenda(
          instanceId('seized'),
          blankAgenda('seized', fixed(9), {
            abilities: [
              whenAdvanced(
                placeYourKeysOn(onlyCopy(cardCode('vault')), { who: eachInvestigator() }),
              ),
            ],
          }),
        )
        .withAgenda(
          instanceId('resigned'),
          blankAgenda('resigned', fixed(9), {
            abilities: [
              whenAdvanced(
                placeYourKeysOn(onlyCopy(cardCode('vault')), {
                  who: eachInvestigator(),
                  only: ['black', 'red'],
                }),
              ),
            ],
          }),
        )
        .withAgenda(instanceId('calm'), blankAgenda('calm', fixed(9))),
    );

  it('puts the red and blue keys Alice controls on the Vault, the black one still set aside', () => {
    const table = seizedLodge();
    moveKeys(table, ['red', 'blue'], heldBy(alice));

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.board.keys).toEqual([
      { key: 'red', place: onCard(vault) },
      { key: 'blue', place: onCard(vault) },
      { key: 'black', place: { kind: 'setAside' } },
    ]);
  });

  it('places nothing on the Vault while Alice controls no key, all three still set aside', () => {
    const table = seizedLodge();

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.board.keys).toEqual([
      { key: 'red', place: { kind: 'setAside' } },
      { key: 'blue', place: { kind: 'setAside' } },
      { key: 'black', place: { kind: 'setAside' } },
    ]);
  });

  it('puts only the red key on the Vault when only black and red count, Alice keeping the blue one', () => {
    const table = seizedLodge();
    table.play({ type: 'Advance', deck: 'agenda' });
    moveKeys(table, ['red', 'blue'], heldBy(alice));

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.board.keys).toEqual([
      { key: 'red', place: onCard(vault) },
      { key: 'blue', place: heldBy(alice) },
      { key: 'black', place: { kind: 'setAside' } },
    ]);
  });
});

describe('moving a key by hand', () => {
  it.each<{ case: string; key: Key; to: KeyPlace; rejection: Rejection }>([
    {
      case: 'a key the scenario never set aside',
      key: 'tablet',
      to: onCard(lobby),
      rejection: { code: 'keyNotThere', key: 'tablet' },
    },
    {
      case: 'a card not in play',
      key: 'skull',
      to: onCard(instanceId('missing_card')),
      rejection: { code: 'unknownCard', cardId: instanceId('missing_card') },
    },
    {
      case: 'an investigator not in the game',
      key: 'skull',
      to: heldBy(investigatorId('missing_investigator')),
      rejection: {
        code: 'unknownInvestigator',
        investigatorId: investigatorId('missing_investigator'),
      },
    },
  ])('refuses $case', ({ key, to, rejection }) => {
    const table = lodge({ setAside: ['skull'], vaultClues: 0 });

    expect(rejectionOf(() => table.play({ type: 'MoveKey', key, to }))).toEqual(rejection);
  });
});

describe('giving keys as an action', () => {
  const ghoul = instanceId('ghoul');

  it('costs Alice one of her actions on her turn', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('lobby'), { revealed: true })
        .withInvestigator(alice, { locationId: lobby })
        .withInvestigator(bob, { locationId: lobby })
        .withSetAsideKeys(['skull'])
        .withTurnOf(alice),
    );
    table.play({ type: 'MoveKey', key: 'skull', to: heldBy(alice) });

    table.play({ type: 'GiveKeys', from: alice, to: bob, keys: ['skull'], asAction: true });

    expect(table.board.investigator(alice).actions).toBe(2);
  });

  it('costs Alice nothing as a free action', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('lobby'), { revealed: true })
        .withInvestigator(alice, { locationId: lobby })
        .withInvestigator(bob, { locationId: lobby })
        .withSetAsideKeys(['skull'])
        .withTurnOf(alice),
    );
    table.play({ type: 'MoveKey', key: 'skull', to: heldBy(alice) });

    table.play({ type: 'GiveKeys', from: alice, to: bob, keys: ['skull'], asAction: 'free' });

    expect(table.board.investigator(alice).actions).toBe(3);
  });

  it('provokes an attack of opportunity from the ghoul engaged with Alice before Bob gets the key', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('lobby'), { revealed: true })
        .withInvestigator(alice, { locationId: lobby })
        .withInvestigator(bob, { locationId: lobby })
        .withCard(ghoul, blankEnemy('ghoul', { damage: 1 }), engagedWith(alice))
        .withSetAsideKeys(['skull'])
        .withTurnOf(alice),
    );
    table.play({ type: 'MoveKey', key: 'skull', to: heldBy(alice) });

    table.play({ type: 'GiveKeys', from: alice, to: bob, keys: ['skull'], asAction: true });

    expect(table.state.pending.map(({ id }) => id)).toEqual([`attackOfOpportunity:${ghoul}`]);
    expect(table.board.keys).toEqual([{ key: 'skull', place: heldBy(alice) }]);
  });
});

describe('the keys of a defeated enemy', () => {
  const lodgeJailor = instanceId('lodge_jailor');

  /** Alice and Bob in the Lobby, the Lodge Jailor engaged with Alice, holding the cultist key. */
  const jailorWithKey = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('lobby'), { revealed: true })
        .withInvestigator(alice, { locationId: lobby })
        .withInvestigator(bob, { locationId: lobby })
        .withCard(lodgeJailor, blankEnemy('Lodge Jailor'), engagedWith(alice))
        .withSetAsideKeys(['cultist']),
    );
    table.play({ type: 'MoveKey', key: 'cultist', to: onCard(lodgeJailor) });
    return table;
  };

  it.each<{ answer: string; place: KeyPlace }>([
    { answer: 'bob', place: heldBy(bob) },
    { answer: 'keys to location', place: onCard(lobby) },
  ])('gives its key to $answer as the group answers who defeated it', ({ answer, place }) => {
    const table = jailorWithKey();
    table.play({ type: 'DefeatEnemy', enemyId: lodgeJailor });

    table.answerOnly(answer);

    expect(table.board.keys).toEqual([{ key: 'cultist', place }]);
  });

  it.each<{ answer: string; key: KeyView }>([
    { answer: 'bob', key: { key: 'red', place: heldBy(bob) } },
    { answer: 'keys to location', key: { key: 'red', place: onCard(lobby), faceDown: true } },
  ])('turns the face-down red key on it face up only if $answer takes it', ({ answer, key }) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('lobby'), { revealed: true })
        .withInvestigator(alice, { locationId: lobby })
        .withInvestigator(bob, { locationId: lobby })
        .withCard(lodgeJailor, blankEnemy('Lodge Jailor'), engagedWith(alice))
        .withSetAsideKeysFaceDown({ faceDown: ['red'] }),
    );
    table.play({ type: 'MoveKey', key: 'red', to: onCard(lodgeJailor) });
    table.play({ type: 'DefeatEnemy', enemyId: lodgeJailor });

    table.answerOnly(answer);

    expect(table.board.keys).toEqual([key]);
  });

  it('asks too when the players discard the Lodge Jailor by hand', () => {
    const table = jailorWithKey();

    table.play({ type: 'MoveCard', cardId: lodgeJailor, to: encounterDiscard });
    table.answerOnly('keys to location');

    expect(table.board.keys).toEqual([{ key: 'cultist', place: onCard(lobby) }]);
  });

  it('asks for the Lodge Jailor when one effect defeats every enemy at once', () => {
    /** "When this agenda advances, defeat each enemy." */
    const purge = blankAgenda('purge', fixed(1), {
      abilities: [whenAdvanced(defeatEnemy(eachEnemy({})))],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('lobby'), { revealed: true })
        .withInvestigator(alice, { locationId: lobby })
        .withCard(lodgeJailor, blankEnemy('Lodge Jailor'), engagedWith(alice))
        .withCard(instanceId('acolyte'), blankEnemy('Acolyte'), engagedWith(alice))
        .withAgenda(instanceId('purge'), purge)
        .withAgenda(instanceId('aftermath'), blankAgenda('aftermath', fixed(5)))
        .withSetAsideKeys(['cultist']),
    );
    table.play({ type: 'MoveKey', key: 'cultist', to: onCard(lodgeJailor) });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.state.pending.map(({ id }) => id)).toEqual([`enemyKeys:${lodgeJailor}`]);
  });

  it('asks nothing for an enemy without keys', () => {
    const table = jailorWithKey();
    table.play({ type: 'MoveKey', key: 'cultist', to: onCard(lobby) });

    table.play({ type: 'DefeatEnemy', enemyId: lodgeJailor });

    expect(table.state.pending).toEqual([]);
  });
});

describe('the keys of a story asset that leaves play', () => {
  it('puts the key on the Puzzle Box back on the Lobby as the box is discarded', () => {
    const puzzleBox = instanceId('puzzle_box');
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('lobby'), { revealed: true })
        .withInvestigator(alice, { locationId: lobby })
        .withCard(puzzleBox, blankAsset('Puzzle Box'), atLocation(lobby))
        .withSetAsideKeys(['skull']),
    );
    table.play({ type: 'MoveKey', key: 'skull', to: onCard(puzzleBox) });

    table.play({ type: 'MoveCard', cardId: puzzleBox, to: encounterDiscard });

    expect(table.state.pending).toEqual([]);
    expect(table.board.keys).toEqual([{ key: 'skull', place: onCard(lobby) }]);
  });
});

describe('the keys of an eliminated investigator', () => {
  it('puts the skull key Alice held on the Lobby as she is defeated', () => {
    const table = lodge({ setAside: ['skull'], vaultClues: 0 });
    moveKeys(table, ['skull'], heldBy(alice));

    table.play({ type: 'DefeatInvestigator', investigatorId: alice });

    expect(table.board.keys).toEqual([{ key: 'skull', place: onCard(lobby) }]);
  });

  it('puts the red key Alice took face down from the Lobby back on it face up as she is defeated', () => {
    const table = pit({ faceUp: [], faceDown: ['red'] });
    moveKeys(table, ['red'], onCard(lobby));
    table.play({ type: 'TakeKeys', investigatorId: alice });

    table.play({ type: 'DefeatInvestigator', investigatorId: alice });

    expect(table.board.keys).toEqual([{ key: 'red', place: onCard(lobby) }]);
  });
});

describe('the keys in the views of the cards that hold them', () => {
  const lodgeJailor = instanceId('lodge_jailor');
  const table = PlayTable.start(
    newGame()
      .withLocation(lobby, blankLocation('lobby'), { revealed: true })
      .withInvestigator(alice, { locationId: lobby })
      .withCard(lodgeJailor, blankEnemy('Lodge Jailor'), engagedWith(alice))
      .withSetAsideKeys(['skull', 'cultist', 'tablet']),
  );
  moveKeys(table, ['skull'], onCard(lobby));
  moveKeys(table, ['cultist'], onCard(lodgeJailor));
  moveKeys(table, ['tablet'], heldBy(alice));

  it.each<{ holder: string; keys: () => readonly Key[] | undefined; expected: Key[] }>([
    { holder: 'the Lobby', keys: () => table.board.location(lobby).keys, expected: ['skull'] },
    {
      holder: 'the Lodge Jailor',
      keys: () => table.board.enemy(lodgeJailor).keys,
      expected: ['cultist'],
    },
    { holder: 'Alice', keys: () => table.board.investigator(alice).keys, expected: ['tablet'] },
  ])('lists the keys on $holder', ({ keys, expected }) => {
    expect(keys()).toEqual(expected);
  });
});

describe('telling key places apart', () => {
  it.each<{ case: string; a: KeyPlace; b: KeyPlace; same: boolean }>([
    { case: 'both set aside', a: { kind: 'setAside' }, b: { kind: 'setAside' }, same: true },
    { case: 'both on the Lobby', a: onCard(lobby), b: onCard(lobby), same: true },
    { case: 'on the Lobby and on the Vault', a: onCard(lobby), b: onCard(vault), same: false },
    { case: 'both with Alice', a: heldBy(alice), b: heldBy(alice), same: true },
    { case: 'with Alice and with Bob', a: heldBy(alice), b: heldBy(bob), same: false },
    { case: 'set aside and on the Lobby', a: { kind: 'setAside' }, b: onCard(lobby), same: false },
    { case: 'both spent', a: { kind: 'spent' }, b: { kind: 'spent' }, same: true },
    { case: 'spent and set aside', a: { kind: 'spent' }, b: { kind: 'setAside' }, same: false },
  ])('calls two places $case the same: $same', ({ a, b, same }) => {
    expect(sameKeyPlace(a, b)).toBe(same);
  });
});

describe('spending keys onto the scenario reference card (spendOneOf, spendKey)', () => {
  const altarId = instanceId('altar');
  const spendAKey = decisionId('altar.spendAKey');
  /** "[action] Spend the blue, red, white, or yellow key: Gain 2 resources." */
  const altar = blankLocation('altar', {
    actions: [
      {
        condition: youControlOneOf(['blue', 'red', 'white', 'yellow']),
        effects: [spendOneOf(spendAKey, ['blue', 'red', 'white', 'yellow']), gainResources(2)],
      },
    ],
  });
  /** "[action] Investigators at the Lobby spend the purple key: Gain 1 resource." */
  const purpleDoor = blankLocation('lobby', {
    actions: [
      {
        condition: {
          kind: 'valueOf',
          value: keysControlled(eachInvestigator({ at: self() }), {
            key: 'purple',
            together: true,
          }),
          min: 1,
        },
        effects: [spendKey('purple'), gainResources(1)],
      },
    ],
  });
  /** Alice at the altar on her turn, Bob in the Lobby, the keys set aside. */
  const atTheAltar = () =>
    PlayTable.start(
      newGame()
        .withLocation(altarId, altar, { revealed: true })
        .withLocation(lobby, purpleDoor, { revealed: true })
        .withInvestigator(alice, { locationId: altarId, tokens: { resource: 0 } })
        .withInvestigator(bob, { locationId: lobby })
        .withSetAsideKeys(['blue', 'red', 'green', 'purple'])
        .withTurnOf(alice),
    );
  const placeOf = (table: PlayTable, key: Key) =>
    table.board.keys.find((view) => view.key === key)?.place;

  it('spends Alice’s red key, the only one of the four she controls, without asking', () => {
    const table = atTheAltar();
    moveKeys(table, ['red', 'green'], heldBy(alice));

    table.useCardAction(alice, altarId);

    expect(placeOf(table, 'red')).toEqual({ kind: 'spent' });
    expect(placeOf(table, 'green')).toEqual(heldBy(alice));
    expect(table.board.investigator(alice).resources).toBe(2);
  });

  it('asks Alice, who controls the blue and red keys, which to spend, and spends the blue one', () => {
    const table = atTheAltar();
    moveKeys(table, ['blue', 'red'], heldBy(alice));

    table.useCardAction(alice, altarId);
    table.answerDecision(spendAKey, 'keys.spend.blue');

    expect(placeOf(table, 'blue')).toEqual({ kind: 'spent' });
    expect(placeOf(table, 'red')).toEqual(heldBy(alice));
  });

  it('refuses Alice the action while she controls only the green key', () => {
    const table = atTheAltar();
    moveKeys(table, ['green'], heldBy(alice));

    expect(rejectionOf(() => table.useCardAction(alice, altarId))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('spends the purple key Bob controls in the Lobby as Alice, who joined him, opens the door', () => {
    const table = atTheAltar();
    moveKeys(table, ['purple'], heldBy(bob));
    table.play({
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: lobby,
      ignoreConnections: true,
    });

    table.useCardAction(alice, lobby);

    expect(placeOf(table, 'purple')).toEqual({ kind: 'spent' });
    expect(table.board.investigator(bob).keys).toBeUndefined();
  });
});

describe('a skull that counts the keys spent onto the scenario reference card (keysSpent)', () => {
  const study = instanceId('study');
  /** Alice (intellect 3) investigating the study (shroud 2), the skull -1 for each spent key. */
  const investigatingWith = (spent: readonly Key[]) => {
    const table = PlayTable.start(
      newGame()
        .withDifficulty('standard')
        .withReferenceCard({
          easyStandard: {
            skull: {
              effectKey: 'skull',
              counted: { kind: 'minusX', x: { kind: 'sum', of: keysSpent() } },
            },
          },
          hardExpert: {},
        })
        .withLocation(study, blankLocation('study', { shroud: 2 }), { revealed: true })
        .withInvestigator(alice, {
          locationId: study,
          skills: { willpower: 3, intellect: 3, combat: 1, agility: 4 },
        })
        .withSetAsideKeys(['red', 'blue'])
        .withChaosBag(['skull'])
        .withTurnOf(alice),
    );
    moveKeys(table, spent, { kind: 'spent' });
    return table;
  };

  it.each<{ spent: Key[]; outcome: 'pass' | 'fail' }>([
    { spent: [], outcome: 'pass' },
    { spent: ['red'], outcome: 'pass' },
    { spent: ['red', 'blue'], outcome: 'fail' },
  ])('makes Alice $outcome the study’s shroud 2 with $spent spent', ({ spent, outcome }) => {
    const table = investigatingWith(spent);

    const result = table.board.skillTest(
      alice,
      { skill: 'intellect', difficulty: 2, action: 'investigate' },
      { tokens: ['skull'] },
      study,
    );

    expect(result).toMatchObject({ outcome });
  });
});
