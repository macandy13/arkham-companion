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
  placeTokens,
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
   * Trip the current act; Time Collapsing after it. The act deck: Crossing the Threshold
   * (current), Past and Present, The Return Trip.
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

  it('places the doom on the Zócalo when Past and Present advances as usual', () => {
    const { context, state } = actDeckWithTheReturnTrip.start();

    const after = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act' },
    );

    expect(after.cards[instanceId('zocalo')]?.tokens.doom).toBe(1);
  });

  it('removes the agenda deck with the 2 doom on its current agenda as act 2 advances', () => {
    const boundaryBroken = instanceId('the_boundary_broken');
    const { context, state } = newGame()
      .withAgenda(boundaryBroken, blankAgenda('the_boundary_broken', fixed(8)))
      .withAgenda(barrier, blankAgenda('the_barrier_is_thin', fixed(5), { stage: { number: 2 } }))
      .withAgenda(collapsing, blankAgenda('time_collapsing', fixed(6), { stage: { number: 3 } }))
      .withAct(
        pastAndPresent,
        blankAct('past_and_present', {
          stage: { number: 2 },
          abilities: [
            whenAdvanced(replaceStageDeck('agenda', onlyCopy(cardCode('time_collapsing')))),
          ],
        }),
      )
      .withAct(returnTrip, returnTripCard)
      .start();

    const after = stateAfter(context, state, placeTokens(boundaryBroken, 'doom', 2), {
      type: 'Advance',
      deck: 'act',
    });

    expect(after.agenda.current).toBe(collapsing);
    expect(after.cards[boundaryBroken]?.zone).toEqual(outOfGame);
    expect(after.cards[boundaryBroken]?.tokens.doom ?? 0).toBe(0);
    expect(after.cards[barrier]?.zone).toEqual(outOfGame);
    expect(after.cards[collapsing]?.tokens.doom ?? 0).toBe(0);
    expect(after.act.current).toBe(returnTrip);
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

describe('SkipToStage', () => {
  const zocalo = instanceId('zocalo');
  /** The act deck Crossing the Threshold (1, current), Past and Present (2), The Return Trip (3). */
  const threeActs = newGame()
    .withLocation(zocalo, blankLocation('zocalo'), { revealed: true })
    .withAct(
      crossing,
      blankAct('crossing_the_threshold', {
        stage: { number: 1 },
        abilities: [whenAdvanced(placeDoomOn(onlyCopy(cardCode('zocalo')), 1))],
      }),
    )
    .withAct(pastAndPresent, pastAndPresentCard)
    .withAct(returnTrip, returnTripCard);

  it('goes from act 1 to act 2 without act 1’s reverse side, act 3 still behind it', () => {
    const { context, state } = threeActs.start();

    const after = stateAfter(context, state, placeTokens(crossing, 'clue', 2), {
      type: 'SkipToStage',
      deck: 'act',
      stage: 2,
    });

    expect(after.act.current).toBe(pastAndPresent);
    expect(after.cards[crossing]?.zone).toEqual(outOfGame);
    expect(after.cards[crossing]?.tokens.clue ?? 0).toBe(0);
    expect(after.cards[zocalo]?.tokens.doom ?? 0).toBe(0);
    expect(after.cards[returnTrip]?.zone).toEqual(state.cards[returnTrip]?.zone);
  });

  it('skips act 2 on the way from act 1 to act 3', () => {
    const { context, state } = threeActs.start();

    const after = stateAfter(context, state, { type: 'SkipToStage', deck: 'act', stage: 3 });

    expect(after.act.current).toBe(returnTrip);
    expect(after.cards[pastAndPresent]?.zone).toEqual(outOfGame);
  });

  it('changes nothing in act 2, which keeps its clue, when it asks for act 2', () => {
    const { context, state } = threeActs.start();
    const actTwo = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'act' },
      placeTokens(pastAndPresent, 'clue', 1),
    );

    const after = stateAfter(context, actTwo, { type: 'SkipToStage', deck: 'act', stage: 2 });

    expect(after.act.current).toBe(pastAndPresent);
    expect(after.cards[pastAndPresent]).toEqual(actTwo.cards[pastAndPresent]);
    expect(after.cards[pastAndPresent]?.tokens.clue).toBe(1);
  });
});

