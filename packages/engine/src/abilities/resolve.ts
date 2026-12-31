// handle.ts imports this module too; the cycle is safe because `stepsChangeState` is only called
// while a command resolves, long after both modules have loaded.
import { stepsChangeState } from '../handle';
import { assertNever, range, shallowEqual, sum, withoutKey } from '@arkham/util';
import { cardStats, printsAbilityOn, resolveAmount, type EngineContext } from '../cards';
import type { Command, ResolveEffect, TestSkill } from '../commands';
import type { Event } from '../events';
import { cardsInPlay } from '../doom';
import { isBlank } from '../doom';
import { decisionId, type CardCode, type InstanceId, type InvestigatorId, optionId } from '../ids';
import { abilityWithinLimit } from '../ability_uses';
import { isRestrictedFor } from '../restrictions';
import { findInvestigator, isActiveInvestigator, requireInvestigator } from '../investigators';
import { locationOfCard, matchesCard, setAsideCopyOf } from '../lookup';
import { cardHasKeyword } from '../card_keywords';
import type { KeywordName } from '../keywords';
import { type CardInstance, type GameState, type QueuedStep } from '../state';
import { encounterPilesOf, type EncounterPiles } from '../encounter_decks';
import {
  type Ability,
  type AbilityChoice,
  type AbilityEffect,
  type DifficultyChange,
  type PickedRef,
  type TimingWindow,
  type TokenX,
  type WindowEvent,
  defaultScope,
} from './types';
import type { OpenedWindow } from './window_listeners';
import { driverOf } from '../vehicles';
import {
  afterAttacking,
  afterTestEnds,
  checkDoomThreshold,
  enemyAttacks,
  placeDoomOnAgenda,
  resolveHauntedAbilities,
  retreatEnemy,
  self,
  whenDefeated,
  withSource,
  you,
} from './dsl';
import { conditionHolds, multiplied, quantities, tokenX } from './conditions';
import {
  type ResolvedRefs,
  candidatesFor,
  eachId,
  findRef,
  pickDecision,
  randomPick,
  repeatedRef,
  resolveRefs,
  windowRefs,
} from './references';

/**
 * The effects of the abilities the card `opened` names has in its window, as
 * steps that resolve one at a time (`resolveEffect`); none for a card without
 * one. Read from its card data in `state`.
 */
export function abilitySteps(
  ctx: EngineContext,
  state: GameState,
  opened: OpenedWindow,
): AbilityStep[] {
  const card = state.cards[opened.cardId];
  if (!card || isBlank(ctx, state, card)) return [];
  const stats = cardStats(ctx.cards, card.code);
  return [...(stats.abilities ?? []), ...keywordAbilities(ctx, state, card)]
    .map((ability, index) => ({ ability, index }))
    .filter(({ ability }) => hears(ctx, state, ability.window, opened))
    .filter(
      ({ ability }) =>
        ability.condition === undefined || conditionHolds(ctx, state, ability.condition, opened),
    )
    .flatMap(({ ability, index }) => {
      const steps = ability.reaction
        ? repetitionsOf(ctx, state, ability, opened).flatMap((each) =>
            reactionOffer(ctx, state, card, ability, index, each),
          )
        : forcedSteps(ctx, state, card, ability, index, opened);
      return steps.map(({ effect, opened: each }) => ({
        ...abilityStep(effect, each),
        ...(ability.reaction || ability.objective ? { afterForced: true as const } : {}),
      }));
    });
}

/**
 * Whether an ability waiting for `window` fires in `opened`: the same event, heard in the
 * ability's scope (`TimingWindow.of`, else `defaultScope`), about a card its `filter` matches.
 */
function hears(
  ctx: EngineContext,
  state: GameState,
  window: TimingWindow,
  opened: OpenedWindow,
): boolean {
  const { of, filter, ...event } = window;
  if (!shallowEqual<WindowEvent>(event as WindowEvent, opened.window)) return false;
  if ((of ?? defaultScope(window.on)) !== opened.scope) return false;
  if (filter === undefined) return true;
  const subject = opened.subjectId === undefined ? undefined : state.cards[opened.subjectId];
  return subject !== undefined && matchesCard(ctx, state, subject, filter);
}

