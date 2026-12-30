// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { toCardCode } from '@arkham/carddata';
import {
  blankAgenda,
  blankLocation,
  blankPlayerAsset,
  blankTreachery,
  cardCode,
  encounterDeck,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  putAssetIntoPlay,
  type CardStats,
  type UsualPlaces,
} from '@arkham/engine';
import { CardTextsContext } from '../catalog/cardTexts';
import { initI18n } from '../i18n';
import type { MapPick } from '../state/app_state';
import { PlayingOn } from '../state/gameActions.test_support';
import { DecisionDialog } from './DecisionDialog';

const midnight = instanceId('midnight');
const study = instanceId('study');
const fog = instanceId('fog');
const alder = investigatorId('alder');
const fogCode = cardCode('Whispering Fog');
const fogText = 'Attached location gets +2 shroud.';

/**
 * Alder in the study has drawn Whispering Fog, a treachery the game runs no rules of, marked with
 * the places it usually goes (`usualPlaces`, none by default), the tests its revelation asks
 * for (`revelationTests`, none by default) and the damage and horror it deals
 * (`revelationWounds`, none by default) and the doom it places (`revelationDoom`, none by default).
 * The agenda in play is Midnight.
 */
const fogDrawn = ({
  usualPlaces,
  revelationTests,
  revelationWounds,
  revelationDoom,
}: {
  usualPlaces?: UsualPlaces;
  revelationTests?: CardStats['revelationTests'];
  revelationWounds?: CardStats['revelationWounds'];
  revelationDoom?: CardStats['revelationDoom'];
} = {}) => {
  const table = PlayTable.start(
    newGame()
      .withAgenda(midnight, blankAgenda('Midnight', fixed(5)))
      .withLocation(study, blankLocation('Study'), { revealed: true })
      .withInvestigator(alder, { name: 'Alder', locationId: study })
      .withCard(
        fog,
        blankTreachery('Whispering Fog', {
          byHand: true,
          ...(usualPlaces ? { usualPlaces } : {}),
          ...(revelationTests ? { revelationTests } : {}),
          ...(revelationWounds ? { revelationWounds } : {}),
          ...(revelationDoom ? { revelationDoom } : {}),
        }),
        encounterDeck,
      ),
  );
  table.drawEncounterCard(alder);
  return table;
};

/**
 * The first open decision of `table`, Whispering Fog printing `printed` (none for `null`), its map
 * picks going to `pickOnMap`.
 */
const renderFirstDecision = (
  table: PlayTable,
  printed: string | null = fogText,
  pickOnMap: (pick: MapPick) => void = () => {},
) => {
  const [decision] = table.board.decisions;
  if (!decision) throw new Error('a decision is open');
  render(
    <CardTextsContext.Provider
      value={(code) => (code === fogCode && printed !== null ? { text: printed } : undefined)}
    >
      <PlayingOn table={table} pickOnMap={pickOnMap}>
        <DecisionDialog board={table.board} decision={decision} />
      </PlayingOn>
    </CardTextsContext.Provider>,
  );
};

