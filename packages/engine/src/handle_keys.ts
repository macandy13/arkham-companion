import type { GiveKeys, MoveKey, PlaceRandomKey, TakeKeys } from './commands';
import type { EnemyDefeated, Event, KeyMoved } from './events';
import { activeInvestigator, activeInvestigators } from './investigators';
import { keyPlace, keysControlledBy, keysOnCard, setAsideKeys, type KeyPlace } from './keys';
import { requireCard } from './lookup';
import { requestDecision } from './decisions';
import { decisionId } from './ids';
import { CommandRejected } from './rejection';
import { nextInt } from './rng';
import type { AnswerableCommand, GameState } from './state';

/** `MoveKey`: see the command. */
export function handleMoveKey(state: GameState, cmd: MoveKey): KeyMoved[] {
  if (keyPlace(state, cmd.key) === undefined && cmd.to.kind !== 'setAside')
    throw new CommandRejected({ code: 'keyNotThere', key: cmd.key });
  if (cmd.to.kind === 'card') requireCard(state.cards, cmd.to.cardId);
  if (cmd.to.kind === 'investigator') activeInvestigator(state, cmd.to.investigatorId);
  return [{ type: 'KeyMoved', key: cmd.key, to: cmd.to }];
}

/** `PlaceRandomKey`: see the command. */
export function handlePlaceRandomKey(state: GameState, cmd: PlaceRandomKey): KeyMoved[] {
  const card = requireCard(state.cards, cmd.cardId);
  const candidates = setAsideKeys(state);
  if (candidates.length === 0) return [];
  const [index, rngState] = nextInt(state.meta.rngState, candidates.length);
  const key = candidates[index]!;
  return [{ type: 'KeyMoved', key, to: { kind: 'card', cardId: card.id }, rngState }];
}

/** `TakeKeys`: see the command. */
export function handleTakeKeys(state: GameState, cmd: TakeKeys): KeyMoved[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const location =
    investigator.locationId === undefined ? undefined : state.cards[investigator.locationId];
  const keys = location === undefined ? [] : keysOnCard(state, location.id);
  if (location === undefined || keys.length === 0 || (location.tokens.clue ?? 0) > 0)
    throw new CommandRejected({ code: 'noKeysToTake', investigatorId: investigator.id });
  return keys.map((key) => ({
    type: 'KeyMoved',
    key,
    to: { kind: 'investigator', investigatorId: investigator.id },
  }));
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
  return cmd.keys.map((key) => ({
    type: 'KeyMoved',
    key,
    to: { kind: 'investigator', investigatorId: taker.id },
  }));
}

/**
 * Rules Reference, "Keys": "If an investigator causes an enemy with a key on it to leave play, that
 * investigator must take control of each of the keys that were on that enemy. (If it leaves play
 * through some other means, place its keys on its location.)" The app doesn't know who dealt the
 * last damage, as the players deal it at the table, so the group says who defeated `defeated`, or
 * that nobody did. Nothing for an enemy without keys.
 */
export function defeatedEnemyKeyEvents(state: GameState, defeated: EnemyDefeated): Event[] {
  const keys = keysOnCard(state, defeated.enemyId);
  if (keys.length === 0) return [];
  const moveKeysTo = (to: KeyPlace): AnswerableCommand[] =>
    keys.map((key) => ({ type: 'MoveKey', key, to }));
  return requestDecision(state, {
    id: decisionId(`defeatedEnemyKeys:${defeated.enemyId}`),
    kind: 'chooseInvestigator',
    subject: defeated.enemyId,
    prompt: 'decision.chooseKeyTaker',
    decider: { kind: 'group' },
    options: [
      ...activeInvestigators(state).map((investigator) => ({
        id: investigator.id,
        label: investigator.name,
        target: investigator.id,
        commands: moveKeysTo({ kind: 'investigator', investigatorId: investigator.id }),
      })),
      {
        id: 'nobody',
        label: 'decision.keysToLocation',
        target: defeated.locationId,
        commands: moveKeysTo({ kind: 'card', cardId: defeated.locationId }),
      },
    ],
  });
}
