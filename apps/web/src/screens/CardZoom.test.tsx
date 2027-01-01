// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cardCode,
  cardImagePath,
  cardName,
  instanceId,
  trait,
  type CardFaceView,
} from '@arkham/engine';
import { CardTextsContext } from '../catalog/cardTexts';
import { initI18n } from '../i18n';
import { CardZoom } from './CardZoom';
import { useDetailView } from './useDetailView';

describe('CardZoom', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('reads a treachery without a picture from its name, type and traits', () => {
    const plainCurse: CardFaceView = {
      id: instanceId('plain_curse'),
      code: cardCode('plain_curse'),
      name: cardName('plain_curse'),
      type: 'treachery',
      traits: [trait('Curse'), trait('Omen')],
    };

    render(<CardZoom card={plainCurse} onClose={() => {}} />);

    const zoom = within(screen.getByRole('dialog', { name: 'plain_curse' }));
    expect(zoom.getByRole('heading', { name: 'plain_curse' })).toBeTruthy();
    expect(zoom.getByText('Treachery · Curse. Omen.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Look at the other side' })).toBeNull();
  });

  it("shows a treachery's picture upright once it has loaded, its ArkhamDB page linked under its text", () => {
    const picturedCurse: CardFaceView = {
      id: instanceId('pictured_curse'),
      code: cardCode('pictured_curse'),
      name: cardName('pictured_curse'),
      type: 'treachery',
      traits: [trait('Curse')],
      image: cardImagePath('/bundles/cards/curse_front.png'),
    };
    render(<CardZoom card={picturedCurse} onClose={() => {}} />);
    const zoom = within(screen.getByRole('dialog', { name: 'pictured_curse' }));
    const front = zoom.getByRole('img', { name: 'The front of pictured_curse' });
    const shownBeforeLoad = front.closest('figure')?.hasAttribute('data-picture');

    fireEvent.load(front);

    expect(shownBeforeLoad).toBe(false);
    expect(front.closest('figure')?.getAttribute('data-picture')).toBe('shown');
    expect(front.getAttribute('src')).toBe('https://arkhamdb.com/bundles/cards/curse_front.png');
    expect(zoom.getByRole('link', { name: 'Open on ArkhamDB' }).getAttribute('href')).toBe(
      'https://arkhamdb.com/card/pictured_curse',
    );
  });

  it('reads the back of an act printed as a Bystander as that Bystander, upright, with its text', () => {
    const harlanIsInDanger: CardFaceView = {
      id: instanceId('harlan_is_in_danger'),
      code: cardCode('harlan_is_in_danger'),
      name: cardName('Harlan Is in Danger!'),
      type: 'act',
      traits: [],
      backImage: cardImagePath('/bundles/cards/harlan_earnstone.png'),
      reverseCard: {
        code: cardCode('harlan_earnstone'),
        name: cardName('Harlan Earnstone'),
        type: 'asset',
      },
    };
    const harlanText = { text: 'Put Harlan Earnstone into play in Easttown.' };
    render(
      <CardTextsContext.Provider
        value={(code) => (code === cardCode('harlan_earnstone') ? harlanText : undefined)}
      >
        <CardZoom card={harlanIsInDanger} side="back" onClose={() => {}} />
      </CardTextsContext.Provider>,
    );
    const zoom = within(screen.getByRole('dialog', { name: 'Harlan Earnstone' }));

    expect(zoom.getByText('Asset')).toBeTruthy();
    expect(zoom.getByText(harlanText.text)).toBeTruthy();
    expect(zoom.getByRole('img').closest('figure')?.dataset.card).toBe('asset');
  });

  it('turns over to the picture of the back, which shows once it has loaded', () => {
    const twoSidedCurse: CardFaceView = {
      id: instanceId('two_sided_curse'),
      code: cardCode('two_sided_curse'),
      name: cardName('two_sided_curse'),
      type: 'treachery',
      traits: [],
      image: cardImagePath('/bundles/cards/curse_front.png'),
      backImage: cardImagePath('/bundles/cards/curse_back.png'),
    };
    render(<CardZoom card={twoSidedCurse} onClose={() => {}} />);

    fireEvent.click(screen.getByRole('button', { name: 'Look at the other side' }));

    const back = screen.getByRole('img', { name: 'The back of two_sided_curse' });
    const shownBeforeLoad = back.closest('figure')?.hasAttribute('data-picture');
    fireEvent.load(back);
    expect(back.getAttribute('src')).toBe('https://arkhamdb.com/bundles/cards/curse_back.png');
    expect(shownBeforeLoad).toBe(false);
    expect(back.closest('figure')?.getAttribute('data-picture')).toBe('shown');
    expect(screen.getByRole('button', { name: 'Back to the side in play' })).toBeTruthy();
  });

  describe('asking before it shows a side that would spoil the story', () => {
    const lockedDoor: CardFaceView = {
      id: instanceId('locked_door_agenda'),
      code: cardCode('locked_door_agenda'),
      name: cardName('Locked Door'),
      type: 'agenda',
      traits: [],
      backImage: cardImagePath('/bundles/cards/locked_door_back.png'),
    };

    it('keeps the front of the agenda when the players cancel the question', () => {
      render(<CardZoom card={lockedDoor} onClose={() => {}} />);

      fireEvent.click(screen.getByRole('button', { name: 'Look at the other side' }));
      const question = screen.getByRole('alertdialog', {
        name: 'Look at the other side of Locked Door?',
      });
      fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(screen.queryByRole('img', { name: 'The back of Locked Door' })).toBeNull();
    });

    it('turns the agenda freely back and forth once the players said yes', () => {
      render(<CardZoom card={lockedDoor} onClose={() => {}} />);

      fireEvent.click(screen.getByRole('button', { name: 'Look at the other side' }));
      const question = screen.getByRole('alertdialog');
      fireEvent.click(within(question).getByRole('button', { name: 'Look at the other side' }));
      fireEvent.click(screen.getByRole('button', { name: 'Back to the side in play' }));
      fireEvent.click(screen.getByRole('button', { name: 'Look at the other side' }));

      expect(screen.getByRole('img', { name: 'The back of Locked Door' })).toBeTruthy();
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it("asks before it shows an unrevealed location's revealed side", () => {
      const hiddenCellar: CardFaceView = {
        id: instanceId('hidden_cellar'),
        code: cardCode('hidden_cellar'),
        name: cardName('Hidden Cellar'),
        type: 'location',
        traits: [],
        backImage: cardImagePath('/bundles/cards/hidden_cellar_back.png'),
      };
      render(<CardZoom card={hiddenCellar} side="back" onClose={() => {}} />);

      fireEvent.click(screen.getByRole('button', { name: 'Look at the other side' }));

      expect(
        screen.getByRole('alertdialog', { name: 'Look at the other side of Hidden Cellar?' }),
      ).toBeTruthy();
    });
  });

  describe('with the card catalog loaded', () => {
    const lostRoad: CardFaceView = {
      id: instanceId('lost_road'),
      code: cardCode('lost_road'),
      name: cardName('lost_road'),
      type: 'location',
      traits: [],
      backImage: cardImagePath('/bundles/cards/lost_road_back.png'),
    };
    const lostRoadTexts = {
      text: 'Front words.\nFront ability.',
      backText: 'Back words.',
    };
    const withTexts = (card: CardFaceView) => (
      <CardTextsContext.Provider value={(code) => (code === card.code ? lostRoadTexts : undefined)}>
        <CardZoom card={card} onClose={() => {}} />
      </CardTextsContext.Provider>
    );

    it('prints the game text of the side it shows, each ability a paragraph', () => {
      render(withTexts(lostRoad));
      const zoom = within(screen.getByRole('dialog', { name: 'lost_road' }));
      const front = zoom.getAllByRole('paragraph').map((line) => line.textContent);

      fireEvent.click(zoom.getByRole('button', { name: 'Look at the other side' }));

      expect(front).toEqual(['Location', 'Front words.', 'Front ability.']);
      expect(zoom.getByText('Back words.')).toBeTruthy();
      expect(zoom.queryByText('Front words.')).toBeNull();
    });

    it('opens on the back of the Lost Road, with its text, when asked to', () => {
      render(
        <CardTextsContext.Provider
          value={(code) => (code === lostRoad.code ? lostRoadTexts : undefined)}
        >
          <CardZoom card={lostRoad} side="back" onClose={() => {}} />
        </CardTextsContext.Provider>,
      );
      const zoom = within(screen.getByRole('dialog', { name: 'lost_road' }));

      expect(zoom.getByText('Back words.')).toBeTruthy();
      expect(zoom.getByRole('button', { name: 'Look at the other side' })).toBeTruthy();
    });

    it("prints a treachery's game text as plain text under its type and traits", () => {
      const fogOfWords: CardFaceView = {
        id: instanceId('fog_of_words'),
        code: cardCode('fog_of_words'),
        name: cardName('fog_of_words'),
        type: 'treachery',
        traits: [trait('Hazard')],
      };
      render(
        <CardTextsContext.Provider
          value={(code) => (code === fogOfWords.code ? { text: 'Revelation words.' } : undefined)}
        >
          <CardZoom card={fogOfWords} onClose={() => {}} />
        </CardTextsContext.Provider>,
      );

      const zoom = within(screen.getByRole('dialog', { name: 'fog_of_words' }));
      expect(zoom.getAllByRole('paragraph').map((line) => line.textContent)).toEqual([
        'Treachery · Hazard.',
        'Revelation words.',
      ]);
    });
  });

  it('closes with its × button', () => {
    let closed = false;
    render(
      <CardZoom
        card={{
          name: cardName('plain_curse'),
          type: 'treachery',
          traits: [],
        }}
        onClose={() => {
          closed = true;
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(closed).toBe(true);
  });
});

describe('CardZoom on a phone held upright', () => {
  const plainCurse: CardFaceView = {
    id: instanceId('plain_curse'),
    code: cardCode('plain_curse'),
    name: cardName('plain_curse'),
    type: 'treachery',
    traits: [],
  };

  beforeAll(async () => {
    await initI18n('en');
  });
  beforeEach(() => {
    // jsdom has no media queries, so the zoom is told it is on a phone.
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });
  afterEach(() => {
    // Off the card's entry first, so a zoom left open drops nothing into the next test.
    window.history.replaceState(null, '');
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('closes on the back gesture, which leaves the entry it opened', () => {
    const onClose = vi.fn();
    render(<CardZoom card={plainCurse} onClose={onClose} />);
    const opened = window.history.state;

    window.dispatchEvent(new PopStateEvent('popstate'));

    expect(opened).toEqual({ cardView: expect.any(String) });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('steps back through the history once from its × button, however often it is tapped', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    const onClose = vi.fn();
    render(<CardZoom card={plainCurse} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(back).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  /**
   * The detail view with buttons that open the curse zoomed over it, close the view, and take the
   * curse away while it is open, as when its card leaves play.
   */
  function CurseOverTheDetailView() {
    const detail = useDetailView();
    const [zoomed, setZoomed] = useState(false);
    return (
      <>
        <p>{detail.target ? 'Detail view' : 'Overview'}</p>
        <button type="button" onClick={() => detail.open({ row: 'map' })}>
          Open the detail view
        </button>
        <button type="button" onClick={detail.close}>
          Close the detail view
        </button>
        <button type="button" onClick={() => setZoomed(true)}>
          Zoom the curse
        </button>
        <button type="button" onClick={() => setZoomed(false)}>
          Take the curse away
        </button>
        {zoomed && <CardZoom card={plainCurse} onClose={() => setZoomed(false)} />}
      </>
    );
  }

  it('closes on its × over the detail view, which stays open', async () => {
    render(<CurseOverTheDetailView />);
    fireEvent.click(screen.getByRole('button', { name: 'Open the detail view' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom the curse' }));

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('Detail view')).toBeTruthy();
  });

  it('drops its entry as it goes while open, so the detail view still closes with its ×', async () => {
    render(<CurseOverTheDetailView />);
    fireEvent.click(screen.getByRole('button', { name: 'Open the detail view' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom the curse' }));
    fireEvent.click(screen.getByRole('button', { name: 'Take the curse away' }));
    await waitFor(() => expect(window.history.state).not.toHaveProperty('cardView'));

    fireEvent.click(screen.getByRole('button', { name: 'Close the detail view' }));

    await waitFor(() => expect(screen.getByText('Overview')).toBeTruthy());
  });
});