/**
 * A forced ability's effects as its window opens, once for each repetition (`repetitionsOf`).
 * With a limit (`Ability.limit`), none once the limit is used up, and otherwise the effects
 * follow a `UseAbility` that records this firing, once however many repetitions it has: the
 * limit counts how often the ability fires, not what it does. A limited ability whose effects
 * would change nothing doesn't fire, so it uses none of its limit (RR "Triggered Abilities": a
 * forced ability with no potential to change the game state does not initiate); a dry run of
 * its steps (`stepsChangeState`) tells.
 */
function forcedSteps(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  ability: Ability,
  index: number,
  opened: OpenedWindow,
): { effect: AbilityEffect; opened: OpenedWindow }[] {
  const steps = repetitionsOf(ctx, state, ability, opened).flatMap((each) =>
    ability.effects.map((effect) => ({ effect, opened: each })),
  );
  if (ability.limit === undefined) return steps;
  const { investigatorId } = opened;
  if (!abilityWithinLimit(state, card, index, ability.limit, investigatorId)) return [];
  if (ability.limit.max === true && !isFirstCopyInPlay(ctx, state, card)) return [];
  const use: AbilityEffect = {
    type: 'UseAbility',
    cardId: { ref: 'self' },
    ...(investigatorId === undefined ? {} : { investigatorId: { ref: 'windowInvestigator' } }),
    ability: index,
  };
  // The dry run records the use first, so an ability whose effects open its own window again
  // finds its limit used there instead of dry-running itself without end.
  const dryRun = [
    abilityStep(use, opened),
    ...steps.map(({ effect, opened: each }) => abilityStep(effect, each)),
  ];
  const isChange = (event: Event): boolean => event.type !== 'AbilityUsed';
  if (steps.length === 0 || !stepsChangeState(ctx, state, dryRun, isChange)) return [];
  return [{ effect: use, opened }, ...steps];
}

/**
 * Whether `card` is the first copy of its card in play that isn't blank: of several copies whose
 * "Max" ability (`UsageLimit.max`) hears the same window, only that one fires, as their uses are
 * recorded only once the first has resolved. Every copy of a card with a Max so far (Deep Dark, at
 * the end of the round) hears the windows the others do.
 */
function isFirstCopyInPlay(ctx: EngineContext, state: GameState, card: CardInstance): boolean {
  const first = cardsInPlay(state).find(
    (other) => other.code === card.code && !isBlank(ctx, state, other),
  );
  return first?.id === card.id;
}

/** The queued step that resolves `effect` of an ability in `opened`. */
function abilityStep(effect: AbilityEffect, opened: OpenedWindow): AbilityStep {
  return { kind: 'ability', effect, opened, origin: effectOrigin(effect) };
}

/** Whether no command type stands for `effect`: `resolveEffect` expands it into others as its turn comes. */
function isExpandedOnly(
  effect: AbilityEffect,
): effect is Extract<AbilityEffect, { type: 'Repeat' | 'AmountPer' | 'OnChosen' }> {
  return effect.type === 'Repeat' || effect.type === 'AmountPer' || effect.type === 'OnChosen';
}

/**
 * The command a rejection of `effect`'s step names (`QueuedStep.origin`): the effect's own, or
 * `ResolveEffect` for one no command type stands for (`isExpandedOnly`).
 */
export function effectOrigin(effect: AbilityEffect): Command['type'] {
  return isExpandedOnly(effect) ? 'ResolveEffect' : effect.type;
}

/**
 * A reaction's question as its window opens (`Ability.reaction`): the investigator the window
 * names uses it, which records the use (`UseAbility`) and resolves its effects, or passes. None
 * when the window names no active investigator, one away from the card's location, one a card
 * forbids to trigger the reaction (`isRestrictedFor`, Hand of the Brotherhood), or one whose limit
 * for it is used up.
 */
