import { describe, expect, it } from 'vitest';
import {
  afterEntering,
  afterTest,
  atEndOfRound,
  whenRoundEnds,
  discardSelf,
  gainResources,
  placeDoomOnSelf,
  reaction,
  takeDamage,
  takeDamageAndHorror,
  takeHorror,
  whenRevealed,
  attachToLocation,
  direct,
  eachInvestigator,
  lead,
} from './dsl';
import { cardCode } from '../ids';
import type { Ability } from './types';
import { triggerSummary, type TriggerSummary } from './trigger_summary';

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
      card: 'a flood gone when the round ends',
      ability: whenRoundEnds(discardSelf()),
      summary: {
        reaction: false,
        when: { on: 'roundEnds' },
        then: [{ kind: 'discardSelf' }],
      },
    },
    {
      card: 'a haunting that frightens whoever fails to investigate',
      ability: afterTest('investigate', 'fail', takeHorror(1)),
      summary: {
        reaction: false,
        when: { on: 'tested', action: 'investigate', outcome: 'fail' },
        then: [{ kind: 'wounds', damage: 0, horror: 1 }],
      },
    },
    {
      card: 'a snare that hurts whoever fails to evade its enemy',
      ability: afterTest('evade', 'fail', takeDamageAndHorror({ damage: 1, horror: 1 })),
      summary: {
        reaction: false,
        when: { on: 'tested', action: 'evade', outcome: 'fail' },
        then: [{ kind: 'wounds', damage: 1, horror: 1 }],
      },
    },
    {
      card: 'a reaction that discards itself at the end of the round',
      ability: reaction(atEndOfRound(discardSelf())),
      summary: {
        reaction: true,
        when: { on: 'roundEnds' },
        then: [{ kind: 'discardSelf' }],
      },
    },
  ] as const)('sums up $card', ({ ability, summary }) => {
    expect(triggerSummary(ability, 'attachment')).toEqual(summary);
  });

  it.each<{ card: string; ability: Ability; summary: TriggerSummary }>([
    {
      card: 'the cellar, which hurts whoever enters it',
      ability: afterEntering(takeDamage(1)),
      summary: {
        reaction: false,
        when: { on: 'entered' },
        then: [{ kind: 'wounds', damage: 1, horror: 0 }],
      },
    },
    {
      card: 'a location that frightens whoever fails to investigate it',
      ability: afterTest('investigate', 'fail', takeHorror(1)),
      summary: {
        reaction: false,
        when: { on: 'tested', action: 'investigate', outcome: 'fail' },
        then: [{ kind: 'wounds', damage: 0, horror: 1 }],
      },
    },
  ])('sums up $card, an ability of the location itself', ({ ability, summary }) => {
    expect(triggerSummary(ability, 'location')).toEqual(summary);
  });

  it.each<{ card: string; ability: Ability }>([
    {
      card: 'a curse that frightens whoever fails its own test, which no action names',
      ability: { window: { on: 'tested', outcome: 'fail' }, effects: [takeHorror(1)] },
    },
    {
      card: 'a revelation, resolved before the card lay anywhere',
      ability: whenRevealed(attachToLocation()),
    },
    {
      card: 'entering, which the host hears, not its attachment',
      ability: afterEntering(discardSelf()),
    },
    {
      card: 'an effect a chip cannot say',
      ability: afterTest('investigate', 'pass', gainResources(1)),
    },
    {
      card: 'horror at the end of the round, which names nobody',
      ability: atEndOfRound(takeHorror(1)),
    },
    { card: 'direct horror', ability: afterTest('investigate', 'fail', direct(takeHorror(1))) },
    {
      card: 'horror for the lead investigator',
      ability: afterTest('investigate', 'fail', takeHorror(1, lead())),
    },
    {
      card: 'a reaction limited to once per round',
      ability: reaction(atEndOfRound(discardSelf()), { per: 'round' }),
    },
    {
      card: 'a condition',
      ability: { ...atEndOfRound(discardSelf()), condition: { kind: 'phase', phase: 'upkeep' } },
    },
    {
      card: 'a repetition for each investigator',
      ability: { ...atEndOfRound(takeHorror(1)), forEach: eachInvestigator() },
    },
    {
      card: 'a window other cards hear',
      ability: { window: { on: 'roundEnds', of: 'self' }, effects: [discardSelf()] },
    },
    {
      card: 'a window about one card only',
      ability: {
        window: {
          on: 'tested',
          action: 'investigate',
          outcome: 'pass',
          filter: { code: cardCode('hallway') },
        },
        effects: [discardSelf()],
      },
    },
  ])('says nothing for $card', ({ ability }) => {
    expect(triggerSummary(ability, 'attachment')).toBeUndefined();
  });

  it.each<{ card: string; ability: Ability }>([
    { card: 'an effect a pill cannot say', ability: afterEntering(gainResources(1)) },
    { card: 'direct damage', ability: afterEntering(direct(takeDamage(1))) },
    { card: 'damage for the lead investigator', ability: afterEntering(takeDamage(1, lead())) },
  ])('says nothing for $card, an ability of the location itself', ({ ability }) => {
    expect(triggerSummary(ability, 'location')).toBeUndefined();
  });
});
