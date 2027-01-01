import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardCode,
  checkInvariants,
  fixed,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  replay,
  setAside,
  direct,
  eachInPlay,
  forEachCard,
  thatCard,
  trait,
  turnOver,
  swapFor,
  onlyCopy,
  setAsideCopy,
  whenAdvanced,
  PlayTable,
  takeHorror,
  type CardAction,
  type Command,
  type Rejection,
} from './index';
import { requireInvestigator } from './investigators';
import { rejectionFrom, runFrom, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const villager = instanceId('villager');

describe('FlipCard', () => {
  /** An enemy whose back is a story asset of its own, wounded, at the hall. */
  const frightenedVillager = blankEnemy('frightened_villager', {
    health: fixed(3),
    back: cardCode('calmed_villager'),
  });
  const table = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withCard(villager, frightenedVillager, atLocation(hall), { tokens: { damage: 1 } })
    .withCardData(blankAsset('calmed_villager'));

  it('turns an enemy into the story card on its back, where it was and with its damage', () => {
    const { context, state: initial } = table.start();

    const { state, events } = runFrom(context, initial, [{ type: 'FlipCard', cardId: villager }]);

    expect(state.cards[villager]).toMatchObject({
      code: cardCode('calmed_villager'),
      zone: atLocation(hall),
      tokens: { damage: 1 },
    });
    expect(checkInvariants(state)).toEqual([]);
    expect(replay(events, initial)).toEqual(state);
  });

  it('turns the story card back into the enemy on its front', () => {
    const { context, state } = table.start();

    const next = stateAfter(
      context,
      state,
      { type: 'FlipCard', cardId: villager },
      { type: 'FlipCard', cardId: villager },
    );

    expect(next.cards[villager]?.code).toBe(cardCode('frightened_villager'));
  });

  it('reveals an unrevealed location and places its clues, as a reveal does', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall', { clues: fixed(2) }))
      .start();

    const next = stateAfter(context, state, { type: 'FlipCard', cardId: hall });

    expect(next.cards[hall]).toMatchObject({ faceUp: true, tokens: { clue: 2 } });
  });

  it('turns a revealed day location to its night side, with its clues and no new ones', () => {
    const { context, state } = newGame()
      .withLocation(
        hall,
        blankLocation('day_hall', { clues: fixed(2), back: cardCode('night_hall') }),
        { revealed: true, clues: 1 },
      )
      .withCardData(blankLocation('night_hall', { clues: fixed(3) }))
      .start();

    const next = stateAfter(context, state, { type: 'FlipCard', cardId: hall });

    expect(next.cards[hall]).toMatchObject({
      code: cardCode('night_hall'),
      faceUp: true,
      tokens: { clue: 1 },
    });
  });

  it('refuses to turn a revealed location face down, as revealing it again would place its clues twice', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .start();

    const rejection = rejectionFrom(context, state, { type: 'FlipCard', cardId: hall });

    expect(rejection).toEqual({ code: 'noOtherSide', cardId: hall });
  });

  it.each([
    {
      name: 'a treachery, whose back is the encounter card back',
      card: blankTreachery('dark_omen'),
    },
    {
      name: 'an agenda, which turns over by advancing',
      card: blankAgenda('rising_dread', fixed(3)),
    },
  ])('refuses to turn over $name', ({ card }) => {
    const cardToTurn = instanceId('card_to_turn');
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withCard(cardToTurn, card, attachedTo(hall))
      .start();

    const rejection = rejectionFrom(context, state, { type: 'FlipCard', cardId: cardToTurn });

    expect(rejection).toEqual({ code: 'noOtherSide', cardId: cardToTurn });
  });
});

describe('a card effect that turns cards over', () => {
  /** "Flip each location to its Spectral side", on the back of The Hanged Man · XII. */
  const theHangedMan = blankAgenda('the_hanged_man', fixed(8), {
    abilities: [
      whenAdvanced(
        forEachCard(
          eachInPlay({ typeCode: 'location', withoutTrait: trait('Spectral') }),
          turnOver(thatCard()),
        ),
      ),
    ],
  });
  const brook = instanceId('brook');

  it('turns the hall to its Spectral side with its clue as the agenda advances, and leaves the Spectral brook as it is', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall', { back: cardCode('spectral_hall') }), {
        revealed: true,
        clues: 1,
      })
      .withLocation(
        brook,
        blankLocation('spectral_brook', { traits: [trait('Spectral')], back: cardCode('brook') }),
        { revealed: true },
      )
      .withCardData(blankLocation('spectral_hall', { traits: [trait('Spectral')] }))
      .withCardData(blankLocation('brook'))
      .withAgenda(instanceId('the_hanged_man'), theHangedMan)
      .withAgenda(instanceId('deaths_approach'), blankAgenda('deaths_approach', fixed(7)))
      .start();

    const next = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(next.cards[hall]).toMatchObject({
      code: cardCode('spectral_hall'),
      tokens: { clue: 1 },
    });
    expect(next.cards[brook]?.code).toBe(cardCode('spectral_brook'));
  });
});

