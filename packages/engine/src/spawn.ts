import { candidatesOf } from './abilities/references';
import { locationsInPlay, locationsNamed, requireLocationInPlay } from './board';
import { cardStats, type CardStats, type EngineContext } from './cards';
import type { SpawnEnemy } from './commands';
import { chooseInvestigator, chooseLocation, engageEvents, isEmptyLocation } from './engagement';
import type { Event } from './events';
import { exhaustChange } from './exhaustion';
import { handlePutLocationIntoPlay } from './handle_board';
import { enemyOf, isEnemyOnTable } from './enemies';
import { activeInvestigator, activeInvestigators, findInvestigator } from './investigators';
import { type InstanceId, type InvestigatorId, type MapId, optionId } from './ids';
import { cardsNamed, cardsOfType, locationOfCard, matchesStats, requireCard } from './lookup';
import { cardMoved } from './placement';
import { discardPileOf } from './player_cards';
import { preferredByPrey, preyPrompt } from './prey';
import { replay } from './reducer';
import { CommandRejected } from './rejection';
import { isClosedToSpawn } from './restrictions';
import { nextInt } from './rng';
import type { SpawnAlternative, SpawnInstruction } from './spawn_instruction';
import type { CardInstance, DecisionOption, GameState, Investigator } from './state';
import { pursuit, type Zone } from './zone';

/**
 * The zone an enemy enters when it spawns at the location `locationId`.
 * Every place that spawns an enemy (setup's `spawn` step, `SpawnEnemy` and
 * encounter draws) goes through this module, so the spawn rule lives in one
 * place. Setup only needs the zone (engagement follows once the scenario has
 * started, see `readyEnemyEngagements`); during play `spawnEvents` adds the
 * spawn instruction, the discard and the engagement.
 */
export function spawnZone(locationId: InstanceId): Zone {
  return { kind: 'atLocation', locationId };
}

/**
 * How an enemy is spawned: the explicit location, the investigator it spawns engaged with, the
 * investigator who drew it, and whether it enters play exhausted.
 */
export interface SpawnTarget {
  at?: InstanceId;
  engagedWith?: InvestigatorId;
  investigatorId?: InvestigatorId;
  exhausted?: true;
}

/** `SpawnEnemy`: see `spawnEvents`. */
export function handleSpawnEnemy(ctx: EngineContext, state: GameState, cmd: SpawnEnemy): Event[] {
  return spawnEvents(ctx, state, cmd.enemyId, cmd);
}

/**
 * Puts the enemy into play at its spawn location and lets it engage. Shared by
 * `SpawnEnemy` and `DrawCard`, so a drawn enemy follows exactly the same
 * rules as one spawned by a card effect. See `spawnPlan` for where it appears.
 *
 * Rules Reference, "Spawn": with several qualifying locations the investigator
 * who drew it chooses (the lead for an enemy no one drew), with none the enemy is discarded. A
 * choice (several matches, or spawn text the engine cannot read) raises a `chooseLocation`
 * decision (id `spawn:<enemy>`) and leaves the enemy where it is; each option runs
 * `SpawnEnemy` with the chosen `at`, which then engages as usual.
 * A drawn enemy without a spawn instruction engages the drawer, whatever its
 * prey ("Spawn" in the Rules Reference), unless its prey says "only" and leaves
 * the drawer out; prey only picks among investigators for an enemy that spawns elsewhere.
 */
