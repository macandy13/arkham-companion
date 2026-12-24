import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  atLocation,
  encounterDeck,
  encounterDeckName,
  encounterDiscard,
  execute,
  instanceId,
  investigatorId,
  move,
  namedEncounterDeck,
  namedEncounterDiscard,
  newGame,
  threatAreaOf,
  trait,
  direct,
  takeDamage,
  whenRevealed,
  discardEncounterTop,
  searchAndDraw,
  shuffleEncounterDeck,
  shuffleEncounterDiscard,
  discardEncounterCardsUntil,
  leadDrawsDiscardingUntil,
  shuffleSelfIntoEncounterDeck,
  whenAdvanced,
  blankAgenda,
  fixed,
  PlayTable,
  type Command,
  type InvestigatorId,
} from './index';
import { canDrawEncounter, encounterDraw } from './handle_encounter';
import { idsIn, stateAfter } from '../test/utils';

const spectral = trait('Spectral');
const spectralDeck = namedEncounterDeck(encounterDeckName('spectral'));
const spectralDiscard = namedEncounterDiscard(encounterDeckName('spectral'));

const hauntedHall = instanceId('haunted_hall');
const parlor = instanceId('parlor');
const alice = investigatorId('alice');
const bob = investigatorId('bob');

const plainTreachery = blankTreachery('plain_treachery');
const spectralTreachery = blankTreachery('spectral_treachery', { traits: [spectral] });
const spectralSurge = blankTreachery('spectral_surge', {
  traits: [spectral],
  keywords: [{ name: 'surge' }],
});
/** Deals alice more damage than she has health. */
const deadlySpectral = blankTreachery('deadly', {
  traits: [spectral],
  abilities: [whenRevealed(direct(takeDamage(20)))],
});
const wraith = blankEnemy('wraith', { traits: [spectral] });

/**
 * The Wages of Sin's two decks: alice in the Haunted Hall, a Spectral location, bob in the
 * Parlor, a plain one.
 */
const twoDecks = newGame()
  .withSecondEncounterDeck({ name: encounterDeckName('spectral'), trait: spectral })
  .withLocation(hauntedHall, blankLocation('haunted_hall', { traits: [spectral] }))
  .withLocation(parlor, blankLocation('parlor'))
  .withInvestigator(alice, { locationId: hauntedHall })
  .withInvestigator(bob, { locationId: parlor });

/** The draw of the mythos phase and of a surge. */
const drawBy = (investigatorId: InvestigatorId): Command => encounterDraw(investigatorId);

