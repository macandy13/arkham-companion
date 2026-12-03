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

  it.each([
    ['a location', hall, { code: 'cardDoesNotExhaust', cardId: hall }],
    ['a treachery', frozenInFear, { code: 'cardDoesNotExhaust', cardId: frozenInFear }],
    ['an asset out of play', spareLita, { code: 'cardNotInPlay', cardId: spareLita }],
  ])('refuses to exhaust %s', (_what, card, rejection) => {
    const { context, state } = aliceWithLita.start();

    expect(rejectionFrom(context, state, exhaustCard(card))).toEqual(rejection);
  });
});
