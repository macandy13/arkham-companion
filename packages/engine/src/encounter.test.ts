import { describe, expect, it } from 'vitest';
import {
  addReminder,
  direct,
  gainSurge,
  atLocation,
  attachedTo,
  attachToLocation,
  attachToTheCurrentAgendaOrAct,
  blankAgenda,
  blankAct,
  beneath,
  cardCode,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  boardView,
  changeDrawer,
  checkInvariants,
  CommandRejected,
  drawCard,
  yourLocation,
  encounterDeck,
  fixed,
  encounterDiscard,
  victoryDisplay,
  engagedWith,
  execute,
  explorationDeck,
  explore,
  instanceId,
  investigatorId,
  mapId,
  move,
  neighbours,
  newGame,
  outOfGame,
  placeTokens,
  putIntoPlayAsDrawn,
  putIntoPlayConnectedToYourLocation,
  putIntoThreatArea,
  replay,
  scenarioDeck,
  scenarioDeckName,
  self,
  setAside,
  skillTest,
  takeDamage,
  woundsByHand,
  threatAreaOf,
  trait,
  whenRevealed,
  searchAndDraw,
  you,
  type CardStats,
  type Command,
  type Event,
  gainResources,
} from './index';
import {
  answer,
  cancelRevelation,
  rejectionFrom,
  resolveRevelation,
  runFrom,
  stateAfter,
  idsIn,
} from '../test/utils';

const hall = instanceId('hall');
const alice = investigatorId('alice');
const hallCard = blankLocation('hall');

/**
 * The encounter cards of these tests. A name says what the card is; every
 * card has no other property than the one in its name (a plain treachery has
 * no keyword and does not stay in play).
 */
const foeCard = blankEnemy('foe');
const plainTreachery = blankTreachery('plain_treachery');
const surgeTreachery = blankTreachery('surge_treachery', { keywords: [{ name: 'surge' }] });
const surgeFoe = blankEnemy('surge_foe', { keywords: [{ name: 'surge' }] });
const perilTreachery = blankTreachery('peril_treachery', { keywords: [{ name: 'peril' }] });
const lingeringTreachery = blankTreachery('lingering_treachery', {
  abilities: [whenRevealed(putIntoThreatArea())],
});
const onePerLocationAttachment = blankTreachery('one_per_location_attachment', {
  limit: 'onePerLocation',
  abilities: [whenRevealed(attachToLocation())],
});
const relicCard = blankAsset('relic');

/** The hall, with alice standing in it. */
const aliceInHall = newGame()
  .withLocation(hall, hallCard)
  .withInvestigator(alice, { locationId: hall });

/** The hall, with alice at no location. */
const aliceNowhere = newGame().withLocation(hall, hallCard).withInvestigator(alice);

const draw: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

describe('DrawCard', () => {
  it('reveals the top card and discards a plain treachery on top of the discard', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('top_card'), plainTreachery, encounterDeck)
      .withCard(instanceId('second_card'), foeCard, encounterDeck)
      .withCard(instanceId('old_discard'), relicCard, encounterDiscard)
      .start();

    const { state: after, events } = execute(context, state, draw);

    expect(events.map((e) => e.type)).toEqual([
      'EncounterCardDrawn',
      'CardMoved',
      'CardFlipped',
      'CardMoved',
    ]);
    expect(after.cards[instanceId('top_card')]).toMatchObject({
      faceUp: true,
      zone: encounterDiscard,
    });
    expect(idsIn(after, encounterDiscard)).toEqual(['top_card', 'old_discard']);
    expect(idsIn(after, encounterDeck)).toEqual(['second_card']);
  });

  it.each([
    { what: 'vengeance 1', printed: { vengeance: 1 } },
    { what: 'victory 1', printed: { victory: 1 } },
  ])(
    'puts a drawn treachery with $what into the victory display once it is revealed',
    ({ printed }) => {
      const { context, state } = aliceInHall
        .withCard(
          instanceId('serpent_curse'),
          blankTreachery('serpent_curse', printed),
          encounterDeck,
        )
        .start();

      const after = stateAfter(context, state, draw);

      expect(after.cards[instanceId('serpent_curse')]?.zone).toEqual({ kind: 'victoryDisplay' });
    },
  );

  it('spawns an enemy at the drawing investigator`s location and engages them', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('drawn_foe'), foeCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, draw);

    expect(after.cards[instanceId('drawn_foe')]?.zone).toEqual(engagedWith(alice));
  });

  it('puts a treachery that stays in play into the threat area', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('lingering_card'), lingeringTreachery, encounterDeck)
      .start();

    const after = stateAfter(context, state, draw, resolveRevelation('lingering_card'));

    expect(after.cards[instanceId('lingering_card')]?.zone).toEqual(threatAreaOf(alice));
  });

  describe('a treachery that attaches to the location, limit 1 per location', () => {
    it('attaches to the drawing investigator`s location', () => {
      const { context, state } = aliceInHall
        .withCard(instanceId('fog_card'), onePerLocationAttachment, encounterDeck)
        .start();

      const after = stateAfter(context, state, draw, resolveRevelation('fog_card'));

      expect(idsIn(after, attachedTo(hall))).toEqual(['fog_card']);
    });

    it('is discarded while another copy is attached there', () => {
      const { context, state } = aliceInHall
        .withCard(instanceId('first_fog'), onePerLocationAttachment, encounterDeck)
        .withCard(instanceId('second_fog'), onePerLocationAttachment, encounterDeck)
        // Keeps the deck from running out, which would shuffle the discard back.
        .withCard(instanceId('bottom_card'), plainTreachery, encounterDeck)
        .start();

      const after = stateAfter(
        context,
        state,
        draw,
        resolveRevelation('first_fog'),
        draw,
        resolveRevelation('second_fog'),
      );

      expect(idsIn(after, attachedTo(hall))).toEqual(['first_fog']);
      expect(idsIn(after, encounterDiscard)).toEqual(['second_fog']);
    });

    it('is discarded when the drawer is at no location', () => {
      const { context, state } = aliceNowhere
        .withCard(instanceId('fog_card'), onePerLocationAttachment, encounterDeck)
        // Keeps the deck from running out, which would shuffle the discard back.
        .withCard(instanceId('bottom_card'), plainTreachery, encounterDeck)
        .start();

      const after = stateAfter(context, state, draw, resolveRevelation('fog_card'));

      expect(idsIn(after, encounterDiscard)).toEqual(['fog_card']);
    });
  });

  describe('a treachery that attaches to the current agenda or act, limit 1 per agenda/act', () => {
    /** "You must attach it to either the current agenda or the current act. Limit 1 per agenda/act." */
    const onePerActOrAgenda = blankTreachery('one_per_act_or_agenda', {
      limit: 'onePerActOrAgenda',
      abilities: [whenRevealed(attachToTheCurrentAgendaOrAct())],
    });
    const agenda = instanceId('agenda');
    const act = instanceId('act');
    /** Alice in the hall, the agenda and the act current, the drawn copy above a plain treachery. */
    const aliceWithAgendaAndAct = aliceInHall
      .withAgenda(agenda, blankAgenda('agenda', fixed(9)))
      .withAct(act, blankAct('act'))
      .withCard(instanceId('drawn_copy'), onePerActOrAgenda, encounterDeck)
      // Keeps the deck from running out, which would shuffle the discard back.
      .withCard(instanceId('bottom_card'), plainTreachery, encounterDeck);

    it('asks alice to pick the agenda or the act, not the hall', () => {
      const { context, state } = aliceWithAgendaAndAct.start();

      const after = stateAfter(context, state, draw, resolveRevelation('drawn_copy'));

      expect(after.pending[0]?.options.map((option) => option.id)).toEqual(['agenda', 'act']);
    });

    it('attaches to the act without asking while the agenda holds a copy', () => {
      const { context, state } = aliceWithAgendaAndAct
        .withCard(instanceId('copy_on_agenda'), onePerActOrAgenda, attachedTo(agenda))
        .start();

      const after = stateAfter(context, state, draw, resolveRevelation('drawn_copy'));

      expect(idsIn(after, attachedTo(act))).toEqual(['drawn_copy']);
    });

    it('is discarded while the agenda and the act each hold a copy', () => {
      const { context, state } = aliceWithAgendaAndAct
        .withCard(instanceId('copy_on_agenda'), onePerActOrAgenda, attachedTo(agenda))
        .withCard(instanceId('copy_on_act'), onePerActOrAgenda, attachedTo(act))
        .start();

      const after = stateAfter(context, state, draw, resolveRevelation('drawn_copy'));

      expect(idsIn(after, encounterDiscard)).toEqual(['drawn_copy']);
    });
  });

  describe('a treachery in the threat area, limit 1 per investigator', () => {
    /** "Revelation – Put it into play in your threat area. Limit 1 per investigator." */
    const onePerInvestigatorTreachery = blankTreachery('one_per_investigator_treachery', {
      limit: 'onePerInvestigator',
      abilities: [whenRevealed(putIntoThreatArea())],
    });

    it('is discarded while the drawer already has a copy in their threat area', () => {
      const { context, state } = aliceInHall
        .withCard(instanceId('first_copy'), onePerInvestigatorTreachery, threatAreaOf(alice))
        .withCard(instanceId('second_copy'), onePerInvestigatorTreachery, encounterDeck)
        // Keeps the deck from running out, which would shuffle the discard back.
        .withCard(instanceId('bottom_card'), plainTreachery, encounterDeck)
        .start();

      const after = stateAfter(context, state, draw, resolveRevelation('second_copy'));

      expect(idsIn(after, threatAreaOf(alice))).toEqual(['first_copy']);
      expect(idsIn(after, encounterDiscard)).toEqual(['second_copy']);
    });

    it('comes into play beside a card of another title', () => {
      const { context, state } = aliceInHall
        .withCard(instanceId('lingering_card'), lingeringTreachery, threatAreaOf(alice))
        .withCard(instanceId('limited_card'), onePerInvestigatorTreachery, encounterDeck)
        .start();

      const after = stateAfter(context, state, draw, resolveRevelation('limited_card'));

      expect(idsIn(after, threatAreaOf(alice))).toEqual(['lingering_card', 'limited_card']);
    });
  });

  it('discards a card that is neither enemy nor treachery', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('drawn_relic'), relicCard, encounterDeck)
      .withCard(instanceId('second_card'), plainTreachery, encounterDeck)
      .start();

    const after = stateAfter(context, state, draw);

    expect(after.cards[instanceId('drawn_relic')]?.zone).toEqual(encounterDiscard);
  });

  it('records peril on the draw', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('peril_card'), perilTreachery, encounterDeck)
      .start();

    const { events } = execute(context, state, draw);

    expect(events[0]).toMatchObject({
      type: 'EncounterCardDrawn',
      cardId: 'peril_card',
      peril: true,
      surge: false,
    });
  });

  it('draws again after a surge card', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('surge_card'), surgeTreachery, encounterDeck)
      .withCard(instanceId('after_surge'), plainTreachery, encounterDeck)
      .withCard(instanceId('untouched_foe'), foeCard, encounterDeck)
      .start();

    const { state: after, events } = execute(context, state, draw);

    const drawn = events.filter((e) => e.type === 'EncounterCardDrawn');
    expect(drawn.map((e) => e.cardId)).toEqual(['surge_card', 'after_surge']);
    expect(idsIn(after, encounterDeck)).toEqual(['untouched_foe']);
  });

  it('stops drawing when every encounter card has surge', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('first_surge'), surgeTreachery, encounterDeck)
      .withCard(instanceId('second_surge'), surgeTreachery, encounterDeck)
      .start();

    const { events } = execute(context, state, draw);

    expect(events.filter((e) => e.type === 'EncounterCardDrawn')).toHaveLength(2);
  });

  it('stops a surge when no card is left to draw', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('last_card'), surgeFoe, encounterDeck)
      .start();

    const { events } = execute(context, state, draw);

    expect(events.filter((e) => e.type === 'EncounterCardDrawn')).toHaveLength(1);
  });

  it('reshuffles the discard as soon as the last card has left the deck', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('last_deck_card'), plainTreachery, encounterDeck)
      .withCard(instanceId('discarded_foe'), foeCard, encounterDiscard)
      .start();

    const { state: after, events } = execute(context, state, draw);

    expect(events.map((e) => e.type)).toEqual([
      'EncounterCardDrawn',
      'CardMoved',
      'CardFlipped',
      'CardMoved',
      'CardMoved',
      'CardMoved',
      'DeckShuffled',
    ]);
    expect([...idsIn(after, encounterDeck)].sort()).toEqual(['discarded_foe', 'last_deck_card']);
    expect(idsIn(after, encounterDiscard)).toEqual([]);
  });

  it('reshuffles the discard when the last card of the deck is an enemy that stays in play', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('last_deck_foe'), foeCard, encounterDeck)
      .withCard(instanceId('discarded_treachery'), plainTreachery, encounterDiscard)
      .start();

    const after = stateAfter(context, state, draw);

    expect(idsIn(after, encounterDeck)).toEqual(['discarded_treachery']);
    expect(idsIn(after, encounterDiscard)).toEqual([]);
  });

  it('does not shuffle when the deck runs out with an empty discard', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('last_deck_foe'), foeCard, encounterDeck)
      .start();

    const { events } = execute(context, state, draw);

    expect(events.filter((e) => e.type === 'DeckShuffled')).toEqual([]);
  });

  it('reshuffles the discard into a deck that was already empty before drawing', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('discard_one'), plainTreachery, encounterDiscard)
      .withCard(instanceId('discard_two'), plainTreachery, encounterDiscard)
      .withCard(instanceId('discard_three'), plainTreachery, encounterDiscard)
      .start();

    const { state: after, events } = execute(context, state, draw);

    expect(events.filter((e) => e.type === 'DeckShuffled')).toHaveLength(1);
    expect(idsIn(after, encounterDeck)).toHaveLength(2);
    expect(idsIn(after, encounterDiscard)).toHaveLength(1);
  });

  describe('reshuffling with a seed', () => {
    const table = aliceInHall
      .withCard(instanceId('plain_a'), plainTreachery, encounterDiscard)
      .withCard(instanceId('foe_a'), foeCard, encounterDiscard)
      .withCard(instanceId('relic_a'), relicCard, encounterDiscard)
      .withCard(instanceId('peril_a'), perilTreachery, encounterDiscard)
      .withCard(instanceId('lingering_a'), lingeringTreachery, encounterDiscard)
      .withCard(instanceId('plain_b'), plainTreachery, encounterDiscard)
      .withCard(instanceId('foe_b'), foeCard, encounterDiscard)
      .withCard(instanceId('relic_b'), relicCard, encounterDiscard);

    it('reshuffles the same way for the same seed and differently across seeds', () => {
      const seeded = (seed: number) => {
        const { context, state } = table.withSeed(seed).start();
        return idsIn(stateAfter(context, state, draw), encounterDeck);
      };

      expect(seeded(7)).toEqual(seeded(7));
      expect(seeded(8)).not.toEqual(seeded(7));
    });
  });

  it('reshuffles a surge card that was just discarded before the surge draw', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('surge_card'), surgeTreachery, encounterDeck)
      .withCard(instanceId('discarded_treachery'), plainTreachery, encounterDiscard)
      .start();

    const { state: after, events } = execute(context, state, draw);

    const types = events.map((e) => e.type);
    const shuffled = events.find((e) => e.type === 'DeckShuffled');
    expect(types.indexOf('DeckShuffled')).toBeLessThan(types.lastIndexOf('EncounterCardDrawn'));
    expect(shuffled?.type === 'DeckShuffled' && [...shuffled.order].sort()).toEqual([
      'discarded_treachery',
      'surge_card',
    ]);
    expect(events.filter((e) => e.type === 'EncounterCardDrawn')).toHaveLength(2);
    expect(checkInvariants(after)).toEqual([]);
  });

  it('rejects a draw when the deck and the discard are empty', () => {
    const { context, state } = aliceInHall.start();

    expect(rejectionFrom(context, state, draw)).toEqual({ code: 'encounterDeckEmpty' });
  });

  it('rejects an enemy draw for an investigator without a location', () => {
    const { context, state } = aliceNowhere
      .withCard(instanceId('drawn_foe'), foeCard, encounterDeck)
      .start();

    expect(rejectionFrom(context, state, draw)).toEqual({
      code: 'investigatorHasNoLocation',
      investigatorId: alice,
    });
  });

  it('rejects a draw for an unknown investigator', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('top_card'), plainTreachery, encounterDeck)
      .start();
    const command: Command = {
      type: 'DrawCard',
      investigatorId: investigatorId('nobody'),
      from: encounterDeck,
    };

    expect(rejectionFrom(context, state, command).code).toBe('unknownInvestigator');
  });
});

