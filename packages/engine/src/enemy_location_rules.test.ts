import { describe, expect, it } from 'vitest';
import {
  afterEntering,
  atLocation,
  blankAct,
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  cardCode,
  engagedWith,
  engagesYou,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  onlyCopy,
  setAside,
  rememberedOf,
  trait,
  victoryDisplay,
  type AbilityCondition,
  type Command,
  type Zone,
} from './index';
import { cardHasKeyword } from './card_keywords';
import {
  afterEngaging,
  dealDamageTo,
  defeatEnemy,
  eachEnemy,
  placeDoomOnSelf,
  vengeancePoints,
  whenRevealed,
} from './abilities/dsl';
import { answer, rejectionFrom, rememberFact, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const misty = instanceId('misty_glade');
const plain = instanceId('plain_glade');
const heretic = instanceId('heretic');
const spectral = trait('Spectral');

/**
 * An enemy like the Heretic: "While Heretic is at a non-[[Spectral]] location, it gains aloof and
 * cannot be engaged or damaged."
 */
const hereticCard = blankEnemy('heretic', {
  health: fixed(4),
  keywordGrants: [{ gains: 'aloof', of: 'self', whileAt: { withoutTrait: spectral } }],
  restrictions: [
    { cannot: 'engaged', of: 'self', whileAt: { withoutTrait: spectral } },
    { cannot: 'damaged', of: 'self', whileAt: { withoutTrait: spectral } },
  ],
});

describe('an enemy whose rules hold only at a location without the Spectral trait', () => {
  /** The Spectral misty glade and the plain glade, alice and the heretic both at `at`. */
  const bothAt = (at: typeof misty) =>
    newGame()
      .withLocation(misty, blankLocation('misty_glade', { traits: [spectral] }), {
        revealed: true,
      })
      .withLocation(plain, blankLocation('plain_glade'), { revealed: true })
      .withInvestigator(alice, { locationId: at })
      .withCard(heretic, hereticCard, atLocation(at))
      .start();

  it.each([
    { where: 'the plain glade', at: plain, aloof: true },
    { where: 'the Spectral misty glade', at: misty, aloof: false },
  ])('makes the heretic aloof at $where: $aloof', ({ at, aloof }) => {
    const { context, state } = bothAt(at);

    expect(cardHasKeyword(context, state, state.cards[heretic]!, 'aloof')).toBe(aloof);
  });

  it('refuses alice engaging the heretic at the plain glade', () => {
    const { context, state } = bothAt(plain);

    expect(
      rejectionFrom(context, state, {
        type: 'EngageEnemy',
        investigatorId: alice,
        enemyId: heretic,
      }),
    ).toEqual({ code: 'enemyCannotBeEngaged', cardId: heretic });
  });

  it('leaves the heretic at the plain glade when entering it says the heretic engages alice', () => {
    /** "After you enter the plain glade: the heretic engages you." */
    const luringGlade = blankLocation('plain_glade', {
      abilities: [afterEntering(engagesYou(onlyCopy(cardCode('heretic'))))],
    });
    const { context, state } = newGame()
      .withLocation(misty, blankLocation('misty_glade', { traits: [spectral] }), {
        revealed: true,
      })
      .withLocation(plain, luringGlade, { revealed: true })
      .withConnection(misty, plain)
      .withInvestigator(alice, { locationId: misty })
      .withCard(heretic, hereticCard, atLocation(plain))
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: plain,
    });

    expect(after.cards[heretic]?.zone).toEqual(atLocation(plain));
  });

  it.each([
    { where: 'the plain glade', from: misty, to: plain, engages: false },
    { where: 'the Spectral misty glade', from: plain, to: misty, engages: true },
  ])('has the heretic engage alice as she moves into $where: $engages', ({ from, to, engages }) => {
    const { context, state } = newGame()
      .withLocation(misty, blankLocation('misty_glade', { traits: [spectral] }), {
        revealed: true,
      })
      .withLocation(plain, blankLocation('plain_glade'), { revealed: true })
      .withConnection(misty, plain)
      .withInvestigator(alice, { locationId: from })
      .withCard(heretic, hereticCard, atLocation(to))
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to,
    });

    expect(after.cards[heretic]?.zone).toEqual(
      engages ? { kind: 'engaged', investigatorId: alice } : atLocation(to),
    );
  });

  it.each([
    { where: 'the plain glade', at: plain, damage: 0 },
    { where: 'the Spectral misty glade', at: misty, damage: 2 },
  ])('deals the heretic at $where $damage of 2 damage', ({ at, damage }) => {
    const { context, state } = bothAt(at);

    const after = stateAfter(context, state, dealDamageTo(heretic, 2));

    expect(after.cards[heretic]?.tokens.damage ?? 0).toBe(damage);
  });
});

