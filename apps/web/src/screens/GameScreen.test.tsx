// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cardCode,
  cardDbWith,
  cardImagePath,
  type CardStats,
  instanceId,
  type InvestigatorCard,
  investigatorCardStats,
  investigatorCode,
  investigatorId,
  encounterDeck,
  encounterDraw,
  move,
  nextToDeck,
  placeDoomOnAgenda,
  skillTest,
  takeOneClue,
} from '@arkham/engine';
import {
  beforeTheBlackThrone,
  blackThroneCards,
  nightOfTheZealot,
  theGathering,
  theGatheringCards,
} from '@arkham/scenarios';
import { initI18n } from '../i18n';
import { findScenario } from '../scenarios/scenarioCatalog';
import { createAppStore } from '../state/appStore';
import { IndexedDbStore } from '../storage/IndexedDbStore';
import type { CatalogSource } from '../catalog/useCatalog';
import { GameScreen } from './GameScreen';

const alder: InvestigatorCard = {
  code: investigatorCode('alder'),
  name: 'Alder',
  health: 6,
  sanity: 8,
  skills: { willpower: 3, intellect: 3, combat: 3, agility: 3 },
};

/** A card catalog that is still loading, as on a first start: the scenario card has no texts. */
const loadingCatalog: CatalogSource = () => new Promise(() => undefined);

/**
 * Renders the play screen on a new game of The Gathering with Alder as the only investigator;
 * `replacedCards` stand in for the scenario's cards of the same code, and the scenario card's
 * texts come from `catalog`.
 */
async function renderTheGathering(
  db: string,
  replacedCards: readonly CardStats[] = [],
  catalog: CatalogSource = loadingCatalog,
) {
  const cards = cardDbWith(theGatheringCards, replacedCards);
  const store = createAppStore(new IndexedDbStore(db), (id) => {
    const entry = findScenario(id);
    return entry && { ...entry, cards };
  });
  const id = await store.getState().startScenario({
    title: 'Friday night',
    ctx: {
      cards: cardDbWith(cards, [investigatorCardStats(alder)]),
      scenario: theGathering,
    },
    difficulty: 'easy',
    seed: 3,
    investigators: [{ id: investigatorId('alder'), code: alder.code }],
  });
  render(
    <MemoryRouter initialEntries={[`/game/${id}`]}>
      <Routes>
        <Route path="game/:id" element={<GameScreen store={store} catalog={catalog} />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { name: 'Setup' });
  return store;
}

/** Closes the "At the table" dialog asking for the opening hands, which a new game opens with. */
const doneWithOpeningHands = async () => {
  const atTheTable = await screen.findByRole('dialog', { name: 'At the table' });
  fireEvent.click(within(atTheTable).getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'At the table' })).toBeNull());
};

/** The Study, where Alder starts, with Trapped's 2 clues for one investigator. */
const study = instanceId('01111#1');

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

/** The phase the status row's phase track marks as the current one. */
const currentPhase = () =>
  screen.getByRole('list', { name: 'Phases' }).querySelector('[aria-current="step"]')?.textContent;