function reactionOffer(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  ability: Ability,
  index: number,
  opened: OpenedWindow,
): { effect: AbilityEffect; opened: OpenedWindow }[] {
  const { investigatorId } = opened;
  if (investigatorId === undefined || !isActiveInvestigator(state, investigatorId)) return [];
  // Rules Reference, "Triggered Abilities": a scenario card's ability is theirs only at its location.
  const at = locationOfCard(state, card);
  if (at !== undefined && requireInvestigator(state, investigatorId).locationId !== at) return [];
  if (isRestrictedFor(ctx, state, investigatorId, 'trigger', 'reactions', card)) return [];
  if (!abilityWithinLimit(state, card, index, ability.limit, investigatorId)) return [];
  const use: AbilityEffect = {
    type: 'UseAbility',
    cardId: { ref: 'self' },
    investigatorId: { ref: 'windowInvestigator' },
    ability: index,
  };
  const question: AbilityEffect = {
    type: 'RequestDecision',
    decision: {
      id: decisionId(`${REACTION_ID_PREFIX}${card.id}:${index}`),
      kind: 'chooseOption',
      prompt: 'decision.reaction',
      subject: { ref: 'self' },
      decider: { kind: 'investigator', investigatorId: { ref: 'windowInvestigator' } },
      options: [
        { id: optionId('use'), label: 'decision.useReaction', commands: [use, ...ability.effects] },
        { id: optionId('pass'), label: 'decision.passReaction', commands: [] },
      ],
    },
  };
  return [{ effect: question, opened }];
}

/** What the id of every reaction's question (`reactionOffer`) starts with. */
const REACTION_ID_PREFIX = 'reaction:';

/**
 * Whether `step` is a reaction's question whose limit was used up while it waited: one defeat asks
 * each investigator there in turn (`defeatedOrEvaded`), and the first to use a group's reaction
 * leaves nothing to ask the others.
 */
export function isUsedUpReaction(
  ctx: EngineContext,
  state: GameState,
  { effect, opened }: Pick<AbilityStep, 'effect' | 'opened'>,
): boolean {
  if (effect.type !== 'RequestDecision') return false;
  const use = effect.decision.options.flatMap(({ commands }) => commands)[0];
  if (use?.type !== 'UseAbility') return false;
  const card = state.cards[opened.cardId];
  if (card === undefined) return false;
  const ability = cardStats(ctx.cards, card.code).abilities?.[use.ability];
  if (ability?.reaction !== true) return false;
  return !abilityWithinLimit(state, card, use.ability, ability.limit, opened.investigatorId);
}

/**
 * The windows `ability` resolves in: `opened` itself, or with `forEach` one copy for each
 * investigator or card it names, naming that investigator or binding that card as `thatCard`.
 */
function repetitionsOf(
  ctx: EngineContext,
  state: GameState,
  ability: Ability,
  opened: OpenedWindow,
): OpenedWindow[] {
  const each = ability.forEach;
  if (each === undefined) return [opened];
  const ids = eachId(ctx, state, each, windowRefs(ctx, state, opened));
  // `eachId` returns investigator ids for an investigator reference and card ids otherwise.
  return ids.map((id): OpenedWindow => {
    switch (each.ref) {
      case 'eachInvestigator':
        return { ...opened, investigatorId: id as InvestigatorId };
      case 'eachEnemy':
      case 'eachInZone':
      case 'eachInPlay':
        return { ...opened, thatCardId: id as InstanceId };
      default:
        return assertNever(each);
    }
  });
}

/**
 * The forced abilities a keyword gives a card on top of its printed ones (Rules Reference):
 * a retaliate enemy attacks whoever failed to fight it, an alert one whoever failed to evade it
 * (only when ready, `EnemyAttacks.kind`), and an elusive enemy retreats after it attacks or is
 * attacked, hit or miss. Retaliate comes before elusive, so the enemy retreats after its retaliate
 * attack (`attacked`); its own retreat then finds it exhausted and does nothing, unless the players
 * cancelled the attack. A doomed enemy places 1 doom on the current agenda when it is defeated,
 * which can advance the agenda (Core Set (2026) Bystander). An investigator who fails to
 * investigate a location printing a haunted ability resolves each of its haunted abilities once
 * the test's results are applied (RR "Haunted"); the location is the test's subject, so a failed
 * test of another kind there resolves none.
 */