describe('DrawCard with a match', () => {
  const ghoulFoe = blankEnemy('ghoul_foe', { name: 'Ghoul Minion', traits: [trait('Ghoul')] });
  const otherFoe = blankEnemy('other_foe', { name: 'Other Foe', traits: [trait('Monster')] });
  const ghoulTreachery = blankTreachery('ghoul_treachery', { traits: [trait('Ghoul')] });
  const surgeGhoulFoe = blankEnemy('surge_ghoul_foe', {
    traits: [trait('Ghoul')],
    keywords: [{ name: 'surge' }],
  });
  const ghoulEnemy = { trait: trait('Ghoul'), typeCode: 'enemy' } as const;
  const drawGhoulEnemy: Command = {
    type: 'DrawCard',
    investigatorId: alice,
    from: encounterDeck,
    pick: { match: ghoulEnemy },
  };

  it('takes the first matching card of the deck and leaves the cards above it', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('top_card'), plainTreachery, encounterDeck)
      .withCard(instanceId('first_ghoul'), ghoulFoe, encounterDeck)
      .withCard(instanceId('second_ghoul'), ghoulFoe, encounterDeck)
      .start();

    const after = stateAfter(context, state, drawGhoulEnemy);

    expect(after.cards[instanceId('first_ghoul')]).toMatchObject({
      faceUp: true,
      zone: engagedWith(alice),
    });
    expect(idsIn(after, encounterDeck)).toEqual(['top_card', 'second_ghoul']);
  });

  it('discards the cards above the match first when asked to', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('skipped_treachery'), plainTreachery, encounterDeck)
      .withCard(instanceId('skipped_foe'), otherFoe, encounterDeck)
      .withCard(instanceId('drawn_ghoul'), ghoulFoe, encounterDeck)
      .withCard(instanceId('below_ghoul'), plainTreachery, encounterDeck)
      .withCard(instanceId('old_discard'), plainTreachery, encounterDiscard)
      .start();

    const after = stateAfter(context, state, {
      ...drawGhoulEnemy,
      pick: { match: ghoulEnemy, discardSkipped: true },
    });

    expect(idsIn(after, encounterDiscard)).toEqual([
      'skipped_foe',
      'skipped_treachery',
      'old_discard',
    ]);
    expect(idsIn(after, encounterDeck)).toEqual(['below_ghoul']);
    expect(after.cards[instanceId('drawn_ghoul')]?.zone).toEqual(engagedWith(alice));
  });

  it('takes the topmost matching card from the discard when drawing from the discard', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('ghoul_in_deck'), ghoulFoe, encounterDeck)
      .withCard(instanceId('deck_filler'), plainTreachery, encounterDeck)
      .withCard(instanceId('discarded_treachery'), plainTreachery, encounterDiscard)
      .withCard(instanceId('upper_discarded_ghoul'), ghoulFoe, encounterDiscard)
      .withCard(instanceId('lower_discarded_ghoul'), ghoulFoe, encounterDiscard)
      .start();

    const after = stateAfter(context, state, { ...drawGhoulEnemy, from: encounterDiscard });

    expect(after.cards[instanceId('upper_discarded_ghoul')]?.zone).toEqual(engagedWith(alice));
    expect(idsIn(after, encounterDiscard)).toEqual([
      'discarded_treachery',
      'lower_discarded_ghoul',
    ]);
    expect(idsIn(after, encounterDeck)).toEqual(['ghoul_in_deck', 'deck_filler']);
  });

  it('searches the deck before the discard when drawing from either', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('ghoul_in_deck'), ghoulFoe, encounterDeck)
      .withCard(instanceId('deck_filler'), plainTreachery, encounterDeck)
      .withCard(instanceId('ghoul_in_discard'), ghoulFoe, encounterDiscard)
      .start();

    const after = stateAfter(context, state, {
      ...drawGhoulEnemy,
      from: [encounterDeck, encounterDiscard],
    });

    expect(after.cards[instanceId('ghoul_in_deck')]?.zone).toEqual(engagedWith(alice));
    expect(after.cards[instanceId('ghoul_in_discard')]?.zone).toEqual(encounterDiscard);
  });

  it('finds a card that is only in the discard when drawing from either', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('deck_filler'), plainTreachery, encounterDeck)
      .withCard(instanceId('second_filler'), plainTreachery, encounterDeck)
      .withCard(instanceId('ghoul_in_discard'), ghoulFoe, encounterDiscard)
      .start();

    const after = stateAfter(context, state, {
      ...drawGhoulEnemy,
      from: [encounterDeck, encounterDiscard],
    });

    expect(after.cards[instanceId('ghoul_in_discard')]?.zone).toEqual(engagedWith(alice));
  });

  it('matches by name', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('ghoul_minion'), ghoulFoe, encounterDeck)
      .withCard(instanceId('other_foe_card'), otherFoe, encounterDeck)
      .start();

    const after = stateAfter(context, state, {
      type: 'DrawCard',
      investigatorId: alice,
      from: encounterDeck,
      pick: { match: { name: 'Other Foe' } },
    });

    expect(after.cards[instanceId('other_foe_card')]?.zone).toEqual(engagedWith(alice));
    expect(idsIn(after, encounterDeck)).toEqual(['ghoul_minion']);
  });

  it('draws nothing when no card matches every given field', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('ghoul_treachery_card'), ghoulTreachery, encounterDeck)
      .start();

    const { events } = execute(context, state, drawGhoulEnemy);

    expect(events).toEqual([]);
  });

  it('does not look in the discard unless told to', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('ghoul_in_discard'), ghoulFoe, encounterDiscard)
      .start();

    const after = stateAfter(context, state, drawGhoulEnemy);

    expect(idsIn(after, encounterDiscard)).toEqual(['ghoul_in_discard']);
  });

  it('discards nothing when no card matches, even when asked to discard the cards above', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('top_card'), plainTreachery, encounterDeck)
      .start();

    const after = stateAfter(context, state, {
      ...drawGhoulEnemy,
      pick: { match: ghoulEnemy, discardSkipped: true },
    });

    expect(idsIn(after, encounterDeck)).toEqual(['top_card']);
  });

  it('discards the whole deck and shuffles the discard back in when the only match is in the discard', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('deck_treachery'), plainTreachery, encounterDeck)
      .withCard(instanceId('ghoul_in_discard'), ghoulFoe, encounterDiscard)
      .start();

    const { state: after, events } = execute(context, state, {
      ...drawGhoulEnemy,
      pick: { match: ghoulEnemy, discardSkipped: true },
    });

    expect(events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: encounterDeck }),
    );
    expect(after.cards[instanceId('ghoul_in_discard')]?.zone).toEqual(engagedWith(alice));
    expect([...idsIn(after, encounterDeck), ...idsIn(after, encounterDiscard)]).toEqual([
      'deck_treachery',
    ]);
  });

  it('draws again from the top after a matched card with surge', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('top_card'), plainTreachery, encounterDeck)
      .withCard(instanceId('surging_ghoul'), surgeGhoulFoe, encounterDeck)
      .withCard(instanceId('old_discard'), plainTreachery, encounterDiscard)
      .start();

    const { state: after, events } = execute(context, state, drawGhoulEnemy);

    const drawn = events.filter((e) => e.type === 'EncounterCardDrawn');
    expect(drawn.map((e) => e.cardId)).toEqual(['surging_ghoul', 'top_card']);
    expect(after.cards[instanceId('surging_ghoul')]?.zone).toEqual(engagedWith(alice));
  });

  it('reshuffles the discard when the matched card was the last one in the deck', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('last_deck_ghoul'), ghoulFoe, encounterDeck)
      .withCard(instanceId('discarded_treachery'), plainTreachery, encounterDiscard)
      .start();

    const after = stateAfter(context, state, drawGhoulEnemy);

    expect(idsIn(after, encounterDeck)).toEqual(['discarded_treachery']);
    expect(idsIn(after, encounterDiscard)).toEqual([]);
  });
});