export function spawnEvents(
  ctx: EngineContext,
  state: GameState,
  enemyId: InstanceId,
  target: SpawnTarget,
): Event[] {
  const { enemy, stats } = enemyOf(ctx, state, enemyId);
  if (isEnemyOnTable(enemy))
    throw new CommandRejected({ code: 'enemyAlreadyInPlay', cardId: enemyId });
  const plan = spawnPlan(ctx, state, enemy, stats, target);
  // The answer to a spawn choice still spawns it for the drawer, whose ability may name them.
  const spawner =
    target.investigatorId === undefined ? {} : { investigatorId: target.investigatorId };
  const exhausted = target.exhausted ? { exhausted: true as const } : {};
  if (plan.kind === 'chooseInvestigator')
    return chooseInvestigator(
      state,
      enemyId,
      `spawn:${enemyId}`,
      preyPrompt(ctx, state, enemy, 'decision.chooseEngagement'),
      plan.candidates,
      (chosen) => ({
        type: 'SpawnEnemy',
        enemyId,
        engagedWith: chosen.id,
        ...spawner,
        ...exhausted,
      }),
    );
  if (plan.kind === 'choose')
    return chooseLocation(
      ctx,
      state,
      enemyId,
      `spawn:${enemyId}`,
      'decision.chooseSpawnLocation',
      plan.candidates,
      (chosen) => ({ type: 'SpawnEnemy', enemyId, at: chosen, ...spawner, ...exhausted }),
      // Rules Reference, "Spawn": the investigator encountering the card chooses, not the lead.
      target.investigatorId === undefined
        ? { kind: 'lead' }
        : { kind: 'investigator', investigatorId: target.investigatorId },
      plan.unreadable ? [spawnByHand(enemyId)] : [],
    );
  if (plan.kind === 'pursuit') return [cardMoved(state, enemy, pursuit)];
  if (plan.kind === 'atRandomSetAside') {
    const { locationId, entered } = randomLocationEntered(ctx, state, plan);
    const spawned = spawnEvents(ctx, replay(entered, state), enemyId, {
      ...target,
      at: locationId,
    });
    return [...entered, ...spawned];
  }
  if (plan.kind === 'discard') {
    const blocked: Event[] =
      plan.notInPlay !== undefined
        ? [{ type: 'EnemySpawnBlocked', enemyId, locationId: plan.notInPlay, ...spawner }]
        : plan.noneEmpty
          ? [{ type: 'EnemySpawnBlocked', enemyId, ...spawner }]
          : [];
    // Only a drawn card draws again; the same spawn text of a card an effect spawns does not.
    const surged: Event[] =
      plan.surge && enemy.zone.kind === 'resolving'
        ? [{ type: 'SurgeGained', cardId: enemyId }]
        : [];
    // Index 0 is the top, and the discard's top is what "topmost" effects look for.
    return [...blocked, ...surged, cardMoved(state, enemy, discardPileOf(ctx, enemy), 0)];
  }
  const placed: Event[] = [
    { ...cardMoved(state, enemy, spawnZone(plan.locationId)), ...byOf(target) },
    ...(target.exhausted ? [exhaustChange(enemyId, true)] : []),
  ];
  return [
    ...placed,
    ...engageEvents(ctx, replay(placed, state), enemyId, plan.engageId, plan.whateverPrey),
  ];
}

/**
 * The option beside the locations of a spawn the engine cannot read: the enemy waits set aside
 * while the players do its spawn text by hand.
 */
function spawnByHand(enemyId: InstanceId): DecisionOption {
  return {
    id: optionId('byHand'),
    label: 'decision.spawnByHand',
    commands: [{ type: 'MoveCard', cardId: enemyId, to: { kind: 'setAside' } }],
  };
}

/**
 * Where the enemy spawns: `target.at`; else engaged with `target.engagedWith`; else its `spawn`
 * instruction; else the drawer's location. `engageId` is the investigator it engages there
 * before other prey: the drawer (unless an "only" prey leaves them out), or, `whateverPrey`,
 * the one named by `engagedWith` or settled on by "Engaged with prey". A discard names the
 * set-aside location the instruction named, or that no location is empty, if that is why
 * (`EnemySpawnBlocked`).
 */
type SpawnPlan =
  | { kind: 'at'; locationId: InstanceId; engageId?: InvestigatorId; whateverPrey?: boolean }
  /**
   * `unreadable`: the spawn text names nothing the engine can find, so the players may also set
   * the enemy aside and do the text by hand.
   */
  | { kind: 'choose'; candidates: InstanceId[]; unreadable?: true }
  | { kind: 'chooseInvestigator'; candidates: Investigator[] }
  /** Out of play into the pursuit area instead of spawning (`SpawnAlternative` `pursuit`). */
  | { kind: 'pursuit' }
  | AtRandomSetAside
  | Discard;

