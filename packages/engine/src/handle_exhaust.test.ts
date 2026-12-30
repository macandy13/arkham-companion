import { describe, expect, it } from 'vitest';
import {
  blankAsset,
  blankLocation,
  blankTreachery,
  exhaustCard,
  instanceId,
  investigatorId,
  newGame,
  playAreaOf,
  readyCard,
  setAside,
  threatAreaOf,
  type Command,
} from './index';
import { rejectionFrom, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const lita = instanceId('lita');
const frozenInFear = instanceId('frozen_in_fear');
const spareLita = instanceId('spare_lita');

/**
 * Alice in the hall, controlling the story asset Lita, with Frozen in Fear in her threat area and
 * a second Lita set aside.
 */
const litaCard = blankAsset('lita');
const aliceWithLita = newGame()
  .withLocation(hall, blankLocation('hall'))
  .withInvestigator(alice, { locationId: hall })
  .withCard(lita, litaCard, playAreaOf(alice))
  .withCard(frozenInFear, blankTreachery('frozen_in_fear'), threatAreaOf(alice))
  .withCard(spareLita, litaCard, setAside);

describe('ExhaustCard and ReadyCard on a story asset', () => {
  it('exhausts the asset and readies it again', () => {
    const { context, state } = aliceWithLita.start();

    const exhausted = stateAfter(context, state, exhaustCard(lita));
    const readied = stateAfter(context, exhausted, readyCard(lita));

    expect(exhausted.cards[lita]!.exhausted).toBe(true);
    expect(readied.cards[lita]!.exhausted).toBe(false);
  });

  it('leaves an exhausted asset exhausted and a ready one ready', () => {
    const { context, state } = aliceWithLita.start();
    const exhausted = stateAfter(context, state, exhaustCard(lita));

    expect(stateAfter(context, exhausted, exhaustCard(lita))).toBe(exhausted);
    expect(stateAfter(context, state, readyCard(lita))).toBe(state);
  });

  it('exhausts a treachery in play too, as any card in play can be exhausted', () => {
    const { context, state } = aliceWithLita.start();

    expect(
      stateAfter(context, state, exhaustCard(frozenInFear)).cards[frozenInFear]!.exhausted,
    ).toBe(true);
  });

  it('lets a card effect ready an asset that does not ready in the upkeep phase', () => {
    const { context, state } = aliceWithLita.start();
    const throughUpkeep: Command = { type: 'ExhaustCard', cardId: lita, throughUpkeep: true };

    const readied = stateAfter(context, state, throughUpkeep, readyCard(lita));

    expect(readied.cards[lita]!.exhausted).toBe(false);
  });

  it('notes once that an asset exhausted already does not ready in the upkeep phase', () => {
    const { context, state } = aliceWithLita.start();
    const throughUpkeep: Command = { type: 'ExhaustCard', cardId: lita, throughUpkeep: true };

    const noted = stateAfter(context, state, exhaustCard(lita), throughUpkeep, throughUpkeep);

    expect(noted.cards[lita]!.exhausted).toBe(true);
    expect(noted.meta.exhaustedThroughUpkeep).toEqual([lita]);
  });

  it('forgets that an asset does not ready once it leaves play', () => {
    const { context, state } = aliceWithLita.start();

    const gone = stateAfter(
      context,
      state,
      { type: 'ExhaustCard', cardId: lita, throughUpkeep: true },
      { type: 'MoveCard', cardId: lita, to: setAside },
    );

    expect(gone.meta.exhaustedThroughUpkeep).toBeUndefined();
  });

  it('refuses to exhaust an asset out of play', () => {
    const { context, state } = aliceWithLita.start();

    expect(rejectionFrom(context, state, exhaustCard(spareLita))).toEqual({
      code: 'cardNotInPlay',
      cardId: spareLita,
    });
  });
});
