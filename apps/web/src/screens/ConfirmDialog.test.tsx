// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { initI18n } from '../i18n';
import { ConfirmDialog } from './ConfirmDialog';

describe('ConfirmDialog', () => {
  beforeAll(() => initI18n('en'));
  afterEach(cleanup);

  it('asks its question under a kicker saying what it belongs to', () => {
    render(
      <ConfirmDialog
        kicker="Your games"
        title="Delete “The house is open”?"
        confirmLabel="Delete"
        onConfirm={() => {}}
        onCancel={() => {}}
      >
        <p>The game and its history are removed from this device.</p>
      </ConfirmDialog>,
    );

    const question = screen.getByRole('alertdialog', { name: 'Delete “The house is open”?' });
    expect(within(question).getByText('Your games')).toBeDefined();
  });

  it.each([
    { question: 'Delete the game?', removes: true, look: 'the red gem', danger: 'true' },
    { question: 'Move anyway?', removes: false, look: 'the amber gem', danger: undefined },
  ])('answers "$question" with $look', ({ question, removes, danger }) => {
    render(
      <ConfirmDialog
        kicker="Your games"
        title={question}
        confirmLabel="Yes"
        removes={removes}
        onConfirm={() => {}}
        onCancel={() => {}}
      >
        <p>Really?</p>
      </ConfirmDialog>,
    );

    expect(screen.getByRole('button', { name: 'Yes' }).dataset['danger']).toBe(danger);
  });
});
