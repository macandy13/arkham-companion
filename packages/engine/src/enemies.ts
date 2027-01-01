import { recordIfAny, sum } from '@arkham/util';
import {
  cardStats,
  goesToVictoryDisplay,
  type CardStats,
  type EngineContext,
  type Trait,
} from './cards';
import { woundEvents } from './elimination';
import { assetWoundEvents } from './assets';
import type { AssetWounds } from './commands';
import { effectiveValue } from './modifiers';
import type { EnemyAttacked, EnemyDefeated, Event, ExhaustChanged, TokensChanged } from './events';
import type { InstanceId, InvestigatorId } from './ids';
import { cardsInZone, matchesCard, requireCard, traitsOf, type CardFilter } from './lookup';
import { playerOrder, findInvestigator } from './investigators';
import { cardHasKeyword } from './card_keywords';
import type { KeywordName } from './keywords';
import { CommandRejected } from './rejection';
import { pursuit, victoryDisplay } from './zone';
import { isEnemyRestricted } from './restrictions';
import { isBlank } from './doom';
import { discardPileOf } from './player_cards';
import type { CardInstance, GameState, Investigator, TokenKind } from './state';

/** One enemy attack of the enemy phase: who attacks whom, and for how much. */
export interface EnemyAttack {
  enemyId: InstanceId;
  investigatorId: InvestigatorId;
  damage: number;
  horror: number;
}

/**
 * The attacks of the enemy phase, in the order the rules resolve them:
 * investigators in player order (`playerOrder`: by seat, starting with the
 * lead investigator; Rules Reference, "Enemy Phase"), and for each the ready
 * enemies engaged with them, then ready massive enemies at their location. A
 * massive enemy is not in the `engaged` zone (it is engaged with everyone at
 * its location at once, which one zone cannot express), which is why it is
 * added here. Exhausted enemies and defeated or resigned investigators produce
 * no attacks. Within one investigator the order is only a suggestion: the
 * attacked player chooses the order of their attacks, so `DealEnemyAttack`
 * accepts any due attack, not just the first of the list.
 */
export function enemyAttackList(ctx: EngineContext, state: GameState): EnemyAttack[] {
  return playerOrder(state).flatMap((investigator) =>
    attackersOf(ctx, state, investigator).map((enemyId) => {
      return {
        enemyId,
        investigatorId: investigator.id,
        ...enemyAttackValues(ctx, state, requireCard(state.cards, enemyId)),
      };
    }),
  );
}

/**
 * The enemies that attack `investigator` in the enemy phase and make attacks of opportunity
 * (`attackOfOpportunityDecisions`): the ready ones in their `engaged` zone, then ready massive
 * enemies at their location, which count as engaged with everyone there (see `enemyAttackList`),
 * but none a card keeps from attacking (`isEnemyRestricted` `attack`).
 */
export function attackersOf(
  ctx: EngineContext,
  state: GameState,
  { id: investigatorId, locationId }: Pick<Investigator, 'id' | 'locationId'>,
): InstanceId[] {
  const engaged = cardsInZone(state, { kind: 'engaged', investigatorId });
  const unengaged =
    locationId === undefined ? [] : cardsInZone(state, { kind: 'atLocation', locationId });
  const massive = unengaged.filter((id) => {
    const card = state.cards[id];
    if (card === undefined || ctx.cards.get(card.code)?.typeCode !== 'enemy') return false;
    return cardHasKeyword(ctx, state, card, 'massive');
  });
  return [...engaged, ...massive].filter((id) => {
    const enemy = requireCard(state.cards, id);
    return !enemy.exhausted && !isEnemyRestricted(ctx, state, enemy, 'attack');
  });
}

/** What an enemy's attack deals (`enemyAttackEvents`): to the investigator, and to the assets that take a part of it. */
interface DealtAttack {
  damage: number;
  horror: number;
  assets?: readonly AssetWounds[] | undefined;
  /** It is an attack of opportunity (`EnemyAttacked.opportunity`). */
  opportunity?: boolean;
}

