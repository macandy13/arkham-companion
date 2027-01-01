import type { GiveKeys, HeldKeys, MoveKey, RandomKey, TakeKeys } from './commands';
import { cardStats, type EngineContext } from './cards';
import { isInPlay } from './doom';
import { isEnemyCardOnTable } from './enemies';
import type { Event, KeyMoved, PickedAtRandom } from './events';
import { activeInvestigator, activeInvestigators } from './investigators';
import {
  keyPlace,
  keysControlledBy,
  keysOf,
  keyMoved,
  keysOnCard,
  setAsideFaceDownKeys,
  setAsideKey,
  setAsideKeys,
  type Key,
  type KeyPlace,
} from './keys';
import { locationOfCard, requireCard } from './lookup';
import { requestDecision } from './decisions';
import { decisionId, type InstanceId, optionId, targetOption } from './ids';
import { CommandRejected } from './rejection';
import { nextInt } from './rng';
import type { AnswerableCommand, GameState } from './state';

/** `MoveKey`: see the command. */
export function handleMoveKey(state: GameState, cmd: MoveKey): (KeyMoved | PickedAtRandom)[] {
  if (cmd.to.kind === 'card') requireCard(state.cards, cmd.to.cardId);
  if (cmd.to.kind === 'investigator') activeInvestigator(state, cmd.to.investigatorId);
  if (isHeldKeys(cmd.key)) {
    const { only } = cmd.key;
    return keysControlledBy(state, activeInvestigator(state, cmd.key.heldBy).id)
      .filter((key) => only === undefined || only.includes(key))
      .map((key) => keyMoved(state, key, cmd.to));
  }
  if (isRandomKey(cmd.key)) {
    const candidates = cmd.key.faceDown ? setAsideFaceDownKeys(state) : setAsideKeys(state);
    if (candidates.length === 0) return [];
    const [index, rngState] = nextInt(state.meta.rngState, candidates.length);
    const key = candidates[index]!;
    return [{ type: 'PickedAtRandom', picked: { key }, rngState }, keyMoved(state, key, cmd.to)];
  }
  if (keyPlace(state, cmd.key) === undefined && cmd.to.kind !== 'setAside')
    throw new CommandRejected({ code: 'keyNotThere', key: cmd.key });
  return [keyMoved(state, cmd.key, cmd.to)];
}

function isRandomKey(key: MoveKey['key']): key is RandomKey {
  return typeof key === 'object' && 'random' in key;
}

function isHeldKeys(key: MoveKey['key']): key is HeldKeys {
  return typeof key === 'object' && 'heldBy' in key;
}

/** `TakeKeys`: see the command. */
export function handleTakeKeys(ctx: EngineContext, state: GameState, cmd: TakeKeys): KeyMoved[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const location =
    investigator.locationId === undefined ? undefined : state.cards[investigator.locationId];
  const keys = location === undefined ? [] : keysOnCard(state, location.id);
  if (location === undefined || keys.length === 0 || (location.tokens.clue ?? 0) > 0)
    throw new CommandRejected({ code: 'noKeysToTake', investigatorId: investigator.id });
  if (cardStats(ctx.cards, location.code).keysOnlyByItsAbilities)
    throw new CommandRejected({ code: 'keysOnlyByItsAbilities', locationId: location.id });
  return keys.map((key) =>
    keyMoved(state, key, { kind: 'investigator', investigatorId: investigator.id }),
  );
}

/** `GiveKeys`: see the command. */
export function handleGiveKeys(state: GameState, cmd: GiveKeys): KeyMoved[] {
  const giver = activeInvestigator(state, cmd.from);
  const taker = activeInvestigator(state, cmd.to);
  if (cmd.keys.length === 0 || giver.id === taker.id)
    throw new CommandRejected({ code: 'noKeysToGive', investigatorId: giver.id });
  if (giver.locationId === undefined || taker.locationId !== giver.locationId)
    throw new CommandRejected({ code: 'notAtSameLocation', investigatorId: taker.id });
  const held = keysControlledBy(state, giver.id);
  const missing = cmd.keys.find((key) => !held.includes(key));
  if (missing !== undefined) throw new CommandRejected({ code: 'keyNotThere', key: missing });
  return cmd.keys.map((key) =>
    keyMoved(state, key, { kind: 'investigator', investigatorId: taker.id }),
  );
}

/**
 * A card that left play with keys on it (`keysLeavingPlay`): where it was, so its keys can follow
 * the rules once it is gone, and whether it was an enemy.
 */
