// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  encounterDeckName,
  encounterSetCode,
  instanceId,
  investigatorId,
  namedEncounterDeck,
  namedEncounterDiscard,
  newGame,
  PlayTable,
  scenarioDeck,
  scenarioDeckName,
  explorationDeck,
  exploreAction,
  trait,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import {
  EncounterPiles,
  HeaderPile,
  ScenarioDeckPile,
  SecondEncounterPiles,
} from './EncounterPiles';
import { PlayingOn } from '../state/gameActions.test_support';

const study = instanceId('study');
const alder = investigatorId('alder');
const brook = investigatorId('brook');

describe('EncounterPiles', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('counts the cards left in the deck and shows the discard pile with its top card and count', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('deck_card'), blankTreachery('Ancient Evils'), {
          kind: 'encounterDeck',
        })
        .withCard(instanceId('top_discard'), blankTreachery('Rotting Remains'), {
          kind: 'encounterDiscard',
        })
        .withCard(instanceId('lower_discard'), blankEnemy('Swarm of Rats'), {
          kind: 'encounterDiscard',
        }),
    );

    render(
      <PlayingOn table={table}>
        <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    expect(
      screen.getByRole('button', { name: '1 card left in the encounter deck' }).textContent,
    ).toBe('1');
    expect(
      screen.getByRole('button', {
        name: 'Encounter discard pile, 2 cards, Rotting Remains on top',
      }).textContent,
    ).toBe('2');
  });

  it('shows an empty discard pile as its outline only, which opens nothing', () => {
    const table = PlayTable.start(newGame().withLocation(study, blankLocation('study')));

    render(
      <PlayingOn table={table}>
        <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    expect(screen.getByRole('button', { name: '0 cards left in the encounter deck' })).toBeTruthy();
    const discard = screen.getByRole('button', { name: 'Encounter discard pile' });
    expect(discard.textContent).toBe('');
    expect(discard).toHaveProperty('disabled', true);
  });

  it('opens the discard pile on the Discard pile tab of the encounter deck, a row of its cards, top card first and chosen', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('top_discard'), blankTreachery('Rotting Remains'), {
          kind: 'encounterDiscard',
        })
        .withCard(instanceId('lower_discard'), blankEnemy('Swarm of Rats'), {
          kind: 'encounterDiscard',
        }),
    );
    render(
      <PlayingOn table={table}>
        <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Encounter discard pile, 2 cards, Rotting Remains on top',
      }),
    );

    const dialog = within(screen.getByRole('dialog', { name: 'Encounter deck' }));
    expect(dialog.getByRole('tab', { name: 'Discard pile · 2', selected: true })).toBeTruthy();
    const row = within(dialog.getByRole('list', { name: 'Discard pile' }));
    expect(row.getAllByRole('button').map((card) => card.getAttribute('aria-label'))).toEqual([
      'Rotting Remains',
      'Swarm of Rats',
    ]);
    expect(row.getByRole('button', { name: 'Rotting Remains', pressed: true })).toBeTruthy();
    expect(dialog.getByRole('region', { name: 'Rotting Remains' })).toBeTruthy();
  });

  it('opens the deck with its count and the deck face down, no card turned over', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('deck_card'), blankTreachery('Ancient Evils'), {
          kind: 'encounterDeck',
        })
        .withCard(instanceId('discarded'), blankTreachery('Rotting Remains'), {
          kind: 'encounterDiscard',
        }),
    );
    render(
      <PlayingOn table={table}>
        <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: '1 card left in the encounter deck' }));

    const dialog = within(screen.getByRole('dialog', { name: 'Encounter deck' }));
    expect(dialog.getByText('1 card left in the encounter deck')).toBeTruthy();
    expect(
      within(dialog.getByRole('list', { name: 'Encounter deck' }))
        .getAllByRole('button')
        .map((button) => button.ariaLabel),
    ).toEqual(['Turn over the next card, 1 card left']);
  });

  describe("on Brook's turn, with Alder and Brook in the Study", () => {
    const brooksTurn = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alder, { locationId: study, name: 'Alder' })
      .withInvestigator(brook, { locationId: study, name: 'Brook' });

    it('offers a draw for each investigator, Brook first, and draws the top card for the one tapped', async () => {
      const table = PlayTable.start(
        brooksTurn
          .withCard(instanceId('top_card'), blankTreachery('Rotting Remains'), {
            kind: 'encounterDeck',
          })
          .withCard(instanceId('next_card'), blankTreachery('Ancient Evils'), {
            kind: 'encounterDeck',
          })
          .withTurnOf(brook),
      );
      const { rerender } = render(
        <PlayingOn table={table}>
          <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
        </PlayingOn>,
      );
      fireEvent.click(screen.getByRole('button', { name: '2 cards left in the encounter deck' }));
      const dialog = within(screen.getByRole('dialog', { name: 'Encounter deck' }));
      expect(
        dialog.getAllByRole('button', { name: /^Draw for/ }).map((draw) => draw.textContent),
      ).toEqual(['Draw for Brook', 'Draw for Alder']);

      fireEvent.click(dialog.getByRole('button', { name: 'Draw for Alder' }));
      await waitFor(() => expect(table.board.encounter.deckCount).toBe(1));
      rerender(
        <PlayingOn table={table}>
          <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
        </PlayingOn>,
      );

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(
        screen.getByRole('button', {
          name: 'Encounter discard pile, 1 card, Rotting Remains on top',
        }),
      ).toBeTruthy();
    });

    it.each<{ situation: string; deck: boolean; busy: boolean }>([
      { situation: 'deck and discard pile are empty', deck: false, busy: false },
      { situation: 'a step is queued', deck: true, busy: true },
    ])('draws nothing while $situation', ({ deck, busy }) => {
      const game = deck
        ? brooksTurn.withCard(instanceId('top_card'), blankTreachery('Rotting Remains'), {
            kind: 'encounterDeck',
          })
        : brooksTurn;
      const table = PlayTable.start(game.withTurnOf(brook));
      render(
        <PlayingOn table={table} busy={busy}>
          <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
        </PlayingOn>,
      );

      fireEvent.click(screen.getByRole('button', { name: /left in the encounter deck$/ }));

      const draws = within(screen.getByRole('dialog', { name: 'Encounter deck' })).getAllByRole(
        'button',
        { name: /^Draw for/ },
      );
      expect(draws.map((draw) => (draw as HTMLButtonElement).disabled)).toEqual([true, true]);
    });
  });

  it.each([
    { kind: 'an enemy', card: blankEnemy('Swarm of Rats'), offered: ['Spawn'] },
    { kind: 'a location', card: blankLocation('Attic'), offered: ['Put into play'] },
    {
      kind: 'a treachery',
      card: blankTreachery('Rotting Remains'),
      offered: ['Attach to a location'],
    },
  ])('offers $offered for $kind on the discard pile', ({ card, offered }) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('discarded'), card, { kind: 'encounterDiscard' }),
    );
    render(
      <PlayingOn table={table}>
        <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: /^Encounter discard pile, 1 card/ }));
    fireEvent.click(screen.getByRole('button', { name: `Move ${card.name} to…` }));

    const putIntoPlay = ['Spawn', 'Put into play', 'Attach to a location'].filter(
      (name) => screen.queryByRole('button', { name }) !== null,
    );
    expect(putIntoPlay).toEqual(offered);
  });

  it('closes the dialog and hands the enemy to onPutIntoPlay, for the players to pick its location on the map', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('rats'), blankEnemy('Swarm of Rats'), { kind: 'encounterDiscard' }),
    );
    const spawning: string[] = [];
    render(
      <PlayingOn table={table}>
        <EncounterPiles board={table.board} onPutIntoPlay={(enemy) => spawning.push(enemy.name)} />
      </PlayingOn>,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Encounter discard pile, 1 card, Swarm of Rats on top' }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Spawn' }));

    expect(spawning).toEqual(['Swarm of Rats']);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes the dialog and hands the treachery to onPutIntoPlay, for the players to pick the location it is attached to', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('rotting_remains'), blankTreachery('Rotting Remains'), {
          kind: 'encounterDiscard',
        }),
    );
    const attaching: string[] = [];
    render(
      <PlayingOn table={table}>
        <EncounterPiles
          board={table.board}
          onPutIntoPlay={(treachery) => attaching.push(treachery.name)}
        />
      </PlayingOn>,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Encounter discard pile, 1 card, Rotting Remains on top',
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Move Rotting Remains to…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Attach to a location' }));

    expect(attaching).toEqual(['Rotting Remains']);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shuffles Rotting Remains and Swarm of Rats from the discard pile into the deck with Ancient Evils, back on the Draw tab', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('ancient_evils'), blankTreachery('Ancient Evils'), {
          kind: 'encounterDeck',
        })
        .withCard(instanceId('rotting_remains'), blankTreachery('Rotting Remains'), {
          kind: 'encounterDiscard',
        })
        .withCard(instanceId('swarm_of_rats'), blankEnemy('Swarm of Rats'), {
          kind: 'encounterDiscard',
        }),
    );
    render(
      <PlayingOn table={table}>
        <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Encounter discard pile, 2 cards, Rotting Remains on top',
      }),
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Shuffle the discard pile into the encounter deck' }),
    );
    await act(async () => {});

    expect(table.board.encounter.discard).toEqual([]);
    expect(table.board.encounter.deck.map((card) => card.name).sort()).toEqual([
      'Ancient Evils',
      'Rotting Remains',
      'Swarm of Rats',
    ]);
    expect(table.events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: { kind: 'encounterDeck' } }),
    );
    expect(screen.getByRole('tab', { name: 'Draw', selected: true })).toBeTruthy();
  });

  it('puts a card from the discard pile into a threat area as one step', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withCard(instanceId('frozen_in_fear'), blankTreachery('Frozen in Fear'), {
          kind: 'encounterDiscard',
        }),
    );
    render(
      <PlayingOn table={table}>
        <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Encounter discard pile, 1 card, Frozen in Fear on top' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Move Frozen in Fear to…' }));

    fireEvent.click(screen.getByRole('button', { name: "Into Alder's threat area" }));

    await waitFor(() =>
      expect(table.board.investigator(alder).threatArea).toEqual(['Frozen in Fear']),
    );
  });

  it.each([
    { button: 'On top of the encounter deck', place: { kind: 'encounterDeck' } },
    { button: 'Set aside', place: { kind: 'setAside' } },
    { button: 'Into the victory display', place: { kind: 'victoryDisplay' } },
  ])(
    'moves Frozen in Fear from the discard pile to $place.kind when the players tap "$button"',
    async ({ button, place }) => {
      const frozenInFear = instanceId('frozen_in_fear');
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study, name: 'Alder' })
          .withCard(
            frozenInFear,
            blankTreachery('Frozen in Fear', { encounterCode: encounterSetCode('masks') }),
            { kind: 'encounterDiscard' },
          ),
      );
      render(
        <PlayingOn table={table}>
          <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
        </PlayingOn>,
      );
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Encounter discard pile, 1 card, Frozen in Fear on top',
        }),
      );

      fireEvent.click(screen.getByRole('button', { name: 'Move Frozen in Fear to…' }));

      fireEvent.click(screen.getByRole('button', { name: button }));

      await waitFor(() => expect(table.board.placeOf(frozenInFear)).toEqual(place));
    },
  );
});

