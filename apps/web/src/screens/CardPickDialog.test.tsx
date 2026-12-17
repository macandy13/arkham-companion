// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { initI18n } from '../i18n';
import { CardPickDialog } from './CardPickDialog';

interface Card {
  code: string;
  name: string;
}

const knife: Card = { code: 'knife', name: 'Knife' };
const flashlight: Card = { code: 'flashlight', name: 'Flashlight' };
const paranoia: Card = { code: 'paranoia', name: 'Paranoia' };

describe('CardPickDialog', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('hands the tapped card on and closes', () => {
    const onPick = vi.fn();
    const onClose = vi.fn();
    render(
      <CardPickDialog
        name="attach-card"
        title="Attach to the Hallway"
        groups={[{ key: 'cards', cards: [knife, flashlight] }]}
        keyOf={(card) => card.code}
        onPick={onPick}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Flashlight' }));

    expect(onPick).toHaveBeenCalledWith(flashlight);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('lists titled groups as sections under the search box', () => {
    const onSearch = vi.fn();
    render(
      <CardPickDialog
        name="draw-weakness"
        title="Draw a weakness"
        groups={[
          { key: 'own', title: 'Roland Banks', cards: [knife] },
          { key: 'basic', title: 'Basic weaknesses', cards: [paranoia] },
        ]}
        keyOf={(card) => card.code}
        search={{ label: 'Search', text: '', onChange: onSearch }}
        onPick={() => {}}
        onClose={() => {}}
      />,
    );

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), {
      target: { value: 'para' },
    });

    expect(onSearch).toHaveBeenCalledWith('para');
    expect(
      within(screen.getByRole('region', { name: 'Basic weaknesses' })).getByRole('button'),
    ).toHaveProperty('textContent', 'Paranoia');
  });

  it('says why nothing is listed', () => {
    render(
      <CardPickDialog<Card>
        name="draw-weakness"
        title="Draw a weakness"
        groups={[]}
        keyOf={(card) => card.code}
        empty="No weakness has that name."
        onPick={() => {}}
        onClose={() => {}}
      />,
    );

    expect(screen.getByText('No weakness has that name.')).toBeTruthy();
  });
});
