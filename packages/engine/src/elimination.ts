import { sum } from '@arkham/util';
import { abilitySteps, windowsOpenedBy } from './abilities';
import type { AssetWounds } from './commands';
import { keyMoved, keysControlledBy, setAsideKey, type KeyPlace } from './keys';
import type { EngineContext } from './cards';
import { arrivalEngagements } from './engagement';
import { decisionId, type InstanceId, targetOption } from './ids';
import { cardsInPlay } from './doom';
import { requestDecision } from './decisions';
import type {
  ChaosTokenReleased,
  DecisionWithdrawn,
  Event,
  InvestigatorDefeated,
  InvestigatorResigned,
  KeyMoved,
  TokensChanged,
} from './events';
import { replay } from './reducer';
import {
  activeInvestigators,
  cluesToLocationEvents,
  defeatCause,
  isActiveInvestigator,
} from './investigators';
import { withModifiedLimits } from './modifiers';
import { isRestricted } from './restrictions';
import { cardsInZone, requireCard } from './lookup';
import { discardEncounterCard, moveCardEvent } from './placement';
import { sameSealHolder, type GameState, type Investigator } from './state';
import { heldTokens, withTokenDelta } from './tokens';
import { placementOnInvestigator } from './token_replacements';

/** Id of the decision that asks the group for a new lead investigator. */
const NEW_LEAD_DECISION = decisionId('newLeadInvestigator');

/**
 * Everything that follows an investigator leaving the scenario, in the order
 * the Rules Reference gives it ("Investigator Elimination"):
 *
 * 1. `left` itself (`InvestigatorDefeated` or `InvestigatorResigned`), then the weaknesses they own
 *    that are in play are removed from the game, wherever they are (FAQ v2.5, errata to
 *    "Elimination", step 0: "the game has ended for the eliminated investigator").
 * 2. Their clues and keys are placed on their location, enemies engaged with them stay
 *    at that location unengaged (keeping damage and exhaustion), cards in
 *    their threat area are discarded, cards they control are removed from
 *    the game and the tokens sealed on those cards go back into the chaos bag.
 * 3. The enemies left unengaged engage another investigator at that location,
 *    as any ready unengaged enemy does (Rules Reference, "Enemy Engagement").
 * 4. If nobody is left, the scenario ends without a resolution, unless the current act or agenda
 *    has an objective that this departure meets ("If each undefeated investigator has resigned,
 *    advance"): the game then goes on to the objective, whose act ends it as it advances.
 * 5. If they were the lead investigator, the group picks a new one: not here
 *    but in a `newLeadInvestigator` step (`newLeadInvestigatorEvents`) that `triggeredSteps`
 *    queues after the departure, so an effect on several investigators
 *    ("each investigator … is defeated") applies to all of them first. A question for a new lead
 *    already open when another investigator leaves is withdrawn and asked again here
 *    (`reaskedNewLead`).
 *
 * All callers (damage, horror, resign) share this one function, so every way
 * out of the scenario leaves the same board. `state` is the state before
 * `left`; the clean-up reads what the investigator holds from it, which no
 * event that precedes the departure (damage, horror) changes.
 */
export function investigatorLeavesEvents(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  left: InvestigatorDefeated | InvestigatorResigned,
): Event[] {
  const owned = ownedWeaknessesInPlay(state, investigator);
  const events: Event[] = [
    left,
    ...owned.flatMap((cardId) => discardEncounterCard(ctx, state, cardId)),
    ...clueEvents(ctx, state, investigator),
    ...keyEvents(state, investigator),
    ...engagedEnemyEvents(ctx, state, investigator, owned),
    ...threatAreaEvents(ctx, state, investigator, owned),
    ...sealedTokenEvents(state, investigator),
    ...controlledCardEvents(state, investigator),
  ];
  const cleared = replay(events, state);
  const engagements =
    investigator.locationId === undefined
      ? []
      : arrivalEngagements(ctx, cleared, investigator.locationId);
  const after = replay(engagements, cleared);
  const nobodyLeft = activeInvestigators(after).length === 0;
  if (nobodyLeft && !objectiveMetAsLastLeaves(ctx, after, left))
    return [...events, ...engagements, { type: 'ScenarioEnded' }];
  return [...events, ...engagements, ...reaskedNewLead(after)];
}

/**
 * Whether an objective of the current act or agenda fires as `left`, the last investigator still
 * in, leaves (`whenEachUndefeatedInvestigatorResigned`). Its window is the one `triggeredSteps`
 * opens for the departure, so the objective that keeps the game going is the one that then runs.
 */
function objectiveMetAsLastLeaves(
  ctx: EngineContext,
  after: GameState,
  left: InvestigatorDefeated | InvestigatorResigned,
): boolean {
  return windowsOpenedBy(ctx, after, left, [left]).some(
    (opened) => abilitySteps(ctx, after, opened).length > 0,
  );
}

