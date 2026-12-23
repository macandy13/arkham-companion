import type { GiveKeys, MoveKey, PlaceRandomKey, TakeKeys } from './commands';
import type { KeyMoved } from './events';
import { activeInvestigator } from './investigators';
import { keyPlace, keysControlledBy, keysOnCard, setAsideKeys } from './keys';
import { requireCard } from './lookup';
import { CommandRejected } from './rejection';
import { nextInt } from './rng';
import type { GameState } from './state';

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
