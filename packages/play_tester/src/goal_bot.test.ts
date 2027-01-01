import { describe, expect, it } from 'vitest';
import {
  advanceAct,
  atLocation,
  blankAsset,
  blankAct,
  blankAgenda,
  decisionId,
  blankEnemy,
  blankLocation,
  cardName,
  encounterDeck,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  blankTreachery,
  resignAction,
  takeDamage,
  takeHorror,
  gainResources,
  type CardAction,
  whenEachUndefeatedInvestigatorResigned,
  whenRevealed,
} from '@arkham/engine';
import { goalWeights } from './goal_bot';
import { offeredSteps } from './random_bot';
import type { Step } from './steps';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const study = instanceId('study');
const cellar = instanceId('cellar');
const attic = instanceId('attic');
const ghoul = instanceId('ghoul');

/** The steps the goal bot wants on `table`: those it weighs above the rest. */
function wanted(table: PlayTable): Step[] {
  const offered = offeredSteps(table);
  const weights = goalWeights(table, offered);
  const most = Math.max(...weights);
  return offered.filter((_, i) => weights[i] === most);
}

describe('the steps the goal bot wants', () => {
  /** A hall without clues; the study one step away has clues, the attic two steps away too. */
  const map = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withLocation(study, blankLocation('study'), { revealed: true, clues: 2 })
    .withLocation(cellar, blankLocation('cellar'), { revealed: true })
    .withLocation(attic, blankLocation('attic'), { revealed: true, clues: 1 })
    .withConnection(hall, study)
    .withConnection(hall, cellar)
    .withConnection(cellar, attic);
  const game = map.withInvestigator(alice, { locationId: hall }).withTurnOf(alice);

  it('moves towards the nearest clues', () => {
    expect(wanted(PlayTable.start(game))).toEqual([
      { verb: 'moveTo', investigator: cardName('alice'), location: instanceId('study') },
    ]);
  });

  it.each([
    {
      enemy: 'a ghoul it beats by more in a fight (fight 1, evade 4)',
      fight: 1,
      evade: 4,
      verb: 'fight',
    },
    {
      enemy: 'a ghoul it beats by more in an evasion (fight 4, evade 1)',
      fight: 4,
      evade: 1,
      verb: 'evade',
    },
    {
      enemy: 'a ghoul as hard to fight as to evade (fight 3, evade 3)',
      fight: 3,
      evade: 3,
      verb: 'fight',
    },
  ])(
    'answers $enemy engaged with it only by a $verb, though clues are one move away',
    ({ fight, evade, verb }) => {
      const table = PlayTable.start(
        map
          .withInvestigator(alice, {
            locationId: hall,
            skills: { willpower: 3, intellect: 3, combat: 3, agility: 3 },
          })
          .withTurnOf(alice)
          .withCard(ghoul, blankEnemy('ghoul', { fight, evade }), engagedWith(alice)),
      );

      expect(wanted(table)).toEqual([{ verb, investigator: cardName('alice'), enemy: ghoul }]);
    },
  );

  it('fights a ghoul engaged with it rather than investigate the clues where it is', () => {
    const table = PlayTable.start(
      map
        .withInvestigator(alice, {
          locationId: study,
          skills: { willpower: 3, intellect: 3, combat: 3, agility: 3 },
        })
        .withTurnOf(alice)
        .withCard(ghoul, blankEnemy('ghoul', { fight: 1, evade: 4 }), engagedWith(alice)),
    );

    expect(wanted(table)).toEqual([
      { verb: 'fight', investigator: cardName('alice'), enemy: ghoul },
    ]);
  });

  it('resolves a drawn treachery`s revelation and never cancels it', () => {
    const table = PlayTable.start(
      game
        .withCard(
          instanceId('burning_treachery'),
          blankTreachery('burning_treachery', { abilities: [whenRevealed(takeDamage(1))] }),
          { kind: 'encounterDeck' },
        )
        .withCard(instanceId('next_card'), blankTreachery('next_card'), {
          kind: 'encounterDeck',
        }),
    );
    table.play({ type: 'DrawCard', investigatorId: alice, from: encounterDeck });

    const offered = offeredSteps(table);
    const weights = goalWeights(table, offered);

    expect(offered.filter((_, i) => weights[i]! > 0)).toEqual([
      { verb: 'answer', about: 'burning_treachery', option: 'resolve revelation' },
    ]);
  });

  it('lets an attack of opportunity happen and never answers it with the skip a card stands for', () => {
    const table = PlayTable.start(
      game.withCard(ghoul, blankEnemy('ghoul', { damage: 1 }), engagedWith(alice)),
    );
    table.takeResource(alice);

    const offered = offeredSteps(table);
    const weights = goalWeights(table, offered);

    expect(offered.filter((_, i) => weights[i]! > 0)).toEqual([
      { verb: 'answer', about: 'ghoul', option: 'attack' },
    ]);
  });

  it('lets the agenda advance once its doom is due, never answering no or holding it', () => {
    const table = PlayTable.start(
      game.withAgenda(instanceId('the_plan'), blankAgenda('the_plan', fixed(1))),
    );
    table.placeDoom(1);
    table.play({ type: 'CheckDoomThreshold' });

    const offered = offeredSteps(table);
    const weights = goalWeights(table, offered);

    expect(offered.filter((_, i) => weights[i]! > 0)).toEqual([
      { verb: 'answer', about: 'the_plan', option: 'yes' },
    ]);
  });

  it('spends the clues the act asks for at round end, never keeping them', () => {
    const table = PlayTable.start(
      map
        .withAct(
          instanceId('the_barrier'),
          blankAct('the_barrier', {
            advance: {
              kind: 'spendCluesAtRoundEnd',
              clues: fixed(1),
              decision: decisionId('at_round_end'),
            },
          }),
        )
        .withAct(instanceId('next_act'), blankAct('next_act'))
        .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
        .withTurnOf(alice),
    );
    table.endTurn(alice);
    table.nextPhase();
    expect(table.nextPhase()).toEqual({ round: 1, phase: 'upkeep', step: 'endRound' });

    const offered = offeredSteps(table);
    const weights = goalWeights(table, offered);

    expect(offered.filter((_, i) => weights[i]! > 0)).toEqual([
      { verb: 'answer', option: 'spend clues' },
    ]);
  });

  it('investigates where there are clues', () => {
    const table = PlayTable.start(
      map.withInvestigator(alice, { locationId: study }).withTurnOf(alice),
    );

    expect(wanted(table)).toContainEqual({ verb: 'investigate', investigator: cardName('alice') });
  });

  it('fights the enemy engaged with it', () => {
    const table = PlayTable.start(game.withCard(ghoul, blankEnemy('ghoul'), engagedWith(alice)));

    expect(wanted(table)).toContainEqual({
      verb: 'fight',
      investigator: cardName('alice'),
      enemy: 'ghoul',
    });
  });

  it('ends its turn once its actions are spent', () => {
    const table = PlayTable.start(game);
    table.spendAction(alice);
    table.spendAction(alice);
    table.spendAction(alice);

    expect(wanted(table)).toContainEqual({ verb: 'endTurn', investigator: cardName('alice') });
  });

  it('never undoes or corrects the board', () => {
    const table = PlayTable.start(game);
    table.moveTo(alice, study);
    const offered = offeredSteps(table);

    const weights = goalWeights(table, offered);

    expect(offered.filter((_, i) => weights[i] === 0)).toEqual(
      expect.arrayContaining([
        { verb: 'undo' },
        { verb: 'placeDoom' },
        { verb: 'takeDamage', investigator: cardName('alice') },
      ]),
    );
  });
});