function keywordAbilities(ctx: EngineContext, state: GameState, card: CardInstance): Ability[] {
  const has = (name: KeywordName) => cardHasKeyword(ctx, state, card, name);
  const retreat = retreatEnemy(self());
  return [
    ...(has('retaliate')
      ? [afterTestEnds('fight', 'fail', enemyAttacks(self(), you(), 'retaliate'))]
      : []),
    ...(has('alert') ? [afterTestEnds('evade', 'fail', enemyAttacks(self(), you(), 'alert'))] : []),
    ...(has('elusive')
      ? [
          afterAttacking(retreat),
          afterTestEnds('fight', 'pass', retreat),
          afterTestEnds('fight', 'fail', retreat),
        ]
      : []),
    ...(has('doomed') ? [whenDefeated(placeDoomOnAgenda(1), checkDoomThreshold())] : []),
    ...(printsAbilityOn(cardStats(ctx.cards, card.code), 'haunted')
      ? [afterTestEnds('investigate', 'fail', resolveHauntedAbilities(self()))]
      : []),
  ];
}

/** An effect waiting to resolve: the queue step `abilitySteps` produces. */
export type AbilityStep = Extract<QueuedStep, { kind: 'ability' }>;

/**
 * The commands `effect` stands for in `state`, with its references resolved
 * for `opened`. Usually one; one per investigator or enemy for an effect on
 * each of them (`eachInvestigator`, `eachEnemy`). None when a reference names nobody, such as
 * `windowInvestigator` in a window that names no investigator (a location
 * revealed by a card effect), or one who has left the scenario meanwhile
 * (defeated by an earlier effect of the same revelation), whose threat area
 * and tests are gone with them; and none when a card it names by code is not
 * there exactly once (`missingCopies`).
 */
export function resolveEffect(
  ctx: EngineContext,
  state: GameState,
  effect: AbilityEffect,
  opened: OpenedWindow,
): Command[] {
  if (effect.type === 'TakeDividedWounds' && typeof effect.total !== 'number')
    return resolveEffect(
      ctx,
      state,
      { ...effect, total: tokenX(ctx, state, effect.total, opened) },
      opened,
    );
  if (effect.type === 'AmountPer') {
    const times = tokenX(ctx, state, effect.per, opened) + (effect.plus ?? 0);
    if (times === 0) return [];
    return effect.effects.flatMap((each) =>
      resolveEffect(ctx, state, multiplied(each, times), opened),
    );
  }
  if (effect.type === 'Repeat')
    return repeatsOf(ctx, state, effect.repeatCount, opened).flatMap((each) =>
      effect.commands.flatMap((inner) => resolveEffect(ctx, state, inner, each)),
    );
  if (effect.type === 'OnChosen') return onChosen(ctx, state, effect, opened);
  if (effect.type === 'Advance' && effect.by !== undefined)
    return advanceBy(ctx, state, effect, opened);
  const offered = withOfferedOptions(ctx, state, effect, opened);
  if (Array.isArray(offered))
    return offered.flatMap((inner) =>
      waitsItsTurn(inner) ? deferred([inner], opened) : resolveEffect(ctx, state, inner, opened),
    );
  const refs = windowRefs(ctx, state, opened);
  const ready = withDeferredOutcomes(
    withDifficultyChanges(ctx, state, onDrawersDeck(ctx, state, offered, refs), opened),
    opened,
  );
  const each = repeatedRef(ready);
  const ids = each === undefined ? [undefined] : eachId(ctx, state, each, refs);
  const commandsFor = (picked?: InstanceId | InvestigatorId): Command[] =>
    ids.flatMap((id, repetition) => {
      const setAsideCopy = (code: CardCode) => setAsideCopyOf(state, code, repetition);
      const resolved = resolveRefs(ready, { ...refs, each: id, picked, setAsideCopy });
      // The walk keeps every field but the references, which become the IDs the command type
      // expects, so the result is a command. A difficulty the decider enters (`AskedCount`) sits
      // only in a choice's option, which holds `AnswerableCommand`s: the answer fills it in.
      return resolved === undefined
        ? []
        : [
            withSource(resolved as Command, {
              cardId: opened.cardId,
              window: opened.window.on,
            }),
          ];
    });
  const picked = pickedRef(ready);
  if (picked === undefined) return commandsFor();
  const you = chooserOf(ctx, state, picked, opened, refs.windowInvestigator);
  // The lead picks for a window that names nobody, such as an act's reverse side.
  if (picked.chooser === 'you' && you === undefined) return [];
  const candidates = candidatesFor(ctx, state, picked, opened.cardId, refs);
  const count = pickCount(ctx, state, picked, opened);
  const [first, ...others] = candidates;
  if (first === undefined || count === 0) return [];
  if (others.length === 0) return commandsFor(first);
  if (picked.chooser === 'random') return [randomPick(picked, count, candidates, commandsFor)];
  return [pickDecision(ctx, state, opened.cardId, offered, picked, you, candidates, commandsFor)];
}