describe('SecondEncounterPiles', () => {
  const spectral = encounterDeckName('spectral');
  const brook = instanceId('brook');
  /**
   * Alder at the Spectral brook. The Spectral deck holds Spectral Mist on top of Grave Light, its
   * discard pile Ghostly Presence; the standard encounter deck holds Ancient Evils. Ghostly
   * Presence belongs to an encounter set because Move to… offers the deck ends only for such cards.
   */
  const spectralTable = () =>
    PlayTable.start(
      newGame()
        .withSecondEncounterDeck({ name: spectral, trait: trait('Spectral') })
        .withLocation(brook, blankLocation('brook', { traits: [trait('Spectral')] }), {
          revealed: true,
        })
        .withInvestigator(alder, { locationId: brook, name: 'Alder' })
        .withCard(instanceId('ancient_evils'), blankTreachery('Ancient Evils'), {
          kind: 'encounterDeck',
        })
        .withCard(
          instanceId('spectral_mist'),
          blankTreachery('Spectral Mist'),
          namedEncounterDeck(spectral),
        )
        .withCard(
          instanceId('grave_light'),
          blankTreachery('Grave Light'),
          namedEncounterDeck(spectral),
        )
        .withCard(
          instanceId('ghostly_presence'),
          blankTreachery('Ghostly Presence', { encounterCode: encounterSetCode('wages_of_sin') }),
          namedEncounterDiscard(spectral),
        ),
    );
  const secondView = (table: PlayTable) => {
    const second = table.board.encounter.secondDeck;
    if (second === undefined) throw new Error('The table has no second encounter deck');
    return second;
  };
  const showPiles = (table: PlayTable) =>
    render(
      <PlayingOn table={table}>
        <SecondEncounterPiles
          second={secondView(table)}
          board={table.board}
          onPutIntoPlay={() => {}}
        />
      </PlayingOn>,
    );

  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('counts the cards left in the Spectral deck and shows its discard pile with its top card', () => {
    showPiles(spectralTable());

    expect(
      screen.getByRole('button', { name: '2 cards left in the Spectral encounter deck' })
        .textContent,
    ).toBe('2');
    expect(
      screen.getByRole('button', {
        name: 'Spectral discard pile, 1 card, Ghostly Presence on top',
      }).textContent,
    ).toBe('1');
  });

  it('lays the Spectral deck and its pile to turn over under the Spectral back', () => {
    const { container } = showPiles(spectralTable());
    fireEvent.click(
      screen.getByRole('button', { name: '2 cards left in the Spectral encounter deck' }),
    );

    // The deck in the header, then the pile on its dialog's Draw tab.
    const backs = [...container.querySelectorAll<HTMLElement>('[data-face="encounter-back"]')];
    expect(backs.map((back) => back.dataset.deck)).toEqual(['spectral', 'spectral']);
  });

  it('draws Spectral Mist for Alder off the Spectral deck, leaving the encounter deck alone', async () => {
    const table = spectralTable();
    showPiles(table);
    fireEvent.click(
      screen.getByRole('button', { name: '2 cards left in the Spectral encounter deck' }),
    );
    const dialog = within(screen.getByRole('dialog', { name: 'Spectral encounter deck' }));

    fireEvent.click(dialog.getByRole('button', { name: 'Draw for Alder' }));
    await act(async () => {});

    expect(secondView(table).deck.map((card) => card.name)).toEqual(['Grave Light']);
    expect(table.board.encounter.deck.map((card) => card.name)).toEqual(['Ancient Evils']);
  });

  it('searches the Spectral deck top first and shuffles only it when the search ends', async () => {
    const table = spectralTable();
    showPiles(table);
    fireEvent.click(
      screen.getByRole('button', { name: '2 cards left in the Spectral encounter deck' }),
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Search · 2' }));
    const search = within(screen.getByRole('dialog', { name: 'Spectral encounter deck' }));
    fireEvent.click(search.getByRole('checkbox', { name: 'Show all cards in deck order' }));
    expect(
      within(search.getByRole('list', { name: 'Spectral encounter deck' }))
        .getAllByRole('button')
        .map((card) => card.ariaLabel),
    ).toEqual(['Spectral Mist', 'Grave Light']);

    fireEvent.click(search.getByRole('button', { name: 'Shuffle the deck' }));
    await act(async () => {});

    expect(table.events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: namedEncounterDeck(spectral) }),
    );
  });

  it('draws Ghostly Presence for Alder off the Spectral discard pile', async () => {
    const table = spectralTable();
    showPiles(table);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Spectral discard pile, 1 card, Ghostly Presence on top',
      }),
    );
    const dialog = within(screen.getByRole('dialog', { name: 'Spectral encounter deck' }));

    fireEvent.click(dialog.getByRole('button', { name: 'Draw for Alder' }));
    await act(async () => {});

    expect(table.events).toContainEqual(
      expect.objectContaining({
        type: 'EncounterCardDrawn',
        investigatorId: alder,
        cardId: instanceId('ghostly_presence'),
      }),
    );
    expect(secondView(table).discard).toEqual([]);
  });

  it('shuffles Ghostly Presence from the Spectral discard pile into the Spectral deck only', async () => {
    const table = spectralTable();
    showPiles(table);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Spectral discard pile, 1 card, Ghostly Presence on top',
      }),
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Shuffle the Spectral discard pile into the Spectral encounter deck',
      }),
    );
    await act(async () => {});

    expect(secondView(table).discard).toEqual([]);
    expect(
      secondView(table)
        .deck.map((card) => card.name)
        .sort(),
    ).toEqual(['Ghostly Presence', 'Grave Light', 'Spectral Mist']);
    expect(table.board.encounter.deck.map((card) => card.name)).toEqual(['Ancient Evils']);
  });

  it('puts Ghostly Presence from the Spectral discard pile on top of the Spectral encounter deck', async () => {
    const table = spectralTable();
    showPiles(table);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Spectral discard pile, 1 card, Ghostly Presence on top',
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Move Ghostly Presence to…' }));

    fireEvent.click(screen.getByRole('button', { name: 'On top of the Spectral encounter deck' }));

    await waitFor(() =>
      expect(table.board.placeOf(instanceId('ghostly_presence'))).toEqual({
        kind: 'encounterDeck',
        deck: spectral,
      }),
    );
  });
});

