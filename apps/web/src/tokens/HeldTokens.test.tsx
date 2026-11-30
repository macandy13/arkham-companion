// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  blankAsset,
  blankLocation,
  instanceId,
  investigatorId,
  newGame,
  playAreaOf,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { HeldTokens } from './HeldTokens';

const study = instanceId('study');
const lita = instanceId('lita_chantler');
const alder = investigatorId('alder');

/** Alder in the study with lita_chantler in play, holding 2 resources. */
const litaWithResources = () =>
  PlayTable.start(
    newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alder, { locationId: study })
      .withCard(lita, blankAsset('lita_chantler'), playAreaOf(alder), {
        tokens: { resource: 2 },
      }),
  );

// jsdom lays nothing out and has no pointer capture: the hit test under the pointer finds what a
// test puts under it (`underPointer`), and capture is stubbed.
describe('HeldTokens', () => {
  let underPointer: Element | null = null;
  beforeAll(async () => {
    await initI18n('en');
  });
  beforeEach(() => {
    underPointer = null;
    document.elementFromPoint = () => underPointer;
    Object.assign(HTMLElement.prototype, { setPointerCapture: () => {} });
  });
  afterEach(() => {
    cleanup();
    const element: object = HTMLElement.prototype;
    Reflect.deleteProperty(document, 'elementFromPoint');
    Reflect.deleteProperty(element, 'setPointerCapture');
  });

  /** Drags the token named `name` from (0, 0) to (300, 200), where `underPointer` lies. */
  async function dragOff(name: string) {
    const token = screen.getByRole('img', { name });
    fireEvent.pointerDown(token, { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(token, { pointerId: 1, clientX: 300, clientY: 200 });
    fireEvent.pointerUp(token, { pointerId: 1, clientX: 300, clientY: 200 });
    fireEvent.click(token);
    await act(async () => {});
  }

  it.each([
    { under: 'study', study: 1, lita: 1 },
    { under: 'pool', study: undefined, lita: 1 },
    { under: 'lita_chantler', study: undefined, lita: 2 },
  ])(
    'drops a resource dragged off lita_chantler on the $under: the study holds $study, lita_chantler $lita',
    async ({ under, study: onStudy, lita: onLita }) => {
      const table = litaWithResources();
      render(
        <PlayingOn table={table}>
          <section data-token-card="lita_chantler">
            <HeldTokens tokens={table.board.tokensOn(lita)} holder={lita} />
          </section>
          <section data-location="study">
            <h3>study</h3>
          </section>
          <section data-pool>
            <h3>pool</h3>
          </section>
        </PlayingOn>,
      );
      underPointer =
        under === 'lita_chantler'
          ? screen.getByRole('img', { name: '2 resources' })
          : screen.getByRole('heading', { name: under });

      await dragOff('2 resources');

      expect(table.board.tokensOn(study).resource).toBe(onStudy);
      expect(table.board.tokensOn(lita).resource).toBe(onLita);
    },
  );

  it('keeps the click that ends a drag from the card under the token, but lets a tap through', async () => {
    const table = litaWithResources();
    const openCard = vi.fn();
    render(
      <PlayingOn table={table}>
        <section data-token-card="lita_chantler" onClick={openCard}>
          <HeldTokens tokens={table.board.tokensOn(lita)} holder={lita} />
        </section>
      </PlayingOn>,
    );

    await dragOff('2 resources');
    expect(openCard).not.toHaveBeenCalled();

    const token = screen.getByRole('img', { name: '2 resources' });
    fireEvent.pointerDown(token, { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerUp(token, { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.click(token);
    expect(openCard).toHaveBeenCalledOnce();
  });

  it.each([
    { holder: lita, busy: false, drag: 'resource' },
    { holder: lita, busy: true, drag: undefined },
    { holder: undefined, busy: false, drag: undefined },
  ])(
    'marks the token draggable ($drag) with holder $holder while busy is $busy',
    ({ holder, busy, drag }) => {
      const table = litaWithResources();
      render(
        <PlayingOn table={table} busy={busy}>
          <HeldTokens tokens={table.board.tokensOn(lita)} holder={holder} />
        </PlayingOn>,
      );

      expect(screen.getByRole('img', { name: '2 resources' }).dataset['drag']).toBe(drag);
    },
  );
});