/**
 * One attack of `enemyId`: its damage and horror, then `EnemyAttacked`
 * (so the log reads in rule order), then a single defeat check over both, as
 * the rules deal them simultaneously, and on a defeat the clean-up
 * (`investigatorLeavesEvents`). Shared by every kind of `DealEnemyAttack`,
 * so an attack of opportunity that defeats leaves the same board as one of
 * the enemy phase.
 * Rejects an amount that is not a non-negative integer.
 */
export function enemyAttackEvents(
  ctx: EngineContext,
  state: GameState,
  enemyId: InstanceId,
  investigator: Investigator,
  { damage, horror, assets = [], opportunity = false }: DealtAttack,
): Event[] {
  const attacked: EnemyAttacked = {
    type: 'EnemyAttacked',
    enemyId,
    investigatorId: investigator.id,
    ...(damage + sum(assets.map((wounds) => wounds.damage)) > 0 && { damaged: true }),
    ...(opportunity && { opportunity: true }),
  };
  const amounts = { damage: attackAmount(damage), horror: attackAmount(horror) };
  return [
    ...assetWoundEvents(ctx, state, investigator.id, assets),
    ...woundEvents(ctx, state, investigator, amounts, { beforeDefeat: [attacked], assets }),
  ];
}

function attackAmount(amount: number): number {
  if (!Number.isInteger(amount) || amount < 0)
    throw new CommandRejected({ code: 'invalidAttackAmount', amount });
  return amount;
}

/** A card that is an enemy by type, with its stats; rejects anything else. */
export function enemyOf(
  ctx: EngineContext,
  state: GameState,
  enemyId: InstanceId,
): { enemy: CardInstance; stats: CardStats } {
  const enemy = requireCard(state.cards, enemyId);
  const stats = cardStats(ctx.cards, enemy.code);
  if (stats.typeCode !== 'enemy')
    throw new CommandRejected({ code: 'notAnEnemy', cardId: enemyId });
  return { enemy, stats };
}

/**
 * The health of `enemy` now: printed, scaled by the player count, with the modifiers that change
 * it (`effectiveValue`); undefined when it prints none: such an enemy cannot be defeated by damage
 * (`defeatedByDamage`).
 */
export function enemyHealth(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
): number | undefined {
  return cardStats(ctx.cards, enemy.code).health === undefined
    ? undefined
    : effectiveValue(ctx, state, enemy, 'health');
}

/**
 * The damage and horror `enemy`'s attacks deal now: printed, with the modifiers that change them
 * (`effectiveValue`). Every attack reads them: the enemy phase, attacks of opportunity and attacks
 * a card makes.
 */
export function enemyAttackValues(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
): { damage: number; horror: number } {
  return {
    damage: effectiveValue(ctx, state, enemy, 'damage'),
    horror: effectiveValue(ctx, state, enemy, 'horror'),
  };
}

/** Whether the enemy is in the investigator's engaged zone (a massive enemy never is). */
export function isEngagedWith(enemy: CardInstance, investigator: Investigator): boolean {
  return enemy.zone.kind === 'engaged' && enemy.zone.investigatorId === investigator.id;
}

/**
 * Whether the investigator can evade the enemy: engaged with them, or massive at their location,
 * as it counts as engaged with everyone there (Rules Reference, "Massive").
 */
export function isEvadableBy(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  investigator: Investigator,
): boolean {
  const massiveHere =
    enemy.zone.kind === 'atLocation' &&
    enemy.zone.locationId === investigator.locationId &&
    cardHasKeyword(ctx, state, enemy, 'massive');
  return isEngagedWith(enemy, investigator) || massiveHere;
}

/**
 * Whether the enemy is on the table: unengaged at a location or engaged with
 * an investigator. Narrower than `isInPlay` (`doom.ts`), which also counts
 * cards in threat areas and attached to cards in play.
 */
export function isEnemyOnTable(enemy: CardInstance): boolean {
  return enemy.zone.kind === 'atLocation' || enemy.zone.kind === 'engaged';
}