describe('DrawCard of one named card', () => {
  const drawFoundFoe: Command = {
    type: 'DrawCard',
    investigatorId: alice,
    from: [encounterDeck, encounterDiscard],
    pick: { card: instanceId('found_foe') },
  };

  it('draws that card out of the discard pile, not the top of the deck', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('top_card'), plainTreachery, encounterDeck)
      .withCard(instanceId('found_foe'), foeCard, encounterDiscard)
      .start();

    const after = stateAfter(context, state, drawFoundFoe);

    expect(after.cards[instanceId('found_foe')]?.zone).toEqual(engagedWith(alice));
    expect(idsIn(after, encounterDeck)).toEqual(['top_card']);
  });

  it('draws nothing once the card has left the encounter deck and discard pile', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('top_card'), plainTreachery, encounterDeck)
      .withCard(instanceId('found_foe'), foeCard, { kind: 'victoryDisplay' })
      .start();

    const after = stateAfter(context, state, drawFoundFoe);

    expect(after.cards[instanceId('found_foe')]?.zone).toEqual({ kind: 'victoryDisplay' });
    expect(idsIn(after, encounterDeck)).toEqual(['top_card']);
  });
});

describe('DrawCard', () => {
  const cultistDeck = scenarioDeck(scenarioDeckName('cultist'));
  const drawCultist: Command = { type: 'DrawCard', investigatorId: alice, from: cultistDeck };

  it('spawns the top card of the Cultist deck engaged with the drawer and leaves the rest', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('top_cultist'), foeCard, cultistDeck)
      .withCard(instanceId('second_cultist'), foeCard, cultistDeck)
      .start();

    const after = stateAfter(context, state, drawCultist);

    expect(after.cards[instanceId('top_cultist')]?.zone).toEqual(engagedWith(alice));
    expect(idsIn(after, cultistDeck)).toEqual(['second_cultist']);
  });

  it('discards a treachery drawn from the Cultist deck, as an encounter draw does', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('top_card'), plainTreachery, encounterDeck)
      .withCard(instanceId('cultist_trap'), plainTreachery, cultistDeck)
      .start();

    const after = stateAfter(context, state, drawCultist);

    expect(idsIn(after, encounterDiscard)).toEqual(['cultist_trap']);
  });

  it('draws the top encounter card for a surging card from the Cultist deck', () => {
    const surgingCultist = blankTreachery('surging_cultist', { keywords: [{ name: 'surge' }] });
    const { context, state } = aliceInHall
      .withCard(instanceId('encounter_foe'), foeCard, encounterDeck)
      .withCard(instanceId('surging_cultist'), surgingCultist, cultistDeck)
      .start();

    const after = stateAfter(context, state, drawCultist);

    expect(after.cards[instanceId('encounter_foe')]?.zone).toEqual(engagedWith(alice));
  });

  it('draws from the encounter deck as a plain encounter draw, refilled from the discard', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('discarded_foe'), foeCard, encounterDiscard)
      .start();

    const after = stateAfter(context, state, {
      type: 'DrawCard',
      investigatorId: alice,
      from: encounterDeck,
    });

    expect(after.cards[instanceId('discarded_foe')]?.zone).toEqual(engagedWith(alice));
  });

  it('draws the first match from the Cultist deck, leaving the cards above it', () => {
    const otherCultist = blankEnemy('other_cultist');
    const { context, state } = aliceInHall
      .withCard(instanceId('top_cultist'), otherCultist, cultistDeck)
      .withCard(instanceId('wanted_cultist'), foeCard, cultistDeck)
      .start();

    const after = stateAfter(context, state, {
      ...drawCultist,
      pick: { match: { name: foeCard.name } },
    });

    expect(after.cards[instanceId('wanted_cultist')]?.zone).toEqual(engagedWith(alice));
    expect(idsIn(after, cultistDeck)).toEqual(['top_cultist']);
  });

  it('rejects a draw from an empty deck', () => {
    const { context, state } = aliceInHall.start();

    expect(rejectionFrom(context, state, drawCultist)).toEqual({
      code: 'nothingToDraw',
      zone: cultistDeck,
    });
  });

  describe('a location drawn from beneath a location (The Hidden Chamber)', () => {
    const chamber = instanceId('chamber');
    const cellar = instanceId('cellar');
    /** "Revelation – Put [this] into play. [It] and the location from which it was drawn are connected." */
    const chamberCard = blankLocation('chamber', {
      abilities: [whenRevealed(...putIntoPlayConnectedToYourLocation(mapId('main')))],
    });

    it('puts the chamber into play face up, connected both ways to the hall, not the cellar', () => {
      const { context, state } = aliceInHall
        .withLocation(cellar, blankLocation('cellar'), { revealed: true })
        .withCard(chamber, chamberCard, beneath(hall), { faceUp: false })
        .start();

      const after = stateAfter(context, state, {
        type: 'DrawCard',
        investigatorId: alice,
        from: beneath(hall),
      });

      expect(after.cards[chamber]).toMatchObject({
        zone: { kind: 'location', mapId: 'main' },
        faceUp: true,
      });
      expect(neighbours(context, after, hall)).toEqual([chamber]);
      expect(neighbours(context, after, chamber)).toEqual([hall]);
      expect(after.pending).toEqual([]);
    });
  });

  describe('a single-sided location with 2 clues drawn from the encounter deck (Tear Through Space)', () => {
    const tear = instanceId('tear');
    /** "Revelation – Put Tear Through Space into play." */
    const tearCard = blankLocation('tear', {
      clues: fixed(2),
      abilities: [whenRevealed(...putIntoPlayAsDrawn(mapId('main')))],
    });
    const drawTear: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

    it('puts the tear into play face up with its 2 clues', () => {
      const { context, state } = aliceInHall
        .withCard(tear, tearCard, encounterDeck, { faceUp: false })
        .start();

      const after = stateAfter(context, state, drawTear);

      expect(after.cards[tear]).toMatchObject({
        zone: { kind: 'location', mapId: 'main' },
        faceUp: true,
        tokens: { clue: 2 },
      });
    });

    it('puts the tear into play with its 2 clues again once it was shuffled back into the encounter deck and drawn anew', () => {
      const { context, state } = aliceInHall
        .withCard(tear, tearCard, encounterDeck, { faceUp: false })
        .start();
      const drawn = stateAfter(context, state, drawTear);
      const shuffledBack = stateAfter(context, drawn, {
        type: 'RemoveLocation',
        locationId: tear,
        moveTo: hall,
        to: encounterDeck,
      });

      const drawnAgain = stateAfter(context, shuffledBack, drawTear);

      expect(drawnAgain.cards[tear]).toMatchObject({
        zone: { kind: 'location', mapId: 'main' },
        tokens: { clue: 2 },
      });
    });

    it('turns the tear face up and puts it into play with its 2 clues when an effect resolves its revelation from the encounter discard pile, where it lies face down', () => {
      const { context, state } = aliceInHall
        .withCard(tear, tearCard, encounterDiscard, { faceUp: false })
        .start();

      const after = stateAfter(context, state, {
        type: 'ResolveRevelationOf',
        cardId: tear,
        investigatorId: alice,
      });

      expect(after.cards[tear]).toMatchObject({
        zone: { kind: 'location', mapId: 'main' },
        faceUp: true,
        tokens: { clue: 2 },
      });
    });

    it('resolves the revelation of a tear that also gives a resource only once when an effect resolves it from the encounter discard pile', () => {
      const generousTear = blankLocation('generous_tear', {
        clues: fixed(2),
        abilities: [whenRevealed(...putIntoPlayAsDrawn(mapId('main')), gainResources(1))],
      });
      const { context, state } = aliceInHall
        .withCard(tear, generousTear, encounterDiscard, { faceUp: false })
        .start();
      const resources = state.investigators.find(({ id }) => id === alice)?.tokens.resource ?? 0;

      const after = stateAfter(context, state, {
        type: 'ResolveRevelationOf',
        cardId: tear,
        investigatorId: alice,
      });

      expect(after.investigators.find(({ id }) => id === alice)?.tokens.resource).toBe(
        resources + 1,
      );
    });

    it('puts the tear into play without clues while the act forbids placing clues on locations', () => {
      const { context, state } = aliceInHall
        .withAct(
          instanceId('act'),
          blankAct('clueless_act', {
            restrictions: [{ cannot: 'placeClues', of: 'eachLocation', matching: {} }],
          }),
        )
        .withCard(tear, tearCard, encounterDeck, { faceUp: false })
        .start();

      const after = stateAfter(context, state, drawTear);

      expect(after.cards[tear]).toMatchObject({
        zone: { kind: 'location', mapId: 'main' },
        tokens: {},
      });
    });
  });

  describe('beneath a location', () => {
    const cellar = instanceId('cellar');
    const suspect = instanceId('suspect');
    const drawBeneathHall: Command = {
      type: 'DrawCard',
      investigatorId: alice,
      from: beneath(hall),
    };
    /** Alice in the hall, which connects to nothing; the cellar is a second location. */
    const aliceInHallWithCellar = aliceInHall.withLocation(cellar, blankLocation('cellar'), {
      revealed: true,
    });

    it('turns up the facedown card beneath the hall and spawns it engaged with her', () => {
      const otherSuspect = instanceId('other_suspect');
      const { context, state } = aliceInHallWithCellar
        .withCard(suspect, foeCard, beneath(hall), { faceUp: false })
        .withCard(otherSuspect, foeCard, beneath(cellar), { faceUp: false })
        .start();

      const after = stateAfter(context, state, drawBeneathHall);

      expect(after.cards[suspect]).toMatchObject({ zone: engagedWith(alice), faceUp: true });
      expect(after.cards[otherSuspect]?.zone).toEqual(beneath(cellar));
    });

    it('leaves an aloof enemy unengaged at her location', () => {
      const aloofSuspect = blankEnemy('aloof_suspect', { keywords: [{ name: 'aloof' }] });
      const { context, state } = aliceInHall
        .withCard(suspect, aloofSuspect, beneath(hall), { faceUp: false })
        .start();

      const after = stateAfter(context, state, drawBeneathHall);

      expect(after.cards[suspect]?.zone).toEqual(atLocation(hall));
    });

    it("draws the suspect beneath her location through the act's action", () => {
      const act = instanceId('act');
      const { context, state } = aliceInHallWithCellar
        .withAct(
          act,
          blankAct('act', { actions: [{ effects: [drawCard(beneath(yourLocation()))] }] }),
        )
        .withCard(suspect, foeCard, beneath(hall), { faceUp: false })
        .withCard(instanceId('other_suspect'), foeCard, beneath(cellar), { faceUp: false })
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, {
        type: 'UseCardAction',
        investigatorId: alice,
        cardId: act,
        action: 0,
      });

      expect(after.cards[suspect]?.zone).toEqual(engagedWith(alice));
      expect(after.cards[instanceId('other_suspect')]?.zone).toEqual(beneath(cellar));
    });

    it('rejects the draw with nothing beneath the hall', () => {
      const { context, state } = aliceInHall.start();

      expect(rejectionFrom(context, state, drawBeneathHall)).toEqual({
        code: 'nothingToDraw',
        zone: beneath(hall),
      });
    });
  });
});