/**
 * Who chooses among `picked`'s candidates, if not the lead: the window's investigator (`you`), or
 * the driver of the vehicle the effect is for (`driver`: the repetition's card, else the card with
 * the ability); nobody for the lead or a random pick, and for a vehicle without a driver.
 */
function chooserOf(
  ctx: EngineContext,
  state: GameState,
  picked: PickedRef,
  opened: OpenedWindow,
  you: InvestigatorId | undefined,
): InvestigatorId | undefined {
  if (picked.chooser !== 'driver') return you;
  return driverOf(ctx, state, opened.thatCardId ?? opened.cardId);
}

/**
 * An `Advance` that names whose doing it is: the window's investigator, even one who has left the
 * scenario meanwhile (defeated by the location they explored). The act still advances then, and its
 * reverse side finds nobody to resolve it, where dropping the name would ask the others.
 */
function advanceBy(
  ctx: EngineContext,
  state: GameState,
  effect: Extract<AbilityEffect, { type: 'Advance' }>,
  opened: OpenedWindow,
): Command[] {
  const { investigatorId: by } = opened;
  return resolveEffect(ctx, state, withoutKey(effect, 'by'), opened).map((command) =>
    command.type === 'Advance' && by !== undefined ? { ...command, by } : command,
  );
}

/**
 * The commands of an `OnChosen` effect, deferred (`ResolveEffect`) and queued in order so a later
 * command sees what an earlier one did: with one candidate, its commands for it at once; with
 * several, one choice whose options hold the commands for their card, resolved after the answer.
 */
function onChosen(
  ctx: EngineContext,
  state: GameState,
  effect: Extract<AbilityEffect, { type: 'OnChosen' }>,
  opened: OpenedWindow,
): Command[] {
  const refs = windowRefs(ctx, state, opened);
  const you = chooserOf(ctx, state, effect.pick, opened, refs.windowInvestigator);
  if (effect.pick.chooser === 'you' && you === undefined) return [];
  const candidates = candidatesFor(ctx, state, effect.pick, opened.cardId, refs);
  const count = pickCount(ctx, state, effect.pick, opened);
  const [first, ...others] = candidates;
  if (first === undefined || count === 0) return [];
  // Candidates are investigator ids for an investigator reference and card ids otherwise.
  const forPicked = (id: InstanceId | InvestigatorId): OpenedWindow =>
    effect.pick.among.ref === 'eachInvestigator'
      ? { ...opened, investigatorId: id as InvestigatorId }
      : { ...opened, thatCardId: id as InstanceId };
  // Deferred even without a choice, so each effect reads the state the one before it left:
  // Shadowed's test reads the fight of the Cultist it just placed doom on.
  if (others.length === 0) return deferred(effect.commands, forPicked(first));
  const commandsFor = (id: InstanceId | InvestigatorId): Command[] =>
    deferred(effect.commands, forPicked(id));
  if (effect.pick.chooser === 'random')
    return [randomPick(effect.pick, count, candidates, commandsFor)];
  // The question names what happens to the chosen card by the first effect, as the card's text
  // does ("Place 1 doom on that location"); the rest follows from it.
  const asked = effect.commands[0] ?? effect;
  const decision = pickDecision(
    ctx,
    state,
    opened.cardId,
    asked,
    effect.pick,
    you,
    candidates,
    commandsFor,
  );
  // An investigator is named for a part ("choose one investigator to be the lookout"), not as the
  // target of the effects, so one they would do nothing to can be named as well.
  return [
    effect.pick.among.ref === 'eachInvestigator' ? { ...decision, offersAll: true } : decision,
  ];
}

