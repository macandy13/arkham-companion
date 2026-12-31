import { describe, expect, it } from 'vitest';
import {
  afterEntering,
  atLocation,
  blankAct,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cluesToDiscoverAt,
  direct,
  discoverClues,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  placeTokens,
  PlayTable,
  removeTokens,
  revealLocation,
  self,
  takeHorror,
  takeOneClue,
  threatAreaOf,
  trait,
  type CardStats,
} from './index';
import { rejectionFrom, rejectionOf, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const misty = instanceId('misty_glade');
const plain = instanceId('plain_glade');
const spectral = trait('Spectral');

/** An act like In Pursuit of the Living: "Clues cannot be discovered at non-[[Spectral]] locations." */
const pursuitAct = blankAct('pursuit_act', {
  restrictions: [
    { cannot: 'discoverClues', of: 'eachLocation', matching: { withoutTrait: spectral } },
  ],
});

describe('an act that bans discovering clues at locations without the Spectral trait', () => {
  /** The pursuit act current, the Spectral misty glade and `plainCard` as the plain glade, 2 clues on each, alice at `at`. */
  const aliceAt = (at: typeof misty, plainCard: CardStats = blankLocation('plain_glade')) =>
    newGame()
      .withAct(instanceId('act'), pursuitAct)
      .withLocation(misty, blankLocation('misty_glade', { traits: [spectral] }), {
        revealed: true,
        clues: 2,
      })
      .withLocation(plain, plainCard, { revealed: true, clues: 2 })
      .withConnection(misty, plain)
      .withInvestigator(alice, { locationId: at });

  it('refuses alice taking a clue at the plain glade', () => {
    const { context, state } = aliceAt(plain).start();

    expect(rejectionFrom(context, state, takeOneClue(plain, alice))).toEqual({
      code: 'restricted',
      cannot: 'discoverClues',
      locationId: plain,
    });
  });

  it('lets alice take a clue at the Spectral misty glade', () => {
    const { context, state } = aliceAt(misty).start();

    const after = stateAfter(context, state, takeOneClue(misty, alice));

    expect(after.cards[misty]?.tokens.clue).toBe(1);
  });

  it.each([
    { where: 'the plain glade', at: plain, left: 2 },
    { where: 'the Spectral misty glade', at: misty, left: 1 },
  ])('leaves $left clues at $where after alice passes an investigation there', ({ at, left }) => {
    const table = PlayTable.start(aliceAt(at));

    table.investigate(alice);

    expect(table.board.location(at).clues).toBe(left);
  });

  it('leaves the clues on the plain glade when entering it says alice discovers one', () => {
    /** "After you enter the plain glade: discover 1 clue here." */
    const rewardingGlade = blankLocation('plain_glade', {
      abilities: [afterEntering(discoverClues(1))],
    });
    const table = PlayTable.start(aliceAt(misty, rewardingGlade));

    table.moveTo(alice, plain);

    expect(table.board.location(plain).clues).toBe(2);
  });

  it.each([
    { where: 'the plain glade', at: plain, forbidden: ['discoverClues'] },
    { where: 'the Spectral misty glade', at: misty, forbidden: undefined },
  ])('lists $forbidden as forbidden at $where', ({ at, forbidden }) => {
    const table = PlayTable.start(aliceAt(at));

    expect(table.board.location(at).forbidden).toEqual(forbidden);
  });
});

describe('an enemy that bans discovering clues at Spectral locations while it is ready', () => {
  const seer = instanceId('seer');
  /** "While the seer is ready, clues cannot be discovered from each [[Spectral]] location." */
  const seerCard = blankEnemy('seer', {
    restrictions: [
      {
        cannot: 'discoverClues',
        of: 'eachLocation',
        matching: { trait: spectral },
        whileReady: true,
      },
    ],
  });

  it.each([
    { seerIs: 'ready', exhausted: false, where: 'the Spectral misty glade', at: misty, left: 2 },
    { seerIs: 'exhausted', exhausted: true, where: 'the Spectral misty glade', at: misty, left: 1 },
    { seerIs: 'ready', exhausted: false, where: 'the plain glade', at: plain, left: 1 },
  ])(
    'leaves $left of 2 clues at $where after alice passes an investigation there, the seer $seerIs next door in the hall',
    ({ exhausted, at, left }) => {
      const hall = instanceId('hall');
      const table = PlayTable.start(
        newGame()
          .withLocation(misty, blankLocation('misty_glade', { traits: [spectral] }), {
            revealed: true,
            clues: 2,
          })
          .withLocation(plain, blankLocation('plain_glade'), { revealed: true, clues: 2 })
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: at })
          .withCard(seer, seerCard, atLocation(hall)),
      );
      if (exhausted) table.play({ type: 'ExhaustCard', cardId: seer });

      table.investigate(alice);

      expect(table.board.location(at).clues).toBe(left);
    },
  );
});