describe('ShuffleEncounterDiscard', () => {
  const shuffleDiscard: Command = { type: 'ShuffleEncounterDiscard' };

  it('moves the whole discard into the deck and shuffles all of it', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('deck_card'), plainTreachery, encounterDeck)
      .withCard(instanceId('discarded_foe'), foeCard, encounterDiscard)
      .withCard(instanceId('discarded_treachery'), plainTreachery, encounterDiscard)
      .start();

    const { state: after, events } = execute(context, state, shuffleDiscard);

    expect(events.at(-1)?.type).toBe('DeckShuffled');
    expect([...idsIn(after, encounterDeck)].sort()).toEqual([
      'deck_card',
      'discarded_foe',
      'discarded_treachery',
    ]);
    expect(idsIn(after, encounterDiscard)).toEqual([]);
  });

  describe('only if the deck is empty', () => {
    const refill: Command = { type: 'ShuffleEncounterDiscard', ifDeckEmpty: true };

    it.each([
      { deckCards: [], deck: ['discarded_foe', 'discarded_treachery'], discard: [] },
      {
        deckCards: ['deck_card'],
        deck: ['deck_card'],
        discard: ['discarded_foe', 'discarded_treachery'],
      },
    ])('with $deckCards in the deck leaves $deck in it', ({ deckCards, deck, discard }) => {
      let game = aliceInHall;
      for (const id of deckCards)
        game = game.withCard(instanceId(id), plainTreachery, encounterDeck);
      const { context, state } = game
        .withCard(instanceId('discarded_foe'), foeCard, encounterDiscard)
        .withCard(instanceId('discarded_treachery'), plainTreachery, encounterDiscard)
        .start();

      const { state: after } = execute(context, state, refill);

      expect([...idsIn(after, encounterDeck)].sort()).toEqual(deck);
      expect(idsIn(after, encounterDiscard)).toEqual(discard);
    });
  });

  it('leaves the deck in its order when the discard is empty', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('deck_card_a'), plainTreachery, encounterDeck)
      .withCard(instanceId('deck_card_b'), foeCard, encounterDeck)
      .start();

    const { events } = execute(context, state, shuffleDiscard);

    expect(events).toEqual([]);
  });
});

describe('DiscardEncounterCardsUntil', () => {
  /** Top down: a treachery, a foe, another treachery, a second foe and a last treachery. */
  const twoFoesInTheDeck = aliceInHall
    .withCard(instanceId('top_treachery'), plainTreachery, encounterDeck)
    .withCard(instanceId('first_foe'), foeCard, encounterDeck)
    .withCard(instanceId('middle_treachery'), plainTreachery, encounterDeck)
    .withCard(instanceId('second_foe'), foeCard, encounterDeck)
    .withCard(instanceId('bottom_treachery'), plainTreachery, encounterDeck);

  it.each([
    {
      count: 1,
      discard: ['first_foe', 'top_treachery'],
      deck: ['middle_treachery', 'second_foe', 'bottom_treachery'],
    },
    {
      count: 2,
      discard: ['second_foe', 'middle_treachery', 'first_foe', 'top_treachery'],
      deck: ['bottom_treachery'],
    },
    {
      count: 3,
      discard: ['bottom_treachery', 'second_foe', 'middle_treachery', 'first_foe', 'top_treachery'],
      deck: [],
    },
  ])(
    'discards from the top until $count enemies are discarded, or the whole deck when fewer are left',
    ({ count, discard, deck }) => {
      const { context, state } = twoFoesInTheDeck.start();

      const { state: after } = execute(context, state, {
        type: 'DiscardEncounterCardsUntil',
        match: { typeCode: 'enemy' },
        count,
      });

      expect(idsIn(after, encounterDiscard)).toEqual(discard);
      expect(idsIn(after, encounterDeck)).toEqual(deck);
    },
  );

  it('discards nothing when no enemy is left in the deck', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('only_treachery'), plainTreachery, encounterDeck)
      .start();

    const { events } = execute(context, state, {
      type: 'DiscardEncounterCardsUntil',
      match: { typeCode: 'enemy' },
      count: 1,
    });

    expect(events).toEqual([]);
  });
});

describe('ShuffleEncounterDeck', () => {
  const shuffleDeck: Command = { type: 'ShuffleEncounterDeck' };

  it('shuffles the deck and leaves the discard alone', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('deck_card_a'), plainTreachery, encounterDeck)
      .withCard(instanceId('deck_card_b'), foeCard, encounterDeck)
      .withCard(instanceId('discarded_treachery'), plainTreachery, encounterDiscard)
      .start();

    const { state: after, events } = execute(context, state, shuffleDeck);

    expect(events.map((event) => event.type)).toEqual(['DeckShuffled']);
    expect([...idsIn(after, encounterDeck)].sort()).toEqual(['deck_card_a', 'deck_card_b']);
    expect(idsIn(after, encounterDiscard)).toEqual(['discarded_treachery']);
  });

  it('does nothing to an empty deck', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('discarded_treachery'), plainTreachery, encounterDiscard)
      .start();

    expect(execute(context, state, shuffleDeck).events).toEqual([]);
  });
});

describe('ShuffleScenarioDeck', () => {
  const exploration = scenarioDeck(scenarioDeckName('exploration'));
  const shuffleExploration: Command = {
    type: 'ShuffleScenarioDeck',
    deck: scenarioDeckName('exploration'),
  };

  it('shuffles that deck and leaves the encounter deck alone', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('path_a'), plainTreachery, exploration)
      .withCard(instanceId('path_b'), plainTreachery, exploration)
      .withCard(instanceId('encounter_card'), plainTreachery, encounterDeck)
      .start();

    const { state: after, events } = execute(context, state, shuffleExploration);

    expect(events).toEqual([expect.objectContaining({ type: 'DeckShuffled', zone: exploration })]);
    expect([...idsIn(after, exploration)].sort()).toEqual(['path_a', 'path_b']);
    expect(idsIn(after, encounterDeck)).toEqual(['encounter_card']);
  });

  it('does nothing to an empty deck', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('encounter_card'), plainTreachery, encounterDeck)
      .start();

    expect(execute(context, state, shuffleExploration).events).toEqual([]);
  });
});