describe('an enemy that cannot be engaged but is not aloof', () => {
  const hall = instanceId('hall');
  const cellar = instanceId('cellar');
  const wardedGhoul = instanceId('warded_ghoul');

  it('leaves the warded ghoul at the hall as alice moves in', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withConnection(cellar, hall)
      .withInvestigator(alice, { locationId: cellar })
      .withCard(
        wardedGhoul,
        blankEnemy('warded_ghoul', { restrictions: [{ cannot: 'engaged', of: 'self' }] }),
        atLocation(hall),
      )
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: hall,
    });

    expect(after.cards[wardedGhoul]?.zone).toEqual(atLocation(hall));
  });
});

describe('an agenda that takes aloof from Cultist enemies in a Sanctum (loses)', () => {
  const sanctum = instanceId('sanctum');
  const hall = instanceId('hall');
  const agenda = instanceId('ends_and_means');
  const enemy = instanceId('enemy');
  const cultist = trait('Cultist');
  /** Like Ends and Means: "Each Silver Twilight enemy in a Sanctum location loses aloof." */
  const endsAndMeansCard = blankAgenda('ends_and_means', fixed(10), {
    keywordGrants: [
      { loses: 'aloof', of: 'eachEnemy', traits: [cultist], whileAt: { trait: trait('Sanctum') } },
    ],
  });
  const aloofCultistCard = blankEnemy('aloof_cultist', {
    traits: [cultist],
    keywords: [{ name: 'aloof' }],
  });
  const aloofBeastCard = blankEnemy('aloof_beast', { keywords: [{ name: 'aloof' }] });
  const lodge = newGame()
    .withLocation(sanctum, blankLocation('sanctum', { traits: [trait('Sanctum')] }), {
      revealed: true,
    })
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withConnection(hall, sanctum)
    .withAgenda(agenda, endsAndMeansCard);

  it.each([
    {
      enemy: 'the aloof cultist in the sanctum',
      card: aloofCultistCard,
      at: sanctum,
      aloof: false,
    },
    { enemy: 'the aloof cultist in the hall', card: aloofCultistCard, at: hall, aloof: true },
    { enemy: 'the aloof beast in the sanctum', card: aloofBeastCard, at: sanctum, aloof: true },
  ])('leaves $enemy aloof: $aloof', ({ card, at, aloof }) => {
    const { context, state } = lodge
      .withInvestigator(alice, { locationId: hall })
      .withCard(enemy, card, atLocation(at))
      .start();

    expect(cardHasKeyword(context, state, state.cards[enemy]!, 'aloof')).toBe(aloof);
  });

  it('has the cultist in the sanctum engage alice as the agenda advances to it', () => {
    const { context, state } = newGame()
      .withLocation(sanctum, blankLocation('sanctum', { traits: [trait('Sanctum')] }), {
        revealed: true,
      })
      .withAgenda(instanceId('the_hierophant'), blankAgenda('the_hierophant', fixed(8)))
      .withCard(agenda, endsAndMeansCard, { kind: 'agendaDeck' })
      .withInvestigator(alice, { locationId: sanctum })
      .withCard(enemy, aloofCultistCard, atLocation(sanctum))
      .start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(after.agenda.current).toBe(agenda);
    expect(after.cards[enemy]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
  });

  it('takes aloof from the cultist in the sanctum although a card attached there gives it aloof', () => {
    /** Like Hiding Spot: "Each non-Elite enemy at attached location gains aloof." */
    const hidingSpotCard = blankAsset('hiding_spot', {
      keywordGrants: [{ gains: 'aloof', of: 'enemiesAtHost' }],
    });
    const { context, state } = lodge
      .withInvestigator(alice, { locationId: hall })
      .withCard(enemy, aloofCultistCard, atLocation(sanctum))
      .withCard(instanceId('hiding_spot'), hidingSpotCard, { kind: 'attachedTo', hostId: sanctum })
      .start();

    expect(cardHasKeyword(context, state, state.cards[enemy]!, 'aloof')).toBe(false);
  });

  it('has the cultist in the sanctum engage alice as she moves in', () => {
    const { context, state } = lodge
      .withInvestigator(alice, { locationId: hall })
      .withCard(enemy, aloofCultistCard, atLocation(sanctum))
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: sanctum,
    });

    expect(after.cards[enemy]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
  });
});

