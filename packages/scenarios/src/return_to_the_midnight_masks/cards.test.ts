import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  byName,
  encounterDeck,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  trait,
  victoryDisplay,
  type CardStats,
  type InstanceId,
  type Zone,
} from '@arkham/engine';
import { answer, cardIn, pendingIds, rejectionOf } from '@arkham/engine/test/utils';
import { returnToTheMidnightMasksCards } from './cards';

/** The card with `code` in the scenario's card data. */
const cardOf = (code: string): CardStats => cardIn(returnToTheMidnightMasksCards, code);

const alice = investigatorId('alice');

describe('Return to the Midnight Masks card data', () => {
  it.each([
    { code: '50027', name: 'Easttown', symbol: 'moon' },
    { code: '50028', name: 'Northside', symbol: 't' },
    { code: '50029', name: 'Miskatonic University', symbol: 'diamond' },
    { code: '50030', name: 'Rivertown', symbol: 'circle' },
  ])('gives the Return to $name its printed connection symbol, the $symbol', ({ code, symbol }) => {
    expect(cardOf(code).symbol).toBe(symbol);
  });

  // The ArkhamDB check skips Narôgath: ArkhamDB lists it only as the agenda's linked side.
  it('gives Narôgath, the reverse side of the new first agenda, its keywords and health', () => {
    expect(cardOf('50026b')).toMatchObject({
      name: 'Narôgath',
      health: { fixed: 4, perInvestigator: 3 },
      keywords: [
        { name: 'spawn', detail: 'Engaged with prey' },
        { name: 'prey', detail: 'Nearest to another Cultist enemy' },
        { name: 'hunter' },
      ],
    });
  });
});