/**
 * The defeats a changed limit causes: each active investigator whose damage or horror has reached
 * the health or sanity the cards in play now give them (`withModifiedLimits`), one after the other
 * in seat order, each leaving as any defeated investigator does (`investigatorLeavesEvents`). Each
 * departure is worked out on the state the one before left, as a departure discards cards (the
 * departed one's threat area) and asks for a new lead, which the next one must see. Damage and
 * horror defeat as they are placed (`woundEvents`); this is for a card that comes into play and
 * lowers a limit to what the investigator already has (Dreams of R'lyeh's -1 sanity with horror 1
 * below their sanity), as defeat is checked constantly (Rules Reference, "Health and Damage",
 * "Sanity and Horror"). The chain asks for it after every batch of events it emits
 * (`emitWithDefeatChecks` in `handle.ts`).
 */
export function limitDefeatEvents(ctx: EngineContext, state: GameState): Event[] {
  const events: Event[] = [];
  let current = state;
  for (const { id } of activeInvestigators(state)) {
    const investigator = current.investigators.find((inv) => inv.id === id);
    if (investigator?.status !== 'active') continue;
    const cause = defeatCause(withModifiedLimits(ctx, current, investigator));
    if (cause === undefined) continue;
    const left = investigatorLeavesEvents(ctx, current, investigator, {
      type: 'InvestigatorDefeated',
      investigatorId: id,
      cause,
    });
    events.push(...left);
    current = replay(left, current);
  }
  return events;
}

/**
 * The open question for a new lead asked again once another investigator has left too, so it
 * offers only those still in (or makes the one left the lead): its options were fixed when it was
 * asked, and answering it with someone who has left since would be refused.
 */
function reaskedNewLead(state: GameState): Event[] {
  if (!state.pending.some(({ id }) => id === NEW_LEAD_DECISION)) return [];
  const withdrawn: DecisionWithdrawn = { type: 'DecisionWithdrawn', decisionId: NEW_LEAD_DECISION };
  return [withdrawn, ...newLeadInvestigatorEvents(replay([withdrawn], state))];
}

/**
 * `damage` and `horror` dealt to an investigator at once (Rules Reference, "Dealing
 * Damage/Horror": placed simultaneously): an `TokensChanged` per amount above 0, then the cards
 * of their threat area that discard themselves for changing it, then `beforeDefeat` (an attack's
 * `EnemyAttacked`), then the defeat both together cause, if any. Neither amount is lost to a
 * defeat the other causes, unlike two effects in a row. `assets` are the wounds their assets
 * took of it: they count towards what the investigator "would take" for the cards in their threat
 * area that add to it (`placementOnInvestigator`), whose additional wounds go on the investigator.
 * With `moved` (damage or horror moved onto them from another holder) none apply: moving wounds
 * is not dealing them.
 * Amounts are checked by callers.
 */
export function woundEvents(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  amounts: { damage: number; horror: number },
  {
    beforeDefeat = [],
    assets = [],
    moved = false,
  }: { beforeDefeat?: readonly Event[]; assets?: readonly AssetWounds[]; moved?: boolean } = {},
): Event[] {
  const replaced = (['damage', 'horror'] as const).map((token) => {
    const toAssets = sum(assets.map((asset) => asset[token]));
    if (moved) return { token, amount: amounts[token], after: [] };
    const placement = placementOnInvestigator(
      ctx,
      state,
      investigator,
      token,
      amounts[token] + toAssets,
    );
    return { token, amount: placement.amount - toAssets, after: placement.after };
  });
  const changes: TokensChanged[] = replaced
    .filter(({ amount }) => amount > 0)
    .map(({ token, amount }) => ({
      type: 'TokensChanged',
      investigatorId: investigator.id,
      token,
      delta: amount,
    }));
  const discarded = replaced.flatMap(({ after }) => after);
  // The defeat's clean-up must not discard again the threat-area cards that just discarded themselves.
  const leaving = discarded.length === 0 ? state : replay(discarded, state);
  const after = changes.reduce(
    (inv, change) => withTokenDelta(inv, change.token, change.delta),
    investigator,
  );
  const cause = defeatCause(withModifiedLimits(ctx, leaving, after));
  if (cause === undefined) return [...changes, ...discarded, ...beforeDefeat];
  return [
    ...changes,
    ...discarded,
    ...beforeDefeat,
    ...investigatorLeavesEvents(ctx, leaving, investigator, {
      type: 'InvestigatorDefeated',
      investigatorId: investigator.id,
      cause,
    }),
  ];
}

/**
 * Clues move to the location they were found at, where the remaining investigators can discover
 * them; to the token pool where a card forbids placing clues there (`placeClues`, Where Doom
 * Awaits' act 2), as they can't be placed and leave the game with the investigator.
 */