/**
 * `effect` with "the encounter deck" and its discard read as the deck of the window's investigator
 * (`encounterPilesOf`): The Wages of Sin has an investigator at a Spectral location use the
 * spectral deck "for all purposes … searching, looking at, revealing, or otherwise interacting
 * with the encounter deck (or encounter discard pile)". So the plain encounter zones in its card
 * references and moves, and the shuffles and discards that name no deck, become that deck's.
 * A `DrawCard` by anyone else (the lead, each investigator) is left alone: its handler reads its
 * own drawer's deck. Unchanged
 * when the window names nobody or their deck is the standard one, as in every other scenario.
 */
function onDrawersDeck(
  ctx: EngineContext,
  state: GameState,
  effect: AbilityEffect,
  refs: ResolvedRefs,
): AbilityEffect {
  const investigator =
    refs.windowInvestigator === undefined
      ? undefined
      : findInvestigator(state, refs.windowInvestigator);
  if (investigator === undefined) return effect;
  const piles: EncounterPiles = encounterPilesOf(ctx, state, investigator);
  const name = piles.deck.deck;
  if (name === undefined) return effect;
  const onDeck = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(onDeck);
    if (typeof value !== 'object' || value === null) return value;
    if ('kind' in value && value.kind === 'encounterDeck' && !('deck' in value)) return piles.deck;
    if ('kind' in value && value.kind === 'encounterDiscard' && !('deck' in value))
      return piles.discard;
    if ('type' in value) {
      if (value.type === 'DrawCard' && !drawnByWindowInvestigator(value)) return value;
      if (NAMING_A_DECK.has(value.type as string) && !('deck' in value))
        return { ...value, deck: name };
    }
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, onDeck(inner)]));
  };
  // The walk keeps every field and swaps only zones and deck names, so it is still an effect.
  return onDeck(effect) as AbilityEffect;
}

/** Whether a `DrawCard` is drawn by the window's investigator, whose deck `onDrawersDeck` reads. */
function drawnByWindowInvestigator(command: object): boolean {
  const drawer = (command as { investigatorId?: unknown }).investigatorId;
  return (
    typeof drawer === 'object' &&
    drawer !== null &&
    'ref' in drawer &&
    drawer.ref === 'windowInvestigator'
  );
}

/** The commands that run on the standard encounter deck unless they name a second deck (`deck`). */
const NAMING_A_DECK: ReadonlySet<string> = new Set([
  'ShuffleEncounterDeck',
  'ShuffleEncounterDiscard',
  'DiscardEncounterCardsUntil',
]);

/**
 * The windows a `Repeat` resolves its commands in, one per repetition: for a count of cards, each
 * card as `thatCard` ("spawn each discarded enemy at the Ritual Site"), else `opened` as often as
 * `repeatCount` says.
 */
function repeatsOf(
  ctx: EngineContext,
  state: GameState,
  repeatCount: TokenX,
  opened: OpenedWindow,
): OpenedWindow[] {
  if (repeatCount.kind !== 'count' || repeatCount.of.ref === 'eachInvestigator')
    return range(tokenX(ctx, state, repeatCount, opened)).map(() => opened);
  return eachId(ctx, state, repeatCount.of, windowRefs(ctx, state, opened)).map((id) => ({
    ...opened,
    thatCardId: id as InstanceId,
  }));
}

/**
 * A choice with only the options whose `when` holds as `opened` resolves, before its references
 * become IDs (they would turn the condition's `you()` into an ID too); the effects of the one
 * option left, as there is nothing to ask, resolved as an answer's are; none when no option is
 * left. Any other effect as it is.
 */
