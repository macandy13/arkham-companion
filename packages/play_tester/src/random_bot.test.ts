import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankAsset,
  blankEnemy,
  blankLocation,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  cardName,
  explore,
  explorationDeck,
  scenarioDeck,
} from '@arkham/engine';
import { offeredSteps, rareShareWeights } from './random_bot';
import { playStep, type Step } from './steps';

const alice = investigatorId('alice');
const study = instanceId('study');
const hallway = instanceId('hallway');
const ghoul = instanceId('ghoul');

describe('the steps the random bot is offered', () => {
  const game = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true, clues: 2 })
    .withLocation(hallway, blankLocation('hallway'), { revealed: true })
    .withConnection(study, hallway)
    .withInvestigator(alice, { locationId: study });

  it("offers the investigation turns to start before anyone's turn", () => {
    const table = PlayTable.start(game);
    table.nextPhase();

    expect(offeredSteps(table)).toContainEqual({
      verb: 'startTurn',
      investigator: cardName('alice'),
    });
    expect(offeredSteps(table)).not.toContainEqual({
      verb: 'investigate',
      investigator: cardName('alice'),
    });
  });

  it("offers the turn's actions, moves and enemy actions in a turn", () => {
    const table = PlayTable.start(
      game.withCard(ghoul, blankEnemy('ghoul'), engagedWith(alice)).withTurnOf(alice),
    );

    expect(offeredSteps(table)).toEqual(
      expect.arrayContaining([
        { verb: 'nextPhase' },
        { verb: 'endTurn', investigator: cardName('alice') },
        { verb: 'investigate', investigator: cardName('alice') },
        { verb: 'moveTo', investigator: cardName('alice'), location: instanceId('hallway') },
        { verb: 'fight', investigator: cardName('alice'), enemy: 'ghoul' },
        { verb: 'evade', investigator: cardName('alice'), enemy: 'ghoul' },
        { verb: 'takeDamage', investigator: cardName('alice') },
        { verb: 'placeDoom' },
      ]),
    );
  });

  it('offers no action once the actions are spent', () => {
    const table = PlayTable.start(game.withTurnOf(alice));
    table.spendAction(alice);
    table.spendAction(alice);
    table.spendAction(alice);

    expect(offeredSteps(table)).not.toContainEqual({
      verb: 'investigate',
      investigator: cardName('alice'),
    });
    expect(offeredSteps(table)).toContainEqual({
      verb: 'endTurn',
      investigator: cardName('alice'),
    });
  });

  it('offers no move into a location whose cost to enter the group cannot pay', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withLocation(
          hallway,
          blankLocation('hallway', { enterCost: { spend: 'groupClues', amount: fixed(2) } }),
        )
        .withConnection(study, hallway)
        .withInvestigator(alice, { locationId: study, tokens: { clue: 1 } })
        .withTurnOf(alice),
    );

    expect(offeredSteps(table)).not.toContainEqual({
      verb: 'moveTo',
      investigator: cardName('alice'),
      location: instanceId('hallway'),
    });
  });

  it('offers only the options of an open decision, and undo', () => {
    const table = PlayTable.start(game.withTurnOf(alice));
    table.investigate(alice, { result: 'open' });

    expect(offeredSteps(table)).toEqual([
      { verb: 'answer', about: 'study', option: 'pass' },
      { verb: 'answer', about: 'study', option: 'fail' },
      { verb: 'undo' },
    ]);
  });
});

describe('weighing the steps by their share', () => {
  const next = { verb: 'nextPhase' } as const;
  const undo = { verb: 'undo' } as const;
  const doom = { verb: 'placeDoom' } as const;
  const moveTo = (location: string) =>
    ({ verb: 'moveTo', investigator: cardName('alice'), location: instanceId(location) }) as const;
  const rare = (step: Step) => step.verb === 'undo' || step.verb === 'placeDoom';

  it('gives each verb the same weight, split over its steps', () => {
    expect(rareShareWeights([next, moveTo('hallway'), moveTo('attic')], rare, 1 / 100)).toEqual([
      1 / 2,
      1 / 4,
      1 / 4,
    ]);
  });

  it('gives the rare steps their share, split over their verbs', () => {
    expect(rareShareWeights([next, undo, doom], rare, 1 / 100)).toEqual([0.99, 0.005, 0.005]);
  });

  it('gives the rare steps everything when nothing else is offered', () => {
    expect(rareShareWeights([undo], rare, 1 / 100)).toEqual([1]);
  });
});