describe('a second encounter deck told apart by the Spectral trait', () => {
  it.each([
    { who: 'alice at the Spectral hall', drawer: alice, drawn: 'spectral_top' },
    { who: 'bob at the plain parlor', drawer: bob, drawn: 'standard_top' },
  ])('lets $who draw $drawn from the encounter deck', ({ drawer, drawn }) => {
    const { context, state } = twoDecks
      .withCard(instanceId('standard_top'), plainTreachery, encounterDeck)
      .withCard(instanceId('spectral_top'), spectralTreachery, spectralDeck)
      .start();

    const { events } = execute(context, state, drawBy(drawer));

    const drawnIds = events.flatMap((e) => (e.type === 'EncounterCardDrawn' ? [e.cardId] : []));
    expect(drawnIds).toEqual([drawn]);
  });

  it('discards a Spectral treachery bob drew to the spectral discard, not the standard one', () => {
    const { context, state } = twoDecks
      .withCard(instanceId('strayed_spectral'), spectralTreachery, encounterDeck)
      .withCard(instanceId('standard_below'), plainTreachery, encounterDeck)
      .withCard(instanceId('spectral_below'), spectralTreachery, spectralDeck)
      .start();

    const after = stateAfter(context, state, drawBy(bob));

    expect(idsIn(after, spectralDiscard)).toEqual(['strayed_spectral']);
    expect(idsIn(after, encounterDiscard)).toEqual([]);
  });

  it('discards a plain treachery alice drew at the Spectral hall to the standard discard', () => {
    const { context, state } = twoDecks
      .withCard(instanceId('strayed_plain'), plainTreachery, spectralDeck)
      .withCard(instanceId('spectral_below'), spectralTreachery, spectralDeck)
      .withCard(instanceId('standard_below'), plainTreachery, encounterDeck)
      .start();

    const after = stateAfter(context, state, drawBy(alice));

    expect(idsIn(after, encounterDiscard)).toEqual(['strayed_plain']);
    expect(idsIn(after, spectralDiscard)).toEqual([]);
  });

  it('shuffles only the spectral discard back once the spectral deck runs out', () => {
    const { context, state } = twoDecks
      .withCard(instanceId('last_spectral'), spectralTreachery, spectralDeck)
      .withCard(instanceId('old_spectral'), spectralTreachery, spectralDiscard)
      .withCard(instanceId('standard_top'), plainTreachery, encounterDeck)
      .withCard(instanceId('old_plain'), plainTreachery, encounterDiscard)
      .start();

    const after = stateAfter(context, state, drawBy(alice));

    expect([...idsIn(after, spectralDeck)].sort()).toEqual(['last_spectral', 'old_spectral']);
    expect(idsIn(after, encounterDiscard)).toEqual(['old_plain']);
    expect(idsIn(after, encounterDeck)).toEqual(['standard_top']);
  });

  it('lets bob at the plain parlor draw from the spectral deck when an effect names it', () => {
    const { context, state } = twoDecks
      .withCard(instanceId('standard_top'), plainTreachery, encounterDeck)
      .withCard(instanceId('spectral_top'), spectralTreachery, spectralDeck)
      .withCard(instanceId('spectral_below'), spectralTreachery, spectralDeck)
      .start();

    const { events } = execute(context, state, {
      type: 'DrawCard',
      investigatorId: bob,
      from: spectralDeck,
    });

    const drawnIds = events.flatMap((e) => (e.type === 'EncounterCardDrawn' ? [e.cardId] : []));
    expect(drawnIds).toEqual(['spectral_top']);
  });

  it('refills the empty spectral deck from its discard after bob draws from the standard deck', () => {
    const { context, state } = twoDecks
      .withCard(instanceId('standard_top'), plainTreachery, encounterDeck)
      .withCard(instanceId('standard_below'), plainTreachery, encounterDeck)
      .withCard(instanceId('old_spectral'), spectralTreachery, spectralDiscard)
      .start();

    const after = stateAfter(context, state, drawBy(bob));

    expect(idsIn(after, spectralDeck)).toEqual(['old_spectral']);
    expect(idsIn(after, encounterDiscard)).toEqual(['standard_top']);
  });

  it('discards the cards above a Spectral match to their own discard piles', () => {
    const { context, state } = twoDecks
      .withCard(instanceId('strayed_spectral'), spectralTreachery, encounterDeck)
      .withCard(instanceId('plain_above'), plainTreachery, encounterDeck)
      .withCard(instanceId('the_wraith'), wraith, encounterDeck)
      .withCard(instanceId('standard_below'), plainTreachery, encounterDeck)
      .withCard(instanceId('spectral_below'), spectralTreachery, spectralDeck)
      .start();

    const after = stateAfter(context, state, {
      type: 'DiscardEncounterCardsUntil',
      match: { typeCode: 'enemy' },
      count: 1,
    });

    expect(idsIn(after, spectralDiscard)).toEqual(['the_wraith', 'strayed_spectral']);
    expect(idsIn(after, encounterDiscard)).toEqual(['plain_above']);
  });

  it('draws the surge of a Spectral card from the spectral deck again', () => {
    const { context, state } = twoDecks
      .withCard(instanceId('surging_spectral'), spectralSurge, spectralDeck)
      .withCard(instanceId('after_surge'), spectralTreachery, spectralDeck)
      .withCard(instanceId('standard_top'), plainTreachery, encounterDeck)
      .start();

    const { state: after, events } = execute(context, state, drawBy(alice));

    const drawnIds = events.flatMap((e) => (e.type === 'EncounterCardDrawn' ? [e.cardId] : []));
    expect(drawnIds).toEqual(['surging_spectral', 'after_surge']);
    expect(idsIn(after, encounterDeck)).toEqual(['standard_top']);
  });

  it('draws two cards together from the spectral deck for alice', () => {
    const { context, state } = twoDecks
      .withCard(instanceId('first_spectral'), spectralTreachery, spectralDeck)
      .withCard(instanceId('second_spectral'), spectralTreachery, spectralDeck)
      .withCard(instanceId('standard_top'), plainTreachery, encounterDeck)
      .start();

    const after = stateAfter(context, state, {
      type: 'DrawEncounterCards',
      investigatorId: alice,
      count: 2,
    });

    expect(idsIn(after, spectralDeck)).toEqual([]);
    expect(idsIn(after, encounterDeck)).toEqual(['standard_top']);
  });

  it('puts a spectral card still waiting back on the spectral deck once the first one defeats alice', () => {
    const table = PlayTable.start(
      twoDecks
        .withCard(instanceId('deadly'), deadlySpectral, spectralDeck)
        .withCard(instanceId('waiting_spectral'), spectralTreachery, spectralDeck)
        .withCard(instanceId('spectral_below'), spectralTreachery, spectralDeck)
        .withCard(instanceId('standard_top'), plainTreachery, encounterDeck),
    );
    table.play({ type: 'DrawEncounterCards', investigatorId: alice, count: 2 });

    table.answerOnly('deadly');
    table.resolveRevelation(instanceId('deadly'));

    expect(idsIn(table.state, spectralDeck)).toEqual(['waiting_spectral', 'spectral_below']);
    expect(idsIn(table.state, encounterDeck)).toEqual(['standard_top']);
  });

  it('defeats a Spectral enemy into the spectral discard', () => {
    const { context, state } = twoDecks
      .withCard(instanceId('wraith'), wraith, atLocation(parlor))
      .start();

    const after = stateAfter(context, state, {
      type: 'DefeatEnemy',
      enemyId: instanceId('wraith'),
    });

    expect(idsIn(after, spectralDiscard)).toEqual(['wraith']);
  });

  it('defeats a blanked Spectral enemy into the spectral discard, by its printed trait', () => {
    const table = PlayTable.start(
      twoDecks.withCard(instanceId('wraith'), wraith, atLocation(parlor)),
    );
    table.play({ type: 'BlankCard', cardId: instanceId('wraith'), until: 'turn' });

    table.play({ type: 'DefeatEnemy', enemyId: instanceId('wraith') });

    expect(idsIn(table.state, spectralDiscard)).toEqual(['wraith']);
  });

  it.each([
    { card: 'spectral_mist', code: spectralTreachery, pile: spectralDiscard },
    { card: 'rotting_remains', code: plainTreachery, pile: encounterDiscard },
  ])('discards $card by hand onto the discard pile of its trait', ({ card, code, pile }) => {
    const table = PlayTable.start(twoDecks.withCard(instanceId(card), code, threatAreaOf(alice)));

    table.play(move(instanceId(card), encounterDiscard));

    expect(idsIn(table.state, pile)).toEqual([card]);
  });

  it.each([
    { who: 'alice, the spectral deck and discard empty', drawer: alice, canDraw: false },
    { who: 'bob, the standard deck holding a card', drawer: bob, canDraw: true },
  ])('lets $who draw in the mythos phase: $canDraw', ({ drawer, canDraw }) => {
    const { context, state } = twoDecks
      .withCard(instanceId('standard_top'), plainTreachery, encounterDeck)
      .start();

    expect(canDrawEncounter(context, state, drawer)).toBe(canDraw);
  });
});