describe('ScenarioDeckPile', () => {
  const cultist = scenarioDeckName('cultist');
  /** Alder in the Study, Herman Collins on top of Ruth Turner in the Cultist deck. */
  const cultistDeckTable = () =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withScenarioDecks([cultist])
        .withCard(instanceId('herman_collins'), blankEnemy('Herman Collins'), scenarioDeck(cultist))
        .withCard(instanceId('ruth_turner'), blankEnemy('Ruth Turner'), scenarioDeck(cultist)),
    );
  const deckView = (table: PlayTable) => {
    const [deck] = table.board.encounter.scenarioDecks;
    if (deck === undefined) throw new Error('The table has no scenario deck');
    return deck;
  };
  const openDeck = (table: PlayTable) => {
    render(
      <PlayingOn table={table}>
        <ScenarioDeckPile deck={deckView(table)} board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('button', { name: '2 cards left in the Cultist deck' }));
    return within(screen.getByRole('dialog', { name: 'Cultist deck' }));
  };

  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('draws the top cultist, Herman Collins, for Alder', async () => {
    const table = cultistDeckTable();
    const dialog = openDeck(table);

    fireEvent.click(dialog.getByRole('button', { name: 'Draw for Alder' }));
    await act(async () => {});

    expect(deckView(table).cards.map((card) => card.name)).toEqual(['Ruth Turner']);
  });

  it('offers the Cultist deck only Draw and Search, as it has no discard pile', () => {
    const dialog = openDeck(cultistDeckTable());

    expect(dialog.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Draw',
      'Search · 2',
    ]);
  });

  it('searches the Cultist deck top first and shuffles it when the search ends', async () => {
    const table = cultistDeckTable();
    const dialog = openDeck(table);
    fireEvent.click(dialog.getByRole('tab', { name: 'Search · 2' }));
    const search = within(screen.getByRole('dialog', { name: 'Cultist deck' }));
    fireEvent.click(search.getByRole('checkbox', { name: 'Show all cards in deck order' }));
    expect(
      within(search.getByRole('list', { name: 'Cultist deck' }))
        .getAllByRole('button')
        .map((card) => card.ariaLabel),
    ).toEqual(['Herman Collins', 'Ruth Turner']);

    fireEvent.click(search.getByRole('button', { name: 'Shuffle the deck' }));
    await act(async () => {});

    expect(table.events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: scenarioDeck(cultist) }),
    );
  });

  it('explores the exploration deck for Alder instead of drawing, setting the River Canyon aside', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study', { symbol: 'square', connectsTo: ['circle'] }), {
          revealed: true,
        })
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withScenarioDecks([explorationDeck])
        .withCard(
          instanceId('river_canyon'),
          blankLocation('River Canyon', { symbol: 'circle' }),
          scenarioDeck(explorationDeck),
        ),
    );
    render(
      <PlayingOn table={table}>
        <ScenarioDeckPile deck={deckView(table)} board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('button', { name: '1 card left in the Exploration deck' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Exploration deck' }));
    expect(dialog.queryByRole('button', { name: 'Draw for Alder' })).toBeNull();

    fireEvent.click(dialog.getByRole('button', { name: 'Explore for Alder' }));
    await act(async () => {});

    expect(table.board.placeOf(instanceId('river_canyon'))).toEqual({ kind: 'setAside' });
  });

  describe("with the agenda's Explore action on Alder's turn, Brook beside him", () => {
    const brook = investigatorId('brook');
    /**
     * Alder and Brook at the study (square, connecting to circle) on Alder's turn, the agenda
     * printing "[action]: Explore.", and the River Canyon (circle) alone in the exploration deck.
     */
    const aldersTurn = newGame()
      .withLocation(study, blankLocation('study', { symbol: 'square', connectsTo: ['circle'] }), {
        revealed: true,
      })
      .withInvestigator(alder, { locationId: study, name: 'Alder' })
      .withInvestigator(brook, { locationId: study, name: 'Brook' })
      .withScenarioDecks([explorationDeck])
      .withAgenda(
        instanceId('expedition'),
        blankAgenda('Expedition into the Wild', null, { actions: [exploreAction()] }),
      )
      .withCard(
        instanceId('river_canyon'),
        blankLocation('River Canyon', { symbol: 'circle' }),
        scenarioDeck(explorationDeck),
      )
      .withTurnOf(alder);

    /** Opens the exploration deck's dialog over `table`. */
    function openExplorationDeck(table: PlayTable) {
      render(
        <PlayingOn table={table}>
          <ScenarioDeckPile deck={deckView(table)} board={table.board} onPutIntoPlay={() => {}} />
        </PlayingOn>,
      );
      fireEvent.click(screen.getByRole('button', { name: '1 card left in the Exploration deck' }));
      return within(screen.getByRole('dialog', { name: 'Exploration deck' }));
    }

    it('takes the action for Alder, counting off one of his three actions', async () => {
      const table = PlayTable.start(aldersTurn);
      const dialog = openExplorationDeck(table);
      expect(table.board.investigator(alder).actions).toBe(3);

      fireEvent.click(dialog.getByRole('button', { name: 'Explore for Alder' }));
      await act(async () => {});

      expect(table.board.placeOf(instanceId('river_canyon'))).toEqual({ kind: 'setAside' });
      expect(table.board.investigator(alder).actions).toBe(2);
    });

    it.each([
      { button: 'Explore for Alder', mark: 'action' },
      { button: 'Explore by a card effect for Alder', mark: undefined },
      { button: 'Explore for Brook', mark: undefined },
    ])(
      'marks "$button" with the action arrow only when it is an action: $mark',
      ({ button, mark }) => {
        const dialog = openExplorationDeck(PlayTable.start(aldersTurn));

        expect(dialog.getByRole('button', { name: button }).dataset['cost']).toBe(mark);
      },
    );

    it.each([
      { button: 'Explore by a card effect for Alder', explorer: 'alder' },
      { button: 'Explore for Brook', explorer: 'brook' },
    ])(
      'explores with "$button" as a card effect, leaving Alder his three actions',
      async ({ button, explorer }) => {
        const table = PlayTable.start(aldersTurn);
        const dialog = openExplorationDeck(table);

        fireEvent.click(dialog.getByRole('button', { name: button }));
        await act(async () => {});

        expect(table.state.cards[instanceId('river_canyon')]?.exploredBy).toBe(explorer);
        expect(table.board.investigator(alder).actions).toBe(3);
      },
    );

    it('tells two Explore actions of the agenda apart by the names they have', () => {
      const vastPassages = 'scenario.heartOfTheEldersPartTwo.vastPassages';
      const dialog = openExplorationDeck(
        PlayTable.start(
          newGame()
            .withLocation(study, blankLocation('study'), { revealed: true })
            .withInvestigator(alder, { locationId: study, name: 'Alder' })
            .withScenarioDecks([explorationDeck])
            .withAgenda(
              instanceId('caverns'),
              blankAgenda('The Lonely Caverns', null, {
                actions: [
                  { ...exploreAction(), label: `${vastPassages}.binoculars` },
                  { ...exploreAction(), label: `${vastPassages}.none`, actions: 2 },
                ],
              }),
            )
            .withCard(
              instanceId('river_canyon'),
              blankLocation('River Canyon'),
              scenarioDeck(explorationDeck),
            )
            .withTurnOf(alder),
        ),
      );

      expect(
        dialog
          .getAllByRole('button', { name: /^Explore/ })
          .map((button) => [button.textContent, button.dataset['actions']]),
      ).toEqual([
        ['Explore (binoculars here) · Alder', undefined],
        ['Explore (no binoculars here) · Alder', '2'],
        ['Explore by a card effect for Alder', undefined],
      ]);
    });

    it('offers no Explore action and turns off Explore for Alder and Brook while Overgrowth on the study forbids it', () => {
      /** "You cannot explore at attached location." */
      const overgrowth = blankTreachery('Overgrowth', {
        restrictions: [{ cannot: 'explore', of: 'host' }],
      });
      const dialog = openExplorationDeck(
        PlayTable.start(
          aldersTurn.withCard(instanceId('overgrowth'), overgrowth, {
            kind: 'attachedTo',
            hostId: study,
          }),
        ),
      );

      expect(
        dialog
          .getAllByRole('button', { name: /^Explore/ })
          .map((button) => [button.textContent, (button as HTMLButtonElement).disabled]),
      ).toEqual([
        ['Explore for Alder', true],
        ['Explore for Brook', true],
      ]);
    });
  });
});

