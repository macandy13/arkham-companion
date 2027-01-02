// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  type CardCatalog,
  type CardCode,
  type InvestigatorDef,
  toCardCode,
} from '@arkham/carddata';
import { initI18n } from '../i18n';
import { InvestigatorPicker } from './InvestigatorPicker';

function makeInvestigator(overrides: Partial<InvestigatorDef>): InvestigatorDef {
  return {
    code: toCardCode('x'),
    name: 'X',
    factionCode: 'neutral',
    health: 7,
    sanity: 7,
    skills: { willpower: 3, intellect: 3, combat: 3, agility: 3 },
    packCode: 'pack1',
    cyclePosition: 1,
    parallel: false,
    chapter: 1,
    ...overrides,
  };
}

const catalog: CardCatalog = {
  packs: [
    { code: 'pack1', name: 'First Pack', position: 1, cyclePosition: 1, chapter: 1 },
    { code: 'pack2', name: 'Second Pack', position: 1, cyclePosition: 2, chapter: 2 },
  ],
  investigators: [
    makeInvestigator({
      code: toCardCode('a1'),
      name: 'Alder',
      factionCode: 'seeker',
      health: 6,
      sanity: 8,
      skills: { willpower: 1, intellect: 4, combat: 2, agility: 3 },
      imageSrc: '/front.png',
      backImageSrc: '/back.png',
      otherChapterCode: toCardCode('a2'),
    }),
    makeInvestigator({
      code: toCardCode('a2'),
      name: 'Alder',
      factionCode: 'seeker',
      chapter: 2,
      packCode: 'pack2',
      cyclePosition: 2,
      otherChapterCode: toCardCode('a1'),
    }),
    makeInvestigator({ code: toCardCode('b1'), name: 'Birch', factionCode: 'rogue' }),
    makeInvestigator({ code: toCardCode('c1'), name: 'Cedar', factionCode: 'mystic' }),
    makeInvestigator({ code: toCardCode('d1'), name: 'Dogwood' }),
    makeInvestigator({ code: toCardCode('e1'), name: 'Elm' }),
  ],
};

function Harness({
  initialSeats = [],
  ownedPacks,
  onSeats,
}: {
  initialSeats?: string[];
  ownedPacks?: ReadonlySet<string>;
  onSeats?: (codes: CardCode[]) => void;
}) {
  const [seats, setSeats] = useState(initialSeats.map(toCardCode));
  return (
    <InvestigatorPicker
      catalog={catalog}
      seats={seats}
      ownedPacks={ownedPacks}
      onSeatsChange={(codes) => {
        setSeats(codes);
        onSeats?.(codes);
      }}
    />
  );
}

/** The seat number on the named investigator's portrait, if they are picked. */
function seatOnPortrait(name: string) {
  const [portrait] = within(screen.getByRole('list', { name: 'Investigators' })).getAllByRole(
    'button',
    { name: new RegExp(name) },
  );
  return portrait!.querySelector('[data-seat]')?.getAttribute('data-seat');
}

function portraitNames() {
  const grid = screen.queryByRole('list', { name: 'Investigators' });
  if (!grid) return [];
  return within(grid)
    .getAllByRole('button')
    .map((b) => b.querySelector('span')?.textContent);
}

function openPortrait(name: string) {
  fireEvent.click(
    within(screen.getByRole('list', { name: 'Investigators' })).getAllByRole('button', {
      name: new RegExp(name),
    })[0]!,
  );
}

function openFilters() {
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
}

function selectInvestigator(name: string) {
  openPortrait(name);
  fireEvent.click(screen.getByRole('button', { name: 'Select' }));
}