/**
 * At one of the set-aside `candidates`, at random, which enters play on map `mapId` first
 * (`SpawnAlternative` `randomSetAsideLocation`).
 */
type AtRandomSetAside = {
  kind: 'atRandomSetAside';
  candidates: readonly InstanceId[];
  mapId: MapId;
};

/**
 * `surge`: the instruction gives the enemy surge without a location (`SpawnAlternative` `surge`).
 * `noneEmpty`: it asks for an empty location and none in play is empty, not even one closed to the
 * spawn.
 */
type Discard = { kind: 'discard'; notInPlay?: InstanceId; surge?: true; noneEmpty?: true };

/**
 * Where the enemy spawns (`plannedSpawn`), without the locations a card closes to its spawn
 * (`isClosedToSpawn`, the Lodge Gates): a choice loses them, and an enemy that must spawn at one,
 * or engaged with an investigator at one (its drawer, or the one a card names), is discarded
 * (Rules Reference, "Spawn": with no location that qualifies, the enemy is discarded). Prey picks
 * only among investigators elsewhere (`preySpawn`).
 */
function spawnPlan(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  stats: CardStats,
  target: SpawnTarget,
): SpawnPlan {
  const plan = plannedSpawn(ctx, state, enemy, stats, target);
  const closed = (locationId: InstanceId | undefined) =>
    locationId !== undefined &&
    isClosedToSpawn(ctx, state, enemy, requireCard(state.cards, locationId));
  switch (plan.kind) {
    case 'at':
      return closed(plan.locationId) ? { kind: 'discard' } : plan;
    case 'choose': {
      // An instruction's own candidates are already open (`alternativeSpawn`); the fallback to every
      // location in play, for a spawn text the engine can't read, is not.
      const open = plan.candidates.filter((id) => !closed(id));
      if (plan.unreadable) return { ...plan, candidates: open };
      return locationAmong(open);
    }
    case 'chooseInvestigator':
    case 'pursuit':
    case 'atRandomSetAside':
    case 'discard':
      return plan;
  }
}

/** Where the enemy spawns by its target and instruction, before `spawnPlan` drops closed locations. */
function plannedSpawn(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  stats: CardStats,
  target: SpawnTarget,
): SpawnPlan {
  const redirect = spawnRedirect(ctx, state, stats);
  if (redirect !== undefined) return { kind: 'at', locationId: redirect };
  if (target.at !== undefined)
    return { kind: 'at', locationId: requireLocationInPlay(state, target.at).id };
  if (target.engagedWith !== undefined) return engagedSpawn(state, target.engagedWith);
  if (stats.spawnAt !== undefined)
    return instructedSpawn(ctx, state, enemy, stats.spawnAt, target.investigatorId);
  if (target.investigatorId === undefined)
    throw new CommandRejected({ code: 'noSpawnLocation', cardId: enemy.id });
  const drawer = activeInvestigator(state, target.investigatorId);
  if (drawer.locationId === undefined)
    throw new CommandRejected({
      code: 'investigatorHasNoLocation',
      investigatorId: drawer.id,
    });
  return { kind: 'at', locationId: drawer.locationId, engageId: drawer.id };
}

/**
 * The revealed location in play that takes the enemy printed as `stats` "instead of at its normal
 * location" (`CardStats.spawnsHere`, Your House): it wins over any target or instruction, as a
 * forced replacement of the spawn. There it engages by prey like any enemy spawning away from its
 * drawer.
 */
function spawnRedirect(
  ctx: EngineContext,
  state: GameState,
  stats: CardStats,
): InstanceId | undefined {
  return locationsInPlay(ctx, state).find((location) => {
    const filter = ctx.cards.get(location.code)?.spawnsHere;
    return location.faceUp && filter !== undefined && matchesStats(stats, filter);
  })?.id;
}

/**
 * At the investigator's location, engaged with them whatever the prey: the target "Engaged with
 * prey" resolved to, or the answer to its tie.
 */
