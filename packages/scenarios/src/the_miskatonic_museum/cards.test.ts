import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankLocation,
  blankTreachery,
  byName,
  encounterDeck,
  encounterDiscard,
  engagedWith,
  setAside,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type CardCode,
  type LocationSymbol,
  type Zone,
} from '@arkham/engine';
import { cardIn, deferredCommands } from '@arkham/engine/test/utils';
import {
  MISKATONIC_MUSEUM_CODES,
  PASSAGE_INTO_THE_VEIL_DECISION,
  theMiskatonicMuseumCards,
} from './cards';

const codes = MISKATONIC_MUSEUM_CODES;

describe('The Miskatonic Museum card data', () => {
  it.each<{ code: string; name: string; symbol: LocationSymbol; connectsTo: LocationSymbol[] }>([
    { code: '02126', name: 'Museum Entrance', symbol: 'circle', connectsTo: ['square'] },
    {
      code: '02127',
      name: 'Museum Halls',
      symbol: 'square',
      connectsTo: ['circle', 'diamond', 'triangle'],
    },
    { code: '02128', name: 'Security Office (search)', symbol: 'diamond', connectsTo: ['square'] },
    { code: '02129', name: 'Security Office (look)', symbol: 'diamond', connectsTo: ['square'] },
    {
      code: '02130',
      name: 'Administration Office (resources)',
      symbol: 'triangle',
      connectsTo: ['square'],
    },
    {
      code: '02131',
      name: 'Administration Office (cards)',
      symbol: 'triangle',
      connectsTo: ['square'],
    },
    { code: '02132', name: 'Athabaskan Exhibit', symbol: 'plus', connectsTo: ['square'] },
    { code: '02133', name: 'Medusa Exhibit', symbol: 't', connectsTo: ['square', 'moon'] },
    { code: '02134', name: 'Nature Exhibit', symbol: 'hourglass', connectsTo: ['square', 'tilde'] },
    { code: '02135', name: 'Egyptian Exhibit', symbol: 'moon', connectsTo: ['square', 't'] },
    {
      code: '02136',
      name: 'Hall of the Dead',
      symbol: 'tilde',
      connectsTo: ['square', 'hourglass'],
    },
    { code: '02137', name: 'Restricted Hall', symbol: 'double_slash', connectsTo: ['square'] },
  ])(
    'gives the $name its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(theMiskatonicMuseumCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );

  it('connects the unrevealed Museum Halls only to the Museum Entrance', () => {
    expect(cardIn(theMiskatonicMuseumCards, codes.museumHalls).unrevealedConnectsTo).toEqual([
      'circle',
    ]);
  });

  it.each([
    { code: '02132', name: 'Athabaskan Exhibit' },
    { code: '02133', name: 'Medusa Exhibit' },
    { code: '02134', name: 'Nature Exhibit' },
    { code: '02135', name: 'Egyptian Exhibit' },
    { code: '02136', name: 'Hall of the Dead' },
    { code: '02137', name: 'Restricted Hall' },
  ])(
    'gives the $name the unrevealed side all Exhibit Halls share: a blank disc, connecting to the Museum Halls',
    ({ code }) => {
      expect(cardIn(theMiskatonicMuseumCards, code)).toMatchObject({
        unrevealedSymbol: 'blank',
        unrevealedConnectsTo: ['square'],
      });
    },
  );
});

describe('Ephemeral Exhibits', () => {
  const alice = investigatorId('alice');
  const gallery = instanceId('gallery');

  it.each<{ failedBy: number; actionsLeft: number }>([
    { failedBy: 1, actionsLeft: 2 },
    { failedBy: 2, actionsLeft: 1 },
    { failedBy: 4, actionsLeft: 0 },
  ])(
    'leaves alice $actionsLeft of her 3 actions when she fails its intellect (3) test by $failedBy',
    ({ failedBy, actionsLeft }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(gallery, blankLocation('gallery'), { revealed: true })
          .withInvestigator(alice, { locationId: gallery })
          .withCard(
            instanceId('ephemeral_exhibits'),
            cardIn(theMiskatonicMuseumCards, codes.ephemeralExhibits),
            encounterDeck,
          )
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Ephemeral Exhibits'));

      table.resolveTest({ failedBy });

      expect(table.board.investigator(alice).actions).toBe(actionsLeft);
    },
  );
});

describe('the Hunting Horror treacheries', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  const gallery = instanceId('gallery');
  const hall = instanceId('hall');
  const horror = instanceId('hunting_horror');
  const below = instanceId('card_below');
  /**
   * Alice and bob in the gallery, carol in the hall, Hunting Horror in `horrorIn`, and alice
   * drawing the treachery `code` with two plain cards below it in the encounter deck, so a surge
   * leaves one there.
   */
  const drawnByAlice = (code: CardCode, horrorIn: Zone): PlayTable => {
    const table = PlayTable.start(
      newGame()
        .withLocation(gallery, blankLocation('gallery'), { revealed: true })
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: gallery })
        .withInvestigator(bob, { locationId: gallery })
        .withInvestigator(carol, { locationId: hall })
        .withCard(instanceId('treachery'), cardIn(theMiskatonicMuseumCards, code), encounterDeck)
        .withCard(below, blankTreachery('card_below'), encounterDeck)
        .withCard(instanceId('deck_card'), blankTreachery('deck_card'), encounterDeck)
        .withCard(horror, cardIn(theMiskatonicMuseumCards, codes.huntingHorror), horrorIn)
        .withTurnOf(alice),
    );
    table.drawEncounterCard(alice);
    table.resolveRevelation(byName(cardIn(theMiskatonicMuseumCards, code).name));
    return table;
  };

  describe('Stalked in the Dark', () => {
    it('readies the exhausted Hunting Horror in the hall, engages it with alice and has it attack alice and bob, not carol', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(gallery, blankLocation('gallery'), { revealed: true })
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: gallery })
          .withInvestigator(bob, { locationId: gallery })
          .withInvestigator(carol, { locationId: hall })
          .withCard(
            instanceId('stalked'),
            cardIn(theMiskatonicMuseumCards, codes.stalkedInTheDark),
            encounterDeck,
          )
          .withCard(horror, cardIn(theMiskatonicMuseumCards, codes.huntingHorror), atLocation(hall))
          .withTurnOf(alice),
      );
      table.play({ type: 'ExhaustCard', cardId: horror });
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Stalked in the Dark'));

      table.answerOnly('attack', { for: alice });
      table.answerOnly('attack', { for: bob });

      expect(table.board.enemies).toEqual([
        expect.objectContaining({ name: 'Hunting Horror', at: 'gallery', engagedWith: alice }),
      ]);
      expect(table.board.enemies[0]?.exhausted).toBeUndefined();
      expect(table.board.perInvestigator('damage')).toEqual({ alice: 1, bob: 1, carol: 0 });
    });

    it('surges with Hunting Horror in the void, so alice draws the card below it', () => {
      const table = drawnByAlice(codes.stalkedInTheDark, setAside);

      expect(table.state.cards[below]?.zone.kind).not.toBe('encounterDeck');
    });
  });

  describe('Slithering Behind You', () => {
    /** Whether the encounter deck was shuffled after alice drew the card. */
    const shuffled = (table: PlayTable): boolean =>
      table.events.some(
        (event) => event.type === 'DeckShuffled' && event.zone.kind === 'encounterDeck',
      );

    it('places 1 doom on Hunting Horror while it is in play, and shuffles the encounter deck', () => {
      const table = drawnByAlice(codes.slitheringBehindYou, atLocation(hall));

      expect(table.board.enemies).toEqual([
        expect.objectContaining({ name: 'Hunting Horror', at: 'hall', doom: 1 }),
      ]);
      expect(shuffled(table)).toBe(true);
    });

    it.each<{ from: string; zone: Zone }>([
      { from: 'the encounter deck', zone: encounterDeck },
      { from: 'the encounter discard pile', zone: encounterDiscard },
      { from: 'the void', zone: setAside },
    ])(
      'spawns Hunting Horror from $from engaged with alice, and shuffles the encounter deck',
      ({ zone }) => {
        const table = drawnByAlice(codes.slitheringBehindYou, zone);

        expect(table.board.enemies).toEqual([
          expect.objectContaining({ name: 'Hunting Horror', at: 'gallery', engagedWith: alice }),
        ]);
        expect(shuffled(table)).toBe(true);
      },
    );
  });

  describe('Passage into the Veil', () => {
    it.each<{ horrorIn: string; zone: Zone; difficulty: number }>([
      { horrorIn: 'the hall', zone: atLocation(hall), difficulty: 3 },
      { horrorIn: 'the gallery, engaged with bob', zone: engagedWith(bob), difficulty: 5 },
    ])(
      'tests alice’s willpower at $difficulty with Hunting Horror in $horrorIn',
      ({ zone, difficulty }) => {
        const table = drawnByAlice(codes.passageIntoTheVeil, zone);

        expect(table.state.pending).toMatchObject([
          { skillTest: { skill: 'willpower', difficulty } },
        ]);
      },
    );

    it('tests alice’s willpower at 5 with an exhausted, unengaged Hunting Horror in the gallery', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(gallery, blankLocation('gallery'), { revealed: true })
          .withInvestigator(alice, { locationId: gallery })
          .withCard(
            instanceId('passage'),
            cardIn(theMiskatonicMuseumCards, codes.passageIntoTheVeil),
            encounterDeck,
          )
          .withCard(
            horror,
            cardIn(theMiskatonicMuseumCards, codes.huntingHorror),
            atLocation(gallery),
          )
          .withTurnOf(alice),
      );
      table.play({ type: 'ExhaustCard', cardId: horror });
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Passage into the Veil'));

      expect(table.state.pending).toMatchObject([
        { skillTest: { skill: 'willpower', difficulty: 5 } },
      ]);
    });

    it('hands over the discard of 5 cards when alice fails and picks it', () => {
      const table = drawnByAlice(codes.passageIntoTheVeil, atLocation(hall));
      table.resolveTest('fail');

      table.answerDecision(
        PASSAGE_INTO_THE_VEIL_DECISION,
        'scenario.theMiskatonicMuseum.passageIntoTheVeil.discard',
      );

      expect(deferredCommands(table.events)).toMatchObject([
        { type: 'DiscardFromDeck', investigatorId: alice, amount: 5 },
      ]);
    });

    it('deals alice 1 direct damage and hands over 1 damage on each of her allies when she fails and picks the damage', () => {
      const table = drawnByAlice(codes.passageIntoTheVeil, atLocation(hall));
      table.resolveTest('fail');

      table.answerDecision(
        PASSAGE_INTO_THE_VEIL_DECISION,
        'scenario.theMiskatonicMuseum.passageIntoTheVeil.damage',
      );

      expect(table.board.investigator(alice).damage).toBe(1);
      expect(deferredCommands(table.events)).toMatchObject([
        { type: 'DamageAsset', investigatorId: alice, stat: 'damage', amount: 1, each: true },
      ]);
    });
  });
});