describe('the second encounter deck on the board', () => {
  it('shows the spectral deck and its discard pile beside the standard ones', () => {
    const table = PlayTable.start(
      twoDecks
        .withCard(instanceId('standard_top'), plainTreachery, encounterDeck)
        .withCard(instanceId('spectral_top'), spectralTreachery, spectralDeck)
        .withCard(instanceId('old_spectral'), spectralTreachery, spectralDiscard),
    );

    expect(table.board.encounter.secondDeck).toMatchObject({
      name: 'spectral',
      deck: [{ id: 'spectral_top' }],
      discard: [{ id: 'old_spectral' }],
    });
    expect(table.board.encounter.deck).toMatchObject([{ id: 'standard_top' }]);
  });

  it('names the spectral discard pile as the place of a card in it', () => {
    const table = PlayTable.start(
      twoDecks.withCard(instanceId('old_spectral'), spectralTreachery, spectralDiscard),
    );

    expect(table.board.placeOf(instanceId('old_spectral'))).toEqual({
      kind: 'encounterDiscard',
      deck: 'spectral',
    });
  });

  it('shuffles only the spectral deck when the players shuffle it', () => {
    const table = PlayTable.start(
      twoDecks
        .withCard(instanceId('standard_top'), plainTreachery, encounterDeck)
        .withCard(instanceId('spectral_top'), spectralTreachery, spectralDeck)
        .withCard(instanceId('spectral_next'), spectralTreachery, spectralDeck),
    );
    const before = table.events.length;

    table.play(shuffleEncounterDeck(encounterDeckName('spectral')));

    expect(table.events.slice(before)).toMatchObject([
      { type: 'DeckShuffled', zone: spectralDeck },
    ]);
  });
});

