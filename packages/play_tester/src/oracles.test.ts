import { describe, expect, it } from 'vitest';
import {
  afterEngaging,
  afterTokensPlaced,
  atLocation,
  atEndOfPhase,
  blankAct,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  eachInvestigator,
  direct,
  drawCard,
  encounterDiscard,
  exhaustCard,
  exhaustThroughUpkeep,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  lead,
  moveTo,
  loseResources,
  newGame,
  PlayTable,
  self,
  takeDamage,
  trait,
  whenRevealed,
  type CardStats,
  type Command,
} from '@arkham/engine';
import { brokenRule } from './oracles';

const alice = investigatorId('alice');
const study = instanceId('study');
const next = { verb: 'nextPhase' } as const;

describe('the round structure', () => {
  /** Alice in the study with 5 resources, under an agenda that 10 doom advance, so no round here advances it. */
  const game = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withInvestigator(alice, { locationId: study, tokens: { resource: 5 } })
    .withAgenda(instanceId('agenda'), blankAgenda('agenda', fixed(10)));

  /** A table of `game` at the end of round 1's enemy phase, alice's turn taken. */
  const atRoundOneEnemyPhase = () => {
    const table = PlayTable.start(game);
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    return table;
  };

  it('keeps every rule through a whole round of "Next"', () => {
    const table = atRoundOneEnemyPhase();
    for (let i = 0; i < 3; i++) {
      const before = table.board;
      table.nextPhase();

      expect(brokenRule(before, table.board, next)).toBeUndefined();
    }
  });

  it('catches a game that goes back a phase', () => {
    const table = atRoundOneEnemyPhase();
    const enemyPhase = table.board;
    table.nextPhase();

    expect(brokenRule(table.board, enemyPhase, next)).toMatchObject({
      oracle: { id: 'phaseOrder', rules: 'round-structure.md' },
      message: 'the game went back from round 1 upkeep to round 1 enemy',
    });
  });

  it('catches an upkeep that leaves an investigator without their 3 actions', () => {
    const table = atRoundOneEnemyPhase();
    const enemyPhase = table.board;
    table.nextPhase();
    table.spendAction(alice);

    expect(brokenRule(enemyPhase, table.board, next)).toMatchObject({
      oracle: { id: 'upkeep' },
      message: 'alice has 2 actions after the upkeep',
    });
  });

  it('catches an upkeep that gives an investigator more than 1 resource', () => {
    const table = atRoundOneEnemyPhase();
    const enemyPhase = table.board;
    table.nextPhase();
    table.gainResources(alice, 1);

    expect(brokenRule(enemyPhase, table.board, next)).toMatchObject({
      oracle: { id: 'upkeep' },
      message: 'alice went from 5 to 7 resources in the upkeep',
    });
  });

  describe('with alice in a market where nobody can gain resources', () => {
    const market = instanceId('market');
    const marketCard = blankLocation('market', {
      restrictions: [{ cannot: ['gain'], what: 'resources', of: 'investigatorsHere' }],
    });
    /** Alice in the market with 5 resources, at the end of round 1's enemy phase. */
    const inTheMarket = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(market, marketCard, { revealed: true })
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withConnection(market, study)
          .withInvestigator(alice, { locationId: market, tokens: { resource: 5 } })
          .withAgenda(instanceId('agenda'), blankAgenda('agenda', fixed(10))),
      );
      table.nextPhase();
      table.startTurn(alice);
      table.endTurn(alice);
      table.nextPhase();
      return table;
    };

    it('lets the upkeep give her none', () => {
      const table = inTheMarket();
      const enemyPhase = table.board;
      table.nextPhase();

      expect(table.board.investigator(alice).resources).toBe(5);
      expect(brokenRule(enemyPhase, table.board, next)).toBeUndefined();
    });

    it('lets the upkeep give her none when she is in the study by its end', () => {
      const table = inTheMarket();
      const enemyPhase = table.board;
      table.nextPhase();
      table.moveTo(alice, study, { free: true });

      expect(table.board.investigator(alice).resources).toBe(5);
      expect(brokenRule(enemyPhase, table.board, next)).toBeUndefined();
    });

    it('catches an upkeep that gives her 1', () => {
      const table = inTheMarket();
      const enemyPhase = table.board;
      table.nextPhase();
      table.gainResources(alice, 1);

      expect(brokenRule(enemyPhase, table.board, next)).toMatchObject({
        oracle: { id: 'upkeep' },
        message: 'alice went from 5 to 6 resources in the upkeep',
      });
    });
  });

  it('lets an enemy that readies and engages in the upkeep take the resource alice gains', () => {
    const gangster = instanceId('gangster');
    const gangsterCard = blankEnemy('gangster', { abilities: [afterEngaging(loseResources(1))] });
    const table = PlayTable.start(game.withCard(gangster, gangsterCard, engagedWith(alice)));
    table.nextPhase();
    table.startTurn(alice);
    // Evading exhausts the gangster and leaves it unengaged at the study until the upkeep.
    table.evade(alice, gangster, { result: 'pass' });
    table.endTurn(alice);
    table.nextPhase();
    const enemyPhase = table.board;
    table.nextPhase();

    expect(table.board.investigator(alice).resources).toBe(5);
    expect(brokenRule(enemyPhase, table.board, next)).toBeUndefined();
  });

  describe('with an exhausted ghoul at the study', () => {
    const ghoul = instanceId('ghoul');
    /** `game` with the ready ghoul at the study, at the end of round 1's enemy phase once `exhaust` ran. */
    const atEnemyPhaseAfter = (exhaust: Command) => {
      const table = PlayTable.start(game.withCard(ghoul, blankEnemy('ghoul'), atLocation(study)));
      table.nextPhase();
      table.startTurn(alice);
      table.endTurn(alice);
      table.nextPhase();
      table.play(exhaust);
      return table;
    };

    it('lets the ghoul stay exhausted when a card keeps it so through the upkeep', () => {
      const table = atEnemyPhaseAfter(exhaustThroughUpkeep(ghoul));
      const enemyPhase = table.board;
      table.nextPhase();

      expect(table.board.enemies).toMatchObject([{ name: 'ghoul', exhausted: true }]);
      expect(brokenRule(enemyPhase, table.board, next)).toBeUndefined();
    });

    it('catches an upkeep that leaves it exhausted without such a card', () => {
      const table = atEnemyPhaseAfter(exhaustCard(ghoul));
      const enemyPhase = table.board;
      table.nextPhase();
      table.play(exhaustCard(ghoul));

      expect(brokenRule(enemyPhase, table.board, next)).toMatchObject({
        oracle: { id: 'upkeep' },
        message: 'ghoul is still exhausted after the upkeep',
      });
    });
  });

  it('catches a mythos phase that places no doom on the agenda', () => {
    const table = atRoundOneEnemyPhase();
    table.nextPhase();
    const upkeep = table.board;
    table.nextPhase();
    table.removeDoom(1);

    expect(brokenRule(upkeep, table.board, next)).toMatchObject({
      oracle: { id: 'mythosDoom' },
      message: 'the mythos phase left 0 doom on agenda, which had 0',
    });
  });
});