describe('GameScreen header', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('moves on to the next phase with "Next"', async () => {
    await renderTheGathering('game-screen-next-test');

    fireEvent.click(button('Next'));

    expect(await screen.findByRole('heading', { name: 'Round 1' })).toBeTruthy();
    expect(currentPhase()).toBe('Investigation');
  });

  it('offers undo only once a step was played, and undo takes it back', async () => {
    await renderTheGathering('game-screen-undo-test');
    const undoAtStart = button('Undo').disabled;
    fireEvent.click(button('Next'));
    await screen.findByRole('heading', { name: 'Round 1' });

    fireEvent.click(button('Undo'));

    expect(undoAtStart).toBe(true);
    expect(await screen.findByRole('heading', { name: 'Setup' })).toBeTruthy();
  });

  it('says why "Next" was refused until the players dismiss it', async () => {
    await renderTheGathering('game-screen-refused-test');
    fireEvent.click(button('Next'));
    await screen.findByRole('heading', { name: 'Round 1' });

    fireEvent.click(button('Next'));

    const refusal = await screen.findByRole('dialog', { name: 'Not possible' });
    expect(refusal.textContent).toContain('First Alder must take a turn.');
    fireEvent.click(button('OK'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Not possible' })).toBeNull());
  });

  it("shows the agenda's doom against its threshold and the act's clues against its need", async () => {
    await renderTheGathering('game-screen-agenda-act-test');
    // For one investigator, What's Going On?! advances at 3 doom and Trapped needs 2 clues.

    const agenda = screen.getByRole('region', { name: 'Agenda' });
    const act = screen.getByRole('region', { name: 'Act' });
    expect(agenda.textContent).toContain("What's Going On?!");
    const doom = within(agenda).getByRole('img', { name: 'Doom 0 / 3' });
    expect(within(doom).getByText('of 3')).toBeTruthy();
    expect(act.textContent).toContain('Trapped');
    const clues = within(act).getByRole('img', { name: 'Clues 0 / 2' });
    expect(within(clues).getByText('of 2')).toBeTruthy();
  });

  // jsdom lays nothing out and has no pointer capture on the page: the hit test under the pointer
  // finds what a test puts under it (`underPointer`), and capture is stubbed.
  describe('dragging a token off the token pool', () => {
    let underPointer: () => Element | null = () => null;
    beforeEach(() => {
      document.elementFromPoint = () => underPointer();
      Object.assign(HTMLElement.prototype, { setPointerCapture: () => {} });
    });
    afterEach(() => {
      const element: object = HTMLElement.prototype;
      Reflect.deleteProperty(document, 'elementFromPoint');
      Reflect.deleteProperty(element, 'setPointerCapture');
    });

    /** Drags the token pool's token named `name` off the pool and lets go over `underPointer`. */
    function dragOffPool(name: string) {
      const token = screen.getByRole('img', { name });
      fireEvent.pointerDown(token, { pointerId: 1, clientX: 600, clientY: 40 });
      fireEvent.pointerMove(token, { pointerId: 1, clientX: 200, clientY: 300 });
      fireEvent.pointerUp(token, { pointerId: 1, clientX: 200, clientY: 300 });
    }

    it.each([
      { token: 'Doom from the pool', placed: 'Doom 1' },
      { token: 'Clue from the pool', placed: 'Clues 3' },
      { token: 'Damage from the pool', placed: '1 damage' },
      { token: 'Horror from the pool', placed: '1 horror' },
      { token: 'Resource from the pool', placed: '1 resource' },
    ])('places "$token" on the Study it is dropped on: $placed', async ({ token, placed }) => {
      await renderTheGathering(`game-screen-pool-${token}-test`);
      underPointer = () => screen.getByRole('group', { name: 'Study' });

      dragOffPool(token);

      const study = screen.getByRole('group', { name: 'Study' });
      expect(await within(study).findByRole('img', { name: placed })).toBeTruthy();
    });

    it('marks the page while a token is dragged, so the pieces on the map grow, and not after', async () => {
      await renderTheGathering('game-screen-pool-dragging-test');
      const token = screen.getByRole('img', { name: 'Horror from the pool' });

      fireEvent.pointerDown(token, { pointerId: 1, clientX: 600, clientY: 40 });
      fireEvent.pointerMove(token, { pointerId: 1, clientX: 200, clientY: 300 });
      expect(document.documentElement.dataset['draggingToken']).toBe('');
      fireEvent.pointerUp(token, { pointerId: 1, clientX: 200, clientY: 300 });

      expect(document.documentElement.dataset['draggingToken']).toBeUndefined();
    });

    it('places a clue dropped on the act on Trapped, which then shows it', async () => {
      await renderTheGathering('game-screen-pool-act-test');
      const act = screen.getByRole('region', { name: 'Act' });
      underPointer = () => act;

      dragOffPool('Clue from the pool');

      expect(await within(act).findByRole('img', { name: '1 clue' })).toBeTruthy();
    });

    it('places a doom dropped on the agenda on the agenda', async () => {
      await renderTheGathering('game-screen-pool-agenda-test');
      const agenda = screen.getByRole('region', { name: 'Agenda' });
      underPointer = () => agenda;

      dragOffPool('Doom from the pool');

      expect(await within(agenda).findByRole('img', { name: 'Doom 1 / 3' })).toBeTruthy();
    });
  });

  it('adds doom to the agenda from the bubble a double tap on it opens, without the zoom', async () => {
    await renderTheGathering('game-screen-agenda-bubble-test');
    const doom = within(screen.getByRole('region', { name: 'Agenda' })).getByRole('img', {
      name: 'Doom 0 / 3',
    });

    fireEvent.click(doom);
    fireEvent.click(doom);
    const bubble = screen.getByRole('complementary', { name: "What's Going On?!" });
    fireEvent.click(within(bubble).getByRole('button', { name: 'Add doom' }));

    expect(await screen.findByRole('img', { name: 'Doom 1 / 3' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('places a clue on the agenda from the tokens to place, which the agenda then shows', async () => {
    await renderTheGathering('game-screen-agenda-clue-test');
    const agenda = screen.getByRole('region', { name: 'Agenda' });
    const doom = within(agenda).getByRole('img', { name: 'Doom 0 / 3' });

    fireEvent.click(doom);
    fireEvent.click(doom);
    const bubble = screen.getByRole('complementary', { name: "What's Going On?!" });
    fireEvent.click(
      within(within(bubble).getByRole('group', { name: 'Tokens to place' })).getByRole('button', {
        name: 'Add a clue',
      }),
    );

    expect(await within(agenda).findByRole('img', { name: '1 clue' })).toBeTruthy();
  });

  it('takes back only the last tap in the bubble with one undo, and removes no doom at none', async () => {
    await renderTheGathering('game-screen-doom-test');
    const doom = within(screen.getByRole('region', { name: 'Agenda' })).getByRole('img', {
      name: 'Doom 0 / 3',
    });
    fireEvent.click(doom);
    fireEvent.click(doom);
    const bubble = screen.getByRole('complementary', { name: "What's Going On?!" });
    const removeAtZero = within(bubble)
      .getByRole('button', { name: 'Remove doom' })
      .hasAttribute('disabled');

    fireEvent.click(within(bubble).getByRole('button', { name: 'Add doom' }));
    await screen.findByRole('img', { name: 'Doom 1 / 3' });
    fireEvent.click(within(bubble).getByRole('button', { name: 'Add doom' }));
    await screen.findByRole('img', { name: 'Doom 2 / 3' });
    fireEvent.click(button('Undo'));

    expect(removeAtZero).toBe(true);
    expect(await screen.findByRole('img', { name: 'Doom 1 / 3' })).toBeTruthy();
  });

  it("shows the clues Alder holds against the act's cost", async () => {
    const store = await renderTheGathering('game-screen-act-clues-test');
    const { actions } = store.getState();
    await actions.nextPhase();
    await actions.startTurn(investigatorId('alder'));

    await actions.perform(takeOneClue(study, investigatorId('alder')));

    expect(await screen.findByRole('img', { name: 'Clues 1 / 2' })).toBeTruthy();
  });

  it("advances the act in Alder's turn once he holds the clues it needs, spending them", async () => {
    const store = await renderTheGathering('game-screen-act-advance-test');
    // Trapped needs 2 clues for one investigator.
    const { actions } = store.getState();
    await actions.nextPhase();
    await actions.startTurn(investigatorId('alder'));
    await actions.perform(takeOneClue(study, investigatorId('alder')));
    const advanceAtOneClue = button('Advance').disabled;
    await actions.perform(takeOneClue(study, investigatorId('alder')));
    await screen.findByRole('img', { name: 'Clues 2 / 2' });

    fireEvent.click(button('Advance'));
    const backOf = await screen.findByRole('dialog', { name: 'The act Trapped advances' });
    fireEvent.click(within(backOf).getByRole('button', { name: 'Continue' }));
    // Its second page, which offers to keep the card, follows once the game has run the back.
    await screen.findByRole('button', { name: 'Keep this card' });
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'The act Trapped advances' })).getByRole('button', {
        name: 'Done',
      }),
    );

    expect(advanceAtOneClue).toBe(true);
    expect(await screen.findByText('The Barrier')).toBeTruthy();
    expect(store.getState().current?.board?.investigator(investigatorId('alder')).clues).toBe(0);
  });

  it("says to start a turn when the act's Advance is tapped between turns, keeping Alder's clues", async () => {
    const store = await renderTheGathering('game-screen-act-between-turns-test');
    // Trapped needs 2 clues for one investigator.
    const { actions } = store.getState();
    await actions.nextPhase();
    await actions.startTurn(investigatorId('alder'));
    await actions.perform(takeOneClue(study, investigatorId('alder')));
    await actions.perform(takeOneClue(study, investigatorId('alder')));
    await actions.endTurn();
    await screen.findByRole('img', { name: 'Clues 2 / 2' });

    fireEvent.click(button('Advance'));

    const refusal = await screen.findByRole('dialog', { name: 'Not possible' });
    expect(refusal.textContent).toContain('Start an investigator’s turn first.');
    expect(screen.getByText('Trapped')).toBeTruthy();
    expect(store.getState().current?.board?.investigator(investigatorId('alder')).clues).toBe(2);
  });

  it('shows The Barrier against the clues Alder holds in the Hallway, without an Advance button', async () => {
    const store = await renderTheGathering('game-screen-act-round-end-test');
    // Trapped needs 2 clues for one investigator; The Barrier 3, spent as the round ends.
    const { actions } = store.getState();
    await actions.nextPhase();
    await actions.startTurn(investigatorId('alder'));
    await actions.perform(takeOneClue(study, investigatorId('alder')));
    await actions.perform(takeOneClue(study, investigatorId('alder')));
    await screen.findByRole('img', { name: 'Clues 2 / 2' });

    fireEvent.click(button('Advance'));
    const backOf = await screen.findByRole('dialog', { name: 'The act Trapped advances' });
    fireEvent.click(within(backOf).getByRole('button', { name: 'Continue' }));
    // Its second page, which offers to keep the card, follows once the game has run the back.
    await screen.findByRole('button', { name: 'Keep this card' });
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'The act Trapped advances' })).getByRole('button', {
        name: 'Done',
      }),
    );
    await screen.findByText('The Barrier');

    expect(await screen.findByRole('img', { name: 'Clues 0 / 3' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Advance' })).toBeNull();
  });

  it('opens the agenda as a full card from its name, with its doom, and closes it again', async () => {
    await renderTheGathering('game-screen-agenda-details-test');
    await doneWithOpeningHands();

    fireEvent.click(button("What's Going On?!"));
    const card = await screen.findByRole('dialog', { name: "What's Going On?!" });
    const doom = within(card).getByRole('img', { name: 'Doom 0 / 3' });
    fireEvent.click(within(card).getByRole('button', { name: 'Close' }));

    expect(doom).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it("shows the agenda's doom in play on its page", async () => {
    const store = await renderTheGathering('game-screen-agenda-page-test');
    await store.getState().actions.perform(placeDoomOnAgenda(1));
    fireEvent.click(button("What's Going On?!"));
    const card = await screen.findByRole('dialog', { name: "What's Going On?!" });

    expect(within(card).getByText('Agenda')).toBeTruthy();
    expect(await within(card).findByText('1 / 3')).toBeTruthy();
  });

  it("offers the act's Advance as its full card's one primary, with the clues alder holds", async () => {
    const store = await renderTheGathering('game-screen-act-page-test');
    // Trapped needs 2 clues for one investigator.
    const { actions } = store.getState();
    await actions.nextPhase();
    await actions.startTurn(investigatorId('alder'));
    await actions.perform(takeOneClue(study, investigatorId('alder')));

    fireEvent.click(button('Trapped'));
    const card = await screen.findByRole('dialog', { name: 'Trapped' });

    expect(within(card).getByText('1 / 2')).toBeTruthy();
    expect(within(card).queryByRole('region', { name: 'On the act' })).toBeNull();
    const advance = within(card).getByRole('button', { name: 'Advance' });
    expect(advance.hasAttribute('data-primary')).toBe(true);
    expect((advance as HTMLButtonElement).disabled).toBe(true);
  });

  it("opens the act on a tap on its card but not on its plate's Advance button", async () => {
    const store = await renderTheGathering('game-screen-act-tap-test');
    const { actions } = store.getState();
    await actions.nextPhase();
    await actions.startTurn(investigatorId('alder'));
    await actions.perform(takeOneClue(study, investigatorId('alder')));
    await actions.perform(takeOneClue(study, investigatorId('alder')));
    const act = screen.getByRole('region', { name: 'Act' });
    const face = act.querySelector('[data-card]');
    if (!face) throw new Error('the act has no card');

    fireEvent.click(await within(act).findByRole('button', { name: 'Advance' }));
    const backOf = await screen.findByRole('dialog', { name: 'The act Trapped advances' });
    fireEvent.click(within(backOf).getByRole('button', { name: 'Continue' }));
    // Its second page, which offers to keep the card, follows once the game has run the back.
    await screen.findByRole('button', { name: 'Keep this card' });
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'The act Trapped advances' })).getByRole('button', {
        name: 'Done',
      }),
    );
    await within(act).findByText('The Barrier');
    // The back puts four locations into play, each read on a page of its own (MO.7).
    for (const [location, close] of [
      ['Hallway', 'Continue'],
      ['Attic', 'Continue'],
      ['Cellar', 'Continue'],
      ['Parlor', 'Done'],
    ] as const) {
      const page = await screen.findByRole('dialog', { name: location });
      fireEvent.click(within(page).getByRole('button', { name: close }));
    }
    const openAfterReading = screen.queryByRole('dialog');
    fireEvent.click(face);

    expect(openAfterReading).toBeNull();
    expect(await screen.findByRole('dialog', { name: 'The Barrier' })).toBeTruthy();
  });

  it('advances the act from its full card and closes the card', async () => {
    const store = await renderTheGathering('game-screen-act-details-advance-test');
    // Trapped needs 2 clues for one investigator.
    const { actions } = store.getState();
    await actions.nextPhase();
    await actions.startTurn(investigatorId('alder'));
    await actions.perform(takeOneClue(study, investigatorId('alder')));
    await actions.perform(takeOneClue(study, investigatorId('alder')));
    fireEvent.click(button('Trapped'));
    const card = await screen.findByRole('dialog', { name: 'Trapped' });

    fireEvent.click(within(card).getByRole('button', { name: 'Advance' }));
    const backOf = await screen.findByRole('dialog', { name: 'The act Trapped advances' });
    fireEvent.click(within(backOf).getByRole('button', { name: 'Continue' }));
    // Its second page, which offers to keep the card, follows once the game has run the back.
    await screen.findByRole('button', { name: 'Keep this card' });
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'The act Trapped advances' })).getByRole('button', {
        name: 'Done',
      }),
    );

    expect(await screen.findByText('The Barrier')).toBeTruthy();
    // The act's card closed, and the first page of the locations its back put into play opened
    // (MO.7).
    expect(screen.queryByRole('dialog', { name: 'Trapped' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Hallway' })).toBeTruthy();
  });

  it('fans the cards beneath the act at its corner, and opens them from there', async () => {
    const store = await renderTheGathering('game-screen-act-beneath-test');
    // The set-aside Ghoul Priest, as a codex entry would put an interrogated suspect there.
    const ghoulPriest = instanceId('01116#1');
    const trapped = store.getState().current?.board?.act?.id;
    if (!trapped) throw new Error('The Gathering starts on Trapped');
    await store.getState().actions.perform({
      type: 'MoveCard',
      cardId: ghoulPriest,
      to: { kind: 'beneath', hostId: trapped },
    });
    const act = screen.getByRole('region', { name: 'Act' });

    fireEvent.click(await within(act).findByRole('button', { name: 'Beneath the act, 1 card' }));
    const pile = await screen.findByRole('dialog', { name: 'Beneath the act (1)' });

    expect(within(pile).getByRole('region', { name: 'Ghoul Priest' })).toBeTruthy();
  });

  it.each([
    { deck: 'act', region: 'Act', pile: 'Next to the act deck' },
    { deck: 'agenda', region: 'Agenda', pile: 'Next to the agenda deck' },
  ] as const)(
    'fans the cards next to the $deck deck beside it, and opens them from there',
    async ({ deck, region, pile }) => {
      const store = await renderTheGathering(`game-screen-next-to-${deck}-test`);
      // The set-aside Ghoul Priest, as a card goes into play next to that deck.
      const ghoulPriest = instanceId('01116#1');
      await store.getState().actions.perform(move(ghoulPriest, nextToDeck(deck)));
      const header = screen.getByRole('region', { name: region });

      fireEvent.click(await within(header).findByRole('button', { name: `${pile}, 1 card` }));
      const dialog = await screen.findByRole('dialog', { name: `${pile} (1)` });

      expect(within(dialog).getByRole('region', { name: 'Ghoul Priest' })).toBeTruthy();
    },
  );

  it('fans no pile at the act while nothing lies beneath it', async () => {
    await renderTheGathering('game-screen-act-no-beneath-test');

    const act = screen.getByRole('region', { name: 'Act' });

    expect(within(act).queryByRole('button', { name: /^Beneath the act/ })).toBeNull();
  });

  it('advances the act by hand from its full card once the players confirm it, without a turn or clues', async () => {
    await renderTheGathering('game-screen-act-by-hand-test');
    fireEvent.click(button('Trapped'));
    const card = await screen.findByRole('dialog', { name: 'Trapped' });

    fireEvent.click(within(card).getByRole('button', { name: 'Advance Trapped by hand' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Advance Trapped by hand?' });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Advance' }));
    const backOf = await screen.findByRole('dialog', { name: 'The act Trapped advances' });
    fireEvent.click(within(backOf).getByRole('button', { name: 'Continue' }));
    // Its second page, which offers to keep the card, follows once the game has run the back.
    await screen.findByRole('button', { name: 'Keep this card' });
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'The act Trapped advances' })).getByRole('button', {
        name: 'Done',
      }),
    );

    expect(await screen.findByText('The Barrier')).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Trapped' })).toBeNull();
  });

  it('advances the agenda by hand from its full card, whose back the players read before the lead decides', async () => {
    await renderTheGathering('game-screen-agenda-by-hand-test');
    fireEvent.click(button("What's Going On?!"));
    const card = await screen.findByRole('dialog', { name: "What's Going On?!" });

    fireEvent.click(
      within(card).getByRole('button', { name: "Advance What's Going On?! by hand" }),
    );
    const confirm = await screen.findByRole('alertdialog', {
      name: "Advance What's Going On?! by hand?",
    });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Advance' }));
    const backOf = await screen.findByRole('dialog', {
      name: "The agenda What's Going On?! advances",
    });
    const askedBeforeReading = screen.queryByText('The lead investigator must decide');
    fireEvent.click(within(backOf).getByRole('button', { name: 'Continue' }));

    expect(askedBeforeReading).toBeNull();
    expect(await screen.findByText('The lead investigator must decide')).toBeTruthy();
  });

  it('advances Trapped straight to What Have You Done?, act 3, from the menu of its Advance pill', async () => {
    await renderTheGathering('game-screen-act-advance-to-test');
    fireEvent.click(button('Trapped'));
    const card = await screen.findByRole('dialog', { name: 'Trapped' });

    fireEvent.click(within(card).getByRole('button', { name: 'Advance Trapped to…' }));
    fireEvent.click(
      within(card).getByRole('button', { name: 'Advance to What Have You Done? (3a)' }),
    );
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Advance Trapped to What Have You Done? (3a)?',
    });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Advance' }));
    const backOf = await screen.findByRole('dialog', { name: 'The act Trapped advances' });
    fireEvent.click(within(backOf).getByRole('button', { name: 'Continue' }));
    // Its second page, which offers to keep the card, follows once the game has run the back.
    await screen.findByRole('button', { name: 'Keep this card' });
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'The act Trapped advances' })).getByRole('button', {
        name: 'Done',
      }),
    );

    const act = screen.getByRole('region', { name: 'Act' });
    expect(await within(act).findByText('What Have You Done?')).toBeTruthy();
  });

  it('resets the act deck from The Barrier back to Trapped', async () => {
    await renderTheGathering('game-screen-act-reset-test');
    fireEvent.click(button('Trapped'));
    let card = await screen.findByRole('dialog', { name: 'Trapped' });
    fireEvent.click(within(card).getByRole('button', { name: 'Advance Trapped by hand' }));
    let confirm = await screen.findByRole('alertdialog', { name: 'Advance Trapped by hand?' });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Advance' }));
    const backOf = await screen.findByRole('dialog', { name: 'The act Trapped advances' });
    fireEvent.click(within(backOf).getByRole('button', { name: 'Continue' }));
    // Its second page, which offers to keep the card, follows once the game has run the back.
    await screen.findByRole('button', { name: 'Keep this card' });
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'The act Trapped advances' })).getByRole('button', {
        name: 'Done',
      }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'The Barrier' }));
    card = await screen.findByRole('dialog', { name: 'The Barrier' });

    fireEvent.click(within(card).getByRole('button', { name: 'Advance The Barrier to…' }));
    fireEvent.click(
      within(card).getByRole('button', { name: 'Reset the act deck to Trapped (1a)' }),
    );
    confirm = await screen.findByRole('alertdialog', {
      name: 'Reset the act deck to Trapped (1a)?',
    });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Reset' }));

    const act = screen.getByRole('region', { name: 'Act' });
    expect(await within(act).findByText('Trapped')).toBeTruthy();
  });

  it('keeps the act when the players cancel advancing it by hand', async () => {
    await renderTheGathering('game-screen-act-by-hand-cancel-test');
    fireEvent.click(button('Trapped'));
    const card = await screen.findByRole('dialog', { name: 'Trapped' });

    fireEvent.click(within(card).getByRole('button', { name: 'Advance Trapped by hand' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Advance Trapped by hand?' });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Act' })).getByText('Trapped')).toBeTruthy();
  });

  it.each([
    { card: "What's Going On?!", code: '01105' },
    { card: 'Trapped', code: '01108' },
  ])(
    "takes an action $card prints from its full card on alder's turn, which stays open",
    async ({ card, code }) => {
      const printed = theGatheringCards.get(cardCode(code));
      if (!printed) throw new Error(`The Gathering has ${card}`);
      const store = await renderTheGathering(`game-screen-card-action-test-${code}`, [
        // Before its own, so Trapped's spend-clues advance stays its last action (`withAdvance`).
        { ...printed, actions: [{ effects: [] }, ...(printed.actions ?? [])] },
      ]);
      fireEvent.click(button('Next'));
      fireEvent.click(await screen.findByRole('button', { name: 'Start turn · Alder' }));
      await screen.findByRole('button', { name: 'End turn' });
      fireEvent.click(button(card));
      const details = await screen.findByRole('dialog', { name: card });

      fireEvent.click(
        within(within(details).getByRole('region', { name: 'Card actions' })).getByRole('button', {
          name: `Action · ${card}`,
        }),
      );

      await waitFor(() =>
        expect(
          store.getState().current?.board?.investigator(investigatorId('alder')),
        ).toMatchObject({
          actions: 2,
        }),
      );
      expect(screen.getByRole('dialog', { name: card })).toBeTruthy();
    },
  );

  it('fills the agenda with its picture from ArkhamDB once it has loaded', async () => {
    const whatsGoingOn = theGatheringCards.get(cardCode('01105'));
    if (!whatsGoingOn) throw new Error("The Gathering has the agenda What's Going On?!");
    await renderTheGathering('game-screen-agenda-picture-test', [
      { ...whatsGoingOn, imageSrc: cardImagePath('/bundles/cards/whats_going_on.jpg') },
    ]);
    const agenda = screen.getByRole('region', { name: 'Agenda' }).querySelector('[data-card]');
    const act = screen.getByRole('region', { name: 'Act' }).querySelector('[data-card]');
    // The picture is decorative (`alt=""`), so it has no role to find it by.
    const picture = agenda?.querySelector('img');
    if (!agenda || !picture) throw new Error('the agenda has no card with a picture');

    expect(picture.getAttribute('src')).toBe(
      'https://arkhamdb.com/bundles/cards/whats_going_on.jpg',
    );
    expect(agenda.hasAttribute('data-picture')).toBe(false);
    // jsdom loads no images, so the test fires the load itself.
    fireEvent.load(picture);
    expect(agenda.getAttribute('data-picture')).toBe('shown');
    expect(act?.hasAttribute('data-picture')).toBe(false);
  });

  it.each([
    { scan: 'lying, 419 by 300', width: 419, height: 300, shown: true },
    { scan: 'turned upright, 300 by 419', width: 300, height: 419, shown: false },
  ])(
    "shows the agenda's picture only when its scan lies: $scan",
    async ({ width, height, shown }) => {
      const whatsGoingOn = theGatheringCards.get(cardCode('01105'));
      if (!whatsGoingOn) throw new Error("The Gathering has the agenda What's Going On?!");
      await renderTheGathering('game-screen-agenda-shape-test', [
        { ...whatsGoingOn, imageSrc: cardImagePath('/bundles/cards/whats_going_on.jpg') },
      ]);
      const agenda = screen.getByRole('region', { name: 'Agenda' }).querySelector('[data-card]');
      const picture = agenda?.querySelector('img');
      if (!agenda || !picture) throw new Error('the agenda has no card with a picture');
      Object.defineProperty(picture, 'naturalWidth', { value: width });
      Object.defineProperty(picture, 'naturalHeight', { value: height });

      fireEvent.load(picture);

      expect(agenda.hasAttribute('data-picture')).toBe(shown);
    },
  );

  it('turns the buttons off while a step is still being stored', async () => {
    await renderTheGathering('game-screen-busy-test');

    fireEvent.click(button('Next'));

    expect(button('Next').disabled).toBe(true);
    expect(button('Undo').disabled).toBe(true);
    await screen.findByRole('heading', { name: 'Round 1' });
    expect(button('Next').disabled).toBe(false);
  });

  it('heads the screen with the scenario card', async () => {
    await renderTheGathering('game-screen-scenario-test');

    const scenario = screen.getByRole('region', { name: 'Scenario' });
    expect(within(scenario).getByRole('heading', { level: 1 }).textContent).toBe('The Gathering');
  });

  it("opens the scenario card from its name, its page a row per chaos token with the easy side's text", async () => {
    // Invented texts under The Gathering's reference card code: the catalog's, not the card's.
    const catalog: CatalogSource = async () => ({
      investigators: [],
      packs: [],
      references: {
        '01104': {
          easyStandard: { skull: '-X. Count the [[Ghoul]] enemies.', cultist: '-1. Easy cultist.' },
          hardExpert: { skull: '-9. Hard skull.' },
        },
      },
    });
    await renderTheGathering('game-screen-scenario-details-test', [], catalog);

    fireEvent.click(button('The Gathering'));
    const card = await screen.findByRole('dialog', { name: 'The Gathering' });
    const list = within(card).getByRole('list', { name: 'Chaos tokens' });
    const rows = within(list)
      .getAllByRole('listitem')
      .map((row) => [within(row).getByRole('img').getAttribute('aria-label'), row.textContent]);

    expect(within(card).getByText('Scenario · Easy / Standard')).toBeTruthy();
    expect(rows).toEqual([
      ['Skull', '-X. Count the Ghoul enemies.'],
      ['Cultist', '-1. Easy cultist.'],
      ['Tablet', ''],
    ]);
    expect(within(list).getByText('Ghoul').tagName).toBe('EM');
  });

  it("shows the scenario's set-aside cards and its victory points on its page", async () => {
    // The Gathering's setup sets aside 6 cards: Hallway, Attic, Cellar, Parlor, the Ghoul Priest, Lita.
    await renderTheGathering('game-screen-scenario-piles-test');

    fireEvent.click(button('The Gathering'));
    const card = await screen.findByRole('dialog', { name: 'The Gathering' });
    const values = within(card)
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent]);

    expect(values).toEqual([
      ['Set aside', '6'],
      ['Victory', '0'],
    ]);
  });

  it('shows the round and the phases of a round in a status row, setup marking none', async () => {
    await renderTheGathering('game-screen-round-test');

    const phases = within(screen.getByRole('list', { name: 'Phases' }))
      .getAllByRole('listitem')
      .map((phase) => phase.textContent);
    expect(phases).toEqual(['Mythos', 'Investigation', 'Enemy', 'Upkeep']);
    expect(currentPhase()).toBeUndefined();
  });

  it('opens the menu with the way back to the game list, the settings and About', async () => {
    await renderTheGathering('game-screen-menu-test');

    fireEvent.click(button('Menu'));

    const menu = within(screen.getByRole('navigation', { name: 'Main' }));
    expect(menu.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Your games',
      'Settings',
      'About',
    ]);
  });

  it('leaves the campaign log out of the menu of a game without a campaign', async () => {
    await renderTheGathering('game-screen-menu-no-campaign-test');

    fireEvent.click(button('Menu'));

    const menu = within(screen.getByRole('navigation', { name: 'Main' }));
    expect(menu.queryByRole('link', { name: 'Campaign log' })).toBeNull();
  });

  it('opens the campaign log from the menu of a game of a campaign, with the way back to the game', async () => {
    const store = createAppStore(new IndexedDbStore('game-screen-menu-campaign-log-test'));
    const gameId = await store.getState().startCampaign({
      title: 'The Gathering',
      campaignTitle: 'Night of the Zealot',
      definition: nightOfTheZealot,
      ctx: {
        cards: cardDbWith(theGatheringCards, [investigatorCardStats(alder)]),
        scenario: theGathering,
      },
      difficulty: 'easy',
      seed: 3,
      investigators: [{ id: investigatorId('alder'), code: alder.code }],
    });
    const campaignId = store.getState().campaigns[0]!.campaignId;
    /** Stands in for the campaign screen: names the campaign and the page its way back returns to. */
    function CampaignRoute() {
      const { state } = useLocation();
      return <output>{`campaign ${useParams().id} back to ${String(state?.returnTo)}`}</output>;
    }
    render(
      <MemoryRouter initialEntries={[`/game/${gameId}`]}>
        <Routes>
          <Route path="game/:id" element={<GameScreen store={store} catalog={loadingCatalog} />} />
          <Route path="campaign/:id" element={<CampaignRoute />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { name: 'Setup' });
    fireEvent.click(button('Menu'));
    const menu = within(screen.getByRole('navigation', { name: 'Main' }));

    fireEvent.click(menu.getByRole('link', { name: 'Campaign log' }));

    expect(screen.getByRole('status').textContent).toBe(
      `campaign ${campaignId} back to /game/${gameId}`,
    );
  });

  it('heads the game’s own entries with the scenario, without the table skins of Settings', async () => {
    await renderTheGathering('game-screen-menu-sections-test');

    fireEvent.click(button('Menu'));

    const menu = within(screen.getByRole('navigation', { name: 'Main' }));
    expect(menu.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'The Gathering',
    ]);
    expect(menu.queryByRole('button', { name: 'Parchment' })).toBeNull();
  });

  it('takes "Game log" from the menu, as a phone has no room for it in the row, and closes the menu', async () => {
    await renderTheGathering('game-screen-menu-game-log-test');
    fireEvent.click(button('Menu'));
    const menu = within(screen.getByRole('navigation', { name: 'Main' }));

    fireEvent.click(menu.getByRole('button', { name: 'Game log' }));

    expect(await screen.findByRole('dialog', { name: 'Game log' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded')).toBe(
      'false',
    );
  });

  it('ends the scenario from the menu with the resolution the players pick', async () => {
    const store = await renderTheGathering('game-screen-menu-end-scenario-test');
    fireEvent.click(button('Menu'));
    const menu = within(screen.getByRole('navigation', { name: 'Main' }));

    fireEvent.click(menu.getByRole('button', { name: 'End the scenario' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: 'End the scenario with which resolution?',
    });
    expect(
      ['Resolution 1', 'Resolution 2', 'Resolution 3'].map((name) =>
        within(dialog).getByRole('radio', { name }),
      ),
    ).toEqual(within(dialog).getAllByRole('radio'));

    fireEvent.click(within(dialog).getByRole('radio', { name: 'Resolution 2' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'End the scenario' }));

    await waitFor(() => expect(store.getState().current?.state.meta.resolution).toBe('R2'));
  });

  it('lays the encounter deck with its discard pile, agenda, act, scenario with the set-aside cards, the victory display and the token pool with the chaos bag out under their labels', async () => {
    await renderTheGathering('game-screen-encounter-test');

    // The investigator cards have headers too, so the board's header is the one holding the deck.
    const deckPlace = screen.getByRole('region', { name: 'Encounter deck' });
    const boardHeader = deckPlace.closest('header');
    if (!boardHeader) throw new Error('the encounter deck is not in the board header');
    const labels = within(boardHeader)
      .getAllByRole('region')
      .map((place) => place.firstChild?.textContent);
    const deck = within(deckPlace);

    expect(labels).toEqual(['Encounter deck', 'Agenda', 'Act', 'Scenario', 'Victory', 'Tokens']);
    expect(deck.getByRole('button', { name: 'Encounter discard pile' })).toBeTruthy();
    const scenario = within(within(boardHeader).getByRole('region', { name: 'Scenario' }));
    expect(scenario.getByRole('button', { name: /^Set aside, \d+ cards?$/ })).toBeTruthy();
    const victory = within(within(boardHeader).getByRole('region', { name: 'Victory' }));
    expect(victory.getByRole('button', { name: 'Victory display, 0 victory points' })).toBeTruthy();
    const pool = within(within(boardHeader).getByRole('region', { name: 'Tokens' }));
    expect(pool.getByRole('button', { name: 'Chaos bag, 16 tokens' })).toBeTruthy();
  });

  it('opens the chaos bag in a dialog of its own from the bag at the end of the token pool', async () => {
    await renderTheGathering('game-screen-chaos-bag-test');

    fireEvent.click(screen.getByRole('button', { name: 'Chaos bag, 16 tokens' }));

    const dialog = screen.getByRole('dialog', { name: 'Chaos bag' });
    expect(
      within(dialog).getByRole('button', { name: 'Pull a token, 16 left in the bag' }),
    ).toBeTruthy();
  });

  it('warns instead of showing a board for a game it cannot play', async () => {
    const store = createAppStore(new IndexedDbStore('game-screen-unplayable-test'));
    // An empty game has no scenario, so the catalog has no rules to play it with.
    const gameWithoutScenario = await store.getState().newGame();
    render(
      <MemoryRouter initialEntries={[`/game/${gameWithoutScenario}`]}>
        <Routes>
          <Route path="game/:id" element={<GameScreen store={store} catalog={loadingCatalog} />} />
        </Routes>
      </MemoryRouter>,
    );

    expect((await screen.findByRole('alert')).textContent).toBe(
      "This game can't be played: this version of the app does not have its scenario.",
    );
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  });
});

describe('GameScreen map', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('draws the map The Gathering starts on, with the Study as its one location', async () => {
    await renderTheGathering('screen-map');

    const studyMap = screen.getByRole('figure', { name: 'Study' });
    expect(
      within(studyMap)
        .getAllByRole('group')
        .map((tile) => tile.getAttribute('aria-label')),
    ).toEqual(['Study']);
  });

  it("investigates the Study from its details in the same dialog, then shows the Study's page again", async () => {
    const store = await renderTheGathering('screen-map-investigate');
    const { actions } = store.getState();
    await actions.nextPhase();
    await actions.startTurn(investigatorId('alder'));
    fireEvent.click(screen.getByRole('group', { name: 'Study' }));
    // Once no second tap came, which would have opened the Study's − / + bubble instead.
    const details = await screen.findByRole('dialog', { name: 'Study' });

    fireEvent.click(within(details).getByRole('button', { name: 'Investigate · 1 action' }));
    const investigation = await screen.findByRole('dialog', { name: 'Investigate Study' });
    const cardDuringTest = within(investigation).queryByRole('img', { name: 'The card of Study' });
    fireEvent.click(within(investigation).getByRole('radio', { name: 'Failed' }));
    fireEvent.click(within(investigation).getByRole('button', { name: 'Done' }));
    const afterTest = await screen.findByRole('dialog', { name: 'Study' });

    expect(investigation).toBe(details);
    expect(cardDuringTest).not.toBeNull();
    expect(afterTest).toBe(details);
    expect(screen.getAllByRole('dialog')).toEqual([details]);
  });

  it('asks for the discard an action costs before its test, and the test follows once it is done', async () => {
    const printedStudy = theGatheringCards.get(cardCode('01111'));
    if (!printedStudy) throw new Error('The Gathering has the Study');
    // "[action] Discard the top 3 cards of your deck: Test [willpower] (4)", as Harlan
    // Earnstone's Parley in Threads of Fate.
    const studyWithACostlyTest: CardStats = {
      ...printedStudy,
      actions: [{ cost: { spend: 'deckCards', amount: 3 }, effects: [skillTest('willpower', 4)] }],
    };
    const store = await renderTheGathering('screen-map-cost-before-test', [studyWithACostlyTest]);
    await doneWithOpeningHands();
    const { actions } = store.getState();
    await actions.nextPhase();
    await actions.startTurn(investigatorId('alder'));

    await actions.useCardAction(study, 0);
    const atTheTable = await screen.findByRole('dialog', { name: 'At the table' });
    const testWhileDiscarding = screen.queryByRole('radio', { name: 'Failed' });
    fireEvent.click(within(atTheTable).getByRole('button', { name: 'Done' }));

    expect(atTheTable.textContent).toContain('Discard the top 3 cards of your deck');
    expect(testWhileDiscarding).toBeNull();
    expect(await screen.findByRole('radio', { name: 'Failed' })).toBeTruthy();
  });

  it('lowers the drawn Obscuring Fog done by hand while the players tap the location to attach it to, and raises it once attached', async () => {
    const printedFog = theGatheringCards.get(cardCode('01168'));
    if (!printedFog) throw new Error('The Gathering has Obscuring Fog');
    const byHandFog: CardStats = {
      ...printedFog,
      byHand: true,
      usualPlaces: { threatArea: false, location: true },
    };
    const store = await renderTheGathering('screen-map-attach', [byHandFog]);
    await doneWithOpeningHands();
    const fog = instanceId('01168#1');
    await store.getState().actions.perform(move(fog, encounterDeck, 'top'));
    await store.getState().actions.perform(encounterDraw(investigatorId('alder')));
    const byHand = await screen.findByRole('dialog', { name: 'Do Obscuring Fog by hand' });

    fireEvent.click(within(byHand).getByRole('button', { name: 'Attach to a location' }));
    await waitFor(() => expect(byHand.hasAttribute('data-lowered')).toBe(true));
    fireEvent.click(screen.getByRole('group', { name: 'Study' }));

    await waitFor(() =>
      expect(store.getState().current?.board?.placeOf(fog)).toEqual({
        kind: 'attachedTo',
        card: 'Study',
      }),
    );
    expect(byHand.hasAttribute('data-lowered')).toBe(false);
  });
});

