import { describe, expect, it } from 'vitest';
import { rejectionOf } from '../test/utils';
import {
  advanceAgenda,
  atLocation,
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  cardCode,
  capture,
  eachInvestigator,
  engagedWith,
  engagesYou,
  fixed,
  freeInvestigator,
  instanceId,
  investigatorId,
  newGame,
  onlyCopy,
  PlayTable,
  whenAdvanced,
  whenAnInvestigatorIsCaptured,
  type GameBuilder,
} from './index';

const lighthouse = instanceId('lighthouse');
const grotto = instanceId('grotto');
const holdingCells = instanceId('holding_cells');
const hatchling = instanceId('hatchling');
const nursemaid = instanceId('nursemaid');
const alice = investigatorId('alice');
const bob = investigatorId('bob');

/**
 * Alice and Bob at the Lighthouse, which connects to the Grotto, with a Deep One hatchling engaged
 * with Alice; Holding Cells in play, connected to nothing.
 */
const lighthouseGame = (): GameBuilder =>
  newGame()
    .withLocation(lighthouse, blankLocation('lighthouse'), { revealed: true })
    .withLocation(grotto, blankLocation('grotto'), { revealed: true })
    .withLocation(holdingCells, blankLocation('holding_cells'), { revealed: true })
    .withConnection(lighthouse, grotto)
    .withInvestigator(alice, { locationId: lighthouse })
    .withInvestigator(bob, { locationId: lighthouse })
    .withCard(hatchling, blankEnemy('hatchling'), engagedWith(alice));

/** The game above in round 1's investigation phase, on Alice's turn, Alice captured. */
const aliceCaptured = (game: GameBuilder = lighthouseGame()) => {
  const table = PlayTable.start(game);
  table.nextPhase();
  table.startTurn(alice);
  table.play({ type: 'CaptureInvestigator', investigatorId: alice, locationId: holdingCells });
  return table;
};

describe('an investigator being captured (CaptureInvestigator)', () => {
  it('places Alice in Holding Cells, captured, and leaves the hatchling at the Lighthouse, where it engages Bob', () => {
    const table = aliceCaptured();

    expect(table.board.investigator(alice)).toMatchObject({
      at: 'holding_cells',
      captured: true,
    });
    expect(table.board.enemy(hatchling)).toMatchObject({ at: 'lighthouse', engagedWith: bob });
  });

  it('leaves the hatchling unengaged at the Lighthouse when nobody else is there', () => {
    const table = aliceCaptured(
      newGame()
        .withLocation(lighthouse, blankLocation('lighthouse'), { revealed: true })
        .withLocation(holdingCells, blankLocation('holding_cells'), { revealed: true })
        .withInvestigator(alice, { locationId: lighthouse })
        .withCard(hatchling, blankEnemy('hatchling'), engagedWith(alice)),
    );

    expect(table.board.enemy(hatchling)).toMatchObject({ at: 'lighthouse' });
    expect(table.board.enemy(hatchling).engagedWith).toBeUndefined();
  });

  it('takes Alice out of the boat she was in', () => {
    const boat = instanceId('boat');
    const game = lighthouseGame().withCard(
      boat,
      blankAsset('boat', { vehicle: {} }),
      atLocation(lighthouse),
    );
    const table = PlayTable.start(game);
    table.play({ type: 'EnterVehicle', investigatorId: alice, vehicleId: boat });

    table.play({ type: 'CaptureInvestigator', investigatorId: alice, locationId: holdingCells });

    expect(table.board.investigator(alice).vehicle).toBeUndefined();
  });

  it('refuses captured Alice a move', () => {
    const table = aliceCaptured(lighthouseGame().withConnection(holdingCells, grotto));

    expect(rejectionOf(() => table.moveTo(alice, grotto))).toMatchObject({
      code: 'restrictedFor',
      cannot: 'move',
      what: 'self',
    });
  });

  it('refuses captured Alice a fight against the nursemaid in the cells with her', () => {
    const table = aliceCaptured(
      lighthouseGame().withCard(nursemaid, blankEnemy('nursemaid'), atLocation(holdingCells)),
    );

    expect(rejectionOf(() => table.fight(alice, nursemaid))).toMatchObject({
      code: 'restrictedFor',
      cannot: 'fight',
      what: 'self',
    });
  });

  it('refuses captured Alice an engage action', () => {
    const table = aliceCaptured(
      lighthouseGame().withCard(nursemaid, blankEnemy('nursemaid'), atLocation(holdingCells)),
    );

    expect(rejectionOf(() => table.engage(alice, nursemaid))).toMatchObject({
      code: 'restrictedFor',
      cannot: 'engage',
      what: 'self',
    });
  });

  it('keeps a ready nursemaid in the cells from engaging captured Alice', () => {
    const table = aliceCaptured(
      lighthouseGame().withCard(nursemaid, blankEnemy('nursemaid'), atLocation(holdingCells)),
    );

    table.play({ type: 'EngageReadyEnemies' });

    expect(table.board.enemy(nursemaid).engagedWith).toBeUndefined();
  });

  it('leaves the nursemaid unengaged when a card says it engages captured Alice', () => {
    const table = aliceCaptured(
      lighthouseGame()
        .withCard(nursemaid, blankEnemy('nursemaid'), atLocation(holdingCells))
        .withAgenda(
          instanceId('lullaby'),
          blankAgenda('lullaby', fixed(9), {
            abilities: [
              whenAdvanced(
                engagesYou(onlyCopy(cardCode('nursemaid')), eachInvestigator({ captured: true })),
              ),
            ],
          }),
        )
        .withAgenda(instanceId('calm_sea'), blankAgenda('calm_sea', fixed(9))),
    );

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.board.enemy(nursemaid).engagedWith).toBeUndefined();
  });

  it('lets Bob, who is free, be engaged by the nursemaid as he comes into the cells', () => {
    const table = aliceCaptured(
      newGame()
        .withLocation(lighthouse, blankLocation('lighthouse'), { revealed: true })
        .withLocation(holdingCells, blankLocation('holding_cells'), { revealed: true })
        .withConnection(lighthouse, holdingCells)
        .withInvestigator(alice, { locationId: lighthouse })
        .withInvestigator(bob, { locationId: lighthouse })
        .withCard(nursemaid, blankEnemy('nursemaid'), atLocation(holdingCells)),
    );
    table.endTurn(alice);
    table.startTurn(bob);

    table.moveTo(bob, holdingCells);

    expect(table.board.enemy(nursemaid).engagedWith).toBe(bob);
  });
});