describe('a card that lets each investigator discover only 1 clue at each location each round', () => {
  const bob = investigatorId('bob');
  const hall = instanceId('hall');
  const study = instanceId('study');
  /** An act like Deep Dark: "No more than 1 clue may be discovered from each location by each investigator each round." */
  const deepDarkAct = blankAct('deep_dark_act', {
    restrictions: [
      { cannot: 'discoverClues', of: 'eachLocation', matching: {}, cluesEachRound: 1 },
    ],
  });
  /** The act current, alice and bob in the hall (3 clues), the study (3 clues) next door; alice's turn. */
  const aliceAndBobInTheHall = (studyCard: CardStats = blankLocation('study')) =>
    newGame()
      .withAct(instanceId('act'), deepDarkAct)
      .withLocation(hall, blankLocation('hall'), { revealed: true, clues: 3 })
      .withLocation(study, studyCard, { revealed: true, clues: 3 })
      .withConnection(hall, study)
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withTurnOf(alice);

  it('refuses alice a second clue in the hall this round', () => {
    const { context, state } = aliceAndBobInTheHall().start();

    const tookOne = stateAfter(context, state, takeOneClue(hall, alice));

    expect(rejectionFrom(context, tookOne, takeOneClue(hall, alice))).toEqual({
      code: 'restricted',
      cannot: 'discoverClues',
      locationId: hall,
    });
  });

  it('lets bob take his own clue in the hall after alice took hers', () => {
    const { context, state } = aliceAndBobInTheHall().start();

    const after = stateAfter(context, state, takeOneClue(hall, alice), takeOneClue(hall, bob));

    expect(after.cards[hall]?.tokens.clue).toBe(1);
  });

  it('gives alice only 1 of the 2 clues the study says she discovers as she enters it', () => {
    /** "After you enter the study: discover 2 clues here." */
    const rewardingStudy = blankLocation('study', {
      abilities: [afterEntering(discoverClues(2))],
    });
    const table = PlayTable.start(aliceAndBobInTheHall(rewardingStudy));

    table.moveTo(alice, study);

    expect(table.board.location(study).clues).toBe(2);
  });

  it('leaves the hall its clues when alice passes an investigation there after taking her clue', () => {
    const table = PlayTable.start(aliceAndBobInTheHall());
    table.play(takeOneClue(hall, alice));

    table.investigate(alice);

    expect(table.board.location(hall).clues).toBe(2);
  });

  it('lets alice take a clue in the study after taking hers in the hall', () => {
    const table = PlayTable.start(aliceAndBobInTheHall());
    table.play(takeOneClue(hall, alice));
    table.moveTo(alice, study);

    table.play(takeOneClue(study, alice));

    expect(table.board.location(study).clues).toBe(2);
  });

  it('lists discovering clues as forbidden in the hall on alice’s turn once she took one there', () => {
    const table = PlayTable.start(aliceAndBobInTheHall());

    table.play(takeOneClue(hall, alice));

    expect(table.board.location(hall).forbidden).toEqual(['discoverClues']);
  });

  it('lets alice take a clue in the hall again once the round has ended', () => {
    const table = PlayTable.start(aliceAndBobInTheHall());
    table.play(takeOneClue(hall, alice));
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    table.nextPhase();
    table.nextPhase();

    table.play(takeOneClue(hall, alice));

    expect(table.board.location(hall).clues).toBe(1);
  });
});

