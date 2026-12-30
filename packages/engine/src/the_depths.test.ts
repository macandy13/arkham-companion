import { describe, expect, it } from 'vitest';
import {
  attachedTo,
  blankEnemy,
  blankTreachery,
  encounterDiscard,
  blankLocation,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  move,
  newGame,
  pursuit,
  PlayTable,
  type KeyPlace,
} from './index';

const chamber = instanceId('unfamiliar_chamber');
const amalgam = instanceId('the_amalgam');
const alice = investigatorId('alice');
const onAmalgam: KeyPlace = { kind: 'card', cardId: amalgam };

/**
 * The Pit of Despair: Alice in the Unfamiliar Chamber, engaged with The Amalgam, which holds 2 damage
 * and goes into the depths when defeated (`defeatedTo: 'pursuit'`); the scenario's out-of-play area
 * is the depths. `pitWithBlueKeyOnTheAmalgam` puts the blue key on it.
 */
const pit = newGame()
  .withPursuitArea('theDepths')
  .withLocation(chamber, blankLocation('unfamiliar_chamber'), { revealed: true })
  .withInvestigator(alice, { locationId: chamber })
  .withCard(
    amalgam,
    blankEnemy('The Amalgam', { health: fixed(3), defeatedTo: 'pursuit' }),
    engagedWith(alice),
    { tokens: { damage: 2 } },
  )
  .withSetAsideKeys(['blue']);

function pitWithBlueKeyOnTheAmalgam(): PlayTable {
  const table = PlayTable.start(pit);
  table.play({ type: 'MoveKey', key: 'blue', to: onAmalgam });
  return table;
}

describe('The Amalgam moved into the depths by a card', () => {
  it('loses its damage but keeps the blue key, asking nobody', () => {
    const table = pitWithBlueKeyOnTheAmalgam();

    table.play(move(amalgam, pursuit));

    expect([
      table.state.cards[amalgam]?.zone,
      table.state.cards[amalgam]?.tokens,
      table.board.keys,
      table.state.pending,
    ]).toEqual([pursuit, {}, [{ key: 'blue', place: onAmalgam }], []]);
  });

  it('discards the treachery attached to it, as anything leaving play does', () => {
    const attachedTreachery = instanceId('attached_treachery');
    const table = PlayTable.start(
      pit.withCard(attachedTreachery, blankTreachery('attached_treachery'), attachedTo(amalgam)),
    );

    table.play(move(amalgam, pursuit));

    expect(table.state.cards[attachedTreachery]?.zone).toEqual(encounterDiscard);
  });

  it('keeps its damage in The Depths of Yoth’s pursuit area', () => {
    const table = PlayTable.start(pit.withPursuitArea('pursuit'));

    table.play(move(amalgam, pursuit));

    expect(table.state.cards[amalgam]?.tokens).toEqual({ damage: 2 });
  });
});

describe('The Amalgam defeated ("When The Amalgam is defeated: Place it in the depths")', () => {
  it('goes into the depths instead of the discard pile', () => {
    const table = pitWithBlueKeyOnTheAmalgam();

    table.play({ type: 'DefeatEnemy', enemyId: amalgam });

    expect(table.state.cards[amalgam]?.zone).toEqual(pursuit);
  });

  it.each<{ answer: string; where: string; key: KeyPlace }>([
    { answer: 'alice', where: 'with Alice', key: { kind: 'investigator', investigatorId: alice } },
    { answer: 'keys stay on it', where: 'on The Amalgam', key: onAmalgam },
  ])(
    'leaves the blue key $where when the group answers who defeated it: $answer',
    ({ answer, key }) => {
      const table = pitWithBlueKeyOnTheAmalgam();
      table.play({ type: 'DefeatEnemy', enemyId: amalgam });

      table.answerOnly(answer);

      expect(table.board.keys).toEqual([{ key: 'blue', place: key }]);
    },
  );
});