describe('SwapCard', () => {
  const hallCard = blankLocation('hall', { clues: fixed(1) });
  const spectralHall = instanceId('spectral_hall');
  const fog = instanceId('fog');
  const parlor = instanceId('parlor');
  /**
   * The revealed hall with a clue, the fog attached, alice and an aloof villager (who doesn't engage
   * her) in it, and the parlor; the hall's Spectral version, with 2 clues printed, set aside.
   */
  const table = newGame()
    .withLocation(hall, hallCard, { revealed: true })
    .withLocation(parlor, blankLocation('parlor'))
    .withInvestigator(alice, { locationId: hall })
    .withCard(villager, blankEnemy('villager', { keywords: [{ name: 'aloof' }] }), atLocation(hall))
    .withCard(fog, blankTreachery('fog'), attachedTo(hall))
    .withCard(spectralHall, blankLocation('spectral_hall', { clues: fixed(2) }), setAside);

  it('puts the Spectral version where the hall was, unrevealed, with everything on it and in it', () => {
    const { context, state: initial } = table.start();

    const { state, events } = runFrom(context, initial, [
      { type: 'SwapCard', cardId: hall, versionId: spectralHall },
    ]);

    expect(state.cards[hall]).toMatchObject({
      code: cardCode('spectral_hall'),
      zone: { kind: 'location' },
      faceUp: false,
    });
    expect(state.cards[villager]?.zone).toEqual(atLocation(hall));
    expect(state.cards[fog]?.zone).toEqual(attachedTo(hall));
    expect(requireInvestigator(state, alice).locationId).toBe(hall);
    expect(checkInvariants(state)).toEqual([]);
    expect(replay(events, initial)).toEqual(state);
  });

  it.each<{ name: string; tokens: 'leave' | 'move'; clues: number | undefined }>([
    {
      name: 'leaves the hall’s clue with the hall, as each card keeps its tokens',
      tokens: 'leave',
      clues: undefined,
    },
    { name: 'gives the hall’s clue to the Spectral version with `move`', tokens: 'move', clues: 1 },
  ])('on a swap, $name', ({ tokens, clues }) => {
    const { context, state } = table.start();

    const next = stateAfter(context, state, {
      type: 'SwapCard',
      cardId: hall,
      versionId: spectralHall,
      tokens,
    });

    expect(next.cards[hall]?.tokens.clue).toBe(clues);
  });

  it('places the Spectral version’s own clues when it is revealed, beside those it was given', () => {
    const { context, state } = table.start();

    const next = stateAfter(
      context,
      state,
      { type: 'SwapCard', cardId: hall, versionId: spectralHall, tokens: 'move' },
      { type: 'RevealLocation', locationId: hall },
    );

    expect(next.cards[hall]?.tokens.clue).toBe(3);
  });

  it('sets the hall aside in place of its Spectral version, ready to swap back', () => {
    const { context, state } = table.start();

    const next = stateAfter(context, state, {
      type: 'SwapCard',
      cardId: hall,
      versionId: spectralHall,
    });

    expect(next.cards[spectralHall]).toMatchObject({ code: cardCode('hall'), zone: setAside });
  });

  it.each<{ name: string; command: Command; rejection: Rejection }>([
    {
      name: 'a location out of play',
      command: { type: 'SwapCard', cardId: spectralHall, versionId: hall },
      rejection: { code: 'notALocation', cardId: spectralHall },
    },
    {
      name: 'the villager, an enemy rather than a location',
      command: { type: 'SwapCard', cardId: villager, versionId: spectralHall },
      rejection: { code: 'notALocation', cardId: villager },
    },
    {
      name: 'the hall for the fog, a treachery rather than a location',
      command: { type: 'SwapCard', cardId: hall, versionId: fog },
      rejection: { code: 'notALocation', cardId: fog },
    },
    {
      name: 'the hall for the parlor, which is in play already',
      command: { type: 'SwapCard', cardId: hall, versionId: parlor },
      rejection: { code: 'cardAlreadyInPlay', cardId: parlor },
    },
  ])('refuses to swap $name', ({ command, rejection }) => {
    const { context, state } = table.start();

    expect(rejectionFrom(context, state, command)).toEqual(rejection);
  });
});

