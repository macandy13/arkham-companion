import { describe, expect, it } from 'vitest';
import {
  advanceAct,
  attachedTo,
  blankAct,
  blankAgenda,
  blankLocation,
  blankTreachery,
  encounterDiscard,
  fixed,
  instanceId,
  move,
  newGame,
  self,
  victoryDisplay,
  whenAdvanced,
} from './index';
import { stateAfter } from '../test/utils';

const ruins = instanceId('into_the_ruins_once_again');
const chamber = instanceId('the_chamber_of_still_remains');
const plainAct = instanceId('plain_act');
const entryway = instanceId('entryway');
const agenda = instanceId('something_stirs');

describe('an advanced act its reverse side placed (Turn Back Time)', () => {
  it('stays in the victory display, where its reverse side put it, and the next act becomes current', () => {
    const { context, state } = newGame()
      .withLocation(entryway, blankLocation('entryway'), { revealed: true })
      .withAgenda(agenda, blankAgenda('something_stirs', fixed(6)))
      .withAct(
        ruins,
        blankAct('into_the_ruins_once_again', {
          abilities: [whenAdvanced(move(self(), victoryDisplay))],
        }),
      )
      .withAct(chamber, blankAct('the_chamber_of_still_remains'))
      .start();

    const after = stateAfter(context, state, advanceAct());

    expect(after.cards[ruins]?.zone).toEqual(victoryDisplay);
    expect(after.act.current).toBe(chamber);
  });

  it('leaves the game as usual when its reverse side places it nowhere', () => {
    const { context, state } = newGame()
      .withLocation(entryway, blankLocation('entryway'), { revealed: true })
      .withAgenda(agenda, blankAgenda('something_stirs', fixed(6)))
      .withAct(plainAct, blankAct('plain_act'))
      .withAct(chamber, blankAct('the_chamber_of_still_remains'))
      .start();

    const after = stateAfter(context, state, advanceAct());

    expect(after.cards[plainAct]?.zone).toEqual({ kind: 'outOfGame' });
    expect(after.act.current).toBe(chamber);
  });
});

describe('a card attached to an act as it advances', () => {
  it('goes to the encounter discard pile as the act leaves play', () => {
    const light = instanceId('light_of_aforgomon');
    const { context, state } = newGame()
      .withLocation(entryway, blankLocation('entryway'), { revealed: true })
      .withAgenda(agenda, blankAgenda('something_stirs', fixed(6)))
      .withAct(plainAct, blankAct('plain_act'))
      .withAct(chamber, blankAct('the_chamber_of_still_remains'))
      .withCard(light, blankTreachery('light_of_aforgomon'), attachedTo(plainAct))
      .start();

    const after = stateAfter(context, state, advanceAct());

    expect(after.cards[light]?.zone).toEqual(encounterDiscard);
  });
});