describe('encounter deck invariants', () => {
  /** Moves the set-aside card `cardId` into the encounter deck and shuffles the deck. */
  const shuffleIn = (cardId: string): Command[] => [
    { type: 'MoveCard', cardId: instanceId(cardId), to: encounterDeck },
    { type: 'ShuffleEncounterDeck' },
  ];

  it.each([
    {
      name: 'plain draws',
      table: aliceInHall
        .withCard(instanceId('plain_card'), plainTreachery, encounterDeck)
        .withCard(instanceId('foe_card'), foeCard, encounterDeck)
        .withCard(instanceId('lingering_card'), lingeringTreachery, encounterDeck),
      steps: [draw, draw, draw],
    },
    {
      name: 'draws through a reshuffle',
      table: aliceInHall
        .withCard(instanceId('last_deck_card'), plainTreachery, encounterDeck)
        .withCard(instanceId('discarded_foe'), foeCard, encounterDiscard)
        .withCard(instanceId('discarded_relic'), relicCard, encounterDiscard)
        .withCard(instanceId('discarded_peril'), perilTreachery, encounterDiscard),
      steps: [draw, draw, draw, draw, draw],
    },
    {
      name: 'a surge chain',
      table: aliceInHall
        .withCard(instanceId('surge_treachery_card'), surgeTreachery, encounterDeck)
        .withCard(instanceId('surge_foe_card'), surgeFoe, encounterDeck)
        .withCard(instanceId('plain_card'), plainTreachery, encounterDeck)
        .withCard(instanceId('discarded_foe'), foeCard, encounterDiscard),
      steps: [draw, draw],
    },
    {
      name: 'only surge cards',
      table: aliceInHall
        .withCard(instanceId('surge_treachery_card'), surgeTreachery, encounterDeck)
        .withCard(instanceId('other_surge'), surgeTreachery, encounterDeck)
        .withCard(instanceId('discarded_surge_foe'), surgeFoe, encounterDiscard),
      steps: [draw, draw],
    },
    {
      name: 'cards shuffled in between draws',
      table: aliceInHall
        .withCard(instanceId('plain_card'), plainTreachery, encounterDeck)
        .withCard(instanceId('set_aside_foe'), foeCard, setAside)
        .withCard(instanceId('set_aside_lingering'), lingeringTreachery, setAside),
      steps: [
        draw,
        ...shuffleIn('set_aside_foe'),
        draw,
        ...shuffleIn('set_aside_lingering'),
        draw,
        draw,
      ],
    },
    { name: 'a draw from nothing', table: aliceInHall, steps: [draw] },
  ])(
    'keeps every card in exactly one zone and the card count constant: $name',
    ({ table, steps }) => {
      const { context, state: started } = table.start();
      let state = started;
      const cardCount = Object.keys(state.cards).length;

      for (const step of steps) {
        try {
          state = stateAfter(context, state, step);
        } catch (error) {
          // A rejected step leaves the state unchanged, which the checks below still cover.
          if (!(error instanceof CommandRejected)) throw error;
        }

        const placed = Object.values(state.order).reduce((sum, ids) => sum + ids.length, 0);
        expect(checkInvariants(state)).toEqual([]);
        expect(Object.keys(state.cards)).toHaveLength(cardCount);
        expect(placed).toBe(cardCount);
      }
    },
  );

  it.each([
    {
      name: 'one plain card in the deck, a foe in the discard',
      table: aliceInHall
        .withCard(instanceId('deck_card'), plainTreachery, encounterDeck)
        .withCard(instanceId('discarded_foe'), foeCard, encounterDiscard),
    },
    {
      name: 'a foe in the deck, two plain cards in the discard',
      table: aliceInHall
        .withCard(instanceId('deck_foe'), foeCard, encounterDeck)
        .withCard(instanceId('discard_a'), plainTreachery, encounterDiscard)
        .withCard(instanceId('discard_b'), plainTreachery, encounterDiscard),
    },
    {
      name: 'a lingering treachery in the deck, a relic in the discard',
      table: aliceInHall
        .withCard(instanceId('deck_lingering'), lingeringTreachery, encounterDeck)
        .withCard(instanceId('discarded_relic'), relicCard, encounterDiscard),
      // The deck stays empty while the drawn card waits for the players' answer.
      answers: [resolveRevelation('deck_lingering')],
    },
    {
      name: 'an empty deck, three cards in the discard',
      table: aliceInHall
        .withCard(instanceId('discarded_treachery'), plainTreachery, encounterDiscard)
        .withCard(instanceId('discarded_foe'), foeCard, encounterDiscard)
        .withCard(instanceId('discarded_relic'), relicCard, encounterDiscard),
    },
    {
      name: 'a surge card in the deck, a peril card in the discard',
      table: aliceInHall
        .withCard(instanceId('deck_surge'), surgeTreachery, encounterDeck)
        .withCard(instanceId('discarded_peril'), perilTreachery, encounterDiscard),
    },
    {
      name: 'two plain cards in the deck, an empty discard',
      table: aliceInHall
        .withCard(instanceId('deck_a'), plainTreachery, encounterDeck)
        .withCard(instanceId('deck_b'), plainTreachery, encounterDeck),
    },
  ])('never leaves the deck empty while the discard has cards: $name', ({ table, answers }) => {
    for (const seed of [1, 2, 3]) {
      const { context, state } = table.withSeed(seed).start();
      const after = stateAfter(context, state, draw, ...(answers ?? []));

      const deckSize = idsIn(after, encounterDeck).length;
      const discardSize = idsIn(after, encounterDiscard).length;
      expect(deckSize === 0 && discardSize > 0).toBe(false);
    }
  });
});

describe('surge after the drawn card has resolved', () => {
  const aliceDrawsAgain: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

  /**
   * The plain treachery above plus four surge cards: `burning_surge`, whose
   * revelation deals the drawer 1 damage; `testing_surge`, which asks for a
   * willpower (3) test; `deadly_surge`, whose revelation deals the drawer 8
   * damage (alice's whole health); and `choosy_foe`, an enemy whose spawn
   * text the engine cannot read, so the players choose its location.
   */
  const burningSurge = blankTreachery('burning_surge', {
    keywords: [{ name: 'surge' }],
    abilities: [whenRevealed(direct(takeDamage(1)))],
  });
  const testingSurge = blankTreachery('testing_surge', {
    keywords: [{ name: 'surge' }],
    abilities: [whenRevealed(skillTest('willpower', 3))],
  });
  const deadlySurge = blankTreachery('deadly_surge', {
    keywords: [{ name: 'surge' }],
    abilities: [whenRevealed(direct(takeDamage(8)))],
  });
  const choosyFoe = blankEnemy('choosy_foe', {
    keywords: [{ name: 'surge' }, { name: 'spawn', detail: 'wherever the stars are right' }],
  });

  /**
   * What happened, in order, as far as these tests look: draws, damage,
   * drawn cards discarded after resolving, engagements, dropped draws.
   */
  function resolutionOrder(events: readonly Event[]): string[] {
    return events.flatMap((e) => {
      switch (e.type) {
        case 'EncounterCardDrawn':
          return [`draws ${e.cardId}`];
        case 'TokensChanged':
          return 'investigatorId' in e ? [`alice ${e.token} +${e.delta}`] : [];
        case 'CardMoved':
          return e.from.kind === 'resolving' && e.to.kind === 'encounterDiscard'
            ? [`discards ${e.cardId}`]
            : [];
        case 'EnemyEngaged':
          return [`${e.enemyId} engages ${e.investigatorId}`];
        case 'ActionDropped':
          return [`drops ${e.command.type} (${e.reason.code})`];
        default:
          return [];
      }
    });
  }

  it('resolves the revealed card`s effect before the surge draw', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('burning_card'), burningSurge, encounterDeck)
      .withCard(instanceId('after_surge'), plainTreachery, encounterDeck)
      .start();

    const { events } = runFrom(context, state, [draw, resolveRevelation('burning_card')]);

    expect(resolutionOrder(events)).toEqual([
      'draws burning_card',
      'alice damage +1',
      'discards burning_card',
      'draws after_surge',
      'discards after_surge',
    ]);
  });

  it('holds the surge draw while the card`s revelation test waits for its result', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('testing_card'), testingSurge, encounterDeck)
      .withCard(instanceId('after_surge'), plainTreachery, encounterDeck)
      .start();

    const asked = stateAfter(context, state, draw, resolveRevelation('testing_card'));

    expect(asked.pending.map((decision) => decision.id)).toEqual(['test:testing_card']);
    expect(asked.meta.queue).toEqual([
      { kind: 'placeDrawnCard', drawn: expect.objectContaining({ cardId: 'testing_card' }) },
      { kind: 'surge', draw: aliceDrawsAgain },
      { kind: 'drawResolved', drawn: expect.objectContaining({ cardId: 'testing_card' }) },
    ]);
    expect(idsIn(asked, encounterDeck)).toEqual(['after_surge']);
  });

  it('draws the surge card once the test is answered and the card discarded', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('testing_card'), testingSurge, encounterDeck)
      .withCard(instanceId('after_surge'), plainTreachery, encounterDeck)
      .start();
    const asked = stateAfter(context, state, draw, resolveRevelation('testing_card'));

    const { state: answered, events } = execute(
      context,
      asked,
      answer('test:testing_card', 'fail'),
    );

    expect(resolutionOrder(events)).toEqual([
      'discards testing_card',
      'draws after_surge',
      'discards after_surge',
    ]);
    expect(answered.meta.queue).toBeUndefined();
  });

  it('draws nothing more when the surging card was the last one', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('testing_card'), testingSurge, encounterDeck)
      .start();

    const asked = stateAfter(context, state, draw, resolveRevelation('testing_card'));

    const { state: answered, events } = execute(
      context,
      asked,
      answer('test:testing_card', 'fail'),
    );

    expect(resolutionOrder(events)).toEqual(['discards testing_card']);
    expect(answered.meta.queue).toBeUndefined();
  });

  it('places the card, but draws nothing more once its revelation defeated alice', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('deadly_card'), deadlySurge, encounterDeck)
      .withCard(instanceId('after_surge'), plainTreachery, encounterDeck)
      .start();

    const { events } = runFrom(context, state, [draw, resolveRevelation('deadly_card')]);

    expect(resolutionOrder(events)).toEqual([
      'draws deadly_card',
      'alice damage +8',
      'discards deadly_card',
    ]);
  });

  it('draws the surge card only after the players chose where the enemy spawns', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('choosy_card'), choosyFoe, encounterDeck)
      .withCard(instanceId('after_surge'), plainTreachery, encounterDeck)
      .start();
    const asked = stateAfter(context, state, draw);

    const { events } = execute(context, asked, answer('spawn:choosy_card', hall));

    expect(asked.meta.queue).toEqual([
      { kind: 'surge', draw: aliceDrawsAgain },
      { kind: 'drawResolved', drawn: expect.objectContaining({ cardId: 'choosy_card' }) },
    ]);
    expect(resolutionOrder(events)).toEqual([
      'choosy_card engages alice',
      'draws after_surge',
      'discards after_surge',
    ]);
  });
});