function clueEvents(ctx: EngineContext, state: GameState, investigator: Investigator): Event[] {
  const clues = heldTokens(investigator, 'clue');
  if (clues === 0 || investigator.locationId === undefined) return [];
  if (isRestricted(ctx, state, requireCard(state.cards, investigator.locationId), 'placeClues'))
    return [
      { type: 'TokensChanged', investigatorId: investigator.id, token: 'clue', delta: -clues },
    ];
  return cluesToLocationEvents(investigator.id, investigator.locationId, clues);
}

/**
 * Rules Reference, "Keys": "If an investigator who controls one or more keys is eliminated, place
 * each of their keys on their location." Without a location there is no card to hold them, so they
 * go back to being set aside, where a card effect can place them again.
 */
function keyEvents(state: GameState, investigator: Investigator): KeyMoved[] {
  const to: KeyPlace =
    investigator.locationId === undefined
      ? setAsideKey
      : { kind: 'card', cardId: investigator.locationId };
  return keysControlledBy(state, investigator.id).map((key) => keyMoved(state, key, to));
}

/**
 * Engaged enemies stay where the investigator was; a massive enemy was never
 * engaged, so it is not touched. An investigator without a location (not yet
 * placed, or removed by a card effect) leaves their enemies nowhere to stay,
 * and an unengaged enemy must be at a location, so they are discarded.
 */
function engagedEnemyEvents(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  removed: readonly InstanceId[],
): Event[] {
  const { locationId } = investigator;
  const engaged = cardsInZone(state, { kind: 'engaged', investigatorId: investigator.id }).filter(
    (enemyId) => !removed.includes(enemyId),
  );
  if (locationId === undefined)
    return engaged.flatMap((enemyId) => discardEncounterCard(ctx, state, enemyId));
  return engaged.map((enemyId) => ({ type: 'EnemyDisengaged', enemyId, locationId }));
}

/** Threat-area cards are discarded like any card leaving play (`discardEncounterCard`). */
function threatAreaEvents(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  removed: readonly InstanceId[],
): Event[] {
  return cardsInZone(state, { kind: 'threatArea', investigatorId: investigator.id })
    .filter((cardId) => !removed.includes(cardId))
    .flatMap((cardId) => discardEncounterCard(ctx, state, cardId));
}

/**
 * The weaknesses `investigator` owns that are in play (`CardInstance.owner`), which leave with
 * them; a "when the game ends" ability on one is left to the players.
 */
function ownedWeaknessesInPlay(state: GameState, investigator: Investigator): InstanceId[] {
  return cardsInPlay(state)
    .filter((card) => card.owner === investigator.id)
    .map((card) => card.id);
}

/**
 * Tokens sealed on the cards they control go back into the bag: those cards leave play with them,
 * and a sealed token is released when its card leaves play (Rules Reference, "Seal").
 */
function sealedTokenEvents(state: GameState, investigator: Investigator): ChaosTokenReleased[] {
  return state.sealedTokens
    .filter((sealed) => sameSealHolder(sealed, { investigatorId: investigator.id }))
    .map(({ token }) => ({ type: 'ChaosTokenReleased', token, investigatorId: investigator.id }));
}

/**
 * Cards they control leave with them: "cards they control … are removed from the game" (Rules
 * Reference, "Investigator Elimination"), so a story asset like Lita Chantler doesn't stay behind
 * for the others to take.
 */
function controlledCardEvents(state: GameState, investigator: Investigator): Event[] {
  return cardsInZone(state, { kind: 'playArea', investigatorId: investigator.id }).map((cardId) =>
    moveCardEvent(requireCard(state.cards, cardId), { kind: 'outOfGame' }),
  );
}

/**
 * A new lead investigator when the lead has left the scenario (the
 * `newLeadInvestigator` step): a single remaining investigator becomes lead without
 * a question; with several, the group chooses (`SetLeadInvestigator`). A
 * decision is used rather than the next in seat order because the rules let
 * the players choose. Nothing while the lead is still in, or once nobody is
 * left (the scenario has ended).
 */
export function newLeadInvestigatorEvents(state: GameState): Event[] {
  const lead = state.meta.leadInvestigator;
  if (lead !== undefined && isActiveInvestigator(state, lead)) return [];
  const remaining = activeInvestigators(state);
  const [only, ...others] = remaining;
  if (only === undefined) return [];
  if (others.length === 0) return [{ type: 'LeadInvestigatorChanged', investigatorId: only.id }];
  return requestDecision(state, {
    id: NEW_LEAD_DECISION,
    kind: 'chooseInvestigator',
    prompt: 'decision.chooseLeadInvestigator',
    decider: { kind: 'group' },
    options: remaining.map((inv) => ({
      id: targetOption(inv.id),
      label: inv.name,
      target: inv.id,
      commands: [{ type: 'SetLeadInvestigator', investigatorId: inv.id }],
    })),
  });
}