function engagedSpawn(state: GameState, investigatorId: InvestigatorId): SpawnPlan {
  const investigator = activeInvestigator(state, investigatorId);
  if (investigator.locationId === undefined)
    throw new CommandRejected({ code: 'investigatorHasNoLocation', investigatorId });
  return {
    kind: 'at',
    locationId: investigator.locationId,
    engageId: investigator.id,
    whateverPrey: true,
  };
}

/**
 * Follows a spawn instruction (`SpawnInstruction`), alternative by alternative: the first that
 * gives a location or an investigator decides. A selector that names locations no card in the
 * game has, or locations connected to yours when nobody drew the enemy, is no instruction the
 * engine can read, so the players choose among all locations in play instead of the engine
 * guessing. No location at all discards the enemy, naming the first set-aside location an
 * alternative named or that none in play is empty (`EnemySpawnBlocked`).
 */
function instructedSpawn(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  instruction: SpawnInstruction,
  drawer: InvestigatorId | undefined,
): SpawnPlan {
  let discard: Discard = { kind: 'discard' };
  for (const alternative of instruction) {
    const plan = alternativeSpawn(ctx, state, enemy, alternative, drawer);
    if (plan.kind !== 'discard') return plan;
    discard = { ...plan, ...discard };
  }
  return discard;
}

function alternativeSpawn(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  alternative: SpawnAlternative,
  drawer: InvestigatorId | undefined,
): SpawnPlan {
  switch (alternative.kind) {
    case 'engagedWithPrey':
      return preySpawn(ctx, state, enemy);
    case 'pursuit':
      return alternative;
    case 'surge':
      return { kind: 'discard', surge: true };
    case 'randomSetAsideLocation':
      return randomSetAsideSpawn(ctx, state);
    case 'locationOfEnemy':
      return locationOfEnemySpawn(ctx, state, alternative.name);
    case 'location':
      break;
  }
  const { select } = alternative;
  // A closed location doesn't qualify, so an open one is the nearest or farthest instead, and with
  // none the next alternative ("…, or else …") gets its turn.
  const open = locationsInPlay(ctx, state)
    .filter((location) => !isClosedToSpawn(ctx, state, enemy, location))
    .map((location) => location.id);
  const candidates = candidatesOf(ctx, state, select, enemy.id, drawer, open) as InstanceId[];
  const { name, connectedTo } = select.among;
  const namesNothing = name !== undefined && !namesALocation(ctx, state, name);
  const unreadable =
    namesNothing || (connectedTo !== undefined && drawerLocation(state, drawer) === undefined);
  if (candidates.length === 0 && unreadable)
    return {
      kind: 'choose',
      candidates: locationsInPlay(ctx, state).map((card) => card.id),
      ...(namesNothing && { unreadable: true }),
    };
  const plan = locationAmong(candidates);
  const notInPlay =
    plan.kind === 'discard' && name !== undefined ? setAsideNamed(ctx, state, name) : undefined;
  if (notInPlay !== undefined) return { kind: 'discard', notInPlay };
  const noneEmpty =
    plan.kind === 'discard' &&
    select.among.empty === true &&
    !locationsInPlay(ctx, state).some((location) => isEmptyLocation(ctx, state, location.id));
  return noneEmpty ? { kind: 'discard', noneEmpty } : plan;
}

/**
 * At the location of the enemy named `name` while it is in play; otherwise nothing, for the next
 * alternative. A location closed to the spawn doesn't pass on to that alternative: "Otherwise"
 * hangs on the enemy being in play, so `spawnPlan` discards the spawning enemy (Rules Reference,
 * "Spawn").
 */
function locationOfEnemySpawn(ctx: EngineContext, state: GameState, name: string): SpawnPlan {
  const locationId = cardsNamed(ctx, state, name, { typeCode: 'enemy' })
    .filter(isEnemyOnTable)
    .map((other) => locationOfCard(state, other))
    .find((id) => id !== undefined);
  return locationId === undefined ? { kind: 'discard' } : { kind: 'at', locationId };
}

