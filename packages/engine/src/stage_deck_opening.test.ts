import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankAgenda,
  cardCode,
  fixed,
  instanceId,
  newGame,
  outOfGame,
  putIntoPlayNextToCurrent,
  resolutionId,
  setAside,
  setAsideCopy,
  whenAdvanced,
} from './index';
import { rejectionFrom, runFrom, stateAfter } from '../test/utils';

const undertow = instanceId('the_undertow');
const drainTheCity = instanceId('drain_the_city');
const recoverTheRiches = instanceId('recover_the_riches');
const collapseTheVault = instanceId('collapse_the_vault');

describe('OpenStageDeck', () => {
  /**
   * Agenda 1, The Undertow, whose reverse side puts the set-aside act Recover the Riches into play
   * next to the current act, Drain the City, the only card of the first act deck. Collapse the
   * Vault, another act, stays set aside.
   */
  const twoObjectives = newGame()
    .withAgenda(
      undertow,
      blankAgenda('the_undertow', fixed(5), {
        abilities: [
          whenAdvanced(
            putIntoPlayNextToCurrent('act', 2, setAsideCopy(cardCode('recover_the_riches'))),
          ),
        ],
      }),
    )
    .withAgenda(
      instanceId('the_flood'),
      blankAgenda('the_flood', fixed(8), { stage: { number: 2 } }),
    )
    .withAct(drainTheCity, blankAct('drain_the_city', { stage: { number: 2 } }))
    .withCard(recoverTheRiches, blankAct('recover_the_riches', { stage: { number: 2 } }), setAside)
    .withCard(collapseTheVault, blankAct('collapse_the_vault', { stage: { number: 2 } }), setAside);

  it('makes Recover the Riches the current card of the second act deck as The Undertow advances, beside Drain the City', () => {
    const { context, state } = twoObjectives.start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(after.act).toEqual({ current: drainTheCity, more: { 2: recoverTheRiches } });
    expect(after.cards[recoverTheRiches]?.zone).toEqual({ kind: 'actDeck', number: 2 });
    expect(after.cards[collapseTheVault]?.zone).toEqual(setAside);
  });

  it('goes on with Recover the Riches once Drain the City, the last card of the first deck, advances', () => {
    const { context, state } = twoObjectives.start();

    const { state: after, events } = runFrom(context, state, [
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'act' },
    ]);

    expect(events.some((event) => event.type === 'ScenarioEnded')).toBe(false);
    expect(after.cards[drainTheCity]?.zone).toEqual(outOfGame);
    expect(after.act).toEqual({ more: { 2: recoverTheRiches } });
  });

  it('ends the game with R1 once Recover the Riches advances too', () => {
    const { context, state } = twoObjectives.start();

    const { events } = runFrom(context, state, [
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act', number: 2, resolution: resolutionId('R1') },
    ]);

    expect(events.filter((event) => event.type === 'ScenarioEnded')).toEqual([
      { type: 'ScenarioEnded', resolution: 'R1' },
    ]);
  });

  it.each([
    {
      refused: 'Drain the City, which is in play, not set aside',
      card: drainTheCity,
      rejection: { code: 'notAnAdvanceTarget', deck: 'act', cardId: drainTheCity },
    },
    {
      refused: 'Collapse the Vault, while Recover the Riches holds the second act deck',
      card: collapseTheVault,
      rejection: { code: 'stageDeckInPlay', deck: 'act', number: 2 },
    },
  ])('refuses putting $refused next to the current act', ({ card, rejection }) => {
    const { context, state } = twoObjectives.start();
    const opened = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(
      rejectionFrom(context, opened, { type: 'OpenStageDeck', deck: 'act', number: 2, with: card }),
    ).toEqual(rejection);
  });
});
