// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  cardImagePath,
  blankAgenda,
  blankEnemy,
  blankLocation,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { CardDialog } from './CardDialog';

const study = instanceId('study');
const alder = investigatorId('alder');

describe('CardDialog', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** Alder in the Study, the Ghoul Priest engaged with them, the agenda "What's Going On?!". */
  const board = () =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { name: 'Alder', locationId: study })
        .withAgenda(instanceId('agenda'), blankAgenda("What's Going On?!", null))
        .withCard(instanceId('ghoul_priest'), blankEnemy('Ghoul Priest'), engagedWith(alder)),
    ).board;
  const ghoulPriest = () => board().cardsIn({ kind: 'engaged', investigatorId: alder })[0];
  const agenda = () => board().cardsIn({ kind: 'agendaDeck' })[0];

  it.each([
    { what: 'an upright card beside the page', card: ghoulPriest, actor: true, shell: 'beside' },
    { what: 'a sideways card over the page', card: agenda, actor: true, shell: 'above' },
    {
      what: 'the investigator over a page without a card',
      card: () => undefined,
      actor: true,
      shell: 'portrait',
    },
    {
      what: 'the page alone without a card or investigator',
      card: () => undefined,
      actor: false,
      shell: 'page',
    },
  ])('lays out $what', ({ card, actor, shell }) => {
    const subject = card();
    render(
      <CardDialog
        name="decision"
        {...(subject ? { card: subject } : {})}
        {...(actor ? { actor: board().investigator(alder) } : {})}
        title="Attack of opportunity"
        onCancel={() => {}}
      >
        <p>The page</p>
      </CardDialog>,
    );

    expect(screen.getByRole('dialog').dataset['shell']).toBe(shell);
  });

  it.each([
    { what: 'drawn as its portrait card', drawn: true },
    { what: 'as its upright picture', drawn: false },
  ])('stands a location beside the page $what', ({ drawn }) => {
    render(
      <CardDialog
        name="location"
        card={board().cardFace(study)}
        {...(drawn ? { drawn: <svg aria-label="the Study's card" /> } : {})}
        title="Study"
        onCancel={() => {}}
      >
        <p>The page</p>
      </CardDialog>,
    );

    expect(screen.getByRole('dialog').dataset['shell']).toBe('beside');
  });

  it('puts who acts in the kicker over the title, and opens the card whole when tapped', () => {
    const ghoul = ghoulPriest();
    if (!ghoul) throw new Error('the Ghoul Priest is engaged');
    render(
      <CardDialog
        name="decision"
        card={ghoul}
        actor={board().investigator(alder)}
        kicker="Alder decides"
        title="Attack of opportunity"
        onCancel={() => {}}
      >
        <p>The page</p>
      </CardDialog>,
    );

    expect(screen.getByRole('heading', { name: 'Attack of opportunity' })).toBeDefined();
    expect(screen.getByText('Alder decides')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Read Ghoul Priest' }));

    expect(screen.getByRole('dialog', { name: 'Ghoul Priest' })).toBeDefined();
  });

  describe('showing its card whole, as the details of a location, agenda or act do', () => {
    /** The details of the revealed Study, its drawing beside the page, the Study's back named or not. */
    function renderStudy(back: boolean) {
      const card = {
        ...board().cardFace(study),
        ...(back ? { backImage: cardImagePath('/bundles/cards/study_back.png') } : {}),
      };
      render(
        <CardDialog
          name="location"
          card={card}
          drawn={<svg aria-label="the Study's card" />}
          whole
          title="Study"
          onCancel={() => {}}
        >
          <p>The page</p>
        </CardDialog>,
      );
    }

    it('turns a card with a back over in place with its button, opening no second view', () => {
      renderStudy(true);

      fireEvent.click(screen.getByRole('button', { name: 'Look at the other side' }));

      expect(screen.getByRole('button', { name: 'Back to the side in play' })).toBeDefined();
      expect(screen.queryByLabelText("the Study's card")).toBeNull();
      expect(screen.getAllByRole('dialog')).toHaveLength(1);
    });

    it('leaves the card as it is on a tap on the card itself', () => {
      renderStudy(true);

      fireEvent.click(screen.getByLabelText("the Study's card"));

      expect(screen.getByLabelText("the Study's card")).toBeDefined();
      expect(screen.getByRole('button', { name: 'Look at the other side' })).toBeDefined();
    });

    it('shows a card without a back with no button at all', () => {
      renderStudy(false);

      expect(screen.getByLabelText("the Study's card")).toBeDefined();
      expect(screen.queryByRole('button', { name: /Read|other side/ })).toBeNull();
    });

    it('starts over on the revealed side when the Study is revealed with its details open', () => {
      const card = {
        ...board().cardFace(study),
        backImage: cardImagePath('/bundles/cards/study_back.png'),
      };
      const details = (side: 'front' | 'back') => (
        <CardDialog
          name="location"
          card={card}
          side={side}
          drawn={<svg aria-label={`the Study's ${side} drawn`} />}
          whole
          title="Study"
          onCancel={() => {}}
        >
          <p>The page</p>
        </CardDialog>
      );
      const { rerender } = render(details('back'));

      rerender(details('front'));

      expect(screen.getByLabelText("the Study's front drawn")).toBeDefined();
      expect(screen.getByRole('button', { name: 'Look at the other side' })).toBeDefined();
    });

    it('asks before it shows the back of the agenda, whose back would spoil what comes next', () => {
      const card = {
        ...board().cardFace(instanceId('agenda')),
        backImage: cardImagePath('/bundles/cards/agenda_back.png'),
      };
      render(
        <CardDialog name="book" card={card} whole title="What's Going On?!" onCancel={() => {}}>
          <p>The page</p>
        </CardDialog>,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Look at the other side' }));
      const question = screen.getByRole('alertdialog', {
        name: "Look at the other side of What's Going On?!?",
      });
      fireEvent.click(within(question).getByRole('button', { name: 'Look at the other side' }));

      expect(screen.getByRole('button', { name: 'Back to the side in play' })).toBeDefined();
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
  });

  it('fans the cards waiting after its own behind it, next first', () => {
    const [priest, rat, cultist] = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { name: 'Alder', locationId: study })
        .withCard(instanceId('ghoul_priest'), blankEnemy('Ghoul Priest'), engagedWith(alder))
        .withCard(instanceId('rat'), blankEnemy('Swarm of Rats'), engagedWith(alder))
        .withCard(instanceId('cultist'), blankEnemy('Acolyte'), engagedWith(alder)),
    ).board.cardsIn({ kind: 'engaged', investigatorId: alder });
    render(
      <CardDialog
        name="decision"
        card={priest!}
        waiting={[rat!, cultist!]}
        title="Attack of opportunity"
        onCancel={() => {}}
      >
        <p>The page</p>
      </CardDialog>,
    );

    const waiting = screen.getByRole('list', { name: 'Waiting next' });
    expect([...waiting.querySelectorAll('li')].map((card) => card.textContent)).toEqual([
      'Swarm of Rats',
      'Acolyte',
    ]);
    expect(screen.getByRole('button', { name: /Ghoul Priest/ })).toBeDefined();
  });

  it.each([
    { justDrawn: true, shown: 'true' },
    { justDrawn: false, shown: undefined },
  ])('with justDrawn $justDrawn, marks its card data-just-drawn $shown', ({ justDrawn, shown }) => {
    render(
      <CardDialog
        name="decision"
        card={ghoulPriest()!}
        justDrawn={justDrawn}
        title="Attack of opportunity"
        onCancel={() => {}}
      >
        <p>The page</p>
      </CardDialog>,
    );

    const card = screen.getByRole('button', { name: /Ghoul Priest/ });
    expect(card.closest('figure')?.dataset['justDrawn']).toBe(shown);
  });

  it.each([
    { lowered: false, handle: 'Lower to reach the board', asks: true, shown: undefined },
    { lowered: true, handle: 'Raise the dialog', asks: false, shown: 'true' },
  ])(
    'lowered $lowered, it shows data-lowered $shown and its handle asks for lowered $asks',
    ({ lowered, handle, asks, shown }) => {
      const onLower = vi.fn();
      render(
        <CardDialog
          name="decision"
          title="Attack of opportunity"
          onCancel={() => {}}
          lowered={lowered}
          onLower={onLower}
        >
          <p>The page</p>
        </CardDialog>,
      );
      const dialog = screen.getByRole('dialog');

      fireEvent.click(screen.getByRole('button', { name: handle }));

      expect(onLower).toHaveBeenCalledWith(asks);
      expect(dialog.dataset['lowered']).toBe(shown);
      expect(dialog.hasAttribute('open')).toBe(true);
    },
  );

  it('passes Escape on to the caller, which may refuse it', () => {
    const onCancel = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <CardDialog name="decision" title="Attack of opportunity" onCancel={onCancel}>
        <p>The page</p>
      </CardDialog>,
    );

    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));

    expect(onCancel).toHaveBeenCalledOnce();
  });
});
