// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  optionId,
  addReminder,
  blankAct,
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardImagePath,
  dealDamageTo,
  decisionId,
  skillTestDecision,
  engagedWith,
  explorationDeck,
  exploreAction,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  perInvestigator,
  placeCluesOnSelf,
  playAreaOf,
  PlayTable,
  resignAction,
  threatAreaOf,
} from '@arkham/engine';
import type { InstanceId } from '@arkham/engine';
import { range } from '@arkham/util';
import { initI18n } from '../i18n';
import { InvestigatorBar } from './InvestigatorBar';
import { DOUBLE_TAP_MS } from '../screens/useDoubleTap';
import { tapOnce } from '../screens/useDoubleTap.test_support';
import { textLength } from './InvestigatorCard';
import { PlayingOn } from '../state/gameActions.test_support';
import { investigatorWhere, locationWhere } from '../state/boardWhere.test_support';

const study = instanceId('study');
const alder = investigatorId('alder');
const brook = investigatorId('brook');

const panel = (name: string) => screen.getByRole('region', { name });

/**
 * The counters of `name`'s panel as [label, value] pairs, in the order the panel shows them: the
 * value as read out, the name of health's and sanity's printed symbol or else the token's number.
 */
const countersOf = (name: string) =>
  within(panel(name))
    .getAllByRole('term')
    .map((term) => {
      const value = term.nextElementSibling;
      const printed = value?.querySelector('[role="img"]');
      return [
        term.textContent,
        printed ? printed.getAttribute('aria-label') : value?.querySelector('data')?.textContent,
      ];
    });