describe('HeaderPile', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('fans the top three set-aside cards with the count on its disc', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('lita'), blankAsset('Lita Chantler'), { kind: 'setAside' })
        .withCard(instanceId('ghoul_priest'), blankEnemy('Ghoul Priest'), { kind: 'setAside' })
        .withCard(instanceId('cellar'), blankLocation('Cellar'), { kind: 'setAside' })
        .withCard(instanceId('attic'), blankLocation('Attic'), { kind: 'setAside' }),
    );

    render(
      <PlayingOn table={table}>
        <HeaderPile pile="setAside" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    const pile = screen.getByRole('button', { name: 'Set aside, 4 cards' });
    expect(within(pile).getAllByRole('listitem')).toHaveLength(3);
    expect(pile.querySelector('data')?.value).toBe('4');
  });

  it('names the pursuit area the depths in a scenario whose pursuit area they are, The Amalgam in it', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withPursuitArea('theDepths')
        .withCard(instanceId('amalgam'), blankEnemy('The Amalgam'), { kind: 'pursuit' }),
    );

    render(
      <PlayingOn table={table}>
        <HeaderPile pile="pursuit" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    expect(screen.getByRole('button', { name: 'The depths, 1 enemy' })).toBeTruthy();
  });

  it('shows the victory points earned on the victory display, cleared locations included', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withLocation(instanceId('parlor'), blankLocation('Parlor', { victory: 1 }), {
          revealed: true,
          clues: 0,
        })
        .withCard(instanceId('ghoul_priest'), blankEnemy('Ghoul Priest', { victory: 2 }), {
          kind: 'victoryDisplay',
        }),
    );

    render(
      <PlayingOn table={table}>
        <HeaderPile pile="victoryDisplay" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    const pile = screen.getByRole('button', { name: 'Victory display, 3 victory points' });
    expect(pile.querySelector('data')?.value).toBe('3');
  });

  it('opens the victory display on its total, listing the locations without clues it counts', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withLocation(instanceId('parlor'), blankLocation('Parlor', { victory: 1 }), {
          revealed: true,
          clues: 0,
        })
        .withCard(instanceId('ghoul_priest'), blankEnemy('Ghoul Priest', { victory: 2 }), {
          kind: 'victoryDisplay',
        }),
    );
    render(
      <PlayingOn table={table}>
        <HeaderPile pile="victoryDisplay" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Victory display, 3 victory points' }));

    const dialog = within(
      screen.getByRole('dialog', { name: 'Victory display: 3 victory points' }),
    );
    expect(
      within(dialog.getByRole('list', { name: 'Victory display' })).getByRole('button').ariaLabel,
    ).toBe('Ghoul Priest');
    const cleared = within(dialog.getByRole('region', { name: 'Locations without clues' }));
    const parlor = cleared.getByRole('listitem');
    expect(parlor.textContent).toMatch(/^Parlor/);
    expect(parlor.querySelector('data')?.value).toBe('1');
  });

  it('shows the vengeance in the victory display on a second disc', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('pit_viper'), blankEnemy('Pit Viper', { vengeance: 1 }), {
          kind: 'victoryDisplay',
        })
        .withCard(instanceId('ichtaca'), blankEnemy('Ichtaca', { victory: 1, vengeance: 2 }), {
          kind: 'victoryDisplay',
        }),
    );

    render(
      <PlayingOn table={table}>
        <HeaderPile pile="victoryDisplay" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    const pile = screen.getByRole('button', {
      name: 'Victory display, 1 victory point, 3 vengeance points',
    });
    expect(pile.querySelector<HTMLDataElement>('data[data-part="vengeance"]')?.value).toBe('3');
  });

  it('opens the victory display on its 2 vengeance points, the cleared ruin’s included and listed', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withLocation(instanceId('ruins'), blankLocation('Overgrown Ruins', { vengeance: 1 }), {
          revealed: true,
          clues: 0,
        })
        .withCard(instanceId('pit_viper'), blankEnemy('Pit Viper', { vengeance: 1 }), {
          kind: 'victoryDisplay',
        }),
    );
    render(
      <PlayingOn table={table}>
        <HeaderPile pile="victoryDisplay" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Victory display, 0 victory points, 2 vengeance points' }),
    );

    const dialog = within(
      screen.getByRole('dialog', { name: 'Victory display: 0 victory points, 2 vengeance points' }),
    );
    const cleared = within(dialog.getByRole('region', { name: 'Locations without clues' }));
    expect(
      cleared.getByText(
        'The skull token and Curse of Yig count their vengeance only once they are there.',
      ),
    ).toBeTruthy();
    const ruins = cleared.getByRole('listitem');
    expect(ruins.textContent).toMatch(/^Overgrown Ruins/);
    expect(ruins.querySelector('data')?.value).toBe('1');
  });

  it('opens the victory display while only a cleared Throne Room gives it vengeance', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withLocation(instanceId('throne_room'), blankLocation('Throne Room', { vengeance: 1 }), {
          revealed: true,
          clues: 0,
        }),
    );
    render(
      <PlayingOn table={table}>
        <HeaderPile pile="victoryDisplay" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Victory display, 0 victory points, 1 vengeance point' }),
    );

    const dialog = within(
      screen.getByRole('dialog', { name: 'Victory display: 0 victory points, 1 vengeance point' }),
    );
    expect(dialog.getByRole('region', { name: 'Locations without clues' })).toBeTruthy();
  });

  it('shows the card tapped in the victory display with its vengeance points', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('pit_viper'), blankEnemy('Pit Viper', { vengeance: 1 }), {
          kind: 'victoryDisplay',
        }),
    );
    render(
      <PlayingOn table={table}>
        <HeaderPile pile="victoryDisplay" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Victory display, 0 victory points, 1 vengeance point' }),
    );
    const dialog = within(screen.getByRole('dialog'));

    fireEvent.click(dialog.getByRole('button', { name: 'Pit Viper' }));

    expect(dialog.getByText('1 vengeance point')).toHaveProperty('value', '1');
  });

  it('opens the victory display while only a location without clues earns its points', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withLocation(instanceId('parlor'), blankLocation('Parlor', { victory: 1 }), {
          revealed: true,
          clues: 0,
        }),
    );
    render(
      <PlayingOn table={table}>
        <HeaderPile pile="victoryDisplay" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Victory display, 1 victory point' }));

    const dialog = within(screen.getByRole('dialog', { name: 'Victory display: 1 victory point' }));
    expect(dialog.getByText('No cards')).toBeTruthy();
    expect(dialog.getByRole('region', { name: 'Locations without clues' })).toBeTruthy();
  });

  it('opens the tapped pile in the encounter dialog', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('lita'), blankAsset('Lita Chantler'), { kind: 'setAside' }),
    );
    render(
      <PlayingOn table={table}>
        <HeaderPile pile="setAside" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Set aside, 1 card' }));

    const dialog = within(screen.getByRole('dialog', { name: 'Set aside (1)' }));
    expect(
      within(dialog.getByRole('list', { name: 'Set aside' })).getByRole('button').ariaLabel,
    ).toBe('Lita Chantler');
  });

  it('shows the card tapped in the row with its victory points', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('lita'), blankAsset('Lita Chantler'), { kind: 'setAside' })
        .withCard(instanceId('ghoul_priest'), blankEnemy('Ghoul Priest', { victory: 2 }), {
          kind: 'setAside',
        }),
    );
    render(
      <PlayingOn table={table}>
        <HeaderPile pile="setAside" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Set aside, 2 cards' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Set aside (2)' }));

    fireEvent.click(dialog.getByRole('button', { name: 'Ghoul Priest' }));

    expect(dialog.getByRole('button', { name: 'Ghoul Priest', pressed: true })).toBeTruthy();
    expect(dialog.getByRole('region', { name: 'Ghoul Priest' })).toBeTruthy();
    expect(dialog.getByText('2 victory points')).toHaveProperty('value', '2');
  });

  it('opens the chosen card full screen to read when it is tapped again', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('lita'), blankAsset('Lita Chantler'), { kind: 'setAside' })
        .withCard(instanceId('ghoul_priest'), blankEnemy('Ghoul Priest'), { kind: 'setAside' }),
    );
    render(
      <PlayingOn table={table}>
        <HeaderPile pile="setAside" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Set aside, 2 cards' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Set aside (2)' }));

    fireEvent.click(dialog.getByRole('button', { name: 'Ghoul Priest' }));
    expect(screen.queryByRole('dialog', { name: 'Ghoul Priest' })).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: 'Ghoul Priest' }));

    expect(screen.getByRole('dialog', { name: 'Ghoul Priest' }).dataset.dialog).toBe('card-zoom');
  });

  it('only chooses the top card, Lita, on a first tap, though it is chosen already', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('lita'), blankAsset('Lita Chantler'), { kind: 'setAside' })
        .withCard(instanceId('ghoul_priest'), blankEnemy('Ghoul Priest'), { kind: 'setAside' }),
    );
    render(
      <PlayingOn table={table}>
        <HeaderPile pile="setAside" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Set aside, 2 cards' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Set aside (2)' }));

    fireEvent.click(dialog.getByRole('button', { name: 'Lita Chantler' }));

    expect(screen.queryByRole('dialog', { name: 'Lita Chantler' })).toBeNull();
  });

  it.each([
    ['five cards fit, without arrows', 5, false],
    ['six cards scroll, with arrows', 6, true],
  ])('shows a pile of %s', (_, count, arrows) => {
    const game = ['Attic', 'Cellar', 'Parlor', 'Hallway', 'Lodge', 'Barn']
      .slice(0, count)
      .reduce(
        (pile, name) =>
          pile.withCard(instanceId(name.toLowerCase()), blankLocation(name), { kind: 'setAside' }),
        newGame().withLocation(study, blankLocation('study')),
      );
    const table = PlayTable.start(game);
    render(
      <PlayingOn table={table}>
        <HeaderPile pile="setAside" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: `Set aside, ${count} cards` }));

    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByRole('button', { name: 'Earlier cards' }) !== null).toBe(arrows);
    expect(dialog.queryByRole('button', { name: 'Later cards' }) !== null).toBe(arrows);
  });

  it('picks one of the set-aside locations at random, never Lita, and chooses it', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withCard(instanceId('lita'), blankAsset('Lita Chantler'), { kind: 'setAside' })
        .withCard(instanceId('cellar'), blankLocation('Cellar'), { kind: 'setAside' })
        .withCard(instanceId('attic'), blankLocation('Attic'), { kind: 'setAside' }),
    );
    const pile = () => (
      <PlayingOn table={table}>
        <HeaderPile pile="setAside" board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>
    );
    const { rerender } = render(pile());
    fireEvent.click(screen.getByRole('button', { name: 'Set aside, 3 cards' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Set aside (3)' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Cellar' }));

    fireEvent.click(dialog.getByRole('button', { name: 'Pick one of the 2 locations at random' }));
    await act(async () => {});
    rerender(pile());

    const chosen = dialog.getByRole('button', { pressed: true }).ariaLabel;
    expect(['Cellar', 'Attic']).toContain(chosen);
    expect(dialog.getByText('Picked at random.')).toBeTruthy();
  });

  describe('looking at the top cards of the encounter deck, Ancient Evils on top of Rotting Remains on top of Swarm of Rats', () => {
    const lookedAt = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study, name: 'Alder' })
          .withCard(instanceId('ancient_evils'), blankTreachery('Ancient Evils'), {
            kind: 'encounterDeck',
          })
          .withCard(instanceId('rotting_remains'), blankTreachery('Rotting Remains'), {
            kind: 'encounterDeck',
          })
          .withCard(instanceId('swarm_of_rats'), blankEnemy('Swarm of Rats'), {
            kind: 'encounterDeck',
          }),
      );
    const turnOverTwo = (table: PlayTable) => {
      render(
        <PlayingOn table={table}>
          <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
        </PlayingOn>,
      );
      fireEvent.click(screen.getByRole('button', { name: '3 cards left in the encounter deck' }));
      const dialog = within(screen.getByRole('dialog', { name: 'Encounter deck' }));
      fireEvent.click(
        dialog.getByRole('button', { name: 'Turn over the next card, 3 cards left' }),
      );
      fireEvent.click(
        dialog.getByRole('button', { name: 'Turn over the next card, 2 cards left' }),
      );
      return dialog;
    };

    it('turns over Ancient Evils, then Rotting Remains, left of the pile, choosing the one turned last', () => {
      const dialog = turnOverTwo(lookedAt());

      const row = within(dialog.getByRole('list', { name: 'Encounter deck' }));
      expect(row.getAllByRole('button').map((button) => button.ariaLabel)).toEqual([
        'Ancient Evils',
        'Rotting Remains',
        'Turn over the next card, 1 card left',
      ]);
      expect(row.getByRole('button', { name: 'Rotting Remains', pressed: true })).toBeTruthy();
    });

    it('groups Rotting Remains’s own buttons under its name, apart from the Looked at buttons (their ⋮ menus aside)', () => {
      const dialog = turnOverTwo(lookedAt());

      const captions = (group: string) =>
        within(dialog.getByRole('region', { name: group }))
          .getAllByRole('button')
          .map((button) => button.textContent)
          .filter((caption) => caption !== '');
      expect(captions('Rotting Remains')).toEqual(['Draw', 'Discard', 'Left', 'Right']);
      expect(captions('Looked at')).toEqual(['On top', 'Shuffle']);
    });

    it('draws Rotting Remains for Alder from under Ancient Evils, without a shuffle', async () => {
      const table = lookedAt();
      const dialog = turnOverTwo(table);

      fireEvent.click(dialog.getByRole('button', { name: 'Draw for Alder' }));
      await act(async () => {});

      expect(table.board.encounter.deck.map((card) => card.name)).toEqual([
        'Ancient Evils',
        'Swarm of Rats',
      ]);
      expect(table.events.map((event) => event.type)).not.toContain('DeckShuffled');
    });

    it('leaves both cards on top in their order with On top, back on the deck buttons', async () => {
      const table = lookedAt();
      const dialog = turnOverTwo(table);

      fireEvent.click(
        dialog.getByRole('button', {
          name: 'Leave the 2 cards looked at on top of the deck, in this order',
        }),
      );
      await act(async () => {});

      expect(table.events.map((event) => event.type)).not.toContain('DeckShuffled');
      expect(
        dialog.getByRole('button', { name: 'Turn over the next card, 3 cards left' }),
      ).toBeTruthy();
      expect(dialog.getByRole('button', { name: 'Draw for Alder' })).toBeTruthy();
    });

    it('moves Rotting Remains above Ancient Evils with Left, leaving Swarm of Rats below', async () => {
      const table = lookedAt();
      const dialog = turnOverTwo(table);
      fireEvent.click(dialog.getByRole('button', { name: 'Rotting Remains' }));

      fireEvent.click(
        dialog.getByRole('button', { name: 'Move Rotting Remains left, one place nearer the top' }),
      );
      await act(async () => {});

      expect(table.board.encounter.deck.map((card) => card.name)).toEqual([
        'Rotting Remains',
        'Ancient Evils',
        'Swarm of Rats',
      ]);
    });

    it('moves Ancient Evils below Rotting Remains with Right', async () => {
      const table = lookedAt();
      const dialog = turnOverTwo(table);
      fireEvent.click(dialog.getByRole('button', { name: 'Ancient Evils' }));

      fireEvent.click(
        dialog.getByRole('button', {
          name: 'Move Ancient Evils right, one place nearer the bottom',
        }),
      );
      await act(async () => {});

      expect(table.board.encounter.deck.map((card) => card.name)).toEqual([
        'Rotting Remains',
        'Ancient Evils',
        'Swarm of Rats',
      ]);
    });

    it.each([
      [
        'Ancient Evils, the top card, has no Left',
        'Ancient Evils',
        'Move Ancient Evils left, one place nearer the top',
      ],
      [
        'Rotting Remains, the last card looked at, has no Right',
        'Rotting Remains',
        'Move Rotting Remains right, one place nearer the bottom',
      ],
    ])('%s', (_, card, move) => {
      const dialog = turnOverTwo(lookedAt());
      fireEvent.click(dialog.getByRole('button', { name: card }));

      expect(dialog.getByRole('button', { name: move })).toHaveProperty('disabled', true);
    });

    it('puts both cards at the bottom in their order, under Swarm of Rats', async () => {
      const table = lookedAt();
      const dialog = turnOverTwo(table);
      fireEvent.click(dialog.getByRole('button', { name: 'Where the 2 cards looked at go' }));

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Put the 2 cards looked at at the bottom of the deck, in this order',
        }),
      );
      await act(async () => {});

      expect(table.board.encounter.deck.map((card) => card.name)).toEqual([
        'Swarm of Rats',
        'Ancient Evils',
        'Rotting Remains',
      ]);
    });

    it('discards both cards, leaving Swarm of Rats in the deck', async () => {
      const table = lookedAt();
      const dialog = turnOverTwo(table);
      fireEvent.click(dialog.getByRole('button', { name: 'Where the 2 cards looked at go' }));

      fireEvent.click(screen.getByRole('button', { name: 'Discard the 2 cards looked at' }));
      await act(async () => {});

      expect(table.board.encounter.deck.map((card) => card.name)).toEqual(['Swarm of Rats']);
      expect(table.board.encounter.discard.map((card) => card.name).sort()).toEqual([
        'Ancient Evils',
        'Rotting Remains',
      ]);
    });

    it('shuffles both cards back into the deck with Shuffle', async () => {
      const table = lookedAt();
      const dialog = turnOverTwo(table);

      fireEvent.click(dialog.getByRole('button', { name: 'Shuffle the deck' }));
      await act(async () => {});

      expect(table.events).toContainEqual(
        expect.objectContaining({ type: 'DeckShuffled', zone: { kind: 'encounterDeck' } }),
      );
    });
  });

  describe('searching the encounter deck, Ancient Evils on top of Rotting Remains', () => {
    const searchable = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study, name: 'Alder' })
          .withCard(instanceId('ancient_evils'), blankTreachery('Ancient Evils'), {
            kind: 'encounterDeck',
          })
          .withCard(instanceId('rotting_remains'), blankTreachery('Rotting Remains'), {
            kind: 'encounterDeck',
          }),
      );
    /** Opens the Search tab with "Show all cards in deck order" ticked, so both cards show. */
    const searchDeck = (table: PlayTable) => {
      render(
        <PlayingOn table={table}>
          <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
        </PlayingOn>,
      );
      fireEvent.click(screen.getByRole('button', { name: '2 cards left in the encounter deck' }));
      fireEvent.click(screen.getByRole('tab', { name: 'Search · 2' }));
      const dialog = within(screen.getByRole('dialog', { name: 'Encounter deck' }));
      fireEvent.click(dialog.getByRole('checkbox', { name: 'Show all cards in deck order' }));
      return dialog;
    };

    it('lays the deck out top first', () => {
      const dialog = searchDeck(searchable());

      expect(
        within(dialog.getByRole('list', { name: 'Encounter deck' }))
          .getAllByRole('button')
          .map((card) => card.ariaLabel),
      ).toEqual(['Ancient Evils', 'Rotting Remains']);
    });

    it('draws Rotting Remains for Alder from under Ancient Evils', async () => {
      const table = searchable();
      const dialog = searchDeck(table);
      fireEvent.click(dialog.getByRole('button', { name: 'Rotting Remains' }));

      fireEvent.click(dialog.getByRole('button', { name: 'Draw for Alder' }));
      await act(async () => {});

      expect(table.board.encounter.deck.map((card) => card.name)).toEqual(['Ancient Evils']);
      expect(table.board.encounter.discard.map((card) => card.name)).toEqual(['Rotting Remains']);
      expect(table.events.map((event) => event.type)).toContain('DeckShuffled');
    });

    it('shuffles the deck to end the search, back on the Draw tab', async () => {
      const table = searchable();
      const dialog = searchDeck(table);

      fireEvent.click(dialog.getByRole('button', { name: 'Shuffle the deck' }));
      await act(async () => {});

      expect(table.events.map((event) => event.type)).toContain('DeckShuffled');
      expect(screen.getByRole('tab', { name: 'Draw', selected: true })).toBeTruthy();
    });

    it('shuffles the deck and hands Rotting Remains to onPutIntoPlay, to attach it from under Ancient Evils', async () => {
      const table = searchable();
      const attaching: string[] = [];
      render(
        <PlayingOn table={table}>
          <EncounterPiles
            board={table.board}
            onPutIntoPlay={(treachery) => attaching.push(treachery.name)}
          />
        </PlayingOn>,
      );
      fireEvent.click(screen.getByRole('button', { name: '2 cards left in the encounter deck' }));
      fireEvent.click(screen.getByRole('tab', { name: 'Search · 2' }));
      fireEvent.change(screen.getByRole('searchbox', { name: 'Name or trait' }), {
        target: { value: 'rotting' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Move Rotting Remains to…' }));

      fireEvent.click(screen.getByRole('button', { name: 'Attach to a location' }));
      await act(async () => {});

      expect(attaching).toEqual(['Rotting Remains']);
      expect(table.events.map((event) => event.type)).toContain('DeckShuffled');
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('keeps the search open and the deck unshuffled when Ancient Evils is discarded from it', async () => {
      const table = searchable();
      const dialog = searchDeck(table);

      fireEvent.click(dialog.getByRole('button', { name: 'Discard Ancient Evils' }));
      await act(async () => {});

      expect(table.events.map((event) => event.type)).not.toContain('DeckShuffled');
      expect(screen.getByRole('tab', { name: /^Search · /, selected: true })).toBeTruthy();
    });

    it('shuffles the deck when the players leave the search for the Discard pile tab', async () => {
      const table = searchable();
      const dialog = searchDeck(table);

      fireEvent.click(dialog.getByRole('tab', { name: 'Discard pile · 0' }));
      await act(async () => {});

      expect(table.events.map((event) => event.type)).toContain('DeckShuffled');
    });

    it('shuffles the deck when the search is closed', async () => {
      const table = searchable();
      const dialog = searchDeck(table);

      fireEvent.click(dialog.getByRole('button', { name: 'Close' }));
      await act(async () => {});

      expect(table.events.map((event) => event.type)).toContain('DeckShuffled');
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('draws Rotting Remains for Alder from the discard pile, leaving Ancient Evils in the deck', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withCard(instanceId('ancient_evils'), blankTreachery('Ancient Evils'), {
          kind: 'encounterDeck',
        })
        .withCard(instanceId('rotting_remains'), blankTreachery('Rotting Remains'), {
          kind: 'encounterDiscard',
        }),
    );
    render(
      <PlayingOn table={table}>
        <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Encounter discard pile, 1 card, Rotting Remains on top',
      }),
    );
    const dialog = within(screen.getByRole('dialog'));

    fireEvent.click(dialog.getByRole('button', { name: 'Draw for Alder' }));
    await act(async () => {});

    expect(table.board.encounter.deck.map((card) => card.name)).toEqual(['Ancient Evils']);
    expect(table.events).toContainEqual(
      expect.objectContaining({
        type: 'EncounterCardDrawn',
        investigatorId: alder,
        cardId: instanceId('rotting_remains'),
      }),
    );
    expect(table.events.map((event) => event.type)).not.toContain('DeckShuffled');
  });
});