function withOfferedOptions(
  ctx: EngineContext,
  state: GameState,
  effect: AbilityEffect,
  opened: OpenedWindow,
): AbilityEffect | AbilityEffect[] {
  if (effect.type !== 'RequestDecision') return effect;
  // Read as card data writes it: `Templated` would map the references inside the conditions too.
  const choice = effect as unknown as AbilityChoice;
  if (choice.decision.options.every((option) => option.when === undefined)) return effect;
  const options = choice.decision.options
    .filter(({ when }) => when === undefined || conditionHolds(ctx, state, when, opened))
    .map((option) => withoutKey(option, 'when'));
  const [only, ...others] = options;
  if (only === undefined) return [];
  if (others.length === 0 && only.amounts === undefined && !only.splitsClues)
    return only.commands as unknown as AbilityEffect[];
  return { ...choice, decision: { ...choice.decision, options } } as unknown as AbilityEffect;
}

/**
 * `effect` with the `difficultyChanges` of each test in it read from the table as `opened`
 * resolves and folded into its difficulty, which never drops below 0. Done before anything
 * else, so a reference in a change (`eachEnemy` in "if there is an enemy at your location")
 * isn't taken for one the effect repeats over. A test's outcomes are left alone: they resolve
 * later (`withDeferredOutcomes`), and a test among them reads the table then.
 *
 * The rules fix a variable difficulty only at ST.6, but the engine has no ST.6: it asks for the
 * test once and the players answer pass or fail. So the difficulty is read as the test is asked,
 * and a change in the commit window (a player card, played by hand) is the players' to count in
 * their answer, as everything else they commit is.
 */
function withDifficultyChanges(
  ctx: EngineContext,
  state: GameState,
  effect: AbilityEffect,
  opened: OpenedWindow,
): AbilityEffect {
  const change = (entry: DifficultyChange): number =>
    'per' in entry
      ? entry.by * sum(quantities(ctx, state, entry.per, opened))
      : conditionHolds(ctx, state, entry.when, opened)
        ? entry.by
        : 0;
  const fold = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(fold);
    if (typeof value !== 'object' || value === null) return value;
    if ('type' in value && value.type === 'TestSkill') {
      // Read as the command type: `Templated` would map the card codes inside the changes too.
      const { difficultyChanges = [], ...test } = value as unknown as TestSkill;
      // A difficulty the decider enters (`AskedCount`) takes no changes (`skillTestOfEither`).
      if (difficultyChanges.length === 0) return test;
      const added = sum(difficultyChanges.map(change));
      return {
        ...test,
        test: { ...test.test, difficulty: Math.max(0, test.test.difficulty + added) },
      };
    }
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, fold(inner)]));
  };
  // The walk keeps every field but the changes, so the result is still an `AbilityEffect`.
  return fold(effect) as AbilityEffect;
}

/** `effects`, each to resolve later against the state then, in its own `ResolveEffect`. */
function deferred(effects: readonly AbilityEffect[], opened: OpenedWindow): ResolveEffect[] {
  return effects.map((outcome) => ({
    type: 'ResolveEffect',
    effect: outcome,
    opened,
    ...(pickedRef(outcome) === undefined ? {} : { picks: true }),
  }));
}

/**
 * A test's outcome entries, each deferred (`ResolveEffect`) except a margin entry
 * (`ForEachPoint`, `ByMargin`), which stays itself for the answer's margin to expand
 * (`applyMargin`) with what it holds deferred. A test's outcomes and a revealed chaos token's
 * effects (`tokenEffectCommands`) resolve this way.
 */
export function deferredOutcomes(
  effects: readonly AbilityEffect[],
  opened: OpenedWindow,
): Command[] {
  return effects.map((outcome): Command => {
    if (outcome.type === 'ForEachPoint')
      return { ...outcome, commands: deferredOutcomes(outcome.commands, opened) };
    if (outcome.type === 'ByMargin') {
      const tiers = outcome.tiers.map((tier) => ({
        ...tier,
        commands: deferredOutcomes(tier.commands, opened),
      }));
      return { ...outcome, tiers };
    }
    return deferred([outcome], opened)[0]!;
  });
}

