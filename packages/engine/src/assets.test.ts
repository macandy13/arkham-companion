import { describe, expect, it } from 'vitest';
import {
  attachedTo,
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankPlayerAsset,
  blankTreachery,
  boardView,
  cardCode,
  correctTokens,
  decisionId,
  engagedWith,
  encounterDiscard,
  execute,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  optionId,
  outOfGame,
  placeTokens,
  playAreaOf,
  putAssetIntoPlay,
  threatAreaOf,
  removeTokens,
  type AssetLimits,
  type Command,
  type Decision,
  type GameState,
  type InstanceId,
  type TokenKind,
} from './index';
import {
  answer,
  idsIn,
  investigatorOf,
  rejectionFrom,
  stateAfter,
  takeWounds,
} from '../test/utils';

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

  it('puts the Guard Dog into play while a treachery asks alice to choose, which stays asked', () => {
    const { context, state } = newTable().start();
    const treacheryChoice: Decision = {
      id: decisionId('treachery_choice'),
      kind: 'chooseOption',
      prompt: 'decision.chooseOption',
      decider: { kind: 'investigator', investigatorId: alice },
      options: [{ id: optionId('take_horror'), label: 'Take 1 horror', commands: [] }],
    };
    const asked = stateAfter(context, state, {
      type: 'RequestDecision',
      decision: treacheryChoice,
    });

    const after = stateAfter(context, asked, putAssetIntoPlay(alice, guardDog.code));

    expect(after.cards[onlyAssetOfAlice(after)]).toMatchObject({ code: 'guard_dog', owner: alice });
    expect(after.pending).toEqual([treacheryChoice]);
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

describe('wounds assigned to assets (ResolveDecision.assets)', () => {
  /** A card's 2 damage and 1 horror to alice, asked as a card's wounds are (`woundsDecision`). */
  const twoDamageOneHorror: Command = {
    type: 'TakeDamageAndHorror',
    investigatorId: alice,
    damage: 2,
    horror: 1,
    source: { cardId: hall, window: 'revealed' },
  };

  /**
   * Alice with the Guard Dog (holding `dogDamage`) and the Bulletproof Vest in play, asked to take
   * the card's wounds.
   */
  function aliceAskedWithDogAndVest({ dogDamage }: { dogDamage: number }) {
    const { context, state } = newTable().start();
    const withDog = stateAfter(context, state, putAssetIntoPlay(alice, guardDog.code));
    const dog = onlyAssetOfAlice(withDog);
    const withVest = stateAfter(context, withDog, putAssetIntoPlay(alice, bulletproofVest.code));
    const [vest] = idsIn(withVest, playAreaOf(alice)).filter((id) => id !== dog);
    const hurt =
      dogDamage === 0
        ? withVest
        : stateAfter(context, withVest, placeTokens(dog, 'damage', dogDamage));
    const asked = stateAfter(context, hurt, twoDamageOneHorror);
    return { context, asked, dog, vest: instanceId(vest!) };
  }

  it('puts the damage the players gave the Vest on it and the rest on alice', () => {
    const { context, asked, vest } = aliceAskedWithDogAndVest({ dogDamage: 0 });

    const after = stateAfter(context, asked, {
      ...takeWounds('hall', 'alice', { damage: 0, horror: 1 }),
      assets: [{ cardId: vest, damage: 2, horror: 0 }],
    });

    expect(after.cards[vest]?.tokens.damage).toBe(2);
    expect(investigatorOf(after, alice).tokens).toMatchObject({ horror: 1 });
    expect(investigatorOf(after, alice).tokens.damage ?? 0).toBe(0);
  });

  it('defeats the Guard Dog given the horror that reaches its sanity', () => {
    const { context, asked, dog } = aliceAskedWithDogAndVest({ dogDamage: 0 });

    const after = stateAfter(context, asked, {
      ...takeWounds('hall', 'alice', { damage: 2, horror: 0 }),
      assets: [{ cardId: dog, damage: 0, horror: 1 }],
    });

    expect(after.cards[dog]?.zone).toEqual(outOfGame);
  });

  it('refuses more damage in all than the card deals: 2 to the Guard Dog with 1 kept', () => {
    const { context, asked, dog } = aliceAskedWithDogAndVest({ dogDamage: 0 });

    const rejection = rejectionFrom(context, asked, {
      ...takeWounds('hall', 'alice', { damage: 1, horror: 1 }),
      assets: [{ cardId: dog, damage: 2, horror: 0 }],
    });

    expect(rejection).toMatchObject({ code: 'amountsAboveTotal', total: 3, max: 2 });
  });

  it.each<{
    assigned: string;
    asset: 'dog' | 'vest';
    kept: { damage: number; horror: number };
    damage: number;
    horror: number;
  }>([
    {
      assigned: 'horror to the Vest, which has no sanity',
      asset: 'vest',
      kept: { damage: 2, horror: 0 },
      damage: 0,
      horror: 1,
    },
    {
      assigned: 'damage to the Guard Dog past its health once it holds 2',
      asset: 'dog',
      kept: { damage: 0, horror: 1 },
      damage: 2,
      horror: 0,
    },
    {
      assigned: 'half a damage to the Vest',
      asset: 'vest',
      kept: { damage: 1, horror: 1 },
      damage: 0.5,
      horror: 0,
    },
  ])('refuses giving $assigned', ({ asset, kept, damage, horror }) => {
    const { context, asked, dog, vest } = aliceAskedWithDogAndVest({ dogDamage: 2 });
    const cardId = asset === 'dog' ? dog : vest;

    const rejection = rejectionFrom(context, asked, {
      ...takeWounds('hall', 'alice', kept),
      assets: [{ cardId, damage, horror }],
    });

    expect(rejection).toEqual({
      code: 'triggeredCommandRejected',
      command: 'TakeDamageAndHorror',
      reason: { code: 'invalidAssetWounds', cardId, damage, horror },
    });
  });

  it('refuses the Vest named twice, each time with 1 damage', () => {
    const { context, asked, vest } = aliceAskedWithDogAndVest({ dogDamage: 0 });

    const rejection = rejectionFrom(context, asked, {
      ...takeWounds('hall', 'alice', { damage: 0, horror: 1 }),
      assets: [
        { cardId: vest, damage: 1, horror: 0 },
        { cardId: vest, damage: 1, horror: 0 },
      ],
    });

    expect(rejection).toEqual({
      code: 'triggeredCommandRejected',
      command: 'TakeDamageAndHorror',
      reason: { code: 'invalidAssetWounds', cardId: vest, damage: 1, horror: 0 },
    });
  });

  it('refuses wounds given to a card in nobody’s play area', () => {
    const { context, asked } = aliceAskedWithDogAndVest({ dogDamage: 0 });

    const rejection = rejectionFrom(context, asked, {
      ...takeWounds('hall', 'alice', { damage: 1, horror: 1 }),
      assets: [{ cardId: hall, damage: 1, horror: 0 }],
    });

    expect(rejection).toEqual({
      code: 'triggeredCommandRejected',
      command: 'TakeDamageAndHorror',
      reason: { code: 'invalidAssetWounds', cardId: hall, damage: 1, horror: 0 },
    });
  });

  describe('an enemy attack', () => {
    const ghoul = instanceId('ghoul');
    /** A ghoul attacking for 1 damage and 2 horror, engaged with alice. */
    const ghoulCard = blankEnemy('ghoul', { damage: 1, horror: 2 });

    /** Alice with the Guard Dog in play, the ghoul engaged with her, asked about its attack of opportunity. */
    function ghoulAttackingAliceWithDog() {
      const { context, state } = newTable()
        .withCard(ghoul, ghoulCard, engagedWith(alice))
        .withTurnOf(alice)
        .start();
      const withDog = stateAfter(context, state, putAssetIntoPlay(alice, guardDog.code));
      const dog = onlyAssetOfAlice(withDog);
      const attacked = stateAfter(context, withDog, {
        type: 'Investigate',
        investigatorId: alice,
        asAction: true,
      });
      return { context, attacked, dog };
    }

    it('puts the horror the players gave the Guard Dog on it and the rest of the attack on alice', () => {
      const { context, attacked, dog } = ghoulAttackingAliceWithDog();

      const after = stateAfter(context, attacked, {
        ...answer(`attackOfOpportunity:${ghoul}`, 'attack'),
        amounts: { damage: 1, horror: 1 },
        assets: [{ cardId: dog, damage: 0, horror: 1 }],
      });

      expect(after.cards[dog]?.zone).toEqual(outOfGame);
      expect(investigatorOf(after, alice).tokens).toMatchObject({ damage: 1, horror: 1 });
    });

    it('refuses wounds given to assets when the players say the action does not provoke', () => {
      const { context, attacked, dog } = ghoulAttackingAliceWithDog();

      const rejection = rejectionFrom(context, attacked, {
        ...answer(`attackOfOpportunity:${ghoul}`, 'skip'),
        assets: [{ cardId: dog, damage: 1, horror: 0 }],
      });

      expect(rejection).toEqual({
        code: 'woundsNotAssigned',
        decisionId: `attackOfOpportunity:${ghoul}`,
        optionId: 'skip',
      });
    });
  });
});

describe('wounds while a card in play makes them all direct (CardStats.makesWoundsDirect)', () => {
  const light = instanceId('light');
  const agenda = instanceId('agenda');
  /** Light of Aforgomon: "Treat all damage as direct damage and all horror as direct horror." */
  const directWoundsCard = blankTreachery('light', { makesWoundsDirect: true });
  const ghoul = instanceId('ghoul');
  /** A ghoul attacking for 1 damage and 2 horror. */
  const ghoulCard = blankEnemy('ghoul', { damage: 1, horror: 2 });

  it('puts a card’s 2 damage and 1 horror on alice at once while it is attached to the agenda, asking nobody about her assets', () => {
    const { context, state } = newTable()
      .withAgenda(agenda, blankAgenda('agenda', fixed(9)))
      .withCard(light, directWoundsCard, attachedTo(agenda))
      .start();

    const after = stateAfter(context, state, {
      type: 'TakeDamageAndHorror',
      investigatorId: alice,
      damage: 2,
      horror: 1,
      source: { cardId: hall, window: 'revealed' },
    });

    expect(after.pending).toEqual([]);
    expect(investigatorOf(after, alice).tokens).toMatchObject({ damage: 2, horror: 1 });
  });

  it('refuses the ghoul’s horror given to alice’s Guard Dog as it attacks', () => {
    const { context, state } = newTable()
      .withCard(light, directWoundsCard, threatAreaOf(alice))
      .withCard(ghoul, ghoulCard, engagedWith(alice))
      .withTurnOf(alice)
      .start();
    const withDog = stateAfter(context, state, putAssetIntoPlay(alice, guardDog.code));
    const dog = onlyAssetOfAlice(withDog);
    const attacked = stateAfter(context, withDog, {
      type: 'Investigate',
      investigatorId: alice,
      asAction: true,
    });

    const rejection = rejectionFrom(context, attacked, {
      ...answer(`attackOfOpportunity:${ghoul}`, 'attack'),
      amounts: { damage: 1, horror: 1 },
      assets: [{ cardId: dog, damage: 0, horror: 1 }],
    });

    expect(rejection).toEqual({
      code: 'woundsNotAssigned',
      decisionId: `attackOfOpportunity:${ghoul}`,
      optionId: 'attack',
    });
  });
});