describe('an agenda that hands its doom on (OnAdvance.passesOn), advanced or skipped (SkipToStage)', () => {
  const fogOnTheBay = instanceId('fog_on_the_bay');
  const unchanging = instanceId('unchanging_as_the_sea');
  /**
   * Agenda 1, Fog on the Bay, moves all doom on it to the next agenda as it advances; agenda 2,
   * Unchanging as the Sea, follows it.
   */
  const fogAndSea = newGame()
    .withAgenda(
      fogOnTheBay,
      blankAgenda('fog_on_the_bay', fixed(4), {
        stage: { number: 1 },
        onAdvance: { keepsDoomOn: ['agenda'], passesOn: ['doom'] },
      }),
    )
    .withAgenda(
      unchanging,
      blankAgenda('unchanging_as_the_sea', fixed(7), { stage: { number: 2 } }),
    );

  it('moves the 2 doom on Fog on the Bay onto Unchanging as the Sea as it skips to agenda 2', () => {
    const { context, state } = fogAndSea.start();

    const after = stateAfter(context, state, placeTokens(fogOnTheBay, 'doom', 2), {
      type: 'SkipToStage',
      deck: 'agenda',
      stage: 2,
    });

    expect(after.agenda.current).toBe(unchanging);
    expect(after.cards[unchanging]?.tokens.doom).toBe(2);
    expect(after.cards[fogOnTheBay]?.tokens.doom ?? 0).toBe(0);
  });

  it('takes the 1 doom off the Gatehouse as Fog on the Bay skips to agenda 2, its own 2 doom moving on', () => {
    const gatehouse = instanceId('gatehouse');
    const { context, state } = fogAndSea
      .withLocation(gatehouse, blankLocation('gatehouse'), { revealed: true })
      .start();

    const after = stateAfter(
      context,
      state,
      placeTokens(gatehouse, 'doom', 1),
      placeTokens(fogOnTheBay, 'doom', 2),
      { type: 'SkipToStage', deck: 'agenda', stage: 2 },
    );

    expect(after.cards[gatehouse]?.tokens.doom ?? 0).toBe(0);
    expect(after.cards[unchanging]?.tokens.doom).toBe(2);
  });

  it('hands none of its 2 doom on when the skipped agenda passes doom on but keeps none of its own', () => {
    const fates = instanceId('three_fates');
    const { context, state } = newGame()
      .withAgenda(
        fates,
        blankAgenda('three_fates', fixed(4), {
          stage: { number: 1 },
          onAdvance: { passesOn: ['doom'] },
        }),
      )
      .withAgenda(
        unchanging,
        blankAgenda('unchanging_as_the_sea', fixed(7), { stage: { number: 2 } }),
      )
      .start();

    const after = stateAfter(context, state, placeTokens(fates, 'doom', 2), {
      type: 'SkipToStage',
      deck: 'agenda',
      stage: 2,
    });

    expect(after.agenda.current).toBe(unchanging);
    expect(after.cards[unchanging]?.tokens.doom ?? 0).toBe(0);
  });

  it('moves the 4 doom on Fog on the Bay onto Unchanging as the Sea as it advances by its doom', () => {
    const { context, state } = fogAndSea.start();

    const after = stateAfter(context, state, placeTokens(fogOnTheBay, 'doom', 4), {
      type: 'Advance',
      deck: 'agenda',
    });

    expect(after.agenda.current).toBe(unchanging);
    expect(after.cards[unchanging]?.tokens.doom).toBe(4);
  });
});

describe('an act that hands its breaches on (OnAdvance.passesOn), skipped (SkipToStage)', () => {
  it('moves the 2 breaches on the first act onto the third as it skips to act 3', () => {
    const firstAct = instanceId('first_act');
    const thirdAct = instanceId('third_act');
    const { context, state } = newGame()
      .withAct(
        firstAct,
        blankAct('first_act', { stage: { number: 1 }, onAdvance: { passesOn: ['breach'] } }),
      )
      .withAct(instanceId('second_act'), blankAct('second_act', { stage: { number: 2 } }))
      .withAct(thirdAct, blankAct('third_act', { stage: { number: 3 } }))
      .start();

    const after = stateAfter(context, state, placeTokens(firstAct, 'breach', 2), {
      type: 'SkipToStage',
      deck: 'act',
      stage: 3,
    });

    expect(after.act.current).toBe(thirdAct);
    expect(after.cards[thirdAct]?.tokens.breach).toBe(2);
  });
});