describe('Return to the Midnight Masks locations', () => {
  const northside = instanceId('northside');
  const graveyard = instanceId('graveyard');
  const university = instanceId('miskatonic_university');

  it('moves alice from the Return to Northside to an Arkham location, once per game', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(northside, cardOf('50028'), { revealed: true })
        .withLocation(graveyard, blankLocation('graveyard', { traits: [trait('Arkham')] }), {
          revealed: true,
        })
        .withConnection(northside, graveyard)
        .withInvestigator(alice, { locationId: northside })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, northside);
    expect(table.board.perInvestigator('at')).toEqual({ alice: 'graveyard' });
    table.moveTo(alice, byName('Northside'), { free: true });

    expect(rejectionOf(() => table.useCardAction(alice, northside))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  it('gives alice 1 clue for 2 horror at the Return to Miskatonic University', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(university, cardOf('50029'), { revealed: true })
        .withInvestigator(alice, { locationId: university })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, university);
    table.takeWounds(alice);

    expect(table.board.investigator(alice)).toMatchObject({ horror: 2, clues: 1 });
  });

  it('has alice take the 2 horror of the Return to Miskatonic University before the ghoul engaged with her attacks, the clue after it', () => {
    const ghoul = instanceId('ghoul');
    const table = PlayTable.start(
      newGame()
        .withLocation(university, cardOf('50029'), { revealed: true })
        .withInvestigator(alice, { locationId: university })
        .withCard(ghoul, blankEnemy('ghoul'), engagedWith(alice))
        .withTurnOf(alice),
    );

    table.useCardAction(alice, university);
    table.takeWounds(alice);

    expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${ghoul}`]);
    expect(table.board.investigator(alice)).toMatchObject({ horror: 2, clues: 0 });
    table.play(answer(`attackOfOpportunity:${ghoul}`, 'attack'));
    expect(table.board.investigator(alice)).toMatchObject({ horror: 2, clues: 1 });
  });
});

describe('Return Cult of Umôrdhoth', () => {
  const rivertown = instanceId('rivertown');
  const agenda = instanceId('agenda');
  const jeremiah = instanceId('jeremiah_pierce');
  const alma = instanceId('alma_hill');

  it('adds Jeremiah Pierce to the victory display and places 2 doom when alice fails by 2', () => {
    const table = PlayTable.start(
      newGame()
        .withAgenda(agenda, blankAgenda('agenda', fixed(10)))
        .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
        .withCard(jeremiah, cardOf('50044'), atLocation(rivertown))
        .withInvestigator(alice, { locationId: rivertown })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, jeremiah);
    table.resolveTest({ failedBy: 2 }, { for: alice });

    expect(table.state.cards[jeremiah]?.zone).toEqual(victoryDisplay);
    expect(table.board.agenda?.doom).toBe(2);
  });

  it('advances the agenda when the doom alice fails Jeremiah Pierce by reaches its threshold', () => {
    const table = PlayTable.start(
      newGame()
        .withAgenda(agenda, blankAgenda('agenda', fixed(2)))
        .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
        .withCard(jeremiah, cardOf('50044'), atLocation(rivertown))
        .withInvestigator(alice, { locationId: rivertown })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, jeremiah);
    table.resolveTest({ failedBy: 2 }, { for: alice });

    expect(table.board.agenda?.doom).toBe(2);
    expect(table.state.pending.map((decision) => decision.id)).toEqual(['advanceAgenda:agenda']);
  });

  it('adds Billy Cooper to the victory display after alice defeats a Monster at his location', () => {
    const billy = instanceId('billy_cooper');
    const monster = instanceId('monster');
    const table = PlayTable.start(
      newGame()
        .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
        .withCard(billy, cardOf('50045'), atLocation(rivertown))
        .withCard(
          monster,
          blankEnemy('monster', { traits: [trait('Monster')], health: fixed(1) }),
          engagedWith(alice),
        )
        .withInvestigator(alice, { locationId: rivertown })
        .withTurnOf(alice),
    );

    table.fight(alice, monster, { damage: 1 });

    expect(table.state.cards[billy]?.zone).toEqual(victoryDisplay);
  });

  it('has alice draw the top 3 encounter cards, then adds Alma Hill to the victory display', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
        .withCard(alma, cardOf('50046'), atLocation(rivertown))
        .withCard(instanceId('rat'), blankEnemy('rat'), encounterDeck)
        .withCard(instanceId('ghoul'), blankEnemy('ghoul'), encounterDeck)
        .withCard(instanceId('crow'), blankEnemy('crow'), encounterDeck)
        .withCard(instanceId('fourth_curse'), blankTreachery('fourth_curse'), encounterDeck)
        .withInvestigator(alice, { locationId: rivertown })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, alma);
    table.answerOnly('crow');
    table.answerOnly('rat');

    expect(table.board.enemiesEngagedWith(alice).map(({ name }) => name)).toEqual([
      'rat',
      'ghoul',
      'crow',
    ]);
    expect(table.state.cards[alma]?.zone).toEqual(victoryDisplay);
    expect(table.board.namesIn(encounterDeck)).toEqual(['fourth_curse']);
  });
});

describe('Narôgath', () => {
  const rivertown = instanceId('rivertown');
  const easttown = instanceId('easttown');
  const jeremiah = instanceId('jeremiah_pierce');

  it('keeps alice from parleying with the Cultist Jeremiah Pierce next to a ready Narôgath', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
        .withLocation(easttown, blankLocation('easttown'), { revealed: true })
        .withConnection(rivertown, easttown)
        .withCard(instanceId('narogath'), cardOf('50026b'), atLocation(rivertown))
        .withCard(jeremiah, cardOf('50044'), atLocation(easttown))
        .withInvestigator(alice, { locationId: easttown })
        .withTurnOf(alice),
    );

    expect(rejectionOf(() => table.useCardAction(alice, jeremiah))).toMatchObject({
      code: 'restrictedFor',
      cannot: 'parley',
    });
  });
});

describe('Masked Horrors', () => {
  const bob = investigatorId('bob');
  const rivertown = instanceId('rivertown');
  const agenda = instanceId('agenda');
  const maskedHorrors = instanceId('masked_horrors');

  /**
   * Alice and bob in Rivertown with these clues, Masked Horrors on top of the encounter deck, the
   * agenda's doom threshold 10 unless given.
   */
  const tableWithClues = ({
    alice: aliceClues,
    bob: bobClues,
    doomThreshold = 10,
  }: {
    alice: number;
    bob: number;
    doomThreshold?: number;
  }) =>
    PlayTable.start(
      newGame()
        .withAgenda(agenda, blankAgenda('agenda', fixed(doomThreshold)))
        .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
        .withCard(maskedHorrors, cardOf('50031'), encounterDeck)
        .withInvestigator(alice, { locationId: rivertown, tokens: { clue: aliceClues } })
        .withInvestigator(bob, { locationId: rivertown, tokens: { clue: bobClues } })
        .withTurnOf(alice),
    );

  it('gives 2 horror to each investigator with 2 or more clues, and no doom', () => {
    const table = tableWithClues({ alice: 1, bob: 2 });

    table.drawEncounterCard(alice);
    table.resolveRevelation(maskedHorrors);
    table.takeWounds(bob);

    expect(table.board.perInvestigator('horror')).toEqual({ alice: 0, bob: 2 });
    expect(table.board.agenda?.doom).toBe(0);
  });

  it('places no doom when bob’s assets soak all his horror, as it is still dealt', () => {
    const table = tableWithClues({ alice: 1, bob: 2 });

    table.drawEncounterCard(alice);
    table.resolveRevelation(maskedHorrors);
    table.takeWounds(bob, { horror: 0 });

    expect(table.board.perInvestigator('horror')).toEqual({ alice: 0, bob: 0 });
    expect(table.board.agenda?.doom).toBe(0);
  });

  it('places 1 doom on the agenda when nobody has 2 clues, which can advance it', () => {
    const table = tableWithClues({ alice: 1, bob: 0, doomThreshold: 1 });

    table.drawEncounterCard(alice);
    table.resolveRevelation(maskedHorrors);

    expect(table.board.perInvestigator('horror')).toEqual({ alice: 0, bob: 0 });
    expect(table.board.agenda?.doom).toBe(1);
    expect(table.state.pending.map((decision) => decision.id)).toEqual(['advanceAgenda:agenda']);
  });
});

describe('Rivertown', () => {
  const rivertown = instanceId('rivertown');
  const graveyard = instanceId('graveyard');
  const cultist = instanceId('cultist');
  const ghoul = instanceId('ghoul');
  /** Rivertown's answer "2 icons" to how many willpower icons the discarded card has. */
  const twoIcons = 'scenario.returnToTheMidnightMasks.rivertown.icons2';
  /**
   * Alice at Rivertown on her turn; a Cultist with 3 doom in `cultistIn`, by default waiting at the
   * Graveyard, and a Ghoul with 2 doom there, so neither engages her.
   */
  const aliceAtRivertown = ({ cultistIn = atLocation(graveyard) }: { cultistIn?: Zone } = {}) =>
    PlayTable.start(
      newGame()
        .withLocation(rivertown, cardOf('50030'), { revealed: true })
        .withLocation(graveyard, blankLocation('graveyard'), { revealed: true })
        .withInvestigator(alice, { locationId: rivertown })
        .withCard(cultist, blankEnemy('cultist', { traits: [trait('Cultist')] }), cultistIn, {
          tokens: { doom: 3 },
        })
        .withCard(ghoul, blankEnemy('ghoul', { traits: [trait('Ghoul')] }), atLocation(graveyard), {
          tokens: { doom: 2 },
        })
        .withTurnOf(alice),
    );

  it('removes 2 doom from the Cultist for a discarded card with 2 willpower icons', () => {
    const table = aliceAtRivertown();

    table.useCardAction(alice, rivertown);
    table.answerOnly(twoIcons);

    expect(table.state.cards[cultist]?.tokens.doom).toBe(1);
    expect(table.state.cards[ghoul]?.tokens.doom).toBe(2);
  });

  it('asks alice how many willpower icons, 1 to 4, the discarded card has', () => {
    const table = aliceAtRivertown();

    table.useCardAction(alice, rivertown);

    expect(table.state.pending.flatMap(({ options }) => options.map(({ id }) => id))).toEqual([
      'icons1',
      'icons2',
      'icons3',
      'icons4',
    ]);
  });

  it('is offered no more once used, its limit being once per game', () => {
    const table = aliceAtRivertown();
    table.useCardAction(alice, rivertown);
    table.answerOnly(twoIcons);

    expect(table.board.cardActions(alice)).toEqual([]);
  });

  it('is not offered while no Cultist is in play', () => {
    const table = aliceAtRivertown({ cultistIn: encounterDeck });

    expect(table.board.cardActions(alice)).toEqual([]);
  });
});

describe("The Devourer's Cult", () => {
  describe('Mask of Umôrdhoth', () => {
    const hall = instanceId('hall');
    const cellar = instanceId('cellar');
    const attic = instanceId('attic');
    const mask = instanceId('mask');
    const disciple = instanceId('disciple');
    const jeremiah = instanceId('jeremiah');
    /** Hall – cellar – attic in a row, alice in the hall on her turn, the mask on top of the encounter deck. */
    const hallCellarAttic = () =>
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(cellar, blankLocation('cellar'), { revealed: true })
        .withLocation(attic, blankLocation('attic'), { revealed: true })
        .withConnection(hall, cellar)
        .withConnection(cellar, attic)
        .withInvestigator(alice, { locationId: hall })
        .withCard(mask, cardOf('50043'), encounterDeck)
        .withCard(instanceId('next_card'), blankTreachery('next_card'), encounterDeck)
        .withTurnOf(alice);

    it('masks Jeremiah Pierce in the attic, the farthest Cultist: 1 doom, 5 health and retaliate', () => {
      const table = PlayTable.start(
        hallCellarAttic()
          .withCard(disciple, cardOf('50041'), atLocation(cellar))
          .withCard(jeremiah, cardOf('50044'), atLocation(attic)),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(mask);

      expect(table.state.cards[mask]?.zone).toEqual(attachedTo(jeremiah));
      expect(table.state.cards[jeremiah]?.tokens.doom).toBe(1);
      expect(table.board.enemy(jeremiah).health).toBe(5);
      expect(table.board.enemyStats(jeremiah).keywords).toContainEqual({ name: 'retaliate' });
      expect(table.board.enemyStats(jeremiah).keywords).not.toContainEqual({ name: 'aloof' });
      // "Shuffle the encounter deck" is a sentence of its own, so it happens with no search too.
      expect(table.events.filter((event) => event.type === 'DeckShuffled')).toHaveLength(1);
    });

    it('draws a Cultist from the encounter deck with none in play, and masks it', () => {
      const cultist = instanceId('cultist');
      const table = PlayTable.start(
        hallCellarAttic().withCard(
          cultist,
          blankEnemy('cultist', { traits: [trait('Cultist')] }),
          encounterDeck,
        ),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(mask);

      expect(table.state.cards[cultist]?.zone).toEqual(engagedWith(alice));
      expect(table.state.cards[mask]?.zone).toEqual(attachedTo(cultist));
      // Only the farthest Cultist already in play gets the doom.
      expect(table.state.cards[cultist]?.tokens.doom).toBeUndefined();
    });
  });

  describe('Disciple of the Devourer', () => {
    const rivertown = instanceId('rivertown');
    const graveyard = instanceId('graveyard');
    const agenda = instanceId('agenda');
    const disciple = instanceId('disciple_of_the_devourer');
    const placeAClue = 'scenario.returnToTheMidnightMasks.discipleOfTheDevourer.clue';

    /**
     * Alice in Rivertown with `clues`, the empty Graveyard next to it, the current agenda at
     * `agendaStage`, the Disciple on top of the encounter deck.
     */
    const discipleOnTop = ({ clues, agendaStage }: { clues: number; agendaStage: number }) =>
      PlayTable.start(
        newGame()
          .withAgenda(agenda, blankAgenda('agenda', fixed(10), { stage: { number: agendaStage } }))
          .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
          .withLocation(graveyard, blankLocation('graveyard'), { revealed: true })
          .withConnection(rivertown, graveyard)
          .withCard(disciple, cardOf('50041'), encounterDeck)
          .withInvestigator(alice, { locationId: rivertown, tokens: { clue: clues } })
          .withTurnOf(alice),
      );

    it('lets alice place 1 of her clues on its location instead of doom during agenda 1', () => {
      const table = discipleOnTop({ clues: 1, agendaStage: 1 });

      table.drawEncounterCard(alice);
      table.answerOnly(placeAClue, { for: alice });

      expect(table.board.location(graveyard).clues).toBe(1);
      expect(table.board.investigator(alice).clues).toBe(0);
      expect(table.state.cards[disciple]?.tokens.doom).toBeUndefined();
    });

    it('places 1 doom on it without asking when alice has no clue during agenda 1', () => {
      const table = discipleOnTop({ clues: 0, agendaStage: 1 });

      table.drawEncounterCard(alice);

      expect(table.state.pending).toEqual([]);
      expect(table.state.cards[disciple]?.tokens.doom).toBe(1);
    });

    it('places only 1 doom on it after agenda 1 when alice has no clue', () => {
      const table = discipleOnTop({ clues: 0, agendaStage: 2 });

      table.drawEncounterCard(alice);

      expect(table.state.cards[disciple]?.tokens.doom).toBe(1);
      expect(table.board.location(graveyard).clues).toBe(0);
    });

    it('does both after agenda 1: 1 doom on it and 1 of alice’s clues on its location', () => {
      const table = discipleOnTop({ clues: 2, agendaStage: 2 });

      table.drawEncounterCard(alice);

      expect(table.state.cards[disciple]?.tokens.doom).toBe(1);
      expect(table.board.location(graveyard).clues).toBe(1);
      expect(table.board.investigator(alice).clues).toBe(1);
    });
  });

  it('places 1 doom on the Corpse-Taker as the mythos phase of round 2 ends', () => {
    const rivertown = instanceId('rivertown');
    const graveyard = instanceId('graveyard');
    const corpseTaker = instanceId('corpse_taker');
    // The Corpse-Taker waits at the Graveyard, away from alice, so it attacks nobody.
    const table = PlayTable.start(
      newGame()
        .withAgenda(instanceId('agenda'), blankAgenda('agenda', fixed(10)))
        .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
        .withLocation(graveyard, blankLocation('graveyard'), { revealed: true })
        .withCard(corpseTaker, cardOf('50042'), atLocation(graveyard))
        .withInvestigator(alice, { locationId: rivertown }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    expect(table.state.cards[corpseTaker]?.tokens.doom).toBeUndefined();

    expect(table.nextPhase()).toEqual({ round: 2, phase: 'investigation' });

    expect(table.state.cards[corpseTaker]?.tokens.doom).toBe(1);
  });

  describe('the Corpse-Taker at the end of the enemy phase', () => {
    const rivertown = instanceId('rivertown');
    const graveyard = instanceId('graveyard');
    const attic = instanceId('attic');
    const corpseTaker = instanceId('corpse_taker');
    /**
     * Rivertown connecting to the Graveyard, the Corpse-Taker with 2 doom in `zone`, an agenda
     * with none; alice at `aliceAt`, by default alone in the attic.
     */
    const corpseTakerIn = (zone: Zone, aliceAt: InstanceId = attic) =>
      PlayTable.start(
        newGame()
          .withAgenda(instanceId('agenda'), blankAgenda('agenda', fixed(10)))
          .withLocation(rivertown, cardOf('50030'), { revealed: true })
          .withLocation(graveyard, blankLocation('graveyard'), { revealed: true })
          .withLocation(attic, blankLocation('attic'), { revealed: true })
          .withConnection(rivertown, graveyard)
          .withInvestigator(alice, { locationId: aliceAt })
          .withCard(corpseTaker, cardOf('50042'), zone, { tokens: { doom: 2 } }),
      );
    /** Round 1 runs on to the end of its enemy phase. */
    const endEnemyPhase = (table: PlayTable) => {
      table.nextPhase();
      table.startTurn(alice);
      table.endTurn(alice);
      table.nextPhase();
      table.nextPhase();
    };

    it('walks from the Graveyard to Rivertown, keeping its doom', () => {
      const table = corpseTakerIn(atLocation(graveyard));

      endEnemyPhase(table);

      expect(table.state.cards[corpseTaker]?.zone).toEqual(atLocation(rivertown));
      expect(table.state.cards[corpseTaker]?.tokens.doom).toBe(2);
      expect(table.board.agenda?.doom).toBe(0);
    });

    it('disengages from alice at the Graveyard and walks to Rivertown without her', () => {
      const table = corpseTakerIn(engagedWith(alice), graveyard);

      table.nextPhase();
      table.startTurn(alice);
      table.endTurn(alice);
      table.nextPhase();
      // Engaged with alice, the Corpse-Taker attacks her before the enemy phase ends.
      table.resolveEnemyAttacks();
      table.nextPhase();

      expect(table.state.cards[corpseTaker]?.zone).toEqual(atLocation(rivertown));
      expect(table.board.locationOf(alice)).toBe(graveyard);
    });

    it('moves its 2 doom to the agenda instead when already at Rivertown', () => {
      const table = corpseTakerIn(atLocation(rivertown));

      endEnemyPhase(table);

      expect(table.state.cards[corpseTaker]?.zone).toEqual(atLocation(rivertown));
      expect(table.state.cards[corpseTaker]?.tokens.doom ?? 0).toBe(0);
      expect(table.board.agenda?.doom).toBe(2);
    });
  });
});
