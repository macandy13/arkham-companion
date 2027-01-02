// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cardCode, investigatorCode, type ProposedChange } from '@arkham/engine';
import { initI18n } from '../i18n';
import { ExperienceSum, experienceSum } from './ExperienceSum';

const roland = investigatorCode('01001');
const daisy = investigatorCode('01002');
// Cards of The Gathering, which the catalog names.
const ghoulPriest = cardCode('01116');
const attic = cardCode('01113');

/** The rows of the summary's table, each as its label and number. */
function rows(): string[][] {
  return within(screen.getByRole('table', { name: 'Experience' }))
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent ?? ''));
}

describe('ExperienceSum', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('adds up the victory display and the bonus to the experience each investigator earns', () => {
    const from = {
      printed: 2,
      victory: [
        { card: ghoulPriest, points: 2 },
        { card: attic, points: 1 },
      ],
      perCard: 0,
    };
    render(
      <ExperienceSum
        idPrefix="resolution"
        changes={[
          { kind: 'command', command: { type: 'AwardXp', code: roland, amount: 5, from } },
          { kind: 'command', command: { type: 'AwardXp', code: daisy, amount: 5, from } },
        ]}
      />,
    );

    expect(rows()).toEqual([
      ['Ghoul Priest', '2'],
      ['Attic', '1'],
      ['Victory points', '3'],
      ['Bonus from the resolution', '+2'],
      ['Experience each', '5'],
    ]);
  });

  it('says the victory display is empty when the resolution counted it and found nothing', () => {
    const from = { printed: 2, victory: [], perCard: 0 };
    render(
      <ExperienceSum
        idPrefix="resolution"
        changes={[{ kind: 'command', command: { type: 'AwardXp', code: roland, amount: 2, from } }]}
      />,
    );

    expect(rows()).toEqual([
      ['No cards in the victory display', '0'],
      ['Victory points', '0'],
      ['Bonus from the resolution', '+2'],
      ['Experience each', '2'],
    ]);
  });

  it('shows nothing when the resolution awards no experience', () => {
    render(
      <ExperienceSum
        idPrefix="resolution"
        changes={[{ kind: 'byHand', textKey: 'scenario.theGathering.resolution.upgradeDecks' }]}
      />,
    );

    expect(screen.queryByRole('region', { name: 'Experience' })).toBeNull();
  });
});

describe('experienceSum', () => {
  const printedOnly: ProposedChange = {
    kind: 'command',
    command: { type: 'AwardXp', code: daisy, amount: 1 },
  };
  const counted: ProposedChange = {
    kind: 'command',
    command: {
      type: 'AwardXp',
      code: roland,
      amount: 4,
      from: { printed: 1, victory: [{ card: ghoulPriest, points: 2 }], perCard: 1 },
    },
  };

  it.each([
    {
      case: 'an award that only prints its amount sums to itself',
      changes: [printedOnly],
      expected: { printed: 1, perCard: 0, total: 1 },
    },
    {
      case: 'the award from the victory display wins over a printed one before it',
      changes: [printedOnly, counted],
      expected: {
        victory: [{ card: ghoulPriest, points: 2 }],
        printed: 1,
        perCard: 1,
        total: 4,
      },
    },
    {
      case: 'a step counting only other cards shows no victory display',
      changes: [
        {
          kind: 'command',
          command: {
            type: 'AwardXp',
            code: roland,
            amount: 3,
            from: { printed: 0, victory: [], perCard: 3 },
          },
        },
      ] satisfies ProposedChange[],
      expected: { printed: 0, perCard: 3, total: 3 },
    },
  ])('$case', ({ changes, expected }) => {
    expect(experienceSum(changes)).toEqual(expected);
  });
});
