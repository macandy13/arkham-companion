import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankAct,
  attachedTo,
  blankEnemy,
  blankEvent,
  blankTreachery,
  blankLocation,
  blankPlayerAsset,
  boardView,
  cardCode,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  trait,
  zoneKey,
  zoneOf,
  type Command,
  type GameState,
  type InstanceId,
} from './index';
import { rejectionFrom, stateAfter } from '../test/utils';
import { enemiesMatching } from './enemies';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const ghoul = instanceId('ghoul');
const location = blankLocation('location');
const plainGhoul = blankEnemy('plain_ghoul');
const eliteGhoul = blankEnemy('elite_ghoul', { traits: [trait('Elite')] });

/** Handcuffs: "If the attached enemy is non-Elite, it cannot ready and doom cannot be placed on it." */
const handcuffs = blankPlayerAsset('handcuffs', {
  restrictions: [
    { cannot: 'ready', of: 'host', exceptTraits: [trait('Elite')] },
    { cannot: 'placeDoom', of: 'host', exceptTraits: [trait('Elite')] },
  ],
});
const handcuffsOnGhoul: Command = { type: 'AttachPlayerCard', hostId: ghoul, code: handcuffs.code };
/** The ghoul engages Alice as the game starts; evading it leaves it exhausted, unengaged at the hall. */
const aliceEvadesGhoul: Command = { type: 'EvadeEnemy', enemyId: ghoul, investigatorId: alice };

/** Hiding Spot: "Each non-Elite enemy at attached location gains aloof." */
const hidingSpot = blankEvent('hiding_spot', {
  keywordGrants: [{ gains: 'aloof', of: 'enemiesAtHost', exceptTraits: [trait('Elite')] }],
});
const hidingSpotInHall: Command = {
  type: 'AttachPlayerCard',
  hostId: hall,
  code: hidingSpot.code,
};

/** The only card attached to `hostId` in `state`. */
function onlyAttachmentOf(state: GameState, hostId: InstanceId): InstanceId {
  const [only, ...more] = state.order[zoneKey(attachedTo(hostId))] ?? [];
  if (only === undefined || more.length > 0) throw new Error(`one card is attached to ${hostId}`);
  return only;
}

describe('Handcuffs on an exhausted enemy at the hall', () => {
  /** The hall with Alice in it; each test adds the ghoul, which Alice evades first. */
  const hallWithAlice = newGame()
    .withLocation(hall, location)
    .withInvestigator(alice, { locationId: hall })
    .withCardData(handcuffs);

  it.each([
    { name: 'keeps a non-Elite enemy exhausted', enemy: plainGhoul, exhausted: true },
    { name: 'lets an Elite enemy ready', enemy: eliteGhoul, exhausted: false },
  ])('$name', ({ enemy, exhausted }) => {
    const { context, state } = hallWithAlice.withCard(ghoul, enemy, atLocation(hall)).start();

    const after = stateAfter(context, state, aliceEvadesGhoul, handcuffsOnGhoul, {
      type: 'ReadyCard',
      cardId: ghoul,
    });

    expect(after.cards[ghoul]?.exhausted).toBe(exhausted);
  });

  it('keeps doom off it', () => {
    const { context, state } = hallWithAlice.withCard(ghoul, plainGhoul, atLocation(hall)).start();

    const after = stateAfter(context, state, handcuffsOnGhoul, {
      type: 'MoveTokens',
      token: 'doom',
      amount: 1,
      from: 'pool',
      to: { card: ghoul },
    });

    expect(after.cards[ghoul]?.tokens.doom).toBeUndefined();
  });

  it('shows among the enemy attachments', () => {
    const { context, state } = hallWithAlice.withCard(ghoul, plainGhoul, atLocation(hall)).start();

    const after = stateAfter(context, state, handcuffsOnGhoul);

    expect(boardView(context, after).enemy(ghoul)).toMatchObject({ attachments: ['handcuffs'] });
  });
});