describe('a card effect that swaps a location', () => {
  /** "Find the set-aside Spectral version of the hall and swap them", on the back of an agenda. */
  const intoTheMist = blankAgenda('into_the_mist', fixed(8), {
    abilities: [
      whenAdvanced(
        swapFor(onlyCopy(cardCode('hall')), setAsideCopy(cardCode('spectral_hall')), 'move'),
      ),
    ],
  });
  const spectralHall = instanceId('spectral_hall');

  it('puts the set-aside Spectral hall where the hall was, with its clue, as the agenda advances', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true, clues: 1 })
      .withCard(spectralHall, blankLocation('spectral_hall'), setAside)
      .withAgenda(instanceId('into_the_mist'), intoTheMist)
      .withAgenda(instanceId('deaths_approach'), blankAgenda('deaths_approach', fixed(7)))
      .start();

    const next = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(next.cards[hall]).toMatchObject({
      code: cardCode('spectral_hall'),
      zone: { kind: 'location' },
      tokens: { clue: 1 },
    });
    expect(next.cards[spectralHall]?.code).toBe(cardCode('hall'));
  });
});

describe('a card that changes', () => {
  /** Once per game, the investigator who takes it takes 1 horror. */
  const scareOncePerGame: CardAction = { effects: [direct(takeHorror(1))], limit: { per: 'game' } };
  const spectralHall = instanceId('spectral_hall');
  /** Alice in the hall, whose action she may take once per game, in her turn; its Spectral version, with the same action, set aside. */
  const alicesTurnInTheHall = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall', { actions: [scareOncePerGame] }), {
          revealed: true,
        })
        .withCard(
          spectralHall,
          blankLocation('spectral_hall', { actions: [scareOncePerGame] }),
          setAside,
        )
        .withInvestigator(alice, { locationId: hall }),
    );
    table.nextPhase();
    table.startTurn(alice);
    return table;
  };

  it('offers the action of its new card afresh, though alice used the old card’s', () => {
    const table = alicesTurnInTheHall();
    table.useCardAction(alice, hall);

    table.play({ type: 'SwapCard', cardId: hall, versionId: spectralHall });
    table.play({ type: 'RevealLocation', locationId: hall });
    table.useCardAction(alice, hall);

    expect(table.board.investigator(alice).horror).toBe(2);
  });

  it('offers its action afresh once it has left play and come back, though alice used it before', () => {
    const attic = instanceId('attic');
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall', { actions: [scareOncePerGame] }), {
          revealed: true,
        })
        .withLocation(attic, blankLocation('attic'), { revealed: true })
        .withInvestigator(alice, { locationId: hall }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.useCardAction(alice, hall);

    table.play({ type: 'RemoveLocation', locationId: hall, moveTo: attic, to: setAside });
    table.play({ type: 'PutLocationIntoPlay', locationId: hall, mapId: mapId('main') });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: hall,
      ignoreConnections: true,
    });
    table.useCardAction(alice, hall);

    expect(table.board.investigator(alice).horror).toBe(2);
  });

  it('offers the action of the card on its back afresh, though alice used the front’s', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          hall,
          blankLocation('day_hall', { actions: [scareOncePerGame], back: cardCode('night_hall') }),
          { revealed: true },
        )
        .withCardData(blankLocation('night_hall', { actions: [scareOncePerGame] }))
        .withInvestigator(alice, { locationId: hall }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.useCardAction(alice, hall);

    table.play({ type: 'FlipCard', cardId: hall });
    table.useCardAction(alice, hall);

    expect(table.board.investigator(alice).horror).toBe(2);
  });
});

describe('the board view of a card’s sides', () => {
  const nightHall = instanceId('night_hall');
  const cellar = instanceId('cellar');
  /** The revealed hall and the unrevealed cellar; a hall version and a cellar set aside, and a villager whose back is its own card. */
  const table = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withLocation(cellar, blankLocation('cellar'))
    .withCard(nightHall, { ...blankLocation('night_hall'), name: 'hall' }, setAside)
    .withCard(instanceId('spare_cellar'), blankLocation('spare_cellar'), setAside)
    .withCard(villager, blankEnemy('villager', { back: cardCode('calm') }), atLocation(hall))
    .withCardData(blankAsset('calm'));

  it.each([
    { name: 'an enemy with a back of its own', card: villager, turnsOver: true },
    { name: 'a revealed location without a back of its own', card: hall, turnsOver: undefined },
  ])('says whether $name turns over', ({ card, turnsOver }) => {
    expect(PlayTable.start(table).board.cardFace(card).turnsOver).toBe(turnsOver);
  });

  it.each([
    { name: 'the hall, the set-aside card of its name', card: hall, versions: [nightHall] },
    { name: 'the cellar none, as no set-aside card shares its name', card: cellar, versions: [] },
    { name: 'the set-aside version none, as it is out of play', card: nightHall, versions: [] },
  ])('offers as versions of $name', ({ card, versions }) => {
    const found = PlayTable.start(table).board.versionsOf(card);

    expect(found.map(({ id }) => id)).toEqual(versions);
  });
});