describe('InvestigatorBar', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('shows a panel per investigator with health and sanity left, clues, resources and doom', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, {
          locationId: study,
          health: 7,
          sanity: 6,
          tokens: { damage: 3, horror: 1, clue: 2, resource: 4, doom: 1 },
        })
        .withInvestigator(brook, { locationId: study }),
    );

    render(
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} />
      </PlayingOn>,
    );

    expect(within(panel('alder')).getByRole('heading', { name: 'alder' })).toBeTruthy();
    expect(countersOf('alder')).toEqual([
      ['Health', '4/7'],
      ['Sanity', '5/6'],
      ['Clues', '2'],
      // Resources are shortened to fit their column, the full name as the title.
      ['Res.', '4'],
      ['Doom', '1'],
    ]);
    expect(countersOf('brook').map(([label]) => label)).not.toContain('Doom');
    expect(within(panel('alder')).getByTitle('Resources').textContent).toBe('Res.');
  });

  it('shows the skull key alder controls beside where they are, and no key on brook', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study })
        .withInvestigator(brook, { locationId: study })
        .withSetAsideKeys(['skull']),
    );
    table.play({
      type: 'MoveKey',
      key: 'skull',
      to: { kind: 'investigator', investigatorId: alder },
    });

    render(
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} />
      </PlayingOn>,
    );

    expect(within(panel('alder')).getByRole('img', { name: 'Skull key' })).toBeTruthy();
    expect(within(panel('brook')).queryByRole('img', { name: 'Skull key' })).toBeNull();
  });

  it.each([
    { stat: 'Health', name: '4/7', left: '4', pips: 7, greyed: 3 },
    { stat: 'Sanity', name: '5/6', left: '5', pips: 6, greyed: 1 },
  ])(
    'draws $stat on the whole card as it prints it, $left left on its symbol in a ring of $pips pips, $greyed greyed',
    ({ stat, name, left, pips, greyed }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'))
          .withInvestigator(alder, {
            locationId: study,
            health: 7,
            sanity: 6,
            tokens: { damage: 3, horror: 1 },
          }),
      );
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} whole />
        </PlayingOn>,
      );

      const symbol = within(panel('alder')).getByRole('img', { name });
      expect(symbol.closest('[data-stat]')?.querySelector('dt')?.textContent).toBe(stat);
      expect(symbol.querySelector('data')?.textContent).toBe(left);
      expect(symbol.querySelectorAll('[data-pips] path')).toHaveLength(pips);
      expect(symbol.querySelectorAll('[data-pips] [data-taken]')).toHaveLength(greyed);
    },
  );

  it('marks the health left on its token when damage is taken', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study, health: 7, tokens: { damage: 3 } }),
    );
    const bar = () => (
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} />
      </PlayingOn>
    );
    const { rerender } = render(bar());

    table.takeDamage(alder, 1);
    rerender(bar());

    const health = within(panel('alder')).getByRole('img', { name: '3/7' });
    expect(health.querySelector('data')?.dataset.delta).toBe('−1');
  });

  it('shows the four skills in the printed order, each named for screen readers', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, {
          locationId: study,
          skills: { willpower: 4, intellect: 3, combat: 1, agility: 2 },
        }),
    );

    render(
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} />
      </PlayingOn>,
    );

    const skills = within(within(panel('alder')).getByRole('list', { name: 'Skills' }))
      .getAllByRole('button')
      .map((skill) => [skill.getAttribute('aria-label'), skill.textContent]);
    expect(skills).toEqual([
      ['Willpower 4', '4'],
      ['Intellect 3', '3'],
      ['Combat 1', '1'],
      ['Agility 2', '2'],
    ]);
  });

  it('shows a boosted skill in green beside its printed value, struck', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, {
          locationId: study,
          skills: { willpower: 4, intellect: 3, combat: 1, agility: 2 },
        }),
    );
    table.play({
      type: 'ManualAdjust',
      adjustment: { kind: 'skillBoost', investigatorId: alder, skill: 'combat', delta: 2 },
    });

    render(
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} />
      </PlayingOn>,
    );

    const combat = within(panel('alder')).getByRole('button', { name: 'Combat 3, boosted +2' });
    expect(combat.querySelector('s')?.textContent).toBe('1');
    const now = combat.querySelector('data');
    expect(now?.textContent).toBe('3');
    expect(now?.dataset.change).toBe('helps');
  });

  it('strikes the printed skill, not the boosted one, when a card in the threat area lowers it', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, {
          locationId: study,
          skills: { willpower: 4, intellect: 3, combat: 3, agility: 2 },
        })
        .withCard(
          instanceId('dread'),
          blankTreachery('dread', {
            modifiers: [
              { value: 'willpower', of: 'threatArea', by: -1 },
              { value: 'combat', of: 'threatArea', by: -1 },
            ],
          }),
          threatAreaOf(alder),
        ),
    );
    table.play({
      type: 'ManualAdjust',
      adjustment: { kind: 'skillBoost', investigatorId: alder, skill: 'combat', delta: 1 },
    });

    render(
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} />
      </PlayingOn>,
    );

    const willpower = within(panel('alder')).getByRole('button', { name: 'Willpower 3' });
    expect(willpower.querySelector('s')?.textContent).toBe('4');
    expect(willpower.querySelector('data')?.dataset.change).toBe('hurts');
    // The boost makes up for the card, so the skill is the printed 3 again.
    const combat = within(panel('alder')).getByRole('button', { name: 'Combat 3, boosted +1' });
    expect(combat.textContent).toBe('3');
  });

  it('shows the card picture once it has loaded, landscape like the card', async () => {
    // jsdom loads no images: the probe the picture hook reads an SVG picture's shape with
    // loads at once, at the size of a landscape scan.
    vi.stubGlobal(
      'Image',
      class {
        naturalWidth = 419;
        naturalHeight = 300;
        onload: (() => void) | null = null;
        set src(_url: string) {
          queueMicrotask(() => this.onload?.());
        }
      },
    );
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, {
          locationId: study,
          imageSrc: cardImagePath('/bundles/cards/alder.png'),
        }),
    );
    render(
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} whole />
      </PlayingOn>,
    );
    // The face is decorative (`aria-hidden`), so its picture has no role to find it by.
    const card = within(panel('alder')).getByRole('article');
    const picture = card.querySelector('svg[data-face="investigator"] image');
    if (!picture) throw new Error("alder's card has no picture");
    const beforeLoading = card.hasAttribute('data-picture');

    // jsdom loads no images, so the test fires the load itself.
    await act(async () => {
      fireEvent.load(picture);
      await Promise.resolve();
    });

    expect(picture.getAttribute('href')).toBe('https://arkhamdb.com/bundles/cards/alder.png');
    expect(beforeLoading).toBe(false);
    expect(card.getAttribute('data-picture')).toBe('shown');
  });

  it('holds the printed heart and brain pictures for the card pictures style to show', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study }),
    );
    render(
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} whole />
      </PlayingOn>,
    );
    const card = within(panel('alder')).getByRole('article');

    const heart = card.querySelector('[data-stat="health"] [data-printed-art]');
    const brain = card.querySelector('[data-stat="sanity"] [data-printed-art]');

    expect(heart?.getAttribute('href')).toMatch(/printed_heart\.png$/);
    expect(brain?.getAttribute('href')).toMatch(/printed_brain\.png$/);
  });

  describe('the line on their round', () => {
    const atStudy = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alder, { locationId: study })
      .withInvestigator(brook, { locationId: study });

    it.each([
      {
        situation: 'their turn',
        table: () => PlayTable.start(atStudy.withTurnOf(alder)),
        line: 'Turn · study',
      },
      {
        situation: 'another turn',
        table: () => PlayTable.start(atStudy.withTurnOf(brook)),
        line: 'study',
      },
      {
        situation: 'their turn taken',
        table: () => {
          const table = PlayTable.start(atStudy.withTurnOf(alder));
          table.endTurn(alder);
          return table;
        },
        line: 'Turn taken · study',
      },
    ])('says where alder is on $situation', ({ table, line }) => {
      const played = table();

      render(
        <PlayingOn table={played}>
          <InvestigatorBar board={played.board} />
        </PlayingOn>,
      );

      expect(within(panel('alder')).getByText(line)).toBeTruthy();
    });

    it('shows alder’s changed hand size as a counter on her card, and none for brook at the printed 8', () => {
      const shackles = instanceId('shackles');
      const table = PlayTable.start(
        atStudy.withCard(
          shackles,
          blankTreachery('shackles', {
            modifiers: [{ value: 'handSize', of: 'threatArea', by: -2 }],
          }),
          threatAreaOf(alder),
        ),
      );

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      expect(within(panel('alder')).getByRole('img', { name: 'Hand size 6' })).toBeTruthy();
      expect(within(panel('brook')).queryByRole('img', { name: /Hand size/ })).toBeNull();
    });

    it.each([
      { status: 'defeated' as const, line: 'Defeated' },
      { status: 'resigned' as const, line: 'Resigned' },
    ])(
      'says alder is $status instead of where, and keeps their counters still',
      ({ status, line }) => {
        const table = PlayTable.start(
          newGame()
            .withLocation(study, blankLocation('study'))
            .withInvestigator(alder, { status, health: 7, tokens: { damage: 2 } }),
        );

        render(
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>,
        );
        const health = within(panel('alder')).getByRole('img', { name: '5/7' });
        fireEvent.click(health);
        fireEvent.click(health);

        expect(within(panel('alder')).getByText(line)).toBeTruthy();
        expect(screen.queryByRole('complementary', { name: /^alder · / })).toBeNull();
      },
    );

    it('says when alder is at no location', () => {
      const table = PlayTable.start(newGame().withInvestigator(alder));

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      expect(within(panel('alder')).getByText('Not at a location')).toBeTruthy();
    });
  });

  it("prints the subname and class on the investigator's whole card, looked up by its code", () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study }),
    );

    render(
      <PlayingOn table={table}>
        <InvestigatorBar
          board={table.board}
          whole
          printed={(code) =>
            code === 'alder' ? { subname: 'The Tester', factionCode: 'guardian' } : undefined
          }
        />
      </PlayingOn>,
    );

    const card = within(panel('alder')).getByRole('article');
    // The class shows only on the decorative face, which has no role to find it by.
    expect(within(card).getByText('The Tester')).toBeTruthy();
    expect(card.querySelector('[data-class-icon]')?.getAttribute('data-class-icon')).toBe(
      'guardian',
    );
  });

  it('opens the whole card from a tap on the art, its traits, abilities and flavour on its notebook page', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study }),
    );
    render(
      <PlayingOn table={table}>
        <InvestigatorBar
          board={table.board}
          printed={() => ({
            factionCode: 'guardian',
            traits: 'Tester. Hero.',
            text: '[reaction] After you pass a test: gain 1 resource.\n<b>Forced</b> – Nothing.',
            flavor: 'It always works in the tests.',
          })}
        />
      </PlayingOn>,
    );

    fireEvent.click(within(panel('alder')).getByRole('button', { name: "Show alder's card" }));

    const card = screen.getByRole('dialog', { name: 'alder' });
    // The page is a plain block of the card's paragraphs, with no role of its own; each symbol
    // reads as its name in braces.
    for (const icon of card.querySelectorAll('[data-page] [role="img"]')) {
      icon.textContent = `{${icon.getAttribute('aria-label') ?? ''}}`;
    }
    const page = Array.from(card.querySelectorAll('[data-page] > *'), (part) => part.textContent);
    expect(page).toEqual([
      'Tester. Hero.',
      '{Reaction} After you pass a test: gain 1 resource.',
      'Forced – Nothing.',
      'It always works in the tests.',
    ]);
  });

  it.each([
    { size: 'short', text: 'x'.repeat(200) },
    { size: 'long', text: 'x'.repeat(300) },
    { size: 'longest', text: 'x'.repeat(450) },
  ])('sets a page of $text.length characters in its $size size', ({ size, text }) => {
    expect(textLength({ factionCode: 'seeker', text })).toBe(size);
  });

  it("shows alder as his portrait in his class's colours, with the picture of his card in it", () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, {
          locationId: study,
          imageSrc: cardImagePath('/bundles/cards/alder.png'),
        }),
    );
    render(
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} printed={() => ({ factionCode: 'guardian' })} />
      </PlayingOn>,
    );

    const portrait = within(panel('alder')).getByRole('article');
    expect(portrait.dataset).toMatchObject({ shape: 'portrait', class: 'guardian' });
    expect(portrait.querySelector('picture img')?.getAttribute('src')).toBe(
      'https://arkhamdb.com/bundles/cards/alder.png',
    );
  });

  it("shows the whole card in the panel on the phone's expanded bar, its page text with it", () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study }),
    );
    render(
      <PlayingOn table={table}>
        <InvestigatorBar
          board={table.board}
          whole
          printed={() => ({ factionCode: 'guardian', traits: 'Tester. Hero.' })}
        />
      </PlayingOn>,
    );

    const card = panel('alder').querySelector('[data-card="investigator"]');
    expect(card?.getAttribute('data-shape')).toBe('full');
    expect(card?.querySelector('[data-page]')?.textContent).toBe('Tester. Hero.');
    expect(within(panel('alder')).queryByRole('button', { name: "Show alder's card" })).toBeNull();
  });

  it("opens the picture of alder's card full screen from its art on the phone's expanded bar", () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study }),
    );
    render(
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} whole printed={() => undefined} />
      </PlayingOn>,
    );

    fireEvent.click(within(panel('alder')).getByRole('button', { name: 'Read alder' }));

    expect(screen.getByRole('dialog', { name: 'alder' }).dataset.dialog).toBe('card-zoom');
  });

  describe('the lead marker', () => {
    const alderAndBrook = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { actions: [resignAction()] }), {
            revealed: true,
          })
          .withInvestigator(alder, { locationId: study })
          .withInvestigator(brook, { locationId: study }),
      );

    /** The markers before where `name` is, by what they say. */
    // The markers open the status line under the card, which has no role to find it by.
    const markersOf = (name: string) =>
      Array.from(panel(name).querySelectorAll('[data-whereabouts] [role="img"]'), (marker) =>
        marker.getAttribute('aria-label'),
      );

    it.each([
      {
        situation: 'on Brook’s turn, Alder leading',
        table: () => {
          const table = alderAndBrook();
          table.nextPhase();
          table.startTurn(brook);
          return table;
        },
        alderMarkers: ['Lead investigator'],
        brookMarkers: [],
      },
      {
        situation: 'once Alder has resigned, leaving the lead to Brook',
        table: () => {
          const table = alderAndBrook();
          table.nextPhase();
          table.startTurn(alder);
          table.useCardAction(alder, study);
          return table;
        },
        alderMarkers: [],
        brookMarkers: ['Lead investigator'],
      },
    ])('marks $situation', ({ table, alderMarkers, brookMarkers }) => {
      const played = table();

      render(
        <PlayingOn table={played}>
          <InvestigatorBar board={played.board} />
        </PlayingOn>,
      );

      expect(markersOf('alder')).toEqual(alderMarkers);
      expect(markersOf('brook')).toEqual(brookMarkers);
    });

    it('adds a bookmark after the lead marker on alder, whom 2 reminders lie on, and none on brook', () => {
      const table = alderAndBrook();
      table.play(
        addReminder({ on: { investigator: alder }, text: 'No resources', ends: 'scenario' }),
      );
      table.play(addReminder({ on: { investigator: alder }, text: 'Cursed', ends: 'scenario' }));

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      expect(markersOf('alder')).toEqual(['Lead investigator', '2 reminders']);
      expect(markersOf('brook')).toEqual([]);
    });
  });

  describe('the focused panel, swiped to on a phone', () => {
    const alderAndBrook = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withInvestigator(brook, { locationId: study }),
      );

    /** The names on the panels the phone shows (`data-focus`). */
    const focused = () =>
      screen
        .getAllByRole('region')
        .filter((region) => region.hasAttribute('data-focus'))
        .map((region) => within(region).getByRole('heading').textContent);

    // jsdom has no IntersectionObserver: this one records what each panel watches, so a test
    // can say which panel the players swiped into view.
    const watching = new Map<Element, IntersectionObserverCallback>();
    beforeEach(() => {
      watching.clear();
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(private readonly callback: IntersectionObserverCallback) {}
          observe(panel: Element) {
            watching.set(panel, this.callback);
          }
          disconnect() {}
        },
      );
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const swipeTo = (name: string) =>
      act(() => {
        const shown = panel(name);
        watching.get(shown)?.(
          [{ target: shown, isIntersecting: true } as unknown as IntersectionObserverEntry],
          {} as IntersectionObserver,
        );
      });

    /** The compact view's bar, a row of panels to swipe between (its `onOpen`). */
    const phoneBar = (table: PlayTable) => (
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} onOpen={() => {}} />
      </PlayingOn>
    );

    it.each([
      {
        situation: 'outside a turn, the lead investigator Alder',
        turnOf: undefined,
        shown: 'alder',
      },
      { situation: 'on Brook’s turn, Brook', turnOf: brook, shown: 'brook' },
    ])('focuses $situation', ({ turnOf, shown }) => {
      const table = alderAndBrook();
      if (turnOf) {
        table.nextPhase();
        table.startTurn(turnOf);
      }

      render(phoneBar(table));

      expect(focused()).toEqual([shown]);
    });

    it('focuses the investigator swiped into view, until the turn changes', () => {
      const table = alderAndBrook();
      table.nextPhase();
      table.startTurn(alder);
      const { rerender } = render(phoneBar(table));

      swipeTo('brook');
      const afterSwipe = focused();
      table.endTurn(alder);
      table.startTurn(brook);
      table.endTurn(brook);
      rerender(phoneBar(table));

      expect(afterSwipe).toEqual(['brook']);
      expect(focused()).toEqual(['alder']);
    });

    it('brings the turn investigator back to the front when their turn comes round again', () => {
      const table = alderAndBrook();
      table.nextPhase();
      table.startTurn(alder);
      const { rerender } = render(phoneBar(table));

      swipeTo('brook');
      table.endTurn(alder);
      table.startTurn(brook);
      table.endTurn(brook);
      table.nextPhase();
      table.nextPhase();
      table.nextPhase();
      table.nextPhase();
      table.startTurn(alder);
      rerender(phoneBar(table));

      expect(table.board.round).toBe(2);
      expect(focused()).toEqual(['alder']);
    });

    it('tells onFocus the investigator in view, at first and after a swipe', () => {
      const table = alderAndBrook();
      const onFocus = vi.fn();
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} onOpen={() => {}} onFocus={onFocus} />
        </PlayingOn>,
      );

      swipeTo('brook');

      expect(onFocus.mock.calls).toEqual([[alder], [brook]]);
    });

    it("dots each panel with its seat in the row, brook's second of two filled on brook's panel", () => {
      render(phoneBar(alderAndBrook()));

      const dots = panel('brook').querySelector('ol[data-dots]')?.querySelectorAll('li');
      expect([...(dots ?? [])].map((dot) => dot.hasAttribute('data-current'))).toEqual([
        false,
        true,
      ]);
    });

    it('keeps the focus on a wider screen, whose panels all show', () => {
      const table = alderAndBrook();
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      swipeTo('brook');

      expect(watching.size).toBe(0);
      expect(focused()).toEqual(['alder']);
    });
  });

  describe('the one panel off the phone, the others as portraits', () => {
    const alderAndBrook = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withInvestigator(brook, { locationId: study }),
      );
    const dockedBar = (table: PlayTable) => (
      <PlayingOn table={table}>
        <InvestigatorBar board={table.board} docked />
      </PlayingOn>
    );
    /** The names on the panels shown. */
    const panels = () =>
      screen
        .getAllByRole('region')
        .map((region) => within(region).getByRole('heading').textContent);
    /** The names of the portraits of the others. */
    const portraits = () =>
      within(screen.getByRole('navigation', { name: 'Other investigators' }))
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label'));

    it('shows brook, whose turn it is, and alder as a portrait', () => {
      const table = alderAndBrook();
      table.nextPhase();
      table.startTurn(brook);

      render(dockedBar(table));

      expect(panels()).toEqual(['brook']);
      expect(portraits()).toEqual(['Show alder']);
    });

    it("brings brook's panel to the front on a tap, until alder's turn ends", () => {
      const table = alderAndBrook();
      table.nextPhase();
      table.startTurn(alder);
      const { rerender } = render(dockedBar(table));

      fireEvent.click(screen.getByRole('button', { name: 'Show brook' }));

      expect(panels()).toEqual(['brook']);
      expect(portraits()).toEqual(['Show alder']);

      table.endTurn(alder);
      rerender(dockedBar(table));

      expect(panels()).toEqual(['alder']);
    });

    it("counts the ghoul engaged with brook on brook's portrait", () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withInvestigator(brook, { locationId: study })
          .withCard(instanceId('ghoul'), blankEnemy('ghoul_minion'), engagedWith(brook)),
      );

      render(dockedBar(table));

      expect(portraits()).toEqual(['Show brook, 1 card in the threat area']);
    });

    it('shows no portraits in a solo game', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study }),
      );

      render(dockedBar(table));

      expect(screen.queryByRole('navigation')).toBeNull();
    });
  });

  describe('the − / + bubble a double tap opens on a counter', () => {
    // Alder has 2 damage of 7 health, 2 horror of 6 sanity, 1 clue and 3 resources, in the
    // revealed study, which holds 2 clues.
    const alderInStudy = newGame()
      .withLocation(study, blankLocation('study', { clues: perInvestigator(2) }), {
        revealed: true,
      })
      .withInvestigator(alder, {
        locationId: study,
        health: 7,
        sanity: 6,
        tokens: { damage: 2, horror: 2, clue: 1, resource: 3 },
      });
    const bubble = () => screen.getByRole('complementary', { name: /^alder · / });
    const doubleTap = (counter: HTMLElement) => {
      fireEvent.click(counter);
      fireEvent.click(counter);
    };

    it.each([
      { counter: '5/7', button: 'Take damage', stat: 'damage', after: 3 },
      { counter: '5/7', button: 'Heal damage', stat: 'damage', after: 1 },
      { counter: '4/6', button: 'Take horror', stat: 'horror', after: 3 },
      { counter: '4/6', button: 'Heal horror', stat: 'horror', after: 1 },
      { counter: '1', button: 'Take a clue from their location', stat: 'clues', after: 2 },
      { counter: '1', button: 'Place a clue on their location', stat: 'clues', after: 0 },
      { counter: '3', button: 'Spend a resource', stat: 'resources', after: 2 },
      { counter: '3', button: 'Gain a resource', stat: 'resources', after: 4 },
    ] as const)(
      'on the counter "$counter", "$button" leaves alder with $after $stat',
      async ({ counter, button, stat, after }) => {
        const table = PlayTable.start(alderInStudy);
        render(
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>,
        );

        doubleTap(within(panel('alder')).getByRole('img', { name: counter }));
        fireEvent.click(within(bubble()).getByRole('button', { name: button }));

        await expect.poll(() => table.board.investigator(alder)[stat]).toBe(after);
      },
    );

    it.each([
      { stat: 'health', off: 'Heal damage' },
      { stat: 'sanity', off: 'Heal horror' },
      { stat: 'resources', off: 'Spend a resource' },
    ])('turns "$off" off on the $stat counter, which holds none', ({ stat, off }) => {
      // Alder has taken no damage or horror and holds no resource or clue.
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'))
          .withInvestigator(alder, {
            locationId: study,
            health: 7,
            sanity: 6,
            tokens: { resource: 0 },
          }),
      );
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      const counter = panel('alder').querySelector<HTMLElement>(`[data-stat="${stat}"] dd > *`);
      if (!counter) throw new Error(`alder has no ${stat} counter`);
      doubleTap(counter);

      expect(within(bubble()).getByRole('button', { name: off })).toHaveProperty('disabled', true);
    });

    it.each([
      { counter: '1', button: 'Take a clue from their location', off: true },
      { counter: '1', button: 'Place a clue on their location', off: true },
      { counter: '3', button: 'Spend a resource', off: false },
      { counter: '4/6', button: 'Take horror', off: false },
    ])(
      'while the game asks alder something, "$button" on the counter "$counter" is off: $off, as only payments are taken then',
      ({ counter, button, off }) => {
        const table = PlayTable.start(alderInStudy);
        table.play({
          type: 'RequestDecision',
          decision: {
            id: decisionId('pick_reward'),
            kind: 'chooseOption',
            prompt: 'Pick a reward',
            decider: { kind: 'investigator', investigatorId: alder },
            options: [{ id: optionId('nothing'), label: 'Nothing', commands: [] }],
          },
        });
        render(
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>,
        );

        doubleTap(within(panel('alder')).getByRole('img', { name: counter }));

        expect(within(bubble()).getByRole('button', { name: button })).toHaveProperty(
          'disabled',
          off,
        );
      },
    );

    it('in the player windows of a skill test alder makes, takes a clue from his location', () => {
      const table = PlayTable.start(alderInStudy);
      table.play({
        type: 'RequestDecision',
        decision: skillTestDecision(
          {
            id: decisionId('test_willpower'),
            prompt: 'Test willpower',
            decider: { kind: 'investigator', investigatorId: alder },
            test: { skill: 'willpower', difficulty: 2 },
          },
          { onPass: [], onFail: [] },
        ),
      });
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      doubleTap(within(panel('alder')).getByRole('img', { name: '1' }));

      expect(
        within(bubble()).getByRole('button', { name: 'Take a clue from their location' }),
      ).toHaveProperty('disabled', false);
    });

    it('keeps its buttons off while a step is queued', () => {
      const table = PlayTable.start(alderInStudy);
      const { rerender } = render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );
      doubleTap(within(panel('alder')).getByRole('img', { name: '3' }));

      rerender(
        <PlayingOn table={table} busy>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      const on = within(bubble())
        .getAllByRole('button')
        .filter((button) => !(button as HTMLButtonElement).disabled);
      expect(on).toEqual([]);
    });

    it('is titled with whose counter it changes', () => {
      const table = PlayTable.start(alderInStudy);
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      doubleTap(within(panel('alder')).getByRole('img', { name: '5/7' }));

      expect(within(bubble()).getByRole('heading').textContent).toBe('alder · Health');
    });

    it.each([
      { button: 'Raise the Combat boost', boosts: { combat: 1 } },
      { button: 'Lower the Combat boost', boosts: { combat: -1 } },
    ])('on the Combat skill, "$button" leaves alder with $boosts', async ({ button, boosts }) => {
      const table = PlayTable.start(alderInStudy);
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      doubleTap(within(panel('alder')).getByRole('button', { name: /^Combat/ }));
      fireEvent.click(
        within(screen.getByRole('complementary', { name: 'alder · Combat boost' })).getByRole(
          'button',
          { name: button },
        ),
      );

      await expect.poll(() => table.board.investigator(alder).boosts).toEqual(boosts);
    });

    it('opens the skill test on a single tap on a skill, once no second tap came', () => {
      const table = PlayTable.start(alderInStudy);
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      fireEvent.click(within(panel('alder')).getByRole('button', { name: /^Combat/ }));
      const beforeTheWait = screen.queryByRole('dialog');
      act(() => vi.advanceTimersByTime(DOUBLE_TAP_MS));
      vi.useRealTimers();

      expect(beforeTheWait).toBeNull();
      expect(screen.getByRole('dialog')).toBeTruthy();
      expect(screen.queryByRole('complementary')).toBeNull();
    });

    it('opens on a double tap only, not on a single tap', () => {
      const table = PlayTable.start(alderInStudy);
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      fireEvent.click(within(panel('alder')).getByRole('img', { name: '3' }));

      expect(screen.queryByRole('complementary', { name: /^alder · / })).toBeNull();
    });

    it.each([
      { counter: '5/7', button: 'Take damage', after: '4' },
      { counter: '4/6', button: 'Take horror', after: '3' },
      { counter: '1', button: 'Take a clue from their location', after: '2' },
      { counter: '3', button: 'Gain a resource', after: '4' },
    ])(
      'stays open on the whole card after "$button", showing $after for the next step',
      async ({ counter, button, after }) => {
        const table = PlayTable.start(alderInStudy);
        const bar = () => (
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>
        );
        const { rerender } = render(bar());
        fireEvent.click(within(panel('alder')).getByRole('button', { name: "Show alder's card" }));
        const card = screen.getByRole('dialog', { name: 'alder' });
        doubleTap(within(card).getByRole('img', { name: counter }));

        fireEvent.click(within(bubble()).getByRole('button', { name: button }));
        // The step plays asynchronously; each poll draws the bar from the table as it is then.
        await expect
          .poll(() => {
            rerender(bar());
            return within(bubble()).getByRole('status').textContent;
          })
          .toBe(after);

        // Drawn once more, as the next change at the table draws it: a bubble left pointing at a
        // counter drawn anew would fall out of the card's dialog, to the page's corner.
        rerender(bar());

        expect(card.contains(bubble())).toBe(true);
      },
    );

    it.each([
      { how: 'a press beside it', close: () => fireEvent.pointerDown(document.body) },
      { how: 'Escape', close: () => fireEvent.keyDown(document, { key: 'Escape' }) },
    ])('closes on $how', ({ close }) => {
      const table = PlayTable.start(alderInStudy);
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );
      doubleTap(within(panel('alder')).getByRole('img', { name: '3' }));

      act(close);

      expect(screen.queryByRole('complementary', { name: /^alder · / })).toBeNull();
    });
  });

  it('waits while a step is queued, turn controls too', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study })
        .withTurnOf(alder),
    );

    render(
      <PlayingOn table={table} busy>
        <InvestigatorBar board={table.board} />
      </PlayingOn>,
    );

    // The skills open a skill test and the art the whole card; neither changes anything, so they
    // need not wait.
    const skills = within(panel('alder')).getByRole('list', { name: 'Skills' });
    const card = within(panel('alder')).getByRole('button', { name: "Show alder's card" });
    const on = within(panel('alder'))
      .getAllByRole('button')
      .filter((button) => !skills.contains(button) && button !== card)
      .filter((button) => !(button as HTMLButtonElement).disabled);
    expect(on).toEqual([]);
  });

  describe('the turn controls', () => {
    const twoAtStudy = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alder, { locationId: study })
      .withInvestigator(brook, { locationId: study });

    /** The table in round 1's investigation phase, before anyone's turn. */
    const beforeTurns = () => {
      const table = PlayTable.start(twoAtStudy);
      table.nextPhase();
      return table;
    };

    it('offers to start the turn of each investigator who has not taken one', () => {
      const table = beforeTurns();
      table.startTurn(brook);
      table.endTurn(brook);

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      expect(within(panel('alder')).getByRole('button', { name: 'Start turn' })).toBeTruthy();
      expect(within(panel('brook')).queryByRole('button', { name: 'Start turn' })).toBeNull();
    });

    it.each([
      {
        situation: 'resigned',
        table: () => {
          const table = PlayTable.start(
            newGame()
              .withLocation(study, blankLocation('study', { actions: [resignAction()] }), {
                revealed: true,
              })
              .withInvestigator(alder, { locationId: study })
              .withInvestigator(brook, { locationId: study }),
          );
          table.nextPhase();
          table.startTurn(alder);
          table.useCardAction(alder, study);
          return table;
        },
      },
      { situation: 'outside the investigation phase', table: () => PlayTable.start(twoAtStudy) },
    ])('offers no turn start to alder $situation', ({ table }) => {
      const played = table();

      render(
        <PlayingOn table={played}>
          <InvestigatorBar board={played.board} />
        </PlayingOn>,
      );

      expect(within(panel('alder')).queryByRole('button', { name: 'Start turn' })).toBeNull();
    });

    it.each([
      { situation: 'before anyone’s turn', table: beforeTurns },
      { situation: 'on alder’s turn', table: () => PlayTable.start(twoAtStudy.withTurnOf(alder)) },
    ])("leaves the turn controls out of alder's docked panel $situation", ({ table }) => {
      const played = table();

      render(
        <PlayingOn table={played}>
          <InvestigatorBar board={played.board} docked />
        </PlayingOn>,
      );

      expect(within(panel('alder')).queryByRole('group', { name: 'Turn' })).toBeNull();
      expect(within(panel('alder')).queryByRole('button', { name: 'Start turn' })).toBeNull();
    });

    it('starts the turn of the investigator the players pick', async () => {
      const table = beforeTurns();
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      fireEvent.click(within(panel('brook')).getByRole('button', { name: 'Start turn' }));

      await expect.poll(() => table.board.turn).toBe(brook);
    });

    it('shows a pip per action on the investigator whose turn it is, filled for each one left', () => {
      const table = PlayTable.start(twoAtStudy.withTurnOf(alder));
      table.adjustActions(alder, -1);

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      const pips = within(panel('alder')).getByRole('list', { name: '2 actions left' });
      const filled = within(pips)
        .getAllByRole('listitem')
        .map((pip) => pip.hasAttribute('data-left'));
      expect(filled).toEqual([true, true, false]);
      expect(within(panel('brook')).queryByRole('group', { name: 'Turn' })).toBeNull();
      expect(within(panel('brook')).queryByRole('button', { name: 'Start turn' })).toBeNull();
    });

    it.each([
      { situation: 'before anyone’s turn', table: beforeTurns, primary: ['Start turn'] },
      {
        situation: 'on alder’s turn',
        table: () => PlayTable.start(twoAtStudy.withTurnOf(alder)),
        primary: ['End turn'],
      },
    ])('marks only the turn’s own step as the primary button $situation', ({ table, primary }) => {
      const played = table();
      render(
        <PlayingOn table={played}>
          <InvestigatorBar board={played.board} />
        </PlayingOn>,
      );

      const primaries = within(panel('alder'))
        .getAllByRole('button')
        .filter((button) => button.hasAttribute('data-primary'))
        .map((button) => button.getAttribute('aria-label') ?? button.textContent);
      expect(primaries).toEqual(primary);
    });

    it.each([{ button: 'End turn', after: { turnTaken: true } }])(
      '"$button" plays it for the investigator whose turn it is',
      async ({ button, after }) => {
        const table = PlayTable.start(twoAtStudy.withTurnOf(alder));
        render(
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>,
        );

        fireEvent.click(within(panel('alder')).getByRole('button', { name: button }));

        await expect.poll(() => table.board.investigator(alder)).toMatchObject(after);
      },
    );

    it("names the study's two plain actions apart, as Action 1 and Action 2", () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(
            study,
            blankLocation('study', { actions: [{ effects: [] }, { effects: [] }] }),
            {
              revealed: true,
            },
          )
          .withInvestigator(alder, { locationId: study })
          .withTurnOf(alder),
      );

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      const named = within(panel('alder'))
        .getAllByRole('button', { name: / · study$/ })
        .map((button) => [button.getAttribute('aria-label'), button.textContent]);
      expect(named).toEqual([
        ['Action 1 · study', 'Action 1'],
        ['Action 2 · study', 'Action 2'],
      ]);
    });

    it("names the agenda's Explore action by what it does", () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withScenarioDecks([explorationDeck])
          .withAgenda(
            instanceId('expedition'),
            blankAgenda('expedition', null, { actions: [exploreAction()] }),
          )
          .withTurnOf(alder),
      );

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      const explore = within(panel('alder')).getByRole('button', { name: 'Explore · expedition' });
      expect(explore.textContent).toBe('Explore');
    });

    it('names the act’s Draw action by its designator, apart from the basic draw', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withAct(
            instanceId('studies'),
            blankAct('studies', { actions: [{ designator: 'draw', effects: [] }] }),
          )
          .withTurnOf(alder),
      );

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      const draw = within(panel('alder')).getByRole('button', { name: 'Draw · studies' });
      expect(draw.textContent).toBe('Draw');
    });

    it('names an action by the name the agenda’s data gives it', () => {
      const withBinoculars = 'scenario.heartOfTheEldersPartTwo.vastPassages.binoculars';
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withScenarioDecks([explorationDeck])
          .withAgenda(
            instanceId('expedition'),
            blankAgenda('expedition', null, {
              actions: [{ ...exploreAction(), label: withBinoculars }],
            }),
          )
          .withTurnOf(alder),
      );

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      expect(
        within(panel('alder')).getByRole('button', {
          name: 'Explore (binoculars here) · expedition',
        }).textContent,
      ).toBe('Explore (binoculars here)');
    });

    it('"Resign · study" takes the study`s Resign for the investigator whose turn it is', async () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { actions: [resignAction()] }), {
            revealed: true,
          })
          .withInvestigator(alder, { locationId: study })
          .withInvestigator(brook, { locationId: study })
          .withTurnOf(alder),
      );
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      fireEvent.click(within(panel('alder')).getByRole('button', { name: 'Resign · study' }));

      await expect
        .poll(() => table.board.investigator(alder))
        .toMatchObject({ status: 'resigned' });
    });

    it('offers no card action where no card has one', () => {
      const table = PlayTable.start(twoAtStudy.withTurnOf(alder));
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      expect(within(panel('alder')).queryByRole('button', { name: / · study$/ })).toBeNull();
    });

    it.each([
      { name: 'Investigate', caption: 'Investigate' },
      { name: 'Take a resource', caption: 'Resource' },
      { name: 'Draw a card', caption: 'Draw' },
      { name: 'Play a card', caption: 'Play' },
    ])('captions "$name" with one word under its icon: $caption', ({ name, caption }) => {
      const table = PlayTable.start(twoAtStudy.withTurnOf(alder));
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      expect(within(panel('alder')).getByRole('button', { name }).textContent).toBe(caption);
    });

    it('"Investigate" leaves the test of the investigation to the decision dialog', async () => {
      const table = PlayTable.start(twoAtStudy.withTurnOf(alder));
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      fireEvent.click(within(panel('alder')).getByRole('button', { name: 'Investigate' }));

      await expect
        .poll(() => table.board.decisions)
        .toMatchObject([{ prompt: 'decision.investigate', for: alder }]);
    });

    describe('"Play a card" with alder holding 5 resources on their turn', () => {
      const aldersTurnWithFive = () =>
        PlayTable.start(
          newGame()
            .withLocation(study, blankLocation('study'))
            .withInvestigator(alder, { locationId: study, tokens: { resource: 5 } })
            .withTurnOf(alder),
        );
      const playSheet = () => screen.getByRole('dialog', { name: 'Play a card' });

      it.each([
        { tapped: 'resource 3', button: 'Play · pay 3', left: 2 },
        { tapped: 'resource 5', button: 'Play · pay 5', left: 0 },
        { tapped: 'resource 1', button: 'Play without paying', left: 5 },
      ])('taps $tapped, plays with "$button" and keeps $left', async ({ tapped, button, left }) => {
        const table = aldersTurnWithFive();
        render(
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>,
        );

        fireEvent.click(within(panel('alder')).getByRole('button', { name: 'Play a card' }));
        fireEvent.click(within(playSheet()).getByRole('button', { name: tapped }));
        fireEvent.click(within(playSheet()).getByRole('button', { name: button }));

        await expect
          .poll(() => table.board.investigator(alder))
          .toMatchObject({ resources: left, actions: 2 });
      });

      it('says that each card costs 2 more when the cards in play add 2', () => {
        const table = aldersTurnWithFive();
        render(
          <PlayingOn table={table}>
            <InvestigatorBar board={investigatorWhere(table.board, alder, { cardCostChange: 2 })} />
          </PlayingOn>,
        );

        fireEvent.click(within(panel('alder')).getByRole('button', { name: 'Play a card' }));

        expect(within(playSheet()).getByText('Each card you play costs 2 more now.')).toBeTruthy();
      });

      it('closes with × without playing, so alder keeps all three actions', () => {
        const table = aldersTurnWithFive();
        render(
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>,
        );

        fireEvent.click(within(panel('alder')).getByRole('button', { name: 'Play a card' }));
        fireEvent.click(within(playSheet()).getByRole('button', { name: 'Close' }));

        expect(screen.queryByRole('dialog', { name: 'Play a card' })).toBeNull();
        expect(table.board.investigator(alder)).toMatchObject({ resources: 5, actions: 3 });
      });
    });

    it.each([
      {
        button: 'Investigate',
        state: 'the study forbids investigating it',
        board: (table: PlayTable) =>
          locationWhere(table.board, study, { forbidden: ['investigate'] }),
      },
      {
        button: 'Investigate',
        state: 'alder may not investigate the location he stands in',
        board: (table: PlayTable) =>
          investigatorWhere(table.board, alder, { forbidden: { self: ['investigate'] } }),
      },
      {
        button: 'Take a resource',
        state: 'alder may not gain resources',
        board: (table: PlayTable) =>
          investigatorWhere(table.board, alder, { forbidden: { resources: ['gain'] } }),
      },
      {
        button: 'Take a resource',
        state: 'alder may not take resource actions',
        board: (table: PlayTable) =>
          investigatorWhere(table.board, alder, { forbidden: { actions: ['resource'] } }),
      },
      {
        button: 'Play a card',
        state: 'alder may not play cards',
        board: (table: PlayTable) =>
          investigatorWhere(table.board, alder, { forbidden: { cards: ['play'] } }),
      },
      {
        button: 'Draw a card',
        state: 'alder may not take draw actions',
        board: (table: PlayTable) =>
          investigatorWhere(table.board, alder, { forbidden: { actions: ['draw'] } }),
      },
    ])('turns "$button" off while $state', ({ button, board }) => {
      const table = PlayTable.start(twoAtStudy.withTurnOf(alder));
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={board(table)} />
        </PlayingOn>,
      );

      expect(within(panel('alder')).getByRole('button', { name: button })).toHaveProperty(
        'disabled',
        true,
      );
    });
  });

  describe("the doom on alder's player cards", () => {
    // Alder has 1 doom on his player cards, as a card placed it, and nothing else.
    const alderWithDoom = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alder, { locationId: study, tokens: { doom: 1 } });
    const doomCounter = () => {
      const counter = panel('alder').querySelector<HTMLElement>('[data-stat="doom"] dd > *');
      if (!counter) throw new Error('alder shows no doom');
      return counter;
    };
    // jsdom lays nothing out and has no pointer capture: the hit test finds what a test names.
    let underPointer: Element | null = null;
    beforeEach(() => {
      underPointer = null;
      document.elementFromPoint = () => underPointer;
      Object.assign(HTMLElement.prototype, { setPointerCapture: () => {} });
    });
    afterEach(() => {
      const element: object = HTMLElement.prototype;
      Reflect.deleteProperty(document, 'elementFromPoint');
      Reflect.deleteProperty(element, 'setPointerCapture');
    });

    it.each([
      { buttons: ['Remove doom'], after: 0 },
      { buttons: ['Add doom'], after: 2 },
      { buttons: ['Remove doom', 'Add doom'], after: 1 },
    ])('$buttons in the doom bubble leave alder with $after doom', async ({ buttons, after }) => {
      const table = PlayTable.start(alderWithDoom);
      const view = () => (
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>
      );
      const { rerender } = render(view());
      fireEvent.click(doomCounter());
      fireEvent.click(doomCounter());

      for (const button of buttons) {
        const before = table.board.investigator(alder).doom ?? 0;
        fireEvent.click(
          within(screen.getByRole('complementary', { name: 'alder · Doom' })).getByRole('button', {
            name: button,
          }),
        );
        await expect.poll(() => table.board.investigator(alder).doom ?? 0).not.toBe(before);
        rerender(view());
      }

      expect(table.board.investigator(alder).doom ?? 0).toBe(after);
    });

    it('removes the doom dragged off his card onto the token pool', async () => {
      const table = PlayTable.start(alderWithDoom);
      render(
        <>
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>
          <section data-pool>
            <h3>pool</h3>
          </section>
        </>,
      );
      underPointer = screen.getByRole('heading', { name: 'pool' });
      const doom = doomCounter();

      fireEvent.pointerDown(doom, { pointerId: 1, clientX: 0, clientY: 0 });
      fireEvent.pointerMove(doom, { pointerId: 1, clientX: 300, clientY: 200 });
      fireEvent.pointerUp(doom, { pointerId: 1, clientX: 300, clientY: 200 });

      await expect.poll(() => table.board.investigator(alder).doom).toBeUndefined();
    });
  });

  // jsdom lays nothing out, so the hit test for the location under the pointer finds what a test
  // puts under it: a stand-in for a location's tile on the map. It has no pointer capture either.
  describe('dragging a clue off the card', () => {
    const hallway = instanceId('hallway');
    beforeEach(() => {
      HTMLElement.prototype.setPointerCapture = () => {};
    });
    afterEach(() => {
      Reflect.deleteProperty(document, 'elementFromPoint');
      Reflect.deleteProperty(HTMLElement.prototype, 'setPointerCapture');
    });

    /** Drags alder's clue count from (10, 10) to (300, 200) and lets go there. */
    function dragAlderClue() {
      const clues = panel('alder').querySelector('[data-drag="clues"]');
      if (!clues) throw new Error("alder's clue count is not draggable");
      fireEvent.pointerDown(clues, { pointerId: 1, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(clues, { pointerId: 1, clientX: 300, clientY: 200 });
      fireEvent.pointerUp(clues, { pointerId: 1, clientX: 300, clientY: 200 });
    }

    it.each([
      { where: 'on the study, where alder is', tile: study, after: { alder: 1, study: 1 } },
      { where: 'on the hallway, where alder is not', tile: hallway, after: { alder: 2, study: 0 } },
    ])('places a clue dropped $where: $after', async ({ tile, after }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withLocation(hallway, blankLocation('hallway'), { revealed: true })
          .withInvestigator(alder, { locationId: study, tokens: { clue: 2 } }),
      );
      render(
        <>
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>
          <svg>
            <g data-location={tile}>
              <title>{tile}</title>
            </g>
          </svg>
        </>,
      );
      document.elementFromPoint = () => document.querySelector(`[data-location="${tile}"] > title`);

      dragAlderClue();
      await act(async () => {});

      expect(table.board.investigator(alder).clues).toBe(after.alder);
      expect(table.board.location(study).clues).toBe(after.study);
    });

    it('places nothing on a tap on the clue count over the study, where alder is', async () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study, tokens: { clue: 2 } }),
      );
      render(
        <>
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>
          <svg>
            <g data-location={study}>
              <title>study</title>
            </g>
          </svg>
        </>,
      );
      document.elementFromPoint = () => document.querySelector('[data-location] > title');
      const clues = panel('alder').querySelector('[data-drag="clues"]');
      if (!clues) throw new Error("alder's clue count is not draggable");

      fireEvent.pointerDown(clues, { pointerId: 1, clientX: 10, clientY: 10 });
      fireEvent.pointerUp(clues, { pointerId: 1, clientX: 10, clientY: 10 });
      await act(async () => {});

      expect(table.board.investigator(alder).clues).toBe(2);
    });

    describe('onto the act', () => {
      const firstAct = instanceId('first_act');
      /**
       * Renders the bar over `table` beside a stand-in for the header's place of the act `shown`,
       * under the pointer.
       */
      function renderWithAct(table: PlayTable, shown: InstanceId) {
        render(
          <>
            <PlayingOn table={table}>
              <InvestigatorBar board={table.board} />
            </PlayingOn>
            <section data-slot="act" data-token-card={shown}>
              <h2>Act</h2>
            </section>
          </>,
        );
        document.elementFromPoint = () => screen.getByRole('heading', { name: 'Act' });
      }

      it('leaves an act for 2 clues current while alder holds only 1', async () => {
        const table = PlayTable.start(
          newGame()
            .withLocation(study, blankLocation('study'), { revealed: true })
            .withAct(
              firstAct,
              blankAct('first_act', { advance: { kind: 'spendClues', clues: perInvestigator(2) } }),
            )
            .withAct(instanceId('second_act'), blankAct('second_act'))
            .withInvestigator(alder, { locationId: study, tokens: { clue: 1 } })
            .withTurnOf(alder),
        );
        renderWithAct(table, firstAct);

        dragAlderClue();
        await act(async () => {});

        expect(table.board.act?.name).toBe('first_act');
        expect(table.board.investigator(alder).clues).toBe(1);
      });

      it("advances an act for 2 clues alder holds on alder's turn, like its button", async () => {
        const table = PlayTable.start(
          newGame()
            .withLocation(study, blankLocation('study'), { revealed: true })
            .withAct(
              firstAct,
              blankAct('first_act', { advance: { kind: 'spendClues', clues: perInvestigator(2) } }),
            )
            .withAct(instanceId('second_act'), blankAct('second_act'))
            .withInvestigator(alder, { locationId: study, tokens: { clue: 2 } })
            .withTurnOf(alder),
        );
        renderWithAct(table, firstAct);

        dragAlderClue();
        await act(async () => {});

        expect(table.board.act?.name).toBe('second_act');
        expect(table.board.investigator(alder).clues).toBe(0);
      });

      it("advances the second act deck when alder's clues drop on its act, leaving first_act current", async () => {
        const secondDeckAct = instanceId('second_deck_act1');
        const table = PlayTable.start(
          newGame()
            .withLocation(study, blankLocation('study'), { revealed: true })
            .withAct(
              firstAct,
              blankAct('first_act', { advance: { kind: 'spendClues', clues: perInvestigator(2) } }),
            )
            .withAct(
              secondDeckAct,
              blankAct('second_deck_act1', {
                advance: { kind: 'spendClues', clues: perInvestigator(2) },
              }),
              2,
            )
            .withAct(
              instanceId('second_deck_act2'),
              blankAct('second_deck_act2', { stage: { number: 2 } }),
              2,
            )
            .withInvestigator(alder, { locationId: study, tokens: { clue: 2 } })
            .withTurnOf(alder),
        );
        renderWithAct(table, secondDeckAct);

        dragAlderClue();
        await act(async () => {});

        expect(table.board.acts.map(({ name }) => name)).toEqual(['first_act', 'second_deck_act2']);
        expect(table.board.investigator(alder).clues).toBe(0);
      });

      /** An act that takes clues on it: its action costs 1 clue and places 1 clue on it. */
      const ritualAct = blankAct('ritual_act', {
        actions: [{ cost: { spend: 'clues', amount: 1 }, effects: [placeCluesOnSelf(1)] }],
        advance: { kind: 'cluesOnSelf', clues: fixed(3) },
      });

      it.each([
        { whose: "alder's turn", turn: alder, alderKeeps: 1, onAct: 1 },
        { whose: "brook's turn", turn: brook, alderKeeps: 2, onAct: 0 },
      ])(
        'drops a clue on an act that takes clues on it on $whose: alder keeps $alderKeeps and the act holds $onAct',
        async ({ turn, alderKeeps, onAct }) => {
          const table = PlayTable.start(
            newGame()
              .withLocation(study, blankLocation('study'), { revealed: true })
              .withAct(firstAct, ritualAct)
              .withInvestigator(alder, { locationId: study, tokens: { clue: 2 } })
              .withInvestigator(brook, { locationId: study })
              .withTurnOf(turn),
          );
          renderWithAct(table, firstAct);

          dragAlderClue();
          await act(async () => {});

          expect(table.board.investigator(alder).clues).toBe(alderKeeps);
          expect(table.board.act?.clues).toBe(onAct);
        },
      );
    });

    it('shows a clue token over the page while it is dragged', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study, tokens: { clue: 2 } }),
      );
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );
      const clues = panel('alder').querySelector('[data-drag="clues"]');
      if (!clues) throw new Error("alder's clue count is not draggable");

      fireEvent.pointerDown(clues, { pointerId: 1, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(clues, { pointerId: 1, clientX: 300, clientY: 200 });

      expect(
        document.body
          .querySelector<HTMLElement>('[data-token-ghost="clue"]')
          ?.style.getPropertyValue('--ghost-y'),
      ).toBe('200px');
    });

    it.each([
      { why: 'holding no clue', clues: 0, busy: false },
      { why: 'while a step is queued', clues: 2, busy: true },
    ])('leaves the clue count undraggable $why', ({ clues, busy }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study, tokens: { clue: clues } }),
      );
      render(
        <PlayingOn table={table} busy={busy}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      expect(panel('alder').querySelector('[data-stat="clues"] [data-drag]')).toBeNull();
    });
  });

  describe('dragging damage, horror or a resource back to the token pool', () => {
    beforeEach(() => {
      HTMLElement.prototype.setPointerCapture = () => {};
    });
    afterEach(() => {
      Reflect.deleteProperty(document, 'elementFromPoint');
      Reflect.deleteProperty(HTMLElement.prototype, 'setPointerCapture');
    });

    /** Alder with 2 damage of 7 health, 2 horror of 6 sanity and 3 resources. */
    const hurtAlder = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, {
            locationId: study,
            health: 7,
            sanity: 6,
            tokens: { damage: 2, horror: 2, resource: 3 },
          }),
      );

    /** Drags alder's `stat` off the card from (10, 10) and lets go at (300, 40) over `under`. */
    async function dragOffAlder(stat: 'health' | 'sanity' | 'resources', under: Element | null) {
      document.elementFromPoint = () => under;
      const counter = panel('alder').querySelector(`[data-stat="${stat}"] [data-drag]`);
      if (!counter) throw new Error(`alder's ${stat} is not draggable`);
      fireEvent.pointerDown(counter, { pointerId: 1, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(counter, { pointerId: 1, clientX: 300, clientY: 40 });
      fireEvent.pointerUp(counter, { pointerId: 1, clientX: 300, clientY: 40 });
      await act(async () => {});
    }

    // The damage lies on the heart (health), the horror on the brain (sanity).
    it.each([
      { stat: 'health', after: { damage: 1, horror: 2, resources: 3 } },
      { stat: 'sanity', after: { damage: 2, horror: 1, resources: 3 } },
      { stat: 'resources', after: { damage: 2, horror: 2, resources: 2 } },
    ] as const)(
      "takes one off alder's $stat dropped on the pool: $after",
      async ({ stat, after }) => {
        const table = hurtAlder();
        render(
          <>
            <PlayingOn table={table}>
              <InvestigatorBar board={table.board} />
            </PlayingOn>
            <section data-pool>
              <h2>Token pool</h2>
            </section>
          </>,
        );

        await dragOffAlder(stat, screen.getByRole('heading', { name: 'Token pool' }));

        expect(table.board.investigator(alder)).toMatchObject(after);
      },
    );

    it('keeps the damage when it is dropped anywhere but the pool', async () => {
      const table = hurtAlder();
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      await dragOffAlder('health', null);

      expect(table.board.investigator(alder).damage).toBe(2);
    });
  });

  describe('the threat area', () => {
    it("lists alder's treacheries, then the enemies engaged with alder with their health left", () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'))
          .withInvestigator(alder, { locationId: study })
          .withInvestigator(brook, { locationId: study })
          .withCard(instanceId('voices'), blankTreachery('dissonant_voices'), threatAreaOf(alder))
          .withCard(
            instanceId('ghoul'),
            blankEnemy('ghoul_minion', { health: fixed(3) }),
            engagedWith(alder),
            { tokens: { damage: 2 } },
          )
          .withCard(instanceId('rat'), blankEnemy('swarm_of_rats'), engagedWith(brook)),
      );

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      const threatArea = within(panel('alder')).getByRole('list', { name: 'Threat area' });
      const cards = within(threatArea).getAllByRole('listitem');
      expect(cards.map((card) => card.textContent)).toEqual(['dissonant_voices', 'ghoul_minion1']);
      expect(cards[1]?.getAttribute('aria-label')).toBe(
        'ghoul_minion, 1 of 3 health left, 2 damage',
      );
    });

    it.each([
      { card: 'dissonant_voices', picture: 'https://arkhamdb.com/bundles/cards/voices.png' },
      { card: 'ghoul_minion', picture: 'https://arkhamdb.com/bundles/cards/ghoul.png' },
    ])("shows $card's picture in its art strip once it has loaded", async ({ card, picture }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'))
          .withInvestigator(alder, { locationId: study })
          .withCard(
            instanceId('voices'),
            blankTreachery('dissonant_voices', {
              imageSrc: cardImagePath('/bundles/cards/voices.png'),
            }),
            threatAreaOf(alder),
          )
          .withCard(
            instanceId('ghoul'),
            blankEnemy('ghoul_minion', { imageSrc: cardImagePath('/bundles/cards/ghoul.png') }),
            engagedWith(alder),
          ),
      );
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );
      const threatArea = within(panel('alder')).getByRole('list', { name: 'Threat area' });
      const smallCard = within(threatArea)
        .getAllByRole('listitem')
        .find((item) => item.querySelector('p')?.textContent === card);
      // The art is decorative (`alt=""`), so it has no role to find it by.
      const art = smallCard?.querySelector('img');
      if (!art) throw new Error(`${card} has no art strip`);
      const beforeLoading = art.hasAttribute('data-shown');

      // jsdom loads no images, so the test fires the load itself.
      fireEvent.load(art);

      expect(art.getAttribute('src')).toBe(picture);
      expect(beforeLoading).toBe(false);
      expect(art.hasAttribute('data-shown')).toBe(true);
    });

    it('marks the damage dealt to an engaged enemy on the health it has left', () => {
      const ghoul = instanceId('ghoul');
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'))
          .withInvestigator(alder, { locationId: study })
          .withCard(ghoul, blankEnemy('ghoul_minion', { health: fixed(3) }), engagedWith(alder)),
      );
      const bar = () => (
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>
      );
      const { rerender } = render(bar());

      table.play(dealDamageTo(ghoul, 1));
      rerender(bar());

      const threatArea = within(panel('alder')).getByRole('list', { name: 'Threat area' });
      const healthLeft = within(threatArea).getByRole('listitem').querySelector('data');
      expect(healthLeft?.textContent).toBe('2');
      expect(healthLeft?.dataset.delta).toBe('−1');
    });

    it("opens an enemy's details from its card", async () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'))
          .withInvestigator(alder, { locationId: study })
          .withCard(instanceId('ghoul'), blankEnemy('ghoul_minion'), engagedWith(alder)),
      );
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      fireEvent.click(
        within(panel('alder')).getByRole('button', { name: 'Details of ghoul_minion' }),
      );

      // Once no second tap came, which would have opened its − / + bubble instead.
      expect(await screen.findByRole('dialog', { name: 'ghoul_minion' })).toBeTruthy();
    });

    it.each([
      { button: 'Deal 1 damage', stat: 'damage', after: 2 },
      { button: 'Heal 1 damage', stat: 'damage', after: 0 },
      { button: 'Add doom', stat: 'doom', after: 2 },
      { button: 'Remove doom', stat: 'doom', after: 0 },
    ] as const)(
      'on a ghoul minion with 1 damage and 1 doom, "$button" in its bubble leaves $after $stat',
      async ({ button, stat, after }) => {
        const table = PlayTable.start(
          newGame()
            .withLocation(study, blankLocation('study'))
            .withInvestigator(alder, { locationId: study })
            .withCard(
              instanceId('ghoul'),
              blankEnemy('ghoul_minion', { health: perInvestigator(3) }),
              engagedWith(alder),
              { tokens: { damage: 1, doom: 1 } },
            ),
        );
        render(
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>,
        );
        const card = within(panel('alder')).getByRole('button', {
          name: 'Details of ghoul_minion',
        });

        fireEvent.click(card);
        fireEvent.click(card);
        fireEvent.click(
          within(screen.getByRole('complementary', { name: 'ghoul_minion' })).getByRole('button', {
            name: button,
          }),
        );

        await expect.poll(() => table.board.enemy(instanceId('ghoul'))[stat] ?? 0).toBe(after);
      },
    );

    it("opens a treachery on the card shell, in alder's threat area by the kicker", () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'))
          .withInvestigator(alder, { locationId: study })
          .withCard(instanceId('voices'), blankTreachery('dissonant_voices'), threatAreaOf(alder)),
      );
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      tapOnce(within(panel('alder')).getByRole('button', { name: 'Read dissonant_voices' }));

      const details = screen.getByRole('dialog', { name: 'dissonant_voices' });
      expect(within(details).getByText("In alder's threat area")).toBeTruthy();
    });

    it("takes the action of a treachery in alder's threat area from its details, which stay open", async () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'))
          .withInvestigator(alder, { locationId: study })
          .withCard(
            instanceId('fear'),
            blankTreachery('frozen_in_fear', { actions: [{ effects: [] }] }),
            threatAreaOf(alder),
          )
          .withTurnOf(alder),
      );
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );
      tapOnce(within(panel('alder')).getByRole('button', { name: 'Read frozen_in_fear' }));
      const details = screen.getByRole('dialog', { name: 'frozen_in_fear' });

      fireEvent.click(within(details).getByRole('button', { name: 'Action · frozen_in_fear' }));
      await act(async () => {});

      expect(screen.getByRole('dialog', { name: 'frozen_in_fear' })).toBeTruthy();
      expect(table.board.investigator(alder)).toMatchObject({ actions: 2 });
    });

    it("marks dissonant_voices with a bookmark while a reminder lies on it, as the ghoul's has none", () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'))
          .withInvestigator(alder, { locationId: study })
          .withCard(instanceId('voices'), blankTreachery('dissonant_voices'), threatAreaOf(alder))
          .withCard(instanceId('ghoul'), blankEnemy('ghoul_minion'), engagedWith(alder))
          .withTurnOf(alder),
      );
      table.play(
        addReminder({ on: { card: instanceId('voices') }, text: 'No skill cards', ends: 'round' }),
      );
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      const threatArea = within(panel('alder')).getByRole('list', { name: 'Threat area' });
      expect(within(threatArea).getAllByRole('img', { name: /reminder/ })).toHaveLength(1);
      expect(within(threatArea).getByRole('img', { name: '1 reminder' })).toBeTruthy();
    });

    it('leaves the card whole while the threat area is empty', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'))
          .withInvestigator(alder, { locationId: study }),
      );

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      expect(within(panel('alder')).queryByRole('list', { name: 'Threat area' })).toBeNull();
    });

    it.each([
      { treacheries: 2, arrows: [] },
      {
        treacheries: 3,
        arrows: ['Earlier cards in the threat area', 'Later cards in the threat area'],
      },
    ])('offers scroll arrows with $treacheries cards only past two', ({ treacheries, arrows }) => {
      const frozenInFear = blankTreachery('frozen_in_fear');
      const game = newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(alder, { locationId: study });
      const table = PlayTable.start(
        range(treacheries).reduce(
          (withCards, index) =>
            withCards.withCard(
              instanceId(`frozen_in_fear_${index}`),
              frozenInFear,
              threatAreaOf(alder),
            ),
          game,
        ),
      );

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      const shown = within(panel('alder'))
        .queryAllByRole('button', { name: /threat area/ })
        .map((button) => button.getAttribute('aria-label'));
      expect(shown).toEqual(arrows);
    });
  });

  describe('the play area', () => {
    const lita = instanceId('lita_chantler');
    /** Alder controls Lita Chantler; brook controls nothing. */
    const aldersLita = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'))
          .withInvestigator(alder, { locationId: study })
          .withInvestigator(brook, { locationId: study })
          .withCard(lita, blankAsset('lita_chantler'), playAreaOf(alder)),
      );

    it('lists the cards alder controls under the card, and none for brook', () => {
      const table = aldersLita();

      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      const played = within(panel('alder')).getByRole('list', { name: 'Cards in play' });
      expect(within(played).getByRole('listitem').textContent).toBe('lita_chantler');
      expect(within(panel('brook')).queryByRole('list', { name: 'Cards in play' })).toBeNull();
    });

    it("opens a controlled card on the card shell, in alder's play area by the kicker", () => {
      const table = aldersLita();
      render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      tapOnce(within(panel('alder')).getByRole('button', { name: 'Read lita_chantler' }));

      const details = screen.getByRole('dialog', { name: 'lita_chantler' });
      expect(within(details).getByText("In alder's play area")).toBeTruthy();
    });

    it('places a resource on lita_chantler from the bubble a double tap opens, and shows it on her card', async () => {
      const table = aldersLita();
      const { rerender } = render(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );
      const card = within(panel('alder')).getByRole('button', { name: 'Read lita_chantler' });
      fireEvent.click(card);
      fireEvent.click(card);

      fireEvent.click(
        within(screen.getByRole('complementary', { name: 'lita_chantler' })).getByRole('button', {
          name: 'Add a resource',
        }),
      );
      await expect.poll(() => table.board.tokensOn(lita)).toEqual({ resource: 1 });
      rerender(
        <PlayingOn table={table}>
          <InvestigatorBar board={table.board} />
        </PlayingOn>,
      );

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(within(panel('alder')).getByRole('img', { name: '1 resource' })).toBeTruthy();
    });

    describe('with 2 resources on lita_chantler', () => {
      const litaWithResources = () =>
        PlayTable.start(
          newGame()
            .withLocation(study, blankLocation('study'))
            .withInvestigator(alder, { locationId: study })
            .withCard(lita, blankAsset('lita_chantler'), playAreaOf(alder), {
              tokens: { resource: 2 },
            }),
        );
      // jsdom lays nothing out and has no pointer capture: the hit test finds what a test names.
      let underPointer: Element | null = null;
      beforeEach(() => {
        underPointer = null;
        document.elementFromPoint = () => underPointer;
        Object.assign(HTMLElement.prototype, { setPointerCapture: () => {} });
      });
      afterEach(() => {
        const element: object = HTMLElement.prototype;
        Reflect.deleteProperty(document, 'elementFromPoint');
        Reflect.deleteProperty(element, 'setPointerCapture');
      });

      it('opens the bubble of her tokens on a double tap on the resources, which lie over her card', () => {
        const table = litaWithResources();
        render(
          <PlayingOn table={table}>
            <InvestigatorBar board={table.board} />
          </PlayingOn>,
        );
        const resources = within(panel('alder')).getByRole('img', { name: '2 resources' });

        fireEvent.click(resources);
        fireEvent.click(resources);

        expect(screen.getByRole('complementary', { name: 'lita_chantler' })).toBeTruthy();
      });

      it('gives a resource dragged off her card back to the token pool', async () => {
        const table = litaWithResources();
        render(
          <>
            <PlayingOn table={table}>
              <InvestigatorBar board={table.board} />
            </PlayingOn>
            <section data-pool>
              <h3>pool</h3>
            </section>
          </>,
        );
        underPointer = screen.getByRole('heading', { name: 'pool' });
        const resources = within(panel('alder')).getByRole('img', { name: '2 resources' });

        fireEvent.pointerDown(resources, { pointerId: 1, clientX: 0, clientY: 0 });
        fireEvent.pointerMove(resources, { pointerId: 1, clientX: 300, clientY: 200 });
        fireEvent.pointerUp(resources, { pointerId: 1, clientX: 300, clientY: 200 });
        await act(async () => {});

        expect(table.board.tokensOn(lita).resource).toBe(1);
        expect(screen.queryByRole('dialog')).toBeNull();
      });
    });
  });
});
