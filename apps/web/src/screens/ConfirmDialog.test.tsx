// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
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
    expect(question.querySelector('hgroup > p')?.textContent).toBe('Your games');
  });
});