describe('a card whose keyword grant stops being current', () => {
  const hall = instanceId('hall');
  const enemy = instanceId('enemy');

  it('has the beast at the hall engage alice as the act that gave it aloof advances', () => {
    /** "Each enemy gains aloof", on the act alice advances. */
    const shelteringActCard = blankAct('sheltering_act', {
      keywordGrants: [{ gains: 'aloof', of: 'eachEnemy' }],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withAct(instanceId('sheltering_act'), shelteringActCard)
      .withCard(instanceId('next_act'), blankAct('next_act'), {
        kind: 'actDeck',
      })
      .withInvestigator(alice, { locationId: hall })
      .withCard(enemy, blankEnemy('beast'), atLocation(hall))
      .start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    expect(state.cards[enemy]?.zone).toEqual(atLocation(hall));
    expect(after.cards[enemy]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
  });
});

describe('an enemy that loses aloof while there is a vengeance point in the victory display', () => {
  const hall = instanceId('hall');
  const statue = instanceId('statue');
  const snake = instanceId('snake');
  const statueCard = blankEnemy('statue', {
    keywords: [{ name: 'aloof' }],
    keywordGrants: [
      { loses: 'aloof', of: 'self', while: { kind: 'valueOf', value: vengeancePoints(), min: 1 } },
    ],
  });

  it.each([
    { snakeCard: blankEnemy('viper', { vengeance: 1 }), statueZone: engagedWith(alice) },
    { snakeCard: blankEnemy('boa', { victory: 1 }), statueZone: atLocation(hall) },
  ])(
    'is $statueZone.kind once the $snakeCard.name goes to the victory display beside alice',
    ({ snakeCard, statueZone }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(statue, statueCard, atLocation(hall))
        .withCard(snake, snakeCard, engagedWith(alice))
        .start();

      const after = stateAfter(context, state, { type: 'DefeatEnemy', enemyId: snake });

      expect(after.cards[snake]?.zone).toEqual(victoryDisplay);
      expect(after.cards[statue]?.zone).toEqual(statueZone);
    },
  );

  it('engages alice, and hears it, once an effect defeats two vipers together', () => {
    const shrine = instanceId('shrine');
    const serpent = trait('Serpent');
    const viperCard = blankEnemy('viper', { traits: [serpent], vengeance: 1 });
    /** "Forced - After Statue engages you: place 1 doom on it." */
    const listeningStatueCard = { ...statueCard, abilities: [afterEngaging(placeDoomOnSelf(1))] };
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(
        shrine,
        blankLocation('shrine', {
          abilities: [whenRevealed(defeatEnemy(eachEnemy({ trait: serpent })))],
        }),
      )
      .withInvestigator(alice, { locationId: hall })
      .withCard(statue, listeningStatueCard, atLocation(hall))
      .withCard(snake, viperCard, engagedWith(alice))
      .withCard(instanceId('second_viper'), viperCard, engagedWith(alice))
      .start();

    const after = stateAfter(context, state, { type: 'RevealLocation', locationId: shrine });

    expect(after.cards[statue]?.zone).toEqual(engagedWith(alice));
    expect(after.cards[statue]?.tokens.doom).toBe(1);
  });
});

describe('an enemy that loses aloof and gains hunter once the table remembers the sign or the song', () => {
  const hall = instanceId('hall');
  const cellar = instanceId('cellar');
  const watcher = instanceId('watcher');
  const sawTheSign = 'scenario.test.sawTheSign';
  const heardTheSong = 'scenario.test.heardTheSong';
  const remembered: AbilityCondition = {
    kind: 'valueOf',
    value: rememberedOf(sawTheSign, heardTheSong),
    min: 1,
  };
  /** "Aloof. If an investigator has 'seen the sign' or 'heard the song', loses aloof and gains hunter." */
  const watcherCard = blankEnemy('watcher', {
    keywords: [{ name: 'aloof' }],
    keywordGrants: [
      { loses: 'aloof', of: 'self', while: remembered },
      { gains: 'hunter', of: 'self', while: remembered },
    ],
  });
  /** Words a player typed as a note on the table, not a card effect's fact. */
  const typedNote = (text: string): Command => ({
    type: 'AddReminder',
    on: 'table',
    text,
    ends: 'scenario',
  });
  /** Alice in the hall, the watcher in `watcherAt`. */
  const aliceInTheHall = (watcherAt: typeof hall) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(watcher, watcherCard, atLocation(watcherAt))
      .start();

  type Noted = { table: string; notes: Command[]; aloof: boolean; hunter: boolean };
  it.each<Noted>([
    { table: 'nothing', notes: [], aloof: true, hunter: false },
    { table: 'the sign', notes: [rememberFact(sawTheSign)], aloof: false, hunter: true },
    { table: 'the song', notes: [rememberFact(heardTheSong)], aloof: false, hunter: true },
    {
      table: 'the sign and the song',
      notes: [rememberFact(sawTheSign), rememberFact(heardTheSong)],
      aloof: false,
      hunter: true,
    },
    {
      table: 'another fact, the open gate',
      notes: [rememberFact('scenario.test.openedTheGate')],
      aloof: true,
      hunter: false,
    },
    {
      table: 'the sign’s key typed by a player as a note',
      notes: [typedNote(sawTheSign)],
      aloof: true,
      hunter: false,
    },
  ])(
    'reads the watcher in the cellar as aloof: $aloof and hunter: $hunter while the table remembers $table',
    ({ notes, aloof, hunter }) => {
      const { context, state } = aliceInTheHall(cellar);

      const after = notes.reduce((game, note) => stateAfter(context, game, note), state);

      const keywords = (name: 'aloof' | 'hunter') =>
        cardHasKeyword(context, after, after.cards[watcher]!, name);
      expect({ aloof: keywords('aloof'), hunter: keywords('hunter') }).toEqual({ aloof, hunter });
    },
  );

  it('makes the watcher in the cellar aloof again, and no hunter, once a player removes the sign from the table', () => {
    const { context, state } = aliceInTheHall(cellar);
    const noted = stateAfter(context, state, rememberFact(sawTheSign));
    const sign = noted.meta.reminders![0]!;

    const after = stateAfter(context, noted, { type: 'RemoveReminder', reminderId: sign.id });

    expect(cardHasKeyword(context, after, after.cards[watcher]!, 'aloof')).toBe(true);
    expect(cardHasKeyword(context, after, after.cards[watcher]!, 'hunter')).toBe(false);
  });

  it('has the watcher in the hall engage alice there as the table remembers the sign', () => {
    const { context, state } = aliceInTheHall(hall);

    const after = stateAfter(context, state, rememberFact(sawTheSign));

    expect(state.cards[watcher]?.zone).toEqual(atLocation(hall));
    expect(after.cards[watcher]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
  });
});

describe('an enemy that shields itself behind the other ready snakes at its location and makes them alert and retaliating', () => {
  const hall = instanceId('hall');
  const cellar = instanceId('cellar');
  const king = instanceId('serpent_king');
  const guard = instanceId('guard');
  const snake = trait('Snake');
  /**
   * Like Yig: "cannot be damaged while there is another ready [[Serpent]] enemy at its location.
   * Each other [[Serpent]] enemy at Yig's location gains alert and retaliate."
   */
  const serpentKingCard = blankEnemy('serpent_king', {
    traits: [snake],
    health: fixed(6),
    restrictions: [{ cannot: 'damaged', of: 'self', whileAnotherReadyHere: { trait: snake } }],
    keywordGrants: [
      { gains: 'alert', of: 'otherEnemiesAtItsLocation', traits: [snake] },
      { gains: 'retaliate', of: 'otherEnemiesAtItsLocation', traits: [snake] },
    ],
  });
  const snakeGuardCard = blankEnemy('snake_guard', { traits: [snake] });
  const ratGuardCard = blankEnemy('rat_guard');
  /** The serpent king in the hall with alice, and the guard as `guardCard` in `zone`, both ready. */
  const kingWithGuard = (guardCard: typeof snakeGuardCard, zone: Zone) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(king, serpentKingCard, atLocation(hall))
      .withCard(guard, guardCard, zone)
      .start();

  type Guard = {
    name: string;
    guardCard: typeof snakeGuardCard;
    zone: Zone;
    exhausted: boolean;
    damage: number;
  };
  it.each<Guard>([
    {
      name: 'a ready snake guard in the hall',
      guardCard: snakeGuardCard,
      zone: atLocation(hall),
      exhausted: false,
      damage: 0,
    },
    {
      name: 'a ready snake guard engaged with alice in the hall',
      guardCard: snakeGuardCard,
      zone: engagedWith(alice),
      exhausted: false,
      damage: 0,
    },
    {
      name: 'an exhausted snake guard in the hall',
      guardCard: snakeGuardCard,
      zone: atLocation(hall),
      exhausted: true,
      damage: 1,
    },
    {
      name: 'a ready snake guard in the cellar',
      guardCard: snakeGuardCard,
      zone: atLocation(cellar),
      exhausted: false,
      damage: 1,
    },
    {
      name: 'a ready rat guard, no snake, in the hall',
      guardCard: ratGuardCard,
      zone: atLocation(hall),
      exhausted: false,
      damage: 1,
    },
  ])(
    'deals the king $damage of 1 damage next to $name',
    ({ guardCard, zone, exhausted, damage }) => {
      const { context, state } = kingWithGuard(guardCard, zone);
      const guardExhausted: Command[] = exhausted ? [{ type: 'ExhaustCard', cardId: guard }] : [];

      const after = stateAfter(context, state, ...guardExhausted, dealDamageTo(king, 1));

      expect(after.cards[king]?.tokens.damage ?? 0).toBe(damage);
    },
  );

  type Gains = { name: string; guardCard: typeof snakeGuardCard; zone: Zone; gains: boolean };
  it.each<Gains>([
    {
      name: 'the snake guard in the hall',
      guardCard: snakeGuardCard,
      zone: atLocation(hall),
      gains: true,
    },
    {
      name: 'the snake guard engaged with alice in the hall',
      guardCard: snakeGuardCard,
      zone: engagedWith(alice),
      gains: true,
    },
    {
      name: 'the snake guard in the cellar',
      guardCard: snakeGuardCard,
      zone: atLocation(cellar),
      gains: false,
    },
    {
      name: 'the snake guard set aside, out of play',
      guardCard: snakeGuardCard,
      zone: setAside,
      gains: false,
    },
    {
      name: 'the rat guard, no snake, in the hall',
      guardCard: ratGuardCard,
      zone: atLocation(hall),
      gains: false,
    },
  ])('gives $name alert and retaliate: $gains', ({ guardCard, zone, gains }) => {
    const { context, state } = kingWithGuard(guardCard, zone);

    expect([
      cardHasKeyword(context, state, state.cards[guard]!, 'alert'),
      cardHasKeyword(context, state, state.cards[guard]!, 'retaliate'),
    ]).toEqual([gains, gains]);
  });

  it('keeps an exhausted king shielded by the ready snake guard in the hall, which keeps alert and retaliate', () => {
    const { context, state } = kingWithGuard(snakeGuardCard, atLocation(hall));

    const after = stateAfter(
      context,
      state,
      { type: 'ExhaustCard', cardId: king },
      dealDamageTo(king, 1),
    );

    expect(after.cards[king]?.tokens.damage ?? 0).toBe(0);
    expect([
      cardHasKeyword(context, after, after.cards[guard]!, 'alert'),
      cardHasKeyword(context, after, after.cards[guard]!, 'retaliate'),
    ]).toEqual([true, true]);
  });

  it('gives the snake guard in the hall nothing while the king is set aside, out of play', () => {
    const { context, state } = kingWithGuard(snakeGuardCard, atLocation(hall));

    const after = stateAfter(context, state, { type: 'MoveCard', cardId: king, to: setAside });

    expect([
      cardHasKeyword(context, after, after.cards[guard]!, 'alert'),
      cardHasKeyword(context, after, after.cards[guard]!, 'retaliate'),
    ]).toEqual([false, false]);
  });

  type GainedAttack = { name: string; action: 'Fight' | 'Evade'; test: string; attack: string };
  it.each<GainedAttack>([
    {
      name: 'retaliates after her failed fight',
      action: 'Fight',
      test: 'fight',
      attack: 'retaliate',
    },
    {
      name: 'attacks, alert, after her failed evasion',
      action: 'Evade',
      test: 'evade',
      attack: 'alert',
    },
  ])('the snake guard engaged with alice next to the king $name', ({ action, test, attack }) => {
    const { context, state } = kingWithGuard(snakeGuardCard, engagedWith(alice));

    const after = stateAfter(
      context,
      state,
      { type: action, investigatorId: alice, enemyId: guard },
      answer(`${test}:${alice}:${guard}`, 'fail'),
    );

    expect(after.pending).toMatchObject([{ id: `${attack}:${guard}`, subject: guard }]);
  });

  it('gives the king itself, the only snake in the hall, neither alert nor retaliate', () => {
    const { context, state } = kingWithGuard(snakeGuardCard, atLocation(cellar));

    expect([
      cardHasKeyword(context, state, state.cards[king]!, 'alert'),
      cardHasKeyword(context, state, state.cards[king]!, 'retaliate'),
    ]).toEqual([false, false]);
  });
});