export interface KeysLeavingPlay {
  cardId: InstanceId;
  /** Its location as it left; none for a location itself, which has no other to leave them on. */
  locationId?: InstanceId;
  enemy: boolean;
  /**
   * It went into the scenario's out-of-play area beside the act and agenda decks (`Zone`
   * `pursuit`), where it keeps its keys: "Key tokens are not removed from The Amalgam when it enters
   * the depths unless it was defeated by an investigator, in which case that investigator takes
   * control of each of its keys" (The Pit of Despair).
   */
  keptInPursuit?: true;
  /** It left play defeated (`EnemyDefeated`). */
  defeated?: true;
}

/**
 * The card of each key on `before`'s table that is out of play in `after`, as one event moved it
 * (defeated, discarded, shuffled away, removed); none in a scenario without keys.
 */
export function keysLeavingPlay(
  ctx: EngineContext,
  before: GameState,
  after: GameState,
  event: Event,
): KeysLeavingPlay[] {
  const holders = new Set(
    keysOf(before).flatMap((key) => {
      const place = keyPlace(before, key);
      return place?.kind === 'card' ? [place.cardId] : [];
    }),
  );
  return [...holders].flatMap((cardId): KeysLeavingPlay[] => {
    const card = before.cards[cardId];
    const now = after.cards[cardId];
    if (card === undefined || !isInPlay(before, card)) return [];
    if (now !== undefined && isInPlay(after, now)) return [];
    const locationId = card.zone.kind === 'location' ? undefined : locationOfCard(before, card);
    return [
      {
        cardId,
        ...(locationId === undefined ? {} : { locationId }),
        enemy: isEnemyCardOnTable(ctx, card),
        ...(now?.zone.kind === 'pursuit' && { keptInPursuit: true }),
        ...(event.type === 'EnemyDefeated' && event.enemyId === cardId && { defeated: true }),
      },
    ];
  });
}

/**
 * Where the keys on a card that left play go. Rules Reference, "Keys": "If an investigator causes
 * an enemy with a key on it to leave play, that investigator must take control of each of the keys
 * that were on that enemy. (If it leaves play through some other means, place its keys on its
 * location.)" The app doesn't know who dealt the last damage or played the card that discarded it,
 * as the players do that at the table, so the group says who caused it, or that nobody did. The
 * rules say nothing of other cards (a story asset, a location), so their keys go to their location,
 * or back to being set aside without one.
 */
export function keysLeftPlayEvents(state: GameState, left: KeysLeavingPlay): Event[] {
  const keys = keysOnCard(state, left.cardId);
  if (keys.length === 0) return [];
  if (left.keptInPursuit) return left.defeated ? keysOfDefeatedInPursuit(state, left, keys) : [];
  const atLocation: KeyPlace =
    left.locationId === undefined ? setAsideKey : { kind: 'card', cardId: left.locationId };
  const moveKeysTo = (to: KeyPlace): AnswerableCommand[] =>
    keys.map((key) => ({ type: 'MoveKey', key, to }));
  if (!left.enemy) return keys.map((key) => keyMoved(state, key, atLocation));
  return requestDecision(state, {
    id: decisionId(`enemyKeys:${left.cardId}`),
    kind: 'chooseInvestigator',
    subject: left.cardId,
    prompt: 'decision.chooseKeyTaker',
    decider: { kind: 'group' },
    options: [
      ...activeInvestigators(state).map((investigator) => ({
        id: targetOption(investigator.id),
        label: investigator.name,
        target: investigator.id,
        commands: moveKeysTo({ kind: 'investigator', investigatorId: investigator.id }),
      })),
      {
        id: optionId('nobody'),
        label: 'decision.keysToLocation',
        ...(left.locationId === undefined ? {} : { target: left.locationId }),
        commands: moveKeysTo(atLocation),
      },
    ],
  });
}

/**
 * The keys of an enemy defeated into the scenario's out-of-play area (`KeysLeavingPlay`
 * `keptInPursuit`): the group says which investigator defeated it and takes them, or that nobody
 * did, and they stay on it there (The Pit of Despair's depths: "unless it was defeated by an
 * investigator, in which case that investigator takes control of each of its keys").
 */
function keysOfDefeatedInPursuit(
  state: GameState,
  left: KeysLeavingPlay,
  keys: readonly Key[],
): Event[] {
  return requestDecision(state, {
    id: decisionId(`enemyKeys:${left.cardId}`),
    kind: 'chooseInvestigator',
    subject: left.cardId,
    prompt: 'decision.chooseKeyTaker',
    decider: { kind: 'group' },
    options: [
      ...activeInvestigators(state).map((investigator) => ({
        id: targetOption(investigator.id),
        label: investigator.name,
        target: investigator.id,
        commands: keys.map((key): AnswerableCommand => ({
          type: 'MoveKey',
          key,
          to: { kind: 'investigator', investigatorId: investigator.id },
        })),
      })),
      { id: optionId('nobody'), label: 'decision.keysStayOnIt', commands: [] },
    ],
  });
}
