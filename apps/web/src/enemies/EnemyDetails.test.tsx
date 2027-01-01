// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  atLocation,
  beneath,
  encounterDiscard,
  blankAct,
  blankEnemy,
  decisionId,
  blankLocation,
  cardImagePath,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  trait,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { DecisionHostContext, type OpenDecision } from '../screens/DetailsDialog';
import { EnemyDetails } from './EnemyDetails';
import { DOUBLE_TAP_MS } from '../screens/useDoubleTap';
import { actionsOn, PlayingOn } from '../state/gameActions.test_support';
import { boardWhere } from '../state/boardWhere.test_support';

const study = instanceId('study');
const ghoul = instanceId('ghoul');
const alder = investigatorId('alder');
const brook = investigatorId('brook');
const plainAct = instanceId('plain_act');

/** The ghoul's details on `table`, as Alder's threat area opens them; `onClose` is a spy. */
const renderGhoulDetails = (table: PlayTable, onClose = vi.fn()) => {
  const enemy = table.board.enemiesEngagedWith(alder).find(({ id }) => id === ghoul);
  if (!enemy) throw new Error('the ghoul is engaged with alder');
  render(
    <PlayingOn table={table}>
      <EnemyDetails board={table.board} enemy={enemy} onClose={onClose} />
    </PlayingOn>,
  );
  return onClose;
};

const group = (name: string) => screen.getByRole('region', { name });

