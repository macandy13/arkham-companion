import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankEnemy,
  blankLocation,
  blankTreachery,
  drawnThisRound,
  encounterDeck,
  execute,
  instanceId,
  investigatorId,
  newGame,
  replay,
  thatCard,
  you,
  type InstanceId,
} from './index';

const alice = investigatorId('alice');
const hall = instanceId('hall');

describe('the cards each investigator drew from the encounter deck this round', () => {
  const firstTreachery = instanceId('first_treachery');
  const secondTreachery = instanceId('second_treachery');
  const thirdTreachery = instanceId('third_treachery');
  const ghoul = instanceId('ghoul');
  /** An act like Strange Occurrences: "The first treachery you draw from the encounter deck each round gains surge." */
  const surgingAct = blankAct('surging_act', {
    abilities: [
      {
        window: { on: 'drawn', of: 'currentActOrAgenda', filter: { typeCode: 'treachery' } },
        condition: {
          kind: 'valueOf',
          value: drawnThisRound(you(), { typeCode: 'treachery' }),
          max: 1,
        },
        effects: [{ type: 'GainSurge', cardId: thatCard() }],
      },
    ],
  });
  /** The act current, alice in the hall, the encounter deck holding `deck`, top first. */
  const aliceDrawingFrom = (...deck: readonly [InstanceId, 'treachery' | 'enemy'][]) =>
    deck
      .reduce(
        (game, [id, kind]) =>
          game.withCard(id, kind === 'enemy' ? blankEnemy(id) : blankTreachery(id), encounterDeck),
        newGame()
          .withAct(instanceId('act'), surgingAct)
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall }),
      )
      .start();
  const aliceDraws = { type: 'DrawCard', investigatorId: alice, from: encounterDeck } as const;

  it('surges the first treachery alice draws, and not the second it draws for her', () => {
    const { context, state } = aliceDrawingFrom(
      [firstTreachery, 'treachery'],
      [secondTreachery, 'treachery'],
      [thirdTreachery, 'treachery'],
    );

    const drawn = execute(context, state, aliceDraws).state;

    expect(drawn.meta.encounterDraws).toEqual([
      { investigatorId: alice, cardId: firstTreachery },
      { investigatorId: alice, cardId: secondTreachery },
    ]);
  });

  it('surges the first treachery alice draws after an enemy, which the act does not count', () => {
    const { context, state } = aliceDrawingFrom(
      [ghoul, 'enemy'],
      [firstTreachery, 'treachery'],
      [secondTreachery, 'treachery'],
    );
    const enemyDrawn = execute(context, state, aliceDraws).state;

    const drawn = execute(context, enemyDrawn, aliceDraws).state;

    expect(drawn.meta.encounterDraws?.map(({ cardId }) => cardId)).toEqual([
      ghoul,
      firstTreachery,
      secondTreachery,
    ]);
  });

  it('forgets the round’s draws as the round ends', () => {
    const { context, state } = aliceDrawingFrom([firstTreachery, 'treachery']);
    const drawn = execute(context, state, aliceDraws).state;

    const nextRound = replay([{ type: 'RoundEnded', round: 1 }], drawn);

    expect(drawn.meta.encounterDraws).toHaveLength(1);
    expect(nextRound.meta.encounterDraws).toBeUndefined();
  });
});