describe('an act that says each arrows treachery gains surge', () => {
  const arrows = instanceId('arrows');
  const exploration = scenarioDeck(explorationDeck);
  /** Alice in the hall with the act current, both decks still empty. */
  const aliceUnderTheAct = aliceInHall.withScenarioDecks([explorationDeck]).withAct(
    instanceId('act'),
    blankAct('act', {
      keywordGrants: [{ gains: 'surge', of: 'eachTreachery', codes: [cardCode('arrows')] }],
    }),
  );

  it.each<{ what: string; card: CardStats; drawn: string[] }>([
    { what: 'arrows', card: blankTreachery('arrows'), drawn: ['found', 'next_card'] },
    {
      what: 'arrows that print surge too',
      card: blankTreachery('arrows', { keywords: [{ name: 'surge' }] }),
      drawn: ['found', 'next_card'],
    },
    { what: 'vines', card: blankTreachery('vines'), drawn: ['found'] },
  ])('has alice draw $drawn as she finds $what by exploring', ({ card, drawn }) => {
    const { context, state } = aliceUnderTheAct
      .withCard(instanceId('found'), card, exploration)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .withCard(instanceId('untouched'), foeCard, encounterDeck)
      .start();

    const { events } = execute(context, state, explore(alice, explorationDeck));

    const draws = events.filter((event) => event.type === 'EncounterCardDrawn');
    expect(draws.map((event) => event.cardId)).toEqual(drawn);
  });

  it('surges for arrows drawn from the encounter deck', () => {
    const { context, state } = aliceUnderTheAct
      .withCard(arrows, blankTreachery('arrows'), encounterDeck)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .withCard(instanceId('untouched'), foeCard, encounterDeck)
      .start();

    const { events } = execute(context, state, draw);

    const draws = events.filter((event) => event.type === 'EncounterCardDrawn');
    expect(draws.map((event) => event.cardId)).toEqual(['arrows', 'next_card']);
  });

  it('shows surge on the arrows while their revelation waits for alice', () => {
    const { context, state } = aliceUnderTheAct
      .withCard(
        arrows,
        blankTreachery('arrows', { abilities: [whenRevealed(takeDamage(1))] }),
        exploration,
      )
      .start();

    const after = stateAfter(context, state, explore(alice, explorationDeck));

    expect(boardView(context, after).resolving?.keywords).toEqual([{ name: 'surge' }]);
  });
});

describe('revelation before the drawn card is placed', () => {
  /**
   * Every card here has a revelation ability. `scorching_*` cards deal the
   * drawer 1 damage; `lethal_*` cards deal 8 (alice's whole health);
   * `vanishing_treachery` removes itself from the game. `lethal_hall_foe`
   * spawns at the Hall.
   */
  const scorchingTreachery = blankTreachery('scorching_treachery', {
    abilities: [whenRevealed(direct(takeDamage(1)))],
  });
  const scorchingFoe = blankEnemy('scorching_foe', {
    abilities: [whenRevealed(direct(takeDamage(1)))],
  });
  const scorchingLingering = blankTreachery('scorching_lingering', {
    abilities: [whenRevealed(direct(takeDamage(1)), putIntoThreatArea())],
  });
  const scorchingAttachment = blankTreachery('scorching_attachment', {
    limit: 'onePerLocation',
    abilities: [whenRevealed(direct(takeDamage(1)), attachToLocation())],
  });
  const lethalTreachery = blankTreachery('lethal_treachery', {
    abilities: [whenRevealed(direct(takeDamage(8)))],
  });
  const lethalFoe = blankEnemy('lethal_foe', { abilities: [whenRevealed(direct(takeDamage(8)))] });
  const lethalHallFoe = blankEnemy('lethal_hall_foe', {
    keywords: [{ name: 'spawn', detail: 'hall' }],
    abilities: [whenRevealed(direct(takeDamage(8)))],
  });
  const vanishingTreachery = blankTreachery('vanishing_treachery', {
    abilities: [whenRevealed(move(self(), outOfGame))],
  });

  /** What happened, in order: draws, damage, and where the drawn card went. */
  function resolutionOrder(events: readonly Event[]): string[] {
    return events.flatMap((e) => {
      switch (e.type) {
        case 'EncounterCardDrawn':
          return [`draws ${e.cardId}`];
        case 'TokensChanged':
          return 'investigatorId' in e ? [`alice ${e.token} +${e.delta}`] : [];
        case 'CardMoved':
          return e.from.kind === 'resolving' ? [`${e.cardId} to ${e.to.kind}`] : [];
        default:
          return [];
      }
    });
  }

  it('discards a card whose revelation defeated alice before putting it into her threat area', () => {
    const lethalLingering = blankTreachery('lethal_lingering', {
      abilities: [whenRevealed(direct(takeDamage(8)), putIntoThreatArea())],
    });
    const { context, state } = aliceInHall
      .withCard(instanceId('drawn_card'), lethalLingering, encounterDeck)
      .start();

    const { events } = runFrom(context, state, [draw, resolveRevelation('drawn_card')]);

    expect(resolutionOrder(events)).toEqual([
      'draws drawn_card',
      'alice damage +8',
      'drawn_card to encounterDiscard',
    ]);
  });

  it('drops a test that follows the damage which defeated alice, instead of rejecting the draw', () => {
    const lethalTesting = blankTreachery('lethal_testing', {
      abilities: [whenRevealed(direct(takeDamage(8)), skillTest('willpower', 3))],
    });
    const { context, state } = aliceInHall
      .withCard(instanceId('drawn_card'), lethalTesting, encounterDeck)
      .start();

    const { state: after, events } = runFrom(context, state, [
      draw,
      resolveRevelation('drawn_card'),
    ]);

    expect(after.pending).toEqual([]);
    expect(resolutionOrder(events)).toEqual([
      'draws drawn_card',
      'alice damage +8',
      'drawn_card to encounterDiscard',
    ]);
  });

  it('resolves the effects after a revelation test once it is answered', () => {
    const testingScorcher = blankTreachery('testing_scorcher', {
      abilities: [whenRevealed(skillTest('willpower', 3), direct(takeDamage(1)))],
    });
    const { context, state } = aliceInHall
      .withCard(instanceId('drawn_card'), testingScorcher, encounterDeck)
      .start();
    const asked = stateAfter(context, state, draw, resolveRevelation('drawn_card'));

    const { events } = execute(context, asked, answer('test:drawn_card', 'pass'));

    expect(asked.meta.queue?.map((step) => step.kind)).toEqual([
      'ability',
      'placeDrawnCard',
      'drawResolved',
    ]);
    expect(resolutionOrder(events)).toEqual(['alice damage +1', 'drawn_card to encounterDiscard']);
  });

  // A treachery asks the players first; an enemy's revelation resolves at once.
  it.each([
    {
      drawn: scorchingTreachery,
      answers: [resolveRevelation('drawn_card')],
      placed: 'drawn_card to encounterDiscard',
    },
    { drawn: scorchingFoe, answers: [], placed: 'drawn_card to atLocation' },
    {
      drawn: scorchingLingering,
      answers: [resolveRevelation('drawn_card')],
      placed: 'drawn_card to threatArea',
    },
    {
      drawn: scorchingAttachment,
      answers: [resolveRevelation('drawn_card')],
      placed: 'drawn_card to attachedTo',
    },
  ])('resolves the revelation of $drawn.code before placing it', ({ drawn, answers, placed }) => {
    const { context, state } = aliceInHall
      .withCard(instanceId('drawn_card'), drawn, encounterDeck)
      .withCard(instanceId('next_card'), scorchingTreachery, encounterDeck)
      .start();

    const { events } = runFrom(context, state, [draw, ...answers]);

    expect(resolutionOrder(events)).toEqual(['draws drawn_card', 'alice damage +1', placed]);
  });

  it('keeps the card in the resolving zone while its revelation resolves', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('drawn_foe'), scorchingFoe, encounterDeck)
      .start();

    const { events } = execute(context, state, draw);

    const revelationAt = events.findIndex(
      (e) => e.type === 'TokensChanged' && 'investigatorId' in e,
    );
    const beforeRevelation = replay(events.slice(0, revelationAt), state);
    expect(beforeRevelation.cards[instanceId('drawn_foe')]?.zone).toEqual({ kind: 'resolving' });
  });

  it('resolves a reference nested in a zone: the revelation puts the card in the drawer`s threat area', () => {
    const clingingTreachery = blankTreachery('clinging_treachery', {
      abilities: [whenRevealed(move(self(), threatAreaOf(you())))],
    });
    const { context, state } = aliceInHall
      .withCard(instanceId('clinging_card'), clingingTreachery, encounterDeck)
      .start();

    const after = stateAfter(context, state, draw, resolveRevelation('clinging_card'));

    expect(after.cards[instanceId('clinging_card')]?.zone).toEqual(threatAreaOf(alice));
  });

  it('does not place a card its revelation has already moved', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('vanishing_card'), vanishingTreachery, encounterDeck)
      .start();

    const after = stateAfter(context, state, draw, resolveRevelation('vanishing_card'));

    expect(after.cards[instanceId('vanishing_card')]?.zone).toEqual({ kind: 'outOfGame' });
  });

  it.each([
    {
      drawn: lethalTreachery,
      answers: [resolveRevelation('lethal_card')],
      placed: 'lethal_card to encounterDiscard',
    },
    { drawn: lethalFoe, answers: [], placed: 'lethal_card to encounterDiscard' },
    { drawn: lethalHallFoe, answers: [], placed: 'lethal_card to atLocation' },
  ])('places $drawn.code without the drawer it defeated: $placed', ({ drawn, answers, placed }) => {
    const { context, state } = aliceInHall
      .withCard(instanceId('lethal_card'), drawn, encounterDeck)
      .withCard(instanceId('next_foe'), scorchingFoe, encounterDeck)
      .start();

    const { events } = runFrom(context, state, [draw, ...answers]);

    expect(resolutionOrder(events)).toEqual(['draws lethal_card', 'alice damage +8', placed]);
  });
});