describe('placing a location an Explore found', () => {
  const camp = instanceId('expedition_camp');
  const riverCanyon = instanceId('river_canyon');
  /**
   * Alice at the Expedition Camp (square, connecting to circle) with the River Canyon (circle,
   * connecting to square) on top of the exploration deck.
   */
  const game = newGame()
    .withLocation(
      camp,
      blankLocation('expedition_camp', { symbol: 'square', connectsTo: ['circle'] }),
      { revealed: true },
    )
    .withInvestigator(alice, { locationId: camp })
    .withScenarioDecks([explorationDeck])
    .withCard(
      riverCanyon,
      blankLocation('river_canyon', { symbol: 'circle', connectsTo: ['square'] }),
      scenarioDeck(explorationDeck),
    )
    .withTurnOf(alice);

  it('offers to place the River Canyon once alice found it, and placing it moves her there', () => {
    const table = PlayTable.start(game);
    table.play(explore(alice, explorationDeck));

    const place: Step = { verb: 'placeExplored', location: riverCanyon };
    expect(offeredSteps(table)).toContainEqual(place);

    playStep(table, place);
    expect(table.board.locationOf(alice)).toBe(riverCanyon);
  });
});

describe('taking keys and getting into vehicles', () => {
  const lobby = instanceId('lobby');
  const vault = instanceId('vault');
  const rowboat = instanceId('rowboat');
  /**
   * Alice's turn in the lobby (no clues left) next to the vault (1 clue); the red key lies in the
   * lobby, the skull key in the vault, a rowboat waits in the lobby.
   */
  const start = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('lobby'), { revealed: true, clues: 0 })
        .withLocation(vault, blankLocation('vault'), { revealed: true, clues: 1 })
        .withConnection(lobby, vault)
        .withCard(rowboat, blankAsset('rowboat', { vehicle: {} }), atLocation(lobby))
        .withInvestigator(alice, { locationId: lobby })
        .withSetAsideKeys(['red', 'skull'])
        .withTurnOf(alice),
    );
    table.play({ type: 'MoveKey', key: 'red', to: { kind: 'card', cardId: lobby } });
    table.play({ type: 'MoveKey', key: 'skull', to: { kind: 'card', cardId: vault } });
    return table;
  };
  const takeKeys: Step = { verb: 'takeKeys', investigator: cardName('alice') };

  it('offers the red key in the cleared lobby, and taking it gives alice the key', () => {
    const table = start();
    expect(offeredSteps(table)).toContainEqual(takeKeys);

    playStep(table, takeKeys);
    expect(table.board.investigator(alice).keys).toEqual(['red']);
  });

  it('offers no key in the vault while its clue is still there', () => {
    const table = start();
    table.moveTo(alice, vault);

    expect(offeredSteps(table)).not.toContainEqual(takeKeys);
  });

  it('offers no key at a temple whose keys only its own abilities give', () => {
    const temple = instanceId('temple');
    const table = PlayTable.start(
      newGame()
        .withLocation(temple, blankLocation('temple', { keysOnlyByItsAbilities: true }), {
          revealed: true,
          clues: 0,
        })
        .withInvestigator(alice, { locationId: temple })
        .withSetAsideKeys(['red'])
        .withTurnOf(alice),
    );
    table.play({ type: 'MoveKey', key: 'red', to: { kind: 'card', cardId: temple } });

    expect(offeredSteps(table)).not.toContainEqual(takeKeys);
  });

  it('offers the rowboat in the lobby, and getting in puts alice in it', () => {
    const table = start();
    const getIn: Step = { verb: 'enterVehicle', investigator: cardName('alice'), vehicle: rowboat };
    expect(offeredSteps(table)).toContainEqual(getIn);

    playStep(table, getIn);
    expect(table.board.investigator(alice).vehicle).toBe(cardName('rowboat'));
    expect(offeredSteps(table)).not.toContainEqual(getIn);
  });
});