describe('the card actions the goal bot wants', () => {
  /** A hall with a card action (take 1 horror) and the Resign action; no clues anywhere. */
  const hallWithActions = blankLocation('hall', {
    actions: [{ effects: [takeHorror(1)] }, resignAction()],
  });
  const takesHorror: Step = {
    verb: 'useCardAction',
    investigator: cardName('alice'),
    card: hall,
    action: 0,
  };
  const resigns: Step = {
    verb: 'useCardAction',
    investigator: cardName('alice'),
    card: hall,
    action: 1,
  };
  const game = newGame()
    .withLocation(hall, hallWithActions, { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withTurnOf(alice);
  const weightOf = (table: PlayTable, step: Step) => {
    const offered = offeredSteps(table);
    return goalWeights(table, offered)[
      offered.findIndex((one) => JSON.stringify(one) === JSON.stringify(step))
    ];
  };

  it('uses a card action when no clues are left to investigate or move towards, but never resigns', () => {
    const table = PlayTable.start(game);

    expect(wanted(table)).toContainEqual(takesHorror);
    expect(weightOf(table, resigns)).toBe(0);
  });

  it('leaves the card action for the clues while the hall still has some', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, hallWithActions, { revealed: true, clues: 1 })
        .withInvestigator(alice, { locationId: hall })
        .withTurnOf(alice),
    );

    expect(wanted(table)).not.toContainEqual(takesHorror);
  });

  /** Alice's turn in a hall with 1 clue left and the single card action `action`. */
  const hallWithOneClueAnd = (action: CardAction) =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall', { actions: [action] }), {
          revealed: true,
          clues: 1,
        })
        .withInvestigator(alice, { locationId: hall })
        .withTurnOf(alice),
    );
  /** The hall's only card action, action 0. */
  const usesTheHallsAction: Step = {
    verb: 'useCardAction',
    investigator: cardName('alice'),
    card: hall,
    action: 0,
  };

  it('takes a free card action that costs nothing even while the hall still has clues', () => {
    /** "[fast] Gain 1 resource.": free, no cost, as Blood on the Altar's "draw the card underneath". */
    const table = hallWithOneClueAnd({ free: true, effects: [gainResources(1)] });

    expect(wanted(table)).toContainEqual(usesTheHallsAction);
  });

  it.each<{ name: string; action: CardAction }>([
    {
      name: 'spends 2 resources',
      action: { free: true, cost: { spend: 'resources', amount: 2 }, effects: [gainResources(1)] },
    },
    { name: 'takes 1 horror', action: { free: true, effects: [takeHorror(1), gainResources(1)] } },
  ])('leaves a free card action that $name for the clues while the hall has some', ({ action }) => {
    const table = hallWithOneClueAnd(action);

    expect(wanted(table)).not.toContainEqual(usesTheHallsAction);
  });

  it('resigns when the act advances once every investigator has resigned (an escape)', () => {
    /** "Objective – If each undefeated investigator has resigned, advance." */
    const escape = blankAct('escape', {
      abilities: [whenEachUndefeatedInvestigatorResigned(advanceAct())],
    });
    const table = PlayTable.start(game.withAct(instanceId('escape'), escape));

    expect(wanted(table)).toContainEqual(resigns);
  });
});

describe('keys and vehicles the goal bot wants', () => {
  const lobby = instanceId('lobby');
  const rowboat = instanceId('rowboat');

  it('takes the red key in the cleared lobby and gets into the rowboat there', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('lobby'), { revealed: true, clues: 0 })
        .withCard(rowboat, blankAsset('rowboat', { vehicle: {} }), atLocation(lobby))
        .withInvestigator(alice, { locationId: lobby })
        .withSetAsideKeys(['red'])
        .withTurnOf(alice),
    );
    table.play({ type: 'MoveKey', key: 'red', to: { kind: 'card', cardId: lobby } });

    expect(wanted(table)).toEqual(
      expect.arrayContaining([
        { verb: 'takeKeys', investigator: cardName('alice') },
        { verb: 'enterVehicle', investigator: cardName('alice'), vehicle: rowboat },
      ]),
    );
  });
});
