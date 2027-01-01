import { describe, expect, it } from 'vitest';
import {
  atEndOfRound,
  atLocation,
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  PlayTable,
  setAsideRoadBehind,
  type InstanceId,
} from './index';

const road = mapId('road');
const alice = investigatorId('alice');
const bob = investigatorId('bob');
const rearmost = instanceId('rearmost_road');
const second = instanceId('second_road');
const third = instanceId('third_road');
const justBehindAlice = instanceId('just_behind_alice');
const front = instanceId('front_road');

/**
 * A road of five revealed locations in a row, one card step (3 cells) apart from the rearmost on
 * the left to the front on the right, with Alice at the front; `rearmostCard` is the rearmost's card.
 */
const roadWithAliceAtTheFront = (rearmostCard = blankLocation(rearmost)) =>
  [rearmost, second, third, justBehindAlice, front]
    .reduce(
      (game, id, index) =>
        game.withLocation(id, id === rearmost ? rearmostCard : blankLocation(id), {
          revealed: true,
          map: road,
          at: { column: index * 3, row: 3 },
        }),
      newGame().withMap(road, { name: 'Road' }),
    )
    .withInvestigator(alice, { locationId: front });

const setAsideBehind = { type: 'SetAsideRoadBehind' as const };

/** Where each of `locations` is now: on the road, set aside, or in the victory display. */
const whereAre = (table: PlayTable, locations: readonly InstanceId[]) =>
  locations.map((id) => table.state.cards[id]?.zone.kind);

describe('setting the empty road behind aside (Horror in High Gear’s agendas)', () => {
  it('sets aside the locations behind the one just behind Alice, which stays', () => {
    const table = PlayTable.start(roadWithAliceAtTheFront());

    table.play(setAsideBehind);

    expect(whereAre(table, [rearmost, second, third, justBehindAlice, front])).toEqual([
      'setAside',
      'setAside',
      'setAside',
      'location',
      'location',
    ]);
  });

  it('stops at the location behind Bob, the rearmost investigator', () => {
    const table = PlayTable.start(
      roadWithAliceAtTheFront().withInvestigator(bob, { locationId: third }),
    );

    table.play(setAsideBehind);

    expect(whereAre(table, [rearmost, second, third])).toEqual([
      'setAside',
      'location',
      'location',
    ]);
  });

  it.each([
    { holding: 'an enemy', card: blankEnemy('hit_van') },
    { holding: 'a vehicle', card: blankAsset('empty_car', { vehicle: {} }) },
  ])('stops at the second location, which holds $holding', ({ card }) => {
    const table = PlayTable.start(
      roadWithAliceAtTheFront().withCard(instanceId('on_the_road'), card, atLocation(second)),
    );

    table.play(setAsideBehind);

    expect(whereAre(table, [rearmost, second, third])).toEqual([
      'setAside',
      'location',
      'location',
    ]);
  });

  it('adds the rearmost location to the victory display when it has Victory 1 and no clues', () => {
    const table = PlayTable.start(
      roadWithAliceAtTheFront(blankLocation('rearmost_road', { victory: 1 })),
    );

    table.play(setAsideBehind);

    expect(whereAre(table, [rearmost])).toEqual(['victoryDisplay']);
  });

  it('sets aside the rearmost location with Victory 1 while it is still unrevealed, without its Victory', () => {
    const table = PlayTable.start(
      roadWithAliceAtTheFront().withLocation(
        instanceId('unrevealed_cliffside'),
        blankLocation('unrevealed_cliffside', { victory: 1 }),
        { map: road, at: { column: 0, row: 6 } },
      ),
    );

    table.play(setAsideBehind);

    expect(whereAre(table, [instanceId('unrevealed_cliffside')])).toEqual(['setAside']);
  });

  it('keeps both locations of the column just behind Alice', () => {
    const otherBranch = instanceId('other_branch');
    const table = PlayTable.start(
      roadWithAliceAtTheFront().withLocation(otherBranch, blankLocation('other_branch'), {
        revealed: true,
        map: road,
        at: { column: 9, row: 6 },
      }),
    );

    table.play(setAsideBehind);

    expect(whereAre(table, [third, justBehindAlice, otherBranch])).toEqual([
      'setAside',
      'location',
      'location',
    ]);
  });

  it('keeps a column whole when one of its two locations holds an enemy, and stops there', () => {
    const emptyBranch = instanceId('empty_branch');
    const table = PlayTable.start(
      roadWithAliceAtTheFront()
        .withLocation(emptyBranch, blankLocation('empty_branch'), {
          revealed: true,
          map: road,
          at: { column: 3, row: 6 },
        })
        .withCard(instanceId('hit_van'), blankEnemy('hit_van'), atLocation(second)),
    );

    table.play(setAsideBehind);

    expect(whereAre(table, [rearmost, second, emptyBranch, third])).toEqual([
      'setAside',
      'location',
      'location',
      'location',
    ]);
  });

  it('sets the road aside at the end of the round, as the agenda’s Forced ability', () => {
    const table = PlayTable.start(
      roadWithAliceAtTheFront().withAgenda(
        instanceId('the_chase_is_on'),
        blankAgenda('the_chase_is_on', null, {
          abilities: [atEndOfRound(setAsideRoadBehind())],
        }),
      ),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();

    // The enemy phase, then the upkeep phase, whose end ends the round.
    table.nextPhase();
    table.nextPhase();

    expect(whereAre(table, [rearmost, justBehindAlice])).toEqual(['setAside', 'location']);
  });
});