describe('GameScreen on the Cosmos', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /**
   * Starts Before the Black Throne for Alder alone with seed 3, which puts Dancer's Mist and the
   * Cosmic Gate on top of the Cosmos, gives Alder 2 clues and, in his turn, spends them on the act's
   * action from the act's dialog: the tray of the two drawn cards is up in that dialog.
   */
  async function drawTwoFromTheCosmos(db: string) {
    const cards = cardDbWith(blackThroneCards, [investigatorCardStats(alder)]);
    const store = createAppStore(new IndexedDbStore(db), (id) => {
      const entry = findScenario(id);
      return entry && { ...entry, cards };
    });
    const id = await store.getState().startScenario({
      title: 'Into the void',
      ctx: { cards, scenario: beforeTheBlackThrone },
      difficulty: 'easy',
      seed: 3,
      investigators: [{ id: investigatorId('alder'), code: alder.code }],
    });
    render(
      <MemoryRouter initialEntries={[`/game/${id}`]}>
        <Routes>
          <Route path="game/:id" element={<GameScreen store={store} catalog={loadingCatalog} />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { name: 'Setup' });
    // The opening hands share the "At the table" title with the setup the players lay out by hand.
    const openingHands = (await screen.findAllByRole('dialog', { name: 'At the table' })).find(
      (dialog) => dialog.textContent?.includes('opening hand'),
    );
    if (!openingHands) throw new Error('no dialog asks for the opening hands');
    fireEvent.click(within(openingHands).getByRole('button', { name: 'Done' }));
    const { actions } = store.getState();
    // The empty space and the path's winding are laid out at the table before play.
    await actions.answer('setup by hand done');
    await actions.answer('setup by hand done');
    await actions.perform({
      type: 'AdjustInvestigator',
      investigatorId: investigatorId('alder'),
      token: 'clue',
      delta: 2,
    });
    await actions.nextPhase();
    await actions.startTurn(investigatorId('alder'));
    fireEvent.click(
      within(screen.getByRole('region', { name: 'Act' })).getByRole('button', {
        name: 'The Cosmos Beckons',
      }),
    );
    const act = await screen.findByRole('dialog', { name: 'The Cosmos Beckons' });
    fireEvent.click(within(act).getByRole('button', { name: 'Action · The Cosmos Beckons' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Raise the Count' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    return store;
  }

  /** The slots the map lights for the open question's places. */
  const litSlots = () =>
    [...document.querySelectorAll('[data-answer]')].map((slot) => slot.getAttribute('aria-label'));

  it("opens the Cosmic Gate's side question on the map, keeps it up once raised, and lights the slots again from Pick on the map", async () => {
    await drawTwoFromTheCosmos('screen-cosmos-side');
    fireEvent.click(await screen.findByRole('button', { name: 'Cosmic Gate' }));
    // The Ingress is the one revealed location, with free cells on all four sides of it.
    const everySide = ['To the right', 'To the left', 'Above', 'Below'];
    await waitFor(() => expect(litSlots()).toEqual(everySide));

    fireEvent.click(screen.getByRole('button', { name: 'Raise the dialog' }));
    const pickOnMap = await screen.findByRole('button', { name: 'Pick on the map' });
    const slotsWhileRaised = litSlots();
    fireEvent.click(pickOnMap);

    expect(slotsWhileRaised).toEqual([]);
    await waitFor(() => expect(litSlots()).toEqual(everySide));
  });
});

describe('GameScreen on a phone held upright', () => {
  /** The elements the screen scrolled into view, in order, as the detail view opened on them. */
  let scrolledTo: Element[];

  beforeAll(async () => {
    await initI18n('en');
  });
  beforeEach(() => {
    scrolledTo = [];
    // jsdom has neither media queries nor scrolling, so the screen is told it is a phone.
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolledTo.push(this);
    };
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    // @ts-expect-error jsdom has no scrollIntoView; the stub above is removed again.
    delete Element.prototype.scrollIntoView;
  });

  const board = () => document.getElementById('board');

  /**
   * Forgets the scrolls the screen made as it opened: the investigator bar's row of panels
   * scrolls to the focused one, before the detail view's scrolls the tests count.
   */
  const forgetOpeningScrolls = () => {
    scrolledTo = [];
  };

  it('expands the header on the act from a tap on it, instead of its full card', async () => {
    await renderTheGathering('phone-act-test');
    forgetOpeningScrolls();

    fireEvent.click(screen.getByRole('button', { name: 'Trapped' }));

    expect(board()?.getAttribute('data-view')).toBe('cards');
    expect(scrolledTo).toEqual([screen.getByRole('region', { name: 'Act' })]);
    expect(screen.queryByRole('dialog', { name: 'Trapped' })).toBeNull();
  });

  it('expands the header on the token pool from a tap on one of its tokens, instead of dragging it', async () => {
    await renderTheGathering('phone-pool-test');
    forgetOpeningScrolls();

    fireEvent.click(screen.getByRole('img', { name: 'Doom from the pool' }));

    expect(board()?.getAttribute('data-view')).toBe('cards');
    expect(scrolledTo).toEqual([screen.getByRole('region', { name: 'Tokens' })]);
  });

  it('opens the chaos bag from the compact header, which stays compact', async () => {
    await renderTheGathering('phone-chaos-bag-test');

    fireEvent.click(screen.getByRole('button', { name: 'Chaos bag, 16 tokens' }));

    expect(screen.getByRole('dialog', { name: 'Chaos bag' })).toBeTruthy();
    expect(board()?.hasAttribute('data-view')).toBe(false);
  });

  it('keeps the compact header on a pull in the chaos bag, whose dialog lies in the token pool', async () => {
    await renderTheGathering('phone-chaos-bag-pull-test');
    fireEvent.click(screen.getByRole('button', { name: 'Chaos bag, 16 tokens' }));

    const dialog = screen.getByRole('dialog', { name: 'Chaos bag' });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Pull a token, 16 left in the bag' }),
    );

    expect(
      within(dialog).getByRole('button', { name: 'Pull a token, 15 left in the bag' }),
    ).toBeTruthy();
    expect(board()?.hasAttribute('data-view')).toBe(false);
  });

  it('shows the act in full in the expanded header, where a tap on it opens it full screen to read', async () => {
    await renderTheGathering('phone-act-full-test');
    fireEvent.click(screen.getByRole('button', { name: 'Trapped' }));
    const face = screen.getByRole('region', { name: 'Act' }).querySelector('[data-card]');
    if (!face) throw new Error('the act has no card');

    fireEvent.click(face);

    expect(board()?.getAttribute('data-view')).toBe('cards');
    expect((await screen.findByRole('dialog', { name: 'Trapped' })).dataset.dialog).toBe(
      'card-zoom',
    );
  });

  it('opens the reference card from the name of the scenario in the expanded header', async () => {
    await renderTheGathering('phone-scenario-reference-test');
    const scenario = screen.getByRole('region', { name: 'Scenario' });
    const face = scenario.querySelector('[data-card]');
    if (!face) throw new Error('the scenario has no card');
    fireEvent.click(face);

    fireEvent.click(within(scenario).getByRole('button', { name: 'The Gathering' }));

    expect(board()?.getAttribute('data-view')).toBe('cards');
    expect(screen.getByRole('dialog', { name: 'The Gathering' })).toBeTruthy();
  });

  it.each([
    { card: "What's Going On?!", code: '01105', place: 'Agenda' },
    { card: 'Trapped', code: '01108', place: 'Act' },
  ])(
    "takes an action $card prints from under it in the expanded header on alder's turn",
    async ({ card, code, place }) => {
      const printed = theGatheringCards.get(cardCode(code));
      if (!printed) throw new Error(`The Gathering has ${card}`);
      const store = await renderTheGathering(`phone-card-action-test-${code}`, [
        // Before its own, so Trapped's spend-clues advance stays its last action (`withAdvance`).
        { ...printed, actions: [{ effects: [] }, ...(printed.actions ?? [])] },
      ]);
      fireEvent.click(button('Next'));
      fireEvent.click(await screen.findByRole('button', { name: 'Start turn' }));
      await screen.findByRole('button', { name: 'End turn' });
      fireEvent.click(button(card));

      fireEvent.click(
        within(screen.getByRole('region', { name: place })).getByRole('button', {
          name: `Action · ${card}`,
        }),
      );

      await waitFor(() =>
        expect(
          store.getState().current?.board?.investigator(investigatorId('alder')),
        ).toMatchObject({ actions: 2 }),
      );
      expect(screen.queryByRole('dialog')).toBeNull();
    },
  );

  it('opens the reference card from the name of the scenario in the expanded header', async () => {
    await renderTheGathering('phone-scenario-reference-test');
    const scenario = screen.getByRole('region', { name: 'Scenario' });
    const face = scenario.querySelector('[data-card]');
    if (!face) throw new Error('the scenario has no card');
    fireEvent.click(face);

    fireEvent.click(within(scenario).getByRole('button', { name: 'The Gathering' }));

    expect(board()?.getAttribute('data-view')).toBe('cards');
    expect(screen.getByRole('dialog', { name: 'The Gathering' })).toBeTruthy();
  });

  it("expands Alder's panel in place from the name on it", async () => {
    await renderTheGathering('phone-investigator-test');
    forgetOpeningScrolls();

    fireEvent.click(screen.getByRole('button', { name: 'Alder' }));

    expect(board()?.getAttribute('data-view')).toBe('investigators');
    expect(scrolledTo).toEqual([screen.getByRole('region', { name: 'Alder' })]);
  });

  it.each([
    {
      part: "Alder's panel",
      db: 'phone-cards-to-alder-test',
      button: 'Alder',
      view: 'investigators',
    },
    {
      part: 'the map',
      db: 'phone-cards-to-map-test',
      button: 'Show the map on the whole screen',
      view: 'map',
    },
  ])('opens $part from under the expanded header', async ({ db, button, view }) => {
    await renderTheGathering(db);
    fireEvent.click(screen.getByRole('button', { name: 'Trapped' }));

    fireEvent.click(screen.getByRole('button', { name: button }));

    expect(board()?.getAttribute('data-view')).toBe(view);
  });

  it('opens the map on the whole screen from its expand button', async () => {
    await renderTheGathering('phone-map-test');

    fireEvent.click(screen.getByRole('button', { name: 'Show the map on the whole screen' }));

    expect(board()?.getAttribute('data-view')).toBe('map');
  });

  it('shows the Study on the whole screen from a tap on its tile, instead of its details', async () => {
    await renderTheGathering('phone-location-test');

    fireEvent.click(screen.getByRole('button', { name: 'Details of Study' }));

    expect(board()?.getAttribute('data-view')).toBe('map');
    const study = screen.getByRole('region', { name: 'Study' });
    expect(within(study).getByRole('group', { name: 'The card of Study' })).toBeTruthy();
    expect(document.activeElement).toBe(study);
    expect(screen.queryByRole('dialog', { name: 'Study' })).toBeNull();
    expect(screen.queryByRole('figure', { name: 'Study' })).toBeNull();
  });

  it('brings the whole map back from the × in a location’s corner', async () => {
    await renderTheGathering('phone-location-map-test');
    fireEvent.click(screen.getByRole('button', { name: 'Details of Study' }));

    fireEvent.click(screen.getByRole('button', { name: 'Back to the map' }));

    expect(screen.queryByRole('region', { name: 'Study' })).toBeNull();
    expect(screen.getByRole('figure', { name: 'Study' })).toBeTruthy();
    expect(board()?.getAttribute('data-view')).toBe('map');
  });

  it('shows one × in a location’s view, the one back to the map', async () => {
    await renderTheGathering('phone-location-one-close-test');
    fireEvent.click(screen.getByRole('button', { name: 'Details of Study' }));

    expect(screen.getByRole('button', { name: 'Back to the map' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back to the overview' })).toBeNull();
  });

  it.each([
    {
      strip: 'the cards',
      db: 'phone-cards-strip-test',
      name: 'Doom 0 / 3, Clues 0 / 2, 26 cards left in the encounter deck, Setup',
      view: 'cards',
      item: () => screen.getByRole('region', { name: 'Agenda' }),
    },
    {
      strip: "Alder's panel",
      db: 'phone-investigator-strip-test',
      name: 'Alder, Health 6/6, Sanity 8/8, Clues 0, Resources 5, Willpower 3, Intellect 3, Combat 3, Agility 3',
      view: 'investigators',
      item: () => screen.getByRole('region', { name: 'Alder' }),
    },
  ])(
    'names the numbers of $strip on its strip over the map, and goes there from it',
    async ({ db, name, view, item }) => {
      await renderTheGathering(db);
      fireEvent.click(screen.getByRole('button', { name: 'Show the map on the whole screen' }));
      scrolledTo = [];

      fireEvent.click(screen.getByRole('button', { name }));

      expect(board()?.getAttribute('data-view')).toBe(view);
      expect(scrolledTo).toEqual([item()]);
    },
  );

  /** A one-finger swipe on `element` from `from` to `to`, in screen points. */
  const swipe = (element: Element, from: { y: number }, to: { y: number }) => {
    fireEvent.touchStart(element, { touches: [{ clientX: 100, clientY: from.y }] });
    fireEvent.touchEnd(element, { changedTouches: [{ clientX: 100, clientY: to.y }] });
  };

  it('expands the header on the act from a swipe down on it, and folds it again with a swipe up', async () => {
    await renderTheGathering('phone-header-swipe-test');
    forgetOpeningScrolls();
    const act = screen.getByRole('region', { name: 'Act' });

    swipe(act, { y: 50 }, { y: 150 });
    expect(board()?.getAttribute('data-view')).toBe('cards');
    expect(scrolledTo).toEqual([act]);

    swipe(act, { y: 150 }, { y: 50 });
    await waitFor(() => expect(board()?.hasAttribute('data-view')).toBe(false));
  });

  it("expands Alder's panel from a swipe up on it, and folds it again with a swipe down", async () => {
    await renderTheGathering('phone-investigator-swipe-test');
    const alder = screen.getByRole('region', { name: 'Alder' });

    swipe(alder, { y: 700 }, { y: 600 });
    expect(board()?.getAttribute('data-view')).toBe('investigators');

    swipe(alder, { y: 600 }, { y: 700 });
    await waitFor(() => expect(board()?.hasAttribute('data-view')).toBe(false));
  });

  it('keeps the compact view on a swipe up on the header or down on the investigators', async () => {
    await renderTheGathering('phone-wrong-swipe-test');

    swipe(screen.getByRole('region', { name: 'Act' }), { y: 150 }, { y: 50 });
    swipe(screen.getByRole('region', { name: 'Alder' }), { y: 600 }, { y: 700 });

    expect(board()?.hasAttribute('data-view')).toBe(false);
  });

  it.each([
    {
      way: 'the ×',
      db: 'phone-close-button-test',
      close: () => fireEvent.click(screen.getByRole('button', { name: 'Back to the overview' })),
    },
    {
      way: 'Escape',
      db: 'phone-close-escape-test',
      close: () => fireEvent.keyDown(window, { key: 'Escape' }),
    },
    { way: 'the back gesture', db: 'phone-close-back-test', close: () => window.history.back() },
  ])('goes back to the overview with $way, through the history', async ({ db, close }) => {
    await renderTheGathering(db);
    await doneWithOpeningHands();
    fireEvent.click(screen.getByRole('button', { name: 'Trapped' }));

    close();

    await waitFor(() => expect(board()?.hasAttribute('data-view')).toBe(false));
  });
});