describe('an agenda whose doom becomes breaches', () => {
  /**
   * Alice alone in the study, which holds `doom`, under The Chariot (threshold 7), whose doom
   * becomes 1 breach on each of 2 random locations: here only the study. A table at the upkeep of
   * round 1, so the next "Next" runs round 2's mythos phase.
   */
  const atUpkeep = (doom: number) => {
    const chariot: CardStats = {
      ...blankAgenda('the_chariot', fixed(7)),
      tokenReplacements: [
        {
          token: 'doom',
          onto: 'self',
          change: { kind: 'breachesInstead', onRandomLocations: { fixed: 1, perInvestigator: 1 } },
        },
      ],
    };
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true, doom })
        .withInvestigator(alice, { locationId: study })
        .withAgenda(instanceId('the_chariot'), chariot),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();
    return table;
  };

  it('accepts a mythos phase that places a breach on the study instead of doom on The Chariot', () => {
    const table = atUpkeep(0);
    const upkeep = table.board;
    table.nextPhase();

    expect([table.board.agenda?.doom, table.board.location(study).otherTokens?.breach]).toEqual([
      0, 1,
    ]);
    expect(brokenRule(upkeep, table.board, next)).toBeUndefined();
  });

  it('accepts The Chariot staying with 6 doom on the study against its threshold 7, as no incursion adds any', () => {
    const table = atUpkeep(6);
    const upkeep = table.board;
    table.nextPhase();

    expect(table.board.doomInPlay).toBe(6);
    expect(brokenRule(upkeep, table.board, next)).toBeUndefined();
  });
});

