import { describe, expect, it } from 'vitest';
import {
  advanceAct,
  atLocation,
  blankAct,
  blankAgenda,
  blankEnemy,
  blankLocation,
  cardMark,
  eachInPlay,
  execute,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  thereAre,
  type Ability,
  type EngineContext,
  type GameState,
  type InstanceId,
} from './index';
import { stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const agenda = instanceId('agenda');
const huntAct = instanceId('hunt_act');
const nextAct = instanceId('next_act');
const priest = instanceId('priest');
const acolyte = instanceId('acolyte');
const ghoul = instanceId('ghoul');
const prey = cardMark('prey');

/** "Remember that <cards> are 'prey'", as an act's reverse side would. */
function markedAsPrey(
  context: EngineContext,
  state: GameState,
  ...cards: readonly InstanceId[]
): GameState {
  return cards.reduce(
    (marked, card) => stateAfter(context, marked, { type: 'MarkCard', cardId: card, mark: prey }),
    state,
  );
}

/** "If each of 'prey' is no longer in play, advance", checked as one of the prey is defeated. */
const preyGone: Ability = {
  window: { on: 'defeated', of: 'currentActOrAgenda', filter: { marked: prey } },
  condition: thereAre(eachInPlay({ marked: prey }), { max: 0 }),
  effects: [advanceAct()],
};

/** Alice in the hall with the priest, the acolyte and a ghoul; the current act hunts the prey. */
const huntTable = newGame()
  .withAgenda(agenda, blankAgenda('agenda', fixed(3)))
  .withAct(huntAct, blankAct('hunt_act', { abilities: [preyGone] }))
  .withAct(nextAct, blankAct('next_act', { stage: { number: 2 } }))
  .withLocation(hall, blankLocation('hall'), { revealed: true })
  .withCard(priest, blankEnemy('priest'), atLocation(hall), { faceUp: true })
  .withCard(acolyte, blankEnemy('acolyte'), atLocation(hall), { faceUp: true })
  .withCard(ghoul, blankEnemy('ghoul'), atLocation(hall), { faceUp: true })
  .withInvestigator(alice, { locationId: hall });

describe('remembering a mark on a card (MarkCard)', () => {
  it('marks the priest, and marking it again changes nothing', () => {
    const { context, state } = huntTable.start();

    const marked = stateAfter(context, state, { type: 'MarkCard', cardId: priest, mark: prey });
    const again = stateAfter(context, marked, { type: 'MarkCard', cardId: priest, mark: prey });

    expect(marked.cards[priest]!.flags[prey]).toBe(true);
    expect(again).toBe(marked);
  });

  it('keeps the mark on the priest once it is defeated and leaves play', () => {
    const { context, state } = huntTable.start();

    const defeated = stateAfter(context, markedAsPrey(context, state, priest), {
      type: 'DefeatEnemy',
      enemyId: priest,
    });

    expect(defeated.cards[priest]!.flags[prey]).toBe(true);
  });

  it.each<{ marked: readonly InstanceId[]; defeated: InstanceId; act: InstanceId }>([
    { marked: [priest], defeated: priest, act: nextAct },
    { marked: [priest, acolyte], defeated: priest, act: huntAct },
    { marked: [priest], defeated: ghoul, act: huntAct },
  ])(
    'with $marked marked as prey, defeating the $defeated leaves the $act current',
    ({ marked, defeated, act }) => {
      const { context, state } = huntTable.start();

      const after = execute(context, markedAsPrey(context, state, ...marked), {
        type: 'DefeatEnemy',
        enemyId: defeated,
      }).state;

      expect(after.act.current).toBe(act);
    },
  );
});
