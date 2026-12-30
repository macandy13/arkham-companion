import { describe, expect, it } from 'vitest';
import {
  advanceAgenda,
  afterEntering,
  atLocation,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardCode,
  type CardStats,
  type Command,
  eachEnemy,
  encounterDeck,
  encounterDiscard,
  execute,
  fixed,
  fromSetAside,
  gainClues,
  gainResources,
  type InstanceId,
  instanceId,
  investigatorId,
  type InvestigatorStatus,
  move,
  moveTokens,
  neighbours,
  newGame,
  onlyCopy,
  placeDoomOnAgenda,
  placeTokens,
  removeConnection,
  removeDoomFrom,
  removeTokens,
  setAside,
  shuffleSelfIntoEncounterDeck,
  shuffleSetAsideIntoEncounterDeck,
  takeCluesFrom,
  threatAreaOf,
  type TokenKind,
  trait,
  whenRevealed,
  type WoundKind,
  zoneKey,
} from './index';
import { requireInvestigator } from './investigators';
import {
  investigatorOf,
  rejectionFrom,
  resolveRevelation,
  runFrom,
  stateAfter,
  tokensOf,
} from '../test/utils';

const hall = instanceId('hall');
const study = instanceId('study');
const attic = instanceId('attic');
const alice = investigatorId('alice');

/** Alice is moved from the hall into the attic by an effect. */
const aliceEntersAttic: Command = {
  type: 'MoveInvestigator',
  investigatorId: alice,
  to: attic,
  ignoreConnections: true,
};