describe('the question a drawn treachery asks before its revelation', () => {
  /** `burning_treachery` deals its drawer 1 damage; `burning_surge` too, and has surge. */
  const burningTreachery = blankTreachery('burning_treachery', {
    abilities: [whenRevealed(direct(takeDamage(1)))],
  });
  const burningSurge = blankTreachery('burning_surge', {
    keywords: [{ name: 'surge' }],
    abilities: [whenRevealed(direct(takeDamage(1)))],
  });
  const burningFoe = blankEnemy('burning_foe', {
    abilities: [whenRevealed(direct(takeDamage(1)))],
  });

  it('asks alice before resolving anything, the card face up in the resolving zone', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('burning_card'), burningTreachery, encounterDeck)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .start();

    const asked = stateAfter(context, state, draw);

    expect(asked.pending).toEqual([
      expect.objectContaining({
        id: 'revelation:burning_card',
        decider: { kind: 'investigator', investigatorId: alice },
      }),
    ]);
    expect(asked.pending[0]?.options.map((option) => option.id)).toEqual(['resolve', 'cancel']);
    expect(asked.cards[instanceId('burning_card')]).toMatchObject({
      faceUp: true,
      zone: { kind: 'resolving' },
    });
    expect(asked.investigators[0]?.tokens.damage ?? 0).toBe(0);
  });

  it('discards a cancelled card without its revelation and records the cancel', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('burning_card'), burningTreachery, encounterDeck)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .start();

    const { state: after, events } = runFrom(context, state, [
      draw,
      cancelRevelation('burning_card'),
    ]);

    expect(events).toContainEqual({
      type: 'RevelationResolved',
      cardId: 'burning_card',
      investigatorId: alice,
      cancelled: true,
    });
    expect(after.investigators[0]?.tokens.damage ?? 0).toBe(0);
    expect(idsIn(after, encounterDiscard)).toEqual(['burning_card']);
  });

  it('still draws again for a cancelled card with surge', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('surge_card'), burningSurge, encounterDeck)
      .withCard(instanceId('after_surge'), plainTreachery, encounterDeck)
      .withCard(instanceId('bottom_card'), plainTreachery, encounterDeck)
      .start();

    const after = stateAfter(context, state, draw, cancelRevelation('surge_card'));

    expect(idsIn(after, encounterDiscard)).toEqual(['after_surge', 'surge_card']);
  });

  it.each([
    { name: 'an enemy', drawn: burningFoe },
    { name: 'a treachery without a revelation ability', drawn: plainTreachery },
  ])('asks nothing for $name', ({ drawn }) => {
    const { context, state } = aliceInHall
      .withCard(instanceId('drawn_card'), drawn, encounterDeck)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .start();

    expect(stateAfter(context, state, draw).pending).toEqual([]);
  });

  it('rejects an answer for a card that is not resolving', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('deck_card'), burningTreachery, encounterDeck)
      .start();

    expect(
      rejectionFrom(context, state, {
        type: 'ResolveRevelation',
        cardId: instanceId('deck_card'),
        investigatorId: alice,
      }),
    ).toEqual({ code: 'notResolving', cardId: 'deck_card' });
  });
});

describe('a drawn card the game runs no rules of, done by hand', () => {
  /** `fog_by_hand` is a treachery the game runs none of the rules of (`byHand`). */
  const fogByHand = blankTreachery('fog_by_hand', { byHand: true });
  const drawnFog = aliceInHall
    .withCard(instanceId('fog_card'), fogByHand, encounterDeck)
    .withCard(instanceId('next_card'), plainTreachery, encounterDeck);
  const done = answer('byHand:fog_card', 'done');

  it('waits on a by-hand page for alice, the card face up in the resolving zone', () => {
    const { context, state } = drawnFog.start();

    const waiting = stateAfter(context, state, draw);

    expect(waiting.pending).toEqual([
      expect.objectContaining({
        id: 'byHand:fog_card',
        kind: 'byHand',
        decider: { kind: 'investigator', investigatorId: alice },
      }),
    ]);
    expect(waiting.cards[instanceId('fog_card')]).toMatchObject({
      zone: { kind: 'resolving' },
      faceUp: true,
    });
  });

  it('discards the card once alice is done, as she left it where it was drawn', () => {
    const { context, state } = drawnFog.start();

    const after = stateAfter(context, state, draw, done);

    expect(after.pending).toEqual([]);
    expect(idsIn(after, encounterDiscard)).toEqual(['fog_card']);
  });

  it('keeps the card on the hall where alice attached it by hand before she was done', () => {
    const { context, state } = drawnFog.start();

    const after = stateAfter(
      context,
      state,
      draw,
      { type: 'MoveCard', cardId: instanceId('fog_card'), to: attachedTo(hall) },
      done,
    );

    expect(idsIn(after, attachedTo(hall))).toEqual(['fog_card']);
    expect(idsIn(after, encounterDiscard)).toEqual([]);
  });

  it('waits on a by-hand page for a story asset drawn from the encounter deck, which alice puts into play at the hall', () => {
    /** "Jazz" Mulligan: "Revelation – Put him into play at your location", by hand. */
    const janitor = blankAsset('janitor', { byHand: true });
    const { context, state } = aliceInHall
      .withCard(instanceId('janitor_card'), janitor, encounterDeck)
      .start();

    const waiting = stateAfter(context, state, draw);
    const after = stateAfter(
      context,
      waiting,
      { type: 'MoveCard', cardId: instanceId('janitor_card'), to: atLocation(hall) },
      answer('byHand:janitor_card', 'done'),
    );

    expect(waiting.pending).toEqual([expect.objectContaining({ id: 'byHand:janitor_card' })]);
    expect(idsIn(after, atLocation(hall))).toContain('janitor_card');
    expect(idsIn(after, encounterDiscard)).toEqual([]);
  });

  describe('with a by-hand treachery with vengeance (Ancestral Fear)', () => {
    const fearByHand = blankTreachery('fear_by_hand', { byHand: true, vengeance: 1 });
    const fear = instanceId('fear_card');
    const discardFearByHand = { type: 'MoveCard', cardId: fear, to: encounterDiscard } as const;

    it.each([
      { choice: 'discards it by hand', steps: [discardFearByHand], endsIn: encounterDiscard },
      { choice: 'leaves it where it was drawn', steps: [], endsIn: victoryDisplay },
    ])('keeps it in $endsIn.kind when alice $choice', ({ steps, endsIn }) => {
      const { context, state } = aliceInHall
        .withCard(fear, fearByHand, encounterDeck)
        .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
        .start();

      const after = stateAfter(context, state, draw, ...steps, answer('byHand:fear_card', 'done'));

      expect(idsIn(after, endsIn)).toEqual(['fear_card']);
    });
  });

  it('takes a reminder on the hall while it waits', () => {
    const { context, state } = drawnFog.start();

    const after = stateAfter(
      context,
      state,
      draw,
      addReminder({
        on: { card: hall },
        text: 'Attached location gets +2 shroud.',
        ends: 'scenario',
      }),
    );

    expect(after.meta.reminders).toMatchObject([
      { on: { card: 'hall' }, text: 'Attached location gets +2 shroud.', ends: 'scenario' },
    ]);
  });

  it('puts the 1 damage and 1 horror alice takes by hand on her while it waits', () => {
    const { context, state } = drawnFog.start();

    const after = stateAfter(context, state, draw, woundsByHand(alice, { damage: 1, horror: 1 }));

    expect(after.investigators[0]?.tokens).toMatchObject({ damage: 1, horror: 1 });
    expect(after.pending.map(({ id }) => id)).toEqual(['byHand:fog_card']);
  });

  it('places the 1 doom alice puts on the hall by hand while it waits', () => {
    const { context, state } = drawnFog.start();

    const after = stateAfter(context, state, draw, placeTokens(hall, 'doom', 1));

    expect(after.cards[hall]?.tokens).toMatchObject({ doom: 1 });
    expect(after.pending.map(({ id }) => id)).toEqual(['byHand:fog_card']);
  });

  it('draws again for a surge card only after alice is done', () => {
    const surgeByHand = blankTreachery('surge_by_hand', {
      byHand: true,
      keywords: [{ name: 'surge' }],
    });
    const { context, state } = aliceInHall
      .withCard(instanceId('surge_card'), surgeByHand, encounterDeck)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .withCard(instanceId('bottom_card'), plainTreachery, encounterDeck)
      .start();

    const waiting = stateAfter(context, state, draw);
    const after = stateAfter(context, waiting, answer('byHand:surge_card', 'done'));

    expect(idsIn(waiting, encounterDeck)).toEqual(['next_card', 'bottom_card']);
    expect(idsIn(after, encounterDiscard)).toEqual(['next_card', 'surge_card']);
  });

  it('refuses a done by hand for a card the game runs the rules of, which has a revelation to run', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('other_card'), plainTreachery, attachedTo(hall))
      .start();

    expect(
      rejectionFrom(context, state, {
        type: 'ResolveRevelation',
        cardId: instanceId('other_card'),
        investigatorId: alice,
        byHand: true,
      }),
    ).toEqual({ code: 'notResolving', cardId: 'other_card' });
  });

  it('refuses another draw while it waits', () => {
    const { context, state } = drawnFog.start();

    expect(rejectionFrom(context, stateAfter(context, state, draw), draw)).toEqual({
      code: 'decisionPending',
      decisionId: 'byHand:fog_card',
    });
  });
});

