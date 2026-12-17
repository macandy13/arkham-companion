import type { TokenKind } from './state';

/** What holds tokens: a card instance (`CardInstance.tokens`) or an investigator (`Investigator.tokens`). */
export interface HoldsTokens {
  readonly tokens: Partial<Record<TokenKind, number>>;
}

/** How many `token`s `holder` holds, 0 for a kind it holds none of. */
export function heldTokens(holder: HoldsTokens, token: TokenKind): number {
  return holder.tokens[token] ?? 0;
}

/**
 * A copy of `holder` with `delta` more `token`s, a kind it then holds none of left out, so two
 * holders with the same tokens compare equal. Shared by the reducer (`TokensChanged`) and the
 * handlers, which ask about the outcome (an investigator's `defeatCause`) before emitting events.
 * It does no clamping: keeping counts from going below 0 is the handlers' job.
 */
export function withTokenDelta<T extends HoldsTokens>(
  holder: T,
  token: TokenKind,
  delta: number,
): T {
  const count = heldTokens(holder, token) + delta;
  const tokens = { ...holder.tokens };
  if (count === 0) delete tokens[token];
  else tokens[token] = count;
  return { ...holder, tokens };
}
