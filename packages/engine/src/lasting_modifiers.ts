import { withoutKey } from '@arkham/util';
import type { EngineContext } from './cards';
import type { AskedByCard, Modify } from './commands';
import { isInPlay } from './doom';
import type { ModifierAdded } from './events';
import type { InstanceId, InvestigatorId } from './ids';
import { isActiveInvestigator } from './investigators';
import type { CardValue, PointsValue } from './modifiers';
import { CommandRejected } from './rejection';
import type { CardChange, GameMeta, GameState, SkillName } from './state';

/**
 * How long an effect's modifier lasts: "for this test" until the skill test ends (ST.8), "until
 * the end of the turn" or "until the end of the round" until that timing point (RR "Lasting
 * Effects"), "for the remainder of the scenario" until the game ends.
 */
export type ModifierDuration = 'test' | 'turn' | 'round' | 'game';

/**
 * What a lasting modifier changes: a value of one card in play ("it gets -2 fight") or a skill of
 * one investigator ("you get +2 [willpower] for this test"). The same values a card's constant
 * `Modifier` changes, about one card or investigator instead of a scope, and a card's victory and
 * vengeance points (`PointsValue`).
 */
export type ModifiedTarget =
  | { cardId: InstanceId; value: CardValue | PointsValue }
  | { investigatorId: InvestigatorId; value: SkillName };

/** A value changed by `by`, negative for "-2", until `until` ends. */
export type LastingChange = ModifiedTarget & { by: number; until: ModifierDuration };

/**
 * A card's value set to a number until the game ends: "Set Valusia's shroud to 0 for the remainder
 * of the game". The value is that number whatever else changes it (`modifiedValue`), so it is no
 * `by` worked out from the printed value.
 */
export interface LastingSetValue {
  cardId: InstanceId;
  value: CardValue;
  setTo: number;
  until: 'game';
}

/**
 * A modifier an effect gives for a while (`Modify`), kept in `GameMeta.lastingModifiers` until
 * `until` ends, or a card it changes leaves play. `sourceId` is the card whose effect it is, which
 * the skill test trace names, as it names a card's constant modifier.
 */
export type LastingModifier = (LastingChange | LastingSetValue) & { sourceId: InstanceId };

/**
 * `Modify`: the lasting modifier, from the card that asked for it (`AskedByCard.source`). Nothing
 * for a card out of play, an investigator out of the game, a change of 0, or one until the end of
 * the turn outside every turn, as a card effect does what it can. Rejected without a source (`modifierWithoutCard`): the players enter their own
 * boosts as corrections (`skillBoost`), and a modifier names the card behind it.
 */
export function handleModify(
  _ctx: EngineContext,
  state: GameState,
  cmd: Modify & AskedByCard,
): ModifierAdded[] {
  if (cmd.source === undefined) throw new CommandRejected({ code: 'modifierWithoutCard' });
  if ('setTo' in cmd) return setValue(state, cmd, cmd.source.cardId);
  // RR "Lasting Effects": an effect until the end of a period can only be initiated during it.
  if (cmd.by === 0 || (cmd.until === 'turn' && state.meta.turn === undefined)) return [];
  const { by, until } = cmd;
  const sourceId = cmd.source.cardId;
  if ('cardId' in cmd) {
    const card = state.cards[cmd.cardId];
    if (card === undefined || !isInPlay(state, card)) return [];
    return [modifierAdded({ cardId: cmd.cardId, value: cmd.value, by, until, sourceId })];
  }
  if (!isActiveInvestigator(state, cmd.investigatorId)) return [];
  return [
    modifierAdded({ investigatorId: cmd.investigatorId, value: cmd.value, by, until, sourceId }),
  ];
}

/** The set value `cmd` gives a card in play, by the effect of `sourceId`; nothing for one out of play. */
function setValue(
  state: GameState,
  { cardId, value, setTo, until }: LastingSetValue,
  sourceId: InstanceId,
): ModifierAdded[] {
  const card = state.cards[cardId];
  if (card === undefined || !isInPlay(state, card)) return [];
  return [modifierAdded({ cardId, value, setTo, until, sourceId })];
}

function modifierAdded(modifier: LastingModifier): ModifierAdded {
  return { type: 'ModifierAdded', modifier };
}

/**
 * What the lasting modifiers change `value` of `card` or `investigator` by, each with its card,
 * oldest first: `modifiedValue` and `skillChanges` add them after the constant modifiers.
 */
export function lastingChanges(state: GameState, target: ModifiedTarget): CardChange[] {
  return (state.meta.lastingModifiers ?? []).flatMap((modifier) =>
    'by' in modifier && sameTarget(modifier, target)
      ? [{ cardId: modifier.sourceId, by: modifier.by }]
      : [],
  );
}

/** What an effect set `value` of `card` to, the latest one if several did (`LastingSetValue`). */
export function setValueOf(
  state: GameState,
  cardId: InstanceId,
  value: CardValue,
): (LastingSetValue & { sourceId: InstanceId }) | undefined {
  return (state.meta.lastingModifiers ?? [])
    .filter((modifier) => 'setTo' in modifier)
    .filter((modifier) => modifier.cardId === cardId && modifier.value === value)
    .at(-1);
}

function sameTarget(modifier: LastingModifier, target: ModifiedTarget): boolean {
  if (modifier.value !== target.value) return false;
  return 'cardId' in target
    ? 'cardId' in modifier && modifier.cardId === target.cardId
    : 'investigatorId' in modifier && modifier.investigatorId === target.investigatorId;
}

/**
 * `meta` without the lasting modifiers that end at `point`: a round's end also ends what lasts a
 * turn or a test, should one be left, as `withoutRemindersEndingAt` does for reminders.
 */
export function withoutModifiersEndingAt(
  meta: GameMeta,
  point: Exclude<ModifierDuration, 'game'>,
): GameMeta {
  const ending: readonly LastingModifier['until'][] =
    point === 'round' ? ['test', 'turn', 'round'] : point === 'turn' ? ['test', 'turn'] : ['test'];
  return withLastingModifiers(
    meta,
    (meta.lastingModifiers ?? []).filter(({ until }) => !ending.includes(until)),
  );
}

/**
 * `meta` without the lasting modifiers on a card that left play or an investigator who left the
 * game: an effect on them ends as they leave (RR "Leaves Play"), so it doesn't follow a card back.
 * Those an effect of theirs gave others stay (RR "Lasting Effects").
 */
export function withoutModifiersOn(
  meta: GameMeta,
  on: { cardId: InstanceId } | { investigatorId: InvestigatorId },
): GameMeta {
  return withLastingModifiers(
    meta,
    (meta.lastingModifiers ?? []).filter((modifier) =>
      'cardId' in on
        ? !('cardId' in modifier) || modifier.cardId !== on.cardId
        : !('investigatorId' in modifier) || modifier.investigatorId !== on.investigatorId,
    ),
  );
}

/** `meta` with `kept` as its lasting modifiers, or without the key once none is left. */
function withLastingModifiers(meta: GameMeta, kept: LastingModifier[]): GameMeta {
  if (kept.length === (meta.lastingModifiers ?? []).length) return meta;
  return kept.length > 0
    ? { ...meta, lastingModifiers: kept }
    : withoutKey(meta, 'lastingModifiers');
}
