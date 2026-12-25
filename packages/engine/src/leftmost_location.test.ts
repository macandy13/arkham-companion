import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  encounterDeck,
  instanceId,
  investigatorId,
  leftmostLocation,
  newGame,
  placeDoomOn,
  whenRevealed,
  type Command,
} from './index';
import { resolveRevelation, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const firstCar = instanceId('first_car');
const middleCar = instanceId('middle_car');
const lastCar = instanceId('last_car');
const offTheRow = instanceId('off_the_row');
const omen = instanceId('omen');
const trainCar = blankLocation('train_car');

/** "Place 1 doom on the leftmost location." */
const leftmostOmen = blankTreachery('leftmost_omen', {
  abilities: [whenRevealed(placeDoomOn(leftmostLocation(), 1))],
});

const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

describe('the leftmost location (a card that goes by where a location lies on the table)', () => {
  it('is the location in the leftmost cell of the map, wherever the investigators are', () => {
    const { context, state } = newGame()
      .withLocation(middleCar, trainCar, { at: { column: 3, row: 0 } })
      .withLocation(lastCar, trainCar, { at: { column: 6, row: 0 } })
      .withLocation(firstCar, trainCar, { at: { column: 0, row: 0 } })
      .withInvestigator(alice, { locationId: lastCar })
      .withCard(omen, leftmostOmen, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(after.cards[firstCar]?.tokens.doom).toBe(1);
  });

  it('is the leftmost of the locations in play, wherever it lies', () => {
    const { context, state } = newGame()
      .withLocation(middleCar, trainCar, { at: { column: 3, row: 0 } })
      .withLocation(lastCar, trainCar, { at: { column: 6, row: 0 } })
      .withInvestigator(alice, { locationId: lastCar })
      .withCard(omen, leftmostOmen, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(after.cards[middleCar]?.tokens.doom).toBe(1);
  });

  it('is never a location without a cell in the map, while one with a cell is in play', () => {
    const { context, state } = newGame()
      .withLocation(offTheRow, blankLocation('off_the_row'))
      .withLocation(lastCar, trainCar, { at: { column: 6, row: 0 } })
      .withInvestigator(alice, { locationId: lastCar })
      .withCard(omen, leftmostOmen, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(after.cards[lastCar]?.tokens.doom).toBe(1);
  });
});