describe('Hiding Spot at the hall, where Alice is', () => {
  /** The hall with Alice in it; each test adds the ghoul, which Alice evades and which then readies. */
  const hallWithAlice = newGame()
    .withLocation(hall, location)
    .withInvestigator(alice, { locationId: hall })
    .withCardData(hidingSpot);

  it.each([
    {
      name: 'makes a non-Elite enemy aloof, so it does not engage',
      enemy: plainGhoul,
      zone: atLocation(hall),
    },
    { name: 'leaves an Elite enemy to engage', enemy: eliteGhoul, zone: engagedWith(alice) },
  ])('$name', ({ enemy, zone }) => {
    const { context, state } = hallWithAlice.withCard(ghoul, enemy, atLocation(hall)).start();

    const after = stateAfter(context, state, aliceEvadesGhoul, hidingSpotInHall, {
      type: 'ReadyCard',
      cardId: ghoul,
    });

    expect(zoneOf(after, ghoul)).toEqual(zone);
  });

  it('keeps Alice from fighting the evaded, unengaged enemy', () => {
    const { context, state } = hallWithAlice.withCard(ghoul, plainGhoul, atLocation(hall)).start();
    const hidden = stateAfter(context, state, aliceEvadesGhoul, hidingSpotInHall);

    const rejection = rejectionFrom(context, hidden, {
      type: 'Fight',
      investigatorId: alice,
      enemyId: ghoul,
    });

    expect(rejection.code).toBe('aloofNotEngaged');
  });

  it('shows the gained aloof among the enemy keywords', () => {
    const { context, state } = hallWithAlice.withCard(ghoul, plainGhoul, atLocation(hall)).start();

    const after = stateAfter(context, state, aliceEvadesGhoul, hidingSpotInHall);

    expect(boardView(context, after).enemyStats(ghoul).keywords).toEqual([{ name: 'aloof' }]);
  });

  it('has a ready enemy engage Alice once Hiding Spot is discarded', () => {
    const { context, state } = hallWithAlice.withCard(ghoul, plainGhoul, atLocation(hall)).start();
    const hidden = stateAfter(context, state, aliceEvadesGhoul, hidingSpotInHall, {
      type: 'ReadyCard',
      cardId: ghoul,
    });

    const after = stateAfter(context, hidden, {
      type: 'MoveCard',
      cardId: onlyAttachmentOf(hidden, hall),
      to: { kind: 'encounterDiscard' },
    });

    expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
  });
});

describe('a mask granting a keyword by whether its enemy is unique', () => {
  /** "If attached enemy is not unique, it gains aloof. If attached enemy is unique, it gains retaliate." */
  const mask = blankTreachery('mask', {
    keywordGrants: [
      { gains: 'aloof', of: 'host', unique: false },
      { gains: 'retaliate', of: 'host', unique: true },
    ],
  });
  const uniqueGhoul = blankEnemy('unique_ghoul', { unique: true });

  it.each([
    { enemy: 'a plain ghoul', card: plainGhoul, gains: 'aloof' },
    { enemy: 'a unique ghoul', card: uniqueGhoul, gains: 'retaliate' },
  ])('gives $enemy only $gains', ({ card, gains }) => {
    const { context, state } = newGame()
      .withLocation(hall, location)
      .withLocation(instanceId('attic'), blankLocation('attic'))
      .withInvestigator(alice, { locationId: hall })
      .withCard(ghoul, card, atLocation(instanceId('attic')))
      .withCard(instanceId('mask'), mask, attachedTo(ghoul))
      .start();

    expect(boardView(context, state).enemyStats(ghoul).keywords).toEqual([{ name: gains }]);
  });
});

describe('an act granting a keyword to each copy of one enemy', () => {
  /** "Each copy of Yithian Observer gains aloof." (The City of Archives, act 1a) */
  const yithianObserver = blankEnemy('yithian_observer');
  const exploringPnakotus = blankAct('exploring_pnakotus', {
    keywordGrants: [{ gains: 'aloof', of: 'eachEnemy', codes: [cardCode('yithian_observer')] }],
  });
  const observer = instanceId('observer');

  it.each([
    { enemy: 'a Yithian Observer', card: yithianObserver, keywords: [{ name: 'aloof' }] },
    { enemy: 'any other enemy', card: plainGhoul, keywords: [] },
  ])('gives $enemy the keywords $keywords', ({ card, keywords }) => {
    const { context, state } = newGame()
      .withLocation(hall, location)
      .withInvestigator(alice, { locationId: hall })
      .withAct(instanceId('act'), exploringPnakotus)
      .withCard(observer, card, atLocation(hall))
      .start();

    expect(boardView(context, state).enemyStats(observer).keywords).toEqual(keywords);
  });

  it('keeps the Yithian Observer at the hall unengaged as the game starts', () => {
    const { state } = newGame()
      .withLocation(hall, location)
      .withInvestigator(alice, { locationId: hall })
      .withAct(instanceId('act'), exploringPnakotus)
      .withCard(observer, yithianObserver, atLocation(hall))
      .start();

    expect(zoneOf(state, observer)).toEqual(atLocation(hall));
  });
});

describe('enemies doom can be placed on, with Handcuffs on the ghoul', () => {
  it.each([
    { name: 'leaves out a non-Elite enemy', enemy: plainGhoul, takesDoom: [] },
    { name: 'keeps an Elite enemy', enemy: eliteGhoul, takesDoom: [ghoul] },
  ])('$name', ({ enemy, takesDoom }) => {
    const { context, state } = newGame()
      .withLocation(hall, location)
      .withInvestigator(alice, { locationId: hall })
      .withCardData(handcuffs)
      .withCard(ghoul, enemy, atLocation(hall))
      .start();

    const handcuffed = stateAfter(context, state, handcuffsOnGhoul);

    expect(
      enemiesMatching(context, handcuffed, { takesDoom: true }).map((card) => card.id),
    ).toEqual(takesDoom);
  });
});
