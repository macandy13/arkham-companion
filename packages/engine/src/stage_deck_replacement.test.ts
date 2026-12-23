import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankAgenda,
  blankLocation,
  fixed,
  instanceId,
  newGame,
  onlyCopy,
  outOfGame,
  placeDoomOn,
  replaceStageDeck,
  setAside,
  cardCode,
  whenAdvanced,
} from './index';
import { rejectionFrom, stateAfter } from '../test/utils';

const barrier = instanceId('the_barrier_is_thin');
const collapsing = instanceId('time_collapsing');
const crossing = instanceId('crossing_the_threshold');
const pastAndPresent = instanceId('past_and_present');
const returnTrip = instanceId('the_return_trip');

/** Act 2, whose reverse side would place 1 doom on the Zócalo if it resolved. */
const pastAndPresentCard = blankAct('past_and_present', {
  stage: { number: 2 },
  abilities: [whenAdvanced(placeDoomOn(onlyCopy(cardCode('zocalo')), 1))],
});
const returnTripCard = blankAct('the_return_trip', { stage: { number: 3 } });

describe('ReplaceStageDeck', () => {
  /**
   * Agenda 2, The Barrier Is Thin, whose reverse side removes the act deck and makes The Return
   * Trip the current act; Time Collapsing after it. The act deck: Crossing the Threshold (current,
   * 1 clue on it), Past and Present, The Return Trip.
   */
  const actDeckWithTheReturnTrip = newGame()
    .withLocation(instanceId('zocalo'), blankLocation('zocalo'), { revealed: true })
    .withAgenda(
      barrier,
      blankAgenda('the_barrier_is_thin', fixed(5), {
        stage: { number: 2 },
        abilities: [whenAdvanced(replaceStageDeck('act', onlyCopy(cardCode('the_return_trip'))))],
      }),
    )
    .withAgenda(collapsing, blankAgenda('time_collapsing', fixed(6), { stage: { number: 3 } }))
    .withAct(crossing, blankAct('crossing_the_threshold'))
    .withAct(pastAndPresent, pastAndPresentCard)
    .withAct(returnTrip, returnTripCard);

  it('makes The Return Trip the current act as agenda 2 advances, the other acts out of the game', () => {
    const { context, state } = actDeckWithTheReturnTrip.start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(after.act.current).toBe(returnTrip);
    expect(after.cards[returnTrip]?.faceUp).toBe(true);
    expect(after.cards[crossing]?.zone).toEqual(outOfGame);
    expect(after.cards[pastAndPresent]?.zone).toEqual(outOfGame);
    expect(after.agenda.current).toBe(collapsing);
  });

  it("resolves no act's reverse side: Past and Present places no doom on the Zócalo", () => {
    const { context, state } = actDeckWithTheReturnTrip.start();

    const after = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'agenda' },
    );

    expect(after.act.current).toBe(returnTrip);
    expect(after.cards[instanceId('zocalo')]?.tokens.doom ?? 0).toBe(0);
  });

  it('puts a set-aside act 3 into play as the current act', () => {
    const { context, state } = newGame()
      .withAgenda(barrier, blankAgenda('the_barrier_is_thin', fixed(5)))
      .withAct(crossing, blankAct('crossing_the_threshold'))
      .withCard(returnTrip, returnTripCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'ReplaceStageDeck',
      deck: 'act',
      with: returnTrip,
    });

    expect(after.act.current).toBe(returnTrip);
    expect(after.cards[crossing]?.zone).toEqual(outOfGame);
  });

  it('is refused for an agenda as the new act', () => {
    const { context, state } = actDeckWithTheReturnTrip.start();

    expect(
      rejectionFrom(context, state, { type: 'ReplaceStageDeck', deck: 'act', with: collapsing }),
    ).toMatchObject({ code: 'notAnAdvanceTarget' });
  });
});
