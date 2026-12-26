import { describe, expect, it } from 'vitest';
import {
  blankAsset,
  blankLocation,
  blankPlayerAsset,
  boardView,
  cardCode,
  correctTokens,
  encounterDiscard,
  execute,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  outOfGame,
  placeTokens,
  playAreaOf,
  putAssetIntoPlay,
  removeTokens,
  type AssetLimits,
  type GameState,
  type InstanceId,
  type TokenKind,
} from './index';
import { idsIn, rejectionFrom, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const location = blankLocation('location');
/** Guard Dog: an ally with 3 health and 1 sanity. */
const guardDog = blankPlayerAsset('guard_dog', { health: fixed(3), sanity: 1 });
/** Bulletproof Vest: an armor with 4 health and no sanity. */
const bulletproofVest = blankPlayerAsset('bulletproof_vest', { health: fixed(4) });

function newTable() {
  return newGame()
    .withLocation(hall, location)
    .withInvestigator(alice, { locationId: hall })
    .withCardData(guardDog)
    .withCardData(bulletproofVest);
}

/** The only card in alice's play area. */
function onlyAssetOfAlice(state: GameState): InstanceId {
  const [only, ...more] = idsIn(state, playAreaOf(alice));
  if (only === undefined || more.length > 0) throw new Error('alice controls one card');
  return instanceId(only);
}

describe('PutAssetIntoPlay', () => {
  it('puts the Guard Dog faceup into alice’s play area, owned by her', () => {
    const { context, state } = newTable().start();

    const after = stateAfter(context, state, putAssetIntoPlay(alice, guardDog.code));

    expect(after.cards[onlyAssetOfAlice(after)]).toMatchObject({
      code: 'guard_dog',
      faceUp: true,
      owner: alice,
      tokens: {},
    });
  });

  it('refuses a story asset, which is no player card', () => {
    const litaChantler = blankAsset('lita_chantler', { health: fixed(3) });
    const { context, state } = newTable().withCardData(litaChantler).start();

    expect(rejectionFrom(context, state, putAssetIntoPlay(alice, litaChantler.code))).toEqual({
      code: 'notAPlayerCard',
      cardCode: 'lita_chantler',
    });
  });
});

describe('an asset defeated by its damage or horror', () => {
  it.each<{ wounds: string; token: TokenKind; amount: number; defeated: boolean }>([
    { wounds: '2 damage', token: 'damage', amount: 2, defeated: false },
    { wounds: '3 damage (its health)', token: 'damage', amount: 3, defeated: true },
    { wounds: '1 horror (its sanity)', token: 'horror', amount: 1, defeated: true },
  ])('the Guard Dog with $wounds is defeated: $defeated', (row) => {
    const { context, state } = newTable().start();
    const withDog = stateAfter(context, state, putAssetIntoPlay(alice, guardDog.code));
    const dog = onlyAssetOfAlice(withDog);

    const after = stateAfter(context, withDog, placeTokens(dog, row.token, row.amount));

    expect(after.cards[dog]?.zone).toEqual(row.defeated ? outOfGame : playAreaOf(alice));
  });

  it('sends Lita Chantler, a story ally alice controls, to the encounter discard at her health', () => {
    const litaChantler = blankAsset('lita_chantler', { health: fixed(3) });
    const lita = instanceId('lita');
    const { context, state } = newTable().withCard(lita, litaChantler, playAreaOf(alice)).start();

    const after = stateAfter(context, state, placeTokens(lita, 'damage', 3));

    expect(after.cards[lita]?.zone).toEqual(encounterDiscard);
  });

  it('takes the defeated Guard Dog’s tokens off it as it leaves play, and says it was the horror', () => {
    const { context, state } = newTable().start();
    const withDog = stateAfter(context, state, putAssetIntoPlay(alice, guardDog.code));
    const dog = onlyAssetOfAlice(withDog);
    const hurt = stateAfter(context, withDog, placeTokens(dog, 'damage', 2));

    const { events } = execute(context, hurt, placeTokens(dog, 'horror', 1));

    expect(events).toContainEqual({
      type: 'AssetDefeated',
      cardId: dog,
      to: outOfGame,
      by: 'horror',
    });
    expect(stateAfter(context, hurt, placeTokens(dog, 'horror', 1)).cards[dog]?.tokens).toEqual({});
  });

  it('keeps the Bulletproof Vest, which has no sanity, in play whatever horror it holds', () => {
    const { context, state } = newTable().start();
    const withVest = stateAfter(context, state, putAssetIntoPlay(alice, bulletproofVest.code));
    const vest = onlyAssetOfAlice(withVest);

    const after = stateAfter(context, withVest, placeTokens(vest, 'horror', 5));

    expect(after.cards[vest]?.zone).toEqual(playAreaOf(alice));
  });

  it('keeps the Bulletproof Vest in play when its damage is corrected by hand to its health, as a correction deals none', () => {
    const { context, state } = newTable().start();
    const withVest = stateAfter(context, state, putAssetIntoPlay(alice, bulletproofVest.code));
    const vest = onlyAssetOfAlice(withVest);

    const after = stateAfter(context, withVest, {
      type: 'ManualAdjust',
      adjustment: correctTokens(vest, 'damage', 4),
    });

    expect(after.cards[vest]?.zone).toEqual(playAreaOf(alice));
  });

  it('keeps the Guard Dog in play once its damage is healed below its health', () => {
    const { context, state } = newTable().start();
    const withDog = stateAfter(context, state, putAssetIntoPlay(alice, guardDog.code));
    const dog = onlyAssetOfAlice(withDog);
    const hurt = stateAfter(context, withDog, placeTokens(dog, 'damage', 2));

    const healed = stateAfter(context, hurt, removeTokens(dog, 'damage', 2));

    expect(healed.cards[dog]?.zone).toEqual(playAreaOf(alice));
    expect(healed.cards[dog]?.tokens.damage ?? 0).toBe(0);
  });
});

describe('CardFaceView.limits', () => {
  const lantern = blankPlayerAsset('lantern');

  it.each<{ asset: string; code: string; limits: AssetLimits | undefined }>([
    { asset: 'the Guard Dog', code: 'guard_dog', limits: { health: 3, sanity: 1 } },
    { asset: 'the Bulletproof Vest', code: 'bulletproof_vest', limits: { health: 4 } },
    { asset: 'a Lantern without health or sanity', code: 'lantern', limits: undefined },
  ])('gives $asset in alice’s play area the limits $limits', ({ code, limits }) => {
    const { context, state } = newTable().withCardData(lantern).start();
    const after = stateAfter(context, state, putAssetIntoPlay(alice, cardCode(code)));

    const [face] = boardView(context, after).cardsIn(playAreaOf(alice));

    expect(face?.limits).toEqual(limits);
  });
});
