import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  eachInPlay,
  encounterDeck,
  forEachCard,
  instanceId,
  investigatorId,
  newGame,
  placeDoomOn,
  randomCard,
  whenRevealed,
  type Command,
} from './index';
import { resolveRevelation, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const study = instanceId('study');
const hallway = instanceId('hallway');
const attic = instanceId('attic');
const omen = instanceId('omen');

/** "Choose a location at random and place 1 doom on it." */
const randomOmen = blankTreachery('random_omen', {
  abilities: [whenRevealed(placeDoomOn(randomCard(eachInPlay({ typeCode: 'location' })), 1))],
});

const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

describe('a card that picks one of several at random (randomCard)', () => {
  const tableWithSeed = (seed: number) =>
    newGame()
      .withSeed(seed)
      .withLocation(study, blankLocation('study'))
      .withLocation(hallway, blankLocation('hallway'))
      .withLocation(attic, blankLocation('attic'))
      .withInvestigator(alice, { locationId: study })
      .withCard(omen, randomOmen, encounterDeck)
      .start();

  it.each([
    { seed: 1, doomed: attic },
    { seed: 7, doomed: study },
    { seed: 3, doomed: hallway },
  ])('places the doom on the $doomed with seed $seed, asking nobody', ({ seed, doomed }) => {
    const { context, state } = tableWithSeed(seed);

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(after.pending).toEqual([]);
    expect(
      [study, hallway, attic].filter((location) => after.cards[location]?.tokens.doom === 1),
    ).toEqual([doomed]);
    expect(after.meta.lastRandomPick?.pick).toEqual({ card: doomed });
  });

  /** "For each location in play, choose a location at random and place 1 doom on it." */
  const omenForEach = blankTreachery('omen_for_each', {
    abilities: [
      whenRevealed(
        forEachCard(
          eachInPlay({ typeCode: 'location' }),
          placeDoomOn(randomCard(eachInPlay({ typeCode: 'location' })), 1),
        ),
      ),
    ],
  });

  it('makes three picks of one effect at once with seed 1, asking nobody: two on the attic, one on the study', () => {
    const { context, state } = newGame()
      .withSeed(1)
      .withLocation(study, blankLocation('study'))
      .withLocation(hallway, blankLocation('hallway'))
      .withLocation(attic, blankLocation('attic'))
      .withInvestigator(alice, { locationId: study })
      .withCard(omen, omenForEach, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(after.pending).toEqual([]);
    expect({
      study: after.cards[study]?.tokens.doom,
      hallway: after.cards[hallway]?.tokens.doom,
      attic: after.cards[attic]?.tokens.doom,
    }).toEqual({ study: 1, hallway: undefined, attic: 2 });
  });
});
