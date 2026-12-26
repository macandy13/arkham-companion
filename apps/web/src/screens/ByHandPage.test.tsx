// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  cardCode,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { CardTextsContext } from '../catalog/cardTexts';
import { initI18n } from '../i18n';
import type { MapPick } from '../state/appStore';
import { PlayingOn } from '../state/gameActions.test_support';
import { namesAttachOnly } from './ByHandPage';
import { DecisionDialog } from './DecisionDialog';

const study = instanceId('study');
const fog = instanceId('fog');
const alder = investigatorId('alder');
const fogCode = cardCode('Whispering Fog');
const fogText = 'Attached location gets +2 shroud.';

/** Alder in the study has drawn Whispering Fog, a treachery the game runs no rules of. */
const fogDrawn = () => {
  const table = PlayTable.start(
    newGame()
      .withLocation(study, blankLocation('Study'), { revealed: true })
      .withInvestigator(alder, { name: 'Alder', locationId: study })
      .withCard(fog, blankTreachery('Whispering Fog', { byHand: true }), encounterDeck),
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
    const table = fogDrawn();
    renderFirstDecision(table);

    fireEvent.click(screen.getByRole('button', { name: "Into Alder's threat area" }));

    await waitFor(() =>
      expect(table.board.placeOf(fog)).toEqual({ kind: 'threatArea', investigator: alder }),
    );
    expect(table.board.decisions).toHaveLength(1);
  });

  it('starts picking a location on the map to attach Whispering Fog to on one tap', () => {
    const picks: MapPick[] = [];
    renderFirstDecision(fogDrawn(), fogText, (pick) => picks.push(pick));

    fireEvent.click(screen.getByRole('button', { name: 'Attach to a location' }));

    expect(picks).toMatchObject([{ kind: 'attach', card: { id: fog } }]);
  });

  it.each([
    {
      printed: 'Revelation – Attach to your location.',
      first: 'Attach to a location',
    },
    {
      printed: 'Revelation – Put Whispering Fog into play in your threat area.',
      first: "Into Alder's threat area",
    },
    { printed: null, first: "Into Alder's threat area" },
  ])('offers "$first" first when Whispering Fog prints "$printed"', ({ printed, first }) => {
    renderFirstDecision(fogDrawn(), printed);

    const adjust = screen.getByRole('region', { name: 'Adjust' });
    expect(within(adjust).getAllByRole('button')[0]?.getAttribute('aria-label')).toBe(first);
  });
});

describe('namesAttachOnly', () => {
  it.each([
    { text: 'Revelation – Attach to your location.', attach: true },
    { text: 'Enthüllung – Lege Verdeckender Nebel an deinen Ort an.', attach: true },
    { text: 'Der angehängte Ort erhält +2 Verhüllung.', attach: true },
    { text: 'Revelation – Put Dissonant Voices into play in your threat area.', attach: false },
    { text: 'Enthüllung – Lege Dissonante Stimmen in deinen Bedrohungsbereich.', attach: false },
    { text: 'Enthüllung – Lege Dissonante Stimmen in deine Bedrohungszone.', attach: false },
    { text: 'Revelation – Take 2 horror.', attach: false },
    { text: 'Enthüllung – Nimm 2 Horror.', attach: false },
  ])('reads "$text" as attach only: $attach', ({ text, attach }) => {
    expect(namesAttachOnly(text)).toBe(attach);
  });
});