describe('an action that costs horror and discovers 2 clues, open while its taker can discover one', () => {
  const hall = instanceId('hall');
  /** "[action] Take 1 direct horror: Discover 2 clues at this location." */
  const hallCard = blankLocation('hall', {
    actions: [
      {
        condition: { kind: 'valueOf', value: cluesToDiscoverAt(self()), min: 1 },
        effects: [direct(takeHorror(1)), discoverClues(2, self())],
      },
    ],
  });
  /** Alice's turn in the hall, which holds `clues` clues. */
  const aliceInTheHallWith = (clues: number) =>
    newGame()
      .withLocation(hall, hallCard, { revealed: true, clues })
      .withInvestigator(alice, { locationId: hall })
      .withTurnOf(alice);

  it.each([
    { clues: 1, discovers: 1 },
    { clues: 3, discovers: 2 },
  ])('has alice take 1 horror and discover $discovers of $clues clues', ({ clues, discovers }) => {
    const table = PlayTable.start(aliceInTheHallWith(clues));

    table.useCardAction(alice, hall);

    expect(table.board.perInvestigator('horror')).toMatchObject({ alice: 1 });
    expect(table.board.perInvestigator('clues')).toMatchObject({ alice: discovers });
  });

  it.each([
    { why: 'the hall holds no clue', game: aliceInTheHallWith(0) },
    {
      why: 'a treachery in her threat area forbids her to discover clues',
      game: aliceInTheHallWith(3).withCard(
        instanceId('blindness'),
        blankTreachery('blindness', {
          restrictions: [{ cannot: ['discover'], what: 'clues', of: 'threatArea' }],
        }),
        threatAreaOf(alice),
      ),
    },
    {
      why: 'the act forbids discovering clues at every location',
      game: aliceInTheHallWith(3).withAct(
        instanceId('act'),
        blankAct('no_clues_act', {
          restrictions: [{ cannot: 'discoverClues', of: 'eachLocation', matching: {} }],
        }),
      ),
    },
  ])('is refused, with no horror taken, while $why', ({ game }) => {
    const table = PlayTable.start(game);

    expect(rejectionOf(() => table.useCardAction(alice, hall))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
    expect(table.board.perInvestigator('horror')).toMatchObject({ alice: 0 });
  });

  it('is refused once alice took the 1 clue the act lets her discover in the hall each round', () => {
    const table = PlayTable.start(
      aliceInTheHallWith(3).withAct(
        instanceId('act'),
        blankAct('one_clue_act', {
          restrictions: [
            { cannot: 'discoverClues', of: 'eachLocation', matching: {}, cluesEachRound: 1 },
          ],
        }),
      ),
    );
    table.play(takeOneClue(hall, alice));

    expect(rejectionOf(() => table.useCardAction(alice, hall))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
    expect(table.board.perInvestigator('horror')).toMatchObject({ alice: 0 });
  });
});

describe('an act that bans placing clues on locations without the Altered trait', () => {
  const altered = trait('Altered');
  const hall = instanceId('hall');
  const twistedPath = instanceId('twisted_path');
  const plainPath = instanceId('plain_path');
  /** An act like Where Doom Awaits' act 2: "Clues cannot be placed on non-[[Altered]] locations." */
  const ascendingAct = blankAct('ascending_act', {
    restrictions: [
      { cannot: 'placeClues', of: 'eachLocation', matching: { withoutTrait: altered } },
    ],
  });
  /**
   * `act` current (the ascending act unless named); the hall, where alice stands with 2 clues,
   * connects to the unrevealed Altered twisted path and the unrevealed plain path, each printing
   * 2 clues.
   */
  const aliceInTheHall = (act: CardStats = ascendingAct) =>
    newGame()
      .withAct(instanceId('act'), act)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(
        twistedPath,
        blankLocation('twisted_path', { traits: [altered], clues: fixed(2) }),
      )
      .withLocation(plainPath, blankLocation('plain_path', { clues: fixed(2) }))
      .withConnection(hall, twistedPath)
      .withConnection(hall, plainPath)
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 2 } });

  it.each([
    { path: 'the plain path', at: plainPath, clues: 0 },
    { path: 'the Altered twisted path', at: twistedPath, clues: 2 },
  ])('reveals $path with $clues clues as alice moves into it', ({ at, clues }) => {
    const table = PlayTable.start(aliceInTheHall());

    table.moveTo(alice, at);

    expect(table.board.location(at).clues).toBe(clues);
  });

  it.each([
    { path: 'the plain path', at: plainPath, clues: 0 },
    { path: 'the Altered twisted path', at: twistedPath, clues: 1 },
  ])('leaves $clues clues on $path when a card places 1 there', ({ at, clues }) => {
    const table = PlayTable.start(aliceInTheHall());
    table.play(revealLocation(at));
    table.play(removeTokens(at, 'clue', 'all'));

    table.play(placeTokens(at, 'clue', 1));

    expect(table.board.location(at).clues).toBe(clues);
  });

  it('puts none of the 2 clues alice holds on the hall as she is defeated there', () => {
    const table = PlayTable.start(aliceInTheHall());

    table.play({ type: 'DefeatInvestigator', investigatorId: alice });

    expect(table.board.location(hall).clues).toBe(0);
  });

  it('puts the 2 clues alice holds on the hall as she is defeated there with no act banning it', () => {
    const table = PlayTable.start(aliceInTheHall(blankAct('plain_act')));

    table.play({ type: 'DefeatInvestigator', investigatorId: alice });

    expect(table.board.location(hall).clues).toBe(2);
  });
});

