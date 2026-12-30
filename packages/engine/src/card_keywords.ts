import { includesAny, unique } from '@arkham/util';
import { constantConditionHolds } from './abilities/conditions';
import { cardStats, type EngineContext } from './cards';
import { cardsInPlay, hasActiveAbilities, isBlank } from './doom';
import { isAtLocationMatching, traitsOf } from './lookup';
import type { Keyword, KeywordGrant, KeywordName } from './keywords';
import { namesCard } from './scopes';
import type { CardInstance, GameState } from './state';

/**
 * The keywords `card` has now: those printed on it, then those a card in play gives it
 * (`KeywordGrant`, Hiding Spot's aloof) that it lacks, each once, without those a card in play
 * takes from it (Ends and Means' "loses aloof"), which a gain doesn't bring back. The rules and the
 * board read every keyword of a card in play through this, so a gained keyword counts wherever a
 * printed one does, and a lost one nowhere (RR "Gains"; how we read "loses" is on
 * docs/rules/spawn-and-engagement.md).
 */
export function cardKeywords(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
): readonly Keyword[] {
  const stats = cardStats(ctx.cards, card.code);
  const printed = isBlank(ctx, state, card) ? [] : (stats.keywords ?? []);
  const grants = cardsInPlay(state)
    .filter((source) => hasActiveAbilities(ctx, state, source))
    .flatMap((source) =>
      (cardStats(ctx.cards, source.code).keywordGrants ?? []).filter((grant) =>
        appliesTo(ctx, state, source, grant, card),
      ),
    );
  const lost = grants.flatMap((grant) => ('loses' in grant ? [grant.loses] : []));
  const gained = unique(grants.flatMap((grant) => ('gains' in grant ? [grant.gains] : []))).filter(
    (name) => !printed.some((keyword) => keyword.name === name),
  );
  return [...printed, ...gained.map((name) => ({ name }))].filter(
    (keyword) => !lost.includes(keyword.name),
  );
}

/** Whether `grant`, printed on `source`, gives its keyword to `card` or takes it from it now. */
function appliesTo(
  ctx: EngineContext,
  state: GameState,
  source: CardInstance,
  grant: KeywordGrant,
  card: CardInstance,
): boolean {
  const traits = traitsOf(ctx, state, card);
  return (
    !includesAny(traits, grant.exceptTraits) &&
    (grant.traits === undefined || includesAny(traits, grant.traits)) &&
    (grant.codes === undefined || grant.codes.includes(card.code)) &&
    (grant.unique === undefined ||
      grant.unique === (cardStats(ctx.cards, card.code).unique === true)) &&
    (grant.whileAt === undefined || isAtLocationMatching(ctx, state, card, grant.whileAt)) &&
    namesCard(ctx, state, source, grant.of, card) &&
    (grant.while === undefined || constantConditionHolds(ctx, state, grant.while, source))
  );
}

/** Whether `card` has the keyword now, printed or given (`cardKeywords`). */
export function cardHasKeyword(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  name: KeywordName,
): boolean {
  return cardKeywords(ctx, state, card).some((keyword) => keyword.name === name);
}
