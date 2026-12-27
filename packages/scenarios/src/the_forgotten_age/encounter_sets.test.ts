import { describe, expect, it } from 'vitest';
import {
  cardDbFrom,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  threatAreaOf,
  victoryDisplay,
  type Command,
  type InvestigatorId,
} from '@arkham/engine';
import {
  answer,
  cardIn,
  pendingIds,
  resolveRevelation,
  runFrom,
  stateAfter,
  takeWounds,
  tokensOf,
} from '@arkham/engine/test/utils';
import {
  FORGOTTEN_AGE_CODES,
  FORGOTTEN_AGE_DECISIONS,
  forgottenAgeEncounterCardDefs,
} from './encounter_sets';

const forgottenAgeCards = cardDbFrom(forgottenAgeEncounterCardDefs);
const cardOf = (code: string) => cardIn(forgottenAgeCards, code);

describe('The Forgotten Age shared treacheries', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const camp = instanceId('camp');
  const draws = (who: InvestigatorId): Command => ({
    type: 'DrawCard',
    investigatorId: who,
    from: encounterDeck,
  });
  /** Alice and bob at the revealed Path of Thorns, each with 3 resources. */
  const aliceAndBobAtCamp = newGame()
    .withLocation(camp, cardOf(FORGOTTEN_AGE_CODES.pathOfThorns), { revealed: true })
    .withInvestigator(alice, { locationId: camp, tokens: { resource: 3 } })
    .withInvestigator(bob, { locationId: camp, tokens: { resource: 3 } });

  describe('Low on Supplies', () => {
    const lowOnSupplies = instanceId('low_on_supplies');
    /** Alice drew Low on Supplies and resolves it, so she must decide. */
    const drawn = () => {
      const { context, state } = aliceAndBobAtCamp
        .withCard(lowOnSupplies, cardOf(FORGOTTEN_AGE_CODES.lowOnSupplies), {
          kind: 'encounterDeck',
        })
        .start();
      return {
        context,
        state: stateAfter(context, state, draws(alice), resolveRevelation('low_on_supplies')),
      };
    };

    it('asks alice, its drawer, to decide', () => {
      const { state } = drawn();

      expect(pendingIds(state)).toEqual([FORGOTTEN_AGE_DECISIONS.lowOnSupplies]);
    });

    it('takes 2 resources from alice and bob when alice picks resources', () => {
      const { context, state } = drawn();

      const after = stateAfter(
        context,
        state,
        answer(FORGOTTEN_AGE_DECISIONS.lowOnSupplies, 'resources'),
      );

      expect([tokensOf(after, alice).resource, tokensOf(after, bob).resource]).toEqual([1, 1]);
    });

    it('deals 1 damage to alice and bob when alice picks damage', () => {
      const { context, state } = drawn();

      const after = stateAfter(
        context,
        state,
        answer(FORGOTTEN_AGE_DECISIONS.lowOnSupplies, 'damage'),
        takeWounds('low_on_supplies', 'alice'),
        takeWounds('low_on_supplies', 'bob'),
      );

      expect([tokensOf(after, alice).damage, tokensOf(after, bob).damage]).toEqual([1, 1]);
    });

    it('leaves the assets alice and bob discard to the players when alice picks assets', () => {
      const { context, state } = drawn();

      const { events } = runFrom(context, state, [
        answer(FORGOTTEN_AGE_DECISIONS.lowOnSupplies, 'asset'),
      ]);
      const deferred = events.flatMap((event) =>
        event.type === 'CommandDeferred' ? [event.command.type] : [],
      );

      expect(deferred).toEqual(['DiscardAsset', 'DiscardAsset']);
    });
  });

  describe('Ancestral Fear', () => {
    const ancestralFear = instanceId('ancestral_fear');
    /**
     * Alice drew Ancestral Fear and resolved it: she must choose. Two Pit Vipers lie below it, one
     * for its surge and one so the deck isn't empty, which would shuffle the discard pile back in.
     */
    const drawn = () => {
      const { context, state } = aliceAndBobAtCamp
        .withCard(ancestralFear, cardOf(FORGOTTEN_AGE_CODES.ancestralFear), {
          kind: 'encounterDeck',
        })
        .withCard(instanceId('surge_card'), cardOf(FORGOTTEN_AGE_CODES.pitViper), {
          kind: 'encounterDeck',
        })
        .withCard(instanceId('deck_card'), cardOf(FORGOTTEN_AGE_CODES.pitViper), {
          kind: 'encounterDeck',
        })
        .start();
      return {
        context,
        state: stateAfter(context, state, draws(alice), resolveRevelation('ancestral_fear')),
      };
    };

    it('places 1 doom on the camp and discards itself when alice picks doom', () => {
      const { context, state } = drawn();

      const after = stateAfter(
        context,
        state,
        answer(FORGOTTEN_AGE_DECISIONS.ancestralFear, 'doom'),
      );

      expect(after.cards[camp]?.tokens.doom).toBe(1);
      expect(after.cards[ancestralFear]?.zone).toEqual({ kind: 'encounterDiscard' });
      expect(after.cards[instanceId('surge_card')]?.zone).not.toEqual(encounterDeck);
    });

    it('goes to the victory display without doom when alice picks the victory display', () => {
      const { context, state } = drawn();

      const after = stateAfter(
        context,
        state,
        answer(FORGOTTEN_AGE_DECISIONS.ancestralFear, 'victory'),
      );

      expect(after.cards[camp]?.tokens.doom ?? 0).toBe(0);
      expect(after.cards[ancestralFear]?.zone).toEqual(victoryDisplay);
    });
  });

  describe("Serpent's Call", () => {
    const serpentsCall = instanceId('serpents_call');
    const poisoned = instanceId('poisoned');
    /** Alice drew Serpent's Call with a Poisoned set aside and two cards below it in the deck. */
    const drawn = () => {
      const { context, state } = aliceAndBobAtCamp
        .withCard(serpentsCall, cardOf(FORGOTTEN_AGE_CODES.serpentsCall), { kind: 'encounterDeck' })
        .withCard(instanceId('second_card'), cardOf(FORGOTTEN_AGE_CODES.pitViper), {
          kind: 'encounterDeck',
        })
        .withCard(instanceId('third_card'), cardOf(FORGOTTEN_AGE_CODES.pitViper), {
          kind: 'encounterDeck',
        })
        .withCard(poisoned, cardOf(FORGOTTEN_AGE_CODES.poisoned), { kind: 'setAside' })
        .start();
      return {
        context,
        state: stateAfter(context, state, draws(alice), resolveRevelation('serpents_call')),
      };
    };

    it('draws the top 2 cards without asking when no Poisoned is left set aside', () => {
      const { context, state } = aliceAndBobAtCamp
        .withCard(serpentsCall, cardOf(FORGOTTEN_AGE_CODES.serpentsCall), { kind: 'encounterDeck' })
        .withCard(instanceId('second_card'), cardOf(FORGOTTEN_AGE_CODES.pitViper), {
          kind: 'encounterDeck',
        })
        .withCard(instanceId('third_card'), cardOf(FORGOTTEN_AGE_CODES.pitViper), {
          kind: 'encounterDeck',
        })
        .start();

      const after = stateAfter(context, state, draws(alice), resolveRevelation('serpents_call'));

      expect(pendingIds(after)).not.toContain(FORGOTTEN_AGE_DECISIONS.serpentsCall);
      expect(after.cards[instanceId('second_card')]?.zone).not.toEqual(encounterDeck);
    });

    it("puts the set-aside Poisoned into alice's threat area when she picks it", () => {
      const { context, state } = drawn();

      const after = stateAfter(
        context,
        state,
        answer(FORGOTTEN_AGE_DECISIONS.serpentsCall, 'poisoned'),
      );

      expect(after.cards[poisoned]?.zone).toEqual(threatAreaOf(alice));
    });

    it('draws the top 2 cards of the encounter deck when alice picks drawing', () => {
      const { context, state } = drawn();

      const after = stateAfter(
        context,
        state,
        answer(FORGOTTEN_AGE_DECISIONS.serpentsCall, 'draw'),
      );

      expect(after.cards[poisoned]?.zone).toEqual({ kind: 'setAside' });
      expect([
        after.cards[instanceId('second_card')]?.zone,
        after.cards[instanceId('third_card')]?.zone,
      ]).not.toContainEqual(encounterDeck);
    });
  });
});