describe('an upkeep that stops for a question', () => {
  const bob = investigatorId('bob');
  const ghoul = instanceId('ghoul');

  /**
   * Alice evaded the ghoul in round 1, so the upkeep readies it in the study with alice and bob
   * there and stops to ask whom it engages; alice is answered, then she gives up an action.
   */
  const atUpkeepQuestion = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study, tokens: { resource: 5 } })
        .withInvestigator(bob, { locationId: study, tokens: { resource: 5 } })
        .withCard(ghoul, blankEnemy('ghoul'), engagedWith(alice)),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.evade(alice, ghoul);
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    table.nextPhase();
    table.nextPhase();
    table.answer(ghoul, 'alice');
    table.adjustActions(alice, -1);
    return table;
  };

  it('does not ask for 3 actions from a "Next" that starts after the actions were reset', () => {
    const table = atUpkeepQuestion();
    const before = table.board;
    table.nextPhase();

    expect(before.step).toBe('drawAndGain');
    expect(table.board.investigator(alice).actions).toBe(2);
    expect(brokenRule(before, table.board, next)).toBeUndefined();
  });

  it('still checks the resource that the rest of the upkeep gives', () => {
    const table = atUpkeepQuestion();
    const before = table.board;
    table.nextPhase();
    table.gainResources(bob, 1);

    expect(brokenRule(before, table.board, next)).toMatchObject({
      oracle: { id: 'upkeep' },
      message: 'bob went from 5 to 7 resources in the upkeep',
    });
  });
});

describe('advancing the agenda', () => {
  /** Alice in the study, under a first agenda that 1 doom advances, then a second one. */
  const game = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withInvestigator(alice, { locationId: study })
    .withAgenda(instanceId('first_agenda'), blankAgenda('first_agenda', fixed(1)))
    .withAgenda(
      instanceId('second_agenda'),
      blankAgenda('second_agenda', fixed(10), { stage: { number: 2 } }),
    );

  /** A table of `game` at the end of round 1, alice's turn taken. */
  const atRoundOneUpkeep = () => {
    const table = PlayTable.start(game);
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();
    return table;
  };

  it('accepts the mythos phase asking to confirm the advance once the threshold is reached', () => {
    const table = atRoundOneUpkeep();
    const upkeep = table.board;
    table.nextPhase();

    expect(brokenRule(upkeep, table.board, next)).toBeUndefined();
  });

  it('catches a mythos phase that reaches the threshold and leaves the agenda', () => {
    const table = atRoundOneUpkeep();
    const upkeep = table.board;
    table.nextPhase();
    table.answerOnly('no');

    expect(brokenRule(upkeep, table.board, next)).toMatchObject({
      oracle: { id: 'doomThreshold', rules: 'agenda-and-doom.md' },
      message: 'first_agenda did not advance with 1 doom in play against its threshold 1',
    });
  });

  it('waits for the doom check while a forced ability on the placed doom draws a treachery first', () => {
    // "Forced – After doom is placed on this agenda: the lead draws a Fire! from the discard."
    const burningAgenda = blankAgenda('burning_agenda', fixed(1), {
      abilities: [
        afterTokensPlaced(
          'doom',
          drawCard(encounterDiscard, { match: { name: 'Fire!' }, who: lead() }),
        ),
      ],
    });
    /** "Revelation – Take 1 damage." */
    const fire = blankTreachery('fire', {
      name: 'Fire!',
      abilities: [whenRevealed(direct(takeDamage(1)))],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withAgenda(instanceId('burning_agenda'), burningAgenda)
        // A card in the deck, so the deck isn't refilled from the discard as the game starts.
        .withCard(instanceId('deck_card'), blankTreachery('deck_card'), { kind: 'encounterDeck' })
        .withCard(instanceId('fire'), fire, { kind: 'encounterDiscard' }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();
    const upkeep = table.board;
    table.nextPhase();

    expect(table.board.step).toBe('checkDoomThreshold');
    expect(brokenRule(upkeep, table.board, next)).toBeUndefined();
  });

  it('catches doom placed by hand that advances the agenda', () => {
    const table = atRoundOneUpkeep();
    table.nextPhase();
    const asked = table.board;
    table.answerOnly('yes');

    expect(brokenRule(asked, table.board, { verb: 'placeDoom' })).toMatchObject({
      oracle: { id: 'agendaOnlyAtCheck' },
      message: 'placing doom by hand advanced first_agenda',
    });
  });
});

describe('advancing the act', () => {
  /** Alice in the study with `clues`, in her turn; the first act takes 2 clues, then the second is current. */
  const table = (clues: number) =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study, tokens: { clue: clues } })
        .withAct(
          instanceId('first_act'),
          blankAct('first_act', { advance: { kind: 'spendClues', clues: fixed(2) } }),
        )
        .withAct(instanceId('second_act'), blankAct('second_act', { stage: { number: 2 } }))
        .withTurnOf(alice),
    );
  const advance = { verb: 'spendCluesToAdvanceAct' } as const;

  it('accepts an advance that takes the 2 clues', () => {
    const played = table(3);
    const before = played.board;
    played.spendCluesToAdvanceAct();

    expect(brokenRule(before, played.board, advance)).toBeUndefined();
  });

  it('accepts an act that stays while a question is open, as when its back side asks one', () => {
    // Before: alice holds 3 clues; after: she holds 1, the act unchanged, a question open.
    const before = table(3).board;
    const asking = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study, tokens: { clue: 1 } })
        .withAct(
          instanceId('first_act'),
          blankAct('first_act', { advance: { kind: 'spendClues', clues: fixed(2) } }),
        )
        .withTurnOf(alice),
    );
    asking.investigate(alice, { result: 'open' });

    expect(brokenRule(before, asking.board, advance)).toBeUndefined();
  });

  it('catches an advance that leaves the act', () => {
    const before = table(3).board;

    expect(brokenRule(before, before, advance)).toMatchObject({
      oracle: { id: 'actAdvance', rules: 'act-and-clues.md' },
      message: 'first_act did not advance',
    });
  });

  it('catches an advance that takes more clues than the act asks', () => {
    const withFourClues = table(4).board;
    const played = table(3);
    played.spendCluesToAdvanceAct();

    expect(brokenRule(withFourClues, played.board, advance)).toMatchObject({
      oracle: { id: 'actAdvance' },
      message: 'advancing first_act took 3 clues, not 2',
    });
  });
});

