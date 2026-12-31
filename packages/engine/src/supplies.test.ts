import { describe, expect, it } from 'vitest';
import { logCarrying, pendingIds, rejectionOf, tokensOf } from '../test/utils';
import {
  blankLocation,
  decisionId,
  eachInvestigator,
  instanceId,
  investigatorId,
  newGame,
  not,
  PlayTable,
  recordInYourSupplies,
  suppliesUnknown,
  supplyId,
  takeDamage,
  takeHorror,
  you,
  youCarry,
  youMustEither,
  type GameBuilder,
} from './index';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const rope = supplyId('rope');

describe('a well whose action checks for a rope: 1 damage with one, 1 horror without', () => {
  const well = instanceId('well');
  const ropeQuestion = decisionId('ropeQuestion');
  const wellCard = blankLocation('well', {
    actions: [
      {
        effects: [
          youMustEither(ropeQuestion, 'prompt', [
            {
              id: 'rope',
              label: 'rope',
              when: { kind: 'anyOf', conditions: [suppliesUnknown(), youCarry(rope)] },
              effects: [takeDamage(1, you())],
            },
            {
              id: 'none',
              label: 'none',
              when: { kind: 'anyOf', conditions: [suppliesUnknown(), not(youCarry(rope))] },
              effects: [takeHorror(1, you())],
            },
          ]),
        ],
      },
    ],
  });
  /** Alice, at the well with bob, takes its action in the game `played` makes of the table. */
  const aliceChecks = (played: (table: GameBuilder) => GameBuilder) => {
    const table = PlayTable.start(
      played(
        newGame()
          .withLocation(well, wellCard, { revealed: true })
          .withInvestigator(alice, { locationId: well })
          .withInvestigator(bob, { locationId: well })
          .withTurnOf(alice),
      ),
    );
    table.useCardAction(alice, well);
    return table;
  };

  it.each([
    { log: 'she carries one', carrying: { alice: [rope], bob: [] }, wounds: { damage: 1 } },
    { log: 'only bob carries one', carrying: { alice: [], bob: [rope] }, wounds: { horror: 1 } },
  ])('reads the campaign log without asking alice when $log', ({ carrying, wounds }) => {
    const table = aliceChecks((game) => game.withCampaign(logCarrying(carrying)));

    table.takeWounds(alice, wounds);

    expect(pendingIds(table.state)).toEqual([]);
    expect(tokensOf(table.state, alice)).toMatchObject(wounds);
  });

  it('asks alice in a standalone game that doesn’t know her supplies', () => {
    const table = aliceChecks((game) => game);

    expect(pendingIds(table.state)).toEqual([ropeQuestion]);
  });

  it('takes alice to have none, without asking, in a standalone game without supplies', () => {
    const table = aliceChecks((game) => game.withoutSupplies());

    table.takeWounds(alice, { horror: 1 });

    expect(tokensOf(table.state, alice)).toMatchObject({ horror: 1 });
  });
});

describe('RecordSupply', () => {
  const shed = instanceId('shed');
  /**
   * Alice, with nothing in her supplies, takes the shed's "record 'rope' in your supplies and take
   * 1 damage", with bob there too.
   */
  const aliceTakesTheRope = (played: (table: GameBuilder) => GameBuilder) => {
    const table = PlayTable.start(
      played(
        newGame()
          .withLocation(
            shed,
            blankLocation('shed', {
              actions: [{ effects: [recordInYourSupplies(rope), takeDamage(1, you())] }],
            }),
            { revealed: true },
          )
          .withInvestigator(alice, { locationId: shed })
          .withInvestigator(bob, { locationId: shed })
          .withTurnOf(alice),
      ),
    );
    table.useCardAction(alice, shed);
    table.takeWounds(alice, { damage: 1 });
    return table;
  };

  it('gives alice, not bob, 1 more rope in the game’s copy of the log each time', () => {
    const table = aliceTakesTheRope((game) =>
      game.withCampaign(logCarrying({ alice: [], bob: [] })),
    );
    expect(table.state.campaign?.investigators).toMatchObject([
      { name: 'alice', supplies: { [rope]: 1 } },
      { name: 'bob', supplies: {} },
    ]);

    table.useCardAction(alice, shed);

    expect(table.state.campaign?.investigators[0]?.supplies).toEqual({ [rope]: 2 });
  });

  it('records nothing in a standalone game, whose other effects still resolve', () => {
    const table = aliceTakesTheRope((game) => game);

    expect(table.state.campaign).toBeUndefined();
    expect(table.events.map(({ type }) => type)).not.toContain('SupplyRecorded');
    expect(tokensOf(table.state, alice)).toMatchObject({ damage: 1 });
  });
});

describe('eachInvestigator with carrying', () => {
  const cave = instanceId('cave');
  /** Alice, on her turn, uses the cave's "each investigator with a rope takes 1 horror"; bob carries one. */
  const aliceUsesTheCave = (bobs: { status?: 'defeated' } = {}) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          cave,
          blankLocation('cave', {
            actions: [{ effects: [takeHorror(1, eachInvestigator({ carrying: rope }))] }],
          }),
          { revealed: true },
        )
        .withInvestigator(alice, { locationId: cave })
        .withInvestigator(bob, { locationId: cave, ...bobs })
        .withCampaign(logCarrying({ alice: [], bob: [rope] }))
        .withTurnOf(alice),
    );
    table.useCardAction(alice, cave);
    return table;
  };

  it('names only bob, who carries the rope', () => {
    const table = aliceUsesTheCave();

    table.takeWounds(bob, { horror: 1 });

    expect(tokensOf(table.state, alice)).toMatchObject({ horror: 0 });
    expect(tokensOf(table.state, bob)).toMatchObject({ horror: 1 });
  });

  it('names nobody once bob, who carries the rope, was defeated, so the action would change nothing', () => {
    expect(rejectionOf(() => aliceUsesTheCave({ status: 'defeated' }))).toMatchObject({
      code: 'changesNothing',
    });
  });
});