describe('a location whose clues are discovered only by investigating (the Schoolhouse)', () => {
  const school = instanceId('school');
  /** "You cannot discover clues here except by investigating." */
  const schoolCard = (abilities: CardStats['abilities'] = []) =>
    blankLocation('school', {
      restrictions: [{ cannot: 'discoverClues', of: 'self', exceptByInvestigating: true }],
      abilities,
    });
  /** Alice in the hall next to the school, which holds 2 clues and has `abilities`. */
  const aliceNextToTheSchool = (abilities: CardStats['abilities'] = []) =>
    PlayTable.start(
      newGame()
        .withLocation(school, schoolCard(abilities), { revealed: true, clues: 2 })
        .withLocation(plain, blankLocation('plain_glade'), { revealed: true })
        .withConnection(plain, school)
        .withInvestigator(alice, { locationId: plain }),
    );

  it('leaves 1 of its 2 clues after alice passes an investigation there', () => {
    const table = aliceNextToTheSchool();
    table.moveTo(alice, school);

    table.investigate(alice);

    expect(table.board.location(school).clues).toBe(1);
  });

  it('leaves its 2 clues when entering it says alice discovers one', () => {
    const table = aliceNextToTheSchool([afterEntering(discoverClues(1))]);

    table.moveTo(alice, school);

    expect(table.board.location(school).clues).toBe(2);
  });

  it('refuses alice taking a clue there', () => {
    const table = aliceNextToTheSchool();
    table.moveTo(alice, school);

    expect(rejectionOf(() => table.play(takeOneClue(school, alice)))).toEqual({
      code: 'restricted',
      cannot: 'discoverClues',
      locationId: school,
    });
  });
});