describe('moving the hunters', () => {
  const bob = investigatorId('bob');
  const ghoul = instanceId('ghoul');
  const hunterGhoul = blankEnemy('ghoul', { keywords: [{ name: 'hunter' }] });
  const attic = instanceId('attic');
  const hallway = instanceId('hallway');
  const cellar = instanceId('cellar');
  const vault = instanceId('vault');

  /**
   * The attic and the cellar each joined to the hallway, which is joined to the study; the vault
   * joined to nothing. Alice is in the study, the ghoul hunter at `ghoulAt`.
   */
  const house = (ghoulAt: typeof attic) =>
    newGame()
      .withLocation(attic, blankLocation('attic'), { revealed: true })
      .withLocation(hallway, blankLocation('hallway'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withLocation(vault, blankLocation('vault'), { revealed: true })
      .withConnection(attic, hallway)
      .withConnection(cellar, hallway)
      .withConnection(hallway, study)
      .withInvestigator(alice, { locationId: study })
      .withCard(ghoul, hunterGhoul, { kind: 'atLocation', locationId: ghoulAt });

  /** A table of `game` at the end of round 1's investigation phase, every turn taken. */
  const afterTurns = (game: ReturnType<typeof house>, investigators = [alice]) => {
    const table = PlayTable.start(game);
    table.nextPhase();
    for (const investigator of investigators) {
      table.startTurn(investigator);
      table.endTurn(investigator);
    }
    return table;
  };

  it('accepts a hunter moving one step towards the nearest investigator', () => {
    const table = afterTurns(house(attic));
    const before = table.board;
    table.nextPhase();

    expect(table.board.enemiesAt(hallway)).toMatchObject([{ name: 'ghoul' }]);
    expect(brokenRule(before, table.board, next)).toBeUndefined();
  });

  it('accepts a hunter going the long way round the cellar and the vault past a barrier toward Alice (In Too Deep)', () => {
    const game = house(attic)
      .withConnection(attic, cellar)
      .withConnection(cellar, vault)
      .withConnection(vault, study)
      .withBarriers([attic, hallway], 1);
    const table = afterTurns(game);
    const before = table.board;
    table.nextPhase();

    expect(table.board.enemiesAt(cellar)).toMatchObject([{ name: 'ghoul' }]);
    expect(brokenRule(before, table.board, next)).toBeUndefined();
  });

  it('leaves a hunter alone while the players choose which investigator it goes for', () => {
    const table = afterTurns(house(hallway).withInvestigator(bob, { locationId: cellar }), [
      alice,
      bob,
    ]);
    const before = table.board;
    table.nextPhase();

    expect(table.board.decisions).toMatchObject([{ prompt: 'decision.chooseHunterTarget' }]);
    expect(brokenRule(before, table.board, next)).toBeUndefined();
  });

  it('leaves a hunter alone while the players read a prey the game cannot', () => {
    const mist = instanceId('mist');
    const misty = blankEnemy('mist', {
      keywords: [
        { name: 'hunter' },
        { name: 'prey', detail: 'Investigator at the location with the most clues' },
      ],
    });
    const table = afterTurns(
      // The ghoul waits in the vault, joined to nothing, so only the mist hunts.
      house(vault)
        .withCard(mist, misty, { kind: 'atLocation', locationId: hallway })
        .withInvestigator(bob, { locationId: cellar }),
      [alice, bob],
    );
    const before = table.board;
    table.nextPhase();

    expect(table.board.decisions).toMatchObject([{ prompt: 'decision.choosePrey' }]);
    expect(brokenRule(before, table.board, next)).toBeUndefined();
  });

  it('does not judge the answer that moves a hunter later in the enemy phase', () => {
    const table = afterTurns(house(hallway).withInvestigator(bob, { locationId: cellar }), [
      alice,
      bob,
    ]);
    table.nextPhase();
    const asked = table.board;
    table.answer(ghoul, 'bob');

    expect(table.board.enemiesAt(cellar)).toMatchObject([{ name: 'ghoul' }]);
    expect(
      brokenRule(asked, table.board, { verb: 'answer', about: ghoul, option: 'bob' }),
    ).toBeUndefined();
  });

  it.each([
    { name: 'with an investigator at its location', game: house(study) },
    { name: 'with no way to an investigator', game: house(vault) },
  ])('accepts a hunter staying $name', ({ game }) => {
    const table = afterTurns(game);
    const before = table.board;
    table.nextPhase();

    expect(brokenRule(before, table.board, next)).toBeUndefined();
  });

  it('accepts a hunter staying when the game ends as the investigation phase does', () => {
    const burningStudy = blankLocation('study', {
      abilities: [atEndOfPhase('investigation', direct(takeDamage(1, eachInvestigator())))],
    });
    const table = afterTurns(
      newGame()
        .withLocation(attic, blankLocation('attic'), { revealed: true })
        .withLocation(study, burningStudy, { revealed: true })
        .withConnection(attic, study)
        .withInvestigator(alice, { locationId: study, health: 8, tokens: { damage: 7 } })
        .withCard(ghoul, hunterGhoul, { kind: 'atLocation', locationId: attic }),
    );
    const before = table.board;
    table.nextPhase();

    expect(table.board.ended).toBe(true);
    expect(table.board.enemiesAt(attic)).toMatchObject([{ name: 'ghoul' }]);
    expect(brokenRule(before, table.board, next)).toBeUndefined();
  });

  it('accepts an aloof hunter leaving an investigator the end of the investigation phase defeats', () => {
    const burningStudy = blankLocation('study', {
      abilities: [
        atEndOfPhase(
          'investigation',
          direct(takeDamage(1, eachInvestigator({ at: { ref: 'self' } }))),
        ),
      ],
    });
    const table = afterTurns(
      newGame()
        .withLocation(study, burningStudy, { revealed: true })
        .withLocation(hallway, blankLocation('hallway'), { revealed: true })
        .withConnection(study, hallway)
        .withInvestigator(bob, { locationId: hallway })
        .withInvestigator(alice, { locationId: study, health: 8, tokens: { damage: 7 } })
        .withCard(
          ghoul,
          blankEnemy('ghoul', { keywords: [{ name: 'hunter' }, { name: 'aloof' }] }),
          { kind: 'atLocation', locationId: study },
        ),
      [bob, alice],
    );
    const before = table.board;
    table.nextPhase();

    expect(table.board.investigator(alice).status).toBe('defeated');
    expect(table.board.enemiesAt(hallway)).toMatchObject([{ name: 'ghoul' }]);
    expect(brokenRule(before, table.board, next)).toBeUndefined();
  });

  it('leaves a hunter alone while a new lead is chosen as the investigation phase ends', () => {
    const carol = investigatorId('carol');
    const burningStudy = blankLocation('study', {
      abilities: [
        atEndOfPhase(
          'investigation',
          direct(takeDamage(1, eachInvestigator({ at: { ref: 'self' } }))),
        ),
      ],
    });
    const table = afterTurns(
      newGame()
        .withLocation(attic, blankLocation('attic'), { revealed: true })
        .withLocation(study, burningStudy, { revealed: true })
        .withLocation(hallway, blankLocation('hallway'), { revealed: true })
        .withConnection(attic, study)
        .withInvestigator(alice, { locationId: study, health: 8, tokens: { damage: 7 } })
        .withInvestigator(bob, { locationId: hallway })
        .withInvestigator(carol, { locationId: hallway })
        .withCard(ghoul, hunterGhoul, { kind: 'atLocation', locationId: attic }),
      [alice, bob, carol],
    );
    const before = table.board;
    table.nextPhase();

    expect(table.board).toMatchObject({ phase: 'enemy', step: 'huntersMove' });
    expect(table.board.decisions).toMatchObject([{ prompt: 'decision.chooseLeadInvestigator' }]);
    expect(brokenRule(before, table.board, next)).toBeUndefined();
  });

  it('accepts a hunter that stays because the only step towards the nearest investigator is a location it cannot enter', () => {
    const terror = instanceId('terror');
    const caveShy = blankEnemy('terror', {
      keywords: [{ name: 'hunter' }],
      cannotEnter: { trait: trait('Cave') },
    });
    const table = afterTurns(
      newGame()
        .withLocation(attic, blankLocation('attic'), { revealed: true })
        .withLocation(hallway, blankLocation('hallway', { traits: [trait('Cave')] }), {
          revealed: true,
        })
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withConnection(attic, hallway)
        .withConnection(hallway, study)
        .withInvestigator(alice, { locationId: study })
        .withCard(terror, caveShy, { kind: 'atLocation', locationId: attic }),
    );
    const before = table.board;
    table.nextPhase();

    expect(table.board.enemiesAt(attic)).toMatchObject([{ name: 'terror' }]);
    expect(brokenRule(before, table.board, next)).toBeUndefined();
  });

  it('accepts a hunter that stays with Alice after a forced move at the end of the investigation phase brought her to it', () => {
    const table = afterTurns(
      newGame()
        .withLocation(
          hallway,
          blankLocation('hallway', {
            abilities: [atEndOfPhase('investigation', moveTo(self(), eachInvestigator()))],
          }),
          { revealed: true },
        )
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withConnection(hallway, study)
        .withInvestigator(alice, { locationId: study })
        .withCard(ghoul, hunterGhoul, { kind: 'atLocation', locationId: hallway }),
    );
    const before = table.board;
    table.nextPhase();

    expect(table.board.locationOf(alice)).toBe(hallway);
    expect(table.board.enemiesAt(hallway)).toMatchObject([{ name: 'ghoul' }]);
    expect(brokenRule(before, table.board, next)).toBeUndefined();
  });

  it('catches a hunter that stays away from the nearest investigator', () => {
    const table = afterTurns(house(attic));
    const before = table.board;
    table.nextPhase();
    table.moveEnemy(ghoul, attic);

    expect(brokenRule(before, table.board, next)).toMatchObject({
      oracle: { id: 'hunterMove', rules: 'hunter.md' },
      message: 'ghoul stayed at attic instead of moving towards the nearest investigator',
    });
  });

  it('catches a hunter that moves away from the nearest investigator', () => {
    const table = afterTurns(house(attic));
    const before = table.board;
    table.nextPhase();
    table.moveEnemy(ghoul, cellar);

    expect(brokenRule(before, table.board, next)).toMatchObject({
      oracle: { id: 'hunterMove' },
      message: 'ghoul went from attic to cellar, not one step towards the nearest investigator',
    });
  });

  it('catches a hunter that moves without a way to an investigator', () => {
    const table = afterTurns(house(vault));
    const before = table.board;
    table.nextPhase();
    table.moveEnemy(ghoul, hallway);

    expect(brokenRule(before, table.board, next)).toMatchObject({
      oracle: { id: 'hunterMove' },
      message: 'ghoul moved from vault to hallway, though it had to stay',
    });
  });
});

describe('a step that takes back the last one', () => {
  it('is not judged, since undo keeps no rule of play', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study }),
    );
    const setup = table.board;
    table.nextPhase();

    expect(brokenRule(table.board, setup, { verb: 'undo' })).toBeUndefined();
  });
});