/** The location an enemy on the table is at; an engaged enemy is where its investigator is. */
export function locationOf(state: GameState, enemy: CardInstance): InstanceId {
  if (enemy.zone.kind === 'atLocation') return enemy.zone.locationId;
  if (enemy.zone.kind === 'engaged') {
    const { investigatorId } = enemy.zone;
    const location = findInvestigator(state, investigatorId)?.locationId;
    if (location !== undefined) return location;
    throw new CommandRejected({ code: 'investigatorHasNoLocation', investigatorId });
  }
  throw new CommandRejected({ code: 'enemyNotInPlay', cardId: enemy.id });
}

/**
 * The enemies in play at `locationId`, unengaged there or engaged with an
 * investigator standing there, in card order. Used for "enemies at your
 * location" (e.g. The Gathering's skull token). Other cards at the location,
 * such as a story asset, are left out.
 */
export function enemiesAt(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId,
): CardInstance[] {
  return Object.values(state.cards).filter((card) => {
    const zone = card.zone;
    if (zone.kind === 'atLocation')
      return zone.locationId === locationId && cardStats(ctx.cards, card.code).typeCode === 'enemy';
    if (zone.kind !== 'engaged') return false;
    const engaged = findInvestigator(state, zone.investigatorId);
    return engaged?.locationId === locationId;
  });
}

/**
 * Which enemies on the table a card means: those whose print matches (`CardFilter`: "each
 * non-Nightgaunt enemy", "each [[Cultist]] enemy"), only the unengaged ones with `unengaged`, only
 * the ready ones with `ready` ("each ready non-Elite [[Cultist]] enemy"), only the exhausted ones
 * with `exhausted` ("while there is an exhausted enemy at Canals of Tenochtitlán"), only those without
 * any `withoutToken` ("the nearest enemy with no doom on it") and only those with at least one
 * `withToken` ("the [[Cultist]] enemy with the most doom on it", when none of them has any, means
 * none), only those doom can be placed on with `takesDoom` (Arousing Suspicions' "if no doom was
 * placed": Handcuffs keeps it off, `isEnemyRestricted`), and only those with `keyword` now,
 * printed or given (`cardHasKeyword`: "each ready [[Silver Twilight]] enemy with the aloof
 * keyword", Escape the Cage). Card data adds where they are and
 * whom they are engaged with (`EachEnemyFilter`).
 */
export interface EnemyFilter extends CardFilter {
  unengaged?: true;
  ready?: true;
  exhausted?: true;
  withoutToken?: TokenKind;
  withToken?: TokenKind;
  takesDoom?: true;
  keyword?: KeywordName;
}

/** The enemies on the table that `filter` matches, in card order. */
export function enemiesMatching(
  ctx: EngineContext,
  state: GameState,
  filter: EnemyFilter,
): CardInstance[] {
  return enemiesOnTable(ctx, state).filter(
    (card) =>
      matchesCard(ctx, state, card, filter) &&
      (filter.unengaged === undefined || card.zone.kind === 'atLocation') &&
      (filter.ready === undefined || !card.exhausted) &&
      (filter.exhausted === undefined || card.exhausted) &&
      (filter.withoutToken === undefined || (card.tokens[filter.withoutToken] ?? 0) === 0) &&
      (filter.withToken === undefined || (card.tokens[filter.withToken] ?? 0) > 0) &&
      (filter.takesDoom === undefined || !isEnemyRestricted(ctx, state, card, 'placeDoom')) &&
      (filter.keyword === undefined || cardHasKeyword(ctx, state, card, filter.keyword)),
  );
}

/**
 * The enemies on the table with `trait`, or every enemy without one, in card
 * order: "[[Cultist]] enemies in play" (`isEnemyOnTable`).
 */
export function enemiesOnTable(
  ctx: EngineContext,
  state: GameState,
  trait?: Trait,
): CardInstance[] {
  return Object.values(state.cards).filter(
    (card) =>
      isEnemyCardOnTable(ctx, card) &&
      (trait === undefined || traitsOf(ctx, state, card).includes(trait)),
  );
}