describe('ChangeDrawer: another investigator is considered to have drawn the card', () => {
  const bob = investigatorId('bob');
  /** `burning_treachery` deals its drawer 1 damage; `burning_surge` too, and has surge. */
  const burningTreachery = blankTreachery('burning_treachery', {
    abilities: [whenRevealed(direct(takeDamage(1)))],
  });
  const burningSurge = blankTreachery('burning_surge', {
    keywords: [{ name: 'surge' }],
    abilities: [whenRevealed(direct(takeDamage(1)))],
  });
  const burningPeril = blankTreachery('burning_peril', {
    keywords: [{ name: 'peril' }],
    abilities: [whenRevealed(direct(takeDamage(1)))],
  });
  const fogByHand = blankTreachery('fog_by_hand', { byHand: true });
  /** Alice and bob in the hall. */
  const aliceAndBobInHall = aliceInHall.withInvestigator(bob, { locationId: hall });
  const bobTakesOver = (card: string) => changeDrawer(instanceId(card), bob);

  it("asks bob the burning card's question and deals him its damage, not alice", () => {
    const { context, state } = aliceAndBobInHall
      .withCard(instanceId('burning_card'), burningTreachery, encounterDeck)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .start();

    const asked = stateAfter(context, state, draw, bobTakesOver('burning_card'));
    const after = stateAfter(context, asked, resolveRevelation('burning_card'));

    expect(asked.pending).toEqual([
      expect.objectContaining({
        id: 'revelation:burning_card',
        decider: { kind: 'investigator', investigatorId: bob },
      }),
    ]);
    expect(after.investigators.map(({ id, tokens }) => [id, tokens.damage ?? 0])).toEqual([
      [alice, 0],
      [bob, 1],
    ]);
    expect(idsIn(after, encounterDiscard)).toEqual(['burning_card']);
  });

  it('puts the lingering card into the threat area of bob once he resolves it', () => {
    const { context, state } = aliceAndBobInHall
      .withCard(instanceId('lingering_card'), lingeringTreachery, encounterDeck)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .start();

    const after = stateAfter(
      context,
      state,
      draw,
      bobTakesOver('lingering_card'),
      resolveRevelation('lingering_card'),
    );

    expect(idsIn(after, threatAreaOf(bob))).toEqual(['lingering_card']);
    expect(idsIn(after, threatAreaOf(alice))).toEqual([]);
  });

  it('draws the surge card for bob once his surge card is resolved', () => {
    const { context, state } = aliceAndBobInHall
      .withCard(instanceId('surge_card'), burningSurge, encounterDeck)
      .withCard(instanceId('after_surge'), plainTreachery, encounterDeck)
      .withCard(instanceId('bottom_card'), plainTreachery, encounterDeck)
      .start();

    const { events } = runFrom(context, state, [
      draw,
      bobTakesOver('surge_card'),
      resolveRevelation('surge_card'),
    ]);

    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'EncounterCardDrawn',
        cardId: 'after_surge',
        investigatorId: bob,
      }),
    );
  });

  it('shows the by-hand page of the fog card to bob, and discards it once he is done', () => {
    const { context, state } = aliceAndBobInHall
      .withCard(instanceId('fog_card'), fogByHand, encounterDeck)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .start();

    const waiting = stateAfter(context, state, draw, bobTakesOver('fog_card'));
    const after = stateAfter(context, waiting, answer('byHand:fog_card', 'done'));

    expect(waiting.pending).toEqual([
      expect.objectContaining({
        id: 'byHand:fog_card',
        kind: 'byHand',
        decider: { kind: 'investigator', investigatorId: bob },
      }),
    ]);
    expect(idsIn(after, encounterDiscard)).toEqual(['fog_card']);
  });

  it.each([
    { drawn: 'the burning card', card: burningTreachery, choices: [bob] },
    { drawn: 'the fog card done by hand', card: fogByHand, choices: [bob] },
    { drawn: 'a card with peril', card: burningPeril, choices: undefined },
  ])('offers $choices to take over $drawn from alice', ({ card, choices }) => {
    const { context, state } = aliceAndBobInHall
      .withCard(instanceId('drawn_card'), card, encounterDeck)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .start();

    const asked = stateAfter(context, state, draw);

    expect(boardView(context, asked).decisions[0]?.drawerChoices).toEqual(choices);
  });

  it('offers nobody to take over the burning card from alice when she plays alone', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('drawn_card'), burningTreachery, encounterDeck)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .start();

    const asked = stateAfter(context, state, draw);

    expect(boardView(context, asked).decisions[0]?.drawerChoices).toBeUndefined();
  });

  it('draws the next card for bob when the card he took over gains surge as it resolves', () => {
    const gainingSurge = blankTreachery('gaining_surge', {
      abilities: [whenRevealed(gainSurge())],
    });
    const { context, state } = aliceAndBobInHall
      .withCard(instanceId('gaining_card'), gainingSurge, encounterDeck)
      .withCard(instanceId('after_surge'), plainTreachery, encounterDeck)
      .withCard(instanceId('bottom_card'), plainTreachery, encounterDeck)
      .start();

    const { events } = runFrom(context, state, [
      draw,
      bobTakesOver('gaining_card'),
      resolveRevelation('gaining_card'),
    ]);

    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'EncounterCardDrawn',
        cardId: 'after_surge',
        investigatorId: bob,
      }),
    );
  });

  it.each([
    {
      refusal: 'a card with peril',
      drawn: burningPeril,
      to: bob,
      rejection: { code: 'perilDraw', cardId: 'drawn_card' },
    },
    {
      refusal: 'alice, who drew it',
      drawn: burningTreachery,
      to: alice,
      rejection: { code: 'alreadyDrawer', cardId: 'drawn_card', investigatorId: alice },
    },
    {
      refusal: 'a card that asked nothing and is discarded already',
      drawn: plainTreachery,
      to: bob,
      rejection: { code: 'notResolving', cardId: 'drawn_card' },
    },
  ])('refuses $refusal', ({ drawn, to, rejection }) => {
    const { context, state } = aliceAndBobInHall
      .withCard(instanceId('drawn_card'), drawn, encounterDeck)
      .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
      .start();

    const asked = stateAfter(context, state, draw);

    expect(rejectionFrom(context, asked, changeDrawer(instanceId('drawn_card'), to))).toEqual(
      rejection,
    );
  });

  describe('a drawn enemy, which waits on its page before it spawns', () => {
    const attic = instanceId('attic');
    const spawnFoe = answer('drawnEnemy:foe_card', 'spawn');
    /** Alice in the hall drew the foe, at a table that sees drawn enemies first; bob is in the attic. */
    const foeDrawnByAlice = (foe: typeof foeCard) => {
      const { context, state } = aliceInHall
        .atTable()
        .withLocation(attic, blankLocation('attic'))
        .withInvestigator(bob, { locationId: attic })
        .withCard(instanceId('foe_card'), foe, encounterDeck)
        .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
        .start();
      return { context, drawn: stateAfter(context, state, draw) };
    };
    const perilFoe = blankEnemy('peril_foe', { keywords: [{ name: 'peril' }] });

    it('keeps the foe alice drew resolving on her page, and spawns it engaged with her on its answer', () => {
      const { context, drawn } = foeDrawnByAlice(foeCard);

      const after = stateAfter(context, drawn, spawnFoe);

      expect(drawn.cards[instanceId('foe_card')]?.zone).toEqual({ kind: 'resolving' });
      expect(drawn.pending).toEqual([
        expect.objectContaining({
          id: 'drawnEnemy:foe_card',
          decider: { kind: 'investigator', investigatorId: alice },
        }),
      ]);
      expect(after.cards[instanceId('foe_card')]?.zone).toEqual(engagedWith(alice));
    });

    it('spawns the foe alice drew engaged with bob in the attic once he takes it over', () => {
      const { context, drawn } = foeDrawnByAlice(foeCard);

      const after = stateAfter(context, drawn, bobTakesOver('foe_card'), spawnFoe);

      expect(after.cards[instanceId('foe_card')]?.zone).toEqual(engagedWith(bob));
    });

    it('spawns a foe with a spawn instruction where it says, whoever takes it over', () => {
      const hallFoe = blankEnemy('hall_foe', { keywords: [{ name: 'spawn', detail: 'hall' }] });
      const { context, drawn } = foeDrawnByAlice(hallFoe);

      const after = stateAfter(context, drawn, bobTakesOver('foe_card'), spawnFoe);

      expect(after.cards[instanceId('foe_card')]?.zone).toEqual(engagedWith(alice));
    });

    it('draws the next card for bob once the surge foe he took over spawns engaged with him', () => {
      const { context, drawn } = foeDrawnByAlice(surgeFoe);

      const { state: after, events } = runFrom(context, drawn, [
        bobTakesOver('foe_card'),
        spawnFoe,
      ]);

      expect(after.cards[instanceId('foe_card')]?.zone).toEqual(engagedWith(bob));
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'EncounterCardDrawn',
          cardId: 'next_card',
          investigatorId: bob,
        }),
      );
    });

    it('keeps the chanting card resolving while the foe its revelation drew waits, then discards it once the foe spawns', () => {
      const chanting = blankTreachery('chanting', {
        abilities: [whenRevealed(searchAndDraw({ typeCode: 'enemy' }))],
      });
      const { context, state } = aliceInHall
        .atTable()
        .withCard(instanceId('chanting_card'), chanting, encounterDeck)
        .withCard(instanceId('foe_card'), foeCard, encounterDeck)
        .withCard(instanceId('bottom_card'), plainTreachery, encounterDeck)
        .start();

      const waiting = stateAfter(context, state, draw, resolveRevelation('chanting_card'));
      const after = stateAfter(context, waiting, spawnFoe);

      expect(waiting.pending.map(({ id }) => id)).toEqual(['drawnEnemy:foe_card']);
      expect(idsIn(waiting, { kind: 'resolving' })).toEqual(['chanting_card', 'foe_card']);
      expect(after.cards[instanceId('foe_card')]?.zone).toEqual(engagedWith(alice));
      expect(idsIn(after, encounterDiscard)).toEqual(['chanting_card']);
    });

    it('spawns the foe at once at a table that does not see drawn enemies first', () => {
      const { context, state } = aliceInHall
        .withCard(instanceId('foe_card'), foeCard, encounterDeck)
        .withCard(instanceId('next_card'), plainTreachery, encounterDeck)
        .start();

      const drawn = stateAfter(context, state, draw);

      expect(drawn.cards[instanceId('foe_card')]?.zone).toEqual(engagedWith(alice));
      expect(drawn.pending).toEqual([]);
    });

    it.each([
      { drawn: 'the foe', foe: foeCard, choices: [bob] },
      { drawn: 'a foe with peril', foe: perilFoe, choices: undefined },
    ])('offers $choices to take over $drawn from alice', ({ foe, choices }) => {
      const { context, drawn } = foeDrawnByAlice(foe);

      expect(boardView(context, drawn).decisions[0]?.drawerChoices).toEqual(choices);
    });

    it.each([
      {
        refusal: 'a foe with peril',
        foe: perilFoe,
        to: bob,
        rejection: { code: 'perilDraw', cardId: 'foe_card' },
      },
      {
        refusal: 'alice, who drew the foe',
        foe: foeCard,
        to: alice,
        rejection: { code: 'alreadyDrawer', cardId: 'foe_card', investigatorId: alice },
      },
    ])('refuses $refusal', ({ foe, to, rejection }) => {
      const { context, drawn } = foeDrawnByAlice(foe);

      expect(rejectionFrom(context, drawn, changeDrawer(instanceId('foe_card'), to))).toEqual(
        rejection,
      );
    });
  });
});