describe('ByHandPage', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('lists the text of the drawn Whispering Fog under its title as the job to do', () => {
    renderFirstDecision(fogDrawn());

    expect(screen.getByRole('heading', { name: 'Do Whispering Fog by hand' })).toBeDefined();
    expect(screen.getByRole('checkbox', { name: `${fogText} Do it at the table` })).toBeDefined();
  });

  it('keeps the printed lines of Whispering Fog apart in its job', () => {
    renderFirstDecision(
      fogDrawn(),
      'Revelation – Attach to your location.\nAttached location gets +2 shroud.',
    );

    expect(
      screen.getByRole('checkbox', {
        name: 'Revelation – Attach to your location. Attached location gets +2 shroud. Do it at the table',
      }),
    ).toBeDefined();
  });

  it('asks to do its text at the table when the catalog has no text for Whispering Fog', () => {
    renderFirstDecision(fogDrawn(), null);

    expect(
      screen.getByRole('checkbox', {
        name: 'Do its text at the table with your cards and on the board',
      }),
    ).toBeDefined();
  });

  it('ticks off its text as a job, which answers nothing', () => {
    const table = fogDrawn();
    renderFirstDecision(table);

    const job = screen.getByRole<HTMLInputElement>('checkbox', {
      name: `${fogText} Do it at the table`,
    });
    fireEvent.click(job);

    expect(job.checked).toBe(true);
    expect(table.board.decisions).toHaveLength(1);
  });

  it('reminds of Whispering Fog on the study, picked first, as it waits', async () => {
    const table = fogDrawn();
    renderFirstDecision(table);

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Whispering Fog' }));
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Study' }).checked).toBe(true);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remind' }));
    });

    expect(table.board.remindersOn({ card: study })).toMatchObject([{ text: fogText }]);
    expect(table.board.decisions).toHaveLength(1);
  });

  it('answers the decision on Done', async () => {
    const table = fogDrawn();
    renderFirstDecision(table);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    });

    expect(table.board.decisions).toEqual([]);
  });

  it("puts Whispering Fog into Alder's threat area on one tap, and it waits for Done", async () => {
    const table = fogDrawn({ usualPlaces: { threatArea: true, location: false } });
    renderFirstDecision(table);

    fireEvent.click(screen.getByRole('button', { name: "Into Alder's threat area" }));

    await waitFor(() =>
      expect(table.board.placeOf(fog)).toEqual({ kind: 'threatArea', investigator: alder }),
    );
    expect(table.board.decisions).toHaveLength(1);
  });

  it('starts picking a location on the map to attach Whispering Fog to on one tap', () => {
    const picks: MapPick[] = [];
    renderFirstDecision(
      fogDrawn({ usualPlaces: { threatArea: false, location: true } }),
      fogText,
      (pick) => picks.push(pick),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Attach to a location' }));

    expect(picks).toMatchObject([{ kind: 'attach', card: { id: fog } }]);
  });

  it.each<{ marked: UsualPlaces | undefined; taps: string[] }>([
    { marked: undefined, taps: [] },
    { marked: { threatArea: true, location: false }, taps: ["Into Alder's threat area"] },
    { marked: { threatArea: false, location: true }, taps: ['Attach to a location'] },
    {
      marked: { threatArea: true, location: true },
      taps: ['Attach to a location', "Into Alder's threat area"],
    },
    { marked: { threatArea: false, location: false }, taps: [] },
    {
      marked: { threatArea: false, location: false, nextToAgenda: true },
      taps: ['Next to the agenda deck'],
    },
    {
      marked: { threatArea: false, location: false, victoryDisplay: true, setAside: true },
      taps: ['Set aside', 'Into the victory display'],
    },
  ])('offers $taps for Whispering Fog marked $marked', ({ marked, taps }) => {
    renderFirstDecision(fogDrawn(marked === undefined ? {} : { usualPlaces: marked }));

    const adjust = screen.getByRole('region', { name: 'Adjust' });
    const offered = within(adjust)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))
      .filter(
        (name) =>
          [
            'Attach to a location',
            'Next to the agenda deck',
            'Into the victory display',
            'Set aside',
          ].includes(name ?? '') || name?.includes('threat area'),
      );
    expect(offered).toEqual(taps);
  });

  it("opens Alder's agility test at the difficulty Whispering Fog prints on one tap", () => {
    renderFirstDecision(fogDrawn({ revelationTests: [{ skill: 'agility', difficulty: 4 }] }));

    fireEvent.click(screen.getByRole('button', { name: 'Agility test (4)' }));

    const calculator = screen.getByRole('dialog', { name: 'Skill test' });
    const difficulty = within(calculator).getByRole('region', { name: 'Difficulty' });
    expect(difficulty.querySelector('data')?.value).toBe('4');
    expect(
      within(calculator)
        .getAllByRole('button', { pressed: true })
        .map((skill) => skill.dataset['skill']),
    ).toEqual(['agility']);
  });

  it.each<{ tests: CardStats['revelationTests']; taps: string[] }>([
    { tests: undefined, taps: [] },
    { tests: [], taps: [] },
    {
      tests: [
        { skill: 'intellect', difficulty: 3 },
        { skill: 'combat', difficulty: 3 },
      ],
      taps: ['Intellect test (3)', 'Combat test (3)'],
    },
    { tests: [{ skill: 'willpower' }], taps: ['Willpower test (X)'] },
  ])('offers $taps for Whispering Fog testing $tests', ({ tests, taps }) => {
    renderFirstDecision(fogDrawn(tests === undefined ? {} : { revelationTests: tests }));

    const adjust = screen.getByRole('region', { name: 'Adjust' });
    const offered = within(adjust)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))
      .filter((name) => name?.includes(' test ('));
    expect(offered).toEqual(taps);
  });

  it('puts the 1 damage and 1 horror Whispering Fog deals on Alder on one tap', async () => {
    const table = fogDrawn({ revelationWounds: [{ damage: 1, horror: 1 }] });
    renderFirstDecision(table);

    fireEvent.click(screen.getByRole('button', { name: 'Alder takes 1 damage and 1 horror' }));

    await waitFor(() =>
      expect(table.board.investigator(alder)).toMatchObject({ damage: 1, horror: 1 }),
    );
    expect(table.board.decisions).toHaveLength(1);
  });

  it.each<{ wounds: CardStats['revelationWounds']; taps: string[] }>([
    { wounds: undefined, taps: [] },
    { wounds: [], taps: [] },
    { wounds: [{ damage: 0, horror: 2, direct: true }], taps: ['Alder takes 2 direct horror'] },
  ])('offers $taps for Whispering Fog dealing $wounds', ({ wounds, taps }) => {
    renderFirstDecision(fogDrawn(wounds === undefined ? {} : { revelationWounds: wounds }));

    const adjust = screen.getByRole('region', { name: 'Adjust' });
    const offered = within(adjust)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))
      .filter((name) => name?.startsWith('Alder takes'));
    expect(offered).toEqual(taps);
  });

  it('places the 1 doom Whispering Fog puts on the agenda Midnight on one tap', async () => {
    const table = fogDrawn({ revelationDoom: [{ doom: 1, on: 'agenda' }] });
    renderFirstDecision(table);

    fireEvent.click(screen.getByRole('button', { name: 'Place 1 doom on Midnight' }));

    await waitFor(() => expect(table.board.agenda?.doom).toBe(1));
    expect(table.board.decisions).toHaveLength(1);
  });

  it.each<{ doom: CardStats['revelationDoom']; taps: string[] }>([
    { doom: undefined, taps: [] },
    { doom: [], taps: [] },
    { doom: [{ doom: 2, on: 'location' }], taps: ['Place 2 doom on Study'] },
  ])('offers $taps for Whispering Fog placing $doom', ({ doom, taps }) => {
    renderFirstDecision(fogDrawn(doom === undefined ? {} : { revelationDoom: doom }));

    const adjust = screen.getByRole('region', { name: 'Adjust' });
    const offered = within(adjust)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))
      .filter((name) => name?.startsWith('Place '));
    expect(offered).toEqual(taps);
  });

  describe('with an ally', () => {
    /**
     * Whispering Fog, dealing `wounds`, drawn by Alder, who controls the fake hound (3 health,
     * 1 sanity).
     */
    const fogDrawnWithHound = (wounds: NonNullable<CardStats['revelationWounds']>) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('Study'), { revealed: true })
          .withInvestigator(alder, { name: 'Alder', locationId: study })
          .withCardData(blankPlayerAsset('fake_hound', { health: fixed(3), sanity: 1 }))
          .withCard(
            fog,
            blankTreachery('Whispering Fog', {
              byHand: true,
              revelationWounds: wounds,
            }),
            encounterDeck,
          )
          .withTurnOf(alder),
      );
      table.play(putAssetIntoPlay(alder, toCardCode('fake_hound')));
      table.drawEncounterCard(alder);
      return table;
    };

    it('lets the players put the damage Whispering Fog deals Alder on the fake hound', async () => {
      const table = fogDrawnWithHound([{ damage: 1, horror: 1 }]);
      renderFirstDecision(table);

      fireEvent.click(screen.getByRole('button', { name: 'Alder takes 1 damage and 1 horror' }));
      const placement = screen.getByRole('dialog', { name: 'Place the damage and horror' });
      fireEvent.click(within(placement).getByRole('button', { name: 'More damage on fake_hound' }));
      fireEvent.click(within(placement).getByRole('button', { name: 'Done' }));

      await waitFor(() =>
        expect(table.board.investigator(alder)).toMatchObject({ damage: 0, horror: 1 }),
      );
      const [hound] = table.board.cardsIn({ kind: 'playArea', investigatorId: alder });
      expect(hound && table.board.tokensOn(hound.id)).toEqual({ damage: 1 });
      expect(table.board.decisions).toHaveLength(1);
    });

    it('puts the 2 direct damage Whispering Fog deals on Alder without asking about the hound', async () => {
      const table = fogDrawnWithHound([{ damage: 2, horror: 0, direct: true }]);
      renderFirstDecision(table);

      fireEvent.click(screen.getByRole('button', { name: 'Alder takes 2 direct damage' }));

      expect(screen.queryByRole('dialog', { name: 'Place the damage and horror' })).toBeNull();
      await waitFor(() =>
        expect(table.board.investigator(alder)).toMatchObject({ damage: 2, horror: 0 }),
      );
    });
  });
});