/** Whether `card` is an enemy on the table (`isEnemyOnTable`), not another card at a location. */
export function isEnemyCardOnTable(ctx: EngineContext, card: CardInstance): boolean {
  return isEnemyOnTable(card) && cardStats(ctx.cards, card.code).typeCode === 'enemy';
}

/**
 * The enemy's defeat, or the events its own text puts in its place (`enemyDefeatOrAverted`), once
 * `added` damage gives it as much as its health, whether dealt or moved onto it (`MoveTokens`), by
 * the investigator `by` when known (`EnemyDefeated.by`); nothing for an enemy without health.
 */
export function defeatedByDamage(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  added: number,
  by?: InvestigatorId,
): DefeatOrAverted[] {
  const stats = cardStats(ctx.cards, enemy.code);
  const health = enemyHealth(ctx, state, enemy);
  if (health === undefined || (enemy.tokens.damage ?? 0) + added < health) return [];
  return enemyDefeatOrAverted(ctx, state, enemy, stats, added).map((event) =>
    by === undefined || event.type !== 'EnemyDefeated' ? event : { ...event, by },
  );
}

/** An enemy's defeat, or the events that replace it (`enemyDefeatOrAverted`). */
export type DefeatOrAverted = EnemyDefeated | TokensChanged | ExhaustChanged;

/**
 * The defeat of `enemy` (`enemyDefeatedEvent`), or what its own text does instead
 * (`CardStats.defeatAverted`) while its text box isn't blank: all its damage, with the `added`
 * damage that would have defeated it, removed, and the enemy exhausted for the rest of the round,
 * the upkeep phase included (`ExhaustChanged.throughRound`). It stays where it is.
 */
export function enemyDefeatOrAverted(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  stats: CardStats,
  added = 0,
): DefeatOrAverted[] {
  if (stats.defeatAverted === undefined || isBlank(ctx, state, enemy))
    return [enemyDefeatedEvent(ctx, state, enemy, stats)];
  const damage = (enemy.tokens.damage ?? 0) + added;
  const healed: TokensChanged[] =
    damage === 0
      ? []
      : [{ type: 'TokensChanged', cardId: enemy.id, token: 'damage', delta: -damage }];
  return [
    ...healed,
    { type: 'ExhaustChanged', cardId: enemy.id, exhausted: true, throughRound: true },
  ];
}

/**
 * The defeats a lowered health causes: each enemy on the table whose damage has reached the health
 * the cards in play now give it (`enemyHealth`), in card order. Damage defeats as it is dealt or
 * moved (`defeatedByDamage`); this is for a modifier that lowers an enemy's health to the damage
 * it already has, or a card raising it that leaves play, as defeat is checked constantly (Rules
 * Reference, "Health and Damage"). The chain asks for it after every batch of events it emits
 * (`emitWithDefeatChecks` in `handle.ts`), as for investigators (`limitDefeatEvents`).
 */
export function healthDefeatEvents(ctx: EngineContext, state: GameState): DefeatOrAverted[] {
  return enemiesOnTable(ctx, state).flatMap((enemy) => defeatedByDamage(ctx, state, enemy, 0));
}

/**
 * The `EnemyDefeated` of `enemy`: to the scenario's out-of-play area for one that says so
 * (`CardStats.defeatedTo`, The Amalgam), to the victory display if it has victory, else to its encounter
 * discard, or back to its owner for a weakness (`CardInstance.owner`), out of the scenario. Victory
 * wins for a weakness too: it replaces "the discard pile", whichever pile that is (Rules
 * Reference, "Victory Display"; FAQ v2.5 §1.12: an encounter-type weakness in play counts as an
 * encounter card).
 */
function enemyDefeatedEvent(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  stats: CardStats,
): EnemyDefeated {
  const to =
    stats.defeatedTo === 'pursuit'
      ? pursuit
      : goesToVictoryDisplay(stats)
        ? victoryDisplay
        : discardPileOf(ctx, enemy);
  return {
    type: 'EnemyDefeated',
    enemyId: enemy.id,
    to,
    locationId: locationOf(state, enemy),
    ...recordIfAny('carried', enemy.tokens),
  };
}