/**
 * At a random set-aside location, put into play on the board's first map, the only one in the
 * scenario that prints this. Like a location found by exploring it takes no cell: the map shows
 * it beside the others. A location an Explore found is no candidate: it only waits set aside for the
 * players to put it into play (`CardInstance.exploredBy`).
 */
function randomSetAsideSpawn(ctx: EngineContext, state: GameState): SpawnPlan {
  const candidates = cardsOfType(ctx, state, 'location')
    .filter((card) => card.zone.kind === 'setAside' && card.exploredBy === undefined)
    .map((card) => card.id);
  const [mapId] = Object.keys(state.board.maps) as MapId[];
  if (candidates.length === 0 || mapId === undefined) return { kind: 'discard' };
  return { kind: 'atRandomSetAside', candidates, mapId };
}

/**
 * One of the plan's locations picked with the seeded RNG and put into play: unrevealed, or revealed
 * with its clues when it is single-sided and so has no unrevealed side to show.
 */
function randomLocationEntered(
  ctx: EngineContext,
  state: GameState,
  { candidates, mapId }: AtRandomSetAside,
): { locationId: InstanceId; entered: Event[] } {
  const [index, rngState] = nextInt(state.meta.rngState, candidates.length);
  const locationId = candidates[index]!;
  const placed = handlePutLocationIntoPlay(ctx, state, {
    type: 'PutLocationIntoPlay',
    locationId,
    mapId,
    ...(cardStats(ctx.cards, requireCard(state.cards, locationId).code).singleSided && {
      withClues: true,
    }),
  });
  return {
    locationId,
    entered: [{ type: 'PickedAtRandom', picked: { card: locationId }, rngState }, ...placed],
  };
}

/** The first set-aside location with one of `names`, for a spawn its absence blocks. */
function setAsideNamed(
  ctx: EngineContext,
  state: GameState,
  names: string | readonly string[],
): InstanceId | undefined {
  return [names]
    .flat()
    .flatMap((name) => locationsNamed(ctx, state, name))
    .find((card) => card.zone.kind === 'setAside')?.id;
}

/** Where the investigator who drew the enemy is, if anyone did. */
function drawerLocation(
  state: GameState,
  drawer: InvestigatorId | undefined,
): InstanceId | undefined {
  return drawer === undefined ? undefined : findInvestigator(state, drawer)?.locationId;
}

/** Whether a location card in the game, in play or not, has one of `names`. */
function namesALocation(
  ctx: EngineContext,
  state: GameState,
  names: string | readonly string[],
): boolean {
  return [names].flat().some((name) => locationsNamed(ctx, state, name).length > 0);
}

/** The only candidate, a choice between several, or a discard when there is none. */
function locationAmong(candidates: readonly InstanceId[]): SpawnPlan {
  const [only] = candidates;
  if (only === undefined) return { kind: 'discard' };
  if (candidates.length === 1) return { kind: 'at', locationId: only };
  return { kind: 'choose', candidates: [...candidates] };
}

/**
 * "Spawn - Engaged with prey": engaged with the investigator its prey picks among every active
 * investigator, wherever they are, except at a location closed to spawns. A tie, or prey the
 * engine can't read, goes to the lead investigator; with nobody left the enemy is discarded.
 */
function preySpawn(ctx: EngineContext, state: GameState, enemy: CardInstance): SpawnPlan {
  // Prey picks among the investigators the enemy may spawn engaged with: none at a closed location.
  const candidates = preferredByPrey(
    ctx,
    state,
    enemy,
    activeInvestigators(state).filter(
      (inv) =>
        inv.locationId !== undefined &&
        !isClosedToSpawn(ctx, state, enemy, requireCard(state.cards, inv.locationId)),
    ),
  );
  const [only] = candidates;
  if (only === undefined) return { kind: 'discard' };
  if (candidates.length > 1) return { kind: 'chooseInvestigator', candidates };
  return engagedSpawn(state, only.id);
}

/** The drawer as `CardMoved.by`, when the spawn is theirs. */
function byOf(target: SpawnTarget): { by?: InvestigatorId } {
  return target.investigatorId === undefined ? {} : { by: target.investigatorId };
}