describe('a captured investigator being freed (FreeInvestigator)', () => {
  it('lets Alice move out of Holding Cells once freed', () => {
    const table = aliceCaptured(lighthouseGame().withConnection(holdingCells, grotto));

    table.play({ type: 'FreeInvestigator', investigatorId: alice });
    table.moveTo(alice, grotto);

    expect(table.board.investigator(alice)).toMatchObject({ at: 'grotto' });
    expect(table.board.investigator(alice).captured).toBeUndefined();
  });
});

describe('cards that capture and free investigators', () => {
  /**
   * Agenda "Seized" captures each investigator into Holding Cells as it advances; agenda "Rescue"
   * after it frees each captured investigator as it advances.
   */
  const seized = () =>
    PlayTable.start(
      lighthouseGame()
        .withAgenda(
          instanceId('seized'),
          blankAgenda('seized', fixed(1), {
            abilities: [
              whenAdvanced(capture(onlyCopy(cardCode('holding_cells')), eachInvestigator())),
            ],
          }),
        )
        .withAgenda(
          instanceId('rescue'),
          blankAgenda('rescue', fixed(1), {
            abilities: [whenAdvanced(freeInvestigator(eachInvestigator({ captured: true })))],
          }),
        )
        .withAgenda(instanceId('calm_sea'), blankAgenda('calm_sea', fixed(9))),
    );

  it('captures Alice and Bob into Holding Cells as "Seized" advances', () => {
    const table = seized();

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(
      [alice, bob].map((who) => [
        table.board.investigator(who).at,
        table.board.investigator(who).captured,
      ]),
    ).toEqual([
      ['holding_cells', true],
      ['holding_cells', true],
    ]);
  });

  it('frees both as "Rescue" advances', () => {
    const table = seized();
    table.play({ type: 'Advance', deck: 'agenda' });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect([alice, bob].map((who) => table.board.investigator(who).captured)).toEqual([
      undefined,
      undefined,
    ]);
  });
});

describe('an agenda that advances when an investigator is captured (whenAnInvestigatorIsCaptured)', () => {
  /** Agenda "Seized at Sea" advances as soon as anyone is captured; agenda "Calm Sea" follows it. */
  const seizedAtSea = (): GameBuilder =>
    lighthouseGame()
      .withAgenda(
        instanceId('seized_at_sea'),
        blankAgenda('seized_at_sea', fixed(9), {
          abilities: [whenAnInvestigatorIsCaptured(advanceAgenda())],
        }),
      )
      .withAgenda(instanceId('calm_sea'), blankAgenda('calm_sea', fixed(9)));

  it('advances "Seized at Sea" to "Calm Sea" once Alice is captured', () => {
    const table = aliceCaptured(seizedAtSea());

    expect(table.board.agenda?.name).toBe('calm_sea');
  });

  it('keeps "Seized at Sea" while nobody is captured', () => {
    const table = PlayTable.start(seizedAtSea());

    expect(table.board.agenda?.name).toBe('seized_at_sea');
  });
});