/**
 * `effect` with a test's outcomes as `ResolveEffect` commands, so each
 * outcome effect resolves after the answer against the state then, in turn:
 * a drawer the fail's damage defeated names nobody for the rest. The walks
 * over references (`findRef`, `resolveRefs`) leave them as they are. A
 * choice's option effect on each of several (`eachInvestigator`, "each
 * investigator discards 1 card at random") is deferred the same way, so it
 * repeats itself after the answer instead of repeating the whole choice.
 */
function withDeferredOutcomes(effect: AbilityEffect, opened: OpenedWindow): unknown {
  if (effect.type === 'RequestDecision') {
    const options = effect.decision.options.map((option) => ({
      ...option,
      commands: option.commands.map((inner) => {
        // A test the option asks for ("test [willpower] or [intellect]") defers its own outcomes.
        if (inner.type === 'TestSkill') return withDeferredOutcomes(inner, opened);
        return waitsItsTurn(inner) ? deferred([inner], opened)[0] : inner;
      }),
    }));
    return { ...effect, decision: { ...effect.decision, options } };
  }
  // "Then, …" after drawing several cards resolves only after all of them, against the state then.
  if (effect.type === 'DrawEncounterCards' && effect.then !== undefined)
    return { ...effect, then: deferred(effect.then, opened) };
  if (effect.type === 'Investigate' && effect.instead !== undefined)
    return { ...effect, instead: deferredOutcomes(effect.instead, opened) };
  if (effect.type !== 'TestSkill') return effect;
  return {
    ...effect,
    onPass: deferredOutcomes(effect.onPass, opened),
    onFail: deferredOutcomes(effect.onFail, opened),
  };
}

/**
 * Whether an effect of a choice's option reads its cards or investigators only when its turn comes:
 * one on each of several or on a picked one, which the option's earlier effects may have changed
 * (The Depths of Yoth's act 1b draws the next start from the locations it just set aside). The
 * others name their card as the choice is raised, so that a card the option turns over is still
 * found by its front's code (the Angry Mob on Finding Agent Harper's back). So does one no command
 * type stands for, such as an amount for each point of a quantity (`amountForEach`).
 */
function waitsItsTurn(effect: AbilityEffect): boolean {
  return (
    isExpandedOnly(effect) || repeatedRef(effect) !== undefined || pickedRef(effect) !== undefined
  );
}

/**
 * How many candidates `picked` takes (`Selector.count`): one when it names none, a `Quantity`
 * counted in `opened` now.
 */
function pickCount(
  ctx: EngineContext,
  state: GameState,
  picked: PickedRef,
  opened: OpenedWindow,
): number {
  const { count } = picked;
  if (count === undefined) return 1;
  if (typeof count === 'object' && 'kind' in count)
    return tokenX(ctx, state, { kind: 'sum', of: count }, opened);
  return resolveAmount(count, state.meta.playerCount);
}

/** The first reference in `effect` with candidates (`Selector`), if it holds one. */
function pickedRef(effect: unknown): PickedRef | undefined {
  return findRef(effect, (ref) => (ref.ref === 'pick' ? ref : undefined));
}

/**
 * `effect` with the `count` of its random selector multiplied by `times`, undefined when it has no
 * random selector with a fixed count. "For each point you fail by, place 1 breach on a random
 * location" is one pick of that many different locations, never that many picks of one, which
 * could land on the same location twice (`ForEachPoint`).
 */
export function withRandomCountTimes(
  effect: AbilityEffect,
  times: number,
): AbilityEffect | undefined {
  const picked = pickedRef(effect);
  if (picked?.chooser !== 'random' || typeof picked.count !== 'number') return undefined;
  const scaled: PickedRef = { ...picked, count: picked.count * times };
  return replaced(effect, picked, scaled) as AbilityEffect;
}

/** `value` with `from`, found by identity, replaced by `to`; other objects copied as they are. */
function replaced(value: unknown, from: object, to: object): unknown {
  if (value === from) return to;
  if (Array.isArray(value)) return value.map((item) => replaced(item, from, to));
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, field]) => [key, replaced(field, from, to)]),
  );
}
