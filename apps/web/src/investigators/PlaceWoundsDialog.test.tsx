// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { toCardCode } from '@arkham/carddata';
import {
  blankEnemy,
  blankLocation,
  blankPlayerAsset,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  putAssetIntoPlay,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { DecisionDialog } from '../screens/DecisionDialog';
import { PlayingOn } from '../state/gameActions.test_support';

const alice = investigatorId('alice');
const study = instanceId('study');
const ghoul = instanceId('ghoul');

/**
 * Alice in the study, engaged with a ghoul that deals 1 damage and 2 horror, controlling the fake
 * hound (3 health, 1 sanity); her investigation provokes the ghoul's attack of opportunity.
 */
function aliceAttackedWithHound(): PlayTable {
  const table = PlayTable.start(
    newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .withCardData(blankPlayerAsset('fake_hound', { health: fixed(3), sanity: 1 }))
      .withCard(
        ghoul,
        blankEnemy('ghoul', { name: 'Ghoul', damage: 1, horror: 2 }),
        engagedWith(alice),
      )
      .withTurnOf(alice),
  );
  table.play(putAssetIntoPlay(alice, toCardCode('fake_hound')));
  table.investigate(alice, { result: 'open' });
  return table;
}

/** The fake hound alice controls. */
const houndOf = (table: PlayTable) => {
  const [hound] = table.board.cardsIn({ kind: 'playArea', investigatorId: alice });
  if (!hound) throw new Error('alice controls the hound');
  return hound.id;
};

/** Shows the attack of opportunity's question and takes the attack with its full amounts. */
function takeTheAttack(table: PlayTable) {
  const [decision] = table.board.decisions;
  if (!decision) throw new Error('the attack asks');
  render(
    <PlayingOn table={table}>
      <DecisionDialog board={table.board} decision={decision} />
    </PlayingOn>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
}

/** The open placement dialog. */
const placement = () => screen.getByRole('dialog', { name: 'Place the damage and horror' });

describe('PlaceWoundsDialog', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('asks where the attack goes once alice takes it with the fake hound in play', () => {
    const table = aliceAttackedWithHound();

    takeTheAttack(table);

    expect(within(placement()).getByText('alice takes 1 damage · 2 horror')).toBeDefined();
    expect(table.board.decisions).toMatchObject([{ prompt: 'decision.attackOfOpportunity' }]);
  });

  it('puts the damage the players move onto the fake hound on it and the horror on alice', () => {
    const table = aliceAttackedWithHound();
    takeTheAttack(table);

    fireEvent.click(within(placement()).getByRole('button', { name: 'More damage on fake_hound' }));
    fireEvent.click(within(placement()).getByRole('button', { name: 'Done' }));

    expect(table.board.investigator(alice)).toMatchObject({ damage: 0, horror: 2 });
    expect(table.board.tokensOn(houndOf(table))).toEqual({ damage: 1 });
  });

  it.each<{ kind: 'damage' | 'horror'; limit: string; stays: string }>([
    { kind: 'damage', limit: 'the 1 the attack deals', stays: '0 damage stays on them' },
    { kind: 'horror', limit: 'its 1 sanity', stays: '1 horror stays on them' },
  ])('stops the fake hound at 1 $kind, $limit', ({ kind, stays }) => {
    const table = aliceAttackedWithHound();
    takeTheAttack(table);
    const more = within(placement()).getByRole('button', { name: `More ${kind} on fake_hound` });

    fireEvent.click(more);

    expect(more).toHaveProperty('disabled', true);
    expect(within(placement()).getByRole('img', { name: stays })).toBeDefined();
  });

  it('goes back to the question on ×, placing nothing', () => {
    const table = aliceAttackedWithHound();
    takeTheAttack(table);

    fireEvent.click(within(placement()).getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog', { name: 'Place the damage and horror' })).toBeNull();
    expect(table.board.investigator(alice)).toMatchObject({ damage: 0, horror: 0 });
  });
});
