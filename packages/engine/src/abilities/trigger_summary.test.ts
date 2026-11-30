import { describe, expect, it } from 'vitest';
import {
  afterDiscoveringClues,
  afterEntering,
  afterTest,
  atEndOfRound,
  atEndOfTurn,
  discardSelf,
  gainResources,
  placeDoomOnSelf,
  reaction,
  takeDamageAndHorror,
  takeHorror,
  whenRevealed,
  attachToLocation,
} from './dsl';
import { triggerSummary } from './trigger_summary';

describe('triggerSummary', () => {
  it.each([
    {
      card: 'obscuring fog, discarded once its location is investigated',
      ability: afterTest('investigate', 'pass', discardSelf()),
      summary: {
        reaction: false,
        when: { on: 'tested', action: 'investigate', outcome: 'pass' },
        then: [{ kind: 'discardSelf' }],
      },
    },
    {
      card: 'a curse that gathers doom each round',
      ability: atEndOfRound(placeDoomOnSelf(1)),
      summary: {
        reaction: false,
        when: { on: 'roundEnds' },
        then: [{ kind: 'tokensOnSelf', token: 'doom', count: 1 }],
      },
    },
    {
      card: 'a haunting that frightens whoever enters',
      ability: afterEntering(takeHorror(1)),
      summary: {
        reaction: false,
        when: { on: 'entered' },
        then: [{ kind: 'wounds', damage: 0, horror: 1 }],
      },
    },
    {
      card: 'a trap that hurts at the end of the turn',
      ability: atEndOfTurn(takeDamageAndHorror({ damage: 1, horror: 1 })),
      summary: {
        reaction: false,
        when: { on: 'turnEnds' },
        then: [{ kind: 'wounds', damage: 1, horror: 1 }],
      },
    },
    {
      card: 'a reaction that discards itself after clues are found',
      ability: reaction(afterDiscoveringClues(discardSelf())),
      summary: {
        reaction: true,
        when: { on: 'cluesDiscovered' },
        then: [{ kind: 'discardSelf' }],
      },
    },
  ] as const)('sums up $card', ({ ability, summary }) => {
    expect(triggerSummary(ability)).toEqual(summary);
  });

  it.each([
    {
      card: 'a revelation, resolved before the card lay anywhere',
      ability: whenRevealed(attachToLocation()),
    },
    { card: 'an effect a chip cannot say', ability: afterEntering(gainResources(1)) },
  ])('says nothing for $card', ({ ability }) => {
    expect(triggerSummary(ability)).toBeUndefined();
  });
});
