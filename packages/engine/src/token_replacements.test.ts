import { describe, expect, it } from 'vitest';
import {
  adjustStat,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  engagedWith,
  execute,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  playAreaOf,
  takeDamage,
  takeHorror,
  threatAreaOf,
  type CardStats,
  type Command,
} from './index';
import { idsIn, investigatorOf, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const song = instanceId('song');
const ghoul = instanceId('ghoul');
const aliceAlly = instanceId('alice_ally');

/** "Forced – When you would take 1 or more damage: Take 2 additional damage and discard [this]." */
const songCard: CardStats = {
  ...blankTreachery('psychopomps_song'),
  tokenReplacements: [
    {
      token: 'damage',
      onto: 'you',
      change: { kind: 'additional', amount: 2 },
      thenDiscardSelf: true,
    },
  ],
};

/**
 * Alice, 5 health, in the hall with a song in her threat area, a ghoul engaged and an ally in play
 * holding 1 damage.
 */
const aliceWithSong = newGame()
  .withLocation(hall, blankLocation('hall'))
  .withInvestigator(alice, { locationId: hall, health: 5 })
  .withCard(song, songCard, threatAreaOf(alice))
  .withCard(ghoul, blankEnemy('ghoul'), engagedWith(alice))
  .withCard(aliceAlly, blankAsset('ally', { health: fixed(3) }), playAreaOf(alice), {
    tokens: { damage: 1 },
  });

describe('a threat-area card that adds damage when its investigator would take some', () => {
  it.each<{ dealt: string; command: Command; damage: number; horror: number; allyDamage: number }>([
    { dealt: '1 damage', command: takeDamage(1, alice), damage: 3, horror: 0, allyDamage: 1 },
    {
      dealt: 'an attack of 1 damage and 1 horror',
      command: {
        type: 'DealEnemyAttack',
        kind: 'attackOfOpportunity',
        enemyId: ghoul,
        investigatorId: alice,
        damage: 1,
        horror: 1,
      },
      damage: 3,
      horror: 1,
      allyDamage: 1,
    },
    {
      dealt: '1 damage her ally takes all of',
      command: {
        type: 'TakeDamageAndHorror',
        investigatorId: alice,
        damage: 0,
        horror: 0,
        direct: true,
        assets: [{ cardId: aliceAlly, damage: 1, horror: 0 }],
      },
      damage: 2,
      horror: 0,
      allyDamage: 2,
    },
  ])('gives alice 2 more damage and goes to the discard on $dealt', (row) => {
    const { context, state } = aliceWithSong.start();

    const after = stateAfter(context, state, row.command);

    expect(investigatorOf(after, alice).tokens).toMatchObject({
      damage: row.damage,
      ...(row.horror > 0 ? { horror: row.horror } : {}),
    });
    expect(after.cards[aliceAlly]?.tokens.damage ?? 0).toBe(row.allyDamage);
    expect(idsIn(after, { kind: 'encounterDiscard' })).toEqual([song]);
  });

  it.each<{ dealt: string; command: Command; damage: number; horror: number }>([
    { dealt: 'horror only', command: takeHorror(1, alice), damage: 0, horror: 1 },
    {
      dealt: 'a correction by hand',
      command: adjustStat('damage', 1, alice),
      damage: 1,
      horror: 0,
    },
    {
      dealt: '1 damage moved from her ally onto her',
      command: {
        type: 'MoveTokens',
        token: 'damage',
        amount: 1,
        from: { card: aliceAlly },
        to: { investigator: alice },
      },
      damage: 1,
      horror: 0,
    },
  ])('stays in her threat area and adds nothing on $dealt', (row) => {
    const { context, state } = aliceWithSong.start();

    const after = stateAfter(context, state, row.command);

    expect(investigatorOf(after, alice).tokens.damage ?? 0).toBe(row.damage);
    expect(investigatorOf(after, alice).tokens.horror ?? 0).toBe(row.horror);
    expect(idsIn(after, threatAreaOf(alice))).toEqual([song]);
  });

  it('adds 2 for each of two copies, both discarded', () => {
    const secondSong = instanceId('second_song');
    const { context, state } = aliceWithSong
      .withCard(secondSong, songCard, threatAreaOf(alice))
      .start();

    const after = stateAfter(context, state, takeDamage(1, alice));

    expect(investigatorOf(after, alice).tokens.damage).toBe(5);
    expect(idsIn(after, { kind: 'encounterDiscard' }).sort()).toEqual([secondSong, song].sort());
  });

  it('defeats her with the additional damage, after the song is discarded once', () => {
    const { context, state } = aliceWithSong.start();
    const nearlyDefeated = stateAfter(context, state, adjustStat('damage', 4, alice));

    const { events } = execute(context, nearlyDefeated, takeDamage(1, alice));

    const songMoves = events.flatMap((event, index) =>
      event.type === 'CardMoved' && event.cardId === song ? [index] : [],
    );
    const defeatedAt = events.findIndex((event) => event.type === 'InvestigatorDefeated');
    expect(songMoves).toHaveLength(1);
    expect(songMoves[0]).toBeLessThan(defeatedAt);
  });
});