describe('Museum Entrance', () => {
  it('keeps alice, there, from gaining resources', () => {
    const alice = investigatorId('alice');
    const entrance = instanceId('entrance');
    const table = PlayTable.start(
      newGame()
        .withLocation(entrance, cardIn(theMiskatonicMuseumCards, codes.museumEntrance), {
          revealed: true,
        })
        .withInvestigator(alice, { locationId: entrance }),
    );

    expect(table.board.investigator(alice).forbidden).toEqual({ resources: ['gain'] });
  });
});

describe('the Restricted Hall', () => {
  const alice = investigatorId('alice');
  const hall = instanceId('restricted_hall');
  /** Alice in the Restricted Hall, Hunting Horror there or set aside. */
  const aliceInTheHallWithTheHorror = (horror: Zone) =>
    PlayTable.start(
      newGame()
        .withLocation(hall, cardIn(theMiskatonicMuseumCards, codes.restrictedHall), {
          revealed: true,
        })
        .withInvestigator(alice, { locationId: hall })
        .withCard(
          instanceId('hunting_horror'),
          cardIn(theMiskatonicMuseumCards, codes.huntingHorror),
          horror,
        )
        .withTurnOf(alice),
    );

  it('cannot be investigated while Hunting Horror is there', () => {
    const table = aliceInTheHallWithTheHorror(atLocation(hall));

    expect(table.board.location(hall).forbidden).toEqual(['investigate']);
  });

  it('can be investigated while Hunting Horror is elsewhere', () => {
    const table = aliceInTheHallWithTheHorror(setAside);

    expect(table.board.location(hall).forbidden).toBeUndefined();
  });
});