describe('EnemyDetails', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** A ghoul (fight 3, evade 2, 3 health with 1 damage, attack 1 damage and 2 horror) engaged with Alder. */
  const ghoulOnAlder = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withInvestigator(alder, { locationId: study })
    .withInvestigator(brook, { locationId: study })
    .withCard(
      ghoul,
      blankEnemy('ghoul', { fight: 3, evade: 2, health: fixed(3), damage: 1, horror: 2 }),
      engagedWith(alder),
      { tokens: { damage: 1 } },
    );

  it("shows the ghoul's card named after it, with its fight, health left, evade and attack", () => {
    renderGhoulDetails(PlayTable.start(ghoulOnAlder));

    expect(screen.getByRole('dialog', { hidden: true, name: 'ghoul' })).toBeDefined();
    expect(screen.getByText('Engaged with alder')).toBeDefined();
    expect(screen.getByRole('img', { hidden: true, name: 'Fight 3' })).toBeDefined();
    expect(screen.getByRole('img', { hidden: true, name: 'Health 2 of 3' })).toBeDefined();
    expect(screen.getByRole('img', { hidden: true, name: 'Evade 2' })).toBeDefined();
    expect(
      screen.getByRole('img', { hidden: true, name: 'Attack: 1 damage, 2 horror' }),
    ).toBeDefined();
  });

  it('lists its fight, health left of its health and evade on the page', () => {
    renderGhoulDetails(PlayTable.start(ghoulOnAlder));

    const texts = (role: 'term' | 'definition') =>
      screen.getAllByRole(role, { hidden: true }).map((value) => value.textContent);
    expect(texts('term')).toEqual(['Fight', 'Health', 'Evade']);
    expect(texts('definition')).toEqual(['3', '2', '2']);
    // Its health is the 2 points left on the heart, in a ring of its 3, the lost one dark.
    const heart = screen.getByRole('img', { name: '2 / 3', hidden: true });
    expect(heart.textContent).toBe('2');
    expect(heart.querySelectorAll('[data-pips] path')).toHaveLength(3);
    expect(heart.querySelectorAll('[data-pips] [data-taken]')).toHaveLength(1);
  });

  it("writes the ghoul's traits, keywords and victory points on its card", () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study })
        .withCard(
          ghoul,
          blankEnemy('ghoul', {
            traits: [trait('Monster'), trait('Ghoul')],
            keywords: [
              { name: 'hunter' },
              { name: 'retaliate' },
              { name: 'prey', detail: 'Highest [combat]' },
            ],
            victory: 1,
          }),
          engagedWith(alder),
        ),
    );
    renderGhoulDetails(table);

    // The card's lines are paragraphs, which have no role to find them by; the combat icon in
    // the prey line has no text, so it is checked by its name below.
    const text = screen
      .getByRole('dialog', { hidden: true })
      .querySelectorAll('[data-card="enemy"] foreignObject p');
    expect(Array.from(text, (line) => line.textContent)).toEqual([
      'Monster. Ghoul.',
      'Hunter. Retaliate.',
      'Prey – Highest .',
      'Victory 1.',
    ]);
    expect(screen.getByRole('img', { hidden: true, name: 'Combat' })).toBeDefined();
  });

  it("shows the art of the ghoul's card once its picture has loaded", () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study })
        .withCard(
          ghoul,
          blankEnemy('ghoul', { imageSrc: cardImagePath('/bundles/cards/ghoul.png') }),
          engagedWith(alder),
        ),
    );
    renderGhoulDetails(table);
    // The art is decoration, so it has no role to find it by.
    const card = screen.getByRole('dialog', { hidden: true }).querySelector('[data-card="enemy"]');
    const picture = card?.querySelector('image');
    if (!card || !picture) throw new Error("the ghoul's card has no picture");
    const beforeLoading = card.hasAttribute('data-picture');

    // jsdom loads no images, so the test fires the load itself.
    fireEvent.load(picture);

    expect(picture.getAttribute('href')).toBe('https://arkhamdb.com/bundles/cards/ghoul.png');
    expect(beforeLoading).toBe(false);
    expect(card.getAttribute('data-picture')).toBe('shown');
  });

  it.each([
    { ways: [], button: 'Fight · 1 action', prompt: 'decision.fight', left: 2 },
    { ways: [], button: 'Evade · 1 action', prompt: 'decision.evade', left: 2 },
    { ways: ['Ways to fight'], button: 'Fight, no action', prompt: 'decision.fight', left: 3 },
    { ways: ['Ways to evade'], button: 'Evade, no action', prompt: 'decision.evade', left: 3 },
  ])(
    '"$button" (after $ways) on alder\'s turn stays open, leaves the test open and leaves $left actions',
    ({ ways, button, prompt, left }) => {
      const table = PlayTable.start(ghoulOnAlder.withTurnOf(alder));
      const onClose = renderGhoulDetails(table);

      for (const menu of ways)
        fireEvent.click(within(group('Actions')).getByRole('button', { name: menu }));
      // A ⋮'s ways float over the window, outside the pill's group.
      fireEvent.click(screen.getByRole('button', { name: button }));

      expect(onClose).not.toHaveBeenCalled();
      expect(table.board.decisions).toMatchObject([{ prompt, about: 'ghoul', for: alder }]);
      expect(table.board.investigator(alder)).toMatchObject({ actions: left });
    },
  );

  it("fights the ghoul for brook by card effect from the fight's ways, on alder's turn and without an action", () => {
    const table = PlayTable.start(ghoulOnAlder.withTurnOf(alder));
    renderGhoulDetails(table);

    fireEvent.click(within(group('Actions')).getByRole('button', { name: 'Ways to fight' }));
    const ways = screen.getByRole('list', { name: 'Ways to fight' });
    const offered = within(ways)
      .getAllByRole('button')
      .map((button) => button.textContent);
    fireEvent.click(within(ways).getByRole('button', { name: 'Fight by card effect · brook' }));

    expect(offered).toEqual([
      'Fight · 1 action',
      'Fight, no action',
      'Fight by card effect · alder',
      'Fight by card effect · brook',
    ]);
    expect(table.board.decisions).toMatchObject([{ prompt: 'decision.fight', for: brook }]);
    expect(table.board.investigator(alder)).toMatchObject({ actions: 3 });
  });

  describe('on the game screen, which shares the open decision', () => {
    /** The ghoul's details under a game screen whose open decision is `decision`. */
    const ghoulDetailsWith = (
      table: PlayTable,
      setHosted: (hosted: boolean) => void,
      decision?: OpenDecision,
    ) => {
      const enemy = table.board.enemiesEngagedWith(alder).find(({ id }) => id === ghoul);
      if (!enemy) throw new Error('the ghoul is engaged with alder');
      return (
        <DecisionHostContext.Provider value={{ decision, setHosted }}>
          <PlayingOn table={table}>
            <EnemyDetails board={table.board} enemy={enemy} onClose={() => {}} />
          </PlayingOn>
        </DecisionHostContext.Provider>
      );
    };

    it('shows the fight it starts in the same dialog, the ghoul still beside it', () => {
      const table = PlayTable.start(ghoulOnAlder.withTurnOf(alder));
      const setHosted = vi.fn();
      const { rerender } = render(ghoulDetailsWith(table, setHosted));
      const details = screen.getByRole('dialog', { hidden: true, name: 'ghoul' });

      fireEvent.click(within(group('Actions')).getByRole('button', { name: 'Fight · 1 action' }));
      const [fight] = table.board.decisions;
      if (!fight) throw new Error('the fight waits for its result');
      rerender(ghoulDetailsWith(table, setHosted, { view: fight, id: decisionId('the_fight') }));

      expect(setHosted).toHaveBeenCalledWith(true);
      expect(screen.getByRole('dialog', { hidden: true, name: 'Fight ghoul' })).toBe(details);
      expect(within(details).getByRole('img', { hidden: true, name: 'Fight 3' })).toBeDefined();
      expect(within(details).queryByRole('button', { hidden: true, name: 'Close' })).toBeNull();
      // The question can be lowered to reach the table, which has alder's counters.
      expect(within(details).queryByText('Resources')).toBeNull();
    });

    it('leaves a decision that was open before it opened to the screen', () => {
      const table = PlayTable.start(ghoulOnAlder.withTurnOf(alder));
      void actionsOn(table).fight(ghoul);
      const [fight] = table.board.decisions;
      if (!fight) throw new Error('the fight waits for its result');
      const setHosted = vi.fn();

      render(ghoulDetailsWith(table, setHosted, { view: fight, id: decisionId('the_fight') }));

      expect(setHosted).not.toHaveBeenCalled();
      expect(screen.getByRole('dialog', { hidden: true, name: 'ghoul' })).toBeDefined();
    });
  });

  it('marks the fight and evade with two action arrows while each costs alder two, beside the ways that list the free ones', () => {
    const table = PlayTable.start(ghoulOnAlder.withTurnOf(alder));
    const board = boardWhere(table.board, {
      actionCost: (_investigator, _action, cost) => (cost?.free ? 1 : 2),
    });
    const [enemy] = board.enemiesEngagedWith(alder);
    if (!enemy) throw new Error('the ghoul is engaged with alder');
    render(
      <PlayingOn table={table}>
        <EnemyDetails board={board} enemy={enemy} onClose={vi.fn()} />
      </PlayingOn>,
    );

    const offered = within(group('Actions')).getAllByRole('button');
    expect(
      offered.map((button) => [button.getAttribute('aria-label'), button.dataset['actions']]),
    ).toEqual([
      ['Fight · 2 actions', '2'],
      ['Ways to fight', undefined],
      ['Evade · 2 actions', '2'],
      ['Ways to evade', undefined],
    ]);
  });

  it("parleys with the cultist through its card's action on alder's turn, closing first", async () => {
    const cultist = instanceId('cultist');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study })
        .withCard(
          cultist,
          blankEnemy('cultist', { actions: [{ designator: 'parley', effects: [] }] }),
          engagedWith(alder),
        )
        .withTurnOf(alder),
    );
    const onClose = vi.fn();
    const enemy = table.board.enemiesEngagedWith(alder)[0];
    if (!enemy) throw new Error('the cultist is engaged with alder');
    render(
      <PlayingOn table={table}>
        <EnemyDetails board={table.board} enemy={enemy} onClose={onClose} />
      </PlayingOn>,
    );

    fireEvent.click(
      within(group('Card actions')).getByRole('button', { name: 'Parley · cultist' }),
    );
    await act(async () => {});

    expect(onClose).toHaveBeenCalled();
    expect(table.board.investigator(alder)).toMatchObject({ actions: 2 });
  });

  it('offers fight and evade only by their ways, and the card effects, outside an investigator turn', () => {
    renderGhoulDetails(PlayTable.start(ghoulOnAlder));

    const groups = screen.getAllByRole('heading', { level: 3 }).map((title) => title.textContent);
    expect(groups).toEqual(['Actions', 'Adjust', 'Attached']);
    expect(
      within(group('Actions'))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Fight', 'Evade']);
  });

  it("offers brook, at the same location on their turn, fight and engage as actions, but evade of alder's ghoul only by its ways", () => {
    renderGhoulDetails(PlayTable.start(ghoulOnAlder.withTurnOf(brook)));

    const offered = within(group('Actions')).getAllByRole('button');
    expect(
      offered.map((button) => [button.getAttribute('aria-label'), button.dataset['cost']]),
    ).toEqual([
      ['Fight · 1 action', 'action'],
      ['Ways to fight', undefined],
      ['Ways to evade', undefined],
      ['Engage · 1 action', 'action'],
    ]);
  });

  it('closes from its × button', () => {
    const onClose = renderGhoulDetails(PlayTable.start(ghoulOnAlder));

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalled();
  });

  it('deals 1 damage and stays open for the next point', () => {
    const table = PlayTable.start(ghoulOnAlder);
    const onClose = renderGhoulDetails(table);

    fireEvent.click(screen.getByRole('button', { name: 'Deal 1 damage' }));

    expect(onClose).not.toHaveBeenCalled();
    expect(table.board.enemiesEngagedWith(alder)).toMatchObject([{ damage: 2 }]);
  });

  it('shows the resources on the ghoul on its card, and adds one from the bubble a double tap on the card opens', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study })
        .withCard(ghoul, blankEnemy('ghoul'), engagedWith(alder), { tokens: { resource: 1 } }),
    );
    renderGhoulDetails(table);
    // The card's art is decoration, so it has no role to find it by.
    const card = screen.getByRole('dialog', { hidden: true }).querySelector('[data-card="enemy"]');
    if (!card) throw new Error('the dialog draws no ghoul card');
    expect(screen.getByRole('img', { hidden: true, name: '1 resource' })).toBeDefined();

    fireEvent.click(card);
    fireEvent.click(card);
    fireEvent.click(screen.getByRole('button', { hidden: true, name: 'Add a resource' }));
    // A single tap in the bubble must not reach the card, whose tap opens the zoom after a pause.
    await new Promise((resolve) => setTimeout(resolve, DOUBLE_TAP_MS + 50));

    expect(table.board.tokensOn(ghoul).resource).toBe(2);
    expect(screen.queryByRole('link', { hidden: true, name: 'Open on ArkhamDB' })).toBeNull();
  });

  it.each([
    { button: 'Disengage', enemies: [{ name: 'ghoul', at: 'study' }] },
    { button: 'Defeat', enemies: [] },
  ])('"$button" closes and leaves the enemies $enemies', ({ button, enemies }) => {
    const table = PlayTable.start(ghoulOnAlder);
    const onClose = renderGhoulDetails(table);

    fireEvent.click(screen.getByRole('button', { name: button }));

    expect(onClose).toHaveBeenCalled();
    expect(table.board.enemies).toMatchObject(enemies);
    expect(table.board.enemiesEngagedWith(alder)).toEqual([]);
  });

  it('offers damage, disengage and defeat first, then the card effects for alder, whom the ghoul is engaged with, and brook, who shares the study', () => {
    renderGhoulDetails(PlayTable.start(ghoulOnAlder));

    const offered = within(group('Adjust')).getAllByRole('button');
    expect(offered.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Deal 1 damage',
      'Disengage',
      'Defeat',
      'Mark evaded by alder',
      'Engages brook',
      'Discard ghoul',
      'Move ghoul to…',
      'Put a reminder on ghoul',
      'Exhaust',
    ]);
  });

  describe('on a phone', () => {
    beforeEach(() => {
      // jsdom has no media queries, so the details are told they are on a phone.
      vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
    });
    afterEach(() => vi.unstubAllGlobals());

    it('keeps damage, disengage and defeat in the Adjust group, the rest behind ⋮ More', () => {
      renderGhoulDetails(PlayTable.start(ghoulOnAlder));

      const offered = within(group('Adjust')).getAllByRole('button');
      expect(offered.map((button) => button.getAttribute('aria-label'))).toEqual([
        'Deal 1 damage',
        'Disengage',
        'Defeat',
        'More ways to adjust ghoul',
      ]);
    });

    it('opens the evade and engage effects, Move to, Remind and Exhaust on the ⋮ More tray', () => {
      renderGhoulDetails(PlayTable.start(ghoulOnAlder));

      fireEvent.click(screen.getByRole('button', { name: 'More ways to adjust ghoul' }));

      const tray = screen.getByRole('complementary', { name: 'More ways to adjust ghoul' });
      expect(
        within(tray)
          .getAllByRole('button')
          .map((button) => button.getAttribute('aria-label')),
      ).toEqual([
        'Mark evaded by alder',
        'Engages brook',
        'Discard ghoul',
        'Move ghoul to…',
        'Put a reminder on ghoul',
        'Exhaust',
      ]);
    });

    it('turns the page to the Remind form from the ⋮ More tray, which it puts away meanwhile', () => {
      renderGhoulDetails(PlayTable.start(ghoulOnAlder));

      fireEvent.click(screen.getByRole('button', { name: 'More ways to adjust ghoul' }));
      fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on ghoul' }));

      expect(screen.getByRole('radio', { name: 'Your own words' })).toBeDefined();
      expect(screen.queryByRole('complementary', { name: 'More ways to adjust ghoul' })).toBeNull();
    });
  });

  it('"Mark evaded by alder" closes and leaves the ghoul exhausted and unengaged, without a test', () => {
    const table = PlayTable.start(ghoulOnAlder);
    const onClose = renderGhoulDetails(table);

    fireEvent.click(screen.getByRole('button', { name: 'Mark evaded by alder' }));

    expect(onClose).toHaveBeenCalled();
    expect(table.board.enemies).toMatchObject([{ name: 'ghoul', exhausted: true }]);
    expect(table.board.enemiesEngagedWith(alder)).toEqual([]);
    expect(table.board.decisions).toEqual([]);
  });

  it('"Engages brook" moves the ghoul to brook and stays open', () => {
    const table = PlayTable.start(ghoulOnAlder);
    const onClose = renderGhoulDetails(table);

    fireEvent.click(screen.getByRole('button', { name: 'Engages brook' }));

    expect(onClose).not.toHaveBeenCalled();
    expect(table.board.enemies).toMatchObject([{ name: 'ghoul', engagedWith: brook }]);
  });

  it('"Exhaust" leaves the ghoul engaged with alder, and then offers "Ready" in its place', () => {
    const table = PlayTable.start(ghoulOnAlder);
    renderGhoulDetails(table);

    fireEvent.click(screen.getByRole('button', { name: 'Exhaust' }));
    cleanup();
    renderGhoulDetails(table);

    expect(table.board.enemies).toMatchObject([
      { name: 'ghoul', engagedWith: alder, exhausted: true },
    ]);
    expect(screen.getByRole('button', { name: 'Ready' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Exhaust' })).toBeNull();
  });

  it.each([
    {
      who: 'alder may evade it but not engage it',
      evade: [alder],
      engage: [],
      evades: true,
      engages: false,
    },
    {
      who: 'alder may engage it but not evade it',
      evade: [],
      engage: [alder],
      evades: false,
      engages: true,
    },
  ])(
    'offers the card effects on the ghoul the board names: $who',
    ({ evade, engage, evades, engages }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withCard(ghoul, blankEnemy('ghoul'), atLocation(study)),
      );
      const board = boardWhere(table.board, {
        enemyCardEffects: () => ({ evade, engage, swap: [] }),
      });
      const enemy = table.board.enemiesAt(study).find(({ id }) => id === ghoul);
      if (!enemy) throw new Error('the ghoul is in the study');
      render(
        <PlayingOn table={table}>
          <EnemyDetails board={board} enemy={enemy} onClose={vi.fn()} />
        </PlayingOn>,
      );

      expect(screen.queryByRole('button', { name: 'Mark evaded by alder' }) !== null).toBe(evades);
      expect(screen.queryByRole('button', { name: 'Engages alder' }) !== null).toBe(engages);
    },
  );

  it('swaps brook in the hall with the ghoul in the study, as Ethereal Slip does', async () => {
    const hall = instanceId('hall');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alder, { locationId: study })
        .withInvestigator(brook, { locationId: hall })
        .withCard(ghoul, blankEnemy('ghoul'), engagedWith(alder)),
    );
    const onClose = renderGhoulDetails(table);

    fireEvent.click(screen.getByRole('button', { name: 'Ways to swap places' }));
    const ways = screen.getByRole('list', { name: 'Ways to swap places' });
    expect(
      within(ways)
        .getAllByRole('button')
        .map((way) => way.textContent),
    ).toEqual(['Swap places with brook']);
    fireEvent.click(within(ways).getByRole('button', { name: 'Swap places with brook' }));
    await act(async () => {});

    expect(onClose).toHaveBeenCalled();
    expect(table.board.investigatorsAt(study).map(({ id }) => id)).toEqual([alder, brook]);
    expect(table.board.enemiesAt(hall).map(({ id, engagedWith }) => ({ id, engagedWith }))).toEqual(
      [{ id: ghoul, engagedWith: undefined }],
    );
  });

  it.each([
    { menu: [], button: 'Discard ghoul', pile: encounterDiscard },
    // No card of this table names the act's underside, so More places opens it.
    {
      menu: ['Move ghoul to…', 'More places…'],
      button: 'Beneath the act',
      pile: beneath(plainAct),
    },
  ])(
    'with plain_act in play, takes the ghoul off the map into $pile.kind on $button and closes',
    async ({ menu, button, pile }) => {
      const table = PlayTable.start(ghoulOnAlder.withAct(plainAct, blankAct('plain_act')));
      const onClose = renderGhoulDetails(table);

      for (const opener of menu) fireEvent.click(screen.getByRole('button', { name: opener }));
      fireEvent.click(screen.getByRole('button', { name: button }));
      await act(async () => {});

      expect(onClose).toHaveBeenCalled();
      expect(table.board.cardsIn(pile).map((card) => card.name)).toEqual(['ghoul']);
      expect(table.board.enemies).toEqual([]);
    },
  );
});
