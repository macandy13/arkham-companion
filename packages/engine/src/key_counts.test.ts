import { describe, expect, it } from 'vitest';
import { heldBy, onCard, rejectionOf } from '../test/utils';
import type { EachInPlayRef } from './abilities/types';
import {
  atEndOfTurn,
  blankAgenda,
  blankLocation,
  eachInPlay,
  fixed,
  forEachCard,
  placeDoomOn,
  thatCard,
  whenAdvanced,
  type InstanceId,
  type Key,
  direct,
  eachInvestigator,
  ifValue,
  keyIsSetAside,
  instanceId,
  investigatorId,
  keysControlled,
  newGame,
  PlayTable,
  takeHorror,
  yourLocation,
  you,
  type KeyPlace,
} from './index';

const bonePit = instanceId('bone_ridden_pit');
const alice = investigatorId('alice');
const bob = investigatorId('bob');

/**
 * Alice and Bob on Alice's turn in the Bone-Ridden Pit, whose action scares its taker only "if you
 * control the yellow key". The yellow and red keys are set aside.
 */
const pit = newGame()
  .withLocation(
    bonePit,
    blankLocation('bone_ridden_pit', {
      actions: [
        {
          condition: {
            kind: 'valueOf',
            value: keysControlled(you(), { key: 'yellow' }),
            min: 1,
          },
          effects: [direct(takeHorror(1))],
        },
      ],
    }),
    { revealed: true },
  )
  .withInvestigator(alice, { locationId: bonePit })
  .withInvestigator(bob, { locationId: bonePit })
  .withTurnOf(alice)
  .withSetAsideKeys(['yellow', 'red']);

describe('the keys an investigator controls, read by a card ("if you control the yellow key")', () => {
  it('offers Alice the action once she holds the yellow key', () => {
    const table = PlayTable.start(pit);
    table.play({ type: 'MoveKey', key: 'yellow', to: heldBy(alice) });

    table.useCardAction(alice, bonePit);

    expect(table.board.investigator(alice).horror).toBe(1);
  });

  it('refuses Alice the action while only Bob holds the yellow key and she holds the red one', () => {
    const table = PlayTable.start(pit);
    table.play({ type: 'MoveKey', key: 'yellow', to: heldBy(bob) });
    table.play({ type: 'MoveKey', key: 'red', to: heldBy(alice) });

    const rejection = rejectionOf(() => table.useCardAction(alice, bonePit));

    expect(rejection?.code).toBe('cardActionConditionUnmet');
  });
});

describe('the keys several investigators control together', () => {
  const cave = instanceId('cave');
  /**
   * Alice and Bob on Alice's turn in the cave, which scares her at the end of her turn "if the
   * investigators at your location control 2 or more keys"; the yellow and red keys set aside.
   */
  const cavern = newGame()
    .withLocation(
      cave,
      blankLocation('cave', {
        abilities: [
          ifValue(
            keysControlled(eachInvestigator({ at: yourLocation() }), { together: true }),
            { min: 2 },
            atEndOfTurn(direct(takeHorror(1))),
          ),
        ],
      }),
      { revealed: true },
    )
    .withInvestigator(alice, { locationId: cave })
    .withInvestigator(bob, { locationId: cave })
    .withTurnOf(alice)
    .withSetAsideKeys(['yellow', 'red']);

  it.each<{ held: string; red: KeyPlace; horror: number }>([
    { held: 'the yellow key and Bob the red one', red: heldBy(bob), horror: 1 },
    {
      held: 'the yellow key and the red one is still set aside',
      red: { kind: 'setAside' },
      horror: 0,
    },
  ])('gives Alice $horror horror when she holds $held', ({ red, horror }) => {
    const table = PlayTable.start(cavern);
    table.play({ type: 'MoveKey', key: 'yellow', to: heldBy(alice) });
    table.play({ type: 'MoveKey', key: 'red', to: red });

    table.endTurn(alice);

    expect(table.board.investigator(alice).horror).toBe(horror);
  });
});

describe('a card that takes "the set-aside green key"', () => {
  const altar = instanceId('altar_to_dagon');
  /** Alice and Bob on Alice's turn at the altar, whose action gives her the set-aside green key. */
  const temple = newGame()
    .withLocation(
      altar,
      blankLocation('altar_to_dagon', {
        actions: [
          {
            condition: keyIsSetAside('green'),
            effects: [
              {
                type: 'MoveKey',
                key: 'green',
                to: { kind: 'investigator', investigatorId: you() },
              },
            ],
          },
        ],
      }),
      { revealed: true },
    )
    .withInvestigator(alice, { locationId: altar })
    .withInvestigator(bob, { locationId: altar })
    .withTurnOf(alice)
    .withSetAsideKeys(['green']);

  it('gives Alice the green key while it is set aside', () => {
    const table = PlayTable.start(temple);

    table.useCardAction(alice, altar);

    expect(table.board.keys).toEqual([{ key: 'green', place: heldBy(alice) }]);
  });

  it('refuses Alice the action once Bob holds the green key', () => {
    const table = PlayTable.start(temple);
    table.play({ type: 'MoveKey', key: 'green', to: heldBy(bob) });

    const rejection = rejectionOf(() => table.useCardAction(alice, altar));

    expect(rejection?.code).toBe('cardActionConditionUnmet');
  });
});

/** How many keys, or which one, a location has on it (`EachInPlayRef.keys`). */
type KeysOnIt = NonNullable<EachInPlayRef['keys']>;

describe('the locations with keys on them (eachInPlay keys)', () => {
  const temple = instanceId('temple');
  const vault = instanceId('vault');
  const hall = instanceId('hall');
  /**
   * The Temple with the blue key on it face down, the Vault with the purple key, the Hall with
   * none; the red key with Alice. Agenda 1's reverse side places 1 doom on each location its filter finds.
   */
  const doomOnEachLocationWith = (keys: KeysOnIt) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(temple, blankLocation('temple'), { revealed: true })
        .withLocation(vault, blankLocation('vault'), { revealed: true })
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withSetAsideKeysFaceDown({ faceDown: ['blue'], faceUp: ['purple', 'red'] })
        .withAgenda(
          instanceId('the_flood'),
          blankAgenda('the_flood', fixed(1), {
            abilities: [
              whenAdvanced(
                forEachCard(eachInPlay({ typeCode: 'location', keys }), placeDoomOn(thatCard(), 1)),
              ),
            ],
          }),
        )
        .withAgenda(instanceId('high_tide'), blankAgenda('high_tide', fixed(9))),
    );
    table.play({ type: 'MoveKey', key: 'blue', to: onCard(temple) });
    table.play({ type: 'MoveKey', key: 'purple', to: onCard(vault) });
    table.play({ type: 'MoveKey', key: 'red', to: heldBy(alice) });
    table.play({ type: 'Advance', deck: 'agenda' });
    return [temple, vault, hall].filter((id) => table.board.location(id).doom === 1);
  };

  it.each<{ filter: string; keys: KeysOnIt; found: InstanceId[] }>([
    { filter: 'a key on it, face up or down', keys: { min: 1 }, found: [temple, vault] },
    { filter: 'the purple key on it', keys: { key: 'purple', min: 1 }, found: [vault] },
    { filter: 'no key on it, the red key being held', keys: { max: 0 }, found: [hall] },
  ])('finds the locations with $filter', ({ keys, found }) => {
    expect(doomOnEachLocationWith(keys)).toEqual(found);
  });
});