describe("card effects on the drawer's encounter deck", () => {
  /** A treachery whose revelation discards the top card of "the encounter deck". */
  const discardsTop = blankTreachery('discards_top', {
    abilities: [whenRevealed(discardEncounterTop(1))],
  });
  const ghoul = blankEnemy('ghoul');

  it.each([
    { drawer: alice, at: 'the Spectral hall', own: spectralDeck, other: encounterDeck },
    { drawer: bob, at: 'the plain parlor', own: encounterDeck, other: spectralDeck },
  ])('discards the top card of the deck $drawer draws from at $at', ({ drawer, own, other }) => {
    const table = PlayTable.start(
      twoDecks
        .withCard(instanceId('discards_top'), discardsTop, own)
        .withCard(instanceId('own_next'), plainTreachery, own)
        .withCard(instanceId('own_below'), plainTreachery, own)
        .withCard(instanceId('other_top'), plainTreachery, other),
    );
    table.drawEncounterCard(drawer);

    table.resolveRevelation(instanceId('discards_top'));

    expect(idsIn(table.state, own)).toEqual(['own_below']);
    expect(idsIn(table.state, other)).toEqual(['other_top']);
  });

  it('has alice at the Spectral hall search the spectral deck, not the standard one', () => {
    const searches = blankTreachery('searches', {
      abilities: [whenRevealed(searchAndDraw({ typeCode: 'enemy' }))],
    });
    const table = PlayTable.start(
      twoDecks
        .withCard(instanceId('searches'), searches, spectralDeck)
        .withCard(instanceId('spectral_wraith'), wraith, spectralDeck)
        .withCard(instanceId('standard_ghoul'), ghoul, encounterDeck),
    );
    table.drawEncounterCard(alice);

    table.resolveRevelation(instanceId('searches'));

    expect(idsIn(table.state, spectralDeck)).toEqual([]);
    expect(idsIn(table.state, encounterDeck)).toEqual(['standard_ghoul']);
  });

  it('shuffles the spectral deck when alice at the Spectral hall reveals "shuffle the encounter deck"', () => {
    const shuffles = blankTreachery('shuffles', {
      abilities: [whenRevealed(shuffleEncounterDeck())],
    });
    const table = PlayTable.start(
      twoDecks
        .withCard(instanceId('shuffles'), shuffles, spectralDeck)
        .withCard(instanceId('spectral_next'), spectralTreachery, spectralDeck)
        .withCard(instanceId('standard_top'), plainTreachery, encounterDeck),
    );
    table.drawEncounterCard(alice);
    const before = table.events.length;

    table.resolveRevelation(instanceId('shuffles'));

    const shuffled = table.events.slice(before).filter((e) => e.type === 'DeckShuffled');
    expect(shuffled).toMatchObject([{ zone: spectralDeck }]);
  });

  it('shuffles the spectral discard into the spectral deck for alice at the Spectral hall', () => {
    const reshuffles = blankTreachery('reshuffles', {
      abilities: [whenRevealed(shuffleEncounterDiscard())],
    });
    const table = PlayTable.start(
      twoDecks
        .withCard(instanceId('reshuffles'), reshuffles, spectralDeck)
        .withCard(instanceId('spectral_next'), spectralTreachery, spectralDeck)
        .withCard(instanceId('old_spectral'), spectralTreachery, spectralDiscard)
        .withCard(instanceId('old_plain'), plainTreachery, encounterDiscard)
        .withCard(instanceId('standard_top'), plainTreachery, encounterDeck),
    );
    table.drawEncounterCard(alice);

    table.resolveRevelation(instanceId('reshuffles'));

    expect([...idsIn(table.state, spectralDeck)].sort()).toEqual(['old_spectral', 'spectral_next']);
    expect(idsIn(table.state, encounterDiscard)).toEqual(['reshuffles', 'old_plain']);
  });

  it('discards off the spectral deck until an enemy for alice at the Spectral hall', () => {
    const discardsUntil = blankTreachery('discards_until', {
      abilities: [whenRevealed(discardEncounterCardsUntil({ typeCode: 'enemy' }))],
    });
    const table = PlayTable.start(
      twoDecks
        .withCard(instanceId('discards_until'), discardsUntil, spectralDeck)
        .withCard(instanceId('spectral_mist'), spectralTreachery, spectralDeck)
        .withCard(instanceId('spectral_wraith'), wraith, spectralDeck)
        .withCard(instanceId('spectral_below'), spectralTreachery, spectralDeck)
        .withCard(instanceId('standard_ghoul'), ghoul, encounterDeck),
    );
    table.drawEncounterCard(alice);

    table.resolveRevelation(instanceId('discards_until'));

    expect(idsIn(table.state, spectralDiscard)).toEqual(['spectral_wraith', 'spectral_mist']);
    expect(idsIn(table.state, encounterDeck)).toEqual(['standard_ghoul']);
  });

  it.each([
    { revealer: bob, at: 'the plain parlor', lead: 'alice at the Spectral hall' },
    { revealer: alice, at: 'the Spectral hall', lead: 'alice herself' },
  ])(
    'has the lead, $lead, discard off the spectral deck until an enemy that $revealer at $at revealed',
    ({ revealer }) => {
      const callsTheLead = blankTreachery('calls_the_lead', {
        abilities: [whenRevealed(leadDrawsDiscardingUntil({ typeCode: 'enemy' }))],
      });
      const own = revealer === alice ? spectralDeck : encounterDeck;
      const table = PlayTable.start(
        twoDecks
          .withCard(instanceId('calls_the_lead'), callsTheLead, own)
          .withCard(instanceId('spectral_mist'), spectralTreachery, spectralDeck)
          .withCard(instanceId('spectral_wraith'), wraith, spectralDeck)
          .withCard(instanceId('spectral_below'), spectralTreachery, spectralDeck)
          .withCard(instanceId('standard_ghoul'), ghoul, encounterDeck)
          .withCard(instanceId('standard_below'), plainTreachery, encounterDeck),
      );
      table.drawEncounterCard(revealer);

      table.resolveRevelation(instanceId('calls_the_lead'));

      expect(idsIn(table.state, spectralDeck)).toEqual(['spectral_below']);
      expect(idsIn(table.state, spectralDiscard)).toEqual(['spectral_mist']);
      expect(idsIn(table.state, encounterDeck)).toContain('standard_ghoul');
    },
  );

  it('shuffles a plain card alice at the Spectral hall reveals back into the spectral deck', () => {
    const goesBack = blankTreachery('goes_back', {
      abilities: [whenRevealed(...shuffleSelfIntoEncounterDeck())],
    });
    const table = PlayTable.start(
      twoDecks
        .withCard(instanceId('goes_back'), goesBack, spectralDeck)
        .withCard(instanceId('spectral_next'), spectralTreachery, spectralDeck)
        .withCard(instanceId('standard_top'), plainTreachery, encounterDeck),
    );
    table.drawEncounterCard(alice);

    table.resolveRevelation(instanceId('goes_back'));

    expect([...idsIn(table.state, spectralDeck)].sort()).toEqual(['goes_back', 'spectral_next']);
    expect(idsIn(table.state, encounterDeck)).toEqual(['standard_top']);
  });

  it("keeps an agenda's discard on the standard deck while alice stands at the Spectral hall", () => {
    const table = PlayTable.start(
      twoDecks
        .withAgenda(
          instanceId('discarding_agenda'),
          blankAgenda('discarding_agenda', fixed(9), {
            abilities: [whenAdvanced(discardEncounterTop(1))],
          }),
        )
        .withAgenda(
          instanceId('last_agenda'),
          blankAgenda('last_agenda', fixed(9), { stage: { number: 2 } }),
        )
        .withCard(instanceId('standard_top'), plainTreachery, encounterDeck)
        .withCard(instanceId('standard_below'), plainTreachery, encounterDeck)
        .withCard(instanceId('spectral_top'), spectralTreachery, spectralDeck),
    );

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(idsIn(table.state, encounterDeck)).toEqual(['standard_below']);
    expect(idsIn(table.state, spectralDeck)).toEqual(['spectral_top']);
  });
});