describe('a card effect that advances the agenda', () => {
  it('advances the current agenda and removes its doom', () => {
    const agenda1 = instanceId('agenda1');
    const agenda2 = instanceId('agenda2');
    /** "After you enter the attic: advance the current agenda." */
    const atticCard = blankLocation('attic', { abilities: [afterEntering(advanceAgenda())] });
    const { context, state } = newGame()
      .withAgenda(agenda1, blankAgenda('first_agenda', fixed(5)))
      .withAgenda(agenda2, blankAgenda('second_agenda', fixed(5), { stage: { number: 2 } }))
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(attic, atticCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .start();
    const withDoom = stateAfter(context, state, placeDoomOnAgenda(2));

    const after = stateAfter(context, withDoom, aliceEntersAttic);

    expect(withDoom.cards[agenda1]?.tokens.doom).toBe(2);
    expect(after.agenda.current).toBe(agenda2);
    expect(after.cards[agenda1]?.tokens.doom).toBeUndefined();
  });
});

describe('a card effect that removes a connection', () => {
  it('leaves the hall and the study unconnected once alice enters the attic', () => {
    /** "After you enter the attic: the hall is no longer connected to the study." */
    const atticCard = blankLocation('attic', {
      abilities: [
        afterEntering(removeConnection(onlyCopy(cardCode('hall')), onlyCopy(cardCode('study')))),
      ],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withLocation(attic, atticCard, { revealed: true })
      .withConnection(hall, study)
      .withInvestigator(alice, { locationId: hall })
      .start();

    const after = stateAfter(context, state, aliceEntersAttic);

    expect(neighbours(context, state, hall)).toEqual([study]);
    expect(neighbours(context, after, hall)).toEqual([]);
  });

  it('changes nothing when the connection is already gone', () => {
    /** "After you enter the attic: the hall is no longer connected to the study." */
    const atticCard = blankLocation('attic', {
      abilities: [
        afterEntering(removeConnection(onlyCopy(cardCode('hall')), onlyCopy(cardCode('study')))),
      ],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withLocation(attic, atticCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    const after = stateAfter(context, state, aliceEntersAttic);

    expect(requireInvestigator(after, alice)).toMatchObject({ locationId: attic });
    expect(neighbours(context, after, hall)).toEqual([]);
  });
});

describe('card effects that shuffle cards into the encounter deck', () => {
  const omen = instanceId('omen');
  const filler = instanceId('filler');
  const fillerCard = blankTreachery('filler');

  it('shuffles a drawn treachery back into the encounter deck instead of discarding it', () => {
    /** "Revelation – Shuffle it into the encounter deck." */
    const omenCard = blankTreachery('omen', {
      abilities: [whenRevealed(...shuffleSelfIntoEncounterDeck())],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(omen, omenCard, encounterDeck)
      .withCard(filler, fillerCard, encounterDeck)
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('omen'),
    );

    expect(after.cards[omen]?.zone).toEqual(encounterDeck);
    expect(after.cards[filler]?.zone).toEqual(encounterDeck);
  });

  it('shuffles a set-aside card into the encounter deck', () => {
    const lurker = instanceId('lurker');
    /** "Revelation – Shuffle the set-aside Lurker into the encounter deck." */
    const omenCard = blankTreachery('omen', {
      abilities: [whenRevealed(...shuffleSetAsideIntoEncounterDeck([cardCode('lurker')]))],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(omen, omenCard, encounterDeck)
      .withCard(filler, fillerCard, encounterDeck)
      .withCard(lurker, blankTreachery('lurker'), setAside)
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('omen'),
    );

    expect(after.cards[lurker]?.zone).toEqual(encounterDeck);
    expect(after.cards[omen]?.zone).toEqual(encounterDiscard);
  });

  it('adds nothing but still shuffles the deck when the cards are not set aside', () => {
    /** "Revelation – Shuffle the set-aside Lurker and Stalker into the encounter deck." */
    const omenCard = blankTreachery('omen', {
      abilities: [
        whenRevealed(
          ...shuffleSetAsideIntoEncounterDeck([cardCode('lurker'), cardCode('stalker')]),
        ),
      ],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(omen, omenCard, encounterDeck)
      .withCard(filler, fillerCard, encounterDeck)
      .start();

    const { state: after, events } = runFrom(context, state, [
      {
        type: 'DrawCard',
        investigatorId: alice,
        from: encounterDeck,
      },
      resolveRevelation('omen'),
    ]);

    expect(after.cards[omen]?.zone).toEqual(encounterDiscard);
    expect(after.cards[filler]?.zone).toEqual(encounterDeck);
    expect(events.map((event) => event.type)).toContain('DeckShuffled');
  });

  it('leaves the deck in its order when the one card named is not set aside', () => {
    /** "Revelation – Shuffle the set-aside Lurker into the encounter deck." */
    const omenCard = blankTreachery('omen', {
      abilities: [whenRevealed(...shuffleSetAsideIntoEncounterDeck([cardCode('lurker')]))],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(omen, omenCard, encounterDeck)
      .withCard(filler, fillerCard, encounterDeck)
      .start();

    const { events } = runFrom(context, state, [
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('omen'),
    ]);

    expect(events.map((event) => event.type)).not.toContain('DeckShuffled');
  });
});

describe('a single card shuffled into an empty encounter deck', () => {
  const omen = instanceId('omen');
  const lurker = instanceId('lurker');
  const stalker = instanceId('stalker');
  /**
   * Alice in the hall draws the omen, the only card of the encounter deck, which empties it; the
   * `setAsideCards` are blank treacheries set aside.
   */
  const drawOmen = (omenCard: CardStats, setAsideCards: InstanceId[]) => {
    const table = setAsideCards.reduce(
      (game, card) => game.withCard(card, blankTreachery(card), setAside),
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(omen, omenCard, encounterDeck),
    );
    const { context, state } = table.start();
    return runFrom(context, state, [
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('omen'),
    ]);
  };

  it('discards a drawn treachery that shuffles itself in, before the empty deck takes the discard back', () => {
    /** "Revelation – Shuffle it into the encounter deck." */
    const omenCard = blankTreachery('omen', {
      abilities: [whenRevealed(...shuffleSelfIntoEncounterDeck())],
    });

    const { events } = drawOmen(omenCard, []);

    const omenMoves = events.flatMap((event) =>
      event.type === 'CardMoved' && event.cardId === omen ? [event.to.kind] : [],
    );
    expect(omenMoves).toEqual(['resolving', 'encounterDiscard', 'encounterDeck']);
  });

  it('leaves the one set-aside card set aside', () => {
    /** "Revelation – Shuffle the set-aside Lurker into the encounter deck." */
    const omenCard = blankTreachery('omen', {
      abilities: [whenRevealed(...shuffleSetAsideIntoEncounterDeck([cardCode('lurker')]))],
    });

    const { state: after } = drawOmen(omenCard, [lurker]);

    expect(after.cards[lurker]?.zone).toEqual(setAside);
  });

  it('shuffles two set-aside cards in, as they are not a single card', () => {
    /** "Revelation – Shuffle the set-aside Lurker and Stalker into the encounter deck." */
    const omenCard = blankTreachery('omen', {
      abilities: [
        whenRevealed(
          ...shuffleSetAsideIntoEncounterDeck([cardCode('lurker'), cardCode('stalker')]),
        ),
      ],
    });

    const { state: after } = drawOmen(omenCard, [lurker, stalker]);

    expect(after.cards[lurker]?.zone).toEqual(encounterDeck);
    expect(after.cards[stalker]?.zone).toEqual(encounterDeck);
  });

  it('shuffles the card in when the players move it by hand', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(lurker, blankTreachery('lurker'), setAside)
      .start();

    const after = stateAfter(context, state, move(lurker, encounterDeck, 'shuffled'));

    expect(after.cards[lurker]?.zone).toEqual(encounterDeck);
  });
});

describe('card effects that take set-aside copies', () => {
  const omen = instanceId('omen');
  /** "Revelation – Put 2 set-aside copies of Lurker into the victory display." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      whenRevealed(
        ...fromSetAside([cardCode('lurker'), cardCode('lurker')], { kind: 'victoryDisplay' }),
      ),
    ],
  });
  const lurkerCard = blankTreachery('lurker');
  /** Alice in the hall draws the omen. */
  const drawOmen = (table: ReturnType<typeof newGame>) => {
    const { context, state } = table
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(omen, omenCard, encounterDeck)
      .start();
    return stateAfter(
      context,
      state,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('omen'),
    );
  };

  it('takes two copies for a code listed twice, and leaves another set-aside card', () => {
    const after = drawOmen(
      newGame()
        .withCard(instanceId('first_lurker'), lurkerCard, setAside)
        .withCard(instanceId('set_aside_relic'), blankTreachery('relic'), setAside)
        .withCard(instanceId('second_lurker'), lurkerCard, setAside),
    );

    expect(after.order[zoneKey({ kind: 'victoryDisplay' })]).toEqual([
      'first_lurker',
      'second_lurker',
    ]);
    expect(after.cards[instanceId('set_aside_relic')]?.zone).toEqual(setAside);
  });

  it('takes the one copy left when it asks for two', () => {
    const after = drawOmen(newGame().withCard(instanceId('only_lurker'), lurkerCard, setAside));

    expect(after.order[zoneKey({ kind: 'victoryDisplay' })]).toEqual(['only_lurker']);
  });
});

describe('a set-aside copy for each investigator', () => {
  /** "Revelation – Each investigator puts a set-aside copy of Mark into their threat area." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      whenRevealed(
        ...fromSetAside([cardCode('mark')], {
          kind: 'threatArea',
          investigatorId: { ref: 'eachInvestigator' },
        }),
      ),
    ],
  });
  const markCard = blankTreachery('mark');
  const bob = investigatorId('bob');

  it.each([
    { name: 'two copies', copies: ['first_mark', 'second_mark'], bobs: ['second_mark'] },
    { name: 'one copy', copies: ['only_mark'], bobs: [] },
  ])('gives alice the first and bob the next with $name set aside', ({ copies, bobs }) => {
    const table = copies.reduce(
      (game, copy) => game.withCard(instanceId(copy), markCard, setAside),
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: hall })
        .withCard(instanceId('omen'), omenCard, encounterDeck),
    );
    const { context, state } = table.start();

    const after = stateAfter(
      context,
      state,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('omen'),
    );

    expect(after.order[zoneKey(threatAreaOf(alice))]).toEqual([copies[0]]);
    expect(after.order[zoneKey(threatAreaOf(bob))] ?? []).toEqual(bobs);
  });
});

describe('card effects that remove doom', () => {
  const agenda = instanceId('agenda');

  it.each([
    { removes: 1, before: 3, after: 2 },
    { removes: 2, before: 1, after: 0 },
    { removes: 1, before: 0, after: 0 },
    { removes: 'all', before: 3, after: 0 },
  ] as const)(
    'leaves $after of $before doom on the agenda when the attic removes $removes',
    ({ removes, before, after }) => {
      /** "After you enter the attic: remove N doom from the current agenda." */
      const atticCard = blankLocation('attic', {
        abilities: [afterEntering(removeTokens('currentAgenda', 'doom', removes))],
      });
      const { context, state } = newGame()
        .withAgenda(agenda, blankAgenda('agenda', fixed(5)))
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(attic, atticCard, { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .start();
      const withDoom = before === 0 ? state : stateAfter(context, state, placeDoomOnAgenda(before));

      const moved = stateAfter(context, withDoom, aliceEntersAttic);

      expect(requireInvestigator(moved, alice)).toMatchObject({ locationId: attic });
      expect(moved.cards[agenda]?.tokens.doom ?? 0).toBe(after);
    },
  );

  it('removes 1 doom from each Cultist enemy, as much as each holds', () => {
    const acolyte = instanceId('acolyte');
    const fanatic = instanceId('fanatic');
    const ghoul = instanceId('ghoul');
    const cultist = { traits: [trait('Cultist')] };
    /** "After you enter the attic: remove 1 doom from each [[Cultist]] enemy." */
    const atticCard = blankLocation('attic', {
      abilities: [afterEntering(removeDoomFrom(eachEnemy({ trait: trait('Cultist') }), 1))],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withLocation(attic, atticCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(acolyte, blankEnemy('acolyte', cultist), atLocation(study), { tokens: { doom: 2 } })
      .withCard(fanatic, blankEnemy('fanatic', cultist), atLocation(study))
      .withCard(ghoul, blankEnemy('ghoul'), atLocation(study), { tokens: { doom: 1 } })
      .start();

    const after = stateAfter(context, state, aliceEntersAttic);

    expect(after.cards[acolyte]?.tokens.doom).toBe(1);
    expect(after.cards[fanatic]?.tokens.doom ?? 0).toBe(0);
    expect(after.cards[ghoul]?.tokens.doom).toBe(1);
  });

  it('removes nothing from a card that has left play', () => {
    const acolyte = instanceId('acolyte');
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(acolyte, blankEnemy('acolyte'), encounterDiscard, { tokens: { doom: 1 } })
      .start();

    const { state: after, events } = execute(context, state, removeDoomFrom(acolyte, 1));

    expect(events).toEqual([]);
    expect(after.cards[acolyte]?.tokens.doom).toBe(1);
  });

  it('refuses card data that removes no doom at all', () => {
    const { context, state } = newGame()
      .withAgenda(agenda, blankAgenda('agenda', fixed(5)))
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    expect(rejectionFrom(context, state, removeTokens('currentAgenda', 'doom', 0))).toMatchObject({
      code: 'invalidTokenDelta',
    });
  });
});

describe('card effects that move tokens between cards', () => {
  const agenda = instanceId('agenda');
  const acolyte = instanceId('acolyte');
  const mother = instanceId('mother');

  it.each([
    { moves: 1, before: 3, onAcolyte: 2, onAgenda: 1 },
    { moves: 2, before: 1, onAcolyte: 0, onAgenda: 1 },
    { moves: 'all', before: 3, onAcolyte: 0, onAgenda: 3 },
  ] as const)(
    'moves $moves of $before doom from the Cultist acolyte to the current agenda',
    ({ moves, before, onAcolyte, onAgenda }) => {
      /** "After you enter the attic: move N doom from each [[Cultist]] enemy to the current agenda." */
      const atticCard = blankLocation('attic', {
        abilities: [
          afterEntering(moveTokens('doom', moves, eachEnemy({ trait: trait('Cultist') }))),
        ],
      });
      const { context, state } = newGame()
        .withAgenda(agenda, blankAgenda('agenda', fixed(5)))
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withLocation(attic, atticCard, { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(
          acolyte,
          blankEnemy('acolyte', { traits: [trait('Cultist')] }),
          atLocation(study),
          {
            tokens: { doom: before },
          },
        )
        .start();

      const after = stateAfter(context, state, aliceEntersAttic);

      expect(after.cards[acolyte]?.tokens.doom ?? 0).toBe(onAcolyte);
      expect(after.cards[agenda]?.tokens.doom ?? 0).toBe(onAgenda);
    },
  );

  it.each([
    { damage: 1, motherZone: atLocation(study), motherDefeated: false },
    { damage: 2, motherZone: encounterDiscard, motherDefeated: true },
  ])(
    'moves $damage damage onto Mother with health 3 and 1 damage: defeated $motherDefeated',
    ({ damage, motherZone, motherDefeated }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(acolyte, blankEnemy('acolyte'), atLocation(study), { tokens: { damage } })
        .withCard(mother, blankEnemy('mother', { health: fixed(3) }), atLocation(study), {
          tokens: { damage: 1 },
        })
        .start();

      const { state: after, events } = execute(
        context,
        state,
        moveTokens('damage', 'all', acolyte, mother),
      );

      expect(after.cards[acolyte]?.tokens.damage ?? 0).toBe(0);
      expect(after.cards[mother]?.zone).toEqual(motherZone);
      expect(
        events.some((event) => event.type === 'EnemyDefeated' && event.enemyId === mother),
      ).toBe(motherDefeated);
    },
  );

  it('gives the clues on a card to the investigator who takes control of them', () => {
    const constance = instanceId('constance');
    /** "After you enter the attic: take control of 1 of the clues on Constance Dumaine." */
    const atticCard = blankLocation('attic', {
      abilities: [afterEntering(takeCluesFrom(onlyCopy(cardCode('constance')), 1))],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(attic, atticCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 0 } })
      .withCard(constance, blankEnemy('constance'), atLocation(hall), { tokens: { clue: 2 } })
      .start();

    const after = stateAfter(context, state, aliceEntersAttic);

    expect(after.cards[constance]?.tokens.clue).toBe(1);
    expect(tokensOf(after, alice).clue).toBe(1);
  });

  it.each([
    {
      name: "alice's clue to the pool",
      from: { investigator: alice },
      to: 'pool',
      alice: 1,
      hall: 1,
    },
    {
      name: "alice's clue to the hall",
      from: { investigator: alice },
      to: { card: hall },
      alice: 1,
      hall: 2,
    },
    { name: 'a pool clue to alice', from: 'pool', to: { investigator: alice }, alice: 3, hall: 1 },
  ] as const)(
    'moves $name: alice has $alice, the hall $hall',
    ({ from, to, alice: aliceClues, hall: hallClues }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall', { shroud: 1, clues: fixed(1) }), {
          revealed: true,
        })
        .withInvestigator(alice, { locationId: hall, tokens: { clue: 2 } })
        .start();

      const after = stateAfter(context, state, {
        type: 'MoveTokens',
        token: 'clue',
        amount: 1,
        from,
        to,
      });

      expect(tokensOf(after, alice).clue).toBe(aliceClues);
      expect(after.cards[hall]?.tokens.clue ?? 0).toBe(hallClues);
    },
  );

  it.each([
    { effect: 'gains 2 resources', move: gainResources(2, alice), resources: 5, clues: 0 },
    { effect: 'gains 2 clues', move: gainClues(2, alice), resources: 3, clues: 2 },
  ])('alice $effect from the pool', ({ move, resources, clues }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, tokens: { resource: 3, clue: 0 } })
      .start();

    const after = stateAfter(context, state, move);

    expect(tokensOf(after, alice)).toMatchObject({ resource: resources, clue: clues });
  });

  it.each<{ wound: WoundKind; health: number; sanity: number; status: InvestigatorStatus }>([
    { wound: 'damage', health: 2, sanity: 6, status: 'defeated' },
    { wound: 'horror', health: 8, sanity: 2, status: 'defeated' },
    { wound: 'damage', health: 3, sanity: 6, status: 'active' },
  ])(
    'moves 2 $wound from the acolyte onto alice with $health health and $sanity sanity: she is $status',
    ({ wound, health, sanity, status }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall, health, sanity })
        .withCard(acolyte, blankEnemy('acolyte', { health: fixed(5) }), atLocation(hall), {
          tokens: { [wound]: 2 },
        })
        .start();

      const after = stateAfter(context, state, {
        type: 'MoveTokens',
        token: wound,
        amount: 2,
        from: { card: acolyte },
        to: { investigator: alice },
      });

      expect(tokensOf(after, alice)[wound]).toBe(2);
      expect(investigatorOf(after, alice).status).toBe(status);
    },
  );

  it('places doom from the pool on alice, as doom on her player cards', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveTokens',
      token: 'doom',
      amount: 1,
      from: 'pool',
      to: { investigator: alice },
    });

    expect(tokensOf(after, alice).doom).toBe(1);
  });

  it('moves nothing from a card that has left play', () => {
    const { context, state } = newGame()
      .withAgenda(agenda, blankAgenda('agenda', fixed(5)))
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(acolyte, blankEnemy('acolyte'), encounterDiscard, { tokens: { doom: 1 } })
      .start();

    const { events } = execute(context, state, moveTokens('doom', 'all', acolyte));

    expect(events).toEqual([]);
  });

  it('moves nothing onto a card that is not in play', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(acolyte, blankEnemy('acolyte'), atLocation(hall), { tokens: { doom: 1 } })
      .withCard(mother, blankEnemy('mother'), setAside)
      .start();

    const { state: after, events } = execute(
      context,
      state,
      moveTokens('doom', 'all', acolyte, mother),
    );

    expect(events).toEqual([]);
    expect(after.cards[acolyte]?.tokens.doom).toBe(1);
  });

  it('moves nothing onto the card it comes from', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(acolyte, blankEnemy('acolyte'), atLocation(hall), { tokens: { doom: 1 } })
      .start();

    const { events } = execute(context, state, moveTokens('doom', 'all', acolyte, acolyte));

    expect(events).toEqual([]);
  });

  it('gives no clues to an investigator who has left the scenario', () => {
    const bob = investigatorId('bob');
    const constance = instanceId('constance');
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall, status: 'resigned' })
      .withCard(constance, blankEnemy('constance'), atLocation(study), { tokens: { clue: 2 } })
      .start();

    const { events } = execute(context, state, takeCluesFrom(constance, 1, bob));

    expect(events).toEqual([]);
  });

  it.each<{ token: 'damage' | 'horror'; onto: string }>([
    { token: 'damage', onto: 'the agenda, which has no health' },
    { token: 'horror', onto: 'an enemy, which has no sanity' },
  ])('moves no $token onto $onto', ({ token }) => {
    const { context, state } = newGame()
      .withAgenda(agenda, blankAgenda('agenda', fixed(5)))
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(acolyte, blankEnemy('acolyte', { health: fixed(3) }), atLocation(study), {
        tokens: { [token]: 1 },
      })
      .withCard(mother, blankEnemy('mother', { health: fixed(3) }), atLocation(study))
      .start();
    const to = token === 'damage' ? agenda : mother;

    const { events } = execute(context, state, moveTokens(token, 'all', acolyte, to));

    expect(events).toEqual([]);
  });

  it.each<{ token: TokenKind; onto: string }>([
    { token: 'horror', onto: 'the hall, a location without sanity' },
    { token: 'damage', onto: 'the hall, a location without health' },
    { token: 'resource', onto: 'the hall' },
  ])('places $token from the pool onto $onto, as card text says', ({ token }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    const after = stateAfter(context, state, placeTokens(hall, token, 2));

    expect(after.cards[hall]?.tokens[token]).toBe(2);
  });

  it('removes horror from a location back to the pool', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    const after = stateAfter(
      context,
      state,
      placeTokens(hall, 'horror', 2),
      removeTokens(hall, 'horror', 1),
    );

    expect(after.cards[hall]?.tokens.horror).toBe(1);
  });

  it('refuses card data that moves no tokens at all', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(acolyte, blankEnemy('acolyte'), atLocation(hall), { tokens: { doom: 1 } })
      .start();

    expect(rejectionFrom(context, state, moveTokens('doom', 0, acolyte))).toMatchObject({
      code: 'invalidTokenDelta',
    });
  });
});