describe('InvestigatorPicker', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('names its section without a heading of its own, as the page around it says what to do', () => {
    render(<Harness />);

    expect(screen.getByRole('region', { name: 'Choose investigators' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Choose investigators' })).toBeNull();
  });

  it('lists every investigator', () => {
    render(<Harness />);

    expect(portraitNames()).toEqual(['Alder', 'Alder', 'Birch', 'Cedar', 'Dogwood', 'Elm']);
  });

  it.each([
    ['health', '[data-stat="health"]', 'Health 6'],
    ['sanity', '[data-stat="sanity"]', 'Sanity 8'],
  ])("shows Alder's %s on the portrait", (_, selector, text) => {
    render(<Harness />);

    const [alder] = within(screen.getByRole('list', { name: 'Investigators' })).getAllByRole(
      'button',
      { name: /Alder/ },
    );

    expect(alder!.querySelector(selector)?.textContent).toBe(text);
  });

  it("shows the investigator's class on the portrait", () => {
    render(<Harness />);

    const birch = screen.getByRole('button', { name: /Birch/ });

    expect(within(birch).getByText('Rogue')).toBeTruthy();
  });

  it('lazy-loads portrait images from the ArkhamDB host', () => {
    render(<Harness />);

    const image = document.querySelector('img')!;

    expect(image.getAttribute('src')).toBe('https://arkhamdb.com/front.png');
    expect(image.getAttribute('loading')).toBe('lazy');
  });

  it('filters by name', () => {
    render(<Harness />);

    fireEvent.change(screen.getByLabelText('Search by name'), { target: { value: 'bir' } });

    expect(portraitNames()).toEqual(['Birch']);
  });

  it('filters by class chip', () => {
    render(<Harness />);
    openFilters();

    fireEvent.click(screen.getByRole('button', { name: 'Mystic' }));

    expect(portraitNames()).toEqual(['Cedar']);
  });

  it('filters by chapter', () => {
    render(<Harness />);
    openFilters();

    fireEvent.change(screen.getByLabelText('Chapter'), { target: { value: '2' } });

    expect(portraitNames()).toEqual(['Alder']);
  });

  it('filters by cycle', () => {
    render(<Harness />);
    openFilters();

    fireEvent.change(screen.getByLabelText('Cycle'), { target: { value: '2' } });

    expect(portraitNames()).toEqual(['Alder']);
  });

  it('filters by pack', () => {
    render(<Harness />);
    openFilters();

    fireEvent.change(screen.getByLabelText('Pack'), { target: { value: 'pack1' } });

    expect(portraitNames()).toEqual(['Alder', 'Birch', 'Cedar', 'Dogwood', 'Elm']);
  });

  it('hides the collection filter without owned packs', () => {
    render(<Harness />);
    openFilters();

    expect(screen.queryByLabelText('My collection')).toBeNull();
  });

  it('filters by owned packs when they are given', () => {
    render(<Harness ownedPacks={new Set(['pack2'])} />);
    openFilters();

    fireEvent.click(screen.getByLabelText('My collection'));

    expect(portraitNames()).toEqual(['Alder']);
  });

  it('shows a message when no investigator matches', () => {
    render(<Harness />);

    fireEvent.change(screen.getByLabelText('Search by name'), { target: { value: 'zzz' } });

    expect(screen.getByText('No investigators match the filters.')).toBeTruthy();
  });

  it('shows the class and chapter, health, sanity and skills in the detail sheet', () => {
    render(<Harness />);

    openPortrait('Alder');
    const sheet = screen.getByRole('dialog', { name: 'Alder' });

    expect(within(sheet).getByText('Seeker · Chapter 1')).toBeTruthy();
    expect(within(sheet).getByText('Health').nextElementSibling?.textContent).toBe('6');
    expect(within(sheet).getByText('Sanity').nextElementSibling?.textContent).toBe('8');
    expect(within(sheet).getByText('Intellect').nextElementSibling?.textContent).toBe('4');
  });

  it("opens the investigator's card from the detail sheet, which turns over to its back", () => {
    render(<Harness />);

    openPortrait('Alder');
    fireEvent.click(screen.getByRole('button', { name: 'Read Alder' }));
    fireEvent.click(screen.getByRole('button', { name: 'Look at the other side' }));

    expect(screen.getByRole('button', { name: 'Back to the side in play' })).toBeTruthy();
  });

  it('counts the filters set on the filter button', () => {
    render(<Harness />);
    openFilters();

    fireEvent.click(screen.getByRole('button', { name: 'Mystic' }));
    fireEvent.change(screen.getByLabelText('Chapter'), { target: { value: '1' } });

    expect(screen.getByRole('button', { name: 'Filters (2 set)' })).toBeTruthy();
  });

  it('closes the filter menu with its button', () => {
    render(<Harness />);
    openFilters();

    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));

    expect(screen.queryByLabelText('Chapter')).toBeNull();
  });

  it('shows no page arrows for ten investigators or fewer', () => {
    render(<Harness />);

    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
  });

  it('shows page arrows for more than ten investigators', () => {
    const eleven = [
      'Ash',
      'Beech',
      'Cherry',
      'Fir',
      'Hazel',
      'Larch',
      'Maple',
      'Oak',
      'Pine',
      'Rowan',
      'Willow',
    ];
    const trees = eleven.map((name) => makeInvestigator({ code: toCardCode(name), name }));
    render(
      <InvestigatorPicker
        catalog={{ packs: catalog.packs, investigators: trees }}
        seats={[]}
        onSeatsChange={() => {}}
      />,
    );

    expect(portraitNames()).toHaveLength(11);
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeTruthy();
  });

  it('links the detail sheet to the other chapter version', () => {
    render(<Harness />);

    openPortrait('Alder');
    fireEvent.click(screen.getByRole('button', { name: 'Show Chapter 2 version' }));

    const sheet = screen.getByRole('dialog', { name: 'Alder' });
    expect(within(sheet).getByText('Seeker · Chapter 2')).toBeTruthy();
  });

  it('closes the detail sheet', () => {
    render(<Harness />);

    openPortrait('Alder');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('numbers the selected investigators on their portraits in pick order', () => {
    render(<Harness />);

    selectInvestigator('Birch');
    selectInvestigator('Cedar');

    expect([seatOnPortrait('Birch'), seatOnPortrait('Cedar'), seatOnPortrait('Dogwood')]).toEqual([
      '1',
      '2',
      undefined,
    ]);
  });

  it("names the lead investigator's seat in their sheet, with no way to select them again", () => {
    render(<Harness initialSeats={['b1']} />);

    openPortrait('Birch');

    const sheet = screen.getByRole('dialog', { name: 'Birch' });
    expect(within(sheet).getByText('Lead investigator')).toBeTruthy();
    expect(within(sheet).queryByRole('button', { name: 'Select' })).toBeNull();
    expect(within(sheet).queryByRole('button', { name: 'Make lead investigator' })).toBeNull();
  });

  it('allows at most four seats', () => {
    render(<Harness initialSeats={['a1', 'b1', 'c1', 'd1']} />);

    openPortrait('Elm');

    expect(screen.getByRole('button', { name: 'Select' })).toHaveProperty('disabled', true);
  });

  it('removes a picked investigator from their sheet', () => {
    const emitted: string[][] = [];
    render(<Harness initialSeats={['b1', 'c1']} onSeats={(c) => emitted.push(c)} />);
    openPortrait('Birch');

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(emitted).toEqual([['c1']]);
    expect(seatOnPortrait('Cedar')).toBe('1');
  });

  it('turns the table to the investigator made lead, keeping the order round it', () => {
    const emitted: string[][] = [];
    render(<Harness initialSeats={['a1', 'b1', 'c1', 'd1']} onSeats={(c) => emitted.push(c)} />);
    openPortrait('Cedar');

    expect(within(screen.getByRole('dialog', { name: 'Cedar' })).getByText('Seat 3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Make lead investigator' }));

    expect(emitted).toEqual([['c1', 'd1', 'a1', 'b1']]);
  });
});
